// One room: who is in it, what phase it is in, and what each phone is allowed to know.
// No sockets here. Time and chance are passed in, so tests can play a whole game in a blink.
import {
  bend,
  CATS, CUSTOM_COLORS, CUSTOM_EMOJI, DEFAULTS, FREQ, HAS_OUTSIDER, LIMITS, MODES, SPECIAL, VERDICT,
  countPlan, revealPlan,
} from '../public/js/shared.js';
import { strike, wash } from '../public/js/hurt.js';
import { best, bridge, makeChain, pick, pickMode, score, shuffle, suspense, tally, weighted } from './rules.js';
import { headline } from './news.js';
import { clean, face, same } from './text.js';

/** A phone that goes dark is waited for this long before the round goes on without it. */
export const GRACE = 20_000;
const HOST_GRACE = 25_000;
const LONG_GONE = 60_000;
const THINGS = new Set(['slipper', 'tomato', 'rose']);
/** How often somebody ducks, and the slipper finds another face. */
const DUCK = 0.08;
const zero = () => ({ escaped: 0, right: 0, accused: 0, eaten: 0 });

export class Oops extends Error {}
const need = (ok, msg) => { if (!ok) throw new Oops(msg); };

export class Game {
  /**
   * io: { state(), meta(), fx(event, onlyPlayerId?), seen(hostId, map) }
   * clock: { now(), set(fn, ms), clear(handle) }
   */
  constructor({ code, bank, io, clock, rng = Math.random }) {
    Object.assign(this, { code, bank, io, clock, rng });
    this.players = new Map();
    this.host = null;
    this.set = structuredClone(DEFAULTS);
    this.custom = [];              // home-made categories: { id, name, emoji, color, words }
    this.extra = {};               // words added to built-in categories
    this.used = {};                // category -> Set of words already played
    this.phase = 'lobby';
    this.round = null;
    this.no = 0;                   // round number inside this match
    this.total = 0;                // rounds since the room opened, for the ten-round rule
    this.lastAllOut = -Infinity;
    this.lastMode = null;
    this.lastCat = null;
    this.pairs = new Set();        // who asked whom last round
    this.dares = [];
    this.lastLine = '';
    this.ends = {};                // how often a round ended this way, so the joke about it moves on
    this.timers = new Set();
    this.touched = clock.now();
  }

  /* ---------- people ---------- */

  get list() { return [...this.players.values()]; }
  get online() { return this.list.filter(p => p.on); }
  who(id) { return this.players.get(id); }

  uniqueName(raw, self) {
    const base = clean(raw, LIMITS.name) || 'مجهول';
    const taken = new Set(this.list.filter(p => p !== self).map(p => same(p.name) || p.name));
    let name = base;
    for (let i = 2; taken.has(same(name) || name); i++) {
      const tail = ` ${String(i).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d])}`;
      name = clean(base, LIMITS.name - tail.length) + tail;
    }
    return name;
  }

  join({ id, name, face: f, g }) {
    if (this.players.size >= LIMITS.players) {
      const gone = this.list.filter(p => !p.on && this.clock.now() - p.offAt > LONG_GONE).sort((a, b) => a.offAt - b.offAt)[0];
      if (gone) this.leave(gone.id);
    }
    need(this.players.size < LIMITS.players, 'الغرفة متروسة، ١٢ لاعب بالأكثر.');
    const p = {
      id, name: this.uniqueName(name), face: face(f), g: g === 'f' ? 'f' : 'm',
      score: 0, on: true, offAt: 0, since: this.clock.now(),
      hurt: '', stats: zero(), wasOut: 0, wasRole: 0,
    };
    this.players.set(id, p);
    this.host ??= id;
    this.changed();
    return p;
  }

  profile(id, { name, face: f, g }) {
    const p = this.who(id);
    need(p, 'ما لگيناك بالغرفة.');
    if (name !== undefined) p.name = this.uniqueName(name, p);
    if (f !== undefined && face(f) !== p.face) { p.face = face(f); p.hurt = ''; } // a new face has no bruises
    if (g !== undefined) p.g = g === 'f' ? 'f' : 'm';
    this.changed();
  }

  connect(id) {
    const p = this.who(id);
    if (!p) return false;
    p.on = true;
    this.passHost();
    this.changed();
    return true;
  }

  disconnect(id) {
    const p = this.who(id);
    if (!p || !p.on) return;
    p.on = false;
    p.offAt = this.clock.now();
    this.changed();
    // after the grace period the table stops waiting for this phone
    this.after(GRACE + 50, () => this.settle());
    this.after(HOST_GRACE + 50, () => this.passHost());
  }

  leave(id, why = 'left') {
    const p = this.who(id);
    if (!p) return;
    this.players.delete(id);
    if (this.host === id) this.passHost(true);
    if (!this.players.size) { this.stop(); return; }
    const r = this.round;
    if (r?.in.includes(id) && !['lobby', 'score', 'over'].includes(this.phase)) this.dropFromRound(id, p);
    this.io.fx({ t: 'toast', text: why === 'kicked' ? `\u2068${p.name}\u2069 انطرد من الغرفة` : `\u2068${p.name}\u2069 ${p.g === 'f' ? 'طلعت' : 'طلع'}` });
    this.changed();
  }

  dropFromRound(id, p) {
    const r = this.round;
    r.in = r.in.filter(x => x !== id);
    if (['count', 'reveal', 'guess', 'verdict'].includes(this.phase)) {
      // the votes are in, so the result stands; a caught outsider who runs away just guesses wrong
      if (this.phase === 'guess' && r.outsider === id) this.verdict(-1);
      return;
    }
    if (r.in.length < 2 || r.outsider === id) {
      // the round makes no sense any more: say why and deal a new one
      this.io.fx({ t: 'toast', text: r.outsider === id ? `\u2068${p.name}\u2069 چان هو البرا وشرد 😂 نعيد الجولة` : 'بقى لاعب واحد، رجعنا للغرفة' });
      if (r.in.length < 2 || this.online.length < 2) this.lobby();
      else { this.no--; this.beginRound(); }
      return;
    }
    if (r.crazy === id) r.crazy = null;
    if (r.lawyer === id) r.lawyer = null;
    r.turns = bridge(r.turns, r.turn, id);
    r.ready.delete(id);
    for (const v of r.votes) { v.delete(id); for (const [a, b] of v) if (b === id) v.delete(a); }
    r.cand = r.cand.filter(x => x !== id);
    r.modeGuess.delete(id);
    if (this.phase === 'ask' && r.turn >= r.turns.length) this.afterAsk();
    if (this.phase === 'vote' && r.votes.length === 2 && r.cand.length < 2) this.count();
    this.settle();
  }

  passHost(now = false) {
    const h = this.who(this.host);
    if (h?.on) return;
    if (h && !now && this.clock.now() - h.offAt < HOST_GRACE) return;
    const next = this.online.sort((a, b) => a.since - b.since)[0] ?? (h ? null : this.list[0]);
    if (!next || next.id === this.host) return;
    this.host = next.id;
    this.io.fx({ t: 'toast', text: `\u2068${next.name}\u2069 ${next.g === 'f' ? 'صارت المضيفة' : 'صار المضيف'} 👑` });
    this.io.meta();
    this.changed();
  }

  makeHost(by, id) {
    this.only(by);
    need(this.who(id)?.on, 'هذا اللاعب مو متصل.');
    this.host = id;
    this.io.fx({ t: 'toast', text: `\u2068${this.who(id).name}\u2069 ${this.who(id).g === 'f' ? 'صارت المضيفة' : 'صار المضيف'} 👑` });
    this.io.meta();
    this.changed();
  }

  kick(by, id) {
    this.only(by);
    need(id !== by && this.who(id), 'ما نگدر نطرد هذا.');
    this.io.fx({ t: 'kicked' }, id);
    this.leave(id, 'kicked');
  }

  only(id) { need(id === this.host, 'هذا الزر للمضيف بس.'); }

  /* ---------- time ---------- */

  after(ms, fn) {
    const h = this.clock.set(() => {
      this.timers.delete(h);
      fn();
    }, ms);
    this.timers.add(h);
    return h;
  }
  /** One clock per phase; a new phase forgets the old one. */
  phaseTimer(ms, fn) {
    this.dropPhaseTimer();
    this.tick = this.after(ms * (this.clock.speed ?? 1), () => { this.tick = null; fn(); });
  }
  dropPhaseTimer() {
    if (!this.tick) return;
    this.clock.clear(this.tick);
    this.timers.delete(this.tick);
    this.tick = null;
  }
  stop() {
    for (const h of this.timers) this.clock.clear(h);
    this.timers.clear();
    this.tick = null;
  }
  go(phase) {
    this.dropPhaseTimer();
    this.phase = phase;
    this.at = this.clock.now();
    this.changed();
  }
  changed() {
    this.touched = this.clock.now();
    this.io.state();
  }

  /** People this phase still waits for. Someone offline longer than the grace is not waited for. */
  missing(done) {
    const now = this.clock.now();
    return this.round.in.filter(id => {
      const p = this.who(id);
      return p && !done.has(id) && (p.on || now - p.offAt < GRACE);
    });
  }

  /** Moves on if nobody is left to wait for. Called after every action and every disconnect. */
  settle() {
    if (!this.online.length || !this.round) return false;
    if (this.phase === 'card' && !this.missing(this.round.ready).length) {
      this.go('ask');
      return true;
    }
    if (this.phase === 'vote' && !this.closing && !this.missing(this.votesNow).length) {
      this.closing = true;
      this.phaseTimer(700, () => this.count());
    }
    return false;
  }

  /* ---------- settings and home-made words ---------- */

  settings(by, patch) {
    this.only(by);
    need(patch && typeof patch === 'object', 'ما فهمت الإعداد.');
    const s = this.set, ids = new Set(this.cats().map(c => c.id));
    if (Array.isArray(patch.cats)) {
      const cats = [...new Set(patch.cats)].filter(id => ids.has(id) && this.words(id).length >= (this.isCustom(id) ? LIMITS.customMin : 1));
      need(cats.length, 'خلي فئة وحدة بالأقل.');
      s.cats = cats;
    }
    if (Array.isArray(patch.modes)) s.modes = SPECIAL.filter(m => patch.modes.includes(m));
    if (Object.hasOwn(FREQ, patch.freq ?? '')) s.freq = patch.freq;
    if (LIMITS.laps.includes(patch.laps)) s.laps = patch.laps;
    if (LIMITS.free.includes(patch.free)) s.free = patch.free;
    if (LIMITS.target.includes(patch.target)) s.target = patch.target;
    if (typeof patch.hints === 'boolean') s.hints = patch.hints;
    if (typeof patch.dares === 'boolean') s.dares = patch.dares;
    this.touched = this.clock.now();
    this.io.meta();
  }

  isCustom(id) { return this.custom.some(c => c.id === id); }
  words(id) {
    const own = this.custom.find(c => c.id === id);
    return own ? own.words : [...(this.bank.words[id] ?? []), ...(this.extra[id] ?? [])];
  }
  cats() {
    return [
      ...CATS.map(c => ({ ...c, n: this.words(c.id).length })),
      ...this.custom.map(({ words, ...c }) => ({ ...c, n: words.length, custom: true })),
    ];
  }

  /** Accepts an array or a pasted text with commas or new lines; skips what is already there. */
  cleanWords(raw, have) {
    const seen = new Set(have.map(same));
    const parts = (Array.isArray(raw) ? raw : String(raw ?? '').slice(0, 6000).split(/[\n،,؛;]+/)).slice(0, 400);
    const out = [];
    for (const x of parts) {
      const w = clean(x, LIMITS.word);
      if (!w || !same(w) || seen.has(same(w))) continue;
      seen.add(same(w));
      out.push(w);
    }
    return out;
  }

  addCat(by, { name, emoji, color, words }) {
    this.only(by);
    need(this.custom.length < LIMITS.customCats, 'وصلت الحد، ٨ فئات من عندك بالأكثر.');
    const title = clean(name, LIMITS.catName);
    need(title, 'اكتب اسم الفئة.');
    need(!this.cats().some(c => same(c.name) === same(title)), 'اكو فئة بنفس الاسم.');
    const list = this.cleanWords(words, []).slice(0, LIMITS.customWords);
    need(list.length >= LIMITS.customMin, 'الفئة تحتاج ٦ كلمات بالأقل، حتى يصير الحزر.');
    let n = 1;
    while (this.isCustom(`u${n}`)) n++;
    const cat = {
      id: `u${n}`, name: title,
      emoji: CUSTOM_EMOJI.includes(emoji) ? emoji : CUSTOM_EMOJI[0],
      color: CUSTOM_COLORS.includes(color) ? color : CUSTOM_COLORS[(n - 1) % CUSTOM_COLORS.length],
      words: list,
    };
    this.custom.push(cat);
    this.set.cats.push(cat.id);
    this.io.meta();
    return cat.id;
  }

  addWords(by, { cat, words }) {
    this.only(by);
    need(this.cats().some(c => c.id === cat), 'ما لگيت الفئة.');
    const own = this.custom.find(c => c.id === cat);
    const list = own ? own.words : (this.extra[cat] ??= []);
    const add = this.cleanWords(words, this.words(cat)).slice(0, Math.max(0, LIMITS.customWords - list.length));
    need(add.length, 'ماكو كلمة جديدة، يمكن موجودات من گبل.');
    list.push(...add);
    this.io.meta();
    return add.length;
  }

  dropWord(by, { cat, word }) {
    this.only(by);
    const own = this.custom.find(c => c.id === cat);
    const list = own ? own.words : this.extra[cat];
    const i = list?.indexOf(word) ?? -1;
    need(i >= 0, 'ما لگيت الكلمة.');
    need(!own || own.words.length > LIMITS.customMin, 'الفئة لازم تبقى بيها ٦ كلمات بالأقل.');
    list.splice(i, 1);
    this.io.meta();
  }

  dropCat(by, { cat }) {
    this.only(by);
    need(this.isCustom(cat), 'ما نگدر نمسح هاي الفئة.');
    const cats = this.set.cats.filter(c => c !== cat);
    need(cats.length, 'شغّل فئة ثانية گبل ما تمسح هاي.');
    this.set.cats = cats;
    this.custom = this.custom.filter(c => c.id !== cat);
    delete this.used[cat];
    this.io.meta();
  }

  /** Words this host already played on other days, so an old word does not come back early. */
  remember(seen) {
    if (!seen || typeof seen !== 'object') return;
    for (const c of CATS) {
      const list = seen[c.id];
      if (!Array.isArray(list)) continue;
      const known = new Set(this.words(c.id));
      this.used[c.id] = new Set(list.slice(0, 400).filter(w => known.has(w)));
    }
  }

  /* ---------- a round ---------- */

  start(by) {
    this.only(by);
    need(['lobby', 'over'].includes(this.phase), 'اللعبة ماشية أصلاً.');
    need(this.online.length >= 2, 'نحتاج لاعبين بالأقل. دز الرابط لربعك.');
    for (const p of this.list) {
      p.score = 0;
      p.stats = zero();
    }
    this.no = 0;
    this.beginRound();
  }

  /** Words of a category not played yet; when it runs dry it starts over. */
  fresh(cat) {
    const all = this.words(cat);
    const used = (this.used[cat] ??= new Set());
    let left = all.filter(w => !used.has(w));
    if (!left.length) {
      const last = [...used].slice(-Math.min(5, all.length - 1));
      used.clear();
      last.forEach(w => used.add(w));
      left = all.filter(w => !used.has(w));
    }
    return left;
  }

  beginRound() {
    const now = this.clock.now();
    const ids = this.list.filter(p => p.on || now - p.offAt < LONG_GONE).map(p => p.id);
    if (ids.length < 2) return this.lobby();
    this.no++;
    this.total++;
    for (const p of this.list) p.hurt = wash(p.hurt);

    const open = this.set.cats.filter(id => this.words(id).length);
    const catId = pick(open.length > 1 ? open.filter(c => c !== this.lastCat) : open, this.rng);
    this.lastCat = catId;
    const mode = pickMode({
      enabled: this.set.modes, freq: this.set.freq, players: ids.length, catSize: this.words(catId).length,
      round: this.total, lastAllOut: this.lastAllOut, last: this.lastMode,
    }, this.rng);
    if (mode === 'allout') this.lastAllOut = this.total;
    if (mode !== 'normal') this.lastMode = mode;

    const r = this.round = {
      cat: this.cats().find(c => c.id === catId), mode, in: ids,
      cast: ids.map(id => { const { name, face: f, g } = this.who(id); return { id, name, face: f, g }; }),
      modes: this.set.modes.filter(m => ids.length >= MODES[m].min),
      word: null, words: null, outsider: null, crazy: null, lawyer: null,
      ready: new Set(), turns: [], turn: 0, hints: null, asked: new Set(),
      votes: [], cand: [], cand2: null, modeGuess: new Map(),
      accused: null, options: null, hover: null, guessedWord: false,
    };

    const left = shuffle(this.fresh(catId), this.rng);
    if (mode === 'each') {
      const more = shuffle(this.words(catId).filter(w => !left.includes(w)), this.rng);
      const deal = [...left, ...more].slice(0, ids.length);
      r.words = new Map(ids.map((id, i) => [id, deal[i]]));
    } else r.word = left[0];

    if (HAS_OUTSIDER.has(mode)) {
      // a little fairer than a plain draw: whoever was out recently is less likely, never impossible
      const since = (id, k) => Math.min(6, this.total - (this.who(id)[k] || this.total - 3));
      r.outsider = weighted(ids, id => 0.55 + since(id, 'wasOut') * 0.2, this.rng);
      this.who(r.outsider).wasOut = this.total;
      if (mode !== 'normal') {
        r[mode] = weighted(ids.filter(id => id !== r.outsider), id => 0.55 + since(id, 'wasRole') * 0.2, this.rng);
        this.who(r[mode]).wasRole = this.total;
      }
    }

    const avoid = new Set(this.pairs), now2 = new Set();
    for (let lap = 1; lap <= this.set.laps; lap++) {
      for (const [a, b] of makeChain(ids, avoid, this.rng)) {
        r.turns.push({ a, b, lap });
        now2.add(`${a}>${b}`);
      }
      now2.forEach(x => avoid.add(x));
    }
    this.pairs = now2;
    this.hintFor(0);
    this.closing = false;
    this.go('card');
  }

  ready(id) {
    need(this.phase === 'card' && this.round.in.includes(id), 'فاتت هاي.');
    this.round.ready.add(id);
    if (!this.settle()) this.changed();
  }

  /** Two ready questions for the asker: one that helps and one that is only for laughs. */
  hintFor(i) {
    const r = this.round;
    r.hints = null;
    if (!this.set.hints || !r.turns[i]) return;
    const bank = this.bank.questions[r.cat.id], any = this.bank.questions.general;
    const draw = kind => {
      const all = [...(bank?.[kind] ?? []), ...(bank ? any[kind].slice(0, 6) : any[kind])];
      const left = all.filter(q => !r.asked.has(q));
      const q = pick(left.length ? left : all, this.rng);
      r.asked.add(q);
      return q;
    };
    r.hints = [draw('useful'), draw('silly')];
  }

  reroll(id, i) {
    const r = this.round;
    need(this.phase === 'ask' && i === r.turn && r.turns[r.turn].a === id && r.hints, 'مو دورك هسه.');
    this.hintFor(r.turn);
    this.changed();
  }

  /** `i` is the turn the phone was showing: a double tap cannot skip two people. */
  next(id, i) {
    const r = this.round;
    need(this.phase === 'ask', 'فاتت هاي.');
    if (i !== r.turn) return;
    const { a } = r.turns[r.turn];
    need(id === a || id === this.host || (!this.who(a)?.on && r.in.includes(id)), 'اللي يسأل هو يدوس التالي.');
    r.turn++;
    if (r.turn >= r.turns.length) return this.afterAsk();
    this.hintFor(r.turn);
    this.at = this.clock.now();
    this.changed();
  }

  afterAsk() {
    if (!this.set.free) return this.openVote();
    this.go('free');
    this.round.ends = this.clock.now() + this.set.free * 1000;
    this.phaseTimer(this.set.free * 1000, () => this.openVote());
    this.changed();
  }

  openVote(cand = null) {
    const r = this.round;
    r.votes.push(new Map());
    r.cand = cand ?? [...r.in];
    if (cand) r.cand2 = cand;
    this.closing = false;
    this.go('vote');
  }
  get votesNow() { return this.round.votes.at(-1); }

  vote(id, { to, mode }) {
    const r = this.round;
    need(this.phase === 'vote' && r.in.includes(id), 'التصويت سد.');
    need(!this.votesNow.has(id), 'صوتك واصل.');
    need(to !== id, 'ما تگدر تصوت على نفسك.');
    need(r.cand.includes(to), 'اختار واحد من الموجودين.');
    this.votesNow.set(id, to);
    if (r.votes.length === 1 && r.modes.includes(mode) && id !== r.crazy && id !== r.lawyer) r.modeGuess.set(id, mode);
    this.settle();
    this.changed();
  }

  count() {
    const r = this.round, v = this.votesNow;
    const { top } = tally(v);
    r.ballots = suspense(v, this.rng);
    // two people can only vote for each other: a coin decides, so a trial game shows every ending
    r.lots = r.in.length === 2 && top.length === 2;
    r.tied = top.length > 1 && !r.lots ? top : null;
    r.accused = r.lots ? pick(top, this.rng) : top.length === 1 ? top[0] : null;
    this.go('count');
    this.phaseTimer(countPlan(r.ballots.length).end + (r.tied && r.votes.length === 1 ? 900 : 0), () => {
      if (r.tied && r.votes.length === 1) this.openVote(r.tied);
      else this.reveal();
    });
  }

  get caught() { return !!this.round.outsider && this.round.accused === this.round.outsider; }

  reveal() {
    const r = this.round, way = !HAS_OUTSIDER.has(r.mode) ? r.mode : this.caught ? 'caught' : 'fooled';
    r.nth = this.ends[way] ?? 0;
    this.ends[way] = r.nth + 1;
    this.go('reveal');
    this.phaseTimer(revealPlan({ accused: r.accused, caught: this.caught, mode: r.mode }).end, () => {
      if (this.caught) this.openGuess(); else this.finish();
    });
  }

  openGuess() {
    const r = this.round;
    if (!this.who(r.outsider)) return this.finish();
    const used = this.used[r.cat.id] ?? new Set();
    const others = this.words(r.cat.id).filter(w => w !== r.word);
    // words played before are poor decoys: the player would cross them out at once
    const decoys = [...shuffle(others.filter(w => !used.has(w)), this.rng), ...shuffle(others.filter(w => used.has(w)), this.rng)];
    r.options = shuffle([r.word, ...decoys.slice(0, LIMITS.options - 1)], this.rng);
    r.hover = null;
    this.go('guess');
  }

  hover(id, i) {
    const r = this.round;
    if (this.phase !== 'guess' || id !== r.outsider || !r.options[i]) return;
    r.hover = i;
    this.changed();
  }

  guess(id, i) {
    const r = this.round;
    need(this.phase === 'guess' && id === r.outsider, 'مو إنت اللي يحزر.');
    need(r.options[i] !== undefined, 'اختار كلمة.');
    this.verdict(i);
  }

  verdict(i) {
    const r = this.round;
    r.pick = i;
    r.guessedWord = r.options[i] === r.word;
    this.go('verdict');
    this.phaseTimer(VERDICT.end, () => this.finish());
  }

  finish() {
    const r = this.round;
    const { pts, right } = score({
      mode: r.mode, players: r.in, outsider: r.outsider, crazy: r.crazy, lawyer: r.lawyer, votes: r.votes,
      candidates2: r.cand2, accused: r.accused, guessedWord: r.guessedWord, modeGuess: r.modeGuess,
    });
    r.points = pts;
    r.before = new Map(r.in.map(id => [id, this.who(id)?.score ?? 0]));
    for (const [id, list] of pts) {
      const p = this.who(id);
      if (p) p.score += list.reduce((s, x) => s + x.n, 0);
    }
    // for the titles at the end
    for (const id of right) if (this.who(id)) this.who(id).stats.right++;
    if (r.outsider && !this.caught && this.who(r.outsider)) this.who(r.outsider).stats.escaped++;
    if (r.mode !== 'allout') {
      for (const to of r.votes[0]?.values() ?? []) {
        const p = this.who(to);
        if (p && ![r.outsider, r.crazy, r.lawyer].includes(to)) p.stats.accused++;
      }
    }
    // words are spent only now: telling the host's phone earlier would give the word away
    const used = (this.used[r.cat.id] ??= new Set());
    for (const w of r.words ? r.words.values() : [r.word]) used.add(w);
    if (!r.cat.custom) this.io.seen(this.host, { cat: r.cat.id, words: [...used] });

    const info = { ...r, players: r.in };
    const h = headline(info, id => this.who(id), this.rng, this.lastLine);
    this.lastLine = h.line;
    r.news = h.text;
    r.dare = this.set.dares ? this.drawDare() : null;
    r.final = Math.max(...this.list.map(p => p.score)) >= this.set.target;
    this.go('score');
  }

  /** The dare goes to the caught outsider who also guessed wrong; otherwise to one of the lowest earners. */
  drawDare() {
    const r = this.round;
    const here = r.in.filter(id => this.who(id));
    if (!here.length) return null;
    const sum = id => r.points.get(id).reduce((s, x) => s + x.n, 0);
    const low = Math.min(...here.map(sum));
    const to = this.caught && !r.guessedWord ? r.outsider : pick(here.filter(id => sum(id) === low), this.rng);
    return { to, text: this.dareFor(to) };
  }
  dareFor(id) {
    if (!this.dares.length) this.dares = shuffle(this.bank.dares, this.rng);
    return bend(this.dares.pop(), this.who(id)?.g);
  }

  otherDare(by) {
    this.only(by);
    need(this.phase === 'score' && this.round.dare, 'ماكو حكم هسه.');
    this.round.dare.text = this.dareFor(this.round.dare.to);
    this.changed();
  }

  nextRound(by) {
    this.only(by);
    need(this.phase === 'score', 'مو وكتها.');
    if (this.round.final) return this.over();
    need(this.online.length >= 2, 'ماكو لاعبين كافي، انتظر الربع يرجعون.');
    this.beginRound();
  }

  over() {
    const all = this.list;
    const max = Math.max(...all.map(p => p.score));
    this.ending = {
      winners: all.filter(p => p.score === max).map(p => p.id),
      titles: {
        fox: best(all, p => p.stats.escaped),
        detective: best(all, p => p.stats.right),
        victim: best(all, p => p.stats.accused),
        target: best(all, p => p.stats.eaten),
      },
      rounds: this.no,
    };
    this.go('over');
  }

  /** Friends have to go home: finish the match on the scores so far. */
  end(by) {
    this.only(by);
    need(this.phase !== 'lobby', 'اللعبة ما بدت بعد.');
    if (this.phase === 'over') return;
    if (!this.round?.points && this.no <= 1) return this.lobby();
    this.over();
  }

  again(by) {
    this.only(by);
    need(this.phase === 'over', 'مو وكتها.');
    this.start(by);
  }

  lobby(by) {
    if (by) this.only(by);
    this.round = null;
    this.closing = false;
    this.go('lobby');
  }

  /** The host's way out whenever somebody fell asleep. */
  skip(by) {
    this.only(by);
    const r = this.round;
    if (this.phase === 'card') return this.go('ask');
    if (this.phase === 'ask') return this.next(by, r.turn);
    if (this.phase === 'free') return this.openVote();
    if (this.phase === 'vote') return this.count();
    if (this.phase === 'guess') return this.verdict(-1);
  }

  /** Who the table is waiting for right now; only they can be shaken. */
  waited() {
    const r = this.round;
    if (this.phase === 'card') return r.in.filter(id => !r.ready.has(id));
    if (this.phase === 'ask') return [r.turns[r.turn].a];
    if (this.phase === 'vote') return r.in.filter(id => !this.votesNow.has(id));
    if (this.phase === 'guess') return [r.outsider];
    if (['score', 'lobby', 'over'].includes(this.phase)) return [this.host];
    return [];
  }

  /* ---------- the slipper ---------- */

  /**
   * One throw. The marks it leaves are kept here, so every phone draws the same face, also one that was
   * reloaded; the throw itself carries them along, because a full state per slipper would be a flood.
   */
  toss(from, { to, what } = {}) {
    if (!this.who(from) || !this.who(to) || to === from || !THINGS.has(what)) return;
    const land = (id, more) => {
      const p = this.who(id), { marks, did } = strike(p.face, p.hurt, what, this.rng);
      p.hurt = marks;
      if (what === 'slipper') p.stats.eaten++;
      this.io.fx({ t: 'throw', from, to: id, what, did, now: marks, ...more });
    };
    const near = what === 'rose' || this.rng() >= DUCK ? [] : this.online.filter(p => p.id !== from && p.id !== to);
    if (!near.length) return land(to);
    this.io.fx({ t: 'throw', from, to, what, did: 'o', now: this.who(to).hurt });
    land(pick(near, this.rng).id, { from: to, by: from });
  }

  /* ---------- what one phone may know ---------- */

  view(id) {
    const r = this.round, now = this.clock.now(), ph = this.phase;
    const me = r?.in.includes(id);
    const v = {
      code: this.code, phase: ph, me: id, host: this.host, t: now - (this.at ?? now),
      players: this.list.map(p => ({
        id: p.id, name: p.name, face: p.face, g: p.g, score: p.score, on: p.on, ...(p.hurt ? { hurt: p.hurt } : {}),
        ...(r && !r.in.includes(p.id) ? { wait: true } : {}),
      })),
    };
    if (!r) return v;
    v.no = this.no;
    v.deal = this.total; // counts on through «وحدة بعد», so the jokes do not start over
    if (ph === 'over') return { ...v, over: this.ending };
    v.cat = { name: r.cat.name, emoji: r.cat.emoji, color: r.cat.color, adult: r.cat.adult };
    v.in = r.in;
    // people who left mid-round still have a name and a face in its story
    const gone = r.cast.filter(p => !this.players.has(p.id));
    if (gone.length) v.gone = gone;

    if (me && ['card', 'ask', 'free', 'vote'].includes(ph)) v.card = this.cardFor(id);
    if (ph === 'card') v.ready = [...r.ready];
    if (ph === 'ask') {
      const t = r.turns[r.turn];
      v.turn = { i: r.turn, n: r.turns.length, a: t.a, b: t.b, lap: t.lap };
      if (t.a === id && r.hints) v.hints = r.hints;
    }
    if (ph === 'free') v.left = Math.max(0, r.ends - now);
    if (ph === 'vote') {
      v.vote = {
        no: r.votes.length, cand: r.cand, done: [...this.votesNow.keys()],
        mine: this.votesNow.get(id) ?? null,
        // the lunatic and the lawyer see the same boxes as everybody, so a neighbour learns nothing;
        // `mute` is only read by their own phone
        modes: r.votes.length === 1 ? r.modes : [],
        mute: id === r.crazy || id === r.lawyer,
      };
    }
    if (ph === 'count') {
      v.count = { no: r.votes.length, ballots: r.ballots, tied: r.tied, accused: r.accused, lots: r.lots };
    }
    if (['reveal', 'guess', 'verdict', 'score'].includes(ph)) {
      v.result = {
        mode: r.mode, accused: r.accused, caught: this.caught, tied: !!r.tied,
        outsider: r.outsider, crazy: r.crazy, lawyer: r.lawyer, nth: r.nth,
      };
    }
    if (ph === 'guess') v.guess = { options: r.options, hover: r.hover };
    if (ph === 'verdict') v.guess = { options: r.options, pick: r.pick, ok: r.guessedWord, word: r.word };
    if (ph === 'score') {
      v.score = {
        word: r.word, words: r.words ? Object.fromEntries(r.words) : null,
        points: Object.fromEntries(r.points), before: Object.fromEntries(r.before),
        guessed: r.guessedWord, news: r.news, dare: r.dare, final: r.final, target: this.set.target,
      };
    }
    return v;
  }

  cardFor(id) {
    const r = this.round;
    if (r.mode === 'allout' || id === r.outsider) return { out: true };
    const w = r.words?.get(id) ?? r.word;
    if (id === r.crazy) return { word: w, role: 'crazy' };
    if (id === r.lawyer) return { word: w, role: 'lawyer', client: r.outsider };
    return { word: w };
  }

  /** Settings travel apart from the state: they are big and rarely change. */
  metaFor(id) {
    return {
      set: this.set, cats: this.cats(),
      ...(id === this.host ? { mine: { custom: this.custom, extra: this.extra } } : {}),
    };
  }
}
