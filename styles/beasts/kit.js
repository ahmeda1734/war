// The pen: every call of face(), item() … takes a fresh one, so the ids of its gradients never collide on a page.
let N = 0;
export class Pen {
  constructor() { this.id = `w${(N++).toString(36)}`; this.n = 0; this.defs = ''; }
  key() { return `${this.id}-${(this.n++).toString(36)}`; }
  stops(cs) { return cs.map((c, i) => { const [col, off, op] = Array.isArray(c) ? c : [c]; return `<stop offset="${off ?? +(i / (cs.length - 1)).toFixed(3)}" stop-color="${col}"${op != null ? ` stop-opacity="${op}"` : ''}/>`; }).join(''); }
  /** Straight gradient from (x1, y1) to (x2, y2). A stop is a colour or [colour, offset, opacity]. */
  lin(x1, y1, x2, y2, ...cs) { const k = this.key(); this.defs += `<linearGradient id="${k}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${this.stops(cs)}</linearGradient>`; return `url(#${k})`; }
  rad(x, y, r, ...cs) { const k = this.key(); this.defs += `<radialGradient id="${k}" gradientUnits="userSpaceOnUse" cx="${x}" cy="${y}" r="${r}">${this.stops(cs)}</radialGradient>`; return `url(#${k})`; }
  clip(...ds) { const k = this.key(); this.defs += `<clipPath id="${k}">${ds.map(d => `<path d="${d}"/>`).join('')}</clipPath>`; return `url(#${k})`; }
  svg(w, h, body, more = '') { return `<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg"${more}><defs>${this.defs}</defs>${body}</svg>`; }
}
const f = n => (typeof n === 'number' ? +n.toFixed(2) : n);
export const P = (d, fill, more = '') => `<path d="${d}" fill="${fill}"${more && ` ${more}`}/>`;
export const L = (d, c, w = 3, more = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${more && ` ${more}`}/>`;
export const O = (x, y, a, b, fill, more = '') => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(a)}" ry="${f(b)}" fill="${fill}"${more && ` ${more}`}/>`;
export const G = (x, y, rot, s, body, more = '') => `<g transform="translate(${f(x)} ${f(y)})${rot ? ` rotate(${f(rot)})` : ''}${Array.isArray(s) ? ` scale(${s[0]} ${s[1]})` : s !== 1 ? ` scale(${f(s)})` : ''}"${more && ` ${more}`}>${body}</g>`;
export const op = (o, body) => `<g opacity="${o}">${body}</g>`;
export const INK = '#0B2224', PAPER = '#F1FBF9';
