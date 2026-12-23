// Runs the simulation from a stream of turns and keeps the log that makes saving possible.
import { Sim, type Command, type Seat, type SimEvent } from '../sim/sim.ts';
import { SIM_VERSION, TURN_MS, type Turn } from '../shared/protocol.ts';

export interface Wire { send(c: Command): void; hash?(tick: number, h: number): void; close?(): void; online: boolean }
export interface Save { v: number; seed: number; seats: Seat[]; me: number; tick: number; log: [number, [number, Command][]][]; at: number; daily?: string }

export class Match {
  sim: Sim;
  /** turns that arrived and still have to be played */
  inbox: Turn[] = [];
  log: Save['log'] = [];
  alpha = 0;
  speed = 1;
  paused = false;
  behind = 0;
  stalled = 0;
  /** buildings of mine that fell */
  fallen = 0;
  onEvents: (ev: SimEvent[]) => void = () => {};
  onTick: () => void = () => {};
  private acc = 0;
  private wire: Wire;
  private local: [number, Command][] = [];
  get online() { return this.wire.online; }

  constructor(public seed: number, public seats: Seat[], public me: number, wire?: Wire) {
    this.sim = new Sim({ seed, seats: structuredClone(seats) });
    this.wire = wire ?? { online: false, send: (c) => { this.local.push([this.me, c]); } };
  }
  send(c: Command) { if (this.me >= 0 && this.sim.over < 0) this.wire.send(c); }
  leave() { this.wire.close?.(); }

  /** Plays old turns without drawing. Returns false until it has caught up; call it once a frame. */
  catchUp(budget = 14): boolean {
    const end = performance.now() + budget;
    while (this.inbox.length > 4) { this.one(false); if (performance.now() > end) return this.inbox.length <= 4; }
    return true;
  }
  update(dt: number) {
    if (this.wire.online) {
      this.behind = this.inbox.length;
      if (this.behind > 40) { this.catchUp(); return; }
      // keep one or two turns in hand: play a little faster when more wait
      const rate = this.behind > 2 ? 1 + Math.min(1, (this.behind - 2) * 0.12) : 1;
      this.acc += dt * this.speed * rate;
      while (this.acc >= TURN_MS) { if (!this.inbox.length) { this.acc = TURN_MS; this.stalled += dt; break; } this.stalled = 0; this.acc -= TURN_MS; this.one(true); }
    } else if (!this.paused) {
      this.acc += Math.min(dt, 250) * this.speed;
      while (this.acc >= TURN_MS) { this.acc -= TURN_MS; const t: Turn = this.local.length ? [this.sim.tick, this.local] : [this.sim.tick]; this.local = []; this.inbox.push(t); this.one(true); }
    }
    this.alpha = Math.min(1, this.acc / TURN_MS);
  }
  private one(show: boolean) {
    const t = this.inbox.shift()!;
    const cmds = t[1];
    if (cmds?.length) this.log.push([this.sim.tick, cmds]);
    this.sim.step(cmds?.map(([p, c]) => ({ p, c })));
    for (const e of this.sim.events) if (e.e === 'raze' && e.o === this.me) this.fallen++;
    if (show && this.sim.events.length) this.onEvents(this.sim.events);
    this.onTick();
    if (this.wire.hash && this.sim.tick % 100 === 0) this.wire.hash(this.sim.tick, this.sim.checksum());
  }
  save(daily?: string): Save { return { v: SIM_VERSION, seed: this.seed, seats: this.seats, me: this.me, tick: this.sim.tick, log: this.log, at: Date.now(), daily }; }
  static load(s: Save): Match {
    const m = new Match(s.seed, s.seats, s.me);
    let k = 0;
    for (let t = 0; t < s.tick; t++) { const l = s.log[k]; if (l && l[0] === t) { m.inbox.push([t, l[1]]); k++; } else m.inbox.push([t]); }
    return m;
  }
}
