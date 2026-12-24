// Rooms and seats. A seat is a public id everybody sees plus a secret key only its phone holds;
// the key is what brings a phone back to its place after a refresh or a dark screen.
import { randomBytes, randomInt } from 'node:crypto';
import { code as readCode } from '../public/shared/say.js';
import { Oops, Room } from './room.js';

const EMPTY_FOR = 30 * 60_000;   // everybody closed the page
const IDLE_FOR = 3 * 3600_000;   // left open on a table and forgotten
const MAX_ROOMS = 400;

const gone = text => Object.assign(new Oops(text), { gone: true });

export class Rooms {
  /** `send(socketId, event, data)` delivers to one phone; `drop(socketId, why)` lets a phone go. */
  constructor({ send, drop, rng = Math.random, speed = 1 }) {
    Object.assign(this, { send, drop, rng, speed });
    this.all = new Map();
    this.sweeper = setInterval(() => this.sweep(), 60_000);
    this.sweeper.unref?.();
  }

  freeCode() {
    for (let i = 0; i < 5000; i++) {
      const c = String(randomInt(1000, 10000));
      if (!this.all.has(c)) return c;
    }
    throw new Oops('السيرفر متروس غرف، جرّب[|ي] بعد شوية.');
  }
  find(raw) {
    const h = this.all.get(readCode(raw));
    if (!h) throw gone('ماكو غرفة بهذا الرمز.');
    return h;
  }

  create(who, { set, words } = {}) {
    if (this.all.size >= MAX_ROOMS) this.sweep();
    if (this.all.size >= MAX_ROOMS) throw new Oops('السيرفر متروس غرف، جرّب[|ي] بعد شوية.');
    const code = this.freeCode();
    // h holds the line to the phones; the room itself knows nothing about sockets
    const h = { code, seats: new Map(), socks: new Map(), dirty: null, seen: Date.now() };
    const timers = new Set();
    const clock = {
      now: Date.now, speed: this.speed,
      // the phones of a closed room still hang up afterwards, and that must not wind the clock again
      set: (fn, ms) => { if (h.closed) return null; const t = setTimeout(() => { timers.delete(t); this.guard(h, fn); }, ms); timers.add(t); return t; },
      clear: t => { clearTimeout(t); timers.delete(t); },
    };
    h.quiet = () => timers.forEach(clearTimeout);
    h.room = new Room({ code, clock, rng: this.rng, io: { room: () => this.mark(h, 'room'), table: () => this.mark(h, 'table'), fx: (e, to) => this.fx(h, e, to) } });
    this.all.set(code, h);
    const seat = this.sit(h, who);
    // the host's settings and own words travel with the phone, so they are checked like any other input
    h.room.settings(seat.id, set);
    if (Array.isArray(words)) h.room.addWords(seat.id, words.slice(0, 100).join('\n'));
    return seat;
  }

  sit(h, who) {
    const { name, face } = who && typeof who === 'object' ? who : {};
    const id = `p${randomBytes(4).toString('hex')}`, key = randomBytes(16).toString('hex');
    h.room.join({ id, name, face });
    h.seats.set(key, id);
    return { code: h.code, id, key };
  }
  join(raw, who) { return this.sit(this.find(raw), who); }

  /** What the door shows before somebody walks in. */
  peek(raw, keys) {
    const h = this.find(raw), r = h.room;
    const held = (Array.isArray(keys) ? keys.slice(0, 8) : []).map(k => [String(k), r.who(h.seats.get(String(k)))]).filter(x => x[1]);
    // a phone that played as several people gets the seat that is empty now
    const [key, mine] = held.find(([, p]) => !p.on) ?? held[0] ?? [];
    const show = p => ({ name: p.name, face: p.face, on: p.on });
    return { code: h.code, playing: r.stage === 'play', full: r.people.size >= 12, people: r.list.map(show), seat: mine ? { ...show(mine), key } : null };
  }

  /** Puts a socket on a seat. A seat opened twice belongs to the newest screen. */
  attach(raw, key, sock) {
    const h = this.find(raw), id = h.seats.get(String(key));
    if (!h.room.who(id)) throw gone('ما لگينا مكان[ك|چ]، ادخل[|ي] من جديد.');
    const old = h.socks.get(id);
    h.socks.set(id, sock);
    h.seen = Date.now();
    if (old && old !== sock) this.drop(old, 'taken');
    h.room.connect(id);
    this.tell(h, id, 'room', h.room.roomFor(id));
    if (h.room.table) this.tell(h, id, 'table', h.room.tableFor(id, true));
    return { h, id };
  }
  detach(h, id, sock) {
    if (h.socks.get(id) !== sock) return;
    h.socks.delete(id);
    h.seen = Date.now();
    h.room.disconnect(id);
  }
  leave(h, id) {
    this.forget(h, id);
    h.socks.delete(id);
    h.room.leave(id);
    if (!h.room.people.size) this.close(h);
  }
  forget(h, id) { for (const [key, x] of h.seats) if (x === id) h.seats.delete(key); }

  close(h) {
    h.closed = true;
    h.room.stop();
    h.quiet();
    this.all.delete(h.code);
  }
  sweep() {
    const now = Date.now();
    for (const h of this.all.values()) {
      const empty = !h.socks.size && now - h.seen > EMPTY_FOR, idle = now - h.room.touched > IDLE_FOR;
      if (!empty && !idle) continue;
      for (const s of h.socks.values()) this.drop(s, 'closed');
      this.close(h);
    }
  }
  stop() {
    clearInterval(this.sweeper);
    for (const h of [...this.all.values()]) this.close(h);
  }

  /* ---------- telling the phones ---------- */

  /** A timer that throws must not take every other room down with it. */
  guard(h, fn) { try { fn(); } catch (e) { console.error(`room ${h.code}:`, e); } }

  /** Several changes in one go leave as one message. */
  mark(h, what) {
    if (h.dirty) return void h.dirty.add(what);
    h.dirty = new Set([what]);
    setImmediate(() => {
      const d = h.dirty;
      h.dirty = null;
      this.guard(h, () => {
        for (const id of h.socks.keys()) {
          if (!h.room.who(id)) continue;
          if (d.has('room')) this.tell(h, id, 'room', h.room.roomFor(id));
          if (d.has('table')) this.tell(h, id, 'table', h.room.tableFor(id));
        }
      });
    });
  }
  tell(h, id, event, data) {
    const sock = h.socks.get(id);
    if (sock) this.send(sock, event, data);
  }
  fx(h, e, to) {
    if (!to) { for (const sock of h.socks.values()) this.send(sock, 'fx', e); return; }
    if (e.t !== 'kicked') return this.tell(h, to, 'fx', e);
    const sock = h.socks.get(to);
    h.socks.delete(to);
    this.forget(h, to);
    if (sock) this.drop(sock, 'kicked');
  }
}
