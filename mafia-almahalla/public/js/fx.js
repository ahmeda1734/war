// Impact: things land, the picture shakes, the phone buzzes. Whoever asked their phone for less motion gets less.
import { play } from './sfx.js';
import { auto, isRef } from './store.js';

export const calm = matchMedia('(prefers-reduced-motion: reduce)');

/** Shakes one element (never the whole app: fixed parts would jump). power 0..1 */
export function shake(el, power = 0.6) {
  if (!el?.animate || calm.matches) return;
  const n = 9, k = Array.from({ length: n }, (_, i) => {
    const left = (1 - i / (n - 1)) ** 2 * power, a = i * 2.4;
    return { transform: `translate(${(Math.sin(a * 1.7) * 14 * left).toFixed(1)}px, ${(Math.cos(a * 2.3) * 11 * left).toFixed(1)}px) rotate(${(Math.sin(a) * 1.4 * left).toFixed(2)}deg)` };
  });
  el.animate([...k, { transform: 'none' }], { duration: 260 + 220 * power, easing: 'linear' });
}
/** Only works once the page has been touched, and never on an iPhone. */
export const buzz = p => { if (navigator.userActivation?.hasBeenActive ?? true) try { navigator.vibrate?.(p); } catch { /* not every phone may */ } };

/** What belongs to the show comes from the referee's phone; a room full of phones that all play the same is only noise.
 *  Without a referee everybody is at home alone. */
export const stage = (name, o) => play(name, { gain: isRef() || auto() ? 1 : 0.18, ...o });
