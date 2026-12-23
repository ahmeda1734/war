/** A computer player that only reads its own `View`: used for balance runs and to fill an empty chair. */
import type { Action, Event, ItemId, Kind, View } from './rules.ts';

export class Bot {
  private live = 0; private blank = 0;
  private readonly rnd: () => number; private readonly bluff: number; private readonly doubt: number;
  constructor(rnd: () => number, bluff = 0.45, doubt = 0.4) { this.rnd = rnd; this.bluff = bluff; this.doubt = doubt; }
  /** Counts shells like a person who pays attention. */
  watch(events: Event[]) {
    for (const e of events) {
      if (e.e === 'load') { this.live = e.live; this.blank = e.blank; }
      else if (e.e === 'eject' || e.e === 'shot') { if (e.kind === 'live') this.live--; else this.blank--; }
    }
  }
  act(v: View): Action {
    if (v.phase === 'oath') return { k: this.rnd() < this.doubt ? 'call' : 'trust' };
    const me = v.seats[v.you]!; const has = (i: ItemId) => me.items.includes(i);
    const foes = v.seats.map((_, i) => i).filter((i) => i !== v.you && v.seats[i]!.lives > 0);
    const open = foes.filter((i) => !v.seats[i]!.hidden);
    const goal = (open.length ? open : foes).reduce((a, b) => (v.seats[b]!.lives < v.seats[a]!.lives ? b : a));
    const p = v.knows ? (v.knows === 'live' ? 1 : 0) : this.live / Math.max(1, this.live + this.blank);
    if (has('tea') && me.lives < me.max) return { k: 'use', item: 'tea' };
    if (p > 0 && p < 1 && has('eye')) return { k: 'use', item: 'eye' };
    if (v.knows && !v.sworn && this.rnd() < 0.6) {
      const lie = this.rnd() < this.bluff; const other: Kind = v.knows === 'live' ? 'blank' : 'live';
      return { k: 'swear', says: lie ? other : v.knows };
    }
    const free = foes.find((i) => !v.seats[i]!.tied);
    if (has('beads') && free !== undefined && v.left > 1) return { k: 'use', item: 'beads', at: v.seats[goal]!.tied ? free : goal };
    if (p > 0 && p < 0.5 && has('can') && !v.knows) return { k: 'use', item: 'can' };
    if (v.knows === 'blank' && has('domino') && v.left > 1 && this.live / Math.max(1, this.live + this.blank - 1) > 0.6) return { k: 'use', item: 'domino' };
    if (p >= 0.5) {
      if (p >= 0.75 && has('powder') && !v.hot && v.seats[goal]!.lives > 1) return { k: 'use', item: 'powder' };
      if (has('smoke') && !me.hidden) return { k: 'use', item: 'smoke' };
      return { k: 'shoot', at: goal };
    }
    return { k: 'shoot', at: v.you };
  }
}
