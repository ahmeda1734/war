// Which cards are in the deck, and who gets which. Plain functions: no sockets, no clocks.
// The owner does not want strength numbers per character: what keeps a deck fair here is only how
// many mafia there are for that many players, and in a surprise deck the rule in draw().
import { ROLES, SPECIALS, mob, suggest } from '../public/js/shared/roles.js';
import { dice, shuffle } from './dice.js';

export const MIN = 4, MAX = 12, GANGS_FROM = 10;
export const PRESETS = ['classic', 'surprise', 'chaos', 'gangs', 'custom'];
export const RULES = ['reveal', 'self', 'twice', 'calm'];

const only = (...roles) => Object.fromEntries(SPECIALS.map(r => [r, roles.includes(r)]));
const classic = () => only('detective', 'doctor');

export const defaults = () => ({
  preset: 'classic',
  on: classic(),
  mafia: null,      // null: as many as suggest() says
  citizens: null,   // null: whoever is left
  rotate: true,     // another referee every game
  auto: false,      // nobody is the referee: every phone asks its owner, and the app leads (for a call)
  talk: 3,          // ... and gives them this many minutes to talk
  rules: {
    reveal: true,   // everybody sees the card of whoever dies
    self: true,     // the doctor may protect himself
    twice: false,   // ... and the same person two nights in a row
    calm: false,    // nobody is killed in the first night
  },
});

/** The app picks the characters itself, from those that are switched on. */
const drawn = preset => preset === 'surprise' || preset === 'chaos';

/** A ready-made deck: sets the switches and lets the app count. */
export function choose(set, preset) {
  const on = drawn(preset) ? only(...SPECIALS) : preset === 'custom' ? set.on : classic();
  return { ...set, preset, on, mafia: null, citizens: null };
}
/** One switch. Classic with something changed is the host's own deck, and back again. */
export function flip(set, role, v) {
  const on = { ...set.on, [role]: v };
  const same = SPECIALS.every(r => on[r] === classic()[r]);
  const preset = ['classic', 'custom'].includes(set.preset) ? (same ? 'classic' : 'custom') : set.preset;
  return { ...set, on, preset };
}

const cards = roles => roles.flatMap(r => (ROLES[r].pair ? [r, r] : [r]));
/** The special ones that are switched on: of the family, or everybody else. */
const switched = (set, family) => SPECIALS.filter(r => set.on[r] && mob(r) === family);

/**
 * Counts the deck for n players. `why` says what is missing before cards can be dealt:
 *   few     not enough players            gangs   two families need more players        many   too many
 *   short   fewer cards than players      over    more cards than players       mob    the mafia would have won already
 * (`by`: how many)
 * `tip` is the number of mafia the game would choose itself. `auto`: the app decides who is in the deck.
 */
export function plan(set, n) {
  const gangs = set.preset === 'gangs' ? 2 : 1, auto = drawn(set.preset), secret = set.preset === 'surprise';
  const bad = switched(set, true), good = cards(switched(set, false));
  // the special ones are members of the family, so a family is never smaller than that
  const min = auto ? 1 : Math.max(1, bad.length), max = Math.max(min, Math.floor((n - 1) / 2 / gangs));
  const fit = v => Math.min(max, Math.max(min, v)), tip = fit(gangs > 1 ? 2 : suggest(n)), mafia = fit(set.mafia ?? tip);
  const rest = Math.max(0, n - gangs * mafia - good.length);
  const citizens = auto ? null : set.citizens ?? rest;
  const have = auto ? n : gangs * mafia + good.length + citizens;
  const why = n < MIN ? 'few' : n > MAX ? 'many' : gangs > 1 && n < GANGS_FROM ? 'gangs' : gangs * mafia * 2 >= n ? 'mob' : have < n ? 'short' : have > n ? 'over' : null;
  const by = { few: MIN - n, many: n - MAX, gangs: GANGS_FROM - n, mob: mafia - Math.max(1, Math.floor((n - 1) / 2 / gangs)) }[why] ?? Math.abs(have - n);
  return { need: n, have, mafia, tip, min, max, citizens, gangs, secret, auto, why, by };
}

/** These have nothing to do without somebody else. */
const NEEDS = { helper: 'detective', beholder: 'detective', spy: 'detective', forger: 'detective' };
const HELP = ['detective', 'doctor'];
/** With these a small game would be over before it has begun. */
const LARGE = { ghost: 7, trouble: 7 };

/**
 * A surprise (some characters, the rest are citizens) or chaos (nobody is a plain citizen, as far as there are characters).
 * The village always has a detective or a doctor, and every special mafia comes with one more character of the
 * village, so a clever family never meets a village without answers.
 */
function lucky(set, n, mafia, rng) {
  const chaos = set.preset === 'chaos', some = f => shuffle(SPECIALS.filter(r => set.on[r] && f(r)), rng);
  const odd = some(r => !mob(r) && ROLES[r].team !== 'town').slice(0, n > 6 && rng() < (chaos ? 0.8 : 0.45) ? 1 : 0);
  const room = n - mafia - odd.length, most = chaos ? room : Math.max(1, Math.min(room - 1, 1 + Math.floor(rng() * (n / 2)))), good = [];
  const all = some(r => ROLES[r].team === 'town' && n >= (LARGE[r] ?? 0)), first = all.find(r => HELP.includes(r));
  const add = r => { const c = cards([r]); if (!good.includes(r) && good.length + c.length <= most && (!NEEDS[r] || good.includes(NEEDS[r]))) good.push(...c); };
  if (first) add(first);
  all.forEach(add);
  const kinds = new Set(good).size;
  const bad = some(mob).filter(r => !NEEDS[r] || good.includes(NEEDS[r])).slice(0, Math.min(mafia, Math.max(0, kinds - 1), chaos ? mafia : Math.floor(rng() * (mafia + 1))));
  return { bad, good: [...good, ...odd] };
}

/** The cards themselves, not yet shuffled: [{ role, gang }]. `gang` is 1 or 2 with two families, else 0. */
export function draw(set, n, rng = dice) {
  const p = plan(set, n), deck = [];
  const { bad, good } = p.auto ? lucky(set, n, p.mafia, rng) : { bad: switched(set, true), good: cards(switched(set, false)) };
  for (let g = 1; g <= p.gangs; g++) {
    for (let i = 0; i < p.mafia; i++) deck.push({ role: bad[i] ?? 'mafia', gang: p.gangs > 1 ? g : 0 });
  }
  // whoever helps a family without being one of them belongs to one of the two
  for (const role of good) deck.push({ role, gang: p.gangs > 1 && ROLES[role].knows === 'mafia' ? 1 + Math.floor(rng() * 2) : 0 });
  while (deck.length < n && (p.auto || deck.length < p.have)) deck.push({ role: 'citizen', gang: 0 });
  // who the sleeper really is: somebody of the village who is not in the deck yet
  const free = SPECIALS.filter(r => ROLES[r].team === 'town' && !ROLES[r].pair && !['sleeper', 'ghost', 'suspect', 'beholder', 'helper'].includes(r) && !deck.some(c => c.role === r));
  for (const c of deck) if (c.role === 'sleeper') c.later = shuffle(free, rng)[0] ?? 'citizen';
  return deck;
}

/** Shuffles the deck and gives everybody one card: Map of id to card. */
export function deal(ids, deck, rng = dice) {
  if (ids.length !== deck.length) throw new Error(`${deck.length} cards for ${ids.length} players`);
  const mixed = shuffle(deck, rng);
  return new Map(ids.map((id, i) => [id, mixed[i]]));
}

/** What the table may know about the deck: [[role, how many]], in the order of the list of characters. */
export function count(deck) {
  const n = {};
  for (const { role } of deck) n[role] = (n[role] ?? 0) + 1;
  return Object.keys(ROLES).filter(r => n[r]).map(r => [r, n[r]]);
}
