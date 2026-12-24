import { describe, expect, it } from 'vitest';
import { Sim, type Command, type Seat, type SimConfig } from '../src/sim/sim.ts';
import { pack, unpack } from '../src/sim/snap.ts';
import { FACTION_IDS } from '../src/sim/data.ts';

const seats = (n: number, ai: 0 | 1 | 2 | 3, teams = n): Seat[] => Array.from({ length: n }, (_, i) => ({ name: `P${i}`, team: i % teams, faction: FACTION_IDS[i % 6]!, ai, color: i }));
/** through text, the way a browser keeps it */
const reopen = (cfg: SimConfig, s: Sim): Sim => unpack(cfg, JSON.parse(JSON.stringify(pack(s))));

describe('a battle kept as a picture of one moment', () => {
  it.each([[4, 2, 3000], [3, 3, 7000], [7, 2, 9000]])('goes on exactly like the one that never stopped: %i seats, %i teams, turn %i', (n, teams, at) => {
    const cfg = { seed: 40 + n, seats: seats(n, 3, teams) }, a = new Sim(cfg);
    while (a.tick < at || !a.units.some((u) => u.mv === 1)) a.step(); // a moment when somebody waits for a path
    const b = reopen(cfg, a);
    expect(b.tick).toBe(a.tick);
    expect(b.block).toEqual(a.block); expect(b.bld).toEqual(a.bld); expect(b.map.resType).toEqual(a.map.resType); expect(b.map.resAmt).toEqual(a.map.resAmt);
    for (let i = 0; i < 2000; i++) { a.step(); b.step(); if (i % 50 === 0) expect(b.checksum(), `turn ${a.tick}`).toBe(a.checksum()); }
    expect(b.checksum()).toBe(a.checksum()); expect(b.units).toEqual(a.units); expect(b.players).toEqual(a.players);
  }, 60_000);

  it('keeps the orders a person queued, the flag countdown and the market', () => {
    const cfg = { seed: 11, seats: seats(2, 0) }, a = new Sim(cfg), w = a.units.filter((u) => u.o === 0 && u.t === 'worker').map((u) => u.id), hall = a.buildings.find((b) => b.o === 0)!;
    const go = (c: Command) => a.step([{ p: 0, c }]);
    go({ k: 'mv', u: w, x: hall.x + 9, y: hall.y + 2 }); go({ k: 'mv', u: w, x: hall.x + 2, y: hall.y + 9, q: 1 }); go({ k: 'mv', u: w, x: hall.x - 5, y: hall.y, q: 1 }); go({ k: 'tr', b: hall.id, t: 'worker', n: 3 });
    a.price[1] = 63; a.holdTeam = 1; a.holdTicks = 500;
    for (let i = 0; i < 12; i++) a.step();
    expect(a.units.find((u) => u.id === w[0])!.q.length).toBe(2);
    const b = reopen(cfg, a); expect(b.price[1]).toBe(63); expect(b.holdTicks).toBe(a.holdTicks);
    for (let i = 0; i < 600; i++) { a.step(); b.step(); }
    expect(b.checksum()).toBe(a.checksum()); expect(b.units).toEqual(a.units); expect(b.buildings).toEqual(a.buildings);
    // new things get the numbers they would have had
    expect(b.addBuilding('house', 0, 3, 3, true).id).toBe(a.addBuilding('house', 0, 3, 3, true).id);
  });

  it('is small enough for the browser to keep', () => {
    const cfg = { seed: 5, seats: seats(8, 3, 2) }, s = new Sim(cfg); while (s.tick < 12000 && s.over < 0) s.step();
    expect(s.units.length).toBeGreaterThan(300);
    expect(JSON.stringify(pack(s)).length).toBeLessThan(600_000);
  }, 60_000);
});
