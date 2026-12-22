// Balance bench: computer players fight and the numbers are printed. node test/arena.ts [games] [seats] [level]
import { Sim, type Seat } from '../src/sim/sim.ts';
import { FACTION_IDS } from '../src/sim/data.ts';
const games = +(process.argv[2] ?? 3), n = +(process.argv[3] ?? 2), lvl = +(process.argv[4] ?? 2) as 1 | 2 | 3;
for (let g = 0; g < games; g++) {
  const seats: Seat[] = Array.from({ length: n }, (_, i) => ({ name: `P${i}`, team: n > 3 ? i % 2 : i, faction: FACTION_IDS[(i + g) % 6]!, ai: lvl, color: i }));
  const s = new Sim({ seed: 1000 + g, seats });
  const ages: string[] = [], t0 = performance.now();
  let worst = 0, maxU = 0;
  while (s.over < 0 && s.tick < 10 * 60 * 45) {
    const a = performance.now(); s.step(); worst = Math.max(worst, performance.now() - a); maxU = Math.max(maxU, s.units.length);
    for (const e of s.events) if (e.e === 'age' && e.o < 2) ages.push(`P${e.o}:${e.n}@${(s.tick / 600).toFixed(1)}`);
  }
  const ms = performance.now() - t0;
  console.log(`game ${g}: winner team ${s.over} (${s.players.filter((p) => p.team === s.over).map((p) => p.faction)}) after ${(s.tick / 600).toFixed(1)} min | ${(ms / s.tick).toFixed(2)} ms/tick, worst ${worst.toFixed(0)} ms, ${maxU} units | ${ages.join(' ')}`);
  console.log('   ', s.players.map((p) => `${p.faction}: k${p.score.kills} l${p.score.lost} r${p.score.razed} g${p.score.gathered} b${p.score.beacons} ${p.techs.length}t`).join(' | '));
}
