import { describe, expect, it } from 'vitest';
import { Sim, S, type Seat } from '../src/sim/sim.ts';
import { FACTION_IDS } from '../src/sim/data.ts';

const seats = (n: number, ai: 0 | 1 | 2 | 3, teams = n): Seat[] => Array.from({ length: n }, (_, i) => ({ name: `P${i}`, team: i % teams, faction: FACTION_IDS[i % 6]!, ai, color: i }));

describe('simulation', () => {
  it('is deterministic: two runs of the same match agree tick for tick', () => {
    const a = new Sim({ seed: 42, seats: seats(4, 3, 2) }), b = new Sim({ seed: 42, seats: seats(4, 3, 2) });
    for (let i = 0; i < 2500; i++) { a.step(); b.step(); if (i % 100 === 0) expect(a.checksum()).toBe(b.checksum()); }
    expect(a.checksum()).toBe(b.checksum());
  });
  it('every seat can walk to every other seat on many maps', () => {
    for (let seed = 1; seed <= 25; seed++) for (const n of [2, 6]) {
      const s = new Sim({ seed, seats: seats(n, 0) });
      const seen = new Uint8Array(s.n * s.n), w = s.units.filter((u) => u.t === 'worker');
      const st = [Math.floor(w[0]!.y) * s.n + Math.floor(w[0]!.x)]; seen[st[0]!] = 1;
      while (st.length) { const i = st.pop()!; for (const d of [1, -1, s.n, -s.n]) { const j = i + d; if (j < 0 || j >= seen.length || seen[j] || s.block[j]) continue; seen[j] = 1; st.push(j); } }
      for (const u of w) expect(seen[Math.floor(u.y) * s.n + Math.floor(u.x)], `seed ${seed} seats ${n} unit ${u.id}`).toBe(1);
    }
  });
  it('workers gather, carry home and start again', () => {
    const s = new Sim({ seed: 7, seats: seats(2, 0) }), w = s.units.filter((u) => u.o === 0 && u.t === 'worker');
    const f = s.findNode(w[0]!.x, w[0]!.y, 2, 20), before = s.players[0]!.res[1];
    s.step([{ p: 0, c: { k: 'gt', u: w.map((u) => u.id), i: f } }]);
    for (let i = 0; i < 600; i++) s.step();
    expect(s.players[0]!.res[1]).toBeGreaterThan(before + 60);
    expect(w.every((u) => u.st === S.Gather || u.st === S.Return)).toBe(true);
  });
  it('builds a house, trains a worker into it, and refuses what it cannot pay', () => {
    const s = new Sim({ seed: 9, seats: seats(2, 0) }), p = s.players[0]!, w = s.units.filter((u) => u.o === 0 && u.t === 'worker'), hall = s.buildings.find((b) => b.o === 0)!;
    let spot = { x: 0, y: 0 };
    for (let d = 5; d < 12 && !s.canPlace('house', hall.x + d, hall.y); d++) spot.x = d;
    spot = { x: hall.x + spot.x + 1, y: hall.y };
    if (!s.canPlace('house', spot.x, spot.y)) spot = { x: hall.x + 5, y: hall.y };
    s.step([{ p: 0, c: { k: 'bd', u: w.map((u) => u.id), b: 'house', x: spot.x, y: spot.y } }, { p: 0, c: { k: 'tr', b: hall.id, t: 'worker', n: 5 } }]);
    expect(p.res[1]).toBe(210); expect(p.res[0]).toBe(0);
    s.step([{ p: 0, c: { k: 'tr', b: hall.id, t: 'worker' } }]);
    expect(hall.q.length).toBe(5);
    for (let i = 0; i < 300; i++) s.step();
    expect(p.cap).toBe(12 + 8 + 5);
    expect(s.units.filter((u) => u.o === 0 && u.t === 'worker').length).toBeGreaterThan(6);
  });
  it('ignores commands for units and buildings of somebody else', () => {
    const s = new Sim({ seed: 3, seats: seats(2, 0) }), foe = s.units.find((u) => u.o === 1)!, hall = s.buildings.find((b) => b.o === 1)!;
    s.step([{ p: 0, c: { k: 'mv', u: [foe.id], x: 10, y: 10 } }, { p: 0, c: { k: 'dl', e: hall.id } }, { p: 0, c: { k: 'tr', b: hall.id, t: 'worker' } }]);
    expect(foe.st).toBe(S.Idle); expect(hall.q.length).toBe(0); expect(s.ents.has(hall.id)).toBe(true);
  });
  it('survives malformed commands', () => {
    const s = new Sim({ seed: 3, seats: seats(2, 0) });
    const bad = [{ k: 'mv' }, { k: 'mv', u: 'x', x: NaN, y: 1 }, { k: 'bd', u: [1], b: '__proto__', x: 1, y: 1 }, { k: 'rs', b: 1, r: 'constructor' }, { k: 'gt', u: [null], i: 1e9 }, { k: 'gv', p: 9, r: 9, n: -5 }, { k: 'zz' }, { k: 'cx', b: -1, i: 5 }, { k: 'rl', b: 5, x: 1, y: 1 }];
    s.step(bad.map((c) => ({ p: 0, c: c as never })));
    for (let i = 0; i < 20; i++) s.step();
    expect(s.over).toBe(-1);
  });
});
