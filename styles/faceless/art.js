// «بلا وجه»: nobody has a face, because nobody knows who anybody is.
// A player is only what he wears, floating in front of his colour. Everything here is drawn on a 200×200 tile:
// hat 0–88, eyes on the line y=108, mouth on the line y=146, collar from 166 down. Light comes from the upper left.
// Outlines of «ما ڡٮا» (no dots: the hat and the moustache are the dots) and «المحلة», Alexandria Black, SIL Open Font License. 1000 units per em.
const MAFIA = "M253 0V-225H368V0ZM70 0V-901H263V0ZM368 0V-225Q376 -225 382 -194.5Q388 -164 388 -114Q388 -62 382 -31Q376 0 368 0ZM368 0V-225H426Q463 -225 483 -232.5Q503 -240 511 -258.5Q519 -277 519 -309V-537H712V-309Q712 -214 677 -145Q642 -76 578 -38.5Q514 -1 426 0ZM805 0Q717 0 653 -37.5Q589 -75 554 -144.5Q519 -214 519 -309H712Q712 -277 720 -258.5Q728 -240 748 -232.5Q768 -225 805 -225H838V0ZM838 0V-225Q846 -225 852 -194.5Q858 -164 858 -114Q858 -62 852 -31Q846 0 838 0ZM368 0Q360 0 354 -31Q348 -62 348 -114Q348 -164 354 -194.5Q360 -225 368 -225ZM838 0V-225H1272V-501H1465V0ZM1070 -12Q1033 -28 1002 -65.5Q971 -103 952.5 -155Q934 -207 934 -266Q934 -355 975 -420Q1016 -485 1085.5 -521Q1155 -557 1238 -557Q1301 -557 1360 -539Q1419 -521 1465 -501L1388 -307Q1340 -327 1299 -337Q1258 -347 1222 -347Q1182 -347 1155 -336Q1128 -325 1114 -306.5Q1100 -288 1100 -265Q1100 -243 1112.5 -216Q1125 -189 1141 -179ZM838 0Q830 0 824 -31Q818 -62 818 -114Q818 -164 824 -194.5Q830 -225 838 -225ZM1768 0V-225H1883V0ZM1585 0V-901H1778V0ZM1883 0V-225Q1891 -225 1897 -194.5Q1903 -164 1903 -114Q1903 -62 1897 -31Q1891 0 1883 0ZM1883 0V-225Q1921 -225 1948.5 -234Q1976 -243 2001 -266.5Q2026 -290 2056 -331Q2083 -366 2114 -402.5Q2145 -439 2183.5 -470Q2222 -501 2269.5 -520Q2317 -539 2377 -539Q2436 -539 2483 -515Q2530 -491 2563.5 -447Q2597 -403 2615 -342Q2633 -281 2633 -206Q2633 -146 2619 -81.5Q2605 -17 2582 37L2393 -33Q2416 -73 2428 -117Q2440 -161 2440 -206Q2440 -264 2422 -291Q2404 -318 2374 -318Q2352 -318 2325 -303.5Q2298 -289 2269 -261.5Q2240 -234 2210 -195Q2159 -125 2110.5 -82.5Q2062 -40 2008 -20Q1954 0 1883 0ZM2571 -188 2582 37Q2476 43 2398 35.5Q2320 28 2261.5 8Q2203 -12 2157.5 -43Q2112 -74 2073 -115L2196 -244Q2228 -211 2278.5 -197.5Q2329 -184 2401 -183.5Q2473 -183 2571 -188ZM1883 0Q1875 0 1869 -31Q1863 -62 1863 -114Q1863 -164 1869 -194.5Q1875 -225 1883 -225Z";
const MAHALLA = "M335 -49Q278 -49 225 -64.5Q172 -80 130 -111.5Q88 -143 64 -190.5Q40 -238 40 -301Q40 -373 72.5 -428Q105 -483 162.5 -519.5Q220 -556 297.5 -574.5Q375 -593 465 -593V-408Q406 -408 362.5 -400.5Q319 -393 290 -378.5Q261 -364 247 -344Q233 -324 233 -300Q233 -280 243 -265Q253 -250 275.5 -242Q298 -234 333 -234Q368 -234 398.5 -242.5Q429 -251 458 -267L553 -106Q504 -78 447.5 -63.5Q391 -49 335 -49ZM735 0Q647 0 583 -37.5Q519 -75 484 -144.5Q449 -214 449 -309V-626H642V-309Q642 -277 650 -258.5Q658 -240 678 -232.5Q698 -225 735 -225H768V0ZM768 0V-225Q776 -225 782 -194.5Q788 -164 788 -114Q788 -62 782 -31Q776 0 768 0ZM414 -706Q378 -706 355.5 -728Q333 -750 333 -785Q333 -821 355.5 -843.5Q378 -866 414 -866Q449 -866 471.5 -843.5Q494 -821 494 -785Q494 -750 471.5 -728Q449 -706 414 -706ZM232 -706Q196 -706 173.5 -728Q151 -750 151 -785Q151 -821 173.5 -843.5Q196 -866 232 -866Q267 -866 289.5 -843.5Q312 -821 312 -785Q312 -750 289.5 -728Q267 -706 232 -706ZM768 0V-225H823Q860 -225 880 -232.5Q900 -240 908 -258.5Q916 -277 916 -309V-901H1109V-309Q1109 -214 1074 -145Q1039 -76 975 -38.5Q911 -1 823 0ZM1202 0Q1114 0 1050 -37.5Q986 -75 951 -144.5Q916 -214 916 -309H1109Q1109 -277 1117 -258.5Q1125 -240 1145 -232.5Q1165 -225 1202 -225H1227V0ZM1227 0V-225Q1235 -225 1241 -194.5Q1247 -164 1247 -114Q1247 -62 1241 -31Q1235 0 1227 0ZM768 0Q760 0 754 -31Q748 -62 748 -114Q748 -164 754 -194.5Q760 -225 768 -225ZM1839 0V-225H1979V0ZM1227 0Q1219 0 1213 -31Q1207 -62 1207 -114Q1207 -164 1213 -194.5Q1219 -225 1227 -225ZM1671 -170V-271Q1671 -299 1652 -321.5Q1633 -344 1596 -357Q1559 -370 1505 -370Q1468 -370 1428.5 -362Q1389 -354 1360 -342L1275 -531Q1327 -563 1386 -579Q1445 -595 1505 -595Q1574 -595 1638 -574.5Q1702 -554 1753 -513Q1804 -472 1834 -411.5Q1864 -351 1864 -271V-170ZM1227 0V-225H1897L1854 0ZM1979 0V-225Q1987 -225 1993 -194.5Q1999 -164 1999 -114Q1999 -62 1993 -31Q1987 0 1979 0ZM2815 0Q2732 0 2670 -37.5Q2608 -75 2573.5 -144.5Q2539 -214 2539 -309V-325L2710 -309L2723 -287Q2726 -264 2735 -250Q2744 -236 2763.5 -230.5Q2783 -225 2815 -225H2848V0ZM1979 0Q1971 0 1965 -31Q1959 -62 1959 -114Q1959 -164 1965 -194.5Q1971 -225 1979 -225ZM1979 0V-225Q2017 -225 2044.5 -234Q2072 -243 2097 -266.5Q2122 -290 2152 -331Q2179 -366 2210 -402.5Q2241 -439 2279.5 -470Q2318 -501 2365.5 -520Q2413 -539 2473 -539Q2532 -539 2579 -515Q2626 -491 2659.5 -447Q2693 -403 2711 -342Q2729 -281 2729 -206Q2729 -146 2715 -81.5Q2701 -17 2678 37L2489 -33Q2512 -73 2524 -117Q2536 -161 2536 -206Q2536 -264 2518 -291Q2500 -318 2470 -318Q2448 -318 2421 -303.5Q2394 -289 2365 -261.5Q2336 -234 2306 -195Q2255 -125 2206.5 -82.5Q2158 -40 2104 -20Q2050 0 1979 0ZM2667 -188 2678 37Q2572 43 2494 35.5Q2416 28 2357.5 8Q2299 -12 2253.5 -43Q2208 -74 2169 -115L2292 -244Q2324 -211 2374.5 -197.5Q2425 -184 2497 -183.5Q2569 -183 2667 -188ZM2848 0V-225Q2856 -225 2862 -194.5Q2868 -164 2868 -114Q2868 -62 2862 -31Q2856 0 2848 0ZM2848 0V-225H2999V-901H3192V0ZM2848 0Q2840 0 2834 -31Q2828 -62 2828 -114Q2828 -164 2834 -194.5Q2840 -225 2848 -225ZM3312 0V-901H3505V0Z";
const WIDE = [2683, 3575];

export const INK = '#0B2224', PAPER = '#F1FBF9', NEON = '#5CF5DF', GOLD = ['#FFEDAE', '#DE9620'];

// light, middle, deep, a neighbour hue for the far corner, accent (light, dark), lipstick, shadow on the tile
export const TILES = [
  { n: 'turquoise', c: ['#BDFFF5', '#5AD5C8', '#1A8482', '#36BCC6'], a: ['#FF9474', '#E23B47'], lip: ['#F0395A', '#A80F38'], s: '#0A4B4E' },
  { n: 'teal', c: ['#74DDCF', '#26918A', '#0C4C53', '#137783'], a: ['#FFDD7C', '#F0972A'], lip: ['#FF7B7B', '#CF2F4C'], s: '#021D21' },
  { n: 'coral', c: ['#FFD0AC', '#FF7E63', '#CF2950', '#FF5C7C'], a: ['#B2FFF5', '#2DB9B0'], lip: ['#A3123F', '#5F0A2C'], s: '#7A0F33' },
  { n: 'amber', c: ['#FFF0A8', '#FFBF40', '#E66C10', '#FFA138'], a: ['#4FD3C7', '#117A78'], lip: ['#E8344F', '#A30F35'], s: '#8C3B05' },
  { n: 'violet', c: ['#D8C8FF', '#8F6EEE', '#43239E', '#B25FDD'], a: ['#FFE485', '#F2A02E'], lip: ['#D81E5B', '#8C0D3F'], s: '#24105F' },
  { n: 'rose', c: ['#FFDFDD', '#F593A6', '#B93C72', '#EE77A6'], a: ['#43BDB2', '#0F6466'], lip: ['#B3143F', '#6E0A30'], s: '#6A1642' },
  { n: 'sky', c: ['#DCF5FF', '#70C2FA', '#2264C6', '#5596FA'], a: ['#FFA17C', '#E5414B'], lip: ['#EC3557', '#A30F38'], s: '#0E3C80' },
  { n: 'olive', c: ['#F4EDA2', '#BDB44C', '#6C6C1E', '#8FA540'], a: ['#97F5E9', '#2A9C95'], lip: ['#D42A45', '#8E1130'], s: '#3A3B0B' },
  { n: 'brick', c: ['#FBB88E', '#C4563A', '#7A1E20', '#AC3C3E'], a: ['#FFE291', '#E7A22C'], lip: ['#7E0E33', '#4C0820'], s: '#450D10' },
  { n: 'night', c: ['#9FB4FF', '#4A62CC', '#1D2670', '#6749C8'], a: ['#B2FFF5', '#33BDB2'], lip: ['#FF6B7E', '#CE2A50'], s: '#0B0F3B' },
];

export const info = {
  id: 'faceless', name: 'بلا وجه', title: 'Alexandria', text: 'Alexandria',
  colors: { ink: INK, inkSoft: '#143B3B', paper: PAPER, turquoise: '#5AD5C8', deep: '#1A8482', neon: NEON, town: '#5AD5C8', mafia: '#FF7E63', mafiaDeep: '#CF2950', gold: '#F2B33D' },
};

/* ---------- pencil box ---------- */
let serial = 0;
const P = (d, f, more = '') => `<path d="${d}" fill="${f}"${more ? ' ' + more : ''}/>`;
/** A solid whose corners are softened by a line of its own colour. */
const S = (d, f, w = 3) => `<path d="${d}" fill="${f}" stroke="${f}" stroke-width="${w}" stroke-linejoin="round"/>`;
const L = (d, w, f, more = '') => `<path d="${d}" fill="none" stroke="${f}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${more ? ' ' + more : ''}/>`;
const O = (x, y, r, f, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"${more ? ' ' + more : ''}/>`;
const E = (x, y, a, b, f, more = '') => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}"${more ? ' ' + more : ''}/>`;
const G = (t, inner) => `<g transform="${t}">${inner}</g>`;
/** The same drawing on both sides of the middle line. */
const both = s => s + G('translate(200 0) scale(-1 1)', s);
const n1 = v => Math.round(v * 10) / 10;
const stops = s => s.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`).join('');
const lin = (id, [x1, y1, x2, y2], s, more = '') => `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"${more}>${stops(s)}</linearGradient>`;
const glow = (id, [cx, cy, r], c, a = 1) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops([[0, c, a], [0.35, c, n1(a * 6.2) / 10], [0.7, c, n1(a * 1.8) / 10], [1, c, 0]])}</radialGradient>`;
const USER = ' gradientUnits="userSpaceOnUse"';

export const SQUIRCLE = 'M66 0H134C182 0 200 18 200 66V134C200 182 182 200 134 200H66C18 200 0 182 0 134V66C0 18 18 0 66 0Z';
const INKS = [[0, '#30615F'], [0.42, '#153639'], [1, INK]], PAPERS = [[0, '#FFFFFF'], [0.5, PAPER], [1, '#B9DAD5']];

/** The paints every drawing shares. Every id is new, so the same face can stand twice on a page. */
function box(a, lip) {
  const id = `f${(serial++).toString(36)}_`, u = k => `url(#${id}${k})`, d = [0.1, 0, 0.8, 1];
  return {
    id, u, ink: u('i'), inkU: u('I'), paper: u('p'), acc: u('a'), accD: a[1], lip: u('m'), gold: u('g'), hi: u('h'), smoke: u('w'), red: u('r'),
    defs: lin(`${id}i`, d, INKS) + lin(`${id}I`, [30, 0, 150, 190], INKS, USER) + lin(`${id}p`, d, PAPERS) + lin(`${id}a`, d, [[0, a[0]], [1, a[1]]]) + lin(`${id}m`, d, [[0, lip[0]], [1, lip[1]]]) + lin(`${id}g`, d, [[0, GOLD[0]], [1, GOLD[1]]])
      + lin(`${id}h`, [0.1, 0, 0.9, 1], [[0, '#fff', 0.62], [1, '#fff', 0.04]]) + lin(`${id}w`, [0, 1, 0, 0], [[0, '#fff', 0.95], [0.5, '#fff', 0.7], [1, '#fff', 0]]) + lin(`${id}r`, d, [[0, '#FF7A50'], [0.5, '#EE3B2B'], [1, '#B3181F']]),
  };
}
function paints(T, dead) {
  const c = dead ? ['#C9D8D5', '#86A09E', '#3E595A', '#76949A'] : T.c, a = dead ? ['#D8E4E2', '#93A9A7'] : T.a, b = box(a, dead ? ['#7C9391', '#4F6967'] : T.lip), { id } = b, s = dead ? '#152B2C' : T.s;
  b.defs += lin(`${id}t`, [0.12, 0, 0.8, 1], [[0, c[0]], [0.42, c[1]], [1, c[2]]]) + glow(`${id}l`, [0.14, 0.04, 0.8], c[0], 0.95) + glow(`${id}x`, [1, 0.28, 0.62], c[3], 0.8)
    + `<clipPath id="${id}c"><path d="${SQUIRCLE}"/></clipPath>` + shade(id, s);
  return Object.assign(b, { T, dead, c, s });
}
/** Two shadows in one: a soft one far away and a thin one close by. The sharp drawing itself never goes through a filter. */
const shade = (id, s, k = 1, a = 1) => `<filter id="${id}s" x="-30%" y="-30%" width="160%" height="170%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="${7 * k}" result="b"/><feOffset in="b" dx="${7 * k}" dy="${11 * k}" result="b"/><feGaussianBlur in="SourceAlpha" stdDeviation="${1.6 * k}" result="k"/><feOffset in="k" dx="${1.6 * k}" dy="${3 * k}" result="k"/><feFlood flood-color="${s}" flood-opacity="${0.5 * a}"/><feComposite in2="b" operator="in" result="b"/><feFlood flood-color="${s}" flood-opacity="${0.42 * a}"/><feComposite in2="k" operator="in" result="k"/><feMerge><feMergeNode in="b"/><feMergeNode in="k"/></feMerge></filter>`;

/* ---------- eyes, on the line y=108 ---------- */
/** The part of a disc below a straight lid at y=h: lids are invisible too, the eye is just cut. */
const disc = (x, y, r, h, f) => {
  if (h <= y - r) return O(x, y, r, f);
  const w = Math.sqrt(Math.max(0, r * r - (h - y) ** 2));
  return P(`M${n1(x - w)} ${n1(h)}A${r} ${r} 0 ${h < y ? 1 : 0} 0 ${n1(x + w)} ${n1(h)}Z`, f);
};
const eye = (c, x, y, r, px, py, pr, k = 0, lash = 0) => {
  const h = y - r + 2 * r * k, w = Math.sqrt(Math.max(0, r * r - (h - y) ** 2));
  return disc(x, y, r, h, c.paper) + disc(x + px, y + py, pr, h, INK) + O(n1(x + px - pr * 0.34), n1(Math.max(h + pr * 0.42, y + py - pr * 0.3)), n1(pr * 0.27), '#fff')
    + (lash ? L(`M${n1(x - w - lash)} ${n1(h)}H${n1(x + w + lash)}`, 7, INK) : '');
};
const cross = (x, y, f, r = 10) => L(`M${x - r} ${y - r}L${x + r} ${y + r}M${x + r} ${y - r}L${x - r} ${y + r}`, 9, f);
const squeeze = (c, x, y) => L(`M${x - 15} ${y - 11}L${x + 11} ${y}L${x - 15} ${y + 11}`, 9, INK);
const wide = (c, x, y, r = 20) => O(x, y, r, c.paper) + O(x, y, 5.5, INK);
const brow = (c, d, w = 10) => L(d, w, c.inkU);
const X1 = 71, X2 = 129, Y = 108;
const shades = c => S('M36 94C58 89 80 91 100 95 120 91 142 89 164 94 166 95 166 99 164 100 161 121 150 130 133 130 116 130 107 120 104 105Q100 102 96 105C93 120 84 130 67 130 50 130 39 121 36 100 34 99 34 95 36 94Z', c.inkU, 3)
  + P('M47 100L70 98 58 124C51 120 47 111 47 100Z', c.hi) + P('M114 98L131 98 121 122C116 116 114 108 114 98Z', c.hi, 'opacity=".6"');
const ring = (c, x, y, f, r = 24) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" fill-opacity=".32" stroke="${f}" stroke-width="7.500"/>`;
const PATCH = 'M107 93Q129 88 151 94C154 113 147 130 129 133 111 130 104 113 107 93Z';
const EYES = [
  // sunglasses, one eyebrow does all the talking
  (c, m) => m === 'ouch' ? wide(c, X2, Y - 14) + G('rotate(17 100 112) translate(-3 12)', shades(c)) + brow(c, 'M112 73Q132 58 152 73')
    : m === 'smug' ? eye(c, X1, Y - 9, 15, 5, 1, 7.5, 0.3) + eye(c, X2, Y - 9, 15, 5, 1, 7.5, 0.3) + G('translate(0 14)', shades(c)) + brow(c, 'M112 79Q131 67 152 79')
      : shades(c) + (m === 'dead' ? cross(68, 110, PAPER, 8) + cross(132, 110, PAPER, 8) : brow(c, 'M113 82Q133 66 156 79')),
  // heavy lids
  (c, m) => m === 'smug' ? eye(c, X1, Y - 2, 19, 7, 4, 9, 0.52, 5) + eye(c, X2, Y - 2, 19, 7, 4, 9, 0.44, 5) + brow(c, 'M112 84Q131 72 152 84') : eye(c, X1, Y - 3, 19, -3, 5, 9, 0.52, 5) + eye(c, X2, Y - 3, 19, -3, 5, 9, 0.52, 5),
  // one eyebrow far too high
  (c, m) => eye(c, X1, Y + 1, 17, 3, 1, 8.5, 0.24) + brow(c, 'M48 97L90 100', 11) + eye(c, X2, Y, 17, 3, 1, 8.5) + brow(c, m === 'smug' ? 'M106 74Q130 52 156 74' : 'M108 72Q131 54 155 70', 11),
  // patch
  (c, m) => {
    const p = L('M42 78L112 97M146 99L160 92', 5, INK) + S(PATCH, c.ink, 4) + P('M113 98Q124 95 134 96 124 104 117 116 113 108 113 98Z', c.hi);
    return m === 'ouch' ? squeeze(c, X1, Y) + wide(c, X2, Y - 2) + G('translate(7 36) rotate(14 129 108)', S(PATCH, c.ink, 4) + L('M108 96L84 62M148 98L172 78', 5, INK))
      : (m === 'dead' ? cross(X1, Y, INK) : m === 'smug' ? eye(c, X1, Y, 19, 6, 3, 9, 0.5, 5) : eye(c, X1, Y, 19, 4, 1, 9, 0.3, 5)) + p;
  },
  // wide staring
  c => O(X1 - 1, Y, 25, c.paper) + O(X1 + 2, Y + 1, 6.5, INK) + O(X2 + 1, Y, 22, c.paper) + O(X2, Y + 1, 6.5, INK),
  // round glasses
  (c, m) => {
    const g = both(ring(c, X1, Y, c.ink)) + L('M94 104Q100 99 106 104', 7, INK) + L('M46 103L38 99M154 103L162 99', 6, INK);
    if (m === 'ouch') return wide(c, X1, Y - 6) + wide(c, X2, Y - 6) + G('rotate(-14 100 112) translate(2 12)', g);
    return (m === 'dead' ? cross(X1, Y, INK, 8) + cross(X2, Y, INK, 8) : m === 'smug' ? eye(c, X1, Y, 14, 4, 1, 7.5, 0.45) + eye(c, X2, Y, 14, 4, 1, 7.5, 0.45) : O(X1, Y + 1, 7.5, INK) + O(X2, Y + 1, 7.5, INK)) + g;
  },
  // monocle
  (c, m) => {
    const chain = d => L(d, 3.6, c.gold), glass = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" fill-opacity=".25" stroke="${c.gold}" stroke-width="7"/>`;
    if (m === 'ouch') return squeeze(c, X1, Y) + wide(c, X2, Y) + brow(c, 'M108 76Q130 58 152 74') + chain('M150 184Q176 178 168 164') + glass(158, 148, 17);
    return (m === 'dead' ? cross(X1, Y, INK) + cross(X2, Y, INK, 8) : eye(c, X1, Y, 16, 4, 3, 8, 0.5, 5) + eye(c, X2, Y, 16, 4, 1, 8, m === 'smug' ? 0.4 : 0.1))
      + chain('M150 122Q170 146 154 188') + glass(X2, Y, 23) + (m === 'dead' ? '' : brow(c, 'M106 78Q130 62 152 75'));
  },
  // a drawn eyeline with a wing
  (c, m) => both(P(`M44 ${Y + 4}C54 ${Y - 13} 78 ${Y - 14} 91 ${Y + 6} 80 ${Y + 19} 56 ${Y + 20} 44 ${Y + 4}Z`, c.paper)) + [X1, X2].map(x => (x += m === 'smug' ? 6 : 0) && O(x, Y + 4, 10, INK) + O(x - 3.5, Y + 1, 2.8, '#fff')).join('')
    + both(S(`M27 ${Y - 14}C39 ${Y - 9} 46 ${Y - 9} 52 ${Y - 13} 66 ${Y - 22} 87 ${Y - 14} 94 ${Y + 6} 80 ${Y - 6} 62 ${Y - 8} 48 ${Y + 3} 39 ${Y} 32 ${Y - 6} 27 ${Y - 14}Z`, c.ink, 2.5)),
  // looks sideways, says nothing
  (c, m) => eye(c, X1, Y + 3, 18, m === 'smug' ? 8 : -8, 0, 8.5, 0.2) + eye(c, X2, Y + 3, 18, m === 'smug' ? 8 : -8, 0, 8.5, 0.2) + brow(c, 'M48 91H93', 11) + brow(c, 'M107 91H152', 11),
  // one eyebrow for both eyes
  (c, m) => eye(c, X1, Y + 6, 16, 3, 2, 8, 0.3) + eye(c, X2, Y + 6, 16, -3, 2, 8, 0.3) + S(m === 'smug' ? 'M42 98C56 84 82 86 100 96 116 82 140 72 160 86 142 88 118 97 100 108 82 99 60 97 42 98Z' : 'M40 101C52 84 82 86 100 93 118 86 148 84 160 101 142 97 118 101 100 108 82 101 58 97 40 101Z', c.inkU, 4),
];
const SOFT = new Set([1, 2, 4, 7, 8, 9]);
function eyes(c, k, m) {
  if (SOFT.has(k)) {
    if (m === 'dead') return cross(X1, Y, INK) + cross(X2, Y, INK);
    if (m === 'ouch') return squeeze(c, X1, Y + 2) + wide(c, X2, Y) + (k === 9 ? S('M40 92C52 80 82 88 100 88 116 78 138 60 158 72 142 78 120 93 100 102 82 101 58 94 40 92Z', c.inkU, 4) : brow(c, 'M50 94L88 98') + brow(c, 'M108 76Q130 58 152 74'));
  }
  return EYES[k](c, m);
}

/* ---------- mouths, on the line y=146 ---------- */
const lipShut = c => S('M72 148C79 139 90 136 100 141 110 136 121 139 128 148 119 159 110 162 100 162S81 159 72 148Z', c.lip, 2) + L('M75 148Q100 153 125 148', 3.4, INK, 'opacity=".55"') + P('M86 154Q98 157 110 153 100 161 86 154Z', '#fff', 'opacity=".4"');
const lipSmirk = c => S('M69 152C80 141 90 139 99 144 108 136 122 131 138 133 134 152 118 164 100 164 86 164 76 160 69 152Z', c.lip, 2) + L('M73 152C92 155 116 150 134 136', 3.4, INK, 'opacity=".55"') + P('M88 157Q102 159 116 151 104 163 88 157Z', '#fff', 'opacity=".4"');
const MOUTHS = [
  // wider than the tile
  c => S('M100 137C88 121 62 120 43 133 27 143 9 140 -8 120 -13 148 14 171 48 169 74 167 90 159 100 151 110 159 126 167 152 169 186 171 213 148 208 120 191 140 173 143 157 133 138 120 112 121 100 137Z', c.inkU, 2) + P('M90 134C76 124 58 126 42 139 58 133 76 131 90 134Z', c.hi),
  // a pencil line, very sure of itself
  c => both(S('M95 137C82 133 67 140 56 154 71 148 84 147 95 147Z', c.inkU, 3)) + L('M88 164H112', 6.5, INK),
  // the uncle
  c => S('M100 135C94 129 84 127 75 130 62 134 54 146 50 162 50 166 53 168 57 166 70 159 86 157 100 158 114 157 130 159 143 166 147 168 150 166 150 162 146 146 138 134 125 130 116 127 106 129 100 135Z', c.inkU, 3) + P('M92 134C80 129 66 134 58 150 68 141 80 136 92 134Z', c.hi),
  // the dandy: tips rolled up
  c => both(S('M99 140C88 129 72 131 62 142 53 151 43 153 34 146 38 161 57 165 72 160 86 156 94 153 99 151Z', c.inkU, 3) + L('M37 151C21 146 21 126 36 125 47 125 48 138 39 139', 6.5, c.inkU)),
  // full beard, the mouth is a hole in it
  c => `<path d="M35 92C37 112 46 124 60 129 74 120 90 120 100 129 110 120 126 120 140 129 154 124 163 112 165 92 178 150 148 196 100 198 52 196 22 150 35 92ZM78 147C84 159 92 162 100 162S116 159 122 147C108 151 92 151 78 147Z" fill="${c.inkU}" stroke="${c.inkU}" stroke-width="3" stroke-linejoin="round" fill-rule="evenodd"/>`,
  // a thin moustache and a point below it
  c => both(S('M96 137C82 133 66 140 58 156 72 150 86 148 96 147Z', c.inkU, 3)) + S('M84 167C94 171 106 171 116 167 117 180 109 190 100 197 91 190 83 180 84 167Z', c.inkU, 3),
  // a gold tooth, alone
  c => `<path d="M87 138C94 134 106 134 113 138 116 147 115 157 112 166 108 171 92 171 88 166 85 157 84 147 87 138Z" fill="${c.gold}" stroke="${c.gold}" stroke-width="3" stroke-linejoin="round"/>` + P('M91 142C95 140 98 140 100 140.500 98 147 97 153 97 160 92 155 90 148 91 142Z', '#fff', 'opacity=".8"'),
  // a toothpick
  c => L('M78 149Q97 153 116 148', 9, INK) + L('M106 152L168 126', 6, c.paper),
  // a smirk in lipstick
  lipSmirk,
  // too many teeth
  c => S('M58 137C84 145 116 145 142 137 143 160 122 170 100 170S57 160 58 137Z', c.paper, 3) + L('M79 143V165M100 145V169M121 143V165', 3.4, INK, 'opacity=".5"') + P('M102 145L119.500 144V166L102 169Z', c.gold),
  // no comment
  c => L('M81 149H119', 9.5, INK),
  lipShut,
];
export const HAIRY = new Set([0, 1, 2, 3, 4, 5]);
function mouth(c, k, m) {
  if (m === 'ouch') {
    if (k === 4) return G('rotate(-4 100 146) translate(0 3)', MOUTHS[k](c));
    if (HAIRY.has(k)) return G('rotate(-11 100 146) translate(0 3)', MOUTHS[k](c));
    if (k === 6) return E(100, 152, 20, 15, INK) + P('M92 138C97 136 104 136 109 138 110 144 109 149 107 153 104 155 97 155 94 153 92 149 91 144 92 138Z', c.gold);
    if (k === 7) return E(98, 151, 12, 10, INK) + G('translate(16 -4) rotate(-38 140 138)', L('M110 151L168 126', 6, c.paper));
    if (k === 8 || k === 11) return `<ellipse cx="100" cy="151" rx="17" ry="13" fill="${INK}" stroke="${c.lip}" stroke-width="10"/>`;
    if (k === 10) return L('M78 153Q86 143 94 151T110 151 124 147', 9, INK);
  }
  if (m === 'smug') {
    if (HAIRY.has(k) && k !== 4) return G('rotate(-7 100 146)', MOUTHS[k](c));
    if (k === 10) return L('M78 150Q104 157 126 137', 9, INK);
    if (k === 11) return lipSmirk(c);
  }
  return MOUTHS[k](c);
}

/* ---------- collars, cut by the lower edge. Nobody is in them: you see the inside and its label ---------- */
const inside = (c, low = 190) => P(`M59 171C62 158 138 158 141 171L112 ${low}H88Z`, '#D5E8E4') + P(`M59 171C62 158 138 158 141 171L112 ${low}H88Z`, c.s, 'opacity=".5"');
const wings = c => inside(c) + both(S('M59 169C64 176 80 184 97 188L78 214H44C40 198 46 180 59 169Z', c.paper, 3));
const NECK = {
  tie: c => wings(c) + S('M89 185H111L107 198H93Z', c.acc, 4) + P('M93 199H107L116 216H84Z', c.acc),
  bow: c => wings(c) + S('M98 191C86 178 72 176 64 180 62 188 62 199 65 206 76 208 88 203 98 195Z', c.acc, 3) + S('M102 191C114 178 128 176 136 180 138 188 138 199 135 206 124 208 112 203 102 195Z', c.acc, 3) + S('M95 186H105V200H95Z', c.acc, 4),
  open: c => inside(c, 212) + both(S('M59 169C64 180 78 192 92 206L78 216H38C36 198 44 180 59 169Z', c.paper, 3)),
  band: c => inside(c, 184) + S('M60 171C66 183 134 183 140 171L144 208H56Z', c.paper, 3) + L('M100 184V208', 3, INK, 'opacity=".25"'),
  roll: c => inside(c, 184) + S('M59 170C66 184 134 184 141 170L146 208H54Z', c.acc, 4) + L('M60 186C72 196 128 196 141 186', 3.4, c.s, 'opacity=".35"'),
  pearls: c => [[48, 168], [55, 181], [67, 191], [81.5, 197], [97, 199.5], [112.5, 198.5], [127, 193.5], [140, 184.5], [149.5, 172]].map(([x, y]) => O(x, y, 8.5, c.paper)).join(''),
};

/* ---------- heads. hat: can be taken off, stabbed and shot. cloth: the eyes look out of it ---------- */
export const HEADS = [
  { n: 'fedora', hat: 1, neck: 'tie', holes: [[76, 40, 9], [106, 30, 7], [130, 44, 8]], stab: [112, 26], draw: c => S('M42 68C44 50 49 30 57 17 63 7 77 4 88 10 94 13 96 16 100 16 104 16 106 13 112 10 123 4 137 7 143 17 151 30 156 50 158 68 134 80 66 80 42 68Z', c.ink) + P('M54 46C57 32 61 20 68 16 75 12 82 14 87 18 76 21 66 30 61 48Z', c.hi)
      + P('M43.500 54C72 67 128 67 156.500 54L160 72H40Z', c.acc) + S('M-14 48C-20 51 -20 59 -13 63 20 81 60 89 100 89S180 81 213 63C220 59 220 51 214 48 210 46.500 205 48 200 50.500 172 64 138 73 100 73S28 64 0 50.500C-5 48 -10 46.500 -14 48Z', c.inkU, 2) },
  { n: 'cap', hat: 1, neck: 'open', holes: [[66, 40, 9], [106, 36, 7], [140, 46, 8]], stab: [126, 22], draw: c => S('M40 64C66 72 130 74 156 68 160 81 140 92 98 92 56 92 34 79 40 64Z', c.inkU, 4) + E(118, 8, 11, 6, c.ink) + S('M20 60C10 38 32 17 66 11 102 5 154 7 178 28 194 43 191 62 174 69 152 78 118 74 97 74 66 74 28 77 20 60Z', c.acc, 3) + L('M112 13C94 26 82 46 78 71M124 13C142 26 152 48 151 70', 3.4, c.s, 'opacity=".3"') + P('M32 52C30 36 46 25 68 19 54 30 45 41 42 58Z', c.hi) },
  { n: 'sidara', hat: 1, neck: 'tie', holes: [[66, 46, 8], [100, 48, 9], [134, 44, 7]], stab: [116, 34], draw: c => S('M58 7C86 1 132 5 159 23 124 35 84 26 58 7Z', c.acc, 3) + S('M36 70C34 48 40 26 54 9 57 5 62 5 65 9 86 26 124 32 155 24 161 22 165 25 166 31 169 42 168 52 164 61 162 65 158 68 153 70 122 83 74 89 47 82 40 80 37 76 36 70Z', c.ink) + L('M39 62C76 73 130 64 166 42', 3.6, '#558F8C') + P('M46 52C46 36 51 25 58 17 63 24 70 30 77 34 65 38 56 46 53 57Z', c.hi) },
  { n: 'shmagh', cloth: 1, neck: 'band', draw: c => {
    const d = 'M100 2C146 2 169 28 171 64 173 100 182 146 212 200V214H126C152 180 160 142 158 106 157 87 152 77 143 72 126 65 113 66 100 71 87 66 74 65 57 72 48 77 43 87 42 106 40 142 48 180 74 214H-12V200C18 146 27 100 29 64 31 28 54 2 100 2Z', w = 11.5;
    return `<defs><pattern id="${c.id}y" width="${w}" height="${w}" patternUnits="userSpaceOnUse" patternTransform="rotate(45 100 0)"><path d="M1 1H7.500V5H11.500V7.500H7.500V11.500H5V7.500H1Z" fill="${c.accD}"/></pattern></defs>` + P(d, c.paper) + P(d, c.u('y'))
      + P('M171 64C173 100 182 146 212 200V214H126C152 180 160 142 158 106 160 92 164 76 171 64Z', c.s, 'opacity=".2"') + L('M35 43C64 57 136 57 165 43', 11, c.inkU) + L('M34 59C62 73 138 73 166 59', 11, c.inkU);
  } },
  { n: 'scarf', cloth: 1, neck: '', draw: c => `<path d="M100 3C152 3 179 40 177 90 176 128 184 158 212 188V214H-12V188C16 158 24 128 23 90 21 40 48 3 100 3ZM100 52C66 52 43 74 43 108 43 144 70 172 100 172S157 144 157 108C157 74 134 52 100 52Z" fill="${c.acc}" fill-rule="evenodd"/>`
      + P('M43 108C43 74 66 52 100 52S157 74 157 108C151 80 130 69 100 69S49 80 43 108Z', c.ink) + P('M157 118C154 152 132 174 100 182 66 190 34 190 -2 212 38 176 78 182 106 172 134 162 150 146 157 118Z', c.s, 'opacity=".34"') + P('M33 84C34 46 58 20 94 13 64 28 46 52 44 88Z', c.hi) },
  { n: 'comb-over', neck: 'bow', draw: c => P('M48 60C56 40 76 26 100 26 82 32 68 42 62 56Z', '#fff', 'opacity=".85"') + both(S('M37 122C28 116 24 98 30 84 33 78 39 79 40 85 39 97 41 107 45 114 47 120 42 125 37 122Z', c.ink, 3)) + S('M33 84C36 44 92 6 148 40 153 43 156 47 158 52 118 24 60 40 41 86Z', c.inkU, 2) + L('M44 88C62 52 116 34 158 66', 5.5, c.inkU) + L('M50 90C70 62 116 50 154 80', 5, c.inkU) },
  { n: 'slick', hair: 1, neck: 'tie', draw: c => S('M36 116C24 66 38 6 104 5 164 5 176 62 164 116 158 111 155 99 154 87 152 71 138 60 118 57 106 66 90 71 72 69 56 71 48 79 46 90 45 101 42 112 36 116Z', c.ink) + L('M68 60C74 38 98 21 130 20M92 60C102 44 118 34 142 34M118 50C128 44 140 44 150 50', 3.6, '#558F8C') + P('M44 60C46 36 62 19 86 14 70 28 58 44 55 64Z', c.hi) },
  { n: 'curls', hair: 1, neck: 'roll', draw: c => [[36, 108, 17], [24, 82, 20], [28, 52, 23], [54, 26, 26], [98, 14, 28], [142, 24, 27], [172, 50, 23], [178, 80, 20], [165, 107, 17], [62, 58, 21], [98, 50, 23], [136, 57, 21], [44, 78, 16], [155, 78, 16], [100, 32, 40]].map(([x, y, r]) => O(x, y, r, c.inkU)).join('')
      + L('M40 30A18 18 0 0 1 66 20A12 12 0 0 1 62 38M84 12A19 19 0 0 1 112 10A12 12 0 0 1 104 28M17 58A15 15 0 0 1 38 46M130 26A17 17 0 0 1 156 26A11 11 0 0 1 146 40', 4, '#558F8C') },
  { n: 'bun', hair: 1, neck: 'pearls', draw: c => O(100, 22, 28, c.ink) + S('M37 112C28 66 54 41 100 41S172 66 163 112C157 109 154 102 152 92 144 76 122 70 100 60 78 70 56 76 48 92 46 102 43 109 37 112Z', c.ink) + L('M77 46Q100 54 123 46', 10, c.acc) + O(36, 130, 8.5, c.gold) + O(164, 130, 8.5, c.gold) + P('M80 22C82 10 90 3 100 2 93 9 89 16 88 27Z', c.hi) + P('M50 74C58 60 72 52 88 50 74 58 64 66 58 78Z', c.hi, 'opacity=".7"') },
  { n: 'tiny bowler', hat: 1, neck: 'bow', holes: [[93, 30, 6], [110, 34, 5]], stab: [106, 22], draw: c => L('M78 58C26 70 22 150 72 180M124 50C176 66 178 150 128 180', 3.8, INK) + G('rotate(-9 100 50)', S('M76 48C74 22 84 11 100 11S126 22 124 48Z', c.ink) + P('M82 36C82 24 88 18 96 16 91 23 89 30 89 38Z', c.hi) + P('M75 40H125V50H75Z', c.acc) + S('M59 46C57 55 68 61 100 61S143 55 141 46C136 53 122 54 100 54S64 53 59 46Z', c.ink)) },
  { n: 'bob', hair: 1, neck: 'open', draw: c => S('M100 4C158 4 182 42 182 92 182 126 178 148 167 163 158 166 148 162 143 155 153 132 155 108 152 84 122 94 78 94 48 84 45 108 47 132 57 155 52 162 42 166 33 163 22 148 18 126 18 92 18 42 42 4 100 4Z', c.inkU) + P('M34 62C42 38 66 24 100 23S158 38 166 62C152 48 128 41 100 41S48 48 34 62Z', '#fff', 'opacity=".22"') + G('rotate(24 146 66)', S('M134 62H158V69H134Z', c.acc, 4)) },
  { n: 'pot', hat: 1, neck: 'open', holes: [[72, 44, 9], [104, 32, 7], [128, 50, 8]], stab: [120, 22], draw: c => L('M42 28C16 24 14 54 38 52M158 28C184 24 186 54 162 52', 10, INK) + S('M56 7C80 2 120 2 144 7 150 9 153 13 154 19L160 70C132 81 68 81 40 70L46 19C47 13 50 9 56 7Z', c.paper) + P('M126 11C138 12 145 14 147 20L152 66C144 70 137 71 130 72Z', '#6FA59E', 'opacity=".45"') + P('M58 14C64 12 72 11 78 11L75 73C66 72 58 70 51 68Z', '#fff') + S('M32 70C58 83 142 83 168 70 170 77 169 81 166 83 143 95 57 95 34 83 31 81 30 77 32 70Z', c.acc, 3) },
];

export const PARTS = [TILES.length, EYES.length, MOUTHS.length, HEADS.length];
const SCARF = 4, BARE = [8, 11, 10, 11, 8, 10];

/** Reads a code; a headscarf never gets a beard or a moustache. */
export function parts(code) {
  const [a, b, m, h] = [...code].map((x, i) => parseInt(x, 36) % PARTS[i]);
  return [a, b, h === SCARF && HAIRY.has(m) ? BARE[m] : m, h];
}
export const codeOf = (...p) => p.map(x => x.toString(36)).join('');

/* ---------- things that fly. Drawn around 0,0, about 100 long ---------- */
const THING = {
  slipper: c => S('M1 -46C18 -48 27 -35 27 -18 27 -3 22 5 21 17 20 28 23 35 21 45 19 54 10 58 2 58 -8 58 -14 52 -14 41 -14 28 -18 12 -19 -4 -21 -28 -13 -45 1 -46Z', c.u('T'), 3) + S('M-3 -52C14 -54 23 -41 23 -24 23 -9 18 -1 17 11 16 22 19 29 17 39 15 48 6 52 -2 52 -12 52 -18 46 -18 35 -18 22 -22 6 -23 -10 -25 -34 -17 -51 -3 -52Z', c.u('t'), 3)
    + P('M-13 -36C-15 -26 -15 -14 -13 0 -9 -16 -3 -30 5 -42 -4 -46 -11 -44 -13 -36Z', c.hi) + S('M-5 -34C-1 -34 1 -31 4 -27 14 -15 21 -3 23 12 24 17 18 19 16 14 12 2 6 -8 -3 -18 -9 -8 -14 2 -17 14 -19 19 -25 17 -24 12 -22 -3 -17 -16 -10 -28 -8 -32 -7 -34 -5 -34Z', INK, 2) + L('M-14 -10C-11 -17 -7 -23 -4 -27', 2.6, '#fff', 'opacity=".55"'),
  knife: c => S('M-9 -15H34C48 -15 57 -10 62 -4 50 11 30 17 6 17H-9Z', c.paper, 2) + P('M62 -4C50 11 30 17 6 17H-9V9C20 11 44 6 62 -4Z', '#8FBDB7') + S('M-19 -15H-10V13H-19Z', '#6E9A95', 2) + S('M-57 -14C-62 -5 -61 6 -57 13L-20 10V-14Z', c.ink, 4) + O(-50, -1.5, 3, c.gold) + O(-38, -1.5, 3, c.gold) + O(-26, -1.5, 3, c.gold) + P('M-5 -11H34C42 -11 48 -9 53 -5 38 -7 18 -6 -5 -4Z', '#fff'),
  gun: c => S('M30 -10C36 8 45 28 50 44 52 50 49 54 43 55L30 57C25 58 22 55 21 51 18 36 13 22 6 10Z', c.u('O'), 3) + S('M-54 -30H8V-34C16 -36 24 -35 30 -31L38 -40C42 -43 48 -40 46 -35L38 -20C38 -8 34 4 22 10H-2C-8 10 -12 6 -14 0V-4H-46C-50 -4 -52 -7 -52 -10V-14H-54C-57 -14 -58 -16 -58 -18V-26C-58 -29 -57 -30 -54 -30Z', c.ink, 3) + S('M-54 -38L-44 -31H-55Z', c.ink, 2)
    + `<rect x="-12" y="-28" width="29" height="26" rx="6" fill="${c.u('q')}"/>` + L('M-8 -19.500H13M-8 -10.500H13', 3.4, INK, 'opacity=".5"') + L('M-3 11C-6 26 8 32 18 22', 5.5, INK) + L('M8 12Q10 18 5 21', 4.4, INK) + P('M-53 -27H-16V-23H-55C-55 -25 -54.500 -26.500 -53 -27Z', c.hi) + P('M30 4C34 16 38 28 42 40 37 34 30 20 26 7Z', c.hi),
  grenade: c => S('M-14 -28C-18 -36 -20 -44 -20 -50L-8 -42 0 -55 8 -42 20 -50C20 -44 18 -36 14 -28Z', c.u('R'), 3) + S('M0 -34C24 -36 42 -18 42 8 42 34 24 52 0 52S-42 34 -42 8C-42 -18 -24 -36 0 -34Z', c.u('r'), 2) + P('M-33 -2C-31 -16 -22 -26 -10 -28 -20 -20 -26 -9 -27 6Z', c.hi)
    + S('M-17 6C-6 -5 14 -6 28 4 27 22 16 36 0 39 -13 32 -19 20 -17 6Z', '#FFE3C4', 3) + [[-6, 7], [8, 4], [20, 9], [-7, 20], [6, 17], [18, 21], [1, 30], [11, 30]].map(([x, y]) => E(x, y, 6, 5.6, c.u('v')) + O(x - 2, y - 2, 1.6, '#fff', 'opacity=".85"')).join('')
    + S('M-9 -43H18C32 -43 42 -34 45 -20L50 4C51 9 44 11 42 6L36 -16C33 -26 27 -32 18 -32H-9Z', c.ink, 3) + P('M0 -40H18C27 -40 34 -35 38 -27 32 -33 26 -36 18 -36H0Z', c.hi) + `<circle cx="-29" cy="-38" r="12.500" fill="none" stroke="${c.gold}" stroke-width="5.500"/>` + L('M-17 -38H-6', 5, c.gold),
  tomato: c => S('M0 -24C10 -34 30 -34 41 -20 54 -2 48 24 30 38 20 45 8 46 0 46S-20 45 -30 38C-48 24 -54 -2 -41 -20 -30 -34 -10 -34 0 -24Z', c.u('r'), 2) + P('M-40 0C-40 -14 -31 -24 -20 -25 -28 -17 -32 -6 -32 8Z', c.hi) + S('M0 -26C-6 -36 -16 -40 -27 -38 -20 -33 -16 -28 -14 -22 -20 -20 -25 -15 -27 -8 -18 -13 -10 -15 -4 -14 -3 -7 0 -1 5 4 6 -3 8 -9 10 -14 17 -13 24 -10 30 -5 28 -14 23 -20 16 -23 19 -28 24 -32 30 -34 19 -38 8 -35 0 -26Z', c.u('G'), 2) + L('M0 -24C0 -34 4 -42 11 -47', 6.5, c.u('G')),
  rose: c => L('M4 8C0 26 -4 42 -14 58', 6, c.u('G')) + S('M-5 36C6 20 24 18 36 24 30 38 12 44 -5 36Z', c.u('G'), 2) + S('M-8 42C-14 28 -28 24 -40 28 -36 42 -22 48 -8 42Z', c.u('G'), 2)
    + S('M6 -54C22 -58 38 -46 38 -28 44 -8 28 12 6 14 -18 14 -32 -4 -27 -24 -28 -42 -12 -56 6 -54Z', c.u('r'), 2) + P('M-27 -24C-12 -14 0 -8 8 14 -18 14 -32 -4 -27 -24Z', '#8E1024', 'opacity=".45"') + P('M38 -28C30 -10 18 -2 8 14 30 12 44 -8 38 -28Z', '#8E1024', 'opacity=".28"') + L('M-15 -30C-14 -46 14 -52 23 -36 28 -24 16 -14 4 -17 -5 -20 -3 -34 7 -33 14 -31 13 -24 8 -24', 4.4, '#7F0E22', 'opacity=".62"') + P('M-20 -34C-18 -44 -10 -50 0 -50 -8 -45 -13 -38 -14 -28Z', c.hi),
};
const thingPaints = id => { const d = [0.1, 0, 0.8, 1]; return lin(`${id}t`, d, [[0, '#B4FFF3'], [0.45, '#52D2C5'], [1, '#1F938E']]) + lin(`${id}T`, d, [[0, '#23807E'], [1, '#0C4A4C']]) + lin(`${id}O`, d, [[0, '#FFC76B'], [0.5, '#D9772B'], [1, '#8A3A17']]) + lin(`${id}q`, [0, 0, 0, 1], [[0, '#8DB9B4'], [0.4, '#4B7B79'], [1, '#1E4547']]) + lin(`${id}R`, d, [[0, '#E9503A'], [1, '#8F1322']]) + lin(`${id}v`, d, [[0, '#FF5A5E'], [1, '#A60F2E']]) + lin(`${id}G`, d, [[0, '#4FC9A9'], [1, '#0F6A5C']]); };
const HOW = { slipper: 'translate(60 60) rotate(-38) scale(.98)', knife: 'translate(60 61) rotate(-42) scale(.93)', gun: 'translate(63 57) scale(.98)', grenade: 'translate(58 62)', tomato: 'translate(60 62) scale(1.06)', rose: 'translate(60 60) rotate(8) scale(.96)' };
export function item(kind) {
  const c = box(['#FF9474', '#E23B47'], ['#F0395A', '#A80F38']);
  return `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" overflow="visible"><defs>${c.defs}${thingPaints(c.id).replaceAll(`id="${c.id}t"`, `id="${c.id}t"`)}</defs>${G(HOW[kind], THING[kind](c))}</svg>`;
}

/* ---------- what a hit leaves. Hits make the invisible face visible ---------- */
const smoke = (c, x, y, s = 1) => G(`translate(${x} ${y}) scale(${s})`, P('M-4 0C-14 -12 6 -20 -2 -34 -9 -46 8 -54 2 -70 18 -56 6 -46 12 -34 20 -20 2 -14 6 0Z', c.smoke));
/** Soot covers the wall behind him. Where his head was in the way, the wall stayed clean. */
const RAYS = (() => { const k = [1, .72, .95, .66, 1.04, .7, .9, .74, 1.06, .68, .94, .76, 1, .66, .98, .72, 1.05, .7]; return 'M' + k.map((r, i) => { const a = i / k.length * Math.PI * 2 - 1.2; return `${n1(100 + Math.cos(a) * 128 * r)} ${n1(112 + Math.sin(a) * 128 * r)}`; }).join('L') + 'Z'; })();
function sootWall(c) {
  return `<defs><filter id="${c.id}b" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="8"/></filter><filter id="${c.id}d" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB"><feMorphology operator="dilate" radius="4"/><feGaussianBlur stdDeviation="1.500"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.400 0"/></filter>`
    + `<mask id="${c.id}n" maskUnits="userSpaceOnUse" x="-20" y="-20" width="240" height="240"><path d="M-20 -20H220V220H-20Z" fill="#fff"/><g filter="${c.u('d')}"><use href="#${c.id}o"/><path d="M100 40C140 40 160 66 160 102 160 144 134 182 100 182S40 144 40 102C40 66 60 40 100 40Z"/><ellipse cx="38" cy="112" rx="9" ry="15"/><ellipse cx="162" cy="112" rx="9" ry="15"/><path d="M76 160H124V214H76Z"/></g></mask></defs>`
    + `<g clip-path="${c.u('c')}"><g mask="${c.u('n')}"><path d="${RAYS}" fill="${INK}" opacity=".94" filter="${c.u('b')}"/></g></g>`;
}
/** Tomato runs down the invisible nose, so for once we see it. */
const splat = c => S('M97 58C105 50 116 53 120 62 130 58 142 62 142 72 142 79 135 83 127 82 126 90 118 94 111 95 109 104 111 114 116 121 125 122 130 129 128 136 126 143 118 145 112 142 111 150 113 158 110 168 107 175 101 174 100 167 99 160 100 152 97 145 91 147 84 147 77 144 70 140 71 128 81 123 87 114 89 105 88 96 78 97 70 92 69 85 60 90 52 88 52 80 52 72 60 69 68 71 68 60 84 52 97 58Z', c.u('r'), 3)
  + P('M126 133C120 141 110 142 102 139 95 143 85 142 80 137 86 134 92 135 98 134 107 136 118 136 122 126 126 127 127 130 126 133Z', '#7E0F1C', 'opacity=".6"') + P('M103 98C103 108 106 116 110 122 113 128 108 133 102 132 106 122 100 110 103 98Z', '#7E0F1C', 'opacity=".3"')
  + P('M92 100C93 110 91 119 88 125 85 130 89 134 94 130 98 122 97 110 96 99Z', '#fff', 'opacity=".55"') + P('M78 66C82 61 90 59 96 62 88 64 82 69 80 76Z', '#fff', 'opacity=".5"')
  + L('M56 88C50 104 46 122 51 140 54 150 58 156 62 162', 6.5, c.u('r')) + O(63, 164, 5.5, c.u('r')) + [[104, 72, 20], [84, 80, -30], [118, 74, 70], [96, 84, 10]].map(([x, y, a]) => G(`translate(${x} ${y}) rotate(${a})`, P('M0 -5C3 -2 4 1 4 3A4 4 0 0 1 -4 3C-4 1 -3 -2 0 -5Z', '#FFE9A8'))).join('');
const stuckKnife = c => S('M-14 0V-34H14V-6Z', c.paper, 2) + P('M14 -34V-6L6 -3V-34Z', '#8FBDB7') + S('M-14 -44H10V-35H-14Z', '#6E9A95', 2) + S('M-13 -45H8L12 -84C6 -89 -8 -89 -14 -84Z', c.ink, 4) + [-54, -65, -76].map(y => O(-1, y, 3, c.gold)).join('') + P('M-10 -48L-9 -80C-6 -83 -3 -83 0 -83L-3 -48Z', c.hi, 'opacity=".6"');

export function face(code, { mood = 'calm', marks = [], bare = false } = {}) {
  const [a, b, m, h] = parts(code), H = HEADS[h], c = paints(TILES[a], mood === 'dead'), has = k => marks.includes(k);
  const up = b === 0 || b === 2 || b === 6;
  const pose = H.hat && mood === 'ouch' ? 'translate(4 -8) rotate(7 100 60)' : H.hat && up && mood !== 'dead' ? 'translate(0 -4) rotate(-7 60 70)' : '';
  let head = H.draw(c), over = '', holes = '', wall = '';
  c.defs += marks.length ? thingPaints(c.id).replace(`id="${c.id}t"`, `id="${c.id}z"`) : '';
  if (has('shot')) {
    const list = H.hat ? H.holes : [[184, 32, 9], [16, 32, 8], [186, 150, 7]], cut = list.map(([x, y, r]) => O(x, y, r, '#000')).join('');
    c.defs += `<mask id="${c.id}k" maskUnits="userSpaceOnUse" x="-40" y="-40" width="280" height="280"><path d="M-40 -40H240V240H-40Z" fill="#fff"/>${cut}</mask>`;
    const rims = list.map(([x, y, r]) => L(`M${x - r * 0.8} ${y + r * 0.6}A${r} ${r} 0 0 0 ${x + r * 0.95} ${y - r * 0.3}`, 2.6, '#fff', 'opacity=".55"')).join('');
    if (H.hat) { head = `<g mask="${c.u('k')}">${head}</g>${rims}`; over += [0, 2].filter(i => list[i]).map(i => smoke(c, list[i][0], list[i][1], i ? 0.62 : 0.8)).join(''); if (pose) over = G(pose, over); }
    else { holes = c.u('k'); wall = rims + smoke(c, 184, 30, 0.6); }
  }
  if (pose) head = G(pose, head);
  const look = eyes(c, b, mood), neck = H.neck ? NECK[H.neck](c) : '', lips = h === SCARF ? G('translate(8 9) scale(.92)', mouth(c, m, mood)) : mouth(c, m, mood);
  const art = neck + (H.hair ? head + look : look + head) + lips;
  if (has('splat')) over += splat(c);
  if (has('soot')) over += smoke(c, 44, 138, 0.8) + smoke(c, 160, 136, 0.95) + smoke(c, 118, 28, 0.6);
  let out = '';
  if (has('slipper')) out += G(H.cloth ? 'translate(132 124) rotate(14) scale(.92)' : 'translate(138 122) rotate(17) scale(1.16)', THING.slipper({ ...c, u: k => c.u(k === 't' ? 'z' : k) }));
  if (has('knife')) { const [x, y] = H.hat ? H.stab : [178, 74]; out += G(`${pose && H.hat ? pose + ' ' : ''}translate(${x} ${y}) rotate(${H.hat ? 42 : 62})`, E(0, 0, 19, 5, INK, 'opacity=".55"') + stuckKnife(c)); }
  c.defs += `<g id="${c.id}o">${art}</g>`;
  const bg = bare ? '' : `<path d="${SQUIRCLE}" fill="${c.u('t')}"/><path d="${SQUIRCLE}" fill="${c.u('x')}"/><path d="${SQUIRCLE}" fill="${c.u('l')}"/>`;
  return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" overflow="visible"><defs>${c.defs}</defs>${holes ? `<g mask="${holes}">${bg}</g>` : bg}${has('soot') ? sootWall(c) : ''}`
    + `<g${bare ? '' : ` clip-path="${c.u('c')}"`}>${wall}<use href="#${c.id}o" filter="${c.u('s')}"/><use href="#${c.id}o"/>${over ? `<g filter="${c.u('s')}" opacity=".6">${has('splat') ? splat(c) : ''}</g>${over}` : ''}</g>${out ? `<g filter="${c.u('s')}">${out}</g>${out}` : ''}</svg>`;
}

const ROLE = {
  citizen: ['0225', c => G('translate(244 258)', S('M-30 -44C-26 -22 -16 -14 -17 0 -18 16 -30 22 -27 44 -24 56 24 56 27 44 30 22 18 16 17 0 16 -14 26 -22 30 -44Z', '#ffffff', 3) + S('M-26 -30C-22 -18 -13 -12 -14 0 -15 16 -26 24 -23 42 -20 51 20 51 23 42 26 24 15 16 14 0 13 -12 22 -18 26 -30Z', c.u('O'), 2) + E(0, 62, 46, 9, c.paper) + P('M-18 -26C-14 -18 -9 -10 -10 0L-14 0C-14 -10 -20 -18 -22 -26Z', '#fff', 'opacity=".7"') + smoke(c, 0, -50, 0.9))],
  mafia: ['2371', c => G('translate(246 270) rotate(22) scale(1.1)', THING.slipper({ ...c, u: k => c.u(k === 't' ? 'z' : k) }))],
  boss: ['2060', c => G('translate(250 282)', '<circle r="30" fill="none" stroke="' + c.gold + '" stroke-width="13"/>' + S('M-20 -34L-12 -50H12L20 -34 0 -16Z', c.acc, 4) + P('M-12 -48H0L-4 -34H-18Z', '#fff', 'opacity=".6"'))],
  doctor: ['1156', c => L('M34 92C80 70 220 70 266 92', 13, c.ink) + O(150, 70, 38, c.paper) + O(150, 70, 38, c.hi) + O(150, 70, 9, INK) + L('M124 58A30 30 0 0 1 146 42', 6, '#fff')],
  detective: ['9221', c => G('translate(214 214)', L('M34 36L72 78', 19, c.ink) + '<circle r="46" fill="#fff" fill-opacity=".9" stroke="' + c.gold + '" stroke-width="13"/>' + O(4, 2, 21, INK) + O(-4, -7, 6, '#fff') + L('M-28 -20A34 34 0 0 1 -6 -33', 6, '#fff'))],
};
/** The big picture of a card: the whole card is the tile, 300×340. */
export function role(id) {
  const [code, thing] = ROLE[id] || ROLE.citizen, T = TILES[parts(code)[0]], c = paints(T, false), man = face(code, { bare: true, mood: id === 'boss' ? 'smug' : 'calm' }).replace('<svg ', '<svg x="-18" y="6" width="336" height="336" ');
  const wall = ['t', 'x', 'l'].map(k => `<path d="M0 0H300V340H0Z" fill="${c.u(k)}"/>`).join('');
  return `<svg viewBox="0 0 300 340" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>${c.defs}${thingPaints(c.id).replace(`id="${c.id}t"`, `id="${c.id}z"`)}<clipPath id="${c.id}Z"><path d="M0 0H300V340H0Z"/></clipPath></defs>${wall}<g clip-path="${c.u('Z')}">${man}</g><g filter="${c.u('s')}">${thing(c)}</g>${thing(c)}</svg>`;
}

/* ---------- the wordmark: the hat is the dot of ف, the moustache is the two dots of ي ---------- */
export function logo() {
  const c = Object.assign(box(['#FF9474', '#E23B47'], ['#F0395A', '#A80F38']), { ink: 'currentColor', inkU: 'currentColor' });
  return `<svg viewBox="0 0 2700 1560" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="مافيا المحلة" overflow="visible"><defs>${c.defs}</defs><g fill="currentColor"><path transform="translate(8 960)" d="${MAFIA}"/><path transform="translate(1062 1500) scale(.455)" d="${MAHALLA}"/></g>${G('translate(968 128) rotate(-6 270 200) scale(2.7)', HEADS[0].draw(c))}${G('translate(283 592) scale(3.4)', MOUTHS[3](c))}</svg>`;
}
