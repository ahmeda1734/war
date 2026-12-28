// Plays the game through its own screen on pretend phones.
//   npm run test:phones               everything, side by side
//   npm run test:phones -- night      only the parts with that name
// Needs playwright (CHROMIUM=/path/to/chrome for another browser). SHOTS=folder keeps a picture of every screen.
import assert from 'node:assert/strict';
import { AsyncLocalStorage } from 'node:async_hooks';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { connect, createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { inflateSync } from 'node:zlib';
import { ROLES as CHARACTERS } from '../../public/js/shared/roles.js';
import { serve } from '../../server/index.js';
import { SHAPES, lint, lose, phone, sleep, until } from './phones.mjs';

const { chromium } = createRequire(`${process.cwd()}/`)('playwright');
const SHOTS = process.env.SHOTS, ROLES = /المافيا|الزعيم|المحقق|الطبيب|المواطن/;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const NAMES = [['علي', '0010', 'm'], ['زينب', '3474', 'f'], ['حسون', '2162', 'm'], ['مصطفى عبد الرزاق', '6821', 'm'], ['نور', '4a49', 'f'], ['أبو ياسر', '8223', 'm'], ['Sara', '1648', 'f'], ['كرّار', '7906', 'm'], ['رسل', '574c', 'f'], ['حيدر', '9a97', 'm'], ['شهد', '2449', 'f'], ['عباس أبو الگهوة', '052b', 'm'], ['دعاء', '3114', 'f']];
const as = i => ({ before: m => { if (!localStorage.getItem('mahalla.me')) localStorage.setItem('mahalla.me', JSON.stringify(m)); }, arg: { name: NAMES[i][0], face: NAMES[i][1], g: NAMES[i][2] } });
const btn = (p, name) => p.getByRole('button', { name }).first();
/** What a part has pressed so far; told when it fails. */
const story = new AsyncLocalStorage();
/** Like a person, who first looks at a new page and does not press twice in the same place at once. main.js counts on both. */
async function tap(p, b) {
  const row = { p, what: String(b).replace(/^locator\(|\)$/g, ''), at: Date.now(), phase: view(p)?.phase }; story.getStore()?.push(row);
  await b.scrollIntoViewIfNeeded().catch(() => b.scrollIntoViewIfNeeded()); // drawn anew in this very moment
  const v = view(p), page = v && JSON.stringify([v.phase, v.n, v.auto?.stage, v.seats?.map(s => s.dead)]);
  if (page !== p.page) { p.page = page; await sleep(400 - (performance.now() - p.heardAt)); }
  const r = await b.boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2, { last } = p;
  if (last && Math.hypot(x - last.x, y - last.y) < 40) await sleep(500 - (performance.now() - last.at));
  await b.click();
  p.last = { x, y, at: performance.now() };
  row.took = Date.now() - row.at;
}
const press = (p, name) => tap(p, btn(p, name));
const text = p => p.evaluate(() => document.body.innerText);
/** The last thing the server told this phone. */
const view = p => (p.wire ?? []).filter(f => f.startsWith('42["state"')).map(f => JSON.parse(f.slice(2))[1]).at(-1);

let app, browser;
async function room(n, { shapes = [SHAPES.big], calm = true, url = app.url } = {}) {
  const mk = async (i, url) => { const p = await phone(browser, url, { size: shapes[i % shapes.length], calm, ...as(i) }); p.setDefaultTimeout(6000); return p; };
  const host = await mk(0, url);
  await press(host, 'افتح غرفة');
  await host.waitForSelector('.case b');
  const code = new URL(host.url()).pathname.slice(3);
  // everybody has a name already, so the link leads straight in; the first guest is the next one in the circle
  const walk = async i => { const p = await mk(i, `${url}/r/${code}`); await p.waitForSelector('.board'); return p; };
  const rest = n > 1 ? [await walk(1)] : [];
  rest.push(...await Promise.all(Array.from({ length: Math.max(0, n - 2) }, (_, i) => walk(i + 2))));
  const all = [host, ...rest];
  return { host, rest, all, code, done: async () => {
    for (const p of all) assert.deepEqual(p.errors.filter(e => !/ERR_INTERNET_DISCONNECTED|WebSocket connection|ERR_NETWORK/.test(e)), [], 'no errors on any phone');
    await Promise.all(all.map(p => p.context().close()));
  } };
}
/** A longer way to the server, as from a real phone: `ms` in each direction. */
async function far(port, ms) {
  const late = (from, to) => { from.setNoDelay(); from.on('data', d => setTimeout(() => to.writable && to.write(d), ms)); from.on('close', () => setTimeout(() => to.destroy(), ms)); from.on('error', () => {}); };
  const way = createServer(a => { const b = connect(port, 'localhost'); late(a, b); late(b, a); });
  await new Promise(r => way.listen(0, r));
  return { url: `http://localhost:${way.address().port}`, stop: () => way.close() };
}
/** Holds the card down while `f` looks. */
async function hold(p, f) {
  const b = await p.locator('.hold').boundingBox();
  await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await p.mouse.down();
  await p.waitForSelector('.open .front');
  await sleep(500);
  const r = await f();
  await p.mouse.up();
  await p.waitForSelector('.front', { state: 'detached' });
  return r;
}
/** The same to the eye? One dot at an edge may be a shade lighter, a knife may not be missing. */
async function alike(a, b) {
  const eye = await browser.newPage();
  const r = await eye.evaluate(async pair => {
    const [m, n] = await Promise.all(pair.map(async s => { const i = new Image(); i.src = `data:image/png;base64,${s}`; await i.decode(); const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); return c.getImageData(0, 0, i.width, i.height).data; }));
    let off = 0;
    for (let i = 0; i < m.length; i += 4) if (Math.abs(m[i] - n[i]) + Math.abs(m[i + 1] - n[i + 1]) + Math.abs(m[i + 2] - n[i + 2]) > 40) off++;
    return m.length === n.length && off < 40;
  }, [a, b].map(x => x.toString('base64')));
  await eye.close();
  return r;
}
/** What somebody across the table sees of a page, who cannot read it: the picture without its words, and the colours these have. */
const glance = async p => {
  const inks = await p.evaluate(() => { document.documentElement.style.webkitTextFillColor = 'transparent'; return [...new Set([...document.querySelectorAll('main *')].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())).map(e => getComputedStyle(e).color))]; });
  const png = await p.screenshot();
  await p.evaluate(() => { document.documentElement.style.webkitTextFillColor = ''; });
  return { inks, png };
};
/** Does the page go on into the phone's own strips above and below it? Everything outside has the colour of the upper edge (`--edge`), and what sticks to
 *  the lower one has a colour of its own, because Safari takes that for its bar and sees no gradient. `known`: the kinds of page that have been looked at. */
async function rim(p, known) {
  const at = await p.evaluate(() => {
    if (document.querySelector('.veil, .raise.up') || document.getElementById('air')?.childElementCount) return null; // dimmed as a whole, or something is flying
    const see = (c, e = document.createElement('i')) => { e.style.color = c; document.body.append(e); const r = getComputedStyle(e).color; e.remove(); return r; };
    const colour = e => getComputedStyle(e).backgroundColor, dock = document.querySelector('.dock'), y = scrollY;
    scrollTo(0, 0);
    return { y, around: [document.body, document.documentElement].map(colour), bar: see(document.querySelector('meta[name=theme-color]').content), dock: dock && !(innerWidth > innerHeight && dock.closest('.home')) && colour(dock), what: [...document.querySelectorAll('main, .show')].at(-1).className };
  });
  const back = () => p.evaluate(y => scrollTo(0, y), at.y);
  if (!at || known.has(at.what)) { if (at) await back(); return []; }
  known.add(at.what);
  const png = await p.screenshot({ clip: { x: 0, y: 0, width: p.viewportSize().width, height: 1 } }), step = png[25] === 6 ? 4 : 3, bits = [];
  for (let i = 8; i < png.length; i += png.readUInt32BE(i) + 12) if (png.toString('latin1', i + 4, i + 8) === 'IDAT') bits.push(png.subarray(i + 8, i + 8 + png.readUInt32BE(i)));
  await back();
  const [how, ...row] = inflateSync(Buffer.concat(bits)); // one row of dots; the row above it does not exist, so only the dot before counts
  if (how === 1 || how >= 3) for (let i = step; i < row.length; i++) row[i] = (row[i] + (how === 3 ? row[i - step] >> 1 : row[i - step])) & 255;
  const [body, html] = at.around, want = body.match(/\d+/g).map(Number), off = row.map((x, i) => (i % step < 3 ? Math.abs(x - want[i % step]) : 0)).sort((a, b) => b - a)[row.length >> 2]; // the glow of a card may reach up there
  return [body !== html && `${at.what}: the page stands on two colours, ${body} and ${html}`, body !== at.bar && `${at.what}: theme-color is ${at.bar}, the page ${body}`,
    off > 8 && `${at.what}: a seam of ${off} at the top, against ${body}`, at.dock && /, 0(\.\d+)?\)$/.test(at.dock) && `${at.what}: Safari finds no colour in the dock`].filter(Boolean);
}
const dawn = async h => { while (!await btn(h, /طلّع الصبح/).count()) { await press(h, /^التالي/); await sleep(60); } };
const paper = p => tap(p, p.locator('.show .btn'));
/** Switches characters on, in the lobby. */
const add = async (h, ...names) => { await press(h, 'ضيف شخصيات'); for (const name of names) { const s = h.locator('.sheet').getByRole('switch', { name, exact: true }); await tap(h, s); await h.waitForFunction(e => e.getAttribute('aria-checked') === 'true', await s.elementHandle()); } await press(h, 'سدّها'); await h.waitForSelector('.sheet', { state: 'detached' }); };
const pick = async (h, name) => { await tap(h, h.locator('.pickme', { hasText: name })); await h.locator('.pickme.on', { hasText: name }).waitFor(); };

const parts = {
  /** Whoever peeks at somebody's phone, or reads what it was sent, learns nothing. */
  async secrets() {
    const { host, rest, done } = await room(8);
    await add(host, 'الزعيم');
    await press(host, 'وزّع الورق');
    await Promise.all(rest.map(p => p.waitForSelector('.hold')));
    let family = 0;
    for (const p of rest) {
      const { card } = view(p), before = await p.content();
      assert.doesNotMatch(await text(p), ROLES, 'nothing on the screen before the thumb is down');
      assert.ok(!before.includes('class="front'), 'and nothing hidden in the page either');
      const shown = await hold(p, () => p.locator('.front').innerText());
      assert.match(shown, ROLES, 'the card shows while it is held');
      for (const [i, [name]] of NAMES.slice(1, 8).entries()) if (rest[i] !== p) assert.equal(shown.includes(name), !!card.kin?.includes(view(rest[i]).me), `${name} on a ${card.role}'s card`);
      if (card.kin) family++;
      assert.doesNotMatch(await text(p), ROLES, 'gone when the thumb is up');
      for (const f of p.wire) assert.ok(!f.includes('"desk"'), 'the papers of the referee stay with the referee');
    }
    assert.ok(host.wire.some(f => f.includes('"desk"')), 'and this check would notice them');
    assert.equal(family, 2);
    await until(() => host.locator('.looked.yes').count().then(n => n === 7), 'the referee to see that all have looked');
    assert.match(await text(host), ROLES, 'the referee sees everything');
    await press(host, 'غطّي الأدوار');
    assert.doesNotMatch(await host.locator('.roster').innerText(), ROLES);
    // a quick tap on a slow phone: down and up before anything could be drawn
    for (const end of ['pointerup', 'pointercancel', 'blur']) {
      await rest[1].evaluate(e => { document.querySelector('.hold').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); dispatchEvent(new Event(e)); }, end);
      await sleep(500);
      assert.equal(await rest[1].locator('.open, .front').count(), 0, `the card stays open after a quick ${end}`);
    }
    // the thumb is still down when the phone is put away
    const p = rest[0], b = await p.locator('.hold').boundingBox();
    await p.mouse.move(b.x + 50, b.y + 40); await p.mouse.down(); await p.waitForSelector('.open');
    await p.evaluate(() => dispatchEvent(new Event('blur')));
    await p.waitForSelector('.front', { state: 'detached' });
    await p.mouse.up();
    await done();
  },

  /** In the dark every phone is the same picture, dot by dot. */
  async night() {
    const { host, rest, code, done } = await room(7);
    await press(host, 'وزّع الورق');
    await rest[0].waitForSelector('.hold');
    await press(host, /نزّل الليل/);
    await pick(host, 'حسون'); await press(host, /^التالي/); await pick(host, 'نور'); // protected and killed
    await dawn(host); await press(host, /طلّع الصبح/);
    await Promise.all([host, ...rest].map(paper));
    await tap(host, host.locator('.row-man', { hasText: 'زينب' })); await press(host, /بالتصويت/);
    await rest[0].locator('.verdict').waitFor();
    // one opens the menu, one is still reading, one holds the card down
    await paper(rest[2]); await press(rest[2], 'القائمة');
    await paper(rest[3]);
    const b = await rest[3].locator('.hold').boundingBox();
    await rest[3].mouse.move(b.x + 80, b.y + 30); await rest[3].mouse.down();
    await paper(host); await press(host, /نزّل الليل/);
    await Promise.all(rest.map(p => p.waitForSelector('.night')));
    const late = await phone(browser, `${app.url}/r/${code}`, { size: SHAPES.big, calm: true, ...as(9) });
    await late.waitForSelector('.night'); // straight from the link into the dark
    await rest[1].reload(); await rest[1].waitForSelector('.night');
    await sleep(500);
    const [first, ...others] = await Promise.all([...rest, late].map(p => p.screenshot()));
    others.forEach((x, i) => assert.ok(first.equals(x), `phone ${i + 2} looks different at night`));
    assert.ok(!first.equals(await host.screenshot()), 'the referee sees something else');
    await rest[3].mouse.up();
    await late.context().close();
    await done();
  },

  /** With a referee: what somebody does at night he does on his own phone, or he points and the referee presses. One choice, and both see it. */
  async both() {
    const { host, rest, code, done } = await room(8), { game } = app.rooms.find(code), me = p => view(p).seats.find(s => s.id === view(p).me), of = r => rest.filter(p => view(p).card.role === r);
    await press(host, 'وزّع الورق'); await Promise.all(rest.map(p => p.waitForSelector('.hold')));
    const [bad, pal] = of('mafia'), [doc] = of('doctor'), [cop] = of('detective'), [man, girl, last] = of('citizen'), open = p => press(p, 'شغل الليلة');
    const face = (p, q) => p.locator('.pickme', { hasText: p === q ? 'إنت' : me(q).name }), on = (p, q) => face(p, q).and(p.locator('.on')).waitFor(), choose = async (p, q) => { await tap(p, face(p, q)); await on(p, q); };
    const same = async (list, what) => { await sleep(300); const [first, ...others] = await Promise.all(list.map(p => p.screenshot())); others.forEach(x => assert.ok(first.equals(x), `${what}: one of the phones looks different`)); }, step = name => tap(host, host.locator('.stations button', { hasText: name }));
    await press(host, /نزّل الليل/); await Promise.all(rest.map(p => p.waitForSelector('.night'))); await same(rest, 'before');
    await Promise.all(rest.map(open)); await Promise.all(rest.map(p => p.waitForSelector('.near')));
    for (const p of [man, girl, last]) assert.match(await text(p), /سؤال للكل/, 'whoever has nothing to do is asked something too');
    // whoever sits across the table and cannot read it sees the same page on all of them
    const seen = await Promise.all(rest.map(glance)), plain = seen[rest.indexOf(man)];
    for (const [i, x] of seen.entries()) { const who = `the page of a ${view(rest[i]).card.role}`; assert.ok(await alike(plain.png, x.png), `${who} looks different`); assert.deepEqual(x.inks.filter(c => !plain.inks.includes(c)), [], `${who} has colours of its own`); }

    // the family sees what they have in mind, and so does the referee; nobody else does
    await choose(bad, man); await pal.locator('.pickme:has(.by .mug)', { hasText: me(man).name }).waitFor();
    for (const p of [doc, cop, man, girl, last]) assert.equal(await p.locator('.by .mug').count(), 0, 'only the family');
    assert.ok(await face(bad, pal).isDisabled(), 'not one of them');
    await step('المافيا'); await on(host, man); assert.equal(await face(host, man).locator('.by .mug').count(), 1); await host.getByText('وصل من موبايلاتهم').waitFor();
    // the doctor points, and the referee presses for him
    await step('الطبيب'); await host.getByText(/من موبايل(ه|ها)، لو إنت/).waitFor(); await pick(host, me(cop).name); await on(doc, cop); await doc.getByText(/الحكم أشّر بدال/).waitFor();
    // he thinks again, on his own phone
    await choose(doc, girl); await on(host, girl); assert.equal(await host.locator('.pickme.on').count(), 1); await doc.getByText(/اختار[ي]? من هنا/).waitFor();
    // the detective asks without a word, and the referee has the answer for his thumb
    await choose(cop, bad); await step('المحقق'); await host.locator('.answer.mafia').waitFor();
    for (const p of [man, girl]) await choose(p, last);
    // a phone that is put away is dark when it comes back, and has forgotten nothing
    await cop.reload(); await cop.locator('.night footer button').waitFor(); await sleep(400); await open(cop); await on(cop, bad);
    await cop.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await cop.waitForSelector('.night');
    await host.getByText('بعد محد خلّص').waitFor(); await open(cop);
    await press(last, 'غطّيها'); await last.waitForSelector('.night'); assert.equal(view(host).desk.night.ready.length, 0, 'covered is not finished'); await open(last);
    for (const p of rest) await press(p, await btn(p, 'تم').isEnabled() ? 'تم' : 'ولا واحد');
    await Promise.all(rest.map(p => p.getByText('وصل. كمّلوا نوم.').waitFor())); await same(rest, 'after');
    await press(host, 'كلهم خلصوا. روح للصبح'); await host.locator('.stations .now', { hasText: 'الصبح' }).waitFor(); await press(host, /طلّع الصبح/);
    await Promise.all([host, ...rest].map(async p => { await p.waitForSelector('.gazette'); const t = await p.locator('.gazette').innerText(); assert.ok(t.includes(me(man).name), 'the dead'); assert.ok(t.includes(me(last).name), 'and the gossip'); await paper(p); }));

    // the answer waits behind the button that everybody has
    for (const [p, words] of [[cop, /مافيا/], [girl, /ما عند[كچ] شغل/]]) { await press(p, /^شغل/); assert.match(await p.locator('.sheet').innerText(), words); await press(p, 'سدّها'); }
    for (const p of rest) {
      assert.equal(await p.locator('.job').count(), 1);
      if (p !== cop) assert.ok(!p.wire.some(f => f.includes('"notes"')), 'the answer went to the wrong phone');
      for (const f of p.wire) { assert.ok(!f.includes('"desk"')); if (p !== bad && p !== pal) assert.ok(!f.includes('"kin"'), 'whom the family has in mind'); for (const [, role] of f.matchAll(/"role":"(\w+)"/g)) assert.ok([view(p).card.role, 'citizen'].includes(role), 'somebody else\'s card on the wire'); } // the dead man was a citizen
    }
    // the second night: the dead has the same dark phone, and nothing to do; the referee does the rest alone
    await press(host, /نزّل الليل/); await Promise.all(rest.map(p => p.waitForSelector('.night'))); await same(rest, 'the second night');
    await open(man); await man.getByText(/إنت[ي]? ميت|ارتاح|شوف/).first().waitFor(); await press(man, 'غطّيها');
    await step('المافيا'); await pick(host, me(doc).name); await dawn(host); await press(host, /طلّع الصبح/);
    await Promise.all(rest.map(p => p.waitForSelector('.gazette'))); assert.ok((await text(girl)).includes(me(doc).name)); assert.equal(game.list.filter(s => s.dead).length, 2);
    await done();
  },

  /** Whatever a phone asks at night beside the others: the same boxes in the same places, on every shape, for every character. Only the words differ. */
  async near() {
    const { host, rest, code, done } = await room(9), { game } = app.rooms.find(code), seat = p => game.who(view(p).me), wakes = Object.keys(CHARACTERS).filter(r => CHARACTERS[r].wakes?.length);
    const boxes = p => p.evaluate(() => { scrollTo(0, 0); return [...document.querySelectorAll('main, main *')].filter(e => e.matches('.top, .ibtn, .hint, .say, .grid, .pickme, .mug, .dock, .btn')).map(e => { const r = e.getBoundingClientRect(); return `${e.className.split(' ')[0]} ${[r.x, r.y, r.width, r.height].map(Math.round).join()}`; }).join('\n'); });
    await press(host, 'وزّع الورق'); await Promise.all(rest.map(p => p.waitForSelector('.hold')));
    await press(host, /نزّل الليل/); await Promise.all(rest.map(p => press(p, 'شغل الليلة')));
    const plain = rest[0], known = new Set();
    for (let from = 0; from < wakes.length; from += rest.length - 1) {
      const roles = ['citizen', ...wakes.slice(from, from + rest.length - 1)]; while (roles.length < rest.length) roles.push('mafia');
      rest.forEach((p, i) => { seat(p).card = { role: roles[i], gang: 0, seen: true, fresh: false }; }); game.changed();
      await until(() => rest.every((p, i) => view(p).card.role === roles[i]), 'the new cards'); await until(async () => (await Promise.all(rest.map(p => p.locator('.near .grid').count()))).every(n => n === 1), 'the questions');
      for (const [name, size] of Object.entries(SHAPES)) {
        await Promise.all(rest.map(p => p.setViewportSize({ width: size[0], height: size[1] }))); await sleep(150);
        const [want, ...all] = await Promise.all(rest.map(boxes)); all.forEach((x, i) => assert.equal(x, want, `${name}: the page of a ${roles[i + 1]} is another one than that of a citizen`));
      }
      for (const p of rest) for (const t of view(p).tasks) known.add(t.kind);
    }
    assert.equal(known.size, 20, `every question has been looked at: ${[...known]}`); assert.equal(view(plain).tasks[0].kind, 'guess');
    await done();
  },

  /** The forged card: two quick presses and hold. Nobody can tell it from a true one, and nobody hears of it. */
  async forge() {
    const { host, rest, code, done } = await room(8), { game } = app.rooms.find(code), told = [], act = game.act;
    game.act = function (id, m) { told.push([id, m.t]); return act.call(this, id, m); };
    await press(host, 'وزّع الورق'); await Promise.all(rest.map(p => p.waitForSelector('.hold')));
    const me = p => view(p).seats.find(s => s.id === view(p).me), role = p => view(p).card.role;
    const twice = async (p, f) => { const b = await p.locator('.hold').boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await sleep(70); await p.mouse.up(); await sleep(110); return hold(p, f); };
    const front = p => p.locator('.front').innerText(), make = async (p, name) => { await press(p, /^زوّر/); await tap(p, p.locator(`.who.give:has(b:text-is("${name}"))`)); };
    // somebody of the mafia, and somebody else who is spoken to in the same way, or the words would differ
    const [[bad, good]] = rest.filter(p => role(p) === 'mafia').flatMap(b => rest.filter(p => role(p) !== 'mafia' && me(p).g === me(b).g).map(p => [b, p]));
    const other = rest.find(p => role(p) !== 'mafia' && p !== good), name = { citizen: 'المواطن', doctor: 'الطبيب', detective: 'المحقق' }[role(good)];

    // without a forged card two presses are two looks at the real one
    assert.ok((await twice(good, () => front(good))).includes(name));
    // the mafia looks like everybody else
    told.length = 0;
    await make(bad, name); await bad.locator('.ways').waitFor(); await press(bad, 'فهمت');
    assert.equal(await twice(bad, () => front(bad)), await hold(good, () => front(good)), 'word for word a true card');
    assert.ok(!told.some(([id]) => id === me(bad).id), 'the server is not told, not even that he has looked');
    assert.match(await hold(bad, () => front(bad)), /المافيا/, 'one press is the real one');
    await until(() => told.some(([id, t]) => id === me(bad).id && t === 'seen'), 'the referee to hear of the look at the real one');
    // and somebody else plays the mafia, with the friends of his choice
    await make(other, 'المافيا'); await other.getByText(/منو ربع[كچ] بالمزوّرة/).waitFor();
    assert.equal(await other.locator('.pickme.on').count(), 1, 'as many names as on a true card');
    const victim = me(good).name; if (!await other.locator('.pickme.on', { hasText: victim }).count()) await tap(other, other.locator('.pickme', { hasText: victim })); await other.locator('.pickme.on', { hasText: victim }).waitFor();
    assert.equal(await other.locator('.pickme.on').count(), 1);
    await press(other, 'اطبعها'); await press(other, 'فهمت');
    const seen = await twice(other, () => front(other)); assert.match(seen, /المافيا/); assert.ok(seen.includes(victim));

    await press(host, /نزّل الليل/); await Promise.all(rest.map(p => p.waitForSelector('.night'))); await dawn(host); await press(host, /طلّع الصبح/); await Promise.all([host, ...rest].map(paper));
    await bad.reload(); await bad.waitForSelector('.suspects'); await sleep(200);
    // side by side in the day: the same picture, not only the same words
    const [x, y] = [await twice(bad, () => bad.locator('.flip').screenshot()), await hold(good, () => good.locator('.flip').screenshot())];
    assert.ok(await alike(x, y), 'the forged card is the same picture');
    assert.ok(!await alike(x, await hold(bad, () => bad.locator('.flip').screenshot())), 'and this check would notice another one');
    await press(bad, /^زوّر/); await press(bad, /^احرگ/); assert.match(await twice(bad, () => front(bad)), /المافيا/, 'burnt');
    // the next game begins with clean hands and with its own paper, also after one that was broken off
    await press(host, 'القائمة'); await press(host, 'وگف اللعبة'); await press(host, /^أكيد/);
    await press(host, 'وزّع الورق'); await other.waitForSelector('.hold');
    assert.equal(await twice(other, () => front(other)), await hold(other, () => front(other)));
    await press(host, /نزّل الليل/); await other.waitForSelector('.night'); await dawn(host); await press(host, /طلّع الصبح/); await other.waitForSelector('.gazette');
    await done();
  },

  /** Slippers through the room: who is hit hears of it, all see the same face afterwards, three a day, and nothing of it in the dark. */
  async throws() {
    const { host, rest, code, done } = await room(5, { calm: false }), { game } = app.rooms.find(code), [a, b, c, d] = rest, dice = game.rng;
    const still = await phone(browser, `${app.url}/r/${code}`, { size: SHAPES.big, calm: true, ...as(9) }); // somebody who wants no motion on his phone
    await still.waitForSelector('.board');
    const id = new Map([host, still, ...rest].map(p => [p, view(p).me])), face = (p, q) => p.locator(`[data-who="${id.get(q)}"]`).first();
    const hurl = async (p, q, what, luck = 0.1) => { await p.locator(`.arms [data-arm=${what}]`).click(); game.rng = () => luck; await face(p, q).click(); };
    const hit = async (p, word, from) => { await p.locator('.ouch').waitFor(); const t = await p.locator('.ouch').innerText(); assert.match(t, word); assert.ok(t.includes(from), `${t} says who it was`); };

    // before the game, while they wait for the last one
    await hurl(a, still, 'slipper'); await hit(still, /طاخ/, 'زينب');
    assert.equal(await still.locator('.ouch').evaluate(e => getComputedStyle(e).opacity), '1', 'to be seen without any motion too');
    assert.equal(await a.locator('.ouch').count() + await b.locator('.ouch').count(), 0, 'on nobody else\'s phone');
    await press(still, 'القائمة'); await still.locator('.sheet').waitFor(); // it covers the page, and stops no thumb
    // two at once, side by side: one can read what is said about them
    const [, left, right, ...hands] = game.list.map(s => s.id);
    game.rng = () => 0.1; [left, right].forEach((q, i) => game.act(hands[i], { t: 'throw', id: q, what: 'slipper' }));
    await until(() => host.locator('.said').count(), 'what is said about it'); await sleep(800);
    assert.ok(await host.locator('.said').evaluateAll(all => { const r = all.map(e => e.getBoundingClientRect()); return r.every((p, i) => r.every((q, k) => k <= i || p.left >= q.right || q.left >= p.right || p.top >= q.bottom || q.top >= p.bottom)); }), 'one lies on the other');
    await still.context().close();

    game.rng = dice;
    await until(() => !game.who(id.get(still)).on, 'the server to notice');
    game.act(id.get(host), { t: 'kick', id: id.get(still) });
    await press(host, 'وزّع الورق'); await a.waitForSelector('.hold');
    await press(host, /نزّل الليل/); await pick(host, 'زينب'); await press(host, /^التالي/); await pick(host, 'مصطفى');
    await dawn(host); await press(host, /طلّع الصبح/); await sleep(1500); await Promise.all([host, ...rest].map(paper));
    assert.equal(view(c).seats.find(s => s.id === id.get(c)).dead, 'night');
    for (const [q, what, word, luck] of [[a, 'knife', /شگ/], [b, 'gun', /طگ/], [d, 'grenade', /بوووم/, 0.5]]) { await hurl(c, q, what, luck); await hit(q, word, 'مصطفى'); } // the dead may
    await hurl(c, a, 'slipper'); await c.getByText('خلصن رمياتك').waitFor();
    assert.equal(game.who(id.get(c)).thrown, 3);
    // from the list of the referee one press is enough
    await tap(host, host.locator('.row-man', { hasText: 'حسون' })); game.rng = () => 0.1; await host.locator('.sheet [data-arm=slipper]').click(); await press(host, 'سدّها');
    await until(() => view(d).seats.find(s => s.id === id.get(b)).marks === 'hs', 'both marks');
    await until(async () => (await Promise.all(rest.map(p => p.evaluate(() => !document.getElementById('air')?.childElementCount)))).every(Boolean), 'the air to clear');
    const shots = async p => (await p.evaluate(() => Promise.all([...document.images].map(i => i.decode()))), Promise.all([a, b, d].map(q => face(p, q).screenshot())));
    const [one, ...others] = await Promise.all(rest.map(shots));
    assert.equal(new Set(rest.map(p => JSON.stringify(view(p).seats.map(s => s.marks)))).size, 1);
    for (const x of others) for (const i of [0, 1, 2]) assert.ok(await alike(x[i], one[i]), `face ${i} is not the same on every phone`);
    assert.ok(!await alike(one[0], one[1]), 'and this check would notice');
    await press(a, 'اكتم الصوت'); await btn(a, 'رجّع الصوت').waitFor();
    await a.reload(); await a.waitForSelector('.suspects'); await btn(a, 'رجّع الصوت').waitFor(); await sleep(300);
    const later = await shots(a);
    for (const i of [0, 1, 2]) assert.ok(await alike(later[i], one[i]), `face ${i} is another one after coming back`);

    // the night falls while something is in the air
    await hurl(d, b, 'grenade', 0.5); await sleep(250); game.rng = dice; await press(host, /نزّل الليل/);
    await Promise.all(rest.map(p => p.waitForSelector('.night'))); await sleep(700);
    const [first, ...dark] = await Promise.all(rest.map(p => p.screenshot()));
    dark.forEach((x, i) => assert.ok(first.equals(x), `phone ${i + 2} looks different at night`));
    for (const p of rest) assert.equal(await p.evaluate(() => document.getElementById('air')?.childElementCount ?? 0), 0);
    await dawn(host); await press(host, /طلّع الصبح/); await sleep(1500); await Promise.all(rest.map(paper));
    for (const p of rest) { assert.ok(view(p).seats.every(s => !s.marks), 'the morning washes every face'); assert.equal(await p.locator('.arms .left').innerText(), '٣'); }
    await done();
  },

  /** One picture on one phone is enough: whoever points a camera at it is in the room. */
  async scan() {
    const eye = await browser.newPage();
    await eye.addScriptTag({ path: createRequire(import.meta.url).resolve('jsqr') });
    /** What a camera sees: a bit crooked, small and pale. */
    const read = async p => eye.evaluate(async src => {
      const i = new Image(); i.src = src; await i.decode();
      const c = new OffscreenCanvas(i.width * 1.1, i.height * 1.1).getContext('2d');
      c.fillStyle = '#555'; c.fillRect(0, 0, 9999, 9999); c.translate(i.height * 0.08, 10); c.rotate(0.06); c.filter = 'blur(.6px) contrast(.7)'; c.drawImage(i, 0, 0);
      const d = c.getImageData(0, 0, c.canvas.width, c.canvas.height);
      return globalThis.jsQR(d.data, d.width, d.height)?.data;
    }, `data:image/png;base64,${(await p.screenshot()).toString('base64')}`);

    const { host, code, done } = await room(1), link = `${app.url}/r/${code}`;
    for (const [shape, [width, height]] of Object.entries(SHAPES)) {
      await host.setViewportSize({ width, height });
      await press(host, 'دز الرابط'); await sleep(300);
      assert.equal(await read(host), link, `a camera reads it from the ${shape} phone`);
      await press(host, 'سدّها');
    }
    const seats = () => host.locator('.pinned').count();
    // somebody who has played before: not a single press
    const zed = await phone(browser, link, { calm: true, ...as(1) });
    await zed.waitForSelector('.board'); assert.equal(await seats(), 2);
    // the page was closed and the code is scanned again: the same seat, not a second one
    await zed.close({ runBeforeUnload: false });
    await until(() => app.rooms.find(code).game.list.some(s => !s.on), 'the server to notice');
    const again = await zed.context().newPage(); await again.goto(link); await again.waitForSelector('.board');
    assert.equal(await seats(), 2);
    // somebody new has only a name to give
    const noob = await phone(browser, link, { calm: true });
    await noob.getByLabel('اسمك').fill('ضيف جديد'); await press(noob, /^ادخل/); await noob.waitForSelector('.board');
    assert.equal(await seats(), 3);
    // the digits lead in just as straight, and a room that is gone says so
    const digits = await phone(browser, app.url, { calm: true, ...as(2) });
    await press(digits, 'عندي رمز'); await digits.getByLabel('رمز الغرفة، أربع أرقام').fill(code); await digits.waitForSelector('.board');
    assert.equal(await seats(), 4);
    const lost = await phone(browser, `${app.url}/r/${code === '1000' ? 1001 : 1000}`, { calm: true, ...as(3) });
    await lost.getByText('ماكو غرفة').waitFor();
    // a full room: he sees who is inside, and why he is not
    for (let i = 4; i < 13; i++) app.rooms.join(code, { name: `ضيف ${i}`, face: '0000', g: 'm' });
    const late = await phone(browser, link, { calm: true, ...as(4) });
    await late.locator('.toast').getByText('المحلة متروسة').waitFor(); await late.waitForSelector('.door');
    await Promise.all([again, noob, digits, lost, late, eye].map(p => p.context().close()));
    await done();
  },

  /** The smallest table: two whole games, one after the other, with a new referee for the second. */
  async whole() {
    const { host, rest, all, done } = await room(5, { calm: false });
    const play = async (ref, players) => {
      await Promise.all(players.map(p => p.waitForSelector('.hold')));
      const role = p => view(p).card.role, name = p => view(p).seats.find(s => s.id === view(p).me).name;
      const dealt = players.map(role).sort();
      assert.deepEqual(dealt, ['citizen', 'detective', 'doctor', 'mafia'], 'four players, four cards');
      const bad = players.find(p => role(p) === 'mafia'), doc = players.find(p => role(p) === 'doctor'), cop = players.find(p => role(p) === 'detective'), man = players.find(p => role(p) === 'citizen');
      const [baddy, medic, victim] = [bad, doc, man].map(name); // at night no phone is told even its own name
      await press(ref, /نزّل الليل/);
      await ref.locator('.stations .now', { hasText: 'الطبيب' }).waitFor(); await pick(ref, medic); await press(ref, 'التالي');
      await ref.locator('.stations .now', { hasText: 'المافيا' }).waitFor(); await pick(ref, victim); await press(ref, 'التالي');
      await ref.locator('.stations .now', { hasText: 'المحقق' }).waitFor(); await pick(ref, baddy); await ref.locator('.answer.mafia').waitFor(); await press(ref, 'التالي');
      await press(ref, /طلّع الصبح/);
      for (const p of [ref, ...players]) { await p.waitForSelector('.gazette'); assert.ok((await p.locator('.gazette').innerText()).includes(victim), 'the paper names the dead'); }
      await sleep(1600);
      await Promise.all([ref, ...players].map(paper));
      await man.getByText(/إنت[ي]? ميت/).waitFor();
      assert.equal(await cop.getByText(/إنت[ي]? ميت/).count(), 0);
      await tap(ref, ref.locator('.row-man', { hasText: baddy })); await press(ref, /بالتصويت/);
      for (const p of players) assert.match(await p.locator('.verdict').innerText({ timeout: 6000 }), /المافيا/);
      await Promise.all([ref, ...players].map(paper));
      await tap(ref, ref.locator('.verdict-hint.town')); await tap(ref, ref.locator('.sheet .btn.main'));
      await Promise.all([ref, ...players].map(p => p.getByText('فازت المحلة').waitFor()));
    };
    await press(host, 'وزّع الورق');
    await play(host, rest);
    await press(host, 'لعبة ثانية');
    await rest[0].getByText('إنتي الحكم').waitFor(); // the next one in the circle
    await press(host, 'وزّع الورق'); // the host still owns the room
    await play(rest[0], [host, ...rest.slice(1)]);
    assert.equal(view(host).games, 2);
    await done(all);
  },

  /** Nobody is the referee: a night, a morning and a vote, led by the app, on seven phones. */
  async auto() {
    const { host, all, code, done } = await room(7), { game } = app.rooms.find(code), stage = s => until(() => game.auto?.stage === s, s);
    const me = p => view(p).seats.find(s => s.id === view(p).me), card = p => view(p).card, of = r => all.filter(p => card(p).role === r), face = (p, q) => p.locator('.pickme', { hasText: me(q).name });
    const choose = async (p, q) => { const f = p === q ? p.locator('.pickme', { hasText: 'إنت' }) : face(p, q); await tap(p, f); await p.locator('.pickme.on').waitFor(); }, ok = (p, name) => press(p, name ?? /^تم/);
    const look = p => hold(p, () => p.locator('.front').innerText());
    await tap(host, host.getByRole('radio', { name: 'التطبيق' })); await all[1].getByText('الحكم: التطبيق').waitFor();
    await press(host, 'وزّع الورق'); await Promise.all(all.map(p => p.waitForSelector('.hold')));
    for (const p of all.slice(1)) await look(p);
    assert.equal(game.phase, 'cards', 'it waits for the last one'); await look(host);
    await Promise.all(all.map(p => p.waitForSelector('.auto')));
    const [bad, pal] = of('mafia'), [doc] = of('doctor'), [cop] = of('detective'), [man, girl, last] = of('citizen');
    // what was sent to a phone up to now names nobody's card but its own
    for (const p of all) for (const f of p.wire) for (const [, role] of f.matchAll(/"role":"(\w+)"/g)) assert.equal(role, card(p).role, 'somebody else\'s card on the wire');
    for (const p of [man, girl, last]) assert.match(await text(p), /سؤال للكل/, 'whoever has nothing to do is asked something too');

    await choose(bad, man); await pal.locator('.pickme:has(.by .mug)', { hasText: me(man).name }).waitFor(); // the family sees what he has in mind
    assert.ok(await face(bad, pal).isDisabled(), 'not one of them'); assert.equal(await girl.locator('.by .mug').count(), 0);
    await choose(pal, man); await choose(doc, girl); await choose(cop, bad); for (const p of [man, girl]) await choose(p, last);
    await cop.reload(); await cop.locator('.pickme.on', { hasText: me(bad).name }).waitFor(); // back in the same place, with the same choice
    for (const p of [bad, pal, doc, cop, man, girl]) await ok(p);
    await ok(girl, 'غيّرت رأيي'); assert.equal(game.phase, 'night'); await ok(girl);
    const his = game.who(view(last).me); await last.goto(`${app.url}/robots.txt`); await until(() => !his.on, 'the server to notice'); // he is on another page
    assert.equal(game.phase, 'night', 'he is waited for'); his.off -= 21_000; game.auto.settle();
    await stage('talk'); await last.goto(`${app.url}/r/${code}`);
    await Promise.all(all.map(async p => { await p.waitForSelector('.gazette'); const t = await p.locator('.gazette').innerText(); assert.ok(t.includes(me(man).name), 'the dead'); assert.ok(t.includes(me(last).name), 'and the gossip'); await paper(p); }));

    // the answer is on the page behind the button that everybody has
    for (const [p, words] of [[cop, /مافيا/], [girl, /ما عند[كچ] شغل/]]) { await press(p, /^شغل/); assert.match(await p.locator('.sheet').innerText(), words); await press(p, 'سدّها'); }
    for (const p of all) if (p !== cop) assert.ok(!p.wire.some(f => f.includes('"notes"')), 'the answer went to the wrong phone');
    const four = [cop, girl, doc, last]; for (const p of four.slice(0, 3)) await press(p, /نصوّت/); assert.equal(game.auto.stage, 'talk'); await press(last, /نصوّت/); // four of six
    await stage('vote'); await Promise.all(all.map(p => p.waitForSelector('.ballot')));
    assert.match(await text(man), /الميت ما يصوّت/);
    for (const p of four) { await choose(p, bad); await press(p, /^صوتي على/); }
    await choose(bad, cop); await press(bad, /^صوتي على/); await tap(pal, pal.locator('.nobody'));
    for (const p of all) assert.ok(!p.wire.some(f => f.includes('"votes"')), 'who voted for whom is told only when all have');
    await press(pal, 'صوتي: محد');
    await stage('count'); await Promise.all(all.map(p => p.locator('.verdict').waitFor()));
    for (const p of all) { const t = await p.locator('.fall').innerText(); assert.ok(t.includes(me(bad).name)); assert.match(t, /المافيا/); await paper(p); assert.equal(await p.locator('.tally .out .hands i').count(), 4); }
    for (const p of [cop, girl, doc, last, pal]) await press(p, 'كمّلوا');
    await until(() => game.phase === 'night' && game.n === 2, 'the second night'); await man.getByText(/إنت[ي]? ميت|ارتاح|شوف/).first().waitFor();

    // the host does not want to wait for anybody: straight to the paper, straight to the vote; and the last of them is found
    const skip = async () => { await press(host, 'القائمة'); await press(host, 'مشّيها بلا انتظار'); await host.waitForSelector('.sheet', { state: 'detached' }); };
    await skip(); await stage('talk'); await Promise.all(all.map(async p => { await p.waitForSelector('.gazette'); await paper(p); }));
    assert.equal(game.list.filter(s => s.dead).length, 2, 'nobody chose, nobody died');
    await skip(); await stage('vote'); for (const p of four) { await choose(p, pal); await press(p, /^صوتي على/); } await tap(pal, pal.locator('.nobody')); await press(pal, 'صوتي: محد');
    await stage('count'); await Promise.all(all.map(async p => { await p.locator('.verdict').waitFor(); await paper(p); })); await skip();
    await Promise.all(all.map(p => p.waitForSelector('.poster'))); assert.equal(game.phase, 'over');
    for (const p of all) for (const q of all) assert.ok((await text(p)).includes(me(q).name), 'every card is open now');
    await press(host, 'لعبة ثانية'); await all[1].waitForSelector('.board');
    await done();
  },

  /** The pages of a game without a referee on every shape of phone, each with another card in the hand; twice, with the cards moved on. */
  async 'shape-auto'() {
    const { host, all, code, done } = await room(6, { shapes: Object.values(SHAPES) }), { game } = app.rooms.find(code), names = Object.keys(SHAPES);
    const see = async what => { await sleep(260); await Promise.all(all.map(async (p, i) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/auto-${what}-${names[i % 5]}${i > 4 ? '-2' : ''}.png` }); assert.deepEqual(await lint(p), [], `${what}, ${names[i % 5]}`); })); };
    const every = f => Promise.all(all.map(f)), skip = () => { game.act(view(host).me, { t: 'skip' }); game.changed(); }, stage = s => until(() => game.auto?.stage === s, s);
    const give = list => { game.players.forEach((s, i) => Object.assign(s, { dead: null, card: { role: list[i] ?? 'citizen', gang: 0, seen: true, fresh: false } })); Object.assign(game.deck, { cards: list.map(r => [r, 1]) }); game.changed(); };
    await tap(host, host.getByRole('radio', { name: 'التطبيق' })); await see('lobby'); await tap(host, host.getByRole('radio', { name: 'فوضى' }));
    game.act(view(host).me, { t: 'bots', to: 9 }); await host.getByText('٩ لاعبين').first().waitFor(); await see('chaos'); await press(host, /يختار من/); await see('who'); await press(host, 'سدّها');
    await press(host, 'وزّع الورق'); await every(p => p.waitForSelector('.hold')); await see('cards');
    await Promise.all(all.slice(0, 5).map(p => hold(p, () => {}))); await see('seen'); // the last one has not looked yet
    for (const [k, list] of [['witch', 'inspector', 'bomber', 'matchmaker', 'power', 'sniper'], ['inspector', 'bomber', 'witch', 'ghost', 'trouble', 'eye']].entries()) {
      give([...list, 'mafia']); skip(); await every(p => p.waitForSelector('.auto')); await see(`${k}night`);
      const answer = async p => { const yes = p.getByRole('radio', { name: 'إي' }), f = p.locator('.pickme:not(:disabled)'); if (await yes.count()) return tap(p, yes); await tap(p, f.nth(3)); if (await btn(p, 'باقي واحد').count()) await tap(p, f.nth(5)); await p.locator('.pickme.on').first().waitFor(); };
      await every(answer); await see(`${k}chosen`); await every((p, i) => (i === 5 ? null : press(p, /^(تم|التالي)/))); // the last one is still thinking
      await every(async p => { if (view(p).card.role === 'witch') { await answer(p); await press(p, /^تم/); } }); await see(`${k}waiting`);
      await press(all[5], /^(تم|التالي)/); await stage('talk'); await every(p => p.waitForSelector('.gazette')); await see(`${k}paper`); await every(p => paper(p)); await see(`${k}day`);
      await every(p => press(p, /^شغل/)); await see(`${k}job`); await every(p => press(p, 'سدّها'));
      skip(); await stage('vote'); const may = p => view(p).auto.vote; await see(`${k}vote`);
      await every(async p => { if (may(p)) await tap(p, p.locator('.pickme').last()); }); await see(`${k}ballot`); await every(async p => { if (may(p)) await press(p, /^صوتي على/); });
      await stage('count'); await every(p => p.locator('.verdict-line.told').waitFor()); await sleep(1500); await see(`${k}fall`); await every(async p => { if (await p.locator('.show .btn').count()) await paper(p); }); await see(`${k}count`);
      if (game.phase === 'over') break;
    }
    await done();
  },

  /** Quick thumbs, next to the server and far away from it: no press may count for something else than what was under it. */
  async taps() {
    const way = await far(app.port, 280);
    await Promise.all([[way.url, 'far', 900], [app.url, 'near', 500]].map(async ([url, from, rest]) => {
      const { host: h, done } = await room(1, { url }), is = (a, b, what) => assert.deepEqual(a, b, `${from}: ${what}`);
      // The second press comes from the page itself, by its own clock: `ms` after the first one, or after `sel` has come up. From here it would be late on a busy computer.
      const again = (ms, sel) => h.evaluate(([ms, sel]) => new Promise(done => addEventListener('click', ({ clientX, clientY }) => {
        const go = () => setTimeout(() => { const e = document.elementFromPoint(clientX, clientY); if (!e.closest(':disabled')) e.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, clientX, clientY })); done(); }, ms);
        const look = () => (document.querySelector(sel) ? go() : requestAnimationFrame(look));
        if (sel) look(); else go();
      }, { once: true, capture: true })), [ms, sel]);
      const twice = async (b, ms = 170, sel) => { const second = again(ms, sel); await tap(h, b); await second; h.last.at = performance.now(); await sleep(rest); };
      const face = name => h.locator('.pickme', { hasText: name }).first(), night = () => view(h).desk.night, step = () => night().steps[night().i].id;
      await press(h, 'تجربها وحدك؟'); await press(h, '٤ لاعبين'); await btn(h, 'وزّع الورق').waitFor();
      await twice(btn(h, 'وزّع الورق')); is(view(h).phase, 'cards', 'dealt twice is not yet night');
      const men = view(h).seats.filter(s => s.card), [a, b] = men, bad = men.find(s => s.card.role === 'mafia'), good = men.find(s => s.card.role === 'citizen');
      // nothing seems to happen, so he presses again, and just then the night is here
      await twice(btn(h, /نزّل الليل/), 60, '.stations');
      is([view(h).phase, step()], ['night', 'doctor'], 'the first step is not passed over');
      await twice(face(a.name)); is(night().picks, { doctor: [a.id] }, 'a face pressed twice stays chosen');
      await press(h, 'التالي'); await face(b.name).click(); await sleep(rest);
      is([step(), night().picks], ['mafia', { doctor: [a.id], mafia: [b.id] }], 'a face pressed right after «التالي» belongs to the new step');
      await twice(btn(h, 'التالي')); is(step(), 'detective', '«التالي» twice is one step');
      // the referee's thumb goes up or down by this: at no moment may the answer be about the face chosen before
      await h.evaluate(() => { const out = window.told = new Set(); (function look() { out.add([document.querySelector('.pickme.on .name')?.textContent, document.querySelector('.answer b')?.textContent].join('|')); if (window.told) requestAnimationFrame(look); })(); });
      for (const s of [bad, good]) { await tap(h, face(s.name)); await sleep(rest); }
      is(await h.evaluate(() => { const all = [...window.told].filter(x => !x.endsWith('|؟')); window.told = null; return all; }), [`${bad.name}|مافيا`, `${good.name}|مو مافيا`], 'what the detective is told');
      await twice(btn(h, 'التالي')); is([view(h).phase, step()], ['night', 'dawn'], 'and never brings the morning');
      is(night().dead, [b.id], 'who fell');
      await twice(face(a.name)); is(night().dead, [b.id, a.id], 'one more dead, pressed twice');
      await twice(btn(h, 'رجوع')); is(step(), 'detective', '«رجوع» twice is one step');
      await press(h, /^التالي/); await press(h, /طلّع الصبح/); await h.waitForSelector('.gazette');
      await twice(h.locator('.show .btn')); is(view(h).phase, 'day', 'the paper put away twice is not night');
      await press(h, 'القائمة'); await twice(btn(h, 'وگف اللعبة')); is(view(h).phase, 'day', 'a game is not ended by a nervous thumb');
      await press(h, /أكيد/); await h.waitForSelector('.board');
      // in the lobby every quick press counts, and a line of text turns its switch
      const more = btn(h, 'المواطنين: أكثر'), had = view(h).plan.citizens, turns = view(h).set.rotate;
      await tap(h, more); for (let i = 0; i < 3; i++) await more.click();
      is(await h.locator('.stepper b').last().textContent(), '٠١٢٣٤٥٦٧٨٩'[had + 4], 'shown at once');
      await tap(h, h.getByText('يتبدل كل لعبة'));
      await sleep(rest); is([view(h).plan.citizens, view(h).set.rotate], [had + 4, !turns], 'four times more, and the switch');
      await done();
    }));
    way.stop();
  },

  /** The referee changes a card in the middle of the game: its owner sees it, the family notices, nobody else hears anything. */
  async swap() {
    const { host, rest, done } = await room(8);
    await press(host, 'وزّع الورق'); await Promise.all(rest.map(p => p.waitForSelector('.hold')));
    await press(host, /نزّل الليل/); await dawn(host); await press(host, /طلّع الصبح/); await Promise.all([host, ...rest].map(paper));
    const role = p => view(p).card.role, name = p => view(p).seats.find(s => s.id === view(p).me).name;
    const man = rest.find(p => role(p) === 'citizen'), bad = rest.filter(p => role(p) === 'mafia'), others = rest.filter(p => p !== man && !bad.includes(p));
    const before = await Promise.all(others.map(p => p.wire.length)), was = others.map(p => JSON.stringify(view(p)));
    await tap(host, host.locator('.row-man', { hasText: name(man) })); await press(host, /بدّل ورقته/);
    await tap(host, host.locator('.who.give', { hasText: 'المافيا' }).first());
    await until(() => role(man) === 'mafia', 'the new card');
    others.forEach((p, i) => { for (const f of p.wire.slice(before[i])) if (f.startsWith('42["state"')) assert.equal(JSON.stringify(JSON.parse(f.slice(2))[1]), was[i], 'the others are told nothing new'); });
    const shown = await hold(man, () => man.locator('.front').innerText());
    assert.match(shown, /تبدّلت!/); assert.match(shown, /المافيا/);
    for (const p of bad) { assert.ok(shown.includes(name(p))); assert.ok((await hold(p, () => p.locator('.front').innerText())).includes(name(man)), 'the family sees the new one'); }
    await sleep(200);
    assert.doesNotMatch(await hold(man, () => man.locator('.front').innerText()), /تبدّلت!/, 'news only once');
    await done();
  },

  /** A dark screen, a refresh and a lost line in every phase: the same place and the same card. */
  async back() {
    const { host, rest, done } = await room(6), p = rest[0], check = async (sel, what) => { await p.reload(); await p.waitForSelector(sel); await host.reload(); await host.waitForSelector(what); };
    await check('.board', '.file');
    await press(host, 'وزّع الورق');
    await p.waitForSelector('.hold');
    const card = await hold(p, () => p.locator('.front').innerText());
    await check('.deal .hold', '.looked');
    assert.equal(await hold(p, () => p.locator('.front').innerText()), card);
    await lose(p, 1500);
    await press(host, /نزّل الليل/);
    await p.waitForSelector('.night', { timeout: 15_000 });
    await pick(host, 'نور');
    await check('.night', '.pickme.on');
    await dawn(host);
    await Promise.all([lose(p, 2500), sleep(400).then(() => press(host, /طلّع الصبح/))]);
    await p.waitForSelector('.gazette', { timeout: 15_000 }); // it missed the moment, not the paper
    await paper(p);
    await check('.suspects', '.roster');
    assert.equal(await p.locator('.gazette').count(), 0, 'an old paper is not news');
    assert.equal(await hold(p, () => p.locator('.front').innerText()), card);
    await press(host, 'خلصت اللعبة'); await tap(host, host.locator('.sheet .btn.big').first());
    await p.waitForSelector('.poster');
    await check('.poster', '.poster');
    await press(host, 'لعبة ثانية');
    await p.waitForSelector('.file'); // the next referee
    await done();
  },

  /** The phone of the referee dies in the middle of the night: nobody stays in the dark for ever. */
  async lost() {
    const { host, rest, code } = await room(6), [ref, p] = rest, { game } = app.rooms.find(code);
    await press(host, 'غيّره'); await tap(host, host.locator('.pickme', { hasText: 'زينب' }));
    await ref.getByText('إنتي الحكم').waitFor();
    await press(host, 'وزّع الورق');
    await press(ref, /نزّل الليل/);
    await p.waitForSelector('.night');
    const gone = () => { Object.assign(game.who(game.ref), { on: false, off: Date.now() - 61_000 }); game.changed(); }; // and a minute later
    // a phone that was open when he vanished is dark when he is back, and nothing lies over its button when its own line is cut
    await press(p, 'شغل الليلة'); await p.waitForSelector('.near');
    gone(); await p.getByText('الحكم اختفى').waitFor();
    game.who(game.ref).on = true; game.changed(); await p.getByText('الزر عند الكل').waitFor();
    await p.context().setOffline(true); for (const s of app.io.sockets.sockets.values()) if (s.data.seat?.id === view(p).me && s.data.seat.room.code === code) s.conn.close();
    await p.waitForSelector('.lost'); if (SHOTS) await p.screenshot({ path: `${SHOTS}/lost-line.png` });
    const [bar, line] = await Promise.all(['.lost', '.night footer p'].map(x => p.locator(x).boundingBox())); assert.ok(line.y + line.height <= bar.y, `the words about the line lie over the button: ${line.y + line.height} > ${bar.y}`);
    await p.context().setOffline(false); await p.waitForSelector('.lost', { state: 'detached' });
    await ref.context().close(); await until(() => !game.who(game.ref).on, 'the server to notice'); gone();
    await Promise.all([host, p].map(x => x.getByText('الحكم اختفى').waitFor()));
    if (SHOTS) await host.screenshot({ path: `${SHOTS}/lost-host.png` });
    assert.equal(await p.getByRole('button').count(), 0);
    await press(host, 'وگف اللعبة'); await press(host, /أكيد/);
    await Promise.all([host, p].map(x => x.waitForSelector('.board')));
    await host.context().close();
  },

  /** One person, one browser, several tabs. */
  async tabs() {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' }), tab = async url => { const p = await ctx.newPage(); p.setDefaultTimeout(6000); await p.goto(url); return p; };
    const a = await tab(app.url);
    await press(a, 'افتح غرفة');
    await a.getByLabel('اسمك').fill('أبو التجربة');
    await press(a, 'افتح الغرفة');
    await a.waitForSelector('.case');
    const b = await tab(a.url());
    await btn(b, /أبو التجربة/).waitFor(); // «your seat is kept», and next to it a new player with another name
    await press(b, 'ادخل لاعب جديد');
    await b.waitForSelector('.board');
    assert.equal(await a.locator('.pinned').count(), 2);
    assert.equal(new Set(await a.locator('.pinned .name').allInnerTexts()).size, 2);
    assert.match(await a.evaluate(() => localStorage['mahalla.me']), /أبو التجربة/, 'the first one is remembered, not the spare one');
    await press(a, 'كمّلها بوهميين'); await press(a, '٤ لاعبين');
    await until(() => a.locator('.pinned').count().then(n => n === 5), 'pretend players');
    await press(a, 'وزّع الورق');
    await b.waitForSelector('.hold');
    // the same seat in a third tab: it moves there, and back
    const c = await tab(a.url());
    await c.locator('.idcard.mine').first().click();
    await Promise.race([a.waitForSelector('.taken'), b.waitForSelector('.taken')]);
    await done();
    async function done() { await ctx.close(); }
  },

  /** The game as an app on a home screen: its first page, and the way back into the game the phone has closed. */
  async app() {
    const app$ = ({ me }) => { Object.defineProperty(navigator, 'standalone', { value: true }); if (me && !localStorage.getItem('mahalla.me')) localStorage.setItem('mahalla.me', JSON.stringify(me)); };
    const { host, rest, code, done } = await room(5), { game } = app.rooms.find(code);
    const p = await phone(browser, app.url, { calm: true, before: app$, arg: { me: as(9).arg } }), again = async old => { await old.close(); const q = await old.context().newPage(); q.setDefaultTimeout(6000); await q.goto(app.url); return q; };
    await press(p, 'عندي رمز'); await p.getByLabel('رمز الغرفة، أربع أرقام').fill(code); await p.waitForSelector('.board');
    await press(host, 'وزّع الورق'); await p.waitForSelector('.hold');
    const n = game.seats.size, card = await hold(p, () => p.locator('.front').innerText());
    let q = await again(p); await q.waitForSelector('.hold');
    assert.equal(await hold(q, () => q.locator('.front').innerText()), card, 'the same card');
    assert.equal(game.seats.size, n, 'and no second seat');
    // in a browser a new tab is a new player, as ever
    const tab = await rest[0].context().newPage(); await tab.goto(app.url); await btn(tab, 'افتح غرفة').waitFor(); assert.equal(await tab.locator('.hold').count(), 0);
    // when that evening is over the first page is there, without a word about it
    app.rooms.close(app.rooms.find(code)); q = await again(q);
    await btn(q, 'افتح غرفة').waitFor(); assert.equal(await q.locator('.note').count(), 0); assert.ok(await q.getByText('حيدر').count(), 'and knows him');
    // the first time the app knows of the browser it came from only the cookies
    const from = await browser.newContext(); await from.addCookies(await rest[0].context().cookies());
    await from.addInitScript(app$, {}); const first = await from.newPage(); await first.goto(app.url); await first.locator('.idcard .name', { hasText: 'زينب' }).waitFor();
    await from.close();
    // the title, however little room there is
    for (const size of [...Object.values(SHAPES), [440, 764], [390, 664]]) {
      const s = await phone(browser, `${app.url}/r/1`, { size, calm: true, ...as(0) }); await s.locator('.note').waitFor(); await s.locator('.idcard').waitFor();
      const [title, hat] = await Promise.all(['.logo', '.trio button:nth-child(2)'].map(x => s.locator(x).boundingBox()));
      assert.ok(hat.y > title.y + title.height - 26, `the hat covers the title by ${Math.round(title.y + title.height - hat.y)} on ${size}`); assert.ok(hat.width > 90, `${hat.width} is a small man on ${size}`);
      await s.context().close();
    }
    await q.context().close(); await tab.close();
    await Promise.all([host, ...rest].map(x => x.context().close()));
  },

  /** The free server is asleep: our own screen, and then straight to the room. */
  async asleep() {
    const own = await serve({ log: () => {} }), p = await phone(browser, own.url, { size: SHAPES.big, ...as(0) });
    await btn(p, 'افتح غرفة').waitFor();
    await p.evaluate(() => navigator.serviceWorker.ready);
    await until(() => p.evaluate(async () => (await caches.keys()).length > 0), 'the page to be kept');
    await own.stop();
    await p.reload();
    await p.getByText('دا نصحّي المحلة…').waitFor();
    if (SHOTS) { await sleep(500); await p.screenshot({ path: `${SHOTS}/asleep.png` }); }
    const again = await serve({ port: own.port, log: () => {} });
    await btn(p, 'افتح غرفة').waitFor({ timeout: 15_000 });
    await press(p, 'افتح غرفة');
    await p.waitForSelector('.case');
    await p.context().close();
    await again.stop();
  },
};

/** Every screen on one shape of phone, with that many players: nothing cut, nothing out of reach. */
for (const [shape, size] of Object.entries(SHAPES)) parts[`shape-${shape}`] = async () => {
  const bad = [], n = { small: 13, common: 8, big: 13, sideways: 7, fold: 11 }[shape];
  const rims = new Set(), see = async (p, what) => { await sleep(90); if (SHOTS) await p.screenshot({ path: `${SHOTS}/${shape}-${what}.png` }); for (const x of [...await lint(p), ...await rim(p, rims)]) bad.push(`${what}: ${x}`); };
  const first = await phone(browser, app.url, { size, calm: true });
  await btn(first, 'افتح غرفة').waitFor(); await see(first, 'home');
  await press(first, 'عندي رمز'); await see(first, 'code'); await press(first, 'سدّها');
  await press(first, 'شلون نلعب؟'); await see(first, 'how'); await press(first, 'منو بالمحلة؟'); await see(first, 'roles'); await press(first, 'سدّها');
  await press(first, 'افتح غرفة'); await see(first, 'studio');
  await first.context().close();

  const { host: h, rest, all, code, done } = await room(n, { shapes: [size] }), [p] = rest;
  await see(h, 'lobby'); await see(p, 'lobby-guest');
  await press(h, 'دز الرابط'); await see(h, 'share'); await press(h, 'سدّها');
  const door = await phone(browser, `${app.url}/r/${code}`, { size, calm: true }); // no name yet
  await btn(door, /^ادخل/).waitFor(); await see(door, 'door'); await door.context().close();
  await tap(h, h.locator('.pinned').nth(2)); await see(h, 'guest'); await press(h, 'سدّها');
  await press(h, 'غيّره'); await see(h, 'choose-ref'); await press(h, 'سدّها');
  if (n > 10) { await tap(h, h.getByRole('radio', { name: 'عصابتين' })); await h.waitForSelector('[aria-checked=true]:text("عصابتين")'); await see(h, 'lobby-gangs'); }
  await press(h, 'ضيف شخصيات'); await see(h, 'cast'); await press(h, 'سدّها');
  await add(h, 'الزعيم');
  await press(h, 'المواطنين: أقل'); await btn(h, 'كمّلها بمواطنين').waitFor(); await see(h, 'lobby-short'); await press(h, 'كمّلها بمواطنين');
  await press(h, 'وزّع الورق');
  await Promise.all(rest.map(x => x.waitForSelector('.hold')));
  await see(p, 'card'); await see(h, 'ref-cards');
  await press(p, /^زوّر/); await see(p, 'forge'); await tap(p, p.locator('.who.give', { hasText: 'المافيا' }).first());
  if (n > 7) { await p.waitForSelector('.sheet .pickme'); await see(p, 'forge-kin'); await press(p, 'اطبعها'); }
  await p.waitForSelector('.ways'); await see(p, 'forge-done'); await press(p, 'فهمت');
  await p.waitForSelector('.sheet', { state: 'detached' });
  // the fullest card: a family
  const fam = rest.find(x => view(x).card.kin?.length) ?? p;
  await hold(fam, () => see(fam, 'card-held'));
  const boss = rest.find(x => view(x).card.role === 'boss');
  if (boss) await hold(boss, () => see(boss, 'card-boss'));
  await press(h, /نزّل الليل/); await p.waitForSelector('.night'); await see(p, 'night');
  await press(fam, 'شغل الليلة'); await fam.waitForSelector('.near'); await see(fam, 'lit'); await tap(fam, fam.locator('.pickme:not(:disabled)').last()); await fam.waitForSelector('.pickme.on'); await see(fam, 'lit-on');
  await press(fam, 'تم'); await fam.getByText('وصل. كمّلوا نوم.').waitFor(); await see(fam, 'night-done');
  for (let i = 0; i < 6 && !await btn(h, /طلّع الصبح/).count(); i++) {
    const c = h.locator('.pickme:not(:disabled)'); await tap(h, c.nth((i * 2 + 2) % await c.count())); await h.waitForSelector('.pickme.on');
    await see(h, `step-${i}`);
    const box = await h.locator('.answer').count() && await h.locator('.answer').boundingBox();
    if (box && (box.y < 0 || box.y + box.height > size[1])) bad.push(`step-${i}: the answer for the detective is out of sight`);
    await press(h, 'التالي'); await sleep(120);
  }
  await see(h, 'dawn'); await press(h, /طلّع الصبح/);
  await p.waitForSelector('.gazette'); await see(p, 'paper'); await see(h, 'paper-ref');
  await Promise.all(all.map(paper));
  await press(h, '٣ دقايق'); await p.waitForSelector('.timer'); await see(p, 'day'); await see(h, 'day-ref');
  await hold(fam, () => see(fam, 'day-held'));
  await tap(h, h.locator('.row-man', { hasText: 'زينب' })); await see(h, 'man');
  const { game } = app.rooms.find(code), dice = game.rng;
  game.rng = () => 0.1; await h.locator('.sheet [data-arm=grenade]').click(); await p.waitForSelector('.ouch'); game.rng = dice; await see(p, 'ouch'); await p.waitForSelector('.ouch', { state: 'detached' });
  await press(h, /بدّل ورقته/); await see(h, 'swap'); await press(h, 'سدّها');
  await tap(h, h.locator('.row-man').nth(2)); await press(h, /بالتصويت/);
  await p.waitForSelector('.fall .btn'); await see(p, 'fall'); await Promise.all(all.map(paper));
  await press(p, 'القائمة'); await see(p, 'menu'); await press(p, 'سدّها');
  await press(h, 'خلصت اللعبة'); await see(h, 'win'); await tap(h, h.locator('.sheet .btn.big').nth(1));
  await p.waitForSelector('.poster'); await sleep(400); await see(p, 'over'); await see(h, 'over-ref');
  await done();
  assert.deepEqual(bad, [], shape);
};

const only = process.argv[2], names = Object.keys(parts).filter(k => !only || k.includes(only));
app = await serve({ log: () => {} });
browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
let failed = 0;
// a few at a time: more would only wait for each other
const queue = [...names], from = Date.now();
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let k; (k = queue.shift());) {
    const t = Date.now(), told = [];
    try { await story.run(told, parts[k]); console.log(`✔ ${k} (${((Date.now() - t) / 1000).toFixed(1)}s)`); } catch (e) {
      failed++; console.log(`✖ ${k}\n${String(e.stack ?? e).slice(0, 2500)}`);
      for (const r of told.slice(-6)) console.log(`    ${((r.at - t) / 1000).toFixed(1)}s ${r.phase ?? ''} ${r.what} ${r.took === undefined ? 'never pressed' : `${r.took} ms`}`);
      const { p } = told.at(-1) ?? {}, file = `${SHOTS ?? tmpdir()}/failed-${k}.png`;
      if (p) console.log(`    then ${view(p)?.phase}: ${(await text(p).catch(() => '')).replace(/\s+/g, ' ').slice(0, 260)}\n    ${p.errors}\n    ${await p.screenshot({ path: file }).then(() => file, () => 'no picture')}`);
    }
  }
}));
console.log(`${names.length - failed} of ${names.length} parts are fine, ${((Date.now() - from) / 1000).toFixed(0)}s`);
await browser.close();
await app.stop();
process.exit(failed ? 1 : 0);
