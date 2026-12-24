// The word bank is half of the fun, so its promises are tested: enough words, none twice, none too long.
import assert from 'node:assert/strict';
import test from 'node:test';
import { loadBank } from '../server/bank.js';
import { LINES, headline } from '../server/news.js';
import { same } from '../server/text.js';
import { CATS, LIMITS, bend, count } from '../public/js/shared.js';

const bank = loadBank();

test('every category holds enough words, short enough for a card', () => {
  for (const c of CATS) {
    const words = bank.words[c.id];
    assert.ok(words.length >= (c.adult ? 50 : 100), `${c.id}: ${words.length}`);
    for (const w of words) assert.ok([...w].length <= LIMITS.word, `${c.id}: ${w}`);
  }
});

test('no word twice, not even spelled another way or in another category', () => {
  const seen = new Map();
  for (const c of CATS) for (const w of bank.words[c.id]) {
    const k = same(w);
    assert.ok(!seen.has(k), `«${w}» in ${c.id} and «${seen.get(k)}»`);
    seen.set(k, `${w} (${c.id})`);
  }
});

test('every category has helper questions of both kinds', () => {
  for (const id of ['general', ...CATS.map(c => c.id)]) {
    const q = bank.questions[id];
    assert.ok(q.useful.length >= 10 && q.silly.length >= 10, id);
    assert.equal(new Set([...q.useful, ...q.silly]).size, q.useful.length + q.silly.length, id);
  }
});

test('dares and headlines leave no brackets behind, for him and for her', () => {
  assert.ok(bank.dares.length >= 50);
  assert.equal(new Set(bank.dares).size, bank.dares.length);
  for (const d of bank.dares) for (const g of ['m', 'f']) assert.doesNotMatch(bend(d, g), /[[\]|]/, d);
  assert.equal(bend('جاوب[|ي] علي[ك|چ]', 'f'), 'جاوبي عليچ');
  assert.equal(bend('جاوب[|ي] علي[ك|چ]', 'm'), 'جاوب عليك');

  const round = mode => ({ mode, outsider: 'o', accused: 'a', crazy: 'c', lawyer: 'l', word: 'دولمة', players: ['o', 'a', 'c', 'l'] });
  const kinds = {
    caught: { ...round('normal'), accused: 'o', crazy: null, lawyer: null }, word: { ...round('normal'), accused: 'o', guessedWord: true, crazy: null, lawyer: null },
    innocent: { ...round('normal'), crazy: null, lawyer: null }, tie: { ...round('normal'), accused: null, crazy: null, lawyer: null },
    crazy: { ...round('crazy'), accused: 'c', lawyer: null }, lawyer: { ...round('lawyer'), crazy: null }, allout: round('allout'), allin: round('allin'), each: round('each'),
  };
  assert.deepEqual(Object.keys(kinds).sort(), Object.keys(LINES).sort());
  for (const [kind, r] of Object.entries(kinds)) for (const g of ['m', 'f']) for (let i = 0; i < LINES[kind].length; i++) {
    const h = headline(r, id => ({ name: id.toUpperCase(), g }), () => (i + 0.5) / LINES[kind].length);
    assert.ok(LINES[kind].includes(h.line), `${kind} took a line from another shelf`);
    assert.doesNotMatch(h.text, /[[\]{}|]|undefined|null/, h.text);
  }
});

test('counted words follow the number', () => {
  const v = n => count(n, 'صوت واحد', 'صوتين', 'أصوات', 'صوت');
  assert.deepEqual([1, 2, 3, 10, 11, 100, 103, 119].map(v), ['صوت واحد', 'صوتين', '٣ أصوات', '١٠ أصوات', '١١ صوت', '١٠٠ صوت', '١٠٣ أصوات', '١١٩ صوت']);
});
