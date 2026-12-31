// One raft that lives on the server; the same calls as Local. It sends what the finger does, draws a little behind the news so that nothing jerks,
// and shows the own gas, the own walking and the own red bottom before the answer arrives.
import { reachOf, thrust, walk, holdTime, onWay } from '../shared/sim.js';
import { AIR, FART, RAFT, WALK } from '../shared/tuning.js';
import { clamp, wrap } from '../shared/river.js';
import { blend, unpack } from '../shared/wire.js';
const OWN = ['pump', 'red', 'throw', 'cool', 'mended'], ENDS = ['burst', 'fall', 'hop'], ALL = ['wreck', 'leap', 'lose', 'finish'], DRIFT = 0.3; // seconds the raft may drift on without news

export class Line {
  /** send(row) puts a row on the line; `place`: the own part of the ring { mid, wide, start }, null for somebody who only watches; `strong`: see SOLO; `river`, `solid`: what the head start must not run into; `now`: seconds */
  constructor({ send, n, seats, seat, place = null, strong = 1, river = null, solid = [], open = () => false, now = () => performance.now() / 1000 }) {
    Object.assign(this, { send, n, seats, seat, place, strong, river, solid, open, now, snaps: [], marks: [], queue: [], soon: [], rt: null, last: null, guess: null });
    this.t = -1; this.want = null; this.a = place?.start ?? 0; this.lean = 0; this.heat = 0; this.idle = 9; this.gap = 0; this.left = -9; this.sent = 0; this.dirty = false; this.fresh = true; // the own finger and the own bottom, as this phone knows them
    this.delay = 0.24; this.hist = []; this.expect = []; this.own = { x: 0, y: 0, a: 0, vx: 0, vy: 0, w: 0 }; this.fix = { x: 0, y: 0, a: 0 }; this.calm = 0;
  }
  stop() { if (this.t >= 0) this.cancel(this.seat); }

  // ---- what arrives ---------------------------------------------------------------------------------------------------
  shot(q) { const v = unpack(q), at = this.now(); if (this.snaps.length && v.t <= this.snaps.at(-1).t) return; this.snaps.push(v); if (this.snaps.length > 40) this.snaps.shift(); this.marks.push([at, v.t - at]); while (this.marks.length > 3 && at - this.marks[0][0] > 3) this.marks.shift(); }
  heard(t, list) {
    for (const q of list) {
      const e = { ...q, t: t / 1000 }, own = e.s === this.seat; if (own && e.k === 'fart' && !['slap', 'radish', 'rocket'].includes(e.kind)) e.shown = true; // the finger's own gas: heard and seen when it came down
      (own && OWN.includes(e.k) ? this.soon : this.queue).push(e);
    }
  }
  get best() { let b = -1e9; for (const m of this.marks) if (m[1] > b) b = m[1]; return b; }
  /** how far behind the newest news we draw: just enough that the picture never has to wait */
  #clock(dt) {
    if (!this.marks.length) return null; const best = this.best, late = this.marks.map((m) => best - m[1]).sort((a, b) => a - b), slack = late[Math.floor(late.length * 0.92)] ?? 0; this.back = Math.min(0.32, 0.066 + slack); const want = this.now() + best - this.back;
    if (this.rt === null || Math.abs(want - this.rt) > 0.6) { this.rt = want; this.guess = null; return want; } const over = this.rt - this.snaps.at(-1).t; return (this.rt += dt * (1 + clamp((want - this.rt - dt) * 3, -0.25, 0.25)) * (over > 0 ? Math.max(0, 1 - over / DRIFT) : 1)); // no news: time runs out softly
  }
  #around(t) { const s = this.snaps; let i = s.length - 1; while (i > 0 && s[i].t > t) i--; return [s[i], s[i + 1]]; }
  /** the server's picture at a time; past the newest news the raft drifts on */
  #at(t) {
    const [a, b] = this.#around(t); if (b) return { v: t < a.t ? a : blend(a, b, (t - a.t) / Math.max(0.001, b.t - a.t)), sure: true };
    const o = clamp(t - a.t, 0, DRIFT); return { v: { ...a, t: Math.max(a.t, t), x: a.x + a.vx * o, y: a.y + a.vy * o, a: a.a + a.w * o }, sure: o < 0.001 };
  }
  update(dt) {
    const F = this.fix, O = this.own, s = this.snaps, rt = this.#clock(dt); if (rt === null) return this.last; const { v, sure } = this.#at(rt), g = this.guess;
    if (g && g.t < s.at(-1).t) { const { v: w } = this.#at(g.t); F.x += g.x - w.x; F.y += g.y - w.y; F.a += wrap(g.a - w.a); } // the drifting was a guess: what it was wrong by melts away instead of jumping
    this.guess = sure ? null : { t: rt, x: v.x, y: v.y, a: v.a }; while (s.length > 2 && s[1].t <= rt && s[1].t <= (this.guess?.t ?? rt)) s.shift();
    const far = Math.hypot(F.x, F.y), quick = this.calm > 0; this.calm = Math.max(0, this.calm - dt); if (far > 0) { const k = quick ? Math.exp(-dt * 5) : Math.max(0, 1 - (Math.min(far * 2.2, 0.12 + 0.24 * Math.hypot(v.vx, v.vy)) * dt) / far); F.x *= k; F.y *= k; } F.a *= Math.exp(-dt * (quick ? 5 : 1.3)); // slowly, so that the raft never seems to brake
    const p = v.p[this.seat]; if (p && this.place) this.#self(v, p, dt); this.#fit(v);
    const out = { ...v, x: v.x + F.x + O.x, y: v.y + F.y + O.y, a: v.a + F.a + O.a }; if (p && this.place) { out.p = [...v.p]; out.p[this.seat] = { ...p, c: this.t, a: this.a, k: this.lean, h: p.l > 0 ? p.h : this.heat }; }
    return (this.last = out);
  }
  /** What the own bottom does right now. Its push is felt at once; the same push is taken out again at the moment the server's picture begins to hold it: `delay` later, every bit exactly once. */
  #self(v, p, dt) {
    const now = this.now(), O = this.own, rot = this.last?.a ?? v.a; this.gap = Math.max(0, this.gap - dt); if (p.l > 0 || p.d || p.m || v.wreck) { if (this.t >= 0) this.#end(false); if (p.l > 0) this.heat = 0; } let jx = 0, jy = 0, jw = 0;
    if (this.t >= 0) {
      this.t += dt; const wish = wrap(this.want + (this.river?.look(v.s) ?? Math.PI / 2) - Math.PI / 2 - rot), r = reachOf(this.place, wish, wrap(this.a - this.place.mid)); this.a = wrap(walk(this.place, this.a, r.a, dt)); this.lean += (r.over - this.lean) * Math.min(1, dt * 12);
      const hole = v.holes.some((h) => Math.abs(wrap(h - this.a)) < AIR.reach), milk = p.f === 'laban'; if (v.turbo <= 0 && !milk) this.heat = Math.min(0.995, this.heat + (dt / holdTime(this.seats.length)) * (hole ? 0.4 : 1));
      if (!hole) { const n = this.seats.length, j = (thrust(n, this.heat) * (v.turbo > 0 ? 1.35 : 1) * (milk ? 0.62 : 1) * onWay(wrap(r.a - this.a)) * dt + (this.fresh ? FART.kick * (FART.crew[n] ?? 0.5) * (milk ? 0.5 : 1) : 0)) * this.strong * (v.z > 0.05 ? 0.15 : 1), tilt = -this.lean * WALK.lean, a = rot + this.a + Math.PI + tilt; jx = Math.cos(a) * j; jy = Math.sin(a) * j; jw = -((RAFT.seat * RAFT.mass) / RAFT.inertia) * Math.sin(tilt) * j; } this.fresh = false;
      if (this.dirty && now - this.sent > 0.05) { this.sent = now; this.dirty = false; this.send(['a', +this.want.toFixed(2)]); }
    } else { this.idle += dt; this.heat = Math.max(0, this.heat - dt / FART.cool); if (now - this.left > this.delay + 0.1) this.a = wrap(this.a + wrap(p.a - this.a) * Math.min(1, dt * 8)); }
    if (jx || jy) this.hist.push({ t: now, x: jx, y: jy, w: jw }); O.vx += jx; O.vy += jy; O.w += jw; const ask = this.expect[0] ?? 1e9, far = now - ask > 1.2 ? 1e9 : ask - 1e-6; // of a push the server has not confirmed yet nothing is taken out
    while (this.hist.length && this.hist[0].t <= now - this.delay && this.hist[0].t < far) { const q = this.hist.shift(); O.vx -= q.x; O.vy -= q.y; O.w -= q.w; }
    const k = Math.exp(-(RAFT.drag + RAFT.dragFast * 1.6 * Math.hypot(v.vx, v.vy)) * dt), q = Math.exp(-(RAFT.spinDrag + RAFT.spinDragFast) * dt); O.vx *= k; O.vy *= k; O.w *= q; O.x += O.vx * dt; O.y += O.vy * dt; O.a += O.w * dt;
    this.calmer = this.hist.length || this.t >= 0 ? 0 : Math.min(1, (this.calmer ?? 0) + dt); if (this.calmer) { const m = Math.exp(-dt * 0.6 * this.calmer); for (const c in O) O[c] *= m; } // nothing under way: what is left of it goes by itself as the raft slows, and a little faster
    const known = p.h; this.track ??= []; this.track.push([now, this.heat]); while (this.track.length > 1 && this.track[1][0] <= now - this.delay) this.track.shift(); if (p.l <= 0) this.heat = clamp(this.heat + (known - this.track[0][1]) * Math.min(1, dt * 2), 0, 0.995);
  }
  /** the head start stops at the bank and at what stands in the water: only the server knows how we bounce */
  #fit(v) {
    const O = this.own, F = this.fix; if (!O.x && !O.y && !F.x && !F.y) return; let x = v.x + O.x + F.x, y = v.y + O.y + F.y; const r = RAFT.ring, x0 = x, y0 = y;
    for (const s of this.solid) { if (s.soft || Math.abs(s.y - y) > 7 || Math.abs(s.x - x) > 7) continue; const dx = x - s.x, dy = y - s.y, d = Math.hypot(dx, dy) || 0.01, least = Math.min(s.r + r, Math.hypot(v.x - s.x, v.y - s.y)); if (d < least) { x = s.x + (dx / d) * least; y = s.y + (dy / d) * least; } }
    if (this.river) { const at = this.river.find(x, y, v.s, { s: 0, d: 0 }), was = this.river.find(v.x, v.y, v.s, { s: 0, d: 0 }), most = Math.max(this.river.half(at.s) - r - 0.05, Math.abs(was.d)); if (Math.abs(at.d) > most && !this.open(at.s, Math.sign(at.d))) { const q = this.river.put(at.s, Math.sign(at.d) * most); x = q.x; y = q.y; } }
    const ex = x - x0, ey = y - y0, l = Math.hypot(ex, ey); if (l < 0.001) return; O.x += ex; O.y += ey; const into = (O.vx * ex + O.vy * ey) / l; if (into < 0) { O.vx -= (ex / l) * into; O.vy -= (ey / l) * into; }
  }
  /** something hard happened on the server: the head start becomes a small error that melts fast */
  #knock() { const O = this.own, F = this.fix; F.x += O.x; F.y += O.y; F.a += O.a; for (const c in O) O[c] = 0; this.hist = []; this.calm = 0.45; }
  drain() {
    const out = this.soon; this.soon = []; const now = this.now(); this.expect = this.expect.filter((b) => now - b < 1.6);
    while (this.queue.length && this.queue[0].t <= (this.rt ?? 0) + 0.02) {
      const e = this.queue.shift(); if (e.shown && this.expect.length) this.delay = clamp(now - this.expect.shift(), 0.05, 1.1);
      if (['bump', 'smash', 'net', 'crush', 'crash', 'ram'].includes(e.k)) this.#knock(); if (ALL.includes(e.k) || (ENDS.includes(e.k) && e.s === this.seat)) { this.#end(false); this.#knock(); } if (e.k === 'return') { for (const c in this.fix) this.fix[c] = 0; this.a = this.place?.start ?? 0; this.heat = 0; } out.push(e);
    }
    return out;
  }
  #end(tell) { if (this.t < 0) return; this.t = -1; this.idle = 0; this.left = this.now(); this.lean = 0; this.want = null; this.dirty = false; if (tell) this.send(['r']); }

  // ---- what the finger does -------------------------------------------------------------------------------------------
  press(i, want = null) {
    const p = this.last?.p[i]; if (i !== this.seat || !p || this.t >= 0 || this.gap > 0 || p.l > 0 || p.d || this.last.wreck) return false; const w = want === null ? null : +wrap(want).toFixed(2);
    if (p.m) { this.gap = 0.45; this.send(['p', null]); return true; } if (this.seats[i].animal === 'cat' && p.on > 0) return false;
    this.t = 0; this.want = w ?? wrap(this.a + this.last.a - (this.river?.look(this.last.s) ?? Math.PI / 2) + Math.PI / 2); this.fresh = this.idle > FART.rest; this.heat += FART.start; this.send(['p', w]); this.expect.push(this.now()); this.soon.push({ k: 'fart', s: i, kind: p.f === 'laban' ? 'laban' : this.last.turbo > 0 ? 'rapid' : '', p: this.fresh ? 0.6 : 0.35 }); return true;
  }
  aim(i, want) { if (i !== this.seat || this.t < 0) return; this.want = wrap(want); this.dirty = true; }
  release(i) { if (i === this.seat) this.#end(true); }
  cancel(i) { if (i === this.seat) this.#end(true); }
  act(i) { const p = this.last?.p[i]; if (i !== this.seat || !p || p.w > 0 || p.on > 0 || p.m || p.d) return false; this.send(['k']); return true; }
  pull(i, on) { this.send(['u', on ? 1 : 0]); }
  halt() { this.send(['h']); }
}
