import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EMPTY, bots, go, hold, run } from './help.js';
import { FART, FALL } from '../shared/tuning.js';
import { kickOf } from '../shared/sim.js';
const place = (r) => { const c = r.body.translation(), v = r.body.linvel(); return { x: c.x, y: c.y, vx: v.x, vy: v.y, a: r.body.rotation(), w: r.body.angvel() }; };

test('a push from behind goes forward, from the front back, from a side to the other side', () => {
  for (const [seat, x, y] of [[0, 0, 1], [2, 0, -1], [1, -1, 0], [3, 1, 0]]) { const r = run(EMPTY), a = place(r); hold(r, seat, 0.9); go(r, 0.6); const b = place(r), dx = b.x - a.x, dy = b.y - a.y; assert.ok(dx * x + dy * y > 1, `seat ${seat} went ${dx.toFixed(2)}, ${dy.toFixed(2)}`); assert.ok(Math.abs(dx * y) + Math.abs(dy * x) < 0.4); assert.ok(Math.abs(b.w) < 0.05, 'a straight push does not turn the raft'); r.free(); }
});
test('a tilted push goes to where the finger points and turns the raft', () => {
  const r = run(EMPTY); hold(r, 0, 0.9, 1, 0.2); go(r, 0.3); const right = place(r); assert.ok(right.vx > 0.8 && right.vy > 0.5); assert.ok(Math.abs(right.w) > 0.8); r.free();
  const l = run(EMPTY); hold(l, 0, 0.9, -1, 0.2); go(l, 0.3); const left = place(l); assert.ok(left.vx < -0.8); assert.ok(left.w * right.w < 0, 'the other way round'); l.free();
});
test('longer is stronger, and what the phone shows at once is what the rules do', () => {
  const speed = (t) => { const r = run(EMPTY); hold(r, 0, t); const seen = go(r, 0.02).find((e) => e.k === 'fart'); go(r, 0.4); const v = place(r).vy; r.free(); return [v, seen.p]; }, [tap] = speed(0.05), [half] = speed(0.5), [full, power] = speed(0.95), [red] = speed(1.5); assert.ok(tap > 0.2 && half > tap * 1.5 && full > half * 1.4 && red > full, [tap, half, full, red].join(' '));
  const k = kickOf(-Math.PI / 2, 0, power, 4); assert.ok(k.vy > full && k.vy < full * 1.45, `told ${k.vy}, did ${full}`); assert.ok(Math.abs(k.vx) < 1e-6);
});
test('holding too long bursts, and the bottom needs seconds to cool', () => {
  const r = run(EMPTY); r.press(0); const seen = go(r, FART.burst + 0.1); assert.ok(seen.some((e) => e.k === 'burst')); assert.equal(r.press(0), false); assert.equal(r.press(1), true, 'the others can go on'); r.cancel(1); go(r, FART.lockBurst - 0.4); assert.equal(r.press(0), false); go(r, 0.6); assert.equal(r.press(0), true); r.free();
});
test('friends who push together push harder', () => { const one = run(EMPTY); hold(one, 0, 0.6); const seen = go(one, 0.05); assert.ok(!seen.some((e) => e.k === 'chorus')); one.free(); const r = run(EMPTY); r.press(0); r.press(1); go(r, 0.6); r.release(0); go(r, 0.1); r.release(1); assert.ok(go(r, 0.05).some((e) => e.k === 'chorus' && e.n === 2)); r.free(); });
test('a fast turn spills the pot, a slow one does not', () => { const r = run(EMPTY); r.body.setAngvel(0.9, true); go(r, 1); assert.equal(r.amount, 1); r.body.setAngvel(5, true); const seen = go(r, 1.5); assert.ok(r.amount < 0.93, String(r.amount)); assert.ok(seen.some((e) => e.k === 'spill' && e.w === 'spin')); assert.ok(seen.some((e) => e.k === 'dizzy')); r.free(); });
test('the pot cools with time and an empty one ends the try', () => { const r = run(EMPTY); go(r, 5); assert.ok(r.heat < 1 && r.heat > 0.9); r.amount = 0.002; const seen = go(r, 0.1); assert.deepEqual(r.over?.why, 'empty'); assert.ok(seen.some((e) => e.k === 'lose')); assert.equal(r.press(0), false); r.free(); });
test('a hole lets the air out until somebody blows it shut', () => {
  const r = run(EMPTY); r.holes.push({ a: 0, open: 1 }); go(r, 4); assert.ok(r.air < 0.95); r.patch(0, true); for (let k = 0; k < 4 && r.holes.length; k++) { r.press(0); go(r, 0.9); r.release(0); go(r, 0.4); } assert.equal(r.holes.length, 0); assert.equal(place(r).vy < 0.2, true, 'blowing into the ring does not push'); r.free();
  const s = run(EMPTY); s.holes.push({ a: 0, open: 1 }, { a: 2, open: 1 }); s.air = 0.1; go(s, 6); assert.equal(s.over?.why, 'sunk'); s.free();
});
test('who falls in hangs on the rope and is pulled back', () => {
  const r = run(EMPTY); r.fall(r.p[1], 'rock'); assert.equal(r.p[1].mode, 'water'); go(r, 0.5); r.pull(0, true); const seen = go(r, 5); assert.ok(seen.some((e) => e.k === 'back' && e.s === 1), 'pulled'); assert.equal(r.p[1].mode, 'sit'); assert.equal(r.p[0].pull, false); r.free();
  const alone = run(EMPTY); alone.fall(alone.p[1], 'rock'); const back = go(alone, FALL.after + 14); assert.ok(back.some((e) => e.k === 'back'), 'nobody helps: climbs up by itself in the end'); alone.free();
});
test('in the water a slipper is thrown instead, and it hits a duck', () => {
  const r = run({ ...EMPTY, ducks: [{ x: 0, y: -4, dx: 0, n: 1 }] }); r.fall(r.p[0], 'rock'); go(r, 0.3); const d = r.ducks[0]; d.x = r.p[0].body.translation().x + 2; d.y = r.p[0].body.translation().y; d.vx = d.vy = 0; r.press(0, 1, 0); go(r, 0.5); d.x = r.p[0].body.translation().x + 2.5; d.y = r.p[0].body.translation().y; r.release(0); const seen = go(r, 0.6); assert.ok(seen.some((e) => e.k === 'throw')); assert.ok(seen.some((e) => e.k === 'slap' && e.d === 0)); assert.equal(d.s, 'flee'); r.free();
});
test('ducks go for the pot and gas chases them off', () => {
  const r = run({ ...EMPTY, ducks: [{ x: 0, y: -4, dx: 0, n: 1 }] }); const seen = go(r, 6, () => { if (r.ducks[0].s === 'idle') { r.ducks[0].x = 0; r.ducks[0].y = -5; } }); assert.ok(seen.some((e) => e.k === 'duck' && e.w === 'chase')); assert.ok(seen.some((e) => e.k === 'duck' && e.w === 'ring')); assert.ok(r.amount < 1); r.ducks[0].s = 'ring'; r.ducks[0].t = 7; r.ducks[0].spot = -Math.PI / 2; go(r, 0.1); hold(r, 0, 0.5); go(r, 0.05); assert.equal(r.ducks[0].s, 'stun'); r.free();
});

test('every ability has two edges', () => {
  const ready = (r) => { for (const p of r.p) p.wait = 0; };
  { const r = run(EMPTY); ready(r); r.body.setAngvel(3, true); assert.ok(r.act(0)); go(r, 0.6); assert.ok(Math.abs(place(r).w) < 1, 'the buffalo stops the turning'); assert.ok(r.amount < 1, 'and water gets into the pot'); assert.equal(r.act(0), false, 'then it has to rest'); r.free(); }
  { const r = run(EMPTY, ['donkey', 'buffalo', 'sheep', 'dog']); ready(r); r.act(0); go(r, 0.1); assert.equal(r.p.filter((p) => p.mode === 'water').length, 1, 'a kick into nothing hits a friend'); r.free(); }
  { const r = run({ ...EMPTY, rocks: [{ x: 0, y: -1.8, r: 1 }] }, ['donkey', 'buffalo', 'sheep', 'dog']); ready(r); r.act(0); const seen = go(r, 0.2); assert.ok(seen.some((e) => e.k === 'kick' && e.w === 'rock')); assert.ok(place(r).vy > 2, 'a kick at a rock drives away from it'); assert.ok(r.p.every((p) => p.mode === 'sit')); r.free(); }
  { const r = run(EMPTY, ['sheep', 'buffalo', 'donkey', 'dog']); ready(r); r.act(0); assert.ok(r.shielded()); go(r, 6.2); assert.ok(!r.shielded()); assert.ok(r.p[0].wet > 0, 'the wool is wet and heavy'); r.free(); }
  { const r = run(EMPTY, ['cat', 'buffalo', 'donkey', 'dog']); ready(r); r.act(0); r.body.setAngvel(5, true); go(r, 1); assert.equal(r.amount, 1, 'the cat holds the pot'); assert.equal(r.press(0), false, 'and cannot push meanwhile'); r.free(); }
  { const r = run(EMPTY, ['jackal', 'buffalo', 'donkey', 'dog']); ready(r); r.act(0); go(r, 6.5); assert.ok(r.p[0].hungry > 0); go(r, 1); assert.ok(r.amount < 1, 'he eats from the pot'); r.stop(1); assert.equal(r.p[0].hungry, 0); r.free(); }
  { const r = run(EMPTY, ['horse', 'buffalo', 'donkey', 'dog']); ready(r); r.act(0); hold(r, 0, 0.9); go(r, 0.4); assert.ok(place(r).vy > 5, `the rocket from right behind: ${place(r).vy}`); r.free(); const s = run(EMPTY, ['buffalo', 'horse', 'donkey', 'dog']); ready(s); s.act(1); s.press(1); go(s, 0.9); s.release(1); const seen = go(s, 0.2); assert.ok(seen.some((e) => e.k === 'blender'), 'from anywhere else: a blender'); s.free(); }
});
test('food: quick ones, a light one, and one that comes when it likes', () => {
  { const r = run(EMPTY); r.p[0].food = { kind: 'lablabi', left: 7, shots: 3 }; hold(r, 0, 0.4); const seen = go(r, 1); assert.equal(seen.filter((e) => e.k === 'fart' && e.kind === 'rapid').length, 4); r.free(); }
  { const r = run(EMPTY); r.p[0].food = { kind: 'laban', left: 8 }; hold(r, 0, 0.9, 1, 0.2); go(r, 0.3); assert.ok(Math.abs(place(r).w) < 0.05, 'milk pushes without turning'); assert.ok(place(r).vx > 0.4); r.free(); }
  { const r = run(EMPTY); r.p[0].food = { kind: 'radish', left: 6, at: 3 }; hold(r, 0, 0.5); assert.ok(!go(r, 1).some((e) => e.k === 'fart')); assert.ok(go(r, 3).some((e) => e.k === 'fart' && e.kind === 'radish')); assert.ok(place(r).vy > 1.5); r.free(); }
});
test('the broken bridge: all together over it, a half-hearted try does not lift', () => {
  const level = { ...EMPTY, bridges: [{ y: 12 }], food: [{ x: 0, y: 3, kind: 'bagilla' }] }, r = run(level); r.body.setTranslation({ x: 0, y: 7.4 }, true); r.feast = { left: 9, got: new Map(), close: null }; for (let i = 0; i < 4; i++) r.press(i); go(r, 0.9); for (let i = 0; i < 4; i++) r.release(i); const seen = go(r, 2.2); assert.ok(seen.some((e) => e.k === 'leap')); assert.ok(seen.some((e) => e.k === 'land')); assert.ok(place(r).y > 13, `landed at ${place(r).y}`); r.free();
  const s = run(level); s.body.setTranslation({ x: 0, y: 7.4 }, true); s.feast = { left: 9, got: new Map(), close: null }; hold(s, 0, 0.3); const no = go(s, 1.2); assert.ok(no.some((e) => e.k === 'flop')); assert.ok(!no.some((e) => e.k === 'leap')); assert.ok(s.feast, 'they may try again'); s.free();
  const t = run({ ...level, food: [] }); t.body.setLinvel({ x: 0, y: 6 }, true); go(t, 6); assert.ok(place(t).y < 11, 'without the leap the bridge is a wall'); t.free();
});
test('nothing can break the rules from outside', () => { const r = run(EMPTY); for (const bad of [-1, 9, null, undefined, 'x', NaN]) { r.press(bad); r.aim(bad, 1, 1); r.release(bad); r.cancel(bad); r.act(bad); r.patch(bad, true); r.pull(bad, true); r.stop(bad); } r.press(0, 1e9, -1e9); go(r, 0.4); r.release(0, 1e9); go(r, 0.5); const c = r.body.translation(); assert.ok(Number.isFinite(c.x) && Number.isFinite(c.y) && Math.abs(c.x) < 20); r.free(); });
void bots;
