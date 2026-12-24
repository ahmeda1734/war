// The five signal bars are the game's mascots: they queue on the home page, sleep while the server
// wakes, and count things everywhere else. One of them has always lost the network: الفاصل.
const INK = '#2D2A32';
export const PALETTE = ['#FF6B6B', '#FFD93D', '#2EC4B6', '#7B61FF', '#FF8FC7'];
const DARK = ['#E04B52', '#EDB51C', '#1C9E93', '#5E45DE', '#EA67AB'];

const eye = (x, y, px, py, r = 6.2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x + px}" cy="${y + py}" r="${r * 0.5}" fill="${INK}"/>`;
const path = (d, w = 3) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

/** `look`: 'out' (four stare at the fifth), 'sleep', 'happy'. `out` is the index of the odd one, or -1. */
export function bars({ look = 'out', out = 4, cls = '', more = '' } = {}) {
  const W = 46, X = [8, 62, 116, 170, 232], H = [52, 76, 100, 124, 112], base = 166;
  const one = i => {
    const x = X[i], h = H[i], y = base - h, c = x + W / 2, e = y + 22, odd = i === out;
    let face;
    if (look === 'sleep') face = path(`M${c - 14} ${e}q5 4.500 10 0M${c + 4} ${e}q5 4.500 10 0`) + `<circle cx="${c}" cy="${e + 12}" r="3" fill="${INK}"/>`;
    else if (odd) face = eye(c - 8.5, e, -2.6, 1.4, 7) + eye(c + 8.5, e, -2.6, 1.4, 7) + path(`M${c - 14} ${e - 11}l8-3M${c + 14} ${e - 11}l-8-3`) + path(`M${c - 8} ${e + 15}q3-4 6 0t6 0 5-1`);
    else if (look === 'happy') face = eye(c - 8, e, 0.6, -0.4) + eye(c + 8, e, 0.6, -0.4) + `<path d="M${c - 9} ${e + 10}q9 3 18 0q-1 10-9 10t-9-10Z" fill="#6B2737"/>`;
    else face = eye(c - 8, e, 2.8, 0.2) + eye(c + 8, e, 2.8, 0.2) + path(`M${c - 13} ${e - 8.5}h10M${c + 3} ${e - 10}q5-3 10 0`) + path(`M${c - 5} ${e + 13}h${8 + i}`);
    const drop = odd && look !== 'sleep' ? `<path d="M${x + W - 3} ${y + 2}c3 5 4 6 4 8a4 4 0 0 1-8 0c0-2 1-3 4-8Z" fill="#7FD3FF"/>` : '';
    const body = `<rect x="${x}" y="${y + 5}" width="${W}" height="${h}" rx="15" fill="${DARK[i]}"/><rect x="${x}" y="${y}" width="${W}" height="${h}" rx="15" fill="${PALETTE[i]}"/>`;
    return `<g class="bar bar${i}${odd ? ' odd' : ''}">${body}${face}${drop}</g>`;
  };
  return `<svg class="bars ${cls}" viewBox="0 0 290 182" aria-hidden="true">${[0, 1, 2, 3, 4].map(one).join('')}${more}</svg>`;
}

/** Plain little bars for counting: `on` of `n` are lit. */
export function meter(n, on, cls = '') {
  const w = 7, gap = 4;
  const r = Array.from({ length: n }, (_, i) => {
    const h = 9 + (i + 1) / n * 17;
    return `<rect x="${i * (w + gap)}" y="${26 - h}" width="${w}" height="${h}" rx="3.5" fill="${cls === 'onink' ? INK : i < on ? PALETTE[i % 5] : '#E9DDC8'}"${cls === 'onink' && i >= on ? ' opacity=".25"' : ''}/>`;
  }).join('');
  return `<svg class="meter ${cls}" viewBox="0 0 ${n * (w + gap) - gap} 26" aria-hidden="true">${r}</svg>`;
}

/** The pink one's plug, pulled out and hanging over the box with the name. */
const PLUG = `<g class="plug">${path('M276 152C306 146 322 166 313 196', 6)}<g transform="translate(313 196) rotate(9)"><path d="M-6 20V36M6 20V36" stroke="#EAF7FF" stroke-width="5" stroke-linecap="round"/><rect x="-13" y="-2" width="26" height="25" rx="8" fill="${DARK[1]}"/><rect x="-13" y="-4" width="26" height="24" rx="8" fill="${PALETTE[1]}"/></g></g>`;
/** The name as a picture: four bars stand on it, and the fifth has lost the network. */
export const lockup = (look = 'out') => `<div class="lockup" role="img" aria-label="الفاصل">${bars({ look, out: look === 'out' ? 4 : -1, more: PLUG })}<span class="lk-in" aria-hidden="true">الفاصل</span></div>`;
