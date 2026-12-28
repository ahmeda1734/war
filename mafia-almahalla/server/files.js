// The files a phone downloads. All of them live under /a/<version>/, where the version is a hash of everything:
// a phone keeps them for ever, and a new version of the game has new addresses.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { brotliCompress, constants, gzip } from 'node:zlib';

const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
};
const need = createRequire(import.meta.url);
/** The libraries come straight from their packages. */
const VENDOR = {
  'vendor/preact.js': 'htm/preact/standalone.module.js',
  'vendor/qr.js': 'lean-qr/nano.mjs',
  'vendor/socket.io.js': 'socket.io/client-dist/socket.io.esm.min.js',
};
const br = promisify(brotliCompress), gz = promisify(gzip);

export function load() {
  const files = new Map();
  const add = (name, body) => files.set(name, { body: Buffer.from(body), type: TYPES[extname(name)] ?? 'application/octet-stream' });
  for (const name of readdirSync(PUBLIC, { recursive: true }).map(String).sort()) if (TYPES[extname(name)]) add(name.replaceAll('\\', '/'), readFileSync(join(PUBLIC, name)));
  // the map next to the library is not served, so its note about it goes too
  for (const [name, from] of Object.entries(VENDOR)) add(name, readFileSync(vendor(from), 'utf8').replace(/\n\/\/# sourceMappingURL=.*\s*$/, '\n'));

  const hash = createHash('sha256');
  for (const [name, f] of files) hash.update(name).update(f.body);
  const version = hash.digest('hex').slice(0, 10);

  const fill = (name, words) => {
    const f = files.get(name);
    files.delete(name); // not served as it lies there
    return Object.entries({ V: version, ...words }).reduce((s, [k, v]) => s.replaceAll(`%${k}%`, () => v), f.body.toString());
  };
  const urls = [...files.keys()].filter(n => /\.(js|css|woff2)$/.test(n) && n !== 'sw.js').map(n => `/a/${version}/${n}`);
  const page = fill('index.html', { PRELOAD: urls.filter(u => u.endsWith('.js')).map(u => `<link rel="modulepreload" href="${u}">`).join('') });
  const worker = fill('sw.js', { FILES: JSON.stringify(urls) }), app = fill('app.webmanifest');
  return { files, version, page, worker, app };
}

/** A file of a package, also one it does not export: next to the entry the package does give away. */
function vendor(path) {
  const [pkg, ...rest] = path.split('/');
  return join(need.resolve(pkg).replace(new RegExp(`(node_modules[\\\\/]${pkg.replaceAll('.', '\\.')}[\\\\/]).*`), '$1'), ...rest);
}

/** The body as this phone likes it. Packed once, at the first request: a free server is slow and should wake up fast. */
export async function packed(f, accept = '') {
  if (!/text|javascript|json|svg/.test(f.type) || f.body.length < 900) return { body: f.body };
  if (/\bbr\b/.test(accept)) return { body: await (f.br ??= br(f.body, { params: { [constants.BROTLI_PARAM_QUALITY]: 6 } })), encoding: 'br' };
  if (/\bgzip\b/.test(accept)) return { body: await (f.gz ??= gz(f.body)), encoding: 'gzip' };
  return { body: f.body };
}
