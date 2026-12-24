/**
 * The rules of the table. No drawing, no network, no clock: the server owns one `Game`,
 * feeds it actions and sends each seat only what `viewFor` / `eventsFor` let it know.
 */
export type Kind = 'live' | 'blank';
export type ItemId = 'eye' | 'lighter' | 'can' | 'saw' | 'beads' | 'hook' | 'coin' | 'cup' | 'drug' | 'spoon' | 'smoke' | 'dice' | 'domino';
export const ITEM_IDS: readonly ItemId[] = ['eye', 'lighter', 'can', 'saw', 'beads', 'hook', 'coin', 'cup', 'drug', 'spoon', 'smoke', 'dice', 'domino'];
export const MIN_SEATS = 2;
export const MAX_SEATS = 6;
export const MAX_ITEMS = 8;
/** Candles each seat starts a round with, and items dealt at every load of that round. */
export const ROUNDS = [{ lives: 3, items: 2 }, { lives: 4, items: 3 }, { lives: 5, items: 4 }] as const;
/** How often each item turns up. The spoon means nothing between two people, so it is never dealt to two. */
export const WEIGHT: Record<ItemId, number> = { eye: 5, lighter: 4, can: 4, saw: 4, beads: 3, hook: 3, coin: 3, cup: 3, drug: 2, spoon: 2, smoke: 2, dice: 2, domino: 2 };
/** The saw at a table for two, for three, for four and more: with every chair there are more candles to put out, and it comes more often. */
const SAWS = [WEIGHT.saw, 7, 9];

export interface Seat {
  name: string;
  lives: number;
  max: number;
  items: ItemId[];
  /** the next shot aimed at this seat by somebody else goes into the smoke */
  hidden: boolean;
  /** hands tied: the next turn is lost */
  tied: boolean;
  /** just lost a turn: nobody may tie this seat again before it has played */
  spared: boolean;
  wins: number;
  /** what this seat has learned about each shell, first to last; as long as `shells` */
  notes: (Kind | null)[];
}
export interface Oath { by: number; says: Kind; trusted: number[] }
export interface Game {
  seats: Seat[];
  shells: Kind[];
  /** what was shown when the gun was loaded */
  loaded: { live: number; blank: number };
  round: number;
  toWin: number;
  turn: number;
  /** which way the turn goes round */
  dir: 1 | -1;
  phase: 'turn' | 'oath' | 'over';
  oath: Oath | null;
  /** one oath for each shell */
  sworn: boolean;
  /** the next live shell puts out two candles */
  hot: boolean;
  winner: number;
  rng: number;
}
export type Action =
  | { k: 'shoot'; at: number }
  | { k: 'use'; item: ItemId; at?: number; take?: ItemId }
  | { k: 'swear'; says: Kind }
  | { k: 'call' }
  | { k: 'trust' };
export type Event =
  | { e: 'round'; round: number; lives: number }
  | { e: 'load'; live: number; blank: number }
  | { e: 'deal'; seat: number; items: ItemId[] }
  | { e: 'turn'; seat: number }
  | { e: 'freed'; seat: number }
  /** `off`: thrown off the table, because it was a lighter and every candle of his was burning */
  | { e: 'use'; seat: number; item: ItemId; at?: number; off?: true }
  | { e: 'peek'; seat: number; kind?: Kind }
  /** `pos` 0: the cup was empty, nothing comes after the next shell */
  | { e: 'fate'; seat: number; pos?: number; kind?: Kind }
  | { e: 'steal'; seat: number; from: number; item: ItemId }
  | { e: 'dose'; seat: number; good: boolean; candles: number }
  | { e: 'eject'; kind: Kind }
  | { e: 'shot'; by: number; at: number; kind: Kind; hurt: number; missed: boolean }
  | { e: 'out'; seat: number }
  | { e: 'swear'; seat: number; says: Kind }
  | { e: 'judge'; by: number; caller: number; says: Kind; truth: Kind; loser: number; cost: 'candle' | 'items' | 'none'; stole: ItemId | null; from: number }
  | { e: 'win'; seat: number; match: boolean };

export class RuleError extends Error {}
const no = (why: string): never => { throw new RuleError(why); };

function rand(g: Game): number {
  g.rng = (g.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(g.rng ^ (g.rng >>> 15), 1 | g.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (g: Game, n: number) => Math.floor(rand(g) * n);
function shuffle(g: Game, a: Kind[]) { for (let i = a.length - 1; i > 0; i--) { const j = pick(g, i + 1); [a[i], a[j]] = [a[j]!, a[i]!]; } }
function drawItem(g: Game): ItemId {
  const bag = alive(g).length > 2 ? ITEM_IDS : ITEM_IDS.filter((i) => i !== 'spoon');
  const w = (i: ItemId) => (i === 'saw' ? SAWS[Math.min(g.seats.length - MIN_SEATS, SAWS.length - 1)]! : WEIGHT[i]);
  let r = rand(g) * bag.reduce((s, i) => s + w(i), 0);
  for (const i of bag) if ((r -= w(i)) < 0) return i;
  return 'eye';
}

export const alive = (g: Game) => g.seats.map((_, i) => i).filter((i) => g.seats[i]!.lives > 0);
const flip = (k: Kind): Kind => (k === 'live' ? 'blank' : 'live');
const forget = (g: Game) => { for (const s of g.seats) s.notes = g.shells.map(() => null); g.sworn = false; };

export function newGame(names: string[], seed: number, toWin = 2): { game: Game; events: Event[] } {
  if (names.length < MIN_SEATS || names.length > MAX_SEATS) no('seats');
  const g: Game = {
    seats: names.map((name) => ({ name, lives: 0, max: 0, items: [], hidden: false, tied: false, spared: false, wins: 0, notes: [] })),
    shells: [], loaded: { live: 0, blank: 0 }, round: -1, toWin, turn: 0, dir: 1, phase: 'turn', oath: null, sworn: false, hot: false, winner: -1, rng: seed | 0,
  };
  g.turn = pick(g, names.length);
  const events: Event[] = [];
  startRound(g, events);
  return { game: g, events };
}
function startRound(g: Game, out: Event[]) {
  g.round++;
  const { lives } = ROUNDS[Math.min(g.round, ROUNDS.length - 1)]!;
  for (const s of g.seats) Object.assign(s, { lives, max: lives, items: [], hidden: false, tied: false, spared: false, notes: [] });
  g.hot = false; g.dir = 1; g.phase = 'turn'; g.oath = null;
  out.push({ e: 'round', round: g.round, lives });
  load(g, out);
  out.push({ e: 'turn', seat: g.turn });
}
function load(g: Game, out: Event[]) {
  const n = alive(g).length;
  const total = Math.min(8, 2 + pick(g, 5) + (n > 2 ? 1 + pick(g, 2) : 0));
  // about half are live; always at least one of each, never more than one above half
  const live = Math.max(1, Math.min(total - 1, Math.floor(total / 2) + (rand(g) < 0.35 ? (rand(g) < 0.5 ? 1 : -1) : 0)));
  g.shells = [...Array<Kind>(live).fill('live'), ...Array<Kind>(total - live).fill('blank')];
  g.loaded = { live, blank: total - live };
  shuffle(g, g.shells); forget(g); g.hot = false;
  out.push({ e: 'load', live, blank: total - live });
  const count = ROUNDS[Math.min(g.round, ROUNDS.length - 1)]!.items;
  for (const i of alive(g)) {
    const s = g.seats[i]!; const got: ItemId[] = [];
    while (got.length < count && s.items.length < MAX_ITEMS) { const it = drawItem(g); got.push(it); s.items.push(it); }
    if (got.length) out.push({ e: 'deal', seat: i, items: got });
  }
}
function nextTurn(g: Game, out: Event[]) {
  if (!g.shells.length) load(g, out);
  for (let hop = 0; hop < g.seats.length * 2; hop++) {
    g.turn = (g.turn + g.dir + g.seats.length) % g.seats.length;
    const s = g.seats[g.turn]!;
    if (s.lives <= 0) continue;
    if (s.tied) { s.tied = false; s.spared = true; out.push({ e: 'freed', seat: g.turn }); continue; }
    s.hidden = false; s.spared = false; // smoke lasts until your own turn comes back
    break;
  }
  out.push({ e: 'turn', seat: g.turn });
}
/** Puts candles out; true when that ended the round. */
function hurt(g: Game, i: number, n: number, out: Event[]): boolean {
  const s = g.seats[i]!;
  s.lives = Math.max(0, s.lives - n);
  if (s.lives > 0) return false;
  s.items = []; s.hidden = false; s.tied = false; s.spared = false;
  out.push({ e: 'out', seat: i });
  const left = alive(g);
  if (left.length > 1) return false;
  const w = left[0]!;
  const match = ++g.seats[w]!.wins >= g.toWin;
  out.push({ e: 'win', seat: w, match });
  if (match) { g.phase = 'over'; g.winner = w; return true; }
  g.turn = i; // whoever fell last opens the next round
  startRound(g, out);
  return true;
}
function eject(g: Game): Kind { const k = g.shells.shift()!; for (const s of g.seats) s.notes.shift(); g.sworn = false; return k; }

export function act(g: Game, seat: number, a: Action): Event[] {
  const out: Event[] = [];
  const me = g.seats[seat] ?? no('seat');
  if (g.phase === 'over') no('over');
  if (me.lives <= 0) no('out');

  if (a.k === 'call' || a.k === 'trust') {
    const o = g.oath;
    if (g.phase !== 'oath' || !o || o.by === seat || o.trusted.includes(seat)) return no('oath');
    if (a.k === 'call') judge(g, seat, out);
    else { o.trusted.push(seat); if (o.trusted.length >= alive(g).length - 1) judge(g, -1, out); }
    return out;
  }
  if (g.phase !== 'turn' || g.turn !== seat) no('turn');

  if (a.k === 'swear') {
    if (!me.notes[0] || g.sworn) no('swear');
    if (a.says !== 'live' && a.says !== 'blank') no('swear');
    g.sworn = true; g.phase = 'oath'; g.oath = { by: seat, says: a.says, trusted: [] };
    out.push({ e: 'swear', seat, says: a.says });
    return out;
  }
  if (a.k === 'use') {
    const slot = me.items.indexOf(a.item);
    if (slot < 0) no('item');
    const target = a.at === undefined ? undefined : g.seats[a.at];
    if ((a.item === 'beads' || a.item === 'hook') && (!target || a.at === seat || target.lives <= 0)) no('target');
    if (a.item === 'beads' && (target!.tied || target!.spared)) no('target');
    if (a.item === 'hook' && (!a.take || a.take === 'hook' || !target!.items.includes(a.take))) no('take');
    if (a.item === 'drug' && me.lives >= me.max) no('full');
    if (a.item === 'saw' && g.hot) no('hot');
    if (a.item === 'smoke' && me.hidden) no('hidden');
    if (a.item === 'spoon' && alive(g).length < 3) no('two');
    const off = a.item === 'lighter' && me.lives >= me.max; // nothing to light: then nobody else shall have it either
    me.items.splice(slot, 1);
    out.push(target && (a.item === 'beads' || a.item === 'hook') ? { e: 'use', seat, item: a.item, at: a.at! } : { e: 'use', seat, item: a.item, ...(off && { off }) });
    switch (a.item) {
      case 'eye': me.notes[0] = g.shells[0]!; out.push({ e: 'peek', seat, kind: g.shells[0]! }); break;
      case 'lighter': if (!off) me.lives++; break;
      case 'beads': target!.tied = true; break;
      case 'saw': g.hot = true; break;
      case 'hook': target!.items.splice(target!.items.indexOf(a.take!), 1); me.items.push(a.take!); out.push({ e: 'steal', seat, from: a.at!, item: a.take! }); break;
      case 'coin': g.shells[0] = flip(g.shells[0]!); for (const s of g.seats) if (s.notes[0]) s.notes[0] = flip(s.notes[0]); g.sworn = false; break;
      case 'cup': { if (g.shells.length < 2) { out.push({ e: 'fate', seat, pos: 0 }); break; } const pos = 1 + pick(g, g.shells.length - 1); me.notes[pos] = g.shells[pos]!; out.push({ e: 'fate', seat, pos, kind: g.shells[pos]! }); break; }
      case 'spoon': g.dir = g.dir === 1 ? -1 : 1; break;
      case 'drug': {
        if (rand(g) < 0.5) { const n = Math.min(2, me.max - me.lives); me.lives += n; out.push({ e: 'dose', seat, good: true, candles: n }); break; }
        out.push({ e: 'dose', seat, good: false, candles: 1 });
        if (!hurt(g, seat, 1, out) && me.lives <= 0) nextTurn(g, out);
        break;
      }
      case 'smoke': me.hidden = true; break;
      case 'can': out.push({ e: 'eject', kind: eject(g) }); if (!g.shells.length) { load(g, out); out.push({ e: 'turn', seat }); } break;
      case 'dice': shuffle(g, g.shells); forget(g); break;
      case 'domino': { const n = g.shells.length - 1; for (const a of [g.shells, ...g.seats.map((s) => s.notes)]) [a[0], a[n]] = [a[n]!, a[0]!]; g.sworn = false; break; }
    }
    return out;
  }
  if (a.k === 'shoot') {
    const target = g.seats[a.at];
    if (!target || target.lives <= 0) return no('target');
    const kind = eject(g);
    const missed = a.at !== seat && target.hidden;
    if (missed) target.hidden = false;
    const n = kind === 'live' && !missed ? (g.hot ? 2 : 1) : 0;
    g.hot = false;
    out.push({ e: 'shot', by: seat, at: a.at, kind, hurt: Math.min(n, target.lives), missed });
    if (n && hurt(g, a.at, n, out)) return out;
    if (kind === 'blank' && a.at === seat) { if (!g.shells.length) load(g, out); out.push({ e: 'turn', seat }); } // brave: go again
    else nextTurn(g, out);
    return out;
  }
  return no('action');
}

/**
 * Nobody called: a true oath changes nothing, a lie steals an item.
 * Called: the one who was wrong pays a candle. A last candle is never taken this way; the items go instead.
 */
function judge(g: Game, caller: number, out: Event[]) {
  const o = g.oath!; const truth = g.shells[0]!; const lied = o.says !== truth;
  g.oath = null; g.phase = 'turn';
  const ev: Extract<Event, { e: 'judge' }> = { e: 'judge', by: o.by, caller, says: o.says, truth, loser: -1, cost: 'none', stole: null, from: -1 };
  out.push(ev);
  if (caller < 0) {
    if (!lied) return;
    const rich = alive(g).filter((i) => i !== o.by && g.seats[i]!.items.length);
    const me = g.seats[o.by]!;
    if (rich.length && me.items.length < MAX_ITEMS) {
      const from = rich[pick(g, rich.length)]!; const bag = g.seats[from]!.items;
      ev.stole = bag.splice(pick(g, bag.length), 1)[0]!; ev.from = from; me.items.push(ev.stole);
    }
    return;
  }
  ev.loser = lied ? o.by : caller;
  const s = g.seats[ev.loser]!;
  if (s.lives > 1) { ev.cost = 'candle'; s.lives--; } else { ev.cost = 'items'; s.items = []; }
}
/** The server's clock ran out on an oath: whoever said nothing believed it. */
export function closeOath(g: Game): Event[] { const out: Event[] = []; if (g.phase === 'oath') judge(g, -1, out); return out; }

/** What one seat may see. The order of the shells never leaves the server. */
export interface View {
  seats: Omit<Seat, 'notes'>[];
  you: number;
  /** what you know of each shell, first to last */
  notes: (Kind | null)[];
  left: number;
  loaded: Game['loaded'];
  round: number; toWin: number; turn: number; dir: 1 | -1; phase: Game['phase']; oath: Oath | null; sworn: boolean; hot: boolean; winner: number;
}
export function viewFor(g: Game, you: number): View {
  return {
    seats: g.seats.map(({ notes: _n, ...s }) => ({ ...s, items: [...s.items] })),
    you, notes: [...(g.seats[you]?.notes ?? [])], left: g.shells.length, loaded: { ...g.loaded },
    round: g.round, toWin: g.toWin, turn: g.turn, dir: g.dir, phase: g.phase, oath: g.oath && { ...g.oath, trusted: [...g.oath.trusted] }, sworn: g.sworn, hot: g.hot, winner: g.winner,
  };
}
export const eventsFor = (events: Event[], you: number): Event[] =>
  events.map((e) => ((e.e === 'peek' || e.e === 'fate') && e.seat !== you ? { e: e.e, seat: e.seat } : e));
