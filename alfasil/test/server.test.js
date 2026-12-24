// Real sockets against a real server: seats, secrets on the wire, reconnecting, and bad guests.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { io } from 'socket.io-client';
import { startServer } from '../server/index.js';
import { dice } from './helpers.js';

let srv, url;
before(async () => {
  srv = await startServer({ rng: dice(42), speed: 0.03 });
  url = `http://localhost:${srv.port}`;
});
after(() => srv.stop());

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, what = 'something', ms = 4000) {
  const end = Date.now() + ms;
  for (;;) {
    const v = fn();
    if (v) return v;
    assert.ok(Date.now() < end, `waited too long for ${what}`);
    await sleep(8);
  }
}

class Phone {
  constructor(name) {
    this.name = name;
    this.raw = [];
    this.fx = [];
    this.open();
  }
  open() {
    this.s = io(url, { transports: ['websocket'], reconnection: false, forceNew: true });
    this.s.onAny((e, d) => this.raw.push([e, JSON.stringify(d)]));
    this.s.on('state', v => { this.v = v; });
    this.s.on('meta', m => { this.m = m; });
    this.s.on('fx', f => this.fx.push(f));
    this.s.on('out', o => { this.out = o.why; });
    this.s.on('seen', x => { this.seen = x; });
    this.s.on('hi', x => { this.hi = x; });
  }
  ask(event, msg) { return new Promise(r => this.s.emit(event, msg, r)); }
  act(t, more) { return this.ask('act', { t, ...more }); }
  async create(more) { this.seat = await this.ask('create', { who: { name: this.name, face: '1234', g: 'm' }, ...more }); return this.seat; }
  async join(code) { this.seat = await this.ask('join', { code, who: { name: this.name, face: '0000', g: 'f' } }); return this.seat; }
  close() { this.s.close(); }
}

async function table(n, set = {}) {
  const phones = Array.from({ length: n }, (_, i) => new Phone(`لاعب${i + 1}`));
  const { code, ok } = await phones[0].create();
  assert.ok(ok);
  for (const p of phones.slice(1)) assert.ok((await p.join(code)).ok);
  assert.ok((await phones[0].act('settings', { set: { free: 0, modes: [], ...set } })).ok);
  await until(() => phones.every(p => p.v?.players.length === n), 'everybody in the lobby');
  return { phones, code, all: ph => until(() => phones.every(p => p.v.phase === ph), ph, 20_000), close: () => phones.forEach(p => p.close()) };
}

test('page, health, room link, assets', async () => {
  const get = (p, h) => fetch(url + p, { headers: h, redirect: 'manual' });
  let r = await get('/health');
  assert.equal(r.status, 200);
  assert.equal((await r.json()).ok, true);
  r = await get('/');
  assert.equal(r.headers.get('x-app'), 'alfasil');
  assert.match(await r.text(), /الفاصل/);
  r = await get('/r/٤٨٢٧');
  assert.match(await r.text(), /الغرفة ٤٨٢٧/);
  const v = srv.site.v;
  r = await get(`/a/${v}/js/shared.js`);
  assert.match(r.headers.get('cache-control'), /immutable/);
  r = await get('/a/abc123/js/shared.js');
  assert.equal(r.headers.get('cache-control'), 'no-store');
  assert.equal((await get(`/a/${v}/../../server/index.js`)).status, 302);
  assert.equal((await get(`/a/${v}/%2e%2e/%2e%2e/package.json`)).status, 302);
  assert.equal((await get(`/a/${v}/nope.js`)).status, 404);
  assert.equal((await get('/anything')).status, 302);
  assert.equal((await fetch(url, { method: 'POST' })).status, 405);
  assert.match(await (await get('/sw.js')).text(), new RegExp(v));
  assert.match(await (await get(`/a/${v}/vendor/socket.io.js`)).text(), /4\.8\.4/);
});

test('a whole round over the wire, and the word never travels to the outsider', async () => {
  const T = await table(5);
  const [host] = T.phones;
  assert.ok((await host.act('start')).ok);
  await T.all('card');
  const out = T.phones.find(p => p.v.card.out), word = T.phones.find(p => p !== out).v.card.word;
  assert.ok(word);
  assert.ok(T.phones.filter(p => p !== out).every(p => p.v.card.word === word));
  for (const p of T.phones) assert.ok((await p.act('ready')).ok);
  await T.all('ask');
  const askers = new Set(), asked = new Set();
  while (host.v.phase === 'ask') {
    const { a, b, i } = host.v.turn;
    askers.add(a); asked.add(b);
    const who = T.phones.find(p => p.seat.id === a);
    assert.equal(who.v.hints?.length, 2);
    await who.act('next', { i });
    await until(() => host.v.phase !== 'ask' || host.v.turn.i !== i, 'the next question');
  }
  assert.equal(askers.size, 5);
  assert.equal(asked.size, 5);
  await T.all('vote');
  for (const p of T.phones) {
    const to = p === out ? T.phones.find(x => x !== out).seat.id : out.seat.id;
    assert.ok((await p.act('vote', { to })).ok);
  }
  await T.all('count');
  await T.all('guess');
  const seenByOut = out.raw.map(x => x[1]);
  const upToGuess = seenByOut.slice(0, seenByOut.findIndex(x => x.includes('"phase":"guess"')));
  assert.ok(upToGuess.length > 10);
  assert.ok(upToGuess.every(x => !x.includes(word)), 'not in one single message before the choices');
  await out.act('hover', { i: 2 });
  await until(() => host.v.guess?.hover === 2, 'others watching the finger');
  await out.act('guess', { i: out.v.guess.options.indexOf(word) });
  await T.all('score');
  assert.equal(host.v.players.find(p => p.id === out.seat.id).score, 2);
  assert.ok(host.v.score.news.length > 8);
  await until(() => host.seen, 'the used words reaching the host');
  assert.ok(host.seen.words.includes(word));
  assert.ok(T.phones.slice(1).every(p => !p.seen));
  T.close();
});

test('refresh: the same seat, card and score come back; the key is not shown to others', async () => {
  const T = await table(4);
  const [host, two] = T.phones;
  await host.act('start');
  await T.all('card');
  const card = JSON.stringify(two.v.card), id = two.seat.id;
  two.close();
  await until(() => host.v.players.find(p => p.id === id).on === false, 'the seat going dark');
  two.v = null;
  two.open();
  const back = await two.ask('back', { code: T.code, key: two.seat.key });
  assert.equal(back.id, id);
  await until(() => two.v, 'state after coming back');
  assert.equal(JSON.stringify(two.v.card), card);
  await until(() => host.v.players.find(p => p.id === id).on, 'the seat lighting up');
  for (const p of T.phones) for (const q of T.phones) if (p !== q) assert.ok(!p.raw.some(x => x[1].includes(q.seat.key)));
  T.close();
});

test('the same seat on two screens: the newest one wins and the old one is told', async () => {
  const T = await table(3);
  const copy = new Phone('نسخة');
  assert.ok((await copy.ask('back', { code: T.code, key: T.phones[1].seat.key })).ok);
  await until(() => T.phones[1].out === 'taken', 'the old screen being told');
  assert.equal((await T.phones[1].act('profile', { name: 'هكر' })).gone, true);
  assert.equal(T.phones[0].v.players.find(p => p.id === T.phones[1].seat.id).on, true, 'nobody saw the seat go dark');
  copy.close(); T.close();
});

test('the door: wrong codes, Arabic digits, who is inside, my old seat', async () => {
  const T = await table(2);
  const p = new Phone('ضيف');
  assert.deepEqual(await p.ask('peek', { code: '0' }), { ok: false, err: 'ماكو غرفة بهذا الرمز.', gone: true });
  assert.equal((await p.ask('back', { code: T.code, key: 'nonsense' })).gone, true);
  const ar = T.code.replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  const door = await p.ask('peek', { code: ar, keys: [T.phones[1].seat.key] });
  assert.equal(door.players.length, 2);
  assert.equal(door.seat.name, 'لاعب2');
  assert.ok(!JSON.stringify(door).includes(T.phones[0].seat.id));
  assert.ok((await p.join(ar)).ok);
  p.close(); T.close();
});

test('guessing room codes gets slow very quickly', async () => {
  const p = new Phone('فضولي');
  let blocked = 0;
  for (let i = 0; i < 40; i++) if (/محاولات/.test((await p.ask('peek', { code: String(1000 + i) })).err)) blocked++;
  assert.ok(blocked >= 25, `${blocked} of 40`);
  p.close();
});

test('only the host drives, and garbage does no harm', async () => {
  const T = await table(3);
  const [host, two] = T.phones;
  for (const t of ['start', 'settings', 'addCat', 'kick', 'skip', 'round', 'end', 'crown', 'lobby']) {
    assert.equal((await two.act(t, { set: { target: 5 }, id: host.seat.id })).ok, false, t);
  }
  for (const m of [null, 5, 'x', [], { t: 'constructor' }, { t: '__proto__' }, { t: 'vote' }, { t: 'next', i: {} }, { t: 'guess', i: 'length' }, { t: 'settings' }, { t: 'addCat', name: {}, words: { length: 1e9 } }, { t: 'profile', name: 5, face: {} }]) {
    const r = await host.ask('act', m);
    assert.equal(typeof r.ok, 'boolean');
    await sleep(30);
  }
  assert.equal(host.v.phase, 'lobby');
  assert.equal((await host.act('start')).ok, true);
  T.close();
});

test('kick, crown, leave', async () => {
  const T = await table(4);
  const [host, two, three, four] = T.phones;
  assert.ok((await host.act('kick', { id: four.seat.id })).ok);
  await until(() => four.out === 'kicked', 'the kicked phone being told');
  assert.equal((await four.ask('back', { code: T.code, key: four.seat.key })).ok, false, 'the old key is dead');
  assert.ok((await host.act('crown', { id: two.seat.id })).ok);
  await until(() => two.v.host === two.seat.id && two.m.mine, 'the crown and the home-made lists moving');
  await three.ask('leave');
  await until(() => two.v.players.length === 2, 'the empty seat');
  T.close();
});

test('the slipper flies to everybody, but not a hundred times a second', async () => {
  const T = await table(3);
  const [host, two, three] = T.phones;
  for (let i = 0; i < 30; i++) host.act('throw', { to: two.seat.id, what: 'slipper' });
  await sleep(200);
  const thrown = () => three.fx.filter(f => f.t === 'throw' && !f.by); // not the strays after somebody ducked
  const n = thrown().length;
  assert.ok(n >= 5 && n <= 8, `${n} slippers`);
  for (const e of three.fx) assert.deepEqual(Object.keys(e).filter(k => k !== 'by').sort(), ['did', 'from', 'now', 't', 'to', 'what']);
  // a phone that reloads finds the same black eye
  const last = three.fx.filter(f => f.to === two.seat.id).at(-1).now;
  assert.ok(last.length >= 4, last);
  const back = new Phone('رجع');
  assert.ok((await back.ask('back', { code: T.code, key: three.seat.key })).ok);
  await until(() => back.v?.players.find(p => p.id === two.seat.id)?.hurt === last, 'the marks after a reload');
  await host.act('throw', { to: host.seat.id, what: 'slipper' });
  await host.act('throw', { to: two.seat.id, what: 'bomb' });
  await sleep(60);
  assert.ok(thrown().length <= 8);
  back.close();
  T.close();
});

test("the host's own words and last settings travel into a new room", async () => {
  const p = new Phone('أبو الغرفة');
  const words = ['وحدة', 'ثنتين', 'ثلاثة', 'أربعة', 'خمسة', 'ستة'];
  await p.create({
    custom: [{ id: 'u7', name: 'ربعنا', emoji: '👑', color: '#2EC4B6', words }], extra: { food: ['لحم بعجين'] },
    set: { target: 30, cats: ['u7', 'food'], free: 120 }, seen: { food: ['كباب'] },
  });
  await until(() => p.m, 'settings');
  assert.equal(p.m.set.target, 30);
  assert.equal(p.m.set.cats.length, 2);
  assert.equal(p.m.cats.find(c => c.custom).name, 'ربعنا');
  assert.deepEqual(p.m.mine.extra.food, ['لحم بعجين']);
  p.close();
});

test('three rooms at the same time do not hear each other', async () => {
  const A = await table(3), B = await table(4), C = await table(2);
  await A.phones[0].act('start');
  await A.all('card');
  assert.ok(B.phones.every(p => p.v.phase === 'lobby') && C.phones.every(p => p.v.phase === 'lobby'));
  assert.equal(new Set([A.code, B.code, C.code]).size, 3);
  A.close(); B.close(); C.close();
});

test('an empty room is kept for a while and then swept', async () => {
  const T = await table(2);
  T.close();
  await until(() => ![...srv.rooms.all.get(T.code).socks.keys()].length, 'both phones gone');
  srv.rooms.sweep();
  assert.ok(srv.rooms.all.has(T.code));
  srv.rooms.all.get(T.code).seen -= 31 * 60_000;
  srv.rooms.sweep();
  assert.ok(!srv.rooms.all.has(T.code));
});

test('one phone that played as two people is offered the seat that is empty now', async () => {
  const T = await table(3);
  const [host, two, three] = T.phones, code = host.seat.code, keys = [two.seat.key, three.seat.key, 'x'];
  assert.equal((await host.ask('peek', { code, keys })).seat.key, two.seat.key);
  two.close();
  await until(() => host.v.players.find(p => p.id === two.seat.id).on === false, 'the second seat going dark');
  assert.equal((await host.ask('peek', { code, keys: [...keys].reverse() })).seat.key, two.seat.key);
  assert.equal((await host.ask('peek', { code, keys: ['x', null, {}] })).seat, null);
  assert.equal((await host.ask('peek', { code, keys: 'x' })).seat, null);
  T.close();
});
