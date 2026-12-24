// The page itself: every file is read once, squeezed once, and served from memory.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
import { num } from '../public/js/shared.js';
import { code as readCode } from './text.js';

const PUBLIC = fileURLToPath(new URL('../public', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json', '.json': 'application/json',
};
const walk = d => readdirSync(d).flatMap(f => {
  const p = join(d, f);
  return statSync(p).isDirectory() ? walk(p) : [p];
});

function pack(body, ext) {
  const text = /html|javascript|css|svg|json|plain/.test(TYPES[ext] ?? '');
  return {
    type: TYPES[ext] ?? 'application/octet-stream', body,
    br: text ? brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } }) : null,
    gz: text ? gzipSync(body) : null,
  };
}

const SECURITY = {
  'Content-Security-Policy': [
    "default-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:",
    "connect-src 'self' ws: wss:", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'self'",
  ].join('; '),
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  // the service worker tells our page from the host's "waking up" page by this header
  'X-App': 'taghtiya',
};

export function loadSite() {
  const files = new Map();
  const hash = createHash('sha256');
  const add = (name, body) => {
    files.set(name, pack(body, extname(name)));
    hash.update(name).update(body);
  };
  let html = '';
  for (const p of walk(PUBLIC).sort()) {
    const name = relative(PUBLIC, p).replaceAll('\\', '/');
    if (name === 'index.html') { html = readFileSync(p, 'utf8'); hash.update(html); } else if (name === 'sw.js') hash.update(readFileSync(p)); else add(name, readFileSync(p));
  }
  // the browser half of Socket.IO comes from the same package as the server half, so they always match
  const dist = join(dirname(createRequire(import.meta.url).resolve('socket.io')), '../client-dist/socket.io.esm.min.js');
  add('vendor/socket.io.js', Buffer.from(readFileSync(dist, 'utf8').replace(/\n\/\/# sourceMappingURL.*\s*$/, '\n')));

  const v = hash.digest('hex').slice(0, 10), base = `/a/${v}`;
  const scripts = [...files.keys()].filter(f => f.endsWith('.js'));
  const preload = scripts.map(f => `<link rel="modulepreload" href="${base}/${f}">`).join('\n');
  const page = html.replaceAll('%A%', base).replace('%V%', v).replace('<!--preload-->', preload);

  const cache = [...files.keys()].filter(f => !/OFL|share\.|\.txt$/.test(f)).map(f => `${base}/${f}`);
  const sw = pack(Buffer.from(readFileSync(join(PUBLIC, 'sw.js'), 'utf8')
    .replace("'%V%'", JSON.stringify(v)).replace("'%FILES%'", JSON.stringify(cache))), '.js');
  const manifest = pack(Buffer.from(files.get('app.webmanifest')?.body.toString().replaceAll('%A%', base) ?? '{}'), '.webmanifest');

  const reply = (req, res, status, f, head = {}) => {
    const enc = String(req.headers['accept-encoding'] ?? '');
    const [body, how] = f.br && /\bbr\b/.test(enc) ? [f.br, 'br'] : f.gz && /\bgzip\b/.test(enc) ? [f.gz, 'gzip'] : [f.body, null];
    res.writeHead(status, {
      ...SECURITY, 'Content-Type': f.type, 'Content-Length': body.length,
      ...(f.br ? { Vary: 'Accept-Encoding' } : {}), ...(how ? { 'Content-Encoding': how } : {}), ...head,
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  };

  /** Answers one request; `count()` feeds the health check. */
  function handle(req, res, count) {
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
    let path;
    try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }

    if (path === '/health') return reply(req, res, 200, pack(Buffer.from(JSON.stringify({ ok: true, v, ...count() })), '.json'), { 'Cache-Control': 'no-store' });
    if (path === '/sw.js') return reply(req, res, 200, sw, { 'Cache-Control': 'no-cache' });
    if (path === '/app.webmanifest') return reply(req, res, 200, manifest, { 'Cache-Control': 'no-cache' });
    if (path === '/favicon.ico' && files.has('img/icon-192.png')) return reply(req, res, 200, files.get('img/icon-192.png'));

    const asset = /^\/a\/([0-9a-f]+)\/(.+)$/.exec(path);
    if (asset) {
      const f = files.get(asset[2]);
      if (!f) { res.writeHead(404, SECURITY).end(); return; }
      // a tab opened before an update asks with the old number: serve it, but do not let it stick
      return reply(req, res, 200, f, { 'Cache-Control': asset[1] === v ? 'public, max-age=31536000, immutable' : 'no-store' });
    }
    const room = /^\/r\/([^/]+)\/?$/.exec(path);
    if (path === '/' || room) {
      const code = room ? readCode(room[1]) : '';
      const host = /^[\w.:-]+$/.test(req.headers.host ?? '') ? req.headers.host : 'localhost';
      const proto = String(req.headers['x-forwarded-proto'] ?? 'http').split(',')[0] === 'https' ? 'https' : 'http';
      const body = page.replaceAll('%ORIGIN%', `${proto}://${host}`)
        .replaceAll('%TITLE%', code ? `تعال العب ويانا! الغرفة ${num(code)}` : 'خارج التغطية');
      return reply(req, res, 200, { type: TYPES['.html'], body: Buffer.from(body) }, { 'Cache-Control': 'no-cache' });
    }
    res.writeHead(302, { ...SECURITY, Location: '/' }).end();
  }
  return { v, handle, files };
}
