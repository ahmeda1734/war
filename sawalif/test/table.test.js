import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rig, total } from './helpers.js';

const S = 'shaykh', H = 'harami', K = 'harbaka', M = 'mtayrchi', J = 'hajjiya';
const abc = { a: [S, H], b: [K, M], c: [J, J] };

test('a round starts with two cards, two dinars and the rest in the deck', () => {
  const t = rig(abc);
  assert.equal(t.deck.length, 9);
  assert.equal(total(t), 15);
  assert.deepEqual(t.seats.map(s => s.coins), [2, 2, 2]);
  assert.equal(t.phase.name, 'turn');
  assert.equal(t.phase.ms, 30_000);
});

test('work gives a dinar and nobody is asked', () => {
  const t = rig(abc).go('a', 'move', { move: 'work' });
  assert.equal(t.phase.name, 'done');
  assert.equal(t.seat('a').coins, 3);
  t.late();
  assert.equal(t.phase.seat, 'b');
});

test('a turn that runs out of time works, and with ten dinars it makes a scandal', () => {
  const t = rig(abc);
  t.late();
  assert.equal(t.seat('a').coins, 3);
  const r = rig(abc, { coins: { a: 10 } });
  r.late();
  assert.equal(r.seat('a').coins, 3);
  assert.equal(r.phase.name, 'lose');
  assert.ok(['b', 'c'].includes(r.phase.seat));
});

test('ten dinars or more: only a scandal is possible', () => {
  const t = rig(abc, { coins: { a: 10 } });
  assert.equal(t.no('a', 'move', { move: 'tax' }), 'no');
  assert.equal(t.no('a', 'move', { move: 'work' }), 'no');
  assert.deepEqual(t.options(t.seat('a')).filter(o => !o.no).map(o => o.id), ['scandal']);
  t.go('a', 'move', { move: 'scandal', to: 'b' });
  assert.equal(t.phase.name, 'lose');
  t.go('b', 'lose', { card: t.card('b', K) });
  assert.deepEqual(t.seat('b').burned, [K]);
  assert.equal(t.seat('a').coins, 3);
});

test('only the one whose turn it is moves, and only what can be paid', () => {
  const t = rig(abc);
  assert.equal(t.no('b', 'move', { move: 'work' }), 'no');
  assert.equal(t.no('a', 'move', { move: 'scandal', to: 'b' }), 'no');
  assert.equal(t.no('a', 'move', { move: 'hit', to: 'b' }), 'no');
  assert.equal(t.no('a', 'move', { move: 'steal', to: 'a' }), 'no');
  assert.equal(t.no('a', 'move', { move: 'steal' }), 'no');
  assert.equal(t.no('a', 'move', { move: 'nonsense' }), 'no');
  assert.equal(t.act('a', { t: 'move', move: 'work', n: 1 }), 'late');
  assert.equal(t.act('stranger', { t: 'move', move: 'work', n: 2 }), 'watch');
});

test('a claim nobody doubts goes through, true or not, and only a lie is written down', () => {
  const t = rig(abc).go('a', 'move', { move: 'tax' });
  assert.equal(t.phase.name, 'doubt');
  t.pass();
  assert.equal(t.seat('a').coins, 5);
  assert.equal(t.passed.length, 0);
  t.late();
  t.go('b', 'move', { move: 'tax' }).pass();
  assert.equal(t.seat('b').coins, 5);
  assert.equal(t.passed.length, 1);
  assert.deepEqual(t.passed[0].had, [K, M]);
  assert.equal(t.stats.b.lies, 1);
});

test('nobody waits once everybody here let it go; a dark phone is not waited for', () => {
  const t = rig(abc, { off: new Set(['c']) }).go('a', 'move', { move: 'tax' });
  t.go('b', 'pass');
  assert.equal(t.phase.name, 'done');
});

test('doubting a true claim costs the one who shouted; the claimant gets a new card and the move goes on', () => {
  const t = rig(abc).go('a', 'move', { move: 'tax' }).go('b', 'doubt');
  assert.equal(t.phase.name, 'flip');
  assert.equal(t.phase.truth, true);
  assert.equal(t.stats.b.doubts, 1);
  const old = t.card('a', S);
  t.late();
  assert.equal(t.phase.name, 'lose');
  assert.equal(t.phase.seat, 'b');
  assert.ok(!t.seat('a').hand.some(c => c.uid === old));
  t.go('b', 'lose', { card: t.card('b', M) });
  assert.equal(t.phase.name, 'burn');
  t.late();
  assert.equal(t.seat('a').coins, 5);
  assert.equal(total(t), 15);
});

test('two of the same card: only one of them goes back', () => {
  const t = rig({ a: [S, S], b: [K, M] }).go('a', 'move', { move: 'tax' }).go('b', 'doubt');
  const keep = t.seat('a').hand[1].uid;
  t.late();
  assert.equal(t.seat('a').hand[1].uid, keep);
  assert.equal(t.seat('a').hand.length, 2);
});

test('a lie that is caught: the card burns, the move is off, the nose grows, what was paid comes back', () => {
  const t = rig({ a: [S, H], b: [K, M], c: [J, J] }, { coins: { a: 3 } }).go('a', 'move', { move: 'hit', to: 'c' });
  assert.equal(t.seat('a').coins, 0);
  t.go('b', 'doubt');
  assert.equal(t.phase.truth, false);
  assert.equal(t.phase.nose, 'a');
  assert.ok(!t.heard.some(h => h.kind === 'lie'));
  t.late();
  assert.ok(t.heard.some(h => h.kind === 'lie' && h.data === 'a'));
  t.go('a', 'lose', { card: t.card('a', H) }).late();
  assert.equal(t.seat('a').coins, 3);
  assert.equal(t.chars('c').length, 2);
  assert.equal(t.phase.seat, 'b');
});

test('the first shout counts, the second is too late', () => {
  const t = rig(abc).go('a', 'move', { move: 'tax' });
  const n = t.phase.n;
  assert.equal(t.act('c', { t: 'doubt', n }), undefined);
  assert.equal(t.act('b', { t: 'doubt', n }), 'late');
  assert.equal(t.phase.by, 'c');
});

test('a loan can be stopped by any neighbour who claims to be the sheikh', () => {
  const t = rig(abc).go('a', 'move', { move: 'debt' });
  assert.equal(t.phase.name, 'block');
  assert.deepEqual(t.phase.who, ['b', 'c']);
  assert.deepEqual(t.phase.chars, [S]);
  assert.equal(t.no('b', 'block', { char: J }), 'no');
  t.go('b', 'block', { char: S });
  assert.equal(t.phase.name, 'doubt');
  assert.deepEqual(t.phase.who, ['a', 'c']);
  t.pass();
  assert.equal(t.phase.name, 'done');
  assert.equal(t.seat('a').coins, 2);
  assert.equal(t.passed.length, 1);
  assert.equal(t.passed[0].block, true);
});

test('a false stop: the stopper burns a card and the move goes on', () => {
  const t = rig(abc).go('a', 'move', { move: 'debt' }).go('b', 'block', { char: S }).go('c', 'doubt').wait('lose');
  assert.equal(t.phase.seat, 'b');
  t.late();
  assert.equal(t.phase.name, 'burn');
  t.late();
  assert.equal(t.seat('a').coins, 4);
});

test('a true stop that is doubted: the shouter burns a card and the money that was paid is gone', () => {
  const t = rig(abc, { coins: { a: 3 } });
  t.seat('a').hand[1].char = K; t.deck[t.deck.indexOf(K)] = H;
  t.go('a', 'move', { move: 'hit', to: 'c' }).pass();
  assert.equal(t.phase.name, 'block');
  assert.deepEqual(t.phase.who, ['c']);
  t.go('c', 'block', { char: J }).go('a', 'doubt').wait('lose');
  assert.equal(t.phase.seat, 'a');
  t.late();
  t.late();
  assert.equal(t.phase.name, 'done');
  assert.equal(t.seat('a').coins, 0);
  assert.equal(t.seat('c').hand.length, 2);
  assert.equal(total(t), 15);
});

test('stealing takes two, or one when there is only one, and cannot be done to somebody with nothing', () => {
  const t = rig(abc, { coins: { b: 1, c: 0 } });
  assert.deepEqual(t.options(t.seat('a')).find(o => o.id === 'steal').to, ['b']);
  t.go('a', 'move', { move: 'steal', to: 'b' }).pass();
  assert.deepEqual(t.phase.chars, [H, M]);
  t.pass();
  assert.equal(t.seat('a').coins, 3);
  assert.equal(t.seat('b').coins, 0);
});

test('one neighbour can lose both cards in one turn', () => {
  // the target lies about the lady who stops him, is caught, and is then hit
  const t = rig({ a: [K, S], b: [H, M], c: [J, J] }, { coins: { a: 3 } });
  t.go('a', 'move', { move: 'hit', to: 'b' }).pass().go('b', 'block', { char: J }).go('c', 'doubt').wait('lose').late();
  assert.equal(t.phase.name, 'burn');
  t.late();
  assert.equal(t.seat('b').hand.length, 0);
  assert.ok(t.seat('b').out);
  assert.equal(t.seat('b').coins, 0);
  assert.deepEqual(t.view('c').seats[1].burned.length, 2);
});

test('a target who is finished by a wrong shout takes the move with it, and the money stays paid', () => {
  const t = rig({ a: [K, S], b: [H], c: [J, J] }, { coins: { a: 3 } });
  t.go('a', 'move', { move: 'hit', to: 'b' }).go('b', 'doubt').wait('burn');
  assert.ok(t.seat('b').out);
  t.late();
  assert.equal(t.phase.name, 'turn');
  assert.equal(t.phase.seat, 'c');
  assert.equal(t.seat('a').coins, 0);
});

test('the pigeon keeper sees the card its owner picked, and nobody else does', () => {
  const t = rig({ a: [M, S], b: [K, H], c: [J, J] }).go('a', 'move', { move: 'peek', to: 'b' }).pass();
  assert.equal(t.phase.name, 'show');
  assert.equal(t.no('a', 'show', { card: t.card('b', K) }), 'no');
  const old = t.card('b', H);
  t.go('b', 'show', { card: old });
  assert.equal(t.phase.name, 'judge');
  assert.equal(t.view('a').phase.secret.char, H);
  assert.equal(t.view('b').phase.secret, undefined);
  assert.ok(!JSON.stringify(t.view('c')).includes(`"${H}"}`));
  t.go('a', 'fly');
  assert.equal(t.seat('b').hand.length, 2);
  assert.ok(!t.seat('b').hand.some(c => c.uid === old));
  assert.equal(total(t), 15);
  const k = rig({ a: [M, S], b: [K, H], c: [J, J] }).go('a', 'move', { move: 'peek', to: 'b' }).pass().wait('judge').go('a', 'keep');
  assert.deepEqual(k.chars('b'), [K, H].sort());
});

test('the pigeon keeper draws a card and gives back any of the three', () => {
  const t = rig(abc).go('a', 'move', { move: 'swap' }).pass();
  assert.equal(t.phase.name, 'swap');
  assert.equal(total(t), 15);
  const drawn = t.view('a').phase.secret.card;
  assert.equal(t.view('b').phase.secret, undefined);
  assert.equal(t.view('b').seats[0].cards, 2);
  t.go('a', 'swap', { card: t.card('a', S) });
  assert.ok(t.seat('a').hand.some(c => c.uid === drawn.uid));
  assert.equal(t.seat('a').hand.length, 2);
  assert.equal(total(t), 15);
  const k = rig(abc).go('a', 'move', { move: 'swap' }).pass();
  k.late();
  assert.deepEqual(k.chars('a'), [H, S].sort());
  assert.equal(total(k), 15);
});

test('a story comes before the drum, with a word only its house sees until the drum begins', () => {
  const t = rig(abc, { salfa: true, word: () => 'ثلاجة' }).go('a', 'move', { move: 'tax' });
  assert.equal(t.phase.name, 'salfa');
  assert.equal(t.view('a').phase.secret.word, 'ثلاجة');
  assert.ok(!JSON.stringify(t.view('b')).includes('ثلاجة'));
  assert.equal(t.no('b', 'told'), 'no');
  t.go('a', 'told');
  assert.equal(t.phase.name, 'doubt');
  assert.equal(t.view('b').phase.claim.word, 'ثلاجة');
});

test('whoever is out looks through the shutters once a lap and starts one rumour, unnamed', () => {
  const t = rig({ a: [K, S], b: [H], c: [J, J] }, { coins: { a: 7 } }).go('a', 'move', { move: 'scandal', to: 'b' }).wait('turn');
  assert.ok(t.seat('b').out);
  assert.equal(t.act('a', { t: 'spy', to: 'c' }), 'no');
  assert.equal(t.act('b', { t: 'spy', to: 'c' }), undefined);
  assert.deepEqual(t.view('b').me.seen.map(x => [x.to, x.char]), [['c', J]]);
  assert.equal(t.act('b', { t: 'spy', to: 'c' }), 'no');
  assert.equal(t.act('b', { t: 'rumour', i: 0, to: 'a', c: H }), undefined);
  assert.equal(t.act('b', { t: 'rumour', i: 0, to: 'a', c: H }), 'no');
  const line = t.log.find(x => x.k === 'rumour');
  assert.deepEqual(Object.keys(line).sort(), ['c', 'i', 'k', 'to']);
  t.go('c', 'move', { move: 'work' }).wait('turn');
  assert.equal(t.phase.seat, 'a');
  assert.equal(t.act('b', { t: 'spy', to: 'a' }), undefined);
});

test('somebody who moves away burns their cards at the end of the turn', () => {
  const t = rig(abc);
  t.leave('c');
  assert.equal(t.phase.name, 'turn');
  t.go('a', 'move', { move: 'work' }).late();
  assert.equal(t.phase.name, 'left');
  assert.deepEqual(t.seat('c').burned, [J, J]);
  t.late();
  assert.equal(t.phase.seat, 'b');
  t.leave('b');
  t.wait('over');
  assert.equal(t.winner, 'a');
  assert.equal(total(t), 15);
});

test('whoever walks out in the middle of the own turn does not go to work first', () => {
  const t = rig(abc), n = t.log.length;
  t.leave('a');
  assert.equal(t.phase.name, 'left');
  assert.deepEqual(t.log.slice(n).map(e => e.k).filter(k => k !== 'out'), ['left']);
  t.late();
  assert.equal(t.phase.seat, 'b');
});

test('the last house with a card wins, and only then the lies come out', () => {
  const t = rig({ a: [K, S], b: [H] }, { coins: { a: 7 } });
  t.go('a', 'move', { move: 'scandal', to: 'b' });
  assert.equal(t.view('b').lies, undefined);
  t.wait('over');
  assert.equal(t.view('b').winner, 'a');
  assert.ok(Array.isArray(t.view('b').lies));
});

/* ---------- houses ---------- */

test('two in a house share everything, take turns deciding, and the first to press answers', () => {
  const t = rig(abc, { houses: { a: ['x', 'y'] } });
  assert.deepEqual(t.view('x').me.hand, t.view('y').me.hand);
  assert.equal(t.view('y').me.decider, 'x');
  assert.equal(t.no('y', 'move', { move: 'work' }), 'no');
  t.go('x', 'move', { move: 'work' }).late();
  t.go('b', 'move', { move: 'tax' }).go('x', 'pass');
  assert.equal(t.phase.name, 'doubt');
  t.go('y', 'doubt').wait('lose');
  assert.equal(t.phase.seat, 'b');
  t.wait('turn');
  t.late();
  t.wait('turn');
  assert.equal(t.phase.seat, 'a');
  assert.equal(t.view('x').me.decider, 'y');
});

test('the partner covers for a dark phone, and stays when the other one leaves', () => {
  const off = new Set(['x']);
  const t = rig(abc, { houses: { a: ['x', 'y'] }, off }).go('y', 'move', { move: 'work' });
  t.leave('x');
  t.wait('turn');
  assert.ok(!t.seat('a').gone);
  assert.equal(t.seat('a').hand.length, 2);
});

/* ---------- more characters ---------- */

test('a loan nobody can stop when neither the sheikh nor the man with connections plays', () => {
  const t = rig({ a: [H, K], b: [M, J] }, { cast: ['harami', 'mudharib', 'harbaka', 'mtayrchi', 'hajjiya'] }).go('a', 'move', { move: 'debt' });
  assert.equal(t.phase.name, 'done');
  assert.equal(t.seat('a').coins, 4);
});

test('the generator man takes a dinar from everybody who did not save themselves', () => {
  const cast = ['shaykh', 'muwallida', 'harbaka', 'mtayrchi', 'hajjiya'], G = 'muwallida';
  const t = rig({ a: [G, S], b: [G, M], c: [J, J], d: [K, K] }, { cast, coins: { d: 0 } }).go('a', 'move', { move: 'collect' }).pass();
  assert.equal(t.phase.name, 'shield');
  assert.deepEqual(t.phase.who, ['b', 'c']);
  t.go('b', 'block', { char: G }).go('c', 'block', { char: G });
  assert.equal(t.phase.claim.seat, 'b');
  t.pass();
  assert.equal(t.phase.claim.seat, 'c');
  t.go('d', 'doubt').wait('burn').late();
  assert.equal(t.phase.name, 'done');
  assert.deepEqual(t.seats.map(s => s.coins), [3, 2, 1, 0]);
});

test('the gambler doubles what he has up to five, and pays everything to whoever catches him', () => {
  const cast = ['shaykh', 'mudharib', 'harbaka', 'mtayrchi', 'hajjiya'], G = 'mudharib';
  const t = rig({ a: [G, S], b: [K, M] }, { cast, coins: { a: 7 } }).go('a', 'move', { move: 'gamble' }).pass();
  assert.equal(t.seat('a').coins, 12);
  const l = rig({ a: [K, S], b: [K, M] }, { cast, coins: { a: 4 } }).go('a', 'move', { move: 'gamble' }).go('b', 'doubt').wait('lose');
  assert.equal(l.seat('a').coins, 0);
  assert.equal(l.seat('b').coins, 6);
});

test('the man with connections takes three and gives one away', () => {
  const cast = ['shaykh', 'wasta', 'harbaka', 'mtayrchi', 'hajjiya'];
  const t = rig({ a: [K, S], b: [K, M], c: [J, J] }, { cast }).go('a', 'move', { move: 'favour', to: 'c' }).pass();
  assert.deepEqual(t.seats.map(s => s.coins), [4, 2, 3]);
  const d = rig({ a: [K, S], b: [K, M] }, { cast }).go('a', 'move', { move: 'debt' });
  assert.deepEqual(d.phase.chars.sort(), ['shaykh', 'wasta']);
});

test('the matchmaker keeps at most one new card and gives one back to its owner', () => {
  const cast = ['shaykh', 'harami', 'harbaka', 'khattaba', 'hajjiya'], X = 'khattaba';
  const t = rig({ a: [X, S], b: [K, H], c: [J, J] }, { cast }).go('a', 'move', { move: 'match', to: 'b' }).pass();
  assert.equal(t.phase.name, 'block');
  assert.deepEqual(t.phase.chars, [X]);
  t.go('b', 'pass').go('b', 'show', { card: t.card('b', K) });
  assert.equal(t.phase.name, 'match');
  const { got, drew } = t.view('a').phase.secret;
  assert.equal(got.char, K);
  assert.equal(t.view('b').phase.secret, undefined);
  assert.equal(total(t), 15);
  assert.equal(t.no('a', 'match', { give: t.card('a', X), deck: t.card('a', S) }), 'no');
  assert.equal(t.no('a', 'match', { give: got.uid, deck: got.uid }), 'no');
  t.go('a', 'match', { give: t.card('a', S), deck: drew.uid });
  assert.deepEqual(t.chars('a'), [K, X].sort());
  assert.deepEqual(t.chars('b'), [H, S].sort());
  assert.equal(total(t), 15);
  const l = rig({ a: [X, S], b: [K, H], c: [J, J] }, { cast }).go('a', 'move', { move: 'match', to: 'b' }).pass().go('b', 'pass').wait('match');
  l.late();
  assert.deepEqual([l.chars('a'), l.chars('b')], [[X, S].sort(), [K, H].sort()]);
  assert.equal(total(l), 15);
});

/* ---------- two sides ---------- */

const four = { a: [S, H], b: [K, M], c: [J, J], d: [K, H] };
test('two sides: no harm and no stopping inside a side while the other side has anybody', () => {
  const t = rig(four, { sides: true, coins: { a: 7 } });
  assert.deepEqual(t.seats.map(s => s.side), [0, 1, 0, 1]);
  assert.deepEqual(t.options(t.seat('a')).find(o => o.id === 'steal').to, ['b', 'd']);
  assert.deepEqual(t.options(t.seat('a')).find(o => o.id === 'scandal').to, ['b', 'd']);
  t.go('a', 'move', { move: 'debt' });
  assert.deepEqual(t.phase.who, ['b', 'd']);
  t.pass().late();
  t.go('b', 'move', { move: 'tax' });
  assert.deepEqual(t.phase.who, ['a', 'c', 'd']);
});

test('crossing over pays into the box, and when a side is empty everybody is alone', () => {
  const t = rig(four, { sides: true }).go('a', 'move', { move: 'cross' });
  assert.equal(t.box, 1);
  assert.equal(t.seat('a').side, 1);
  t.late();
  t.go('b', 'move', { move: 'drag', to: 'c' });
  assert.equal(t.box, 3);
  assert.deepEqual(t.seats.map(s => s.side), [1, 1, 1, 1]);
  t.late();
  assert.deepEqual(t.options(t.seat('c')).find(o => o.id === 'steal').to, ['a', 'd']);
});

test('taking the box: a wrong doubt shows the whole hand and changes it, a right one leaves the box', () => {
  const t = rig(four, { sides: true });
  assert.equal(t.options(t.seat('a')).find(o => o.id === 'box').no, 'when');
  t.box = 4;
  t.go('a', 'move', { move: 'box' }).go('c', 'doubt');
  assert.equal(t.phase.truth, false);
  t.wait('lose').late();
  t.wait('turn');
  assert.equal(t.box, 4);
  const uids = t.seat('b').hand.map(c => c.uid);
  t.go('b', 'move', { move: 'box' }).go('d', 'doubt');
  assert.equal(t.phase.truth, true);
  assert.deepEqual(t.view('c').phase.hand.sort(), [K, M].sort());
  t.wait('burn').late();
  assert.equal(t.box, 0);
  assert.equal(t.seat('b').coins, 6);
  assert.ok(!t.seat('b').hand.some(c => uids.includes(c.uid)));
  assert.equal(total(t), 15);
});
