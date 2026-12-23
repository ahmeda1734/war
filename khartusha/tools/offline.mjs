// The whole game in one page that opens without internet, against the computer: npm run offline   → dist/offline/shotgun-roulette.html
import { readdirSync, readFileSync, rmSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { build } from 'vite';
const tmp = 'node_modules/.cache/offline', out = 'dist/offline/shotgun-roulette.html';
await build({ mode: 'offline', logLevel: 'warn', build: { outDir: tmp, emptyOutDir: true, assetsInlineLimit: 1e8, copyPublicDir: false, cssCodeSplit: false, modulePreload: false } });
const files = {}; const walk = (d) => { for (const f of readdirSync(d)) { const p = path.join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.(glb|webp|mp3)$/.test(f)) files[path.relative('public', p).split(path.sep).join('/')] = readFileSync(p).toString('base64'); } }; walk('public');
const asset = (e) => { const l = readdirSync(path.join(tmp, 'assets')).filter((f) => f.endsWith(e)); if (l.length !== 1) throw new Error(`expected one ${e}: ${l}`); return readFileSync(path.join(tmp, 'assets', l[0]), 'utf8'); };
let html = readFileSync(path.join(tmp, 'index.html'), 'utf8').replace(/<script type="module"[^>]*><\/script>\s*/, '').replace(/<link rel="stylesheet"[^>]*>\s*/, '');
const js = asset('.js').replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
html = html.replace('</head>', () => `<style>${asset('.css')}</style>\n</head>`).replace('</body>', () => `<script>globalThis.KH_FILES=${JSON.stringify(files)}</script>\n<script type="module">${js}</script>\n</body>`);
const left = html.match(/(?:src|href)="(?!data:)[^"]*"/g); if (left) throw new Error(`still outside the file: ${left}`);
mkdirSync(path.dirname(out), { recursive: true }); writeFileSync(out, html); rmSync(tmp, { recursive: true, force: true }); console.log(`${out}  ${(html.length / 1e6).toFixed(1)} MB, ${Object.keys(files).length} files inside`);
