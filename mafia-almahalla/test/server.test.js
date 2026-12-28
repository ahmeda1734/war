import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import { io } from 'socket.io-client';
import { serve } from '../server/index.js';

let app;
before(async () => { app = await serve({ log: () => {} }); });
after(() => { for (const p of phones) p.s.disconnect(); return app.stop(); }); // a test that failed must not keep the others waiting

const get = (path, headers) => fetch(app.url + path, { headers });
const phones = [];
/** A phone without a screen. */
function phone(transports = ['websocket']) {
  const s = io(app.url, { transports, forceNew: true }), p = { s, all: [] };
  phones.push(p);
  s.onAny((e, d) => p.all.push([e, d]));
  p.ask = (e, m = {}) => s.timeout(4000).emitWithAck(e, m);
  p.view = () => p.all.findLast(([e]) => e === 'state')?.[1];
  p.until = async f => { for (let i = 0; i < 400; i++) { if (f(p.view())) return p.view(); await new Promise(r => setTimeout(r, 5)); } throw new Error('waited too long'); };
  return p;
}

test('الصفحة وملفاتها توصل، والقديم يتخزن للأبد', async () => {
  const r = await get('/'), page = await r.text();
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('x-app'), 'mafia-almahalla');
  assert.doesNotMatch(page, /%[A-Z]+%/, 'every blank is filled in');
  const files = [...page.matchAll(/(?:href|src|content)="(?:http:\/\/[^/]+)?(\/a\/[^"]+)"/g)].map(m => m[1]);
  assert.ok(files.length > 15);
  await Promise.all(files.map(async f => {
    const x = await get(f, { 'accept-encoding': 'br' });
    assert.equal(x.status, 200, f);
    assert.match(x.headers.get('cache-control'), /immutable/, f);
    await x.arrayBuffer();
  }));
  assert.match((await get('/a/0000000000/js/main.js')).headers.get('cache-control'), /no-cache/, 'an old address still works');
  // every file a script asks for exists
  const js = files.filter(f => f.endsWith('.js'));
  for (const f of js.filter(x => x.includes('/js/'))) for (const [, to] of (await (await get(f)).text()).matchAll(/from '(\.[^']+)'/g)) assert.equal((await get(new URL(to, `http://x${f}`).pathname)).status, 200, `${f} wants ${to}`);
  const css = await (await get(files.find(f => f.endsWith('base.css')))).text();
  for (const [, to] of css.matchAll(/url\((\.\.[^)]+)\)/g)) assert.equal((await get(new URL(to, `http://x${files.find(f => f.endsWith('base.css'))}`).pathname)).status, 200, to);
});

test('اللعبة تنحط على الواجهة كتطبيق: بلا شريط، وتبدي من أول صفحة، وصورها كاملة', async () => {
  // added from the page of a room too: that room is gone long before the sign on the home screen is
  const page = await (await get('/r/1234')).text(), tag = re => assert.match(page, re);
  tag(/<meta name="apple-mobile-web-app-capable" content="yes">/); tag(/<meta name="mobile-web-app-capable" content="yes">/); tag(/<link rel="manifest" href="\/app\.webmanifest">/);
  assert.doesNotMatch(page, /status-bar-style/, 'the strip with the clock stays outside the page: under it things have moved with every new iOS');
  const r = await get('/app.webmanifest'), app = await r.json();
  assert.match(r.headers.get('content-type'), /^application\/manifest\+json/);
  assert.match(r.headers.get('cache-control'), /no-cache/);
  assert.deepEqual([app.start_url, app.scope, app.display, app.dir, app.short_name], ['/', '/', 'standalone', 'rtl', 'مافيا المحلة']);
  assert.ok(app.icons.some(i => i.purpose === 'maskable') && app.icons.some(i => !i.purpose));
  const touch = page.match(/rel="apple-touch-icon"[^>]*href="([^"]+)"/)[1];
  for (const { src, sizes } of [...app.icons, { src: touch, sizes: '180x180' }]) {
    const x = await get(src), png = Buffer.from(await x.arrayBuffer());
    assert.match(x.headers.get('cache-control'), /immutable/, src);
    assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, sizes, src);
    assert.equal(png[25], 2, `${src} has no holes: a phone fills them with black`); // 2: red, green and blue; 6 would have a fourth
  }
});

test('رابط الغرفة نفس الصفحة، والصحة، والغلط ما يوگع السيرفر', async () => {
  assert.equal((await get('/r/1234')).status, 200);
  assert.equal(await (await get('/health')).text(), 'ok');
  assert.match(await (await get('/sw.js')).text(), /const FILES = \["\/a\//);
  for (const bad of ['/nothing', `/a/${app.version}/app.webmanifest`, '/a/../../package.json', '/a/x/%2e%2e/server/index.js', '/server/index.js', '/a/abc/index.html', '/r/1234/5']) assert.equal((await get(bad)).status, 404, bad);
  assert.equal((await get('/%E0%A4%A')).status, 400);
  assert.equal((await fetch(app.url, { method: 'POST' })).status, 405);
  assert.equal((await get('/health')).status, 200);
});

test('لعبة كاملة على الخط، وكل موبايل يوصله بس اللي إله', async () => {
  const all = Array.from({ length: 8 }, (_, i) => phone(i === 3 ? ['polling'] : ['websocket'])), [h, ...ps] = all;
  const { code } = await h.ask('create', { who: { name: 'الحكم', face: '0000', g: 'm' } });
  for (const [i, p] of ps.entries()) assert.ok((await p.ask('join', { code, who: { name: `لاعب ${i}`, face: '0000', g: 'f' } })).ok);
  assert.deepEqual(await ps[0].ask('act', { t: 'start' }), { ok: false, err: 'هذا شغل المضيف.', gone: false });
  assert.ok((await h.ask('act', { t: 'start' })).ok);
  await Promise.all(ps.map(p => p.until(v => v?.card)));
  const cards = (await h.until(v => v?.desk)).seats.filter(s => s.card), mafia = cards.filter(s => s.card.role === 'mafia').map(s => s.id);
  assert.equal(mafia.length, 2);
  await h.ask('act', { t: 'night' });
  await Promise.all(ps.map(p => p.until(v => v?.phase === 'night')));
  const victim = cards.find(s => s.card.role === 'citizen').id, [bad, pal] = mafia.map(id => ps.find(p => p.view().me === id));
  assert.ok((await bad.ask('act', { t: 'choose', step: 'mafia', ids: [victim] })).ok);
  await pal.until(v => v.tasks[0].kin[bad.view().me].includes(victim)); // his friend sees whom he has in mind
  assert.deepEqual((await h.until(v => v.desk.night?.picks.mafia)).desk.night.said.mafia, { [bad.view().me]: [victim] });
  await h.ask('act', { t: 'day' });
  for (const p of ps) assert.deepEqual((await p.until(v => v?.phase === 'day')).news, [{ id: victim, how: 'night' }]);
  // everything that ever reached a phone
  for (const p of ps) {
    const me = p.view().me, mine = p.view().card.role;
    for (const [e, d] of p.all) if (e === 'state') {
      assert.equal(d.desk, undefined);
      if (d.tasks) assert.deepEqual([d.phase, JSON.stringify(d.tasks).includes('"kin"')], ['night', mafia.includes(me)], 'only a family hears of a family');
      for (const s of d.seats ?? []) assert.ok(!s.card || s.dead, 'only the card of the dead is open');
    }
    const kin = p.all.some(([, d]) => d?.card?.kin?.length);
    assert.equal(kin, mafia.includes(me), `${mine}: only the mafia know names`);
  }
  // a dark screen: the line is gone, then back to the same card
  const key = (await phoneSeat(ps[0], code)), card = ps[0].view().card;
  ps[0].s.disconnect();
  const again = phone();
  assert.ok((await again.ask('back', { code, key })).ok);
  assert.deepEqual((await again.until(v => v)).card, card);
  for (const p of [...all, again]) p.s.disconnect();
});
/** The key of a seat is only in the answer to join; for the test we ask the server. */
const phoneSeat = async (p, code) => { const id = p.view().me; return [...app.rooms.find(code).seats].find(([, x]) => x === id)[0]; };

test('الشاشة الجديدة توصل قبل جواب الضغطة، والموبايل يعتمد على هذا', async () => {
  for (const way of ['websocket', 'polling']) {
    const h = phone([way]), { code } = await h.ask('create', { who: { name: 'الحكم', face: '0000', g: 'm' } });
    await h.until(v => v?.code === code);
    for (const mafia of [2, 1, 3, 2]) {
      await h.ask('act', { t: 'set', mafia });
      assert.equal(h.view().set.mafia, mafia, `${way}: the answer came first`);
    }
    h.s.disconnect();
  }
});

test('الدزّ الهواي والكلام الفارغ ينرفض بلا ما يوگع شي', async () => {
  const p = phone();
  for (const m of [undefined, null, 5, 'x', [], { code: {} }, { who: null }, { who: { name: {} } }]) for (const e of ['create', 'join', 'back', 'peek', 'act', 'leave']) assert.equal(typeof (await p.ask(e, m)).ok, 'boolean');
  const many = await Promise.all(Array.from({ length: 80 }, () => p.ask('alive')));
  assert.ok(many.some(r => !r.ok), 'too fast');
  assert.equal(await (await get('/health')).text(), 'ok');
  p.s.disconnect();
});
