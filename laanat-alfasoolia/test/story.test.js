import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CREW, bots, go, run } from './help.js';
import { CHAPTERS } from '../shared/chapters.js';
import { River, wayThrough } from '../shared/river.js';
import { parts } from '../shared/movers.js';
import { blend, pack, unpack } from '../shared/wire.js';
import * as say from '../public/js/say.js';

for (const c of CHAPTERS) test(`chapter ${c.id} can be done by four, three and two`, () => { for (const n of [4, 3, 2]) { let won = 0; for (const seed of [1, 2, 3]) { const r = run(c, CREW.slice(0, n), seed); go(r, 300, bots(r, seed)); if (r.done) { won++; assert.ok(r.result().stars >= 1); } r.free(); if (won) break; } assert.ok(won, `${n} players`); } });
test('one person with three friends made of code gets through, too', () => { for (const c of CHAPTERS) { let won = 0; for (const seed of [1, 2, 3]) { const r = run(c, CREW, seed, { leader: 0 }); go(r, 300, bots(r, seed)); won += r.done ? 1 : 0; r.free(); if (won) break; } assert.ok(won, `chapter ${c.id}`); } });
test('there is a way through every chapter, what is good floats where it can be reached, and stations divide it', () => {
  for (const c of CHAPTERS) {
    const river = new River(c), way = wayThrough(river, c.solid); assert.ok(c.cost < 900, `chapter ${c.id}: ${c.cost}`); assert.ok(Number.isFinite(way.at(5))); assert.ok(c.length > 600 && c.length < 800, `${c.length} m`); assert.equal(c.saves.length, 4); assert.ok(c.saves.every((g, k) => g.s > (c.saves[k - 1]?.s ?? 0) + 80 && g.s < c.length - 80)); for (const w of c.thorns) assert.ok(c.saves.every((g) => g.s < w.from - 6 || g.s > w.to + 6), 'calm water at the checkpoint'); if (c.hunt) assert.ok(c.saves.every((g) => g.s < c.hunt.from || g.s > c.hunt.to), 'and nobody hunts there');
    for (const f of [...c.beans, ...c.things.filter((q) => q.k === 'food')]) { const at = river.find(f.x, f.y, f.s, { s: 0, d: 0 }); assert.ok(Math.abs(at.d) < river.half(at.s) - 0.6, `${f.kind ?? 'bean'} at ${f.s}`); assert.ok(Math.abs(at.s - f.s) < 1); } for (const b of c.things.filter((q) => q.k === 'bridge')) assert.ok(c.things.some((f) => f.kind === 'bagilla' && f.s < b.s && b.s - f.s < 30), 'broad beans before the bridge');
    for (const g of c.saves) for (const q of c.things) assert.ok(Math.abs(q.s - g.s) > 8, `${q.k} stands on the station`);
  }
});
test('the river never crosses itself, and what moves is the same for everybody at the same time', () => { for (const c of CHAPTERS) { const r = new River(c); for (let s = 0; s < c.length; s += 4) { const a = r.put(s, 0); for (let u = s + 60; u < c.length; u += 4) { const b = r.put(u, 0); assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > r.half(s) + r.half(u) + 1.5, `chapter ${c.id}: ${s} and ${u}`); } } for (const q of c.things) assert.deepEqual(parts(q, 12.34), parts(q, 12.34)); } });
test('a view survives the line, small and nearly exact', () => {
  const r = run(3), play = bots(r); let most = 0; go(r, 40, play); r.fall(r.p[2], 'rock'); go(r, 0.4, play); r.holes.push({ a: 1.2, open: 1 });
  for (let k = 0; k < 60; k++) { go(r, 0.2, play); const v = r.view(), q = pack(v), u = unpack(JSON.parse(JSON.stringify(q))); most = Math.max(most, JSON.stringify(q).length); for (const [f, d] of [['x', 0.011], ['y', 0.011], ['s', 0.011], ['vx', 0.011], ['w', 0.011], ['amount', 0.001], ['heat', 0.001], ['air', 0.006], ['turbo', 0.06]]) assert.ok(Math.abs(u[f] - v[f]) <= d, f); assert.equal(u.wreck, v.wreck); assert.equal(u.p.length, 4); u.p.forEach((p, i) => { assert.equal(p.m, v.p[i].m); assert.equal(p.f, v.p[i].f); assert.equal(p.c < 0, v.p[i].c < 0); assert.ok(Math.abs(Math.sin(p.a - v.p[i].a)) < 0.011); }); assert.equal(u.ducks.length, v.ducks.length); assert.equal(u.booms.length, v.booms.length); }
  assert.ok(most < 420, `${most} letters`); const a = unpack(pack(r.view())); go(r, 0.05); const b = unpack(pack(r.view())), m = blend(a, b, 0.5); assert.ok(m.x >= Math.min(a.x, b.x) - 1e-9 && m.x <= Math.max(a.x, b.x) + 1e-9); assert.equal(m.p.length, 4); const far = { ...b, x: b.x + 90 }; assert.equal(blend(a, far, 0.4).x, a.x); assert.equal(blend(a, far, 0.6).x, far.x); r.free();
});
test('there is something to say about everything, and never twice in a row', () => {
  for (const [kind, list] of Object.entries(say.ALL)) { assert.ok(list.length >= 3, kind); assert.equal(new Set(list).size, list.length, kind); for (const l of list) assert.ok(l.trim() && l.length < 60, `${kind}: ${l}`); } for (const c of CHAPTERS) assert.ok(say.CHAPTER_TEXT[c.id]?.name); let last = ''; for (let k = 0; k < 40; k++) { const l = say.line('mega'); assert.notEqual(l, last); last = l; } assert.equal(say.ALL.mega[0], 'هاي مو ضرطة، هذا إعلان حرب!'); const all = new Set(Array.from({ length: 300 }, (_, k) => say.line('burst', k * 977))); assert.equal(all.size, say.ALL.burst.length, 'in a room every joke gets its turn'); for (let k = 0; k < 50; k++) assert.ok(say.chance(k, 'a') === say.chance(k, 'a') && say.chance(k, 'a') < 1);
});
