// The course as numbers: a line that winds through the land, how wide it is, how high, how fast the water runs, and the way through.
// Two ways to name a place: x, y on the map, or s, d on the river: s = metres down the river, d = metres to the right of its middle.
import { SHARP } from './tuning.js';
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const ease = (t) => t * t * (3 - 2 * t), LEAD = 34, TAIL = 46;

/** seeded dice, the same on every phone */
export function dice(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const smooth = (a, w) => { const n = a.length, out = new Float32Array(n); let sum = 0, c = 0; for (let i = -w; i < n; i++) { if (i + w < n) { sum += a[i + w]; c++; } if (i - w - 1 >= 0) { sum -= a[i - w - 1]; c--; } if (i >= 0) out[i] = sum / c; } return out; };

export class River {
  /** chapter.course: pieces { len, turn (degrees, + = right), half, run, drop (metres on the way), fall (metres at once, at its beginning), edge, bank, look } */
  constructor(chapter) {
    this.chapter = chapter; const list = chapter.course, total = list.reduce((n, p) => n + p.len, 0); this.length = chapter.length ?? total; this.from = -LEAD; this.to = Math.ceil(total + TAIL);
    const n = this.n = this.to - this.from + 1, F = () => new Float32Array(n), bend = F(), half = F(), run = F(), high = F(); this.X = F(); this.Y = F(); this.A = F(); this.part = new Int16Array(n); this.falls = [];
    let k = 0, start = 0, h = 0; this.starts = [0]; for (const p of list) this.starts.push(this.starts.at(-1) + p.len);
    for (let i = 0; i < n; i++) {
      const s = this.from + i; while (k < list.length - 1 && s >= start + list[k].len) { start += list[k].len; k++; if (list[k].fall) this.falls.push({ s: start, h: list[k].fall }); }
      const p = list[k], inside = s >= 0 && s <= total; this.part[i] = k; bend[i] = inside ? -((p.turn ?? 0) * Math.PI) / 180 / p.len : 0; half[i] = p.half; run[i] = p.run ?? 1.2; if (inside && s > 0) h -= (p.drop ?? 0) / p.len; high[i] = h;
    }
    const b = smooth(smooth(bend, 4), 4); this.H = smooth(smooth(half, 4), 4); this.V = smooth(smooth(run, 4), 3); this.Z = smooth(high, 3); for (const f of this.falls) for (let i = 0; i < n; i++) if (this.from + i > f.s) this.Z[i] -= f.h; this.B = b;
    let a = Math.PI / 2, x = 0, y = this.from; for (let i = 0; i < n; i++) { this.X[i] = x; this.Y[i] = y; this.A[i] = a; const m = a + b[i] / 2; x += Math.cos(m); y += Math.sin(m); a += b[i]; }
    this.eye = smooth(this.A, 9); const o = clamp(-this.from, 0, n - 1), zero = this.Z[o]; for (let i = 0; i < n; i++) this.Z[i] -= zero;
    this.T = [F(), F()]; for (const w of chapter.thorns ?? []) for (let i = 0; i < n; i++) { const s = this.from + i; if (s >= w.from && s <= w.to) this.T[w.side < 0 ? 0 : 1][i] = SHARP.reach; }
    this.pulls = (chapter.things ?? []).filter((q) => q.k === 'whirl' || q.k === 'pump'); this.hit = { s: 0, d: 0 };
  }
  get(a, s) { const f = clamp(s - this.from, 0, this.n - 1.001), i = f | 0; return a[i] + (a[i + 1] - a[i]) * (f - i); }
  half(s) { return this.get(this.H, s); }
  high(s) { return this.get(this.Z, s); }
  run(s) { return this.get(this.V, s); }
  /** how far spikes stick out of the bank on one side (-1 left, 1 right); 0 = none here */
  thorn(s, side) { const a = this.T[side < 0 ? 0 : 1], f = clamp(s - this.from, 0, this.n - 1.001), i = f | 0; return a[i] && a[i + 1] ? a[i] : 0; }
  /** the way the river goes, an angle; `look` is the same, calmer, for the eye */
  dir(s) { return this.get(this.A, s); }
  look(s) { return this.get(this.eye, s); }
  piece(s) { return this.chapter.course[this.part[clamp(Math.round(s - this.from), 0, this.n - 1)]]; }
  /** what the bank is made of on one side (-1 left, 1 right) */
  edge(s, side) { const p = this.piece(s), e = side < 0 ? p.left ?? p.edge : p.right ?? p.edge; return e ?? 'mud'; }
  /** the same for the eye: some banks are built or full of boulders */
  bank(s, side) { return this.piece(s).bank ?? this.edge(s, side); }
  put(s, d = 0, out = { x: 0, y: 0 }) { const a = this.dir(s); out.x = this.get(this.X, s) + Math.sin(a) * d; out.y = this.get(this.Y, s) - Math.cos(a) * d; return out; }
  /** the place on the river of a point on the map; `near` = where it was a moment ago */
  find(x, y, near = null, out = { s: 0, d: 0 }) {
    let i, best = 1e18; const { X, Y, n } = this;
    if (near === null) { i = 0; for (let k = 0; k < n; k += 3) { const q = (X[k] - x) ** 2 + (Y[k] - y) ** 2; if (q < best) { best = q; i = k; } } } else i = clamp(Math.round(near - this.from), 0, n - 1);
    best = (X[i] - x) ** 2 + (Y[i] - y) ** 2; for (let dir = -1; dir < 2; dir += 2) for (let k = i + dir, miss = 0; k >= 0 && k < n && miss < 4; k += dir) { const q = (X[k] - x) ** 2 + (Y[k] - y) ** 2; if (q < best) { best = q; i = k; miss = 0; } else miss++; }
    const k = clamp(i, 0, n - 1), a = this.A[k], dx = x - X[k], dy = y - Y[k], along = dx * Math.cos(a) + dy * Math.sin(a), d = dx * Math.sin(a) - dy * Math.cos(a), turn = this.B[k] ?? 0; out.s = this.from + k + along / Math.max(0.3, 1 + turn * d); out.d = d; return out;
  }
  /** the water's speed at a place on the map at a time: faster in the middle, outwards in a bend, whirlpools and pumps included */
  flow(x, y, t = 0, near = null, out = { x: 0, y: 0 }) {
    const p = this.find(x, y, near, this.hit), s = p.s, h = this.half(s), q = p.d / h, a = this.dir(s), v = this.run(s) * Math.max(0.12, 1.12 - 0.8 * q * q), bend = this.get(this.B, s), wide = (this.half(s + 1) - this.half(s - 1)) / 2, side = v * (q * wide + clamp(bend * h * 0.55, -0.3, 0.3) * (1 - q * q)), c = Math.cos(a), i = Math.sin(a);
    out.x = c * v + i * side; out.y = i * v - c * side;
    for (const w of this.pulls) {
      const dx = x - w.x, dy = y - w.y, r = Math.hypot(dx, dy) || 0.01; if (r > w.r) continue;
      if (w.k === 'whirl') { const core = w.r * 0.34, f = (r < core ? r / core : 1 - (r - core) / (w.r - core)) * w.v, fade = 1 - 0.75 * (1 - r / w.r); out.x = out.x * fade - (dy / r) * f - (dx / r) * Math.abs(f) * 0.3; out.y = out.y * fade + (dx / r) * f - (dy / r) * Math.abs(f) * 0.3; }
      else { const f = suck(w, t) * w.v * (1 - r / w.r) ** 0.7; out.x -= (dx / r) * f; out.y -= (dy / r) * f; }
    }
    return out;
  }
}
/** a pump runs, coughs and rests: how strongly it sucks now, 0..1 */
export function suck(w, t) { const p = (((t + (w.at0 ?? 0)) % w.every) + w.every) % w.every; return clamp(p / 0.8) * clamp((w.on - p) / 0.5); }

/** The best way through what stands still, one d for every metre: for bots, for the beans, for the jackal's nose, and to test that a chapter can be done. */
export function wayThrough(river, solid, reach = 2.6) {
  const cell = 0.4, cols = 81, from = 0, to = Math.ceil(river.length) + 10, at = (i) => (i - (cols - 1) / 2) * cell, INF = 1e9, P = { x: 0, y: 0 };
  let last = null; const back = [], n = to - from + 1;
  for (let s = from; s <= to; s++) {
    const h = river.half(s), c = river.put(s, 0), near = solid.filter((q) => Math.abs(q.x - c.x) < q.r + h + 4 && Math.abs(q.y - c.y) < q.r + h + 4), cost = new Float32Array(cols), step = new Int8Array(cols), open = [river.edge(s, -1) === 'open', river.edge(s, 1) === 'open'];
    for (let i = 0; i < cols; i++) {
      const d = at(i), side = h - Math.abs(d) - Math.max(river.thorn(s, d < 0 ? -1 : 1), river.thorn(s + 2, d < 0 ? -1 : 1), river.thorn(s - 2, d < 0 ? -1 : 1)), wide = reach + (open[d < 0 ? 0 : 1] ? 0.5 : 0); let v = side < reach - 0.5 ? INF : side < wide + 1 ? (wide + 1 - side) * 1.3 : 0; if (v < INF) { river.put(s, d, P);
        for (const q of near) { const l = Math.hypot(P.x - q.x, P.y - q.y) - q.r; if (l < reach - 0.3) v += q.soft ? 6 : 400 * (reach - l); else if (l < reach + 1.1) v += (reach + 1.1 - l) * 2; } }
      cost[i] = v;
    }
    const total = new Float64Array(cols).fill(INF * 4);
    for (let i = 0; i < cols; i++) for (let k = -2; k <= 2; k++) { const j = i + k; if (j < 0 || j >= cols) continue; const v = (last ? last[j] : Math.abs(at(i)) * 0.2) + cost[i] + k * k * 0.35; if (v < total[i]) { total[i] = v; step[i] = k; } }
    last = total; back.push(step);
  }
  let i = last.indexOf(Math.min(...last)); const way = new Float32Array(n), worst = last[i]; for (let r = n - 1; r >= 0; r--) { way[r] = at(i); i += back[r][i]; }
  for (let k = 0; k < 4; k++) for (let r = 1; r < n - 1; r++) way[r] = (way[r - 1] + way[r] * 2 + way[r + 1]) / 4;
  return { at: (s) => { const f = clamp(s - from, 0, n - 1.001), q = f | 0; return mix(way[q], way[q + 1], f - q); }, cost: worst };
}
