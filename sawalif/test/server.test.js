// The real server with real sockets: what is on the wire, who gets back in, and what a rude phone can do.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { after, before, test } from 'node:test';
import { io } from 'socket.io-client';
import { startServer } from '../server/index.js';
import { press } from './bot.js';
import { seeded } from './helpers.js';

let srv, url;
const open = new Set();
before(async () => { srv = await startServer({ speed: 0.004, rng: seeded(5) }); url = `http://localhost:${srv.port}`; });
after(async () => { for (const s of open) s.close(); await srv.stop(); });

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, what, ms = 8000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(5)) { const x = await fn(); if (x) return x; }
  throw new Error(`waited too long for ${what}`);
}
/** One phone: it remembers everything it was told. */
async function phone() {
  const s = io(url, { transports: ['websocket'], forceNew: true, reconnection: false });
  open.add(s);
  const p = { s, room: null, table: null, fx: [], out: null, heard: '' };
  s.onAny((event, data) => {
    p.heard += JSON.stringify(data);
    if (event === 'fx') p.fx.push(data); else if (event === 'out') p.out = data.why; else p[event] = data;
  });
  p.ask = (event, m) => s.timeout(4000).emitWithAck(event, m);
  p.act = (t, m = {}) => p.ask('act', { t, ...m });
  p.off = () => { s.close(); open.delete(s); };
  await once(s, 'connect');
  return p;
}
async function gather(n, more = {}) {
  const all = [await phone()], seat = await all[0].ask('create', { who: { name: 'علي', face: 'hallaq' }, ...more });
  assert.equal(seat.ok, true, seat.err);
  Object.assign(all[0], seat);
  while (all.length < n) {
    const p = await phone(), r = await p.ask('join', { code: seat.code, who: { name: `جار ${all.length}` } });
    assert.equal(r.ok, true, r.err);
    all.push(Object.assign(p, r));
  }
  await until(() => all.every(p => p.room?.people.length === n), 'everybody in the room');
  return { all, code: seat.code, h: srv.rooms.all.get(seat.code) };
}

test('health, the page, and nothing outside the public folder', async () => {
  const health = await (await fetch(`${url}/health`)).json();
  assert.equal(health.ok, true);
  const page = await fetch(`${url}/`), html = await page.text();
  assert.equal(page.status, 200);
  assert.equal(page.headers.get('x-app'), 'sawalif');
  assert.match(html, /سوالف الچذابين/);
  assert.doesNotMatch(html, /%[A-Z]+%/, 'a placeholder was left in the page');
  for (const [, file] of html.matchAll(/(?:src|href)="(\/[^"]+)"/g)) assert.equal((await fetch(url + file)).status, 200, file);
  assert.match(await (await fetch(`${url}/r/1234`)).text(), /الغرفة ١٢٣٤/);
  for (const bad of ['server/index.js', '../server/index.js', '..%2Fserver%2Findex.js', '%2e%2e/package.json']) {
    const r = await fetch(`${url}/a/${health.v}/${bad}`, { redirect: 'manual' });
    assert.notEqual(r.status, 200, bad);
  }
  assert.equal((await fetch(`${url}/`, { method: 'POST' })).status, 405);
  assert.equal((await fetch(`${url}/%E0%A4%A`, { redirect: 'manual' })).status, 400);
});

test('no name or art of the game it learned from, in any file a phone can load', () => {
  for (const [name, f] of srv.site.files) if (/\.(js|css|svg|webmanifest|html)$/.test(name) && !name.startsWith('vendor/')) assert.doesNotMatch(f.body.toString(), /\bcoup\b/i, name);
});

test('the port comes from PORT, and the server goes quietly when it is told to', async () => {
  const child = spawn(process.execPath, [fileURLToPath(new URL('../server/index.js', import.meta.url))], { env: { ...process.env, PORT: '34917' }, stdio: ['ignore', 'pipe', 'inherit'] });
  await once(child.stdout, 'data');
  assert.equal((await fetch('http://localhost:34917/health')).status, 200);
  child.kill('SIGTERM');
  const [code] = await once(child, 'exit');
  assert.equal(code, 0);
});

test('whole rounds on the wire: every phone hears its own cards and nobody else\'s', async () => {
  let told = 0, hands = 0;
  const tell = srv.rooms.tell;
  // looked at on the way out, next to what is really on the table
  srv.rooms.tell = function (h, id, event, data) {
    if (event === 'table' && data) {
      const t = h.room.table, s = t.seatOf(id), P = t.phase, { me, ...rest } = data, { secret, hand, ...moment } = rest.phase;
      const all = JSON.stringify({ ...rest, phase: moment });
      assert.doesNotMatch(all, /"uid"|"hand"|"key"|"deck":\s*\[/, `${P.name}: ${all}`);
      if (me && !s.out) { hands++; assert.deepEqual(me.hand.map(c => c.uid), s.hand.map(c => c.uid)); }
      if (secret) assert.equal(P.seat, s?.id, `the secret of ${P.name} went to a stranger`);
      if (hand) assert.equal(P.name, 'flip');
      // a hidden card of a neighbour has a number, and that number is nowhere in the message
      const text = JSON.stringify(data);
      for (const o of t.seats) if (o !== s && !secret && !hand) for (const c of o.hand) assert.ok(!text.includes(`"uid":${c.uid}}`) && !text.includes(`"uid":${c.uid},`), `${P.name}: card ${c.uid} of ${o.id}`);
      told++;
    }
    return tell.call(this, h, id, event, data);
  };
  const rng = seeded(11);
  for (const [n, set] of [[4, { salfa: true }], [9, { salfa: false, swap: true }], [6, { salfa: false, sides: true }]]) {
    const { all, h } = await gather(n, { set });
    const { ok, err } = await all[0].act('start');
    assert.equal(ok, true, err);
    await until(async () => {
      const r = h.room;
      if (r.stage === 'over') return true;
      for (const p of all) {
        if (!p.table || p.table.phase.n !== r.table?.phase.n) continue;
        const m = press(p.table, p.id, rng, { bold: 0.6, doubt: 0.25 });
        if (m) { const { t, ...x } = m; const a = await p.act(t, x); assert.equal(a.ok, true, a.err); }
      }
      return false;
    }, `the end of a round of ${n}`, 25_000);
    await until(() => all.every(p => p.table?.phase.name === 'over' && p.room?.stage === 'over'), 'the last screen');
    assert.ok(all.every(p => p.table.titles && p.table.winner === all[0].table.winner));
    all.forEach(p => p.off());
  }
  srv.rooms.tell = tell;
  assert.ok(told > 300 && hands > 200, `${told} messages, ${hands} hands`);
});

test('a phone comes back to its seat with its key, and with nothing less', async () => {
  const { all: [a, b, c], code } = await gather(3);
  await a.act('start');
  await until(() => b.table?.me?.hand.length === 2, 'cards');
  const hand = b.table.me.hand.map(x => x.uid), again = await phone();
  assert.ok(!a.heard.includes(b.key) && !c.heard.includes(b.key), 'a key went to a neighbour');
  for (const key of ['', 'x', b.id, null, {}, '0'.repeat(32)]) {
    const r = await again.ask('back', { code, key });
    assert.equal(r.ok, false);
    assert.equal(r.gone, true);
  }
  assert.equal(again.table, null);
  // the newest screen takes the seat, the older one is told so
  const r = await again.ask('back', { code, key: b.key });
  assert.equal(r.id, b.id);
  await until(() => again.table && b.out, 'the seat to change hands');
  assert.equal(b.out, 'taken');
  assert.equal(again.table.whole, true);
  assert.deepEqual(again.table.me.hand.map(x => x.uid), hand);
  assert.equal((await b.act('doubt')).gone, true);
  again.off();
  await until(() => a.room.people.find(p => p.id === b.id)?.on === false, 'the light to go out');
  const third = await phone(), door = await third.ask('peek', { code, keys: ['nonsense', b.key] });
  assert.equal(door.seat.name, 'جار 1');
  assert.equal(door.playing, true);
  assert.ok(!JSON.stringify(door.people).includes('key'));
  assert.equal((await third.ask('peek', { code, keys: ['nonsense'] })).seat, null);
  assert.equal((await third.ask('back', { code, key: b.key })).ok, true);
  await until(() => a.room.people.find(p => p.id === b.id)?.on === true, 'the light to come back');
  [a, c, third].forEach(p => p.off());
});

test('only the host starts, sends away and hands on the crown; who was sent away stays away', async () => {
  const { all: [a, b, c], code } = await gather(3);
  for (const [t, m] of [['start'], ['kick', { id: a.id }], ['crown', { id: b.id }], ['settings', { set: { salfa: true } }], ['skip'], ['addWords', { text: 'كبة' }], ['mix']]) assert.equal((await b.act(t, m)).ok, false, t);
  assert.equal(a.room.people.length, 3);
  assert.equal((await a.act('kick', { id: c.id })).ok, true);
  await until(() => c.out, 'the bad news');
  assert.equal(c.out, 'kicked');
  assert.equal((await c.ask('back', { code, key: c.key })).gone, true);
  assert.equal((await c.act('start')).gone, true);
  assert.equal((await a.act('crown', { id: b.id })).ok, true);
  await until(() => b.room.host === b.id, 'the crown');
  assert.equal((await a.act('kick', { id: b.id })).ok, false);
  // the last one switches off the light
  await a.ask('leave');
  await b.ask('leave');
  assert.equal((await a.ask('peek', { code })).gone, true);
});

test('a storm of slippers is a drizzle for the others', async () => {
  const { all: [a, b, c] } = await gather(3);
  await Promise.all(Array.from({ length: 30 }, () => b.act('throw', { to: a.id, what: 'slipper' })));
  await sleep(60);
  const n = c.fx.filter(e => e.t === 'throw').length;
  assert.ok(n >= 5 && n <= 7, `${n} slippers`);
  for (const m of [{ to: b.id, what: 'slipper' }, { to: 'p0', what: 'slipper' }, { to: a.id, what: 'brick' }, { to: null }, {}]) await c.act('throw', m);
  await sleep(40);
  assert.equal(c.fx.filter(e => e.from === c.id).length, 1, 'only the good one flies');
  [a, b, c].forEach(p => p.off());
});

test('nonsense gets an answer or silence, never a crash', async () => {
  const { all: [a, b] } = await gather(2), quiet = console.error, errors = [];
  console.error = (...x) => errors.push(x.join(' '));
  const junk = [null, 7, 'x', [], {}, { t: '__proto__' }, { t: 'constructor' }, { t: 'toString' }, { t: 'move' }, { t: 'profile', name: { toString: 1 }, face: [] }, { t: 'settings', set: 'x' }, { t: 'addWords', text: {} }, { t: 'whisper' }, { t: 'rumour', text: 'x'.repeat(5000) }, { t: 'kick', id: '__proto__' }];
  for (const m of junk) { const r = await a.ask('act', m); assert.equal(typeof r.ok, 'boolean'); }
  await sleep(700);
  for (const e of ['create', 'join', 'back', 'peek']) for (const m of [null, [], { code: {}, key: {}, who: 5, keys: 'x', words: 'x', set: 3 }]) assert.equal(typeof (await b.ask(e, m)).ok, 'boolean', e);
  a.s.emit('act', { t: 'start' }); // no answer wanted
  a.s.emit('nothing', 1);
  const flood = await Promise.all(Array.from({ length: 120 }, () => a.ask('alive')));
  assert.ok(flood.filter(r => !r.ok).length > 60, 'a flood is turned away');
  assert.equal((await fetch(`${url}/health`)).status, 200);
  console.error = quiet;
  assert.deepEqual(errors, []);
  [a, b].forEach(p => p.off());
});
