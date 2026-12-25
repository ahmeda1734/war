// The picture of a player is four base-36 digits: colour, eyes, mouth, head. The drawing is in ../art/look.js.
// New parts go at the end of their list there, and are counted here; faces people have saved keep their digits.
export const PARTS = [10, 11, 11, 13];

export const isFace = f => typeof f === 'string' && f.length === PARTS.length && [...f].every((x, i) => /[0-9a-z]/.test(x) && parseInt(x, 36) < PARTS[i]);
export const randomFace = (rng = Math.random) => PARTS.map(n => Math.floor(rng() * n).toString(36)).join('');
/** The next (or the one before) of one part. */
export const turn = (face, i, by = 1) => [...face].map((x, k) => (k === i ? ((parseInt(x, 36) + by + PARTS[i]) % PARTS[i]).toString(36) : x)).join('');
