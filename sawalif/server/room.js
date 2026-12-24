// One room: who sits in it, what the host chose, and the rounds they play. The rules of a round are in table.js;
// this file gives them a clock, keeps what lasts longer than a round (noses, grudges, the word bag) and says
// what each phone gets to know.
import { BY_ID, FACES, NOSE_MAX } from '../public/art/faces.js';
import { BASE, newCast } from '../public/characters/index.js';
import { CHOICES, DEFAULTS, GRACE, LIMITS, timesFor } from '../public/shared/beats.js';
import { strike } from '../public/shared/hurt.js';
import { clean, same } from '../public/shared/say.js';
import { Table } from './table.js';
import { WORDS } from './words.js';

/** Something went wrong in a way the player may read about. */
export class Oops extends Error {}

const CROWN_WAITS = 25_000; // a dark phone keeps the crown for this long
const AWAY = 20_000;        // after this, its turns are short
const JOINS = 60_000;       // a phone that went dark this recently is still dealt cards

export class Room {
  /**
   * clock  { now, set, clear, speed }; speed below 1 shortens everything for tests
   * io     { room(), table(), fx(event, to), log(id) }: tell the phones that something changed
   */
  constructor({ code, clock, io, rng = Math.random }) {
    Object.assign(this, { code, clock, io, rng });
    this.people = new Map();
    this.order = [];       // the street: above six people, the seventh moves in with the first, and so on
    this.host = null;
    this.set = { ...DEFAULTS };
    this.stage = 'lobby';  // lobby | play | over
    this.table = null;
    this.names = {};       // everybody of this round, also those who left
    this.round = 0;
    this.champion = null;  // the person who starts the next round
    this.grudges = {};     // victim -> doer -> kind -> how often
    this.extra = [];       // the host's own words
    this.bag = [];
    this.chat = {};        // seat -> whispers of the two in that house
    this.timer = null;
    this.began = 0;
    this.left = null;      // what was left of this moment when the last phone went dark
    this.froze = 0;        // and when that was
    this.touched = clock.now();
  }

  /* ---------- people ---------- */

  who(id) { return this.people.get(id); }
  get list() { return this.order.map(id => this.people.get(id)); }
  get awake() { return this.list.filter(p => p.on); }
  need(id) { const p = this.people.get(id); if (!p) throw Object.assign(new Oops('طلعت[|ي] من الغرفة.'), { gone: true }); return p; }
  boss(id) { this.need(id); if (id !== this.host) throw new Oops('بس المضيف يگدر يغير هاي.'); }

  /** Two neighbours never share a face: whoever comes second gets the next free one. */
  freeFace(face, but) {
    const taken = new Set(this.list.filter(p => p.id !== but).map(p => p.face));
    if (BY_ID[face] && !taken.has(face)) return face;
    const g = BY_ID[face]?.g, free = FACES.filter(f => !taken.has(f.id));
    return (free.find(f => f.g === g) ?? free[0] ?? FACES[0]).id;
  }
  freeName(name, but) {
    const names = this.list.filter(p => p.id !== but).map(p => same(p.name));
    const base = clean(name, LIMITS.name) || 'جار بلا اسم';
    if (!names.includes(same(base))) return base;
    for (let i = 2; ; i++) if (!names.includes(same(`${base} ${i}`))) return `${base} ${i}`;
  }

  join({ id, name, face }) {
    if (this.people.size >= LIMITS.players) throw new Oops('الغرفة متروسة، ١٢ لاعب وبس.');
    const p = { id, name: this.freeName(name), face: this.freeFace(face), on: false, since: this.clock.now(), nose: 0, hurt: '' };
    this.people.set(id, p);
    this.order.push(id);
    this.host ??= id;
    this.touch();
    this.io.room();
    return p;
  }

  connect(id) {
    const p = this.need(id);
    p.on = true;
    if (this.timer === null && this.left !== null && this.stage === 'play') this.arm(this.left);
    this.io.room();
  }

  disconnect(id) {
    const p = this.people.get(id);
    if (!p) return;
    p.on = false;
    p.since = this.clock.now();
    // nobody is looking: the round holds its breath until somebody is
    if (!this.awake.length && this.timer !== null) {
      this.left = Math.max(1500, (this.ends - this.clock.now()) / (this.clock.speed ?? 1));
      this.clock.clear(this.timer);
      this.timer = null;
      this.froze = this.clock.now();
    }
    this.io.room();
    this.clock.set(() => this.passCrown(), CROWN_WAITS);
  }

  passCrown(now = false) {
    const h = this.people.get(this.host);
    if (h && (h.on || (!now && this.clock.now() - h.since < CROWN_WAITS - 500))) return;
    const next = this.awake[0] ?? (h ? null : this.list[0]);
    if (!next) return;
    this.host = next.id;
    this.io.room();
  }

  leave(id) {
    const p = this.people.get(id);
    if (!p) return;
    this.people.delete(id);
    this.order = this.order.filter(x => x !== id);
    if (this.host === id) { this.host = null; this.passCrown(true); }
    this.table?.leave(id);
    this.io.room();
  }

  kick(id, other) {
    this.boss(id);
    if (other === id || !this.people.has(other)) throw new Oops('ماكو هيچ لاعب.');
    this.io.fx({ t: 'kicked' }, other);
    this.leave(other);
  }
  crown(id, other) {
    this.boss(id);
    this.need(other);
    this.host = other;
    this.io.room();
  }

  profile(id, { name, face }) {
    const p = this.need(id);
    if (typeof name === 'string' && clean(name, LIMITS.name)) p.name = this.freeName(name, id);
    if (typeof face === 'string') p.face = this.freeFace(face, id);
    this.keepName(p);
    this.io.room();
    return { name: p.name, face: p.face };
  }
  keepName(p) { if (this.names[p.id]) this.names[p.id] = { name: p.name, face: p.face }; }

  /* ---------- what the host chooses ---------- */

  settings(id, patch) {
    this.boss(id);
    const s = { ...this.set }, m = patch && typeof patch === 'object' ? patch : {};
    if (CHOICES.turn.includes(m.turn)) s.turn = m.turn;
    if (CHOICES.doubt.includes(m.doubt)) s.doubt = m.doubt;
    for (const k of ['salfa', 'swap', 'sides']) if (typeof m[k] === 'boolean') s[k] = m[k];
    // the two sides play with the five everybody knows
    if (m.sides) s.swap = false;
    if (m.swap) s.sides = false;
    this.set = s;
    this.io.room();
  }

  /** Two people change places in the street, and with it their houses. */
  places(id, a, b) {
    this.boss(id);
    if (this.stage === 'play') throw new Oops('خلّص[|ي] الطرة أول.');
    const i = this.order.indexOf(a), j = this.order.indexOf(b);
    if (i < 0 || j < 0) throw new Oops('ماكو هيچ لاعب.');
    [this.order[i], this.order[j]] = [b, a];
    this.io.room();
  }
  mix(id) {
    this.boss(id);
    if (this.stage === 'play') throw new Oops('خلّص[|ي] الطرة أول.');
    for (let i = this.order.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [this.order[i], this.order[j]] = [this.order[j], this.order[i]]; }
    this.io.room();
  }

  addWords(id, text) {
    this.boss(id);
    const have = new Set([...WORDS, ...this.extra].map(same)), before = this.extra.length;
    for (const w of String(text ?? '').slice(0, 4000).split(/[\n،,؛;]+/)) {
      const c = clean(w, LIMITS.word);
      if (!c || have.has(same(c)) || this.extra.length >= LIMITS.words) continue;
      have.add(same(c));
      this.extra.push(c);
      // new words come soon, not after a hundred others
      this.bag.splice(Math.floor(this.rng() * Math.min(6, this.bag.length + 1)), 0, c);
    }
    this.io.room();
    return this.extra.length - before;
  }
  dropWord(id, word) {
    this.boss(id);
    this.extra = this.extra.filter(w => w !== word);
    this.bag = this.bag.filter(w => w !== word);
    this.io.room();
  }
  nextWord() {
    if (!this.bag.length) {
      this.bag = [...WORDS, ...this.extra];
      for (let i = this.bag.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; }
    }
    return this.bag.shift();
  }

  /* ---------- rounds ---------- */

  /** Up to six people live alone; above that there are six houses, and some hold two. */
  houses(ids = this.order) {
    const out = [];
    ids.forEach((p, i) => (i < LIMITS.houses ? out.push([p]) : out[i % LIMITS.houses].push(p)));
    return out;
  }

  start(id) {
    this.boss(id);
    if (this.stage === 'play') throw new Oops('الطرة ماشية.');
    const now = this.clock.now(), ids = this.order.filter(x => { const p = this.people.get(x); return p.on || now - p.since < JOINS; });
    if (ids.length < 2) throw new Oops('نحتاج لاعبين بالأقل.');
    const seats = this.houses(ids).map((people, i) => ({ id: `s${i}`, people })), sides = this.set.sides && seats.length >= LIMITS.sides;
    const winner = seats.findIndex(s => s.people.includes(this.champion));
    this.round++;
    this.stage = 'play';
    this.sent = {};
    this.chat = {};
    this.names = Object.fromEntries(ids.map(x => { const p = this.people.get(x); return [x, { name: p.name, face: p.face }]; }));
    for (const p of this.list) p.hurt = '';
    this.table = null;
    // the table calls back while it is being made, so the first moment is armed afterwards
    const table = new Table({
      seats, sides, cast: this.set.swap && !sides ? newCast(this.rng) : BASE, salfa: this.set.salfa,
      first: winner >= 0 ? winner : Math.floor(this.rng() * seats.length), times: timesFor(this.set), rng: this.rng,
      word: () => this.nextWord(), on: p => !!this.people.get(p)?.on,
      away: p => { const x = this.people.get(p); return !x || (!x.on && this.clock.now() - x.since > AWAY); },
      changed: fresh => this.table && this.moved(fresh), hear: (kind, data) => this.hear(kind, data),
    });
    this.table = table;
    this.moved(true);
    this.io.room();
  }

  /** The table came to a new moment (`fresh`), or somebody answered inside the old one. */
  moved(fresh) {
    if (fresh) {
      const P = this.table.phase;
      this.clock.clear(this.timer);
      this.timer = null;
      this.began = this.clock.now();
      this.left = null;
      if (P.name === 'over') this.finish(); else this.arm(P.ms + (P.ask ? GRACE : 0));
    }
    this.io.table();
  }
  arm(ms) {
    const now = this.clock.now(), speed = this.clock.speed ?? 1;
    // after a pause the moment goes on from where it stopped
    if (this.froze) { this.began += now - this.froze; this.froze = 0; }
    this.ends = now + ms * speed;
    this.left = null;
    if (!this.awake.length) { this.left = ms; this.froze = now; this.timer = null; return; }
    this.timer = this.clock.set(() => { this.timer = null; this.table?.late(); }, ms * speed);
  }

  hear(kind, data) {
    if (kind === 'lie') {
      const p = this.people.get(data);
      if (p && p.nose < NOSE_MAX) p.nose++;
      this.io.room();
    }
    if (kind === 'harm') {
      for (const v of data.to) {
        if (v === data.by) continue;
        const g = ((this.grudges[v] ??= {})[data.by] ??= {});
        g[data.kind] = (g[data.kind] ?? 0) + 1;
      }
      this.io.room();
    }
  }

  finish() {
    this.stage = 'over';
    const t = this.table, s = t.seat(t.winner);
    this.champion = s ? t.decider(s) : null;
    this.io.room();
  }
  /** The most of something, with everybody who shares the place; nothing when nobody did any. */
  titles() {
    const best = k => { const all = Object.entries(this.table.stats), n = Math.max(0, ...all.map(([, s]) => s[k])); return n ? { n, who: all.filter(([, s]) => s[k] === n).map(([p]) => p) } : null; };
    return { liar: best('lies'), doubter: best('doubts'), poor: best('hurt') };
  }

  lobby(id) {
    this.boss(id);
    this.stop();
    this.stage = 'lobby';
    this.table = null;
    this.io.room();
  }
  skip(id) {
    this.boss(id);
    if (this.stage !== 'play' || !this.table.phase.ask) return;
    this.table.late();
  }
  stop() { this.clock.clear(this.timer); this.timer = null; this.left = null; }
  touch() { this.touched = this.clock.now(); }

  /* ---------- during a round ---------- */

  play(id, m) {
    this.need(id);
    if (!this.table) throw new Oops('ماكو طرة هسه.');
    const why = this.table.act(id, m.t === 'rumour' && m.text !== undefined ? { t: 'rumour', text: clean(m.text, LIMITS.rumour) || undefined } : m);
    // somebody else was faster, or the time was just up: the phone says it nicely by itself
    if (why) return { late: why };
    return {};
  }

  whisper(id, text) {
    this.need(id);
    const seat = this.table?.seatOf(id), say = clean(text, LIMITS.whisper);
    if (!seat || seat.people.length < 2 || !say) return;
    const line = { p: id, text: say }, chat = (this.chat[seat.id] ??= []);
    chat.push(line);
    if (chat.length > 40) chat.shift();
    for (const p of seat.people) this.io.fx({ t: 'whisper', ...line }, p);
  }

  /** Now and then somebody ducks. */
  toss(id, { to, what }) {
    const p = this.people.get(to);
    this.need(id);
    if (!p || to === id || !['slipper', 'tomato', 'rose'].includes(what)) return;
    if (what !== 'rose' && this.rng() < 0.08) return this.io.fx({ t: 'throw', from: id, to, what, did: 'o', now: p.hurt });
    const { marks, did } = strike(p.hurt, what, p.nose, this.rng);
    p.hurt = marks;
    this.io.fx({ t: 'throw', from: id, to, what, did, now: marks });
  }

  /* ---------- what a phone gets to know ---------- */

  roomFor(id) {
    const v = {
      code: this.code, me: id, host: this.host, stage: this.stage, round: this.round, set: this.set, extra: this.extra.length,
      people: this.list.map(({ id, name, face, on, nose, hurt }) => ({ id, name, face, on, nose, hurt })),
      houses: this.houses(), grudges: this.grudges[id] ?? {},
    };
    const gone = Object.entries(this.names).filter(([x]) => !this.people.has(x));
    if (gone.length && this.stage !== 'lobby') v.gone = gone.map(([x, n]) => ({ id: x, ...n }));
    if (id === this.host) v.words = this.extra;
    return v;
  }

  /** The table for one phone. The log only goes out from where this phone's copy ends. */
  tableFor(id, whole = false) {
    if (!this.table) return null;
    const from = whole ? 0 : Math.min(this.sent[id] ?? 0, this.table.log.length), v = this.table.view(id);
    v.t = Math.round(((this.froze || this.clock.now()) - this.began) / (this.clock.speed ?? 1));
    v.log = { from, list: this.table.log.slice(from) };
    this.sent[id] = this.table.log.length;
    if (whole) { const s = this.table.seatOf(id); v.whole = true; if (s && this.chat[s.id]) v.chat = this.chat[s.id]; }
    if (this.stage === 'over') v.titles = this.titles();
    return v;
  }
}
