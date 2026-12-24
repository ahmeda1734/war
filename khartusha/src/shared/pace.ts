/** How long each event is shown, in milliseconds. The server waits this long before the next move; the pictures fit inside it (measured: `npm run pace`). */
import type { Event, ItemId } from '../sim/rules.ts';

export const USE_MS: Record<ItemId, number> = { eye: 2000, lighter: 3050, can: 2100, saw: 4900, beads: 3050, hook: 1150, coin: 2950, cup: 2500, drug: 2400, spoon: 2800, smoke: 2500, dice: 3050, domino: 2250 };
/** A lighter that goes off the table. */
const THROW_MS = 2600;
const LOAD = [11_100, 12_100, 13_100, 14_800, 15_150, 16_050, 16_950];
export function pace(e: Event, next?: Event): number {
  switch (e.e) {
    case 'round': return 3400;
    case 'load': return LOAD[Math.min(8, Math.max(2, e.live + e.blank)) - 2]!;
    // people bring their things at the same time: see `paceAll`
    case 'deal': return 950 + e.items.length * 1070;
    case 'turn': return 450;
    case 'freed': return 1150;
    case 'use': return e.off ? THROW_MS : USE_MS[e.item];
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
/** Several things that everybody gets one after the other take as long as the longest row of them. */
export const paceAll = (ev: Event[]) => { let sum = 0, row = 0; ev.forEach((e, i) => { const t = pace(e, ev[i + 1]); if (e.e !== 'deal') { sum += t; return; } row = Math.max(row, t); if (ev[i + 1]?.e !== 'deal') { sum += row; row = 0; } }); return sum / tempo.k; };
/** Thinking time before somebody else plays for you. */
export const TURN_MS = 60_000, OATH_MS = 14_000;
