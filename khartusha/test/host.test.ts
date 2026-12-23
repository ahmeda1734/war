import { describe, expect, it } from 'vitest';
import { Host } from '../src/shared/host.ts';
import { OATH_MS, TURN_MS, paceAll } from '../src/shared/pace.ts';
import { cleanName, readAction, type Step } from '../src/shared/protocol.ts';
const seeded = (s: number) => () => ((s = (Math.imul(s, 48271) >>> 0) % 2147483647) / 2147483647);
function match(bots: boolean[], seed = 11) {
  const got: Step[][] = bots.map(() => []); const h = new Host(bots.map((bot, i) => ({ name: `${i}`, bot })), (i, s) => got[i]!.push(s), 0, seeded(seed)); return { h, got };
}
describe('host', () => {
  it('plays a table of computers to the end without rushing the pictures', () => {
    const { h, got } = match([true, true, true, true]); let t = 0, shown = 0;
    while (!h.finished(t)) { t += 100; const before = got[0]!.length; h.tick(t); if (got[0]!.length > before) { const s = got[0]!.at(-1)!; expect(t).toBeGreaterThanOrEqual(shown); shown = t + s.wait; expect(s.wait).toBeGreaterThanOrEqual(paceAll(s.ev)); } if (t > 3e7) throw new Error('never ends'); }
    expect(got[0]!.map((s) => s.n)).toEqual(got[0]!.map((_, i) => i + 1)); expect(got[3]!.at(-1)!.v.winner).toBeGreaterThanOrEqual(0);
  });
  it('never tells a seat what only another may know', () => {
    const { h, got } = match([true, true, true], 5); for (let t = 0; !h.finished(t); t += 100) h.tick(t);
    got.forEach((list, me) => { for (const s of list) { expect(s.v.you).toBe(me); expect(Object.keys(s.v)).not.toContain('shells'); for (const e of s.ev) if ((e.e === 'peek' || e.e === 'fate') && e.seat !== me) expect(e.kind).toBeUndefined(); } });
    expect(got.flat().flatMap((s) => s.ev).some((e) => e.e === 'peek' && e.kind)).toBe(true);
  });
  it('waits for a person, then plays for them when the time is up', () => {
    const { h, got } = match([false, false]); const first = got[0]![0]!; const n = got[0]!.length; const end = first.wait + TURN_MS;
    h.tick(end - 200); expect(got[0]!.length).toBe(n); h.tick(end + 1); expect(got[0]!.length).toBeGreaterThan(n);
  });
  it('believes silence when nobody answers an oath', () => {
    const { h } = match([false, false]); const g = h.game; g.seats[g.turn]!.notes[0] = g.shells[0]!; expect(h.act(g.turn, { k: 'swear', says: 'live' }, 1e5)).toBe(true); expect(g.phase).toBe('oath'); h.tick(1e5 + 2000 + OATH_MS); expect(g.phase).toBe('turn');
  });
  it('refuses what the rules refuse and changes nothing', () => {
    const { h, got } = match([false, false]); const n = got[0]!.length; expect(h.act(1 - h.game.turn, { k: 'shoot', at: 0 }, 9e4)).toBe(false); expect(got[0]!.length).toBe(n);
  });
  it('gives a seat back to its owner', () => { const { h } = match([false, false]); h.drive(0, true); expect(h.isDriven(0)).toBe(true); h.drive(0, false); expect(h.isDriven(0)).toBe(false); });
});
describe('what comes from outside', () => {
  it('reads only well formed actions', () => {
    expect(readAction({ k: 'shoot', at: 1, x: 5 })).toEqual({ k: 'shoot', at: 1 }); expect(readAction({ k: 'use', item: 'hook', at: 2, take: 'saw' })).toEqual({ k: 'use', item: 'hook', at: 2, take: 'saw' });
    for (const bad of [null, 5, 'x', {}, { k: 'shoot' }, { k: 'shoot', at: -1 }, { k: 'shoot', at: 1.5 }, { k: 'shoot', at: '1' }, { k: 'use', item: '__proto__' }, { k: 'swear', says: 1 }]) expect(readAction(bad)).toBeNull();
  });
  it('cleans names', () => { expect(cleanName('  علي   حسن ')).toBe('علي حسن'); expect(cleanName('\u202eabc<b>')).toBe('abcb'); expect(cleanName('')).toBe('غريب'); expect(cleanName(4)).toBe('غريب'); expect(cleanName('x'.repeat(50)).length).toBe(14); });
});
