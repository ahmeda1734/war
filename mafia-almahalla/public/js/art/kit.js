// Brushes for everything that is drawn in code. The look: a black and white crime photograph with one colour in it.
// Hard shadows with sharp edges, light from the upper right, few tones, no outlines, nothing round and cute.
export const INK = '#0B0B11', K1 = '#232129', K2 = '#47424A', K3 = '#81776D', K4 = '#CDBFA6', K5 = '#F3E9D4';
export const BLOOD = '#D42B33', LAMP = '#FFB83D';

export const shape = (d, c, more = '') => `<path d="${d}" fill="${c}" ${more}/>`;
export const line = (d, w, c = INK, more = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
export const cut = (d, w, c = INK, more = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="miter" ${more}/>`;
export const dot = (x, y, r, c = INK, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${more}/>`;
export const oval = (x, y, a, b, c, more = '') => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${c}" ${more}/>`;
export const at = (x, y, inner, s = 1, r = 0) => `<g transform="translate(${x} ${y})${r ? ` rotate(${r})` : ''}${s !== 1 ? ` scale(${s})` : ''}">${inner}</g>`;

let ids = 0;
/** Ids inside a drawing must differ when the same drawing stands twice on a page. */
export const uid = () => `u${(ids++).toString(36)}`;
/** Mixes two colours: mix('#000000', '#ffffff', .5) */
export const mix = (a, b, t) => `#${[1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')}`;

/** Moves every point of a path (capital letters only) through f(x, y): for shadows on the ground. */
export function warp(d, f) {
  let x = 0, y = 0;
  const p = (a, b) => f(a, b).map(v => v.toFixed(1)).join(' ');
  return d.replace(/([MLHVCQZ])([^MLHVCQZ]*)/g, (_, c, rest) => {
    const n = (rest.match(/-?\d*\.?\d+/g) ?? []).map(Number), out = [];
    if (c === 'Z') return 'Z';
    if (c === 'H') { x = n[n.length - 1]; return `L${p(x, y)}`; }
    if (c === 'V') { y = n[n.length - 1]; return `L${p(x, y)}`; }
    for (let i = 0; i < n.length; i += 2) out.push(p(x = n[i], y = n[i + 1]));
    return c + out.join(' ');
  });
}
