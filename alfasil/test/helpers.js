// A room with a pretend clock and a seeded dice, so a whole match runs in milliseconds.
import { Game } from '../server/game.js';
import { loadBank } from '../server/bank.js';

export const bank = loadBank();

export function dice(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class FakeClock {
  t = 1_000_000;
  jobs = [];
  now = () => this.t;
  set = (fn, ms) => { const j = { fn, at: this.t + ms }; this.jobs.push(j); return j; };
  clear = j => { this.jobs = this.jobs.filter(x => x !== j); };
  run(ms) {
    const end = this.t + ms;
    for (;;) {
      const next = this.jobs.filter(j => j.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!next) break;
      this.clear(next);
      this.t = Math.max(this.t, next.at);
      next.fn();
    }
    this.t = end;
  }
}

export const NAMES = ['علي', 'حسين', 'زينب', 'مصطفى', 'نور', 'كرار', 'سارة', 'حيدر', 'مريم', 'جعفر', 'رقية', 'عمر'];

/** A room with `n` people in it. `force` pins the mode, `set` overrides settings. */
export function room(n, { seed = 1, set = {}, force = null } = {}) {
  const clock = new FakeClock();
  const log = { fx: [], seen: [], states: 0, metas: 0 };
  const io = {
    state: () => log.states++, meta: () => log.metas++,
    fx: (e, only) => log.fx.push(only ? { ...e, only } : e), seen: (to, m) => log.seen.push({ to, ...m }),
  };
  const g = new Game({ code: '1234', bank, io, clock, rng: dice(seed) });
  const ids = [];
  for (let i = 0; i < n; i++) {
    const id = `p${i + 1}`;
    g.join({ id, name: NAMES[i], face: '0000', g: i % 3 === 2 ? 'f' : 'm' });
    clock.run(1);
    ids.push(id);
  }
  g.settings('p1', { free: 0, ...set });
  if (force) forceMode(g, force);
  return { g, clock, ids, log };
}

/** Makes every round of this room use one mode, by loading the dice for that single decision. */
export function forceMode(g, mode) {
  const begin = g.beginRound.bind(g);
  g.beginRound = () => {
    const keep = { ...g.set };
    if (mode === 'normal') g.set = { ...keep, modes: [] };
    else {
      g.set = { ...keep, modes: [mode], freq: 'high' };
      g.lastAllOut = -Infinity;
    }
    const rng = g.rng;
    let first = true;
    g.rng = () => { const x = rng(); return first ? ((first = false), x * 0.7) : x; };
    // draw again until the wanted mode comes up; the draw itself is tested elsewhere
    for (let i = 0; i < 200; i++) {
      begin();
      if (g.round?.mode === mode) break;
      g.no--; g.total--;
    }
    g.rng = rng;
    g.set = keep;
    g.round.modes = keep.modes.filter(m => g.round.in.length >= 2 && m);
  };
}

export const secretWords = r => (r.words ? [...r.words.values()] : [r.word]);

/** Everybody looks at the card, asks, and arrives at the vote. */
export function toVote({ g, ids }) {
  if (g.phase === 'card') for (const id of [...g.round.in]) g.ready(id);
  while (g.phase === 'ask') g.next(g.round.turns[g.round.turn].a, g.round.turn);
}

/** Everybody votes for `target`; the target votes for somebody else. */
export function voteAll({ g, clock }, target, { modes = {} } = {}) {
  const r = g.round;
  const other = r.cand.find(x => x !== target);
  for (const id of [...r.in]) g.vote(id, { to: id === target ? other : target, mode: modes[id] });
  clock.run(700);
}
/** Lets the counting and the reveal play out. */
export const watch = ({ clock }, ms = 40_000) => clock.run(ms);
