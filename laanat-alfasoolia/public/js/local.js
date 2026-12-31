// Playing on one phone: the rules run right here. The same calls as the line to the server (line.js), so the game does not know the difference.
import { Run } from '../shared/sim.js';
import { Bot } from '../shared/bots.js';
import { STEP } from '../shared/tuning.js';
import { blend } from '../shared/wire.js';

export class Local {
  /** seats: [{ name, animal, tint }], mine: the seats this phone plays; the others are friends made of code and help the first of mine */
  constructor(R, { chapter, seats, mine, seed }) { Object.assign(this, { R, chapter, seats, mine }); this.start(seed); }
  /** `from`: a station of the try before, see `again()` */
  start(seed = (Math.random() * 1e6) | 0, from = null) {
    this.run?.free(); const pool = !!this.chapter.pool, others = this.seats.map((_, i) => i).filter((i) => !this.mine.includes(i)); this.run = new Run(this.R, { chapter: this.chapter, seats: this.seats, seed, from, leader: pool || !others.length ? -1 : this.mine[0] });
    this.bots = pool ? [] : others.map((i) => new Bot(i, { skill: 0.88 })); this.left = 0; this.events = []; this.now = this.old = this.run.view();
  }
  /** once more from the last station */
  again() { this.start(undefined, this.run.again()); }
  stop() { this.run?.free(); this.run = null; }
  update(dt) {
    this.left = Math.min(this.left + dt, 0.12); while (this.left >= STEP) { this.left -= STEP; for (const b of this.bots) b.think(this.run, STEP); this.run.step(); this.events.push(...this.run.drain()); this.old = this.now; this.now = this.run.view(); }
    return blend(this.old, this.now, this.left / STEP);
  }
  drain() { const e = this.events; this.events = []; return e; }
  press(i, want = null) { return this.run.press(i, want); }
  aim(i, want) { this.run.aim(i, want); }
  release(i) { this.run.release(i); }
  cancel(i) { this.run.cancel(i); }
  act(i) { return this.run.act(i); }
  pull(i, on) { this.run.pull(i, on); }
  halt(i) { this.run.stop(i); }
}
