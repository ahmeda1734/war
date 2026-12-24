// The orchestra. Recorded pieces (tools/music) follow the game: one theme for the menu, calm pieces
// with rests between them while people build, and the battle piece when armies meet. Changes land on
// the bar line. Switched off, nothing plays and nothing is downloaded.
import score from './music.json';
import { base } from './assets.ts';

export type Piece = keyof typeof score;
type Mood = 'title' | 'calm' | 'war' | 'none';
interface Voice { id: Piece; src: AudioBufferSourceNode; g: GainNode; t0: number; len: number; bar: number }
const CALM: Piece[] = ['morning', 'caravan', 'night'];
const TAIL = 0.02;

export class Music {
  /** the scene the player is in; 'game' moves between calm and war by itself */
  scene: 'title' | 'game' | 'none' = 'title';
  heat = 0;
  private c: AudioContext | null = null;
  private out!: GainNode;
  private duck!: GainNode;
  private bufs = new Map<Piece, Promise<AudioBuffer | null>>();
  private now: Voice | null = null;
  private old: Voice[] = [];
  private mood: Mood = 'none';
  private next = 0;
  private turn = Math.floor(Math.random() * CALM.length);
  private busy = false;
  private quiet = 0;
  private hushed = 0;
  private live = false;

  attach(c: AudioContext, to: AudioNode) {
    this.c = c; this.out = c.createGain(); this.duck = c.createGain(); this.duck.connect(this.out); this.out.connect(to);
    setInterval(() => void this.tick(), 200);
  }
  level(on: boolean, v: number) {
    this.live = on && v > 0; if (!this.c) return; const t = this.c.currentTime; this.out.gain.cancelScheduledValues(t); this.out.gain.setTargetAtTime(this.live ? v * v * 1.25 : 0, t, 0.06);
    if (!this.live) { this.stop(0.25); this.bufs.clear(); }
  }
  /** what is sounding, for the test page and the settings */
  get state() { return { live: this.live, mood: this.mood, piece: this.now?.id ?? null, voices: this.old.length + (this.now ? 1 : 0), loaded: [...this.bufs.keys()] }; }

  private load(id: Piece): Promise<AudioBuffer | null> {
    let p = this.bufs.get(id); if (p) return p;
    const late = new Promise<never>((_, no) => { setTimeout(() => no(new Error('late')), 25000); }); // a page that slept in the middle may never get an answer
    p = Promise.race([late, (async () => {
      const r = await fetch(`${base()}music/${id}.mp3?v=${score[id].v}`); if (!r.ok) throw new Error(String(r.status)); const d = await r.arrayBuffer();
      // 32 kHz keeps everything the pieces hold and saves a phone a third of the memory
      try { return await new OfflineAudioContext(2, 1, 32000).decodeAudioData(d.slice(0)); } catch { return await this.c!.decodeAudioData(d); }
    })()]).catch(() => { setTimeout(() => this.bufs.delete(id), 15000); return null; });
    this.bufs.set(id, p); return p;
  }
  private start(id: Piece, b: AudioBuffer, at: number, fade: number): Voice {
    const c = this.c!, src = c.createBufferSource(), g = c.createGain(), t0 = Math.max(at, c.currentTime + TAIL); src.buffer = b; src.connect(g); g.connect(this.duck);
    if (fade > 0.05) { g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(1, t0 + fade); }
    src.start(t0); const v: Voice = { id, src, g, t0, len: score[id].len, bar: score[id].bar }; src.onended = () => { this.old = this.old.filter((q) => q !== v); if (this.now === v) this.now = null; }; return v;
  }
  private fade(v: Voice, at: number, d: number) { const g = v.g.gain; g.cancelScheduledValues(at); g.setValueAtTime(1, at); g.linearRampToValueAtTime(0.0001, at + d); try { v.src.stop(at + d + 0.05); } catch { /* ended */ } this.old.push(v); }
  private stop(d: number) { const c = this.c; if (!c) return; if (this.now) { this.fade(this.now, c.currentTime, d); this.now = null; } this.mood = 'none'; this.next = 0; }
  /** first bar line (or half bar, when a bar is long) at least a moment away */
  private line(v: Voice) { const t = this.c!.currentTime + 0.12, step = v.bar > 2.2 ? v.bar / 2 : v.bar; return v.t0 + Math.ceil(Math.max(0, t - v.t0) / step) * step; }

  private want(): Mood {
    if (this.scene !== 'game') return this.scene; const t = performance.now();
    if (this.heat > 0.2) this.quiet = t;
    if (this.mood === 'war') return t - this.quiet > 5000 ? 'calm' : 'war';
    return this.heat > 0.45 ? 'war' : 'calm';
  }
  private async tick() {
    const c = this.c; if (!c || !this.live || c.state !== 'running' || this.busy || document.hidden) return; const t = c.currentTime; if (t < this.hushed) return;
    const m = this.want();
    if (m === 'none') { if (this.now) this.stop(1.5); this.mood = m; return; }
    if (m !== this.mood) {
      const id: Piece = m === 'calm' ? CALM[this.turn++ % CALM.length]! : m; this.busy = true; const b = await this.load(id); this.busy = false;
      if (!b || !this.live || this.want() !== m) return;
      // a piece that is only waiting for its turn makes way; the one still ringing out fades
      if (this.now && this.now.t0 > c.currentTime + 0.1) { try { this.now.src.stop(); } catch { /* not started */ } this.now = this.old.pop() ?? null; }
      const from = this.now, at = from ? this.line(from) : c.currentTime + 0.05; this.mood = m;
      if (from) this.fade(from, at, m === 'war' ? 0.9 : 2.6);
      this.now = this.start(id, b, at + (from && m !== 'war' ? 1.4 : 0), m === 'war' ? 0 : from ? 2 : 0.4); this.next = this.now.t0 + this.now.len;
      if (m === 'calm') void this.load('war'); // ready before the first arrow flies
      for (const k of this.bufs.keys()) if (k !== id && k !== 'war') this.bufs.delete(k);
      if (m === 'title') this.bufs.delete('war');
      return;
    }
    if (this.next && t > this.next - 4) { // the same mood goes on: loop, or the next calm piece after a rest
      const calm = m === 'calm', id: Piece = calm ? CALM[this.turn++ % CALM.length]! : m, at = this.next + (calm ? 5 + Math.random() * 9 : 0); this.busy = true; const b = await this.load(id); this.busy = false;
      if (!b) { this.turn--; return; } if (!this.live || this.mood !== m || this.want() !== m) return;
      if (this.now) this.old.push(this.now); this.now = this.start(id, b, at, 0); this.next = this.now.t0 + this.now.len; if (calm) for (const k of this.bufs.keys()) if (k !== id && k !== 'war') this.bufs.delete(k);
    }
  }
  /** A fanfare over everything. False when music is off or not ready, so the caller can use a plain effect. */
  sting(id: 'win' | 'lose' | 'age'): boolean {
    const c = this.c; if (!c || !this.live || c.state !== 'running') return false; const end = id !== 'age';
    void this.load(id).then((b) => {
      if (!b || !this.live) return; const t = c.currentTime + 0.03, s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = 1.15; s.connect(g); g.connect(this.out);
      if (end) { this.stop(0.7); this.hushed = t + score[id].len + 1.5; } else { const d = this.duck.gain; d.cancelScheduledValues(t); d.setTargetAtTime(0.12, t, 0.08); d.setTargetAtTime(1, t + score[id].len - 1.6, 0.9); }
      s.start(t); if (end) this.bufs.delete(id);
    });
    return true;
  }
  /** fetch the fanfares early, in the calm of the first minute */
  ready() { if (this.live && this.c) void this.load('age'); }
}
