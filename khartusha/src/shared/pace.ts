/** How long each event is shown, in milliseconds. The server waits this long before the next move; the pictures fit inside it (measured: `npm run pace`). */
import type { Event, ItemId } from '../sim/rules.ts';

export const USE_MS: Record<ItemId, number> = { eye: 2000, lighter: 3050, can: 2100, saw: 4900, beads: 3050, hook: 1150, coin: 2950, cup: 2500, drug: 2400, spoon: 2800, smoke: 2500, dice: 3050, domino: 2250 };
export function pace(e: Event, next?: Event): number {
  switch (e.e) {
    case 'round': return 3400;
    case 'load': { const n = e.live + e.blank; return 8900 + n * (n > 5 ? 750 : 850); }
    case 'deal': return 460 + e.items.length * 230;
    case 'turn': return 450;
    case 'freed': return 1150;
    case 'use': return USE_MS[e.item];
    case 'peek': return e.kind ? 4300 : 3350;
    case 'fate': return e.kind ? 2600 : 1550;
    case 'steal': return 1700;
    case 'dose': return 1400;
    case 'eject': return 2950;
    // whoever dies sees more of it than the others; he has the time to catch up
    case 'shot': return e.kind === 'live' ? (e.missed ? 8800 : next?.e === 'out' ? 7800 : 10600) : 8450;
    case 'out': return 3150;
    case 'swear': return 1100;
    case 'judge': return 3000;
    case 'win': return e.match ? 3800 : 2700;
  }
}
/** Tests play faster: `k` times. Always 1 for people. */
export const tempo = { k: 1 };
export const paceAll = (ev: Event[]) => ev.reduce((s, e, i) => s + pace(e, ev[i + 1]), 0) / tempo.k;
/** Thinking time before somebody else plays for you. */
export const TURN_MS = 60_000, OATH_MS = 14_000;
