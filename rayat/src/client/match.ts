// Runs the simulation from a stream of turns and keeps the moment that makes going on later possible.
import { Sim, type Command, type Seat, type SimEvent } from '../sim/sim.ts';
import { pack, unpack, type Snap } from '../sim/snap.ts';
import { SIM_VERSION, TURN_MS, type Go, type Turn } from '../shared/protocol.ts';

export interface Wire { send(c: Command): void; hash?(tick: number, h: number): void; close?(): void; online: boolean }
/** One moment of a battle, kept on the device. */
export interface Save {
  v: number; seed: number; seats: Seat[]; me: number; tick: number; sum: number; snap: Snap; fallen: number; speed: number; at: number; daily?: string;
  /** what the player has explored */
  seen?: string;
  /** where he was looking: x, y, zoom */
  view?: [number, number, number];
  /** he had lost already and was watching */
  out?: boolean;
}

/** more turns than this take a moment, so the player is told */
export const FAR = 150;
export class Match {
  sim: Sim;
  /** turns that arrived and still have to be played */
  inbox: Turn[] = [];
  alpha = 0;
  speed = 1;
  paused = false;
  behind = 0;
  /** missed turns are being played out of sight */
  skipping = false;
  /** how many of them the picture does not know about yet */
  unseen = 0;
  /** buildings of mine that fell */
  fallen = 0;
  onEvents: (ev: SimEvent[]) => void = () => {};
  onTick: () => void = () => {};
  private acc = 0;
  private wire: Wire;
  private local: [number, Command][] = [];
  get online() { return this.wire.online; }
  /** the turn that has to come next */
  get next() { return this.sim.tick + this.inbox.length; }

  constructor(public seed: number, public seats: Seat[], public me: number, wire?: Wire, sim?: Sim) {
    this.sim = sim ?? new Sim({ seed, seats: structuredClone(seats) });
    this.wire = wire ?? { online: false, send: (c) => { this.local.push([this.me, c]); } };
  }
  send(c: Command) { if (this.me >= 0 && this.sim.over < 0) this.wire.send(c); }
  leave() { this.wire.close?.(); }

  /** One turn from the server. False when turns before it are missing. */
  feed(t: Turn): boolean { if (t[0] > this.next) return false; if (t[0] === this.next) this.inbox.push(t); return true; }
  /** The list the server sends to whoever joins. Turns that are here already are left out; false when the list does not fit this battle. */
  fill(g: Go): boolean {
    if (g.seed !== this.seed || g.from > this.next) return false;
    const by = new Map(g.log.map((t) => [t[0], t] as const)); for (let t = this.next; t < g.turn; t++) this.inbox.push(by.get(t) ?? [t]);
    return true;
  }
  /** Plays missed turns without showing them. Returns false until it has caught up; call it once a frame. */
  catchUp(budget = 40): boolean {
    const end = performance.now() + budget;
    while (this.inbox.length > 4) { this.one(false); if (performance.now() > end) return this.inbox.length <= 4; }
    return true;
  }
  update(dt: number) {
    if (this.wire.online) {
      this.behind = this.inbox.length;
      if (this.behind > 40 || this.skipping) { this.skipping = !this.catchUp(); return; }
      // keep one or two turns in hand: play a little faster when more wait
      const rate = this.behind > 2 ? 1 + Math.min(1, (this.behind - 2) * 0.12) : 1;
      this.acc += dt * this.speed * rate;
      while (this.acc >= TURN_MS) { if (!this.inbox.length) { this.acc = TURN_MS; break; } this.acc -= TURN_MS; this.one(true); }
    } else if (!this.paused) {
      this.acc += Math.min(dt, 250) * this.speed;
      while (this.acc >= TURN_MS) { this.acc -= TURN_MS; const t: Turn = this.local.length ? [this.sim.tick, this.local] : [this.sim.tick]; this.local = []; this.inbox.push(t); this.one(true); }
    }
    this.alpha = Math.min(1, this.acc / TURN_MS);
  }
  private one(show: boolean) {
    const t = this.inbox.shift()!;
    this.sim.step(t[1]?.map(([p, c]) => ({ p, c })));
    for (const e of this.sim.events) if (e.e === 'raze' && e.o === this.me) this.fallen++;
    if (!show) this.unseen++; else if (this.sim.events.length) this.onEvents(this.sim.events);
    this.onTick();
    // Only live turns are compared. Hundreds a second while catching up made the server take the player for a flood and close the door.
    if (show && this.wire.hash && this.sim.tick % 100 === 0) this.wire.hash(this.sim.tick, this.sim.checksum());
  }
  /** Turn it into text at once: it shares objects with the running battle. */
  save(daily?: string): Save { return { v: SIM_VERSION, seed: this.seed, seats: this.seats, me: this.me, tick: this.sim.tick, sum: this.sim.checksum(), snap: pack(this.sim), fallen: this.fallen, speed: this.speed, at: Date.now(), daily }; }
  /** null when what was kept is damaged */
  static load(s: Save, wire?: Wire): Match | null {
    try {
      const sim = unpack({ seed: s.seed, seats: structuredClone(s.seats) }, s.snap); if (sim.checksum() !== s.sum) return null;
      const m = new Match(s.seed, s.seats, s.me, wire, sim); m.fallen = s.fallen; m.speed = s.speed; return m;
    } catch { return null; }
  }
}
