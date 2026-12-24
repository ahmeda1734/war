// Which cards are in the deck, and who gets which. Plain functions: no sockets, no clocks.
// The owner does not want strength numbers per character: what keeps a deck fair here is only how
// many mafia there are for that many players, and in a surprise deck the rule in draw().
import { ROLES, SPECIALS } from '../public/js/shared/roles.js';
import { dice, shuffle } from './dice.js';

export const MIN = 4, MAX = 12, GANGS_FROM = 10;
export const PRESETS = ['classic', 'surprise', 'gangs', 'custom'];
export const RULES = ['reveal', 'self', 'twice', 'calm'];

/** How many mafia for this many players. */
export const suggest = n => (n < 7 ? 1 : n < 10 ? 2 : 3);

const only = (...roles) => Object.fromEntries(SPECIALS.map(r => [r, roles.includes(r)]));
const classic = () => only('detective', 'doctor');

export const defaults = () => ({
  preset: 'classic',
  on: classic(),
  mafia: null,      // null: as many as suggest() says
  citizens: null,   // null: whoever is left
  rotate: true,     // another referee every game
  rules: {
    reveal: true,   // everybody sees the card of whoever dies
    self: true,     // the doctor may protect himself
    twice: false,   // ... and the same person two nights in a row
    calm: false,    // nobody is killed in the first night
  },
});

/** A ready-made deck: sets the switches and lets the app count. */
export function choose(set, preset) {
  const on = preset === 'surprise' ? only(...SPECIALS) : preset === 'custom' ? set.on : classic();
  return { ...set, preset, on, mafia: null, citizens: null };
}
/** One switch. Classic with something changed is the host's own deck, and back again. */
export function flip(set, role, v) {
  const on = { ...set.on, [role]: v };
  const same = SPECIALS.every(r => on[r] === classic()[r]);
  const preset = ['classic', 'custom'].includes(set.preset) ? (same ? 'classic' : 'custom') : set.preset;
  return { ...set, on, preset };
}

const switched = (set, team) => SPECIALS.filter(r => set.on[r] && ROLES[r].team === team);

/**
 * Counts the deck for n players. `why` says what is missing before cards can be dealt:
 *   few     not enough players            gangs   two families need more players
 *   short   fewer cards than players      over    more cards than players       (`by`: how many)
 * `tip` is the number of mafia the game would choose itself.
 */
export function plan(set, n) {
  const gangs = set.preset === 'gangs' ? 2 : 1, secret = set.preset === 'surprise';
  const bad = switched(set, 'mafia'), good = switched(set, 'town');
  // the special ones are members of the family, so a family is never smaller than that
  const min = secret ? 1 : Math.max(1, bad.length), max = Math.max(min, Math.floor((n - 1) / 2 / gangs));
  const fit = v => Math.min(max, Math.max(min, v)), tip = fit(gangs > 1 ? 2 : suggest(n)), mafia = fit(set.mafia ?? tip);
  const rest = Math.max(0, n - gangs * mafia - good.length);
  const citizens = secret ? null : set.citizens ?? rest;
  const have = secret ? n : gangs * mafia + good.length + citizens;
  const why = n < MIN ? 'few' : gangs > 1 && n < GANGS_FROM ? 'gangs' : have < n ? 'short' : have > n ? 'over' : null;
  return { need: n, have, mafia, tip, min, max, citizens, gangs, secret, why, by: why === 'few' ? MIN - n : why === 'gangs' ? GANGS_FROM - n : Math.abs(have - n) };
}

/** The cards themselves, not yet shuffled: [{ role, gang }]. `gang` is 1 or 2 with two families, else 0. */
export function draw(set, n, rng = dice) {
  const p = plan(set, n);
  let bad = switched(set, 'mafia'), good = switched(set, 'town');
  if (p.secret) {
    // A surprise: some of the characters that are switched on. The village always has a helper, and every
    // special mafia comes with one more of them, so a clever family never meets a village without answers.
    const some = Math.min(bad.length, p.mafia, Math.max(0, good.length - 1));
    bad = shuffle(bad, rng).slice(0, Math.floor(rng() * (some + 1)));
    const room = Math.min(good.length, n - p.mafia - 1), most = Math.max(1, Math.floor(n / 3));
    good = shuffle(good, rng).slice(0, Math.min(room, Math.max(1 + bad.length, 1 + Math.floor(rng() * most))));
  }
  const cards = [];
  for (let g = 1; g <= p.gangs; g++) {
    for (let i = 0; i < p.mafia; i++) cards.push({ role: bad[i] ?? 'mafia', gang: p.gangs > 1 ? g : 0 });
  }
  for (const role of good) cards.push({ role, gang: 0 });
  while (cards.length < n && (p.secret || cards.length < p.have)) cards.push({ role: 'citizen', gang: 0 });
  return cards;
}

/** Shuffles the deck and gives everybody one card: Map of id to card. */
export function deal(ids, cards, rng = dice) {
  if (ids.length !== cards.length) throw new Error(`${cards.length} cards for ${ids.length} players`);
  const deck = shuffle(cards, rng);
  return new Map(ids.map((id, i) => [id, deck[i]]));
}

/** What the table may know about the deck: [[role, how many]], in the order of the list of characters. */
export function count(cards) {
  const n = {};
  for (const { role } of cards) n[role] = (n[role] ?? 0) + 1;
  return Object.keys(ROLES).filter(r => n[r]).map(r => [r, n[r]]);
}
