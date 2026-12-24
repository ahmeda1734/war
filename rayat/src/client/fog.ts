// What the player's team sees. Client side only: the simulation knows everything.
import { BUILDINGS } from '../sim/data.ts';
import type { Sim } from '../sim/sim.ts';

export class Fog {
  n: number;
  vis: Uint8Array;
  seen: Uint8Array;
  /** darkness on screen, eased towards the truth: 0 seen now, .5 remembered, 1 unknown */
  shown: Float32Array;
  px: Uint8ClampedArray<ArrayBuffer>;
  off = false;
  constructor(sim: Sim) { this.n = sim.n; const k = this.n * this.n; this.vis = new Uint8Array(k); this.seen = new Uint8Array(k); this.shown = new Float32Array(k).fill(1); this.px = new Uint8ClampedArray(k * 4).fill(255); }
  private stamp(x: number, y: number, r: number) {
    const n = this.n, r2 = r * r, y0 = Math.max(0, Math.floor(y - r)), y1 = Math.min(n - 1, Math.ceil(y + r));
    for (let j = y0; j <= y1; j++) { const dy = j + 0.5 - y, w2 = r2 - dy * dy; if (w2 <= 0) continue; const w = Math.sqrt(w2), a = Math.max(0, Math.ceil(x - w - 0.5)), b = Math.min(n - 1, Math.floor(x + w - 0.5)); this.vis.fill(1, j * n + a, j * n + b + 1); }
  }
  update(sim: Sim, team: number) {
    if (this.off || team < 0) { this.vis.fill(1); this.seen.fill(1); return; }
    this.vis.fill(0);
    for (const u of sim.units) { const p = sim.players[u.o]!; if (p.team === team) this.stamp(u.x, u.y, p.stat[u.t].sight); }
    for (const b of sim.buildings) { const o = b.t === 'beacon' ? b.wk - 1 : b.o; if (o >= 0 && sim.players[o]!.team === team) this.stamp(b.x + b.w / 2, b.y + b.w / 2, b.done ? BUILDINGS[b.t].sight + b.w / 2 : 2.5); }
    for (let i = 0; i < this.vis.length; i++) if (this.vis[i]) this.seen[i] = 1;
  }
  /** Moves the picture towards the truth and writes the texture pixels. */
  blend(dt: number) {
    const k = Math.min(1, dt / 220);
    for (let i = 0; i < this.shown.length; i++) { const t = this.vis[i] ? 0 : this.seen[i] ? 0.5 : 1, s = this.shown[i]!; const v = Math.abs(t - s) < 0.01 ? t : s + (t - s) * k; this.shown[i] = v; this.px[i * 4] = v * 255; }
  }
  /** what was explored, one bit a tile, as short text */
  memory(): string { const b = new Uint8Array(Math.ceil(this.seen.length / 8)); this.seen.forEach((v, i) => { if (v) b[i >> 3]! |= 1 << (i & 7); }); return btoa(String.fromCharCode(...b)); }
  recall(s?: string) { try { const b = atob(s ?? ''); if (b.length === Math.ceil(this.seen.length / 8)) for (let i = 0; i < this.seen.length; i++) if (b.charCodeAt(i >> 3) & (1 << (i & 7))) this.seen[i] = 1; } catch { /* damaged */ } }
  sees(x: number, y: number): boolean { const n = this.n, i = Math.floor(y) * n + Math.floor(x); return this.vis[i] === 1; }
  knows(x: number, y: number): boolean { const n = this.n, i = Math.floor(y) * n + Math.floor(x); return this.seen[i] === 1; }
}
