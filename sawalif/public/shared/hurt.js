// What a slipper, a tomato or a rose does to a face. The server decides it with strike() and tells every
// phone, so the whole street sees the same black eye; the phones only draw it (art/hurt.js) and laugh.
//
// A face carries its marks as a short string, one letter per mark, oldest first:
//   s a slipper on the head     k a slipper hanging from a long nose     e a black eye
//   t tomato     b a lump with a plaster, when a pile of slippers has come down     r a rose behind the ear
const MAX = { s: 3, k: 1, e: 2, t: 4, b: 1, r: 1 };
export const THROWN = ['slipper', 'tomato', 'rose'];

export const many = (marks, k) => { let n = 0; for (const x of marks) if (x === k) n++; return n; };

/**
 * One throw. Returns the new marks and `did`: the letter of the new mark, '-' and a letter when a rose took one
 * away, 'x' when the pile of slippers came down, or '' when there was nothing left to do.
 */
export function strike(marks, what, nose = 0, rng = Math.random) {
  const room = k => many(marks, k) < MAX[k];
  if (what === 'rose') {
    // first aid: the newest mark heals first. On a clean face the flower stays.
    const i = [...marks].findLastIndex(k => k !== 'r');
    if (i >= 0) return { marks: marks.slice(0, i) + marks.slice(i + 1), did: `-${marks[i]}` };
    return room('r') ? { marks: `${marks}r`, did: 'r' } : { marks, did: '' };
  }
  const rest = marks.replace('r', ''); // no flower survives a slipper
  const add = k => ({ marks: rest + k, did: k });
  if (what === 'tomato') return room('t') ? add('t') : { marks: rest, did: '' };

  const s = many(marks, 's'), e = many(marks, 'e');
  const list = [['k', nose >= 2 && room('k') ? 4 : 0], ['s', s === 0 ? 3 : s < 3 ? 1.4 : 0], ['e', e === 0 ? 2.4 : e < 2 ? 1 : 0], ['x', s === 3 ? 2 : 0]];
  let x = rng() * list.reduce((sum, [, w]) => sum + w, 0);
  const k = list.find(([, w]) => (x -= w) < 0)?.[0] ?? list.findLast(([, w]) => w)[0];
  if (k !== 'x') return add(k);
  const down = rest.replaceAll('s', '');
  return { marks: many(down, 'b') < MAX.b ? `${down}b` : down, did: 'x' };
}

/** Everybody washes before a new round. */
export const wash = () => '';
