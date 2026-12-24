// Rooms and seats. A seat is a public id everybody sees plus a secret key only its phone holds;
// the key is what brings a phone back to its place after a refresh or a dark screen.
import { randomBytes, randomInt } from 'node:crypto';
import { Game, Oops } from './game.js';
import { code as readCode } from './text.js';

const EMPTY_FOR = 30 * 60_000;   // everybody closed the page
const IDLE_FOR = 3 * 3600_000;   // left open on a table and forgotten
const MAX_ROOMS = 400;
export const THINGS = ['slipper', 'tomato', 'rose'];

export class Rooms {
  /** `send(socketId, event, data)` delivers to one phone; `drop(socketId, why)` lets a phone go. */
  constructor({ bank, send, drop, rng = Math.random, speed = 1 }) {
    Object.assign(this, { bank, send, drop, rng, speed });
    this.all = new Map();
    this.sweeper = setInterval(() => this.sweep(), 60_000);
    this.sweeper.unref?.();
  }

  freeCode() {
    for (let i = 0; i < 5000; i++) {
      const c = String(randomInt(1000, 10000));
      if (!this.all.has(c)) return c;
    }
    throw new Oops('السيرفر متروس غرف، جرب بعد شوية.');
  }

  find(raw) {
    const room = this.all.get(readCode(raw));
    if (!room) throw Object.assign(new Oops('ماكو غرفة بهذا الرمز.'), { gone: true });
    return room;
  }

  create(who, { set, custom, extra, seen } = {}) {
    if (this.all.size >= MAX_ROOMS) this.sweep();
    if (this.all.size >= MAX_ROOMS) throw new Oops('السيرفر متروس غرف، جرب بعد شوية.');
    const code = this.freeCode();
    const room = { code, seats: new Map(), socks: new Map(), dirty: null, seen: Date.now() };
    const clock = {
      now: Date.now, speed: this.speed,
      set: (fn, ms) => setTimeout(() => this.guard(room, fn), ms),
      clear: clearTimeout,
    };
    room.game = new Game({
      code, bank: this.bank, clock, rng: this.rng,
      io: {
        state: () => this.mark(room, 'state'),
        meta: () => this.mark(room, 'meta'),
        fx: (e, to) => this.fx(room, e, to),
        seen: (id, m) => this.tell(room, id, 'seen', m),
      },
    });
    this.all.set(code, room);
    const seat = this.sit(room, who);
    // the host's own words and last settings travel with the phone, so they check in like any other input
    const g = room.game, id = seat.id;
    const quiet = fn => { try { fn(); } catch (e) { if (!(e instanceof Oops)) throw e; } };
    const names = new Map();
    for (const c of Array.isArray(custom) ? custom.slice(0, 8) : []) {
      if (c && typeof c === 'object') quiet(() => names.set(c.id, g.addCat(id, c)));
    }
    if (extra && typeof extra === 'object') {
      for (const cat of Object.keys(extra).slice(0, 12)) quiet(() => g.addWords(id, { cat, words: extra[cat] }));
    }
    g.remember(seen);
    if (set && typeof set === 'object') {
      const cats = Array.isArray(set.cats) ? set.cats.map(c => names.get(c) ?? c) : undefined;
      quiet(() => g.settings(id, { ...set, cats }));
    }
    return seat;
  }

  sit(room, { name, face, g }) {
    const id = `p${randomBytes(4).toString('hex')}`;
    const key = randomBytes(16).toString('hex');
    room.game.join({ id, name, face, g });
    room.seats.set(key, id);
    return { code: room.code, id, key };
  }

  join(raw, who) {
    return this.sit(this.find(raw), who);
  }

  /** What the door shows before somebody walks in. */
  peek(raw, keys) {
    const room = this.find(raw), g = room.game;
    const held = (Array.isArray(keys) ? keys.slice(0, 8) : []).map(k => [String(k), g.who(room.seats.get(String(k)))]).filter(x => x[1]);
    // a phone that played as several people gets the seat that is empty now
    const [key, mine] = held.find(([, p]) => !p.on) ?? held[0] ?? [];
    const show = p => ({ name: p.name, face: p.face, on: p.on });
    return {
      code: room.code, playing: !['lobby', 'over'].includes(g.phase),
      players: g.list.map(show), seat: mine ? { ...show(mine), key } : null,
    };
  }

  /** Puts a socket on a seat. A seat opened twice belongs to the newest screen. */
  attach(raw, key, sock) {
    const room = this.find(raw);
    const id = room.seats.get(String(key));
    if (!room.game.who(id)) throw Object.assign(new Oops('ما لگينا مكانك، ادخل من جديد.'), { gone: true });
    const old = room.socks.get(id);
    room.socks.set(id, sock);
    room.seen = Date.now();
    if (old && old !== sock) this.drop(old, 'taken');
    room.game.connect(id);
    this.push(room, id);
    return { room, id };
  }

  detach(room, id, sock) {
    if (room.socks.get(id) !== sock) return;
    room.socks.delete(id);
    room.seen = Date.now();
    room.game.disconnect(id);
  }

  leave(room, id) {
    for (const [key, x] of room.seats) if (x === id) room.seats.delete(key);
    room.socks.delete(id);
    room.game.leave(id);
    if (!room.game.players.size) this.close(room);
  }

  close(room) {
    room.game.stop();
    this.all.delete(room.code);
  }

  sweep() {
    const now = Date.now();
    for (const room of this.all.values()) {
      const empty = !room.socks.size && now - room.seen > EMPTY_FOR;
      const idle = now - room.game.touched > IDLE_FOR;
      if (!empty && !idle) continue;
      for (const s of room.socks.values()) this.drop(s, 'closed');
      this.close(room);
    }
  }

  stop() {
    clearInterval(this.sweeper);
    for (const room of [...this.all.values()]) this.close(room);
  }

  /* ---------- telling the phones ---------- */

  /** A timer that throws must not take every other room down with it. */
  guard(room, fn) {
    try { fn(); } catch (e) { console.error(`room ${room.code}:`, e); }
  }

  /** Several changes in one go leave as one message. */
  mark(room, what) {
    if (room.dirty) return void room.dirty.add(what);
    room.dirty = new Set([what]);
    setImmediate(() => {
      const d = room.dirty;
      room.dirty = null;
      this.guard(room, () => {
        for (const [id, sock] of room.socks) {
          if (!room.game.who(id)) continue;
          if (d.has('meta')) this.send(sock, 'meta', room.game.metaFor(id));
          if (d.has('state') || d.has('meta')) this.send(sock, 'state', room.game.view(id));
        }
      });
    });
  }

  push(room, id) {
    this.tell(room, id, 'meta', room.game.metaFor(id));
    this.tell(room, id, 'state', room.game.view(id));
  }

  tell(room, id, event, data) {
    const sock = room.socks.get(id);
    if (sock) this.send(sock, event, data);
  }

  fx(room, e, to) {
    if (to) {
      this.tell(room, to, 'fx', e);
      if (e.t === 'kicked') {
        const sock = room.socks.get(to);
        room.socks.delete(to);
        for (const [key, x] of room.seats) if (x === to) room.seats.delete(key);
        if (sock) this.drop(sock, 'kicked');
      }
      return;
    }
    for (const sock of room.socks.values()) this.send(sock, 'fx', e);
  }

  /** The slipper. Everybody sees it fly. */
  throwAt(room, from, { to, what }) {
    if (!room.game.who(to) || to === from || !THINGS.includes(what)) return;
    this.fx(room, { t: 'throw', from, to, what });
  }
}
