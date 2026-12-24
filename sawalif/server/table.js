// The rules. One table is one round: cards, dinars, whose turn it is, and what may still be answered.
//
// A turn is written as a generator, from top to bottom, the way somebody would explain it. Every `yield` is a
// moment in which the phones show something or somebody has to answer; the value that comes back is the answer.
// There is no clock and no socket in here: the room calls act() when somebody presses and late() when the
// time is up. view() is the only thing a phone ever gets to know.
//
// A seat is a house: one neighbour, or two who share the cards and the dinars.
import { BASE, CHAR } from '../public/characters/index.js';
import { PLAIN, RICH, SIDES } from '../public/shared/moves.js';

/** What everybody may see of a moment. Anything not on this list stays here. */
const OPEN = ['seat', 'to', 'claim', 'who', 'chars', 'by', 'person', 'truth', 'hand', 'char', 'why', 'out', 'must', 'nose', 'aimed'];

export class Table {
  /**
   * seats    [{ id, people: [personId, …] }] in the order of the turns
   * cast     the five characters of this round
   * word     () => the next strange word for a story
   * on, away personId => is the phone there / has it been gone for a while
   * hear     (kind, data) => the room keeps noses, grudges and titles
   */
  constructor({ seats, cast = BASE, sides = false, salfa = false, first = 0, times, rng = Math.random, word = () => '', on = () => true, away = () => false, changed = () => {}, hear = () => {} }) {
    Object.assign(this, { cast, sides, salfa, times, rng, word, on, away, changed, hear });
    this.at = first % seats.length;
    this.uids = 0;
    this.n = 0;          // counts moments, so that a late press cannot answer the next question
    this.turns = 0;
    this.lap = 0;
    this.outs = 0;
    this.box = 0;
    this.log = [];
    this.flow = [];      // dinars on the move, for the picture
    this.passed = [];    // lies nobody caught
    this.limbo = [];     // cards that are in nobody's hand for a moment
    this.stats = {};
    this.act_ = null;
    this.deck = this.shuffle(cast.flatMap(c => [c, c, c]));
    this.moves = new Map(PLAIN.map(m => [m.id, m]));
    for (const c of cast) for (const m of CHAR[c].moves) this.moves.set(m.id, { ...m, char: c });
    if (sides) for (const m of SIDES) this.moves.set(m.id, m);
    this.seats = seats.map(({ id, people }, i) => ({
      id, people: [...people], folk: [...people], coins: 2, hand: [], burned: [], side: sides ? i % 2 : null,
      out: 0, gone: false, turns: 0, peeks: 0, rumours: 0, seen: [],
    }));
    for (const p of this.seats.flatMap(s => s.people)) this.stats[p] = { lies: 0, doubts: 0, hurt: 0 };
    for (let i = 0; i < 2; i++) for (const s of this.seats) s.hand.push(this.draw(true));
    this.run = this.game();
    this.step();
  }

  /* ---------- small helpers ---------- */

  pick(list) { return list[Math.floor(this.rng() * list.length)]; }
  shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    return list;
  }
  live() { return this.seats.filter(s => s.hand.length); }
  seat(id) { return this.seats.find(s => s.id === id); }
  seatOf(person) { return this.seats.find(s => s.people.includes(person)); }
  get ended() { return this.live().length < 2; }
  /** Two of one side leave each other alone for as long as the other side has anybody. */
  friends(a, b) { return this.sides && a.side === b.side && this.live().some(s => s.side !== a.side); }
  /** Whose thumb decides: the two of a house take turns, and one covers for the other's dark phone. */
  decider(seat) {
    const n = seat.people.length, k = Math.max(0, seat.turns - 1);
    for (let i = 0; i < n; i++) if (this.on(seat.people[(k + i) % n])) return seat.people[(k + i) % n];
    return seat.people[k % (n || 1)] ?? null;
  }
  note(k, data = {}) { this.log.push({ k, ...data }); }
  /** Somebody did something to somebody: for the notebook of revenge and for the title of the poor one. */
  harm(kind, person, seat) {
    if (kind !== 'stop') for (const p of seat.people) if (this.stats[p]) this.stats[p].hurt++;
    if (person) this.hear('harm', { kind, by: person, to: [...seat.people] });
  }

  /* ---------- dinars ---------- */

  give(seat, n) { if (n) { seat.coins += n; this.flow.push(['bank', seat.id, n]); } }
  pay(seat, n, box) { if (n) { seat.coins -= n; if (box) this.box += n; this.flow.push([seat.id, box ? 'box' : 'bank', n]); } }
  move(from, to, n) {
    const k = Math.min(n, from.coins);
    if (k) { from.coins -= k; to.coins += k; this.flow.push([from.id, to.id, k]); }
    return k;
  }

  /* ---------- cards ---------- */

  /** A card gets a new number each time it is drawn, so nobody can follow it through the deck. */
  draw(quiet) { const c = { uid: ++this.uids, char: this.deck.pop() }; if (!quiet) this.limbo.push(c); return c; }
  giveUp(card) { this.limbo = this.limbo.filter(c => c !== card); this.deck.push(card.char); this.shuffle(this.deck); }
  /** Puts `card` where `uid` was in the hand and returns the old one, which is then in limbo. */
  replace(seat, uid, card) {
    const i = seat.hand.findIndex(c => c.uid === uid), old = seat.hand[i];
    this.limbo = this.limbo.filter(c => c !== card);
    seat.hand[i] = card;
    this.limbo.push(old);
    return old;
  }
  /** These cards of a hand go back into the deck, and their owner draws as many new ones. */
  trade(seat, cards) {
    this.deck.push(...cards.map(c => c.char));
    this.shuffle(this.deck);
    seat.hand = seat.hand.map(c => (cards.includes(c) ? this.draw(true) : c));
  }

  /* ---------- the tools characters are written with ---------- */

  earn(a, n) { this.give(a.by, n); this.note('earn', { s: a.by.id, p: a.person, m: a.move, n }); }
  steal(a, n) {
    const k = this.move(a.to, a.by, n);
    this.harm('steal', a.person, a.to);
    this.note('steal', { s: a.by.id, p: a.person, to: a.to.id, n: k });
  }
  saw(seat, whose, char) { seat.seen = [{ to: whose.id, char, turn: this.turns }, ...seat.seen].slice(0, 4); }

  /** `seat` chooses one of its cards for somebody to look at. */
  *show(seat, a) {
    if (seat.hand.length === 1) return seat.hand[0];
    const uid = yield {
      name: 'show', seat: seat.id, to: a.by.id, ms: this.times.show,
      ask: (s, p, m) => (s === seat && m.t === 'show' && seat.hand.some(c => c.uid === m.card) ? { answer: m.card } : undefined),
      late: () => this.pick(seat.hand).uid,
    };
    return seat.hand.find(c => c.uid === uid);
  }

  /** `seat` loses a card, one it chooses, and it stays open for everybody. `a` is { person } of the one who did it. */
  *burn(seat, why, a) {
    if (!seat.hand.length) return;
    let card = seat.hand[0];
    if (seat.hand.length > 1) {
      // asked even when both cards are the same: silence would give them away
      const uid = yield {
        name: 'lose', seat: seat.id, why, ms: this.times.lose,
        ask: (s, p, m) => (s === seat && m.t === 'lose' && seat.hand.some(c => c.uid === m.card) ? { answer: m.card } : undefined),
        late: () => this.pick(seat.hand).uid,
      };
      card = seat.hand.find(c => c.uid === uid);
    }
    seat.hand = seat.hand.filter(c => c !== card);
    seat.burned.push(card.char);
    this.harm(why, why === 'wrong' ? null : a?.person, seat);
    this.note('burn', { s: seat.id, c: card.char, why });
    if (!seat.hand.length) this.knockOut(seat);
    yield { name: 'burn', seat: seat.id, char: card.char, why, out: !!seat.out, ms: this.times.burn };
  }

  knockOut(seat) {
    seat.out = ++this.outs;
    if (seat.coins) this.pay(seat, seat.coins);
    seat.peeks = seat.rumours = 1;
    this.note('out', { s: seat.id });
  }

  turnCoat(a, seat) {
    seat.side = 1 - seat.side;
    if (seat !== a.by) this.harm('drag', a.person, seat);
    this.note(seat === a.by ? 'cross' : 'drag', { s: a.by.id, p: a.person, to: seat.id, side: seat.side });
  }
  emptyBox(a) {
    const n = this.box;
    this.box = 0;
    a.by.coins += n;
    this.flow.push(['box', a.by.id, n]);
    this.note('box', { s: a.by.id, p: a.person, n });
  }

  /* ---------- a round, a turn, a move ---------- */

  *game() {
    yield { name: 'deal', ms: this.times.deal };
    for (;;) {
      yield* this.turn(this.seats[this.at]);
      yield* this.sweep();
      if (this.ended) break;
      do {
        this.at = (this.at + 1) % this.seats.length;
        if (this.at === 0) this.nextLap();
      } while (!this.seats[this.at].hand.length);
    }
    this.act_ = null;
    this.winner = this.live()[0]?.id ?? null;
    yield { name: 'over', seat: this.winner };
  }

  /** Whoever is out gets a new look through the shutters and a new rumour with every lap. */
  nextLap() {
    this.lap++;
    for (const s of this.seats) if (s.out) s.peeks = s.rumours = 1;
  }

  /** Cards of neighbours who moved away. */
  *sweep() {
    for (const s of this.seats) {
      if (!s.gone || !s.hand.length) continue;
      s.burned.push(...s.hand.map(c => c.char));
      s.hand = [];
      this.note('left', { s: s.id });
      this.knockOut(s);
      yield { name: 'left', seat: s.id, ms: this.times.left };
    }
  }

  *turn(seat) {
    if (seat.gone) return;
    seat.turns++;
    this.turns++;
    this.act_ = null;
    const must = seat.coins >= RICH;
    const a = yield {
      name: 'turn', seat: seat.id, must, ms: seat.people.every(this.away) ? Math.min(this.times.away, this.times.turn) : this.times.turn,
      ask: (s, p, m) => {
        const a = s === seat && p === this.decider(seat) && m.t === 'move' && this.choose(seat, p, m);
        return a ? { answer: a } : undefined;
      },
      late: () => {
        if (seat.gone) return null; // walked out in the middle of the turn: nobody goes to work for them
        const p = this.decider(seat), all = this.options(seat).find(o => o.id === 'scandal').to;
        this.note('late', { s: seat.id, p });
        return this.choose(seat, p, must ? { move: 'scandal', to: this.pick(all) } : { move: 'work' }, true);
      },
    };
    if (a) yield* this.play(a);
  }

  /** Every move of this round with what stands in its way: the phones only light up what is allowed. */
  options(seat) {
    const rest = this.live().filter(s => s !== seat);
    return [...this.moves.values()].map(m => {
      const to = m.aim ? rest.filter(s => m.aim(this, s, seat) && !(m.harm && this.friends(seat, s))).map(s => s.id) : null;
      const no = seat.coins >= RICH && m.id !== 'scandal' ? 'must' : seat.coins < (m.cost ?? 0) ? 'poor'
        : m.when && !m.when(this, seat) ? 'when' : to && !to.length ? 'nobody' : null;
      return { id: m.id, no, to };
    });
  }
  choose(seat, person, { move, to }, forced = false) {
    const o = this.options(seat).find(x => x.id === move);
    if (!o || (o.no && !(forced && move === 'work')) || (o.to && !o.to.includes(to))) return null;
    return { by: seat, person, move, to: o.to ? this.seat(to) : null };
  }

  *play(a) {
    const M = this.moves.get(a.move);
    this.act_ = a;
    this.pay(a.by, M.cost ?? 0, M.box);
    this.note('act', { s: a.by.id, p: a.person, m: a.move, ...(a.to ? { to: a.to.id } : {}) });

    if (M.char && !(yield* this.claim({ seat: a.by, person: a.person, char: M.char, not: !!M.not, a }))) {
      // the lie takes the move with it, and what was paid comes back
      if (M.cost && !a.by.out) { this.give(a.by, M.cost); this.note('back', { s: a.by.id, n: M.cost }); }
      return;
    }
    // a wrong shout may just have finished the very neighbour this was aimed at
    const off = () => this.ended || !a.by.hand.length || (a.to && !a.to.hand.length);
    if (off()) return;
    if (M.stop === 'each') yield* this.shields(a, M);
    else if (M.stop && (yield* this.block(a, M))) { yield { name: 'done', ms: this.times.done }; return; }
    if (off()) return;

    const burned = this.outs + this.seats.reduce((n, s) => n + s.burned.length, 0);
    const r = M.run(this, a);
    if (r?.next) yield* r;
    // a burning card is a picture of its own; everything else gets a moment to be seen
    if (burned === this.outs + this.seats.reduce((n, s) => n + s.burned.length, 0)) yield { name: 'done', ms: this.times.done };
  }

  /* ---------- claims, doubts and stops ---------- */

  /** Everybody in `seats` may answer once or let it go; when all who are here let it go, nobody waits for the clock. */
  window(moment, seats, take) {
    const passed = new Set();
    const settled = () => seats.every(s => s.people.every(p => passed.has(p) || !this.on(p)));
    return {
      ...moment, who: seats.map(s => s.id), passed, settled,
      ask: (s, p, m) => {
        if (!seats.includes(s) || passed.has(p)) return undefined;
        if (m.t !== 'pass') return take(s, p, m);
        passed.add(p);
        return settled() ? { answer: null } : { wait: true };
      },
      late: () => null,
    };
  }

  /**
   * Somebody says who they are (or, for the box, who they are not). True when the claim stands:
   * nobody shouted, or somebody did and was wrong.
   */
  *claim({ seat, person, char, not = false, block = false, a }) {
    const has = () => seat.hand.some(c => c.char === char), lie = () => (not ? has() : !has());
    const claim = { seat: seat.id, person, char, not, block };
    if (this.salfa) {
      const word = this.word();
      yield {
        name: 'salfa', seat: seat.id, claim, ms: this.times.salfa, secret: { [seat.id]: { word } },
        ask: (s, p, m) => (s === seat && m.t === 'told' ? { answer: true } : undefined), late: () => true,
      };
      claim.word = word;
    }
    const hit = yield this.window({ name: 'doubt', claim, ms: this.times.doubt }, this.live().filter(s => s !== seat),
      (s, p, m) => (m.t === 'doubt' ? { answer: { seat: s, person: p } } : undefined));

    if (!hit) {
      if (lie()) {
        if (this.stats[person]) this.stats[person].lies++;
        this.passed.push({ s: seat.id, p: person, c: char, not, block, m: a.move, to: a.to?.id ?? null, by: a.by.id, word: claim.word ?? null, had: seat.hand.map(c => c.char), turn: this.turns });
      }
      return true;
    }

    if (this.stats[hit.person]) this.stats[hit.person].doubts++;
    this.note('doubt', { s: hit.seat.id, p: hit.person, to: seat.id, tp: person });
    const truth = !lie();
    yield {
      name: 'flip', claim, by: hit.seat.id, person: hit.person, truth, ms: this.times.flip,
      ...(not && truth ? { hand: seat.hand.map(c => c.char) } : {}),
      ...(truth ? {} : { nose: person }),
    };
    if (truth) {
      this.note('true', { s: seat.id, p: person, c: char, not });
      // what everybody has seen goes back into the deck
      this.trade(seat, not ? seat.hand : [seat.hand.find(c => c.char === char)]);
      yield* this.burn(hit.seat, 'wrong', { person });
      return true;
    }
    this.hear('lie', person);
    this.note('lie', { s: seat.id, p: person, c: char, not });
    if (!block) CHAR[char].caught?.(this, seat, hit);
    yield* this.burn(seat, 'lie', hit);
    return false;
  }

  /** Which characters of this round can stop a move. */
  stoppers(M) { return this.cast.filter(c => CHAR[c].stops.includes(M.id)); }

  /** One neighbour may stop the move by a claim of their own. True when it is stopped. */
  *block(a, M) {
    const chars = this.stoppers(M);
    const may = (M.stop === 'aim' ? [a.to] : this.live().filter(s => s !== a.by)).filter(s => !this.friends(a.by, s));
    if (!chars.length || !may.length) return false;
    const b = yield this.window({ name: 'block', chars, aimed: M.stop === 'aim', ms: M.stop === 'aim' ? this.times.block : this.times.blockAny }, may,
      (s, p, m) => (m.t === 'block' && chars.includes(m.char) ? { answer: { seat: s, person: p, char: m.char } } : undefined));
    if (!b) return false;
    a.block = b;
    this.note('block', { s: b.seat.id, p: b.person, c: b.char, to: a.by.id, m: a.move });
    if (!(yield* this.claim({ ...b, block: true, a }))) { a.block = null; return false; }
    this.harm('stop', b.person, a.by);
    this.note('stopped', { s: b.seat.id, p: b.person, to: a.by.id, m: a.move, n: this.moves.get(a.move).cost ?? 0 });
    return true;
  }

  /** A move that touches everybody: each may save themselves, and each of those claims can be doubted. */
  *shields(a, M) {
    const chars = this.stoppers(M), may = this.live().filter(s => s !== a.by && s.coins > 0 && !this.friends(a.by, s));
    const said = new Map();
    a.safe = [];
    if (!chars.length || !may.length) return;
    const w = this.window({ name: 'shield', chars, ms: this.times.block }, may, (s, p, m) => {
      if (m.t !== 'block' || !chars.includes(m.char) || said.has(s)) return undefined;
      said.set(s, { person: p, char: m.char });
      s.people.forEach(x => w.passed.add(x));
      return w.settled() ? { answer: null } : { wait: true };
    });
    w.said = said;
    yield w;
    const start = this.seats.indexOf(a.by), order = this.seats.map((_, i) => this.seats[(start + i) % this.seats.length]);
    for (const s of order) {
      const b = said.get(s);
      if (!b || !s.hand.length) continue;
      a.block = { seat: s, ...b };
      this.note('block', { s: s.id, p: b.person, c: b.char, to: a.by.id, m: a.move });
      if (yield* this.claim({ seat: s, ...b, block: true, a })) a.safe.push(s);
      a.block = null;
      if (this.ended || !a.by.hand.length) return;
    }
  }

  /* ---------- from outside ---------- */

  step(answer) {
    const { value: m } = this.run.next(answer);
    this.phase = { ...m, n: ++this.n, flow: this.flow };
    this.flow = [];
    this.changed(true);
  }

  /** Somebody pressed something. Returns why it did not count, or nothing. */
  act(person, m) {
    const seat = this.seatOf(person);
    if (!seat) return 'watch';
    if (m.t === 'spy') return this.spy(seat, m);
    if (m.t === 'rumour') return this.rumour(seat, m);
    if (m.n !== this.phase.n) return 'late';
    const r = this.phase.ask?.(seat, person, m);
    if (!r) return 'no';
    if (r.wait) this.changed(false); else this.step(r.answer);
    return undefined;
  }

  /** The time of this moment is up. */
  late() { if (this.phase.name !== 'over') this.step(this.phase.late?.()); }

  /** Somebody moved away for good. */
  leave(person) {
    const seat = this.seatOf(person), P = this.phase;
    if (!seat) return;
    seat.people = seat.people.filter(p => p !== person);
    if (!seat.people.length) seat.gone = true;
    if (P.name === 'over') return;
    // nobody waits for an answer that cannot come any more
    if (seat.gone && P.seat === seat.id && P.ask && !P.who) this.step(P.late());
    else if (P.settled?.()) this.step(null);
    else this.changed(false);
  }

  /* ---------- neighbours at the shutters ---------- */

  spy(seat, { to }) {
    const s = this.seat(to);
    if (!seat.out || !seat.peeks || this.phase.name === 'over') return 'no';
    if (!s?.hand.length) return 'no';
    seat.peeks--;
    this.saw(seat, s, this.pick(s.hand).char);
    this.note('spy');
    this.changed(false);
    return undefined;
  }
  /** `text` is already cleaned by the room; without it the rumour is one of the ready sentences. */
  rumour(seat, { i, to, c, text }) {
    if (!seat.out || !seat.rumours || this.phase.name === 'over') return 'no';
    if (!text && (!Number.isInteger(i) || i < 0 || i > 20 || !this.seat(to) || !this.cast.includes(c))) return 'no';
    seat.rumours--;
    // who said it is nobody's business, not even in the log
    this.note('rumour', text ? { text } : { i, to, c });
    this.changed(false);
    return undefined;
  }

  /* ---------- what one phone may know ---------- */

  view(person) {
    const P = this.phase, mine = this.seatOf(person), a = this.act_, v = { n: P.n, name: P.name, ms: P.ms ?? 0 };
    for (const k of OPEN) if (P[k] !== undefined) v[k] = P[k];
    if (P.passed?.size) v.passed = [...P.passed];
    if (P.said?.size) v.said = [...P.said.keys()].map(s => s.id);
    if (P.flow.length) v.flow = P.flow;
    if (mine && P.secret?.[mine.id]) v.secret = P.secret[mine.id];
    if (a) {
      v.act = { by: a.by.id, person: a.person, move: a.move, to: a.to?.id ?? null };
      if (a.block) v.act.block = { seat: a.block.seat.id, person: a.block.person, char: a.block.char };
      if (a.safe?.length) v.act.safe = a.safe.map(s => s.id);
    }
    const t = {
      phase: v, turn: this.seats[this.at].id, turns: this.turns, lap: this.lap, deck: this.deck.length, cast: this.cast,
      seats: this.seats.map(s => ({
        id: s.id, people: s.people, folk: s.folk, coins: s.coins, cards: s.hand.length, burned: s.burned, out: s.out,
        ...(this.sides ? { side: s.side } : {}),
      })),
    };
    if (this.sides) t.box = this.box;
    if (mine) {
      t.me = { seat: mine.id, hand: mine.hand.map(({ uid, char }) => ({ uid, char })), seen: mine.seen };
      if (mine.out) Object.assign(t.me, { peeks: mine.peeks, rumours: mine.rumours });
      if (P.name === 'turn' && P.seat === mine.id) Object.assign(t.me, { decider: this.decider(mine), moves: this.options(mine) });
    }
    if (P.name === 'over') Object.assign(t, { winner: this.winner, lies: this.passed, stats: this.stats });
    return t;
  }
}
