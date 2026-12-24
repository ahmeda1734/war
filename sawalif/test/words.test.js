// What the game says: no holes, no brackets left over, both for him and for her.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ALL, BASE, CHAR, newCast } from '../public/characters/index.js';
import * as L from '../public/js/lines.js';
import { S, house, who, you } from '../public/js/store.js';
import { LIMITS, timesFor } from '../public/shared/beats.js';
import { PLAIN, SIDES } from '../public/shared/moves.js';
import { bend, clean, code, count, fill, latin, num, same, walk } from '../public/shared/say.js';
import { Table } from '../server/table.js';
import { WORDS } from '../server/words.js';
import { press } from './bot.js';
import { seeded } from './helpers.js';

test('numbers and counting', () => {
  assert.equal(num(4827), '٤٨٢٧');
  assert.equal(num(-1), '−١');
  assert.equal(latin('٤٨٢٧ ۴۸'), '4827 48');
  assert.equal(count(1, 'دينار', 'دينارين', 'دنانير', 'دينار'), 'دينار');
  assert.deepEqual([2, 3, 10, 11, 100, 103].map(n => count(n, 'دينار', 'دينارين', 'دنانير', 'دينار')), ['دينارين', '٣ دنانير', '١٠ دنانير', '١١ دينار', '١٠٠ دينار', '١٠٣ دنانير']);
  for (const [typed, want] of [['٤٨٢٧', '4827'], ['۴۸۲۷', '4827'], [' 48 27 ', '4827'], ['482', ''], ['48271', ''], ['', ''], [null, ''], [{}, '']]) assert.equal(code(typed), want);
});

test('him, her, and names that cannot turn a line around', () => {
  assert.equal(bend('جاوب[|ي] علي[ك|چ]', 'f'), 'جاوبي عليچ');
  assert.equal(bend('جاوب[|ي] علي[ك|چ]', 'm'), 'جاوب عليك');
  assert.equal(fill('{a} [a:راح|راحت] ل{b}', { a: { name: 'Sara', g: 'f' }, b: { name: 'علي', g: 'm' } }), '\u2068Sara\u2069 راحت ل\u2068علي\u2069');
});

test('what people type is cleaned, and cut by letters and not by bytes', () => {
  assert.equal(clean('  علي \u202e\n  حسين \u0000', 14), 'علي حسين');
  assert.equal(clean('👨‍👩‍👧‍👦👨‍👩‍👧‍👦👨‍👩‍👧‍👦', 2).length > 2, true);
  assert.equal(clean('x'.repeat(500), 14), 'x'.repeat(14));
  for (const x of [null, undefined, 5, {}, []]) assert.equal(clean(x, 5), '');
  assert.ok(same('إشاعة') === same('اشاعه') && same('چاي ') === same('چاي'));
});

test('a joke comes back only after all the others', () => {
  const list = ['a', 'b', 'c', 'd'];
  for (const room of ['1234', '9999']) assert.equal(new Set([0, 1, 2, 3].map(n => walk(list, n, room))).size, 4);
  assert.equal(walk(list, 0, 'x'), 'a');
});

test('a hundred words for the story, all different and short enough', () => {
  assert.ok(WORDS.length >= 100, `${WORDS.length} words`);
  assert.equal(new Set(WORDS.map(same)).size, WORDS.length);
  for (const w of WORDS) { assert.equal(clean(w, LIMITS.word), w); assert.doesNotMatch(w, /[a-z0-9]/i, w); }
});

/* ---------- everything the phones say about whole rounds ---------- */

const HIM = 'effendi', HER = 'bibi';
const HOLES = /undefined|NaN|null|\[object|[{}[\]|]/;
const whole = (s, what) => { assert.equal(typeof s, 'string', what); assert.ok(s.trim().length > 1, `${what}: nothing`); assert.doesNotMatch(s, HOLES, `${what}: ${s}`); };

test('every line of the log, every claim and every grudge reads well, for him and for her', () => {
  const kinds = new Set(), claims = new Set();
  for (let r = 0; r < 260; r++) {
    const rng = seeded(900 + r), n = 2 + (r % 11), sides = n >= 4 && r % 3 === 0, people = Array.from({ length: n }, (_, i) => `p${i}`), cast = sides || r % 2 ? BASE : newCast(rng);
    const seats = Array.from({ length: Math.min(6, n) }, (_, i) => ({ id: `h${i}`, people: people.filter((_, k) => k % 6 === i) }));
    const t = new Table({ seats, cast, sides, salfa: r % 2 === 0, times: timesFor(), rng, word: () => 'كبة' });
    S.room = { code: '1234', me: 'p0', host: 'p0', round: r, people: people.map((id, i) => ({ id, name: `اسم${i}`, face: (i + r) % 2 ? HIM : HER, on: true, nose: i, hurt: '' })) };
    let guard = 0;
    while (t.phase.name !== 'over' && guard++ < 4000) {
      S.t = t.view('p0');
      const a = S.t.phase.act ?? {}, c = S.t.phase.claim;
      if (c) { const [i, what] = L.claimOf(c, a); whole(i, 'claim'); claims.add(`${c.char}|${a.move}|${!!c.block}`); if (what) whole(what, 'claim'); }
      const p = people.find(q => press(t.view(q), q, () => 0.4));
      const out = t.seats.find(s => s.out && s.people.length);
      if (out && t.live().length && rng() < 0.2) { t.act(out.people[0], { t: 'spy', to: t.live()[0].id }); t.act(out.people[0], { t: 'rumour', i: Math.floor(rng() * 12), to: t.live()[0].id, c: cast[1] }); }
      if (rng() < 0.004) t.leave(people[Math.floor(rng() * n)]);
      if (p && rng() < 0.93) t.act(p, press(t.view(p), p, rng, { bold: 0.8, doubt: 0.2, block: 0.6 })); else t.late();
    }
    for (const e of t.log) { kinds.add(e.k); whole(L.logLine(e), e.k); }
    for (const s of t.seats) whole(house(s.id).name, 'house');
  }
  for (const k of ['act', 'late', 'earn', 'steal', 'doubt', 'true', 'lie', 'back', 'block', 'stopped', 'burn', 'out', 'left', 'cross', 'drag', 'box', 'kept', 'fly', 'swap', 'spy', 'collect', 'lost', 'favour', 'match', 'rumour']) assert.ok(kinds.has(k), `${k} never came up`);
  assert.ok(claims.size >= 14, `${claims.size} different claims`);
});

test('the game speaks to whoever holds the phone as the face they chose, in a room and at the door', () => {
  for (const [face, want] of [[HIM, 'دير بالك!'], [HER, 'ديري بالچ!']]) {
    S.room = null;
    S.me = { name: 'أمل', face };
    assert.equal(you('دير[|ي] بال[ك|چ]!'), want);
    S.me = null;
    S.room = { code: '1234', me: 'a', people: [{ id: 'a', name: 'أمل', face }, { id: 'b', name: 'نور', face: HER }] };
    assert.equal(you('دير[|ي] بال[ك|چ]!'), want);
    const said = [...Object.values(L.NO), ...[...PLAIN, ...SIDES, ...ALL.flatMap(c => c.moves)].flatMap(m => [m.line, m.ask, m.you])].filter(Boolean);
    for (const s of said) whole(you(s).replace('{n}', 'دينار').replace('{to}', 'نور'), s);
    for (const s of said) if (face === HER) assert.doesNotMatch(you(s), /(?:من|فلوس|غير|طرف|عند|إل)ك(?![\u0621-\u064a])/, `${s}: still speaks to him`);
  }
});

test('grudges, throws, titles and the jokes of every moment', () => {
  const face = g => (g === 'f' ? HER : HIM);
  assert.deepEqual(['m', 'f'].map(g => { S.room = { code: '1', me: 'a', people: [{ id: 'a', name: 'أ', face: face(g) }] }; return who('a').g; }), ['m', 'f']);
  for (const g of ['m', 'f']) for (const mine of ['m', 'f']) {
    S.room = { code: '1234', me: 'a', people: [{ id: 'a', name: 'أمل', face: face(mine) }, { id: 'b', name: 'نور', face: face(g) }], grudges: { b: { steal: 3, hit: 2, scandal: 1, lie: 1, fly: 1, stop: 1, drag: 1, collect: 2, match: 1 } } };
    const list = L.grudges('b');
    assert.equal(list.length, 9);
    list.forEach(s => whole(s, 'grudge'));
    for (const did of ['s', 'k', 'e', 't', 'x', 'r', '-s', 'o', '']) for (let i = 0; i < 5; i++) whole(L.hitLine(who('b'), { from: 'a', to: 'b', did, now: 's'.repeat(i) }), `throw ${did}`);
    for (const l of [L.THINKS, L.HEAR]) l.forEach(s => whole(L.line(s, { p: who('b') }), s));
    for (const l of [L.SWEAT, L.PASSED, L.TRUTH, L.LIES, L.WON, L.WAKING, L.LOST, L.DOTS, ...Object.values(L.BURNT)]) l.forEach(s => whole(L.line(bend(s, g)), s));
    for (const T of Object.values(L.TITLES)) for (const n of [1, 2, 3, 12]) { [bend(T.name, g), T.many[0]].forEach(s => whole(s, 'title')); [bend(T.line, g), T.many[1]].forEach(s => whole(s.replace('{n}', T.n(n)), 'title')); }
  }
  S.t = { seats: [{ id: 'h0', people: ['b'], folk: ['b'] }], me: null, phase: {} };
  for (let i = 0; i < 12; i++) for (const c of ALL) whole(L.rumour(i, 'h0', c.id), 'rumour');
  for (const c of ALL) whole(CHAR[c.id].rule, c.id);
});
