// What goes over the line: a view of the game as short rows of whole numbers, and the way between two views.
const R = Math.round, wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const FOODS = [null, 'lablabi', 'radish', 'laban'], DUCK = ['idle', 'chase', 'ring', 'stun', 'flee'];
const bits = (...list) => list.reduce((n, b, i) => n | (b ? 1 << i : 0), 0);

export function pack(v) {
  return [R(v.t * 1000), R(v.x * 100), R(v.y * 100), R(wrap(v.a) * 1000), R(v.vx * 100), R(v.vy * 100), R(v.w * 100), R(v.z * 100), R(v.air * 200), R(v.amount * 1000), R(v.heat * 1000), v.holes.map((h) => R(h * 100)), v.feast ? [R(v.feast.left * 10), v.feast.got] : 0,
    v.p.map((p) => { const row = [bits(p.m, p.b, p.u, p.n, p.d, p.wet), p.c < 0 ? -1 : R(p.c * 100), R(p.k * 100), R(p.h * 100), R(p.l * 10), R(p.on * 10), R(p.w * 10), FOODS.indexOf(p.f)]; if (p.m) row.push(R(p.x * 100), R(p.y * 100), R(p.r * 100)); return row; }),
    v.ducks.map((d) => [d.id, R(d.x * 100), R(d.y * 100), R(wrap(d.a) * 100), DUCK.indexOf(d.s)]), v.logs.map((l, i) => [i, l]).filter(([, l]) => Math.abs(l.y - v.y) < 32).map(([i, l]) => [i, R(l.x * 100), R(l.y * 100), R(wrap(l.a) * 100)])];
}
export function unpack(q) {
  const logs = []; for (const [i, x, y, a] of q[15]) logs[i] = { x: x / 100, y: y / 100, a: a / 100 };
  return { t: q[0] / 1000, x: q[1] / 100, y: q[2] / 100, a: q[3] / 1000, vx: q[4] / 100, vy: q[5] / 100, w: q[6] / 100, z: q[7] / 100, air: q[8] / 200, amount: q[9] / 1000, heat: q[10] / 1000, holes: q[11].map((h) => h / 100), feast: q[12] ? { left: q[12][0] / 10, got: q[12][1] } : null,
    p: q[13].map((r) => ({ m: r[0] & 1, b: !!(r[0] & 2), u: !!(r[0] & 4), n: !!(r[0] & 8), d: !!(r[0] & 16), wet: !!(r[0] & 32), c: r[1] < 0 ? -1 : r[1] / 100, k: r[2] / 100, h: r[3] / 100, l: r[4] / 10, on: r[5] / 10, w: r[6] / 10, f: FOODS[r[7]] ?? null, x: (r[8] ?? 0) / 100, y: (r[9] ?? 0) / 100, r: (r[10] ?? 0) / 100 })),
    ducks: q[14].map((r) => ({ id: r[0], x: r[1] / 100, y: r[2] / 100, a: r[3] / 100, s: DUCK[r[4]] ?? 'idle' })), logs };
}
const mix = (a, b, k) => a + (b - a) * k, turn = (a, b, k) => a + wrap(b - a) * k;
/** the view between a and b; k may go a little past 1 when the line is late */
export function blend(a, b, k) {
  if (!a || a === b || b.t < a.t) return b; const n = Math.min(1, Math.max(0, k)), near = n < 0.5 ? a : b;
  return { ...near, t: mix(a.t, b.t, k), x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), a: turn(a.a, b.a, k), vx: mix(a.vx, b.vx, n), vy: mix(a.vy, b.vy, n), w: mix(a.w, b.w, n), z: Math.max(0, mix(a.z, b.z, n)), air: mix(a.air, b.air, n), amount: mix(a.amount, b.amount, n), heat: mix(a.heat, b.heat, n),
    p: near.p.map((p, i) => { const q = a.p[i], r = b.p[i]; if (!q || !r) return p; return { ...p, c: q.c < 0 || r.c < 0 ? p.c : mix(q.c, r.c, n), k: mix(q.k, r.k, n), h: mix(q.h, r.h, n), x: q.m && r.m ? mix(q.x, r.x, n) : p.x, y: q.m && r.m ? mix(q.y, r.y, n) : p.y }; }),
    ducks: near.ducks.map((d) => { const q = a.ducks.find((o) => o.id === d.id), r = b.ducks.find((o) => o.id === d.id); return q && r ? { ...d, x: mix(q.x, r.x, n), y: mix(q.y, r.y, n), a: turn(q.a, r.a, n) } : d; }), logs: near.logs.map((l, i) => (a.logs[i] && b.logs[i] ? { x: mix(a.logs[i].x, b.logs[i].x, n), y: mix(a.logs[i].y, b.logs[i].y, n), a: turn(a.logs[i].a, b.logs[i].a, n) } : l)) };
}
