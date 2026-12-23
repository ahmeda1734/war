/** How long each event is shown, in milliseconds. The server waits this long before the next move; the pictures fit inside it. */
import type { Event, ItemId } from '../sim/rules.ts';

export const USE_MS: Record<ItemId, number> = { eye: 1500, tea: 2100, can: 1500, saw: 3000, beads: 1900, hook: 900, coin: 2200, cup: 1800, drug: 1900, spoon: 1900, smoke: 2000, dice: 1900, domino: 1800 };
export function pace(e: Event): number {
  switch (e.e) {
    case 'round': return 3200;
    case 'load': return 3400 + (e.live + e.blank) * 160;
    case 'deal': return 500 + e.items.length * 170;
    case 'turn': return 450;
    case 'freed': return 1300;
    case 'use': return USE_MS[e.item];
    case 'peek': return e.kind ? 3000 : 2200;
    case 'fate': return e.kind ? 2600 : 900;
    case 'steal': return 1500;
    case 'dose': return 1500;
    case 'eject': return 1900;
    case 'shot': return e.kind === 'live' ? (e.missed ? 4600 : 5400) : 4100;
    case 'out': return 2600;
    case 'swear': return 900;
    case 'judge': return 3000;
    case 'win': return e.match ? 4200 : 3000;
  }
}
/** Tests play faster: `k` times. Always 1 for people. */
export const tempo = { k: 1 };
export const paceAll = (ev: Event[]) => ev.reduce((s, e) => s + pace(e), 0) / tempo.k;
/** Thinking time before somebody else plays for you. */
export const TURN_MS = 60_000, OATH_MS = 14_000;
