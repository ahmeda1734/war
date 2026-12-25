// What a throw leaves on a face until the morning washes it off. One letter each, the oldest first.
export const MARKS = { s: 'slipper', k: 'knife', h: 'shot', b: 'soot', p: 'splat' };
const MAX = { s: 2, k: 3, h: 2, b: 1, p: 2 };

/** One more mark; the oldest of its kind makes room. */
export function stain(marks, k) {
  const old = [...marks];
  if (old.filter(x => x === k).length >= MAX[k]) old.splice(old.indexOf(k), 1);
  return old.join('') + k;
}
