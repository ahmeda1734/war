// Playing on one phone: the rules run right here. The same calls as the line to the server (net.js), so the game does not know the difference.
import { Run } from '../shared/sim.js';
import { Bot } from '../shared/bots.js';
import { STEP } from '../shared/tuning.js';
import { blend } from '../shared/wire.js';

export class Local {
  /** seats: [{ name, animal, tint }], mine: the seats this phone plays; the others are played by the phone itself */
  constructor(R, { chapter, seats, mine, seed = (Math.random() * 1e6) | 0, amount = 1 }) { Object.assign(this, { R, chapter, seats, mine, amount }); this.start(seed); }
  start(seed = (Math.random() * 1e6) | 0) { this.run?.free(); this.run = new Run(this.R, { chapter: this.chapter, seats: this.seats, seed, amount: this.amount }); this.bots = this.chapter.pool ? [] : this.seats.map((_, i) => i).filter((i) => !this.mine.includes(i)).map((i) => Object.assign(new Bot(i, { skill: 0.72 }), { leader: this.mine[0] ?? null })); this.left = 0; this.events = []; this.now = this.old = this.run.view(); this.held = new Set(); }
  stop() { this.run?.free(); this.run = null; }
  update(dt) {
    this.left = Math.min(this.left + dt, 0.12); while (this.left >= STEP) { this.left -= STEP; for (const b of this.bots) b.think(this.run, STEP); this.run.step(); this.events.push(...this.run.drain()); this.old = this.now; this.now = this.run.view(); }
    return blend(this.old, this.now, this.left / STEP);
  }
  drain() { const e = this.events; this.events = []; return e; }
  /** with the beans in everybody's belly one finger counts for all that this phone plays */
  #all(i) { return this.run.feast && this.mine.length > 1 ? this.mine : [i]; }
  press(i, x, y) { let ok = false; for (const k of this.#all(i)) if (this.run.press(k, x, y)) { ok = true; this.held.add(k); } return ok; }
  aim(i, x, y) { this.run.aim(i, x, y); }
  release(i) { for (const k of this.run.feast ? [...this.held] : [i]) { this.run.release(k); this.held.delete(k); } }
  cancel(i) { this.run.cancel(i); this.held.delete(i); }
  act(i) { return this.run.act(i); }
  patch(i, on) { this.run.patch(i, on); }
  pull(i, on) { this.run.pull(i, on); }
  halt(i) { this.run.stop(i); }
}
