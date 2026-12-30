#!/usr/bin/env node
/* Films a page that can draw any moment of itself. Needs Node 18, Playwright with Chromium, and ffmpeg.

   node film.cjs stills page.html                  one sheet: ten moments with their times
   node film.cjs stills page.html 0,1.2,4          these moments (a single one: in full size)
   node film.cjs check  page.html                  what a viewer would notice, measured
   node film.cjs render page.html out.mp4          also .gif, .webm and .mov (these two with a clear background)
        --sound music.wav  --from 2 --to 5  --fps 60  --width 480  --dither

   The page says what it is:     window.film = { width: 1080, height: 1920, seconds: 8, fps: 30, loop: true }
   and draws a moment on demand: window.seek = seconds => { ... }          (it may return a promise)
   If it has to load something:  window.ready = a promise                                                    */
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
const { spawn, spawnSync, execSync } = require('child_process');
const { createRequire } = require('module');

const die = text => { console.error('film: ' + text); process.exit(2); };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf', '.mp4': 'video/mp4', '.wasm': 'application/wasm' };

function playwright() {
  for (const from of [process.cwd() + '/', () => execSync('npm root -g').toString().trim() + '/'])
    try { return createRequire(typeof from === 'string' ? from : from())('playwright'); } catch { /* the next place */ }
  die('Playwright is not installed: npm install playwright && npx playwright install chromium');
}

function options(list) {
  const o = { rest: [] };
  for (let i = 0; i < list.length; i++) {
    if (!list[i].startsWith('--')) { o.rest.push(list[i]); continue; }
    const key = list[i].slice(2);
    if (!['sound', 'from', 'to', 'fps', 'width', 'dither'].includes(key)) die('unknown: --' + key);
    o[key] = key === 'dither' ? true : list[++i];
  }
  return o;
}

/* The page comes from a small server on this computer, so modules, fonts and pictures beside it load as on a site. */
async function open(file) {
  if (!file || !fs.existsSync(file)) die('no such page: ' + file);
  const root = path.dirname(path.resolve(file));
  const server = http.createServer((q, a) => {
    const f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0])));
    if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { a.writeHead(404); return a.end(); }
    a.writeHead(200, { 'content-type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(a);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const home = `http://127.0.0.1:${server.address().port}/`, faults = new Set();
  const browser = await playwright().chromium.launch();
  const url = home + encodeURIComponent(path.basename(file)) + '?render';
  async function page(film) {
    const context = await browser.newContext({ viewport: film ? { width: film.width, height: film.height } : { width: 1080, height: 1080 } });
    const p = await context.newPage();
    p.on('pageerror', e => faults.add('the page stops with: ' + e.message.split('\n')[0]));
    p.on('request', r => !r.url().startsWith(home) && /^https?:/.test(r.url()) && faults.add('fetched from the net, put it beside the page: ' + r.url().slice(0, 90)));
    p.on('requestfailed', r => r.url().startsWith(home) && faults.add('did not load: ' + r.url().replace(home, '').slice(0, 90)));
    p.on('response', r => r.status() >= 400 && !r.url().endsWith('favicon.ico') && faults.add('not found: ' + r.url().replace(home, '').slice(0, 90)));
    await p.goto(url);
    const got = await p.evaluate(async () => { await document.fonts.ready; await window.ready; return window.film && typeof window.seek === 'function' ? window.film : null; });
    if (!got) die([...faults].join('\n') + '\nthe page needs window.film and window.seek(seconds)');
    if (!film) { await context.close(); return got; }
    const wire = await context.newCDPSession(p);
    const shot = async (t, scale = 1, clear = false) => {
      await p.evaluate(async t => { await window.seek(t); await document.fonts.ready; }, t);
      if (clear) await wire.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
      const r = await wire.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true, clip: { x: 0, y: 0, width: film.width, height: film.height, scale } });
      return Buffer.from(r.data, 'base64');
    };
    return { p, shot };
  }
  const film = { fps: 30, loop: false, ...await page() };
  for (const k of ['width', 'height', 'seconds']) if (!(film[k] > 0)) die(`window.film needs ${k}`);
  return { film, faults, page: () => page(film), close: async () => { await browser.close(); server.close(); } };
}

/* Several pages draw at the same time; the pictures leave in their order. */
async function each(stage, times, scale, clear, take) {
  const n = Math.min(4, os.cpus().length, times.length), waiting = new Map();
  let next = 0, out = 0, going = Promise.resolve();
  const push = () => { while (waiting.has(out)) { const b = waiting.get(out); waiting.delete(out++); going = going.then(() => take(b)); } };
  await Promise.all(Array.from({ length: n }, async () => {
    const { shot } = await stage.page();
    while (next < times.length) { const i = next++; waiting.set(i, await shot(times[i], scale, clear)); push(); while (i - out > 40) await new Promise(r => setTimeout(r, 5)); }
  }));
  await going;
}

function ffmpeg(args) {
  const run = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args.map(String)], { stdio: ['pipe', 'pipe', 'inherit'] });
  run.on('error', () => die('ffmpeg is not installed'));
  const parts = [];
  run.stdout.on('data', d => parts.push(d));
  run.stdin.on('error', () => {});
  const done = new Promise((ok, no) => run.on('close', c => c ? no(new Error('ffmpeg ended with ' + c)) : ok(Buffer.concat(parts))));
  return { write: b => new Promise(r => run.stdin.write(b, r)), end: () => { run.stdin.end(); return done; } };
}
const FRAMES = ['-f', 'image2pipe', '-c:v', 'png'];

async function stills(file, list, out = 'stills.png') {
  const stage = await open(file), { film } = stage;
  const times = list ? list.split(',').map(Number) : Array.from({ length: 10 }, (_, i) => +(film.seconds * i / 9).toFixed(2));
  if (times.some(t => !(t >= 0))) die('times look like 0,1.2,4');
  if (times.length === 1) { const { shot } = await stage.page(); fs.writeFileSync(out, await shot(times[0])); } else {
    const wide = film.width > film.height, cols = Math.min(times.length, wide ? 4 : 5), w = wide ? 480 : 300;
    const stamp = times.map((t, i) => `drawtext=font=Sans:text='${t.toFixed(2)}':enable='eq(n,${i})':x=6:y=6:fontsize=22:fontcolor=white:box=1:boxcolor=black@0.7:boxborderw=5`).join(',');
    const sheet = ffmpeg([...FRAMES, '-framerate', 1, '-i', '-', '-vf', `scale=${w}:-2,${stamp},tile=${cols}x${Math.ceil(times.length / cols)}:padding=6:color=gray`, '-frames:v', 1, out]);
    await each(stage, times, 1, false, sheet.write);
    await sheet.end();
  }
  await stage.close();
  console.log(`${out}: ${times.join(', ')} s of ${film.seconds} s, ${film.width}x${film.height}`);
  stage.faults.forEach(f => console.log('  look at this: ' + f));
}

async function render(file, out, o) {
  const kind = path.extname(out || '').toLowerCase();
  if (!['.mp4', '.gif', '.webm', '.mov'].includes(kind)) die('the film ends in .mp4, .gif, .webm or .mov');
  if (o.sound && !fs.existsSync(o.sound)) die('no such sound: ' + o.sound);
  const stage = await open(file), { film } = stage, fps = +(o.fps || film.fps), from = +(o.from || 0), to = +(o.to || film.seconds);
  const times = Array.from({ length: Math.round((to - from) * fps) }, (_, i) => from + i / fps), length = times.length / fps;
  const size = o.width ? `scale=${o.width}:-2:flags=lanczos,` : '', clear = kind === '.webm' || kind === '.mov';
  const bt709 = `${size}scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv`;
  const args = {
    // a silent track goes in when there is no sound: some apps refuse a film without one
    '.mp4': [...(o.sound ? ['-i', o.sound] : ['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo']), '-map', '0:v', '-map', '1:a', '-vf', bt709, '-c:v', 'libx264', '-profile:v', 'high',
      '-preset', 'medium', '-crf', 16, '-maxrate', '20M', '-bufsize', '40M', '-g', fps, '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
      ...(o.sound ? ['-af', `apad,afade=t=out:st=${Math.max(length - 0.6, 0)}:d=0.6`] : []), '-c:a', 'aac', '-b:a', '192k', '-t', length, '-movflags', '+faststart'],
    '.gif': ['-filter_complex', `${size}split[a][b];[a]palettegen=max_colors=128:stats_mode=full[p];[b][p]paletteuse=dither=${o.dither ? 'sierra2_4a' : 'none'}`, '-loop', 0],
    '.webm': ['-vf', `${size}format=yuva420p`, '-c:v', 'libvpx-vp9', '-crf', 18, '-b:v', 0, '-auto-alt-ref', 0, '-row-mt', 1],
    '.mov': ['-vf', `${size}format=argb`, '-c:v', 'qtrle'],
  }[kind];
  const film_ = ffmpeg([...FRAMES, '-framerate', fps, '-i', '-', ...args, out]);
  await each(stage, times, 1, clear, film_.write);
  await film_.end();
  await stage.close();
  console.log(`${out}: ${length.toFixed(2)} s, ${times.length} frames, ${(fs.statSync(out).size / 1e6).toFixed(1)} MB`);
  stage.faults.forEach(f => console.log('  look at this: ' + f));
}

/* Runs in the page: every line of letters that can be seen now. */
function letters() {
  const seen = [], W = innerWidth, H = innerHeight;
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) {
    const e = n.parentElement, text = n.textContent.replace(/\s+/g, ' ').trim();
    if (!text || e.closest('script,style,[data-ok]')) continue;
    let shown = 1;
    for (let a = e; a; a = a.parentElement) { const s = getComputedStyle(a); shown *= s.display === 'none' || s.visibility === 'hidden' ? 0 : +s.opacity; }
    const range = document.createRange(); range.selectNodeContents(n);
    const r = range.getBoundingClientRect();
    if (shown < 0.5 || r.width < 1 || r.right <= 0 || r.bottom <= 0 || r.left >= W || r.top >= H) continue;
    const own = e.getBoundingClientRect(), size = parseFloat(getComputedStyle(e).fontSize) * (e.offsetWidth ? own.width / e.offsetWidth : 1);
    const line = e.closest('p,h1,h2,h3,h4,li,[data-line]') || (getComputedStyle(e).display.startsWith('inline') && e.parentElement) || e;
    line.__film ??= 'x' + (window.__films = (window.__films || 0) + 1);
    seen.push({ id: line.__film, text: line.textContent.replace(/\s+/g, ' ').trim(), size, box: [r.left, r.top, r.right, r.bottom].map(Math.round),
      single: /^[\u0620-\u064A\u066E-\u06D3]$/.test(text) && [e.previousElementSibling, e.nextElementSibling].some(x => x && /^[\u0620-\u064A\u066E-\u06D3]$/.test(x.textContent.trim())) });
  }
  return { seen, canvas: !!document.querySelector('canvas') };
}

async function check(file) {
  const stage = await open(file), { film, faults } = stage, step = Math.max(0.2, film.seconds / 200), W = 160, H = Math.round(160 * film.height / film.width);
  const times = []; for (let t = 0; t < film.seconds - 1e-6; t += step) times.push(+t.toFixed(3));
  const again = +(film.seconds * 0.37).toFixed(3), all = [...times, film.seconds, again], short = Math.min(film.width, film.height), found = [...faults];
  const raw = async list => {
    const f = ffmpeg([...FRAMES, '-i', '-', '-vf', `scale=${W}:${H}:flags=area,format=gray`, '-fps_mode', 'passthrough', '-f', 'rawvideo', '-']);
    await each(stage, list, 1, false, f.write);
    const b = await f.end(); return list.map((_, i) => b.subarray(i * W * H, (i + 1) * W * H));
  };
  const lines = new Map(); let canvas = false;
  const readText = async () => {
    const { p } = await stage.page();
    for (const t of times) {
      await p.evaluate(t => window.seek(t), t);
      const got = await p.evaluate(letters); canvas ||= got.canvas;
      for (const x of got.seen) {
        const l = lines.get(x.id) || { text: '', size: 0, shown: new Set(), cut: 0, last: '', single: false }; lines.set(x.id, l);
        if (x.text.length > l.text.length) l.text = x.text;
        l.size = Math.max(l.size, x.size); l.shown.add(t); l.single ||= x.single;
        const [a, b, c, d] = x.box, at = x.box.join(), out = a < -1 || b < -1 || c > film.width + 1 || d > film.height + 1;
        l.cut += out && l.last === at ? 1 : 0; l.last = at;
      }
    }
  };
  const lone = async () => { const { shot } = await stage.page(); await shot(film.seconds * 0.8); await shot(0); return shot(again); };       // the same moment, reached another way
  const [pictures, , second] = await Promise.all([raw(all), readText(), lone()]);
  const f = ffmpeg([...FRAMES, '-i', '-', '-vf', `scale=${W}:${H}:flags=area,format=gray`, '-f', 'rawvideo', '-']); await f.write(second);
  const other = await f.end();
  await stage.close();
  const apart = (a, b) => { let s = 0, top = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); s += d; if (d > top) top = d; } return { mean: s / a.length, top }; };
  const empty = b => { let lo = 255, hi = 0; for (const v of b) { if (v < lo) lo = v; if (v > hi) hi = v; } return hi - lo < 10; };
  const spans = (test, least) => { const r = []; let a = null; for (let i = 0; i <= times.length; i++) { const yes = i < times.length && test(i); if (yes && a === null) a = i; if (!yes && a !== null) { const t0 = times[a], t1 = i < times.length ? times[i] : film.seconds; if (t1 - t0 >= least) r.push([t0, t1]); a = null; } } return r; };
  const round = x => x.toFixed(1);
  if (empty(pictures[0])) found.push('the first picture is empty; it is the one shown before anybody presses play');
  for (const [a, b] of spans(i => empty(pictures[i]), 0.5)) if (a > 0) found.push(`nothing to see from ${round(a)} to ${round(b)} s`);
  for (const [a, b] of spans(i => i > 0 && !empty(pictures[i]) && apart(pictures[i], pictures[i - 1]).top < 3, 3)) found.push(`nothing moves from ${round(a)} to ${round(b)} s`);
  if (apart(pictures[times.length + 1], other).top > 6) found.push('the same second looks different the second time: chance, a timer, or an animation that runs by itself');
  if (film.loop && apart(pictures[times.length], pictures[0]).mean > 0.3) found.push(`the end does not meet the beginning (${apart(pictures[times.length], pictures[0]).mean.toFixed(1)} grey steps apart), the loop will jump`);
  for (const l of lines.values()) {
    const name = `«${l.text.slice(0, 40)}»`, words = l.text.split(' ').length, time = l.shown.size * step, need = words < 3 ? 0.4 : 0.75 * (0.5 + 0.3 * words);
    if (l.size < short * 0.026) found.push(`${name} is ${Math.round(l.size)} px, too small on a phone (from ${Math.ceil(short * 0.026)} px)`);
    if (time < need) found.push(`${name} can be read for ${round(time)} s, ${words} words need ${round(need)} s`);
    if (l.cut > 1) found.push(`${name} is cut off by the edge`);
    if (l.single) found.push(`${name}: Arabic cut into single letters, they no longer join; move whole words`);
  }
  console.log(`check: ${film.width}x${film.height}, ${film.seconds} s, ${lines.size} lines of text${canvas ? '; letters on a canvas are not measured, look at the stills' : ''}`);
  found.forEach(x => console.log('  look at this: ' + x));
  console.log(found.length ? `  ${found.length} thing(s) found` : '  nothing found');
  process.exitCode = found.length ? 1 : 0;
}

(async () => {
  const [what, ...list] = process.argv.slice(2), o = options(list), [page, second, third] = o.rest;
  if (what === 'stills') await stills(page, second, third);
  else if (what === 'render') await render(page, second, o);
  else if (what === 'check') await check(page);
  else { console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0].replace(/^[\s\S]*?\/\* /, '')); process.exit(what ? 2 : 0); }
})().catch(e => die(e.message));
