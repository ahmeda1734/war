/** A* on the tile grid with a goal rectangle, string-pulled afterwards. Deterministic. */
export class PathFinder {
  n: number;
  block: Uint8Array;
  private g: Float64Array;
  private from: Int32Array;
  private stamp: Int32Array;
  private closed: Int32Array;
  private gen = 0;
  private heap: Int32Array;
  private hf: Float64Array;
  private hn = 0;
  /** nodes expanded by the last search, for budgeting */
  cost = 0;

  constructor(n: number, block: Uint8Array) {
    this.n = n; this.block = block;
    const m = n * n;
    this.g = new Float64Array(m); this.from = new Int32Array(m);
    this.stamp = new Int32Array(m); this.closed = new Int32Array(m);
    this.heap = new Int32Array(m * 4 + 8); this.hf = new Float64Array(m * 4 + 8);
  }

  private push(i: number, f: number) {
    let k = this.hn++;
    const h = this.heap, hf = this.hf;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (hf[p]! <= f) break;
      h[k] = h[p]!; hf[k] = hf[p]!; k = p;
    }
    h[k] = i; hf[k] = f;
  }
  private pop(): number {
    const h = this.heap, hf = this.hf, top = h[0]!;
    const n = --this.hn;
    if (n > 0) {
      const i = h[n]!, f = hf[n]!;
      let k = 0;
      for (;;) {
        let c = 2 * k + 1;
        if (c >= n) break;
        if (c + 1 < n && hf[c + 1]! < hf[c]!) c++;
        if (hf[c]! >= f) break;
        h[k] = h[c]!; hf[k] = hf[c]!; k = c;
      }
      h[k] = i; hf[k] = f;
    }
    return top;
  }

  /**
   * Path from (sx,sy) to within `reach` tiles of the rectangle [x0..x1]×[y0..y1].
   * Returns waypoints as tile indices without the start, or null when already there.
   * When the goal cannot be reached it leads to the closest tile it saw. Tiles holding the
   * value `pass` are open: a gate stores 2 + its team.
   */
  find(sx: number, sy: number, x0: number, y0: number, x1: number, y1: number, reach: number, pass = 0, limit = 5000): Int32Array | null {
    const n = this.n, gen = ++this.gen, solid = this.block;
    const shut = (i: number) => { const b = solid[i]!; return b !== 0 && b !== pass; };
    const { g, from, stamp, closed } = this;
    const hDist = (x: number, y: number) => {
      const dx = x < x0 ? x0 - x : x > x1 ? x - x1 : 0, dy = y < y0 ? y0 - y : y > y1 ? y - y1 : 0;
      return dx > dy ? dx + dy * 0.4142 : dy + dx * 0.4142;
    };
    const done = (x: number, y: number) => {
      const dx = x < x0 ? x0 - x : x > x1 ? x - x1 : 0, dy = y < y0 ? y0 - y : y > y1 ? y - y1 : 0;
      return dx <= reach && dy <= reach;
    };
    const s = sy * n + sx;
    this.cost = 0;
    if (done(sx, sy)) return null;
    this.hn = 0;
    g[s] = 0; from[s] = -1; stamp[s] = gen;
    this.push(s, hDist(sx, sy));
    let best = s, bestH = hDist(sx, sy), end = -1;
    while (this.hn > 0) {
      const i = this.pop();
      if (closed[i] === gen) continue;
      closed[i] = gen;
      const x = i % n, y = (i - x) / n;
      if (done(x, y)) { end = i; break; }
      const h0 = hDist(x, y);
      if (h0 < bestH) { bestH = h0; best = i; }
      if (++this.cost > limit) break;
      const gi = g[i]!;
      for (let d = 0; d < 8; d++) {
        const dx = DX[d]!, dy = DY[d]!, nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= n || ny >= n) continue;
        const j = ny * n + nx;
        if (closed[j] === gen || shut(j)) continue;
        if (d > 3 && (shut(y * n + nx) || shut(ny * n + x))) continue;
        const ng = gi + (d > 3 ? 1.4142 : 1);
        if (stamp[j] === gen && ng >= g[j]!) continue;
        stamp[j] = gen; g[j] = ng; from[j] = i;
        this.push(j, ng + hDist(nx, ny));
      }
    }
    if (end < 0) end = best;
    if (end === s) return null;
    const raw: number[] = [];
    for (let i = end; i !== s && i >= 0; i = from[i]!) raw.push(i);
    raw.reverse();
    // string pulling
    const out: number[] = [];
    let cx = sx, cy = sy, k = 0;
    while (k < raw.length) {
      let far = k;
      for (let j = Math.min(raw.length - 1, k + 24); j > k; j--) {
        const q = raw[j]!, qx = q % n, qy = (q - qx) / n;
        if (this.clear(cx, cy, qx, qy, pass)) { far = j; break; }
      }
      const q = raw[far]!;
      out.push(q); cx = q % n; cy = (q - cx) / n; k = far + 1;
    }
    return Int32Array.from(out);
  }

  /** True when a body 0.6 wide can walk straight between two tile centres. */
  clear(ax: number, ay: number, bx: number, by: number, pass = 0): boolean {
    const n = this.n, solid = this.block;
    const shut = (i: number) => { const b = solid[i]!; return b !== 0 && b !== pass; };
    const dx = bx - ax, dy = by - ay;
    const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) * 2.5);
    for (let i = 1; i <= steps; i++) {
      const px = ax + 0.5 + (dx * i) / steps, py = ay + 0.5 + (dy * i) / steps;
      const x0 = Math.floor(px - 0.31), x1 = Math.floor(px + 0.31), y0 = Math.floor(py - 0.31), y1 = Math.floor(py + 0.31);
      if (shut(y0 * n + x0) || shut(y0 * n + x1) || shut(y1 * n + x0) || shut(y1 * n + x1)) return false;
    }
    return true;
  }
}
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1];
