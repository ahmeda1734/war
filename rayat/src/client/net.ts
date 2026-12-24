// Room connection. One path for first join, refresh and lost signal: join again with the same key and
// name the turn that is needed next. A phone that slept keeps a dead line open without knowing it, so
// silence counts as a lost signal too.
import { Client, type Room } from '@colyseus/sdk';
import { KICKED, MOVED, ROOM, SIM_VERSION, type Go, type Hello, type Lobby, type ToServer, type Turn } from '../shared/protocol.ts';
import type { Command } from '../sim/sim.ts';
import { local, session, type Store, type Stores } from './storage.ts';

export const serverUrl = (): string => {
  const env = (import.meta.env?.VITE_SERVER as string | undefined) ?? '';
  if (env) return env;
  if (location.port === '5173') return `${location.protocol}//${location.hostname}:2567`;
  return location.origin;
};
const uid = (): string => { try { return crypto.randomUUID(); } catch { return `${Math.random()}${Math.random()}`; } };
const tabKey = (s: Store): string => { let k = s.getItem('rayat.key') ?? ''; if (!k) { k = uid(); s.setItem('rayat.key', k); } return k; };
/** the last room this device had a seat in */
export function lastSeat(s: Store): { code: string; key: string; at: number } | null { try { const o = JSON.parse(s.getItem('rayat.seat') ?? 'null'); return o && typeof o.code === 'string' && typeof o.key === 'string' ? o : null; } catch { return null; } }

/** After a sleep a browser may hold connections that lead nowhere and send the next request into one of them. So a
 *  question without an answer is soon asked once more over another connection: 'omit' and 'include' never share one. */
const ask = (url: string | URL | Request, o: RequestInit = {}): Promise<Response> => new Promise((ok, no) => {
  const cuts: AbortController[] = []; let open = 0;
  const go = (credentials: RequestCredentials) => {
    const c = new AbortController(); cuts.push(c); open++;
    fetch(url, { ...o, credentials, signal: c.signal }).then((r) => { clearTimeout(t); for (const q of cuts) if (q !== c) q.abort(); ok(r); }, (e) => { if (--open === 0) { clearTimeout(t); no(e); } });
  };
  const t = setTimeout(() => go('include'), /\/joinById\//.test(String(url)) ? 1500 : 2 ** 30); go('omit');
});

export type End = 'kicked' | 'moved' | 'gone' | 'lost' | 'version';
/** how long one attempt may take: the first may have to wake the server, the later ones go to a server that runs */
const FIRST = 80_000, AGAIN = 9000;
const away = (): boolean => (typeof document !== 'undefined' && document.hidden) || (typeof navigator !== 'undefined' && navigator.onLine === false);

export class Net {
  room: Room | null = null;
  lobby: Lobby | null = null;
  code = '';
  /** This long without a word from the server and the line is dead. A living one speaks at least once a second. */
  quiet = 5000;
  /** the battle in hand: its seed and the turn needed next */
  have: () => [number, number] | undefined = () => undefined;
  onLobby: (l: Lobby) => void = () => {};
  onGo: (g: Go) => void = () => {};
  onTurn: (t: Turn) => void = () => {};
  onSay: (from: number, text: string) => void = () => {};
  onPing: (from: number, x: number, y: number) => void = () => {};
  onLink: (up: boolean) => void = () => {};
  onEnd: (why: End) => void = () => {};
  onPause: (on: boolean, by: number) => void = () => {};
  readonly page = uid();
  private closed = false;
  private coming = false;
  private silent = 0;
  private last = performance.now();
  private hurry: () => void = () => {};
  private off = new AbortController();
  private timer = setInterval(() => this.watch(), 400);
  private client: Client;
  constructor(private profile: { name: string; faction: string }, url = serverUrl(), readonly store: Stores = { local, session }) {
    this.client = new Client(url, { fetchFn: ask });
    if (typeof document === 'undefined') return;
    const o = { signal: this.off.signal }, look = () => { if (!document.hidden) this.awake(); };
    for (const e of ['visibilitychange', 'resume']) document.addEventListener(e, look, o);
    for (const e of ['pageshow', 'online', 'focus']) addEventListener(e, look, o);
  }

  private hello(): Hello {
    const key = tabKey(this.store.session), seat = lastSeat(this.store.local);
    return { ...this.profile, key, page: this.page, v: SIM_VERSION, old: seat && seat.code === this.code && seat.key !== key ? seat.key : undefined, have: this.have() };
  }
  create() { return this.enter(() => this.client.create(ROOM, this.hello())); }
  join(code: string) { this.code = code.toUpperCase(); return this.enter(() => this.client.joinById(this.code, this.hello())); }
  private async enter(open: () => Promise<Room>) {
    for (let i = 0; ; i++) {
      const r = await this.attempt(FIRST, open); if (typeof r !== 'string') { this.bind(r); return; }
      // a phone that turned to another page in the middle breaks the request; the server's own answers are final
      if (i > 1 || this.closed || !/fetch|load failed|network|timeout|closed/i.test(r)) throw new Error(r); await new Promise((ok) => setTimeout(ok, 700));
    }
  }

  /** One try: the room, or what went wrong. A room that opens after we stopped waiting is left again. */
  private attempt(ms: number, open: () => Promise<Room>, cut = false): Promise<Room | string> {
    return new Promise((ok) => {
      let over = false; const t0 = performance.now(), stop = (r: Room | string) => { if (over) return; over = true; clearTimeout(t); ok(r); };
      const t = setTimeout(() => stop('timeout'), ms); this.hurry = () => { if (this.closed || (cut && performance.now() - t0 > 2500)) stop('timeout'); };
      open().then((r) => { if (over) void r.leave(false).catch(() => {}); else stop(r); }, (e) => stop(String((e as Error)?.message ?? e)));
    });
  }
  private bind(r: Room) {
    if (this.closed) { void r.leave(true).catch(() => {}); return; }
    this.room = r; this.code = r.roomId; this.silent = 0; r.reconnection.enabled = false;
    const on = <T>(k: string, f: (m: T) => void) => r.onMessage(k, (m: T) => { if (r !== this.room) return; this.silent = 0; f(m); });
    on('hb', () => {});
    on('lobby', (l: Lobby) => { this.lobby = l; this.claim(); this.onLobby(l); });
    on('go', (g: Go) => this.onGo(g));
    on('t', (t: Turn) => this.onTurn(t));
    on('say', ([p, s]: [number, string]) => this.onSay(p, s));
    on('pg', ([p, x, y]: [number, number, number]) => this.onPing(p, x, y));
    on('pz', ([v, by]: [boolean, number]) => this.onPause(v, by));
    r.onLeave((code) => { if (this.closed || r !== this.room) return; if (code === KICKED) this.end('kicked'); else if (code === MOVED) this.end('moved'); else this.renew(); });
  }
  /** Counts silence, but only while this page is awake: hours of sleep are one step. */
  private watch() {
    const t = performance.now(), dt = t - this.last; this.last = t; if (this.closed || !this.room) return;
    this.silent += Math.min(dt, 1000); if (this.silent > this.quiet) this.renew();
  }
  /** Somebody looks at the page again, or the network is back. A living line speaks within a moment, a dead one is not waited for. */
  awake() { this.silent = Math.max(this.silent, this.quiet * 0.6); this.hurry(); }
  /** Lets go of the line, without waiting for a goodbye that may never come, and joins on a new one. */
  renew() { const r = this.room; this.room = null; void r?.leave(false).catch(() => {}); if (!this.coming && !this.closed) { this.onLink(false); void this.again(); } }
  private async again() {
    this.coming = true; let gone = 0;
    for (let i = 0; i < 60;) {
      const r = await this.attempt(AGAIN, () => this.client.joinById(this.code, this.hello()), true); if (typeof r !== 'string') { this.coming = false; this.bind(r); if (!this.closed) this.onLink(true); return; }
      if (this.closed) return;
      if (/version/i.test(r)) { this.end('version'); return; }
      gone = /not found|dispos/i.test(r) ? gone + 1 : 0; if (gone > 2) { this.end('gone'); return; }
      const out = away(); if (!out) i++; // tries nobody waits for do not count
      await new Promise<void>((ok) => { const t = setTimeout(ok, out ? 8000 : Math.min(3000, 250 + i * 350)); this.hurry = () => { clearTimeout(t); ok(); }; });
      if (this.closed) return;
    }
    this.end('lost');
  }
  private end(why: End) { this.close(); this.onEnd(why); }

  /** writes down that a seat in this room belongs to this device */
  claim() { if (this.lobby && this.lobby.you >= 0) this.store.local.setItem('rayat.seat', JSON.stringify({ code: this.code, key: tabKey(this.store.session), at: Date.now() })); }
  tell(m: ToServer) { this.room?.send('set', m); }
  cmd(c: Command) { this.room?.send('c', c); }
  hash(tick: number, h: number) { this.room?.send('h', [tick, h]); }
  over() { this.room?.send('over'); }
  say(s: string) { this.room?.send('say', s); }
  ping(x: number, y: number) { this.room?.send('pg', [x, y]); }
  close() { this.closed = true; this.off.abort(); clearInterval(this.timer); this.hurry(); const r = this.room; this.room = null; void r?.leave(true).catch(() => {}); }
}
