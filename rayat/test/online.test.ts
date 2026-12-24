// The real server, the real connection code and real battles, joined by lines that can be cut or go dead.
import net from 'node:net';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { Server, matchMaker } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { ROOM } from '../src/shared/protocol.ts';
import { WarRoom } from '../src/server/room.ts';
import { Net } from '../src/client/net.ts';
import { Live } from '../src/client/live.ts';
import type { Store } from '../src/client/storage.ts';

const PORT = 21000 + (process.pid % 20000);
let server: Server;
beforeAll(async () => {
  server = new Server({ greet: false, transport: new WebSocketTransport({ pingInterval: 300, pingMaxRetries: 2 }) });
  server.define(ROOM, WarRoom); await server.listen(PORT);
});
afterAll(async () => { await server.gracefullyShutdown(false); });

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const until = async (what: string, ok: () => boolean, ms = 6000) => { const t = Date.now(); while (!ok()) { if (Date.now() - t > ms) throw new Error(`waited in vain: ${what}`); await sleep(15); } };
/** A line to the server. `dead`: nothing passes and nobody is told, like a phone that slept. `cut`: both ends are told. */
const line = () => new Promise<{ url: string; dead(): void; cut(): void; close(): void }>((ok) => {
  const all = new Set<{ a: net.Socket; b: net.Socket; dead: boolean }>();
  const s = net.createServer((a) => {
    const b = net.connect(PORT, '127.0.0.1'), L = { a, b, dead: false }; all.add(L);
    a.on('data', (d) => { if (!L.dead) b.write(d); }); b.on('data', (d) => { if (!L.dead) a.write(d); });
    const end = () => { if (!L.dead) { a.destroy(); b.destroy(); all.delete(L); } }; for (const x of [a, b]) { x.on('close', end); x.on('error', () => {}); }
  });
  const cut = () => { for (const L of all) { L.a.destroy(); L.b.destroy(); } all.clear(); };
  s.listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${(s.address() as net.AddressInfo).port}`, dead: () => { for (const L of all) L.dead = true; }, cut, close: () => { cut(); s.close(); } }));
});

const memory = (): Store => { const m = new Map<string, string>(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); }, removeItem: (k) => { m.delete(k); } }; };
/** One person at one device: his page, his line, and the frames that play the turns. */
class Person {
  net!: Net; live!: Live; line!: Awaited<ReturnType<typeof line>>; ends: string[] = []; links: boolean[] = []; backs: number[] = []; private t?: ReturnType<typeof setInterval>;
  /** the turn every battle on this page began with */
  starts: number[] = [];
  /** the fingerprint of his world at every turn he saw */
  sums = new Map<number, number>();
  /** what the browser tab and the device remember */
  tab = memory(); device = memory();
  constructor(public name: string) {}
  /** loads the page and enters; without a code he makes the room */
  async open(code?: string) {
    this.line ??= await line();
    const n = new Net({ name: this.name, faction: 'palm' }, this.line.url, { local: this.device, session: this.tab }); n.quiet = 2000; this.net = n; this.live = new Live(n);
    this.live.onMatch = (m) => { this.starts.push(m.sim.tick); this.sums.clear(); }; this.live.onBack = (k) => { this.backs.push(k); }; n.onEnd = (w) => { this.ends.push(w); }; n.onLink = (up) => { this.links.push(up); };
    if (code) await n.join(code); else await n.create();
    await until('the lobby', () => !!n.lobby);
    clearInterval(this.t); let at = performance.now(); this.t = setInterval(() => { const now = performance.now(); const m = this.live.match; m?.update(now - at); at = now; if (m) this.sums.set(m.sim.tick, m.sim.checksum()); }, 16);
    return n.code;
  }
  /** the phone throws the page away */
  gone() { clearInterval(this.t); this.line.cut(); this.net.close(); }
  close() { clearInterval(this.t); this.net?.close(); this.line?.close(); }
  get tick() { return this.live.match?.sim.tick ?? -1; }
  get me() { return this.live.match?.me; }
}
const people: Person[] = []; const person = (name: string) => { const p = new Person(name); people.push(p); return p; };
afterEach(() => { for (const p of people.splice(0)) p.close(); vi.restoreAllMocks(); });
/** the room inside the server */
type Inside = { turn: number; log: unknown[][]; started: boolean; slots: { name: string; on: boolean; gone: number; ai: number }[]; next: number; clients: unknown[]; hash(c: unknown, m: [number, number]): void };
const room = (code: string) => matchMaker.getLocalRoomById(code) as unknown as Inside;
/** a room with these people in a battle that runs; with one person a computer joins */
const battle = async (...ps: Person[]) => {
  const code = await ps[0]!.open(); for (const p of ps.slice(1)) await p.open(code); if (ps.length < 2) ps[0]!.net.tell({ m: 'bot', op: 'add' });
  await until('all seats', () => (ps[0]!.net.lobby?.seats.length ?? 0) === Math.max(2, ps.length)); ps[0]!.net.tell({ m: 'start' });
  await until('the battle', () => ps.every((p) => p.tick > 5)); return code;
};
/** from now on both see the same world at every turn */
const agree = async (a: Person, b: Person) => {
  const from = Math.max(a.tick, b.tick), both = () => [...a.sums.keys()].filter((t) => t > from && b.sums.has(t)); await until('turns both saw', () => both().length > 5);
  for (const t of both()) expect(a.sums.get(t), `turn ${t}`).toBe(b.sums.get(t));
};

describe('coming back to a battle', () => {
  it('a line that dies without a word is noticed and only the missing turns are fetched', async () => {
    const a = person('zaid'), b = person('ali'); await battle(a, b); const m = a.live.match, tick = a.tick;
    a.line.dead(); await until('noticed', () => a.links.includes(false), 5000); await until('back', () => a.links.at(-1) === true, 4000);
    expect(a.live.match).toBe(m); expect(a.starts).toEqual([0]); expect(a.backs.length).toBe(1);
    await until('goes on', () => a.tick > tick + 15); await agree(a, b); expect(a.ends).toEqual([]);
  }, 20_000);

  it('looking at the page again notices a dead line sooner', async () => {
    const a = person('zaid'), b = person('ali'); await battle(a, b); a.net.quiet = 60_000; a.line.dead(); await sleep(700); expect(a.links).toEqual([]);
    a.net.quiet = 2500; a.net.awake(); await until('noticed', () => a.links.includes(false), 1600); await until('back', () => a.links.at(-1) === true, 4000);
  }, 20_000);

  it('returning late into a long battle never gets the player thrown out', async () => {
    const a = person('zaid'), code = await battle(a), r = room(code), joins = vi.spyOn(WarRoom.prototype, 'onJoin');
    a.gone(); r.turn = 6000; r.log = [[1, [[0, { k: 'sb', l: 2 }]]]]; await a.open(code);
    await until('caught up', () => a.tick > 6010, 15_000); expect(joins).toHaveBeenCalledTimes(1); expect(a.links).toEqual([]); expect(a.starts).toEqual([0, 0]);
  }, 30_000);

  it('a page that was thrown away opens at the kept moment', async () => {
    const a = person('zaid'), b = person('ali'), code = await battle(a, b); await until('some turns', () => a.tick > 30);
    a.live.keep(); const at = a.tick; a.gone(); await sleep(400); await a.open(code); await until('a battle', () => a.starts.length === 2);
    expect(a.starts[1]).toBe(at); expect(a.me).toBe(0); await until('goes on', () => a.tick > at + 10); await agree(a, b);
  }, 20_000);

  it('a kept moment of another battle is not used', async () => {
    const a = person('zaid'), code = await battle(a); a.live.keep(); a.device.setItem('rayat.live', a.device.getItem('rayat.live')!.replace(/"seed":\d+/, '"seed":5')); a.gone(); await a.open(code); await until('a battle', () => a.starts.length === 2);
    expect(a.starts[1]).toBe(0); expect(a.me).toBe(0);
  }, 20_000);

  it('the link opened again on the same device gives the old seat back', async () => {
    const a = person('zaid'), b = person('ali'), code = await battle(a, b); a.gone(); a.tab = memory(); await a.open(code); await until('a battle', () => a.tick > 0);
    expect(a.me).toBe(0); expect(room(code).slots.map((s) => s.name)).toEqual(['zaid', 'ali']);
  }, 20_000);

  it('a second window takes the seat over and the first one is told, without a fight for it', async () => {
    const a = person('zaid'), b = person('ali'), code = await battle(a, b), two = person('zaid'); two.device = a.device; await two.open(code); await until('a battle', () => two.tick > 0);
    expect(two.me).toBe(0); await until('told', () => a.ends.length > 0); expect(a.ends).toEqual(['moved']); await sleep(1500); expect(two.links).toEqual([]);
  }, 20_000);

  it('a wrong world is thrown away and built again from all turns', async () => {
    const a = person('zaid'), b = person('ali'), code = await battle(a, b), r = room(code), warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    a.live.match!.sim.players[0]!.res[0] += 777; const at = a.tick; r.hash(r.clients[1], [5, 1]); r.hash(r.clients[0], [5, 2]);
    await until('built again', () => a.starts.length === 2); expect(warn).toHaveBeenCalledOnce(); await until('goes on', () => a.tick > at); await agree(a, b);
  }, 20_000);

  it('a room that is gone is said to be gone', async () => {
    const a = person('zaid'), code = await battle(a); (room(code) as unknown as { disconnect(): void }).disconnect(); await until('told', () => a.ends.length > 0, 8000); expect(a.ends).toEqual(['gone']);
  }, 20_000);
});

describe('while somebody is away', () => {
  it('the battle waits when nobody is there, and goes on when he is back', async () => {
    const a = person('zaid'), code = await battle(a), r = room(code); a.line.dead(); a.net.quiet = 60_000; await until('gone', () => !r.slots[0]!.on, 4000); const at = r.turn; await sleep(700); expect(r.turn).toBe(at);
    a.net.quiet = 1500; await until('back', () => r.turn > at + 5, 5000); expect(r.log.flat(2).some((c) => (c as { k?: string })?.k === 'sb')).toBe(false);
  }, 20_000);

  it('a computer holds the seat only after a while, and only while others play', async () => {
    const was = WarRoom.BOT_AFTER; WarRoom.BOT_AFTER = 2500; try {
      const a = person('zaid'), b = person('ali'), code = await battle(a, b), r = room(code), bot = () => JSON.stringify(r.log).includes('"sb"'); a.gone(); await sleep(1500); expect(bot()).toBe(false); await until('a computer', bot, 4000);
      await a.open(code); await until('his again', () => JSON.stringify(r.log).includes('{"k":"sb","l":0}')); await until('a battle', () => a.tick > 0); expect(a.me).toBe(0);
    } finally { WarRoom.BOT_AFTER = was; }
  }, 20_000);

  it('a paused battle and a quiet lobby are not taken for a dead line', async () => {
    const a = person('zaid'), b = person('ali'), code = await a.open(); await sleep(3500); expect(a.links).toEqual([]); await b.open(code); await until('both', () => a.net.lobby!.seats.length === 2); a.net.tell({ m: 'start' }); await until('the battle', () => a.tick > 3);
    a.net.tell({ m: 'pause', on: true }); await sleep(3500); expect(a.links).toEqual([]); expect(b.links).toEqual([]); a.net.tell({ m: 'pause', on: false }); const at = a.tick; await until('goes on', () => a.tick > at + 5);
  }, 20_000);

  it('whoever made the room and went to share the link finds his seat and his crown again', async () => {
    const a = person('zaid'), b = person('ali'), code = await a.open(); a.gone(); await b.open(code); await until('b leads', () => b.net.lobby!.host === b.net.lobby!.you); await a.open(code);
    await until('a leads again', () => a.net.lobby!.host === a.net.lobby!.you); expect(a.net.lobby!.seats.map((s) => s.name)).toEqual(['zaid', 'ali']);
  }, 20_000);

  it('a second window in the lobby is a second player while the first is open', async () => {
    const a = person('zaid'), code = await a.open(), two = person('zaid'); two.device = a.device; await two.open(code); await until('two seats', () => a.net.lobby!.seats.length === 2); expect(two.net.lobby!.you).toBe(1); expect(a.ends).toEqual([]);
  }, 20_000);

  it('somebody who leaves the lobby on purpose is gone at once, and a kick is said to be a kick', async () => {
    const a = person('zaid'), b = person('ali'), c = person('omar'), code = await a.open(); await b.open(code); await c.open(code); await until('three', () => a.net.lobby!.seats.length === 3);
    b.net.close(); await until('two', () => a.net.lobby!.seats.length === 2, 1500); a.net.tell({ m: 'kick', i: 1 }); await until('told', () => c.ends.length > 0); expect(c.ends).toEqual(['kicked']);
  }, 20_000);

  it('every kind of order reaches everybody, trade included', async () => {
    const a = person('zaid'), b = person('ali'), code = await battle(a, b), kinds = ['mv', 'tg', 'gt', 'bd', 'wl', 'tr', 'cx', 'rl', 'rs', 'ag', 'dc', 'st', 'dl', 'gv', 'mk', 'gg'];
    for (const k of kinds) a.net.cmd({ k } as never); a.net.cmd({ k: 'sb', l: 3 }); await until('they arrived', () => room(code).log.length > 0); await sleep(300);
    expect(room(code).log.flatMap((t) => t[1] as [number, { k: string }][]).map(([, c]) => c.k)).toEqual(kinds);
  }, 20_000);

  it('an old fingerprint does not send anybody back to the start', async () => {
    const a = person('zaid'), b = person('ali'), code = await battle(a, b), r = room(code); r.turn = 900; r.hash(r.clients[0], [100, 1]); r.hash(r.clients[1], [100, 2]); await sleep(300); expect(b.starts.length).toBe(1); expect(a.starts.length).toBe(1);
  }, 20_000);
});
