// What a hit does to a face. The server decides it with strike() and tells every phone, so the whole
// room sees the same black eye; the phones only draw it (faces.js), let it fly (throw.js) and laugh (hits.js).
//
// A face carries its marks as a short string, one letter per mark, oldest first:
//   h the hat flew off      s a slipper sits on the head     e a black eye     n a swollen nose
//   m moustache: crooked, then gone     g glasses: crooked, then gone          d a tooth went missing
//   t tomato     c a tomato sits on the nose     l a lump on the head
//   r a rose behind the ear     p a plaster, left over from a bad round
const MAX = { h: 1, s: 3, e: 2, n: 1, m: 2, g: 2, d: 1, t: 4, c: 1, l: 1, r: 2, p: 1 };

// digits of a face (see EYES, MOUTHS and TOPS in faces.js). Hair, the shmagh and the headscarf are
// not on this list and must never be: nobody's clothes are the joke.
const HATS = new Set([2, 4, 10, 11, 12, 13, 15]), GLASSES = new Set([5, 6]), MOUSTACHES = new Set([3, 4]), TEETH = new Set([1, 5, 6, 10]);

export const many = (marks, k) => { let n = 0; for (const x of marks) if (x === k) n++; return n; };
/** The same marks in the same order, whatever came first: two faces that look alike share one drawing. */
export const tidy = marks => [...marks].sort().join('');

/**
 * One throw. Returns the new marks and `did`: the letter of the new mark, '-' and a letter when a rose
 * took one away, 'x' when the pile of slippers came down, or '' when there was nothing left to break.
 */
export function strike(face, marks, what, rng = Math.random) {
  const [, eyes, mouth, top] = [...face].map(x => parseInt(x, 36));
  const has = k => many(marks, k), room = k => has(k) < MAX[k];

  if (what === 'rose') {
    // first aid: the newest mark heals first. On a clean face the flower stays.
    const i = [...marks].findLastIndex(k => k !== 'r');
    if (i >= 0) return { marks: marks.slice(0, i) + marks.slice(i + 1), did: `-${marks[i]}` };
    return room('r') ? { marks: `${marks}r`, did: 'r' } : { marks, did: '' };
  }

  const rest = marks.replace('r', ''); // no flower survives a slipper
  const add = k => ({ marks: rest + k, did: k });
  const glasses = GLASSES.has(eyes) && room('g');

  if (what === 'tomato') {
    if (has('t') < 2) return add('t');            // one for each eye, or each side of the glasses
    if (glasses) return add('g');                 // too much is too much
    if (room('t')) return add('t');
    return room('c') ? add('c') : { marks: rest, did: '' };
  }

  // a slipper: the hat first, then it stays up there, and an eye turns blue. After that, whatever is left.
  if (HATS.has(top) && room('h')) return add('h');
  if (!has('s') || !has('e')) return add(has('s') ? 'e' : has('e') || rng() < 0.65 ? 's' : 'e');
  const left = [
    ['e', room('e') ? 1 : 0], ['n', room('n') ? 2 : 0], ['m', MOUSTACHES.has(mouth) && room('m') ? 3 : 0],
    ['d', TEETH.has(mouth) && room('d') ? 2 : 0], ['g', glasses ? 2 : 0], [room('s') ? 's' : 'x', 1.5],
  ];
  let x = rng() * left.reduce((sum, [, w]) => sum + w, 0);
  const k = left.find(([, w]) => (x -= w) < 0)?.[0] ?? left.at(-1)[0];
  if (k !== 'x') return add(k);
  const down = rest.replaceAll('s', '');
  return { marks: room('l') ? `${down}l` : down, did: 'x' };
}

/** Everybody washes before a new round; whoever had it bad comes back with a plaster. */
export const wash = marks => ([...marks].filter(k => k !== 'r' && k !== 'p').length >= 4 ? 'p' : '');
