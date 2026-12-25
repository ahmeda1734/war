// «نيون». Every person and thing is a smooth volume under two lights: a broad soft turquoise one from the left (the same for
// everybody) and a thin hot neon one from the right (the colour of the player). No filters in the faces: gradients and strokes only.
export const info = {
  id: 'neon', name: 'نيون', title: 'Alexandria', text: 'Alexandria',
  colors: { ink: '#0B2224', deep: '#143B3B', teal: '#275B57', mid: '#52ABA0', turquoise: '#7ED6CD', light: '#97EBE4', neon: '#5CF5DF', hot: '#A6FFF3',
    paper: '#F1FBF9', soft: '#BFE3DE', coral: '#FF6652', red: '#E8323F', wine: '#4A1220', gold: '#FFBE4A' },
};

const INK = '#0B2224', PAPER = '#F1FBF9', KEY = '#DFFFFB', GOLD = '#FFBE4A', RED = '#FF5A4C';
/** The second light. Eight hues that stay apart at 40 px. */
export const LIGHTS = ['#FF6652', '#FFB53D', '#D8F053', '#54D878', '#4FA6FF', '#A488FF', '#FF74B8', '#FFF1D6'];

/* ---------- small tools ---------- */
let serial = 0;
const n2 = v => Math.round(v * 100) / 100;
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const P = (d, f, x = '') => `<path d="${d}" fill="${f}" ${x}/>`;
const S = (d, c, w, x = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
const E = (x, y, a, b, f, o = 1, x2 = '') => `<ellipse cx="${n2(x)}" cy="${n2(y)}" rx="${n2(a)}" ry="${n2(b)}" fill="${f}"${o < 1 ? ` opacity="${o}"` : ''} ${x2}/>`;
const G = (t, s) => `<g transform="${t}">${s}</g>`;

/** One drawing: its own gradients and clips, its own two lights. */
function kit(col, { dead = false, box = 200, rim = [96, 152] } = {}) {
  const u = `nz${(serial++).toString(36)}_`, defs = [], c = dead ? '#6F9A95' : col, hot = mix(c, '#FFFFFF', dead ? .1 : .6);
  const k = { u, c, hot, dead, defs, ref: n => `url(#${u}${n})` };
  const stops = s => s.map(([o, f, a = 1]) => `<stop offset="${o}" stop-color="${f}"${a < 1 ? ` stop-opacity="${a}"` : ''}/>`).join('');
  k.lin = (n, [x1, y1, x2, y2], s) => (defs.push(`<linearGradient id="${u}${n}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops(s)}</linearGradient>`), k.ref(n));
  k.rad = (n, s, at = '') => (defs.push(`<radialGradient id="${u}${n}" ${at}>${stops(s)}</radialGradient>`), k.ref(n));
  k.clip = d => { const n = `c${defs.length}`; defs.push(`<clipPath id="${u}${n}"><path d="${d}" clip-rule="evenodd"/></clipPath>`); return k.ref(n); };
  // soft blobs: light, shade, second light
  k.gl = k.rad('gl', [[0, KEY, 1], [.45, KEY, .45], [1, KEY, 0]]);
  k.gd = k.rad('gd', [[0, INK, 1], [.5, INK, .5], [1, INK, 0]]);
  k.gc = k.rad('gc', [[0, c, 1], [.5, c, .45], [1, c, 0]]);
  const f = box / 200, a = rim[0], b = rim[1];
  k.R = k.lin('R', [a, 0, b, 14 * f], [[0, c, 0], [.5, c, .35], [1, c, 1]]);
  k.H = k.lin('H', [a, 0, b, 14 * f], [[0, hot, 0], [.55, hot, .3], [1, hot, 1]]);
  k.K = k.lin('K', [20 * f, 10 * f, 104 * f, 70 * f], [[0, KEY, .95], [.6, KEY, .35], [1, KEY, 0]]);
  k.skin = k.lin('sk', [48, 58, 154, 158], dead ? [[0, '#7FB3AD'], [.3, '#5C918B'], [.55, '#3C6D69'], [.78, '#274F4C'], [1, '#1D403F']]
    : [[0, '#A6F3EB'], [.27, '#78D0C7'], [.5, '#4A9D94'], [.74, '#286561'], [1, '#1B4E4B']]);
  const C = dead ? '#7FA5A0' : col;
  k.cloth = k.lin('cl', [28, 6, 172, 104], [[0, mix(C, '#D5FFF9', .38)], [.28, mix(C, '#F1FBF9', .06)], [.62, mix(C, INK, .36)], [1, mix(C, INK, .6)]]);
  k.dim = k.lin('dm', [28, 6, 172, 104], [[0, mix(C, INK, .22)], [.5, mix(C, INK, .5)], [1, mix(C, INK, .7)]]);
  k.suit = k.lin('su', [10, 160, 190, 210], [[0, '#3E837D'], [.35, '#235653'], [1, '#143B3B']]);
  k.hair = k.lin('hr', [44, 16, 158, 96], [[0, '#3C7F79'], [.22, '#1D4D4B'], [.55, '#0F2F30'], [1, '#0D292A']]);
  k.ramp = C;
  /** a volume: fill, what is modelled inside it, a fine lit edge on the left, the neon edge on the right */
  k.vol = (d, fill, { inside = '', rim = 1, key = .8, w = 1 } = {}) => `${P(d, fill, 'fill-rule="evenodd"')}<g clip-path="${k.clip(d)}">${inside}${key ? S(d, k.K, 3.2 * w, `opacity="${key}"`) : ''}${rim ? S(d, k.R, 30 * w, `opacity="${.2 * rim}"`) + S(d, k.R, 13 * w, `opacity="${.55 * rim}"`) + S(d, k.H, 5.4 * w, `opacity="${rim}"`) : ''}</g>`;
  return k;
}
const svg = (k, w, h, body, cls = 'nz') => `<svg class="${cls}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="overflow:visible;display:block"><defs>${k.defs.join('')}</defs>${body}</svg>`;

/* ---------- the head: four builds, all with the features in the same places ---------- */
const half = (top, segs) => {
  let d = `M100 ${top}`;
  for (const s of segs) d += `C${100 + s[0]} ${s[1]} ${100 + s[2]} ${s[3]} ${100 + s[4]} ${s[5]}`;
  for (let i = segs.length - 1; i >= 0; i--) { const s = segs[i], e = i ? segs[i - 1].slice(4) : [0, top]; d += `C${100 - s[2]} ${s[3]} ${100 - s[0]} ${s[1]} ${100 - e[0]} ${e[1]}`; }
  return d + 'Z';
};
const BUILD = {
  brick: { d: half(42, [[34, 42, 48, 60, 49, 88], [50, 106, 51, 118, 49, 138], [47, 155, 39, 163, 29, 170], [21, 175, 10, 175, 0, 175]]), nose: [19, 94, 129], ear: 51 },
  long: { d: half(40, [[30, 40, 44, 58, 45, 86], [46, 108, 45, 126, 40, 145], [34, 164, 19, 179, 0, 179]]), nose: [16, 92, 133], ear: 47 },
  jowl: { d: half(36, [[36, 36, 50, 60, 50, 90], [51, 106, 59, 120, 58, 139], [56, 162, 34, 174, 0, 174]]), nose: [23, 96, 130], ear: 52 },
  oval: { d: half(44, [[31, 44, 46, 62, 46, 90], [46, 114, 43, 134, 34, 152], [26, 167, 13, 174, 0, 174]]), nose: [14, 94, 127], ear: 47 },
};

function nose(k, [w, a, b]) {
  const v = k.lin('nv', [0, a, 0, b + 4], [[0, INK, 0], [.55, INK, .42], [1, INK, .74]]), r = k.lin('nr', [0, a, 0, b], [[0, KEY, 0], [.5, KEY, .5], [1, KEY, .9]]);
  return P(`M${100 + w} ${b - 6}C${106 + w} ${b + 1} ${108 + w} ${b + 9} ${100 + w * .5} ${b + 9}L102 ${b + 3}Z`, INK, 'opacity=".3"')
    + P(`M103 ${a}C105 ${b - 22} ${100 + w * .62} ${b - 17} ${100 + w} ${b - 7}C${102 + w} ${b + 3} ${100 + w * .5} ${b + 5} ${100 + w * .3} ${b + 4}Q101 ${b + 8} 98 ${b + 5}C104 ${b - 4} 101 ${b - 18} 103 ${a}Z`, v)
    + P(`M96 ${a + 3}C95 ${b - 20} 90 ${b - 14} 91 ${b - 6}C93 ${b} 103 ${b} 103 ${b - 7}C104 ${b - 16} 101 ${b - 22} 102 ${a + 3}Z`, r)
    + E(100 - w * .62, b - 4, w * .5, 7, k.gl, .8)
    + S(`M${100 - w} ${b - 5}C${98 - w} ${b + 3} ${100 - w * .55} ${b + 5} ${100 - w * .32} ${b + 3}C97 ${b + 8} 103 ${b + 8} ${100 + w * .32} ${b + 3}C${100 + w * .55} ${b + 5} ${102 + w} ${b + 3} ${100 + w} ${b - 5}`, '#0F3233', 2.8, 'opacity=".8"')
    + E(100 - w * .44, b + 2.4, w * .19, 2.2, INK, .85) + E(100 + w * .44, b + 2.4, w * .19, 2.2, INK, .85);
}

const ear = (k, x) => k.vol(`M${100 + x} 98C${100 + x * 1.2} 88 ${100 + x * 1.34} 96 ${100 + x * 1.31} 108C${100 + x * 1.28} 120 ${100 + x * 1.14} 132 ${100 + x} 126Z`, x < 0 ? '#7AD2C8' : '#1F5552', { key: .6, inside: S(`M${100 + x * 1.06} 101C${100 + x * 1.22} 98 ${100 + x * 1.22} 112 ${100 + x * 1.1} 118`, INK, 3.4, 'opacity=".35"') });

function body(k, coloured) {
  const cloth = coloured ? k.lin('jk', [6, 160, 194, 212], [[0, mix(k.ramp, '#D5FFF9', .22)], [.3, mix(k.ramp, INK, .12)], [.7, mix(k.ramp, INK, .46)], [1, mix(k.ramp, INK, .62)]]) : k.suit;
  const shirt = k.lin('sh', [70, 170, 130, 200], [[0, '#EFFFFC'], [.5, '#A9DCD5'], [1, '#5F9F98']]);
  return P('M72 146H128V184L100 200L72 184Z', '#1D524F') + E(100, 170, 34, 20, k.gd, .9)
    + k.vol('M-8 212C-4 190 30 184 66 172L78 168C90 178 110 178 122 168L134 172C170 184 204 190 208 212Z', cloth, { key: .7 })
    + P('M74 170L100 206L126 170L118 178C108 184 92 184 82 178Z', shirt)
    + P('M94 186H106L108 192L105 197L112 214H88L95 197L92 192Z', coloured ? '#0F2F30' : '#123738')
    + P('M75 167L68 182L88 197L99 184C90 182 82 176 75 167Z', '#E6FBF8') + P('M125 167L132 182L112 197L101 184C110 182 118 176 125 167Z', '#8FC7C0')
    + S('M66 176L82 212', INK, 2.6, 'opacity=".4"') + S('M134 176L118 212', INK, 2.6, 'opacity=".4"');
}

/* ---------- eyes ---------- */
const LX = 77, RX = 123, EY = 103;
function ball(k, x, { w = 15, up = 9, dn = 8.5, px = 0, py = 0, pr = 6.6, out = 0, inn = 0, lid = 0, lash = 4.6 } = {}) {
  const l = x < 100, a = x - w, b = x + w, ya = EY + (l ? out : inn), yb = EY + (l ? inn : out);
  const top = `M${a} ${ya}C${x - w * .55} ${EY - up * 1.33} ${x + w * .55} ${EY - up * 1.33} ${b} ${yb}`, low = `C${x + w * .55} ${EY + dn * 1.33} ${x - w * .55} ${EY + dn * 1.33} ${a} ${ya}`;
  const X = x + px, Y = EY + py;
  return (lid ? P(`M${a - 2} ${ya}C${x - w * .8} ${EY - lid * 1.33} ${x + w * .8} ${EY - lid * 1.33} ${b + 2} ${yb}C${x + w * .55} ${EY - up * 1.33} ${x - w * .55} ${EY - up * 1.33} ${a - 2} ${ya}Z`, l ? k.lidL : k.lidR) + S(`M${a - 2} ${ya}C${x - w * .8} ${EY - lid * 1.33} ${x + w * .8} ${EY - lid * 1.33} ${b + 2} ${yb}`, INK, 2, 'opacity=".32"') : '')
    + `<g clip-path="${k.clip(top + low + 'Z')}">${P(top + low + 'Z', l ? k.eL : k.eR)}<circle cx="${n2(X)}" cy="${n2(Y)}" r="${pr}" fill="${INK}"/>${E(X, Y + pr * .42, pr * .62, pr * .42, '#2F7A73', .8)}${E(X - pr * .34, Y - pr * .36, pr * .32, pr * .32, '#FFFFFF')}${E(X + pr * .5, Y + pr * .05, pr * .17, pr * .3, k.c)}${S(top, INK, lash + 7, 'opacity=".22"')}</g>`
    + S(top, INK, lash) + S(`M${a + 2} ${ya + 1}` + low.replace(/^C/, 'C').split(' ').length ? `M${b - 2} ${yb + 1.5}${low.replace(` ${a} ${ya}`, ` ${a + 2} ${ya + 1.5}`)}` : '', '#103637', 1.8, 'opacity=".55"');
}
const brow = (k, d, w = 8) => S(d, INK, w) + S(d, '#4E9F97', 1.8, 'opacity=".55" transform="translate(-1 -2.4)"');
const bags = o => S(`M${LX - 12} ${EY + 14}Q${LX} ${EY + 20} ${LX + 11} ${EY + 14}`, '#1D5450', 2.4, `opacity="${o}"`) + S(`M${RX - 11} ${EY + 14}Q${RX} ${EY + 20} ${RX + 12} ${EY + 14}`, '#103637', 2.4, `opacity="${o}"`);
const shutEye = (x, y = EY + 3) => S(`M${x - 14} ${y - 2}Q${x} ${y + 8} ${x + 14} ${y - 2}`, INK, 4.6);
const wince = x => { const s = x < 100 ? 1 : -1; return S(`M${x - 13 * s} ${EY - 8}L${x + 9 * s} ${EY + 1}L${x - 13 * s} ${EY + 9}`, INK, 5.4) + S(`M${x - 19 * s} ${EY + 1}h${-5 * s}`, INK, 3, 'opacity=".5"'); };
const cross = x => S(`M${x - 9} ${EY - 8}L${x + 9} ${EY + 9}M${x + 9} ${EY - 8}L${x - 9} ${EY + 9}`, INK, 6);

const LENS = 'M53 89H93C97 89 98 91 97.500 95C96 114 89 122 76 122C62 122 55 113 52 95C51.500 91 51.500 89 53 89Z';
const flip = s => `<g transform="translate(200 0) scale(-1 1)">${s}</g>`;
function shades(k, extra = '') {
  const g = k.lin('gs', [0, 88, 0, 122], [[0, '#061A1C'], [.55, '#0D2B2D'], [1, '#1F5A57']]), cl = k.clip(LENS);
  const strip = (c, h) => S('M49 113C62 101 80 98 100 101', c, 8, 'opacity=".28"') + S('M49 113C62 101 80 98 100 101', c, 4.4) + S('M49 113C62 101 80 98 100 101', h, 1.8);
  return S('M52 94L46 92M148 94L154 92', INK, 5) + S('M95 95Q100 90 105 95', INK, 5.500)
    + P(LENS, g) + `<g clip-path="${cl}">${strip('#39D9C8', '#EFFFFD')}</g>` + S('M55 90.500H92', '#8CE8DF', 1.8, 'opacity=".75"')
    + flip(P(LENS, g) + `<g clip-path="${cl}">${strip(k.c, k.hot)}</g>` + S('M55 90.500H92', k.hot, 1.8, 'opacity=".6"')) + extra;
}
const ring = (k, x, glare) => `<circle cx="${x}" cy="${EY}" r="19" fill="${glare ? k.glare : '#9BEDE5'}" fill-opacity="${glare ? 1 : .16}" stroke="${INK}" stroke-width="4.2"/>` + S(`M${x - 13} ${EY - 13.500}A19 19 0 0 1 ${x + 6} ${EY - 18}`, x < 100 ? '#BFFBF4' : k.hot, 1.8, 'opacity=".9"');

/** Each: (k, mood) → { eyes, brows, over } ; over lies on top of nose and hair (glasses, patch). */
const EYES = [
  // heavy lids
  (k, m) => ({ e: ball(k, LX, { up: 1.5, dn: 9, lid: 13, py: 2 }) + ball(k, RX, { up: 1.5, dn: 9, lid: 13, py: 2 }) + bags(.8), b: brow(k, 'M60 84Q76 79 92 86') + brow(k, 'M108 86Q124 79 140 84') }),
  // one raised eyebrow
  (k, m) => ({ e: ball(k, LX, { up: 1, dn: 8.500, lid: 12, py: 1.500, px: 2 }) + ball(k, RX, { up: 11, dn: 9, px: -1, lid: 15 }), b: brow(k, 'M60 87Q78 85 93 91', 8.500) + brow(k, 'M107 80Q120 66 141 75', 8.500) }),
  // sunglasses
  (k, m) => ({ e: '', b: brow(k, 'M60 82Q76 76 92 82', 7) + brow(k, 'M108 82Q124 76 140 82', 7), o: shades(k) }),
  // patch
  (k, m) => ({ e: ball(k, LX, { up: 4, dn: 9, lid: 13, py: 1, px: 2 }), b: brow(k, 'M59 84Q76 77 93 87', 8.500), o: S('M56 66L104 92M142 108L152 120', INK, 4.500) + k.vol('M104 90C112 85 136 86 143 92C145 108 137 122 124 122C110 122 101 106 104 90Z', k.lin('pt', [102, 84, 146, 122], [[0, '#2B6662'], [.3, '#12393A'], [1, '#081D1F']]), { key: .5 }) }),
  // wide staring
  (k, m) => ({ e: ball(k, LX, { w: 16, up: 15, dn: 14, pr: 4.600, lid: 18, lash: 3.600 }) + ball(k, RX, { w: 16, up: 15, dn: 14, pr: 4.600, lid: 18, lash: 3.600 }), b: brow(k, 'M60 76Q76 66 91 74', 6.500) + brow(k, 'M109 74Q124 66 140 76', 6.500) }),
  // slits that look aside
  (k, m) => ({ e: ball(k, LX, { up: 1, dn: 5.500, px: -7, pr: 5.600, lid: 10 }) + ball(k, RX, { up: 1, dn: 5.500, px: -7, pr: 5.600, lid: 10 }) + bags(.6), b: brow(k, 'M59 86Q76 86 94 93', 9) + brow(k, 'M106 93Q124 86 141 86', 9) }),
  // round glasses, one of them all glare
  (k, m) => ({ e: ball(k, LX, { w: 12, up: 6, dn: 8, lid: 11, pr: 5.600 }) + ball(k, RX, { w: 12, up: 6, dn: 8, lid: 11, pr: 5.600 }), b: brow(k, 'M62 80Q76 75 90 79', 6.500) + brow(k, 'M110 79Q124 75 138 80', 6.500), o: S('M58 100L48 97M142 100L152 97M95 99Q100 94 105 99', INK, 4) + ring(k, LX, 0) + ring(k, RX, 1) }),
  // one eyebrow for both
  (k, m) => ({ e: ball(k, LX, { up: 5, dn: 9, inn: 2, px: 2 }) + ball(k, RX, { up: 5, dn: 9, inn: 2, px: -2 }), b: brow(k, 'M56 86C70 78 86 86 100 91C114 86 130 78 144 86', 10.500) }),
  // eyeliner
  (k, m) => ({ e: ball(k, LX, { up: 6, dn: 8.500, lid: 14, out: -3, lash: 6 }) + ball(k, RX, { up: 6, dn: 8.500, lid: 14, out: -3, lash: 6 }) + S('M62 100L53 93M138 100L147 93', INK, 5), b: brow(k, 'M58 82Q72 72 92 82', 5.500) + brow(k, 'M108 82Q128 72 142 82', 5.500) }),
  // the wink
  (k, m) => ({ e: ball(k, LX, { up: 9, dn: 9, lid: 14, px: 1 }) + shutEye(RX), b: brow(k, 'M60 78Q76 70 92 79', 8) + brow(k, 'M108 90Q124 85 141 90', 8) }),
];

/* ---------- mouths ---------- */
const MY = 147, LIP = '#1A4C49';
const flat = (d = 'M81 149C92 145 108 145 119 149') => E(100, MY + 9, 17, 5, 'url(#D)', .6) + S(d, INK, 4.8) + S('M91 155.500Q100 158 108 155', '#BDF7F0', 2.200, 'opacity=".45"');
const teeth = (k, x, y, w, h, nT, gold = -1) => { let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2.500" fill="${k.eL}"/>`; const q = w / nT; for (let i = 1; i < nT; i++) s += S(`M${n2(x + q * i)} ${y}v${h}`, '#5FA29B', 1.400); if (gold >= 0) s += `<rect x="${n2(x + q * gold)}" y="${y}" width="${n2(q)}" height="${h}" rx="1.500" fill="${GOLD}"/>` + S(`M${n2(x + q * gold + 2.500)} ${y + 2}v${h * .4}`, '#FFF6DC', 1.800); return s; };
const glint = (x, y, r, c = '#FFF6DC') => P(`M${x} ${y - r}Q${x + r * .14} ${y - r * .14} ${x + r} ${y}Q${x + r * .14} ${y + r * .14} ${x} ${y + r}Q${x - r * .14} ${y + r * .14} ${x - r} ${y}Q${x - r * .14} ${y - r * .14} ${x} ${y - r}Z`, c);
const STACHE = 'M100 137C92 129 78 130 69 139C61 147 53 146 46 138C47 157 66 164 82 160C91 157 97 152 100 147C103 152 109 157 118 160C134 164 153 157 154 138C147 146 139 147 131 139C122 130 108 129 100 137Z';
const gloss = (k, d) => k.vol(d, k.ink2, { key: 0, rim: .9, w: .7 });
const smirk = 'M80 151C94 153 110 150 122 141';
const MOUTHS = [
  // flat
  (k, m) => k.lip(m === 'smug' ? smirk : 'M81 150C92 145 108 145 119 149'),
  // the big moustache
  (k, m) => { const t = m === 'smug' ? 'rotate(-5 100 145)' : ''; return k.lip('M88 163Q100 166 112 162', 3) + G(t, gloss(k, STACHE) + S('M95 139C88 134 78 135 71 142C65 148 58 150 53 148', '#9CEFE7', 2.800, 'opacity=".75"') + S('M106 139C113 134 122 135 129 142', '#5FB4AA', 2, 'opacity=".5"')); },
  // the thin one
  (k, m) => k.lip(m === 'smug' ? 'M82 154C94 157 108 154 120 146' : 'M84 154C94 151 108 151 117 152') + S('M97 140C88 136 78 139 70 146M103 140C112 136 122 139 130 146', INK, 5) + S('M94 138.500C88 136.500 80 139 74 143', '#7ED6CD', 1.500, 'opacity=".7"'),
  // the gold tooth
  (k, m) => { const d = 'M72 141C88 147 112 147 129 139C128 158 115 167 100 167C85 167 74 158 72 141Z'; return P(d, INK) + `<g clip-path="${k.clip(d)}">${teeth(k, 74, 140, 54, 13.500, 6, 3)}${E(102, 168, 16, 7, '#C24A55')}</g>` + S('M72 141C88 147 112 147 129 139', INK, 4) + S('M69 136Q67 142 70 147M132 134Q135 140 131 145', INK, 2.600, 'opacity=".5"') + glint(107, 146, 8); },
  // the toothpick
  (k, m) => k.lip(m === 'smug' ? smirk : 'M80 149C92 146 106 146 118 151') + S('M112 149L157 134', '#0B2224', 6.500, 'opacity=".45"') + S('M111 148.500L158 133', '#FFD793', 4) + S('M111 147.700L158 132.200', '#FFF7E4', 1.600),
  // lipstick
  (k, m) => { const up = m === 'smug' ? -4 : 0; return E(100, 163, 18, 5, k.gd, .55) + P(`M76 ${149}C84 142 93 139 100 143C107 139 117 139 127 ${143 + up}C118 151 108 150 100 149C92 151 84 152 76 149Z`, '#B72C46') + P(`M78 150C90 152 112 152 126 ${144 + up}C123 159 109 163 99 162.500C88 162 81 156 78 150Z`, '#E8475F') + S(`M77 149.500C90 151.500 112 151.500 127 ${143.500 + up}`, '#4A1220', 2.400) + S('M88 156.500Q95 159.500 104 158', '#FFC3C6', 3, 'opacity=".85"'); },
  // the beard
  (k, m) => { const d = 'M50 104C53 120 58 131 67 137C78 131 91 131 100 137C109 131 122 131 133 137C142 131 147 120 150 104C157 138 151 167 129 180C113 190 87 190 71 180C49 167 43 138 50 104Z'; return gloss(k, d) + P(m === 'smug' ? 'M82 151C94 155 108 153 121 145C119 157 108 161 99 161C90 161 84 157 82 151Z' : 'M83 150C94 147 106 147 117 150C115 158 107 161 100 161C93 161 85 158 83 150Z', '#4A9D94') + S(m === 'smug' ? 'M82 151C94 155 108 153 121 145' : 'M83 150C94 147 106 147 117 150', INK, 3.600) + S('M95 139C86 135 77 137 69 142C60 138 55 128 53 118M60 160C66 172 76 178 88 181', '#8CE8DF', 2.600, 'opacity=".6"'); },
  // goatee
  (k, m) => k.lip(m === 'smug' ? smirk : 'M83 150C94 147 106 147 117 150') + gloss(k, 'M100 139C90 133 78 136 73 146C71 156 74 166 82 172C92 180 108 180 118 172C126 166 129 156 127 146C122 136 110 133 100 139ZM100 144.500C108 141 116 143 120 149C122 155 118 160 112 161C104 163 96 163 88 161C82 160 78 155 80 149C84 143 92 141 100 144.500Z') + S('M95 138.500C88 135.500 80 138 76.500 146', '#9CEFE7', 2.200, 'opacity=".7"'),
  // clenched
  (k, m) => `<rect x="71" y="140" width="58" height="21" rx="9" fill="${INK}"/>` + teeth(k, 74.500, 143.500, 51, 14, 6) + S('M74.500 150.500H125.500', '#5FA29B', 1.400) + S('M66 138Q63 149 67 160M134 138Q137 149 133 160', INK, 2.600, 'opacity=".45"'),
  // the zip
  (k, m) => { let s = S('M72 150H126', INK, 11); for (let i = 0; i < 9; i++) s += S(`M${75 + i * 5.700} ${i % 2 ? 147.500 : 149}v4`, '#D7F6F2', 3); return s + k.vol('M122 143H132C135 143 136 146 135 149L133 156H121L119 149C118 146 119 143 122 143Z', '#9BD9D2', { key: 1 }) + S('M127 157V168', '#C8F0EB', 4.500) + S('M127 158V167', '#5FA29B', 1.500); },
];
const FUR = new Set([1, 2, 6, 7]); // never with a headscarf

/* ---------- heads ---------- */
const strands = (list, c, w, o) => list.map(d => S(d, c, w, `opacity="${o}"`)).join('');
const curl = (k, x, y, r) => { const right = x > 118; return `<circle cx="${x}" cy="${y}" r="${r}" fill="${k.hair}"/>` + S(`M${n2(x - r * .62)} ${n2(y + r * .1)}A${n2(r * .62)} ${n2(r * .62)} 0 0 1 ${n2(x + r * .2)} ${n2(y - r * .58)}`, right ? '#2A6460' : '#6CC4BA', 2.800, 'opacity=".8"') + (right ? S(`M${n2(x + r * .3)} ${n2(y - r * .84)}A${n2(r * .9)} ${n2(r * .9)} 0 0 1 ${n2(x + r * .74)} ${n2(y + r * .5)}`, k.hot, 2.400, 'opacity=".95"') + S(`M${n2(x + r * .2)} ${n2(y - r * .7)}A${n2(r * .76)} ${n2(r * .76)} 0 0 1 ${n2(x + r * .6)} ${n2(y + r * .4)}`, k.c, 4, 'opacity=".4"') : ''); };
const CROWN = 'M49 66C49 44 53 24 63 13C72 4 87 7 100 15C113 7 128 4 137 13C147 24 151 44 151 66Z';
const BRIM = 'M9 58C22 50 38 50 50 55H150C162 50 178 50 191 58C195 61 194 65 190 67C162 79 132 83 100 83C68 83 38 79 10 67C6 65 5 61 9 58Z';
const shade = (k, y0, y1, o = .8) => `<rect x="30" y="${y0}" width="140" height="${y1 - y0}" fill="${k.lin(`hs${y1}`, [0, y0, 0, y1], [[0, INK, o], [.55, INK, o * .62], [1, INK, 0]])}"/>`;

/** build, hat (may be hit), coloured jacket, ears, back(k), cast(k) shadow on the face, front(k), knife [x,y,angle, tipX,tipY], holes */
const HEADS = [
  { n: 'fedora', build: 'brick', hat: 1, ears: 1, knife: [143, 33, -24, 51, 60], holes: [[74, 30], [96, 42]],
    cast: k => shade(k, 60, 99),
    front: k => k.vol(CROWN, k.cloth, { inside: E(78, 20, 13, 24, k.gd, .5) + E(122, 20, 13, 24, k.gd, .6) + E(97, 32, 9, 22, k.gl, .38) + P('M46 47C76 56 124 56 154 47V70H46Z', k.lin('bd', [46, 0, 154, 0], [[0, '#2C6965'], [.3, '#123839'], [1, '#0A2022']])) + S('M46 47C76 56 124 56 154 47', '#000', 1.500, 'opacity=".25"') })
      + k.vol(BRIM, k.cloth, { key: 1, inside: E(100, 60, 60, 8, k.gd, .55) }) + S('M12 68C40 79 70 82.500 100 82.500C130 82.500 160 79 188 68', k.lin('be', [10, 0, 190, 0], [[0, '#E9FFFC', .95], [.4, mix(k.ramp, '#FFFFFF', .5), .8], [.62, k.c, .5], [.8, k.hot, 1], [1, k.hot, 1]]), 2.400) },
  { n: 'cap', build: 'jowl', hat: 1, ears: 1, knife: [146, 42, -20, 47, 66], holes: [[78, 40], [106, 34]],
    cast: k => shade(k, 62, 100),
    front: k => G('rotate(-4 100 60)', k.vol('M43 72C30 46 58 20 104 20C148 20 176 44 160 73C140 66 62 66 43 72Z', k.cloth, { inside: E(78, 36, 34, 18, k.gl, .3) + S('M104 20C96 34 90 50 88 68M104 20C120 30 134 46 140 68M104 20C78 26 60 42 52 64', INK, 2, 'opacity=".28"') + E(110, 74, 54, 12, k.gd, .7) }) + E(104, 20.500, 6, 3.600, mix(k.ramp, INK, .2))
      + k.vol('M52 71C70 61 132 61 150 71C156 78 150 85 142 84C116 79 86 79 60 84C51 85 46 78 52 71Z', k.dim, { key: 1 }) + S('M58 84C86 79 116 79 143 84', k.lin('ce', [56, 0, 146, 0], [[0, '#E9FFFC', .9], [.5, k.c, .5], [1, k.hot, 1]]), 2.200)) },
  { n: 'sidara', build: 'long', hat: 1, ears: 1, knife: [142, 30, -24, 55, 58], holes: [[78, 34], [112, 24]],
    cast: k => shade(k, 60, 94, .7),
    front: k => G('rotate(4 100 60)', k.vol('M50 77C50 48 58 20 76 7C82 3 88 6 100 12C112 6 118 3 124 7C142 20 150 48 150 77C122 66 78 66 50 77Z', k.cloth, { inside: E(100, 8, 12, 24, k.gd, .7) + P('M50 80V52C66 48 88 36 100 26C112 36 134 48 150 52V80Z', k.dim, 'opacity=".55"') + E(66, 60, 18, 14, k.gl, .3) }) + S('M50.500 53C66 48 88 36 100 26C112 36 134 48 149.500 53', k.lin('se', [50, 0, 150, 0], [[0, '#E9FFFC', .85], [.5, mix(k.ramp, '#FFFFFF', .3), .5], [1, k.hot, 1]]), 2.200) + S('M100 13V68', INK, 2, 'opacity=".35"')) },
  { n: 'shmagh', build: 'brick', ears: 0, coat: 0,
    back: k => P('M44 90C36 130 30 170 20 212H180C170 170 164 130 156 90Z', '#1A4B48'),
    cast: k => shade(k, 58, 88, .6),
    front: k => { const d = 'M100 24C142 24 160 52 158 88C158 126 172 164 184 212H128C142 176 148 140 144 94C140 74 124 68 100 68C76 68 60 74 56 94C52 140 58 176 72 212H16C28 164 42 126 42 88C40 52 58 24 100 24Z';
      k.defs.push(`<pattern id="${k.u}net" width="13" height="13" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="13" height="13" fill="#E9FBF8"/><rect x="1.5" y="1.5" width="6.400" height="6.400" rx="1" fill="${mix(k.ramp, INK, .12)}"/></pattern>`);
      return k.vol(d, k.ref('net'), { key: 1, inside: P(d, k.lin('sm', [30, 20, 172, 120], [[0, '#EFFFFD', .2], [.3, '#1B4E4B', .1], [.62, '#123C3C', .62], [1, '#0D2C2D', .86]])) + S('M58 96C54 140 58 176 70 212M142 96C146 140 142 176 130 212', INK, 9, 'opacity=".22"') })
        + S('M43 60C66 45 134 45 157 60', INK, 9.500) + S('M44 50C68 36 132 36 156 50', INK, 9.500) + S('M46 57C64 46 84 43 100 43M48 47C66 37 84 34 100 34', '#7ED6CD', 2, 'opacity=".75"') + S('M128 46C140 48 150 53 156 58M126 36.500C138 39 148 43 154 48', k.hot, 2.200); } },
  { n: 'scarf', build: 'oval', ears: 0,
    cast: k => shade(k, 56, 82, .5),
    front: k => { const hole = 'M100 60C126 60 143 76 143 102C143 136 126 172 100 172C74 172 57 136 57 102C57 76 74 60 100 60Z', d = 'M100 20C146 20 162 54 160 96C159 128 154 146 166 170L186 212H14L34 170C46 146 41 128 40 96C38 54 54 20 100 20Z';
      return k.vol(d + hole, k.cloth, { key: 1, inside: E(70, 44, 30, 20, k.gl, .35) + S(hole, INK, 9, 'opacity=".35"')
        + P('M58 128C62 160 82 180 108 180C132 180 146 166 160 176L190 220H20L36 176C46 158 52 146 58 128Z', INK, 'opacity=".14"') + P('M52 150C70 184 118 192 158 168L176 200C130 214 70 206 40 176Z', KEY, 'opacity=".12"')
        + S('M46 118C52 164 104 196 160 172', INK, 3, 'opacity=".32"') + S('M50 60C58 40 78 30 100 29', INK, 2.600, 'opacity=".22"') + S('M38 182C76 206 130 206 170 184', INK, 3, 'opacity=".28"') })
        + S('M60 92C64 72 80 62.500 100 62.500C120 62.500 136 72 140 92', mix(k.ramp, INK, .62), 5) + S('M59 88C64 70 80 60 100 60', '#EFFFFD', 1.800, 'opacity=".7"'); } },
  { n: 'bald', build: 'jowl', ears: 1, coat: 1,
    cast: k => S('M76 66Q100 61 124 66M80 75Q100 71 120 75', '#1D5450', 2.200, 'opacity=".4"') + E(78, 56, 26, 16, k.gl, .9),
    front: k => S('M62 66C66 54 74 47 84 44', '#F6FFFE', 5) + S('M90 42.500l3 -.5', '#F6FFFE', 5) },
  { n: 'slick', build: 'brick', ears: 1, coat: 1,
    cast: k => shade(k, 50, 84, .45),
    front: k => k.vol('M48 98C40 54 60 22 104 21C146 21 162 56 152 98C149 82 145 74 137 68C124 60 112 62 101 76C90 61 76 60 64 68C55 75 51 84 48 98Z', k.hair, { key: .9, inside: strands(['M62 66C66 46 80 32 104 28', 'M76 62C82 46 92 36 112 32', 'M92 64C96 50 104 42 122 38'], '#8CE8DF', 3, .62) + strands(['M112 62C116 50 124 44 136 44', 'M130 63C134 54 140 52 147 56'], k.c, 2.600, .7) }) },
  { n: 'curls', build: 'oval', ears: 0, coat: 1,
    back: k => [[42, 84, 18], [36, 108, 17], [42, 132, 15], [158, 84, 18], [164, 108, 17], [158, 132, 15]].map(a => curl(k, ...a)).join(''),
    cast: k => shade(k, 50, 92, .5),
    front: k => [[100, 26, 20], [72, 32, 20], [128, 32, 20], [50, 52, 19], [150, 52, 19], [46, 74, 14], [154, 74, 14], [84, 50, 18], [116, 50, 18], [66, 62, 14], [134, 62, 14], [100, 62, 13]].map(a => curl(k, ...a)).join('') },
  { n: 'bun', build: 'oval', ears: 1, coat: 1,
    back: k => k.vol('M100 -2C118 -2 128 10 128 22C128 36 116 44 100 44C84 44 72 36 72 22C72 10 82 -2 100 -2Z', k.hair, { inside: strands(['M80 24C82 12 92 6 104 6', 'M88 32C88 20 98 14 112 16'], '#7ED6CD', 2.800, .65) }),
    cast: k => shade(k, 50, 84, .4),
    front: k => k.vol('M50 100C40 56 62 34 100 34C138 34 160 56 150 100C148 80 138 70 122 66C108 63 92 63 78 66C62 70 52 80 50 100Z', k.hair, { key: .9, inside: strands(['M58 76C62 56 76 44 94 38', 'M72 68C78 54 86 46 98 40', 'M90 64C92 54 96 46 100 40'], '#7ED6CD', 2.600, .55) + strands(['M142 76C138 58 124 46 106 38'], k.c, 2.600, .6) }) + S('M82 38Q100 45 118 38', k.c, 6) + S('M84 37Q98 42.500 108 41', k.hot, 1.800)
      + `<circle cx="47" cy="137" r="9" fill="none" stroke="${GOLD}" stroke-width="3.600"/><circle cx="153" cy="137" r="9" fill="none" stroke="${GOLD}" stroke-width="3.600"/>` + S('M40 134A9 9 0 0 1 47 128', '#FFF6DC', 1.600) + S('M155 146A9 9 0 0 0 162 137', '#FFF6DC', 1.600) },
  { n: 'pan', build: 'long', hat: 1, ears: 1, coat: 1, knife: [146, 32, -22, 50, 56], holes: [[80, 34], [106, 26]],
    cast: k => shade(k, 60, 98),
    front: k => { const steel = k.lin('sp', [50, 0, 150, 0], [[0, '#8AD6CD'], [.12, '#E6FFFC'], [.24, '#A5E6DE'], [.42, '#3E857E'], [.62, '#1C4F4C'], [.8, '#133A3A'], [1, '#2B6964']]);
      return G('rotate(-7 100 60)', k.vol('M50 60L-1 50C-8 48 -8 39 0 40L52 47Z', k.lin('ph', [0, 38, 0, 62], [[0, '#1F5552'], [1, '#081D1F']]), { key: 1 }) + E(4, 45.500, 3, 2, '#0B2224')
        + k.vol('M49 72L54 20C55 8 145 8 146 20L151 72Z', steel, { inside: E(100, 16, 46, 6, k.gl, .7) + S('M52 34C76 40 124 40 148 34', INK, 1.800, 'opacity=".25"') + E(100, 74, 60, 8, k.gd, .7) })
        + k.vol('M44 66C62 74 138 74 156 66C160 68 160 75 156 77C136 85 64 85 44 77C40 75 40 68 44 66Z', steel, { key: 1 }) + `<circle cx="58" cy="50" r="2.600" fill="#E6FFFC"/><circle cx="57" cy="58" r="2.600" fill="#E6FFFC"/>`); } },
  { n: 'beanie', build: 'brick', hat: 1, ears: 1, knife: [143, 32, -24, 54, 58], holes: [[80, 34], [104, 26]],
    cast: k => shade(k, 66, 98, .7),
    front: k => k.vol('M48 66C44 30 70 14 100 14C130 14 156 30 152 66Z', k.cloth, { inside: strands(['M66 60C64 42 72 26 88 16', 'M84 60C83 42 88 28 96 15', 'M102 60C103 42 104 28 103 15', 'M120 60C122 42 118 28 110 16', 'M137 60C139 44 132 28 118 17'], INK, 2.200, .22) + E(74, 34, 20, 18, k.gl, .3) })
      + k.vol('M46 58C70 49 130 49 154 58C159 61 159 77 154 80C130 72 70 72 46 80C41 77 41 61 46 58Z', k.dim, { key: 1, inside: strands([56, 68, 80, 92, 104, 116, 128, 140].map(x => `M${x} 50V82`), INK, 2.400, .28) }) },
  { n: 'bob', build: 'oval', ears: 0, coat: 1,
    back: k => P('M44 80C36 120 36 146 42 158H158C164 146 164 120 156 80Z', '#0D292A'),
    cast: k => shade(k, 74, 104, .6),
    front: k => k.vol('M100 22C150 22 170 60 168 104C168 130 166 146 160 160C152 166 140 164 134 158C142 138 146 114 142 88C122 80 78 80 58 88C54 114 58 138 66 158C60 164 48 166 40 160C34 146 32 130 32 104C30 60 50 22 100 22Z', k.hair, { key: 1, inside: P('M34 70C58 50 90 46 112 47C140 48 158 58 168 70L168 82C150 66 132 60 108 60C84 60 58 66 33 86Z', k.lin('bg', [30, 0, 170, 0], [[0, '#C8FFF8', .85], [.45, '#6CC4BA', .55], [.7, '#275B57', .3], [1, k.c, .7]])) + strands(['M74 82C74 76 76 70 78 66M100 80C100 74 100 70 100 66M126 82C126 76 124 70 122 66'], INK, 2, .5) }) },
];
export const PARTS = [LIGHTS.length, EYES.length, MOUTHS.length, HEADS.length];
export const HATS = HEADS.map(h => !!h.hat);

/* ---------- what is thrown leaves a mark ---------- */
const BLADE = (k, a, b, h = 7) => P(`M${a} 0C${a + 16} ${-h} ${a + 30} ${-h} ${b} ${-h}V${h}H${a + 34}C${a + 18} ${h} ${a + 8} ${h * .6} ${a} 0Z`, k.steel) + P(`M${a} 0C${a + 8} ${h * .6} ${a + 18} ${h} ${a + 34} ${h}H${b}V${h * .2}H${a + 14}Z`, '#2C6A65', 'opacity=".75"') + S(`M${a + 6} ${-h * .5}C${a + 16} ${-h + .6} ${a + 30} ${-h + .8} ${b - 1} ${-h + .8}`, '#FFFFFF', 1.800);
const HANDLE = k => `<rect x="0" y="-11" width="7" height="22" rx="3" fill="#CDEFEA"/><rect x="4" y="-11" width="3" height="22" rx="1.500" fill="#4A8F88"/>` + k.vol('M7 -8H44C52 -8 55 -4 55 1C55 6 51 9 44 9C32 6 20 9 7 8Z', k.lin('kh', [0, -9, 0, 10], [[0, '#FF8D78'], [.4, '#C93440'], [1, '#5E1626']]), { key: 0, rim: 0 }) + [17, 30, 43].map(x => `<circle cx="${x}" cy="0" r="2.600" fill="#FFE3B0"/>`).join('');
const steel = k => (k.steel ||= k.lin('ks', [0, -8, 0, 8], [[0, '#FFFFFF'], [.45, '#BDF1EB'], [1, '#6DB9B0']]));
function knifeIn(k, H) {
  steel(k);
  if (!H.hat) { // no hat: caught between the teeth
    return `<rect x="70" y="140" width="60" height="22" rx="9" fill="${INK}"/>` + teeth(k, 73.500, 143, 53, 16, 6) + G('translate(118 151) rotate(-5)', BLADE(k, -92, 0, 6.500) + HANDLE(k)) + [0, 1, 2, 3, 4].map(i => `<rect x="${76 + i * 9}" y="143" width="8" height="6.500" rx="1.500" fill="#F1FFFD"/>`).join('');
  }
  const [x, y, a, tx, ty] = H.knife;
  return G(`translate(${tx} ${ty}) rotate(${a})`, P('M-26 0C-16 -6 -8 -7 4 -7V7C-8 7 -18 5 -26 0Z', k.steel) + P('M-26 0C-18 5 -8 7 4 7V1H-20Z', '#2C6A65', 'opacity=".7"') + E(4, 0, 2.600, 8.500, INK))
    + G(`translate(${x} ${y}) rotate(${a})`, E(-7, 0, 3, 9, INK) + `<rect x="-7" y="-6.500" width="9" height="13" fill="${k.steel}"/>` + G('translate(1 0)', HANDLE(k)));
}
const smoke = (k, x, y, s = 1, o = 1) => { const d = `M${x} ${y}C${x - 10 * s} ${y - 12 * s} ${x + 12 * s} ${y - 20 * s} ${x + 2 * s} ${y - 34 * s}C${x - 6 * s} ${y - 44 * s} ${x + 8 * s} ${y - 52 * s} ${x + 4 * s} ${y - 64 * s}`; const g = k.lin(`sm${x}_${y}`, [0, y, 0, y - 64 * s], [[0, '#E9FFFC', .85], [.6, '#BDF1EB', .42], [1, '#BDF1EB', 0]]); return S(d, g, 10 * s, `opacity="${.45 * o}"`) + S(d, g, 5 * s, `opacity="${.8 * o}"`) + S(d, k.lin(`sr${x}_${y}`, [0, y, 0, y - 60 * s], [[0, k.c, .9], [1, k.c, 0]]), 1.600 * s, `transform="translate(${4 * s} 1)"`); };
const hole = (k, x, y, r = 6.500) => `<circle cx="${x}" cy="${y}" r="${r + 2.600}" fill="#FF7A3D" opacity=".55"/><circle cx="${x}" cy="${y}" r="${r}" fill="#071719"/>` + S(`M${x - r * .9} ${y + r * .5}A${r} ${r} 0 0 0 ${x + r} ${y}`, '#FFD793', 1.800);
function shots(k, H) { const at = H.hat ? H.holes : [[50, 184], [150, 184]]; return at.map(([x, y]) => hole(k, x, y, H.hat ? 6.500 : 8)).join('') + at.map(([x, y], i) => smoke(k, x, y - 5, H.hat ? .8 : 1.200)).join(''); }
const sole = 'M0 -31C10 -31 15 -22 14 -12C13 -4 10 0 10 8C11 20 8 30 -1 30C-10 30 -13 21 -12 10C-11 1 -15 -5 -15 -14C-15 -24 -9 -31 0 -31Z';
const print = k => G('translate(68 128) rotate(-16) scale(1.02)', P(sole, '#F2493F', 'opacity=".9"') + P(sole, k.lin('pr', [-15, 0, 15, 0], [[0, '#FF8F7E', .8], [1, '#A9202F', .5]])) + strands([-22, -14, -6, 3, 12, 21].map(y => `M-9 ${y}q4.500 -4 9 0t9 0`), '#8FE3D9', 2.300, .85));
const splat = k => G('translate(129 96)', P('M-2 -33C5 -35 6 -25 12 -25C20 -27 27 -21 24 -14C22 -8 33 -7 33 2C33 10 24 9 24 15C25 24 24 40 19 40C14 40 16 25 11 24C6 24 7 33 3 34C-2 34 -1 25 -6 23C-13 24 -11 48 -17 48C-23 47 -19 26 -23 18C-28 13 -34 10 -32 2C-30 -5 -22 -4 -22 -10C-26 -18 -20 -26 -12 -24C-7 -24 -8 -32 -2 -33Z', k.lin('to', [-28, -28, 26, 34], [[0, '#FF8A72'], [.4, '#EE3E3C'], [1, '#8E1A2A']])) + S('M-20 -14C-16 -20 -10 -21 -5 -21M-26 3C-25 0 -22 -1 -19 -2', '#FFE1D6', 3.400, 'opacity=".9"') + S('M29 1C30 6 22 7 21 13', '#FFB39E', 2, 'opacity=".8"') + [[-8, -4, 20], [6, 6, -30], [10, -10, 50], [-12, 10, 80], [0, -16, 10]].map(([x, y, a]) => `<ellipse cx="${x}" cy="${y}" rx="3.400" ry="2" transform="rotate(${a} ${x} ${y})" fill="#FFCF6B"/>`).join(''));
const FRIZZ = 'M50 92C44 82 38 78 26 78C36 72 38 66 24 54C38 56 42 50 34 32C48 42 54 38 54 16C64 32 72 30 80 4C86 26 94 26 102 0C106 26 114 28 126 8C126 30 134 34 148 20C144 38 150 44 168 38C158 52 160 58 176 62C162 66 158 74 172 82C160 80 154 84 150 92C146 74 128 62 100 62C72 62 54 74 50 92Z';
const soot = (k, H, d) => `<g clip-path="${k.clip(d)}">${P(d, '#0C2527', 'opacity=".93"')}${E(66, 78, 26, 14, '#3A7F78', .25)}${E(72, 160, 20, 10, '#3A7F78', .22)}${E(LX, EY, 22, 18, '#5FB4AA', .75)}${E(RX, EY, 22, 18, '#2F746E', .8)}${S(d, k.R, 24, 'opacity=".35"')}${S(d, k.H, 5.400)}</g>`;

/* ---------- a player ---------- */
export function face(code, { mood = 'calm', marks = [] } = {}) {
  const [c, e, m0, h] = [...String(code).padEnd(4, '0')].map((x, i) => (parseInt(x, 36) || 0) % PARTS[i]);
  const H = HEADS[h], m = H.n === 'scarf' && FUR.has(m0) ? 0 : m0, B = BUILD[H.build], has = x => marks.includes(x);
  const k = kit(LIGHTS[c], { dead: mood === 'dead' });
  k.eL = k.lin('eL', [62, 92, 92, 114], [[0, '#FFFFFF'], [1, '#D2F6F1']]); k.eR = k.lin('eR', [108, 92, 138, 114], [[0, '#EAFDFA'], [1, '#A6DCD5']]);
  k.lidL = k.lin('lL', [0, 86, 0, 104], [[0, '#4A9D94'], [1, '#B4F5EE']]); k.lidR = k.lin('lR', [0, 86, 0, 104], [[0, '#225B57'], [1, '#5FB0A7']]);
  k.ink2 = k.lin('i2', [48, 126, 152, 170], [[0, '#2F6F6A'], [.25, '#123738'], [1, '#0A2022']]); k.glare = k.lin('ga', [104, 84, 142, 122], [[0, '#F6FFFE'], [.5, '#A5EDE5'], [1, k.c]]);
  k.lip = (d, w = 4.800) => E(100, 160, 17, 5, k.gd, .5) + S(d, INK, w) + S('M91 156.500Q99 159 107 156', '#BDF7F0', 2.400, 'opacity=".4"');
  const sooty = has('soot'), X = EYES[e](k, mood), hurt = mood === 'ouch' || has('knife') && !H.hat;
  // the look: mood first, then what the parts say
  let eyes = X.e, brows = X.b, over = X.o || '', mouth = MOUTHS[m](k, mood);
  const covered = e === 2 || e === 3;
  if (mood === 'dead') { eyes = cross(LX) + (e === 3 ? '' : cross(RX)); if (e === 2) { eyes = ''; over = shades(k) + S(`M${LX - 8} 96l15 16m0 -16l-15 16M${RX - 7} 96l15 16m0 -16l-15 16`, '#CFF7F2', 4); } }
  if (mood === 'ouch') {
    const pain = brow(k, 'M60 88Q74 77 91 78', 8) + brow(k, 'M109 78Q126 77 140 88', 8);
    if (e === 2) { eyes = wince(LX); brows = brow(k, 'M60 82Q74 72 91 74', 7.500) + brow(k, 'M109 78Q126 72 140 80', 7); over = G('translate(4 9) rotate(11 124 100)', shades(k)); }
    else { eyes = wince(LX) + (e === 3 ? '' : wince(RX)); brows = pain; }
    if (![1, 2, 6, 7].includes(m)) { const d = 'M76 146C90 139 112 139 125 146C129 156 122 166 100 166C78 166 72 156 76 146Z'; mouth = P(d, INK) + `<g clip-path="${k.clip(d)}">${teeth(k, 74, 140, 53, 12, 6, m === 3 ? 3 : -1)}${teeth(k, 78, 159, 45, 9, 5)}</g>` + S(d, INK, 4); }
    else mouth = P('M86 154H114C116 164 110 169 100 169C90 169 84 164 86 154Z', INK) + `<rect x="90" y="156" width="20" height="5" rx="2" fill="#E9FFFC"/>` + G('rotate(4 100 145)', mouth);
  }
  if (mood === 'smug' && !covered) { eyes = ball(k, LX, { up: 1, dn: 7.500, px: 3, py: 1, lid: 13 }) + ball(k, RX, { up: 3, dn: 8, px: 3, py: 1, lid: 14 }) + bags(.5); brows = brow(k, 'M60 86Q77 83 93 89', 8) + brow(k, 'M107 80Q122 67 141 76', 8); }
  if (mood === 'smug' && e === 2) brows = brow(k, 'M60 82Q76 77 92 83', 7) + brow(k, 'M107 78Q122 65 141 74', 7);
  if (sooty) { eyes = ball(k, LX, { w: 16, up: 14, dn: 13, pr: 4.800, lash: 0 }) + ball(k, RX, { w: 16, up: 14, dn: 13, pr: 4.800, lash: 0 }); brows = ''; mouth = `<rect x="74" y="142" width="52" height="17" rx="7" fill="#071719"/>` + teeth(k, 77, 144.500, 46, 12, 6, m === 3 ? 3 : -1); if (e !== 2 && e !== 3 && e !== 6) over = ''; if (e === 2) over = G('translate(6 30) rotate(16 100 100)', shades(k)); }
  const fur = m === 6; // the beard lies over jaw and ears
  const mod = E(77, 100, 24, 19, k.gd, .5) + E(123, 100, 24, 19, k.gd, .5) + E(70, 126, 20, 13, k.gl, .55) + E(82, 70, 34, 20, k.gl, .4) + E(140, 134, 26, 36, k.gd, .35) + E(153, 124, 30, 54, k.gc, .34) + E(94, 166, 20, 8, k.gl, .5) + S('M80 134Q72 142 71 152', '#1D5450', 2.600, 'opacity=".45"') + S('M120 134Q128 142 129 152', '#0B2A2B', 2.600, 'opacity=".45"') + (H.cast ? H.cast(k) : '');
  const blown = sooty && !['shmagh', 'scarf', 'bald'].includes(H.n);
  const fig = (blown ? '' : H.back ? H.back(k) : '') + body(k, H.coat) + (H.ears || blown ? ear(k, -B.ear) + ear(k, B.ear) : '')
    + k.vol(B.d, k.skin, { inside: mod, key: .7 }) + (sooty ? soot(k, H, B.d) : '')
    + (fur ? mouth : '') + (sooty ? '' : nose(k, B.nose)) + (sooty ? S(`M92 ${B.nose[2] - 2}Q100 ${B.nose[2] + 6} 108 ${B.nose[2] - 2}`, '#3A7F78', 3, 'opacity=".7"') : '') + (fur ? '' : mouth) + eyes + brows
    + (H.n === 'scarf' || H.n === 'shmagh' || H.n === 'bob' ? over + H.front(k) : (blown ? k.vol(FRIZZ, k.hair, { key: .9 }) : H.front(k)) + over);
  k.defs.push(`<linearGradient id="${k.u}fd" x1="0" y1="0" x2="0" y2="1"><stop offset=".79" stop-color="#fff"/><stop offset=".94" stop-color="#fff" stop-opacity=".0"/></linearGradient><mask id="${k.u}m" maskUnits="userSpaceOnUse" x="-40" y="-40" width="280" height="252"><rect x="-40" y="-40" width="280" height="252" fill="${k.ref('fd')}"/></mask>`);
  const top = (has('slipper') ? print(k) : '') + (has('splat') ? splat(k) : '') + (has('shot') && !blown ? shots(k, H) : has('shot') ? shots(k, {}) : '') + (has('knife') ? knifeIn(k, blown ? {} : H) : '') + (sooty ? smoke(k, 66, 22, .9) + smoke(k, 128, 18, 1.050) : '');
  return svg(k, 200, 200, `<g mask="${k.ref('m')}">${fig}</g>${top}`, 'nz nz-face');
}

/* ---------- things to throw: 120 × 120 ---------- */
const ITEMS = {
  slipper: k => G('translate(60 60) rotate(30) scale(1.78)', P(sole, '#07191B', 'transform="translate(2.500 3)" opacity=".55"') + P(sole, k.lin('s1', [-15, -20, 14, 20], [[0, '#C9FFF7'], [.4, '#5CD0C4'], [1, '#1F6F69']])) + S(sole, '#FF6652', 2.600)
    + S('M-9 14q4.500 3 9 0M-10 20q5 3 11 0', '#134A47', 1.500, 'opacity=".5"') + S('M0 -20C-3 -11 -12 -8 -13.500 3M0 -20C3 -11 9 -8 10 3', '#8E1A2A', 8) + S('M0 -20C-3 -11 -12 -8 -13.500 3M0 -20C3 -11 9 -8 10 3', '#FF6652', 5.600) + S('M-2 -17C-5 -11 -11 -8 -13 0', '#FFD2C6', 1.600) + `<circle cx="0" cy="-20" r="3.200" fill="#FFE3B0"/>`),
  knife: k => { k.steel = k.lin('ks', [0, -11, 0, 11], [[0, '#FFFFFF'], [.45, '#BDF1EB'], [1, '#6DB9B0']]); return G('translate(61 59) rotate(-45) scale(1.16)', BLADE(k, -60, 0, 11) + G('scale(1 1.250)', HANDLE(k))) + glint(28, 78, 9, '#FFFFFF'); },
  gun: k => { const st = k.lin('g1', [0, 28, 0, 110], [[0, '#C9F6F0'], [.14, '#6DB9B0'], [.32, '#2F7A73'], [1, '#123A3B']]);
    return G('rotate(-8 60 60)', S('M50 60C49 77 55 82 66 81H78', '#57AFA5', 5.500) + S('M66 62C67 69 65 73 61 76', '#C9F6F0', 4) + k.vol('M20 52H104C105 66 110 84 114 101C115 105 113 108 109 108H88C84 108 82 106 81 102L75 76H60C54 76 52 72 51 63H20Z', st, { key: 1, w: .6 })
      + P('M81 63H100L107 100H89Z', k.lin('g2', [80, 60, 108, 100], [[0, '#FF9A82'], [.45, '#D53C46'], [1, '#6A1828']])) + strands(['M86 74L100 71M88 82L102 79M90 90L104 87'], '#5E1626', 2, .7)
      + k.vol('M8 31H100C106 31 108 34 108 39V54H12C9 54 7 52 7 49V34C7 32 7 31 8 31Z', st, { key: 1, w: .6 }) + S('M11 33.500H98', '#F6FFFE', 2.200) + strands([84, 90, 96].map(x => `M${x} 38V49`), '#0B2224', 2.600, .7) + `<rect x="4" y="38" width="7" height="9" rx="2" fill="#071719"/><rect x="13" y="26" width="7" height="6" rx="1.500" fill="#BDF1EB"/>`); },
  grenade: k => { const R = 'M60 38C84 36 98 54 97 74C96 97 80 111 60 111C40 111 24 97 23 74C22 54 36 36 60 38Z';
    return S('M66 22C86 18 100 30 103 50L105 74', '#0B2A2B', 11) + S('M66 22C86 18 100 30 103 50L105 74', '#8FE3D9', 7.500) + S('M70 20C86 18 98 29 101 48', '#F6FFFE', 2)
      + k.vol(R, k.lin('r1', [28, 42, 96, 108], [[0, '#FFB09C'], [.25, '#FF6652'], [.6, '#C92A3B'], [1, '#6A1424']]), { key: 0, w: .7, inside: strands(['M42 38C32 58 32 92 44 112', 'M60 36V112', 'M78 38C88 58 88 92 76 112', 'M22 62C42 70 78 70 98 62', 'M22 86C42 94 78 94 98 86'], '#5A0F1E', 3.400, .55) + E(42, 58, 13, 10, k.gl, .8) })
      + k.vol('M45 42L38 20L51 28L60 14L69 28L82 20L75 42C66 46 54 46 45 42Z', k.lin('r2', [40, 16, 82, 44], [[0, '#FFC2B0'], [.4, '#E8475F'], [1, '#7A1626']]), { key: 0, w: .5 })
      + `<circle cx="27" cy="29" r="12" fill="none" stroke="#8A5A10" stroke-width="6.500"/><circle cx="27" cy="29" r="12" fill="none" stroke="${GOLD}" stroke-width="4.600"/>` + S('M17.500 25A11 11 0 0 1 26 17.500', '#FFF6DC', 1.800) + S('M38 33L52 34', GOLD, 4); },
  tomato: k => k.vol('M60 34C86 26 108 44 106 70C104 96 84 108 60 108C36 108 16 96 14 70C12 44 34 26 60 34Z', k.lin('t1', [24, 34, 98, 104], [[0, '#FFA08A'], [.3, '#FF5A4C'], [1, '#8E1A2A']]), { key: 0, w: .7, inside: E(38, 54, 16, 12, k.gl, .85) }) + P('M60 40C52 48 42 46 34 50C38 40 44 34 52 32C50 26 52 18 58 12L64 14C61 20 62 26 66 31C76 30 84 36 88 46C78 42 70 46 60 40Z', k.lin('t2', [34, 12, 88, 50], [[0, '#A6FFF3'], [.5, '#32A08F'], [1, '#14504B']])),
  rose: k => S('M58 62C58 82 62 98 70 114', '#1F6F69', 7) + S('M57 62C57 82 61 98 69 114', '#7ED6CD', 2.200) + P('M61 92C76 78 92 78 100 84C92 98 78 102 63 98Z', '#3FB0A2') + P('M58 80C44 70 32 72 24 78C32 90 46 92 59 88Z', '#75CCC3') + k.vol('M60 8C84 6 94 22 92 40C90 60 76 72 59 72C42 72 27 60 26 40C25 22 38 8 60 8Z', k.lin('o1', [30, 10, 92, 70], [[0, '#FFB09C'], [.35, '#F2493F'], [1, '#7A1626']]), { key: 0, w: .6, inside: E(42, 26, 14, 10, k.gl, .5) }) + strands(['M44 30C52 18 70 20 72 32C73 42 60 46 55 39C52 33 60 29 64 34', 'M28 38C34 58 56 64 74 54', 'M90 34C88 46 82 54 72 58'], '#6A1424', 3.600, .75),
};
export function item(kind) {
  const k = kit('#FF6652', { box: 120, rim: [56, 104] });
  return svg(k, 120, 120, (ITEMS[kind] || ITEMS.slipper)(k), 'nz nz-item');
}

/* ---------- the wordmark: two bent tubes on the wall ---------- */
export function logo() {
  const k = kit('#5CF5DF'), t = (s, y, size, x) => `<text x="170" y="${y}" font-size="${size}" text-anchor="middle" direction="rtl" font-family="Marhey, Alexandria, Rubik, sans-serif" font-weight="700" stroke-linejoin="round" stroke-linecap="round" ${x}>${s}</text>`;
  const tube = (s, y, z, body, deep, fill) => [[34, .05], [24, .07], [16, .11], [11, .18]].map(([w, o]) => t(s, y, z, `fill="none" stroke="${body}" stroke-width="${w}" opacity="${o}"`)).join('') + t(s, y + 3, z, `fill="none" stroke="#061718" stroke-width="7" opacity=".5"`) + t(s, y, z, `fill="none" stroke="${deep}" stroke-width="12.500"`) + t(s, y, z, `fill="none" stroke="${body}" stroke-width="10.500"`) + t(s, y, z, 'fill="none" stroke="#FFFFFF" stroke-width="7"') + t(s, y, z, `fill="none" stroke="${body}" stroke-width="3.200"`) + t(s, y, z, `fill="${fill}"`);
  const pin = (x, y) => `<rect x="${x - 3}" y="${y - 6}" width="6" height="12" rx="2" fill="#8FE3D9"/><rect x="${x - 3}" y="${y - 1}" width="6" height="2.500" fill="#143B3B"/>`;
  const glow = k.rad('lg', [[0, '#5CF5DF', .2], [.55, '#5CF5DF', .07], [1, '#5CF5DF', 0]]);
  return svg(k, 340, 210, `<ellipse cx="170" cy="100" rx="190" ry="120" fill="${glow}"/>` + tube('مافيا', 98, 104, '#5CF5DF', '#1C8C80', '#1F6A64') + tube('المحلة', 182, 66, '#FF6652', '#A62A2C', '#6E2530') + pin(60, 62) + pin(282, 62), 'nz nz-logo');
}

/* ---------- the big picture of a card: 300 × 340, lit from inside ---------- */
const ROLES = { citizen: ['4141', '#5CF5DF', '#0F4A48'], mafia: ['0240', '#FF5A4C', '#4A1220'], boss: ['0010', '#FF3D3D', '#4A1220'], doctor: ['7605', '#7ED6CD', '#0F4A48'], detective: ['1120', '#5CF5DF', '#0F4A48'] };
export function role(id) {
  const [code, glow, base] = ROLES[id] || ROLES.citizen, k = kit(glow), bg = k.lin('rb', [0, 0, 0, 340], [[0, mix(base, INK, .45)], [.6, base], [1, mix(base, glow, .28)]]), g = k.rad('rg', [[0, glow, .75], [.5, glow, .26], [1, glow, 0]]);
  const who = face(code, { mood: id === 'boss' || id === 'mafia' ? 'smug' : 'calm' }).replace('<svg ', '<svg x="2" y="44" width="296" height="296" ');
  return svg(k, 300, 340, `<rect width="300" height="340" rx="28" fill="${bg}"/><ellipse cx="150" cy="190" rx="170" ry="170" fill="${g}" clip-path="${k.clip('M28 0H272A28 28 0 0 1 300 28V312A28 28 0 0 1 272 340H28A28 28 0 0 1 0 312V28A28 28 0 0 1 28 0Z')}"/>${who}`, 'nz nz-role');
}
