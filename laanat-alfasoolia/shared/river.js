// The river as numbers: where the middle is, how wide, how fast the water runs, and the way through.
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);

/** seeded dice, the same on every phone */
export function dice(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export class River {
  /** chapter.river: rows of [y, middle x, half width, speed of the water] */
  constructor(chapter) {
    this.chapter = chapter; this.from = Math.floor(chapter.river[0][0]); this.to = Math.ceil(chapter.river.at(-1)[0]);
    const n = this.to - this.from + 1; this.c = new Float32Array(n); this.h = new Float32Array(n); this.u = new Float32Array(n);
    for (let i = 0, k = 0; i < n; i++) {
      const y = this.from + i, r = chapter.river; while (k < r.length - 2 && y > r[k + 1][0]) k++;
      const t = ease(clamp((y - r[k][0]) / (r[k + 1][0] - r[k][0])));
      this.c[i] = mix(r[k][1], r[k + 1][1], t); this.h[i] = mix(r[k][2], r[k + 1][2], t); this.u[i] = mix(r[k][3] ?? 1.2, r[k + 1][3] ?? 1.2, t);
    }
  }
  at(a, y) { const f = clamp(y - this.from, 0, a.length - 1.001), i = Math.floor(f); return mix(a[i], a[i + 1], f - i); }
  middle(y) { return this.at(this.c, y); }
  half(y) { return this.at(this.h, y); }
  slope(y) { return (this.middle(y + 0.5) - this.middle(y - 0.5)); }
  /** the water's speed at a place, whirlpools included */
  flow(x, y, out = { x: 0, y: 0 }) {
    const h = this.half(y), d = (x - this.middle(y)) / h, m = this.slope(y), l = Math.hypot(m, 1), v = this.at(this.u, y) * Math.max(0.12, 1.12 - 0.85 * d * d);
    out.x = (m / l) * v; out.y = v / l;
    for (const w of this.chapter.whirls ?? []) {
      const dx = x - w.x, dy = y - w.y, r = Math.hypot(dx, dy) || 0.01; if (r > w.r) continue;
      const core = w.r * 0.34, s = (r < core ? r / core : 1 - (r - core) / (w.r - core)) * w.s, fade = 1 - 0.75 * (1 - r / w.r);
      out.x = out.x * fade - (dy / r) * s - (dx / r) * Math.abs(s) * 0.3; out.y = out.y * fade + (dx / r) * s - (dy / r) * Math.abs(s) * 0.3;
    }
    return out;
  }
}

/** The best way through, one x for every metre: for bots, for the jackal's nose, and to test that a chapter can be done. */
export function wayThrough(river, reach = 2.55) {
  const { chapter } = river, cell = 0.4, cols = 61, from = 0, to = chapter.length + 8, x = (i, y) => river.middle(y) + (i - (cols - 1) / 2) * cell, INF = 1e9;
  const solid = [...(chapter.rocks ?? []), ...(chapter.reeds ?? []).filter((r) => !r.weak), ...(chapter.whirls ?? []).map((w) => ({ ...w, r: w.r * 0.5, soft: true }))];
  let last = null; const back = [], rows = [];
  for (let y = from; y <= to; y++) {
    const h = river.half(y), near = solid.filter((s) => Math.abs(s.y - y) < s.r + reach + 2), cost = new Float32Array(cols), step = new Int8Array(cols);
    for (let i = 0; i < cols; i++) {
      const px = x(i, y), side = h - Math.abs(px - river.middle(y)); let c = side < reach - 0.3 ? INF : side < reach + 1 ? (reach + 1 - side) * 1.2 : 0;
      for (const s of near) { const d = Math.hypot(px - s.x, y - s.y) - s.r; if (d < reach - 0.35) c += s.soft ? 6 : 400 * (reach - d); else if (d < reach + 1.1) c += (reach + 1.1 - d) * 2; }
      cost[i] = c;
    }
    const total = new Float64Array(cols).fill(INF);
    for (let i = 0; i < cols; i++) for (let k = -2; k <= 2; k++) {
      const j = i + k; if (j < 0 || j >= cols) continue;
      const v = (last ? last[j] : Math.abs(i - (cols - 1) / 2) * 0.1) + cost[i] + k * k * 0.35; if (v < total[i]) { total[i] = v; step[i] = k; }
    }
    last = total; back.push(step); rows.push(y);
  }
  let i = last.indexOf(Math.min(...last)); const way = new Float32Array(rows.length), worst = last[i];
  for (let r = rows.length - 1; r >= 0; r--) { way[r] = x(i, rows[r]); i += back[r][i]; }
  for (let k = 0; k < 4; k++) for (let r = 1; r < way.length - 1; r++) way[r] = (way[r - 1] + way[r] * 2 + way[r + 1]) / 4;
  return { at: (y) => { const f = clamp(y, 0, way.length - 1.001), q = Math.floor(f); return mix(way[q], way[q + 1], f - q); }, cost: worst };
}
