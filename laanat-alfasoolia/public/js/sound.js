// The noises. Bangs, splashes and farts are small recorded files (CC0); the squeezing, the animals' voices and their talk are made here from oscillators.
const FARTS = { small: ['fart6', 'fart10', 'fart5'], mid: ['fart11', 'fart7', 'fart3', 'fart9'], big: ['fart12', 'fart2', 'fart13', 'fart1'], huge: ['fart8', 'fart4'] };
const FILES = [...Object.values(FARTS).flat(), 'splash1', 'splash4', 'splash5', 'splash6', 'splash7', 'splash8', 'splash9', 'splash10', 'splash11', 'splash15', 'bubble1', 'bubble2', 'bubble3', 'slime3', 'slime9', 'slime13', 'cannon3', 'bang8', 'hit4', 'hit5', 'hit8', 'hit9', 'hit10', 'wood-breaking1', 'wood-breaking2', 'wood-breaking3', 'wood-hit1', 'wood-hit3', 'wood-falling2', 'rock-hit1', 'rock-falling2', 'rock-falling5', 'metal-hit2', 'metal-hit5', 'firework1', 'firework2', 'water2'];
const VOICE = { buffalo: 0.7, donkey: 0.95, sheep: 1.16, dog: 1.08, cat: 1.36, jackal: 1.22, horse: 0.84, duck: 1.6 };
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

let ctx = null, bus, echo, hiss, muted = false, bank = new Map(), lastPick = {}, voices = 0;
try { muted = localStorage.getItem('fasoolia.mute') === '1'; } catch { /* private window */ }
export const isMuted = () => muted;
export function setMute(on) { muted = on; try { localStorage.setItem('fasoolia.mute', on ? '1' : '0'); } catch { /* fine */ } if (bus) bus.gain.setTargetAtTime(on ? 0 : 0.9, ctx.currentTime, 0.03); }

/** builds the desk; an offline context can be handed in to look at the sounds */
export function open(context) {
  if (ctx && !context) return ctx; const Kind = globalThis.AudioContext ?? globalThis.webkitAudioContext; if (!context && !Kind) return null;
  ctx = context ?? new Kind({ latencyHint: 'interactive' }); try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* only on iPhones */ }
  const press = ctx.createDynamicsCompressor(); press.threshold.value = -14; press.ratio.value = 5; press.attack.value = 0.003; press.release.value = 0.18; bus = ctx.createGain(); bus.gain.value = muted ? 0 : 0.9; const last = ctx.createWaveShaper(), curve = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = (i / 1024 - 1) * 2, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.28 * Math.tanh((a - 0.7) / 0.28)); } last.curve = curve; const half = ctx.createGain(); half.gain.value = 0.5; bus.connect(press).connect(half).connect(last).connect(ctx.destination); // rounds off what is too loud instead of crackling
  echo = ctx.createGain(); const d = ctx.createDelay(1), back = ctx.createGain(), dull = ctx.createBiquadFilter(); d.delayTime.value = 0.27; back.gain.value = 0.42; dull.type = 'lowpass'; dull.frequency.value = 1500; echo.gain.value = 0.42; echo.connect(d).connect(dull).connect(bus); dull.connect(back).connect(d);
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
export function fart(power, animal, kind = '', pan = 0) {
  const v = VOICE[animal] ?? 1, wild = rnd(0.93, 1.07);
  if (kind === 'laban') return play(one(FARTS.small, 's'), { rate: 1.55 * v * wild, gain: 1, pan }); if (kind === 'rapid') return play(one(FARTS.small, 's'), { rate: 1.12 * v * wild, gain: 1.15, pan });
  if (power >= 1.18) { play(one(FARTS.huge, 'h'), { rate: 1.08 * v ** 0.7 * wild, gain: 1.5, pan, cut: 2.1, far: true }); play('cannon3', { gain: 0.5, rate: 0.8, pan }); tone(0, 150, 0.5, { to: 48, vol: 0.5 }); return; }
  const set = power < 0.36 ? 'small' : power < 0.78 ? 'mid' : 'big'; play(one(FARTS[set], set), { rate: v * (1.16 - 0.2 * power) * wild, gain: 1.05 + 0.5 * power, pan, cut: 0.28 + 1.15 * power, far: power > 0.9 }); if (power > 0.6) tone(0, 170, 0.22, { to: 60, vol: 0.28 * power }); if (Math.random() < 0.13) play(one(['slime3', 'slime9', 'slime13'], 'w'), { gain: 0.6, at: 0.12 * power, pan });
}
/** the rubbery strain of holding it in; one per seat, follows the charge until stop() */
const strains = new Map();
export function strain(i, charge, over, animal) {
  if (charge <= 0 || !ready()) return ease(i); let s = strains.get(i); const v = VOICE[animal] ?? 1, now = ctx.currentTime;
  if (!s) { const o = ctx.createOscillator(), lfo = ctx.createOscillator(), depth = ctx.createGain(), trem = ctx.createGain(), band = ctx.createBiquadFilter(), g = ctx.createGain(), w = ctx.createOscillator(), wg = ctx.createGain(), wl = ctx.createOscillator(), wd = ctx.createGain(); o.type = 'sawtooth'; lfo.type = 'triangle'; band.type = 'bandpass'; band.Q.value = 2.2; depth.gain.value = 0.5; trem.gain.value = 0.5; g.gain.value = 0.0001; wg.gain.value = 0.0001; w.type = 'triangle'; wl.frequency.value = 26; wd.gain.value = 40; lfo.connect(depth).connect(trem.gain); o.connect(band).connect(trem).connect(g).connect(bus); wl.connect(wd).connect(w.frequency); w.connect(wg).connect(bus); for (const x of [o, lfo, w, wl]) x.start(); s = { o, lfo, band, g, w, wg, all: [o, lfo, w, wl] }; strains.set(i, s); }
  s.o.frequency.setTargetAtTime((74 + 105 * charge + 60 * over) * v, now, 0.03); s.lfo.frequency.setTargetAtTime(10 + 17 * charge + 12 * over, now, 0.05); s.band.frequency.setTargetAtTime(430 + 900 * charge, now, 0.05); s.g.gain.setTargetAtTime(0.1 + 0.26 * charge, now, 0.04); s.w.frequency.setTargetAtTime(900 + 1100 * over, now, 0.04); s.wg.gain.setTargetAtTime(0.0001 + 0.12 * over, now, 0.05);
}
export function ease(i) { const s = strains.get(i); if (!s) return; strains.delete(i); const t = ctx.currentTime; s.g.gain.setTargetAtTime(0.0001, t, 0.015); s.wg.gain.setTargetAtTime(0.0001, t, 0.015); for (const x of s.all) x.stop(t + 0.12); }
export const easeAll = () => { for (const i of [...strains.keys()]) ease(i); };
let flowing = null;
export function river(on) { if (!on || flowing || !ctx || !bank.get('water2')) return; const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(); s.buffer = bank.get('water2'); s.loop = true; s.loopStart = 0.12; s.loopEnd = 0.12 + 7.014127; f.type = 'lowpass'; f.frequency.value = 1400; g.gain.value = 0.4; s.connect(f).connect(g).connect(bus); s.start(0, 0.12); flowing = { s, g, f }; }
/** the river gets louder with speed */
export function rush(speed) { if (!flowing) return river(true); flowing.g.gain.setTargetAtTime(0.34 + clamp(speed / 9) * 1.1, ctx.currentTime, 0.2); flowing.f.frequency.setTargetAtTime(900 + 2600 * clamp(speed / 7), ctx.currentTime, 0.2); }

const SCALE = [0, 1.5, 3, 5, 7, 8, 10, 12, 13.5, 15, 17, 19]; let run = 0, runAt = 0; // bayati, the scale of the songs at home
export const SOUND = {
  tap: () => tone(0, 520, 0.07, { to: 300, vol: 0.4 }), pop: () => tone(0, 300, 0.11, { to: 760, vol: 0.5 }), no: () => { tone(0, 233, 0.12, { type: 'square', vol: 0.16, cut: 1500 }); tone(0.12, 185, 0.18, { type: 'square', vol: 0.16, cut: 1500 }); },
  bean: () => { const now = ctx?.currentTime ?? 0; run = now - runAt < 1.3 ? Math.min(run + 1, SCALE.length - 1) : 0; runAt = now; const f = 392 * 2 ** (SCALE[run] / 12); bell(0, f, 0.2, 0.22); play('bubble2', { gain: 0.35, rate: 1 + run * 0.05 }); },
  food: () => { [0, 0.07, 0.14, 0.21].forEach((t, i) => bell(t, 440 * 2 ** (SCALE[i * 2] / 12), 0.22)); throat(0.1, 230, [['m', 0.12, 1, 1.2, 0.8], ['a', 0.1, 1.2, 1.1], ['m', 0.16, 1.1, 0.9, 0.8]], 0.5); },
  splash: (p = 1) => play(one(p > 0.8 ? ['splash1', 'splash7', 'splash11', 'splash4'] : ['splash6', 'splash9', 'splash10', 'splash15', 'splash8'], p > 0.8 ? 'sb' : 'ss'), { gain: 0.35 + 0.5 * Math.min(1.2, p), rate: rnd(0.9, 1.1) }),
  rubber: (p = 1) => { tone(0, 190 + 60 * p, 0.26, { to: 90, type: 'triangle', vol: 0.3 + 0.2 * p, wob: 24, rate: 22 }); play(one(['hit8', 'hit9', 'hit10'], 'r'), { gain: 0.3 + 0.25 * p, rate: 0.75, low: 1400 }); },
  rock: (p = 1) => { play(one(['rock-hit1', 'rock-falling2', 'rock-falling5'], 'k'), { gain: 0.4 + 0.3 * p, rate: 0.85 }); SOUND.rubber(p); }, wood: (p = 1) => { play(one(['wood-hit1', 'wood-hit3', 'wood-falling2'], 'd'), { gain: 0.6 + 0.25 * p, rate: 0.8 }); SOUND.rubber(p * 0.6); },
  reed: (p = 1) => { noise(0, 0.28, { f: 2600, to: 1100, q: 0.6, vol: 0.4 + 0.2 * p, a: 0.02 }); noise(0.09, 0.2, { f: 3400, to: 1700, q: 0.8, vol: 0.25 }); }, smash: () => { for (const [n, t] of [['wood-breaking1', 0], ['wood-breaking2', 0.06], ['wood-breaking3', 0.13]]) play(n, { gain: 0.9, rate: rnd(0.9, 1.2), at: t }); SOUND.reed(1.6); },
  boing: () => { tone(0, 190, 0.55, { to: 520, type: 'triangle', vol: 0.5, wob: 90, rate: 15 }); tone(0, 95, 0.4, { to: 260, vol: 0.3 }); },
  hole: () => { tone(0, 900, 0.05, { to: 200, type: 'square', vol: 0.4 }); noise(0.03, 1.5, { f: 5200, to: 2600, q: 0.9, vol: 0.5, a: 0.01 }); tone(0.05, 1500, 1.3, { to: 500, type: 'sawtooth', vol: 0.05, wob: 220, rate: 34, cut: 3000 }); },
  pump: (p = 1) => { fart(p * 0.7, 'sheep'); tone(0, 200, 0.24, { to: 420, type: 'triangle', vol: 0.3 }); }, mended: () => { bell(0, 523); bell(0.08, 659); bell(0.16, 784); },
  spill: (n = 0.03) => { play(one(['slime3', 'slime9', 'slime13'], 'w'), { gain: 0.7, rate: rnd(0.9, 1.1) }); play('metal-hit5', { gain: 0.25 + Math.min(0.4, n * 5), rate: 0.7 }); }, slap: () => { play(one(['hit4', 'hit5'], 'h'), { gain: 2.2, rate: 1.1 }); noise(0, 0.1, { type: 'lowpass', f: 4200, vol: 1.7 }); tone(0, 210, 0.09, { to: 90, vol: 0.5 }); }, whoosh: () => noise(0, 0.3, { f: 600, to: 2800, q: 0.9, vol: 0.7, a: 0.12 }),
  burst: () => { play('bang8', { gain: 1, rate: 0.8, far: true }); fart(1.3, 'buffalo'); tone(0, 320, 0.9, { to: 60, type: 'sawtooth', vol: 0.2, cut: 900 }); }, leap: () => { play('cannon3', { gain: 0.9, rate: 0.7, far: true }); tone(0, 160, 0.9, { to: 900, type: 'triangle', vol: 0.3, wob: 40, rate: 12 }); for (let i = 0; i < 4; i++) fart(0.9 + i * 0.1, ['buffalo', 'donkey', 'sheep', 'dog'][i]); },
  dizzy: () => [0, 0.16, 0.32, 0.48].forEach((t, i) => tone(t, 700 + 130 * (i % 2), 0.16, { type: 'triangle', vol: 0.2, wob: 60, rate: 9 })), chorus: (n = 2) => { for (let i = 0; i < n + 1; i++) bell(i * 0.06, 523 * 2 ** (SCALE[i * 2] / 12), 0.2); }, go: () => { [0, 0.16, 0.32].forEach((t, i) => { bell(t, [392, 494, 587][i]); tak(t, 0.6); }); dum(0.48); bell(0.48, 784, 0.3, 0.6); },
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
