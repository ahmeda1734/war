// A room for tests: a clock that only moves when told, seeded cards, and people with names.
import { Game } from '../server/game.js';
import { seeded } from '../server/dice.js';

export function table(players = 4, { seed = 1, set } = {}) {
  let now = 1_000_000, timers = [];
  const clock = {
    now: () => now,
    set: (fn, ms) => { const t = { fn, at: now + ms }; timers.push(t); return t; },
    clear: t => { timers = timers.filter(x => x !== t); },
  };
  const kicked = [];
  let changes = 0;
  const game = new Game({ code: '1234', clock, rng: seeded(seed), changed: () => { changes++; }, kicked: id => kicked.push(id) });
  // «r» is the host and the referee, then p1, p2, …
  const ids = ['r', ...Array.from({ length: players }, (_, i) => `p${i + 1}`)];
  ids.forEach((id, i) => game.join({ id, name: i ? `لاعب ${id}` : 'الحكم', face: '0000', g: i % 2 ? 'f' : 'm' }));
  if (set) game.act('r', { t: 'set', ...set });
  return {
    game, ids, kicked, clock,
    get changes() { return changes; },
    pass(ms) {
      now += ms;
      for (const t of timers.filter(x => x.at <= now)) { timers = timers.filter(x => x !== t); t.fn(); }
    },
    act: (id, t, more = {}) => game.act(id, { ...more, t }),
    ref: (t, more = {}) => game.act(game.ref, { ...more, t }),
    /** The ids of the players who hold this card. */
    has: role => game.list.filter(s => s.card?.role === role).map(s => s.id),
  };
}
