import { describe, expect, it } from 'vitest';
import { Sim, S, type Seat } from '../src/sim/sim.ts';
import { FACTION_IDS, UNITS, UNIT_TYPES, trainsOf } from '../src/sim/data.ts';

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
    const bad = [{ k: 'mv' }, { k: 'mv', u: 'x', x: NaN, y: 1 }, { k: 'bd', u: [1], b: '__proto__', x: 1, y: 1 }, { k: 'rs', b: 1, r: 'constructor' }, { k: 'gt', u: [null], i: 1e9 }, { k: 'gv', p: 9, r: 9, n: -5 }, { k: 'zz' }, { k: 'mk', b: 'x', r: '__proto__', y: {} }, { k: 'mk' }, { k: 'cx', b: -1, i: 5 }, { k: 'rl', b: 5, x: 1, y: 1 }];
    s.step(bad.map((c) => ({ p: 0, c: c as never })));
    for (let i = 0; i < 20; i++) s.step();
    expect(s.over).toBe(-1);
  });
});

describe('market and special soldiers', () => {
  const put = (s: Sim, t: 'market' | 'castle', o: number) => { const h = s.buildings.find((b) => b.o === o && b.t === 'hall')!; for (let r = 0; r < 1600; r++) { const x = h.x - 18 + (r % 40), y = h.y - 18 + Math.floor(r / 40); if (s.canPlace(t, x, y)) return s.addBuilding(t, o, x, y, true); } throw new Error('no room'); };
  it('trades at a moving price that nobody can milk', () => {
    const s = new Sim({ seed: 5, seats: seats(2, 0) }), p = s.players[0]!, m = put(s, 'market', 0); p.res = [500, 500, 100, 500];
    s.step([{ p: 0, c: { k: 'mk', b: m.id, r: 1, y: 0 } }]); expect(p.res).toEqual([500, 400, 175, 500]); expect(s.price[1]).toBeLessThan(100);
    // buying and selling the same thing always loses gold
    const gold = p.res[2]; s.step([{ p: 0, c: { k: 'mk', b: m.id, r: 0, y: 1 } }]); s.step([{ p: 0, c: { k: 'mk', b: m.id, r: 0, y: 0 } }]); expect(p.res[0]).toBe(500); expect(p.res[2]).toBeLessThan(gold);
    const before = [...p.res]; // no gold for gold, no foreign market, no debts
    s.step([{ p: 0, c: { k: 'mk', b: m.id, r: 2, y: 1 } }, { p: 1, c: { k: 'mk', b: m.id, r: 0, y: 0 } }, { p: 0, c: { k: 'mk', b: m.id, r: 3, y: 1 } }]); expect(p.res).toEqual(before);
    for (let i = 0; i < 3000; i++) s.step(); expect(s.price).toEqual([100, 100, 0, 120]);
  });
  it('each people trains its own soldier, and only its own', () => {
    const s = new Sim({ seed: 6, seats: seats(6, 0) });
    FACTION_IDS.forEach((f, o) => {
      const p = s.players[o]!, c = put(s, 'castle', o); p.age = 3; p.res = [900, 900, 900, 900];
      const own = UNIT_TYPES.filter((t) => UNITS[t].people === f); expect(own.length).toBe(1); expect(trainsOf('castle', f)).toContain(own[0]);
      for (const t of UNIT_TYPES) if (UNITS[t].people) s.command(o, { k: 'tr', b: c.id, t }); expect(c.q.length).toBe(1);
    });
    for (let i = 0; i < 260; i++) s.step(); expect(s.units.filter((u) => UNITS[u.t].people).length).toBe(6);
  });
});

describe('walls, gates and bridges', () => {
  /** a clear strip next to the hall of seat 0 */
  const strip = (s: Sim) => { for (let y = 6; y < s.n - 12; y++) for (let x = 6; x < s.n - 20; x++) { let ok = true; for (let j = -3; ok && j < 6; j++) for (let i = -1; i < 14; i++) if (s.block[(y + j) * s.n + x + i] || s.bld[(y + j) * s.n + x + i] || !s.canPlace('fence', x + i, y + j)) { ok = false; break; } if (ok) return { x, y }; } throw new Error('no room'); };
  it('a dragged wall is built piece by piece and a gate lets only its own team through', () => {
    const s = new Sim({ seed: 5, seats: seats(2, 0) }), p = s.players[0]!; p.age = 2; p.res = [500, 500, 500, 500];
    const q = strip(s), w = s.units.filter((u) => u.o === 0 && u.t === 'worker'); for (const u of w) { u.x = q.x + 5; u.y = q.y - 1; }
    s.step([{ p: 0, c: { k: 'wl', u: w.map((u) => u.id), b: 'wall', x: q.x, y: q.y, x1: q.x + 9, y1: q.y } }]);
    expect(p.res[3]).toBe(450);
    for (let i = 0; i < 900; i++) s.step();
    expect(s.buildings.filter((b) => b.t === 'wall' && b.done).length).toBe(10);
    s.step([{ p: 0, c: { k: 'bd', u: w.map((u) => u.id), b: 'gate', x: q.x + 4, y: q.y } }]);
    for (let i = 0; i < 400; i++) s.step();
    const g = s.buildings.find((b) => b.t === 'gate')!; expect(g.done).toBe(true); expect(s.buildings.filter((b) => b.t === 'wall').length).toBe(8);
    const mine = s.finder.find(q.x + 5, q.y - 1, q.x + 5, q.y + 3, q.x + 5, q.y + 3, 0, 2 + p.team), foe = s.finder.find(q.x + 5, q.y - 1, q.x + 5, q.y + 3, q.x + 5, q.y + 3, 0, 2 + s.players[1]!.team);
    expect([...mine!].at(-1)).toBe((q.y + 3) * s.n + q.x + 5); expect(mine!.length).toBeLessThan(4);
    expect(foe!.length === 0 || [...foe!].some((i) => i % s.n < q.x || i % s.n > q.x + 9)).toBe(true);
  });
  it('soldiers break through when a wall closes the only way', () => {
    const s = new Sim({ seed: 5, seats: seats(2, 0) }), p = s.players[0]!; p.res = [500, 500, 500, 500];
    const q = strip(s), w = s.units.filter((u) => u.o === 0 && u.t === 'worker').map((u) => u.id), box = { x: q.x + 3, y: q.y - 2 };
    for (const [x0, y0, x1, y1] of [[0, 0, 6, 0], [0, 6, 6, 6], [0, 1, 0, 5], [6, 1, 6, 5]] as const) s.step([{ p: 0, c: { k: 'wl', u: w, b: 'fence', x: box.x + x0, y: box.y + y0, x1: box.x + x1, y1: box.y + y1 } }]);
    for (const b of s.buildings) if (b.t === 'fence') { b.done = true; b.hp = b.mhp; }
    const foe = [0, 1, 2, 3].map((i) => s.spawnAt(s.players[1]!, 'sword', q.x + 11, q.y - 2 + i));
    s.step([{ p: 1, c: { k: 'mv', u: foe.map((u) => u.id), x: box.x + 3.5, y: box.y + 3.5, a: 1 } }]);
    for (let i = 0; i < 900; i++) s.step();
    expect(foe.some((u) => u.x > box.x + 1 && u.x < box.x + 6 && u.y > box.y + 1 && u.y < box.y + 6)).toBe(true);
  });
  it('every map has a river with bridges nobody can build on', () => {
    for (let seed = 1; seed <= 12; seed++) for (const n of [2, 4, 7]) {
      const s = new Sim({ seed, seats: seats(n, 0) }); expect(s.map.bridges.length, `seed ${seed} seats ${n}`).toBeGreaterThan(1);
      const b = s.map.bridges[0]!; expect(s.canPlace('fence', b.x + 1, b.y + 1)).toBe(false); expect(s.block[(b.y + 1) * s.n + b.x + 1]).toBe(0);
    }
  });
});
