// node tools/people.mjs [chapter] [players] [tries] [clumsy 0..1] : a guess at real people. They see late, aim badly, push for fun and all at once. Shows how hard a chapter is.
import RAPIER from '@dimforge/rapier2d-compat';
import { Run } from '../shared/sim.js'; import { CHAPTERS } from '../shared/chapters.js'; import { clamp, dice } from '../shared/river.js'; import { FART, RAFT, STEP } from '../shared/tuning.js';
const log = console.warn; console.warn = () => {}; await RAPIER.init(); console.warn = log;
const [ch, players, tries = 10, clumsy = 0.6] = process.argv.slice(2).map(Number), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ANIMALS = ['buffalo', 'donkey', 'sheep', 'dog'];

/** what everybody saw a moment ago */
class Eyes { constructor(run) { this.run = run; this.old = []; } look() { const b = this.run.body, c = b.translation(), v = b.linvel(); this.old.push({ x: c.x, y: c.y, vx: v.x, vy: v.y, a: b.rotation(), w: b.angvel() }); if (this.old.length > 40) this.old.shift(); } ago(s) { return this.old[Math.max(0, this.old.length - 1 - Math.round(s / STEP))]; } }
class Person {
  constructor(i, roll, k) { this.i = i; this.roll = roll; this.k = k; this.late = 0.18 + 0.2 * k * roll(); this.wait = 0.4 + roll(); this.goal = 0; this.off = 0; this.busy = 0; this.lazy = 0; }
  err(n) { return (this.roll() + this.roll() - 1) * n * this.k; }
  think(run, eyes, dt) {
    const p = run.p[this.i], s = eyes.ago(this.late), { roll, k } = this; if (!s || run.over || run.done) return; this.wait -= dt;
    if (p.mode === 'water') { if (p.t < 0 && this.wait <= 0) { run.press(this.i, roll() - 0.5, roll() - 0.5); this.goal = 0.3 + roll() * 0.6; } else if (p.t > this.goal) { run.release(this.i); this.wait = 0.5 + roll(); } return; }
    run.pull(this.i, run.p.some((q) => q.mode === 'water' && q.since > 1 + 2 * k * ((this.i * 0.37 + 0.2) % 1))); if (run.p.some((q) => q.hungry > 0 && q.hungry < 3 && q.i !== this.i)) run.stop(this.i);
    if (roll() < dt / 22) run.act(this.i);
    if (run.holes.length && !p.patch && !run.p.some((q) => q.patch)) { this.lazy += dt; if (this.lazy > 1.2 + 2.5 * k + this.i) { this.lazy = 0; run.patch(this.i, true); return; } } else this.lazy = 0;
    if (p.patch) { if (p.t < 0 && this.wait <= 0) { run.press(this.i); this.goal = 0.5 + roll() * 0.6; } else if (p.t >= this.goal) { run.release(this.i); this.wait = 0.25 + roll() * 0.4; } return; }
    const look = 4.5 + this.err(2), ty = s.y + look, food = run.food.find((f, n) => f.kind === 'bagilla' && !run.taken.has(1000 + n) && f.y > s.y - 9 && f.y < s.y + 8), wall = !run.feast && (run.chapter.bridges ?? []).find((b) => b.y > s.y && b.y - s.y < 8); let tx = run.way.at(ty) + this.err(1.5), gy = ty; if (food && !run.feast) { tx = food.x; gy = food.y; } if (wall && !food) gy = Math.min(gy, wall.y - 5);
    const to = Math.atan2(gy - s.y, tx - s.x), along = s.vx * Math.cos(to) + s.vy * Math.sin(to), out = s.a + p.a + Math.PI, off = wrap(to - out), side = -s.vx * Math.sin(to) + s.vy * Math.cos(to), fast = food || wall ? 1.8 : 4.4 + this.err(1.2);
    if (run.feast) { const b = (run.chapter.bridges ?? []).find((q) => q.y > s.y); if (p.t < 0 && this.wait <= 0 && b && b.y - s.y < 9) { run.press(this.i); this.goal = 0.8 + this.err(0.35); this.mark = null; } if (p.t >= 0) { if (this.mark === null && b && (b.y - s.y < 4.8 || run.feast.got.size)) this.mark = run.time + 0.12 + 0.3 * k * roll(); if (this.mark !== null && run.time > this.mark && p.t > 0.25) run.release(this.i); else if (p.t > 1.5) run.release(this.i); } return; }
    if (p.t < 0) {
      if (this.wait > 0 || p.lock > 0) return; const fun = roll() < 0.012 * k * dt * 60 * 0.12, want = wrap(to - out - Math.atan2(side, 5) * 0.8);
      if (!fun && Math.abs(want) > 1.15 && along < 1.6 && Math.abs(s.w) < 0.6) { this.bored = (this.bored ?? 0) + STEP; if (this.bored > 0.8 + this.i * 0.3 + k * roll()) { this.bored = 0; this.off = -Math.sign(want) * (0.7 + roll() * 0.6) - want; if (run.press(this.i, Math.cos(out + want + this.off), Math.sin(out + want + this.off))) this.goal = 0.2 + roll() * 0.7; return; } } // nobody looks the right way: turn it
      if (!fun && (Math.abs(want) > 1 + this.err(0.35) || along > fast)) { if (Math.abs(want) <= 1.15) this.bored = 0; this.wait = this.bored ? 0 : 0.05; return; }
      if (roll() > 0.55 && !fun) { this.wait = 0.1 + roll() * 0.3; return; } this.off = this.err(0.5); if (run.press(this.i, Math.cos(out + want + this.off), Math.sin(out + want + this.off))) this.goal = roll() < 0.05 * k ? 2.2 : clamp(0.2 + ((fast - along) / 5) * 0.8 + this.err(0.45), 0.08, 1.35);
    } else { const want = wrap(to - out - Math.atan2(side, 5) * 0.8) + this.off; run.aim(this.i, Math.cos(out + want), Math.sin(out + want)); if (p.t >= this.goal) { run.release(this.i); this.wait = 0.25 + roll() * 0.7; } }
  }
}
void RAFT; void FART;
for (const chapter of CHAPTERS) { if (ch && chapter.id !== ch) continue; for (const n of players ? [players] : [4, 3, 2]) {
  const rows = [], sum = {}; for (let t = 1; t <= tries; t++) {
    const roll = dice(t * 131 + n), run = new Run(RAPIER, { chapter, seats: Array.from({ length: n }, (_, i) => ({ animal: ANIMALS[(i + t) % 4] })), seed: t }), eyes = new Eyes(run), crew = run.p.map((_, i) => new Person(i, roll, clumsy)), seen = {}, spill = {};
    while (run.time < 400 && !run.over && !run.done) { eyes.look(); for (const c of crew) c.think(run, eyes, STEP); run.step(); for (const e of run.drain()) { seen[e.k] = (seen[e.k] ?? 0) + 1; if (e.k === 'spill') spill[e.w] = (spill[e.w] ?? 0) + e.n; } }
    const r = run.result(); rows.push({ end: run.done ? 'done' : run.over?.why ?? 'time', t: r.time, y: run.body.translation().y | 0, amount: r.amount, heat: r.heat, stars: r.stars, spill: Object.entries(spill).map(([a, b]) => `${a} ${b.toFixed(2)}`).join(' '), fall: seen.fall ?? 0, hole: seen.hole ?? 0, burst: seen.burst ?? 0, dizzy: seen.dizzy ?? 0, leap: seen.leap ?? 0, boing: seen.boing ?? 0 }); run.free();
  }
  const won = rows.filter((r) => r.end === 'done'), mean = (k, l = rows) => (l.reduce((s, r) => s + r[k], 0) / (l.length || 1)).toFixed(2); void sum;
  console.log(`chapter ${chapter.id} players ${n} clumsy ${clumsy}: won ${won.length}/${rows.length}, time ${mean('t', won)}, amount ${mean('amount', won)}, heat ${mean('heat', won)}, stars ${mean('stars', won)}, falls ${mean('fall')}, holes ${mean('hole')}, bursts ${mean('burst')}, dizzy ${mean('dizzy')}, boing ${mean('boing')}; lost at ${rows.filter((r) => r.end !== 'done').map((r) => `${r.end}@${r.y}`).join(' ')}`); if (process.env.ROWS) console.table(rows);
} }
