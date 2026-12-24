// Chance. `rng` returns 0..1 like Math.random; the real one comes from the system, so nobody can guess a deal.
import { randomInt } from 'node:crypto';

export const dice = () => randomInt(0, 2 ** 47) / 2 ** 47;
export const pick = (a, rng = dice) => a[Math.floor(rng() * a.length)];
export function shuffle(a, rng = dice) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}
/** Always the same numbers for the same seed: for tests. */
export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
