// The picture of a suspect is four base-36 digits: colour, eyes, mouth, head. The drawing is in ../art/mug.js.
// New parts go at the end of their list there, and are counted here; faces people have saved keep their digits.
export const PARTS = [10, 11, 12, 16];

/** Headscarves come without beards: nobody's clothes are the joke. */
const COVERED = '3', HAIRY = '2349';
const odd = f => COVERED.includes(f[3]) && HAIRY.includes(f[2]);

export const isFace = f => typeof f === 'string' && f.length === PARTS.length && [...f].every((x, i) => /[0-9a-z]/.test(x) && parseInt(x, 36) < PARTS[i]);
export function randomFace(rng = Math.random) {
  let f;
  do f = PARTS.map(n => Math.floor(rng() * n).toString(36)).join(''); while (odd(f));
  return f;
}
/** The next (or the one before) of one part. */
export function turn(face, i, by = 1) {
  let f = [...face];
  do f[i] = ((parseInt(f[i], 36) + by + PARTS[i]) % PARTS[i]).toString(36); while (odd(f));
  return f.join('');
}
