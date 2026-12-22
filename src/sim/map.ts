import { Rng, fbm, hash2, noise2 } from './rng.ts';
import { RES_AMOUNT } from './data.ts';

export const T_WATER = 0, T_SAND = 1, T_GRASS = 2, T_LUSH = 3, T_DIRT = 4, T_ROAD = 5, T_BRIDGE = 6;
export const R_NONE = 0, R_BERRY = 1, R_TREE = 2, R_GOLD = 3, R_STONE = 4;
/** resource node type -> carried resource */
export const NODE_RES = [0, 0, 1, 2, 3] as const;

export interface GameMap {
  n: number;
  terrain: Uint8Array;
  resType: Uint8Array;
  resAmt: Int16Array;
  starts: { x: number; y: number }[]; // hall top-left tile, by seat order
  beacons: { x: number; y: number }[];
  chests: { x: number; y: number }[];
  /** three tiles wide, `len` long, along x (ax 0) or y (ax 1) from the top-left tile */
  bridges: { x: number; y: number; len: number; ax: 0 | 1 }[];
  seed: number;
}

// Unit circle in 48 steps, written as literals: Math.cos may differ between browsers.
const COS48 = [1, 0.991, 0.966, 0.924, 0.866, 0.793, 0.707, 0.609, 0.5, 0.383, 0.259, 0.131];
export function cos48(i: number): number {
  i = ((i % 48) + 48) % 48;
  if (i > 24) i = 48 - i;
  return i === 12 ? 0 : i < 12 ? COS48[i]! : i === 24 ? -1 : -COS48[24 - i]!;
}
export const sin48 = (i: number): number => cos48(i - 12);

export function mapSizeFor(players: number): number {
  return players <= 2 ? 84 : players <= 3 ? 96 : players <= 4 ? 108 : players <= 6 ? 128 : 144;
}

export function generateMap(seed: number, players: number): GameMap {
  const n = mapSizeFor(players);
  const rng = new Rng(seed ^ 0x51ab);
  const terrain = new Uint8Array(n * n), resType = new Uint8Array(n * n), resAmt = new Int16Array(n * n);
  const c = n / 2;
  const at = (x: number, y: number) => y * n + x;
  const inside = (x: number, y: number, m = 0) => x >= m && y >= m && x < n - m && y < n - m;

  // --- seats on a circle, spun by the seed
  const spin = rng.int(48);
  const rad = c - 17;
  const starts: { x: number; y: number }[] = [];
  const angles: number[] = [];
  for (let i = 0; i < players; i++) {
    const a = spin + Math.floor((i * 48) / players);
    angles.push(a);
    // push towards the corners a little: the square has room there
    const cx = cos48(a), cy = sin48(a);
    const k = 1 + 0.16 * (4 * cx * cx * cy * cy);
    starts.push({ x: Math.floor(c + cx * rad * k) - 2, y: Math.floor(c + cy * rad * k) - 2 });
  }
  const startDist2 = (x: number, y: number) => {
    let d = 1e9;
    for (const s of starts) { const dx = x - s.x - 2, dy = y - s.y - 2; d = Math.min(d, dx * dx + dy * dy); }
    return d;
  };

  // --- ground
  const s1 = rng.int(1e6), s2 = rng.int(1e6), s3 = rng.int(1e6), s4 = rng.int(1e6);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const h = fbm(x / 19, y / 19, s1, 3);
    const m = fbm(x / 13, y / 13, s2, 3);
    const d2 = startDist2(x, y);
    const cd = (x - c) * (x - c) + (y - c) * (y - c);
    const guard = Math.max(0, 1 - d2 / 420) * 0.5 + Math.max(0, 1 - cd / 520) * 0.5;
    const v = h + guard;
    let t = T_GRASS;
    if (v < 0.285) t = T_WATER;
    else if (v < 0.325) t = T_SAND;
    else if (m > 0.6) t = T_LUSH;
    else if (m < 0.36) t = T_DIRT;
    terrain[at(x, y)] = t;
  }

  // --- a river flows round an island in the middle and out between the seats
  const river = new Uint8Array(n * n);
  const s5 = rng.int(1e6);
  const flow = (px: number, py: number, w: number) => {
    for (let y = Math.floor(py) - 5; y <= py + 5; y++) for (let x = Math.floor(px) - 5; x <= px + 5; x++) {
      if (!inside(x, y)) continue;
      const d = (x + 0.5 - px) * (x + 0.5 - px) + (y + 0.5 - py) * (y + 0.5 - py), i = at(x, y);
      if (d > (w + 1.5) * (w + 1.5) || startDist2(x, y) < 11 * 11) continue;
      if (d <= w * w) { terrain[i] = T_WATER; river[i] = 1; } else if (terrain[i] !== T_WATER) terrain[i] = T_SAND;
    }
  };
  const isle = players > 4 ? 11.5 : 10;
  for (let k = 0; k < 192; k++) { // a circle in 48 literal steps, blended in between
    const a = Math.floor(k / 4), f = (k % 4) / 4, cx = cos48(a) * (1 - f) + cos48(a + 1) * f, cy = sin48(a) * (1 - f) + sin48(a + 1) * f;
    const r = isle + (noise2(cx * 2 + 9, cy * 2 + 9, s5) - 0.5) * 2.6;
    flow(c + cx * r, c + cy * r, 2.1);
  }
  const arms = [spin + Math.floor(24 / players), spin + Math.floor(((Math.floor(players / 2) + 0.5) * 48) / players)];
  arms.forEach((a, k) => {
    const cx = cos48(a), cy = sin48(a), ox = cos48(a + 12), oy = sin48(a + 12), side = players > 4 ? 7 : 8;
    for (let r = isle; r < c * 1.5; r += 0.5) {
      const t = Math.min(1, (r - isle) / 11), off = side * t * t * (3 - 2 * t) + (noise2(r / 7, k * 5 + 1, s5) - 0.5) * 6 * t;
      flow(c + cx * r + ox * off, c + cy * r + oy * off, 1.9 + noise2(r / 5, k * 5 + 3, s5) * 1.2);
    }
  });

  // --- forests: noise blobs away from the seats
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const t = terrain[at(x, y)]!;
    if (t === T_WATER || t === T_SAND) continue;
    const d2 = startDist2(x, y);
    if (d2 < 15 * 15) continue;
    const cd = (x - c) * (x - c) + (y - c) * (y - c);
    if (cd < 60) continue;
    const f = fbm(x / 9, y / 9, s3, 2);
    const edge = Math.min(x, y, n - 1 - x, n - 1 - y);
    const lim = edge < 2 ? 0.36 : edge < 4 ? 0.5 : 0.635;
    if (f > lim && hash2(x, y, s4) < 0.93) put(x, y, R_TREE);
  }
  function put(x: number, y: number, type: number): boolean {
    if (!inside(x, y)) return false;
    const i = at(x, y);
    if (terrain[i] === T_WATER || resType[i]) return false;
    resType[i] = type;
    resAmt[i] = type === R_BERRY ? RES_AMOUNT.berry : type === R_TREE ? RES_AMOUNT.tree : type === R_GOLD ? RES_AMOUNT.gold : RES_AMOUNT.stone;
    return true;
  }

  // --- each seat gets the same goods, at the same distances, on its own bearings
  const clump = (cx: number, cy: number, type: number, count: number) => {
    let left = count;
    for (let r = 0; r < 6 && left > 0; r++)
      for (let dy = -r; dy <= r && left > 0; dy++) for (let dx = -r; dx <= r && left > 0; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        if (r > 1 && hash2(cx + dx, cy + dy, s4) < 0.35) continue;
        const x = cx + dx, y = cy + dy;
        if (!inside(x, y, 1)) continue;
        const i = at(x, y);
        if (river[i]) continue;
        if (terrain[i] === T_WATER) terrain[i] = T_SAND;
        if (resType[i] === R_TREE) { resType[i] = 0; resAmt[i] = 0; }
        if (put(x, y, type)) left--;
      }
  };
  starts.forEach((s, i) => {
    const hx = s.x + 2, hy = s.y + 2;
    for (let y = hy - 9; y <= hy + 9; y++) for (let x = hx - 9; x <= hx + 9; x++) {
      if (!inside(x, y) || (x - hx) * (x - hx) + (y - hy) * (y - hy) > 81) continue;
      const k = at(x, y);
      resType[k] = 0; resAmt[k] = 0;
      if (terrain[k] === T_WATER || terrain[k] === T_SAND) terrain[k] = T_GRASS;
      river[k] = 0;
    }
    // bearings measured from the direction of the map centre, so nobody's gold sits behind the enemy
    const face = angles[i]! + 24;
    const mirror = i % 2 ? 1 : -1;
    const spot = (da: number, d: number): [number, number] => {
      let x = Math.floor(hx + cos48(face + da * mirror) * d), y = Math.floor(hy + sin48(face + da * mirror) * d);
      x = Math.max(3, Math.min(n - 4, x)); y = Math.max(3, Math.min(n - 4, y));
      return [x, y];
    };
    clump(...spot(9, 7), R_BERRY, 6);
    clump(...spot(-8, 9), R_GOLD, 5);
    clump(...spot(20, 10), R_STONE, 4);
    clump(...spot(-17, 11), R_TREE, 26);
    clump(...spot(15, 13), R_TREE, 24);
    clump(...spot(26, 12), R_TREE, 18);
    clump(...spot(3, 19), R_GOLD, 5);
    clump(...spot(-5, 20), R_BERRY, 6);
    clump(...spot(-12, 19), R_STONE, 4);
    // lone trees soften the clearing
    for (let k = 0; k < 7; k++) { const p = spot(rng.int(48), 6 + rng.int(5)); if (!resType[at(p[0], p[1])]) put(p[0], p[1], R_TREE); }
  });
  // shared riches in the middle ring
  for (let i = 0; i < players; i++) {
    const a = angles[i]! + Math.floor(24 / players), d = c * 0.42;
    clump(Math.floor(c + cos48(a) * d), Math.floor(c + sin48(a) * d), i % 2 ? R_STONE : R_GOLD, 6);
  }

  // --- beacons: one in the middle and one between every pair of neighbours
  const beacons = [{ x: Math.floor(c) - 1, y: Math.floor(c) - 1 }];
  const ring = players <= 2 ? 2 : players;
  for (let i = 0; i < ring; i++) {
    const a = spin + Math.floor(((i + 0.5) * 48) / ring), d = c * (players <= 2 ? 0.6 : 0.68);
    beacons.push({ x: Math.floor(c + cos48(a) * d) - 1, y: Math.floor(c + sin48(a) * d) - 1 });
  }
  for (const b of beacons)
    for (let y = b.y - 4; y < b.y + 6; y++) for (let x = b.x - 4; x < b.x + 6; x++) {
      if (!inside(x, y)) continue;
      const dx = x - b.x - 0.5, dy = y - b.y - 0.5, d = dx * dx + dy * dy;
      if (d > 20) continue;
      const k = at(x, y);
      resType[k] = 0; resAmt[k] = 0;
      if (terrain[k] === T_WATER) terrain[k] = T_SAND;
      river[k] = 0;
      if (d < 7) terrain[k] = T_ROAD;
    }

  // --- roads: everyone can reach everyone, over stone bridges where the river is in the way
  const bridges: GameMap['bridges'] = [];
  const pave = (px: number, py: number, force = false) => {
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const d = dx * dx + dy * dy;
      if (d > 4) continue;
      const x = Math.floor(px) + dx, y = Math.floor(py) + dy;
      if (!inside(x, y, 1)) continue;
      const i = at(x, y);
      if (terrain[i] === T_BRIDGE || (river[i] && !force)) continue;
      if (resType[i] === R_TREE) { resType[i] = 0; resAmt[i] = 0; }
      if (terrain[i] === T_WATER) { terrain[i] = T_SAND; river[i] = 0; }
      if (d <= 1 && !resType[i]) terrain[i] = T_ROAD;
    }
  };
  const lane = (x0: number, y0: number, x1: number, y1: number, force = false) => {
    const steps = Math.floor(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 1.5) + 1;
    for (let k = 0; k <= steps; k++) pave(x0 + ((x1 - x0) * k) / steps, y0 + ((y1 - y0) * k) / steps, force);
  };
  const wet = (x: number, y: number) => inside(x, y, 1) && terrain[at(x, y)] === T_WATER;
  /** The shortest straight crossing near a point. */
  const span = (cx: number, cy: number): GameMap['bridges'][0] | null => {
    let best: GameMap['bridges'][0] | null = null, bs = 1e9;
    for (let oy = -4; oy <= 4; oy++) for (let ox = -4; ox <= 4; ox++) for (const ax of [0, 1] as const) {
      const mx = cx + ox, my = cy + oy;
      if (!wet(mx, my)) continue;
      const any = (q: number) => { for (let j = -1; j <= 1; j++) if (ax ? wet(mx + j, my + q) : wet(mx + q, my + j)) return true; return false; };
      let a = 0, b = 0;
      while (a > -12 && any(a - 1)) a--;
      while (b < 12 && any(b + 1)) b++;
      a--; b++;
      const x = ax ? mx - 1 : mx + a, y = ax ? my + a : my - 1, len = b - a + 1;
      if (len > 13 || !inside(x, y, 3) || !inside(ax ? x + 2 : x + len - 1, ax ? y + len - 1 : y + 2, 3)) continue;
      const sc = len + Math.sqrt(ox * ox + oy * oy) * 0.5;
      if (sc < bs) { bs = sc; best = { x, y, len, ax }; }
    }
    if (!best) return null;
    for (let q = 0; q < best.len; q++) for (let j = 0; j < 3; j++) { const i = at(best.ax ? best.x + j : best.x + q, best.ax ? best.y + q : best.y + j); terrain[i] = T_BRIDGE; resType[i] = 0; resAmt[i] = 0; }
    bridges.push(best);
    return best;
  };
  const ends = (b: GameMap['bridges'][0]) => (b.ax ? [b.x + 1.5, b.y - 0.8, b.x + 1.5, b.y + b.len + 0.8] : [b.x - 0.8, b.y + 1.5, b.x + b.len + 0.8, b.y + 1.5]);
  const far2 = (ax: number, ay: number, bx: number, by: number) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
  const cross = (ix: number, iy: number, ox: number, oy: number) => {
    const mx = (ix + ox) / 2, my = (iy + oy) / 2;
    let b: GameMap['bridges'][0] | null = null;
    for (const q of bridges) if (far2(q.ax ? q.x + 1.5 : q.x + q.len / 2, q.ax ? q.y + q.len / 2 : q.y + 1.5, mx, my) < 81) { b = q; break; }
    b ??= span(Math.floor(mx), Math.floor(my));
    if (!b) { lane(ix, iy, ox, oy, true); return; }
    const e = ends(b), same = far2(ix, iy, e[0]!, e[1]!) + far2(ox, oy, e[2]!, e[3]!) <= far2(ix, iy, e[2]!, e[3]!) + far2(ox, oy, e[0]!, e[1]!);
    lane(ix, iy, e[same ? 0 : 2]!, e[same ? 1 : 3]!); lane(ox, oy, e[same ? 2 : 0]!, e[same ? 3 : 1]!);
  };
  const road = (x0: number, y0: number, x1: number, y1: number, salt: number) => {
    const steps = Math.floor(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 1.5) + 1;
    let ix = x0, iy = y0, inW = false;
    for (let k = 0; k <= steps; k++) {
      const t = k / steps, bend = (noise2(t * 5, salt, s2) - 0.5) * 10 * (4 * t * (1 - t));
      const px = x0 + (x1 - x0) * t + bend, py = y0 + (y1 - y0) * t - bend, fx = Math.floor(px), fy = Math.floor(py);
      const w = inside(fx, fy, 1) && river[at(fx, fy)] === 1;
      if (w) { inW = true; continue; }
      if (inW) { inW = false; cross(ix, iy, px, py); }
      ix = px; iy = py;
      pave(px, py);
    }
  };
  starts.forEach((s, i) => road(s.x + 2, s.y + 2, c, c, i + 3));
  for (let i = 1; i < beacons.length; i++) road(beacons[i]!.x + 1, beacons[i]!.y + 1, c, c, i + 31);
  // two more crossings far from the island, so an army can go round
  arms.forEach((a, k) => {
    const cx = cos48(a), cy = sin48(a), ox = cos48(a + 12), oy = sin48(a + 12), r = c * (players > 4 ? 0.62 : 0.74);
    let q = -1;
    for (let o = 0; o < 16 && q < 0; o++) if (wet(Math.floor(c + cx * r + ox * o), Math.floor(c + cy * r + oy * o))) q = o;
    if (q >= 0) { const bx = c + cx * r + ox * q, by = c + cy * r + oy * q; cross(bx - ox * 5, by - oy * 5, bx + ox * 7, by + oy * 7); }
    void k;
  });
  // proof that nobody is cut off; a ford is dug if the bridges missed
  const reach = new Uint8Array(n * n), todo = [at(starts[0]!.x + 2, starts[0]!.y + 2)];
  reach[todo[0]!] = 1;
  while (todo.length) { const i = todo.pop()!, x = i % n; for (const j of [x > 0 ? i - 1 : -1, x < n - 1 ? i + 1 : -1, i - n, i + n]) if (j >= 0 && j < n * n && !reach[j] && terrain[j] !== T_WATER && !resType[j]) { reach[j] = 1; todo.push(j); } }
  for (const q of [...starts.map((s) => ({ x: s.x + 2, y: s.y + 2 })), ...beacons.map((b) => ({ x: b.x + 1, y: b.y + 1 }))]) if (!reach[at(q.x, q.y)]) { lane(q.x, q.y, c, c, true); lane(starts[0]!.x + 2, starts[0]!.y + 2, c, c, true); }

  // --- chests reward scouting
  const chests: { x: number; y: number }[] = [];
  for (let tries = 0; tries < 900 && chests.length < players * 3 + 2; tries++) {
    const x = 4 + rng.int(n - 8), y = 4 + rng.int(n - 8), i = at(x, y);
    if (terrain[i] === T_WATER || terrain[i] === T_BRIDGE || resType[i] || !reach[i] || startDist2(x, y) < 17 * 17) continue;
    if (chests.some((q) => (q.x - x) * (q.x - x) + (q.y - y) * (q.y - y) < 100)) continue;
    let open = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!resType[at(x + dx, y + dy)] && terrain[at(x + dx, y + dy)] !== T_WATER) open++;
    if (open > 5) chests.push({ x, y });
  }
  return { n, terrain, resType, resAmt, starts, beacons, chests, bridges, seed };
}
