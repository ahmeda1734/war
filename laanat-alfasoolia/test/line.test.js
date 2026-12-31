import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EMPTY, run } from './help.js';
import { SEATS } from '../shared/sim.js';
import { STEP } from '../shared/tuning.js';
import { pack } from '../shared/wire.js';
import { dice } from '../shared/river.js';
const { Line } = await import('../public/js/line.js');

/** a server and one phone with a line of so many seconds between them; both live on the same made-up clock */
function link({ delay = 0.07, jitter = 0.03, level = EMPTY, seat = 0, seed = 3 } = {}) {
  const r = run(level), roll = dice(seed), up = [], down = []; let t = 100, due = [0, 0], shot = 0, left = 0; const post = (box, way, what) => { due[way] = Math.max(due[way], t + delay + roll() ** 3 * jitter * 3); box.push({ at: due[way], what }); };
  const me = new Line({ send: (row) => post(up, 0, row), n: 1, seats: r.p.map((p) => ({ animal: p.animal })), seat, angle: (SEATS[4][seat] * Math.PI) / 180, river: r.river, rocks: level.rocks ?? [], now: () => t });
  const tick = (dt = 1 / 60) => {
    t += dt; while (up[0]?.at <= t) { const [k, x, y, s] = up.shift().what; if (k === 'p') { if (r.p[seat].gap < 0.12) r.p[seat].gap = 0; r.press(seat, x, y); } if (k === 'a') r.aim(seat, x, y); if (k === 'r') { r.aim(seat, x, y); r.release(seat, s); } if (k === 'c') r.cancel(seat); }
    left += dt; while (left >= STEP) { left -= STEP; r.step(); } const said = r.drain(); if (said.length) post(down, 1, ['ev', Math.round(r.time * 1000), said]); if ((shot -= dt) <= 0) { shot += 0.05; post(down, 1, ['s', JSON.parse(JSON.stringify(pack(r.view())))]); }
    while (down[0]?.at <= t) { const [k, a, b] = down.shift().what; if (k === 's') me.shot(a); else me.heard(a, b); } const v = me.update(dt), e = me.drain(); return { v, e };
  };
  return { r, me, tick, run: (s, each) => { const out = []; for (let k = 0; k < s * 60; k++) { each?.(k / 60); out.push(tick()); } return out; } };
}

for (const [name, delay, jitter] of [['a good line', 0.03, 0.01], ['a far server', 0.075, 0.03], ['a bad phone network', 0.14, 0.09]]) test(`over ${name}: the own push shows at once and the raft never jerks`, () => {
  const l = link({ delay, jitter }); l.run(1.2); assert.ok(l.me.press(0, 0, 0)); l.run(0.9); l.me.release(0); const film = l.run(2.4), ys = film.map((f) => f.v.y), v = ys.slice(1).map((y, k) => (y - ys[k]) * 60), full = Math.max(...v);
  assert.ok(film[0].e.some((e) => e.k === 'local-fart'), 'heard in the same picture'); assert.ok(v[1] > 1.5, `moves in the second picture: ${v.slice(0, 4).map((n) => n.toFixed(1))}`); const late = v.slice(6, 100); assert.ok(Math.min(...late) > full * 0.3, `never seems to brake hard: ${late.filter((_, k) => k % 8 === 0).map((n) => n.toFixed(1))}`); let worst = 0; for (let k = 8; k < v.length; k++) worst = Math.max(worst, Math.abs(v[k] - v[k - 1])); assert.ok(worst < 1.6, `worst jerk ${worst.toFixed(2)}`);
  if (process.env.SHOW) console.log(name, v.map((n) => n.toFixed(1)).join(' '));
  const news = film.flatMap((f) => f.e).filter((e) => e.k === 'fart'); assert.equal(news.length, 1); assert.equal(news[0].shown, true, 'and is not played twice'); l.run(3); assert.ok(Math.hypot(l.me.lead.x, l.me.lead.y) < 0.08, 'in the end it is where the server says'); l.r.free();
});
test('a tilted push of my own turns the picture at once, too', () => { const l = link(); l.run(1.2); l.me.press(0, 1, 0.3); l.run(0.9, () => l.me.aim(0, 1, 0.3)); const a0 = l.me.last.a; l.me.release(0); l.run(0.25); assert.ok(Math.abs(l.me.last.a - a0) > 0.15); const w = Math.sign(l.me.last.a - a0); l.run(1); assert.equal(Math.sign(l.r.body.rotation()), w); l.r.free(); });
test('friends’ pushes arrive smoothly', () => { const l = link({ delay: 0.08, jitter: 0.04 }); l.run(1.2); l.r.press(1); l.run(0.8); l.r.release(1); const film = l.run(1.5), xs = film.map((f) => f.v.x), v = xs.slice(1).map((x, k) => (x - xs[k]) * 60); let worst = 0; for (let k = 1; k < v.length; k++) worst = Math.max(worst, Math.abs(v[k] - v[k - 1])); assert.ok(worst < 1.6, String(worst)); assert.ok(film.some((f) => f.e.some((e) => e.k === 'fart' && !e.shown))); l.r.free(); });
test('time runs forward only, and a hole in the line does not break it', () => { const l = link({ delay: 0.06, jitter: 0.05 }); let last = -1; for (const f of l.run(4)) if (f.v) { assert.ok(f.v.t >= last - 0.03, `${f.v.t} after ${last}`); last = f.v.t; } const keep = l.me.shot; l.me.shot = () => {}; l.run(1.5); assert.ok(Number.isFinite(l.me.last.x)); l.me.shot = keep; l.run(1); assert.ok(l.me.last.t > last + 1.5); l.r.free(); });
test('the head start does not run through a rock or the bank', () => { const rock = { x: 0, y: 6.2, r: 1 }, l = link({ delay: 0.14, jitter: 0.05, level: { ...EMPTY, rocks: [rock] } }); l.run(1.2); l.me.press(0, 0, 0); l.run(0.95); l.me.release(0); for (const f of l.run(1.5)) assert.ok(Math.hypot(f.v.x - rock.x, f.v.y - rock.y) > 2.9, `${f.v.x} ${f.v.y}`); l.r.free(); const b = link({ delay: 0.14, seat: 1, level: { ...EMPTY, river: [[-14, 0, 3.4, 0], [900, 0, 3.4, 0]] } }); b.run(1.2); b.me.press(1, 0, 0); b.run(0.95); b.me.release(1); for (const f of b.run(1.5)) assert.ok(Math.abs(f.v.x) < 1.6, String(f.v.x)); b.r.free(); });
test('a push the server never did is given back, and does not confuse the next one', () => { const l = link({ delay: 0.06 }), real = l.r.release.bind(l.r); l.run(1.2); l.r.release = (i) => l.r.cancel(i); l.me.press(0, 0, 0); l.run(0.5); l.me.release(0); l.run(0.2); assert.ok(l.me.pushes.length === 1); l.run(0.6); assert.equal(l.me.pushes.length, 0); assert.equal(l.me.expect.length, 0); l.r.release = real; l.me.press(0, 0, 0); l.run(0.8); l.me.release(0); const e = l.run(0.8).flatMap((f) => f.e).filter((q) => q.k === 'fart'); assert.equal(e.length, 1); assert.equal(e[0].shown, true); assert.ok(l.me.pushes[0].at > 0); l.run(4); assert.ok(Math.hypot(l.me.lead.x, l.me.lead.y) < 0.1); l.r.free(); });
test('a seat that is hot cannot press', () => { const l = link(); l.run(1); l.r.p[0].lock = 3; l.run(0.4); assert.equal(l.me.press(0, 0, 0), false); assert.equal(l.me.press(1, 0, 0), false, 'nor can anybody press for a friend'); l.r.free(); });
