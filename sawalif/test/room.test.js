import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FACES } from '../public/art/faces.js';
import { Room } from '../server/room.js';
import { WORDS } from '../server/words.js';
import { seeded } from './helpers.js';

/** A room with a pretend clock: tick(ms) lets the time pass. */
function open(n = 3, { seed = 5 } = {}) {
  let now = 1000, k = 0;
  const timers = new Map(), sent = [];
  const clock = { now: () => now, speed: 1, set: (fn, ms) => { timers.set(++k, { fn, at: now + ms }); return k; }, clear: id => timers.delete(id) };
  const r = new Room({ code: '1234', clock, rng: seeded(seed), io: { room() {}, table() {}, fx: (e, to) => sent.push({ e, to }) } });
  r.tick = ms => {
    const end = now + ms;
    for (;;) {
      const next = [...timers].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      timers.delete(next[0]);
      now = Math.max(now, next[1].at);
      next[1].fn();
    }
    now = end;
  };
  r.sentFx = sent;
  for (let i = 0; i < n; i++) { r.join({ id: `p${i}`, name: `جار ${i}`, face: FACES[i].id }); r.connect(`p${i}`); }
  return r;
}
const go = (r, id, t, more = {}) => r.play(id, { t, n: r.table.phase.n, ...more });

test('faces and names stay apart', () => {
  const r = open(1);
  const a = r.join({ id: 'x', name: 'جار ٠', face: FACES[0].id }), b = r.join({ id: 'y', name: '  جار   0 ', face: 'nobody' });
  assert.notEqual(a.face, FACES[0].id);
  assert.equal(new Set(r.list.map(p => p.face)).size, 3);
  assert.equal(new Set(r.list.map(p => p.name)).size, 3);
  assert.ok(b.name);
  assert.equal(r.join({ id: 'z' }).name, 'جار بلا اسم');
});

test('twelve fit in, the thirteenth does not', () => {
  const r = open(12);
  assert.throws(() => r.join({ id: 'late', name: 'متأخر' }), /متروسة/);
});

test('up to six live alone; seven to twelve share six houses, and the host can move them', () => {
  const r = open(6);
  assert.deepEqual(r.houses().map(h => h.length), [1, 1, 1, 1, 1, 1]);
  const s = open(9);
  assert.deepEqual(s.houses().map(h => h.length), [2, 2, 2, 1, 1, 1]);
  assert.deepEqual(s.houses()[0], ['p0', 'p6']);
  s.places('p0', 'p6', 'p1');
  assert.deepEqual(s.houses()[0], ['p0', 'p1']);
  assert.throws(() => s.places('p3', 'p0', 'p1'), /المضيف/);
  s.mix('p0');
  assert.equal(new Set(s.order).size, 9);
});

test('only the host changes settings, only to what is on the list', () => {
  const r = open(4);
  assert.throws(() => r.settings('p1', { turn: 60 }), /المضيف/);
  r.settings('p0', { turn: 60, doubt: 7, salfa: 'yes', swap: true });
  assert.deepEqual(r.set, { turn: 60, doubt: 5, salfa: true, swap: true, sides: false });
  r.settings('p0', { sides: true });
  assert.equal(r.set.swap, false);
  r.settings('p0', null);
});

test('a round runs by itself when nobody presses anything, and the winner starts the next one', () => {
  const r = open(3);
  r.start('p0');
  assert.equal(r.stage, 'play');
  for (let i = 0; i < 400 && r.stage === 'play'; i++) r.tick(30_000);
  assert.equal(r.stage, 'over');
  const w = r.table.seat(r.table.winner).people[0];
  assert.equal(r.champion, w);
  r.start('p0');
  r.tick(4000);
  assert.equal(r.table.seat(r.table.phase.seat).people[0], w);
  assert.equal(r.round, 2);
});

test('the round holds its breath while no phone is on, and goes on from the same second', () => {
  const r = open(2);
  r.start('p0');
  r.tick(3400);
  assert.equal(r.table.phase.name, 'turn');
  r.tick(10_000);
  const n = r.table.phase.n;
  r.disconnect('p0');
  r.disconnect('p1');
  r.tick(600_000);
  assert.equal(r.table.phase.n, n);
  r.connect('p1');
  assert.equal(r.tableFor('p1', true).t, 10_000);
  r.tick(19_000);
  assert.equal(r.table.phase.n, n);
  r.tick(2000);
  assert.notEqual(r.table.phase.n, n);
});

test('a dark phone comes back to its seat and its cards', () => {
  const r = open(3);
  r.settings('p0', { salfa: false });
  r.start('p0');
  r.tick(3400);
  const before = r.tableFor('p2', true).me.hand;
  r.disconnect('p2');
  r.tick(5000);
  r.connect('p2');
  assert.deepEqual(r.tableFor('p2', true).me.hand, before);
});

test('the crown moves on when the host stays dark, at once when the host leaves', () => {
  const r = open(3);
  r.disconnect('p0');
  r.tick(20_000);
  assert.equal(r.host, 'p0');
  r.tick(6000);
  assert.equal(r.host, 'p1');
  r.leave('p1');
  assert.equal(r.host, 'p2');
  r.connect('p0');
  r.crown('p2', 'p0');
  assert.equal(r.host, 'p0');
});

test('somebody who joins during a round waits and sees no cards', () => {
  const r = open(3);
  r.start('p0');
  r.join({ id: 'late', name: 'متأخر' });
  r.connect('late');
  const v = r.tableFor('late', true);
  assert.equal(v.me, undefined);
  assert.equal(v.seats.length, 3);
  assert.deepEqual(r.play('late', { t: 'move', move: 'work', n: v.phase.n }), { late: 'watch' });
});

test('noses and grudges last longer than a round', () => {
  const r = open(2);
  r.settings('p0', { salfa: false });
  r.start('p0');
  r.tick(3400);
  const who = r.table.seat(r.table.phase.seat).people[0], other = who === 'p0' ? 'p1' : 'p0';
  // claim something this hand does not have
  const lie = { tax: 'shaykh', steal: 'harami', swap: 'mtayrchi' }, move = Object.keys(lie).find(m => !r.table.seatOf(who).hand.some(c => c.char === lie[m]));
  go(r, who, 'move', { move, to: r.table.seatOf(other).id });
  go(r, other, 'doubt');
  r.tick(5000);
  assert.equal(r.who(who).nose, 1);
  assert.equal(r.roomFor(who).grudges[other]?.lie, undefined);
  r.tick(18_000);
  assert.equal(r.roomFor(who).grudges[other].lie, 1);
  r.stop();
  r.lobby('p0');
  assert.equal(r.who(who).nose, 1);
});

test('the word bag goes through everything before a word comes again, and new words come soon', () => {
  const r = open(2);
  const seen = Array.from({ length: WORDS.length }, () => r.nextWord());
  assert.equal(new Set(seen).size, WORDS.length);
  assert.equal(r.addWords('p0', 'خالي أبو حسين، ثلاجة\nخالي أبو حسين\n  \n'), 1);
  assert.deepEqual(r.extra, ['خالي أبو حسين']);
  const next = Array.from({ length: 12 }, () => r.nextWord());
  assert.ok(next.includes('خالي أبو حسين'));
  assert.equal(r.roomFor('p1').words, undefined);
  r.dropWord('p0', 'خالي أبو حسين');
  assert.equal(r.extra.length, 0);
});

test('slippers land on people in the room only, and leave marks everybody gets', () => {
  const r = open(3);
  r.toss('p0', { to: 'p0', what: 'slipper' });
  r.toss('p0', { to: 'nobody', what: 'slipper' });
  r.toss('p0', { to: 'p1', what: 'bomb' });
  assert.equal(r.sentFx.length, 0);
  for (let i = 0; i < 6; i++) r.toss('p0', { to: 'p1', what: 'tomato' });
  assert.equal(r.sentFx.length, 6);
  assert.match(r.who('p1').hurt, /t/);
  assert.equal(r.sentFx.at(-1).e.now, r.who('p1').hurt);
  r.start('p0');
  assert.equal(r.who('p1').hurt, '');
});

test('two in a house whisper, and nobody else hears it', () => {
  const r = open(7);
  r.start('p0');
  r.whisper('p0', 'عدنا الشيخ');
  assert.deepEqual(r.sentFx.map(x => x.to).sort(), ['p0', 'p6']);
  r.whisper('p1', 'وحدي بالبيت');
  assert.equal(r.sentFx.length, 2);
  assert.equal(r.tableFor('p6', true).chat.length, 1);
  assert.equal(r.tableFor('p1', true).chat, undefined);
});

test('the log goes out in pieces, and whole to a phone that comes back', () => {
  const r = open(3);
  r.settings('p0', { salfa: false });
  r.start('p0');
  r.tick(3400);
  const p = r.table.seat(r.table.phase.seat).people[0];
  go(r, p, 'move', { move: 'work' });
  const a = r.tableFor('p1').log;
  assert.equal(a.from, 0);
  assert.ok(a.list.length);
  assert.deepEqual(r.tableFor('p1').log, { from: a.list.length, list: [] });
  assert.equal(r.tableFor('p1', true).log.from, 0);
});

test('two sides need four houses', () => {
  const r = open(3);
  r.settings('p0', { sides: true });
  r.start('p0');
  assert.equal(r.table.sides, false);
  const s = open(5);
  s.settings('p0', { sides: true });
  s.start('p0');
  assert.equal(s.table.sides, true);
  assert.equal(s.tableFor('p0', true).box, 0);
});
