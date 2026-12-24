// The battle of a room. Turns from the server go into it. After a break only the missing ones are fetched,
// and a page that was loaded again starts from the moment this device kept, not from the first turn.
import { Match, type Save, type Wire } from './match.ts';
import type { Net } from './net.ts';
import type { Go } from '../shared/protocol.ts';

const KEY = 'rayat.live';
export interface Kept extends Save { code: string }

export class Live {
  match: Match | null = null;
  /** what the kept moment knew beside the battle itself */
  kept: Kept | null = null;
  /** another battle belongs on the screen; its missed turns wait in the inbox */
  onMatch: (m: Match) => void = () => {};
  /** the same battle goes on, with this many turns to catch up */
  onBack: (missing: number) => void = () => {};
  /** our world differed from everybody else's: it is built again */
  onRedo: () => void = () => {};
  onPause: (on: boolean) => void = () => {};
  private seat = -1;
  private old: Match | null | undefined;
  private wire: Wire;
  constructor(readonly net: Net) {
    this.wire = { online: true, send: (c) => net.cmd(c), hash: (t, h) => net.hash(t, h) };
    net.have = () => { const m = this.match ?? this.reopen(); return m ? [m.seed, m.next] : undefined; };
    net.onGo = (g) => this.go(g); net.onTurn = (t) => { if (this.match && !this.match.feed(t)) net.renew(); };
    net.onPause = (on) => { if (this.match) this.match.paused = on; this.onPause(on); };
  }
  private reopen(): Match | null {
    if (this.old !== undefined) return this.old; this.old = null;
    try { const k = JSON.parse(this.net.store.local.getItem(KEY) ?? 'null') as Kept | null; if (k && k.code === this.net.code) { this.old = Match.load(k, this.wire); if (this.old) this.kept = k; } } catch { /* damaged */ }
    return this.old;
  }
  private go(g: Go) {
    const m = this.match ?? this.old ?? null, mine = m === this.match;
    if (m && !g.redo && !(mine && g.you !== this.seat) && m.fill(g)) { m.paused = g.paused; m.speed = g.speed; if (mine) { this.onBack(m.inbox.length); return; } this.show(m, g.you); return; }
    this.match = null; this.old = null; this.kept = null;
    if (g.from > 0) { this.net.renew(); return; } // a part of the turns, and nothing here they belong to: ask for all
    const n = new Match(g.seed, g.seats, g.you, this.wire); n.fill(g); n.paused = g.paused; n.speed = g.speed; this.show(n, g.you); if (g.redo) this.onRedo();
  }
  private show(m: Match, seat: number) { this.match = m; this.old = null; this.seat = m.me = seat; this.onMatch(m); }
  /** Remembers this moment on the device, for a page that gets thrown away. */
  keep(more: Partial<Save> = {}) { const m = this.match; if (!m || m.sim.over >= 0) return; this.net.claim(); this.net.store.local.setItem(KEY, JSON.stringify({ ...m.save(), me: this.seat, ...more, code: this.net.code } satisfies Kept)); }
  /** the battle is over */
  forget() { this.net.store.local.removeItem(KEY); }
}
