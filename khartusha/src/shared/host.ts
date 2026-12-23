/**
 * Runs one match: owns the `Game`, keeps the time, plays for the empty chairs and for whoever lost the line.
 * The online room and the practice table in the browser both use it, so they cannot behave differently.
 */
import { Bot } from '../sim/bot.ts';
import { RuleError, act, alive, closeOath, eventsFor, newGame, viewFor, type Action, type Event, type Game } from '../sim/rules.ts';
import { OATH_MS, TURN_MS, paceAll, tempo } from './pace.ts';
import type { Step } from './protocol.ts';

export interface Player { name: string; bot: boolean }
export class Host {
  readonly game: Game;
  private n = 0;
  /** until then the last events are still being shown */
  private busy = 0;
  private limit = 0;
  private think = new Map<number, number>();
  private readonly bots: Bot[];
  private readonly driven: boolean[];
  private readonly rnd: () => number;
  private readonly send: (seat: number, s: Step) => void;
  constructor(players: Player[], send: (seat: number, s: Step) => void, now: number, rnd: () => number = Math.random, toWin = 2) {
    this.rnd = rnd; this.send = send; this.driven = players.map((p) => p.bot); this.bots = players.map(() => new Bot(rnd, 0.35 + rnd() * 0.25, 0.3 + rnd() * 0.25));
    const { game, events } = newGame(players.map((p) => p.name), 1 + Math.floor(rnd() * 2 ** 31), toWin); this.game = game; this.after(events, now);
  }
  get over() { return this.game.phase === 'over'; }
  /** true once the last pictures of the match have been shown */
  finished(now: number) { return this.over && now >= this.busy; }
  /** `on`: the computer plays this seat until its owner is back */
  drive(seat: number, on: boolean) { if (this.driven[seat] !== undefined) this.driven[seat] = on; }
  isDriven(seat: number) { return this.driven[seat] ?? false; }

  act(seat: number, a: Action, now: number): boolean {
    try { this.after(act(this.game, seat, a), now); return true; } catch (e) { if (e instanceof RuleError) return false; throw e; }
  }
  /** Everything a seat needs to walk in at any moment. */
  snapshot(seat: number, now: number): Step { return { n: this.n, ev: [], v: viewFor(this.game, seat), wait: Math.max(0, this.busy - now), left: Math.max(0, this.limit - now) }; }

  tick(now: number) {
    const g = this.game; if (g.phase === 'over' || now < this.busy) return;
    const asked = g.phase === 'oath' ? alive(g).filter((i) => i !== g.oath!.by && !g.oath!.trusted.includes(i)) : [g.turn];
    const late = now >= this.limit;
    if (late && g.phase === 'oath') { this.after(closeOath(g), now); return; }
    for (const i of asked) {
      if (!this.driven[i] && !late) continue;
      if (!this.think.has(i)) this.think.set(i, now + (late ? 0 : g.phase === 'oath' ? 1200 + this.rnd() * 2600 : 700 + this.rnd() * 1300) / tempo.k);
      if (now >= this.think.get(i)!) { this.act(i, this.bots[i]!.act(viewFor(g, i)), now); return; }
    }
  }
  private after(ev: Event[], now: number) {
    const g = this.game; this.n++; this.think.clear(); for (const b of this.bots) b.watch(ev);
    // a "trust" from one of several people is not worth stopping for
    this.busy = Math.max(now, this.busy) + paceAll(ev); if (ev.length) this.limit = this.busy + (g.phase === 'oath' ? OATH_MS : TURN_MS);
    g.seats.forEach((_, i) => this.send(i, { n: this.n, ev: eventsFor(ev, i), v: viewFor(g, i), wait: this.busy - now, left: this.limit - now }));
  }
}
