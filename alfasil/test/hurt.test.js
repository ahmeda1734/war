// What a slipper does to a face, how it is drawn, and what is said about it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { draw, piece, randomFace } from '../public/js/faces.js';
import { many, strike, tidy, wash } from '../public/js/hurt.js';
import { ending, hitLine } from '../public/js/lines.js';
import { S } from '../public/js/store.js';
import { dice } from './helpers.js';

const MOST = { h: 1, s: 3, e: 2, n: 1, m: 2, g: 2, d: 1, t: 4, c: 1, l: 1, r: 2 };
const THINGS = ['slipper', 'tomato', 'rose'], MOODS = ['', 'laugh', 'shock', 'sad', 'sus', 'sweat', 'sleep', 'dizzy', 'cool', 'angry', 'love'];
const hit = (face, whats, seed = 1) => { const rng = dice(seed); let marks = ''; const did = []; for (const w of whats) { const x = strike(face, marks, w, rng); ({ marks } = x); did.push(x.did); } return { marks, did }; };

test('a face only loses what it has: no hair, no shmagh and no headscarf ever comes off', () => {
  const rng = dice(7);
  for (let n = 0; n < 700; n++) {
    const f = randomFace(), [, eyes, mouth, top] = [...f].map(x => parseInt(x, 36));
    let marks = '';
    for (let i = 0; i < 26; i++) {
      const what = THINGS[Math.floor(rng() * (n % 2 ? 3 : 2))], old = marks;
      ({ marks } = strike(f, marks, what, rng));
      for (const k of marks) assert.ok(many(marks, k) <= MOST[k], `${f} ${marks}: ${k}`);
      if (marks.includes('h')) assert.ok([2, 4, 10, 11, 12, 13, 15].includes(top), `${f} has no hat to lose`);
      if (marks.includes('g')) assert.ok([5, 6].includes(eyes), `${f} wears no glasses`);
      if (marks.includes('m')) assert.ok([3, 4].includes(mouth), `${f} has no moustache`);
      if (marks.includes('d')) assert.ok([1, 5, 6, 10].includes(mouth), `${f} shows no teeth`);
      if (what === 'rose' && old.replaceAll('r', '')) assert.equal(marks.length, old.length - 1, 'a rose heals exactly one thing');
    }
  }
});

test('the order everybody waits for: hat, slipper on the head, black eye; red glasses, crooked glasses, no glasses', () => {
  for (let seed = 1; seed < 40; seed++) {
    const { did } = hit('1532', ['slipper', 'slipper', 'slipper'], seed);
    assert.equal(did[0], 'h');
    assert.deepEqual(did.slice(1).sort(), ['e', 's']);
    assert.deepEqual(hit('1532', ['tomato', 'tomato', 'tomato', 'tomato', 'tomato', 'tomato', 'tomato', 'tomato'], seed).did, ['t', 't', 'g', 'g', 't', 't', 'c', '']);
  }
  // the pile grows to three and comes down
  let fell = 0;
  for (let seed = 1; seed < 40; seed++) if (hit('0000', Array(20).fill('slipper'), seed).did.includes('x')) fell++;
  assert.ok(fell > 30, `${fell} piles came down`);
});

test('roses bring everything back, and then stay behind the ear until the next slipper', () => {
  const { marks } = hit('1532', Array(9).fill('slipper'));
  let left = marks, n = 0;
  while (left) { const x = strike('1532', left, 'rose'); assert.equal(x.did, `-${left.at(-1)}`); left = x.marks; n++; }
  assert.equal(n, marks.length);
  assert.deepEqual(hit('1532', ['rose', 'rose', 'rose']), { marks: 'rr', did: ['r', 'r', ''] });
  assert.equal(strike('0000', 'rr', 'slipper', () => 0).marks, 'rs');
});

test('a new round starts clean, with a plaster for whoever had it bad', () => {
  assert.equal(wash(''), '');
  assert.equal(wash('hse'), '');
  assert.equal(wash('rr'), '');
  assert.equal(wash('hsett'), 'p');
  assert.equal(wash('p'), '');
});

test('every beaten face can be drawn, in every mood and costume', () => {
  const rng = dice(3);
  for (let i = 0; i < 900; i++) {
    const f = randomFace(), marks = hit(f, Array.from({ length: Math.floor(rng() * 14) }, () => THINGS[Math.floor(rng() * 2.3)]), i + 1).marks;
    const art = draw(f, MOODS[i % MOODS.length], i % 9 ? '' : ['crown', 'fox', 'victim', 'crazy', 'target'][(i / 9) % 5], marks);
    assert.doesNotMatch(art, /undefined|NaN|null/, `${f} ${marks}`);
    // whatever is on the string is on the picture
    if (i % 9 && many(marks, 's')) assert.notEqual(art, draw(f, MOODS[i % MOODS.length], '', marks.replaceAll('s', '')), `${f} ${marks}`);
    for (const k of 'hgmdr') { const [part, x, y] = piece(k, f, marks); assert.doesNotMatch(part, /undefined|NaN/); assert.ok(x > 0 && y > 0); }
  }
  assert.equal(draw('0002', '', '', 'she'), draw('0002', '', '', 'ehs'), 'the order of the hits does not matter to the picture');
  assert.equal(tidy('she'), 'ehs');
});

test('there are words for every hit, about him, about her and to the one who was hit', () => {
  S.v = { me: 'me', code: '1234', players: [] };
  const seen = new Set(), rng = dice(11);
  for (let i = 0; i < 500; i++) {
    const face = randomFace();
    let marks = '';
    for (let k = 0; k < 24; k++) {
      const what = THINGS[Math.floor(rng() * 3)], x = strike(face, marks, what, rng);
      ({ marks } = x);
      for (const id of ['me', 'other']) for (const g of ['m', 'f']) {
        const line = hitLine({ id, face, g }, { what, did: x.did, now: marks });
        assert.ok(line && !/undefined|[[\]|]/.test(line), `${x.did}: ${line}`);
        if (x.did) assert.ok(!/ما بقى مكان|كافي ورد/.test(line), `nothing to say about ${x.did}`);
      }
      seen.add(x.did);
    }
  }
  for (const k of ['h', 's', 'x', 'e', 'n', 'm', 'g', 'd', 't', 'c', 'r', '', '-h', '-s', '-e', '-n', '-m', '-g', '-d', '-t', '-c', '-l']) assert.ok(seen.has(k), `«${k}» came up`);
  S.v = null;
});

test('the end of a round names the one who was out, and the joke moves on every time', () => {
  const people = [['o', 'm'], ['q', 'f'], ['a', 'm'], ['b', 'f']].map(([id, g]) => ({ id, g, name: id, face: '0000' }));
  S.v = { me: 'a', code: '4821', players: people };
  const ends = {
    'fooled, somebody else out': { mode: 'normal', accused: 'a' }, 'fooled, a tie': { mode: 'normal', accused: null },
    'fooled, the lunatic out': { mode: 'crazy', crazy: 'b', accused: 'b' }, 'fooled, with a lawyer': { mode: 'lawyer', lawyer: 'b', accused: 'a' },
    caught: { mode: 'normal', caught: true },
  };
  for (const [what, r] of Object.entries(ends)) for (const outsider of ['o', 'q']) for (const guessed of [false, true]) {
    const res = { ...r, outsider, accused: r.caught ? outsider : r.accused }, lines = [];
    for (let nth = 0; nth < 4; nth++) {
      const { title, line } = ending({ ...res, nth }, guessed);
      assert.equal(title, outsider === 'o' ? 'هو اللي برا السالفة' : 'هي اللي برا السالفة');
      assert.doesNotMatch(line, /undefined|[[\]|]/, what);
      lines.push(line);
    }
    assert.equal(new Set(lines).size, 4, `${what}: four rounds, four jokes`);
    if (!r.caught) assert.match(lines[0], outsider === 'o' ? /^فازكم الفاصل، إنتو فاصلين أكثر منه/ : /^فازتكم الفاصلة، إنتو فاصلين أكثر منها/);
  }
  for (const mode of ['allout', 'allin', 'each']) {
    const [x, y] = [0, 1].map(nth => ending({ mode, outsider: null, nth }));
    assert.equal(x.title, y.title);
    assert.notEqual(x.line, y.line);
  }
  S.v = null;
});
