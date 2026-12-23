import { describe, expect, it } from 'vitest';
import { Bot } from '../src/sim/bot.ts';
import { ROUNDS, act, alive, closeOath, eventsFor, newGame, viewFor, type Game, type ItemId, type Kind } from '../src/sim/rules.ts';

/** A table set by hand, so each rule is checked on its own. */
function table(n: number, shells: Kind[], items: ItemId[] = [], lives = 3): Game {
  const { game: g } = newGame(Array.from({ length: n }, (_, i) => `p${i}`), 7);
  Object.assign(g, { turn: 0, shells: [...shells], loaded: { live: shells.filter((s) => s === 'live').length, blank: shells.filter((s) => s === 'blank').length } });
  for (const s of g.seats) Object.assign(s, { lives, max: lives, items: [...items] });
  return g;
}
describe('shooting', () => {
  it('a blank at yourself keeps the turn, at somebody else passes it', () => {
    const g = table(2, ['blank', 'blank', 'live']);
    act(g, 0, { k: 'shoot', at: 0 }); expect(g.turn).toBe(0);
    act(g, 0, { k: 'shoot', at: 1 }); expect(g.turn).toBe(1);
    expect(g.seats.map((s) => s.lives)).toEqual([3, 3]);
  });
  it('a live shell takes a glass and passes the turn, even at yourself', () => {
    const g = table(2, ['live', 'live', 'blank']);
    act(g, 0, { k: 'shoot', at: 0 }); expect(g.seats[0]!.lives).toBe(2); expect(g.turn).toBe(1);
    act(g, 1, { k: 'shoot', at: 0 }); expect(g.seats[0]!.lives).toBe(1);
  });
  it('loads again when empty, with at least one shell of each kind', () => {
    const g = table(2, ['blank']);
    const ev = act(g, 0, { k: 'shoot', at: 1 });
    expect(ev.some((e) => e.e === 'load')).toBe(true);
    expect(new Set(g.shells).size).toBe(2); expect(g.shells.length).toBeLessThanOrEqual(8);
  });
  it('refuses to act out of turn, at the dead, or after the end', () => {
    const g = table(3, ['blank', 'live']); g.seats[2]!.lives = 0;
    expect(() => act(g, 1, { k: 'shoot', at: 0 })).toThrow();
    expect(() => act(g, 0, { k: 'shoot', at: 2 })).toThrow();
    expect(() => act(g, 0, { k: 'shoot', at: 9 })).toThrow();
    g.phase = 'over'; expect(() => act(g, 0, { k: 'shoot', at: 1 })).toThrow();
  });
});
describe('items', () => {
  it('eye shows the shell to its owner only', () => {
    const g = table(2, ['live', 'blank'], ['eye']);
    const ev = act(g, 0, { k: 'use', item: 'eye' });
    expect(viewFor(g, 0).knows).toBe('live'); expect(viewFor(g, 1).knows).toBeNull();
    expect(JSON.stringify(eventsFor(ev, 1))).not.toContain('live');
    expect(eventsFor(ev, 0)).toContainEqual({ e: 'peek', seat: 0, kind: 'live' });
  });
  it('powder doubles one live shot', () => {
    const g = table(2, ['live', 'live'], ['powder']);
    act(g, 0, { k: 'use', item: 'powder' }); act(g, 0, { k: 'shoot', at: 1 });
    expect(g.seats[1]!.lives).toBe(1); expect(g.hot).toBe(false);
  });
  it('beads cost the target one turn', () => {
    const g = table(2, ['live', 'blank', 'blank', 'live'], ['beads']);
    act(g, 0, { k: 'use', item: 'beads', at: 1 }); act(g, 0, { k: 'shoot', at: 1 });
    expect(g.turn).toBe(0); expect(g.seats[1]!.tied).toBe(false);
    expect(() => act(g, 0, { k: 'use', item: 'beads', at: 1 })).toThrow();
  });
  it('smoke swallows one shot from others and is gone when your turn comes', () => {
    const g = table(2, ['blank', 'live', 'blank', 'live'], ['smoke']);
    act(g, 0, { k: 'use', item: 'smoke' }); act(g, 0, { k: 'shoot', at: 1 });
    const ev = act(g, 1, { k: 'shoot', at: 0 });
    expect(ev[0]).toMatchObject({ e: 'shot', missed: true, hurt: 0 }); expect(g.seats[0]!.lives).toBe(3); expect(g.seats[0]!.hidden).toBe(false);
  });
  it('can throws the shell out, domino swaps first with last, tea refills', () => {
    const g = table(2, ['live', 'blank', 'blank', 'live', 'blank'], ['can', 'domino', 'tea']);
    expect(act(g, 0, { k: 'use', item: 'can' })).toContainEqual({ e: 'eject', kind: 'live' });
    g.shells = ['live', 'blank', 'blank']; act(g, 0, { k: 'use', item: 'domino' }); expect(g.shells).toEqual(['blank', 'blank', 'live']);
    expect(() => act(g, 0, { k: 'use', item: 'tea' })).toThrow();
    g.seats[0]!.lives = 1; act(g, 0, { k: 'use', item: 'tea' }); expect(g.seats[0]!.lives).toBe(2);
  });
});
describe('the oath', () => {
  const sworn = (says: Kind) => { const g = table(3, ['live', 'blank', 'blank'], ['eye', 'can']); act(g, 0, { k: 'use', item: 'eye' }); act(g, 0, { k: 'swear', says }); return g; };
  it('needs a look first and happens once a shell', () => {
    const g = table(2, ['live', 'blank'], ['eye']);
    expect(() => act(g, 0, { k: 'swear', says: 'live' })).toThrow();
    act(g, 0, { k: 'use', item: 'eye' }); act(g, 0, { k: 'swear', says: 'live' });
    expect(() => act(g, 0, { k: 'shoot', at: 1 })).toThrow();
    act(g, 1, { k: 'trust' }); expect(() => act(g, 0, { k: 'swear', says: 'live' })).toThrow();
  });
  it('a caught liar pays a glass, a wrong accuser pays too', () => {
    const lie = sworn('blank'); act(lie, 1, { k: 'call' }); expect(lie.seats.map((s) => s.lives)).toEqual([2, 3, 3]);
    const truth = sworn('live'); act(truth, 2, { k: 'call' }); expect(truth.seats.map((s) => s.lives)).toEqual([3, 3, 2]);
    expect(truth.phase).toBe('turn'); expect(truth.turn).toBe(0);
  });
  it('a lie everybody believes steals an item, a believed truth does not', () => {
    const g = sworn('blank'); act(g, 1, { k: 'trust' }); expect(g.phase).toBe('oath'); act(g, 2, { k: 'trust' });
    expect(g.phase).toBe('turn'); expect(g.seats[0]!.items.length).toBe(2); expect(g.seats[1]!.items.length + g.seats[2]!.items.length).toBe(3);
    const t = sworn('live'); closeOath(t); expect(t.seats.map((s) => s.items.length)).toEqual([1, 2, 2]);
  });
  it('never takes the last glass', () => {
    const g = sworn('blank'); g.seats[0]!.lives = 1; act(g, 1, { k: 'call' });
    expect(g.seats[0]!.lives).toBe(1); expect(g.seats[0]!.items).toEqual([]);
  });
});
describe('whole matches', () => {
  it('the view never carries the shells or what others know', () => {
    const g = table(4, ['live', 'blank'], ['eye']); act(g, 0, { k: 'use', item: 'eye' });
    const v = viewFor(g, 1); expect(v).not.toHaveProperty('shells'); expect(v).not.toHaveProperty('rng'); for (const s of v.seats) expect(s).not.toHaveProperty('knows');
  });
  it.each([2, 3, 4, 5, 6])('%i seats always finish and stay legal', (n) => {
    for (let seed = 1; seed <= 150; seed++) {
      let r = seed * 7919; const rnd = () => ((r = (Math.imul(r, 48271) >>> 0) % 2147483647) / 2147483647);
      const { game: g, events } = newGame(Array.from({ length: n }, (_, i) => `${i}`), seed);
      const bots = g.seats.map(() => new Bot(rnd)); for (const b of bots) b.watch(events);
      let steps = 0;
      while (g.phase !== 'over') {
        if (++steps > 4000) throw new Error('never ends');
        const who = g.phase === 'oath' ? alive(g).find((i) => i !== g.oath!.by && !g.oath!.trusted.includes(i))! : g.turn;
        const ev = act(g, who, bots[who]!.act(viewFor(g, who))); for (const b of bots) b.watch(ev);
        expect(g.seats.every((s) => s.lives >= 0 && s.lives <= s.max && s.items.length <= 6)).toBe(true);
        if (g.phase === 'turn') { expect(g.seats[g.turn]!.lives).toBeGreaterThan(0); expect(g.shells.length).toBeGreaterThan(0); }
      }
      expect(g.seats[g.winner]!.wins).toBe(2); expect(g.round).toBeLessThan(ROUNDS.length + n * 2);
    }
  });
});
