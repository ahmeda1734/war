// Renders every model to sprite atlases in public/art. `npm run bake`, or `npm run bake -- preview out.png '[["b","hall"]]' 4`
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { mkdir, writeFile, rm, readdir } from 'node:fs/promises';
import { execSync } from 'node:child_process';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const req = createRequire(import.meta.url);
let pw; try { pw = req('playwright'); } catch { pw = req(path.join(execSync('npm root -g').toString().trim(), 'playwright')); }
const js = (await build({ entryPoints: [path.join(import.meta.dirname, 'page.js')], bundle: true, write: false, format: 'iife', logLevel: 'error' })).outputFiles[0].text;
// one browser for each sheet: pages of the same browser share one drawing thread
const browsers = [];
const open = async () => { const browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); browsers.push(browser); const p = await browser.newPage(); p.on('pageerror', (e) => console.error('page:', e.message)); p.on('console', (m) => { if (m.type() === 'error') console.error('console:', m.text()); }); await p.setContent('<canvas></canvas>'); await p.addScriptTag({ content: js }); await p.waitForFunction('window.ready'); return p; };
const [mode, out, list, cols] = process.argv.slice(2);
if (mode === 'preview') {
  const p = await open(); const url = await p.evaluate(([l, c]) => window.preview(l, c), [JSON.parse(list), +(cols ?? 6)]);
  await writeFile(out, Buffer.from(url.split(',')[1], 'base64'));
} else {
  const dir = path.join(root, 'public/art'); await mkdir(dir, { recursive: true });
  const all = { icons: [['icons']], world: [['buildings'], ['nature']], man: [['unit', 'worker0']], woman: [['unit', 'worker1']], foot: [['unit', 'sword'], ['unit', 'spear'], ['unit', 'archer']], horse: [['unit', 'rider'], ['unit', 'knight']], siege: [['unit', 'bearer'], ['unit', 'ram'], ['unit', 'catapult']], ...Object.fromEntries(['reaper', 'hawker', 'axeman', 'horsebow', 'javelin', 'firepot'].map((n) => [`own-${n}-`, [['unit', n]]])) }; // a sheet each: a match loads only the peoples in it
  const only = Object.keys(all).filter((n) => !mode || mode.split(',').some((q) => n === q || n.startsWith(`${q}-`)));
  for (const f of await readdir(dir)) if (only.some((n) => new RegExp(`^${n}\\d+\\.`).test(f))) await rm(path.join(dir, f));
  await Promise.all(only.map(async (n) => { const t = Date.now(), p = await open(), pages = await p.evaluate(([a, b]) => window.run(a, b), [n, all[n]]); for (const g of pages) { await writeFile(path.join(dir, `${g.name}.webp`), Buffer.from(g.url.split(',')[1], 'base64')); await writeFile(path.join(dir, `${g.name}.json`), JSON.stringify(g.json)); } console.log(n, pages.length, 'pages', ((Date.now() - t) / 1000).toFixed(0) + 's'); await p.close(); }));
  const names = (await readdir(dir)).filter((f) => f.endsWith('.webp')).map((f) => f.slice(0, -5)).sort(); await writeFile(path.join(dir, 'index.json'), JSON.stringify(names));
}
await Promise.all(browsers.map((b) => b.close()));
