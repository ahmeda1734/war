// One raft that lives on the server; the same calls as Local. It sends what the finger does, draws a little behind the news so that nothing jerks, and shows the own push before the answer arrives.
import { kickOf, powerOf, tiltOf } from '../shared/sim.js';
import { FART, RAFT, STEP } from '../shared/tuning.js';
import { blend, unpack } from '../shared/wire.js';
const OWN = ['pump', 'ready', 'turn', 'throw', 'hot', 'mended'], clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const DRIFT = 0.3, WATER = RAFT.drag + RAFT.dragFast * 2, SPIN = RAFT.spinDrag + RAFT.spinDragFast; // seconds the raft may drift on without news; how the water brakes
/** how fast a push still is `t` seconds after it, of 1: most at once, the rest while the gas flows, and the water takes it back ... */
const pace = (k, t, d) => (t < 0 ? 0 : Math.min(1, k.now + (1 - k.now) * (t / k.time)) * Math.exp(-d * t));
/** ... and how far it has carried until then */
const gone = (k, t, d) => { if (t <= 0) return 0; const u = Math.min(t, k.time), e = Math.exp(-d * u), g = (k.now * (1 - e)) / d + ((1 - k.now) / k.time) * (1 / d ** 2 - e * (u / d + 1 / d ** 2)); return t > u ? g + (e - Math.exp(-d * t)) / d : g; };

export class Line {
  /** send(row) puts a row on the line; `angle`: where the own seat is on the raft; `river`, `rocks`: what the head start must not run into; `now`: seconds */
  constructor({ send, n, seats, seat, angle = 0, river = null, rocks = [], now = () => performance.now() / 1000 }) {
    Object.assign(this, { send, n, seats, seat, angle, river, rocks, now, t: -1, gap: 0, aimed: { x: 0, y: 0 }, mem: {}, sent: 0, snaps: [], marks: [], queue: [], soon: [], expect: [], pushes: [], lead: { x: 0, y: 0, a: 0 }, guess: null, hurry: 0, trip: 0.15, rt: null, last: null });
  }
  stop() { if (this.t >= 0) this.cancel(); }

  // ---- what arrives ---------------------------------------------------------------------------------------------------
  shot(q) { const v = unpack(q), at = this.now(); if (this.snaps.length && v.t <= this.snaps.at(-1).t) return; this.snaps.push(v); if (this.snaps.length > 40) this.snaps.shift(); this.marks.push([at, v.t - at]); while (this.marks.length > 3 && at - this.marks[0][0] > 3) this.marks.shift(); }
  heard(t, list) {
    for (const q of list) {
      const e = { ...q, t: t / 1000 }, own = e.s === this.seat; if (own && e.k === 'fart' && e.kind !== 'rapid' && this.expect.length) { const k = this.expect.find((q) => Math.abs(q.power - e.p) < 0.03) ?? this.expect[0]; this.expect = this.expect.filter((q) => q.born > k.born); k.at = e.t - STEP; this.trip += (this.now() - k.born - this.trip) * 0.3; e.shown = true; } // the server has done what we have shown: from this moment on its own picture carries the push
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
  /** how much of an own push that picture already holds */
  #shown(t, k, d) { if (k.at === null) return 0; const [a, b] = this.#around(t), p = gone(k, a.t - k.at, d); return b ? p + (gone(k, b.t - k.at, d) - p) * clamp((t - a.t) / Math.max(0.001, b.t - a.t), 0, 1) : p + pace(k, a.t - k.at, d) * clamp(t - a.t, 0, DRIFT); }
  update(dt) {
    const L = this.lead, s = this.snaps, rt = this.#clock(dt); if (rt === null) return this.last; const { v, sure } = this.#at(rt), g = this.guess;
    if (g && g.t < s.at(-1).t) { const { v: w } = this.#at(g.t); L.x += g.x - w.x; L.y += g.y - w.y; L.a += Math.atan2(Math.sin(g.a - w.a), Math.cos(g.a - w.a)); } // the drifting was a guess: what it was wrong by melts away instead of jumping
    this.guess = sure ? null : { t: rt, x: v.x, y: v.y, a: v.a }; while (s.length > 2 && s[1].t <= rt && s[1].t <= (this.guess?.t ?? rt)) s.shift();
    this.gap = Math.max(0, this.gap - dt); const p = v.p[this.seat]; if (this.t >= 0) { this.t = Math.min(FART.burst + 0.1, this.t + dt); if (p && (p.l > 0 || p.d)) this.t = -1; }
    const far = Math.hypot(L.x, L.y); if (this.hurry > 0) { this.hurry -= dt; const k = Math.exp(-dt * 5); L.x *= k; L.y *= k; } else if (far > 0) { const k = Math.max(0, 1 - (Math.min(far * 2.2, 0.12 + 0.24 * Math.hypot(v.vx, v.vy)) * dt) / far); L.x *= k; L.y *= k; } L.a *= Math.exp(-dt * 1.3); // melts slowly, never so fast that the raft seems to brake; right after a knock it may be quick
    const P = { x: 0, y: 0, a: 0 }; for (const k of this.pushes) { k.age += dt; const go = gone(k, k.age, WATER) - this.#shown(rt, k, WATER); k.ahead = { x: k.vx * go, y: k.vy * go, a: k.w * (gone(k, k.age, SPIN) - this.#shown(rt, k, SPIN)) }; for (const c in P) P[c] += k.ahead[c]; }
    this.#fit(v, P); const out = { ...v, x: v.x + L.x + P.x, y: v.y + L.y + P.y, a: v.a + L.a + P.a }; const late = clamp(this.trip * 2.5 + 0.2, 0.4, 1.2); this.#melt((k) => (k.at === null ? k.age > late : rt - k.at > 2)); return (this.last = out);
  }
  /** own pushes that are over: what they were ahead melts away */
  #melt(which) { this.pushes = this.pushes.filter((k) => { if (!which(k)) return true; if (k.at === null) this.expect = this.expect.filter((q) => q !== k); if (k.ahead) for (const c in this.lead) this.lead[c] += k.ahead[c]; return false; }); }
  /** the head start stops at the bank and at a rock: only the server knows how we bounce */
  #fit(v, P) {
    const L = this.lead; if (!L.x && !L.y && !P.x && !P.y) return; let x = v.x + L.x + P.x, y = v.y + L.y + P.y; const r = RAFT.ring;
    for (const s of this.rocks) { if (Math.abs(s.y - y) > 6) continue; const dx = x - s.x, dy = y - s.y, d = Math.hypot(dx, dy) || 0.01, least = Math.min(s.r + r, Math.hypot(v.x - s.x, v.y - s.y)); if (d < least) { x = s.x + (dx / d) * least; y = s.y + (dy / d) * least; } }
    if (this.river) { const m = this.river.middle(y), most = Math.max(this.river.half(y) - r, Math.abs(v.x - this.river.middle(v.y))); x = clamp(x, m - most, m + most); } L.x = x - v.x - P.x; L.y = y - v.y - P.y;
  }
  drain() {
    const out = this.soon; this.soon = [];
    while (this.queue.length && this.queue[0].t <= (this.rt ?? 0) + 0.02) {
      const e = this.queue.shift(); if (e.k === 'bump' || e.k === 'smash') { this.#melt((k) => k.at !== null); this.hurry = 0.4; }
      if (e.k === 'leap' || (['burst', 'fall', 'hop'].includes(e.k) && e.s === this.seat)) { this.t = -1; this.#melt(() => true); } out.push(e);
    }
    return out;
  }

  // ---- what the finger does -------------------------------------------------------------------------------------------
  own(i) { return i === this.seat && this.last ? { t: this.t, k: this.t >= 0 ? tiltOf(this.last.a + this.angle, this.aimed, this.mem) : 0, aim: this.aimed } : null; }
  press(i, x, y) { const p = this.last?.p[i]; if (i !== this.seat || !p || this.t >= 0 || this.gap > 0 || p.l > 0 || p.d) return false; this.t = 0; this.mem = {}; this.aimed = { x, y }; this.send(['p', +x.toFixed(2), +y.toFixed(2)]); return true; }
  aim(i, x, y) { this.aimed = { x, y }; const t = this.now(); if (t - this.sent > 0.07) { this.sent = t; this.send(['a', +x.toFixed(2), +y.toFixed(2)]); } }
  release(i) {
    if (this.t < 0) return; const t = this.t, { x, y } = this.aimed, v = this.last, p = v.p[i], at = v.a + this.angle, k = tiltOf(at, this.aimed, this.mem), power = powerOf(t); this.t = -1; this.gap = FART.gap; this.send(['r', +x.toFixed(2), +y.toFixed(2), +t.toFixed(3)]);
    const milk = p.f === 'laban'; if (p.m || p.b || v.feast || p.f === 'radish' || p.f === 'lablabi' || (p.on > 0 && ['dog', 'cat', 'horse'].includes(this.seats[i].animal))) return; // what comes of these only the server knows
    this.soon.push({ k: 'local-fart', s: i, p: power, a: at + k, kind: milk ? 'laban' : power > 1.18 ? 'mega' : '' });
    const push = { ...kickOf(at, k, power * (milk ? 0.55 : 1), this.seats.length), ...(milk ? { w: 0 } : {}), power, age: 0, at: null, born: this.now() }; this.pushes.push(push); this.expect.push(push);
  }
  cancel() { if (this.t < 0) return; this.t = -1; this.send(['c']); }
  act(i) { const p = this.last?.p[i]; if (i !== this.seat || !p || p.w > 0 || p.on > 0 || p.m || p.d) return false; this.send(['k']); return true; }
  patch(i, on) { this.send(['t', on ? 1 : 0]); }
  pull(i, on) { this.send(['u', on ? 1 : 0]); }
  halt() { this.send(['h']); }
}
