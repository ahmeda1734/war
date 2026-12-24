// Effects are made here from noise, sines and horns; the orchestra lives in music.ts.
import { local } from './storage.ts';
import { Music } from './music.ts';
type Make = (c: AudioContext, o: AudioNode, t: number, v: number) => void;
const KEY = 'rayat.sound', S = { sfx: 0.8, music: 0.6, on: true };
try { Object.assign(S, JSON.parse(local.getItem(KEY) ?? '{}')); } catch { /* first visit */ }

let noiseBuf: AudioBuffer | null = null;
const noise = (c: AudioContext): AudioBuffer => { if (!noiseBuf) { noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return noiseBuf; };
const env = (c: AudioContext, o: AudioNode, t: number, v: number, a: number, d: number) => { const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0008, t + a + d); g.connect(o); return g; };
const hiss = (c: AudioContext, o: AudioNode, t: number, v: number, f: number, q: number, d: number, type: BiquadFilterType = 'bandpass', f2 = f, a = 0.002) => { const s = c.createBufferSource(); s.buffer = noise(c); const b = c.createBiquadFilter(); b.type = type; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t + d); b.Q.value = q; s.connect(b); b.connect(env(c, o, t, v, a, d)); s.start(t, Math.random() * 0.5); s.stop(t + a + d + 0.05); };
const tone = (c: AudioContext, o: AudioNode, t: number, v: number, f: number, d: number, type: OscillatorType = 'sine', f2 = f, a = 0.003) => { const s = c.createOscillator(); s.type = type; s.frequency.setValueAtTime(f, t); if (f2 !== f) s.frequency.exponentialRampToValueAtTime(f2, t + d); s.connect(env(c, o, t, v, a, d)); s.start(t); s.stop(t + a + d + 0.05); };
const r = (a: number, b: number) => a + Math.random() * (b - a);
/** A blown horn: stacked saws opening up. */
const horn = (c: AudioContext, o: AudioNode, t: number, v: number, f: number, d: number) => { const g = c.createGain(), b = c.createBiquadFilter(); b.type = 'lowpass'; b.frequency.setValueAtTime(260, t); b.frequency.linearRampToValueAtTime(1500, t + 0.16); b.frequency.linearRampToValueAtTime(700, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.09); g.gain.setValueAtTime(v, t + d * 0.7); g.gain.exponentialRampToValueAtTime(0.001, t + d); b.connect(g); g.connect(o); for (const k of [1, 1.004, 2.003]) { const s = c.createOscillator(); s.type = 'sawtooth'; s.frequency.setValueAtTime(f * k * 0.96, t); s.frequency.linearRampToValueAtTime(f * k, t + 0.07); s.connect(b); s.start(t); s.stop(t + d + 0.05); } };
const drum = (c: AudioContext, o: AudioNode, t: number, v: number, f = 95) => { tone(c, o, t, v, f * 1.7, 0.26, 'sine', f * 0.7); hiss(c, o, t, v * 0.25, 900, 0.7, 0.05); };

const BANK: Record<string, { v: number; gap: number; f: Make }> = {
  tap: { v: 0.25, gap: 40, f: (c, o, t, v) => { tone(c, o, t, v, 520, 0.05, 'triangle', 380); hiss(c, o, t, v * 0.4, 2400, 1, 0.03); } },
  pick: { v: 0.26, gap: 60, f: (c, o, t, v) => { tone(c, o, t, v, 330, 0.07, 'triangle', 440); hiss(c, o, t, v * 0.5, 1700, 1.5, 0.04); } },
  ok: { v: 0.28, gap: 60, f: (c, o, t, v) => { tone(c, o, t, v, 392, 0.07, 'triangle'); tone(c, o, t + 0.06, v, 587, 0.09, 'triangle'); } },
  no: { v: 0.34, gap: 160, f: (c, o, t, v) => { tone(c, o, t, v, 190, 0.12, 'square', 140); } },
  march: { v: 0.4, gap: 90, f: (c, o, t, v) => { drum(c, o, t, v * 0.8, 85); hiss(c, o, t + 0.05, v * 0.3, 1300, 0.8, 0.09); } },
  charge: { v: 0.42, gap: 140, f: (c, o, t, v) => { hiss(c, o, t, v * 0.8, 3600, 6, 0.24, 'bandpass', 5600); drum(c, o, t, v, 80); } },
  flag: { v: 0.3, gap: 80, f: (c, o, t, v) => { hiss(c, o, t, v, 700, 1, 0.13, 'bandpass', 1500, 0.03); } },
  place: { v: 0.5, gap: 80, f: (c, o, t, v) => { drum(c, o, t, v, 70); hiss(c, o, t + 0.02, v * 0.5, 500, 0.8, 0.16); } },
  hammer: { v: 0.24, gap: 90, f: (c, o, t, v) => { const p = r(0.9, 1.15); tone(c, o, t, v, 760 * p, 0.05, 'square', 420 * p); hiss(c, o, t, v, 1900 * p, 2, 0.05); } },
  chop: { v: 0.24, gap: 100, f: (c, o, t, v) => { const p = r(0.85, 1.15); hiss(c, o, t, v * 1.2, 900 * p, 1.6, 0.07); tone(c, o, t, v * 0.8, 240 * p, 0.07, 'triangle', 130); } },
  mine: { v: 0.2, gap: 100, f: (c, o, t, v) => { const p = r(0.9, 1.2); tone(c, o, t, v * 0.6, 2300 * p, 0.12, 'triangle', 2100 * p); hiss(c, o, t, v, 3800, 3, 0.05); } },
  timber: { v: 0.34, gap: 200, f: (c, o, t, v) => { hiss(c, o, t, v * 0.6, 600, 0.7, 0.4, 'bandpass', 1400, 0.1); drum(c, o, t + 0.38, v, 60); } },
  arrow: { v: 0.16, gap: 35, f: (c, o, t, v) => { hiss(c, o, t, v, 2600 * r(0.9, 1.2), 2.4, 0.16, 'bandpass', 900); tone(c, o, t, v * 0.6, 180, 0.05, 'triangle', 90); } },
  thud: { v: 0.17, gap: 40, f: (c, o, t, v) => { hiss(c, o, t, v, 1000 * r(0.8, 1.2), 1.2, 0.05); tone(c, o, t, v, 170, 0.06, 'sine', 90); } },
  hit: { v: 0.25, gap: 45, f: (c, o, t, v) => { const p = r(0.85, 1.25); for (const k of [1, 1.51, 2.37]) tone(c, o, t, v * 0.32, 1750 * p * k, 0.13, 'triangle'); hiss(c, o, t, v, 4200, 2, 0.05); } },
  smash: { v: 0.4, gap: 90, f: (c, o, t, v) => { drum(c, o, t, v, 65); hiss(c, o, t, v * 0.7, 700, 0.7, 0.14); } },
  sling: { v: 0.4, gap: 120, f: (c, o, t, v) => { hiss(c, o, t, v * 0.7, 320, 1, 0.3, 'bandpass', 1300, 0.05); tone(c, o, t, v * 0.7, 120, 0.16, 'triangle', 60); } },
  boom: { v: 0.6, gap: 90, f: (c, o, t, v) => { drum(c, o, t, v, 50); hiss(c, o, t, v * 0.8, 800, 0.5, 0.45, 'lowpass', 120); } },
  raze: { v: 0.8, gap: 200, f: (c, o, t, v) => { for (let i = 0; i < 5; i++) { hiss(c, o, t + i * r(0.06, 0.12), v * 0.5, r(300, 1100), 0.6, 0.35, 'lowpass', 90); } drum(c, o, t, v, 42); drum(c, o, t + 0.24, v * 0.7, 50); } },
  die: { v: 0.16, gap: 90, f: (c, o, t, v) => { tone(c, o, t, v, 210 * r(0.9, 1.2), 0.18, 'sawtooth', 95); hiss(c, o, t + 0.1, v, 500, 1, 0.12); } },
  built: { v: 0.4, gap: 200, f: (c, o, t, v) => { [294, 370, 440].forEach((f, i) => tone(c, o, t + i * 0.08, v * 0.7, f, 0.3, 'triangle')); drum(c, o, t, v * 0.7, 80); } },
  trained: { v: 0.26, gap: 150, f: (c, o, t, v) => { horn(c, o, t, v * 0.32, 294, 0.22); } },
  coin: { v: 0.36, gap: 120, f: (c, o, t, v) => { [1320, 1760, 2090].forEach((f, i) => tone(c, o, t + i * 0.055, v * 0.5, f, 0.24, 'triangle')); } },
  tech: { v: 0.4, gap: 200, f: (c, o, t, v) => { [440, 554, 659, 880].forEach((f, i) => tone(c, o, t + i * 0.07, v * 0.5, f, 0.35, 'triangle')); } },
  alarm: { v: 0.6, gap: 3500, f: (c, o, t, v) => { horn(c, o, t, v * 0.4, 220, 0.3); horn(c, o, t + 0.34, v * 0.4, 220, 0.5); } },
  age: { v: 0.8, gap: 500, f: (c, o, t, v) => { [[0, 196], [0.22, 294], [0.44, 392]].forEach(([d, f]) => horn(c, o, t + d!, v * 0.36, f!, d === 0.44 ? 1.3 : 0.3)); [0, 0.22, 0.44, 0.66].forEach((d) => drum(c, o, t + d, v * 0.7, 70)); } },
  beacon: { v: 0.6, gap: 400, f: (c, o, t, v) => { hiss(c, o, t, v * 0.6, 400, 0.5, 0.7, 'lowpass', 2200, 0.2); horn(c, o, t + 0.1, v * 0.34, 294, 0.8); } },
  win: { v: 0.9, gap: 1000, f: (c, o, t, v) => { [[0, 294], [0.2, 294], [0.4, 392], [0.75, 370], [0.95, 440], [1.2, 587]].forEach(([d, f]) => horn(c, o, t + d!, v * 0.34, f!, d === 1.2 ? 2 : 0.32)); [0, 0.2, 0.4, 0.75, 0.95, 1.2].forEach((d) => drum(c, o, t + d, v * 0.8, 70)); } },
  lose: { v: 0.8, gap: 1000, f: (c, o, t, v) => { [[0, 220], [0.6, 208], [1.2, 165]].forEach(([d, f]) => horn(c, o, t + d!, v * 0.32, f!, d === 1.2 ? 1.9 : 0.6)); drum(c, o, t, v, 50); drum(c, o, t + 1.2, v, 46); } },
  tick: { v: 0.3, gap: 300, f: (c, o, t, v) => { drum(c, o, t, v, 110); } },
};

export class Sfx {
  private c: AudioContext | null = null;
  private out: GainNode | null = null;
  private last = new Map<string, number>();
  readonly music = new Music();
  vol = S;
  constructor() {
    // a phone may refuse to sleep or wake the sound; the game goes on without it
    const wake = () => { this.start(); if (this.c && this.c.state !== 'running') this.c.resume().catch(() => {}); };
    for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, wake, { passive: true });
    document.addEventListener('visibilitychange', () => { if (!this.c) return; (document.hidden ? this.c.suspend() : this.c.resume()).catch(() => {}); });
  }
  private start() {
    if (this.c) return;
    try { this.c = new AudioContext({ latencyHint: 'interactive' }); } catch { return; }
    const lim = this.c.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 5; lim.connect(this.c.destination);
    this.out = this.c.createGain(); this.out.connect(lim); this.music.attach(this.c, this.c.destination); this.apply();
  }
  apply() { if (this.out) this.out.gain.value = S.sfx; this.music.level(S.on, S.music); local.setItem(KEY, JSON.stringify(S)); }
  /** one tap: music on or off, remembered */
  toggle(): boolean { S.on = !(S.on && S.music > 0); if (S.on && S.music === 0) S.music = 0.6; this.apply(); dispatchEvent(new Event('rayat-music')); return S.on; }
  get tune() { return S.on && S.music > 0; }
  /** pan -1..1, gain 0..1 for distance */
  play(id: string, gain = 1, pan = 0) {
    if ((id === 'win' || id === 'lose' || (id === 'age' && gain === 1)) && this.music.sting(id)) return;
    const c = this.c, b = BANK[id]; if (!c || !this.out || !b || c.state !== 'running' || S.sfx === 0 || gain <= 0.02) return;
    const now = performance.now(); if (now - (this.last.get(id) ?? -1e9) < b.gap) return; this.last.set(id, now);
    let o: AudioNode = this.out; if (pan) { const p = c.createStereoPanner(); p.pan.value = Math.max(-0.8, Math.min(0.8, pan)); p.connect(this.out); o = p; }
    b.f(c, o, c.currentTime + 0.005, b.v * gain);
  }

}
