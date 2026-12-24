// One moment of a battle as plain data, so a page that was closed goes on from there instead of
// playing everything again. The map is not kept: the seed makes it, only what people took from it is.
import { BUILDINGS } from './data.ts';
import { T_WATER } from './map.ts';
import { Sim, type Building, type Player, type Shot, type SimConfig, type Unit } from './sim.ts';

/** field names once, then a row of values for every entry */
interface Rows { k: string[]; v: unknown[][] }
export interface Snap {
  tick: number; rng: number; next: number; over: number; hold: [number, number]; price: number[]; chests: Sim['chests']; players: Player[];
  units: Rows; buildings: Rows; shots: Rows; queue: number[]; taken: number[];
}
const rows = (list: object[]): Rows => {
  const k = [...new Set(list.flatMap((o) => Object.keys(o)))];
  return { k, v: list.map((o) => k.map((q) => { const x = (o as Record<string, unknown>)[q]; return x instanceof Int32Array ? [...x] : x; })) };
};
const read = <T>(r: Rows): T[] => r.v.map((v) => { const o: Record<string, unknown> = {}; r.k.forEach((k, i) => { if (v[i] !== undefined && (v[i] !== null || k === 'path')) o[k] = v[i]; }); return o as T; });

/** The result still shares objects with the battle: turn it into text before the next turn. */
export function pack(s: Sim): Snap {
  const taken: number[] = [], { resAmt } = s.map;
  for (let i = 0; i < resAmt.length; i++) if (resAmt[i] !== s.full[i]) taken.push(i, resAmt[i]!);
  return {
    tick: s.tick, rng: s.rng.s, next: s.nextId, over: s.over, hold: [s.holdTeam, s.holdTicks], price: s.price, chests: s.chests, players: s.players,
    units: rows(s.units), buildings: rows(s.buildings), shots: rows(s.shots), queue: s.queue.map((u) => u.id), taken,
  };
}
/** Takes over what it is given. */
export function unpack(cfg: SimConfig, p: Snap): Sim {
  const s = new Sim(cfg), { n, map, block, bld, ents } = s;
  s.tick = p.tick; s.rng.s = p.rng; s.nextId = p.next; s.over = p.over; [s.holdTeam, s.holdTicks] = p.hold; s.price = p.price; s.chests = p.chests; s.players = p.players;
  s.units = read<Unit>(p.units); s.buildings = read<Building>(p.buildings); s.shots = read<Shot>(p.shots);
  for (let i = 0; i < p.taken.length; i += 2) { const k = p.taken[i]!, left = p.taken[i + 1]!; map.resAmt[k] = left; if (left <= 0) map.resType[k] = 0; }
  for (let i = 0; i < n * n; i++) { block[i] = map.terrain[i] === T_WATER || map.resType[i] ? 1 : 0; bld[i] = 0; }
  ents.clear();
  for (const u of s.units) { if (u.path) u.path = Int32Array.from(u.path); ents.set(u.id, u); }
  for (const b of s.buildings) {
    const d = BUILDINGS[b.t]; ents.set(b.id, b);
    for (let y = b.y; y < b.y + b.w; y++) for (let x = b.x; x < b.x + b.w; x++) { bld[y * n + x] = b.id; if (!d.walk) block[y * n + x] = b.t === 'gate' ? 2 + s.players[b.o]!.team : 1; }
  }
  s.queue = p.queue.map((id) => ents.get(id) as Unit);
  return s;
}
