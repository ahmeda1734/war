import assert from 'node:assert/strict';
import test from 'node:test';
import { seeded } from '../server/dice.js';
import { Rooms } from '../server/rooms.js';

const soon = () => new Promise(r => setImmediate(() => setImmediate(r)));
const WHO = { name: 'علي', face: '0000', g: 'm' };
/** Rooms with pretend phones: `got` is everything that was sent to each of them. */
function house() {
  const got = {}, dropped = [];
  const rooms = new Rooms({ rng: seeded(4), send: (s, e, d) => (got[s] ??= []).push([e, JSON.parse(JSON.stringify(d))]), drop: (s, why) => dropped.push([s, why]) });
  return { rooms, got, dropped, last: s => got[s].at(-1)[1] };
}

test('غرفة برمز من أربع أرقام، تنفتح بالأرقام العربية هم', () => {
  const { rooms } = house(), a = rooms.create(WHO);
  assert.match(a.code, /^[1-9]\d{3}$/);
  const arabic = a.code.replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  assert.equal(rooms.join(` ${arabic} `, { ...WHO, name: 'نور' }).code, a.code);
  assert.throws(() => rooms.join('0000', WHO), e => e.gone);
  for (const x of [null, undefined, {}, 5, '__proto__']) assert.throws(() => rooms.join(x, WHO), /ماكو غرفة/);
  rooms.stop();
});

test('كل موبايل يوصله الشي مرة وحدة بكل تغيير، ونسخته هو', async () => {
  const { rooms, got, last } = house(), a = rooms.create(WHO), seats = [a];
  for (let i = 1; i < 6; i++) seats.push(rooms.join(a.code, { ...WHO, name: `لاعب ${i}` }));
  seats.forEach((s, i) => rooms.attach(s.code, s.key, `s${i}`));
  await soon();
  const before = got.s3.length, room = rooms.find(a.code);
  room.game.act(a.id, { t: 'start' });
  await soon();
  assert.equal(got.s3.length, before + 1);
  assert.ok(last('s0').desk && !last('s3').desk);
  assert.equal(last('s3').me, seats[3].id);
  for (const s of seats) for (const [, sent] of Object.entries(got)) assert.ok(!JSON.stringify(sent).includes(s.key), 'the key of a seat is never told to anybody');
  rooms.stop();
});

test('يرجع لمكانه ولورقته بالمفتاح، وبلا مفتاح ما يدخل مكان غيره', async () => {
  const { rooms, last, dropped } = house(), a = rooms.create(WHO), others = [1, 2, 3, 4].map(i => rooms.join(a.code, { ...WHO, name: `لاعب ${i}` }));
  rooms.attach(a.code, a.key, 'host');
  const { room, id } = rooms.attach(a.code, others[0].key, 'x');
  room.game.act(a.id, { t: 'start' });
  await soon();
  const card = last('x').card;
  rooms.detach(room, id, 'x');
  await soon();
  assert.equal(last('host').seats.find(s => s.id === id).on, false);
  rooms.attach(a.code, others[0].key, 'y');
  assert.deepEqual(last('y').card, card);
  // the same seat in a second tab: the new one gets it, the old one hears why
  rooms.attach(a.code, others[0].key, 'z');
  assert.deepEqual(dropped, [['y', 'taken']]);
  rooms.detach(room, id, 'y'); // the old tab closes later: nobody notices
  assert.equal(room.game.who(id).on, true);
  for (const key of [others[1].id, '', null, undefined, 'x'.repeat(32)]) assert.throws(() => rooms.attach(a.code, key, 'thief'), e => e.gone);
  rooms.stop();
});

test('من الباب ما ينشاف غير الأسامي والوجوه', async () => {
  const { rooms } = house(), a = rooms.create(WHO), others = [1, 2, 3, 4].map(i => rooms.join(a.code, { ...WHO, name: `لاعب ${i}` })), room = rooms.find(a.code);
  room.game.act(a.id, { t: 'start' }); room.game.act(a.id, { t: 'night' });
  const door = rooms.peek(a.code, [others[2].key, 'nonsense', null]);
  assert.deepEqual([door.playing, door.night, door.host], [true, true, 'علي']);
  assert.deepEqual(door.seats.map(s => Object.keys(s)), Array(5).fill(['name', 'face', 'on']));
  assert.deepEqual(door.mine.map(s => s.name), ['لاعب 3']);
  assert.deepEqual(rooms.peek(a.code, 'junk').mine, []);
  rooms.stop();
});

test('الطرد والطلوع وتنظيف الغرف القديمة', async () => {
  const { rooms, dropped } = house(), a = rooms.create(WHO), b = rooms.join(a.code, { ...WHO, name: 'نور' });
  rooms.attach(a.code, a.key, 'a'); rooms.attach(b.code, b.key, 'b');
  const room = rooms.find(a.code);
  room.game.act(a.id, { t: 'kick', id: b.id });
  assert.deepEqual(dropped, [['b', 'kicked']]);
  assert.throws(() => rooms.attach(b.code, b.key, 'b2'), e => e.gone);
  room.game.act(a.id, { t: 'bots', to: 6 });
  rooms.leave(room, a.id);
  assert.equal(rooms.all.size, 0, 'pretend players do not keep a room open');

  const c = rooms.create(WHO), later = Date.now() + 61 * 60_000;
  rooms.attach(c.code, c.key, 'c');
  rooms.sweep(later);
  assert.equal(rooms.all.size, 1, 'somebody is inside');
  rooms.detach(rooms.find(c.code), c.id, 'c');
  rooms.sweep(Date.now() + 59 * 60_000);
  assert.equal(rooms.all.size, 1, 'all screens are dark during a long talk');
  rooms.sweep(later);
  assert.equal(rooms.all.size, 0);
  const d = rooms.create(WHO);
  rooms.attach(d.code, d.key, 'd');
  rooms.sweep(Date.now() + 7 * 3600_000);
  assert.deepEqual([rooms.all.size, dropped.at(-1)], [0, ['d', 'closed']]);
  rooms.stop();
});

test('الإعدادات القديمة ترجع، والخربانة تنرمي', () => {
  const { rooms } = house();
  const of = set => rooms.find(rooms.create(WHO, set).code).game.set;
  assert.deepEqual([of({ preset: 'gangs', rotate: false }).preset, of({ preset: 'gangs', rotate: false }).rotate], ['gangs', false]);
  assert.equal(of({ on: { boss: true }, preset: 'custom' }).on.boss, true);
  const usual = of(undefined);
  for (const junk of [null, 5, 'x', [], { preset: 'constructor', mafia: 99, citizens: -1, on: { mafia: true, boss: 'x' }, rules: { reveal: 1 } }]) assert.deepEqual(of(junk), usual);
  rooms.stop();
});
