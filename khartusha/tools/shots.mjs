// Pictures of single moments: node tools/shots.mjs <out-prefix> <WxH> scene@sec[,sec...][:players[:round]][#x,y,z,tx,ty,tz,fov] ...
// Scenes are listed in src/client/demo.ts. Needs `npx vite`. SCALE=2 doubles the pixels, JOBS=3 pages side by side.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [prefix, size, ...list] = process.argv.slice(2); const WANT = /^([\w/]+)@([\d.,]+)(?::(\d))?(?::(\d))?(?:#([-\d.,]+))?$/; for (const s of list) if (!WANT.test(s)) { console.error(`cannot read ${s}`); process.exit(1); } const [width, height] = size.split('x').map(Number); const jobs = Math.min(list.length, Number(process.env.JOBS ?? 3));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const t0 = Date.now(); const out = [];
await Promise.all(Array.from({ length: jobs }, async () => {
  const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: Number(process.env.SCALE ?? 1) }); p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !m.text().includes('ReadPixels')) console.log(m.text().slice(0, 300)); }); p.on('pageerror', (e) => console.log('PAGE', e.stack?.slice(0, 500)));
  await p.goto('http://127.0.0.1:5199/dev.html'); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 280000 });
  for (let s; (s = list.shift());) {
    const [, name, secs, n = '2', round = '0', cam] = WANT.exec(s); await p.evaluate(([a, n, r]) => window.stagehand.scene(a, n, r), [name, +n, +round]);
    for (const sec of secs.split(',')) { const i = await p.evaluate(([t, c]) => window.stagehand.at(t, c && { p: c.slice(0, 3), t: c.slice(3, 6), f: c[6] }), [+sec, cam?.split(',').map(Number)]); const f = `${prefix}-${name.replaceAll('/', '_')}${n > 2 ? n : ''}-${sec}${cam ? `c${out.length}` : ''}.png`; await p.screenshot({ path: f, timeout: 120000 }); out.push(f); console.log(f, `${i.triangles} tris ${i.calls} calls`, i.end ? `ended ${(+i.end).toFixed(1)}` : '', `${Math.round((Date.now() - t0) / 1000)} s`); }
  }
})); await b.close();
