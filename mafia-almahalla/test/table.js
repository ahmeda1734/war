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
    /** Starts, with exactly these cards for p1, p2, … («mafia2»: of the second family). In a game without a referee «r» has the first one. */
    deal(...roles) {
      if (game.phase !== 'lobby') game.clear();
      game.act('r', { t: 'start' });
      game.players.forEach((s, i) => { const [, role, gang] = roles[i].match(/^(\D+)(\d?)$/); s.card = { role, gang: +gang, seen: false, fresh: false }; });
      if (roles.some(x => /\d$/.test(x))) game.gangs = 2;
      return this;
    },
    /** A whole night: { step: [ids] } or { step: id }. */
    night(picks = {}) {
      this.ref('night');
      for (const [step, ids] of Object.entries(picks)) this.ref('pick', { step, ids: [ids].flat() });
      this.ref('day');
      return game.news.map(x => x.id);
    },
    /** The ids of the players who hold this card. */
    has: role => game.list.filter(s => s.card?.role === role).map(s => s.id),
  };
}
