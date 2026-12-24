import assert from 'node:assert/strict';
import test from 'node:test';
import { ROLES, SPECIALS } from '../public/js/shared/roles.js';
import { choose, count, deal, defaults, draw, flip, plan, suggest } from '../server/deal.js';
import { seeded } from '../server/dice.js';

const tally = cards => Object.fromEntries(count(cards));
const bad = cards => cards.filter(c => ROLES[c.role].team === 'mafia').length;

test('عدد المافيا المقترح: ٤–٦ واحد، ٧–٩ اثنين، ١٠–١٢ ثلاثة', () => {
  assert.deepEqual([4, 5, 6, 7, 8, 9, 10, 11, 12].map(suggest), [1, 1, 1, 2, 2, 2, 3, 3, 3]);
});

test('كلاسيك: مافيا ومحقق وطبيب والباقي مواطنين، لكل عدد من ٤ لـ١٢', () => {
  for (let n = 4; n <= 12; n++) {
    const set = defaults(), p = plan(set, n);
    assert.equal(p.why, null);
    assert.deepEqual(tally(draw(set, n)), { mafia: suggest(n), detective: 1, doctor: 1, citizen: n - suggest(n) - 2 });
  }
});

test('الزعيم ينحسب من عدد المافيا، مو زيادة عليهم', () => {
  const set = flip(defaults(), 'boss', true);
  assert.deepEqual(tally(draw(set, 5)), { boss: 1, detective: 1, doctor: 1, citizen: 2 });
  assert.deepEqual(tally(draw(set, 8)), { mafia: 1, boss: 1, detective: 1, doctor: 1, citizen: 4 });
});

test('كل شخصية تنشغل وتنطفي وحدها، والتشكيلة تصير «على ذوقكم» وترجع كلاسيك', () => {
  let set = defaults();
  for (const r of SPECIALS) {
    const on = flip(set, r, true), off = flip(set, r, false);
    assert.equal(draw(on, 9).filter(c => c.role === r).length, 1, r);
    assert.equal(draw(off, 9).filter(c => c.role === r).length, 0, r);
  }
  set = flip(set, 'doctor', false);
  assert.equal(set.preset, 'custom');
  assert.equal(flip(set, 'doctor', true).preset, 'classic');
});

test('المضيف يحدد العدد، واللعبة تگول إذا الورق ناقص لو زايد', () => {
  const set = { ...defaults(), citizens: 3 };
  assert.equal(plan(set, 6).why, null);
  assert.deepEqual([plan(set, 9).why, plan(set, 9).by], ['short', 2]); // 2 mafia + 2 + 3
  assert.deepEqual([plan(set, 5).why, plan(set, 5).by], ['over', 1]);
  assert.equal(plan({ ...defaults(), mafia: 3 }, 8).mafia, 3);
  assert.deepEqual([plan(defaults(), 3).why, plan(defaults(), 3).by], ['few', 1]);
});

test('المافيا ما تصير نص المحلة من البداية', () => {
  for (let n = 4; n <= 12; n++) for (const m of [0, 1, 5, 12]) {
    const p = plan({ ...defaults(), mafia: m }, n);
    assert.ok(p.mafia >= 1 && p.mafia < n / 2, `${m} of ${n} became ${p.mafia}`);
  }
});

test('عصابتين: عائلتين متساوية، وما تمشي بأقل من ١٠', () => {
  const set = choose(defaults(), 'gangs');
  assert.deepEqual([plan(set, 8).why, plan(set, 8).by], ['gangs', 2]);
  for (const n of [10, 11, 12]) {
    const cards = draw(set, n);
    assert.equal(cards.length, n);
    assert.equal(cards.filter(c => c.gang === 1).length, 2);
    assert.equal(cards.filter(c => c.gang === 2).length, 2);
    assert.equal(bad(cards), 4);
  }
  const bosses = draw(flip(set, 'boss', true), 12).filter(c => c.role === 'boss');
  assert.deepEqual(bosses.map(c => c.gang), [1, 2], 'a boss for each family');
});

test('مفاجأة: عدد صحيح دائماً، والزعيم ما يجي إلا إذا المحلة إلها ثنين يساعدوها', () => {
  const rng = seeded(7), set = choose(defaults(), 'surprise'), seen = new Set();
  for (let i = 0; i < 4000; i++) {
    const n = 4 + (i % 9), cards = draw(set, n, rng), t = tally(cards);
    assert.equal(cards.length, n);
    assert.equal(bad(cards), suggest(n));
    assert.ok(t.citizen >= 1);
    assert.ok(t.detective || t.doctor, 'somebody helps the village');
    if (t.boss) assert.ok(t.detective && t.doctor);
    seen.add(`${!!t.boss}${!!t.detective}${!!t.doctor}`);
  }
  assert.equal(seen.size, 4, 'boss with both, both, only the detective, only the doctor');
  const less = flip(set, 'boss', false);
  for (let i = 0; i < 300; i++) assert.ok(!tally(draw(less, 9, rng)).boss, 'only from those switched on');
});

test('التوزيع: ورقة وحدة لكل لاعب، وبالعدل', () => {
  const rng = seeded(3), ids = [...'abcdefgh'], cards = draw(defaults(), 8), hits = Object.fromEntries(ids.map(i => [i, 0]));
  const rounds = 24_000;
  for (let i = 0; i < rounds; i++) {
    const m = deal(ids, cards, rng);
    assert.deepEqual([...m.keys()], ids);
    assert.deepEqual(tally([...m.values()]), tally(cards));
    for (const [id, c] of m) if (c.role === 'mafia') hits[id]++;
  }
  for (const id of ids) assert.ok(Math.abs(hits[id] / rounds - 2 / 8) < 0.012, `${id}: ${hits[id] / rounds}`);
  assert.throws(() => deal(['a'], cards));
});

test('ماكو أرقام قوة بأي شخصية (ملغي بطلب صاحب اللعبة)', () => {
  for (const [r, role] of Object.entries(ROLES)) for (const v of Object.values(role)) assert.notEqual(typeof v, 'number', r);
});
