// Every character lives in its own file: name, moves, what it stops, the rule in words and the drawing.
// To add one: write its file, import it here and put it in the list. Nothing else has to change.
import shaykh from './shaykh.js';
import harami from './harami.js';
import harbaka from './harbaka.js';
import mtayrchi from './mtayrchi.js';
import hajjiya from './hajjiya.js';
import muwallida from './muwallida.js';
import mudharib from './mudharib.js';
import wasta from './wasta.js';
import khattaba from './khattaba.js';

export const ALL = [shaykh, harami, harbaka, mtayrchi, hajjiya, muwallida, mudharib, wasta, khattaba];
export const CHAR = Object.fromEntries(ALL.map(c => [c.id, c]));
/** The five everybody starts with. */
export const BASE = ['shaykh', 'harami', 'harbaka', 'mtayrchi', 'hajjiya'];

/** «الشخصيات تتبدل»: whoever hits and whoever stops him always play; one deals in cards, two deal in money. */
export function newCast(rng = Math.random) {
  const some = (kind, n) => {
    const list = ALL.filter(c => c.kind === kind).map(c => c.id);
    while (list.length > n) list.splice(Math.floor(rng() * list.length), 1);
    return list;
  };
  return [...some('money', 2), 'harbaka', ...some('cards', 1), 'hajjiya'];
}
