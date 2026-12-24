// The pen every drawing in the game shares: sweet flat colours, and an outline in a darker shade of the same colour.
export const INK = '#2D2A32', WHITE = '#FFFDF8', TONGUE = '#FF7E8E', MOUTH = '#6B2737', CHEEK = '#FF7E79';

const memo = new Map();
/** A darker, warmer sister of a colour, for its own outline. */
export function shade(hex) {
  if (!/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(hex)) return INK;
  if (memo.has(hex)) return memo.get(hex);
  const h = hex.length === 4 ? [...hex.slice(1)].map(x => x + x).join('') : hex.slice(1);
  const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  let hue = 0;
  if (d) hue = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  const sat = d ? d / (1 - Math.abs(2 * l - 1)) : 0, deg = hue * 60;
  // dark things keep the ink; whites get a soft sand line; skin gets a calm brown instead of a hot orange
  const skin = deg > 8 && deg < 42 && l > 0.5 && d > 0.12;
  const out = l < 0.3 ? '#1F1C24' : d < 0.14 && l > 0.8 ? '#C9B9A2'
    : skin ? hsl(deg - 4, Math.min(0.5, sat * 0.62), Math.max(0.3, l - 0.3)) : hsl(deg - 6, Math.min(0.66, sat * 0.8 + 0.06), Math.max(0.2, l - 0.27));
  memo.set(hex, out);
  return out;
}
function hsl(h, s, l) {
  h = (h + 360) % 360;
  const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); };
  return `#${f(0)}${f(8)}${f(4)}`;
}

const n = x => Math.round(x * 100) / 100;
/** A filled shape with an outline. */
export const P = (d, fill, w = 3.6, stroke = shade(fill)) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
/** A filled shape without an outline: shadows, patterns, shine. */
export const F = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
/** Just a line. */
export const L = (d, w = 3.6, stroke = INK, more = '') =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${more}/>`;
export const C = (x, y, r, fill, w = 3.6, stroke = shade(fill)) =>
  `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}"${w ? ` stroke="${stroke}" stroke-width="${w}"` : ''}/>`;
export const E = (x, y, a, b, fill, w = 3.6, more = '') =>
  `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(a)}" ry="${n(b)}" fill="${fill}"${w ? ` stroke="${shade(fill)}" stroke-width="${w}"` : ''} ${more}/>`;
export const R = (x, y, w, h, r, fill, s = 3.6, more = '') =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${r}" fill="${fill}"${s ? ` stroke="${shade(fill)}" stroke-width="${s}"` : ''} ${more}/>`;
/** Moves, turns and scales a drawing. */
export const G = (body, x = 0, y = 0, s = 1, r = 0) => `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(r)}) scale(${s})">${body}</g>`;

let uid = 0;
/** Ids inside a drawing must differ when the same drawing stands twice on a page. */
export const id = () => `i${uid++}`;

/** Wraps a drawing in an svg element. */
export const svg = (body, box = '0 0 120 120', more = '') =>
  `<svg viewBox="${box}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" ${more}>${body}</svg>`;
