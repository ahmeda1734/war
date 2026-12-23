// The player's side of the match: what is selected and what a tap or click means.
import { BUILDINGS, TRAINS, UNITS, type BuildingType, type UnitType } from '../sim/data.ts';
import { S, type Building, type Command, type Ent, type Unit } from '../sim/sim.ts';
import type { Fog } from './fog.ts';
import type { Match } from './match.ts';
import type { Sfx } from './audio.ts';
import { HH, ZH, wx, wy, type Rect } from './iso.ts';
import { wallTiles } from '../sim/sim.ts';

export type Mark = 'move' | 'attack' | 'gather' | 'rally' | 'build';
export class Play {
  sel: number[] = [];
  /** a resource tile being looked at */
  tile = -1;
  placing: { b: BuildingType; x: number; y: number; /** a wall being dragged ends here */ x1?: number; y1?: number } | null = null;
  mode: '' | 'rally' | 'amove' | 'ping' = '';
  /** touch screens: soldiers fight on the way unless switched off */
  aggressive = true;
  groups: number[][] = [];
  changed = true;
  toast: (s: string, kind?: string) => void = () => {};
  mark: (x: number, y: number, k: Mark) => void = () => {};
  ping: (x: number, y: number) => void = () => {};
  constructor(public m: Match, public fog: Fog, public sfx: Sfx) {}

  get sim() { return this.m.sim; }
  get me() { return this.m.me; }
  get player() { return this.sim.players[this.me]; }
  team(): number { return this.player?.team ?? -1; }
  ents(): Ent[] { const o: Ent[] = []; for (const id of this.sel) { const e = this.sim.ent(id); if (e && !e.dead) o.push(e); } return o; }
  units(): Unit[] { return this.ents().filter((e): e is Unit => e.k === 0 && e.o === this.me); }
  building(): Building | null { const e = this.ents(); return e.length && e[0]!.k === 1 ? (e[0] as Building) : null; }
  set(ids: number[], add = false) { this.sel = add ? [...new Set([...this.sel, ...ids])] : ids; this.tile = -1; this.changed = true; this.mode = ''; }
  clear() { this.sel = []; this.tile = -1; this.placing = null; this.mode = ''; this.changed = true; }
  prune() { const k = this.sel.length; if (k) { this.sel = this.sel.filter((id) => { const e = this.sim.ent(id); return e && !e.dead && (e.o === this.me || e.k === 1 || this.fog.sees(e.x, e.y)); }); if (this.sel.length !== k) this.changed = true; } if (this.tile >= 0 && !this.sim.map.resType[this.tile]) { this.tile = -1; this.changed = true; } }
  send(c: Command) { this.m.send(c); }

  /** What is under a point (in tiles). `slack` widens units for fingers, in pixels. */
  pick(x: number, y: number, slack: number): Ent | null {
    const X = wx(x, y), Y = wy(x, y);
    let best: Unit | null = null, bs = 1e9;
    for (const u of this.sim.units) {
      if (u.o !== this.me && !this.fog.sees(u.x, u.y)) continue;
      const cav = UNITS[u.t].cls === 'cav' || UNITS[u.t].cls === 'siege', dx = (X - wx(u.x, u.y)) / (cav ? 1.35 : 1), dy = (Y - wy(u.x, u.y) + (cav ? 30 : 24)) / (cav ? 1.9 : 1.7), r = 15 + slack;
      const d = dx * dx + dy * dy; if (d < r * r && d < bs) { bs = d; best = u; }
    }
    if (best) return best;
    // walls of a building rise above its footprint: look down the picture for the one in front
    const n = this.sim.n; let hit: Building | null = null;
    for (let k = 0; k < 2.6; k += 0.3) {
      const i = Math.floor(x + k), j = Math.floor(y + k); if (i < 0 || j < 0 || i >= n || j >= n) continue;
      const e = this.sim.ent(this.sim.bld[j * n + i]!); if (e && e.k === 1 && k * 2 * HH <= (e.done ? (TALL[e.t] ?? 1.2) : 0.3) * ZH + 2) hit = e;
    }
    return hit;
  }
  node(x: number, y: number, slack = 0): number {
    const n = this.sim.n, m = this.sim.map; let best = -1;
    const at = (a: number, b: number, k: number) => { const i = Math.floor(a), j = Math.floor(b); if (i < 0 || j < 0 || i >= n || j >= n) return; const t = m.resType[j * n + i]!; if (t && this.fog.knows(i, j) && (k < 0.5 || t === 2)) best = j * n + i; };
    for (const k of [1.3, 0.9, 0.45, 0]) { at(x + k, y + k, k); if (best >= 0 && k < 0.5) return best; }
    if (best < 0 && slack) for (const [a, b] of [[0.45, 0], [0, 0.45], [-0.45, 0], [0, -0.45]] as const) { at(x + a, y + b, 0); if (best >= 0) break; }
    return best;
  }

  /** One tap that means the sensible thing (touch). */
  tap(x: number, y: number, dbl: boolean, view: Rect) {
    if (this.useMode(x, y)) return;
    const e = this.pick(x, y, 9), us = this.units();
    if (e && e.o === this.me) {
      if (e.k === 0) { if (dbl) this.sameType(e.t, view); else { this.set([e.id]); this.sfx.play('pick'); } return; }
      if (us.some((u) => u.t === 'worker') && (!e.done || e.hp < e.mhp || e.t === 'farm' || us.some((u) => u.ca >= 1 && BUILDINGS[e.t].drop?.includes(u.ck)))) { this.order(x, y, false, false); return; }
      this.set([e.id]); this.sfx.play('tap'); return;
    }
    if (us.length) { this.order(x, y, false, this.aggressive && !dbl); return; }
    if (e) { this.set([e.id]); this.sfx.play('tap'); return; }
    this.look(x, y);
  }
  private look(x: number, y: number) { const i = this.node(x, y, 1); this.sel = []; this.mode = ''; this.tile = i; this.changed = true; if (i >= 0) this.sfx.play('tap'); }
  /** Left click with a mouse. */
  click(x: number, y: number, dbl: boolean, shift: boolean, view: Rect) {
    if (this.useMode(x, y)) return;
    const e = this.pick(x, y, 1);
    if (e) { if (dbl && e.k === 0 && e.o === this.me) { this.sameType(e.t, view); return; } if (shift && e.k === 0 && e.o === this.me && this.sel.includes(e.id)) { this.set(this.sel.filter((i) => i !== e.id)); return; } this.set([e.id], shift && e.k === 0 && e.o === this.me && this.units().length > 0); this.sfx.play(e.k === 0 ? 'pick' : 'tap'); return; }
    if (!shift) this.look(x, y);
  }
  private useMode(x: number, y: number): boolean {
    if (this.mode === 'rally') { this.rally(x, y); this.mode = ''; this.changed = true; return true; }
    if (this.mode === 'amove') { this.order(x, y, false, true); this.mode = ''; this.changed = true; return true; }
    if (this.mode === 'ping') { this.ping(x, y); this.mode = ''; this.changed = true; return true; }
    return false;
  }
  rally(x: number, y: number) { const b = this.ents().filter((e) => e.k === 1 && e.o === this.me).map((e) => e.id); if (b.length) { const i = this.node(x, y, 1), n = this.sim.n; this.send({ k: 'rl', b, x: i >= 0 ? (i % n) + 0.5 : x, y: i >= 0 ? Math.floor(i / n) + 0.5 : y }); this.mark(x, y, 'rally'); this.sfx.play('flag'); } }
  /** Sends the selection to a point: attack, gather, build, or walk. */
  order(x: number, y: number, queue: boolean, attack: boolean) {
    const us = this.units(), b = this.building();
    if (!us.length) { if (b && b.o === this.me && TRAINS[b.t]) this.rally(x, y); return; }
    const u = us.map((q) => q.id), q = queue ? ({ q: 1 } as const) : {}, e = this.pick(x, y, 6);
    if (e && !(e.k === 1 && e.t === 'beacon') && (this.sim.enemy(this.me, e.o) || (e.k === 1 && e.o === this.me && us.some((w) => w.t === 'worker')))) {
      const foe = this.sim.enemy(this.me, e.o); this.send({ k: 'tg', u, t: e.id, ...q }); this.mark(e.k === 0 ? e.x : e.x + e.w / 2, e.k === 0 ? e.y : e.y + e.w / 2, foe ? 'attack' : 'build'); this.sfx.play(foe ? 'charge' : 'ok'); return;
    }
    const i = us.some((w) => w.t === 'worker') ? this.node(x, y, 1) : -1;
    if (i >= 0) { const n = this.sim.n; this.send({ k: 'gt', u, i, ...q }); this.mark((i % n) + 0.5, Math.floor(i / n) + 0.5, 'gather'); this.sfx.play('ok'); return; }
    const army = us.some((w) => w.t !== 'worker'), a = attack && army ? ({ a: 1 } as const) : {};
    this.send({ k: 'mv', u, x, y, ...a, ...q }); this.mark(x, y, attack && army ? 'attack' : 'move'); this.sfx.play(army ? 'march' : 'ok');
  }

  /** Everything of mine inside a rectangle of the picture (world pixels). */
  box(v: Rect, add: boolean) {
    const a: Unit[] = []; for (const u of this.sim.units) if (u.o === this.me && inside(u.x, u.y, v, 18)) a.push(u);
    const fight = a.filter((u) => u.t !== 'worker'), pick = fight.length ? fight : a;
    if (pick.length) { this.set(pick.map((u) => u.id), add); this.sfx.play('pick'); return; }
    const b = this.sim.buildings.find((q) => q.o === this.me && inside(q.x + q.w / 2, q.y + q.w / 2, v, 10));
    if (b) this.set([b.id]); else if (!add) this.clear();
  }
  sameType(t: UnitType, v: Rect) { this.set(this.sim.units.filter((u) => u.o === this.me && u.t === t && inside(u.x, u.y, v, 0)).map((u) => u.id)); this.sfx.play('pick'); }
  idleWorkers(): Unit[] { return this.sim.units.filter((u) => u.o === this.me && u.t === 'worker' && u.st === S.Idle); }
  army(): Unit[] { return this.sim.units.filter((u) => u.o === this.me && u.t !== 'worker'); }

  /** Sends one worker to a resource: an idle one first, else whoever has the least to lose. */
  assign(r: number) {
    const sim = this.sim, p = this.player; if (!p) return;
    const idle = this.idleWorkers(), pool = idle.length ? idle : sim.units.filter((u) => u.o === this.me && u.t === 'worker' && u.st === S.Gather && u.ck !== r && u.ca < 3);
    if (!pool.length) { this.toast('كل العمال مشغولين'); return; }
    const cnt = this.workers(); pool.sort((a, b) => (idle.length ? 0 : cnt[b.ck]! - cnt[a.ck]!) || a.id - b.id);
    const u = pool[0]!;
    if (r === 0) { const f = sim.buildings.find((b) => b.t === 'farm' && b.o === this.me && b.done && !sim.units.some((w) => w.o === this.me && w.t === 'worker' && w.tg === b.id)); if (f) { this.send({ k: 'tg', u: [u.id], t: f.id }); this.sfx.play('ok'); return; } }
    const homes = sim.buildings.filter((b) => b.o === this.me && b.done && BUILDINGS[b.t].drop?.includes(r as 0)), n = sim.n; let best = -1, bs = 1e9;
    for (let i = 0; i < n * n; i++) { const t = sim.map.resType[i]!; if (!t || [0, 0, 1, 2, 3][t] !== r || !this.fog.seen[i]) continue; const x = i % n, y = Math.floor(i / n); let d = 1e9; for (const h of homes) d = Math.min(d, Math.abs(x - h.x - h.w / 2) + Math.abs(y - h.y - h.w / 2)); d += (Math.abs(x - u.x) + Math.abs(y - u.y)) * 0.15; if (d < bs) { bs = d; best = i; } }
    if (best < 0 || bs > 60) { this.toast(r === 0 ? 'ماكو طعام قريب، ابنِ مزرعة' : 'ما لكينا هذا المورد قريب، اكتشف الخريطة'); return; }
    this.send({ k: 'gt', u: [u.id], i: best }); this.sfx.play('ok');
  }
  workers(): [number, number, number, number] { const c: [number, number, number, number] = [0, 0, 0, 0]; for (const u of this.sim.units) if (u.o === this.me && u.t === 'worker' && (u.st === S.Gather || u.st === S.Return)) c[u.ck]!++; return c; }

  // ------------------------------------------------------------------ building
  isWall(): boolean { const t = this.placing?.b; return t === 'wall' || t === 'fence'; }
  startPlacing(b: BuildingType, x: number, y: number) { const w = BUILDINGS[b].w; this.placing = { b, x: Math.round(x - w / 2), y: Math.round(y - w / 2) }; if (!this.canPlace()) this.nudge(); this.mode = ''; this.changed = true; }
  movePlacing(x: number, y: number) { const p = this.placing; if (!p) return; const w = BUILDINGS[p.b].w; p.x = Math.round(x - w / 2); p.y = Math.round(y - w / 2); p.x1 = p.y1 = undefined; }
  /** Dragging with a wall in hand stretches it. */
  stretch(x: number, y: number) { const p = this.placing, n = this.sim.n; if (!p) return; p.x1 = Math.max(1, Math.min(n - 2, Math.floor(x))); p.y1 = Math.max(1, Math.min(n - 2, Math.floor(y))); }
  tiles(): [number, number][] { const p = this.placing; return p ? wallTiles(p.x, p.y, p.x1 ?? p.x, p.y1 ?? p.y) : []; }
  private nudge() { const p = this.placing!, x0 = p.x, y0 = p.y; for (let r = 1; r < 9; r++) for (let j = r; j >= -r; j--) for (let i = r; i >= -r; i--) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; p.x = x0 + i; p.y = y0 + j; if (this.canPlace()) return; } p.x = x0; p.y = y0; }
  canPlace(): boolean { const p = this.placing; if (!p) return false; const w = BUILDINGS[p.b].w; for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) if (!this.fog.knows(p.x + i, p.y + j)) return false; return this.sim.canPlace(p.b, p.x, p.y, this.me); }
  place(keep = false): boolean {
    const p = this.placing, me = this.player; if (!p || !me) return false;
    const line = this.isWall() ? this.tiles() : null, n = this.sim.n, def = BUILDINGS[p.b];
    if (line ? !line.some(([x, y]) => this.sim.canPlace(p.b, x, y)) : !this.canPlace()) { this.toast('ما يصير تبني هنا'); this.sfx.play('no'); return false; }
    if (!this.sim.can(me, this.sim.bCost(me, p.b))) { this.toast('الموارد ما تكفي'); this.sfx.play('no'); return false; }
    if (def.limit && this.sim.buildings.filter((b) => b.o === this.me && b.t === p.b).length >= def.limit) { this.toast(`أقصى عدد ${def.limit}`); this.sfx.play('no'); return false; }
    let us = this.units().filter((u) => u.t === 'worker');
    if (!us.length) { const cx = p.x + 1, cy = p.y + 1, w = (u: Unit) => (u.st === S.Idle ? -400 : u.st === S.Build ? 200 : 0) + (u.x - cx) ** 2 + (u.y - cy) ** 2; us = this.sim.units.filter((u) => u.o === this.me && u.t === 'worker').sort((a, b) => w(a) - w(b)).slice(0, 1); }
    if (!us.length) { this.toast('ماكو عامل يبني'); return false; }
    const u = us.map((q) => q.id); void n;
    if (line) { const e = line.at(-1)!; this.send({ k: 'wl', u, b: p.b as 'wall', x: p.x, y: p.y, x1: e[0], y1: e[1], q: 1 }); } else this.send({ k: 'bd', u, b: p.b, x: p.x, y: p.y, q: 1 });
    this.sfx.play('place'); this.mark(p.x + def.w / 2, p.y + def.w / 2, 'build');
    if (keep) { if (line) { const e = line.at(-1)!; p.x = e[0]; p.y = e[1]; p.x1 = p.y1 = undefined; } else { p.x += def.w; if (!this.canPlace()) this.nudge(); } } else this.placing = null;
    this.changed = true; return true;
  }
}
/** how high the walls reach, in tiles, for clicking on them */
const TALL: Partial<Record<BuildingType, number>> = { hall: 2.4, castle: 2.3, tower: 2.6, mill: 1.7, farm: 0, house: 1.1, store: 1, barracks: 1.3, range: 1.2, stable: 1.3, smithy: 1.4, market: 1.2, workshop: 1.4, wall: 0.9, fence: 0.7, gate: 1.6, beacon: 1.2 };
const inside = (x: number, y: number, v: Rect, up: number): boolean => { const X = wx(x, y), Y = wy(x, y) - up; return X > v.x0 && X < v.x1 && Y > v.y0 && Y < v.y1; };
