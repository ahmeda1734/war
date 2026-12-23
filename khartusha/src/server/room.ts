import { Room, type Client } from '@colyseus/core';
import { Host } from '../shared/host.ts';
import { CHAIRS, FACES, VERSION, cleanName, readAction, type Lobby, type LobbySeat, type Step, type ToServer } from '../shared/protocol.ts';

interface Chair extends LobbySeat { key: string; sid: string; gone: number }
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const STRANGERS = ['أبو ناجي', 'الحاج صبري', 'عبّود الأعور', 'سيد مجبل', 'خلف الأطرش', 'أبو الليل'];
const code = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');

/** One table: the chairs before the match, then the match itself. Nobody is told more than their own `Step`. */
export class TableRoom extends Room {
  override maxClients = 12;
  override autoDispose = false;
  override patchRate = null;
  override maxMessagesPerSecond = 20;
  /** how long an empty chair waits before the computer plays for it */
  static readonly AWAY = Number(process.env.AWAY_MS ?? 20_000);
  private chairs: Chair[] = [];
  private boss = '';
  private host: Host | null = null;
  private empty = Date.now();

  override onCreate() {
    this.roomId = code();
    this.onMessage('set', (c, m: ToServer) => this.set(c, m));
    this.onMessage('do', (c, m: unknown) => { const i = this.at(c), a = readAction(m); if (i >= 0 && a && this.host) this.host.act(i, a, Date.now()); });
    this.clock.setInterval(() => this.beat(), 200);
  }
  override onAuth(_c: Client, o: { v?: unknown }) { if (o?.v !== VERSION) throw new Error('version'); return true; }
  override onJoin(c: Client, o: { name?: unknown; key?: unknown }) {
    const key = typeof o?.key === 'string' && o.key ? o.key.slice(0, 64) : c.sessionId; let s = this.chairs.find((q) => q.key === key && !q.bot);
    if (s) {
      const old = this.clients.find((q) => q.sessionId === s!.sid && q !== c); s.sid = c.sessionId; s.on = true; s.gone = 0; if (old) old.leave(4002);
      this.host?.drive(this.chairs.indexOf(s), false);
    } else if (!this.host) {
      if (this.chairs.length >= CHAIRS) { const b = this.chairs.findLastIndex((q) => q.bot); if (b >= 0) this.chairs.splice(b, 1); }
      if (this.chairs.length < CHAIRS) { s = { name: cleanName(o?.name), look: this.face(0), bot: false, on: true, key, sid: c.sessionId, gone: 0 }; const b = this.chairs.findIndex((q) => q.bot); if (b < 0) this.chairs.push(s); else this.chairs.splice(b, 0, s); }
    }
    if (s && !this.boss) this.boss = key;
    this.lobby(); if (this.host && s) c.send('step', this.host.snapshot(this.chairs.indexOf(s), Date.now()));
  }
  override onDrop(c: Client) { this.gone(c); }
  override onLeave(c: Client) { this.gone(c); }

  private at(c: Client) { return this.chairs.findIndex((s) => !s.bot && s.sid === c.sessionId); }
  private face(from: number) { for (let i = 0; i < FACES; i++) { const f = (from + i) % FACES; if (!this.chairs.some((s) => s.look === f)) return f; } return from % FACES; }
  private gone(c: Client) {
    const s = this.chairs[this.at(c)]; if (!s) return; s.on = false; s.sid = ''; s.gone = Date.now();
    if (this.boss === s.key) this.boss = this.chairs.find((q) => q.on && !q.bot)?.key ?? s.key;
    this.lobby();
  }
  private lobby() {
    const seats = this.chairs.map(({ name, look, bot, on }) => ({ name, look, bot, on })); const base: Omit<Lobby, 'you'> = { code: this.roomId, seats, host: this.chairs.findIndex((s) => s.key === this.boss && !s.bot), playing: !!this.host };
    for (const c of this.clients) c.send('lobby', { ...base, you: this.at(c) });
  }
  private set(c: Client, m: ToServer) {
    const i = this.at(c), me = this.chairs[i]; if (!m || typeof m !== 'object' || !me || this.host) return; const boss = me.key === this.boss;
    if (m.m === 'name') me.name = cleanName(m.name);
    else if (m.m === 'look') { const f = this.face(me.look + 1); me.look = f; }
    else if (!boss) return;
    else if (m.m === 'bot' && this.chairs.length < CHAIRS) this.chairs.push({ name: STRANGERS.filter((n) => !this.chairs.some((s) => s.name === n))[Math.floor(Math.random() * (STRANGERS.length - 3))] ?? 'غريب', look: this.face(0), bot: true, on: true, key: '', sid: '', gone: 0 });
    else if (m.m === 'kick' && Number.isInteger(m.i) && this.chairs[m.i] && m.i !== i) { const [s] = this.chairs.splice(m.i, 1); this.clients.find((q) => q.sessionId === s!.sid)?.leave(4001); }
    else if (m.m === 'start') { this.start(); return; }
    this.lobby();
  }
  private start() {
    this.chairs = this.chairs.filter((s) => s.bot || s.on); if (this.chairs.length < 2) { this.lobby(); return; }
    const say = (seat: number, s: Step) => { const sid = this.chairs[seat]?.sid; if (sid) this.clients.find((q) => q.sessionId === sid)?.send('step', s); };
    // everybody hears who sits where before the first step
    const first: [number, Step][] = []; let open = false; this.host = new Host(this.chairs.map(({ name, bot }) => ({ name, bot })), (seat, s) => { if (open) say(seat, s); else first.push([seat, s]); }, Date.now());
    this.lobby(); open = true; for (const [seat, s] of first) say(seat, s);
  }
  private beat() {
    const now = Date.now();
    if (this.host) {
      this.chairs.forEach((s, i) => { if (!s.bot && !s.on && now - s.gone > TableRoom.AWAY && !this.host!.isDriven(i)) this.host!.drive(i, true); });
      this.host.tick(now);
      if (this.host.finished(now)) { this.host = null; this.lobby(); }
    } else { const n = this.chairs.length; this.chairs = this.chairs.filter((s) => s.bot || s.on || now - s.gone < 45_000); if (n !== this.chairs.length) { if (!this.chairs.some((s) => s.key === this.boss && !s.bot)) this.boss = this.chairs.find((s) => s.on && !s.bot)?.key ?? ''; this.lobby(); } }
    if (this.clients.length) this.empty = now; else if (now - this.empty > (this.host ? 180_000 : 90_000)) void this.disconnect();
  }
}
