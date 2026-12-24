import { BASE } from '../public/characters/index.js';
import { timesFor } from '../public/shared/beats.js';
import { Table } from '../server/table.js';

/** A small random generator with a seed, so that a failing game can be played again. */
export function seeded(a) {
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

/** A table with chosen cards and dinars, waiting for the first turn. Seats are a, b, c…; the person in seat a is `a`. */
export function rig(hands, { coins = {}, cast = BASE, houses = {}, seed = 1, off = new Set(), ...more } = {}) {
  const heard = [];
  const t = new Table({
    seats: Object.keys(hands).map(id => ({ id, people: houses[id] ?? [id] })), cast, times: timesFor(), rng: seeded(seed),
    on: p => !off.has(p), hear: (kind, data) => heard.push({ kind, data }), ...more,
  });
  const deck = cast.flatMap(c => [c, c, c]);
  for (const s of t.seats) {
    s.hand = hands[s.id].map(char => { deck.splice(deck.indexOf(char), 1); return { uid: ++t.uids, char }; });
    if (coins[s.id] !== undefined) s.coins = coins[s.id];
  }
  t.deck = t.shuffle(deck);
  t.heard = heard;
  t.late(); // the cards are dealt
  /** go('b', 'doubt') answers the moment that is open now */
  t.go = (p, m, more = {}) => { const r = t.act(p, { t: m, n: t.phase.n, ...more }); if (r) throw new Error(`${p} ${m}: ${r} in ${t.phase.name}`); return t; };
  t.no = (p, m, more = {}) => t.act(p, { t: m, n: t.phase.n, ...more });
  /** everybody who is asked lets it go */
  t.pass = () => { const n = t.phase.n; for (const s of [...t.phase.who]) for (const p of t.seat(s).people) if (t.phase.n === n) t.act(p, { t: 'pass', n }); return t; };
  t.wait = name => { let i = 0; while (t.phase.name !== name) { if (i++ > 40) throw new Error(`never came to ${name}, stuck in ${t.phase.name}`); t.late(); } return t; };
  t.show_ = p => t.view(p);
  t.card = (id, char) => t.seat(id).hand.find(c => c.char === char).uid;
  t.chars = id => t.seat(id).hand.map(c => c.char).sort();
  return t;
}
export const total = t => t.deck.length + t.limbo.length + t.seats.reduce((n, s) => n + s.hand.length + s.burned.length, 0);
