// A game without a referee, for people on a call: every phone asks its own player, and the app leads.
//
//   cards → night → talk → vote → count → night …        end: the last morning, before all cards are opened
//
// Nobody waits for ever: every stage has a clock, and it goes on earlier as soon as everybody who is here is done.
import { mob } from '../public/js/shared/roles.js';
import { pick, shuffle } from './dice.js';
import { YES, decided } from './night.js';

export const TIMES = { cards: 90_000, night: 75_000, vote: 60_000, count: 25_000, end: 14_000 };
/** A dark phone is waited for this long. */
export const NAP = 20_000;
const BEAT = 900;    // from the last press to what comes next
const ALONE = 8_000; // the longest stage when only pretend players are still alive

export class Auto {
  constructor(game) {
    Object.assign(this, { game, stage: null, ready: new Set(), votes: {}, tally: null, round: 1 });
  }

  /* ---------- the clock ---------- */

  go(stage, ms = TIMES[stage]) {
    const { game } = this;
    Object.assign(this, { stage, ready: new Set(), leaving: false });
    if (stage === 'vote') this.votes = {};
    if (!this.needed().length) ms = Math.min(ms, ALONE);
    game.timer = { total: ms, left: ms, end: game.clock.now() + ms };
    this.later(ms);
  }
  later(ms) {
    const { clock, changed } = this.game;
    clock.clear(this.t);
    this.t = clock.set(() => { this.next(); changed(); }, ms);
  }
  stop() { this.game.clock.clear(this.t); }

  /** Whom this stage waits for: people whose phone is awake. */
  needed() {
    const { game } = this, here = game.list.filter(s => s.card && !s.bot && (s.on || game.clock.now() - s.off < NAP));
    if (this.stage === 'cards') return here;
    return here.filter(s => !s.dead && !(this.stage === 'vote' && s.gone));
  }
  done(s) {
    if (!this.needed().includes(s)) return;
    this.ready.add(s.id);
    this.settle();
  }
  /** Everybody is done? For going from talking to voting more than half is enough. */
  settle() {
    const need = this.needed(), k = need.filter(s => this.ready.has(s.id)).length;
    if (this.leaving || !need.length || !(this.stage === 'talk' ? k * 2 > need.length : k === need.length)) return;
    this.leaving = true;
    this.later(BEAT);
  }

  next() {
    const { game, stage } = this;
    if (stage === 'cards') game.dusk();
    else if (stage === 'night') this.wake();
    else if (stage === 'talk') this.go('vote');
    else if (stage === 'vote') this.close();
    else if (this.over()) return;
    else if (this.round < game.rounds) { this.round++; this.go('vote'); }
    else game.dusk();
  }
  over() {
    const win = decided(this.game.list, this.game.gangs);
    if (win) this.game.finish(win);
    return !!win;
  }

  /* ---------- the night ---------- */

  /** A pretend player has a think. */
  dream(step) {
    const { game } = this, { rng } = game, rare = ['power', 'cure', 'poison', 'sniper', 'inspector', 'trouble'].includes(step.kind);
    if (rare && rng() < 0.65) return [];
    if (step.yes) return [YES];
    return shuffle(game.list.filter(s => s.card && !s.dead && !step.ban[s.id] && !(step.kind === 'mafia' && mob(s.card.role) && s.card.gang === step.gang)), rng).slice(0, step.count).map(s => s.id);
  }
  /** The night is over. Pretend players have only chosen where nobody else has. */
  wake() {
    const { game } = this, steps = game.steps(), picks = game.picks(steps);
    for (const step of steps) if (step.pick && !picks[step.id] && step.who.some(id => game.who(id).bot)) { const ids = this.dream(step); if (ids.length) picks[step.id] = ids; }
    game.dawn(steps, picks);
    this.round = 1;
    if (decided(game.list, game.gangs)) this.go('end'); else this.go('talk', game.set.talk * 60_000);
  }

  /* ---------- the vote ---------- */

  /** `id`: who shall go; null for nobody. */
  vote(s, id) {
    const { game } = this, role = s.card?.role;
    if (this.stage !== 'vote' || !role || s.dead || s.gone) return;
    if (id == null) { if (role === 'fool') game.oops('إنت الغشيم، لازم تصوّت على أحد.'); }
    else {
      const x = game.aim(id, 'card');
      if (role === 'dove') game.oops('إنت المسالم، ما تصوّت على أحد.');
      if (x === s) game.oops('على نفسك؟ مو لهالدرجة.');
      if (x.dead || x.gone) game.oops('هذا مو بالگعدة اليوم.');
    }
    this.votes[s.id] = id ?? null;
    this.done(s);
  }
  /** Counts: { votes: { who: whom or null }, n, none, out: who goes or null, why, for: who was meant, fell: everybody it cost, like game.news }. */
  close() {
    const { game } = this, { rng } = game, here = game.list.filter(s => s.card && !s.dead && !s.gone), votes = {}, n = {}, news = game.news.length;
    let none = 0;
    for (const s of here) {
      const { role } = s.card, others = here.filter(x => x !== s && !(mob(role) && mob(x.card.role)));
      const any = () => pick(others.length ? others : here.filter(x => x !== s), rng)?.id ?? null;
      let v = this.votes[s.id] ?? null;
      if (role === 'dove') v = null;
      else if (!v && (role === 'fool' || (s.bot && rng() < 0.8))) v = any();
      if (v && !here.some(x => x.id === v)) v = null; // he has left in the meantime
      votes[s.id] = v;
      const weight = role === 'mayor' ? 2 : 1;
      if (v) n[v] = (n[v] ?? 0) + weight; else none += weight;
    }
    const top = Math.max(0, ...Object.values(n)), first = Object.keys(n).filter(id => n[id] === top);
    let out = null, why = 'none';
    if (top > none) {
      if (first.length === 1) [out, why] = [first[0], 'vote'];
      else { out = here.find(s => s.card.role === 'goat')?.id ?? null; why = out ? 'goat' : 'tie'; }
    }
    this.tally = { votes, n, none, why, out, ...(out && game.expel(game.who(out), why)), fell: game.news.slice(news) };
    this.go('count');
  }
  /** Somebody has blown himself up: no vote any more today. */
  boom(s, fell) {
    this.tally = { votes: {}, n: {}, none: 0, why: 'boom', out: fell[1]?.id ?? null, by: s.id, fell };
    this.round = this.game.rounds;
    this.go('count');
  }

  /* ---------- what one phone hears of all this ---------- */

  view(s) {
    const need = this.needed(), v = { stage: this.stage, done: this.ready.has(s.id), k: need.filter(x => this.ready.has(x.id)).length, of: need.length };
    const plays = s.card && !s.dead;
    if (this.stage === 'vote' || this.stage === 'count') v.round = [this.round, this.game.rounds];
    if (this.stage === 'vote') {
      if (plays && !s.gone) v.vote = { mine: this.votes[s.id], only: { fool: 'some', dove: 'none' }[s.card.role] ?? null };
    }
    if (this.stage === 'count') v.tally = this.tally;
    return v;
  }
}
