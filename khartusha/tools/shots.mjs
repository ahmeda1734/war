// Takes pictures of a page of the dev server: node tools/shots.mjs <out-prefix> <WxH> <path?query> [more path?query ...]
// VIEWS=gun,room also takes those camera places from the first page without loading it again; SCALE=2 doubles the pixels.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [prefix, size, ...urls] = process.argv.slice(2); const [w, h] = size.split('x').map(Number);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
await Promise.all(urls.map(async (u, i) => {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: Number(process.env.SCALE ?? 1) });
  p.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('ReadPixels')) console.log(i, m.text().slice(0, 300)); }); p.on('pageerror', (e) => console.log(i, 'PAGE', e.message));
  const t = Date.now(); await p.goto(`http://127.0.0.1:5199/${u}`);
  await p.waitForFunction(() => document.title === 'ready', null, { timeout: 280000 }).catch(() => console.log(i, 'not ready'));
  await p.screenshot({ path: `${prefix}${urls.length > 1 ? i : ''}.png`, timeout: 120000 }); console.log(i, u, `${Date.now() - t} ms`);
  if (i === 0) for (const v of (process.env.VIEWS ?? '').split(',').filter(Boolean)) { await p.evaluate((n) => window.view(n), v); await p.screenshot({ path: `${prefix}-${v}.png`, timeout: 120000 }); console.log(v, `${Date.now() - t} ms`); }
}));
await b.close();
