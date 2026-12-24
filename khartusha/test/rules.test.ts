import { describe, expect, it } from 'vitest';
import { Bot } from '../src/sim/bot.ts';
import { ROUNDS, act, alive, closeOath, eventsFor, newGame, viewFor, type Game, type ItemId, type Kind } from '../src/sim/rules.ts';

/** A table set by hand, so each rule is checked on its own. */
function table(n: number, shells: Kind[], items: ItemId[] = [], lives = 3): Game {
  const { game: g } = newGame(Array.from({ length: n }, (_, i) => `p${i}`), 7);
  Object.assign(g, { turn: 0, shells: [...shells], loaded: { live: shells.filter((s) => s === 'live').length, blank: shells.filter((s) => s === 'blank').length } });
  for (const s of g.seats) Object.assign(s, { lives, max: lives, items: [...items], notes: shells.map(() => null) });
  return g;
}
describe('shooting', () => {
  it('a blank at yourself keeps the turn, at somebody else passes it', () => {
    const g = table(2, ['blank', 'blank', 'live']);
    act(g, 0, { k: 'shoot', at: 0 }); expect(g.turn).toBe(0);
    act(g, 0, { k: 'shoot', at: 1 }); expect(g.turn).toBe(1);
    expect(g.seats.map((s) => s.lives)).toEqual([3, 3]);
  });
  it('a live shell puts a candle out and passes the turn, even at yourself', () => {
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
    expect(viewFor(g, 0).notes).toEqual(['live', null]); expect(viewFor(g, 1).notes).toEqual([null, null]);
    expect(JSON.stringify(eventsFor(ev, 1))).not.toContain('live');
    expect(eventsFor(ev, 0)).toContainEqual({ e: 'peek', seat: 0, kind: 'live' });
  });
  it('saw doubles one live shot', () => {
    const g = table(2, ['live', 'live'], ['saw']);
    act(g, 0, { k: 'use', item: 'saw' }); act(g, 0, { k: 'shoot', at: 1 });
    expect(g.seats[1]!.lives).toBe(1); expect(g.hot).toBe(false);
  });
  it('beads cost the target one turn', () => {
    const g = table(2, ['live', 'blank', 'blank', 'live'], ['beads']);
    act(g, 0, { k: 'use', item: 'beads', at: 1 }); act(g, 0, { k: 'shoot', at: 1 });
    expect(g.turn).toBe(0); expect(g.seats[1]!.tied).toBe(false);
    expect(() => act(g, 0, { k: 'use', item: 'beads', at: 1 })).toThrow();
    g.seats[0]!.items = ['beads']; expect(() => act(g, 0, { k: 'use', item: 'beads', at: 1 })).toThrow(); // not twice in a row
    act(g, 0, { k: 'shoot', at: 1 }); expect(g.turn).toBe(1); expect(g.seats[1]!.spared).toBe(false);
  });
  it('coin turns the shell in the chamber over, and everything anybody knew about it', () => {
    const g = table(2, ['blank', 'blank'], ['eye', 'coin']); act(g, 0, { k: 'use', item: 'eye' });
    const ev = act(g, 0, { k: 'use', item: 'coin' }); expect(g.shells).toEqual(['live', 'blank']); expect(viewFor(g, 0).notes[0]).toBe('live'); expect(JSON.stringify(ev)).not.toMatch(/live|blank/);
  });
  it('an empty cup is an answer too: with one shell left nothing comes after it', () => {
    const g = table(2, ['live'], ['cup']); const ev = act(g, 0, { k: 'use', item: 'cup' }); expect(ev.find((e) => e.e === 'fate')).toEqual({ e: 'fate', seat: 0, pos: 0 });
    expect(g.phase).toBe('turn'); expect(g.turn).toBe(0); expect(g.seats[0]!.items).not.toContain('cup'); expect(g.seats[0]!.notes[0]).toBeFalsy(); expect(eventsFor(ev, 1).find((e) => e.e === 'fate')).toEqual({ e: 'fate', seat: 0 });
  });
  it('cup tells its drinker about one later shell, and the note follows that shell', () => {
    const g = table(2, ['blank', 'live', 'live'], ['cup']); const ev = act(g, 0, { k: 'use', item: 'cup' }); const f = ev.find((e) => e.e === 'fate')!;
    const pos = (f as { pos: number }).pos; expect(pos).toBeGreaterThan(0); expect(viewFor(g, 0).notes[pos]).toBe('live'); expect(eventsFor(ev, 1)).toContainEqual({ e: 'fate', seat: 0 });
    act(g, 0, { k: 'shoot', at: 0 }); expect(viewFor(g, 0).notes[pos - 1]).toBe('live');
  });
  it('hook drags an item over, but never another hook', () => {
    const g = table(3, ['live', 'blank'], ['hook', 'saw']); expect(() => act(g, 0, { k: 'use', item: 'hook', at: 1, take: 'hook' })).toThrow(); expect(() => act(g, 0, { k: 'use', item: 'hook', at: 1, take: 'lighter' })).toThrow(); expect(() => act(g, 0, { k: 'use', item: 'hook', at: 0, take: 'saw' })).toThrow();
    act(g, 0, { k: 'use', item: 'hook', at: 2, take: 'saw' }); expect(g.seats[0]!.items).toEqual(['saw', 'saw']); expect(g.seats[2]!.items).toEqual(['hook']);
  });
  it('drug lights up to two candles or puts one out, and may kill', () => {
    let good = 0, bad = 0; for (let seed = 0; seed < 60; seed++) { const g = table(3, ['live', 'blank'], ['drug']); g.rng = seed * 977; g.seats[0]!.lives = 1; act(g, 0, { k: 'use', item: 'drug' }); if (g.seats[0]!.lives === 3) { good++; expect(g.turn).toBe(0); } else { bad++; expect(g.seats[0]!.lives).toBe(0); expect(g.turn).toBe(1); } }
    expect(good).toBeGreaterThan(15); expect(bad).toBeGreaterThan(15);
  });
  it('spoon turns the order round, and needs three people', () => {
    const g = table(4, ['blank', 'live'], ['spoon']); act(g, 0, { k: 'use', item: 'spoon' }); act(g, 0, { k: 'shoot', at: 1 }); expect(g.turn).toBe(3);
    const two = table(2, ['blank', 'live'], ['spoon']); expect(() => act(two, 0, { k: 'use', item: 'spoon' })).toThrow();
    for (let seed = 1; seed < 40; seed++) expect(newGame(['a', 'b'], seed).game.seats.flatMap((s) => s.items)).not.toContain('spoon');
  });
  it('smoke swallows one shot from others and is gone when your turn comes', () => {
    const g = table(2, ['blank', 'live', 'blank', 'live'], ['smoke']);
    act(g, 0, { k: 'use', item: 'smoke' }); act(g, 0, { k: 'shoot', at: 1 });
    const ev = act(g, 1, { k: 'shoot', at: 0 });
    expect(ev[0]).toMatchObject({ e: 'shot', missed: true, hurt: 0 }); expect(g.seats[0]!.lives).toBe(3); expect(g.seats[0]!.hidden).toBe(false);
  });
  it('can throws the shell out, domino swaps first with last, a lighter lights one again', () => {
    const g = table(2, ['live', 'blank', 'blank', 'live', 'blank'], ['can', 'domino', 'lighter']);
    expect(act(g, 0, { k: 'use', item: 'can' })).toContainEqual({ e: 'eject', kind: 'live' });
    g.shells = ['live', 'blank', 'blank']; g.seats[0]!.notes = ['live', null, null]; act(g, 0, { k: 'use', item: 'domino' }); expect(g.shells).toEqual(['blank', 'blank', 'live']); expect(g.seats[0]!.notes).toEqual([null, null, 'live']);
    g.seats[0]!.lives = 1; act(g, 0, { k: 'use', item: 'lighter' }); expect(g.seats[0]!.lives).toBe(2);
  });
  it('with every candle burning a lighter is thrown off the table: gone for him and for everybody else, and he is still on turn', () => {
    const g = table(3, ['live', 'blank'], ['lighter', 'drug', 'hook']); expect(act(g, 0, { k: 'use', item: 'lighter' })).toEqual([{ e: 'use', seat: 0, item: 'lighter', off: true }]);
    expect(g.seats[0]).toMatchObject({ lives: 3, items: ['drug', 'hook'] }); expect(g.seats[1]!.items).toContain('lighter'); expect(g.turn).toBe(0); expect(g.phase).toBe('turn');
    expect(() => act(g, 0, { k: 'use', item: 'drug' })).toThrow(); // that one still needs a dead candle
    act(g, 0, { k: 'shoot', at: 0 }); expect(g.turn).toBe(1); expect(() => act(g, 1, { k: 'use', item: 'hook', at: 0, take: 'lighter' })).toThrow();
    g.seats[1]!.lives = 2; expect(act(g, 1, { k: 'use', item: 'lighter' })).toEqual([{ e: 'use', seat: 1, item: 'lighter' }]); expect(g.seats[1]!.lives).toBe(3);
  });
  it('the saw turns up more often when three sit at the table, and more again when four do', () => {
    const share = (n: number) => { let saws = 0, all = 0; for (let seed = 1; seed <= 1500; seed++) for (const s of newGame(Array.from({ length: n }, (_, i) => `p${i}`), seed * 7919).game.seats) { all += s.items.length; saws += s.items.filter((i) => i === 'saw').length; } return saws / all; };
    const [two, three, four] = [share(2), share(3), share(4)]; expect(two).toBeGreaterThan(0.08); expect(two).toBeLessThan(0.13); expect(three).toBeGreaterThan(two * 1.35); expect(four).toBeGreaterThan(three * 1.15); expect(four).toBeLessThan(0.25);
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
  it('a caught liar pays a candle, a wrong accuser pays too', () => {
    const lie = sworn('blank'); act(lie, 1, { k: 'call' }); expect(lie.seats.map((s) => s.lives)).toEqual([2, 3, 3]);
    const truth = sworn('live'); act(truth, 2, { k: 'call' }); expect(truth.seats.map((s) => s.lives)).toEqual([3, 3, 2]);
    expect(truth.phase).toBe('turn'); expect(truth.turn).toBe(0);
  });
  it('a lie everybody believes steals an item, a believed truth does not', () => {
    const g = sworn('blank'); act(g, 1, { k: 'trust' }); expect(g.phase).toBe('oath'); act(g, 2, { k: 'trust' });
    expect(g.phase).toBe('turn'); expect(g.seats[0]!.items.length).toBe(2); expect(g.seats[1]!.items.length + g.seats[2]!.items.length).toBe(3);
    const t = sworn('live'); closeOath(t); expect(t.seats.map((s) => s.items.length)).toEqual([1, 2, 2]);
  });
  it('never takes the last candle', () => {
    const g = sworn('blank'); g.seats[0]!.lives = 1; act(g, 1, { k: 'call' });
    expect(g.seats[0]!.lives).toBe(1); expect(g.seats[0]!.items).toEqual([]);
  });
});
describe('whole matches', () => {
  it('the view never carries the shells or what others know', () => {
    const g = table(4, ['live', 'blank'], ['eye']); act(g, 0, { k: 'use', item: 'eye' });
    const v = viewFor(g, 1); expect(v).not.toHaveProperty('shells'); expect(v).not.toHaveProperty('rng'); for (const s of v.seats) expect(s).not.toHaveProperty('notes');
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
        expect(g.seats.every((s) => s.lives >= 0 && s.lives <= s.max && s.items.length <= 8 && s.notes.length === g.shells.length)).toBe(true);
        if (g.phase === 'turn') { expect(g.seats[g.turn]!.lives).toBeGreaterThan(0); expect(g.shells.length).toBeGreaterThan(0); }
      }
      expect(g.seats[g.winner]!.wins).toBe(2); expect(g.round).toBeLessThan(ROUNDS.length + n * 2);
    }
  });
});
