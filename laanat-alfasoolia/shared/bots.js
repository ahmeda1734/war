// Friends made of code: they hold a seat when nobody does, and they test every chapter before people see it.
import { FART, RAFT } from './tuning.js';
import { clamp } from './river.js';
const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

export class Bot {
  constructor(i, { skill = 0.8, dice = Math.random } = {}) { this.i = i; this.skill = skill; this.dice = dice; this.wait = 0.3 + dice() * 0.7; this.goal = null; this.leader = null; this.bored = 0; this.plan = null; }
  /** once a step; `run` is the same Run the people play in */
  think(run, dt) {
    const p = run.p[this.i]; if (!p || run.over || run.done) return; this.wait -= dt;
    if (p.mode === 'water') { if (p.t < 0 && this.wait <= 0 && run.ducks.some((d) => d.s !== 'gone' && Math.abs(d.y - run.body.translation().y) < 9)) { run.press(this.i); this.goal = 0.4; } else if (p.t > 0.4) { run.release(this.i); this.wait = 1.2; } return; }
    run.pull(this.i, run.p.some((q) => q.mode === 'water' && q.since > 1.2 + this.i * 0.6));
    if (run.p.some((q) => q.hungry > 0 && q.hungry < 3.4 && q.i !== this.i)) run.stop(this.i);
    if (run.feast) return this.#feast(run, p);
    if (run.holes.length && !p.patch && !run.p.some((q) => q.patch) && this.wait <= 0 && !this.#ahead(run, p)) { run.patch(this.i, true); this.wait = 0.4; return; }
    if (p.patch) { if (p.t < 0 && this.wait <= 0) { if (run.press(this.i)) this.goal = 0.9; } else if (p.t >= this.goal) { run.release(this.i); this.wait = 0.3; } return; }
    const want = this.wish(run), size = Math.hypot(want.x, want.y);
    if (p.t >= 0 && this.plan) { if (this.plan.x !== undefined) run.aim(this.i, this.plan.x, this.plan.y); if (p.t >= this.plan.t) { run.release(this.i); this.plan = null; this.wait = 0.35 + this.dice() * 0.3; } return; } this.plan = null;
    if (p.t < 0) {
      if (this.wait > 0 || p.lock > 0) return; if (this.#shoo(run, p)) return; if (size < 0.75) return; const fit = this.#fit(run, p, want);
      if (fit < 0.72 + 0.2 * this.skill) { this.#turn(run, p, want, size, dt); return; } this.bored = 0;
      if (run.p.some((q) => q !== p && q.t >= 0 && this.#fit(run, q, want) > fit - 0.08) && size < 3) return;
      if (run.press(this.i, want.x / size, want.y / size)) { this.goal = clamp(((size * RAFT.mass) / (FART.push * run.crew)) * (0.85 + this.dice() * 0.25), 0.12, 1.02); if (this.dice() > 0.992 - (1 - this.skill) * 0.03) this.goal = 2; }
    } else {
      if (size > 0.2) run.aim(this.i, want.x / size, want.y / size);
      if (run.power(p.t) >= this.goal || (this.goal < 2 && size < 0.3)) { if (this.#fit(run, p, want) > 0.3 || size < 0.3) run.release(this.i); else run.cancel(this.i); this.wait = 0.15 + this.dice() * (1.1 - this.skill); }
    }
  }
  /** a duck at the pot, or on its way there, right behind this bottom: a small one is enough */
  #shoo(run, p) {
    const at = run.seatAt(p, RAFT.bottom), a = run.angle(p); if (!run.ducks.some((d) => { if (d.s === 'ring') return Math.abs(wrap(run.body.rotation() + d.spot - a)) < 0.7; if (d.s !== 'chase') return false; const dx = d.x - at.x, dy = d.y - at.y, r = Math.hypot(dx, dy); return r < 1.8 && (r < 0.6 || Math.abs(wrap(Math.atan2(dy, dx) - a)) < 0.65); })) return false;
    if (this.dice() > 0.05 + 0.1 * this.skill || !run.press(this.i)) return false; this.plan = { t: 0.16 + this.dice() * 0.2 }; return true;
  }
  /** nobody's bottom looks the right way: one of them pushes sideways, and the raft turns until somebody's does */
  #turn(run, p, want, size, dt) {
    if (size < 1 || run.p.some((q) => this.#fit(run, q, want) > 0.84 || q.t >= 0) || Math.abs(run.body.angvel()) > 0.7) { this.bored = 0; return; } if ((this.bored += dt) < 0.5 + this.i * 0.12) return; this.bored = 0;
    const to = Math.atan2(want.y, want.x), off = run.p.filter((q) => q.mode === 'sit' && !q.lock).map((q) => wrap(to + Math.PI - run.angle(q))).sort((a, b) => Math.abs(a) - Math.abs(b))[0]; if (off === undefined) return;
    const out = run.angle(p) + Math.PI - Math.sign(off) * FART.aim, power = clamp((Math.abs(off) * 0.95 * RAFT.inertia) / (run.lever * 0.84 * FART.push * run.crew), 0.19, 0.8); if (run.press(this.i, Math.cos(out), Math.sin(out))) this.plan = { x: Math.cos(out), y: Math.sin(out), t: FART.full * Math.max(0.02, (power - FART.tap) / (1 - FART.tap)) };
  }
  #feast(run, p) {
    const b = (run.chapter.bridges ?? []).find((q) => q.y > run.body.translation().y), gap = b ? b.y - run.body.translation().y : 9, lead = this.leader !== null ? run.p[this.leader] : null;
    if (lead) { if (lead.t >= 0 && p.t < 0) run.press(this.i); if (p.t > 0.1 && (lead.t < 0 || run.feast.got.has(this.leader)) && run.feast.got.size) run.release(this.i); return; }
    if (p.t < 0 && gap < 9.5) run.press(this.i); if (p.t > 0.75 && gap < 5.2) run.release(this.i);
  }
  #ahead(run, p) { return Math.sin(run.angle(p)) < -0.5; }
  /** the change of speed the raft needs now */
  wish(run) {
    const c = run.body.translation(), v = run.body.linvel(), look = 3.2 + Math.max(0, v.y) * 0.9; let speed = 3.1 + 0.5 * this.skill;
    if (run.feast) speed = 3; const next = (run.chapter.bridges ?? []).find((b) => b.y > c.y - 1 && b.y - c.y < 9); if (next && !run.feast) speed = 0.2;
    const food = run.food.find((f, k) => f.kind === 'bagilla' && !run.taken.has(1000 + k) && f.y > c.y - 11 && f.y < c.y + 7); let ty = c.y + look, tx = run.way.at(ty); if (food && !run.feast) { tx = food.x; ty = food.y; speed = 1.6; }
    const dx = tx - c.x, dy = Math.max(food ? -9 : 1.4, ty - c.y), l = Math.hypot(dx, dy) || 1; return { x: (dx / l) * speed * 1.15 - v.x, y: (dy / l) * speed - v.y };
  }
  /** 1: this seat pushes just where it is needed; it also counts what the push does to the spin */
  #fit(run, p, want) { if (p.mode !== 'sit' || p.lock > 0 || p.patch) return -1; const out = run.angle(p) + Math.PI, d = wrap(Math.atan2(want.y, want.x) - out), tilt = clamp(d, -FART.aim, FART.aim), turn = Math.sin(tilt) * -Math.sign(1); return Math.cos(d - tilt) - 0.05 * Math.abs(run.body.angvel() - turn); }
}
