// The music: loops of whole bars that begin together, and one hand that decides how much of each is heard. What they are is written in tools/sound/score.py.
// It knows only what everybody at the table can see (candles, a sawn gun, whose turn it is). It never knows what is in the gun, so nobody can hear it there.
import { urlOf } from './offline.ts';

/** off · before a match · while they play · while somebody holds the gun to somebody · somebody is dead · somebody has won */
export type Air = 'off' | 'menu' | 'table' | 'hold' | 'grave' | 'won';
/** One beat at the speed it was written: 140 a minute. Felt at half of that it is a calm heart, every one of them is fear. */
const BEAT = 60 / 140;
/** The files begin and end with a little of their other end, because every browser cuts an mp3 differently. */
const PAD = 0.1;
/** how many beats it is long, and how loud at most: measured, so that all of it together stays near -16 LUFS and leaves the room to the gun */
const LAYERS = { floor: [64, 0.34], heart: [8, 0.49], ticks: [32, 0.51], low: [64, 0.86], drum: [32, 0.68], glass: [64, 0.20], choir: [64, 0.32], radio: [64, 0.12] } as const;
type Layer = keyof typeof LAYERS; const ALL = Object.keys(LAYERS) as Layer[];
const from = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

export class Music {
  /** how bad it looks: 0 nothing has happened yet, 1 the last candle and a sawn gun */ danger = 0; /** the power is cut: that is when the old radio plays */ night = false; /** 1 at a beat, falling: the picture may breathe with it */ throb = 0;
  private c: BaseAudioContext | null = null; private out!: GainNode; private cut!: GainNode; private throat!: BiquadFilterNode; private vol = 1; private asked = false; private ready = false;
  private readonly buf = new Map<Layer, AudioBuffer>(); private live: { n: Layer; s: AudioBufferSourceNode; g: GainNode }[] = []; private air: Air = 'off'; private part = 0; private beat = 0; private rate = 1; private seen = 0; private surge = 0; private soft = 1; private card = { glass: true, low: true, ticks: true, rest: false };
  /** `to`: what comes after it: the ringing ears, and the silence before a shot. */
  attach(c: BaseAudioContext, to: AudioNode) { this.c = c; this.out = c.createGain(); this.out.gain.value = this.vol; this.cut = c.createGain(); this.throat = c.createBiquadFilter(); this.throat.type = 'lowpass'; this.throat.Q.value = 3; this.throat.frequency.value = 400; this.throat.connect(this.cut); this.cut.connect(this.out).connect(to); this.seen = c.currentTime; return this.load(); }
  get volume() { return this.vol; }
  /** 0 is off: then nothing is even downloaded. */
  set volume(v: number) { this.vol = v; if (!this.c) return; this.out.gain.setTargetAtTime(v, this.c.currentTime, 0.08); if (v > 0) { void this.load(); this.go(this.air); } else this.end(0.3); }
  private async load() {
    if (this.asked || this.vol <= 0 || !this.c) return; this.asked = true; const c = this.c; const got = await Promise.all(ALL.map(async (n) => { try { const r = await fetch(urlOf(`music/${n}.mp3`)); if (!r.ok) return false; this.buf.set(n, await c.decodeAudioData(await r.arrayBuffer())); return true; } catch { return false; } }));
    if (!got.some(Boolean)) { this.asked = false; return; } this.ready = true; this.go(this.air);
  }
  /** Another mood. If the loops stand still they begin again, a little further on than the last time. `sec`: how slowly it comes. */
  go(air: Air, sec = 0.6) {
    if (air !== this.air) this.soft = sec; this.air = air; if (air === 'off') { this.end(1); return; } if (!this.c || !this.ready || this.vol <= 0 || this.live.length) return;
    const c = this.c, t = c.currentTime + 0.03, at = (this.part++ % 4) * 16; this.beat = at; this.rate = this.speed(); this.cut.gain.cancelScheduledValues(t); this.cut.gain.setValueAtTime(1, t); this.soft = sec; this.deal();
    for (const n of ALL) { const b = this.buf.get(n); if (!b) continue; const [beats] = LAYERS[n], s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; s.loopStart = PAD; s.loopEnd = PAD + beats * BEAT; s.playbackRate.value = this.rate; g.gain.value = 0; s.connect(g).connect(n === 'low' ? this.throat : this.cut); s.start(t, PAD + (at % beats) * BEAT); this.live.push({ n, s, g }); }
    this.seen = c.currentTime; this.hands(sec);
  }
  /** Somebody puts a finger on the record. */
  end(sec: number) {
    if (!this.c || !this.live.length) return; const t = this.c.currentTime, end = t + sec; for (const { s } of this.live) { const p = s.playbackRate; p.cancelScheduledValues(t); p.setValueAtTime(this.rate, t); p.linearRampToValueAtTime(0.03, end); s.stop(end + 0.03); } const g = this.cut.gain; g.cancelScheduledValues(t); g.setValueAtTime(1, t); g.setValueAtTime(1, t + sec * 0.6); g.linearRampToValueAtTime(0, end); this.live = []; this.throb = 0;
  }
  /** It was empty: for a few bars everybody is glad, and the music shows it. */
  relief() { this.surge = 0.34; }
  private speed() { return { off: 1, menu: 0.88, table: 0.94 + 0.18 * this.fear, hold: 0.94 + 0.18 * this.fear, grave: 0.80, won: 1.06 }[this.air]; }
  private get fear() { return Math.min(1, this.danger + this.surge); }
  /** Every sixteen beats some of it is left out, and once in a while nearly all of it: what comes back is worth twice. */
  private deal() { const r = Math.random; this.card = { glass: r() < (this.fear < 0.5 ? 0.70 : 0.40), low: r() < 0.88, ticks: r() < 0.90, rest: !this.card.rest && r() < 0.16 }; }
  /** How much of each layer, now. */
  private want(n: Layer): number {
    const d = this.fear, { glass, low, ticks, rest } = this.card; const dark = this.night;
    switch (this.air) {
      case 'menu': return { floor: 1, heart: 0.55, ticks: 0, low: 0, drum: 0, glass: 1.1, choir: 0, radio: 1 }[n];
      case 'hold': return n === 'floor' ? 1.3 : 0;
      case 'grave': return { floor: 0.8, heart: 0, ticks: 0, low: 0, drum: 0, glass: 1.9, choir: 0.35, radio: 0 }[n];
      case 'won': return { floor: 0.6, heart: 0, ticks: 1, low: 1, drum: 1, glass: 1.9, choir: 0.5, radio: 0 }[n];
      case 'table': { const beatOn = rest ? 0.25 : 1; return { floor: 1, heart: (1 - from(0.48, 0.60, d)) * (rest ? 0.6 : 1), drum: from(0.44, 0.60, d) * (rest ? 0 : 1), ticks: ticks ? from(0.10, 0.34, d) * (0.6 + 0.4 * from(0.5, 1, d)) * (0.4 + 0.6 * beatOn) : 0, low: low && !rest ? from(0.22, 0.42, d) : 0, glass: glass || rest ? 1 - 0.4 * from(0.5, 0.9, d) : 0, choir: dark ? 0.35 + 0.65 * from(0.45, 0.9, d) : from(0.55, 0.85, d), radio: dark ? 1 - 0.7 * from(0.55, 0.85, d) : 0 }[n]; }
      default: return 0;
    }
  }
  private hands(sec: number) { const t = this.c!.currentTime; for (const { n, g } of this.live) g.gain.setTargetAtTime(this.want(n) * LAYERS[n][1], t, sec); this.throat.frequency.setTargetAtTime(260 * 2 ** (5.2 * Math.max(0, this.fear - 0.15)), t, 0.5); }
  /** Called for every picture; it only does something a few times a second. */
  tick() {
    if (!this.c || !this.live.length) return; const t = this.c.currentTime, dt = t - this.seen; if (dt <= 0) return; const was = this.beat; this.beat += (dt * this.rate) / BEAT; this.seen = t; this.surge *= Math.exp(-dt / 9); this.soft += (0.6 - this.soft) * (1 - Math.exp(-dt / 6));
    // which beat the body feels: every second one while the heart is calm, every one of them when the drum has taken over
    const step = this.air === 'won' || (this.air === 'table' && this.fear > 0.54) ? 1 : 2, hit = Math.floor(this.beat / step) !== Math.floor(was / step); this.throb = hit && this.air !== 'hold' && this.air !== 'grave' ? 1 : this.throb * Math.exp(-dt * 5);
    if (Math.floor(this.beat / 16) !== Math.floor(was / 16)) this.deal(); if (Math.floor(t * 5) === Math.floor((t - dt) * 5)) return;
    this.rate += (this.speed() - this.rate) * 0.12; for (const { s } of this.live) s.playbackRate.setValueAtTime(this.rate, t); this.hands(this.soft);
  }
}
