// Thousands of rounds played by people who press anything, leave, fall asleep and answer too late.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ALL, BASE, newCast } from '../public/characters/index.js';
import { timesFor } from '../public/shared/beats.js';
import { Table } from '../server/table.js';
import { press } from './bot.js';
import { seeded, total } from './helpers.js';

const SEED = Number(process.env.SEED) || 1, ROUNDS = Number(process.env.ROUNDS) || 1500;
const NAMES = new Set(ALL.map(c => c.id));

/** What a phone sees must not change when everything it may not know is dealt differently. */
function blind(t, p, rng) {
  const mine = t.seatOf(p), before = JSON.stringify(t.view(p)), P = t.phase, own = mine && P.secret?.[mine.id];
  const known = new Set([...(mine?.hand ?? []), own?.card, own?.got, own?.drew]);
  const hidden = [...t.seats.flatMap(s => s.hand), ...t.limbo].filter(c => !known.has(c)), was = hidden.map(c => c.char), deck = t.deck;
  const pool = t.shuffle([...was, ...deck]);
  hidden.forEach((c, i) => { c.char = pool[i]; });
  t.deck = pool.slice(hidden.length);
  const after = JSON.stringify(t.view(p));
  hidden.forEach((c, i) => { c.char = was[i]; });
  t.deck = deck;
  assert.equal(after, before, `${p} learned something in ${P.name}`);
}

function check(t) {
  assert.equal(total(t), 15, `cards in ${t.phase.name}`);
  for (const s of t.seats) {
    assert.ok(s.coins >= 0 && Number.isInteger(s.coins));
    assert.ok(s.hand.length <= 2 && s.burned.length <= 2);
    assert.equal(!!s.out, !s.hand.length);
  }
  const uids = [...t.seats.flatMap(s => s.hand), ...t.limbo].map(c => c.uid);
  assert.equal(new Set(uids).size, uids.length);
  const every = [...t.deck, ...t.limbo.map(c => c.char), ...t.seats.flatMap(s => [...s.hand.map(c => c.char), ...s.burned])];
  for (const c of t.cast) assert.equal(every.filter(x => x === c).length, 3, `three of ${c}`);
}

test(`${ROUNDS} rounds of chaos: every one ends, no card is lost, no secret gets out`, () => {
  const seen = new Set(), moves = new Set();
  let longest = 0, steps = 0;
  for (let r = 0; r < ROUNDS; r++) {
    const rng = seeded(SEED * 100_003 + r), n = 2 + Math.floor(rng() * 11), sides = n >= 4 && rng() < 0.3;
    const people = Array.from({ length: n }, (_, i) => `p${i}`), off = new Set();
    const seats = Array.from({ length: Math.min(6, n) }, (_, i) => ({ id: `h${i}`, people: people.filter((_, k) => k % 6 === i) }));
    const cast = sides || rng() < 0.4 ? BASE : newCast(rng);
    assert.equal(new Set(cast).size, 5);
    const t = new Table({ seats, cast, sides, salfa: rng() < 0.3, first: Math.floor(rng() * 6), times: timesFor(), rng, word: () => 'كلمة', on: p => !off.has(p), away: p => off.has(p) });
    const style = { bold: rng(), doubt: rng() * 0.4, block: rng() * 0.8 }, wild = rng() < 0.5;
    let guard = 0;
    while (t.phase.name !== 'over') {
      assert.ok(guard++ < 20_000, 'this round never ends');
      steps++;
      seen.add(t.phase.name);
      check(t);
      if (t.phase.name !== 'turn' || guard % 7 === 0) blind(t, people[Math.floor(rng() * n)], rng);
      const p = people[Math.floor(rng() * n)], x = rng();
      if (wild && x < 0.02) off.add(p);
      else if (wild && x < 0.05) off.delete(p);
      else if (wild && x < 0.052) t.leave(p);
      else if (wild && x < 0.09) {
        // nonsense from a phone somebody opened with tools
        const junk = [null, undefined, {}, 'x', -1, 1e9, NaN, [], 'h1', 'shaykh', true];
        const any = () => junk[Math.floor(rng() * junk.length)];
        t.act(p, { t: ['move', 'lose', 'show', 'doubt', 'block', 'swap', 'match', 'fly', 'spy', 'rumour', 'told', '__proto__'][Math.floor(rng() * 12)], n: rng() < 0.8 ? t.phase.n : any(), move: any(), to: any(), card: any(), char: any(), give: any(), deck: any(), i: any(), c: any() });
      } else {
        let done = false;
        for (const q of people) {
          if (off.has(q)) continue;
          const m = press(t.view(q), q, rng, style);
          if (m) { if (m.move) moves.add(m.move); assert.equal(t.act(q, m), undefined, `${m.t} in ${t.phase.name}`); done = true; break; }
        }
        const out = t.seats.filter(s => s.out && s.people.length);
        if (out.length && rng() < 0.05) { const s = out[Math.floor(rng() * out.length)], q = s.people[0]; t.act(q, { t: 'spy', to: t.live()[0].id }); t.act(q, { t: 'rumour', i: 1, to: t.live()[0].id, c: cast[0] }); }
        if (!done) t.late();
      }
    }
    check(t);
    assert.ok(t.live().length <= 1);
    longest = Math.max(longest, t.turns);
    for (const l of t.passed) assert.ok(NAMES.has(l.c));
  }
  for (const name of ['deal', 'turn', 'salfa', 'doubt', 'block', 'shield', 'lose', 'show', 'judge', 'swap', 'match', 'flip', 'burn', 'done', 'left']) assert.ok(seen.has(name), `${name} never happened`);
  assert.equal(moves.size, 15);
  console.log(`# longest round ${longest} turns, ${Math.round(steps / ROUNDS)} moments on average`);
});

test('the same seed plays the same round', () => {
  const play = () => {
    const rng = seeded(77), t = new Table({ seats: ['a', 'b', 'c'].map(id => ({ id, people: [id] })), times: timesFor(), rng });
    while (t.phase.name !== 'over') { const p = ['a', 'b', 'c'].find(q => press(t.view(q), q, () => 0.3)); if (p) t.act(p, press(t.view(p), p, rng)); else t.late(); }
    return JSON.stringify(t.log);
  };
  assert.equal(play(), play());
});
