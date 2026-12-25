import assert from 'node:assert/strict';
import test from 'node:test';
import { seeded } from '../server/dice.js';
import { Oops } from '../server/game.js';
import { stain } from '../public/js/shared/marks.js';
import { EACH, PAUSE, isArm, roll } from '../server/throws.js';
import { table } from './table.js';

const ARMS = ['slipper', 'knife', 'gun', 'grenade'];
/** A table in the middle of the first day, one dead. */
const daylight = (n = 6, o) => {
  const t = table(n, o);
  t.act('r', 'start'); t.ref('night'); t.ref('pick', { step: 'mafia', id: t.has('citizen')[0] }); t.ref('day');
  return t;
};
const left = (t, id) => t.game.view(id).arms;

test('ثلاث رميات بكل نهار، حتى للميت والحكم، والصبح ترجع والوجوه تنظف', () => {
  const t = daylight(), dead = t.game.list.find(s => s.dead).id, other = t.ids.find(id => id !== 'r' && id !== dead);
  for (const id of ['r', dead, other]) {
    const to = id === 'r' ? dead : 'r';
    for (let i = EACH; i > 0; i--) { assert.equal(left(t, id), i); t.act(id, 'throw', { id: to, what: ARMS[i] }); }
    assert.equal(left(t, id), 0);
    assert.throws(() => t.act(id, 'throw', { id: to, what: 'knife' }), Oops);
  }
  assert.equal(t.game.flown, 3 * EACH);
  assert.ok(t.game.list.some(s => s.marks), 'faces show it');
  t.ref('night');
  t.act(other, 'throw', { id: 'r', what: 'knife' });
  assert.equal(t.game.flown, 3 * EACH, 'locked at night');
  t.ref('back');
  assert.equal(left(t, other), 0, 'a night by mistake gives nobody a new knife');
  assert.ok(t.game.list.some(s => s.marks), 'and washes nobody');
  t.ref('night'); t.ref('day');
  assert.equal(left(t, other), EACH);
  assert.ok(t.game.list.every(s => s.marks === ''));
  assert.deepEqual(t.game.view(other).air, []);
});

test('كل موبايل يشوف نفس الضربة، وما بيها ولا كلمة عن الورق', () => {
  const t = daylight(8);
  for (const id of t.ids.slice(0, 5)) for (const what of ARMS.slice(1)) t.act(id, 'throw', { id: t.ids[6], what });
  const seen = t.ids.map(id => { const v = t.game.view(id); return JSON.stringify([v.air, v.seats.map(s => s.marks)]); });
  assert.equal(new Set(seen).size, 1);
  for (const h of t.game.view('p1').air) {
    assert.deepEqual(Object.keys(h).sort(), ['at', 'did', 'from', 'mark', 'n', 'to', 'what']);
    assert.ok(t.ids.includes(h.at));
  }
  t.ref('night');
  for (const id of t.ids.slice(1)) for (const k of ['air', 'arms', 'seats']) assert.equal(t.game.view(id)[k], undefined, 'nothing of it at night');
});

test('الغلط بالرمي ما يضر أحد', () => {
  const t = daylight();
  for (const m of [{}, { id: 'p1' }, { id: 'p1', what: 'tank' }, { id: 'p1', what: '__proto__' }, { id: 'p1', what: ['knife'] }, { id: 'nobody', what: 'knife' }, { id: 'p2', what: 'knife' }]) assert.throws(() => t.act('p2', 'throw', m), Oops, JSON.stringify(m));
  assert.equal(t.game.flown, undefined);
  assert.equal(left(t, 'p2'), EACH);
  const u = table(5);
  u.act('r', 'start');
  u.act('p1', 'throw', { id: 'p2', what: 'knife' });
  assert.equal(u.game.flown, undefined, 'not while everybody looks at his card');
});

test('بالغرفة وبآخر اللعبة نشمر بلا عد، بس شوية شوية', () => {
  const t = table(4);
  for (let i = 0; i < 10; i++) { t.act('p1', 'throw', { id: 'p2', what: 'slipper' }); t.act('p1', 'throw', { id: 'p2', what: 'slipper' }); t.pass(PAUSE); }
  assert.equal(t.game.flown, 10);
  assert.equal(t.game.view('p1').arms, undefined);
  assert.ok(t.game.view('p1').air.length <= 8, 'only the last ones');
  t.act('r', 'start');
  assert.ok(t.game.list.every(s => !s.marks), 'everybody washes before the cards');
  t.ref('night'); t.ref('day');
  for (let i = 0; i < EACH; i++) t.act('p1', 'throw', { id: 'p2', what: 'slipper' });
  t.ref('over', { win: 'town' }); t.pass(PAUSE);
  const n = t.game.flown;
  t.act('p1', 'throw', { id: 'p2', what: 'slipper' });
  assert.equal(t.game.flown, n + 1);
});

test('شلون تنتهي: صايبة، لو دنّگ، لو الجار، لو رجعت، لو فارغ', () => {
  const rng = seeded(4), all = {};
  for (const what of ARMS) for (let i = 0; i < 600; i++) { const { did, mark } = roll(what, true, rng); ((all[what] ??= {})[did] ??= new Set()).add(mark); all[what].n = (all[what].n ?? 0) + (did === 'hit'); }
  assert.deepEqual(Object.keys(all.slipper).filter(k => k !== 'n').sort(), ['duck', 'hit', 'next']);
  assert.deepEqual(Object.keys(all.gun).filter(k => k !== 'n').sort(), ['back', 'dud', 'hit', 'next']);
  assert.deepEqual([...all.grenade.hit].sort(), ['b', 'p'], 'a bomb, or only fruit');
  assert.deepEqual([...all.grenade.duck, ...all.gun.dud], ['', '']);
  for (const what of ARMS) assert.ok(all[what].n > 350, `${what} mostly hits: ${all[what].n} of 600`);
  for (let i = 0; i < 300; i++) assert.notEqual(roll('knife', false, rng).did, 'next', 'no neighbour, nobody to hit');
  assert.deepEqual(['knife', 'tank', undefined, 'constructor'].map(isArm), [true, false, false, false]);
});

test('الوجه ما ينترس: الأثر الجديد ياخذ مكان القديم', () => {
  let m = '';
  for (const k of 'kkkkssbbpkh') m = stain(m, k);
  assert.equal([...m].filter(k => k === 'k').length, 3);
  assert.equal([...m].filter(k => k === 's').length, 2);
  assert.equal([...m].filter(k => k === 'b').length, 1);
  assert.equal(m.at(-1), 'h');
});

test('الوهمي يرد، بس على اللي ضربه، وبس بوقت الشمر', () => {
  const t = table(3);
  t.act('r', 'bots', { to: 6 });
  t.act('p1', 'throw', { id: 'b0', what: 'slipper' });
  t.pass(2000);
  assert.equal(t.game.flown, 2);
  const { from, to } = t.game.air.at(-1);
  assert.deepEqual([from, to], ['b0', 'p1']);
  t.pass(20_000);
  assert.equal(t.game.flown, 2, 'and that is that');
  t.act('p1', 'throw', { id: 'b0', what: 'slipper' });
  t.act('r', 'start');
  t.pass(2000);
  assert.equal(t.game.flown, 3, 'the game has begun');
});
