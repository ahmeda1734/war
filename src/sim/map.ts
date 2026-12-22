import { Rng, fbm, hash2, noise2 } from './rng.ts';
import { RES_AMOUNT } from './data.ts';

export const T_WATER = 0, T_SAND = 1, T_GRASS = 2, T_LUSH = 3, T_DIRT = 4, T_ROAD = 5;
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
    const guard = Math.max(0, 1 - d2 / 420) * 0.5 + Math.max(0, 1 - cd / 150) * 0.4;
    const v = h + guard;
    let t = T_GRASS;
    if (v < 0.33) t = T_WATER;
    else if (v < 0.365) t = T_SAND;
    else if (m > 0.6) t = T_LUSH;
    else if (m < 0.36) t = T_DIRT;
    terrain[at(x, y)] = t;
  }

  // --- forests: noise blobs away from the seats
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const t = terrain[at(x, y)]!;
    if (t === T_WATER || t === T_SAND) continue;
    const d2 = startDist2(x, y);
    if (d2 < 15 * 15) continue;
    const cd = (x - c) * (x - c) + (y - c) * (y - c);
    if (cd < 90) continue;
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
      if (d < 7) terrain[k] = T_ROAD;
    }

  // --- roads: guarantee that everyone can reach everyone
  const road = (x0: number, y0: number, x1: number, y1: number, salt: number) => {
    const steps = Math.floor(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 1.5) + 1;
    for (let k = 0; k <= steps; k++) {
      const t = k / steps, bend = (noise2(t * 5, salt, s2) - 0.5) * 10 * (4 * t * (1 - t));
      const px = x0 + (x1 - x0) * t + bend, py = y0 + (y1 - y0) * t - bend;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const d = dx * dx + dy * dy;
        if (d > 4) continue;
        const x = Math.floor(px) + dx, y = Math.floor(py) + dy;
        if (!inside(x, y, 1)) continue;
        const i = at(x, y);
        if (resType[i] === R_TREE) { resType[i] = 0; resAmt[i] = 0; }
        if (terrain[i] === T_WATER) terrain[i] = T_SAND;
        if (d <= 1 && !resType[i]) terrain[i] = T_ROAD;
      }
    }
  };
  starts.forEach((s, i) => road(s.x + 2, s.y + 2, c, c, i + 3));
  for (let i = 1; i < beacons.length; i++) road(beacons[i]!.x + 1, beacons[i]!.y + 1, c, c, i + 31);

  // --- chests reward scouting
  const chests: { x: number; y: number }[] = [];
  for (let tries = 0; tries < 900 && chests.length < players * 3 + 2; tries++) {
    const x = 4 + rng.int(n - 8), y = 4 + rng.int(n - 8), i = at(x, y);
    if (terrain[i] === T_WATER || resType[i] || startDist2(x, y) < 17 * 17) continue;
    if (chests.some((q) => (q.x - x) * (q.x - x) + (q.y - y) * (q.y - y) < 100)) continue;
    let open = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!resType[at(x + dx, y + dy)] && terrain[at(x + dx, y + dy)] !== T_WATER) open++;
    if (open > 5) chests.push({ x, y });
  }
  return { n, terrain, resType, resAmt, starts, beacons, chests, seed };
}
