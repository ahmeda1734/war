// Every drawing is code, so a typo is a broken face. And what a slipper does to one.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ALL } from '../public/characters/index.js';
import { back, bust } from '../public/art/cards.js';
import { FACES, MOOD_NAMES, NOSE_MAX, face, nose, peeper, portrait, reach } from '../public/art/faces.js';
import { hang, marks } from '../public/art/hurt.js';
import { svg } from '../public/art/ink.js';
import { head, lockup } from '../public/art/logo.js';
import { many, strike } from '../public/shared/hurt.js';
import { PLAIN, SIDES } from '../public/shared/moves.js';
import { bend } from '../public/shared/say.js';
import { seeded } from './helpers.js';

/** Tags open and close in order, no number got lost on the way, and nothing is loaded from anywhere. */
function sound(s, what) {
  assert.doesNotMatch(s, /undefined|NaN|null|\[object|Infinity/, what);
  assert.doesNotMatch(s, /href="(?!#)|<image|<script|url\((?!#)/, what);
  const open = [];
  for (const [, end, tag, , self] of s.matchAll(/<(\/?)([a-zA-Z]+)((?:"[^"]*"|[^">])*?)(\/?)>/g)) {
    if (self) continue;
    if (end) assert.equal(open.pop(), tag, `${what}: </${tag}>`); else open.push(tag);
  }
  assert.deepEqual(open, [], what);
}

test('every neighbour in every mood, with every nose', () => {
  assert.ok(FACES.length >= 12, 'twelve players need twelve faces');
  assert.equal(new Set(FACES.map(f => f.id)).size, FACES.length);
  assert.equal(new Set(FACES.map(f => f.name)).size, FACES.length);
  for (const f of FACES) {
    assert.match(f.g, /^[mf]$/, f.id);
    for (const m of MOOD_NAMES) sound(portrait(f.id, m, 0), `${f.id} ${m}`);
    for (let n = 0; n <= NOSE_MAX + 1; n++) for (const flip of [false, true]) sound(svg(nose(f.id, n, flip)), `${f.id} nose ${n}`);
    sound(svg(face(f.id, 'laugh', { crown: true })), `${f.id} crown`);
  }
  assert.ok(FACES.some(f => f.g === 'f') && FACES.some(f => f.g === 'm'));
  [peeper(), peeper(true), lockup(), head('smug', 3)].forEach((s, i) => sound(s, `piece ${i}`));
});

test('a nose grows with every lie, and one ring counts each of them', () => {
  for (let n = 1; n < NOSE_MAX; n++) assert.ok(reach(n + 1) > reach(n));
  assert.equal(reach(NOSE_MAX + 3), reach(NOSE_MAX));
  const rings = n => nose('barber', n).split('opacity=".55"').length - 1;
  for (let n = 1; n <= NOSE_MAX; n++) assert.equal(rings(n), n);
});

test('the same face twice on a page does not share its clip paths', () => {
  const ids = s => [...s.matchAll(/ id="([^"]+)"/g)].map(x => x[1]);
  const two = [...ids(portrait('hajji', 'calm')), ...ids(portrait('hajji', 'calm'))];
  assert.ok(two.length >= 2);
  assert.equal(new Set(two).size, two.length);
});

test('every character has a picture, a name, a rule and moves that say what they do', () => {
  sound(back, 'the back of a card');
  const moves = new Set();
  for (const c of ALL) {
    sound(bust(c.id), c.id);
    assert.match(c.name, /^[\u0600-\u06ff ]{3,14}$/, c.id);
    assert.ok(c.rule.length > 12 && c.tint.length === 2 && ['money', 'cards', 'always'].includes(c.kind), c.id);
    for (const m of c.moves) {
      assert.ok(!moves.has(m.id), `two moves called ${m.id}`);
      moves.add(m.id);
      assert.ok(m.line && m.say, `${c.id} ${m.id}`);
      fits(m, 21);
    }
  }
  // three of the last kind stand side by side, so their buttons are narrower
  for (const m of PLAIN) fits(m, 21);
  for (const m of SIDES) fits(m, 16);
});
/** The line under the name on a button, for him and for her. */
const fits = (m, most) => { for (const g of ['m', 'f']) { const s = bend(m.line, g); assert.ok(s.length > 3 && s.length <= most && !/[[\]|]/.test(s), `${m.id}: «${s}» does not fit on a button`); } };

const hit = (whats, { nose: n = 0, seed = 1, from = '' } = {}) => {
  const rng = seeded(seed), did = [];
  let m = from;
  for (const w of whats) { const x = strike(m, w, n, rng); m = x.marks; did.push(x.did); }
  return { marks: m, did };
};

test('a storm of throws never leaves more on a face than there is room for, and all of it can be drawn', () => {
  const MOST = { s: 3, k: 1, e: 2, t: 4, b: 1, r: 1 }, rng = seeded(3);
  for (let i = 0; i < 400; i++) {
    const f = FACES[i % FACES.length].id, long = Math.floor(rng() * (NOSE_MAX + 1));
    let m = '';
    for (let k = 0; k < 30; k++) {
      const what = ['slipper', 'slipper', 'tomato', 'rose'][Math.floor(rng() * 4)], old = m, x = strike(m, what, long, rng);
      m = x.marks;
      for (const c of m) assert.ok(many(m, c) <= MOST[c], `${m}: ${c}`);
      if (m.includes('k')) assert.ok(long >= 2, 'a slipper hangs on a short nose');
      if (what === 'rose' && old.replace('r', '')) assert.equal(m.length, old.length - 1, 'a rose heals exactly one thing');
      else if (what !== 'rose') assert.ok(!m.includes('r'), 'no flower survives');
      if (k % 6 === 0) { sound(svg(marks(f, m)), `${f} ${m}`); sound(svg(hang(f, m, long, k % 2 === 0)), `${f} ${m} ${long}`); }
    }
  }
});

test('slippers pile up and come down; roses take everything back', () => {
  let fell = 0;
  for (let seed = 1; seed < 40; seed++) if (hit(Array(20).fill('slipper'), { seed }).did.includes('x')) fell++;
  assert.ok(fell > 30, `${fell} piles came down`);
  const { marks: m } = hit(['slipper', 'tomato', 'slipper', 'tomato', 'slipper']);
  assert.equal(m.length, 5);
  const healed = hit(Array(5).fill('rose'), { from: m });
  assert.equal(healed.marks, '');
  assert.ok(healed.did.every(d => d[0] === '-'));
  assert.deepEqual(hit(['rose', 'rose']), { marks: 'r', did: ['r', ''] });
});
