// The line to the server: opens a table or sits down at one, and sits down again by itself when the line breaks.
import { Client, type Room } from '@colyseus/sdk';
import type { Action } from '../sim/rules.ts';
import { ROOM, VERSION, type Lobby, type Step, type ToServer } from '../shared/protocol.ts';

export type Why = 'full' | 'none' | 'version' | 'line' | 'kicked' | 'elsewhere';
export interface Line { lobby(l: Lobby): void; step(s: Step): void; /** true: trying again */ lost(on: boolean): void; over(why: Why): void }
const url = import.meta.env.DEV ? `http://127.0.0.1:${new URLSearchParams(location.search).get('port') ?? 2568}` : location.origin;
const fresh = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
/** The chair belongs to this key. A second page in the same browser must not take it from the first. */
async function key(): Promise<string> {
  const mine = sessionStorage.getItem('kh-key'); if (mine) return mine; let k = localStorage.getItem('kh-key') ?? '';
  const free = k && (!navigator.locks || await new Promise<boolean>((done) => { void navigator.locks.request(`kh-${k}`, { ifAvailable: true }, (l) => { done(!!l); return l ? new Promise(() => {}) : undefined; }); }));
  if (!free) { const had = !!k; k = fresh(); if (!had) { localStorage.setItem('kh-key', k); if (navigator.locks) void navigator.locks.request(`kh-${k}`, () => new Promise(() => {})); } } sessionStorage.setItem('kh-key', k); return k;
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export class Net {
  private room: Room | null = null; private readonly client = new Client(url); private gone = false; private name = ''; private code = ''; private readonly to: Line;
  constructor(to: Line) { this.to = to; }
  /** No code: a new table. Answers why it did not work, or null. */
  async open(name: string, code?: string): Promise<Why | null> {
    this.name = name; const o = { name, key: await key(), v: VERSION };
    try { this.take(code ? await this.client.joinById(code.toUpperCase(), o) : await this.client.create(ROOM, o)); return null; } catch (e) { const m = String((e as Error)?.message ?? e); return /version/.test(m) ? 'version' : /not found|no rooms|invalid|expired/i.test(m) ? 'none' : /locked|full|max/i.test(m) ? 'full' : 'line'; }
  }
  private take(r: Room) {
    this.room = r; this.code = r.roomId; r.reconnection.enabled = false; r.onMessage('lobby', (l: Lobby) => { if (r === this.room) this.to.lobby(l); }); r.onMessage('step', (s: Step) => { if (r === this.room) this.to.step(s); });
    r.onLeave((c: number) => { if (r !== this.room || this.gone) return; this.room = null; if (c === 4001) this.to.over('kicked'); else if (c === 4002) this.to.over('elsewhere'); else void this.again(); });
  }
  private async again() {
    this.to.lost(true);
    for (let i = 0; i < 40 && !this.gone; i++) { await sleep(Math.min(4000, 300 * 1.5 ** i)); if (this.gone) return; const why = await this.open(this.name, this.code); if (!why) { this.to.lost(false); return; } if (why === 'none' || why === 'version') { this.to.over(why); return; } }
    if (!this.gone) this.to.over('line');
  }
  /** Leave and come back as somebody who just walked in (used by whoever waited for a match to end). */
  async rejoin() { const r = this.room; this.room = null; await r?.leave(); const w = await this.open(this.name, this.code); if (w) this.to.over(w); }
  set(m: ToServer) { this.room?.send('set', m); }
  act(a: Action) { this.room?.send('do', a); }
  leave() { this.gone = true; void this.room?.leave(); this.room = null; }
}
