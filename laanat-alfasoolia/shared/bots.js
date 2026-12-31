// Friends made of code: they hold a seat when nobody does, and they test every chapter before people see it.
import { BOOM, FART, JUMP, RAFT, WALK } from './tuning.js';
import { clamp, wrap } from './river.js';
import { DEADLY, LOW, MOVES, gapTo, parts } from './movers.js';

const PILOTS = new WeakMap(), WIDE = RAFT.ring + 0.22;
/** One pair of eyes for all bots of a raft: looks down the river a few times a second and says how the raft should move now. */
export class Pilot {
  /** `blur` 0 = sees everything as it is; people misjudge when a thing will be where, and how fast is wise */
  constructor(run, { blur = 0, dice = Math.random } = {}) { this.run = run; this.blur = blur; this.dice = dice; this.wrong = { t: 0, d: 0, v: 0, till: 0, bold: false }; this.next = 0; this.go = { d: 0, v: 3 }; this.x = this.y = 0; this.stop = false; this.sure = 0; this.far = { s: 0, at: 0 }; this.out = 0; this.runup = 0; this.ahead = (run.chapter.things ?? []).filter((q) => MOVES.has(q.k)).sort((a, b) => a.s - b.s); }
  think() {
    const run = this.run; if (run.time < this.next && run.time >= this.next - 0.2) return; this.next = run.time + 0.1; const { river, s, d } = run, e0 = this.wrong; if (this.blur && run.time > e0.till) { const r = () => (this.dice() + this.dice() - 1) * this.blur; Object.assign(e0, { t: r() * 0.7, d: r() * 1.7, v: r() * 1.8, till: run.time + 1 + this.dice() * 2.5, bold: this.dice() < 0.3 * this.blur }); } const v = run.body.linvel(), c = Math.cos(run.dir), i = Math.sin(run.dir), on = v.x * c + v.y * i, side = v.x * i - v.y * c;
    if (run.chapter.pool) { this.x = -run.body.translation().x * 0.3; this.y = -run.body.translation().y * 0.3; return; }
    let bend = 0; for (let k = 2; k < 17; k += 3) bend = Math.max(bend, Math.abs(river.get(river.B, s + k))); let top = Math.min(7.2, bend > 0.004 ? Math.sqrt(3.1 / bend) : 9), tight = 9; for (let k = 0; k < 12; k += 3) tight = Math.min(tight, river.half(s + k)); if (tight < 5.4) top = Math.min(top, 5.6); let sharp = false; for (let k = 0; k < 13; k += 3) if (river.thorn(s + k, -1) || river.thorn(s + k, 1)) sharp = true; if (sharp || run.sharp.some((o) => o.s > s && o.s - s < 14)) top = Math.min(top, 5.2);
    const look = 3 + Math.max(0, on) * 0.75; let td = run.way.at(s + look) + e0.d, wait = false; top += e0.v;
    // what moves by itself: when to be there, and on which side
    const q = this.ahead.find((o) => o.s > s - (o.k === 'doors' ? 0.8 : 2.2) && o.s - s < 15); if (q) { const plan = e0.bold ? { d: td, v: top } : this.#thread(q, s, d, on, top); if (plan) { td = plan.d; top = Math.min(top, plan.v); } else { wait = true; td = d; top = Math.min(top, (q.s - 5.6 - s) * 0.7); } }
    const boom = run.booms.find((b) => b.state === 0 && b.s > s); if (boom && boom.s - s < 17) top = Math.min(top, Math.max(boom.s - s < BOOM.zone - 0.5 ? 0.5 : 1.4, (boom.s - s - 7) * 0.8));
    const weak = run.solid.find((o) => o.kind === 'weak' && !o.gone && o.s > s && o.s - s < 24); if (weak) { const n = run.food.findIndex((f) => f.kind === 'lablabi' && weak.s - f.s < 30 && f.s < weak.s), f = run.food[n], far = weak.s - s; if (run.turbo > 0) { if (far < 3.4 && on < 2.5) this.runup = 1; if (far > 9) this.runup = 0; top = this.runup ? -3 : 12; } else if (f && !run.taken.has(1000 + n)) { top = clamp((f.s - s) * 1.2, -3, 4); td = f.d; } else { if (far < 3.4 && on < 2.5) this.runup = 1; if (far > 13) this.runup = 0; top = this.runup ? -3 : 9; } }
    const b = run.bridges.find((o) => o.s > s - 0.5); if (b && b.s - s < 34) { const f = run.food.find((o) => o.kind === 'bagilla' && Math.abs(o.s - b.s) < 40); if (run.feast) { top = Math.min(top, b.s - s > JUMP.far - 1.5 ? 4 : 1); td = 0; } else if (f) { const ready = !run.taken.has(1000 + run.food.indexOf(f)); if (s > f.s - 12) { top = ready ? clamp((f.s - s) * 0.9, -3, 3) : clamp((f.s - 5 - s) * 0.7, -2, 2); td = f.d; } } }
    // wedged between two things: out again backwards, then another way
    if (top < 1.5 || s > this.far.s + 0.5 || s < this.far.s - 3) this.far = { s, at: run.time }; else if (run.time - this.far.at > 1.5) { this.out = run.time + 0.9 + 0.5 * this.dice(); this.far = { s, at: run.time + 1.4 }; } if (run.time < this.out) { top = -2.6; td = run.way.at(s); }
    if (run.over || run.done) top = 0; this.stop = wait || top < 1; this.top = top;
    const want = river.dir(s + look * 0.6), ds = clamp((td - d) * (0.55 + on * 0.1), -3.6, 3.6), a = Math.cos(want), e = Math.sin(want); let vx = a * top + e * ds, vy = e * top - a * ds; const wind = run.wind?.(s) ?? 0; if (wind) { vx -= e * wind * 0.8; vy += a * wind * 0.8; } this.x = vx - v.x; this.y = vy - v.y; void side;
  }
  /** tries speeds and places until one goes through without touching */
  #thread(q, s, d, on, top) {
    const wide = DEADLY.has(q.k) ? RAFT.bottom + RAFT.bottomR + 0.1 : WIDE, { river } = this.run, left = -(q.half - river.thorn(q.s, -1) - wide - 0.1), right = q.half - river.thorn(q.s, 1) - wide - 0.1, far = q.s - s, home = this.run.way.at(q.s), was = this.go.id === q.id ? this.go : null; let best = null; const T = this.run.time + this.wrong.t;
    for (const v of [Math.max(1.4, on), 1.8, 2.8, 4, 5.4, top]) { if (v > top + 0.3) continue; for (let k = -4; k <= 4; k++) {
      const to = (left + right) / 2 + (k / 4) * ((right - left) / 2); if (far > 0.5 && Math.abs(to - d) / Math.max(0.4, (far - 1.5) / v) > 3) continue; let room = 9; for (let f = -wide - 0.5; f <= wide + 0.5; f += 0.8) { const at = (far + f) / v; if (at < 0) continue; for (const p of parts(q, T + at)) if (p.h < LOW) room = Math.min(room, gapTo(p, to, f) - wide); if (room < 0) break; }
      if (room < 0.05) continue; const cost = Math.abs(to - home) * 0.16 + Math.abs(v - top) * 0.35 + Math.abs(to - d) * 0.12 - Math.min(room, 1.6) * 1.3 - (was && Math.abs(was.d - to) < 1 ? 0.5 : 0); if (!best || cost < best.cost) best = { cost, d: to, v, id: q.id };
    } } if (best) this.go = best; return best;
  }
}

export class Bot {
  /** skill 1 = never wrong; `clumsy` people see late, aim badly and hold too long */
  constructor(i, { skill = 0.85, dice = Math.random, eyes = null } = {}) { this.eyes = eyes; this.i = i; this.skill = skill; this.dice = dice; this.wait = 0.2 + dice() * 0.5; this.seen = []; this.off = 0; this.till = 0.7; this.hand = null; }
  /** once a step; `run` is the same Run the people play in. `run.leader` 0 or more: the seat of a person who plays alone; then the friends help and do not drive */
  think(run, dt) {
    const p = run.p[this.i]; if (!p || !run.playing) { if (p?.t >= 0) run.release(this.i); return; } this.wait -= dt;
    if (p.mode === 'water') { if (this.wait <= 0 && p.gap <= 0) { this.wait = 0.8 + this.dice(); if (run.ducks.some((d) => d.s !== 'gone' && Math.hypot(d.x - run.body.translation().x, d.y - run.body.translation().y) < 9)) run.press(this.i); } return; }
    if (run.flying) { if (p.t >= 0) run.release(this.i); return; }
    run.pull(this.i, run.p.some((q) => q.mode === 'water' && q.since > 0.9 + this.i * 0.5)); if (run.p.some((q) => q.hungry > 0 && q.hungry < 3.4 && q.i !== this.i)) run.stop(this.i);
    let eyes = this.eyes ?? PILOTS.get(run); if (!eyes) PILOTS.set(run, (eyes = new Pilot(run))); eyes.think();
    if (run.leader >= 0 && run.leader !== this.i) return this.#help(run, p, eyes, dt);
    // a hole in the own part comes first
    const hole = run.holes.find((h) => Math.abs(wrap(h.a - p.mid)) < p.wide); if (hole && (run.air < 0.93 || run.p.length > 1)) { if (p.t < 0) { if (this.wait <= 0) run.press(this.i, run.seen(hole.a)); } else run.aim(this.i, run.seen(hole.a)); if (p.heat > 0.93) { run.release(this.i); this.wait = 0.8; } return; }
    // no gas beside open fire: whoever sees it in time lets the river carry them past
    if (this.#fire(run, p)) return;
    if (this.#shoo(run, p)) return;
    if (run.feast?.near) { if (p.t < 0 && this.wait <= 0) run.press(this.i, null); if (p.heat > 0.9) { run.release(this.i); this.wait = 0.7; } return; }
    // late eyes: what they act on is what was there a moment ago
    this.seen.push([run.time, eyes.x, eyes.y]); const late = run.time - (0.42 * (1 - this.skill) + 0.05); while (this.seen.length > 1 && this.seen[1][0] <= late) this.seen.shift(); const [, x, y] = this.seen[0];
    this.#push(run, p, x, y, 1.15);
  }
  /** goes to the place in the own part from where a push helps most, and pushes when it is worth it */
  #push(run, p, x, y, least) {
    const size = Math.hypot(x, y), to = wrap(Math.atan2(y, x) + Math.PI - run.body.rotation() + this.off), rel = clamp(wrap(to - p.mid), -(p.wide - WALK.margin), p.wide - WALK.margin), best = p.wide > 3 || run.leader === this.i ? to : p.mid + rel, fit = Math.cos(wrap(best - to)), now = Math.cos(wrap(p.a - to));
    if (p.t >= 0) { run.aim(this.i, run.seen(best)); if (size * Math.max(fit, 0) < least * 0.45 || fit < 0.5 || p.heat > this.till) { run.release(this.i); this.wait = p.heat > this.till ? 0.5 + 0.5 * this.dice() : 0.08 + 0.2 * this.dice() * (1.2 - this.skill); this.off = (this.dice() - 0.5) * 1.5 * (1 - this.skill); this.till = 0.62 + 0.3 * this.dice() + (this.dice() < (1 - this.skill) * 0.16 ? 0.5 : 0); } return; }
    if (this.wait > 0 || p.lock > 0 || fit < 0.68 || size * fit < least || p.heat > 0.55) return; void now; run.press(this.i, run.seen(best));
  }
  /** somebody plays alone: where that finger wants to push and that animal cannot get to, the friends push; they close holes, chase ducks, and brake when the finger lets go before a thing that is shut */
  #help(run, p, eyes, dt) {
    const boss = run.p[run.leader], hole = run.holes.find((h) => Math.abs(wrap(h.a - p.mid)) < p.wide), hold = (seen) => { if (p.t < 0) { if (p.heat < 0.6 && this.wait <= 0) run.press(this.i, seen); } else { run.aim(this.i, seen); if (p.heat > 0.86) { run.release(this.i); this.wait = 0.5; } } }, free = () => { if (p.t >= 0) { run.release(this.i); this.wait = 0.05; } };
    if (this.#fire(run, p)) return; if (hole) return hold(run.seen(hole.a)); if (this.#shoo(run, p)) return; if (run.feast?.near) return boss.t >= 0 ? hold(run.seen(p.a)) : free();
    if (boss.t >= 0) {
      const wish = run.onRing(boss.want), rel = wrap(wish - p.mid), most = p.wide - WALK.margin, best = p.mid + clamp(rel, -most, most), fit = Math.cos(wrap(best - wish)), v = run.body.linvel(), beyond = Math.abs(wrap(wish - boss.mid)) > boss.wide - WALK.margin + 0.1;
      return fit > 0.5 && (beyond || run.turbo > 0 || Math.hypot(v.x, v.y) < 2.4) ? hold(run.seen(best)) : free();
    }
    if ((eyes.stop && Math.hypot(eyes.x, eyes.y) > 1.2) || Math.hypot(eyes.x, eyes.y) > 6.5) { const to = wrap(Math.atan2(eyes.y, eyes.x) + Math.PI - run.body.rotation()), rel = clamp(wrap(to - p.mid), -(p.wide - WALK.margin), p.wide - WALK.margin); if (Math.cos(wrap(p.mid + rel - to)) > 0.75) return hold(run.seen(p.mid + rel)); } free(); void dt;
  }
  #fire(run, p) {
    const near = run.fires.find((f) => Math.abs(f.q.s - run.s) < f.q.r + 5); if (!near) { this.nerve = null; return false; } this.nerve ??= 0.3 + (this.dice() - (1 - this.skill) * 0.75) * 0.9; const at = run.seatAt(p, RAFT.bottom + 0.5); if (Math.hypot(at.x - near.q.x, at.y - near.q.y) > near.q.r + this.nerve) return false; if (p.t >= 0) { run.release(this.i); this.wait = 0.1; } return true;
  }
  /** a duck at the pot, or on its way there: the own bottom towards it, and gas */
  #shoo(run, p) {
    const c = run.body.translation(), d = run.ducks.find((q) => { if (q.s === 'ring') return Math.abs(wrap(q.spot - p.mid)) < p.wide; return q.s === 'chase' && Math.hypot(q.x - c.x, q.y - c.y) < 5.2 && Math.abs(wrap(Math.atan2(q.y - c.y, q.x - c.x) - run.body.rotation() - p.mid)) < p.wide; }); if (!d) { this.duck = 0; return false; }
    this.duck = (this.duck ?? 0) + 1 / 60; if (this.duck < 0.25 + 0.5 * (1 - this.skill)) return false; const a = d.s === 'ring' ? d.spot : wrap(Math.atan2(d.y - c.y, d.x - c.x) - run.body.rotation()); if (p.t < 0) { if (p.heat < 0.8 && p.lock <= 0) run.press(this.i, run.seen(a)); } else { run.aim(this.i, run.seen(a)); if (p.heat > 0.92) run.release(this.i); } return true;
  }
}
void FART;
