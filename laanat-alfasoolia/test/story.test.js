import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CREW, bots, go, run } from './help.js';
import { CHAPTERS } from '../shared/chapters.js';
import { River, wayThrough } from '../shared/river.js';
import { blend, pack, unpack } from '../shared/wire.js';
import * as say from '../public/js/say.js';

for (const c of CHAPTERS) test(`chapter ${c.id} can be done by four, three and two`, () => { for (const n of [4, 3, 2]) { let won = 0; for (const seed of [1, 2, 3]) { const r = run(c, CREW.slice(0, n), seed); go(r, 260, bots(r, seed)); if (r.done) { won++; assert.ok(r.result().stars >= 1); } r.free(); if (won) break; } assert.ok(won, `${n} players`); } });
test('there is a way through every chapter, and the food floats where it can be reached', () => { for (const c of CHAPTERS) { const river = new River(c), way = wayThrough(river); assert.ok(c.cost < 900, `chapter ${c.id}: ${c.cost}`); for (const f of [...c.food, ...c.beans]) assert.ok(Math.abs(f.x - river.middle(f.y)) < river.half(f.y) - 0.6, `${f.kind ?? 'bean'} at ${f.y}`); for (const b of c.bridges) assert.ok(c.food.some((f) => f.kind === 'bagilla' && f.y < b.y && b.y - f.y < 10), 'broad beans before the bridge'); assert.ok(Number.isFinite(way.at(5))); } });
test('a view survives the line, small and nearly exact', () => {
  const r = run(3), play = bots(r); let most = 0; go(r, 40, play); r.fall(r.p[2], 'rock'); go(r, 0.4, play); r.holes.push({ a: 1.2, open: 1 }); for (let k = 0; k < 60; k++) { go(r, 0.2, play); const v = r.view(), q = pack(v), u = unpack(JSON.parse(JSON.stringify(q))); most = Math.max(most, JSON.stringify(q).length); for (const [f, d] of [['x', 0.011], ['y', 0.011], ['vx', 0.011], ['w', 0.011], ['amount', 0.001], ['heat', 0.001], ['air', 0.006]]) assert.ok(Math.abs(u[f] - v[f]) <= d, f); assert.equal(u.p.length, 4); u.p.forEach((p, i) => { assert.equal(p.m, v.p[i].m); assert.equal(p.f, v.p[i].f); assert.equal(p.c < 0, v.p[i].c < 0); }); assert.equal(u.ducks.length, v.ducks.length); } assert.ok(most < 620, `${most} letters`);
  const a = unpack(pack(r.view())); go(r, 0.05); const b = unpack(pack(r.view())), m = blend(a, b, 0.5); assert.ok(m.x >= Math.min(a.x, b.x) - 1e-9 && m.x <= Math.max(a.x, b.x) + 1e-9); assert.equal(m.p.length, 4); r.free();
});
test('there is something to say about everything, and never twice in a row', () => {
  for (const [kind, list] of Object.entries(say.ALL)) { assert.ok(list.length >= 3, kind); assert.equal(new Set(list).size, list.length, kind); for (const l of list) assert.ok(l.trim() && l.length < 60, `${kind}: ${l}`); } for (const c of CHAPTERS) assert.ok(say.CHAPTER_TEXT[c.id]?.name); let last = ''; for (let k = 0; k < 40; k++) { const l = say.line('mega'); assert.notEqual(l, last); last = l; } assert.equal(say.ALL.mega[0], 'هاي مو ضرطة، هذا إعلان حرب!'); const all = new Set(Array.from({ length: 300 }, (_, k) => say.line('burst', k * 977))); assert.equal(all.size, say.ALL.burst.length, 'in a room every joke gets its turn'); for (let k = 0; k < 50; k++) assert.ok(say.chance(k, 'a') === say.chance(k, 'a') && say.chance(k, 'a') < 1);
});
