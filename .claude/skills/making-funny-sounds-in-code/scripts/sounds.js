// Funny sounds made from oscillators and noise: no audio files, no dependencies, nothing to download.
//
//   import { play, setMute, buzz } from './sounds.js';
//   play('slap'); play('ouch', '1532'); play('ask', { face: '1532', seed: 7 }); play('roll', 2500);
//
// A face code of four digits (drawing-playful-cartoon-games) gives everybody their own voice; without
// one they all share the first. Add a sound to SOUNDS and look at it with measure.mjs.
let ctx, bus, hiss, muted = false;
/** Phones only let sound start from a real touch. */
export function unlock() {
  if (!ctx) {
    const A = window.AudioContext ?? window.webkitAudioContext;
    if (!A) return;
    ctx = new A();
    const squeeze = ctx.createDynamicsCompressor();
    squeeze.threshold.value = -14;
    squeeze.ratio.value = 5;
    const roof = ctx.createDynamicsCompressor(); // two loud moments at once must not crackle
    roof.threshold.value = -2; roof.knee.value = 0; roof.ratio.value = 20; roof.attack.value = 0.001; roof.release.value = 0.08;
    bus = ctx.createGain();
    bus.gain.value = muted ? 0 : 0.85;
    bus.connect(squeeze).connect(roof).connect(ctx.destination);
    hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
for (const e of ['pointerup', 'touchend', 'keydown']) addEventListener(e, unlock, { passive: true, capture: true });

/** Remember it in localStorage yourself, and call this once at the start. */
export function setMute(m) {
  muted = m;
  if (bus) bus.gain.setTargetAtTime(m ? 0 : 0.85, ctx.currentTime, 0.02);
}

/* ---------- three building blocks ---------- */

function shape(g, t, attack, peak, dur) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, attack + 0.01));
}
function tone(at, f, dur, { to, type = 'sine', vol = 0.3, a = 0.005, wob = 0, rate = 6, cut, q = 1 } = {}) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  if (wob) {
    const l = ctx.createOscillator(), d = ctx.createGain();
    l.frequency.value = rate; d.gain.value = wob;
    l.connect(d).connect(o.frequency);
    l.start(t); l.stop(t + dur);
  }
  shape(g, t, a, vol, dur);
  if (cut) {
    const k = ctx.createBiquadFilter();
    k.type = 'lowpass'; k.frequency.value = cut; k.Q.value = q;
    o.connect(k).connect(g);
  } else o.connect(g);
  g.connect(bus);
  o.start(t); o.stop(t + dur + 0.05);
}
function noise(at, dur, { type = 'bandpass', f = 1000, to, q = 1, vol = 0.3, a = 0.002 } = {}) {
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), k = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = hiss; s.loop = true;
  k.type = type; k.Q.value = q;
  k.frequency.setValueAtTime(f, t);
  if (to) k.frequency.exponentialRampToValueAtTime(to, t + dur);
  shape(g, t, a, vol, dur);
  s.connect(k).connect(g).connect(bus);
  s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}

/* ---------- the darbuka ----------
   A phone's speaker plays next to nothing under 350 Hz, so the skin and the slap carry the drum
   and the deep part stays small: loud bass nobody hears would only push the rest down. */

const dum = (t, v = 1) => { tone(t, 128, 0.34, { to: 64, vol: 0.42 * v }); tone(t, 460, 0.15, { to: 250, type: 'triangle', vol: 0.62 * v }); noise(t, 0.05, { f: 800, q: 0.8, vol: 0.85 * v }); };
const tak = (t, v = 1) => { noise(t, 0.07, { f: 2700, q: 0.9, vol: 1.1 * v }); tone(t, 860, 0.08, { to: 610, type: 'triangle', vol: 0.46 * v }); };
const ka = (t, v = 1) => { noise(t, 0.05, { f: 3900, q: 1.2, vol: 0.95 * v }); tone(t, 1050, 0.05, { to: 800, type: 'triangle', vol: 0.26 * v }); };
/** A roll that grows and hurries towards its end. */
function roll(ms) {
  const end = ms / 1000;
  let t = 0, i = 0;
  while (t < end - 0.04) {
    const k = t / end, v = 0.25 + 0.75 * k * k;
    if (i % 8 === 0) dum(t, v * 0.7); else (i % 2 ? ka : tak)(t, v);
    t += 0.105 - 0.045 * k;
    i++;
  }
}
const bell = (t, f, v = 0.22, d = 0.35) => { tone(t, f, d, { type: 'triangle', vol: v }); tone(t, f * 2.01, d * 0.6, { vol: v * 0.35 }); };

/** «هلهولة»: three voices, tongue going ten times a second. */
function halhoola(at) {
  for (const [f, d, v] of [[930, 0, 1], [1010, 0.06, 0.8], [880, 0.13, 0.7]]) {
    const t = ctx.currentTime + at + d, len = 2.3 - d;
    const o = ctx.createOscillator(), g = ctx.createGain(), m = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain(), pg = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f * 0.82, t);
    o.frequency.linearRampToValueAtTime(f * 1.08, t + 0.35);
    o.frequency.linearRampToValueAtTime(f, t + len);
    l.type = 'square'; l.frequency.value = 9.5 + d * 6;
    lg.gain.value = 0.32; pg.gain.value = 46;
    m.gain.value = 0.55;
    l.connect(lg).connect(m.gain); l.connect(pg).connect(o.frequency);
    const mix = ctx.createGain();
    for (const [ff, q, w] of [[1050, 5, 1], [2700, 7, 0.7]]) {
      const b = ctx.createBiquadFilter(), bg = ctx.createGain();
      b.type = 'bandpass'; b.frequency.value = ff; b.Q.value = q; bg.gain.value = w;
      o.connect(b).connect(bg).connect(mix);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.42 * v, t + 0.18);
    g.gain.setValueAtTime(0.42 * v, t + len - 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    mix.connect(m).connect(g).connect(bus);
    for (const x of [o, l]) { x.start(t); x.stop(t + len + 0.05); }
  }
}

/* ---------- cartoon throats ---------- */

// a buzz sent through the three resonances that make a vowel a vowel
const VOWEL = { a: [820, 1280, 2650], e: [470, 1900, 2600], i: [300, 2350, 3050], o: [470, 860, 2450], u: [330, 760, 2300], m: [240, 950, 2150] };
// big moustaches talk low, small mouths squeak
const DEEP = [1.5, 1.16, 1.86, 0.8, 1.32, 1.7, 0.72, 1.06, 0.9, 1.6, 1.24, 0.64];
const throat = (face = '0000') => 158 * DEEP[parseInt(face[2], 36) % 12] * (1 + (parseInt(face[0], 36) % 5 - 2) * 0.045);
/** `parts` are syllables: [vowel, seconds, pitch at its start, at its end, loudness]. 'h' is breath, 'kh' is «خ». */
function voice(at, face, parts, vol = 0.9) {
  const base = throat(face), o = ctx.createOscillator(), rasp = ctx.createOscillator(), out = ctx.createGain();
  o.type = 'sawtooth'; rasp.type = 'square';
  const F = [[5, 1], [9, 0.7], [11, 0.35]].map(([q, v]) => {
    const b = ctx.createBiquadFilter(), g = ctx.createGain();
    b.type = 'bandpass'; b.Q.value = q; g.gain.value = v;
    o.connect(b); rasp.connect(b); b.connect(g).connect(out);
    return b.frequency;
  });
  const t0 = ctx.currentTime + at;
  let t = t0;
  out.gain.setValueAtTime(0.0001, t);
  for (const [v, d, p0 = 1, p1 = p0, loud = 1] of parts) {
    if (v === 'h' || v === 'kh') noise(t - ctx.currentTime, d, v === 'h' ? { f: 1500, q: 0.7, vol: 0.16 * loud, a: d * 0.4 } : { f: 1900, q: 1.6, vol: 0.42 * loud, a: 0.012 });
    else if (v !== '-') {
      for (const [x, k] of [[o, 1], [rasp, 0.5]]) { x.frequency.setValueAtTime(base * p0 * k, t); x.frequency.linearRampToValueAtTime(base * p1 * k, t + d); }
      F.forEach((f, i) => f.setValueAtTime(VOWEL[v][i], t));
      out.gain.setValueAtTime(0.0001, t);
      out.gain.linearRampToValueAtTime(vol * loud, t + Math.min(0.028, d / 3));
      out.gain.setValueAtTime(vol * loud, t + d * 0.7);
      out.gain.linearRampToValueAtTime(0.0001, t + d);
    }
    t += d;
  }
  out.connect(bus);
  for (const x of [o, rasp]) { x.start(t0); x.stop(t + 0.05); }
}
/** Nobody knows what they say, but it is clearly a question. */
function babble({ face, seed = 1 }) {
  let x = seed * 7919 + 13; // the same question on every phone, so a full room hears one voice
  const dice = () => (x = (x * 16807) % 2147483647) / 2147483647;
  dice();
  const n = 4 + Math.floor(dice() * 3), parts = [];
  for (let i = 0; i < n; i++) {
    const p = 0.92 + dice() * 0.3, last = i === n - 1;
    parts.push(['aeiou'[Math.floor(dice() * 5)], last ? 0.2 : 0.07 + dice() * 0.06, last ? 1.15 : p, last ? 1.75 : p * (0.9 + dice() * 0.2), 0.8]);
    if (!last) parts.push(['-', 0.018]);
  }
  voice(0, face, parts, 0.62);
}

export const SOUNDS = {
  huh: face => voice(0, face, [['h', 0.05], ['a', 0.24, 1.05, 1.6]], 0.7),
  hmm: face => voice(0, face, [['m', 0.13, 1.1, 1.0], ['m', 0.26, 0.95, 1.4]], 0.9),
  ask: babble,
  ouch: face => voice(0.05, face, [['a', 0.21, 2.1, 1.5], ['kh', 0.17]], 0.85),
  yuck: face => voice(0.14, face, [['i', 0.3, 1.5, 1.05], ['e', 0.2, 1.05, 0.72, 0.9]], 0.85),
  giggle: face => voice(0.12, face, [0, 1, 2, 3].flatMap(i => [['h', 0.035, 1, 1, 0.8], ['i', 0.085, 1.9 - i * 0.12, 1.75 - i * 0.12]]), 0.75),
  boing: () => tone(0, 300, 0.42, { to: 480, type: 'triangle', vol: 0.4, wob: 110, rate: 17 }),
  tap: () => tone(0, 520, 0.07, { to: 260, vol: 0.2 }),
  pop: () => { tone(0, 300, 0.11, { to: 720, vol: 0.26 }); },
  // the same for every role, so an ear next to you learns nothing
  flip: () => { noise(0, 0.16, { f: 900, to: 3800, q: 0.8, vol: 0.4, a: 0.03 }); tone(0.09, 420, 0.07, { to: 300, vol: 0.18 }); },
  unflip: () => noise(0, 0.13, { f: 3200, to: 800, q: 0.8, vol: 0.32, a: 0.02 }),
  join: n => { bell(0, 392 * 2 ** ((n % 8) / 6)); bell(0.09, 523 * 2 ** ((n % 8) / 6)); },
  bye: () => { bell(0, 440, 0.16); bell(0.1, 330, 0.16); },
  ready: () => { bell(0, 523); bell(0.08, 784); },
  start: () => { [0, 0.16, 0.32].forEach((t, i) => { bell(t, [392, 494, 587][i]); tak(t, 0.6); }); dum(0.48); bell(0.48, 784, 0.3, 0.6); },
  turn: () => { bell(0, 659, 0.42); bell(0.12, 880, 0.42); bell(0.24, 1175, 0.42, 0.5); },
  next: () => { tak(0, 0.7); tone(0.02, 440, 0.12, { to: 660, vol: 0.16 }); },
  tick: () => ka(0, 0.7),
  bell: () => { [0, 0.18, 0.36].forEach(t => bell(t, 1046, 0.3, 0.5)); dum(0.36); },
  vote: () => { noise(0, 0.12, { f: 2400, to: 900, vol: 0.6 }); dum(0.1, 0.7); },
  ballot: n => { dum(0, 0.8 + Math.min(n, 6) * 0.05); tak(0.11, 0.8); if (n > 2) ka(0.2, 0.7); if (n > 4) tak(0.27, 0.8); },
  roll: ms => roll(ms ?? 2000),
  stamp: () => { tone(0, 110, 0.4, { to: 42, vol: 0.55 }); tone(0, 520, 0.2, { to: 170, type: 'triangle', vol: 0.8 }); noise(0, 0.13, { type: 'lowpass', f: 3200, vol: 1 }); noise(0.02, 0.32, { f: 620, q: 0.7, vol: 0.9 }); },
  // the three rising notes a phone plays when it cannot reach somebody
  tones: () => [950, 1400, 1800].forEach((f, i) => tone(i * 0.34, f, 0.33, { vol: 0.42, a: 0.012 })),
  sad: () => [[0, 311], [0.33, 294], [0.66, 277]].forEach(([t, f]) => tone(t, f, 0.32, { type: 'sawtooth', vol: 0.28, cut: 1700, q: 3, a: 0.03 })) || tone(0.99, 262, 1.15, { to: 247, type: 'sawtooth', vol: 0.32, cut: 1500, q: 3, a: 0.03, wob: 9, rate: 5.5 }),
  right: () => { [523, 659, 784, 1047].forEach((f, i) => bell(i * 0.085, f, 0.4, i === 3 ? 0.7 : 0.3)); tak(0.26); },
  wrong: () => { tone(0, 233, 0.28, { type: 'square', vol: 0.3, cut: 2600 }); tone(0.3, 175, 0.55, { to: 156, type: 'square', vol: 0.36, cut: 2600 }); },
  news: () => { [0, 0.14, 0.28].forEach(t => { tone(t, 392, 0.12, { type: 'sawtooth', vol: 0.2, cut: 2200 }); tak(t, 0.5); }); tone(0.44, 523, 0.7, { type: 'sawtooth', vol: 0.24, cut: 2400 }); tone(0.44, 659, 0.7, { type: 'sawtooth', vol: 0.16, cut: 2400 }); dum(0.44); },
  coin: n => { bell(0, 784 * 2 ** (Math.min(n ?? 0, 8) / 12), 0.2, 0.25); },
  whoosh: () => noise(0, 0.3, { f: 600, to: 2800, q: 0.9, vol: 0.9, a: 0.12 }),
  slap: () => { noise(0, 0.09, { type: 'lowpass', f: 4200, vol: 1.1 }); tone(0, 420, 0.12, { to: 140, type: 'triangle', vol: 0.6 }); noise(0.012, 0.05, { f: 5200, vol: 0.6 }); },
  splat: () => { noise(0, 0.24, { type: 'lowpass', f: 2600, to: 420, vol: 0.9, q: 4 }); tone(0, 380, 0.16, { to: 110, type: 'triangle', vol: 0.5 }); },
  // what a hit does besides hurting: hat, eye, nose, tooth, moustache, glasses, and the pile coming down
  whee: () => { tone(0, 640, 0.2, { to: 1750, vol: 0.32 }); tone(0.2, 1750, 0.62, { to: 430, vol: 0.34 }); },
  bonk: () => { tone(0, 640, 0.2, { to: 400, type: 'triangle', vol: 0.8 }); tone(0, 1290, 0.09, { to: 820, vol: 0.3 }); tone(0.13, 480, 0.3, { to: 700, type: 'triangle', vol: 0.3, wob: 60, rate: 15 }); },
  honk: () => { tone(0, 440, 0.15, { type: 'square', vol: 0.34, cut: 1900, q: 5, a: 0.012 }); tone(0.2, 440, 0.26, { to: 350, type: 'square', vol: 0.38, cut: 1900, q: 5, a: 0.012 }); },
  tooth: () => [0, 0.17, 0.29, 0.37, 0.42, 0.455].forEach((t, i) => tone(0.12 + t, 2500 - i * 110, 0.035, { type: 'triangle', vol: 0.5 - i * 0.06 })),
  rip: () => { noise(0, 0.28, { f: 1300, to: 5200, q: 1.1, vol: 0.85, a: 0.01 }); [0.03, 0.08, 0.12, 0.17, 0.21].forEach(t => noise(t, 0.02, { f: 3400, q: 2, vol: 0.7 })); },
  clink: () => { tone(0, 2320, 0.2, { type: 'triangle', vol: 0.3 }); tone(0.05, 3090, 0.18, { vol: 0.2 }); },
  glass: () => { SOUNDS.clink(); noise(0.92, 0.3, { type: 'highpass', f: 3200, vol: 0.55 }); [3400, 2750, 4100, 2300, 3700].forEach((f, i) => tone(0.92 + i * 0.045, f, 0.16, { type: 'triangle', vol: 0.24 })); },
  clatter: () => [0, 0.1, 0.17, 0.29, 0.36, 0.5, 0.56].forEach((t, i) => { noise(t, 0.06, { f: 1700 - i * 110, q: 1.3, vol: 0.95 }); tone(t, 640 - i * 38, 0.08, { to: 330, type: 'triangle', vol: 0.5 }); }),
  wipe: () => [0, 0.14, 0.26].forEach((t, i) => tone(0.1 + t, 860 + i * 160, 0.1, { to: 1500 + i * 260, vol: 0.24, a: 0.02 })),
  duck: () => { noise(0, 0.24, { f: 2600, to: 800, q: 0.9, vol: 0.7, a: 0.05 }); tone(0.16, 520, 0.2, { to: 980, type: 'triangle', vol: 0.3 }); },
  sparkle: () => [1319, 1568, 2093, 2637].forEach((f, i) => bell(i * 0.06, f, 0.12, 0.4)),
  win: () => {
    const m = [[0, 392], [0.14, 392], [0.28, 392], [0.42, 523], [0.7, 466], [0.84, 523], [1.0, 659]];
    m.forEach(([t, f], i) => { const d = i === 6 ? 0.9 : 0.16; tone(t, f, d, { type: 'sawtooth', vol: 0.2, cut: 2600, a: 0.015 }); tone(t, f / 2, d, { type: 'sawtooth', vol: 0.14, cut: 1500, a: 0.015 }); });
    [0, 0.28, 0.42, 0.7, 1.0].forEach(t => dum(t, 0.8)); [0.14, 0.56, 0.84].forEach(t => tak(t, 0.8));
    halhoola(1.25);
  },
};
export function play(name, arg) {
  if (muted || !ctx || ctx.state !== 'running' || document.hidden) return;
  try { SOUNDS[name]?.(arg); } catch { /* a phone out of audio voices stays quiet */ }
}
/** A light tap in the hand, where the phone supports it. */
export const buzz = ms => { if (!muted && navigator.userActivation?.hasBeenActive !== false) try { navigator.vibrate?.(ms); } catch { /* not allowed */ } };
