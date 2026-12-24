import { expect, it } from 'vitest';
import { Sim, type Seat } from '../src/sim/sim.ts';
import { FACTION_IDS } from '../src/sim/data.ts';

const seats = (...s: [team: number, ai: 0 | 1 | 2 | 3][]): Seat[] => s.map(([team, ai], i) => ({ name: `P${i}`, team, faction: FACTION_IDS[i % 6]!, ai, color: i }));

it('whoever looks after an absent player builds and defends, but sends no army away and leaves the decrees to him', () => {
  const run = (g?: 1) => {
    const s = new Sim({ seed: 5, seats: seats([0, 0], [1, 0]) }), h = s.buildings.find((b) => b.o === 0)!, x = h.x + 2, y = h.y + 2; s.step([{ p: 0, c: { k: 'sb', l: 2, g } }]); let far = 0;
    while (s.tick < 9600 && s.over < 0) { s.step(); if (s.tick % 50 === 0) for (const u of s.units) if (u.o === 0 && u.t !== 'worker') far = Math.max(far, Math.sqrt((u.x - x) ** 2 + (u.y - y) ** 2)); }
    return { far, age: s.players[0]!.age, open: s.players[0]!.pend.length, men: s.units.filter((u) => u.o === 0).length };
  };
  const guard = run(1), full = run();
  expect(full.far).toBeGreaterThan(45); expect(full.open).toBe(0);
  expect(guard.far).toBeLessThan(30); expect(guard.open).toBeGreaterThan(0); expect(guard.age).toBeGreaterThan(1); expect(guard.men).toBeGreaterThan(30);
});

it('tribes that are all against one player take turns at his gate, and each of them comes', () => {
  const s = new Sim({ seed: 3, seats: seats([0, 0], [1, 2], [1, 2], [1, 2]) }), h = s.buildings.find((b) => b.o === 0)!; s.step([{ p: 0, c: { k: 'sb', l: 3, g: 1 } }]);
  // he is rich enough to beat them off, and the beacons do not end the battle before the last one's turn
  const came = new Set<number>(); let most = 0;
  while (s.tick < 14_000) {
    s.step(); s.holdTicks = 0; if (s.tick % 10) continue; s.players[0]!.res = [2000, 2000, 2000, 2000];
    const near = [0, 0, 0, 0]; for (const u of s.units) if (u.o > 0 && u.t !== 'worker' && (u.x - h.x) ** 2 + (u.y - h.y) ** 2 < 18 ** 2) near[u.o]!++;
    near.forEach((n, i) => { if (n >= 4) came.add(i); }); most = Math.max(most, near.filter((n) => n >= 4).length);
  }
  expect(most).toBe(1); expect(came.size).toBe(3);
});
