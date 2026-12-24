// Renders every sound of the game without a loudspeaker and measures it, also as a phone's little speaker would play it.
//   node tools/measure_sounds.mjs [--voices] [--wav FOLDER]      needs playwright
// Exit code 1 when a sound is silent, too quiet on a phone, or clipped.
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FACES } from '../public/art/faces.js';

const args = process.argv.slice(2), w = args.indexOf('--wav'), wav = w >= 0 ? args[w + 1] : null, RATE = 44100, LONG = 6;
const PUBLIC = fileURLToPath(new URL('../public', import.meta.url)), req = createRequire(`${process.cwd()}/`);
let pw; for (const n of ['playwright', '@playwright/test', 'playwright-core']) try { pw ??= req(n); } catch { /* the next one */ }
if (!pw) { console.error('playwright is not installed here'); process.exit(2); }

/** What a sound needs to be heard at all; the others play without anything. */
const WITH = { say: { face: 'effendi', seed: 1 }, roll: 1700, join: 3, coin: 2, deal: 6 };
for (const n of ['huh', 'hmm', 'ouch', 'yuck', 'giggle', 'liar']) WITH[n] = 'barber';

const web = createServer((q, r) => {
  const path = normalize(new URL(q.url, 'http://x').pathname);
  if (!path.endsWith('.js')) return r.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><meta charset=utf-8>');
  r.writeHead(200, { 'content-type': 'text/javascript' }).end(readFileSync(join(PUBLIC, path)));
}).listen(0, '127.0.0.1');
await new Promise(r => web.once('listening', r));
const browser = await pw.chromium.launch();
const open = async () => {
  const p = await browser.newPage();
  await p.addInitScript(([rate, long]) => { // the page gets a sound card that writes into memory
    window.AudioContext = class { constructor() { const c = new OfflineAudioContext(1, rate * long, rate); Object.defineProperty(c, 'state', { get: () => 'running' }); c.go = c.resume.bind(c); c.resume = async () => {}; window.__card = c; return c; } };
  }, [RATE, LONG]);
  await p.goto(`http://127.0.0.1:${web.address().port}/`);
  return p;
};
/** Runs inside the page. */
async function render([name, arg, i, rate, keep]) {
  const m = await import(`/js/sfx.js?${i}`); // a fresh copy, so that every sound gets its own card
  m.unlock();
  const c = window.__card;
  c.suspend(0.5).then(() => { if (name.startsWith('drum')) m.drum(...arg); else m.play(name.split(' ')[0], arg); c.go(); });
  const a = (await c.startRendering()).getChannelData(0).slice(rate / 2);
  const loudest = a => { let best = 0; const n = rate / 10; for (let i = 0; i < a.length; i += n / 2) { let s = 0; for (let j = i; j < i + n && j < a.length; j++) s += a[j] ** 2; best = Math.max(best, Math.sqrt(s / n)); } return 20 * Math.log10(best || 1e-9); };
  // a phone's little speaker lets nothing much through under 350 Hz
  const t = 2 * Math.PI * 350 / rate, al = Math.sin(t) / 1.414, k = Math.cos(t), z = 1 + al;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, peak = 0, end = 0;
  const small = a.map(x => { const y = ((1 + k) / 2 * x - (1 + k) * x1 + (1 + k) / 2 * x2 + 2 * k * y1 - (1 - al) * y2) / z; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; });
  a.forEach((x, n) => { const v = Math.abs(x); if (v > peak) peak = v; if (v > 0.004) end = n; });
  let data = '';
  if (keep) {
    const bytes = new Uint8Array(Int16Array.from(a.slice(0, end + rate / 5), x => Math.max(-32767, Math.min(32767, x * 32767))).buffer);
    for (let n = 0; n < bytes.length; n += 8190) data += btoa(String.fromCharCode(...bytes.subarray(n, n + 8190)));
  }
  return { name, peak, full: loudest(a), small: loudest(small), secs: end / rate, data };
}

const pages = await Promise.all([1, 2, 3, 4].map(open));
const jobs = (await pages[0].evaluate(async () => Object.keys((await import('/js/sfx.js')).SOUNDS))).map(n => [n, WITH[n]]);
jobs.push(['drum beat', [5000, 0]], ['drum roll', [1400, 0, 'roll']]);
if (args.includes('--voices')) for (const f of FACES) jobs.push([`ouch ${f.id}`, f.id], [`liar ${f.id}`, f.id], [`say ${f.id}`, { face: f.id, seed: 4 }]);
const rows = [];
await Promise.all(pages.map(async (p, n) => {
  for (let i = n; i < jobs.length; i += pages.length) {
    const [name, arg] = jobs[i], r = (rows[i] = await p.evaluate(render, [name, arg, i, RATE, !!wav]));
    r.bad = r.peak < 0.01 ? 'SILENT' : r.small < -36 ? 'too quiet on a phone' : r.peak > 1 ? 'clipped' : '';
    if (!wav) continue;
    const data = Buffer.from(r.data, 'base64'), pcm = Buffer.alloc(44);
    pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + data.length, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22);
    pcm.writeUInt32LE(RATE, 24); pcm.writeUInt32LE(RATE * 2, 28); pcm.writeUInt16LE(2, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(data.length, 40);
    mkdirSync(wav, { recursive: true });
    writeFileSync(join(wav, `${name.replace(' ', '-')}.wav`), Buffer.concat([pcm, data]));
  }
}));
console.log('sound            peak   loud dB  on a phone  seconds');
for (const r of rows) console.log(r.name.padEnd(16), r.peak.toFixed(2).padStart(4), r.full.toFixed(1).padStart(9), r.small.toFixed(1).padStart(11), r.secs.toFixed(2).padStart(8), r.bad);
await browser.close();
web.close();
process.exitCode = rows.some(r => r.bad) ? 1 : 0;
