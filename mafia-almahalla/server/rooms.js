// Rooms and seats. A seat is a public id everybody sees plus a secret key only its phone holds;
// the key is what brings a phone back to its place, and to its card, after a refresh or a dark screen.
import { randomBytes, randomInt } from 'node:crypto';
import { latin } from '../public/js/shared/say.js';
import { defaults } from './deal.js';
import { Game, Oops, settings } from './game.js';

const EMPTY_FOR = 60 * 60_000;   // everybody closed the page, or all screens are dark during a long talk
const IDLE_FOR = 6 * 3600_000;   // left open on a table and forgotten
const MAX_ROOMS = 400;

const gone = text => Object.assign(new Oops(text), { gone: true });

export class Rooms {
  /** `send(socketId, event, data)` delivers to one phone; `drop(socketId, why)` lets a phone go. */
  constructor({ send, drop, rng }) {
    Object.assign(this, { send, drop, rng });
    this.all = new Map();
    this.sweeper = setInterval(() => this.sweep(), 60_000);
    this.sweeper.unref();
  }

  freeCode() {
    for (let i = 0; i < 5000; i++) {
      const c = String(randomInt(1000, 10000));
      if (!this.all.has(c)) return c;
    }
    throw new Oops('السيرفر متروس غرف، جرّب بعد شوية.');
  }

  find(raw) {
    const room = this.all.get(latin(typeof raw === 'string' ? raw : '').trim());
    if (!room) throw gone('ماكو غرفة بهذا الرمز.');
    return room;
  }

  /** A new room with its first seat. `set`: the settings this phone used the last time. */
  create(who, set) {
    if (this.all.size >= MAX_ROOMS) this.sweep();
    if (this.all.size >= MAX_ROOMS) throw new Oops('السيرفر متروس غرف، جرّب بعد شوية.');
    const code = this.freeCode();
    const room = { code, seats: new Map(), socks: new Map(), dirty: false, seen: Date.now() };
    room.game = new Game({ code, rng: this.rng, changed: () => this.mark(room), kicked: id => this.kicked(room, id), clock: {
      now: Date.now, clear: clearTimeout,
      set: (fn, ms) => { const t = setTimeout(() => this.guard(room, fn), ms); t.unref(); return t; },
    } });
    if (set && typeof set === 'object') room.game.set = settings(defaults(), set);
    const seat = this.sit(room, who);
    this.all.set(code, room);
    return seat;
  }

  sit(room, who) {
    const { name, face, g } = who && typeof who === 'object' ? who : {};
    const id = `p${randomBytes(4).toString('hex')}`, key = randomBytes(16).toString('hex');
    room.game.join({ id, name, face, g });
    room.seats.set(key, id);
    room.seen = Date.now();
    return { code: room.code, id, key };
  }

  join(raw, who) { return this.sit(this.find(raw), who); }

  /** What the door shows before somebody walks in: who is inside, and the seats this phone already has there. */
  peek(raw, keys) {
    const room = this.find(raw), g = room.game, show = s => ({ name: s.name, face: s.face, on: s.on });
    const mine = (Array.isArray(keys) ? keys.slice(0, 16) : []).map(k => [String(k), g.who(room.seats.get(String(k)))]).filter(([, s]) => s);
    return {
      code: room.code, playing: g.playing, night: g.phase === 'night', host: g.who(g.host)?.name ?? '',
      seats: g.list.map(show), mine: mine.map(([key, s]) => ({ key, ...show(s) })),
    };
  }

  /** Puts a phone on a seat. A seat opened twice belongs to the newest screen. */
  attach(raw, key, sock) {
    const room = this.find(raw), id = room.seats.get(String(key));
    if (!room.game.who(id)) throw gone('ما لگينا مكانك، ادخل من جديد.');
    const old = room.socks.get(id);
    room.socks.set(id, sock);
    room.seen = Date.now();
    if (old && old !== sock) this.drop(old, 'taken');
    room.game.connect(id);
    this.send(sock, 'state', room.game.view(id));
    return { room, id };
  }

  detach(room, id, sock) {
    if (room.socks.get(id) !== sock) return;
    room.socks.delete(id);
    room.seen = Date.now();
    room.game.disconnect(id);
  }

  forget(room, id) {
    for (const [key, x] of room.seats) if (x === id) room.seats.delete(key);
    room.socks.delete(id);
  }

  leave(room, id) {
    this.forget(room, id);
    room.game.leave(id);
    if (!room.game.list.some(s => !s.bot)) this.close(room);
  }

  kicked(room, id) {
    const sock = room.socks.get(id);
    this.forget(room, id);
    if (sock) this.drop(sock, 'kicked');
  }

  close(room) {
    room.game.stop();
    this.all.delete(room.code);
  }

  sweep(now = Date.now()) {
    for (const room of [...this.all.values()]) {
      const empty = !room.socks.size && now - room.seen > EMPTY_FOR, idle = now - room.game.touched > IDLE_FOR;
      if (!empty && !idle) continue;
      for (const s of room.socks.values()) this.drop(s, 'closed');
      this.close(room);
    }
  }

  stop() {
    clearInterval(this.sweeper);
    for (const room of [...this.all.values()]) this.close(room);
  }

  /** One room that throws must not take every other room down with it. */
  guard(room, fn) {
    try { fn(); } catch (e) { console.error(`room ${room.code}:`, e); }
  }

  /** Several changes in one go leave as one message. */
  mark(room) {
    if (room.dirty) return;
    room.dirty = true;
    setImmediate(() => this.tell(room));
  }

  /** Every phone gets its own view. Right after a press this goes out before the answer to it: a phone counts on that. */
  tell(room) {
    if (!room.dirty) return;
    room.dirty = false;
    this.guard(room, () => {
      for (const [id, sock] of room.socks) if (room.game.who(id)) this.send(sock, 'state', room.game.view(id));
    });
  }
}
