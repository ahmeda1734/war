import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EMPTY, bots, go, hold, place, run, still } from './help.js';
import { BOOM, FALL, FART, POT, WALK, WRECK } from '../shared/tuning.js';
import { seatsFor } from '../shared/sim.js';
import { wrap } from '../shared/river.js';
const UP = Math.PI / 2, DEG = Math.PI / 180;

test('a finger down: the raft goes at once, away from that bottom, for as long as it stays', () => {
  for (const [seat, x, y] of [[0, 0, 1], [2, 0, -1], [1, -1, 0], [3, 1, 0]]) {
    const r = run(EMPTY), a = place(r); r.press(seat); go(r, 0.05); const first = place(r); assert.ok(first.vx * x + first.vy * y > 0.2, 'felt in the first picture'); go(r, 0.6); const soon = place(r); go(r, 0.8); const late = place(r); r.release(seat);
    assert.ok((late.vx - soon.vx) * x + (late.vy - soon.vy) * y > 0.5, `seat ${seat} gets faster while it is held`); const dx = late.x - a.x, dy = late.y - a.y; assert.ok(dx * x + dy * y > 1.5, `seat ${seat} went ${dx.toFixed(2)}, ${dy.toFixed(2)}`); assert.ok(Math.abs(dx * y) + Math.abs(dy * x) < 0.3); assert.ok(Math.abs(late.w) < 0.05, 'a straight push does not turn the raft');
    go(r, 1.5); const out = place(r); assert.ok(Math.hypot(out.vx, out.vy) < Math.hypot(late.vx, late.vy) * 0.75, 'and slower when it is let go'); r.free();
  }
});
test('everybody has a part of the ring, walks in it to where the finger is, and never leaves it', () => {
  for (const n of [1, 2, 3, 4]) { const all = seatsFor(n); assert.equal(all.length, n); assert.ok(Math.abs(all.reduce((s, q) => s + 2 * q.wide, 0) - 2 * Math.PI) < 1e-6, 'the parts make the whole ring'); }
  const r = run(EMPTY); r.press(0, -UP + 0.4); go(r, 0.5); assert.ok(Math.abs(wrap(r.p[0].a - (-UP + 0.4) + r.body.rotation())) < 0.12, 'there where the finger is'); const v = place(r); assert.ok(v.vx < -0.4 && v.vy > 0.8, 'the bottom to the right drives to the left'); r.release(0); r.free();
  for (const [seat, want] of [[0, 0.3], [0, UP], [1, -UP], [2, -0.4], [3, 0.1]]) { const q = run(EMPTY); q.press(seat, want); go(q, 1.4, () => { q.aim(seat, want); const p = q.p[seat]; assert.ok(Math.abs(wrap(p.a - p.mid)) <= p.wide - WALK.margin + 1e-6, `seat ${seat} stays at home`); }); q.free(); }
});
test('whoever wants further than the own part leans, and that turns the raft', () => {
  const w = (want) => { const r = run(EMPTY); r.press(0, want); go(r, 1.6); const { w } = place(r), k = r.p[0].lean; r.free(); return [w, k]; }, [right, a] = w(0.2), [left, b] = w(Math.PI - 0.2), [mid, c] = w(-UP); assert.ok(a > 0.9 && b < -0.9 && Math.abs(c) < 0.05); assert.ok(Math.abs(right) > 0.3 && right * left < 0, `${right} ${left}`); assert.ok(Math.abs(mid) < 0.05);
});
test('alone the whole ring is one part: every direction can be driven', () => { for (const want of [-UP, 0, UP, Math.PI, -2.4, 0.8]) { const r = run(EMPTY, ['donkey']); r.press(0, want); go(r, 1.5); const v = place(r), to = wrap(want + Math.PI); assert.ok(v.vx * Math.cos(to) + v.vy * Math.sin(to) > 1.5, `${want}: ${v.vx.toFixed(1)}, ${v.vy.toFixed(1)}`); r.free(); } });
test('held too long: red and trembling, stronger, then the bang and a pause', () => {
  const r = run(EMPTY); r.press(0); let seen = go(r, FART.burst * (FART.red - FART.start) - 0.1); assert.ok(!seen.some((e) => e.k === 'red')); seen = go(r, 0.3); assert.ok(seen.some((e) => e.k === 'red' && e.s === 0)); const a = place(r).vy; seen = []; while (r.p[0].t >= 0 && r.time < 9) seen.push(...go(r, 0.05)); assert.ok(seen.some((e) => e.k === 'burst')); assert.ok(a > 1); assert.ok(Math.abs(r.time - FART.burst) < 0.3, `bang after ${r.time}`);
  assert.equal(r.press(0), false); assert.equal(r.press(1), true, 'the others can go on'); r.release(1); go(r, FART.lock - 0.3); assert.equal(r.press(0), false); go(r, 0.4); assert.equal(r.press(0), true); r.free();
  const s = run(EMPTY); let bang = 0; for (let k = 0; k < 14; k++) { s.press(0); bang += go(s, 0.8).filter((e) => e.k === 'burst').length; s.release(0); go(s, 0.55); } assert.equal(bang, 0, 'with little pauses it goes on for ever'); s.free();
});
test('quick tapping is no trick: the first moment of a push counts only after a pause', () => { const far = (on, off) => { const r = run(EMPTY); for (let t = 0; t < 4; t += on + off) { r.press(0); go(r, on); r.release(0); go(r, off); } const { y } = place(r); r.free(); return y; }; assert.ok(far(0.05, 0.05) < far(0.9, 0.35), `${far(0.05, 0.05)} ${far(0.9, 0.35)}`); });
test('friends who press together push harder', () => { const r = run(EMPTY); r.press(0); assert.ok(!go(r, 0.4).some((e) => e.k === 'chorus')); r.press(1); assert.ok(!go(r, 0.05).some((e) => e.k === 'chorus'), 'too late'); r.release(0); r.release(1); go(r, 1); r.press(0); go(r, 0.1); r.press(1); assert.ok(go(r, 0.05).some((e) => e.k === 'chorus' && e.n === 2)); r.free(); });
test('a fast turn spills the pot, a slow one does not', () => { const r = run(EMPTY); r.body.setAngvel(1.2, true); go(r, 1); assert.equal(r.amount, 1); r.body.setAngvel(5, true); const seen = go(r, 1.5); assert.ok(r.amount < 0.95, String(r.amount)); assert.ok(seen.some((e) => e.k === 'spill' && e.w === 'spin')); assert.ok(seen.some((e) => e.k === 'dizzy')); r.free(); });
test('the pot cools with time; an empty one ends the try, and the next begins at the last station', () => {
  const r = run(EMPTY); go(r, 5); assert.ok(r.heat < 1 && r.heat > 0.9); r.saved = { n: 1, s: 240, amount: 0.4, heat: 0.3, time: 61, taken: [2, 3] }; r.amount = 0.002; const seen = go(r, 0.1); assert.equal(r.over?.why, 'empty'); assert.ok(seen.some((e) => e.k === 'lose')); assert.equal(r.press(0), false);
  const again = run(EMPTY, undefined, 8, { from: r.again() }); assert.ok(Math.abs(place(again).y - 240) < 1); assert.ok(again.amount >= POT.again && again.heat >= 0.5); assert.equal(again.time, 61); assert.equal(again.got, 2); again.free(); r.free();
});
test('a hole lets the air out until somebody blows into it, without another button', () => {
  const r = run(EMPTY); r.holes.push({ a: -UP + 0.5, open: 1 }); go(r, 4); assert.ok(r.air < 0.92); assert.ok(place(r).vy < 0.6 && !r.p[0].pump); r.press(0, r.seen(-UP + 0.5)); const seen = go(r, 2.2); assert.ok(seen.some((e) => e.k === 'mended' && e.s === 0)); assert.equal(r.holes.length, 0); r.free();
  const s = run(EMPTY); s.holes.push({ a: 0, open: 1 }, { a: 2, open: 1 }); s.air = 0.1; const sunk = go(s, 6); assert.ok(sunk.some((e) => e.k === 'wreck' && e.w === 'sunk') && sunk.some((e) => e.k === 'return')); assert.equal(s.holes.length, 0); assert.equal(s.over, null); assert.ok(s.amount < 0.95); s.free();
});
test('who falls in hangs on the rope, throws slippers and comes back', () => {
  const r = run(EMPTY); r.fall(r.p[1], 'rock'); assert.equal(r.p[1].mode, 'water'); go(r, 0.6); assert.ok(r.press(1)); assert.ok(go(r, 0.1).some((e) => e.k === 'throw')); r.pull(0, true); const seen = go(r, 5); assert.ok(seen.some((e) => e.k === 'back' && e.s === 1), 'pulled'); assert.equal(r.p[1].mode, 'sit'); assert.equal(r.p[0].pull, false); r.free();
  const alone = run(EMPTY); alone.fall(alone.p[1], 'rock'); assert.ok(go(alone, FALL.after + 7).some((e) => e.k === 'back'), 'nobody helps: climbs up alone in the end'); alone.free();
});
const DUCK = (at, d = 0) => still([{ k: 'duck', at, d, n: 1 }]);
test('in the water a slipper is thrown instead, and it hits a duck', () => { const r = run(DUCK(60)); r.fall(r.p[0], 'rock'); go(r, 0.6); const d = r.ducks[0], at = r.p[0].body.translation(); d.x = at.x + 2.5; d.y = at.y; d.near = r.s; d.s = 'chase'; d.vx = d.vy = 0; r.press(0); const seen = go(r, 0.6); assert.ok(seen.some((e) => e.k === 'throw')); assert.ok(seen.some((e) => e.k === 'slap' && e.d === 0)); assert.equal(d.s, 'flee'); r.free(); });
test('ducks go for the pot and gas chases them off', () => {
  const r = run(DUCK(9)), seen = go(r, 6); assert.ok(seen.some((e) => e.k === 'duck' && e.w === 'chase')); assert.ok(seen.some((e) => e.k === 'duck' && e.w === 'ring')); assert.ok(r.amount < 1); const d = r.ducks[0]; d.s = 'ring'; d.t = 7; d.hits = 0; d.spot = -UP; r.p[0].heat = 0; go(r, 0.1); hold(r, 0, 0.5); assert.equal(d.s, 'stun'); r.free();
});

test('every ability has two edges', () => {
  const ready = (r) => { for (const p of r.p) p.wait = 0; };
  { const r = run(EMPTY); ready(r); r.body.setAngvel(3, true); assert.ok(r.act(0)); go(r, 0.8); assert.ok(Math.abs(place(r).w) < 1, 'the buffalo stops the turning'); assert.ok(r.amount < 1, 'and water gets into the pot'); assert.equal(r.act(0), false, 'then it has to rest'); r.free(); }
  { const r = run(EMPTY, ['donkey', 'buffalo', 'sheep', 'dog']); ready(r); r.act(0); go(r, 0.1); assert.equal(r.p.filter((p) => p.mode === 'water').length, 1, 'a kick into nothing hits a friend'); r.free(); }
  { const r = run(still([{ k: 'rock', at: 4, d: 0, r: 1 }], { len: 300 }), ['donkey', 'buffalo', 'sheep', 'dog']); r.body.setTranslation({ x: 0, y: 7.5 }, true); go(r, 0.1); ready(r); r.act(0); const seen = go(r, 0.2); assert.ok(seen.some((e) => e.k === 'kick' && e.w === 'rock'), JSON.stringify(seen)); assert.ok(place(r).vy > 2, 'a kick at a rock drives away from it'); assert.ok(r.p.every((p) => p.mode === 'sit')); r.free(); }
  { const r = run(EMPTY, ['sheep', 'buffalo', 'donkey', 'dog']); ready(r); r.act(0); assert.ok(r.shielded()); go(r, 6.2); assert.ok(!r.shielded()); assert.ok(r.p[0].wet > 0, 'the wool is wet and heavy'); r.free(); }
  { const r = run(EMPTY, ['cat', 'buffalo', 'donkey', 'dog']); ready(r); r.act(0); r.body.setAngvel(5, true); go(r, 1); assert.equal(r.amount, 1, 'the cat holds the pot'); assert.equal(r.press(0), false, 'and cannot push meanwhile'); r.free(); }
  { const r = run(EMPTY, ['jackal', 'buffalo', 'donkey', 'dog']); ready(r); r.act(0); go(r, 6.5); assert.ok(r.p[0].hungry > 0); go(r, 1); assert.ok(r.amount < 1, 'he eats from the pot'); r.stop(1); assert.equal(r.p[0].hungry, 0); r.free(); }
  { const r = run(EMPTY, ['horse', 'buffalo', 'donkey', 'dog']); ready(r); r.act(0); r.press(0); go(r, 0.2); assert.ok(place(r).vy > 4.5, `the rocket from right behind: ${place(r).vy}`); r.free(); const s = run(EMPTY, ['buffalo', 'horse', 'donkey', 'dog']); ready(s); s.act(1); s.press(1); assert.ok(go(s, 0.2).some((e) => e.k === 'blender'), 'from anywhere else: a blender'); s.free(); }
});
test('food: fast and cool for all, a light one, and one that comes when it likes', () => {
  { const r = run(EMPTY); r.turbo = 8; r.press(0); go(r, 3.5); assert.ok(r.p[0].t > 0 && r.p[0].heat < 0.1, 'chickpeas: no bottom gets hot'); assert.ok(place(r).vy > 4.5); r.free(); }
  { const r = run(EMPTY); r.p[0].food = { kind: 'laban', left: 9 }; r.press(0); go(r, 3.5); assert.ok(r.p[0].t > 0); const soft = place(r).vy; r.free(); const q = run(EMPTY); q.press(0); go(q, 2.5); assert.ok(soft < place(q).vy, 'milk pushes softly and never burns'); q.free(); }
  { const r = run(EMPTY); r.p[0].food = { kind: 'radish', left: 6, at: 3 }; assert.ok(!go(r, 2.5).some((e) => e.k === 'fart')); assert.ok(go(r, 1).some((e) => e.k === 'fart' && e.kind === 'radish')); assert.ok(place(r).vy > 1.5); r.free(); }
});
const BRIDGE = still([{ k: 'food', at: 4, d: 0, kind: 'bagilla' }, { k: 'bridge', at: 14 }]);
test('the broken bridge: all together over it, a half-hearted try does not lift', () => {
  const feast = (r) => { r.feast = { left: 20, hold: 0, n: 0, near: false }; r.taken.add(1000); r.body.setTranslation({ x: 0, y: 8 }, true); go(r, 0.05); }, all = (r) => { for (const p of r.p) p.t < 0 && r.press(p.i); };
  const r = run(BRIDGE); feast(r); const seen = go(r, 2.6, () => { if (!r.flying && place(r).y < 12) all(r); }); assert.ok(seen.some((e) => e.k === 'leap')); assert.ok(seen.some((e) => e.k === 'land')); assert.ok(place(r).y > 15, `landed at ${place(r).y}`); r.free();
  const s = run(BRIDGE); feast(s); s.press(0); s.press(1); s.press(2); const no = go(s, 1.6); assert.ok(no.some((e) => e.k === 'ready' && e.n === 3 && e.of === 4)); assert.ok(!no.some((e) => e.k === 'leap')); assert.ok(s.feast, 'they may try again'); s.free();
  const t = run(BRIDGE); t.taken.add(1000); t.body.setLinvel({ x: 0, y: 7 }, true); go(t, 6); assert.ok(place(t).y < 13, 'without the leap the bridge is a wall'); t.free();
});
test('the policeman lifts the boom for whoever stops, and whoever rams it pays from the pot', () => {
  const at = still([{ k: 'boom', at: 20, zone: 9 }]), r = run(at); r.body.setTranslation({ x: 0, y: 14 }, true); const seen = go(r, BOOM.wait + 1.2); assert.ok(seen.some((e) => e.k === 'halt') && seen.some((e) => e.k === 'lift')); assert.equal(r.view().booms[0], 1); r.press(0); go(r, 2.9); assert.ok(place(r).y > 22, 'the way is free'); assert.equal(r.amount, 1); r.free();
  const q = run(at); q.body.setTranslation({ x: 0, y: 12 }, true); q.body.setLinvel({ x: 0, y: 9 }, true); const bad = go(q, 2); assert.ok(bad.some((e) => e.k === 'ram')); assert.ok(q.amount < 0.9); assert.equal(q.view().booms[0], 2); q.free();
});
test('a net throws back, a hanging channel drops the raft, and both cost something', () => {
  const r = run(still([{ k: 'net', at: 16, every: 100, down: 99 }])); go(r, 0.6); r.body.setTranslation({ x: 0, y: 11 }, true); r.body.setLinvel({ x: 0, y: 5 }, true); const seen = go(r, 1.2); assert.ok(seen.some((e) => e.k === 'net')); assert.ok(place(r).y < 14); r.free();
  const open = still([], { open: [[0, 60, 1]], edge: 'stone', half: 5, len: 200 }), q = run(open); q.body.setTranslation({ x: 0, y: 20 }, true); q.body.setLinvel({ x: 7, y: 0 }, true); const down = go(q, 2.4); assert.ok(down.some((e) => e.k === 'wreck' && e.w === 'gorge')); go(q, WRECK + 0.4); assert.equal(q.wreck, null); assert.ok(Math.abs(place(q).y - 2) < 1.5 && Math.abs(place(q).x) < 1, 'back at the beginning'); assert.ok(q.amount < 0.95 && q.p.every((p) => p.mode === 'sit')); q.free();
});
test('what moves by itself meets the raft: paddles, buffaloes, boats, the crane, the crusher', () => {
  const things = { wheel: { R: 9.4, up: 8, n: 5, v: 0.4 }, herd: { dir: 1, v: 1.7, row: [0, 2.5, 5], rest: 1 }, boat: { dir: 1, v: 3, every: 4, len: 4.6 }, swing: { A: 5.6, v: 1.3, r: 1.25 }, rotor: { len: 7.6, w: 1.5, v: 0.6, d: 0 }, doors: { every: 5, open: 2 }, jaws: { every: 3.4, reach: 4.6 }, drop: { every: 3, d: 0 } };
  for (const [k, more] of Object.entries(things)) { const r = run(still([{ k, at: 20, ...more }], { half: 6 })); r.body.setTranslation({ x: 0, y: 20 }, true); const seen = go(r, 8, () => { const c = r.body.translation(); if (Math.hypot(c.x, c.y - 20) > 2.5) { r.body.setTranslation({ x: 0, y: 20 }, true); r.body.setLinvel({ x: 0, y: 0 }, true); } }); assert.ok(seen.some((e) => (e.k === 'bump' && e.w === k) || ['squash', 'crush'].includes(e.k) || (e.k === 'crash' && e.hit) || (e.k === 'wreck' && [k, 'crash'].includes(e.by))), `${k} touches it`); assert.ok(r.amount > 0.12, `${k} leaves something in the pot: ${r.amount.toFixed(2)}`); r.free(); }
});
test('somebody alone with friends made of code: they keep that seat behind, whatever turns the raft', () => { const r = run(EMPTY, undefined, 5, { leader: 0 }); r.body.setAngvel(3, true); r.body.setRotation(1.4, true); go(r, 3); assert.ok(Math.abs(wrap(r.body.rotation())) < 30 * DEG, String(r.body.rotation())); assert.ok(r.p[0].strong > 1.2 && r.p[1].strong === 1); r.free(); });
const back = (r, seen) => { assert.ok(seen.some((e) => e.k === 'return')); assert.equal(r.wreck, null); assert.ok(Math.abs(place(r).y - r.saved.s) < 1.2 && Math.abs(place(r).x) < 0.6, 'at the last checkpoint'); assert.ok(Math.abs(1 - r.amount - POT.wreck * POT.few[r.p.length]) < 0.02, `the pot pays: ${r.amount}`); };
test('what is sharp bursts the ring, and everybody is back at the last checkpoint', () => {
  const cases = { thorn: [still([], { thorns: [[10, 40, 1]], half: 6 }), 4, 6], stake: [still([{ k: 'stake', at: 26, d: 0 }]), 0, 6], burr: [still([{ k: 'burr', at: 26, d: 0, r: 0.75 }]), 0, 6], saw: [still([{ k: 'saw', at: 26, A: 4, v: 1.6 }], { half: 6 }), 0, 1.4], wheel: [still([{ k: 'wheel', at: 26, R: 9.4, up: 8, n: 5, v: 0.4 }], { half: 6 }), 0, 0.6] };
  for (const [by, [c, vx, vy]] of Object.entries(cases)) for (const crew of [['donkey'], undefined]) { const r = run(c, crew); r.saved = { ...r.saved, n: 1, s: 6 }; r.body.setTranslation({ x: 0, y: 20 }, true); const v = { x: vx, y: vy }; let hit = null; const seen = go(r, 9, () => { if (!r.wreck && !hit) r.body.setLinvel(place(r).y < 27 ? v : { x: 0, y: -1 }, true); else hit = true; if (r.wrecks > 1) assert.fail('twice'); }); const w = seen.find((e) => e.k === 'wreck'); assert.ok(w, by); assert.equal(w.w, 'pop'); assert.equal(w.by, by); assert.equal(r.wrecks, 1); back(r, seen); r.free(); }
  const calm = run(still([], { thorns: [[10, 60, 1], [10, 60, -1]], half: 6, run: 2 }), ['donkey']); calm.press(0); const seen = go(calm, 5, () => { if (calm.p[0].t > 2) { calm.release(0); } else if (calm.p[0].t < 0) calm.press(0); }); assert.ok(place(calm).y > 40 && !seen.some((e) => e.k === 'wreck'), 'whoever keeps to the middle passes'); calm.free();
});
test('wool takes one touch, not two', () => {
  const r = run(still([], { thorns: [[10, 60, 1]], half: 6 }), ['sheep', 'donkey']); r.p[0].wait = 0; r.body.setTranslation({ x: 0, y: 24 }, true); r.act(0); r.body.setLinvel({ x: 5, y: 0 }, true); const seen = go(r, 1.2); assert.ok(seen.some((e) => e.k === 'wool') && !seen.some((e) => e.k === 'wreck')); assert.ok(place(r).vx < 0, 'thrown off'); r.p[0].wait = 0; r.body.setTranslation({ x: 0, y: 24 }, true); r.body.setLinvel({ x: 5, y: 0 }, true); assert.ok(go(r, 1.4).some((e) => e.k === 'wreck' && e.by === 'thorn')); r.free();
});
test('gas and open fire: a puff hisses, a long one ends in a bang, and who drifts through is safe', () => {
  const at = still([{ k: 'fire', at: 30, d: -6, r: 9 }]), start = (r) => { r.saved = { ...r.saved, s: 6 }; r.body.setTranslation({ x: 0, y: 26 }, true); go(r, 0.05); }; const r = run(at); start(r); r.press(0); let seen = go(r, 0.15); r.release(0); seen.push(...go(r, 0.6)); assert.ok(seen.some((e) => e.k === 'hiss') && !seen.some((e) => e.k === 'wreck')); r.press(0); seen = go(r, WRECK + 1.2); const w = seen.find((e) => e.k === 'wreck'); assert.equal(w?.w, 'boom'); assert.equal(w.s, 0); back(r, seen); r.free();
  const q = run(at); start(q); assert.ok(!go(q, 3, () => q.body.setLinvel({ x: 0, y: 4 }, true)).some((e) => ['hiss', 'wreck'].includes(e.k))); assert.ok(place(q).y > 34); q.free();
});
test('what hunts from behind eats whoever waits, not whoever drives, and gets stuck in the end', () => {
  const at = still([], { hunt: { kind: 'dredger', at: 10, len: 60, v: 3.4, gap: 13 }, half: 6 }), r = run(at); r.body.setTranslation({ x: 0, y: 9 }, true); r.body.setLinvel({ x: 0, y: 4 }, true); const seen = go(r, 9, () => { if (r.wreck) r.body.setLinvel({ x: 0, y: 0 }, true); }); assert.ok(seen.some((e) => e.k === 'hunt' && e.w === 'dredger')); const w = seen.find((e) => e.k === 'wreck'); assert.equal(w?.w, 'caught'); assert.equal(w.by, 'dredger'); assert.equal(r.hunt, null, 'and it begins again from its place'); r.free();
  const q = run(at); q.body.setTranslation({ x: 0, y: 9 }, true); const far = go(q, 24, () => { q.body.setLinvel({ x: 0, y: 4.2 }, true); }); assert.ok(far.some((e) => e.k === 'stuck') && !far.some((e) => e.k === 'wreck')); assert.ok(q.view().chase > 60); q.free();
});
test('a change of crew at the checkpoint gives nothing and takes nothing', () => { const r = run(EMPTY); r.saved = { n: 2, s: 80, amount: 0.9, heat: 0.9, time: 20, taken: [1] }; r.wrecks = 3; r.amount = 0.31; r.heat = 0.4; r.time = 44; r.taken.add(7); r.p[1].stats.farts = 12; const q = run(EMPTY, ['cat', 'dog'], 9, { from: r.again(true) }); assert.ok(Math.abs(place(q).y - 80) < 1); assert.equal(q.amount, 0.31); assert.equal(q.heat, 0.4); assert.equal(q.time, 44); assert.equal(q.wrecks, 3); assert.equal(q.p[1].stats.farts, 12); assert.ok(q.taken.has(7)); q.free(); r.free(); });
test('nothing can break the rules from outside', () => { const r = run(EMPTY); for (const bad of [-1, 9, null, undefined, 'x', NaN]) { r.press(bad); r.aim(bad, 1); r.release(bad); r.cancel(bad); r.act(bad); r.pull(bad, true); r.stop(bad); } r.press(0, 1e9); r.aim(0, NaN); r.aim(0, Infinity); r.aim(0, 'x'); go(r, 0.4); r.release(0); r.press(1, NaN); go(r, 0.9); const c = r.body.translation(); assert.ok(Number.isFinite(c.x) && Number.isFinite(c.y) && Math.abs(c.x) < 20); r.free(); });
void bots;
