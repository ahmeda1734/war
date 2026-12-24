import { CloseCode, Room, type Client } from '@colyseus/core';
import { freshPeople, FACTION_IDS, MAX_PLAYERS, type FactionId } from '../sim/data.ts';
import type { Command, Seat } from '../sim/sim.ts';
import { COLORS, KICKED, MOVED, SIM_VERSION, TURN_MS, cleanName, teamsFor, type Go, type Hello, type Lobby, type LobbySeat, type TeamMode, type ToServer, type Turn } from '../shared/protocol.ts';

/** `gone`: since when he is away, -1 once a computer holds the seat. `page`: the window he plays in. */
interface Slot extends LobbySeat { key: string; page: string; sid: string; gone: number }
const BOTS = ['شمس', 'هيثم', 'البرق', 'نورس', 'الذيب', 'عنقاء', 'سيف', 'رعد'];
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
/** every order a player may give; a new kind that is missing here does not compile */
const KINDS: Record<Exclude<Command['k'], 'sb'>, 1> = { mv: 1, tg: 1, gt: 1, bd: 1, wl: 1, tr: 1, cx: 1, rl: 1, rs: 1, ag: 1, dc: 1, st: 1, dl: 1, gv: 1, mk: 1, gg: 1 };
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const code = () => Array.from({ length: 5 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');

/**
 * Lobby plus relay. While playing it collects orders, stamps them into turns ten times a
 * second and sends the same turn to everybody. It keeps the whole list: whoever comes back says
 * which turn he needs next and gets the rest. Phones drop the line whenever another app is
 * opened, so being away for a moment costs nothing, neither in the lobby nor in a battle.
 */
export class WarRoom extends Room {
  override maxClients = 16;
  override autoDispose = false;
  override patchRate = null;
  override maxMessagesPerSecond = 150;
  /** away this long while others play, and a computer looks after the kingdom until he is back */
  static BOT_AFTER = Number(process.env.BOT_AFTER ?? 60_000);
  /** a seat in the lobby, and a room without anybody, wait this long */
  static KEPT = 600_000;
  private slots: Slot[] = [];
  private host = '';
  /** made the room: leads whenever he is here */
  private owner = '';
  private mode: TeamMode = 'ffa';
  private speed = 1;
  private started = false;
  private paused = false;
  private seed = 0;
  private seats: Seat[] = [];
  private turn = 0;
  private log: Turn[] = [];
  private pend: [number, Command][] = [];
  private count = new Map<number, number>();
  private hashes = new Map<number, Map<number, number>>();
  private redone = new Map<number, number>();
  private done = new Set<number>();
  private empty = Date.now();
  private next = 0;

  override onCreate() {
    this.roomId = code();
    this.onMessage('set', (c, m: ToServer) => this.set(c, m));
    this.onMessage('c', (c, m: Command) => this.order(c, m));
    this.onMessage('h', (c, m: [number, number]) => this.hash(c, m));
    this.onMessage('say', (c, s: string) => { const i = this.at(c); const t = typeof s === 'string' ? s.replace(/[\u0000-\u001f<>]/g, '').slice(0, 90).trim() : ''; if (i >= 0 && t) this.broadcast('say', [i, t]); });
    this.onMessage('pg', (c, m: [number, number]) => {
      const i = this.at(c); if (i < 0 || !Array.isArray(m) || !num(m[0]) || !num(m[1])) return;
      const team = this.seats[i]?.team; for (const o of this.clients) { const j = this.at(o); if (j >= 0 && this.seats[j]?.team === team) o.send('pg', [i, m[0], m[1]]); }
    });
    this.clock.setInterval(() => this.chores(), 1000);
    this.setTimestep(() => this.beat(), 20);
    this.onMessage('over', (c) => this.finished(c));
  }
  override onAuth(_c: Client, o: { v?: unknown }) { if (o?.v !== SIM_VERSION) throw new Error('version'); return true; }

  override onJoin(c: Client, o: Partial<Hello>) {
    const key = typeof o?.key === 'string' ? o.key.slice(0, 64) : c.sessionId, page = typeof o?.page === 'string' ? o.page.slice(0, 64) : c.sessionId;
    let s = this.slots.find((q) => q.key === key && !q.ai);
    // the same device in a new window shows the key it had; in the lobby that counts only once the old window is closed
    if (!s && typeof o?.old === 'string') { s = this.slots.find((q) => q.key === o.old && !q.ai && (this.started || !q.on)); if (s) { if (this.host === s.key) this.host = key; if (this.owner === s.key) this.owner = key; s.key = key; } }
    if (s) {
      const old = this.clients.find((q) => q.sessionId === s!.sid && q !== c), same = s.page === page;
      // the clock of the others who are away starts when the battle goes on
      if (!this.here()) for (const q of this.slots) if (!q.ai && q !== s && q.gone > 0) q.gone = Date.now();
      s.sid = c.sessionId; s.page = page; s.on = true;
      if (old) old.leave(same ? CloseCode.WITH_ERROR : MOVED);
      if (this.started && s.gone < 0) this.pend.push([this.slots.indexOf(s), { k: 'sb', l: 0 }]);
      s.gone = 0;
    } else if (!this.started) {
      // a full lobby makes room: first whoever is away longest, then a computer
      if (this.slots.length >= MAX_PLAYERS) { const a = this.slots.filter((q) => !q.ai && !q.on).sort((x, y) => x.gone - y.gone)[0], b = a ? this.slots.indexOf(a) : this.slots.findLastIndex((q) => q.ai > 0); if (b >= 0) this.slots.splice(b, 1); }
      if (this.slots.length < MAX_PLAYERS) {
        s = { name: cleanName(o?.name), team: 0, faction: FACTION_IDS.includes(o?.faction as FactionId) ? (o!.faction as FactionId) : 'palm', color: this.freeColor(), ai: 0, ready: false, on: true, key, page, sid: c.sessionId, gone: 0 };
        const firstBot = this.slots.findIndex((q) => q.ai > 0);
        if (firstBot < 0) this.slots.push(s); else this.slots.splice(firstBot, 0, s);
        this.teams();
      }
    }
    if (s) { this.owner ||= key; if (key === this.owner || !this.slots.some((q) => q.key === this.host && q.on)) this.host = key; }
    if (this.started) c.send('go', this.go(s ? this.slots.indexOf(s) : -1, o?.have));
    this.lobby();
  }
  override onDrop(c: Client) { this.gone(c, false); }
  override onLeave(c: Client, code?: number) { this.gone(c, code === CloseCode.CONSENTED); }
  /** `left`: he pressed the way out. Otherwise his line broke or his phone went to sleep, and he is expected back. */
  private gone(c: Client, left: boolean) {
    const i = this.at(c); if (i < 0) return;
    const s = this.slots[i]!;
    s.on = false; s.sid = ''; s.ready = false; s.gone = Date.now() - (left ? WarRoom.BOT_AFTER : 0);
    if (left && !this.started) { this.slots.splice(i, 1); this.teams(); if (this.owner === s.key) this.owner = ''; }
    if (this.host === s.key) this.host = this.slots.find((q) => q.on && !q.ai)?.key ?? (this.slots.includes(s) ? s.key : '');
    this.owner ||= this.host;
    this.lobby();
  }

  /** somebody with a seat is connected */
  private here(): boolean { return this.slots.some((s) => !s.ai && s.on); }
  private at(c: Client): number { return this.slots.findIndex((s) => s.sid === c.sessionId && !s.ai); }
  private freeColor(): number { for (let i = 0; i < COLORS.length; i++) if (!this.slots.some((s) => s.color === i)) return i; return 0; }
  private teams() { const t = teamsFor(this.mode, this.slots); this.slots.forEach((s, i) => { s.team = t[i]!; }); }
  private lobby() {
    const seats: LobbySeat[] = this.slots.map(({ name, team, faction, color, ai, ready, on }) => ({ name, team, faction, color, ai, ready, on }));
    const base: Omit<Lobby, 'you'> = { code: this.roomId, seats, host: this.slots.findIndex((s) => s.key === this.host), mode: this.mode, started: this.started, speed: this.speed };
    for (const c of this.clients) c.send('lobby', { ...base, you: this.at(c) });
  }
  private set(c: Client, m: ToServer) {
    if (!m || typeof m !== 'object') return;
    const i = this.at(c), me = this.slots[i]; if (!me) return;
    const boss = me.key === this.host;
    if (m.m === 'pause') { if (!this.started || !boss) return; this.paused = !!m.on; this.next = 0; this.broadcast('pz', [this.paused, i]); return; }
    if (this.started) return;
    if (m.m === 'me') {
      if (m.name !== undefined) me.name = cleanName(m.name);
      if (m.faction && FACTION_IDS.includes(m.faction)) me.faction = m.faction;
      if (num(m.color) && COLORS[m.color] && !this.slots.some((s) => s.color === m.color)) me.color = m.color;
      if (num(m.team) && Number.isInteger(m.team) && m.team >= 0 && m.team < MAX_PLAYERS) me.team = m.team;
      if (typeof m.ready === 'boolean') me.ready = m.ready;
    } else if (boss) {
      const b = num((m as { i?: number }).i) ? this.slots[(m as { i: number }).i] : undefined;
      if (m.m === 'mode' && ['ffa', 'teams', 'coop'].includes(m.mode)) { this.mode = m.mode; this.teams(); }
      else if (m.m === 'speed' && [1, 1.5].includes(m.speed)) this.speed = m.speed;
      else if (m.m === 'kick' && b && b !== me) { const o = this.clients.find((q) => q.sessionId === b.sid); this.slots.splice(m.i, 1); this.teams(); o?.leave(KICKED); }
      else if (m.m === 'bot') {
        if (m.op === 'add' && this.slots.length < MAX_PLAYERS) { const name = BOTS.find((n) => !this.slots.some((s) => s.name === n)) ?? 'آلي'; this.slots.push({ name, team: 0, faction: freshPeople(this.slots.map((s) => s.faction), Math.random()), color: this.freeColor(), ai: 2, ready: true, on: true, key: '', page: '', sid: '', gone: 0 }); this.teams(); }
        else if (b?.ai) {
          if (m.op === 'del') { this.slots.splice(m.i!, 1); this.teams(); }
          else if (m.op === 'lvl') b.ai = ((b.ai % 3) + 1) as 1 | 2 | 3;
          else if (m.op === 'team') b.team = (b.team + 1) % Math.max(2, this.slots.length);
          else if (m.op === 'faction') b.faction = FACTION_IDS[(FACTION_IDS.indexOf(b.faction) + 1) % FACTION_IDS.length]!;
        }
      } else if (m.m === 'start') this.begin();
    }
    this.lobby();
  }

  // ------------------------------------------------------------------ playing
  private begin() {
    // whoever just looks at another app is still in
    this.slots = this.slots.filter((s) => s.ai || s.on || Date.now() - s.gone < 120_000);
    if (this.slots.length < 2 || new Set(this.slots.map((s) => s.team)).size < 2) return;
    this.seed = 1 + Math.floor(Math.random() * 2 ** 30);
    this.seats = this.slots.map(({ name, team, faction, color, ai }) => ({ name, team, faction, color, ai }));
    this.started = true; this.done.clear(); this.hashes.clear(); this.redone.clear(); this.turn = 0; this.log = []; this.pend = []; this.next = 0;
    for (const c of this.clients) c.send('go', this.go(this.at(c)));
  }
  private go(you: number, have?: unknown): Go {
    const [seed, next] = Array.isArray(have) ? have : [], from = seed === this.seed && Number.isInteger(next) && next > 0 && next <= this.turn ? (next as number) : 0;
    return { seed: this.seed, seats: this.seats, you, turn: this.turn, from, log: this.log.filter((t) => t[0] >= from), speed: this.speed, paused: this.paused };
  }
  private beat() {
    if (!this.started || this.paused) return;
    if (!this.here()) { this.next = 0; return; } // nobody to play for: the battle waits
    const now = performance.now(), gap = TURN_MS / this.speed;
    if (!this.next) this.next = now + gap;
    if (now < this.next) return;
    this.next = Math.max(this.next + gap, now - gap * 3);
    const t: Turn = this.pend.length ? [this.turn, this.pend] : [this.turn];
    if (this.pend.length) { this.log.push(t); this.pend = []; }
    this.turn++; this.count.clear();
    this.broadcast('t', t);
  }
  /** The server cannot see who won. When most of the players present say it ended, the room opens again. */
  private finished(c: Client) {
    const i = this.at(c); if (!this.started || i < 0 || this.turn < 50) return;
    this.done.add(i); const here = this.slots.filter((s) => !s.ai && s.on).length; if (this.done.size * 2 <= here) return;
    this.started = false; this.paused = false; this.log = []; this.pend = []; this.hashes.clear(); this.done.clear();
    for (const s of this.slots) { s.ready = false; if (!s.ai && !s.on) s.gone = Date.now(); }
    this.lobby();
  }
  private order(c: Client, m: Command) {
    if (!this.started || !m || typeof m !== 'object' || !Object.hasOwn(KINDS, m.k)) return;
    const i = this.at(c); if (i < 0) return;
    const n = (this.count.get(i) ?? 0) + 1; this.count.set(i, n);
    if (n > 24) return;
    const u = (m as { u?: unknown }).u;
    if (u !== undefined && (!Array.isArray(u) || u.length > 200 || !u.every(num))) return;
    if (JSON.stringify(m).length > 2600) return;
    this.pend.push([i, m]);
  }
  private hash(c: Client, m: [number, number]) {
    const i = this.at(c); if (i < 0 || !Array.isArray(m) || !num(m[0]) || !num(m[1]) || m[0] > this.turn + 1 || m[0] < this.turn - 300) return;
    let h = this.hashes.get(m[0]); if (!h) { this.hashes.set(m[0], (h = new Map())); if (this.hashes.size > 12) this.hashes.delete(Math.min(...this.hashes.keys())); }
    h.set(i, m[1]);
    if (h.size < 2) return;
    // the majority is right; whoever differs builds his world again from the first turn, but not over and over
    const votes = new Map<number, number>(); for (const v of h.values()) votes.set(v, (votes.get(v) ?? 0) + 1);
    if (votes.size === 1) return;
    const best = [...votes].sort((a, b) => b[1] - a[1])[0]!;
    if (m[1] === best[0] || Date.now() - (this.redone.get(i) ?? 0) < 60_000) return;
    this.redone.set(i, Date.now()); console.warn(`[${this.roomId}] seat ${i} differs at turn ${m[0]}`); c.send('go', { ...this.go(i), redo: true });
  }
  private chores() {
    const now = Date.now();
    this.broadcast('hb'); // browsers take silence for a dead line
    if (this.started) { if (this.here()) this.slots.forEach((s, i) => { if (!s.ai && !s.on && s.gone > 0 && now - s.gone >= WarRoom.BOT_AFTER) { s.gone = -1; this.pend.push([i, { k: 'sb', l: 2, g: 1 }]); this.lobby(); } }); }
    else { const k = this.slots.length; this.slots = this.slots.filter((s) => s.ai || s.on || now - s.gone < WarRoom.KEPT); if (k !== this.slots.length) { this.teams(); if (!this.slots.some((s) => s.key === this.host)) this.host = this.slots.find((s) => s.on && !s.ai)?.key ?? ''; this.lobby(); } }
    if (this.clients.length) this.empty = now; else if (now - this.empty > WarRoom.KEPT) void this.disconnect();
  }
}
