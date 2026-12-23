// Room connection. One path for first join, refresh and lost signal: join again with the same key.
import { Client, type Room } from '@colyseus/sdk';
import { ROOM, SIM_VERSION, type Go, type Lobby, type ToServer, type Turn } from '../shared/protocol.ts';
import type { Command } from '../sim/sim.ts';
import { session } from './storage.ts';

export const serverUrl = (): string => {
  const env = (import.meta.env?.VITE_SERVER as string | undefined) ?? '';
  if (env) return env;
  if (location.port === '5173') return `${location.protocol}//${location.hostname}:2567`;
  return location.origin;
};
const uid = (): string => { try { return crypto.randomUUID(); } catch { return `${Math.random()}${Math.random()}`; } };
export const myKey = (): string => { let k = session.getItem('rayat.key') ?? ''; if (!k) { k = uid(); session.setItem('rayat.key', k); } return k; };

export class Net {
  room: Room | null = null;
  lobby: Lobby | null = null;
  code = '';
  onLobby: (l: Lobby) => void = () => {};
  onGo: (g: Go) => void = () => {};
  onTurn: (t: Turn) => void = () => {};
  onSay: (from: number, text: string) => void = () => {};
  onPing: (from: number, x: number, y: number) => void = () => {};
  onLink: (up: boolean) => void = () => {};
  onEnd: (why: string) => void = () => {};
  onPause: (on: boolean, by: number) => void = () => {};
  onDesync: () => void = () => {};
  rtt = 0;
  private closed = false;
  private client: Client;
  constructor(private profile: { name: string; faction: string }) { this.client = new Client(serverUrl()); }

  private opts() { return { ...this.profile, key: myKey(), v: SIM_VERSION }; }
  async create() { this.bind(await this.client.create(ROOM, this.opts())); }
  async join(code: string) { this.bind(await this.client.joinById(code.toUpperCase(), this.opts())); }

  private bind(r: Room) {
    this.room = r; this.code = r.roomId; r.reconnection.enabled = false;
    r.onMessage('lobby', (l: Lobby) => { this.lobby = l; this.onLobby(l); });
    r.onMessage('go', (g: Go) => this.onGo(g));
    r.onMessage('t', (t: Turn) => this.onTurn(t));
    r.onMessage('say', ([p, s]: [number, string]) => this.onSay(p, s));
    r.onMessage('pg', ([p, x, y]: [number, number, number]) => this.onPing(p, x, y));
    r.onMessage('pz', ([on, by]: [boolean, number]) => this.onPause(on, by));
    r.onMessage('ds', () => this.onDesync());
    r.onLeave((code) => {
      if (this.closed || r !== this.room) return;
      if (code === 4001) { this.onEnd('kicked'); return; }
      this.onLink(false); void this.again();
    });
  }
  private async again() {
    for (let i = 0; i < 40 && !this.closed; i++) {
      try { this.bind(await this.client.joinById(this.code, this.opts())); this.onLink(true); return; } catch (e) {
        if (/not found|locked|is full/i.test(String((e as Error).message))) { if (i > 2) break; }
        await new Promise((r) => setTimeout(r, Math.min(4000, 600 + i * 400)));
      }
    }
    if (!this.closed) this.onEnd('lost');
  }
  tell(m: ToServer) { this.room?.send('set', m); }
  cmd(c: Command) { this.room?.send('c', c); }
  hash(tick: number, h: number) { this.room?.send('h', [tick, h]); }
  over() { this.room?.send('over'); }
  say(s: string) { this.room?.send('say', s); }
  ping(x: number, y: number) { this.room?.send('pg', [x, y]); }
  close() { this.closed = true; void this.room?.leave(true).catch(() => {}); this.room = null; }
}
