// Several pretend phones for testing a party game through its own screen.
//
//   node phones.mjs http://localhost:3000 [--out FOLDER]    one page on five phone shapes: pictures, cut text, errors
//
//   import { party, until, lint, heard, lose } from './phones.mjs';
//   const { phones, close } = await party('http://localhost:3000', 4);
//   ... tap through a round with playwright ...
//   heard(phones[2], 'دولمة')         did this word reach that phone in any message?
//   await lose(phones[1], 3500)       its line is cut for 3.5 seconds
//   console.log(await lint(phones[0]))
//
// Needs playwright (CHROMIUM=/path/to/chrome for another browser).
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const req = createRequire(`${process.cwd()}/`);
let pw; for (const n of ['playwright', '@playwright/test', 'playwright-core']) try { pw ??= req(n); } catch { /* the next one */ }
if (!pw) throw new Error('playwright is not installed here');
export const SHAPES = { small: [320, 568], common: [360, 740], big: [390, 844], sideways: [844, 390], fold: [600, 900] };
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const until = async (f, what = 'something', ms = 20_000) => { const t = Date.now(); for (;;) { const v = await f(); if (v) return v; if (Date.now() - t > ms) throw new Error(`waited too long for ${what}`); await sleep(40); } };
const launch = () => pw.chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});

/** One phone: its own storage, so its own seat. Collects errors and every message it receives. */
export async function phone(browser, url, { size = SHAPES.big, calm = false, before, arg } = {}) {
  const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, isMobile: true, hasTouch: true, locale: 'ar-IQ', reducedMotion: calm ? 'reduce' : 'no-preference' });
  if (before) await ctx.addInitScript(before, arg);
  const p = await ctx.newPage();
  p.setDefaultTimeout(10_000);
  Object.assign(p, { errors: [], wire: [] });
  p.on('pageerror', e => p.errors.push(String(e)));
  p.on('console', m => { if (m.type() === 'error') p.errors.push(m.text().slice(0, 200)); });
  p.on('websocket', ws => ws.on('framereceived', f => { p.wire.push(String(f.payload)); p.heardAt = performance.now(); }));
  p.on('response', async r => { if (/json|event-stream|text\/plain/.test(r.headers()['content-type'] ?? '')) p.wire.push(await r.text().catch(() => '')); }); // long polling
  await p.goto(url);
  return p;
}
export async function party(url, n = 4, options = {}) {
  const browser = await launch(), sizes = Object.values(SHAPES);
  const phones = await Promise.all(Array.from({ length: n }, (_, i) => phone(browser, url, { size: sizes[(i + 2) % 3], ...options, arg: options.arg?.(i) })));
  return { browser, phones, close: () => browser.close() };
}
/** A secret counts as told when it was on the wire, whether or not the screen shows it. */
export const heard = (p, word) => p.wire.some(f => f.includes(word) || f.includes(JSON.stringify(word).slice(1, -1).replace(/[^\x20-\x7e]/g, c => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`)));
export async function lose(p, ms) { await p.context().setOffline(true); await sleep(ms); await p.context().setOffline(false); }

/** Finds text that is cut or runs off the screen, and buttons nobody can reach. Leave something out with data-lint="off";
 *  data-lint="row" is a row that may be longer than the screen. */
export const lint = p => p.evaluate(() => {
  // while a page lies on top, the one behind it is out of reach on purpose
  const root = [...document.querySelectorAll('[aria-modal=true]')].at(-1) ?? document.body;
  const out = [], W = innerWidth, H = innerHeight, walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const scrolls = s => /auto|scroll/.test(s.overflowY), held = [document.documentElement, document.body].some(e => /hidden|clip/.test(getComputedStyle(e).overflowY));
  const page = !held && document.scrollingElement.scrollHeight > H + 1; // can a thumb scroll the page itself?
  const pen = document.createElement('canvas').getContext('2d');
  // how well a colour stands out against another one: 1 not at all, 21 black on white
  const rgb = c => { const [r, g, b, a = 1] = c.match(/[\d.]+/g).map(Number); return { a, l: [r, g, b].reduce((s, v, i) => s + [.2126, .7152, .0722][i] * ((v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), 0) }; };
  const apart = (a, b) => (Math.max(a.l, b.l) + .05) / (Math.min(a.l, b.l) + .05);
  while (walk.nextNode()) {
    const n = walk.currentNode, e = n.parentElement;
    if (!n.data.trim() || e.closest('script,style,noscript,[data-lint=off]')) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    const b = range.getBoundingClientRect(), t = n.data.trim().slice(0, 34);
    if (!b.width) continue;
    let left = 0, right = W, top = 0, bottom = H, free = page, dots = false, hidden = false;
    for (let a = e; a && a !== document.body; a = a.parentElement) {
      const s = getComputedStyle(a), c = a.getBoundingClientRect();
      if (s.visibility === 'hidden' || +s.opacity < 0.05 || s.clipPath !== 'none') { hidden = true; break; }
      if (s.textOverflow === 'ellipsis') dots = true;
      if (a.dataset.lint === 'row') { hidden = true; break; } // a row that a thumb moves sideways
      if (s.overflowX !== 'visible') { left = Math.max(left, c.left); right = Math.min(right, c.right); }
      if (scrolls(s)) free = true; else if (s.overflowY === 'hidden' && !free) { top = Math.max(top, c.top); bottom = Math.min(bottom, c.bottom); }
    }
    if (hidden) continue;
    // words in the colour of what they stand on: the nearest colour behind them, or the middle of a gradient
    if (!e.closest(':disabled,[aria-disabled=true]')) for (let a = e; a; a = a.parentElement) {
      const s = getComputedStyle(a), clip = s.backgroundClip === 'text' || s.webkitBackgroundClip === 'text';
      if (clip || /url\(/.test(s.backgroundImage)) break;
      const under = (s.backgroundImage === 'none' ? [s.backgroundColor] : s.backgroundImage.match(/rgba?\([^)]*\)/g) ?? []).map(rgb).filter(c => c.a > .6);
      if (!under.length) continue;
      const ink = rgb(getComputedStyle(e).color), clear = under.reduce((x, c) => x * apart(ink, c), 1) ** (1 / under.length);
      if (ink.a > .5 && clear < 2.4) out.push(`hard to read (${clear.toFixed(1)}): «${t}» in ${e.className || e.tagName} on ${a.className || a.tagName}`);
      break;
    }
    // the ink itself: a line that is cut a little below its letters turns ي into ى
    if (n.data.trim() && range.getClientRects().length === 1) {
      const f = getComputedStyle(e);
      pen.font = `${f.fontStyle} ${f.fontWeight} ${f.fontSize} ${f.fontFamily}`;
      const m = pen.measureText(n.data.trim()), base = b.top + (b.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent;
      for (let a = e; a && a !== document.body; a = a.parentElement) {
        const s = getComputedStyle(a), c = a.getBoundingClientRect();
        if (s.rotate !== 'none' || s.transform !== 'none') break;
        if (s.display === 'inline' || s.overflowY === 'visible') continue;
        if (scrolls(s)) break;
        const low = base + m.actualBoundingBoxDescent - c.bottom, high = c.top - base + m.actualBoundingBoxAscent;
        if (low > 0.6 || high > 0.6) { out.push(`letters cut ${low > 0.6 ? 'below' : 'above'} by ${Math.max(low, high).toFixed(1)}px: «${t}» in ${a.className || a.tagName}`); break; }
      }
    }
    // a heading that is longer than its place lies over whatever stands next to it
    if (/^H[1-3]$/.test(e.tagName) && !dots) { const c = e.getBoundingClientRect(); if (b.left < c.left - 2 || b.right > c.right + 2) out.push(`longer than its place: «${t}» ${Math.round(b.width)} in ${Math.round(c.width)}`); }
    if (!dots && (b.left < left - 1 || b.right > right + 1)) out.push(`cut sideways: «${t}» ${Math.round(b.left)}..${Math.round(b.right)} in ${Math.round(left)}..${Math.round(right)}`);
    if (!free && (b.top < top - 7 || b.bottom > bottom + 7)) out.push(`cut up or down: «${t}» ${Math.round(b.top)}..${Math.round(b.bottom)} in ${Math.round(top)}..${Math.round(bottom)}`);
  }
  if (W > screen.width + 1) out.push(`the phone had to zoom out: ${W} > ${screen.width}`);
  if (document.scrollingElement.scrollWidth > W + 1) out.push(`the page is wider than the phone: ${document.scrollingElement.scrollWidth} > ${W}`);
  for (const b of root.querySelectorAll('button,a[href],input')) {
    const c = b.getBoundingClientRect(), name = (b.textContent.trim() || b.getAttribute('aria-label') || b.tagName).slice(0, 30);
    let free = page;
    for (let a = b.parentElement; a && !free; a = a.parentElement) free = scrolls(getComputedStyle(a));
    if (!c.width || getComputedStyle(b).visibility === 'hidden') continue;
    if (!free && (c.bottom > H + 1 || c.top < -1)) out.push(`button out of reach: «${name}»`);
    if (b.tagName !== 'A' && (c.width < 36 || c.height < 36)) out.push(`too small for a thumb: «${name}» ${Math.round(c.width)}×${Math.round(c.height)}`);
  }
  return [...new Set(out)];
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), o = args.indexOf('--out'), dir = o >= 0 ? args.splice(o, 2)[1] : null, url = args[0];
  if (!url) { console.error('node phones.mjs URL [--out FOLDER]'); process.exit(2); }
  if (dir) mkdirSync(dir, { recursive: true });
  const browser = await launch();
  let bad = 0;
  await Promise.all(Object.entries(SHAPES).map(async ([name, size]) => {
    const p = await phone(browser, url, { size });
    await sleep(1500);
    if (dir) await p.screenshot({ path: `${dir}/${name}.png` });
    const found = [...p.errors.map(e => `error: ${e}`), ...await lint(p)];
    bad += found.length;
    console.log(`${name} ${size.join('×')}: ${found.length ? `\n  ${found.join('\n  ')}` : 'fine'}`);
  }));
  await browser.close();
  process.exitCode = bad ? 1 : 0;
}
