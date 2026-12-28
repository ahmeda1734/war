// One room: who sits here, who holds which card, and what every single phone may know.
// The people play; the referee leads, or, in a game without one, auto.js does. The rules of the talking are not in here,
// only the cards and the bookkeeping.
//
//   lobby ─start→ cards ─night→ night ⇄ day … ─over→ over ─again→ lobby
//
// view(id) is everything one phone is told. A secret is not hidden on a phone, it is never sent.
import { GANGS, ROLES, SPECIALS, mob } from '../public/js/shared/roles.js';
import { clean, num, same } from '../public/js/shared/say.js';
import { isFace, randomFace } from '../public/js/shared/face.js';
import { stain } from '../public/js/shared/marks.js';
import { about, gather, rumour, tasks } from './ask.js';
import { Auto, NAP } from './auto.js';
import { MAX, MIN, PRESETS, RULES, choose, count, deal, defaults, draw, flip, plan } from './deal.js';
import { dice, shuffle } from './dice.js';
import { YES, along, answer, beside, blank, decided, fallen, got, remember, script, winners } from './night.js';
import { EACH, PAUSE, anyArm, isArm, roll } from './throws.js';

/** An error whose text the player may read. */
export class Oops extends Error {}

const NAME = 18;
/** How long the host may be away (sending the link, for example) before somebody else can press the buttons,
 *  and the referee before the others are told that his phone is gone. */
export const AWAY = 60_000;
const TALK = [30_000, 20 * 60_000]; // the shortest and longest discussion
/** Pretend players, for trying the game alone. */
const DUMMIES = [['قدر الدولمة', 'm'], ['بزونة السطح', 'f'], ['قنينة الغاز', 'f'], ['ديچ الجيران', 'm'], ['نعال ضايع', 'm'], ['المولدة', 'f'], ['صوندة الحوش', 'f'], ['باب الطاق', 'm'], ['مبردة الهوا', 'f'], ['ستلايت مايل', 'm'], ['استكان چاي', 'm'], ['مخدة العنكبوت', 'f']];

const bool = v => v === true;
/** What a new day gives back to everybody (throws.js). */
const FRESH = { marks: '', thrown: 0, threw: 0 };
/** What a new game gives back: no card, no death, and nothing anybody has done to him. `open`: his card has been shown though he
 *  lives. `quiet`: not a word today. `gone`: not at the table today. */
const BLANK = { card: null, dead: null, open: false, quiet: false, gone: false };

export class Game {
  /** `changed()` is called after every change, `kicked(id)` when the host removed somebody; `clock` is { now, set(fn, ms), clear }. */
  constructor({ code, changed = () => {}, kicked = () => {}, clock = { now: Date.now, set: setTimeout, clear: clearTimeout }, rng = dice }) {
    Object.assign(this, { code, changed, kicked, clock, rng });
    this.seats = new Map();
    this.owner = null;
    this.ref = null;
    this.set = defaults();
    this.games = 0;
    this.touched = clock.now();
    this.waiting = {};
    this.clear();
  }

  /** Back to an empty table; people, settings and referee stay. */
  clear() {
    this.phase = 'lobby';
    this.n = 0;
    this.deck = null;     // what was dealt: [[role, how many]], and whether that is a secret
    this.gangs = 1;
    this.night = null;    // { i: where the referee is, said: what has been pressed (ask.js), ready: who has finished, dead: who is, when the referee has put it right }
    this.mem = blank();   // what one night has to know about those before it (night.js)
    this.paper = {};      // what the morning brought besides the dead: { bark, cut, gossip }
    this.letters = [];    // what the ghost has written: { n, c }
    this.rounds = 1;      // how many are thrown out today
    this.auto?.stop();
    this.auto = null;     // who leads when nobody is the referee (auto.js)
    this.news = [];       // who died since the last time everybody looked up
    this.timer = null;    // { total, left, end }
    this.before = null;   // how it was before this night, in case the button was a mistake
    this.win = null;
    this.won = [];        // everybody who may cheer
    this.air = [];        // the last throws: { n, from, to, at, what, did, mark }; `at` is who got it
    for (const s of this.seats.values()) Object.assign(s, BLANK);
    this.wash();
  }
  /** Clean faces and full hands: every morning, and with every new table. */
  wash() {
    this.air = [];
    for (const s of this.seats.values()) Object.assign(s, FRESH);
  }

  get list() { return [...this.seats.values()]; }
  /** The referee; null in a game without one, where everybody plays. */
  get lead() { return this.set.auto ? null : this.ref; }
  get players() { return this.list.filter(s => s.id !== this.lead); }
  get playing() { return !['lobby', 'over'].includes(this.phase); }
  who(id) { return this.seats.get(id); }

  /** The owner of the room; while he is away for longer, the first one who is here. He gets it back. */
  get host() {
    const o = this.who(this.owner);
    if (o && (o.on || this.clock.now() - o.off < AWAY)) return o.id;
    return this.list.find(s => s.on && !s.bot)?.id ?? this.owner;
  }

  /** The referee's phone has been silent for so long that waiting for it may be pointless. */
  get lost() {
    const r = this.who(this.lead);
    return this.playing && !!r && !r.on && this.clock.now() - r.off >= AWAY;
  }

  /* ---------- people ---------- */

  tidy({ name, face, g }, id) {
    const full = clean(name, 60), cut = clean(full, NAME);
    // a name that is too long loses whole words, not half of one
    const plain = cut === full || full[cut.length] === ' ' ? cut : cut.replace(/ \S*$/, '');
    if (!plain) throw new Oops('اكتب اسمك أول.');
    const taken = n => this.list.some(s => s.id !== id && same(s.name) === same(n));
    let fit = plain;
    for (let i = 2; taken(fit); i++) fit = `${clean(plain, NAME - 2)} ${num(i)}`;
    g = g === 'f' ? 'f' : 'm';
    return { name: fit, face: isFace(face) ? face : randomFace(g), g };
  }

  join({ id, ...who }) {
    if (this.seats.size >= MAX + (this.set.auto ? 0 : 1)) {
      // a real person beats a pretend one
      const bot = this.phase === 'lobby' && this.list.findLast(s => s.bot);
      if (!bot) throw new Oops(`المحلة متروسة: ${num(MAX)} لاعب${this.set.auto ? '' : ' والحكم'}.`);
      this.remove(bot.id);
    }
    this.seats.set(id, { id, ...this.tidy(who), on: true, off: 0, bot: false, ...BLANK, ...FRESH });
    this.owner ??= id;
    this.ref ??= id;
    this.touch();
  }

  connect(id) {
    const s = this.who(id);
    if (!s) return;
    s.on = true;
    this.touch();
  }

  disconnect(id) {
    const s = this.who(id);
    if (!s) return;
    s.on = false;
    s.off = this.clock.now();
    this.changed();
    // the crown may move once he has been away long enough, and the others hear when it is the referee
    // and without a referee nobody waits for a phone that sleeps
    if (this.auto) this.clock.set(() => { this.auto?.settle(); this.changed(); }, NAP + 50);
    if (id === this.owner || id === this.ref) { this.clock.clear(this.waiting[id]); this.waiting[id] = this.clock.set(() => this.changed(), AWAY + 50); }
  }

  remove(id) {
    if (this.ref === id) this.ref = this.after(id);
    this.seats.delete(id);
    if (this.owner === id) this.owner = (this.list.find(s => s.on && !s.bot) ?? this.list.find(s => !s.bot))?.id ?? null;
    if (this.ref && !this.seats.has(this.ref)) this.ref = null;
    this.ref ??= this.owner;
  }

  /** Somebody goes home for good. */
  leave(id) {
    if (!this.who(id)) return;
    const lead = this.playing && id === this.lead;
    this.remove(id);
    if (lead) this.clear(); // nobody else may see the cards
    this.auto?.settle();
    this.touch();
  }

  /** Who is the referee after this one: the next real person in the circle, rather somebody whose phone is awake. */
  after(id) {
    const all = this.list, i = all.findIndex(s => s.id === id);
    const round = [...all.slice(i + 1), ...all.slice(0, i)].filter(s => !s.bot);
    return (round.find(s => s.on) ?? round[0])?.id ?? null;
  }

  touch() {
    this.touched = this.clock.now();
    this.changed();
  }

  stop() { this.auto?.stop(); for (const t of Object.values(this.waiting)) this.clock.clear(t); }

  /* ---------- what people press ---------- */

  act(id, m) {
    const me = this.who(id), f = me && Object.hasOwn(ACTS, String(m?.t)) && ACTS[m.t];
    if (!f) throw new Oops('هاي شنو؟ ما فهمت.');
    const { by, at, run } = f;
    if (by && !by.some(x => this[x] === id)) throw new Oops(by.includes('lead') ? 'هذا شغل الحكم.' : 'هذا شغل المضيف.');
    if (at && !at.includes(this.phase)) return; // a press that came too late
    run.call(this, m, me);
    this.touch();
  }

  /** The seat an action is about. */
  aim(id, what = 'who') {
    const s = typeof id === 'string' && this.who(id);
    if (!s) throw new Oops('ما لگيته، يمكن طلع.');
    if (what === 'card' && !s.card) throw new Oops('هذا ما عنده ورقة بهاي اللعبة.');
    return s;
  }

  oops(text) { throw new Oops(text); }

  /* ---------- the night, and what it leaves behind ---------- */

  steps() {
    return script({ seats: this.list, rules: this.set.rules, n: this.n, gangs: this.gangs, mem: this.mem });
  }
  /** What was pressed in a step, if it may be: living players nobody has ruled out, as many as the step asks for. */
  aims(step, ids) {
    if (step.yes) return ids[0] === YES ? [YES] : [];
    return [...new Set(ids)].map(id => {
      const s = this.aim(id, 'card');
      if (s.dead) throw new Oops('هذا ميت، خليه يرتاح.');
      if (step.ban[s.id]) throw new Oops({ twice: 'البارحة هو نفسه، الليلة غيره.', kin: 'هذا من ربعك!' }[step.ban[s.id]] ?? 'ما يصير يختار نفسه.');
      return s.id;
    }).slice(-step.count);
  }
  /** Something has been chosen for tonight: by somebody himself, or by the referee for all it belongs to. */
  say(who, step, m, ref = false) {
    const ids = this.aims(step, listed(m)), rest = this.night.said.filter(x => x.kind !== step.kind || !who.includes(x.id));
    this.night.said = ref && !ids.length ? rest : [...rest, ...who.map(id => ({ id, kind: step.kind, ids, ref }))];
  }
  /** What tonight has come to so far: { step: [ids] }. */
  picks(steps) { return Object.fromEntries(steps.map(s => [s.id, s.pick ? gather(s, this.night.said) : []]).filter(([, ids]) => ids.length)); }
  /** What the phone of this one asks tonight; nothing when he is dead or without a card. */
  asks(s, steps = this.steps()) { return s.card && !s.dead ? tasks(s, { seats: this.list, steps, said: this.night.said }) : undefined; }
  sum(steps, picks) { return fallen({ seats: this.list, steps, picks, mem: this.mem }); }

  /** Night falls. */
  dusk() {
    this.before = { phase: this.phase, n: this.n, news: this.news, timer: this.timer && { ...this.timer, left: this.left(), end: 0 } };
    this.phase = 'night';
    this.n++;
    this.night = { i: 0, said: [], ready: new Set(), dead: null };
    this.news = [];
    this.timer = null;
    this.auto?.go('night');
  }

  /** The sun comes up, and what was chosen in the dark becomes true. `list`: who is dead, when the referee knows better. */
  dawn(steps, picks, list) {
    const { dead, turned, doomed, cut } = this.sum(steps, picks), ids = list ?? [...dead.keys()], of = kind => (cut ? [] : got(steps, picks, kind)), talk = rumour(this.night.said);
    this.write(steps, picks, cut);
    this.mem = remember({ steps, picks, mem: this.mem, seats: this.list, by: new Map([...dead].filter(([id]) => ids.includes(id))), doomed: doomed.filter(id => !ids.includes(id)), cut });
    for (const id of turned) if (!ids.includes(id)) this.swap(this.who(id), 'mafia', steps.find(s => s.kind === 'mafia' && picks[s.id]?.includes(id))?.gang);
    for (const id of ids) { const s = this.who(id); if (s && !s.dead) this.kill(s, 'night', false); }
    const still = of('hush'), away = of('granny');
    for (const s of this.list) {
      Object.assign(s, { quiet: still.includes(s.id) && !s.dead, gone: away.includes(s.id) && !s.dead });
      if (this.n > 1 && s.card?.role === 'sleeper' && !s.dead) this.swap(s, s.card.later ?? 'citizen');
    }
    this.rounds = of('trouble').length ? 2 : 1;
    this.paper = { cut, bark: this.list.some(s => s.card?.role === 'dog' && !s.dead && beside(s.id, this.list).some(x => mob(x.card.role))), gossip: this.who(talk)?.dead === null ? talk : null };
    this.night = this.before = null;
    this.wash();
    this.phase = 'day';
  }
  /** The answers stand on the card of whoever asked, from the morning on. */
  write(steps, picks, cut) {
    const forged = got(steps, picks, 'forger');
    for (const { id, kind, who, asks } of steps) for (const x of (asks && picks[id]) || []) {
      const { card } = this.who(who[0]);
      card.notes = [...(card.notes ?? []), { n: this.n, kind, id: x, yes: cut ? null : answer(kind, x, { seats: this.list, forged }), ...this.near(kind, x) }];
    }
  }

  near(kind, id) { return kind === 'inspector' && { near: beside(id, this.list).map(s => s.id) }; }

  /** Another card in somebody's hand. He is told to look again. */
  swap(s, role, gang = 0) {
    s.card = { role, gang, seen: s.bot, fresh: !s.bot, ...(s.card?.notes && { notes: s.card.notes }) };
  }

  /** `chain`: whoever is tied to him goes too. At night that has been counted already. */
  kill(s, how, chain = true) {
    s.dead = { n: this.n, how };
    this.news.push({ id: s.id, how });
    const { role, gang } = s.card;
    if (role === 'son') this.mem.rage = [...this.mem.rage, gang];
    for (const x of this.list) {
      if (x.dead || !x.card) continue;
      if ((x.card.role === 'mimic' && this.mem.mimic[x.id] === s.id) || (x.card.role === 'helper' && role === 'detective')) this.swap(x, role, gang);
    }
    if (chain) for (const id of along(s.id, this.mem, id => this.who(id))) { const x = this.who(id); if (x?.card && !x.dead) this.kill(x, 'with'); }
  }
  /** Thrown out by the others. Somebody may stand up for him, and a good family helps once. → what became of it */
  expel(s, why = 'vote') {
    const hero = this.list.find(x => x.card?.role === 'hero' && !x.dead && this.mem.hero[x.id] === s.id);
    if (hero) { this.kill(hero, 'hero'); return { out: hero.id, why: 'hero', for: s.id }; }
    if (s.card.role === 'prince' && !s.open) { s.open = true; return { out: null, why: 'prince', for: s.id }; }
    this.kill(s, 'vote');
    return { out: s.id, why };
  }

  finish(win) {
    this.auto?.stop();
    Object.assign(this, { phase: 'over', win, timer: null, won: winners({ seats: this.list, win, mem: this.mem }) });
  }

  /* ---------- what flies through the room ---------- */

  hurl(from, to, what) {
    const i = this.list.indexOf(to), near = [this.list[i - 1], this.list[i + 1]].filter(s => s && s !== from);
    const { did, mark } = roll(what, near.length, this.rng);
    const at = did === 'back' ? from : did === 'next' ? near[Math.floor(this.rng() * near.length)] : to;
    if (mark) at.marks = stain(at.marks, mark);
    from.thrown++;
    from.threw = this.clock.now();
    this.flown = (this.flown ?? 0) + 1;
    this.air = [...this.air, { n: this.flown, from: from.id, to: to.id, at: at.id, what, did, mark }].slice(-8);
    // a pretend player does not take that lying down
    if (to.bot && !from.bot) {
      this.clock.clear(this.waiting[to.id]);
      this.waiting[to.id] = this.clock.set(() => {
        if (!ACTS.throw.at.includes(this.phase) || !this.who(to.id) || !this.who(from.id) || (this.phase === 'day' && to.thrown >= EACH)) return;
        this.hurl(to, from, anyArm(this.rng));
        this.changed();
      }, 900 + this.rng() * 900);
    }
  }

  /** Milliseconds left to talk. */
  left() {
    const t = this.timer;
    return t ? Math.max(0, t.end ? t.end - this.clock.now() : t.left) : 0;
  }

  /* ---------- what one phone may know ---------- */

  view(id) {
    const { phase, set } = this, me = this.who(id), ref = this.lead, lead = id === ref;
    const base = { code: this.code, me: id, host: this.host, ref, phase, n: this.n, games: this.games };
    if (this.lost) base.lost = true;
    if (this.auto && this.playing) base.auto = this.auto.view(me);

    const all = lead || phase === 'over';
    const open = s => s.card && (all || s.open || (s.dead && set.rules.reveal));
    const v = {
      ...base, set, news: this.news, air: this.air,
      seats: this.list.map(s => ({
        id: s.id, name: s.name, face: s.face, g: s.g, on: s.on, bot: s.bot, dead: s.dead?.how ?? null, marks: s.marks,
        out: this.playing && !s.card && s.id !== ref,        // came in the middle of a game
        card: open(s) ? { role: s.card.role, gang: s.card.gang } : null,
        ...(phase === 'day' && { ...(s.quiet && { quiet: true }), ...(s.gone && { gone: true }) }), ...(s.open && !s.dead && { open: true }),
      })),
      deck: this.playing || phase === 'over' ? (this.deck.secret && !all ? { secret: true } : { ...this.deck, gangs: this.gangs }) : null,
      win: this.win,
    };
    if (phase === 'over') v.won = this.won;
    if (phase === 'lobby') v.plan = plan(set, this.players.length);
    if (phase === 'day') {
      v.arms = EACH - me.thrown;
      v.paper = { ...(this.paper.bark && { bark: true }), ...(this.paper.cut && { cut: true }), ...(this.rounds > 1 && { two: true }), ...(this.paper.gossip && { gossip: this.paper.gossip }) };
      if (this.letters.length) v.letters = this.letters.map(x => x.c).join('');
    }
    if ((phase === 'day' || this.auto) && this.timer) v.timer = { total: this.timer.total, left: this.left(), run: !!this.timer.end };
    if (me.card && !lead) v.card = this.hand(me);
    if (phase === 'night') { // his own questions, and of the others only what a family tells each other
      v.tasks = this.asks(me);
      if (this.night.ready.has(id)) v.done = true;
    }
    if (lead && this.playing) v.desk = this.desk();
    return v;
  }

  /** A card as its owner sees it. The sleeper is told that he is a citizen, until he wakes up. */
  hand(me) {
    const { gang, fresh, notes } = me.card, role = me.card.role === 'sleeper' && !me.dead ? 'citizen' : me.card.role, { kin, knows } = ROLES[role];
    const card = { role, gang, fresh: !!fresh }, know = f => { card.kin = this.list.filter(s => s !== me && s.card && f(s.card)).map(s => s.id); };
    if (kin) know(c => ROLES[c.role].kin === kin && c.gang === gang);
    else if (knows === 'mafia') know(c => mob(c.role) && c.gang === gang);
    else if (knows) know(c => c.role === knows);
    if (notes) card.notes = notes;
    if (this.mem.bond.includes(me.id)) card.bond = this.mem.bond.find(id => id !== me.id);
    if (role === 'ghost' && me.dead) card.wrote = this.letters.at(-1)?.n === this.n;
    return card;
  }

  /** The referee's papers. */
  desk() {
    const d = { seen: this.list.filter(s => s.card?.seen).map(s => s.id), hint: this.phase === 'cards' ? null : decided(this.list, this.gangs) };
    if (this.phase !== 'night') return d;
    const steps = this.steps(), picks = this.picks(steps), { said, dead } = this.night, sum = this.sum(steps, picks), forged = got(steps, picks, 'forger');
    d.night = {
      steps, picks, i: Math.min(this.night.i, steps.length - 1),
      dead: dead ?? [...sum.dead.keys()], by: Object.fromEntries(sum.dead), turned: sum.turned, doomed: sum.doomed, cut: sum.cut,
      // what has come from their own phones, { step: { who: [whom] } }, and who has finished there
      ready: [...this.night.ready],
      said: Object.fromEntries(steps.map(s => [s.id, about(s, said).filter(x => !x.ref).map(x => [x.id, x.ids])]).filter(([, all]) => all.length).map(([id, all]) => [id, Object.fromEntries(all)])),
      // what to tell whoever asks
      says: Object.fromEntries(steps.filter(s => s.asks && picks[s.id]?.length).map(s => [s.id, { yes: answer(s.kind, picks[s.id][0], { seats: this.list, forged }), ...this.near(s.kind, picks[s.id][0]) }])),
    };
    return d;
  }
}

const HOST = ['host'], REF = ['lead'], BOTH = ['lead', 'host'];
const DAY = ['day'], NIGHT = ['night'], GAME = ['cards', 'day'];

/** by: who may; at: in which phases. */
const ACTS = {
  /* everybody */
  me: { at: ['lobby', 'over'], run(m, me) { Object.assign(me, this.tidy({ ...me, ...pickKeys(m, ['name', 'face', 'g']) }, me.id)); } },
  throw: { at: ['lobby', 'day', 'over'], run(m, me) {
    const s = this.aim(m.id);
    if (s === me) throw new Oops('على نفسك؟ وفّرها لغيرك.');
    if (!isArm(m.what)) throw new Oops('هاي شنو؟ ما فهمت.');
    if (this.phase === 'day') { if (me.thrown >= EACH) throw new Oops('خلصن رمياتك. باچر إلك غيرهن.'); }
    else if (this.clock.now() - me.threw < PAUSE) return;
    this.hurl(me, s, m.what);
  } },
  seen: { run(_, me) {
    if (!me.card) return;
    Object.assign(me.card, { seen: true, fresh: false });
    if (this.auto?.stage === 'cards') this.auto.done(me);
  } },
  boom: { at: DAY, run(m, me) { // what one of the mafia may do in the middle of the day
    if (me.card?.role !== 'bomber' || me.dead || ['count', 'end'].includes(this.auto?.stage)) throw new Oops('ما عندك طگاگيات.');
    const s = this.aim(m.id, 'card');
    if (s === me || s.dead) throw new Oops('اختار واحد عايش غيرك.');
    const news = this.news.length;
    this.kill(me, 'boom');
    if (!s.dead) this.kill(s, 'boom');
    this.auto?.boom(me, this.news.slice(news));
  } },
  letter: { at: DAY, run(m, me) { // one a day, from the other side
    if (me.card?.role !== 'ghost' || !me.dead) throw new Oops('بس الشبح يكتب.');
    if (this.letters.at(-1)?.n === this.n) throw new Oops('حرف واحد باليوم. باچر حرف ثاني.');
    const c = clean(m.c, 1);
    if (!/^\p{L}/u.test(c)) throw new Oops('اكتب حرف واحد.');
    this.letters.push({ n: this.n, c });
  } },

  /* at night, on his own phone */
  choose: { at: NIGHT, run(m, me) {
    const steps = this.steps(), task = this.asks(me, steps)?.find(t => t.id === m.step), i = steps.findIndex(s => s.id === m.step);
    if (!task) return;
    if (steps[i]?.asks && i < this.night.i && this.picks(steps)[m.step]) throw new Oops('سؤالك وصل، والليلة ما يتغير.'); // the referee has been there: he may have his answer
    this.say([me.id], task, m);
    (this.auto ?? this.night).ready.delete(me.id);
  } },
  ready: { at: [...GAME, ...NIGHT], run(_, me) {
    if (this.auto) { if (!['cards', 'vote'].includes(this.auto.stage)) this.auto.done(me); }
    else if (this.night && this.asks(me)) this.night.ready.add(me.id);
  } },

  /* everybody, when nobody is the referee */
  vote: { at: DAY, run(m, me) { this.auto?.vote(me, m.id); } },
  skip: { by: HOST, at: [...GAME, ...NIGHT], run() { this.auto?.next(); } },

  /* the host, before the game */
  set: { by: HOST, at: ['lobby'], run(m) { this.set = settings(this.set, m); } },
  ref: { by: HOST, at: ['lobby'], run(m) {
    const s = this.aim(m.id);
    if (s.bot) throw new Oops('هذا وهمي، ما يعرف يحكم.');
    this.ref = s.id;
  } },
  kick: { by: HOST, at: ['lobby', 'over'], run(m, me) {
    const s = this.aim(m.id);
    if (s === me) throw new Oops('تطرد نفسك؟ أكو زر «اطلع».');
    this.remove(s.id);
    this.kicked(s.id);
  } },
  bots: { by: HOST, at: ['lobby'], run(m) { // pretend players: as many as it takes to be `to` players; 0 sends them home
    for (const s of this.list) if (s.bot) this.remove(s.id);
    const them = shuffle(DUMMIES, this.rng), to = Number.isInteger(m.to) && m.to ? Math.max(MIN, Math.min(MAX, m.to)) : 0;
    for (let i = 0; this.players.length < to; i++) {
      const id = `b${i}`, [name, g] = them[i];
      this.seats.set(id, { id, name, face: randomFace(g), g, on: true, off: 0, bot: true, ...BLANK, ...FRESH });
    }
  } },
  start: { by: HOST, at: ['lobby'], run() {
    const ids = this.players.map(s => s.id), p = plan(this.set, ids.length);
    if (!this.set.auto && !this.who(this.ref)) throw new Oops('اختاروا حكم أول.');
    if (p.why) throw new Oops(p.why === 'many' ? `هواي ناس: ${num(MAX)} لاعب بالكثير.` : 'الورق ما يكفي بالضبط، عدّل العدد.');
    const cards = draw(this.set, ids.length, this.rng), dealt = deal(ids, cards, this.rng);
    this.clear();
    this.games++;         // also when it is broken off: the next one has its own morning papers and its own forged cards
    this.gangs = p.gangs;
    this.deck = { cards: count(cards), secret: p.secret };
    for (const [id, card] of dealt) { const s = this.who(id); s.card = { ...card, seen: s.bot, fresh: false }; }
    this.phase = 'cards';
    if (this.set.auto) { this.auto = new Auto(this); this.auto.go('cards'); }
  } },

  /* the referee, during the game */
  night: { by: REF, at: GAME, run() { this.dusk(); } },
  back: { by: REF, at: NIGHT, run() { Object.assign(this, this.before, { before: null, night: null }); } }, // «ليل» was a mistake
  step: { by: REF, at: NIGHT, run(m) { if (Number.isInteger(m.i)) this.night.i = Math.max(0, Math.min(m.i, this.steps().length - 1)); } },
  pick: { by: REF, at: NIGHT, run(m) {
    const step = this.steps().find(s => s.id === m.step);
    if (!step?.pick) return;
    this.say(step.who, step, m, true);
    this.night.dead = null; // count again
  } },
  fall: { by: REF, at: NIGHT, run(m) { // the referee corrects who died tonight
    if (Array.isArray(m.ids)) this.night.dead = [...new Set(m.ids)].filter(id => { const s = this.who(id); return s?.card && !s.dead; });
  } },
  day: { by: REF, at: NIGHT, run() { const steps = this.steps(); this.dawn(steps, this.picks(steps), this.night.dead); } },
  dead: { by: REF, at: DAY, run(m) {
    const s = this.aim(m.id, 'card');
    if (s.dead) return;
    if (m.how === 'vote') this.expel(s); else this.kill(s, 'day');
  } },
  alive: { by: REF, at: DAY, run(m) {
    const s = this.aim(m.id, 'card');
    s.dead = null;
    this.news = this.news.filter(x => x.id !== s.id);
  } },
  card: { by: REF, at: [...GAME, ...NIGHT], run(m) {
    const s = this.aim(m.id);
    if (s.id === this.lead) throw new Oops('الحكم ما عنده ورقة.');
    if (!Object.hasOwn(ROLES, String(m.role))) throw new Oops('ماكو هيچ شخصية.');
    const gang = this.gangs > 1 && (mob(m.role) || ROLES[m.role].knows === 'mafia') ? (Object.hasOwn(GANGS, m.gang) ? +m.gang : 1) : 0;
    if (s.card?.role === m.role && s.card.gang === gang) return;
    this.swap(s, m.role, gang);
    if (this.night) { this.night.dead = null; this.night.ready.delete(s.id); } // count again, and he has another question
  } },
  timer: { by: REF, at: DAY, run(m) {
    const now = this.clock.now(), left = this.left(), t = this.timer;
    if (m.do === 'start' && Number.isFinite(m.ms)) {
      const ms = Math.round(Math.max(TALK[0], Math.min(TALK[1], m.ms)));
      this.timer = { total: ms, left: ms, end: now + ms };
    } else if (!t) return;
    else if (m.do === 'pause' && t.end) this.timer = { ...t, left, end: 0 };
    else if (m.do === 'go' && !t.end && left) this.timer = { ...t, end: now + left };
    else if (m.do === 'more') {
      const more = Math.min(TALK[1], left + 30_000);
      this.timer = { total: Math.max(t.total, more), left: more, end: t.end || !left ? now + more : 0 };
    } else if (m.do === 'stop') this.timer = null;
  } },
  over: { by: REF, at: DAY, run(m) {
    if ([...(this.gangs > 1 ? [1, 2] : ['mafia']), 'town', 'killer', 'traitor', 'none'].includes(m.win)) this.finish(m.win);
  } },

  /* another one, or enough of this one */
  again: { by: BOTH, at: ['over'], run() {
    this.clear();
    if (this.set.rotate && !this.set.auto) this.ref = this.after(this.ref) ?? this.ref;
  } },
  stop: { by: BOTH, at: [...GAME, ...NIGHT], run() { this.clear(); } },
};

/** Whom a press is about: { ids: [..] }, or { id } for one. */
const listed = m => (Array.isArray(m.ids) ? m.ids.slice(0, MAX) : m.id == null ? [] : [m.id]);
const pickKeys = (m, keys) => Object.fromEntries(keys.filter(k => m[k] !== undefined).map(k => [k, m[k]]));

/** Applies what a phone sent to the settings; anything strange is ignored. Also reads settings a phone has kept. */
export function settings(old, m) {
  let set = old;
  if (PRESETS.includes(m.preset) && m.preset !== set.preset) set = choose(set, m.preset);
  if (m.on && typeof m.on === 'object') for (const r of SPECIALS) if (typeof m.on[r] === 'boolean') set = flip(set, r, m.on[r]);
  for (const k of ['mafia', 'citizens']) {
    if (m[k] === null) set = { ...set, [k]: null };
    else if (Number.isInteger(m[k]) && m[k] >= 0 && m[k] <= MAX) set = { ...set, [k]: m[k] };
  }
  if (m.rules && typeof m.rules === 'object') {
    const rules = { ...set.rules };
    for (const k of RULES) if (typeof m.rules[k] === 'boolean') rules[k] = m.rules[k];
    set = { ...set, rules };
  }
  for (const k of ['rotate', 'auto']) if (m[k] !== undefined) set = { ...set, [k]: bool(m[k]) };
  if (Number.isInteger(m.talk) && m.talk >= 1 && m.talk <= 10) set = { ...set, talk: m.talk };
  return set;
}
