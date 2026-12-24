import { describe, expect, it } from 'vitest';
import { Match, type Save, type Wire } from '../src/client/match.ts';
import type { Command, Seat } from '../src/sim/sim.ts';
import type { Go, Turn } from '../src/shared/protocol.ts';

const seats: Seat[] = [{ name: 'A', team: 0, faction: 'palm', ai: 0, color: 0 }, { name: 'B', team: 1, faction: 'storm', ai: 2, color: 1 }];
const wire = () => { const said: number[] = []; return { said, w: { online: true, send: () => {}, hash: (t: number) => { said.push(t); } } as Wire }; };
const quiet = (from: number, to: number): Turn[] => Array.from({ length: to - from }, (_, i) => [from + i]);
const go = (o: Partial<Go>): Go => ({ seed: 7, seats, you: 0, turn: 0, from: 0, log: [], speed: 1, paused: false, ...o });

describe('turns of an online battle', () => {
  it('missed turns are played without a word to the server, live ones are reported', () => {
    const { said, w } = wire(), m = new Match(7, seats, 0, w);
    m.inbox.push(...quiet(0, 2004)); while (!m.catchUp(50));
    expect(m.sim.tick).toBe(2000); expect(said).toEqual([]);
    for (let i = 0; i < 106; i++) { m.feed([2004 + i]); m.update(100); }
    expect(said).toEqual([2100]);
  });
  it('after a break only the missing turns are added, in their order', () => {
    const order: Command = { k: 'mv', u: [], x: 5, y: 5 }, m = new Match(7, seats, 0, wire().w);
    m.inbox.push(...quiet(0, 30)); for (let i = 0; i < 20; i++) m.update(100);
    const tick = m.sim.tick; expect(m.next).toBe(30);
    expect(m.fill(go({ turn: 40, from: 28, log: [[29, [[1, order]]], [33, [[1, order]]]] }))).toBe(true);
    expect(m.sim.tick).toBe(tick); expect(m.next).toBe(40);
    expect(m.inbox.map((t) => t[0])).toEqual(Array.from({ length: 40 - tick }, (_, i) => tick + i));
    expect(m.inbox.filter((t) => t[1]).map((t) => t[0])).toEqual([33]);
  });
  it('tells the picture while turns are played out of sight, and that it has to look again afterwards', () => {
    const m = new Match(7, seats, 0, wire().w); m.fill(go({ turn: 30 })); m.update(100); expect(m.skipping).toBe(false); expect(m.unseen).toBe(0); const shown = m.sim.tick;
    m.fill(go({ turn: 900 })); do { m.update(16); if (m.inbox.length > 4) expect(m.skipping).toBe(true); } while (m.skipping);
    expect(m.inbox.length).toBe(4); expect(m.unseen).toBe(900 - 4 - shown); m.unseen = 0; for (let i = 0; i < 3; i++) m.update(100); expect(m.unseen).toBe(0);
  });
  it('refuses turns of another battle and a list that begins too late', () => {
    const m = new Match(7, seats, 0, wire().w);
    expect(m.fill(go({ seed: 8, turn: 9 }))).toBe(false); expect(m.fill(go({ turn: 9, from: 3 }))).toBe(false); expect(m.inbox).toEqual([]);
  });
  it('a turn that came twice is dropped and a hole is noticed', () => {
    const m = new Match(7, seats, 0, wire().w);
    expect(m.feed([0])).toBe(true); expect(m.feed([0])).toBe(true); expect(m.feed([1])).toBe(true); expect(m.inbox.length).toBe(2);
    expect(m.feed([5])).toBe(false); expect(m.inbox.length).toBe(2);
  });
});

describe('a kept battle', () => {
  const played = () => { const m = new Match(9, seats, 0); m.speed = 1.5; const w = m.sim.units.filter((u) => u.o === 0).map((u) => u.id); m.send({ k: 'mv', u: w, x: 30, y: 30 }); while (m.sim.tick < 900) m.update(100); return m; };
  const text = (s: Save) => JSON.parse(JSON.stringify(s)) as Save;
  it('opens at the same moment at once and goes on the same way', () => {
    const m = played(), k = Match.load(text(m.save('2026-12-24')))!;
    expect(k.sim.tick).toBe(m.sim.tick); expect(k.inbox.length).toBe(0); expect(k.speed).toBe(1.5); expect(k.me).toBe(0);
    for (let i = 0; i < 500; i++) { m.sim.step(); k.sim.step(); } expect(k.sim.checksum()).toBe(m.sim.checksum());
  });
  it('is refused when it does not add up', () => {
    const s = text(played().save()); s.snap.players[0]!.res[0] += 500; expect(Match.load(s)).toBe(null);
    const t = text(played().save()); (t as { snap?: unknown }).snap = undefined; expect(Match.load(t)).toBe(null);
  });
  it('remembers how many of my buildings fell', () => { const m = played(); m.fallen = 3; expect(Match.load(text(m.save()))!.fallen).toBe(3); });
});
