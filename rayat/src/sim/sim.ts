import {
  AGE_MAX, AGE_UP, AURA, BEACON, BUILDINGS, CARRY, CHEST_GOLD, DECREES, DECREE_IDS, FACTIONS, GATHER, POP_MAX, START_RES, TECHS, TPS, MARKET, trainsOf, TRAINS, UNITS, UNIT_TYPES,
  type BuildingType, type Cost, type DecreeId, type FactionId, type ModKey, type Mods, type Res, type TechId, type UnitClass, type UnitType,
} from './data.ts';
import { NODE_RES, R_TREE, T_BRIDGE, T_ROAD, T_WATER, generateMap, type GameMap } from './map.ts';
import { PathFinder } from './path.ts';
import { Rng } from './rng.ts';
import { LV, aiThink, newBrain, type Brain } from './ai.ts';

// ---------------------------------------------------------------- types
export interface Seat { name: string; team: number; faction: FactionId; ai: 0 | 1 | 2 | 3; color: number }
export interface SimConfig { seed: number; seats: Seat[] }

export const enum S { Idle, Move, AMove, Attack, Gather, Return, Build }

export interface Unit {
  k: 0; id: number; t: UnitType; o: number; x: number; y: number; px: number; py: number; hp: number; mhp: number; dir: number;
  st: S; tx: number; ty: number; tg: number; am: boolean; rt: number; rk: number; ca: number; ck: Res; cd: number; wd: number;
  path: Int32Array | null; pi: number; mv: 0 | 1 | 2; gx0: number; gy0: number; gx1: number; gy1: number; gr: number; ex: number; ey: number;
  sx: number; sy: number; stuck: number; hx: number; hy: number; act: 0 | 1 | 2 | 3; au: number; hurt: number; q: Command[]; dead: boolean; gdFarm?: number;
}
export type QItem = { k: 'u'; id: UnitType } | { k: 't'; id: TechId } | { k: 'a'; id: number };
export interface Building {
  k: 1; id: number; t: BuildingType; o: number; x: number; y: number; w: number; hp: number; mhp: number; done: boolean; prog: number;
  q: QItem[]; qt: number; rx: number; ry: number; rt: number; cd: number; tg: number; wk: number; cap: number; capBy: number; hurt: number; dead: boolean; builders: number;
}
export type Ent = Unit | Building;
export interface Shot { x: number; y: number; tx: number; ty: number; tg: number; t0: number; t1: number; dmg: number; from: number; o: number; kind: 1 | 2; by: UnitType | BuildingType; splash: number }
export interface UStat { hp: number; atk: number; range: number; rate: number; armor: number; pierce: number; speed: number; sight: number; cost: Cost; time: number }
export interface Player extends Seat {
  id: number; res: [number, number, number, number]; age: number; pop: number; cap: number; mods: Mods; techs: TechId[]; decrees: DecreeId[]; pend: DecreeId[][];
  alive: boolean; stat: Record<UnitType, UStat>; acc: [number, number, number, number]; brain: Brain | null; /** second of the last computer raid on him */ raided: number; attacked: number; ax: number; ay: number; rate: [number, number, number, number]; gained: [number, number, number, number];
  score: { gathered: number; kills: number; lost: number; razed: number; trained: number; beacons: number }; curve: number[];
}
export type Command =
  | { k: 'mv'; u: number[]; x: number; y: number; a?: 1; q?: 1 }
  | { k: 'tg'; u: number[]; t: number; q?: 1 }
  | { k: 'gt'; u: number[]; i: number; q?: 1 }
  | { k: 'bd'; u: number[]; b: BuildingType; x: number; y: number; q?: 1 }
  /** a run of wall: along x first, then along y */
  | { k: 'wl'; u: number[]; b: 'fence' | 'wall'; x: number; y: number; x1: number; y1: number; q?: 1 }
  | { k: 'tr'; b: number; t: UnitType; n?: number }
  | { k: 'cx'; b: number; i: number }
  | { k: 'rl'; b: number[]; x: number; y: number }
  | { k: 'rs'; b: number; r: TechId }
  | { k: 'ag'; b: number }
  | { k: 'dc'; i: number }
  | { k: 'st'; u: number[] }
  | { k: 'dl'; e: number }
  | { k: 'gv'; p: number; r: Res; n: number }
  | { k: 'mk'; b: number; r: Res; y: 0 | 1 }
  | { k: 'gg' }
  /** server only: a bot of level `l` holds the seat, 0 gives it back */
  /** a computer takes the seat, or (0) gives it back. `g`: it only looks after it */
  | { k: 'sb'; l: 0 | 1 | 2 | 3; g?: 1 };
export type SimEvent = { e: string; x: number; y: number; o: number; t?: string; n?: number; id?: number };

const DIAG = 0.41421;
export function dir8(dx: number, dy: number): number {
  const ax = Math.abs(dx), ay = Math.abs(dy);
  if (ay < ax * DIAG) return dx > 0 ? 0 : 4;
  if (ax < ay * DIAG) return dy > 0 ? 2 : 6;
  return dx > 0 ? (dy > 0 ? 1 : 7) : dy > 0 ? 3 : 5;
}
const CLS_KEY: Record<UnitClass, [ModKey | null, ModKey | null, ModKey | null]> = {
  civ: ['workHp', 'workSpeed', null], inf: ['hInf', 'sInf', 'cInf'], arc: ['hArc', 'sArc', 'cArc'], cav: ['hCav', 'sCav', 'cCav'], siege: ['hSiege', 'sSiege', 'cSiege'],
};
const CELL = 4;
/** Tiles of a wall dragged from one corner to another. */
export function wallTiles(x0: number, y0: number, x1: number, y1: number, max = 40): [number, number][] {
  const out: [number, number][] = [], dx = x1 > x0 ? 1 : -1, dy = y1 > y0 ? 1 : -1;
  const wide = Math.abs(x1 - x0) >= Math.abs(y1 - y0);
  let x = x0, y = y0; out.push([x, y]);
  if (wide) { while (x !== x1 && out.length < max) out.push([(x += dx), y]); while (y !== y1 && out.length < max) out.push([x, (y += dy)]); }
  else { while (y !== y1 && out.length < max) out.push([x, (y += dy)]); while (x !== x1 && out.length < max) out.push([(x += dx), y]); }
  return out;
}

// ---------------------------------------------------------------- simulation
export class Sim {
  tick = 0;
  map: GameMap;
  n: number;
  block: Uint8Array; // 1 where nobody can stand, 2 + team in a gate only that team can pass
  bld: Int32Array; // building id on the tile, farms included
  players: Player[] = [];
  units: Unit[] = [];
  buildings: Building[] = [];
  ents = new Map<number, Ent>();
  shots: Shot[] = [];
  chests: { x: number; y: number; id: number }[] = [];
  events: SimEvent[] = [];
  rng: Rng;
  finder: PathFinder;
  over = -1; // winning team
  holdTeam = -1; holdTicks = 0;
  /** tiles whose node ran out this tick, for the renderer */
  cleared: number[] = [];
  nextId = 1;
  /** units waiting for a path, in turn */
  queue: Unit[] = [];
  /** what every node held at the start */
  full: Int16Array;
  private gw: number;
  private head: Int32Array;
  private nextU: Int32Array = new Int32Array(256);

  /** gold for a hundred food, wood, (gold), stone */
  price: number[] = [...MARKET.base];

  constructor(public cfg: SimConfig) {
    this.rng = new Rng(cfg.seed ^ 0x77);
    this.map = generateMap(cfg.seed, cfg.seats.length);
    const n = (this.n = this.map.n);
    this.full = this.map.resAmt.slice();
    this.block = new Uint8Array(n * n);
    this.bld = new Int32Array(n * n);
    for (let i = 0; i < n * n; i++) if (this.map.terrain[i] === T_WATER || this.map.resType[i]) this.block[i] = 1;
    this.finder = new PathFinder(n, this.block);
    this.gw = Math.ceil(n / CELL);
    this.head = new Int32Array(this.gw * this.gw);

    // team mates sit next to each other on the circle
    const order = cfg.seats.map((_, i) => i).sort((a, b) => cfg.seats[a]!.team - cfg.seats[b]!.team || a - b);
    cfg.seats.forEach((s, i) => {
      const f = FACTIONS[s.faction];
      const p: Player = {
        ...s, id: i, res: [START_RES[0], START_RES[1], START_RES[2], START_RES[3]], age: 1, pop: 0, cap: 0, mods: {}, techs: [], decrees: [], pend: [], alive: true,
        stat: {} as Record<UnitType, UStat>, acc: [0, 0, 0, 0], brain: s.ai ? newBrain(s.ai) : null, raided: -9999, attacked: -9999, ax: 0, ay: 0, rate: [0, 0, 0, 0], gained: [0, 0, 0, 0],
        score: { gathered: 0, kills: 0, lost: 0, razed: 0, trained: 0, beacons: 0 }, curve: [],
      };
      this.players.push(p);
      this.addMods(p, f.mods);
    });
    this.map.beacons.forEach((b) => { const e = this.addBuilding('beacon', -1, b.x, b.y, true); e.hp = e.mhp = 1; });
    order.forEach((pid, seat) => {
      const st = this.map.starts[seat]!, p = this.players[pid]!;
      const hall = this.addBuilding('hall', pid, st.x, st.y, true);
      const cx = this.n / 2, cy = this.n / 2;
      const towards = dir8(cx - st.x - 2, cy - st.y - 2);
      for (let i = 0; i < 5; i++) this.spawnAt(p, 'worker', st.x + i * 0.9 + 0.2, st.y + 4.6);
      const sc = this.spawnAt(p, 'rider', st.x + 2, st.y - 0.8);
      sc.dir = towards;
      hall.rx = st.x + 2; hall.ry = st.y + 5.5;
      // a person's first workers go to the berries by themselves until told otherwise
      if (!p.ai) { const f = this.findNode(st.x + 2, st.y + 2, 1, 12); if (f >= 0) { hall.rt = f; hall.rx = (f % this.n) + 0.5; hall.ry = Math.floor(f / this.n) + 0.5; } }
      p.ax = st.x + 2; p.ay = st.y + 2;
    });
    this.map.chests.forEach((c) => this.chests.push({ x: c.x + 0.5, y: c.y + 0.5, id: this.nextId++ }));
    this.recount();
  }

  // -------------------------------------------------------------- lookups
  ent(id: number): Ent | undefined { return this.ents.get(id); }
  enemy(a: number, b: number): boolean {
    if (a < 0 || b < 0 || a === b) return false;
    return this.players[a]!.team !== this.players[b]!.team;
  }
  /** gold for one lot: more to buy, less when you sell */
  deal(r: number, buy: boolean): number { return Math.max(1, Math.round((this.price[r]! * (100 + (buy ? MARKET.fee : -MARKET.fee))) / 100)); }
  mod(p: Player, k: ModKey): number { return p.mods[k] ?? 0; }

  addMods(p: Player, m: Mods) {
    for (const k in m) p.mods[k as ModKey] = (p.mods[k as ModKey] ?? 0) + m[k as ModKey]!;
    for (const t of UNIT_TYPES) {
      const d = UNITS[t], [hk, sk, ck] = CLS_KEY[d.cls];
      const pc = (k: ModKey | null) => 100 + (k ? this.mod(p, k) : 0);
      const melee = d.shot === 0 && d.cls !== 'siege' && d.cls !== 'civ', bow = d.shot === 1, body = d.cls !== 'civ' && d.cls !== 'siege';
      const cp = pc(ck);
      p.stat[t] = {
        hp: Math.round((d.hp * pc(hk)) / 100),
        atk: d.atk + (melee ? this.mod(p, 'aMelee') : 0) + (bow ? this.mod(p, 'aRange') : 0),
        range: d.range + (bow ? this.mod(p, 'range') : 0),
        rate: Math.max(4, Math.round((d.rate * 100) / (100 + (bow ? this.mod(p, 'rAtk') : 0)))),
        armor: d.armor + (body ? this.mod(p, 'dArmor') : 0),
        pierce: d.pierce + (body ? this.mod(p, 'dPierce') : 0),
        speed: (d.speed * pc(sk)) / 100,
        sight: d.sight + this.mod(p, 'sight'),
        cost: [Math.round((d.cost[0] * cp) / 100), Math.round((d.cost[1] * cp) / 100), Math.round((d.cost[2] * cp) / 100), Math.round((d.cost[3] * cp) / 100)],
        time: Math.round((d.time * TPS * 100) / (100 + (t === 'worker' ? this.mod(p, 'trainWork') : this.mod(p, 'train')))),
      };
    }
    for (const u of this.units) if (u.o === p.id) { const h = p.stat[u.t].hp; if (h !== u.mhp) { u.hp += Math.max(0, h - u.mhp); u.mhp = h; if (u.hp > h) u.hp = h; } }
    for (const b of this.buildings) if (b.o === p.id) { const h = this.bHp(p, b.t); if (h !== b.mhp) { if (b.done) b.hp += h - b.mhp; b.mhp = h; } }
  }
  bHp(p: Player, t: BuildingType): number { return Math.round((BUILDINGS[t].hp * (100 + this.mod(p, 'hBld'))) / 100); }
  bCost(p: Player, t: BuildingType): Cost {
    const c = BUILDINGS[t].cost, k = 100 + this.mod(p, 'cBld');
    return [Math.round((c[0] * k) / 100), Math.round((c[1] * k) / 100), Math.round((c[2] * k) / 100), Math.round((c[3] * k) / 100)];
  }
  ageCost(p: Player, age: number): Cost {
    const c = AGE_UP[age]!.cost, k = 100 + this.mod(p, 'cAge');
    return [Math.round((c[0] * k) / 100), Math.round((c[1] * k) / 100), Math.round((c[2] * k) / 100), Math.round((c[3] * k) / 100)];
  }
  can(p: Player, c: Cost): boolean { return p.res[0] >= c[0] && p.res[1] >= c[1] && p.res[2] >= c[2] && p.res[3] >= c[3]; }
  pay(p: Player, c: Cost) { for (let i = 0; i < 4; i++) p.res[i]! -= c[i]!; }
  refund(p: Player, c: Cost, pct = 100) { for (let i = 0; i < 4; i++) p.res[i]! += Math.floor((c[i]! * pct) / 100); }
  gain(p: Player, r: Res, amt: number) { p.res[r] += amt; p.score.gathered += amt; p.gained[r] += amt; }

  /** Requirements for the next age, or '' when the player may advance. */
  ageBlock(p: Player): '' | 'max' | 'busy' | 'buildings' {
    if (p.age >= AGE_MAX) return 'max';
    for (const b of this.buildings) if (b.o === p.id && b.q.some((q) => q.k === 'a')) return 'busy';
    return this.ageBuildings(p) < AGE_UP[p.age + 1]!.needs ? 'buildings' : '';
  }
  /** Distinct finished building kinds of the current age. */
  ageBuildings(p: Player): number {
    const seen: BuildingType[] = [];
    for (const b of this.buildings) if (b.o === p.id && b.done && b.t !== 'hall' && b.t !== 'house' && b.t !== 'farm' && !BUILDINGS[b.t].wall && BUILDINGS[b.t].age === p.age && !seen.includes(b.t)) seen.push(b.t);
    return seen.length;
  }

  // -------------------------------------------------------------- creation
  spawnAt(p: Player, t: UnitType, x: number, y: number): Unit {
    const f = this.freeNear(x, y);
    const s = p.stat[t];
    const u: Unit = {
      k: 0, id: this.nextId++, t, o: p.id, x: f.x, y: f.y, px: f.x, py: f.y, hp: s.hp, mhp: s.hp, dir: 2, st: S.Idle, tx: 0, ty: 0, tg: 0, am: false, rt: -1, rk: 0, ca: 0, ck: 0, cd: 0, wd: 0,
      path: null, pi: 0, mv: 0, gx0: 0, gy0: 0, gx1: 0, gy1: 0, gr: 0, ex: 0, ey: 0, sx: 0, sy: 0, stuck: 0, hx: f.x, hy: f.y, act: 0, au: 0, hurt: -999, q: [], dead: false,
    };
    this.units.push(u); this.ents.set(u.id, u);
    return u;
  }
  freeNear(x: number, y: number): { x: number; y: number } {
    const n = this.n, bx = Math.floor(x), by = Math.floor(y);
    if (bx >= 0 && by >= 0 && bx < n && by < n && !this.block[by * n + bx]) return { x, y };
    for (let r = 1; r < 14; r++) {
      let bd = 1e9, rx = -1, ry = -1;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const tx = bx + dx, ty = by + dy;
        if (tx < 0 || ty < 0 || tx >= n || ty >= n || this.block[ty * n + tx]) continue;
        const d = (tx + 0.5 - x) * (tx + 0.5 - x) + (ty + 0.5 - y) * (ty + 0.5 - y);
        if (d < bd) { bd = d; rx = tx; ry = ty; }
      }
      if (rx >= 0) return { x: rx + 0.5, y: ry + 0.5 };
    }
    return { x: n / 2, y: n / 2 };
  }
  addBuilding(t: BuildingType, o: number, x: number, y: number, done: boolean): Building {
    const d = BUILDINGS[t], mhp = o >= 0 ? this.bHp(this.players[o]!, t) : d.hp;
    const b: Building = { k: 1, id: this.nextId++, t, o, x, y, w: d.w, hp: done ? mhp : Math.max(1, Math.floor(mhp / 10)), mhp, done, prog: 0, q: [], qt: 0, rx: x + d.w / 2, ry: y + d.w + 0.8, rt: -1, cd: 0, tg: 0, wk: 0, cap: 0, capBy: -1, hurt: -999, dead: false, builders: 0 };
    this.buildings.push(b); this.ents.set(b.id, b);
    for (let j = y; j < y + d.w; j++) for (let i = x; i < x + d.w; i++) { this.bld[j * this.n + i] = b.id; if (!d.walk) this.block[j * this.n + i] = t === 'gate' ? 2 + this.players[o]!.team : 1; }
    if (!d.walk && t !== 'gate') for (const u of this.units) if (u.x > x - 0.2 && u.x < x + d.w + 0.2 && u.y > y - 0.2 && u.y < y + d.w + 0.2 && this.block[Math.floor(u.y) * this.n + Math.floor(u.x)]) {
      const f = this.freeNear(u.x, u.y); u.x = f.x; u.y = f.y; if (u.mv === 2) this.requestAgain(u);
    }
    return b;
  }
  /** With a seat given, a gate may replace that player's own walls. */
  canPlace(t: BuildingType, x: number, y: number, o = -1): boolean {
    const w = BUILDINGS[t].w, n = this.n;
    if (x < 1 || y < 1 || x + w > n - 1 || y + w > n - 1) return false;
    for (let j = y; j < y + w; j++) for (let i = x; i < x + w; i++) { 
      const k = j * n + i;
      if (this.map.terrain[k] === T_WATER || this.map.terrain[k] === T_BRIDGE) return false;
      if (t === 'gate' && o >= 0 && this.bld[k]) { const b = this.ents.get(this.bld[k]!); if (b && b.k === 1 && b.o === o && BUILDINGS[b.t].wall && b.t !== 'gate') continue; }
      if (this.block[k] || this.bld[k]) return false;
    }
    for (const b of this.buildings) if (b.t === 'beacon' && x < b.x + 4 && x + w > b.x - 2 && y < b.y + 4 && y + w > b.y - 2) return false;
    return true;
  }
  removeBuilding(b: Building) {
    b.dead = true;
    this.ents.delete(b.id);
    for (let j = b.y; j < b.y + b.w; j++) for (let i = b.x; i < b.x + b.w; i++) { this.bld[j * this.n + i] = 0; this.block[j * this.n + i] = this.map.resType[j * this.n + i] || this.map.terrain[j * this.n + i] === T_WATER ? 1 : 0; }
  }

  // -------------------------------------------------------------- movement requests
  goTo(u: Unit, x0: number, y0: number, x1: number, y1: number, reach: number, ex = -1, ey = -1) {
    u.gx0 = x0; u.gy0 = y0; u.gx1 = x1; u.gy1 = y1; u.gr = reach; u.ex = ex; u.ey = ey;
    u.stuck = 0; u.sx = u.x; u.sy = u.y;
    this.requestAgain(u);
  }
  private requestAgain(u: Unit) { if (u.mv !== 1) { u.mv = 1; this.queue.push(u); } }
  goPoint(u: Unit, x: number, y: number) {
    const n = this.n;
    x = Math.max(0.3, Math.min(n - 0.3, x)); y = Math.max(0.3, Math.min(n - 0.3, y));
    const tx = Math.floor(x), ty = Math.floor(y);
    this.goTo(u, tx, ty, tx, ty, 0, x, y);
  }
  goEnt(u: Unit, e: Ent, reach: number) {
    if (e.k === 1) this.goTo(u, e.x, e.y, e.x + e.w - 1, e.y + e.w - 1, reach);
    else { const x = Math.floor(e.x), y = Math.floor(e.y); this.goTo(u, x, y, x, y, reach); }
  }
  halt(u: Unit) { u.path = null; if (u.mv === 2) u.mv = 0; else if (u.mv === 1) { u.mv = 0; const i = this.queue.indexOf(u); if (i >= 0) this.queue.splice(i, 1); } }

  // -------------------------------------------------------------- commands
  private own(p: number, ids: unknown, max = 200): Unit[] {
    const out: Unit[] = [];
    if (!Array.isArray(ids)) return out;
    for (let i = 0; i < ids.length && i < max; i++) { const e = this.ents.get(ids[i] as number); if (e && e.k === 0 && e.o === p && !out.includes(e)) out.push(e); }
    return out;
  }
  private ownB(p: number, id: number): Building | null { const e = this.ents.get(id); return e && e.k === 1 && e.o === p && !e.dead ? e : null; }

  command(pid: number, c: Command) {
    const p = this.players[pid];
    if (!p || !p.alive || this.over >= 0) return;
    switch (c.k) {
      case 'mv': {
        const us = this.own(pid, c.u);
        if (!Number.isFinite(c.x) || !Number.isFinite(c.y)) return;
        if (c.q) { for (const u of us) if (u.st !== S.Idle && u.q.length < 8) u.q.push({ k: 'mv', u: [u.id], x: c.x, y: c.y, a: c.a }); else this.orderMove(u, c.x, c.y, !!c.a); return; }
        this.groupMove(us, c.x, c.y, !!c.a);
        break;
      }
      case 'tg': {
        const e = this.ents.get(c.t);
        if (!e) return;
        for (const u of this.own(pid, c.u)) { if (c.q && u.st !== S.Idle) { if (u.q.length < 8) u.q.push({ k: 'tg', u: [u.id], t: c.t }); continue; } u.q.length = 0; this.orderTarget(u, e); }
        break;
      }
      case 'gt': {
        const i = c.i | 0;
        if (i < 0 || i >= this.n * this.n || !this.map.resType[i]) return;
        for (const u of this.own(pid, c.u)) {
          if (u.t !== 'worker') { this.orderMove(u, (i % this.n) + 0.5, Math.floor(i / this.n) + 0.5, false); continue; }
          if (c.q && u.st !== S.Idle) { if (u.q.length < 8) u.q.push({ k: 'gt', u: [u.id], i }); continue; }
          u.q.length = 0; this.orderGather(u, i);
        }
        break;
      }
      case 'bd': {
        if (!Object.hasOwn(BUILDINGS, c.b) || c.b === 'beacon') return;
        const d = BUILDINGS[c.b], x = c.x | 0, y = c.y | 0;
        const us = this.own(pid, c.u).filter((u) => u.t === 'worker');
        if (!us.length || d.age > p.age || !this.canPlace(c.b, x, y, pid)) return;
        if (d.limit && this.buildings.filter((b) => b.o === pid && b.t === c.b).length >= d.limit) return;
        const cost = this.bCost(p, c.b);
        if (!this.can(p, cost)) return;
        this.pay(p, cost);
        if (c.b === 'gate') for (let j = y; j < y + d.w; j++) for (let i = x; i < x + d.w; i++) { const w = this.ents.get(this.bld[j * this.n + i]!); if (w && w.k === 1) this.removeBuilding(w); }
        const b = this.addBuilding(c.b, pid, x, y, false);
        this.events.push({ e: 'place', x: x + d.w / 2, y: y + d.w / 2, o: pid, t: c.b });
        for (const u of us) { if (c.q && u.st === S.Build) { if (u.q.length < 12) u.q.push({ k: 'tg', u: [u.id], t: b.id }); } else { u.q.length = 0; this.orderBuild(u, b); } }
        break;
      }
      case 'wl': {
        if (c.b !== 'fence' && c.b !== 'wall') return;
        const v = [c.x, c.y, c.x1, c.y1];
        if (v.some((q) => !Number.isInteger(q) || q < 0 || q >= this.n) || BUILDINGS[c.b].age > p.age) return;
        const us = this.own(pid, c.u).filter((u) => u.t === 'worker'), cost = this.bCost(p, c.b);
        if (!us.length) return;
        let first: Building | null = null;
        for (const [x, y] of wallTiles(c.x, c.y, c.x1, c.y1)) {
          if (!this.canPlace(c.b, x, y)) continue;
          if (!this.can(p, cost)) break;
          this.pay(p, cost);
          const b = this.addBuilding(c.b, pid, x, y, false);
          if (!first) { first = b; this.events.push({ e: 'place', x: x + 0.5, y: y + 0.5, o: pid, t: c.b }); }
        }
        // whoever finishes a piece walks on to the next one by himself
        if (first) for (const u of us) { if (c.q && u.st === S.Build) { if (u.q.length < 12) u.q.push({ k: 'tg', u: [u.id], t: first.id }); } else { u.q.length = 0; this.orderBuild(u, first); } }
        break;
      }
      case 'tr': {
        const b = this.ownB(pid, c.b);
        if (!b || !b.done || !trainsOf(b.t, p.faction).includes(c.t)) return;
        const d = UNITS[c.t];
        if (d.age > p.age) return;
        const cnt = Math.max(1, Math.min(5, (c.n ?? 1) | 0));
        for (let i = 0; i < cnt; i++) {
          if (b.q.length >= 10) return;
          if (d.max && this.countType(pid, c.t) >= d.max) return;
          if (!this.can(p, p.stat[c.t].cost)) return;
          this.pay(p, p.stat[c.t].cost);
          b.q.push({ k: 'u', id: c.t });
        }
        break;
      }
      case 'rs': {
        const b = this.ownB(pid, c.b);
        if (!b || !b.done || !Object.hasOwn(TECHS, c.r)) return;
        const d = TECHS[c.r];
        if (this.techBlock(p, c.r) || d.at !== b.t || b.q.length >= 10 || !this.can(p, d.cost)) return;
        this.pay(p, d.cost); b.q.push({ k: 't', id: c.r });
        break;
      }
      case 'ag': {
        const b = this.ownB(pid, c.b);
        if (!b || !b.done || b.t !== 'hall' || this.ageBlock(p) || !this.can(p, this.ageCost(p, p.age + 1))) return;
        this.pay(p, this.ageCost(p, p.age + 1)); b.q.push({ k: 'a', id: p.age + 1 });
        break;
      }
      case 'cx': {
        const b = this.ownB(pid, c.b), i = c.i | 0;
        if (!b || !b.q[i]) return;
        this.refund(p, this.qCost(p, b.q[i]!));
        b.q.splice(i, 1); if (i === 0) b.qt = 0;
        break;
      }
      case 'rl': {
        if (!Array.isArray(c.b) || !Number.isFinite(c.x) || !Number.isFinite(c.y)) return;
        for (const id of c.b.slice(0, 40)) { const b = this.ownB(pid, id); if (!b) continue; b.rx = Math.max(0, Math.min(this.n - 0.1, c.x)); b.ry = Math.max(0, Math.min(this.n - 0.1, c.y)); const i = Math.floor(b.ry) * this.n + Math.floor(b.rx); b.rt = this.map.resType[i] ? i : -1; }
        break;
      }
      case 'dc': {
        const set = p.pend[0], d = set?.[c.i | 0];
        if (!d) return;
        p.pend.shift(); this.applyDecree(p, d);
        break;
      }
      case 'st': for (const u of this.own(pid, c.u)) { u.q.length = 0; this.idle(u); } break;
      case 'dl': {
        const e = this.ents.get(c.e);
        if (!e || e.o !== pid) return;
        if (e.k === 1) { if (!e.done) this.refund(p, this.bCost(p, e.t)); else if ((e.t === 'hall' || e.t === 'castle') && this.hearts(pid) <= 1) return; this.killBuilding(e, -1); } else this.killUnit(e, -1);
        break;
      }
      case 'gv': {
        const q = this.players[c.p | 0], r = c.r | 0, amt = Math.floor(c.n);
        if (!q || q === p || q.team !== p.team || !q.alive || r < 0 || r > 3 || !(amt > 0) || p.res[r]! < amt) return;
        p.res[r]! -= amt; q.res[r]! += amt;
        this.events.push({ e: 'gift', x: 0, y: 0, o: q.id, n: amt, t: String(r), id: pid });
        break;
      }
      case 'mk': {
        const b = this.ownB(pid, c.b), r = c.r | 0; if (!b || !b.done || b.t !== 'market' || (r !== 0 && r !== 1 && r !== 3)) return;
        const g = this.deal(r, !!c.y);
        if (c.y) { if (p.res[2]! < g) return; p.res[2]! -= g; p.res[r]! += MARKET.lot; } else { if (p.res[r]! < MARKET.lot) return; p.res[r]! -= MARKET.lot; p.res[2]! += g; }
        this.price[r] = Math.max(MARKET.low, Math.min(MARKET.high, this.price[r]! + (c.y ? MARKET.step : -MARKET.step)));
        this.events.push({ e: 'deal', x: b.x + b.w / 2, y: b.y + b.w / 2, o: pid, n: g, t: String(r) });
        break;
      }
      case 'gg': this.defeat(p); break;
      case 'sb': p.brain = c.l === 1 || c.l === 2 || c.l === 3 ? newBrain(c.l, !!c.g) : null; break;
    }
  }
  qCost(p: Player, q: QItem): Cost { return q.k === 'u' ? p.stat[q.id].cost : q.k === 't' ? TECHS[q.id].cost : this.ageCost(p, q.id); }
  techBlock(p: Player, r: TechId): '' | 'done' | 'busy' | 'age' | 'needs' {
    const d = TECHS[r];
    if (p.techs.includes(r)) return 'done';
    if (d.age > p.age) return 'age';
    if (d.needs && !p.techs.includes(d.needs)) return 'needs';
    for (const b of this.buildings) if (b.o === p.id) for (const q of b.q) if (q.k === 't' && q.id === r) return 'busy';
    return '';
  }
  countType(pid: number, t: UnitType): number {
    let c = 0;
    for (const u of this.units) if (u.o === pid && u.t === t) c++;
    for (const b of this.buildings) if (b.o === pid) for (const q of b.q) if (q.k === 'u' && q.id === t) c++;
    return c;
  }
  hearts(pid: number): number { let c = 0; for (const b of this.buildings) if (b.o === pid && !b.dead && b.done && (b.t === 'hall' || b.t === 'castle')) c++; return c; }

  applyDecree(p: Player, d: DecreeId) {
    const D = DECREES[d];
    p.decrees.push(d); this.addMods(p, D.mods);
    if (D.gift) for (let r = 0; r < 4; r++) p.res[r]! += D.gift[r]!;
    this.events.push({ e: 'decree', x: p.ax, y: p.ay, o: p.id, t: d });
  }
  private offerDecrees(p: Player, tier: number) {
    const pool = DECREE_IDS.filter((d) => DECREES[d].tier === tier && !p.decrees.includes(d));
    const set: DecreeId[] = [];
    while (set.length < 3 && pool.length) set.push(pool.splice(this.rng.int(pool.length), 1)[0]!);
    p.pend.push(set);
  }

  // -------------------------------------------------------------- orders
  idle(u: Unit) { this.halt(u); u.st = S.Idle; u.tg = 0; u.wd = 0; u.am = false; u.hx = u.x; u.hy = u.y; u.act = 0; }
  orderMove(u: Unit, x: number, y: number, attack: boolean) {
    u.st = attack && u.t !== 'worker' ? S.AMove : S.Move; u.am = u.st === S.AMove; u.tg = 0; u.wd = 0; u.tx = x; u.ty = y; u.rt = -1;
    this.goPoint(u, x, y);
  }
  groupMove(us: Unit[], x: number, y: number, attack: boolean) {
    if (!us.length) return;
    for (const u of us) u.q.length = 0;
    if (us.length === 1) { this.orderMove(us[0]!, x, y, attack); return; }
    // slots in a block around the point; soldiers keep their relative places
    const n = this.n, need = us.length;
    let cx = 0, cy = 0;
    for (const u of us) { cx += u.x; cy += u.y; }
    cx /= need; cy /= need;
    const gap = us.some((u) => UNITS[u.t].radius > 0.5) ? 1.15 : 0.85;
    const slots: { x: number; y: number }[] = [];
    const comp = Math.floor(Math.max(0, Math.min(n - 1, y))) * n + Math.floor(Math.max(0, Math.min(n - 1, x)));
    for (let r = 0; r < 24 && slots.length < need; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
      const px = x + i * gap, py = y + j * gap, tx = Math.floor(px), ty = Math.floor(py);
      if (tx < 0 || ty < 0 || tx >= n || ty >= n || (this.block[ty * n + tx] && ty * n + tx !== comp)) continue;
      if (slots.length < need) slots.push({ x: px, y: py });
    }
    while (slots.length < need) slots.push({ x, y });
    // fighters in front, archers and siege behind, relative to the march direction
    const mx = x - cx, my = y - cy, ml = Math.sqrt(mx * mx + my * my) || 1, ux = mx / ml, uy = my / ml;
    const row = (u: Unit) => (u.t === 'catapult' ? 0 : UNITS[u.t].shot || u.t === 'bearer' ? 1 : u.t === 'worker' ? 0 : 2);
    const fw = slots.slice().sort((a, b) => (a.x - b.x) * ux + (a.y - b.y) * uy || a.x - b.x || a.y - b.y);
    const su = us.slice().sort((a, b) => row(a) - row(b) || (a.x - b.x) * ux + (a.y - b.y) * uy || a.id - b.id);
    const per = Math.max(1, Math.round(Math.sqrt(need)));
    for (let i = 0; i < need; i += per) {
      const sl = fw.slice(i, i + per).sort((a, b) => (a.x - b.x) * -uy + (a.y - b.y) * ux || a.x - b.x || a.y - b.y);
      const pu = su.slice(i, i + per).sort((a, b) => (a.x - b.x) * -uy + (a.y - b.y) * ux || a.id - b.id);
      pu.forEach((u, k) => this.orderMove(u, sl[k]!.x, sl[k]!.y, attack));
    }
  }
  orderTarget(u: Unit, e: Ent) {
    if (e.k === 1 && e.o === u.o && u.t === 'worker') {
      if (e.t === 'farm' && e.done) { this.orderFarm(u, e); return; }
      if (!e.done || e.hp < e.mhp) { this.orderBuild(u, e); return; }
      const dr = BUILDINGS[e.t].drop;
      if (dr && u.ca >= 1 && dr.includes(u.ck)) { u.st = S.Return; u.tg = e.id; u.wd = 0; this.goEnt(u, e, 1); return; }
    }
    if (this.enemy(u.o, e.o)) { this.orderAttack(u, e); u.am = false; return; }
    if (e.k === 1) this.orderMove(u, e.x + e.w / 2, e.y + e.w + 0.6, false); else this.orderMove(u, e.x, e.y, false);
  }
  orderAttack(u: Unit, e: Ent) { u.st = S.Attack; u.tg = e.id; u.wd = 0; u.mv === 1 || this.halt(u); }
  orderBuild(u: Unit, b: Building) { u.st = S.Build; u.tg = b.id; u.wd = 0; u.am = false; this.goEnt(u, b, 1); }
  orderGather(u: Unit, i: number) {
    const ty = this.map.resType[i]!, kind = NODE_RES[ty]! as Res;
    if (u.ca > 0 && u.ck !== kind) u.ca = 0;
    u.ck = kind; u.rk = ty; u.rt = i; u.st = S.Gather; u.tg = 0; u.wd = 0; u.am = false;
    const x = i % this.n, y = Math.floor(i / this.n);
    this.goTo(u, x, y, x, y, 1);
  }
  orderFarm(u: Unit, b: Building) {
    if (b.wk && b.wk !== u.id) { const w = this.ents.get(b.wk); if (w && w.k === 0 && w.st !== S.Idle && w.tg === b.id) { const f = this.freeFarm(u); if (f) b = f; else { this.idle(u); return; } } }
    if (u.ca > 0 && u.ck !== 0) u.ca = 0;
    b.wk = u.id; u.ck = 0; u.rk = 0; u.rt = -2; u.tg = b.id; u.st = S.Gather; u.wd = 0; u.am = false;
    this.goPoint(u, b.x + 0.7 + ((u.id * 7) % 16) / 10, b.y + 0.7 + ((u.id * 5) % 16) / 10);
  }
  farmTaken(b: Building): boolean { if (!b.wk) return false; const w = this.ents.get(b.wk); return !!w && w.k === 0 && w.rt === -2 && (w.tg === b.id || w.st === S.Return); }
  freeFarm(u: Unit): Building | null {
    let best: Building | null = null, bd = 30 * 30;
    for (const b of this.buildings) if (b.t === 'farm' && b.o === u.o && b.done && !this.farmTaken(b)) { const d = (b.x + 1.5 - u.x) * (b.x + 1.5 - u.x) + (b.y + 1.5 - u.y) * (b.y + 1.5 - u.y); if (d < bd) { bd = d; best = b; } }
    return best;
  }
  findNode(x: number, y: number, type: number, rad: number): number {
    const n = this.n, cx = Math.floor(x), cy = Math.floor(y), rt = this.map.resType;
    let bi = -1, bd = 1e9;
    for (let r = 0; r <= rad; r++) {
      if (bi >= 0 && (r - 1) * (r - 1) > bd) break;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx += Math.abs(dy) === r ? 1 : Math.max(1, 2 * r)) {
        const tx = cx + dx, ty = cy + dy;
        if (tx < 0 || ty < 0 || tx >= n || ty >= n) continue;
        const i = ty * n + tx;
        if (rt[i] !== type) continue;
        // an edge must be open, or nobody can stand next to it
        if (!((tx > 0 && !this.block[i - 1]) || (tx < n - 1 && !this.block[i + 1]) || (ty > 0 && !this.block[i - n]) || (ty < n - 1 && !this.block[i + n]))) continue;
        const d = dx * dx + dy * dy;
        if (d < bd) { bd = d; bi = i; }
      }
    }
    return bi;
  }
  nearestDrop(u: Unit, r: Res): Building | null {
    let best: Building | null = null, bd = 1e9;
    for (const b of this.buildings) {
      if (b.o !== u.o || !b.done || !BUILDINGS[b.t].drop?.includes(r)) continue;
      const d = this.distB(u.x, u.y, b);
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  }
  distB(x: number, y: number, b: Building): number {
    const dx = x < b.x ? b.x - x : x > b.x + b.w ? x - b.x - b.w : 0, dy = y < b.y ? b.y - y : y > b.y + b.w ? y - b.y - b.w : 0;
    return Math.sqrt(dx * dx + dy * dy);
  }

  // -------------------------------------------------------------- main step
  step(cmds?: readonly { p: number; c: Command }[]) {
    this.events.length = 0; this.cleared.length = 0;
    if (cmds) for (const q of cmds) this.command(q.p, q.c);
    if (this.over >= 0) { this.tick++; for (const u of this.units) { u.px = u.x; u.py = u.y; } return; }
    const t = this.tick;
    this.hash();
    if (t % 5 === 0) this.auras();
    for (const p of this.players) if (p.brain && p.alive && (t + p.id * 3) % 8 === 0) aiThink(this, p);
    this.runPaths();
    // turn about, so nobody always strikes first
    for (let i = 0, n = this.units.length, back = t & 1; i < n; i++) { const u = this.units[back ? n - 1 - i : i]!; u.px = u.x; u.py = u.y; if (!u.dead) this.updUnit(u); }
    this.separate();
    this.updShots();
    for (let i = 0; i < this.buildings.length; i++) { const b = this.buildings[i]!; if (!b.dead) this.updBuilding(b); }
    if (t % 10 === 0) this.second();
    let w = 0;
    for (let i = 0; i < this.units.length; i++) { const u = this.units[i]!; if (!u.dead) this.units[w++] = u; }
    this.units.length = w; w = 0;
    for (let i = 0; i < this.buildings.length; i++) { const b = this.buildings[i]!; if (!b.dead) this.buildings[w++] = b; }
    this.buildings.length = w;
    this.recount();
    this.tick++;
  }
  private recount() {
    for (const p of this.players) { p.pop = 0; p.cap = this.mod(p, 'pop'); }
    for (const u of this.units) this.players[u.o]!.pop += UNITS[u.t].pop;
    for (const b of this.buildings) if (b.o >= 0) { const p = this.players[b.o]!; if (b.done) p.cap += BUILDINGS[b.t].pop ?? 0; const q = b.q[0]; if (q && q.k === 'u' && b.qt > 0) p.pop += UNITS[q.id].pop; }
    for (const p of this.players) if (p.cap > POP_MAX) p.cap = POP_MAX;
  }
  private hash() {
    const { head, gw } = this;
    head.fill(-1);
    if (this.nextU.length < this.units.length) this.nextU = new Int32Array(this.units.length * 2);
    for (let i = 0; i < this.units.length; i++) { const u = this.units[i]!, c = Math.floor(u.y / CELL) * gw + Math.floor(u.x / CELL); this.nextU[i] = head[c]!; head[c] = i; }
  }
  /** Units whose centre lies within r of (x,y). */
  near(x: number, y: number, r: number, fn: (u: Unit, d2: number) => void) {
    const gw = this.gw, x0 = Math.max(0, Math.floor((x - r) / CELL)), x1 = Math.min(gw - 1, Math.floor((x + r) / CELL)), y0 = Math.max(0, Math.floor((y - r) / CELL)), y1 = Math.min(gw - 1, Math.floor((y + r) / CELL));
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) for (let i = this.head[cy * gw + cx]!; i >= 0; i = this.nextU[i]!) {
      const u = this.units[i]!;
      if (!u || u.dead) continue;
      const d2 = (u.x - x) * (u.x - x) + (u.y - y) * (u.y - y);
      if (d2 <= r * r) fn(u, d2);
    }
  }
  private auras() {
    for (const b of this.units) if (b.t === 'bearer') { const team = this.players[b.o]!.team; this.near(b.x, b.y, AURA.radius, (u) => { if (this.players[u.o]!.team === team) u.au = this.tick + 6; }); }
  }
  private runPaths() {
    let budget = 14000, k = 0;
    while (k < this.queue.length && budget > 0) {
      const u = this.queue[k++]!;
      if (u.dead || u.mv !== 1) continue;
      const sx = Math.floor(u.x), sy = Math.floor(u.y);
      u.path = this.finder.find(sx, sy, u.gx0, u.gy0, u.gx1, u.gy1, u.gr, 2 + this.players[u.o]!.team);
      budget -= this.finder.cost + 60;
      u.pi = 0; u.mv = 2;
      if (!u.path && u.ex < 0) u.mv = 0;
    }
    if (k) this.queue.splice(0, k);
  }

  private speedOf(u: Unit): number {
    let s = this.players[u.o]!.stat[u.t].speed;
    if (u.au > this.tick) s *= 1 + AURA.speed / 100;
    if (this.map.terrain[Math.floor(u.y) * this.n + Math.floor(u.x)] === T_ROAD) s *= 1.12;
    return s / TPS;
  }
  /** Moves a unit in a straight line, sliding along obstacles. Returns false when it cannot move. */
  private stepTo(u: Unit, tx: number, ty: number, step: number): boolean {
    const dx = tx - u.x, dy = ty - u.y, d = Math.sqrt(dx * dx + dy * dy);
    if (d < 1e-6) return true;
    const k = d <= step ? 1 : step / d, mx = dx * k, my = dy * k;
    u.dir = dir8(dx, dy); u.act = 1;
    if (this.open(u, u.x + mx, u.y + my)) { u.x += mx; u.y += my; return true; }
    if (Math.abs(mx) > 0.01 && this.open(u, u.x + (mx > 0 ? Math.min(step, Math.abs(dx)) : -Math.min(step, Math.abs(dx))), u.y)) { u.x += mx > 0 ? Math.min(step, Math.abs(dx)) : -Math.min(step, Math.abs(dx)); return true; }
    if (Math.abs(my) > 0.01 && this.open(u, u.x, u.y + (my > 0 ? Math.min(step, Math.abs(dy)) : -Math.min(step, Math.abs(dy))))) { u.y += my > 0 ? Math.min(step, Math.abs(dy)) : -Math.min(step, Math.abs(dy)); return true; }
    return false;
  }
  private open(u: Unit, x: number, y: number): boolean { const n = this.n, tx = Math.floor(x), ty = Math.floor(y); if (!(tx >= 0 && ty >= 0 && tx < n && ty < n)) return false; const b = this.block[ty * n + tx]!; return b === 0 || b === 2 + this.players[u.o]!.team; }

  /** Follows the path. Returns true on arrival. */
  private follow(u: Unit): boolean {
    if (u.mv === 0) return true;
    if (u.mv === 1) { u.act = u.act === 1 ? 1 : 0; return false; }
    const n = this.n, p = u.path;
    let step = this.speedOf(u);
    const len = p ? p.length : 0;
    let wx: number, wy: number, last = u.pi >= len - 1;
    if (u.pi < len) {
      const w = p![u.pi]!;
      wx = (w % n) + 0.5; wy = Math.floor(w / n) + 0.5;
      if (last && u.ex >= 0 && Math.floor(u.ex) === w % n && Math.floor(u.ey) === Math.floor(w / n)) { wx = u.ex; wy = u.ey; }
    } else if (u.ex >= 0 && Math.floor(u.ex) === Math.floor(u.x) && Math.floor(u.ey) === Math.floor(u.y)) { wx = u.ex; wy = u.ey; last = true; }
    else { u.mv = 0; return true; }
    const dx = wx - u.x, dy = wy - u.y, d = Math.sqrt(dx * dx + dy * dy);
    if (d <= step || (!last && d < 0.35)) {
      if (last) { if (this.open(u, wx, wy)) { u.x = wx; u.y = wy; } u.act = 1; u.mv = 0; u.path = null; return true; }
      u.pi++;
    }
    const ok = this.stepTo(u, wx, wy, step);
    if ((this.tick + u.id) % 10 === 0 || !ok) {
      const mx = u.x - u.sx, my = u.y - u.sy;
      if (!ok || mx * mx + my * my < step * step * 6) {
        u.stuck++;
        const gx = u.ex >= 0 ? u.ex : (u.gx0 + u.gx1 + 1) / 2, gy = u.ex >= 0 ? u.ey : (u.gy0 + u.gy1 + 1) / 2;
        const g2 = (gx - u.x) * (gx - u.x) + (gy - u.y) * (gy - u.y);
        if (u.stuck > 1 && g2 < 6) { u.mv = 0; u.path = null; return true; }
        if (u.stuck > 7) { u.mv = 0; u.path = null; return true; }
        if (u.stuck === 2 || u.stuck === 5 || !ok) this.requestAgain(u);
      } else if (u.stuck > 0) u.stuck--;
      u.sx = u.x; u.sy = u.y;
    }
    return false;
  }

  private nextOrder(u: Unit): boolean {
    const c = u.q.shift();
    if (!c) return false;
    if (c.k === 'mv') this.orderMove(u, c.x, c.y, !!c.a);
    else if (c.k === 'gt') { if (this.map.resType[c.i]) this.orderGather(u, c.i); else return this.nextOrder(u); }
    else if (c.k === 'tg') { const e = this.ents.get(c.t); if (e) this.orderTarget(u, e); else return this.nextOrder(u); }
    return true;
  }

  private updUnit(u: Unit) {
    if (u.cd > 0) u.cd--;
    u.act = u.mv === 1 && u.act === 1 ? 1 : 0;
    const p = this.players[u.o]!, st = p.stat[u.t];
    switch (u.st) {
      case S.Idle: {
        if (u.q.length && this.nextOrder(u)) return;
        if (u.t === 'worker') return;
        if ((this.tick + u.id) % 4 === 0) {
          const e = this.findEnemy(u, Math.max(st.range + 1, Math.min(st.sight, 7.5)), u.t === 'ram');
          if (e) { u.hx = u.x; u.hy = u.y; u.st = S.Attack; u.tg = e.id; u.am = false; u.tx = -1; return; }
        }
        const dx = u.hx - u.x, dy = u.hy - u.y;
        if (dx * dx + dy * dy > 9) { u.hx = u.x; u.hy = u.y; }
        return;
      }
      case S.Move: if (this.follow(u)) { u.hx = u.x; u.hy = u.y; if (!this.nextOrder(u)) this.idle(u); } return;
      case S.AMove: {
        if ((this.tick + u.id) % 4 === 0) { const e = this.findEnemy(u, Math.max(st.range + 1.5, Math.min(st.sight, 8)), true); if (e) { this.halt(u); u.st = S.Attack; u.tg = e.id; return; } }
        if (this.follow(u)) {
          u.hx = u.x; u.hy = u.y;
          // stopped short: break through whatever wall is in the way
          if ((u.tx - u.x) * (u.tx - u.x) + (u.ty - u.y) * (u.ty - u.y) > 12) { const w = this.nearWall(u, 5); if (w) { u.st = S.Attack; u.tg = w.id; return; } }
          if (!this.nextOrder(u)) this.idle(u);
        }
        return;
      }
      case S.Attack: this.updAttack(u, p, st); return;
      case S.Gather: this.updGather(u, p); return;
      case S.Return: this.updReturn(u, p); return;
      case S.Build: this.updBuild(u, p); return;
    }
  }

  // -------------------------------------------------------------- fighting
  private nearWall(u: Unit, r: number): Building | null {
    let best: Building | null = null, bs = r;
    for (const b of this.buildings) if (BUILDINGS[b.t].wall && !b.dead && this.enemy(u.o, b.o)) { const d = this.distB(u.x, u.y, b) - (b.t === 'gate' ? 1 : 0); if (d < bs) { bs = d; best = b; } }
    return best;
  }
  findEnemy(u: Unit, r: number, buildings: boolean): Ent | null {
    const team = this.players[u.o]!.team;
    let best: Ent | null = null, bs = 1e9;
    if (u.t !== 'ram') this.near(u.x, u.y, r, (v, d2) => {
      if (this.players[v.o]!.team === team) return;
      let s = Math.sqrt(d2);
      if (v.t === 'worker') s += 2.5; else if (v.t === 'bearer') s -= 1;
      if (u.t === 'spear' && UNITS[v.t].cls === 'cav') s -= 2;
      if (u.t === 'rider' && UNITS[v.t].cls === 'arc') s -= 2;
      if (u.t === 'catapult' && s < 2) return;
      if (s < bs) { bs = s; best = v; }
    });
    if (best || !buildings) return best;
    for (const b of this.buildings) {
      if (b.o < 0 || b.dead || BUILDINGS[b.t].wall || this.players[b.o]!.team === team) continue;
      const d = this.distB(u.x, u.y, b);
      if (d > r + (u.t === 'ram' || u.t === 'catapult' ? 4 : 0)) continue;
      const s = d + (b.t === 'farm' ? 6 : BUILDINGS[b.t].atk ? -1.5 : 0);
      if (s < bs) { bs = s; best = b; }
    }
    return best;
  }
  private updAttack(u: Unit, p: Player, st: UStat) {
    const e = this.ents.get(u.tg), d = UNITS[u.t];
    if (!e || (e.k === 0 && e.dead) || !this.enemy(u.o, e.o)) {
      u.wd = 0; u.tg = 0;
      if (u.t !== 'worker') { const f = this.findEnemy(u, Math.max(st.range + 1, 6.5), u.am || (!!e === false && u.tx === -2)); if (f) { u.tg = f.id; this.halt(u); return; } }
      if (u.am) { u.st = S.AMove; this.goPoint(u, u.tx, u.ty); return; }
      if (this.nextOrder(u)) return;
      this.halt(u); u.st = S.Idle;
      return;
    }
    const dx = (e.k === 0 ? e.x : e.x + e.w / 2) - u.x, dy = (e.k === 0 ? e.y : e.y + e.w / 2) - u.y;
    const dist = e.k === 0 ? Math.sqrt(dx * dx + dy * dy) - UNITS[e.t].radius - d.radius : this.distB(u.x, u.y, e) - (d.shot ? 0 : 0.45);
    if (u.wd > 0) {
      u.act = 3;
      if (--u.wd === 0) this.strike(u, e, st, dist);
      return;
    }
    if (dist <= st.range + 0.02) {
      if (u.mv) this.halt(u);
      u.dir = dir8(dx, dy); u.act = 3;
      if (u.cd <= 0) { u.wd = d.wind; u.cd = st.rate; }
      return;
    }
    // self-chosen chases are leashed to the post
    if (u.tx === -1 && !u.am) { const hx = u.x - u.hx, hy = u.y - u.hy; if (hx * hx + hy * hy > 110) { this.orderMove(u, u.hx, u.hy, false); return; } }
    if (e.k === 0 && dist < 3 && this.finder.clear(Math.floor(u.x), Math.floor(u.y), Math.floor(e.x), Math.floor(e.y), 2 + p.team)) {
      if (u.mv) this.halt(u);
      this.stepTo(u, e.x, e.y, Math.min(this.speedOf(u), Math.max(0.02, dist - st.range + 0.05)));
      return;
    }
    if (u.mv === 0 || (e.k === 0 && (this.tick + u.id) % 9 === 0 && (Math.abs(e.x - u.gx0) > 1.6 || Math.abs(e.y - u.gy0) > 1.6))) this.goEnt(u, e, d.shot ? Math.max(1, Math.floor(st.range) - 1) : 1);
    if (this.follow(u) && u.mv === 0) {
      // boxed in: look for somebody else within reach
      if ((this.tick + u.id) % 6 === 0) { const f = this.findEnemy(u, 4, true) ?? this.nearWall(u, 5); if (f && f.id !== u.tg) { if (e.k === 1 && !u.am && f.k === 1 && u.q.length < 8) u.q.unshift({ k: 'tg', u: [u.id], t: e.id }); u.tg = f.id; } else if (e.k === 0) this.stepTo(u, e.x, e.y, this.speedOf(u) * 0.6); }
    }
  }
  private strike(u: Unit, e: Ent, st: UStat, dist: number) {
    const d = UNITS[u.t];
    let atk = st.atk;
    if (u.au > this.tick) atk = (atk * (100 + AURA.atk + this.mod(this.players[u.o]!, 'aura'))) / 100;
    if (d.shot) {
      const tx = e.k === 0 ? e.x : Math.max(e.x + 0.4, Math.min(e.x + e.w - 0.4, u.x)), ty = e.k === 0 ? e.y : Math.max(e.y + 0.4, Math.min(e.y + e.w - 0.4, u.y));
      const D = Math.sqrt((tx - u.x) * (tx - u.x) + (ty - u.y) * (ty - u.y)), v = d.shot === 1 ? 1.3 : 0.75;
      // boulders lead a walking target
      const fl = Math.max(2, Math.round(D / v));
      const lx = d.shot === 2 && e.k === 0 ? tx + (e.x - e.px) * fl * 0.7 : tx, ly = d.shot === 2 && e.k === 0 ? ty + (e.y - e.py) * fl * 0.7 : ty;
      this.shots.push({ x: u.x, y: u.y, tx: lx, ty: ly, tg: e.id, t0: this.tick, t1: this.tick + fl, dmg: atk, from: u.id, o: u.o, kind: d.shot, by: u.t, splash: d.splash ?? 0 });
      this.events.push({ e: d.shot === 1 ? 'arrow' : 'sling', x: u.x, y: u.y, o: u.o });
      return;
    }
    if (dist > st.range + 1) return;
    this.events.push({ e: 'hit', x: (u.x + (e.k === 0 ? e.x : u.x)) / 2, y: (u.y + (e.k === 0 ? e.y : u.y)) / 2, o: u.o, t: e.k === 1 ? 'bld' : u.t, id: e.id });
    this.damage(e, atk, u.t, u.o, false, u.id);
  }
  damage(e: Ent, atk: number, by: UnitType | BuildingType, o: number, ranged: boolean, from: number, mult = 1) {
    if (e.dead || e.o < 0) return;
    const def = Object.hasOwn(UNITS, by) ? UNITS[by as UnitType] : null, tp = this.players[e.o]!;
    const cls = e.k === 0 ? UNITS[e.t].cls : 'bld';
    let bonus = def?.bonus?.[cls] ?? 0;
    if (cls === 'bld' && def) bonus += this.mod(this.players[o]!, 'bonusBld');
    const arm = e.k === 0 ? (ranged ? tp.stat[e.t].pierce : tp.stat[e.t].armor) : by === 'catapult' ? 0 : ranged ? BUILDINGS[e.t].pierce : BUILDINGS[e.t].armor;
    const dmg = Math.max(1, Math.round((atk * (100 + bonus) * mult) / 100 - arm));
    e.hp -= dmg;
    if (this.tick - e.hurt > 50) this.events.push({ e: 'alarm', x: e.x, y: e.y, o: e.o, t: e.t, id: e.id });
    e.hurt = this.tick;
    tp.attacked = this.tick; tp.ax = e.x; tp.ay = e.y;
    if (e.hp <= 0) { if (e.k === 0) this.killUnit(e, o); else this.killBuilding(e, o); return; }
    // hit units answer back
    if (e.k === 0 && e.t !== 'worker' && e.t !== 'ram' && (e.st === S.Idle || (e.st === S.Attack && this.ents.get(e.tg)?.k === 1))) {
      const a = this.ents.get(from);
      if (a && a.k === 0 && this.enemy(e.o, a.o)) { if (e.st === S.Idle) { e.hx = e.x; e.hy = e.y; e.tx = -1; e.am = false; } e.st = S.Attack; e.tg = a.id; e.wd = 0; this.halt(e); }
    }
  }
  killUnit(u: Unit, by: number) {
    if (u.dead) return;
    u.dead = true; this.ents.delete(u.id); this.halt(u);
    const p = this.players[u.o]!;
    p.score.lost++;
    if (by >= 0) {
      const k = this.players[by]!; k.score.kills++;
      const l = this.mod(k, 'loot'); if (l) this.gain(k, 2, l);
      if (u.t === 'bearer') { this.gain(k, 2, AURA.bounty); this.events.push({ e: 'bearer', x: u.x, y: u.y, o: u.o, id: by, n: AURA.bounty }); }
    }
    this.events.push({ e: 'die', x: u.x, y: u.y, o: u.o, t: u.t, id: u.id, n: u.dir });
  }
  killBuilding(b: Building, by: number) {
    if (b.dead) return;
    const p = this.players[b.o]!;
    for (const q of b.q) this.refund(p, this.qCost(p, q));
    b.q.length = 0;
    this.removeBuilding(b);
    if (by >= 0) this.players[by]!.score.razed++;
    this.events.push({ e: 'raze', x: b.x + b.w / 2, y: b.y + b.w / 2, o: b.o, t: b.t, n: b.w, id: b.id });
  }
  private updShots() {
    let w = 0;
    for (const s of this.shots) {
      if (this.tick < s.t1) { this.shots[w++] = s; continue; }
      if (s.kind === 1) { const e = this.ents.get(s.tg); if (e) { this.damage(e, s.dmg, s.by, s.o, true, s.from); this.events.push({ e: 'thud', x: s.tx, y: s.ty, o: s.o }); } continue; }
      this.events.push({ e: 'boom', x: s.tx, y: s.ty, o: s.o, t: s.by });
      const team = this.players[s.o]!.team, hit: [Unit, number][] = [];
      this.near(s.tx, s.ty, s.splash + 0.4, (u, d2) => { if (this.players[u.o]!.team !== team) hit.push([u, d2 < 0.5 ? 1 : 0.55]); });
      for (const [u, m] of hit) this.damage(u, s.dmg, s.by, s.o, true, s.from, m);
      const i = Math.floor(s.ty) * this.n + Math.floor(s.tx), b = this.ents.get(this.bld[i] ?? 0);
      if (b && b.o >= 0 && this.players[b.o]!.team !== team) this.damage(b, s.dmg, s.by, s.o, true, s.from);
    }
    this.shots.length = w;
  }

  // -------------------------------------------------------------- work
  private updGather(u: Unit, p: Player) {
    if (u.rt === -2) { // farm
      const b = this.ents.get(u.tg);
      if (!b || b.k !== 1 || b.t !== 'farm' || !b.done) { const f = this.freeFarm(u); if (f) this.orderFarm(u, f); else { u.rt = -1; this.idle(u); } return; }
      if (b.wk !== u.id && this.farmTaken(b)) { const f = this.freeFarm(u); if (f) this.orderFarm(u, f); else { u.rt = -1; this.idle(u); } return; }
      b.wk = u.id;
      if (!this.follow(u)) return;
      if (u.x < b.x || u.x > b.x + 3 || u.y < b.y || u.y > b.y + 3) { this.goPoint(u, b.x + 1.5, b.y + 1.5); return; }
      u.act = 2;
      if ((this.tick + u.id) % 70 === 0) this.goPoint(u, b.x + 0.5 + this.rng.next() * 2, b.y + 0.5 + this.rng.next() * 2);
      this.harvest(u, p, (GATHER.farm * (100 + this.mod(p, 'gFarm'))) / 100, -1);
      return;
    }
    const i = u.rt;
    if (this.map.resType[i] !== u.rk) {
      if (u.ca >= this.carryCap(p) * 0.5) { this.goHome(u); return; }
      const f = this.findNode(u.x, u.y, u.rk, 12);
      if (f >= 0) { this.orderGather(u, f); return; }
      if (u.rk === 1) { const fm = this.freeFarm(u); if (fm) { this.orderFarm(u, fm); return; } }
      if (u.ca >= 1) { this.goHome(u); return; }
      this.idle(u); return;
    }
    if (!this.follow(u)) return;
    const tx = (i % this.n) + 0.5, ty = Math.floor(i / this.n) + 0.5, dx = tx - u.x, dy = ty - u.y;
    if (Math.abs(dx) > 1.75 || Math.abs(dy) > 1.75) {
      // could not get next to it: try another one
      const f = this.findNode(u.x, u.y, u.rk, 10);
      if (f >= 0 && f !== i && u.stuck < 30) { this.orderGather(u, f); u.stuck = 9; } else this.idle(u);
      return;
    }
    u.dir = dir8(dx, dy); u.act = 2;
    const g = u.rk === 1 ? (GATHER.food * (100 + this.mod(p, 'gFood'))) / 100 : u.rk === 2 ? (GATHER.wood * (100 + this.mod(p, 'gWood'))) / 100 : u.rk === 3 ? (GATHER.gold * (100 + this.mod(p, 'gGold'))) / 100 : (GATHER.stone * (100 + this.mod(p, 'gStone'))) / 100;
    this.harvest(u, p, g, i);
  }
  carryCap(p: Player): number { return CARRY + this.mod(p, 'carry'); }
  private harvest(u: Unit, p: Player, perSec: number, node: number) {
    const a = Math.floor(u.ca);
    u.ca += perSec / TPS;
    if (Math.floor(u.ca) > a && node >= 0) {
      if (--this.map.resAmt[node]! <= 0) this.clearNode(node, u.o);
      if (u.rk === R_TREE && Math.floor(u.ca) % 2 === 0) this.events.push({ e: 'chop', x: u.x, y: u.y, o: u.o, n: node });
      else if (u.rk > R_TREE && Math.floor(u.ca) % 2 === 0) this.events.push({ e: 'mine', x: u.x, y: u.y, o: u.o, n: node });
    }
    if (u.ca >= this.carryCap(p)) this.goHome(u);
  }
  private clearNode(i: number, o: number) {
    const tree = this.map.resType[i] === R_TREE;
    this.map.resType[i] = 0; this.map.resAmt[i] = 0;
    if (!this.bld[i]) this.block[i] = 0;
    this.cleared.push(i);
    this.events.push({ e: tree ? 'timber' : 'mined', x: (i % this.n) + 0.5, y: Math.floor(i / this.n) + 0.5, o, n: i });
  }
  private goHome(u: Unit) {
    const b = this.nearestDrop(u, u.ck);
    if (!b) { this.idle(u); return; }
    u.st = S.Return; const farm = u.rt === -2 ? u.tg : 0;
    u.gdFarm = farm; u.tg = b.id; this.goEnt(u, b, 1);
  }
  private updReturn(u: Unit, p: Player) {
    const b = this.ents.get(u.tg);
    if (!b || b.k !== 1) { this.goHome(u); return; }
    if (!this.follow(u)) return;
    if (this.distB(u.x, u.y, b) > 1.3) { if (u.stuck < 40) { const s = u.stuck; this.goEnt(u, b, 1); u.stuck = s + 6; } else this.idle(u); return; }
    const amt = p.ai ? Math.floor((u.ca * LV[p.ai].gather) / 100) : Math.floor(u.ca); // easier opponents bring home less
    if (amt > 0) { this.gain(p, u.ck, amt); this.events.push({ e: 'drop', x: u.x, y: u.y, o: u.o, t: String(u.ck), n: amt }); }
    u.ca = 0;
    if (u.q.length && this.nextOrder(u)) return;
    if (u.rt === -2) { const f = this.ents.get(u.gdFarm ?? 0); if (f && f.k === 1 && f.t === 'farm') this.orderFarm(u, f); else { const g = this.freeFarm(u); if (g) this.orderFarm(u, g); else this.idle(u); } return; }
    if (u.rt >= 0) {
      if (this.map.resType[u.rt] === u.rk) { this.orderGather(u, u.rt); return; }
      const f = this.findNode((u.rt % this.n) + 0.5, Math.floor(u.rt / this.n) + 0.5, u.rk, 12);
      if (f >= 0) { this.orderGather(u, f); return; }
      if (u.rk === 1) { const fm = this.freeFarm(u); if (fm) { this.orderFarm(u, fm); return; } }
    }
    this.idle(u);
  }
  private updBuild(u: Unit, p: Player) {
    const b = this.ents.get(u.tg);
    if (!b || b.k !== 1 || b.o !== u.o || (b.done && b.hp >= b.mhp)) { this.afterBuild(u, b && b.k === 1 ? b : null); return; }
    if (!this.follow(u)) return;
    if (this.distB(u.x, u.y, b) > 1.4) { if (u.stuck < 30) { const s = u.stuck; this.goEnt(u, b, 1); u.stuck = s + 8; } else this.idle(u); return; }
    u.act = 2; u.dir = dir8(b.x + b.w / 2 - u.x, b.y + b.w / 2 - u.y);
    const def = BUILDINGS[b.t];
    if ((this.tick + u.id) % 9 === 0) this.events.push({ e: 'hammer', x: u.x, y: u.y, o: u.o });
    if (!b.done) {
      // the first builder gives full speed, every further one half
      const add = ((b.builders === 0 ? 1 : 0.55) * (100 + this.mod(p, 'build'))) / 100;
      b.builders++;
      const total = def.time * TPS;
      b.prog += add; b.hp = Math.min(b.mhp, b.hp + (b.mhp * 0.9 * add) / total);
      if (b.prog >= total) { b.done = true; b.hp = Math.max(Math.round(b.hp), Math.round(b.mhp * 0.6)); if (b.hp > b.mhp - 12) b.hp = b.mhp; this.events.push({ e: 'built', x: b.x + b.w / 2, y: b.y + b.w / 2, o: b.o, t: b.t, id: b.id }); this.afterBuild(u, b); }
    } else b.hp = Math.min(b.mhp, b.hp + (b.mhp * 0.45) / (def.time * TPS));
  }
  private afterBuild(u: Unit, b: Building | null) {
    if (u.q.length && this.nextOrder(u)) return;
    if (b) {
      if (b.t === 'farm') { this.orderFarm(u, b); if (u.st === S.Gather) return; }
      for (const o of this.buildings) if (o.o === u.o && !o.done && this.distB(u.x, u.y, o) < 9) { this.orderBuild(u, o); return; }
      const cx = b.x + b.w / 2, cy = b.y + b.w / 2;
      if (b.t === 'store') { let bi = -1, bd = 1e9; for (const k of [2, 3, 4]) { const f = this.findNode(cx, cy, k, 8); if (f >= 0) { const d = Math.abs((f % this.n) - cx) + Math.abs(Math.floor(f / this.n) - cy); if (d < bd) { bd = d; bi = f; } } } if (bi >= 0) { this.orderGather(u, bi); return; } }
      if (b.t === 'mill') { const f = this.findNode(cx, cy, 1, 9); if (f >= 0) { this.orderGather(u, f); return; } }
    }
    if (u.rt >= 0 && u.rk) { const f = this.findNode((u.rt % this.n) + 0.5, Math.floor(u.rt / this.n) + 0.5, u.rk, 10); if (f >= 0) { this.orderGather(u, f); return; } }
    const f = this.findNode(u.x, u.y, R_TREE, 9);
    if (f >= 0) { this.orderGather(u, f); return; }
    this.idle(u);
  }

  // -------------------------------------------------------------- buildings
  private updBuilding(b: Building) {
    b.builders = 0;
    if (b.o < 0) { if (b.t === 'beacon' && this.tick % 5 === 0) this.updBeacon(b); return; }
    if (!b.done) return;
    const p = this.players[b.o]!, d = BUILDINGS[b.t];
    if (d.atk) {
      if (b.cd > 0) b.cd--;
      else if ((this.tick + b.id) % 3 === 0) {
        const cx = b.x + b.w / 2, cy = b.y + b.w / 2, rng = d.range! + b.w / 2 + this.mod(p, 'range');
        let best: Unit | null = null, bs = 1e9;
        this.near(cx, cy, rng, (u, d2) => { if (this.enemy(b.o, u.o)) { const s = d2 + (u.t === 'ram' ? 60 : 0) + (u.t === 'worker' ? 12 : 0); if (s < bs) { bs = s; best = u; } } });
        if (best) {
          const u = best as Unit, D = Math.sqrt((u.x - cx) * (u.x - cx) + (u.y - cy) * (u.y - cy));
          b.cd = d.rate!;
          this.shots.push({ x: cx, y: cy - 0.4, tx: u.x, ty: u.y, tg: u.id, t0: this.tick, t1: this.tick + Math.max(2, Math.round(D / 1.3)), dmg: d.atk + this.mod(p, 'bldAtk') + (p.age > 2 ? 1 : 0), from: b.id, o: b.o, kind: 1, by: b.t, splash: 0 });
          this.events.push({ e: 'arrow', x: cx, y: cy, o: b.o });
        }
      }
    }
    const q = b.q[0];
    if (!q) return;
    if (q.k === 'u') {
      if (b.qt === 0) {
        if (p.pop + UNITS[q.id].pop > p.cap) { if (this.tick % 100 === b.id % 100) this.events.push({ e: 'housed', x: b.x, y: b.y, o: b.o }); return; }
        p.pop += UNITS[q.id].pop;
      }
      if (++b.qt < p.stat[q.id].time) return;
      b.q.shift(); b.qt = 0;
      const cx = b.x + b.w / 2, cy = b.y + b.w / 2, dx = b.rx - cx, dy = b.ry - cy, m = Math.max(Math.abs(dx), Math.abs(dy)) || 1, k = (b.w / 2 + 0.45) / m;
      const u = this.spawnAt(p, q.id, cx + dx * k, cy + dy * k);
      u.dir = dir8(dx, dy); p.score.trained++;
      this.events.push({ e: 'trained', x: u.x, y: u.y, o: b.o, t: q.id, id: u.id });
      if (u.t === 'worker' && b.rt >= 0) {
        if (!this.map.resType[b.rt]) { const f = this.findNode((b.rt % this.n) + 0.5, Math.floor(b.rt / this.n) + 0.5, 2, 10); if (f >= 0) this.orderGather(u, f); else this.orderMove(u, b.rx, b.ry, false); } else this.orderGather(u, b.rt);
      } else {
        const tb = this.ents.get(this.bld[Math.floor(b.ry) * this.n + Math.floor(b.rx)] ?? 0);
        if (tb && tb.k === 1 && u.t === 'worker' && tb.o === u.o && (tb.t === 'farm' || !tb.done)) this.orderTarget(u, tb);
        else this.orderMove(u, b.rx + ((u.id % 5) - 2) * 0.35, b.ry + ((u.id % 3) - 1) * 0.4, u.t !== 'worker');
      }
    } else if (q.k === 't') {
      if (++b.qt < TECHS[q.id].time * TPS) return;
      b.q.shift(); b.qt = 0; p.techs.push(q.id); this.addMods(p, TECHS[q.id].mods);
      this.events.push({ e: 'tech', x: b.x + b.w / 2, y: b.y + b.w / 2, o: b.o, t: q.id });
    } else {
      if (++b.qt < AGE_UP[q.id]!.time * TPS) return;
      b.q.shift(); b.qt = 0; p.age = q.id; this.offerDecrees(p, q.id - 1);
      this.events.push({ e: 'age', x: b.x + b.w / 2, y: b.y + b.w / 2, o: b.o, n: q.id });
    }
  }
  private updBeacon(b: Building) {
    const cnt: number[] = this.players.map(() => 0);
    this.near(b.x + 1, b.y + 1, BEACON.radius, (u) => { if (u.t !== 'worker') cnt[u.o]!++; });
    let team = -1, contested = false, lead = -1;
    cnt.forEach((c, i) => { if (!c) return; const t = this.players[i]!.team; if (team < 0) team = t; else if (team !== t) contested = true; if (lead < 0 || c > cnt[lead]!) lead = i; });
    const own = b.wk - 1; // owner seat, stored as seat + 1
    if (contested || team < 0) { if (team < 0 && b.cap > 0) b.cap = Math.max(0, b.cap - 3); return; }
    if (own >= 0 && this.players[own]!.team === team) { b.cap = Math.max(0, b.cap - 5); return; }
    if (b.capBy !== team) { b.cap = Math.max(0, b.cap - 10); if (b.cap === 0) b.capBy = team; return; }
    b.cap += 5;
    if (b.cap >= BEACON.captureTicks) { b.cap = 0; b.wk = lead + 1; this.players[lead]!.score.beacons++; this.events.push({ e: 'beacon', x: b.x + 1, y: b.y + 1, o: lead, id: b.id }); }
  }

  // -------------------------------------------------------------- once a second
  private second() {
    const t = this.tick;
    if (t % MARKET.drift === 0) for (const r of [0, 1, 3]) this.price[r] = this.price[r]! + Math.sign(MARKET.base[r]! - this.price[r]!);
    for (const p of this.players) {
      if (!p.alive) continue;
      p.acc[0] += this.mod(p, 'trickleFood'); p.acc[1] += this.mod(p, 'trickleWood'); p.acc[2] += this.mod(p, 'trickleGold'); p.acc[3] += this.mod(p, 'trickleStone');
    }
    let one = -2;
    for (const b of this.buildings) if (b.t === 'beacon') {
      if (b.wk) { const p = this.players[b.wk - 1]!; if (p.alive) p.acc[2] += BEACON.gold * 10; else b.wk = 0; }
      const tm = b.wk ? this.players[b.wk - 1]!.team : -1;
      one = one === -2 ? tm : one === tm ? tm : -1;
    }
    for (const p of this.players) for (let r = 0; r < 4; r++) if (p.acc[r]! >= 100) { const g = Math.floor(p.acc[r]! / 100); p.acc[r]! -= g * 100; this.gain(p, r as Res, g); }
    if (one >= 0) { if (this.holdTeam !== one) { this.holdTeam = one; this.holdTicks = 0; this.events.push({ e: 'hold', x: 0, y: 0, o: this.players.findIndex((p) => p.team === one) }); } this.holdTicks += 10; if (this.holdTicks >= BEACON.winSeconds * TPS) this.win(one); }
    else { if (this.holdTeam >= 0) this.events.push({ e: 'unhold', x: 0, y: 0, o: -1 }); this.holdTeam = -1; this.holdTicks = 0; }
    // healing
    for (const u of this.units) { const r = this.mod(this.players[u.o]!, 'regen'); if (r && u.hp < u.mhp && t - u.hurt > 60) u.hp = Math.min(u.mhp, u.hp + r / 10); }
    // chests
    if (this.chests.length) this.chests = this.chests.filter((c) => {
      let by: Unit | null = null;
      this.near(c.x, c.y, 1.1, (u) => { if (!by || u.id < by.id) by = u; });
      if (!by) return true;
      const p = this.players[(by as Unit).o]!, g = this.rng.pick(CHEST_GOLD);
      for (let r = 0; r < 4; r++) if (g[r]) this.gain(p, r as Res, g[r]!);
      this.events.push({ e: 'chest', x: c.x, y: c.y, o: p.id, id: c.id, t: g.join(',') });
      return false;
    });
    // income over the last 10 seconds
    if (t % 100 === 0) for (const p of this.players) { p.rate = [p.gained[0] * 6, p.gained[1] * 6, p.gained[2] * 6, p.gained[3] * 6]; p.gained = [0, 0, 0, 0]; }
    if (t % 200 === 0) for (const p of this.players) p.curve.push(this.power(p));
    // defeat and victory
    for (const p of this.players) if (p.alive && !this.buildings.some((b) => b.o === p.id && !b.dead && (b.t === 'hall' || b.t === 'castle') && b.done)) this.defeat(p);
    let left = -1, many = false;
    for (const p of this.players) if (p.alive) { if (left < 0) left = p.team; else if (left !== p.team) many = true; }
    if (!many && left >= 0 && new Set(this.players.map((p) => p.team)).size > 1) this.win(left);
  }
  power(p: Player): number {
    let s = p.age * 40 + p.techs.length * 15;
    for (const u of this.units) if (u.o === p.id) { const c = UNITS[u.t].cost; s += (c[0] + c[1] + c[2] * 1.3) / 10; }
    for (const b of this.buildings) if (b.o === p.id && b.done) { const c = BUILDINGS[b.t].cost; s += (c[1] + c[3]) / 14; }
    return Math.round(s);
  }
  private win(team: number) { if (this.over >= 0) return; this.over = team; this.events.push({ e: 'over', x: 0, y: 0, o: -1, n: team }); }
  private defeat(p: Player) {
    if (!p.alive) return;
    p.alive = false;
    this.events.push({ e: 'defeat', x: p.ax, y: p.ay, o: p.id });
    for (const u of this.units) if (u.o === p.id && !u.dead) { u.dead = true; this.ents.delete(u.id); this.halt(u); this.events.push({ e: 'die', x: u.x, y: u.y, o: u.o, t: u.t, id: u.id, n: u.dir }); }
    for (const b of this.buildings) if (b.o === p.id && !b.dead) this.killBuilding(b, -1);
  }

  // -------------------------------------------------------------- crowds
  private separate() {
    const { units, gw, head, nextU } = this;
    this.hash();
    for (let i = 0; i < units.length; i++) {
      const a = units[i]!;
      if (a.dead) continue;
      const ra = UNITS[a.t].radius, wa = this.push(a);
      const cx = Math.floor(a.x / CELL), cy = Math.floor(a.y / CELL);
      const x0 = a.x - cx * CELL < 1.2 ? cx - 1 : cx, x1 = a.x - cx * CELL > CELL - 1.2 ? cx + 1 : cx, y0 = a.y - cy * CELL < 1.2 ? cy - 1 : cy, y1 = a.y - cy * CELL > CELL - 1.2 ? cy + 1 : cy;
      for (let gy = Math.max(0, y0); gy <= Math.min(gw - 1, y1); gy++) for (let gx = Math.max(0, x0); gx <= Math.min(gw - 1, x1); gx++) for (let j = head[gy * gw + gx]!; j >= 0; j = nextU[j]!) {
        if (j <= i) continue;
        const b = units[j]!;
        if (b.dead) continue;
        let r = ra + UNITS[b.t].radius;
        const dx = b.x - a.x, dy = b.y - a.y;
        if (Math.abs(dx) >= r || Math.abs(dy) >= r) continue;
        if (a.t === 'worker' && b.t === 'worker') r *= a.act === 1 || b.act === 1 ? 0.35 : 0.8;
        else if (a.act === 1 && b.act === 1 && a.o === b.o) r *= 0.85;
        const d2 = dx * dx + dy * dy;
        if (d2 >= r * r) continue;
        const wb = this.push(b), tot = wa + wb;
        if (tot <= 0) continue;
        let d = Math.sqrt(d2), nx: number, ny: number;
        if (d < 0.01) { nx = (a.id * 7 + b.id) % 3 === 0 ? 0.7 : -0.7; ny = (a.id + b.id) % 2 ? 0.7 : -0.7; d = 0; } else { nx = dx / d; ny = dy / d; }
        const o = (r - d) * 0.5;
        this.nudge(a, (-nx * o * wa) / tot, (-ny * o * wa) / tot);
        this.nudge(b, (nx * o * wb) / tot, (ny * o * wb) / tot);
      }
    }
  }
  private push(u: Unit): number { return u.act === 2 ? 0 : u.act === 3 ? 0.12 : u.act === 1 ? 0.7 : 1; }
  private nudge(u: Unit, dx: number, dy: number) { if (this.open(u, u.x + dx, u.y + dy)) { u.x += dx; u.y += dy; } }

  /** Fingerprint of the state: clients compare it to detect a desync. */
  checksum(): number {
    let h = this.tick | 0;
    const mix = (v: number) => { h = Math.imul(h ^ (v | 0), 0x5bd1e995); h ^= h >>> 15; };
    for (const u of this.units) { mix(u.id); mix(Math.floor(u.x * 4096)); mix(Math.floor(u.y * 4096)); mix(Math.floor(u.hp * 16)); mix(u.st); }
    for (const b of this.buildings) { mix(b.id); mix(Math.floor(b.hp * 16)); mix(b.qt); }
    for (const p of this.players) { mix(p.res[0]); mix(p.res[1]); mix(p.res[2]); mix(p.res[3]); }
    for (const q of this.price) mix(q);
    mix(this.rng.s);
    return h >>> 0;
  }
}
