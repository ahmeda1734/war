// The page and its pictures: every file is read once, squeezed once, and served from memory.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const ROOT = fileURLToPath(new URL('..', import.meta.url)), PUBLIC = join(ROOT, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg' };
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const SMALLER = /html|javascript|css|svg|json|plain|wasm|gltf/, STORE = join(ROOT, '.squeezed'), sum = (b) => createHash('sha1').update(b).digest('hex');
const brotli = (b, q) => brotliCompressSync(b, { params: { [constants.BROTLI_PARAM_QUALITY]: q, [constants.BROTLI_PARAM_SIZE_HINT]: b.length } });

/** a file ready to send. `npm run build` squeezes everything beforehand (a small server would sweat over it at every start); without that it is done at the first request */
function pack(body, ext) { const type = TYPES[ext] ?? 'application/octet-stream', small = SMALLER.test(type), kept = small ? join(STORE, `${sum(body)}.br`) : ''; let br = kept && existsSync(kept) ? readFileSync(kept) : null, gz = null; return { type, body, get br() { return small ? (br ??= brotli(body, 5)) : null; }, get gz() { return small ? (gz ??= gzipSync(body)) : null; }, small }; }
/** npm run build */
export function build() { mkdirSync(STORE, { recursive: true }); let n = 0, from = 0, to = 0; const { files } = loadSite(); for (const f of files.values()) if (f.small) { const p = join(STORE, `${sum(f.body)}.br`); if (!existsSync(p)) writeFileSync(p, brotli(f.body, 11)); n++; from += f.body.length; to += statSync(p).size; } return { n, from, to }; }

/** what the page is told to fetch ahead, in one go, instead of finding it out file by file */
export function ahead(names, base) { const js = names.filter((f) => /^(js|shared|vendor)\/.*\.js$/.test(f)).sort((a, b) => /three|main/.test(b) - /three|main/.test(a)), data = names.filter((f) => /\.wasm$|^models\//.test(f)); return [...js.map((f) => `<link rel="modulepreload" href="${base}${f}">`), ...data.map((f) => `<link rel="preload" as="fetch" crossorigin href="${base}${f}">`)].join(''); }

export function loadSite() {
  const files = new Map(), hash = createHash('sha256'), add = (name, body) => { files.set(name, pack(body, extname(name))); hash.update(name).update(body); }; let html = '';
  for (const p of walk(PUBLIC).sort()) { const name = relative(PUBLIC, p).replaceAll('\\', '/'); if (name === 'index.html') hash.update((html = readFileSync(p, 'utf8'))); else if (name === 'sw.js') hash.update(readFileSync(p)); else add(name, readFileSync(p)); }
  for (const p of walk(join(ROOT, 'shared')).sort()) add(`shared/${relative(join(ROOT, 'shared'), p)}`, readFileSync(p)); // the rules are the same file here and on the phone
  const dist = join(dirname(createRequire(import.meta.url).resolve('socket.io')), '../client-dist/socket.io.esm.min.js'); add('vendor/socket.io.js', Buffer.from(readFileSync(dist, 'utf8').replace(/\n\/\/# sourceMappingURL.*\s*$/, '\n')));

  const v = hash.digest('hex').slice(0, 10), base = `/a/${v}/`;
  const share = '<meta property="og:title" content="%TITLE%"><meta property="og:description" content="%TEXT%"><meta property="og:image" content="%ORIGIN%/img/share.jpg"><meta property="og:type" content="website"><meta name="twitter:card" content="summary_large_image">';
  const page = html.replace('<!--share-->', share).replace('<!--ahead-->', ahead([...files.keys()], './')).replaceAll('"./app.webmanifest"', '"/app.webmanifest"').replaceAll('"./', `"${base}`).replace('<html ', `<html data-v="${v}" `);
  const inline = [...page.matchAll(/<script type="importmap">([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`).join(' ');
  const SECURITY = {
    'Content-Security-Policy': ["default-src 'self'", `script-src 'self' 'wasm-unsafe-eval' ${inline}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "connect-src 'self' ws: wss: data: blob:", "worker-src 'self'", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'self'"].join('; '),
    'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-App': 'fasoolia', // the service worker tells our page from the host's "waking up" page by this one
  };
  const cache = [...files.keys()].filter((f) => !/OFL|share\.|\.txt$|webmanifest$/.test(f)).map((f) => base + f);
  const own = (f) => (existsSync(join(PUBLIC, f)) ? readFileSync(join(PUBLIC, f), 'utf8') : ''), sw = pack(Buffer.from(own('sw.js').replace("'%V%'", JSON.stringify(v)).replace("'%FILES%'", JSON.stringify(cache))), '.js'), manifest = pack(Buffer.from(own('app.webmanifest').replaceAll('"./img/', `"${base}img/`).replaceAll('"./"', '"/"')), '.webmanifest');

  const reply = (req, res, status, f, head = {}) => { const enc = String(req.headers['accept-encoding'] ?? ''), [body, how] = f.small && /\bbr\b/.test(enc) ? [f.br, 'br'] : f.small && /\bgzip\b/.test(enc) ? [f.gz, 'gzip'] : [f.body, null]; res.writeHead(status, { ...SECURITY, 'Content-Type': f.type, 'Content-Length': body.length, ...(f.small ? { Vary: 'Accept-Encoding' } : {}), ...(how ? { 'Content-Encoding': how } : {}), ...head }); res.end(req.method === 'HEAD' ? undefined : body); };

  /** Answers one request; count() feeds the health check, peek(code) tells whether a room is there. */
  function handle(req, res, { count, peek = () => null }) {
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; } let url; try { url = new URL(req.url, 'http://x'); url.path = decodeURIComponent(url.pathname); } catch { res.writeHead(400).end(); return; } const path = url.path;
    if (path === '/health') return reply(req, res, 200, { type: TYPES['.json'], body: Buffer.from(JSON.stringify({ ok: true, v, ...count() })) }, { 'Cache-Control': 'no-store' });
    if (path === '/sw.js') return reply(req, res, 200, sw, { 'Cache-Control': 'no-cache' });
    if (path === '/app.webmanifest') return reply(req, res, 200, manifest, { 'Cache-Control': 'no-cache' });
    const plain = { '/favicon.ico': 'img/icon-192.png', '/img/share.jpg': 'img/share.jpg' }[path]; if (plain && files.has(plain)) return reply(req, res, 200, files.get(plain), { 'Cache-Control': 'public, max-age=86400' });
    const asset = /^\/a\/([0-9a-f]+)\/(.+)$/.exec(path); if (asset) { const f = files.get(asset[2]); if (!f) { res.writeHead(404, SECURITY).end(); return; } return reply(req, res, 200, f, { 'Cache-Control': asset[1] === v ? 'public, max-age=31536000, immutable' : 'no-store' }); } // a tab opened before an update asks with the old number: serve it, but do not let it stick
    if (path === '/') { const code = /^\d{4}$/.test(url.searchParams.get('r') ?? '') ? url.searchParams.get('r') : '', host = /^[\w.:-]+$/.test(req.headers.host ?? '') ? req.headers.host : 'localhost', proto = String(req.headers['x-forwarded-proto'] ?? 'http').split(',')[0] === 'https' ? 'https' : 'http'; void peek; const body = page.replaceAll('%ORIGIN%', `${proto}://${host}`).replaceAll('%TITLE%', code ? 'تعال اضرط ويانا! لعنة الفاصولية' : 'لعنة الفاصولية').replaceAll('%TEXT%', code ? `النجادة ناقصها واحد. رمز الغرفة ${code}` : 'أربع حيوانات، نجادة وحدة، وجدر فاصولية لازم يوصل للعرس. الدفع... بالضرط بس.'); return reply(req, res, 200, { type: TYPES['.html'], body: Buffer.from(body) }, { 'Cache-Control': 'no-cache' }); }
    res.writeHead(302, { ...SECURITY, Location: '/' }).end();
  }
  return { v, handle, files };
}
