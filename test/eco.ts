import { Sim, S } from '../src/sim/sim.ts';
const lvl = +(process.argv[2] ?? 2) as 1 | 2 | 3, seed = +(process.argv[3] ?? 5);
const s = new Sim({ seed, seats: [{ name: 'a', team: 0, faction: 'palm', ai: lvl, color: 0 }, { name: 'b', team: 1, faction: "palm", ai: 0, color: 1 }] });
const p = s.players[0]!;
while (s.tick < 600 * 14 && s.over < 0) {
  s.step();
  if (s.tick % 600 === 0) {
    const w = s.units.filter((u) => u.o === 0 && u.t === 'worker'), a = s.units.filter((u) => u.o === 0 && u.t !== 'worker');
    const k = [0, 0, 0, 0]; let farm = 0; for (const u of w) if (u.st === S.Gather || u.st === S.Return) { k[u.ck]!++; if (u.rt === -2) farm++; }
    const bl: Record<string, number> = {}; for (const b of s.buildings) if (b.o === 0) bl[b.t + (b.done ? '' : '*')] = (bl[b.t + (b.done ? '' : '*')] ?? 0) + 1;
    console.log(`${s.tick / 600}m age${p.age} res[${p.res.map(Math.floor)}] pop ${p.pop}/${p.cap} W${w.length} ${k}(farm ${farm}) idle ${w.filter((u) => u.st === S.Idle).length} build ${w.filter((u) => u.st === S.Build).length} army ${a.length} rate ${p.rate} ${JSON.stringify(bl)}`);
  }
}
