/** A computer player that only reads its own `View`: used for balance runs, to fill an empty chair, and for whoever lost the line. */
import type { Action, Event, ItemId, View } from './rules.ts';

const WANTED: ItemId[] = ['saw', 'eye', 'lighter', 'beads', 'coin', 'can', 'cup', 'smoke', 'drug', 'domino', 'dice', 'spoon'];
export class Bot {
  private live = 0; private blank = 0;
  private readonly rnd: () => number; private readonly bluff: number; private readonly doubt: number;
  constructor(rnd: () => number, bluff = 0.45, doubt = 0.4) { this.rnd = rnd; this.bluff = bluff; this.doubt = doubt; }
  /** Counts shells like a person who pays attention. After a coin only the odds are left, so the counts may be fractions. */
  watch(events: Event[]) {
    for (const e of events) {
      if (e.e === 'load') { this.live = e.live; this.blank = e.blank; }
      else if (e.e === 'eject' || e.e === 'shot') { if (e.kind === 'live') this.live = Math.max(0, this.live - 1); else this.blank = Math.max(0, this.blank - 1); }
      else if (e.e === 'use' && e.item === 'coin') { const d = 1 - 2 * (this.live / Math.max(1, this.live + this.blank)); this.live += d; this.blank -= d; }
    }
  }
  act(v: View): Action {
    if (v.phase === 'oath') return { k: this.rnd() < this.doubt ? 'call' : 'trust' };
    const me = v.seats[v.you]!; const has = (i: ItemId) => me.items.includes(i);
    const foes = v.seats.map((_, i) => i).filter((i) => i !== v.you && v.seats[i]!.lives > 0);
    const open = foes.filter((i) => !v.seats[i]!.hidden);
    const goal = (open.length ? open : foes).reduce((a, b) => (v.seats[b]!.lives < v.seats[a]!.lives ? b : a));
    const knows = v.notes[0] ?? null; const p = knows ? (knows === 'live' ? 1 : 0) : Math.min(1, this.live / Math.max(1, this.live + this.blank)); const sure = p === 0 || p === 1;
    if (has('lighter') && me.lives < me.max) return { k: 'use', item: 'lighter' };
    // before somebody hooks it who has a dead candle
    if (has('lighter') && foes.some((i) => v.seats[i]!.items.includes('hook') && v.seats[i]!.lives < v.seats[i]!.max) && this.rnd() < 0.35) return { k: 'use', item: 'lighter' };
    if (has('drug') && me.lives > 1 && me.max - me.lives >= 2) return { k: 'use', item: 'drug' };
    if (has('hook')) for (const want of WANTED) { const from = foes.find((i) => v.seats[i]!.items.includes(want)); if (from !== undefined) return { k: 'use', item: 'hook', at: from, take: want }; }
    if (!sure && has('eye')) return { k: 'use', item: 'eye' };
    if (has('cup') && v.left > 2) return { k: 'use', item: 'cup' };
    if (knows && !v.sworn && this.rnd() < 0.6) { const lie = this.rnd() < this.bluff; return { k: 'swear', says: lie === (knows === 'live') ? 'blank' : 'live' }; }
    const free = foes.filter((i) => !v.seats[i]!.tied && !v.seats[i]!.spared);
    if (has('beads') && free.length && v.left > 1) return { k: 'use', item: 'beads', at: free.includes(goal) ? goal : free[0]! };
    if (has('spoon') && foes.length > 1 && this.rnd() < 0.3) return { k: 'use', item: 'spoon' };
    if (has('coin') && p < 0.4) return { k: 'use', item: 'coin' };
    if (p > 0 && p < 0.5 && has('can')) return { k: 'use', item: 'can' };
    if (knows === 'blank' && has('domino') && v.left > 1 && this.live / Math.max(1, this.live + this.blank - 1) > 0.6) return { k: 'use', item: 'domino' };
    if (p >= 0.5) {
      if (p >= 0.75 && has('saw') && !v.hot && v.seats[goal]!.lives > 1) return { k: 'use', item: 'saw' };
      if (has('smoke') && !me.hidden) return { k: 'use', item: 'smoke' };
      return { k: 'shoot', at: goal };
    }
    return { k: 'shoot', at: v.you };
  }
}
