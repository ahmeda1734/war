import test from 'node:test';
import assert from 'node:assert/strict';
import { best, bridge, makeChain, pickMode, score, shuffle, suspense, tally } from '../server/rules.js';
import { countPlan, revealPlan, num, latin } from '../public/js/shared.js';
import { dice } from './helpers.js';

const ids = n => Array.from({ length: n }, (_, i) => `p${i + 1}`);

test('question chain: everybody asks once, is asked once, never themselves', () => {
  for (let n = 2; n <= 12; n++) {
    for (let s = 0; s < 40; s++) {
      const c = makeChain(ids(n), new Set(), dice(s * 31 + n));
      assert.equal(c.length, n);
      assert.equal(new Set(c.map(x => x[0])).size, n);
      assert.equal(new Set(c.map(x => x[1])).size, n);
      assert.ok(c.every(([a, b]) => a !== b));
      // whoever answers asks next
      for (let i = 1; i < n; i++) assert.equal(c[i][0], c[i - 1][1]);
    }
  }
});

test('question chain: no pair from the round before when there are enough people', () => {
  for (let n = 5; n <= 12; n++) {
    let prev = new Set();
    const rng = dice(n);
    for (let round = 0; round < 60; round++) {
      const c = makeChain(ids(n), prev, rng).map(x => x.join('>'));
      assert.equal(c.filter(x => prev.has(x)).length, 0, `n=${n} round=${round}`);
      prev = new Set(c);
    }
  }
  // three people have only two possible circles, so they simply alternate
  let prev = new Set();
  const rng = dice(3);
  for (let round = 0; round < 20; round++) {
    const c = makeChain(ids(3), prev, rng).map(x => x.join('>'));
    assert.equal(c.filter(x => prev.has(x)).length, 0);
    prev = new Set(c);
  }
});

test('question chain is not always the same circle', () => {
  const rng = dice(5), seen = new Set();
  for (let i = 0; i < 200; i++) seen.add(makeChain(ids(5), new Set(), rng).map(x => x.join('>')).sort().join());
  assert.equal(seen.size, 24); // (5-1)! circles, all reachable
});

test('somebody leaves in the middle of the questions: the chain closes over the gap', () => {
  const t = [['a', 'b'], ['b', 'c'], ['c', 'd'], ['d', 'a']].map(([a, b]) => ({ a, b, lap: 1 }));
  assert.deepEqual(bridge(t, 0, 'c').map(x => x.a + x.b), ['ab', 'bd', 'da']);
  assert.deepEqual(bridge(t, 1, 'c').map(x => x.a + x.b), ['ab', 'bd', 'da']);
  assert.deepEqual(bridge(t, 2, 'c').map(x => x.a + x.b), ['ab', 'bc', 'da']);
  assert.deepEqual(bridge(t, 3, 'a').map(x => x.a + x.b), ['ab', 'bc', 'cd']);
  const two = [['a', 'b'], ['b', 'a']].map(([a, b]) => ({ a, b, lap: 1 }));
  assert.deepEqual(bridge(two, 0, 'b'), []);
});

test('modes: how often they come, and "everybody out" at most once in ten rounds', () => {
  for (const [freq, p] of [['low', 0.25], ['half', 0.5], ['high', 0.8]]) {
    const rng = dice(99);
    let last = null, lastAllOut = -Infinity, special = 0;
    const rounds = [], N = 20000;
    for (let round = 1; round <= N; round++) {
      const m = pickMode({ enabled: ['allout', 'allin', 'each', 'crazy', 'lawyer'], freq, players: 6, catSize: 100, round, lastAllOut, last }, rng);
      if (m === 'allout') lastAllOut = round;
      if (m !== 'normal') { last = m; special++; }
      rounds.push(m);
    }
    assert.ok(Math.abs(special / N - p) < 0.02, `${freq}: ${special / N}`);
    const outs = rounds.map((m, i) => (m === 'allout' ? i : -1)).filter(i => i >= 0);
    assert.ok(outs.length > 50, 'it does happen');
    for (let i = 1; i < outs.length; i++) assert.ok(outs[i] - outs[i - 1] >= 10);
    for (const m of ['allin', 'each', 'crazy', 'lawyer']) assert.ok(rounds.filter(x => x === m).length > outs.length, `${m} is commoner than allout`);
  }
});

test('modes: only what the host switched on and the table can carry', () => {
  const rng = dice(4);
  const draw = o => new Set(Array.from({ length: 500 }, (_, i) => pickMode({ enabled: [], freq: 'high', players: 6, catSize: 100, round: i * 20, ...o }, rng)));
  assert.deepEqual([...draw({})], ['normal']);
  assert.deepEqual([...draw({ enabled: ['crazy'] })].sort(), ['crazy', 'normal']);
  assert.deepEqual([...draw({ enabled: ['crazy', 'lawyer'], players: 3 })], ['normal']);
  assert.deepEqual([...draw({ enabled: ['each'], catSize: 5 })], ['normal']);
});

const votes = o => new Map(Object.entries(o));
const sum = (r, p) => r.pts.get(p).reduce((s, x) => s + x.n, 0);
const base = { mode: 'normal', players: ['o', 'a', 'b', 'c'], outsider: 'o', crazy: null, lawyer: null, modeGuess: new Map() };

test('points: outsider caught, wrong word', () => {
  const r = score({ ...base, votes: [votes({ o: 'a', a: 'o', b: 'o', c: 'a' })], accused: 'o', guessedWord: false });
  assert.deepEqual(['o', 'a', 'b', 'c'].map(p => sum(r, p)), [0, 1, 1, 0]);
});
test('points: outsider caught but finds the word', () => {
  const r = score({ ...base, votes: [votes({ o: 'a', a: 'o', b: 'o', c: 'o' })], accused: 'o', guessedWord: true });
  assert.deepEqual(['o', 'a', 'b', 'c'].map(p => sum(r, p)), [2, 1, 1, 1]);
});
test('points: outsider gets away', () => {
  const r = score({ ...base, votes: [votes({ o: 'a', a: 'o', b: 'a', c: 'a' })], accused: 'a', guessedWord: false });
  assert.deepEqual(['o', 'a', 'b', 'c'].map(p => sum(r, p)), [3, 1, 0, 0]);
});
test('points: a tie that never breaks lets the outsider go', () => {
  const r = score({ ...base, votes: [votes({ o: 'a', a: 'o' }), votes({ o: 'a', a: 'o' })], candidates2: ['o', 'a'], accused: null, guessedWord: false });
  assert.equal(sum(r, 'o'), 3);
  assert.equal(sum(r, 'a'), 1);
});
test('points: in a second vote the last word counts, unless the outsider was not on it', () => {
  // right first, changed their mind to wrong
  let r = score({ ...base, votes: [votes({ a: 'o', b: 'a', c: 'a', o: 'a' }), votes({ a: 'o', b: 'o', c: 'a', o: 'a' })], candidates2: ['o', 'a'], accused: 'o', guessedWord: false });
  assert.deepEqual(['a', 'b', 'c'].map(p => sum(r, p)), [1, 1, 0]);
  r = score({ ...base, votes: [votes({ a: 'o', b: 'a' }), votes({ a: 'b', b: 'a' })], candidates2: ['a', 'b'], accused: 'a', guessedWord: false });
  assert.equal(sum(r, 'a'), 1, 'the first vote was right and the second had no outsider to pick');
});
test('points: the lunatic wants to be thrown out', () => {
  const m = { ...base, mode: 'crazy', crazy: 'c' };
  let r = score({ ...m, votes: [votes({ o: 'c', a: 'c', b: 'c', c: 'o' })], accused: 'c', guessedWord: false });
  assert.equal(sum(r, 'c'), 5, '+4 for being thrown out and +1 for a right vote');
  assert.equal(sum(r, 'o'), 3);
  r = score({ ...m, votes: [votes({ o: 'c', a: 'o', b: 'o', c: 'a' })], accused: 'o', guessedWord: false });
  assert.equal(sum(r, 'c'), 0);
});
test('points: the lawyer wins with the client and earns nothing from voting', () => {
  const m = { ...base, mode: 'lawyer', lawyer: 'c' };
  let r = score({ ...m, votes: [votes({ o: 'a', a: 'b', b: 'a', c: 'a' })], accused: 'a', guessedWord: false });
  assert.deepEqual([sum(r, 'o'), sum(r, 'c')], [3, 3]);
  r = score({ ...m, votes: [votes({ o: 'a', a: 'o', b: 'o', c: 'o' })], accused: 'o', guessedWord: false });
  assert.equal(sum(r, 'c'), 0, 'voting for your own client pays nothing');
  assert.ok(r.right.has('c'));
});
test('points: guessing the mode, and who may not', () => {
  const g = votes({ o: 'lawyer', a: 'crazy', b: 'lawyer', c: 'lawyer' });
  const r = score({ ...base, mode: 'lawyer', lawyer: 'c', votes: [votes({ a: 'b', b: 'a', c: 'a', o: 'a' })], accused: 'a', guessedWord: false, modeGuess: g });
  assert.equal(sum(r, 'b'), 2);
  assert.equal(sum(r, 'a'), -1);
  assert.equal(sum(r, 'o'), 3 + 2);
  assert.equal(sum(r, 'c'), 3, 'the lawyer knows the mode, so no bonus');
});
test('points: rounds without an outsider pay for the mode guess only', () => {
  for (const mode of ['allout', 'allin', 'each']) {
    const r = score({ ...base, mode, outsider: null, votes: [votes({ o: 'a', a: 'o', b: 'o', c: 'o' })], accused: 'o', guessedWord: false, modeGuess: votes({ a: mode, b: 'crazy' }) });
    assert.deepEqual(['o', 'a', 'b', 'c'].map(p => sum(r, p)), [0, 2, -1, 0]);
  }
});

test('ballots are read so that the winner is only clear at the end', () => {
  for (let s = 0; s < 200; s++) {
    const rng = dice(s), people = ids(3 + (s % 10));
    const v = new Map(people.map(p => [p, shuffle(people.filter(x => x !== p), rng)[0]]));
    const order = suspense(v, rng), { n, top } = tally(v);
    assert.equal(order.length, people.length);
    for (const [k, c] of n) assert.equal(order.filter(x => x === k).length, c);
    if (top.length === 1) assert.equal(order.at(-1), top[0]);
    // nobody runs away early: each name comes up once before any name comes up twice
    // (the winner's last ballot is held back, so a winner with one vote is the exception)
    const early = order.slice(0, [...n.keys()].filter(k => !(k === top[0] && n.get(k) === 1)).length);
    assert.equal(new Set(early).size, early.length);
  }
});

test('timelines: beats are in order and end after the last one', () => {
  for (const accused of ['a', null]) for (const caught of [true, false]) for (const mode of ['normal', 'crazy']) {
    if (caught && !accused) continue;
    const { beats, end } = revealPlan({ accused, caught, mode });
    beats.reduce((t, b) => { assert.ok(b.at >= t); return b.at; }, 0);
    assert.ok(end > beats.at(-1).at + 1500 && end < 16_000);
  }
  assert.ok(countPlan(12).end < 13_000, 'twelve ballots do not take forever');
});

test('titles need a positive number and can be shared', () => {
  const people = [{ id: 'a', x: 2 }, { id: 'b', x: 2 }, { id: 'c', x: 0 }];
  assert.deepEqual(best(people, p => p.x), { ids: ['a', 'b'], n: 2 });
  assert.equal(best(people, () => 0), null);
});

test('digits', () => {
  assert.equal(num(-12), '−١٢');
  assert.equal(latin('٤٨٢٧'), '4827');
  assert.equal(latin('۴۸۲۷'), '4827');
});
