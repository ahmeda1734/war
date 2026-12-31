import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EMPTY, run, still } from './help.js';
import { seatsFor } from '../shared/sim.js';
import { STEP } from '../shared/tuning.js';
import { pack } from '../shared/wire.js';
import { dice, wrap } from '../shared/river.js';
const { Line } = await import('../public/js/line.js');
const UP = Math.PI / 2;

/** a server and one phone with a line of so many seconds between them; both live on the same made-up clock */
function link({ delay = 0.07, jitter = 0.03, level = EMPTY, seat = 0, seed = 3 } = {}) {
  const r = run(level), roll = dice(seed), up = [], down = []; let t = 100, due = [0, 0], shot = 0, left = 0; const post = (box, way, what) => { due[way] = Math.max(due[way], t + delay + roll() ** 3 * jitter * 3); box.push({ at: due[way], what }); };
  const me = new Line({ send: (row) => post(up, 0, row), n: 1, seats: r.p.map((p) => ({ animal: p.animal })), seat, place: seatsFor(4)[seat], river: r.river, solid: level.solid, open: (s, side) => r.open(s, side), now: () => t });
  const tick = (dt = 1 / 60) => {
    t += dt; while (up[0]?.at <= t) { const [k, x] = up.shift().what; if (k === 'p') r.press(seat, x); if (k === 'a') r.aim(seat, x); if (k === 'r') r.release(seat); }
    left += dt; while (left >= STEP) { left -= STEP; r.step(); } const said = r.drain(); if (said.length) post(down, 1, ['ev', Math.round(r.time * 1000), said]); if ((shot -= dt) <= 0) { shot += 0.05; post(down, 1, ['s', JSON.parse(JSON.stringify(pack(r.view())))]); }
    while (down[0]?.at <= t) { const [k, a, b] = down.shift().what; if (k === 's') me.shot(a); else me.heard(a, b); } const v = me.update(dt), e = me.drain(); return { v, e };
  };
  return { r, me, tick, run: (s, each) => { const out = []; for (let k = 0; k < s * 60; k++) { each?.(k / 60); out.push(tick()); } return out; } };
}
const jerk = (v) => { let w = 0; for (let k = 1; k < v.length; k++) w = Math.max(w, Math.abs(v[k] - v[k - 1])); return w; };

for (const [name, delay, jitter] of [['a good line', 0.03, 0.01], ['a far server', 0.075, 0.03], ['a bad phone network', 0.14, 0.09]]) test(`over ${name}: the own push shows at once, holds as long as the finger, and the raft never jerks`, () => {
  const l = link({ delay, jitter }); l.run(1.2); assert.ok(l.me.press(0)); const film = l.run(1.6), n = film.length; l.me.release(0); film.push(...l.run(2)); const ys = film.map((f) => f.v.y), v = ys.slice(1).map((y, k) => (y - ys[k]) * 60);
  if (process.env.SHOW) console.log(name, v.filter((_, k) => k % 5 === 0).map((q) => q.toFixed(1)).join(' '));
  assert.ok(film[0].e.some((e) => e.k === 'fart'), 'heard in the same picture'); assert.ok(v[2] > 0.25, `moves at once: ${v.slice(0, 5).map((q) => q.toFixed(2))}`); for (let k = 12; k < n - 1; k++) assert.ok(v[k] > v[k - 10] - 0.25, `gets faster while the finger is down: ${k} ${v[k - 10].toFixed(2)} ${v[k].toFixed(2)}`); assert.ok(jerk(v.slice(1)) < 0.75, `worst jerk ${jerk(v.slice(1)).toFixed(2)}`); const top = Math.max(...v); assert.ok(v[n + 40] < top * 0.9, 'slower soon after it is let go');
  const news = film.flatMap((f) => f.e).filter((e) => e.k === 'fart'); assert.equal(news.length, 2, 'the own one and the server’s word for it'); assert.equal(news[1].shown, true, 'which is not played again'); l.run(4); assert.ok(Math.hypot(l.me.own.x, l.me.own.y) < 0.12, `in the end it is where the server says: ${JSON.stringify([l.me.own, l.me.fix, l.me.hist.length, l.me.expect, l.me.delay])}`); const c = l.r.body.translation(); assert.ok(Math.hypot(c.x - l.me.last.x, c.y - l.me.last.y) < 0.4); l.r.free();
});
test('the own animal walks with the finger at once, and the server agrees in the end', () => { const l = link({ delay: 0.12, jitter: 0.05 }); l.run(1.2); l.me.press(0); l.run(0.2); l.me.aim(0, -UP + 0.5); l.run(0.25); const mine = wrap(l.me.last.p[0].a + UP); assert.ok(mine > 0.3, `at ${mine}`); l.run(0.6, () => l.me.aim(0, -UP + 0.5)); const there = wrap(l.r.p[0].a + l.r.body.rotation() + UP); assert.ok(Math.abs(there - 0.5) < 0.15, `${there}`); l.me.release(0); l.run(1.5); assert.ok(Math.abs(wrap(l.me.last.p[0].a - l.r.p[0].a)) < 0.03); l.r.free(); });
test('leaning over the end of the own part turns the picture at once, too', () => { const l = link({ delay: 0.12 }); l.run(1.2); const a0 = l.me.last.a; l.me.press(0, 0.3); l.run(0.9, () => l.me.aim(0, 0.3)); const w = Math.sign(l.me.last.a - a0); assert.ok(Math.abs(l.me.last.a - a0) > 0.03, String(l.me.last.a - a0)); l.me.release(0); l.run(1); assert.equal(Math.sign(l.r.body.rotation()), w); l.r.free(); });
test('friends’ pushes arrive smoothly', () => { const l = link({ delay: 0.08, jitter: 0.04 }); l.run(1.2); l.r.press(1); const film = l.run(1.4); l.r.release(1); film.push(...l.run(0.8)); const xs = film.map((f) => f.v.x), v = xs.slice(1).map((x, k) => (x - xs[k]) * 60); assert.ok(jerk(v) < 0.8, String(jerk(v))); assert.ok(film.some((f) => f.e.some((e) => e.k === 'fart' && !e.shown))); l.r.free(); });
test('time runs forward only, and a hole in the line does not break it', () => { const l = link({ delay: 0.06, jitter: 0.05 }); let last = -1; for (const f of l.run(4)) if (f.v) { assert.ok(f.v.t >= last - 0.03, `${f.v.t} after ${last}`); last = f.v.t; } const keep = l.me.shot; l.me.shot = () => {}; l.run(1.5); assert.ok(Number.isFinite(l.me.last.x)); l.me.shot = keep; l.run(1); assert.ok(l.me.last.t > last + 1.5); l.r.free(); });
test('the head start does not run through a rock or the bank', () => {
  const l = link({ delay: 0.14, jitter: 0.05, level: still([{ k: 'rock', at: 9, d: 0, r: 1 }]) }); l.run(1.2); l.me.press(0); for (const f of l.run(2.6)) assert.ok(Math.hypot(f.v.x, f.v.y - 9) > 2.9, `${f.v.x} ${f.v.y}`); l.r.free();
  const b = link({ delay: 0.14, seat: 1, level: still([], { half: 3.4 }) }); b.run(1.2); b.me.press(1); for (const f of b.run(2.2)) assert.ok(Math.abs(f.v.x) < 1.65, String(f.v.x)); b.r.free();
});
test('the bang is the server’s word; a push it never did is given back and does not confuse the next one', () => {
  const l = link({ delay: 0.1 }); l.run(1.2); l.me.press(0); const film = l.run(4); assert.ok(film.some((f) => f.e.some((e) => e.k === 'burst'))); assert.equal(l.me.t, -1); assert.equal(l.me.press(0), false, 'a hot seat cannot press'); assert.equal(l.me.press(1), false, 'nor can anybody press for a friend'); l.r.free();
  const q = link({ delay: 0.06 }), real = q.r.press.bind(q.r); q.run(1.2); q.r.press = () => false; q.me.press(0); q.run(0.5); q.me.release(0); q.r.press = real; q.run(5); const c = q.r.body.translation(); assert.ok(Math.hypot(c.x - q.me.last.x, c.y - q.me.last.y) < 0.3, `${c.y} ${q.me.last.y}`); q.me.press(0); q.run(0.6); q.me.release(0); q.run(3); assert.ok(Math.hypot(q.me.own.x, q.me.own.y) < 0.2); q.r.free();
});
test('carried back to a station: no flight across the land', () => { const l = link(); l.run(1.2); l.r.body.setTranslation({ x: 0, y: 60 }, true); l.run(1); l.r.air = 0; l.r.holes.push({ a: 0, open: 1 }, { a: 2, open: 1 }); const ys = l.run(3).map((f) => f.v.y); assert.ok(ys.every((y) => y > 55 || y < 8), 'here or there, never between'); assert.ok(ys.at(-1) < 8); l.r.free(); });
