// Recorded effects and the hum of the room. No music: the owner has not asked for it yet.
import { store, urlOf } from './offline.ts';
import type * as THREE from 'three';

const NAMES = ['shot', 'shotbig', 'click', 'pump', 'insert', 'lift', 'put', 'shell', 'glass', 'clink', 'cup', 'stir', 'drop', 'pick', 'slap', 'dice', 'rattle', 'beads', 'coin', 'clang', 'hook', 'crush', 'can', 'tray', 'body', 'saw', 'whoosh', 'slide', 'smoke', 'sip', 'gulp', 'choke', 'oath', 'eye', 'lie', 'power', 'round', 'win', 'breath', 'heart'] as const;
export type SoundName = (typeof NAMES)[number];
const GAIN: Partial<Record<SoundName, number>> = { shot: 0.95, shotbig: 1.25, power: 2.2, click: 1.3, beads: 1.6, coin: 1.5, dice: 1.6, clink: 1.2, shell: 1.5, can: 1.4 };
export class Sound {
  private ctx: AudioContext | null = null; private out!: GainNode; private dull!: BiquadFilterNode; private readonly buf = new Map<string, AudioBuffer>(); private readonly loops = new Map<string, { s: AudioBufferSourceNode; g: GainNode }>(); private vol = Number(store.get('kh-vol') ?? 1); private readonly late = new Map<string, number>();
  /** Browsers only allow sound after a touch, so this is called on the first one. */
  wake() {
    if (this.ctx) { if (this.ctx.state !== 'running') void this.ctx.resume(); return; }
    const c = this.ctx = new AudioContext({ latencyHint: 'interactive' }); this.out = c.createGain(); this.out.gain.value = this.vol; this.dull = c.createBiquadFilter(); this.dull.type = 'lowpass'; this.dull.frequency.value = 20000; const comp = c.createDynamicsCompressor(); comp.threshold.value = -8; comp.ratio.value = 6; comp.attack.value = 0.002; comp.release.value = 0.18; this.dull.connect(comp).connect(this.out).connect(c.destination); this.room();
    for (const n of NAMES) void fetch(urlOf(`sfx/${n}.mp3`)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))).then((b) => c.decodeAudioData(b)).then((b) => { this.buf.set(n, b); }).catch(() => { /* a missing noise must not stop a game */ });
    document.addEventListener('visibilitychange', () => { if (document.hidden) void c.suspend(); else void c.resume(); });
  }
  get volume() { return this.vol; }
  set volume(v: number) { this.vol = v; store.set('kh-vol', String(v)); if (this.ctx) this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05); }
  /** Wind through the ceiling and a bad wire in the lamp. */
  private room() {
    const c = this.ctx!; const b = c.createBuffer(1, c.sampleRate * 6, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * 0.985 + (Math.random() * 2 - 1) * 0.015; d[i] = l * 6; } for (let i = 0; i < 4000; i++) { const k = i / 4000; d[i] = d[i]! * k + d[d.length - 4000 + i]! * (1 - k); }
    const n = c.createBufferSource(); n.buffer = b; n.loop = true; n.loopEnd = 6 - 4000 / c.sampleRate; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 210; f.Q.value = 0.6; const g = c.createGain(); g.gain.value = 0.085; const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 0.045; lfo.connect(lg).connect(g.gain); n.connect(f).connect(g).connect(this.dull); n.start(); lfo.start();
    const h = c.createOscillator(); h.type = 'sawtooth'; h.frequency.value = 100; const hf = c.createBiquadFilter(); hf.type = 'bandpass'; hf.frequency.value = 900; hf.Q.value = 3; const hg = c.createGain(); hg.gain.value = 0.010; h.connect(hf).connect(hg).connect(this.dull); h.start();
  }
  play(n: SoundName, at?: THREE.Vector3, gain = 1, rate = 1) {
    const c = this.ctx, b = this.buf.get(n); if (!c || !b || c.state !== 'running') return; const now = c.currentTime; if (now - (this.late.get(n) ?? -1) < 0.03) return; this.late.set(n, now);
    const s = c.createBufferSource(); s.buffer = b; s.playbackRate.value = rate * (0.97 + Math.random() * 0.06); const g = c.createGain(); g.gain.value = gain * (GAIN[n] ?? 1); const p = c.createStereoPanner(); p.pan.value = at ? Math.max(-0.8, Math.min(0.8, at.x * 0.7)) : 0; s.connect(g).connect(p).connect(n.startsWith('shot') ? this.out : this.dull); s.start();
  }
  private loop(n: SoundName, on: boolean, gain: number, rate = 1) {
    const c = this.ctx, b = this.buf.get(n), old = this.loops.get(n); if (!c) return; if (!on) { if (old) { old.g.gain.setTargetAtTime(0, c.currentTime, 0.25); old.s.stop(c.currentTime + 1.2); this.loops.delete(n); } return; } if (old || !b) return;
    const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = rate; const g = c.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(gain, c.currentTime, 0.12); s.connect(g).connect(this.dull); s.start(); this.loops.set(n, { s, g });
  }
  heart(on: boolean) { this.loop('heart', on, 0.9); }
  breath(on: boolean) { this.loop('breath', on, 0.75); }
  /** After a shot close to the ear: everything far away, and one thin note. */
  ring(sec: number) {
    const c = this.ctx; if (!c) return; const t = c.currentTime; const f = this.dull.frequency; f.cancelScheduledValues(t); f.setValueAtTime(420, t); f.setValueAtTime(420, t + sec * 0.35); f.exponentialRampToValueAtTime(20000, t + sec * 1.3);
    for (const [hz, v] of [[3950, 0.034], [4020, 0.022]] as const) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = hz; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, t + sec); o.connect(g).connect(this.out); o.start(t); o.stop(t + sec); }
  }
}
