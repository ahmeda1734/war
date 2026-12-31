// Rooms: who sits where, which chapter, and the one true raft of each room. The phones only send what the finger does and draw what they are told.
import { randomBytes, randomInt } from 'node:crypto';
import { Run } from '../shared/sim.js';
import { Bot } from '../shared/bots.js';
import { CHAPTERS, HOME, chapterOf } from '../shared/chapters.js';
import { SOLO, STEP } from '../shared/tuning.js';
import { pack } from '../shared/wire.js';

export const ANIMALS = ['buffalo', 'donkey', 'sheep', 'dog', 'cat', 'jackal', 'horse'], MOST = 4;
const NAP = 2500, CROWN = 25_000, MINUTE = 60_000, FRAME = 50, SKILL = 0.85;
export class Oops extends Error { constructor(text, gone = false) { super(text); this.gone = gone; } }
const num = (x, most = 1) => (Number.isFinite(x) ? Math.max(-most, Math.min(most, x)) : 0), clean = (t) => String(t ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u206f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12);

/** in the pool the phone's own friends only play about */
class Idler { constructor(i) { this.i = i; this.wait = 1 + Math.random() * 4; this.goal = 0; } think(run, dt) { const p = run.p[this.i]; this.wait -= dt; if (p.t < 0) { if (this.wait <= 0 && run.press(this.i, run.seen(p.mid + Math.random() - 0.5))) this.goal = 0.3 + Math.random() * 1.1; } else if (p.t > this.goal) { run.release(this.i); this.wait = 2.5 + Math.random() * 5; } } }

class Room {
  constructor(house, code) { Object.assign(this, { house, code, people: [], host: null, chapter: 1, phase: 'lobby', n: 0, extra: 0, run: null, seats: [], bots: new Map(), left: 0, at: 0, shot: 0, input: Date.now(), used: Date.now(), over: 0 }); }
  who(id) { return this.people.find((p) => p.id === id) ?? null; }
  get here() { return this.people.filter((p) => p.sid); }
  state() { return { code: this.code, host: this.host, phase: this.phase, chapter: this.chapter, extra: this.extra, people: this.people.map((p) => ({ id: p.id, name: p.name, animal: p.animal, tint: p.tint, on: !!p.sid })) }; }
  tell() { this.house.cast(this.code, 'room', this.state()); }
  go(fresh) { return { n: this.n, chapter: this.phase === 'lobby' ? 0 : this.chapter, fresh, seats: this.seats, lead: this.run?.leader ?? -1, station: this.run?.saved?.n ?? 0, taken: [...(this.run?.taken ?? [])].filter((i) => i < 1000) }; }
  /** one person among friends made of code: the friends help and do not drive, as when somebody plays alone */
  lead() { const r = this.run; if (!r) return; const on = this.seats.map((s, i) => i).filter((i) => !this.bots.has(i)), one = !this.pool && on.length === 1 && this.seats.length > 1 ? on[0] : -1; if (one === r.leader) return; r.leader = one; r.p.forEach((p, i) => { p.strong = i === one ? SOLO.strong : 1; }); }

  /** same animal in the same colour twice: the newcomer gets another colour */
  dress(p, who) { if (ANIMALS.includes(who.animal)) p.animal = who.animal; if (Number.isInteger(who.tint) && who.tint >= 0 && who.tint < 8) p.tint = who.tint; if (who.name !== undefined) p.name = clean(who.name); const taken = new Set(this.people.filter((q) => q !== p && q.animal === p.animal).map((q) => q.tint)); for (let k = 0; k < 8 && taken.has(p.tint); k++) p.tint = (p.tint + 1) % 8; }
  /** does the raft still hold exactly those who are here? Who came late waits for a place, who left leaves one */
  fits() { const now = Date.now(), on = this.people.filter((p) => p.sid || now - p.off < MINUTE).slice(0, MOST), sit = this.seats.filter((s) => s.id); return on.length === sit.length && on.every((p) => sit.some((s) => s.id === p.id)) && this.seats.length === Math.min(MOST, on.length + this.extra); }
  /** a new raft for whoever is here now, one animal for every person; `from`: the station an earlier try begins again from */
  launch(chapter, fresh = true, from = null) {
    const now = Date.now(), pool = chapter === HOME, on = this.people.filter((p) => p.sid || now - p.off < MINUTE), base = ANIMALS.filter((a) => !on.some((p) => p.animal === a)), was = this.seats; this.seats = on.slice(0, MOST).map((p) => ({ id: p.id, name: p.name, animal: p.animal, tint: p.tint })); for (let k = 0; k < this.extra && this.seats.length < MOST; k++) this.seats.push({ id: null, name: '', animal: base[k % base.length] ?? 'dog', tint: 0 });
    if (from?.stats) from = { ...from, stats: this.seats.map((s, i) => from.stats[s.id ? was.findIndex((q) => q.id === s.id) : was[i]?.id ? -1 : i]) };
    this.run?.free(); this.run = new Run(this.house.R, { chapter, seats: this.seats, seed: randomInt(1, 1e6), from }); this.bots.clear(); this.seats.forEach((s, i) => { if (!s.id) this.bots.set(i, pool ? new Idler(i) : new Bot(i, { skill: SKILL })); }); this.pool = pool; this.lead(); this.left = 0; this.over = 0; this.shot = 0; this.n++; this.input = now; this.house.cast(this.code, 'go', this.go(fresh));
  }
  lobby() { this.phase = 'lobby'; this.launch(HOME); this.tell(); }
  play(chapter, fresh = true, from = null) { this.chapter = chapter; this.phase = 'play'; this.launch(chapterOf(chapter), fresh, from); this.tell(); }
  seatOf(id) { return this.seats.findIndex((s) => s.id === id); }

  step(now) {
    const dt = Math.min(0.1, (now - this.at) / 1000); this.at = now; if (!this.run || !this.here.length || now - this.input > (this.pool ? 90_000 : 150_000) || (this.over && now - this.over > 3500)) return; // nobody is looking: the river stands still and costs nothing
    for (const [i, s] of this.seats.entries()) if (s.id && !this.pool) { const p = this.who(s.id), away = !p || (!p.sid && now - p.off > NAP); if (away && !this.bots.has(i)) { this.run.cancel(i); this.bots.set(i, new Bot(i, { skill: SKILL })); this.lead(); } else if (!away && this.bots.has(i)) { this.run.cancel(i); this.run.pull(i, false); this.bots.delete(i); this.lead(); } }
    const said = []; this.left += dt; while (this.left >= STEP) { this.left -= STEP; for (const b of this.bots.values()) b.think(this.run, STEP); this.run.step(); said.push(...this.run.drain()); }
    if (!this.pool && !this.run.over && said.some((e) => e.k === 'return') && !this.fits()) return this.play(this.chapter, false, this.run.again(true)); // everybody is back at the checkpoint: the moment for another number of animals
    if (said.length) { this.house.cast(this.code, 'ev', [this.n, Math.round(this.run.time * 1000), said]); for (const e of said) { if (e.k === 'lose') { this.over = now; this.phase = 'lost'; } if (e.k === 'finish') { this.over = now; this.phase = 'end'; } } if (this.over === now) this.tell(); }
    this.shot -= dt * 1000; if (this.shot <= 0) { const calm = this.pool && now - this.input > 15_000 && !this.bots.size; this.shot = Math.max(this.shot + (calm ? 400 : FRAME), 0); this.house.cast(this.code, 's', [this.n, pack(this.run.view())], true); }
  }
  /** a row from a phone: [what, where on the ring as seen on its glass] */
  finger(id, m) {
    const i = this.seatOf(id), r = this.run; this.input = Date.now(); if (i < 0 || !r || this.bots.has(i)) return; const [k, x] = m;
    if (k === 'p') r.press(i, Number.isFinite(x) ? num(x, 7) : null); else if (k === 'a') r.aim(i, num(x, 7)); else if (k === 'r') r.release(i); else if (k === 'k') r.act(i); else if (k === 'u') r.pull(i, !!x); else if (k === 'h') r.stop(i);
  }
}

export class Rooms {
  constructor({ R, cast, sit, drop }) { Object.assign(this, { R, cast, sit, drop }); this.all = new Map(); this.loop = setInterval(() => { const now = performance.timeOrigin + performance.now(); for (const r of this.all.values()) try { r.step(now); } catch (e) { console.error(r.code, e); r.run = null; r.phase = 'lobby'; r.lobby(); } }, 1000 / 60); this.broom = setInterval(() => this.sweep(), 5000); }
  stop() { clearInterval(this.loop); clearInterval(this.broom); for (const r of this.all.values()) r.run?.free(); this.all.clear(); }
  sweep(now = Date.now()) { for (const r of this.all.values()) { const on = r.here.length; if (on) r.used = now; if ((!on && now - r.used > 30 * MINUTE) || now - r.input > 180 * MINUTE) { for (const p of r.here) this.drop(p.sid, 'old'); r.run?.free(); this.all.delete(r.code); continue; } const h = r.who(r.host); if (on && (!h || (!h.sid && now - h.off > CROWN))) { r.host = r.here[0].id; r.tell(); } } }
  get(code) { const r = this.all.get(String(code ?? '')); if (!r) throw new Oops('ماكو هيچ غرفة. تأكد من الرمز.', true); return r; }

  create(who) { if (this.all.size >= 400) throw new Oops('السيرفر مليان هسه، جرّب بعد شوية.'); let code; do code = String(randomInt(1000, 10_000)); while (this.all.has(code)); const r = new Room(this, code); this.all.set(code, r); r.at = Date.now(); return this.join(code, who); }
  join(code, who) {
    const r = this.get(code), now = Date.now(); if (r.people.length >= MOST) { const k = r.people.findIndex((p) => !p.sid && now - p.off > MINUTE); if (k < 0) throw new Oops('النجادة مليانة، أربعة وبس.'); r.people.splice(k, 1); }
    const p = { id: randomBytes(4).toString('hex'), key: randomBytes(16).toString('hex'), name: '', animal: 'donkey', tint: 0, sid: null, off: now }; r.people.push(p); r.dress(p, who); r.host ??= p.id; r.extra = Math.min(r.extra, MOST - r.people.length); return { code: r.code, id: p.id, key: p.key };
  }
  peek(code) { const r = this.get(code); return { code: r.code, n: r.people.length, full: r.people.length >= MOST }; }
  /** a socket takes its seat; the newest screen wins */
  attach(code, key, sid) {
    const r = this.get(code), p = r.people.find((q) => q.key === key); if (!p) throw new Oops('مكانك راح، ادخل من جديد.', true); if (p.sid && p.sid !== sid) this.drop(p.sid, 'taken'); const had = r.seatOf(p.id) >= 0; p.sid = sid; this.sit(sid, r.code); r.input = r.used = Date.now();
    const free = r.phase !== 'lobby' && !had ? r.seats.findIndex((s) => !s.id) : -1; if (free >= 0) { Object.assign(r.seats[free], { id: p.id, name: p.name, animal: p.animal, tint: p.tint }); r.run.cancel(free); Object.assign(r.run.p[free], { name: p.name, animal: p.animal, tint: p.tint, wait: 3, on: 0 }); r.bots.delete(free); r.extra = Math.max(0, r.extra - 1); r.lead(); this.cast(r.code, 'go', r.go(false)); } // came late: takes over from one of the phone's friends
    if (!r.run || (r.phase === 'lobby' && !had)) r.lobby(); else { this.cast(sid, 'go', { ...r.go(false), again: true }); r.tell(); } return { room: r, id: p.id };
  }
  detach(r, id, sid) { const p = r.who(id); if (!p || p.sid !== sid) return; p.sid = null; p.off = Date.now(); r.used = Date.now(); const i = r.seatOf(id); if (i >= 0 && r.run) { r.run.cancel(i); r.run.pull(i, false); } r.tell(); }
  leave(r, id) { const p = r.who(id); if (!p) return; r.people.splice(r.people.indexOf(p), 1); if (!r.people.length) { r.run?.free(); this.all.delete(r.code); return; } if (r.host === id) r.host = (r.here[0] ?? r.people[0]).id; const s = r.seats[r.seatOf(id)]; if (r.phase === 'lobby') r.lobby(); else { if (s) { r.bots.set(r.seats.indexOf(s), new Bot(r.seats.indexOf(s), { skill: SKILL })); s.id = null; r.lead(); } r.tell(); } }
}

/** what a button may ask for */
export const ACTS = {
  me(r, id, m) { const p = r.who(id); r.dress(p, m); if (r.phase === 'lobby') { const i = r.seatOf(id); if (i >= 0) { Object.assign(r.seats[i], { name: p.name, animal: p.animal, tint: p.tint }); Object.assign(r.run.p[i], { name: p.name, animal: p.animal, tint: p.tint }); } } r.tell(); return { animal: p.animal, tint: p.tint }; },
  chapter(r, id, m) { boss(r, id); if (r.phase !== 'lobby') return; r.chapter = chapterId(m.c); r.tell(); },
  extra(r, id, m) { boss(r, id); if (r.phase !== 'lobby') return; const n = Math.max(0, Math.min(MOST - r.people.length, Math.trunc(num(m.n, 9)))); if (n !== r.extra) { r.extra = n; r.lobby(); } },
  start(r, id, m) { boss(r, id); if (r.phase !== 'lobby') return; r.play(chapterId(m.c ?? r.chapter)); },
  /** after the pot was empty from the last station, otherwise from the beginning */
  retry(r) { if (r.phase === 'lobby') return; if (r.phase === 'play' && Date.now() - (r.last ?? 0) < 4000) return; const from = r.phase === 'lost' && r.run ? r.run.again() : null; r.last = Date.now(); r.play(r.chapter, false, from); },
  next(r) { if (r.phase !== 'end') return; if (r.chapter >= CHAPTERS.length) return r.lobby(); r.play(r.chapter + 1); },
  skip(r, id) { boss(r, id); if (r.phase !== 'lost' || r.chapter >= CHAPTERS.length) return; r.play(r.chapter + 1); },
  lobby(r, id) { boss(r, id); if (r.phase !== 'lobby') r.lobby(); },
};
const boss = (r, id) => { if (r.host !== id) throw new Oops('بس صاحب الغرفة يگدر.'); }, chapterId = (c) => (CHAPTERS.some((q) => q.id === c) ? c : 1);
