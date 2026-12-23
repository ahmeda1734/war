// Fairness bench. Computer players of equal strength meet many times; anything far from 50% is unfair.
//   node test/balance.ts factions|styles|decrees|techs|seats <rounds> [shard] [shards]
//   node test/balance.ts units            equal money, unit against unit
// Bundle first: npx esbuild test/balance.ts --bundle --platform=node --format=esm --outfile=/tmp/b.mjs
import { Sim, type Seat } from '../src/sim/sim.ts';
import { DECREES, DECREE_IDS, FACTION_IDS, TECHS, TECH_IDS, UNITS, type FactionId, type UnitType } from '../src/sim/data.ts';
const [mode = 'factions', roundsS = '4', shardS = '0', shardsS = '1'] = process.argv.slice(2), rounds = +roundsS, shard = +shardS, shards = +shardsS;

// TUNE='{"sword":{"atk":8}}' tries other numbers without touching data.ts
for (const [k, v] of Object.entries(JSON.parse(process.env.TUNE ?? '{}') as Record<string, object>)) Object.assign(UNITS[k as UnitType], v);

interface Side { faction?: FactionId; taste?: number; setup?: (s: Sim, id: number) => void; /** given once the player reaches this age */ at?: number }
function duel(a: Side, b: Side, seed: number, lvl: 1 | 2 | 3 = 3) {
  const seats: Seat[] = [a, b].map((q, i) => ({ name: `P${i}`, team: i, faction: q.faction ?? 'palm', ai: lvl, color: i }));
  const s = new Sim({ seed, seats });
  [a, b].forEach((q, i) => { if (q.taste !== undefined) s.players[i]!.brain!.taste = q.taste; if (!q.at) q.setup?.(s, i); });
  const wait = [a, b].map((q, i) => ({ q, i })).filter(({ q }) => q.at);
  while (s.over < 0 && s.tick < 600 * 40) { s.step(); if (wait.length && s.tick % 10 === 0) for (const w of [...wait]) if (s.players[w.i]!.age >= w.q.at!) { w.q.setup?.(s, w.i); wait.splice(wait.indexOf(w), 1); } }
  const loser = s.players.find((p) => p.team !== s.over);
  return { win: s.over === 0 ? 1 : s.over === 1 ? 0 : 0.5, min: s.tick / 600, beacon: s.over >= 0 && !!loser?.alive };
}
const out = (o: object) => console.log(JSON.stringify(o));
let job = 0; const mine = () => job++ % shards === shard;
const both = (ka: string, a: Side, kb: string, b: Side, seed: number) => { for (const flip of [0, 1]) if (mine()) { const r = flip ? duel(b, a, seed) : duel(a, b, seed); out({ m: mode, a: ka, b: kb, w: flip ? 1 - r.win : r.win, first: r.win, min: +r.min.toFixed(1), beacon: r.beacon }); } };

if (mode === 'factions') for (let r = 0; r < rounds; r++) FACTION_IDS.forEach((f, i) => FACTION_IDS.slice(i + 1).forEach((g, j) => both(f, { faction: f }, g, { faction: g }, 5000 + r * 97 + i * 11 + j)));
if (mode === 'styles') for (let r = 0; r < rounds; r++) for (const [x, y] of [[0, 1], [0, 2], [1, 2]] as const) both(`t${x}`, { taste: x }, `t${y}`, { taste: y }, 9000 + r * 31 + x * 3 + y);
if (mode === 'decrees') for (let r = 0; r < rounds; r++) for (const d of DECREE_IDS) both(d, { taste: r % 3, at: DECREES[d].tier + 1, setup: (s, i) => { const p = s.players[i]!, q = DECREES[d]; s.addMods(p, q.mods); if (q.gift) for (let k = 0; k < 4; k++) p.res[k]! += q.gift[k]!; } }, '-', { taste: r % 3 }, 12000 + r * 53);
if (mode === 'techs') for (let r = 0; r < rounds; r++) for (const t of TECH_IDS) both(t, { taste: r % 3, at: Math.max(1, TECHS[t].age), setup: (s, i) => s.addMods(s.players[i]!, TECHS[t].mods) }, '-', { taste: r % 3 }, 15000 + r * 59);
if (mode === 'seats') for (let r = 0; r < rounds; r++) for (const turn of [0, 1]) if (mine()) { // same people: does the order in the list, or the place on the map, decide?
  const s = new Sim({ seed: 21000 + r * 7, seats: [0, 1].map((i) => ({ name: '', team: turn ? 1 - i : i, faction: 'palm', ai: 3 as const, color: i })) }); s.players.forEach((p) => (p.brain!.taste = r % 3));
  while (s.over < 0 && s.tick < 24000) s.step(); if (s.over < 0) continue; const w = s.players.find((p) => p.team === s.over)!.id; out({ m: mode, a: 'listed first', b: 'listed second', w: w === 0 ? 1 : 0, first: s.over === 0 ? 1 : 0, min: +(s.tick / 600).toFixed(1), beacon: false });
}
if (mode === 'units') {
  const T = (Object.keys(UNITS) as UnitType[]).filter((t) => t !== 'worker' && t !== 'bearer');
  const worth = (t: UnitType) => { const c = UNITS[t].cost; return c[0] + c[1] + c[2] * 1.15 + c[3]; };
  for (const budget of [1200, 3600]) for (const a of T) { const row: string[] = []; for (const b of T) {
    let sum = 0; const N = 4; for (let k = 0; k < N; k++) {
      const s = new Sim({ seed: 70 + k, seats: [0, 1].map((i) => ({ name: '', team: i, faction: 'palm', ai: 0 as const, color: i })) });
      const c = s.n / 2, put = (t: UnitType, o: number, sx: number) => { const n = Math.max(1, Math.round(budget / worth(t))), ids: number[] = []; for (let i = 0; i < n; i++) { const f = s.freeNear(c + sx * (5 + Math.floor(i / 8) * 0.9), c + (i % 8) * 0.9 - 3.5); ids.push(s.spawnAt(s.players[o]!, t, f.x, f.y).id); } return ids; };
      const A = put(a, 0, k % 2 ? 1 : -1), B = put(b, 1, k % 2 ? -1 : 1);
      s.command(0, { k: 'mv', u: A, x: c + (k % 2 ? -5 : 5), y: c, a: 1 }); s.command(1, { k: 'mv', u: B, x: c + (k % 2 ? 5 : -5), y: c, a: 1 });
      const left = (ids: number[]) => ids.reduce((q, id) => { const u = s.ents.get(id); return q + (u && u.k === 0 && !u.dead ? u.hp / u.mhp : 0); }, 0) / ids.length;
      for (let t = 0; t < 900 && left(A) > 0 && left(B) > 0; t++) s.step(); sum += left(A) - left(B);
    } row.push(String(Math.round((sum / N) * 100)).padStart(5)); } out({ budget, a, vs: Object.fromEntries(T.map((t, i) => [t, +row[i]!])) }); }
}
