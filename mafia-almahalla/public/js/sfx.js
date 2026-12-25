// Sounds of «مافيا المحلة»: every phone works them out itself. No audio files, no imports, nothing to download.
//
//   play('slap')                                      { gain: .4 } on anything: further away, somebody else's face
//   play('ouch', { face: '1532', g: 'f' })            a voice per face; g ('m' | 'f') is surer than guessing by the face
//   play('drum', { ms: 1800 })                        ms also for flap, fling and fuse: as long as the picture moves
//   play('clock', { n: 7 })                           once a second; n seconds are left
//   play('join', { n: 3 })   play('deal', { n: 8 })   which seat; how many cards
const LEVEL = 0.85;
let ctx, bus, hall, hiss, out, far, off = false;
const live = [], last = {};

export const muted = () => off;
/** The game remembers it; call this once at the start. */
export function setMute(on) {
  off = !!on;
  if (bus) bus.gain.setTargetAtTime(off ? 0 : LEVEL, ctx.currentTime, 0.02);
}
/** Phones let sound start from a real touch only. Safe to call as often as you like. */
export function unlock() {
  if (!ctx) {
    const A = window.AudioContext ?? window.webkitAudioContext;
    if (!A) return;
    ctx = new A();
    const press = (...v) => { const c = ctx.createDynamicsCompressor(); ['threshold', 'knee', 'ratio', 'attack', 'release'].forEach((k, i) => { c[k].value = v[i]; }); return c; };
    bus = ctx.createGain();
    bus.gain.value = off ? 0 : LEVEL;
    const roof = ctx.createWaveShaper(); // round above .7 and never over .92: the first millisecond slips past any compressor
    roof.curve = Float32Array.from({ length: 2049 }, (_, i) => { const x = i / 1024 - 1, a = Math.abs(x); return a < 0.7 ? x : Math.sign(x) * (0.7 + 0.26 * Math.tanh((a - 0.7) / 0.26)); });
    bus.connect(press(-15, 24, 5, 0.003, 0.2)).connect(press(-2, 0, 20, 0.001, 0.08)).connect(roof).connect(ctx.destination); // twelve slippers at once must not crackle
    hiss = make(2, x => { for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; });
    // the walls of a narrow alley: five clear answers, then a tail that loses its high notes first
    hall = ctx.createConvolver();
    hall.buffer = make(1.2, (x, R) => {
      for (let i = 0, l = 0; i < x.length; i++) { const t = i / R; l += (Math.random() * 2 - 1 - l) * (0.08 + 0.7 * Math.exp(-6 * t)); x[i] = t < 0.012 ? 0 : l * Math.exp(-5.5 * t); }
      [0.017, 0.9, 0.031, -0.7, 0.053, 0.6, 0.086, -0.5, 0.131, 0.4].forEach((t, i, a) => { if (i % 2 < 1) x[t * R | 0] += 2 * a[i + 1]; });
    });
    hall.connect(bus);
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
for (const e of ['pointerup', 'touchend', 'keydown']) addEventListener(e, unlock, { passive: true, capture: true });
/** Everything stops in the middle. */
export const hush = () => { for (const c of live.splice(0)) c.disconnect(); };
// whoever looks away hears nothing, and nothing waits for his return
document.addEventListener('visibilitychange', () => { if (document.hidden) hush(); });

/* ---------- bricks ---------- */

const rnd = (a, b) => a + Math.random() * (b - a);
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i / n, i));
const make = (sec, fill) => { const b = ctx.createBuffer(1, Math.ceil(sec * ctx.sampleRate), ctx.sampleRate); fill(b.getChannelData(0), ctx.sampleRate); return b; };
/** A number, or a road: [second, value, second, value ...]. Never 0, the ramps are exponential. */
const go = (p, t, v) => { v = [v].flat(); if (v.length < 2) v.unshift(0); for (let i = 0; i < v.length; i += 2) p[i ? 'exponentialRampToValueAtTime' : 'setValueAtTime'](v[i + 1], t + v[i]); };
/** `wet`: how much of it the walls give back. */
function send(node, wet) {
  node.connect(out);
  if (wet) { const g = ctx.createGain(); g.gain.value = wet; node.connect(g).connect(far); }
}
function shaken(param, t, dur, depth, rate) {
  const l = ctx.createOscillator(), d = ctx.createGain();
  go(l.frequency, t, rate); go(d.gain, t, depth);
  l.connect(d).connect(param); l.start(t); l.stop(t + dur);
}
/** From a source to the ear: a filter that may move, a flutter ([how deep, how often]), a loudness that dies away. */
function body(src, at, dur, { vol = 0.3, a = 0.003, hold = a, cut, kind = 'lowpass', q = 1, beat, wet } = {}) {
  const t = ctx.currentTime + at, g = ctx.createGain();
  let n = src;
  if (cut) { const k = ctx.createBiquadFilter(); k.type = kind; k.Q.value = q; go(k.frequency, t, cut); n = n.connect(k); }
  if (beat) { const m = ctx.createGain(); m.gain.value = 1 - beat[0]; shaken(m.gain, t, dur, ...beat); n = n.connect(m); }
  go(g.gain, t, vol.length ? vol : [0, 1e-4, a, vol, Math.max(hold, a + 1e-4), vol, dur, 1e-4]);
  send(n.connect(g), wet);
  src.start(t, src.loop ? Math.random() : 0); src.stop(t + dur + 0.03);
}
/** A note. `wob`: [how many Hz, how often] it trembles. */
function tone(at, dur, f, { type = 'sine', wob, ...o } = {}) {
  const s = ctx.createOscillator(), t = ctx.currentTime + at;
  s.type = type; go(s.frequency, t, f);
  if (wob) shaken(s.frequency, t, dur, ...wob);
  body(s, at, dur, o);
}
/** Air through a filter. */
function air(at, dur, o) {
  const s = ctx.createBufferSource();
  s.buffer = hiss; s.loop = true;
  body(s, at, dur, { kind: 'bandpass', ...o });
}
const buffer = (at, b, vol, wet, rate = 1) => { const s = ctx.createBufferSource(); s.buffer = b; go(s.playbackRate, ctx.currentTime + at, rate); body(s, at, b.duration / 0.5, { vol: [0, vol], wet }); };
/** Things that are struck: [second, Hz, seconds to die, loudness, seconds of scratching]. All in one buffer: cheaper for a phone than a hundred nodes. */
function struck(at, hits, vol = 1, wet = 0) {
  buffer(at, make(Math.max(...hits.map(h => h[0] + h[2] * 7 + (h[4] ?? 0))) + 0.01, (x, R) => {
    for (const [t, f, d, v, b = 0] of hits) {
      const n = (d * 7 + b) * R | 0, y = new Float32Array(n), r = Math.exp(-1 / (d * R)), k = 2 * r * Math.cos(2 * Math.PI * f / R), from = t * R | 0;
      let p = 0, c = 0, top = 1e-6;
      for (let i = 0; i < n; i++) { const z = k * c - r * r * p + (i > b * R ? 0 : b ? Math.random() * 2 - 1 : 1); p = c; y[i] = c = z; top = Math.max(top, Math.abs(z)); }
      for (let i = 0; i < n && from + i < x.length; i++) x[from + i] += y[i] * v / top;
    }
  }), vol, wet);
}
/** The same thing hopping until it lies still. */
const hop = (parts, gap, n, keep = 0.68, tired = 0.72) => many(n, (_, i) => parts.map(([t, f, d, v, b]) => [t + gap * (1 - keep ** i) / (1 - keep), f * rnd(0.97, 1.03), d, v * tired ** i, b])).flat();
/** Strings: [second, Hz, seconds, loudness]. `soft` 0..1 is the finger, 0 the plectrum. */
function strings(at, notes, { vol = 0.5, soft = 0.3, wet = 0, rate } = {}) {
  buffer(at, make(Math.max(...notes.map(n => n[0] + n[2])) + 0.02, (x, R) => {
    for (const [t, f, d, v] of notes) {
      const N = R / f - 1 | 0, frac = R / f - N - 0.5, c = (1 - frac) / (1 + frac), n = d * R | 0, y = new Float32Array(n), e = new Float32Array(N), from = t * R | 0, g = 0.001 ** (1 / (f * d * 1.4));
      let l = 0, was = 0, ax = 0, ay = 0;
      for (let i = 0; i < N; i++) e[i] = l += (Math.random() * 2 - 1 - l) * (1 - soft);
      for (let i = 0; i < n; i++) {
        const z = y[i - N] || 0, m = (z + was) / 2, w = c * (m - ay) + ax; // the round trip: a little duller every time, and exactly in tune
        was = z; ax = m; ay = w;
        y[i] = w * g + (i < N ? e[i] - (e[i - (N / 6 | 0)] || 0) : 0);
        x[from + i] += y[i] * v * Math.min(1, (n - i) / 400);
      }
    }
  }), vol, wet, rate);
}
/** Whatever `fn` makes is pressed against the ceiling together: deep sounds get edges that a small loudspeaker can play. */
function crush(k, vol, wet, fn) {
  const was = out, c = ctx.createWaveShaper(), g = ctx.createGain();
  c.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * k));
  g.gain.value = vol; c.connect(g); send(g, wet);
  out = c; fn(); out = was;
}

/* ---------- throats ---------- */

// where a grown man's mouth puts the weight; a woman's is a seventh shorter
const MOUTH = { a: [740, 1180, 2550, 3500], e: [500, 1800, 2500, 3500], i: [320, 2200, 2950, 3600], o: [520, 900, 2450, 3350], u: [360, 820, 2350, 3300], m: [270, 1100, 2200, 3200] };
/** `parts`: [sound, seconds, pitch at its start, at its end, loudness]; x is «خ», h breath, f «ف», t «تچ», - nothing. */
function voice(at, { f0, size = 1, grit = 0.3 }, parts, vol = 0.8, wet = 0) {
  const o = ctx.createOscillator(), half = ctx.createOscillator(), low = ctx.createGain(), lips = ctx.createGain(), nerve = ctx.createBufferSource(), ng = ctx.createGain(), t0 = ctx.currentTime + at;
  o.type = half.type = 'sawtooth'; low.gain.value = grit; half.connect(low);
  nerve.buffer = hiss; nerve.loop = true; nerve.playbackRate.value = 30 / ctx.sampleRate; ng.gain.value = 30; // nobody holds a note like a machine
  nerve.connect(ng); ng.connect(o.detune); ng.connect(half.detune);
  const F = [[7, 1], [9, -0.75], [11, 0.5], [12, -0.25]].map(([q, v]) => {
    const b = ctx.createBiquadFilter(), g = ctx.createGain();
    b.type = 'bandpass'; b.Q.value = q; g.gain.value = v;
    o.connect(b); low.connect(b); b.connect(g).connect(lips);
    return b.frequency;
  });
  let t = t0;
  lips.gain.setValueAtTime(1e-4, t);
  parts.forEach(([v, d, p0 = 1, p1 = p0, loud = 1], i) => {
    const w = MOUTH[v], here = t - ctx.currentTime, s = vol * loud;
    if (v === 'x') air(here, d, { cut: 1500 * size, q: 1.6, vol: [0, 1e-4, 0.015, 0.7 * s, d * 0.6, 0.45 * s, d, 1e-4], beat: [0.4, 34], wet });
    if (v === 'h') air(here, d, { cut: 1300 * size, q: 0.7, vol: [0, 1e-4, d * 0.4, 0.2 * s, d, 1e-4], wet });
    if (v === 'f') air(here, d, { cut: [0, 2400, d, 3800], q: 0.8, vol: [0, 1e-4, 0.03, 0.22 * s, d, 1e-4], wet });
    if (v === 't') tch(here, s * 0.45);
    if (w) {
      const glide = parts[i - 1]?.[0] in MOUTH, more = parts[i + 1]?.[0] in MOUTH, up = t + Math.min(0.016, d / 3);
      for (const [x, k] of [[o, 1], [half, 0.5]]) { x.frequency.setValueAtTime(f0 * p0 * k, t); x.frequency.linearRampToValueAtTime(f0 * p1 * k, t + d); }
      F.forEach((f, j) => { if (glide) f.linearRampToValueAtTime(w[j] * size, t + d * 0.6); else f.setValueAtTime(w[j] * size, t); f.setValueAtTime(w[j] * size, t + d); });
      if (!glide) lips.gain.setValueAtTime(1e-4, t);
      lips.gain.linearRampToValueAtTime(s, up);
      lips.gain.setValueAtTime(s, t + d * (more ? 1 : 0.6));
      if (!more) lips.gain.linearRampToValueAtTime(1e-4, t + d);
    }
    t += d;
  });
  send(lips, wet);
  for (const x of [o, half, nerve]) { x.start(t0); x.stop(t + 0.05); }
}
/** «تچ»: the tongue leaves the teeth. */
const tch = (at, v = 1) => struck(at, [[0, 1500, 0.006, 0.5, 0.004], [0, 3300, 0.006, 0.7, 0.007], [0.003, 4900, 0.005, 0.5, 0.008]], v);
const CRIES = [
  [['a', 0.2, 1.3, 1], ['x', 0.18]],                                        // آخ
  [['o', 0.07, 1.15, 1.12], ['u', 0.17, 1.1, 0.8], ['f', 0.2]],             // أوف
  [['e', 0.1, 1.2, 1.4], ['i', 0.17, 1.4, 0.95]],                           // إي!
  [['a', 0.13, 1.45, 1.3], ['i', 0.18, 1.3, 0.85]],                         // آي
  [['h', 0.05], ['a', 0.24, 0.95, 1.5]],                                    // ها؟!
  [['o', 0.1, 1.2, 1.15], ['h', 0.06], ['o', 0.26, 1.05, 0.72]],            // أوهو
  [['t', 0.12], ['a', 0.09, 1.15, 1.1], ['m', 0.2, 1, 0.75, 0.9]],          // تچ، أم
];
/** Everybody keeps his voice: moustaches and beards talk low, the eyes choose the word. */
function who({ face = '0000', g }) {
  const [c, e, m, h] = [...`${face}0000`].map(x => parseInt(x, 36) || 0), hairy = [2, 3, 4, 9].includes(m);
  const lady = g ? g === 'f' : !hairy && ([3, 4, 5, 9].includes(h) || m === 7), k = (m * 5 + h * 3 + c) % 7 / 6 * (hairy && !lady ? 0.4 : 1);
  return { f0: (lady ? 180 + 60 * k : 92 + 56 * k) * rnd(0.97, 1.03), size: lady ? 1.13 + 0.07 * k : 0.92 + 0.12 * k, grit: lady ? 0.12 : 0.55 - 0.35 * k, cry: CRIES[(e + c * 3) % CRIES.length] };
}
/** «هلهولة»: the tongue goes ten times a second, and hurries. */
function halhoola(at, len) {
  for (const [f, d, v] of [[940, 0, 1], [1040, 0.09, 0.7], [860, 0.2, 0.7]]) {
    const n = len - d, o = { type: 'sawtooth', wob: [f * 0.05, [0, 8.6 + d * 5, n, 11.5]], beat: [0.42, [0, 8.6 + d * 5, n, 11.5]], q: 5, kind: 'bandpass' }, up = [0, f * 0.7, 0.22, f * 1.06, n - 0.2, f, n, f * 1.35];
    tone(at + d, n, up, { ...o, cut: f * 1.12, vol: [0, 1e-4, 0.12, 0.3 * v, n - 0.1, 0.26 * v, n, 1e-4], wet: 0.25 });
    tone(at + d, n, up, { ...o, cut: 2900, vol: [0, 1e-4, 0.12, 0.26 * v, n - 0.1, 0.22 * v, n, 1e-4], wet: 0.25 });
  }
}

/* ---------- a small band ---------- */

const D = 293.66, st = n => D * 2 ** (n / 12); // everything that sings is in D, so nothing quarrels
const DUM = [[0, 118, 0.09, 0.45], [0, 236, 0.06, 0.6], [0, 420, 0.035, 0.8, 0.004], [0, 830, 0.016, 0.45, 0.004]];
const TAK = [[0, 930, 0.02, 0.8, 0.002], [0, 1490, 0.014, 0.5, 0.002], [0, 2750, 0.007, 0.6, 0.002], [0, 4400, 0.004, 0.3, 0.001]];
const KA = [[0, 1180, 0.012, 0.5, 0.002], [0, 3300, 0.006, 0.5, 0.002]];
const hit = (parts, t, v = 1) => parts.map(([s, f, d, w, b]) => [t + s, f, d, w * v, b]);
const snap = (at, v = 1) => struck(at, [[0, 1750, 0.005, 0.9, 0.003], [0.001, 2650, 0.004, 0.8, 0.003], [0.009, 1300, 0.006, 0.4, 0.002]], v, 0.6);
const vibes = (at, f, v = 0.3, d = 0.5, wet = 0.3) => struck(at, [[0, f, d, 1], [0, f * 4, d * 0.3, 0.22], [0, f * 10, d * 0.06, 0.08], [0, 1900, 0.002, 0.1, 0.001]], v, wet);
/** Brass with a hand before the bell; the brighter the louder. */
const brass = (at, dur, notes, vol = 0.14, open = 2600, o = {}) => notes.forEach(n => [-4, 4].forEach(c => tone(at, dur, [n].flat().map((x, i, a) => (a.length > 1 && i % 2 < 1 ? x : st(x + c / 100))), { type: 'sawtooth', vol, a: 0.02, hold: dur * 0.6, cut: [0, 500, 0.05, open, dur, open * 0.35], q: 1.2, wet: 0.25, ...o })));

/* ---------- the book ---------- */

const BOOK = {
  __proto__: null,

  /* what flies, and what it does to a face */
  flap: ({ ms = 520 }) => { // sole over strap over sole, nearer and quicker
    for (let i = 0, t = 0; i < 6; i++) {
      const k = (i + 1) / 6;
      air(t, 0.09, { cut: [0, 380 + 250 * k, 0.045, 900 + 1100 * k, 0.09, 420 + 300 * k], q: 1.3, vol: [0, 1e-4, 0.045, 0.75 * k, 0.09, 1e-4] });
      struck(t + 0.045, [[0, 850 + 200 * k, 0.005, 0.16 * k, 0.002]]);
      t += (0.13 - 0.018 * i) * ms / 520;
    }
  },
  slap: () => {
    const p = rnd(0.94, 1.07);
    struck(0, [[0, 930 * p, 0.013, 0.95, 0.006], [0, 1750 * p, 0.008, 0.8, 0.004], [0, 3300 * p, 0.005, 0.7, 0.003], [0, 430 * p, 0.02, 0.7, 0.004]], 0.72, 0.05);
    air(0, 0.05, { kind: 'highpass', cut: 1200, vol: 0.7, a: 0.0008 });
    air(0.012, 0.09, { cut: [0, 1300, 0.07, 3400], q: 4, vol: 2.4, a: 0.008, hold: 0.045 }); // wet
    air(0.1, 0.045, { cut: [0, 2600, 0.04, 1500], q: 5, vol: 0.7 });           // and it comes off again
  },
  fling: ({ ms = 340 }) => {
    const s = ms / 1000, v = [0, 1e-4, s * 0.45, 0.16, s, 1e-4];
    struck(0, [[0, 5200, 0.05, 0.1], [0, 7400, 0.035, 0.06]]);
    tone(0, s, [0, 2600, s * 0.45, 4300, s, 3100], { vol: v, wob: [[0, 60, s * 0.45, 320, s, 120], 34] });
    air(0, s, { cut: [0, 2400, s * 0.45, 6200, s, 3400], q: 5, vol: [0, 1e-4, s * 0.45, 0.8, s, 1e-4] });
  },
  stick: () => {
    struck(0, [[0, 310, 0.02, 0.9, 0.002], [0, 660, 0.015, 0.9, 0.002], [0, 1240, 0.008, 0.8, 0.002], [0, 2900, 0.003, 0.7, 0.001]], 0.9, 0.12);
    tone(0.03, 0.8, 74, { type: 'sawtooth', wob: [[0, 9, 0.8, 1], 13], kind: 'bandpass', cut: [0, 2700, 0.8, 1700], q: 2.5, vol: [0, 1e-4, 0.02, 0.9, 0.8, 1e-4] });
    struck(0.03, [[0, 1510, 0.16, 0.16], [0, 3890, 0.09, 0.1]]);
  },
  cock: () => {
    air(0.02, 0.08, { cut: [0, 3000, 0.08, 5200], q: 2, vol: 0.1 });
    struck(0, [[0, 2300, 0.004, 0.7, 0.002], [0, 3900, 0.006, 0.5, 0.001], [0, 1150, 0.008, 0.5, 0.002], ...hit([[0, 1650, 0.009, 1, 0.003], [0, 2750, 0.007, 0.7, 0.002], [0, 5200, 0.012, 0.35], [0, 780, 0.014, 0.7, 0.003]], 0.105)], 0.7, 0.03);
  },
  bang: () => {
    crush(7, 0.55, 0.5, () => {
      air(0, 0.5, { kind: 'lowpass', cut: [0, 9000, 0.03, 4200, 0.16, 900, 0.5, 300], vol: [0, 0.6, 0.012, 0.6, 0.07, 0.16, 0.5, 1e-4] });
      tone(0, 0.16, [0, 620, 0.05, 210, 0.16, 90], { type: 'triangle', vol: 0.7 });
    });
    // the bullet goes on without us: a wall, another wall, a gutter, and somebody's cat three streets away
    [[0.16, 3300, 0.42, 0.2, 0.8], [0.66, 2700, 0.32, 0.1, 1.5], [1.04, 2250, 0.24, 0.05, 2.5]].forEach(([t, f, d, v, wet]) => {
      struck(t, [[0, f * 0.8, 0.03, v * 1.5, 0.001], [0, f * 1.9, 0.02, v]], 1, wet);
      tone(t, d, [0, f * 0.7, 0.02, f, d, f * 0.42], { vol: [0, 1e-4, 0.02, v, d, 1e-4], wob: [[0, f * 0.05, d, f * 0.015], [0, 58, d, 24]], wet });
    });
    voice(1.42, { f0: 520, size: 1.5, grit: 0.1 }, [['i', 0.08, 1, 1.3], ['a', 0.16, 1.35, 1.2], ['u', 0.2, 1.1, 0.75]], 0.1, 2);
  },
  click: () => struck(0, [[0, 2100, 0.004, 0.7, 0.0015], [0, 3700, 0.003, 0.4, 0.001], [0.028, 1500, 0.004, 0.35, 0.001]], 0.7),
  pin: () => {
    air(0, 0.05, { cut: [0, 3500, 0.05, 6500], q: 2, vol: 0.2 });
    struck(0.05, [[0, 2200, 0.004, 0.5, 0.001], [0, 3150, 0.11, 0.5], [0, 5080, 0.07, 0.3], [0, 8200, 0.04, 0.12], ...hop([[0.2, 2600, 0.02, 0.25], [0.2, 4300, 0.015, 0.15]], 0.09, 3)], 0.36, 0.1);
  },
  fuse: ({ ms = 700 }) => {
    const s = ms / 1000;
    air(0, s, { kind: 'highpass', cut: [0, 2600, s, 4200], vol: [0, 0.06, s * 0.9, 0.15, s, 1e-4] });
    struck(0, many(24, k => [k * s * 0.95, rnd(1800, 5200), 0.002, rnd(0.05, 0.4) * (0.4 + k), 0.002]), 0.4);
  },
  boom: () => {
    crush(9, 0.46, 0.4, () => {
      air(0, 1.1, { kind: 'lowpass', cut: [0, 5200, 0.05, 2400, 0.3, 700, 1.1, 220], q: 0.7, vol: [0, 0.9, 0.05, 0.9, 0.3, 0.25, 1.1, 1e-4] });
      tone(0, 0.5, [0, 260, 0.08, 120, 0.5, 44], { vol: 0.9 });
    });
    struck(0.32, many(34, () => { const t = Math.random() ** 1.5; return [t, rnd(380, 2100), rnd(0.004, 0.016), (1.1 - t) * rnd(0.2, 0.8) ** 2, 0.003]; }), 0.7, 0.3); // stones
    struck(1.62, hop([[0, 2950, 0.05, 0.3], [0, 5200, 0.03, 0.2], [0, 1700, 0.003, 0.3, 0.001]], 0.17, 7), 0.7, 0.2);                                        // and, late, the smallest thing of all
  },
  seeds: () => { // it was a pomegranate
    air(0, 0.2, { kind: 'lowpass', cut: [0, 4200, 0.2, 500], q: 5, vol: 0.8, hold: 0.07 });
    struck(0, [[0, 520, 0.02, 0.8, 0.006], [0, 1150, 0.012, 0.8, 0.006], [0, 2400, 0.006, 0.6, 0.004], ...many(12, k => [0.01 + k * 0.12, rnd(1400, 4000), 0.003, rnd(0.1, 0.4), 0.003])], 0.66, 0.1);
    struck(0.16, many(46, k => [k ** 1.3 * 1.2 + rnd(0, 0.03), rnd(1800, 3800), rnd(0.0025, 0.006), rnd(0.15, 0.6) * (1.15 - k), 0.001]), 0.5, 0.15);
  },
  splat: () => {
    air(0, 0.22, { kind: 'lowpass', cut: [0, 3200, 0.2, 420], q: 6, vol: 0.85, hold: 0.07 });
    struck(0, [[0, 380, 0.02, 0.8, 0.008], [0, 900, 0.012, 0.8, 0.008], [0, 2100, 0.006, 0.5, 0.006]], 0.66, 0.1);
    [[0.07, 420], [0.12, 560], [0.3, 760], [0.42, 980]].forEach(([t, f], i) => tone(t, 0.05, [0, f, 0.04, f * 1.9], { vol: 0.24 - i * 0.04 })); // it runs down
  },
  sparkle: () => strings(0, [0, 4, 7, 11, 14, 19].map((n, i) => [i * 0.055, st(n + 12), 0.9, 0.7 + i * 0.05]), { vol: 0.3, soft: 0.5, wet: 0.4 }),
  hat: () => {
    air(0, 0.26, { cut: [0, 480, 0.2, 1900], q: 1.2, vol: [0, 1e-4, 0.1, 0.8, 0.26, 1e-4] });
    [0.2, 0.32, 0.43, 0.53].forEach((t, i) => air(t, 0.09, { cut: [0, 600, 0.045, 1100, 0.09, 600], q: 2, vol: [0, 1e-4, 0.045, 0.3 - i * 0.04, 0.09, 1e-4] }));
    struck(0.66, hop([[0, 300, 0.02, 0.8, 0.006], [0, 620, 0.012, 0.7, 0.005], [0, 1400, 0.004, 0.3, 0.004]], 0.13, 6, 0.7, 0.62), 0.8, 0.1);
  },
  glasses: () => {
    struck(0, [[0, 1800, 0.004, 0.5, 0.002], [0, 3100, 0.012, 0.3]], 0.7);
    air(0.32, 0.12, { kind: 'highpass', cut: 3200, vol: 0.4 });
    struck(0.32, [...many(16, k => [k * k * 0.3, rnd(2100, 7000), rnd(0.02, 0.09), rnd(0.1, 0.35) * (1.2 - k), k < 0.3 ? 0.001 : 0]), [0, 1300, 0.006, 0.7, 0.002]], 0.7, 0.2);
    struck(0.78, hop([[0, 4100, 0.05, 0.2], [0, 6700, 0.03, 0.1]], 0.12, 6), 0.7, 0.2);
  },
  duck: () => {
    air(0, 0.26, { cut: [0, 2800, 0.24, 700], q: 1, vol: [0, 1e-4, 0.07, 0.9, 0.26, 1e-4] });
    [[0.3, 0.1, 7, 7], [0.43, 0.26, 4, 3]].forEach(([t, d, a, b]) => tone(t, d, [0, st(a), d, st(b)], { type: 'sawtooth', kind: 'bandpass', cut: [0, 600, d * 0.4, 1700, d, 700], q: 2.5, vol: 0.4, a: 0.012, hold: d * 0.5 }));
  },
  ouch: o => { const w = who(o); voice(0.03, w, w.cry, w.size > 1.1 ? 1 : 1.5, 0.08); },

  /* the show */
  tap: () => struck(0, [[0, 1250, 0.006, 0.8], [0, 2600, 0.003, 0.3]], 0.25),
  // the same for every card and every role, or the ear next to you learns something
  flip: () => { air(0, 0.09, { cut: [0, 1200, 0.08, 3600], q: 0.9, vol: 0.2, a: 0.04 }); struck(0.075, [[0, 1700, 0.004, 0.5, 0.003], [0, 3400, 0.003, 0.4, 0.002]], 0.44); },
  unflip: () => { air(0.01, 0.1, { cut: [0, 3400, 0.09, 1000], q: 0.9, vol: 0.25, a: 0.02 }); struck(0.1, [[0, 900, 0.005, 0.5, 0.003], [0, 1900, 0.003, 0.3, 0.002]], 0.3); },
  join: ({ n = 0 }) => { const s = [0, 2, 4, 7, 9][n % 5] + 12 * (n / 5 % 2 | 0); vibes(0, st(s), 0.11, 0.1, 0.05); vibes(0.1, st(s + 7), 0.12, 0.13, 0.05); },
  bye: () => { vibes(0, st(7), 0.13, 0.1, 0.05); vibes(0.11, st(0), 0.13, 0.12, 0.05); struck(0.3, [[0, 260, 0.02, 0.6, 0.004], [0, 540, 0.012, 0.5, 0.004]], 0.3); },
  deal: ({ n = 6 }) => { for (let i = 0, t = 0; i < Math.min(n, 14); i++, t += Math.max(0.055, 0.12 - i * 0.008)) { air(t, 0.085, { cut: [0, 2600, 0.08, 1100], q: 1.1, vol: 0.36, a: 0.02 }); struck(t + 0.07, [[0, 620, 0.006, 0.4, 0.003], [0, 1700, 0.003, 0.3, 0.002]], 0.48); } },
  nightfall: () => {
    [0, 3, 7, 14].forEach((s, i) => tone(i * 0.05, 1.9, [0, st(s), 0.5, st(s), 1.8, st(s - 5)], { type: 'triangle', cut: [0, 2600, 1.8, 420], vol: [0, 1e-4, 0.25, 0.2, 1.9, 1e-4], wet: 0.4 }));
    air(0, 2, { cut: [0, 900, 1, 500, 2, 380], q: 0.8, vol: [0, 1e-4, 0.7, 0.2, 2, 1e-4] });
    [1.45, 2.05].forEach(t => many(3, (_, i) => tone(t + i * 0.045, 0.03, 4300, { vol: 0.09, a: 0.008 }))); // crickets
  },
  dawn: () => {
    [0, 4, 7, 14].forEach((s, i) => tone(i * 0.05, 1.7, [0, st(s - 5), 0.5, st(s)], { type: 'triangle', cut: [0, 420, 0.9, 3200], vol: [0, 1e-4, 0.5, 0.18, 1.7, 1e-4], wet: 0.4 }));
    [0.5, 0.62, 1.0].forEach(t => tone(t, 0.07, [0, 3600, 0.03, 5200, 0.07, 3900], { vol: 0.07, wet: 0.3 }));
    voice(1.05, { f0: 430, size: 1.35, grit: 0.35 }, [['o', 0.1, 1, 1.25], ['-', 0.05], ['o', 0.08, 1.4, 1.5], ['-', 0.04], ['e', 0.1, 1.6, 1.9], ['a', 0.45, 2, 1.3]], 0.3, 0.6);
  },
  paper: () => {
    struck(0, many(60, () => [Math.random() * 0.36, rnd(1300, 5600), rnd(0.001, 0.004), Math.random() ** 3, 0.002]), 0.5);
    air(0.36, 0.09, { cut: [0, 700, 0.03, 1500, 0.09, 900], q: 0.8, vol: 0.8, a: 0.006 });
    struck(0.37, [[0, 2300, 0.004, 0.5, 0.006], ...many(20, () => [Math.random() ** 2 * 0.3, rnd(1500, 5000), 0.002, Math.random() ** 3 * 0.7, 0.002])], 0.5);
  },
  clock: ({ n = 9 }) => {
    const v = n % 2 ? 0.94 : 1;
    struck(0, [[0, 2150 * v, 0.004, 0.6, 0.001], [0, 3700 * v, 0.002, 0.4, 0.001], [0, 640 * v, 0.012, 0.5]], 0.5, 0.1);
    if (n < 4) struck(0, [...hit(DUM, 0, 0.8), ...hit(DUM, 0.17, 0.5)], 0.6); // a heart
  },
  bell: () => [0, 0.19].forEach(t => struck(t, [[0, 1180, 0.29, 0.5], [0, 1187, 0.26, 0.35], [0, 2830, 0.18, 0.4], [0, 2846, 0.16, 0.25], [0, 4900, 0.08, 0.25], [0, 7300, 0.04, 0.15], [0, 3600, 0.003, 0.5, 0.001]], 0.38, 0.06)),
  gavel: () => struck(0, [0.6, 1].flatMap((v, i) => hit([[0, 205, 0.04, 0.5], [0, 410, 0.03, 0.8, 0.002], [0, 905, 0.02, 1, 0.002], [0, 1720, 0.011, 0.8, 0.002], [0, 3100, 0.005, 0.6, 0.001]], i * 0.24, v)), 0.64, 0.3),
  drum: ({ ms = 2000 }) => {
    const end = ms / 1000 - 0.1, all = [];
    for (let t = 0, i = 0; t < end - 0.06; i++) { const k = t / end; all.push(...hit(i % 8 ? (i % 2 ? KA : TAK) : DUM, t, 0.2 + 0.8 * k * k)); t += 0.108 - 0.052 * k; }
    struck(0, [...all, ...hit(DUM, end, 1.1).map(h => (h[2] /= 3, h)), ...hit(TAK, end, 1.1).map(h => (h[2] /= 2, h))], 0.58); // a hand on the skin
  },
  bad: () => { // that was an innocent
    strings(0, [[0, st(-12), 0.5, 1], [0.24, st(-13), 0.5, 1], [0.48, st(-14), 1.2, 1]], { vol: 0.5, soft: 0.4, wet: 0.2 });
    brass(0.5, 0.9, [[0, 3, 0.5, 3, 0.9, 1.6], [0, -3, 0.5, -3, 0.9, -4.4]], 0.14, 1700);
    [1.45, 1.68, 1.91].forEach(t => tch(t, 0.5));
  },
  good: () => { // that was one of them
    strings(0, [[0, st(-17), 0.3, 1], [0.12, st(-15), 0.3, 1], [0.24, st(-13), 0.3, 1], [0.36, st(-12), 1, 1]], { vol: 0.5, soft: 0.3 });
    brass(0.36, 0.7, [0, 4, 9, 14], 0.12, 3200);
    snap(0.78, 0.5); snap(0.98, 0.6);
  },
  winTown: () => {
    const b = 0.227;
    [[0, 7], [0.5, 7], [1, 12], [2, 11], [2.5, 12], [3, 16]].forEach(([t, n], i) => brass(t * b, i < 5 ? 0.16 : 0.8, [n, n - 5, n - 8], 0.1, 3000));
    struck(0, [[DUM, 0], [TAK, 1], [TAK, 1.5], [DUM, 2], [DUM, 3], [TAK, 4], [KA, 4.5], [TAK, 5], [DUM, 6], [TAK, 7], [DUM, 8], [KA, 8.5], [TAK, 9], [DUM, 10], [DUM, 11], [TAK, 12], [KA, 12.5], [TAK, 13], [DUM, 14]].flatMap(([p, t]) => hit(p, t * b, 0.9)), 0.6);
    halhoola(0.95, 2.2);
  },
  winMafia: () => {
    const b = 0.62, oud = [];
    [[0, 12, 1], [1, 11, 0.5], [1.5, 12, 0.5], [2, 13, 1], [3, 12, 1], [4, 8, 0.5], [4.5, 7, 1.5]].forEach(([t, n, l]) => { for (let s = 0, i = 0; s < l * b - 0.03; s += 0.068, i++) oud.push([t * b + s, st(n), 0.35, (i % 2 ? 0.6 : 0.8) * (i ? 1 : 1.3)]); });
    strings(0, oud, { vol: 0.3, soft: 0.25, wet: 0.35 });
    strings(0, [[0, -24], [1, -5], [1, 3], [2, -5], [2, 3], [3, -19], [4, -5], [4, 2], [5, -5], [5, 1]].map(([t, n]) => [t * b, st(n), 0.9, n < -10 ? 1.4 : 0.5]), { vol: 0.4, soft: 0.5, wet: 0.2 });
    strings(6 * b, [[0, st(-12), 1.1, 1], [0.01, st(0), 1.1, 0.7]], { vol: 0.6, soft: 0.3, wet: 0.2, rate: [0, 1, 0.35, 0.99, 0.62, 0.7, 0.95, 0.55] }); // the string slips
  },
};
export const SOUNDS = Object.keys(BOOK);

/** Unknown names do nothing. One cry per face at a time, however many slippers arrive. */
export function play(name, opt) {
  const sound = BOOK[name];
  opt ??= {};
  if (!sound || off || !ctx || document.hidden) return;
  if (ctx.state !== 'running') { // the touch that wakes the phone may still be heard itself, if that is quick
    const t = performance.now();
    ctx.resume().then(() => { if (performance.now() - t < 300 && ctx.state === 'running') play(name, opt); }).catch(() => {});
    return;
  }
  const now = ctx.currentTime, key = name + (opt.face ?? '');
  if (now - (last[key] ?? -9) < (opt.face ? 0.26 : 0.04)) return;
  last[key] = now;
  out = ctx.createGain(); far = ctx.createGain();
  out.gain.value = far.gain.value = opt.gain ?? 1;
  out.connect(bus); far.connect(hall);
  live.push(out, far);
  if (live.length > 40) for (const c of live.splice(0, 2)) c.disconnect();
  try { sound(opt); } catch { /* a phone out of voices stays quiet */ }
}
