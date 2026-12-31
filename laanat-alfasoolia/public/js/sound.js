// The noises. Bangs, splashes and farts are small recorded files (CC0); the gas that never stops is woven from them; the squeezing, the animals'
// voices, their talk and what stands along the river are made here from oscillators.
const FARTS = { small: ['fart6', 'fart10', 'fart5'], mid: ['fart11', 'fart7', 'fart3', 'fart9'], big: ['fart12', 'fart2', 'fart13', 'fart1'], huge: ['fart8', 'fart4'] };
const FILES = [...Object.values(FARTS).flat(), 'splash1', 'splash4', 'splash5', 'splash6', 'splash7', 'splash8', 'splash9', 'splash10', 'splash11', 'splash15', 'bubble1', 'bubble2', 'bubble3', 'slime3', 'slime9', 'slime13', 'cannon3', 'bang8', 'hit4', 'hit5', 'hit8', 'hit9', 'hit10', 'wood-breaking1', 'wood-breaking2', 'wood-breaking3', 'wood-hit1', 'wood-hit3', 'wood-falling2', 'rock-hit1', 'rock-falling2', 'rock-falling5', 'metal-hit2', 'metal-hit5', 'firework1', 'firework2', 'water2'];
const VOICE = { buffalo: 0.7, donkey: 0.95, sheep: 1.16, dog: 1.08, cat: 1.36, jackal: 1.22, horse: 0.84, duck: 1.6 };
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

let ctx = null, bus, echo, cave, hiss, muted = false, bank = new Map(), lastPick = {}, voices = 0;
try { muted = localStorage.getItem('fasoolia.mute') === '1'; } catch { /* private window */ }
export const isMuted = () => muted;
export function setMute(on) { muted = on; try { localStorage.setItem('fasoolia.mute', on ? '1' : '0'); } catch { /* fine */ } if (bus) bus.gain.setTargetAtTime(on ? 0 : 0.9, ctx.currentTime, 0.03); }

/** builds the desk; an offline context can be handed in to look at the sounds */
export function open(context) {
  if (ctx && !context) return ctx; const Kind = globalThis.AudioContext ?? globalThis.webkitAudioContext; if (!context && !Kind) return null;
  ctx = context ?? new Kind({ latencyHint: 'interactive' }); try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* only on iPhones */ }
  const press = ctx.createDynamicsCompressor(); press.threshold.value = -14; press.ratio.value = 5; press.attack.value = 0.003; press.release.value = 0.18; bus = ctx.createGain(); bus.gain.value = muted ? 0 : 0.9; const last = ctx.createWaveShaper(), curve = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = (i / 1024 - 1) * 2, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.28 * Math.tanh((a - 0.7) / 0.28)); } last.curve = curve; const half = ctx.createGain(); half.gain.value = 0.5; bus.connect(press).connect(half).connect(last).connect(ctx.destination); // rounds off what is too loud instead of crackling
  echo = ctx.createGain(); const d = ctx.createDelay(1), back = ctx.createGain(), dull = ctx.createBiquadFilter(); d.delayTime.value = 0.27; back.gain.value = 0.42; dull.type = 'lowpass'; dull.frequency.value = 1500; echo.gain.value = 0.42; echo.connect(d).connect(dull).connect(bus); dull.connect(back).connect(d); cave = ctx.createGain(); cave.gain.value = 0; bus.connect(cave).connect(d);
  hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const h = hiss.getChannelData(0); for (let i = 0; i < h.length; i++) h[i] = Math.random() * 2 - 1; return ctx;
}
export async function load(base = './sounds/') { if (!open()) return; await Promise.all(FILES.map(async (n) => { try { const r = await fetch(`${base}${n}.mp3`); if (r.ok) bank.set(n, await ctx.decodeAudioData(await r.arrayBuffer())); } catch { /* one missing sound is no reason to stop */ } })); }
/** phones only let sound start from a real touch */
export function unlock() { if (!open()) return; if (ctx.state !== 'running') ctx.resume().catch(() => {}); if (!unlock.done) { unlock.done = true; const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); river(true); } }
const ready = () => ctx && !muted && ctx.state !== 'suspended' && voices < 40;
document.addEventListener?.('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend().catch(() => {}); else ctx.resume().catch(() => {}); });

// ---- building blocks ------------------------------------------------------------------------------------------------
export function play(name, { gain = 1, rate = 1, pan = 0, at = 0, cut = 0, far = false, low = 0 } = {}) {
  if (!ready()) return null; const b = bank.get(name); if (!b) return null; const s = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime + at; s.buffer = b; s.playbackRate.value = rate; g.gain.setValueAtTime(gain, t); if (cut && cut < b.duration / rate) { g.gain.setValueAtTime(gain, t + cut * 0.75); g.gain.linearRampToValueAtTime(0.0001, t + cut); }
  let out = s; if (low) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = low; out.connect(f); out = f; } out.connect(g); out = g; if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -0.8, 0.8); g.connect(p); out = p; } out.connect(bus); if (far) out.connect(echo); s.start(t); if (cut && cut < b.duration / rate) s.stop(t + cut + 0.02); voices++; s.onended = () => voices--; return s;
}
const one = (list, key = list[0]) => { let n = list[Math.floor(Math.random() * list.length)]; if (n === lastPick[key] && list.length > 1) n = list[(list.indexOf(n) + 1) % list.length]; lastPick[key] = n; return n; };
function shape(g, t, attack, peak, dur) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, attack + 0.01)); }
function tone(at, f, dur, { to, type = 'sine', vol = 0.3, a = 0.005, wob = 0, rate = 6, cut, q = 1 } = {}) { if (!ready()) return; const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur); if (wob) { const l = ctx.createOscillator(), d = ctx.createGain(); l.frequency.value = rate; d.gain.value = wob; l.connect(d).connect(o.frequency); l.start(t); l.stop(t + dur); } shape(g, t, a, vol, dur); if (cut) { const k = ctx.createBiquadFilter(); k.type = 'lowpass'; k.frequency.value = cut; k.Q.value = q; o.connect(k).connect(g); } else o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.05); voices++; o.onended = () => voices--; }
function noise(at, dur, { type = 'bandpass', f = 1000, to, q = 1, vol = 0.3, a = 0.002 } = {}) { if (!ready()) return; const t = ctx.currentTime + at, s = ctx.createBufferSource(), k = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = hiss; s.loop = true; k.type = type; k.Q.value = q; k.frequency.setValueAtTime(f, t); if (to) k.frequency.exponentialRampToValueAtTime(to, t + dur); shape(g, t, a, vol, dur); s.connect(k).connect(g).connect(bus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05); voices++; s.onended = () => voices--; }
const bell = (t, f, v = 0.2, d = 0.35) => { tone(t, f, d, { type: 'triangle', vol: v }); tone(t, f * 2.01, d * 0.6, { vol: v * 0.35 }); };
const dum = (t, v = 1) => { tone(t, 128, 0.34, { to: 64, vol: 0.42 * v }); tone(t, 460, 0.15, { to: 250, type: 'triangle', vol: 0.62 * v }); noise(t, 0.05, { f: 800, q: 0.8, vol: 0.85 * v }); };
const tak = (t, v = 1) => { noise(t, 0.07, { f: 2700, q: 0.9, vol: 1.1 * v }); tone(t, 860, 0.08, { to: 610, type: 'triangle', vol: 0.46 * v }); };

// ---- throats ----------------------------------------------------------------------------------------------------------
const VOWEL = { a: [820, 1280, 2650], e: [470, 1900, 2600], i: [300, 2350, 3050], o: [470, 860, 2450], u: [330, 760, 2300], m: [240, 950, 2150], ae: [660, 1700, 2500] };
/** a buzz sent through the resonances that make a vowel; parts: [vowel, seconds, pitch from, pitch to, loudness, tremble per second] */
function throat(at, base, parts, vol = 0.8) {
  if (!ready()) return; const o = ctx.createOscillator(), r = ctx.createOscillator(), out = ctx.createGain(); o.type = 'sawtooth'; r.type = 'square'; const F = [[5, 1], [9, 0.7], [11, 0.35]].map(([q, v]) => { const b = ctx.createBiquadFilter(), g = ctx.createGain(); b.type = 'bandpass'; b.Q.value = q; g.gain.value = v; o.connect(b); r.connect(b); b.connect(g).connect(out); return b.frequency; }), t0 = ctx.currentTime + at; let t = t0; out.gain.setValueAtTime(0.0001, t);
  for (const [v, d, p0 = 1, p1 = p0, loud = 1, tremble = 0] of parts) {
    if (v === 'h') noise(t - ctx.currentTime, d, { f: 1500, q: 0.7, vol: 0.2 * loud, a: d * 0.4 }); else if (v !== '-') {
      for (const [x, k] of [[o, 1], [r, 0.5]]) { x.frequency.setValueAtTime(base * p0 * k, t); x.frequency.linearRampToValueAtTime(base * p1 * k, t + d); } F.forEach((f, i) => f.setValueAtTime(VOWEL[v][i], t)); const n = tremble ? Math.max(1, Math.round(d * tremble)) : 1, w = d / n;
      for (let i = 0; i < n; i++) { const s = t + i * w; out.gain.setValueAtTime(i ? vol * loud * 0.18 : 0.0001, s); out.gain.linearRampToValueAtTime(vol * loud, s + Math.min(0.03, w / 3)); out.gain.setValueAtTime(vol * loud, s + w * 0.65); out.gain.linearRampToValueAtTime(i < n - 1 ? vol * loud * 0.18 : 0.0001, s + w); }
    } t += d;
  }
  out.connect(bus); for (const x of [o, r]) { x.start(t0); x.stop(t + 0.05); } voices++; o.onended = () => voices--;
}
/** what the animal itself says */
export function cry(animal, { at = 0, vol = 1, high = 1 } = {}) {
  const k = high; switch (animal) {
    case 'buffalo': return throat(at, 112 * k, [['m', 0.22, 0.95, 1.05, 0.8], ['u', 0.32, 1.08, 1.22], ['o', 0.5, 1.22, 0.86]], 1.1 * vol);
    case 'donkey': throat(at, 520 * k, [['i', 0.2, 1, 1.35, 0.7], ['-', 0.03], ['a', 0.3, 0.52, 0.4], ['-', 0.05], ['i', 0.18, 1, 1.4, 0.7], ['-', 0.03], ['a', 0.38, 0.5, 0.36]], 0.6 * vol); return noise(at, 0.2, { f: 1900, to: 2900, q: 2, vol: 0.3 * vol, a: 0.05 });
    case 'sheep': return throat(at, 330 * k, [['m', 0.07, 1, 1, 0.7], ['ae', 0.75, 1.06, 0.9, 1, 8.5]], 0.95 * vol);
    case 'dog': for (const t of [0, 0.2]) { throat(at + t, 300 * k, [['a', 0.05, 1.1, 1.5], ['o', 0.09, 1.4, 0.7]], 1.1 * vol); noise(at + t, 0.09, { f: 900, to: 500, q: 0.8, vol: 0.5 * vol }); } return;
    case 'cat': return throat(at, 520 * k, [['m', 0.08, 0.9, 1, 0.6], ['i', 0.16, 1, 1.35, 0.8], ['a', 0.26, 1.35, 1.2], ['u', 0.2, 1.15, 0.8, 0.8]], 0.5 * vol);
    case 'jackal': return throat(at, 470 * k, [['u', 0.2, 0.8, 1.3, 0.8], ['o', 0.55, 1.35, 1.5], ['u', 0.35, 1.45, 1]], 0.42 * vol);
    case 'horse': return throat(at, 760 * k, [['i', 0.25, 1.25, 1.35, 0.9, 13], ['e', 0.4, 1.3, 0.8, 1, 13], ['a', 0.3, 0.75, 0.45, 0.8, 12]], 0.5 * vol);
    case 'duck': for (const [t, v] of [[0, 1], [0.17, 0.8], [0.3, 0.6]]) throat(at + t, 430 * k, [['ae', 0.11, 1.15, 0.85]], 0.8 * vol * v); return;
  }
}
/** gibberish as long as the sentence, in the animal's own pitch */
export function talk(text, animal, { at = 0, vol = 0.55 } = {}) { const base = 190 * (VOICE[animal] ?? 1), n = clamp(Math.round(text.replace(/[^\u0621-\u064a\u06af\u0686\u067e]/g, '').length / 2.6), 3, 15), parts = []; let p = 1.15; for (let i = 0; i < n; i++) { const last = i === n - 1; p = clamp(p + rnd(-0.16, 0.13), 0.85, 1.35); parts.push([['a', 'e', 'i', 'o', 'u', 'a'][Math.floor(Math.random() * 6)], last ? 0.19 : rnd(0.06, 0.1), last ? 1.3 : p, last ? 0.75 : p * rnd(0.92, 1.1), i % 3 ? 0.8 : 1]); if (Math.random() < 0.35) parts.push(['-', 0.025]); } throat(at, base, parts, vol); return n * 0.095; }

// ---- the game's own ---------------------------------------------------------------------------------------------------
export function fart(power, animal, kind = '', pan = 0, vol = 1) {
  const v = VOICE[animal] ?? 1, wild = rnd(0.93, 1.07);
  if (power >= 1.18) { play(one(FARTS.huge, 'h'), { rate: 1.08 * v ** 0.7 * wild, gain: 1.5 * vol, pan, cut: 2.1, far: true }); play('cannon3', { gain: 0.5 * vol, rate: 0.8, pan }); tone(0, 150, 0.5, { to: 48, vol: 0.5 * vol }); return; }
  const set = power < 0.36 ? 'small' : power < 0.78 ? 'mid' : 'big'; play(one(FARTS[set], set), { rate: v * (1.16 - 0.2 * power) * wild, gain: (1.05 + 0.5 * power) * vol, pan, cut: 0.28 + 1.15 * power, far: power > 0.9 }); if (power > 0.6) tone(0, 170, 0.22, { to: 60, vol: 0.28 * power * vol }); if (Math.random() < 0.13) play(one(['slime3', 'slime9', 'slime13'], 'w'), { gain: 0.6 * vol, at: 0.12 * power, pan });
}
/** the first moment of a press: a dry little pop, then `gas` goes on */
export function puff(power, animal, kind = '', pan = 0, vol = 1) { const v = VOICE[animal] ?? 1; play(one(FARTS[power > 0.5 ? 'mid' : 'small'], 'p'), { rate: v * rnd(1.04, 1.2) * (kind === 'laban' ? 1.45 : kind === 'rapid' ? 1.15 : 1), gain: (0.7 + 0.5 * power) * vol, pan, cut: 0.3 }); }

// The gas that does not stop. A short piece of a recorded fart is woven into a ring without a seam, once for every animal; it runs for as long as the finger stays.
const LOOPS = { buffalo: ['fart4', 0.2, 0.85], donkey: ['fart1', 0.25, 1.15], sheep: ['fart7', 0.05, 0.5], dog: ['fart2', 0.5, 0.95], cat: ['fart11', 0.1, 0.38], jackal: ['fart9', 0.05, 0.38], horse: ['fart13', 0.68, 1.05] }, woven = new Map(), gases = new Map();
function weave(animal) {
  if (woven.has(animal)) return woven.get(animal); const [name, from, to] = LOOPS[animal] ?? LOOPS.donkey, file = bank.get(name); if (!file) return null;
  const R = file.sampleRate, x = file.getChannelData(0), G = Math.round(0.055 * R) * 2, H = G / 2, N = 34, slack = Math.round(0.012 * R), out = new Float32Array(N * H), lo = Math.round(from * R), hi = Math.max(lo + 1, Math.min(x.length, Math.round(to * R)) - G - slack);
  for (let k = 0; k < N; k++) {
    const at = Math.round(lo + (hi - lo) * (0.5 + 0.5 * Math.sin(k * 0.55) * rnd(0.6, 1))); let best = 0, top = -1e9; if (k) for (let o = 0; o < slack; o += 6) { let c = 0; for (let i = 0; i < H; i += 5) c += out[k * H + i] * x[at + o + i]; if (c > top) { top = c; best = o; } } // laid so that the flutter goes on instead of blurring
    let e = 0; for (let i = 0; i < G; i++) e += x[at + best + i] ** 2; const level = 0.2 / Math.max(0.05, Math.sqrt(e / G)); for (let i = 0; i < G; i++) out[(k * H + i) % out.length] += x[at + best + i] * level * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / G));
  }
  const b = ctx.createBuffer(1, out.length, R); b.getChannelData(0).set(out); woven.set(animal, b); return b;
}
/** one seat's gas, told anew every picture: heat 0..1 makes it higher and louder, from red on it trembles and squeals */
export function gas(i, heat, animal, { mine = true, kind = '', pan = 0 } = {}) {
  if (!ready()) return ease(i); let s = gases.get(i); const now = ctx.currentTime, over = clamp((heat - 0.5) / 0.5);
  if (!s) {
    const loop = weave(animal); if (!loop) return; const src = ctx.createBufferSource(), low = ctx.createBiquadFilter(), shake = ctx.createGain(), g = ctx.createGain(), l = ctx.createOscillator(), deep = ctx.createGain(), w = ctx.createOscillator(), wg = ctx.createGain(), wl = ctx.createOscillator(), wd = ctx.createGain(); src.buffer = loop; src.loop = true; low.type = 'lowpass'; low.Q.value = 0.8; l.type = w.type = 'triangle'; deep.gain.value = 0; g.gain.value = wg.gain.value = 0.0001; wl.frequency.value = 23; wd.gain.value = 60;
    let out = g; if (ctx.createStereoPanner) { out = ctx.createStereoPanner(); out.pan.value = clamp(pan, -0.8, 0.8); g.connect(out); } src.connect(low).connect(shake).connect(g); l.connect(deep).connect(shake.gain); wl.connect(wd).connect(w.frequency); w.connect(wg).connect(g); out.connect(bus); src.start(now, Math.random() * loop.duration); for (const o of [l, w, wl]) o.start(now); s = { src, low, shake, g, l, deep, w, wg, from: now, seed: Math.random() * 9, animal, mine, all: [src, l, w, wl] }; gases.set(i, s);
  }
  const age = now - s.from, first = Math.exp(-age * 3.2), wave = 0.045 * Math.sin(age * 7.3 + s.seed) + 0.03 * Math.sin(age * 17.1 + s.seed * 3), milk = kind === 'laban', to = (p, x, k = 0.04) => p.setTargetAtTime(x, now, k);
  to(s.src.playbackRate, (VOICE[animal] ?? 1) ** 0.8 * (0.92 + 0.5 * heat ** 1.4 + wave + 0.16 * first) * (milk ? 1.5 : kind === 'rapid' ? 1.22 : 1), 0.03); to(s.low.frequency, 1700 + 2600 * heat + 1100 * first); to(s.g.gain, (mine ? 0.82 : 0.3) * (0.58 + 0.5 * heat + 0.5 * first) * (milk ? 0.6 : 1), 0.03);
  to(s.deep.gain, 0.45 * over); to(s.shake.gain, 1 - 0.42 * over); to(s.l.frequency, 9 + 10 * over); to(s.w.frequency, 720 + 950 * over); to(s.wg.gain, over > 0.04 ? 0.06 + 0.13 * over : 0.0001);
}
export function ease(i) { const s = gases.get(i); if (!s) return; gases.delete(i); const t = ctx.currentTime; s.g.gain.setTargetAtTime(0.0001, t, 0.018); for (const x of s.all) x.stop(t + 0.14); if (s.mine && t - s.from > 0.5 && Math.random() < 0.5) play(one(FARTS.small, 'e'), { gain: 0.5, rate: (VOICE[s.animal] ?? 1) * rnd(1.2, 1.5), at: 0.05, cut: 0.2 }); }
export const easeAll = () => { for (const i of [...gases.keys()]) ease(i); };
let flowing = null;
export function river(on) { if (!on || flowing || !ctx || !bank.get('water2')) return; const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(); s.buffer = bank.get('water2'); s.loop = true; s.loopStart = 0.12; s.loopEnd = 0.12 + 7.014127; f.type = 'lowpass'; f.frequency.value = 1400; g.gain.value = 0.4; s.connect(f).connect(g).connect(bus); s.start(0, 0.12); flowing = { s, g, f }; }
/** the river gets louder with speed */
export function rush(speed) { if (!flowing) return river(true); flowing.g.gain.setTargetAtTime(0.34 + clamp(speed / 9) * 1.1, ctx.currentTime, 0.2); flowing.f.frequency.setTargetAtTime(900 + 2600 * clamp(speed / 7), ctx.currentTime, 0.2); }

// ---- what stands along the river: the louder the nearer. Every bed is made once and then only turned up and down --------
const beds = new Map(), LEVEL = { falls: 0.55, wind: 0.6, pump: 0.8, wheel: 0.5, saw: 0.34, engine: 1.1, fire: 1.5 };
function bake(seconds, fill) { const R = ctx.sampleRate, b = ctx.createBuffer(1, Math.round(seconds * R), R), x = b.getChannelData(0); fill(x, R); let m = 0; for (const v of x) m = Math.max(m, Math.abs(v)); for (let i = 0; i < x.length; i++) x[i] *= 0.8 / (m || 1); return b; }
/** a struck body: what goes in rings on at f for so long; the end of the ring runs on into its beginning */
function rings(x, R, hits, f, last) { const r = Math.exp(-1 / (last * R)), c = 2 * r * Math.cos((2 * Math.PI * f) / R), n = x.length, push = new Float32Array(n); for (const [t, v] of hits) push[Math.floor((t % (n / R)) * R)] += v; let a = 0, b = 0; for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) { const y = c * a - r * r * b + push[i]; b = a; a = y; if (k) x[i] += y * (1 - r) * 40; } }
const chug = () => bake(1.28, (x, R) => { const hits = Array.from({ length: 8 }, (_, i) => [i * 0.16, 0.8 + 0.2 * ((i * 7) % 3)]); rings(x, R, hits, 128, 0.022); rings(x, R, hits, 410, 0.012); for (const [t, v] of hits) for (let i = 0; i < 0.05 * R; i++) x[Math.floor(t * R) + i] += (Math.random() - 0.5) * 0.5 * v * Math.exp(-i / (0.012 * R)); });
const creak = () => bake(3.6, (x, R) => { const hits = []; for (const [from, last, f0, f1] of [[0.1, 0.75, 26, 74], [1.15, 0.5, 70, 38], [2.2, 0.9, 20, 58]]) for (let t = 0; t < last; t += 1 / (f0 + ((f1 - f0) * t) / last)) hits.push([from + t * (1 + 0.004 * Math.random()), Math.sin((Math.PI * t) / last)]); rings(x, R, hits, 690, 0.006); rings(x, R, hits, 1240, 0.005); rings(x, R, hits, 2150, 0.003); for (let i = 0; i < 26; i++) { const at = Math.floor(Math.random() * (x.length - 0.05 * R)), f = 800 + Math.random() * 1100; for (let k = 0; k < 0.045 * R; k++) x[at + k] += 0.09 * Math.sin((2 * Math.PI * f * (1 + k / (0.09 * R)) * k) / R) * Math.exp(-k / (0.012 * R)); } });
/** the carpenter's blade: a whine that rasps */
const whine = () => bake(0.8, (x, R) => { for (let i = 0; i < x.length; i++) { const t = i / R, rasp = 0.55 + 0.45 * Math.sin(2 * Math.PI * 40 * t) ** 8, f = 2 * Math.PI * 640 * t; x[i] = rasp * (Math.sin(f) + 0.5 * Math.sin(2 * f) + 0.45 * Math.sin(3 * f) + 0.25 * Math.sin(5 * f)) + 0.35 * rasp * (Math.random() - 0.5); } });
/** a large old engine in a hurry */
const roar = () => bake(1, (x, R) => { const hits = Array.from({ length: 12 }, (_, i) => [i / 12, [1, 0.6, 0.8][i % 3]]); rings(x, R, hits, 118, 0.03); rings(x, R, hits, 392, 0.014); rings(x, R, hits, 930, 0.006); rings(x, R, [[0.04, 0.9], [0.54, 0.7]], 1850, 0.02); for (const [t, v] of hits) for (let i = 0; i < 0.03 * R; i++) x[Math.floor(t * R) + i] += (Math.random() - 0.5) * 0.3 * v * Math.exp(-i / (0.01 * R)); });
/** wood that burns under fish */
const crackle = () => bake(2.6, (x, R) => { const hits = Array.from({ length: 46 }, () => [Math.random() * 2.5, Math.random() ** 2.5]); rings(x, R, hits, 1900, 0.0025); rings(x, R, hits, 3300, 0.0015); let low = 0; for (let i = 0; i < x.length; i++) { low += ((Math.random() - 0.5) - low) * 0.09; x[i] += low * 0.5; } });
const MADE = { pump: chug, wheel: creak, saw: whine, engine: roar, fire: crackle };
function bed(k) { const s = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = 0; s.loop = true; s.buffer = MADE[k]?.() ?? hiss; if (s.buffer === hiss) { const f = ctx.createBiquadFilter(); f.type = k === 'wind' ? 'bandpass' : 'lowpass'; f.frequency.value = k === 'wind' ? 560 : 1050; f.Q.value = k === 'wind' ? 1.5 : 0.5; s.connect(f).connect(g); if (k === 'wind') { const l = ctx.createOscillator(), d = ctx.createGain(); l.frequency.value = 0.31; d.gain.value = 260; l.connect(d).connect(f.frequency); l.start(); } } else s.connect(g); g.connect(bus); s.start(); return g.gain; }
let beat = 0, beatAt = 0;
/** near: { falls, wind, pump, wheel, saw, engine, fire, feast, cave } each 0..1; asked several times a second */
export function scene(near) {
  if (!ready()) return; const now = ctx.currentTime; for (const k of Object.keys(LEVEL)) { const v = near[k] ?? 0; if (!beds.has(k)) { if (v < 0.03) continue; beds.set(k, bed(k)); } beds.get(k).setTargetAtTime(LEVEL[k] * v * v, now, 0.15); } cave.gain.setTargetAtTime(0.32 * (near.cave ?? 0), now, 0.2);
  const v = near.feast ?? 0; if (v < 0.04) { beatAt = 0; return; } if (beatAt < now) beatAt = now + 0.04; while (beatAt < now + 0.3) { const k = beat++ % 8, at = beatAt - now; if (k === 0 || k === 4) dum(at, 0.75 * v); else if (k === 1 || k === 3 || k === 6) tak(at, 0.6 * v); beatAt += 0.262; } // the drums of the wedding
}

const SCALE = [0, 1.5, 3, 5, 7, 8, 10, 12, 13.5, 15, 17, 19]; let run = 0, runAt = 0; // bayati, the scale of the songs at home
/** the policeman's whistle, with a pea in it */
const whistle = (t, d) => { tone(t, 2250, d, { type: 'square', vol: 0.12, wob: 150, rate: 34, cut: 5200, a: 0.01 }); tone(t, 2330, d, { vol: 0.25, wob: 120, rate: 34, a: 0.01 }); noise(t, d, { f: 2600, q: 3, vol: 0.14, a: 0.01 }); };
export const SOUND = {
  tap: () => tone(0, 520, 0.07, { to: 300, vol: 0.4 }), pop: () => tone(0, 300, 0.11, { to: 760, vol: 0.5 }), no: () => { tone(0, 233, 0.12, { type: 'square', vol: 0.16, cut: 1500 }); tone(0.12, 185, 0.18, { type: 'square', vol: 0.16, cut: 1500 }); },
  bean: () => { const now = ctx?.currentTime ?? 0; run = now - runAt < 1.3 ? Math.min(run + 1, SCALE.length - 1) : 0; runAt = now; const f = 392 * 2 ** (SCALE[run] / 12); bell(0, f, 0.2, 0.22); play('bubble2', { gain: 0.35, rate: 1 + run * 0.05 }); },
  food: () => { [0, 0.07, 0.14, 0.21].forEach((t, i) => bell(t, 440 * 2 ** (SCALE[i * 2] / 12), 0.22)); throat(0.1, 230, [['m', 0.12, 1, 1.2, 0.8], ['a', 0.1, 1.2, 1.1], ['m', 0.16, 1.1, 0.9, 0.8]], 0.5); },
  splash: (p = 1) => play(one(p > 0.8 ? ['splash1', 'splash7', 'splash11', 'splash4'] : ['splash6', 'splash9', 'splash10', 'splash15', 'splash8'], p > 0.8 ? 'sb' : 'ss'), { gain: 0.35 + 0.5 * Math.min(1.2, p), rate: rnd(0.9, 1.1) }),
  rubber: (p = 1) => { tone(0, 190 + 60 * p, 0.26, { to: 90, type: 'triangle', vol: 0.3 + 0.2 * p, wob: 24, rate: 22 }); play(one(['hit8', 'hit9', 'hit10'], 'r'), { gain: 0.3 + 0.25 * p, rate: 0.75, low: 1400 }); },
  metal: (p = 1) => { play('metal-hit2', { gain: 0.45 + 0.35 * p, rate: 0.6 }); SOUND.rubber(p * 0.8); },
  rock: (p = 1) => { play(one(['rock-hit1', 'rock-falling2', 'rock-falling5'], 'k'), { gain: 0.4 + 0.3 * p, rate: 0.85 }); SOUND.rubber(p); }, wood: (p = 1) => { play(one(['wood-hit1', 'wood-hit3', 'wood-falling2'], 'd'), { gain: 0.6 + 0.25 * p, rate: 0.8 }); SOUND.rubber(p * 0.6); },
  reed: (p = 1) => { noise(0, 0.28, { f: 2600, to: 1100, q: 0.6, vol: 0.4 + 0.2 * p, a: 0.02 }); noise(0.09, 0.2, { f: 3400, to: 1700, q: 0.8, vol: 0.25 }); }, smash: () => { for (const [n, t] of [['wood-breaking1', 0], ['wood-breaking2', 0.06], ['wood-breaking3', 0.13]]) play(n, { gain: 0.9, rate: rnd(0.9, 1.2), at: t }); SOUND.reed(1.6); },
  boing: () => { tone(0, 190, 0.55, { to: 520, type: 'triangle', vol: 0.5, wob: 90, rate: 15 }); tone(0, 95, 0.4, { to: 260, vol: 0.3 }); },
  hole: () => { tone(0, 900, 0.05, { to: 200, type: 'square', vol: 0.4 }); noise(0.03, 1.5, { f: 5200, to: 2600, q: 0.9, vol: 0.5, a: 0.01 }); tone(0.05, 1500, 1.3, { to: 500, type: 'sawtooth', vol: 0.05, wob: 220, rate: 34, cut: 3000 }); },
  pump: (p = 1) => { fart(p * 0.7, 'sheep'); tone(0, 200, 0.24, { to: 420, type: 'triangle', vol: 0.3 }); }, mended: () => { bell(0, 523); bell(0.08, 659); bell(0.16, 784); },
  spill: (n = 0.03) => { play(one(['slime3', 'slime9', 'slime13'], 'w'), { gain: 0.7, rate: rnd(0.9, 1.1) }); play('metal-hit5', { gain: 0.25 + Math.min(0.4, n * 5), rate: 0.7 }); }, slap: () => { play(one(['hit4', 'hit5'], 'h'), { gain: 2.2, rate: 1.1 }); noise(0, 0.1, { type: 'lowpass', f: 4200, vol: 1.7 }); tone(0, 210, 0.09, { to: 90, vol: 0.5 }); }, whoosh: () => noise(0, 0.3, { f: 600, to: 2800, q: 0.9, vol: 0.7, a: 0.12 }),
  burst: () => { play('bang8', { gain: 1, rate: 0.8, far: true }); fart(1.3, 'buffalo'); tone(0, 320, 0.9, { to: 60, type: 'sawtooth', vol: 0.2, cut: 900 }); }, leap: () => { play('cannon3', { gain: 0.9, rate: 0.7, far: true }); tone(0, 160, 0.9, { to: 900, type: 'triangle', vol: 0.3, wob: 40, rate: 12 }); for (let i = 0; i < 4; i++) fart(0.9 + i * 0.1, ['buffalo', 'donkey', 'sheep', 'dog'][i]); },
  dizzy: () => [0, 0.16, 0.32, 0.48].forEach((t, i) => tone(t, 700 + 130 * (i % 2), 0.16, { type: 'triangle', vol: 0.2, wob: 60, rate: 9 })), chorus: (n = 2) => { for (let i = 0; i < n + 1; i++) bell(i * 0.06, 523 * 2 ** (SCALE[i * 2] / 12), 0.2); }, go: () => { [0, 0.16, 0.32].forEach((t, i) => { bell(t, [392, 494, 587][i]); tak(t, 0.6); }); dum(0.48); bell(0.48, 784, 0.3, 0.6); },
  halt: () => { whistle(0, 0.26); whistle(0.34, 0.5); }, lift: () => { noise(0, 0.9, { f: 500, to: 950, q: 4, vol: 0.3, a: 0.2 }); tone(0, 140, 0.9, { to: 260, type: 'sawtooth', vol: 0.12, cut: 1200, wob: 12, rate: 18 }); bell(0.85, 660); bell(0.97, 880); }, ram: () => { SOUND.smash(); play('metal-hit2', { gain: 0.8, rate: 0.7 }); whistle(0.4, 0.75); },
  net: () => { noise(0, 0.35, { f: 500, to: 2400, q: 0.8, vol: 0.7, a: 0.1 }); tone(0.06, 210, 0.6, { to: 430, type: 'triangle', vol: 0.4, wob: 70, rate: 17 }); SOUND.splash(1.2); },
  crash: (p = 1) => { play('cannon3', { gain: 0.85 * p, rate: 0.6, far: true }); play('metal-hit2', { gain: 1.1 * p, rate: 0.42 }); play('metal-hit5', { gain: p, rate: 0.5, at: 0.06 }); play('rock-falling5', { gain: 0.7 * p, rate: 0.7, at: 0.1 }); tone(0, 210, 0.5, { to: 60, vol: 0.5 * p }); SOUND.splash(1.3 * p); },
  crush: () => { play('metal-hit2', { gain: 1.4, rate: 0.36, far: true }); play('cannon3', { gain: 1, rate: 0.55 }); noise(0.05, 0.5, { f: 900, to: 380, q: 0.7, vol: 0.8 }); play('rock-falling2', { gain: 0.8, rate: 0.7, at: 0.12 }); },
  drop: () => { tone(0, 900, 0.75, { to: 280, type: 'triangle', vol: 0.32, wob: 14, rate: 9, a: 0.03 }); noise(0, 0.8, { f: 1100, to: 600, q: 0.6, vol: 0.5, a: 0.2 }); },
  /** the ring goes: a crack, air that flaps away, and seconds later everything that was on it comes down */
  blow: () => { noise(0, 0.2, { type: 'highpass', f: 600, q: 0.4, vol: 2.4, a: 0.001 }); tone(0, 620, 0.16, { to: 120, type: 'square', vol: 0.8, cut: 2600 }); play('bang8', { gain: 1.3, rate: 1.25, far: true }); play(one(FARTS.big, 'big'), { gain: 1.8, rate: 1.3, at: 0.07, cut: 0.7 }); tone(0.08, 1050, 0.85, { to: 260, type: 'sawtooth', vol: 0.24, wob: 170, rate: 26, cut: 2700 }); SOUND.rain(); },
  rain: () => { for (const [t, v] of [[0.84, 0.9], [0.98, 0.6], [1.1, 1]]) play(one(['splash6', 'splash9', 'splash10', 'splash15', 'splash8'], 'ss'), { gain: 0.5 * v, rate: rnd(0.85, 1.15), at: t }); play('metal-hit5', { gain: 0.6, rate: 0.85, at: 1.04 }); },
  blast: () => { play('cannon3', { gain: 1.1, rate: 0.55, far: true }); play('bang8', { gain: 1, rate: 0.62, far: true }); noise(0, 0.9, { f: 1500, to: 380, q: 0.5, vol: 1.1, a: 0.004 }); for (let i = 0; i < 9; i++) noise(0.18 + i * 0.07 + rnd(0, 0.04), 0.03, { f: rnd(1800, 4200), q: 2, vol: rnd(0.2, 0.5) }); SOUND.rain(); },
  /** eaten by a machine: three bites, a burst, and it belches */
  caught: () => { [0, 0.13, 0.27].forEach((t, i) => { play(`wood-breaking${i + 1}`, { gain: 0.7, rate: 0.85, at: t }); play('metal-hit2', { gain: 0.5, rate: 0.5, at: t }); }); play('bang8', { gain: 0.8, rate: 1.1, at: 0.05, far: true }); throat(1, 92, [['o', 0.2, 1.1, 1.25, 0.9, 22], ['a', 0.38, 1.2, 0.8, 1, 24]], 1); },
  sawn: () => { tone(0, 1900, 0.4, { to: 2500, type: 'sawtooth', vol: 0.5, cut: 5200, wob: 120, rate: 57 }); noise(0, 0.35, { f: 4200, to: 2400, q: 1.4, vol: 1.3, a: 0.01 }); },
  sizzle: () => { noise(0, 0.55, { f: 6000, to: 3300, q: 0.7, vol: 1.1, a: 0.03 }); noise(0, 0.4, { f: 500, to: 1500, q: 0.7, vol: 0.9, a: 0.08 }); }, heart: (k = 0.5) => { for (const [t, v] of [[0, 1], [0.16, 0.68]]) { tone(t, 98, 0.17, { to: 52, vol: 0.6 * v * (0.4 + 0.6 * k) }); tone(t, 560, 0.11, { to: 270, type: 'triangle', vol: 1.25 * v * (0.35 + 0.65 * k), a: 0.008 }); noise(t, 0.05, { f: 620, q: 1.2, vol: 0.8 * v * (0.35 + 0.65 * k) }); } },
  phew: () => throat(0, 310, [['h', 0.16, 1, 1, 1.8], ['u', 0.3, 1.3, 0.7, 0.8]], 0.55), rev: () => { SOUND.horn(); tone(0.1, 105, 1.1, { to: 270, type: 'sawtooth', vol: 0.6, cut: 2100, wob: 20, rate: 24, a: 0.08 }); }, clunk: () => { play('metal-hit2', { gain: 1, rate: 0.42, far: true }); play('metal-hit5', { gain: 0.7, rate: 0.55, at: 0.22 }); tone(0.05, 330, 1.25, { to: 82, type: 'sawtooth', vol: 0.2, cut: 1500, wob: 26, rate: 12 }); },
  glug: () => { for (let i = 0; i < 7; i++) tone(i * 0.14 + (i % 2) * 0.03, 330 - i * 22, 0.13, { to: 640 - i * 38, vol: 0.5 }); play('bubble3', { gain: 0.9, rate: 0.7, at: 0.2 }); play('bubble1', { gain: 0.8, rate: 0.6, at: 0.6 }); }, gone: () => { tone(0, 1250, 1.3, { to: 200, type: 'triangle', vol: 0.32, wob: 22, rate: 8, a: 0.04 }); play('cannon3', { at: 1.3, gain: 0.5, rate: 0.7, far: true }); },
  back: () => { tone(0, 240, 0.3, { to: 900, type: 'triangle', vol: 0.3 }); bell(0.26, 523); bell(0.34, 659); }, save: () => { [0, 0.12, 0.24, 0.48].forEach((t, i) => bell(t, [523, 659, 784, 1046][i], 0.24, 0.5)); dum(0, 0.6); tak(0.24, 0.5); tak(0.36, 0.5); dum(0.48, 0.7); for (const [f, t] of [[205, 0.5], [262, 0.54], [318, 0.57]]) throat(t, f, [['h', 0.05], ['e', 0.42, 1.05, 1.35], ['e', 0.2, 1.35, 1.1, 0.7]], 0.32); }, horn: () => { for (const t of [0, 0.34]) { tone(t, 311, 0.26, { type: 'sawtooth', vol: 0.42, cut: 2300, a: 0.02 }); tone(t, 392, 0.26, { type: 'sawtooth', vol: 0.34, cut: 2300, a: 0.02 }); } },
  star: (i = 0) => { bell(0, 523 * 2 ** (i * 4 / 12), 0.3, 0.7); play('firework1', { gain: 0.3, rate: 1.3 }); }, win: () => { [[0, 392], [0.14, 392], [0.28, 392], [0.42, 523], [0.7, 466], [0.84, 523], [1, 659]].forEach(([t, f], i) => { const d = i === 6 ? 0.9 : 0.16; tone(t, f, d, { type: 'sawtooth', vol: 0.18, cut: 2600, a: 0.015 }); tone(t, f / 2, d, { type: 'sawtooth', vol: 0.12, cut: 1500, a: 0.015 }); }); [0, 0.28, 0.42, 0.7, 1].forEach((t) => dum(t, 0.7)); [0.14, 0.56, 0.84].forEach((t) => tak(t, 0.7)); halhoola(1.2); },
  sad: () => { [[0, 311], [0.33, 294], [0.66, 277]].forEach(([t, f]) => tone(t, f, 0.32, { type: 'sawtooth', vol: 0.26, cut: 1700, q: 3, a: 0.03 })); tone(0.99, 262, 1.1, { to: 247, type: 'sawtooth', vol: 0.3, cut: 1500, q: 3, a: 0.03, wob: 9, rate: 5.5 }); }, join: (n = 0) => { bell(0, 392 * 2 ** ((n % 6) / 6)); bell(0.09, 523 * 2 ** ((n % 6) / 6)); }, bye: () => { bell(0, 440, 0.16); bell(0.1, 330, 0.16); },
};
/** «هلهولة»: three voices, tongue going ten times a second */
export function halhoola(at = 0) {
  if (!ready()) return; for (const [f, d, v] of [[930, 0, 1], [1010, 0.06, 0.8], [880, 0.13, 0.7]]) { const t = ctx.currentTime + at + d, len = 2.3 - d, o = ctx.createOscillator(), g = ctx.createGain(), m = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain(), pg = ctx.createGain(), mix = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.82, t); o.frequency.linearRampToValueAtTime(f * 1.08, t + 0.35); o.frequency.linearRampToValueAtTime(f, t + len); l.type = 'square'; l.frequency.value = 9.5 + d * 6; lg.gain.value = 0.32; pg.gain.value = 46; m.gain.value = 0.55; l.connect(lg).connect(m.gain); l.connect(pg).connect(o.frequency); for (const [ff, q, w] of [[1050, 5, 1], [2700, 7, 0.7]]) { const b = ctx.createBiquadFilter(), bg = ctx.createGain(); b.type = 'bandpass'; b.frequency.value = ff; b.Q.value = q; bg.gain.value = w; o.connect(b).connect(bg).connect(mix); } g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.4 * v, t + 0.18); g.gain.setValueAtTime(0.4 * v, t + len - 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + len); mix.connect(m).connect(g).connect(bus); for (const x of [o, l]) { x.start(t); x.stop(t + len + 0.05); } }
}
export const sound = (name, arg) => { if (ready()) try { SOUND[name]?.(arg); } catch { /* out of voices: stay quiet */ } };
/** a light tap in the hand, where the phone can */
export const buzz = (ms) => { if (!muted && navigator.userActivation?.hasBeenActive !== false) try { navigator.vibrate?.(ms); } catch { /* not allowed */ } };
