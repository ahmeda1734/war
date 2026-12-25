// «سومر»: statues of old Mesopotamia in modern suits. Everything is drawn here, no imports.
// One light from the upper left, one thin neon rim on the right, smooth glazed volumes, no texture.
// A material is five tones: [glint, light, body, shade, deep].

const NEON = '#5CF5DF', INK = '#0B2224', SHELL = '#FFFBF0', CLAY = '#F0C9A0';
const M = {
  turq: ['#DBFFF9', '#7FE6DA', '#3FB9AC', '#1F7C76', '#0F4A4B'],
  coral: ['#FFE0D3', '#FF9A83', '#F4604F', '#BF3440', '#74172C'],
  alab: ['#FFFFFF', '#FBF4E8', '#E9DCC8', '#BFAE98', '#7B6C60'],
  gold: ['#FFF8D8', '#FFDC7C', '#F2B136', '#B9721A', '#6E3E0D'],
  lapis: ['#D3E1FF', '#6C97F7', '#335FD6', '#1D3B96', '#102154'],
  mala: ['#DCFBD6', '#7FDC90', '#36A866', '#186B42', '#0B3F2A'],
  basalt: ['#C7DADF', '#6F8790', '#435861', '#25363D', '#111D22'],
  rose: ['#FFEDF1', '#FFBCCA', '#F1859F', '#B94E70', '#712644'],
  amber: ['#FFEBC8', '#FFB95C', '#EE8420', '#AD4B0D', '#672A0A'],
  viol: ['#EDE1FF', '#BB9FF8', '#8A66E0', '#573AA3', '#2F1C62'],
  ink: ['#8FC2C1', '#33676A', '#17444A', '#0D2A2E', '#071A1D'],
  navy: ['#B9CBFF', '#3F5DB4', '#22397F', '#13224F', '#0A1433'],
  wine: ['#FFC0C8', '#B0435F', '#7E2140', '#54122B', '#330919'],
  umber: ['#F0C9A6', '#875539', '#5A3423', '#3A2015', '#22110A'],
  plum: ['#DBC4FF', '#6C4DAE', '#472C80', '#2C1A56', '#1A0E35'],
  steel: ['#FFFFFF', '#E9F4F3', '#B9CDCE', '#7D979B', '#3C5559'],
  stone: ['#F4F8F7', '#D5DFDD', '#AFBFBD', '#7E918F', '#4C5F5E'],
};
/** The ten players. face, hair (brow, beard, curls), wool (the old cap), cloth (headscarf), hat, suit, tie. */
const TEAM = [
  { m: 'turq', hair: 'ink', wool: 'alab', cloth: 'coral', hat: 'ink', suit: 'ink', tie: 'coral' },
  { m: 'coral', hair: 'ink', wool: 'alab', cloth: 'turq', hat: 'ink', suit: 'ink', tie: 'turq' },
  { m: 'alab', hair: 'navy', wool: 'turq', cloth: 'turq', hat: 'navy', suit: 'navy', tie: 'gold' },
  { m: 'gold', hair: 'navy', wool: 'lapis', cloth: 'lapis', hat: 'ink', suit: 'ink', tie: 'coral' },
  { m: 'lapis', hair: 'gold', wool: 'gold', cloth: 'alab', hat: 'navy', suit: 'navy', tie: 'gold' },
  { m: 'mala', hair: 'ink', wool: 'alab', cloth: 'gold', hat: 'umber', suit: 'ink', tie: 'gold' },
  { m: 'basalt', hair: 'alab', wool: 'coral', cloth: 'turq', hat: 'alab', suit: 'alab', tie: 'coral' },
  { m: 'rose', hair: 'wine', wool: 'alab', cloth: 'wine', hat: 'wine', suit: 'wine', tie: 'turq' },
  { m: 'amber', hair: 'umber', wool: 'turq', cloth: 'turq', hat: 'umber', suit: 'ink', tie: 'turq' },
  { m: 'viol', hair: 'plum', wool: 'gold', cloth: 'gold', hat: 'plum', suit: 'plum', tie: 'gold' },
];

// ---------- small tools ----------
let serial = 0;
/** One per svg: gradients and clips with ids nobody else has. */
const kit = () => {
  const own = `su${(serial++).toString(36)}`, defs = [], memo = new Map();
  const add = (key, make) => { let id = memo.get(key); if (!id) { id = `${own}-${memo.size.toString(36)}`; memo.set(key, id); defs.push(make(id)); } return id; };
  const stops = s => s.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`).join('');
  return {
    lin: (x1, y1, x2, y2, ...s) => `url(#${add(['l', x1, y1, x2, y2, s].join(), id => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops(s)}</linearGradient>`)})`,
    rad: (x, y, r, ...s) => `url(#${add(['r', x, y, r, s].join(), id => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${x}" cy="${y}" r="${r}">${stops(s)}</radialGradient>`)})`,
    clip: (d, rule = '') => `clip-path="url(#${add('c' + d, id => `<clipPath id="${id}"><path d="${d}"${rule ? ' clip-rule="evenodd"' : ''}/></clipPath>`)})"`,
    pat: (key, w, h, t, inner) => `url(#${add('p' + key, id => `<pattern id="${id}" width="${w}" height="${h}" patternUnits="userSpaceOnUse" patternTransform="${t}">${inner}</pattern>`)})`,
    shape: (key, inner) => add('g' + key, id => `<g id="${id}">${inner}</g>`),
    defs: () => (defs.length ? `<defs>${defs.join('')}</defs>` : ''),
  };
};
const P = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
const S = (d, c, w, more = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const O = (x, y, r, fill, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`;
const E = (x, y, a, b, fill, more = '') => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${fill}" ${more}/>`;
const G = (t, inner, more = '') => `<g transform="${t}" ${more}>${inner}</g>`;
const op = v => `opacity="${v}"`;
/** Mirror an absolute path (M L C Q H V Z) around x = 100. */
const mir = (d, axis = 200) => d.replace(/([MLCQHVZ])([^MLCQHVZ]*)/g, (_, c, a) => {
  const v = a.trim() ? a.trim().split(/[\s,]+/).map(Number) : [];
  return c + (c === 'V' ? v : c === 'H' ? v.map(x => axis - x) : v.map((x, i) => (i % 2 ? x : axis - x))).join(' ');
});
/** A closed symmetrical shape from its right half: start on the axis, curves down to the axis. */
const sym = (sx, sy, ...c) => {
  let d = `M${sx} ${sy}`, pts = [[sx, sy]], back = '';
  for (const v of c) { d += `C${v.join(' ')}`; pts.push([v[4], v[5]]); }
  for (let i = c.length - 1; i >= 0; i--) back += `C${200 - c[i][2]} ${c[i][3]} ${200 - c[i][0]} ${c[i][1]} ${200 - pts[i][0]} ${pts[i][1]}`;
  return `${d + back}Z`;
};
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, t) => { const x = hex(a), y = hex(b); return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`; };

// ---------- volumes ----------
const SKULL = {
  block: sym(100, 13, [139, 13, 161, 35, 161, 76], [161, 98, 160, 112, 157, 128], [154, 149, 132, 162, 100, 162]),
  egg: sym(100, 9, [147, 9, 168, 44, 162, 84], [158, 118, 137, 163, 100, 163]),
  long: sym(100, 9, [137, 9, 157, 34, 157, 74], [157, 106, 152, 128, 141, 146], [132, 159, 115, 165, 100, 165]),
  wedge: sym(100, 16, [131, 16, 153, 36, 156, 70], [159, 92, 167, 110, 165, 130], [163, 151, 134, 163, 100, 163]),
  round: sym(100, 14, [143, 14, 165, 44, 165, 88], [165, 133, 138, 163, 100, 163]),
  heart: sym(100, 14, [139, 14, 161, 38, 161, 78], [161, 113, 143, 137, 125, 152], [115, 161, 108, 163, 100, 163]),
  low: sym(100, 35, [142, 35, 164, 54, 164, 88], [164, 131, 138, 163, 100, 163]),
};
const BODY = 'M3 200C5 182 20 172 46 166L76 156H124L154 166C180 172 195 182 197 200Z';

/** A big glazed curl; dir turns the spiral. */
const curl = (k, m, x, y, r, dir = 1) => {
  const id = k.shape(`curl${m.join()}`, O(0, 0, 10, k.rad(-3.5, -4, 14, [0, m[1]], [0.45, m[2]], [1, m[3]])) + S('M-.5 1.200A2.400 2.400 0 1 1 2.200 -1.300A4.800 4.800 0 1 1 -4.400 -2.600', m[4], 2.1, op(0.75)) + S('M-7 -3.500A7.600 7.600 0 0 1 -1.500 -7.500', m[0], 1.7, op(0.75)));
  return `<use href="#${id}" transform="translate(${x} ${y}) scale(${(dir * r / 10).toFixed(3)} ${(r / 10).toFixed(3)})"/>`;
};
const curls = (k, m, list) => list.map(([x, y, r]) => curl(k, m, x, y, r, x > 100 ? -1 : 1)).join('');
const gem = (k, m, x, y, r) => O(x, y, r, k.rad(x - r * 0.35, y - r * 0.4, r * 1.5, [0, m[0]], [0.4, m[1]], [1, m[3]]));

/** The big calm eye: a carved lid, a bold rim, a shell, a pupil. s = -1 left, 1 right. */
const eye = (k, c, s, o = {}) => {
  const { w = 21.5, t = 18, b = 14, lid = 0, px = 0, py = 0, pr = 11, lash = 0, x = 100 + 30 * s, y = 88, shut = 0, cross = 0, lidm = c.m } = o;
  const yo = y + 3.5, yi = y + 1.5, xl = x - w, xr = x + w, yl = s < 0 ? yo : yi, yr = s < 0 ? yi : yo;
  const d = `M${xl} ${yl}C${x - w * 0.55} ${y - t * 1.25} ${x + w * 0.55} ${y - t * 1.25} ${xr} ${yr}C${x + w * 0.5} ${y + b * 1.3} ${x - w * 0.5} ${y + b * 1.3} ${xl} ${yl}Z`;
  const rim = c.rim, m = lidm;
  let out = S(d, k.lin(x - 20, y - 20, x + 18, y + 20, [0, c.m[1]], [0.55, c.m[2]], [1, c.m[3]]), 15);
  if (shut) { // closed: the lid is one smooth dome with a thick lower rim
    out += P(d, k.lin(x - 12, y - 16, x + 12, y + 16, [0, m[1]], [1, m[2]]), `stroke="${k.lin(x - 12, y - 16, x + 12, y + 16, [0, m[1]], [1, m[2]])}" stroke-width="6"`) + S(`M${xl - 1} ${yl}C${x - w * 0.5} ${y + b * 1.3} ${x + w * 0.5} ${y + b * 1.3} ${xr + 1} ${yr}`, rim, 6.5);
  } else {
    out += S(d, rim, 8.5) + P(d, k.lin(x, y - 16, x, y + 12, [0, '#D9CFBE'], [0.4, SHELL]));
    let in_ = cross ? S(`M${x - 8} ${y - 7}L${x + 8} ${y + 9}M${x + 8} ${y - 7}L${x - 8} ${y + 9}`, rim, 7) : O(x + px, y + 1 + py, pr, k.rad(x + px, y + 5 + py, pr * 1.3, [0, '#1F5F62'], [0.55, INK])) + O(x + px - pr * 0.36, y + 1 + py - pr * 0.4, pr * 0.32, '#fff') + O(x + px + pr * 0.38, y + 1 + py + pr * 0.42, pr * 0.14, '#fff', op(0.8));
    if (lid) { const ly = y - t + (t + b) * lid; in_ += P(`M${xl - 4} ${y - t - 9}H${xr + 4}V${ly + 2}Q${x} ${ly - 3} ${xl - 4} ${ly + 2}Z`, k.lin(x - 14, y - 16, x + 14, y + 6, [0, m[1]], [1, m[2]])) + S(`M${xl - 4} ${ly + 2}Q${x} ${ly - 3} ${xr + 4} ${ly + 2}`, rim, 5); }
    out += `<g ${k.clip(d)}>${in_}</g>`;
  }
  if (lash) out += [[-0.2, -19], [6, -15], [11, -9]].map(([a, h]) => S(`M${x + s * (w * 0.42 + a)} ${y - 8 - (11 - a) * 0.35}l${s * 7} ${-(12 - a * 0.65) + h * 0.1}`, rim, 4.6)).join('');
  return out;
};
/** One joined eyebrow. a = lift of each arch, t = lift of each outer end, c = lift of the middle. */
const brow = (k, m, { al = 0, ar = 0, tl = 0, tr = 0, c = 0 } = {}) => {
  const d = `M100 ${65 - c}C88 ${53 - al} 58 ${50 - al} 40 ${70 - tl}C58 ${63 - al} 84 ${65 - al} 96 ${77 - c}H104C116 ${65 - ar} 142 ${63 - ar} 160 ${70 - tr}C142 ${50 - ar} 112 ${53 - ar} 100 ${65 - c}Z`;
  return P(d, k.lin(50, 54, 150, 78, [0, m[1]], [0.4, m[2]], [1, m[3]]), `stroke="${k.lin(50, 54, 150, 78, [0, m[2]], [1, m[3]])}" stroke-width="1.500" stroke-linejoin="round"`);
};
const nose = (k, m) => E(102, 131, 17, 4.5, m[4], op(0.28))
  + P('M96 72L95 106C89 111 82.500 116 82.500 122C82.500 129 90 131 100 131L101 72Z', k.lin(84, 76, 100, 130, [0, m[1]], [0.5, m[1]], [1, m[2]]))
  + P('M100 72V131C110 131 117.500 129 117.500 122C117.500 116 111 111 105 106L104 72Z', k.lin(100, 80, 116, 130, [0, m[2]], [1, m[3]]))
  + S('M98 82L97 112', m[0], 3, op(0.7)) + S('M88 126.500Q91 124 94 126.500M106 126.500Q109 124 112 126.500', m[4], 3, op(0.8));

const LENS = 'M41 73C58 71 82 72 97 75C99 93 91 111 71 111C51 111 42 96 41 73Z';
const shades = (k, { x = 0 } = {}) => {
  const f = k.lin(60, 70, 80, 112, [0, '#061315'], [0.6, '#0E3134'], [1, '#2B7A75']), g = k.lin(120, 70, 140, 112, [0, '#061315'], [0.6, '#0B2629'], [1, '#1E5F5C']);
  const glint = (d, a) => P(d, NEON, op(a));
  return S('M41 76L30 82M159 76L170 82', INK, 7) + P('M92 74H108L105 86Q100 80 95 86Z', INK) + P(LENS, f) + P(mir(LENS), g)
    + `<g ${k.clip(LENS)}>${glint('M52 60L66 60L46 116L32 116Z', 0.75)}${glint('M72 60L77 60L57 116L52 116Z', 0.45)}</g><g ${k.clip(mir(LENS))}>${glint('M114 60L124 60L104 116L94 116Z', 0.5)}</g>`
    + P('M37 69C60 65 84 67 100 72C116 67 140 65 163 69L161 79C140 75 116 76 104 80H96C84 76 60 75 39 79Z', k.lin(40, 68, 160, 80, [0, '#1D4F53'], [0.3, INK], [1, '#061315']))
    + S('M44 71.500C60 69 76 69.500 88 71.500', '#8FC2C1', 1.8, op(0.8)) + O(46, 74.5, 2.2, M.gold[1]) + O(154, 74.5, 2.2, M.gold[2])
    + (x ? S('M62 86L78 102M78 86L62 102M122 86L138 102M138 86L122 102', SHELL, 6) : '');
};
const pilot = k => {
  const L = 'M43 76C58 71 84 72 95 78C98 95 88 113 69 113C50 113 42 95 43 76Z', f = x => k.lin(x, 74, x, 113, [0, '#3A0F20'], [0.5, '#B32E3E'], [1, '#FF8A63']);
  const gold = k.lin(40, 70, 160, 112, [0, M.gold[0]], [0.4, M.gold[2]], [1, M.gold[3]]);
  return S('M43 77L30 82M157 77L170 82', gold, 4) + S('M92 77Q100 72 108 77M94 86Q100 82 106 86', gold, 3.6)
    + [L, mir(L)].map((d, i) => P(d, f(70 + 60 * i)) + `<g ${k.clip(d)}>${P(`M${54 + 60 * i} 60H${66 + 60 * i}L${46 + 60 * i} 118H${34 + 60 * i}Z`, '#FFE3D2', op(0.6))}</g>` + S(d, gold, 4.4)).join('');
};

const EYES = [
  { name: 'stare', draw: () => [{}, {}] },
  { name: 'shades', over: shades },
  { name: 'heavy', draw: () => [{ lid: 0.5, py: 3 }, { lid: 0.5, py: 3 }], brow: { al: -3, ar: -3 } },
  { name: 'raised', draw: () => [{ lid: 0.42, py: 2 }, {}], brow: { al: -5, ar: 9, tr: 5, tl: -1 } },
  { name: 'patch', draw: () => [{}, null], over: k => S('M106 75L38 42M153 78L166 72', INK, 6) + P('M104 74C118 68 143 69 156 76C157 98 147 114 130 114C113 114 104 97 104 74Z', k.lin(110, 72, 150, 112, [0, '#2B6165'], [0.4, '#123B40'], [1, INK]), `stroke="${M.gold[2]}" stroke-width="3"`) },
  { name: 'side', draw: () => [{ px: 9.5, lid: 0.24 }, { px: 9.5, lid: 0.24 }], brow: { al: -2, ar: 2 } },
  { name: 'round', draw: () => [{ w: 18, t: 16, b: 13 }, { w: 18, t: 16, b: 13 }], over: k => { const g = k.lin(44, 66, 156, 112, [0, M.gold[0]], [0.35, M.gold[2]], [1, M.gold[3]]); return S('M93 86Q100 79 107 86', g, 5) + S('M44 84L31 82M156 84L169 82', g, 4.500) + O(69, 89, 25, '#fff', op(0.14)) + O(131, 89, 25, '#fff', op(0.1)) + O(69, 89, 25, 'none', `stroke="${g}" stroke-width="5.500"`) + O(131, 89, 25, 'none', `stroke="${g}" stroke-width="5.500"`) + S('M51 82A19.500 19.500 0 0 1 60 71.500', '#fff', 3, op(0.8)); } },
  { name: 'pilot', over: pilot },
  { name: 'coin', draw: () => [{}, null], over: k => S('M108.500 90C117 65 143 65 151.500 92C143 107 117 107 108.500 90Z', k.lin(110, 70, 150, 106, [0, M.gold[3]], [1, M.gold[4]]), 8) + O(130, 89, 18, k.lin(118, 74, 144, 106, [0, M.gold[0]], [0.35, M.gold[1]], [0.75, M.gold[2]], [1, M.gold[3]])) + O(130, 89, 12.5, 'none', `stroke="${M.gold[3]}" stroke-width="2.600"`) + P('M130 81L133 87.500H139L134.300 91.500L136 98L130 94.300L124 98L125.700 91.500L121 87.500H127Z', M.gold[3]) },
  { name: 'lashes', draw: c => [{ lid: 0.3, lash: 1, lidm: c.tint, py: 1 }, { lid: 0.3, lash: 1, lidm: c.tint, py: 1 }], brow: { al: 2, ar: 2 } },
  { name: 'wink', draw: () => [{}, { shut: 1 }], brow: { al: 3, ar: -6 } },
  { name: 'cross', draw: () => [{ px: 9, py: 1, pr: 7.5 }, { px: -9, py: 1, pr: 7.5 }], brow: { c: 3, tl: -3, tr: -3 } },
];

const eyes = (k, c, i, mood) => {
  const e = EYES[i], covered = !e.draw;
  let b = { ...(e.brow || {}) }, pair = e.draw ? e.draw(c) : [{}, {}], over = e.over ? e.over(k, { x: mood === 'dead' }) : '';
  if (mood === 'ouch') { b = { c: 8, tl: -7, tr: -7, al: 2, ar: 2 }; pair = pair.map((p, j) => p && { ...p, w: 21, t: 20, b: 16, lid: 0, shut: 0, px: j ? -2 : 2, py: 0, pr: 5.5 }); }
  if (mood === 'smug') { b = { al: -5, ar: 9, tr: 5 }; pair = pair.map((p, j) => p && { ...p, lid: j ? 0.34 : 0.52, px: 7, py: 2, pr: 10, shut: p.shut }); }
  if (mood === 'dead') { b = { c: 2, tl: -4, tr: -4 }; pair = pair.map(p => p && { ...p, cross: 1, lid: 0, shut: 0, lash: 0 }); }
  if (covered && mood === 'ouch') over = G('translate(6 13) rotate(9 100 90)', over);
  return brow(k, c.hair, b) + nose(k, c.m) + pair.map((p, j) => (p ? eye(k, c, j ? 1 : -1, p) : '')).join('') + over;
};

// ---------- mouths ----------
const lips = (k, c, kind, mood) => {
  const m = c.m, red = c.lip, d4 = m[4], d3 = mix(m[3], m[4], 0.35);
  if (mood === 'ouch') return P('M77 143C77 135 84 133 100 134C116 133 124 135 123 144C122 154 114 156 100 155C86 156 77 153 77 143Z', INK) + P('M82 143C82 139 87 138 100 138.500C113 138 118 139 118 144C117 150 112 151 100 150.500C88 151 82 150 82 143Z', SHELL) + S('M91 138V151M100 138V151M109 138V151M82 144.500H118', INK, 2.2);
  if (mood === 'dead') return S('M86 145Q100 140 114 145', d4, 5);
  if (kind === 'red') return P('M78 143C86 135 94 133 100 137C106 133 115 132 124 137C117 142 108 143 100 143C92 143 85 144 78 143Z', red[2]) + P('M80 143.500C92 144.500 110 144 122 138C117 151 108 155 100 155C91 155 84 150 80 143.500Z', red[1]) + S('M78 143C90 145 112 144 124 137', red[4], 2.6) + S('M91 149Q97 151 104 149', '#fff', 2.4, op(0.75));
  if (kind === 'gold') return P('M77 139C90 143 110 142 125 133C124 148 112 156 99 155C87 154 79 148 77 139Z', INK) + P('M81 141.500C92 144.500 109 143.500 121 137.500C119 146 110 149.500 99 149C89 149 83 146 81 141.500Z', SHELL) + P('M101 143.700C105 143.500 109 142.700 112 141.600L111 148C108 149 104 149.300 101 149.200Z', k.lin(101, 142, 112, 150, [0, M.gold[0]], [0.4, M.gold[1]], [1, M.gold[2]])) + S('M91 143.500V149M101 143.500V149.500M112 141V148', INK, 1.5) + S('M125 133L128 129', d4, 4);
  if (kind === 'o') return E(100, 145, 11, 10, k.lin(90, 136, 110, 154, [0, m[1]], [1, d3])) + E(100, 145.5, 6, 5.5, INK);
  if (kind === 'flat') return S('M82 146Q100 139 118 146', d4, 5.5) + S('M91 154Q100 151 109 154', d3, 3, op(0.7));
  const s = mood === 'smug' ? 5 : 0;
  return P(`M83 142C90 137 95 135.500 100 138C105 135.500 110 137 117 ${142 - s}C110 144 105 144.500 100 144.500C95 144.500 90 144 83 142Z`, d4) + P(`M86 143.500C92 146 108 146 ${114 + s / 2} ${143.500 - s * 0.7}C110 153 90 153 86 143.500Z`, d3) + E(97, 147.5, 5, 1.6, m[1], op(0.75)) + O(81, 140.5, 2, d4, op(0.8)) + O(119 + s / 3, 140.5 - s, 2, d4, op(0.8));
};
const TASH = 'M100 131C89 124 74 129 66 139C61 145 54 145 50 138C47 153 60 159 73 156C87 153 97 148 100 138Z';
const tash = (k, h) => P(TASH, k.lin(56, 128, 92, 158, [0, h[1]], [0.45, h[2]], [1, h[3]])) + P(mir(TASH), k.lin(108, 128, 146, 158, [0, h[2]], [1, h[3]])) + S('M95 134C86 130 76 134 69 142', h[0], 2.6, op(0.6)) + S('M108 134C116 131 124 134 130 141', h[1], 2.4, op(0.55));
const pencil = (k, h) => P('M98 133C90 132 80 136 73 143C82 140 91 139 98 138Z', h[2]) + P('M102 133C110 132 120 136 127 143C118 140 109 139 102 138Z', h[3]);
const JAW = 'M37 92C41 104 46 118 60 127C72 133 86 129 100 129C114 129 128 133 140 127C154 118 159 104 163 92C166 116 164 142 158 162';

const MOUTHS = [
  { name: 'polite' },
  { name: 'tash', front: (k, c) => tash(k, c.hair), hairy: 5 },
  { name: 'pencil', front: (k, c) => pencil(k, c.hair), hairy: 0 },
  { name: 'gold', lips: 'gold' },
  { name: 'pick', lips: 'flat', front: k => S('M108 145L150 160', INK, 7) + S('M109 145.300L149 159.700', '#FFE7B0', 4) },
  { name: 'red', lips: 'red' },
  { name: 'beard', hairy: 5, back: (k, c) => { const h = c.hair; return P(`${JAW}C156 182 146 198 100 198C54 198 44 182 42 162C36 142 34 116 37 92Z`, k.lin(60, 110, 150, 198, [0, h[3]], [1, h[4]])) + curls(k, h, [[44, 116, 10], [156, 116, 10], [49, 137, 11.5], [151, 137, 11.5], [70, 142, 11], [130, 142, 11], [57, 160, 12.5], [143, 160, 12.5], [82, 163, 12.5], [118, 163, 12.5], [68, 183, 12.5], [132, 183, 12.5], [100, 180, 13]]); }, front: (k, c) => P('M100 130C88 126 74 130 66 138C78 136 90 139 100 139C110 139 122 136 134 138C126 130 112 126 100 130Z', k.lin(70, 126, 130, 140, [0, c.hair[1]], [0.5, c.hair[2]], [1, c.hair[3]])) },
  { name: 'plait', hairy: 8, front: (k, c) => { const h = c.hair, l = k.lin(86, 150, 114, 190, [0, h[1]], [0.5, h[2]], [1, h[3]]); return pencil(k, h) + [152, 163, 174].map((y, i) => P(`M100 ${y + 14}C90 ${y + 13} ${84 + i * 1.5} ${y + 7} ${84 + i * 1.5} ${y}C90 ${y + 5} 96 ${y + 5} 100 ${y + 3}C104 ${y + 5} 110 ${y + 5} ${116 - i * 1.5} ${y}C${116 - i * 1.5} ${y + 7} 110 ${y + 13} 100 ${y + 14}Z`, l, `stroke="${h[4]}" stroke-width="1.500"`)).join('') + P('M92 187H108V194H92Z', k.lin(92, 187, 108, 194, [0, M.gold[0]], [0.4, M.gold[2]], [1, M.gold[3]])) + P('M93 194H107L100 200Z', h[2]); } },
  { name: 'flat', lips: 'flat' },
  { name: 'box', hairy: 3, back: (k, c) => { const h = c.hair; return P(`${JAW}C152 174 126 178 100 178C74 178 48 174 42 162C36 142 34 116 37 92Z`, k.lin(50, 110, 150, 178, [0, h[1]], [0.45, h[2]], [1, h[3]])) + [143, 156, 168].map((y, i) => S(`M${46 + i * 6} ${y - 6}${Array.from({ length: 9 - i }, (_, j) => `q6 ${j % 2 ? -7 : 7} 12 0`).join('')}`, h[1], 3, op(0.8))).join(''); }, front: (k, c) => tash(k, c.hair) },
  { name: 'o', lips: 'o' },
];
const mouth = (k, c, i, mood) => {
  const q = MOUTHS[i];
  const dark = q.back ? P('M78 137C90 133 110 133 122 137C123 150 112 157 100 157C88 157 77 150 78 137Z', c.hair[4]) : '';
  return (q.back ? q.back(k, c) : '') + dark + (q.name === 'tash' && mood !== 'ouch' ? P('M86 152C92 156 108 156 114 152C110 161 90 161 86 152Z', mix(c.m[3], c.m[4], 0.35)) : G(q.name === 'tash' ? 'translate(0 9)' : q.back ? 'translate(0 1)' : '', lips(k, c, q.lips, mood))) + (q.front ? (mood === 'smug' && q.name !== 'plait' ? G('rotate(-5 100 138)', q.front(k, c)) : q.front(k, c)) : '');
};

// ---------- heads: shape, what is behind, what lies on the shoulders, what is in front ----------
const brim = (k, m) => P('M40 50H160V70C134 58 66 58 40 70Z', m[4], op(0.32));
const ring = k => { const g = k.lin(26, 96, 46, 134, [0, M.gold[0]], [0.35, M.gold[1]], [0.7, M.gold[2]], [1, M.gold[3]]); const l = 'M34 104C22 108 18 124 27 132C35 139 48 135 50 124C44 128 34 126 34 116C34 111 36 107 38 105Z'; return P(l, g, `stroke="${M.gold[3]}" stroke-width="1.200"`) + P(mir(l), g, `stroke="${M.gold[3]}" stroke-width="1.200"`) + O(36, 104, 4, M.gold[1]) + O(164, 104, 4, M.gold[2]); };
const goldBand = (k, d, w) => S(d, M.gold[4], w + 2.5, op(0.55)) + S(d, k.lin(40, 30, 160, 60, [0, M.gold[2]], [0.28, M.gold[0]], [0.45, M.gold[1]], [1, M.gold[3]]), w);

const HEADS = [
  { name: 'bald', shape: 'egg' },
  { name: 'wool', shape: 'block', hat: 1, front: (k, c) => { const w = c.wool; return brim(k, c.m) + P('M44 40C46 12 70 1 100 1C130 1 154 12 156 40Z', k.lin(60, 2, 140, 46, [0, w[1]], [0.55, w[2]], [1, w[3]])) + P('M42 24H158C172 24 178 34 178 42C178 52 170 58 158 58H42C30 58 22 52 22 42C22 34 28 24 42 24Z', w[3]) + curls(k, w, [[36, 33, 12], [57, 31, 11.5], [79, 30, 11.5], [100, 30, 11.5], [121, 30, 11.5], [143, 31, 11.5], [164, 33, 12], [28, 48, 10.500], [47, 50, 11.5], [68, 50, 11.5], [89.500, 50, 11.5], [110.500, 50, 11.5], [132, 50, 11.5], [153, 50, 11.5], [172, 48, 10.500]]); } },
  { name: 'fedora', shape: 'wedge', hat: 1, front: (k, c) => { const h = c.hat; return brim(k, c.m)
    + P('M49 52C51 34 55 16 64 7C72 -1 90 1 100 9C110 1 128 -1 136 7C145 16 149 34 151 52Z', k.lin(56, 4, 144, 50, [0, h[1]], [0.45, h[2]], [1, h[3]]))
    + P('M84 3C92 14 95 28 94 42H106C105 28 108 14 116 3C110 3 104 6 100 9C96 6 90 3 84 3Z', h[4], op(0.45)) + S('M66 12C61 19 58 28 57 36', h[0], 3.6, op(0.55))
    + P('M50 36C80 43 120 43 150 36L151 52C120 58 80 58 49 52Z', k.lin(50, 36, 150, 54, [0, c.tie[1]], [0.4, c.tie[2]], [1, c.tie[3]]))
    + P('M4 53C20 37 44 41 62 46C86 52 114 52 138 46C156 41 180 37 196 53C182 69 146 65 128 61C110 58 90 58 72 61C54 65 18 69 4 53Z', k.lin(20, 40, 180, 66, [0, h[1]], [0.4, h[2]], [1, h[3]])) + S('M10 52C24 42 44 45 62 50C76 53 88 54 100 54', h[0], 2.4, op(0.55)); } },
  { name: 'sidara', shape: 'long', hat: 1, front: (k, c) => { const h = c.hat; return brim(k, c.m)
    + P('M42 58C40 34 72 8 106 1C136 8 160 34 158 58C126 47 74 47 42 58Z', k.lin(50, 10, 150, 56, [0, h[1]], [0.5, h[2]], [1, h[3]]))
    + P('M158 58C150 40 132 26 110 19L104 50C124 49 142 52 158 58Z', k.lin(108, 20, 158, 58, [0, h[2]], [1, h[4]]))
    + P('M42 58C56 38 82 24 110 19L116 50C88 47 62 50 42 58Z', k.lin(50, 30, 116, 52, [0, h[1]], [1, h[2]])) + S('M44 56C58 38 82 25 109 20', c.tie[1], 2.6) + S('M111 20C131 27 148 40 156 55', c.tie[2], 2.2) + S('M70 24C80 14 92 8 104 5', h[0], 2.6, op(0.5)); } },
  { name: 'cap', shape: 'round', hat: 1, front: (k, c) => { const h = c.hat; return brim(k, c.m)
    + P('M36 54C20 38 38 8 88 3C138 -1 182 14 176 44C175 52 168 56 160 57C130 46 70 46 36 54Z', k.lin(44, 6, 168, 54, [0, h[1]], [0.5, h[2]], [1, h[3]]))
    + S('M100 3C109 16 110 32 106 46M64 9C54 20 52 34 54 48M139 6C152 16 156 32 154 49', h[4], 2.4, op(0.6)) + S('M46 24C54 14 68 9 84 7', h[0], 3.4, op(0.55)) + E(101, 4, 8, 3.4, h[3])
    + P('M44 57C66 43 134 43 156 57C156 68 134 66 100 64C66 66 44 68 44 57Z', k.lin(50, 46, 150, 66, [0, h[2]], [0.5, h[3]], [1, h[4]])) + S('M52 56C74 47 104 46 126 49', h[1], 2.2, op(0.8)); } },
  { name: 'shmagh', shape: 'block', cloth: 1, outfit: 'dish',
    back: (k, c) => P('M100 3C152 3 173 36 175 80C177 122 186 160 196 200H4C14 160 23 122 25 80C27 36 48 3 100 3Z', M.alab[3]),
    mid: (k, c) => { const f = net(k, c), l = 'M27 76C24 118 16 160 6 200H62C54 170 46 142 44 110C43 96 43 84 45 74Z'; return P(l, k.lin(10, 100, 60, 190, [0, '#fff'], [1, '#EFE6D6'])) + P(l, f) + P(mir(l), k.lin(140, 100, 194, 190, [0, '#EFE6D6'], [1, M.alab[3]])) + P(mir(l), f) + S('M45 100C48 140 55 172 62 200', M.alab[3], 2.5) + S('M155 100C152 140 145 172 138 200', M.alab[4], 2.5, op(0.7)); },
    front: (k, c) => { const d = 'M25 100C20 36 50 3 100 3C150 3 180 36 175 100L160 104C161 78 156 62 143 54C118 47 82 47 57 54C44 62 39 78 40 104Z', q = 'M29 52C48 26 152 26 171 52', w = 'M33 37C54 14 146 14 167 37'; return brim(k, c.m) + P(d, k.lin(40, 6, 160, 90, [0, '#fff'], [0.55, '#F6EFE2'], [1, M.alab[3]])) + P(d, net(k, c)) + S('M40 104C39 78 44 62 57 54C82 47 118 47 143 54C156 62 161 78 160 104', c.weave, 3.6)
      + [w, q].map(z => S(z, '#061315', 10) + S(z, k.lin(30, 20, 170, 50, [0, '#2C5D61'], [0.3, '#6FA5A6'], [0.5, '#173F42'], [1, '#0B2629']), 5)).join(''); } },
  { name: 'scarf', shape: 'heart', cloth: 1, woman: 1, outfit: 'scarf',
    back: (k, c) => P('M100 2C154 2 176 42 174 92C173 132 182 162 198 200H2C18 162 27 132 26 92C24 42 46 2 100 2Z', k.lin(20, 20, 190, 190, [0, c.cloth[2]], [1, c.cloth[4]])),
    front: (k, c) => { const h = c.cloth; return P('M100 2C154 2 176 42 174 92C173 122 168 150 152 172C138 184 118 188 100 188C82 188 62 184 48 172C32 150 27 122 26 92C24 42 46 2 100 2ZM100 39C70 39 47 56 46 90C46 122 66 152 100 162C134 152 154 122 154 90C153 56 130 39 100 39Z', k.lin(44, 6, 160, 186, [0, h[1]], [0.45, h[2]], [1, h[3]]), 'fill-rule="evenodd"')
      + P('M100 2C62 2 36 24 29 62C46 30 84 14 136 12C126 5 114 2 100 2Z', h[0], op(0.5)) + P('M46 128C58 160 92 178 146 176C120 190 70 190 48 172C40 160 38 144 38 128Z', h[1], op(0.6)) + S('M170 74C168 40 146 18 112 12M46 128C60 160 96 178 150 174', h[4], 2.6, op(0.5))
      + S('M49 74C56 50 76 42 100 42C124 42 144 50 151 74', h[4], 5, op(0.85)) + gem(k, M.gold, 147, 166, 5.5); } },
  { name: 'slick', shape: 'wedge', front: (k, c) => { const h = c.hair; return P('M38 88C30 42 52 5 106 3C152 3 172 38 163 88C161 68 155 56 143 48C118 51 86 47 65 34C58 46 44 62 38 88Z', k.lin(48, 8, 160, 70, [0, h[1]], [0.45, h[2]], [1, h[3]])) + S('M67 31C86 17 122 12 148 28', h[1], 3.4) + S('M70 24C90 11 118 8 140 15M80 37C104 27 134 27 154 44', h[0], 2.8, op(0.45)) + S('M65 34C60 28 60 20 66 13', h[4], 3, op(0.6)); } },
  { name: 'curls', shape: 'round', back: (k, c) => P('M100 4C150 4 184 36 180 84C178 104 170 112 160 116H40C30 112 22 104 20 84C16 36 50 4 100 4Z', c.hair[4]) + curls(k, c.hair, [[22, 92, 15], [178, 92, 15], [19, 66, 16], [181, 66, 16], [29, 41, 17], [171, 41, 17], [50, 21, 17.5], [150, 21, 17.5], [76, 14, 17], [124, 14, 17], [100, 13, 16]]),
    front: (k, c) => brim(k, c.m) + curls(k, c.hair, [[41, 66, 11.5], [159, 66, 11.5], [51, 45, 14.5], [149, 45, 14.5], [75, 37, 14.5], [125, 37, 14.5], [100, 35, 15]]) },
  { name: 'bun', shape: 'heart', woman: 1, outfit: 'gold', back: (k, c) => curl(k, c.hair, 100, 17, 17), front: (k, c) => { const h = c.hair; return P('M37 98C28 48 58 21 100 21C142 21 172 48 163 98C160 72 152 60 137 53C112 46 88 46 63 53C48 60 40 72 37 98Z', k.lin(48, 24, 160, 80, [0, h[1]], [0.45, h[2]], [1, h[3]])) + S('M48 52C60 38 78 32 96 31M112 31C128 32 144 40 153 54', h[0], 2.8, op(0.45)) + goldBand(k, 'M42 63C58 39 142 39 158 63', 8.5) + gem(k, c.tie === M.gold ? M.coral : c.tie, 100, 45, 6.500) + ring(k); } },
  { name: 'long', shape: 'heart', woman: 1, outfit: 'gold', back: (k, c) => P('M30 70H170V180H30Z', c.hair[4]), mid: (k, c) => curls(k, c.hair, [[45, 188, 12], [155, 188, 12], [23, 182, 13], [177, 182, 13], [43, 166, 13], [157, 166, 13], [23, 158, 14], [177, 158, 14], [41, 142, 14], [159, 142, 14], [24, 133, 14], [176, 133, 14]]),
    front: (k, c) => { const h = c.hair; return P('M30 112C20 44 48 7 100 7C152 7 180 44 170 112C166 80 148 56 100 41C52 56 34 80 30 112Z', k.lin(44, 10, 164, 90, [0, h[1]], [0.45, h[2]], [1, h[3]])) + S('M100 9V40', h[4], 3, op(0.6)) + S('M90 18C66 24 48 42 42 66M112 17C136 24 152 42 158 64', h[0], 2.8, op(0.42)) + curls(k, h, [[31, 110, 14], [169, 110, 14], [32, 88, 12], [168, 88, 12]]) + goldBand(k, 'M37 56C62 22 138 22 163 56', 8.5) + gem(k, c.tie === M.gold ? M.turq : c.tie, 100, 30.500, 5.500); } },
  { name: 'horns', shape: 'wedge', hat: 1, front: (k, c) => { const g = M.gold, h = 'M54 40C24 42 6 24 14 0C24 16 40 22 58 22Z'; return brim(k, c.m) + P(h, k.lin(10, 4, 56, 40, [0, '#fff'], [0.5, M.alab[1]], [1, M.alab[3]])) + P(mir(h), k.lin(146, 40, 190, 4, [0, M.alab[3]], [1, M.alab[1]]))
    + P('M41 58L48 20C74 8 126 8 152 20L159 58C130 47 70 47 41 58Z', k.lin(44, 14, 156, 58, [0, g[1]], [0.22, g[0]], [0.45, g[2]], [1, g[3]])) + P('M41 58L43 47C72 36 128 36 157 47L159 58C130 47 70 47 41 58Z', g[3], op(0.75)) + S('M47 25C74 14 126 14 153 25', g[0], 2.6, op(0.9)) + gem(k, M.lapis, 100, 26, 7.500) + gem(k, M.coral, 72, 29, 5) + gem(k, M.coral, 128, 29, 5); } },
  { name: 'leaves', shape: 'heart', woman: 1, outfit: 'gold', back: (k, c) => P('M100 5C156 5 182 42 178 98C178 130 176 150 170 164C150 172 50 172 30 164C24 150 22 130 22 98C18 42 44 5 100 5Z', k.lin(20, 20, 180, 160, [0, c.hair[2]], [1, c.hair[4]])),
    front: (k, c) => { const h = c.hair, leaf = (x, y, a, s) => G(`translate(${x} ${y}) rotate(${a}) scale(${s})`, P('M0 0C9 7 9 19 0 28C-9 19 -9 7 0 0Z', k.lin(-6, 2, 7, 26, [0, M.gold[0]], [0.4, M.gold[1]], [1, M.gold[2]]), `stroke="${M.gold[3]}" stroke-width="1.300"`) + S('M0 5V23', M.gold[3], 1.500)); return P('M32 150C18 60 40 8 100 8C160 8 182 60 168 150C160 146 158 134 159 116C162 84 156 62 146 56H54C44 62 38 84 41 116C42 134 40 146 32 150Z', k.lin(44, 10, 164, 110, [0, h[1]], [0.45, h[2]], [1, h[3]])) + S('M40 52C46 30 66 17 92 15', h[0], 3, op(0.45)) + [[52, 38, 14, 0.86], [148, 38, -14, 0.86], [68, 33, 8, 0.94], [132, 33, -8, 0.94], [84, 30, 3, 1], [116, 30, -3, 1], [100, 29, 0, 1.05]].map(v => leaf(...v)).join('') + goldBand(k, 'M34 50C58 22 142 22 166 50', 8) + ring(k); } },
  { name: 'tea', shape: 'low', hat: 1, front: k => { const g = 'M85 1H115C113 11 107 14 108 20C112 26 111 32 105 34H95C89 32 88 26 92 20C93 14 87 11 85 1Z', t = 'M87 9H113C111 14 107 16 108 21C111 26 110 31 105 32H95C90 31 89 26 92 21C93 16 89 14 87 9Z'; return E(102, 40, 26, 4, INK, op(0.22)) + E(100, 36.5, 29, 5, k.lin(72, 32, 128, 41, [0, '#fff'], [0.6, M.alab[1]], [1, M.alab[3]]), `stroke="${M.gold[2]}" stroke-width="1.800"`) + P(g, '#fff', op(0.55)) + P(t, k.lin(88, 8, 112, 32, [0, '#FF9B3D'], [0.5, '#C9471A'], [1, '#7E1E12'])) + S('M85 1.500H115', M.gold[1], 2.6) + S('M90 6C91 13 95 15 95 20C94 25 93 28 95 31', '#fff', 2.2, op(0.85)); } },
];
/** The net of a shmagh: big, clean, two directions. */
const net = (k, c) => k.pat(`net${c.weave}`, 15, 15, 'rotate(45)', S('M0 0H15M0 0V15', c.weave, 3.2, op(0.92)) + `<rect x="5.500" y="5.500" width="4.500" height="4.500" fill="${c.weave}" opacity=".9"/>`);

// ---------- the suit ----------
const suit = (k, c, kind = 'tie') => {
  const s = c.suit, t = c.tie, m = c.m, w = M.alab, lapel = 'M67 160L93 200H54L33 181L45 176L40 168Z';
  let v = '';
  const neck = d => P(d, k.lin(84, 150, 118, 180, [0, m[2]], [1, m[3]]));
  if (kind === 'tie') v = P('M70 156H130L136 172L112 200H88L64 172Z', w[2]) + neck('M78 146V160C84 174 116 174 122 160V146Z') + P('M75 153L100 178L85 194L63 165Z', k.lin(66, 154, 96, 190, [0, '#fff'], [1, w[1]])) + P('M125 153L100 178L115 194L137 165Z', k.lin(104, 160, 136, 190, [0, w[1]], [1, w[3]])) + P('M95 186H105L113 200H87Z', k.lin(88, 186, 112, 200, [0, t[2]], [1, t[3]])) + P('M90 175H110L106 189H94Z', k.lin(90, 174, 110, 190, [0, t[1]], [0.5, t[2]], [1, t[3]]));
  if (kind === 'dish') v = P('M66 156H134L128 200H72Z', k.lin(70, 156, 130, 200, [0, '#fff'], [0.6, w[1]], [1, w[2]])) + neck('M78 146V158C84 170 116 170 122 158V146Z') + S('M77 157C84 172 116 172 123 157', w[1], 7) + S('M100 170V200', w[3], 2) + O(100, 181, 2.4, w[3]) + O(100, 193, 2.4, w[3]);
  if (kind === 'gold') v = neck('M76 146L70 164L100 200L130 164L124 146Z') + S('M75 157C82 180 118 180 125 157', M.gold[4], 10.5, op(0.5)) + S('M75 157C82 180 118 180 125 157', k.lin(74, 156, 126, 178, [0, M.gold[1]], [0.3, M.gold[0]], [0.55, M.gold[2]], [1, M.gold[3]]), 8) + [[80, 173], [90, 181], [100, 184], [110, 181], [120, 173]].map(([x, y]) => gem(k, t === M.gold ? M.coral : t, x, y, 4.6)).join('');
  if (kind === 'scarf') v = P('M60 156H140L124 200H76Z', k.lin(64, 156, 136, 200, [0, c.cloth[1]], [0.5, c.cloth[2]], [1, c.cloth[3]])) + S('M84 180L98 200M112 178L100 200', c.cloth[4], 2.4, op(0.5));
  return P(BODY, k.lin(20, 160, 184, 200, [0, s[1]], [0.45, s[2]], [1, s[3]])) + v
    + P(lapel, k.lin(40, 160, 88, 200, [0, mix(s[1], s[0], 0.18)], [1, s[2]])) + P(mir(lapel), k.lin(112, 200, 164, 164, [0, s[3]], [1, s[2]])) + S('M67 160L93 200M133 160L107 200', s[4], 1.8, op(0.6))
    + S('M160 168C182 174 194 184 196 199', k.lin(156, 168, 196, 190, [0, NEON, 0], [0.5, NEON, 0.9], [1, NEON, 0.9]), 2.6);
};

// ---------- marks: what the others threw ----------
const chip = (x, y, s, a = 0) => G(`translate(${x} ${y}) rotate(${a}) scale(${s})`, P('M-8 -5L1 -9L9 -4L8 5L1 9L-7 6Z', CLAY) + P('M-8 -5L1 -9L9 -4L6 -2L0 -5L-6 -2L-7 6Z', '#B9835A') );
const blade = (k, len = 34) => P(`M-7 0L-6 -${len}H7V-6Z`, k.lin(-7, 0, 8, 0, [0, M.steel[0]], [0.45, M.steel[1]], [0.5, M.steel[3]], [1, M.steel[2]])) + P(`M-9 -${len}H9V-${len + 6}H-9Z`, k.lin(-9, 0, 9, 0, [0, M.gold[1]], [1, M.gold[3]])) + P(`M-7.500 -${len + 6}C-9 -${len + 20} -9 -${len + 32} -6 -${len + 42}C-3 -${len + 46} 5 -${len + 46} 7 -${len + 42}C9 -${len + 32} 9 -${len + 20} 7.500 -${len + 6}Z`, k.lin(-8, 0, 8, 0, [0, '#4B1D26'], [0.35, '#A83A44'], [1, '#4B101C'])) + [15, 26, 37].map(y => O(0, -(len + y), 2.3, M.gold[1])).join('');
const SOLE = 'M-13 -40C-4 -48 12 -46 16 -34C19 -22 12 -10 12 4C12 18 16 24 13 34C9 45 -9 45 -13 33C-16 22 -11 12 -13 -2C-15 -16 -21 -30 -13 -40Z';
const MARKS = {
  slipper: (k, c) => { const m = c.m; return G('translate(66 117) rotate(26) scale(.86)', P(SOLE, m[4], `${op(0.6)} transform="translate(-1.500 -1.500)"`) + P(SOLE, m[3], op(0.8)) + S(SOLE, m[0], 2.4, `${op(0.55)} transform="translate(1.200 1.400)"`) + S('M-12 -28L-4 -33L4 -27L12 -32M-13 -17L-5 -22L3 -16L11 -21M-10 14L-3 9L4 15L11 10M-10 25L-3 20L4 26L11 21', m[4], 4, op(0.85)) + S('M0 -34C-3 -20 -10 -10 -12 0M0 -34C5 -20 10 -8 12 2', m[4], 4.4, op(0.3))); },
  soot: (k, c) => { const z = 'M121 9L109 31L127 49L114 72L136 92L124 113L147 133'; return S(z, c.m[0], 5.5, `${op(0.65)} transform="translate(1.800 1.500)"`) + S(z, INK, 4.4) + S('M127 49L141 43M136 92L151 88M124 113L113 121', INK, 2.8) + chip(148, 137, 0.62, 20) + G('translate(131 103) rotate(-32)', `<rect x="-22" y="-7.500" width="44" height="15" rx="7.500" fill="${k.lin(-20, -7, 20, 8, [0, '#FFF1DC'], [1, '#EDC79B'])}" stroke="#A8703F" stroke-width="1.200"/><rect x="-7.500" y="-7.500" width="15" height="15" fill="#FFF8EC"/>` + [[-14, -2.5], [-14, 2.5], [14, -2.5], [14, 2.5]].map(([x, y]) => O(x, y, 1.2, '#C08A55')).join('')); },
  shot: (k, c, h) => { const hole = (x, y, a, s = 1) => G(`translate(${x} ${y}) rotate(${a}) scale(${s})`, P('M-11 -4L-6 -10L3 -11L10 -6L11 3L5 10L-4 10L-10 5Z', CLAY) + P('M-11 -4L-6 -10L3 -11L10 -6L7 -4L2 -7L-4 -6L-7 -2L-10 5Z', '#B9835A') + O(0, 0, 5.4, INK) + S('M-1.500 4.800A5 5 0 0 0 4.800 1.500', '#8FC2C1', 1.4)); if (h.cloth) return hole(70, 116, 10, 0.95) + hole(130, 118, 60, 0.9) + hole(100, 60, 130, 0.8) + S('M130 105C122 96 140 88 131 78', '#E8F6F4', 5, op(0.85)); if (h.shape === 'low') return hole(72, 55, 10) + hole(149, 72, 60, 0.9) + hole(122, 156, 130, 0.92) + S('M72 42C62 32 82 24 73 14', '#E8F6F4', 5, op(0.85)); return hole(h.hat ? 74 : 72, h.hat ? 25 : 41, 10) + hole(147, 66, 60, 0.9) + hole(122, 156, 130, 0.92) + S(`M${h.hat ? 74 : 72} ${h.hat ? 12 : 28}C${h.hat ? 64 : 60} ${h.hat ? 2 : 18} 84 ${h.hat ? -6 : 8} 74 ${h.hat ? -16 : -4}`, '#E8F6F4', 5, op(0.85)); },
  splat: (k, c, h) => G(h.cloth ? 'translate(40 72) scale(.7)' : '', P('M58 20C68 8 84 16 92 12C104 8 112 20 108 30C118 36 110 48 102 48C102 58 104 72 98 74C91 76 92 62 89 56C84 58 80 54 77 54C76 66 80 92 71 93C62 94 67 70 63 58C54 60 44 52 50 42C38 40 42 22 58 20Z', k.lin(50, 14, 100, 80, [0, '#FF7A66'], [0.4, '#E63E3C'], [1, '#A81F30'])) + P('M62 27C70 20 88 22 95 26C102 34 92 44 80 44C66 44 54 38 62 27Z', '#FF9A83', op(0.55)) + [[70, 31, -20], [81, 36, 30], [91, 30, 70]].map(([x, y, a]) => E(x, y, 4, 2.4, '#FFE7A8', `transform="rotate(${a} ${x} ${y})"`)).join('') + S('M56 28C58 24 62 22 66 21', '#fff', 3, op(0.8)) + O(38, 60, 4.500, '#E63E3C') + O(118, 58, 3.4, '#E63E3C')),
  knife: (k, c, h) => { const [x, y, a] = h.cloth ? [132, 116, 66] : h.shape === 'low' ? [128, 49, 44] : [126, 33, 40]; return chip(x - 1, y + 1, 1.05, 15) + E(x, y, 8, 3.4, INK, `transform="rotate(${a} ${x} ${y})"`) + G(`translate(${x} ${y}) rotate(${a})`, blade(k, 24)); },
};
const ORDER = ['slipper', 'soot', 'shot', 'splat', 'knife'];

// ---------- a person ----------
const who = i => { const t = TEAM[i], c = Object.fromEntries(Object.entries(t).map(([a, b]) => [a, M[b]])); const pale = t.m === 'basalt' || t.m === 'lapis'; c.rim = t.m === 'lapis' ? '#081330' : INK; c.tint = c.tie; c.weave = t.m === 'coral' ? '#17444A' : t.tie === 'turq' ? '#1F7C76' : '#C23340'; c.lip = ['coral', 'rose', 'amber'].includes(t.m) ? M.wine : M.coral; c.glow = t.m === 'turq' ? '#E4FFFB' : NEON; c.pale = pale; return c; };
/** Dead: the glaze has gone out. */
const fade = c => Object.fromEntries(Object.entries(c).map(([a, v]) => [a, Array.isArray(v) ? v.map((x, i) => mix(x, M.stone[i], a === 'm' ? 0.86 : 0.55)) : v]));

/** Head without the suit, 200×200. */
const head = (k, c, e, mo, h, mood, marks) => {
  const d = SKULL[h.shape], m = c.m;
  const ear = 'M46 76C32 67 24 81 28 97C31 109 39 117 47 110Z';
  const ears = h.cloth ? '' : P(ear, k.lin(26, 74, 46, 112, [0, m[1]], [1, m[2]])) + P(mir(ear), k.lin(154, 74, 174, 112, [0, m[2]], [1, m[3]])) + S('M41 84C34 82 33 91 38 100M159 84C166 82 167 91 162 100', m[3], 3.4);
  const skull = P(d, k.lin(52, 14, 146, 164, [0, m[1]], [0.5, m[2]], [1, m[3]])) + `<g ${k.clip(d)}>`
    + E(66, 52, 46, 44, k.rad(66, 52, 46, [0, m[0], 0.62], [1, m[0], 0])) // the light lies on the forehead
    + P('M122 0C132 34 150 70 146 100C143 122 134 142 122 170H200V0Z', k.lin(120, 60, 168, 110, [0, m[3], 0.1], [1, m[4], 0.42])) // the far plane
    + P('M40 84C46 64 82 62 97 74L98 98C86 114 56 114 42 100Z', m[3], op(0.24)) + P('M160 84C154 64 118 62 103 74L102 98C114 114 144 114 158 100Z', m[4], op(0.22)) // sockets
    + E(98, 157, 20, 7, m[1], op(0.35))
    + S(d, k.lin(128, 60, 166, 80, [0, c.glow, 0], [0.75, c.glow, 0.95]), 6)
    + S('M55 74C54 54 61 38 75 28', '#fff', 5.5, op(h.hat || h.cloth ? 0 : 0.75)) + O(84, 22.5, 3, '#fff', op(h.hat || h.cloth ? 0 : 0.75)) + '</g>';
  let q = mo; if (h.woman && MOUTHS[q].hairy !== undefined) q = MOUTHS[q].hairy; if (h.woman && MOUTHS[q].hairy !== undefined) q = 5;
  const has = new Set(marks), onFace = ORDER.filter(x => has.has(x) && (x === 'slipper' || x === 'soot')).map(x => MARKS[x](k, c, h)).join(''), onTop = ORDER.filter(x => has.has(x) && !(x === 'slipper' || x === 'soot')).map(x => MARKS[x](k, c, h)).join('');
  return ears + skull + eyes(k, c, e, mood) + mouth(k, c, q, mood) + onFace + (h.front ? h.front(k, c) : '') + onTop;
};
const digits = code => { const v = [...String(code).padStart(4, '0')].map(x => parseInt(x, 36) || 0); return [TEAM, EYES, MOUTHS, HEADS].map((l, i) => v[i] % l.length); };

export const info = { id: 'sumer', name: 'سومر', title: 'Alexandria 900', text: 'Alexandria 500/700', colors: { ink: INK, neon: NEON, paper: '#F1FBF9', turquoise: '#52ABA0', deep: '#143B3B', coral: '#F4604F', gold: '#F2B136', shell: SHELL } };
export const PARTS = [TEAM.length, EYES.length, MOUTHS.length, HEADS.length];

export function face(code, { mood = 'calm', marks = [] } = {}) {
  const [a, b, d, e] = digits(code), k = kit(), h = HEADS[e];
  let c = who(a); if (mood === 'dead') c = { ...fade(c), rim: '#2B3D3E' };
  const top = head(k, c, b, d, h, mood, marks);
  const body = (h.back ? h.back(k, c) : '') + suit(k, c, h.outfit) + (h.mid ? h.mid(k, c) : '');
  const shadow = P('M66 160C80 176 120 176 134 160L128 150H72Z', c.m[4], op(0.32));
  const inner = mood === 'dead' ? body + G(h.cloth || h.back || h.mid ? 'translate(0 3)' : 'translate(-2 5) rotate(-11 100 160)', top) : body + shadow + top;
  return `<svg class="su-face" viewBox="0 0 200 200" role="img" aria-hidden="true">${k.defs()}${inner}</svg>`;
}
export const _ = { kit, M, P, S, O, E, G, op, mir, sym, mix, curl, curls, gem, eye, brow, nose, shades, pilot, lips, tash, pencil, head, who, suit, HEADS, EYES, MOUTHS, MARKS, blade, SOLE, chip, goldBand, NEON, INK, SHELL, CLAY };

// ---------- things to throw: 100×100, big simple volumes, readable at 44 px ----------
const ITEMS = {
  slipper: k => G('translate(50 51) rotate(34) scale(1.02)', G('translate(3 4)', P(SOLE, INK, op(0.9))) + P(SOLE, k.lin(-16, -40, 16, 40, [0, M.gold[1]], [0.5, M.gold[2]], [1, M.gold[3]]), `stroke="${INK}" stroke-width="3"`) + E(1, 27, 8, 7, M.gold[3], op(0.4)) + S('M1 -30C-4 -14 -13 -6 -16 6M1 -30C6 -14 13 -6 15 6', INK, 13) + S('M1 -30C-4 -14 -13 -6 -16 6M1 -30C6 -14 13 -6 15 6', k.lin(-16, -30, 16, 6, [0, M.turq[1]], [0.5, M.turq[2]], [1, M.turq[3]]), 8) + S('M-2 -24C-5 -14 -11 -8 -13 0', M.turq[0], 2.4, op(0.85)) + O(1, -31, 4.6, M.coral[2])),
  knife: k => G('translate(50 50) rotate(45)', P('M-9 8L-9 -30C-8 -42 -2 -49 4 -52C9 -40 10 -24 9 8Z', k.lin(-9, 0, 9, 0, [0, '#fff'], [0.45, M.steel[1]], [0.52, M.steel[2]], [1, M.steel[3]]), `stroke="${INK}" stroke-width="3.500" stroke-linejoin="round"`) + S('M-4 -26V0', '#fff', 2.6, op(0.9)) + P('M-15 6H15V14H-15Z', k.lin(-15, 6, 15, 14, [0, M.gold[0]], [0.4, M.gold[2]], [1, M.gold[3]]), `stroke="${INK}" stroke-width="3" stroke-linejoin="round"`) + P('M-9 14C-11 26 -11 38 -8 47C-4 52 5 52 8 47C11 38 11 26 9 14Z', k.lin(-10, 14, 10, 50, [0, M.coral[1]], [0.45, M.coral[2]], [1, M.coral[4]]), `stroke="${INK}" stroke-width="3.500" stroke-linejoin="round"`) + [23, 33, 43].map(y => O(0, y, 2.8, M.gold[1])).join('')),
  gun: k => G('translate(0 3) rotate(-8 50 50)', P('M50 46L78 46C82 60 86 74 88 86C82 92 66 92 62 87C60 76 57 66 52 60Z', k.lin(54, 48, 88, 90, [0, M.coral[1]], [0.45, M.coral[2]], [1, M.coral[4]]), `stroke="${INK}" stroke-width="3.500" stroke-linejoin="round"`) + S('M36 50C35 68 50 71 58 66', INK, 9) + S('M36 50C35 68 50 71 58 66', M.gold[2], 3.6) + S('M49 51C50 56 49 60 46 62', M.gold[1], 3.6) + P('M6 24H82C88 24 92 28 92 34V48H34V44H10C6 44 5 42 5 40V27C5 25 5 24 6 24Z', k.lin(40, 24, 46, 50, [0, M.turq[1]], [0.45, M.turq[2]], [1, M.turq[4]]), `stroke="${INK}" stroke-width="3.500" stroke-linejoin="round"`) + S('M12 30H70', '#fff', 3, op(0.75)) + S('M72 31V42M78 31V42M84 32V42', INK, 3, op(0.7)) + P('M10 24V18H17V24Z', INK) + O(9, 34, 3.4, INK) + O(75, 72, 4.5, M.gold[1], `stroke="${M.gold[3]}" stroke-width="1.500"`)),
  grenade: k => P('M50 28C74 28 88 44 87 63C86 84 70 96 50 96C30 96 14 84 13 63C12 44 26 28 50 28Z', k.rad(36, 46, 62, [0, M.coral[1]], [0.45, M.coral[2]], [1, M.coral[4]]), `stroke="${INK}" stroke-width="3.500"`) + S('M35 32C25 50 25 76 36 93M65 32C75 50 75 76 64 93M50 29V95M15 58C34 66 66 66 85 58', M.coral[4], 2.8, op(0.5)) + S('M22 56C23 46 28 40 35 37', '#fff', 4.5, op(0.85)) + P('M37 31L32 11L42 18L50 7L58 18L68 11L63 31C56 35 44 35 37 31Z', k.lin(34, 10, 66, 34, [0, M.gold[0]], [0.4, M.gold[2]], [1, M.gold[3]]), `stroke="${INK}" stroke-width="3.500" stroke-linejoin="round"`) + S('M63 20C80 16 90 28 91 46', INK, 9) + S('M63 20C80 16 90 28 91 46', M.steel[1], 4.4) + O(24, 20, 9, 'none', `stroke="${INK}" stroke-width="7.500"`) + O(24, 20, 9, 'none', `stroke="${M.turq[1]}" stroke-width="3.600"`),
  tomato: k => P('M50 24C76 18 92 36 91 57C90 80 72 93 50 93C28 93 10 80 9 57C8 36 24 18 50 24Z', k.rad(34, 44, 66, [0, '#FF9A83'], [0.4, '#E63E3C'], [1, '#8E1626']), `stroke="${INK}" stroke-width="3.500"`) + S('M20 50C22 40 28 35 35 33', '#fff', 4.5, op(0.85)) + P('M50 26L32 19L42 31L36 42L50 33L64 42L58 31L68 19Z', k.lin(34, 18, 66, 42, [0, M.mala[1]], [1, M.mala[3]]), `stroke="${INK}" stroke-width="3" stroke-linejoin="round"`) + S('M50 27L53 12', INK, 6),
  rose: k => S('M50 50C52 68 50 82 46 95', INK, 9) + S('M50 50C52 68 50 82 46 95', M.mala[2], 4.5) + P('M50 76C60 62 76 62 82 68C76 82 60 84 50 76Z', k.lin(52, 64, 80, 82, [0, M.mala[1]], [1, M.mala[3]]), `stroke="${INK}" stroke-width="3" stroke-linejoin="round"`) + P('M50 6C64 4 78 14 78 32C78 48 66 58 50 58C34 58 22 48 22 32C22 14 36 4 50 6Z', k.rad(40, 20, 46, [0, M.coral[1]], [0.5, M.coral[2]], [1, M.coral[4]]), `stroke="${INK}" stroke-width="3.500"`) + S('M50 32C46 28 52 22 57 27C62 34 52 42 43 37C33 29 44 13 60 18C74 25 68 48 50 49C40 49 32 44 29 36', M.coral[4], 3.4, op(0.75)),
};
export function item(kind) {
  const k = kit(), inner = (ITEMS[kind] || ITEMS.slipper)(k);
  return `<svg class="su-item" viewBox="0 0 100 100" aria-hidden="true">${k.defs()}${inner}</svg>`;
}

// ---------- the wordmark: raised glazed letters, the two dots of the ي are inlaid eyes ----------
const WORD = {"a": "M70 0V-901H263V-225H426Q463 -225 483 -232Q503 -240 511 -258Q519 -277 519 -309V-537H712V-309Q712 -277 720 -258Q728 -240 748 -232Q768 -225 805 -225H936Q934 -245 934 -266Q934 -355 975 -420Q1016 -485 1086 -521Q1155 -557 1238 -557Q1301 -557 1360 -539Q1419 -521 1465 -501V0H805Q717 0 653 -38Q632 -50 615 -65Q598 -50 578 -38Q514 -1 426 0ZM1585 0V-901H1778V-225H1883Q1921 -225 1948 -234Q1976 -243 2001 -266Q2026 -290 2056 -331Q2083 -366 2114 -402Q2145 -439 2184 -470Q2222 -501 2270 -520Q2317 -539 2377 -539Q2436 -539 2483 -515Q2530 -491 2564 -447Q2597 -403 2615 -342Q2633 -281 2633 -206Q2633 -146 2619 -82Q2605 -17 2582 37Q2476 43 2398 36Q2320 28 2262 8Q2203 -12 2158 -43Q2132 -60 2109 -81Q2061 -40 2008 -20Q1954 0 1883 0ZM1239 -660Q1193 -660 1164 -688Q1135 -717 1135 -763Q1135 -809 1164 -838Q1193 -867 1239 -867Q1285 -867 1314 -838Q1343 -809 1343 -763Q1343 -717 1314 -688Q1285 -660 1239 -660ZM2439 -184Q2440 -195 2440 -206Q2440 -264 2422 -291Q2404 -318 2374 -318Q2352 -318 2325 -304Q2298 -289 2269 -262Q2249 -243 2229 -218Q2251 -205 2278 -198Q2329 -184 2401 -184Q2419 -183 2439 -184ZM1109 -225H1272V-343Q1246 -347 1222 -347Q1182 -347 1155 -336Q1128 -325 1114 -306Q1100 -288 1100 -265Q1100 -247 1109 -225Z", "b": "M335 -49Q278 -49 225 -64Q172 -80 130 -112Q88 -143 64 -190Q40 -238 40 -301Q40 -373 72 -428Q105 -483 162 -520Q220 -556 298 -574Q368 -591 449 -593V-626H642V-309Q642 -277 650 -258Q658 -240 678 -232Q698 -225 735 -225H823Q860 -225 880 -232Q900 -240 908 -258Q916 -277 916 -309V-901H1109V-309Q1109 -277 1117 -258Q1125 -240 1145 -232Q1165 -225 1202 -225H1671V-271Q1671 -299 1652 -322Q1633 -344 1596 -357Q1559 -370 1505 -370Q1468 -370 1428 -362Q1389 -354 1360 -342L1275 -531Q1327 -563 1386 -579Q1445 -595 1505 -595Q1574 -595 1638 -574Q1702 -554 1753 -513Q1804 -472 1834 -412Q1864 -351 1864 -271V-225H1979Q2017 -225 2044 -234Q2072 -243 2097 -266Q2122 -290 2152 -331Q2179 -366 2210 -402Q2241 -439 2280 -470Q2318 -501 2366 -520Q2413 -539 2473 -539Q2532 -539 2579 -515Q2626 -491 2660 -447Q2693 -403 2711 -342Q2720 -312 2724 -279Q2728 -261 2735 -250Q2744 -236 2764 -230Q2783 -225 2815 -225H2999V-901H3192V0H2815Q2751 0 2700 -22Q2690 9 2678 37Q2572 43 2494 36Q2416 28 2358 8Q2299 -12 2254 -43Q2228 -60 2205 -81Q2157 -40 2104 -20Q2050 0 1979 0H1202Q1114 0 1050 -38Q1029 -50 1012 -65Q995 -50 975 -38Q911 -1 823 0H735Q647 0 583 -38Q547 -58 521 -89Q486 -73 448 -64Q391 -49 335 -49ZM3312 0V-901H3505V0ZM451 -263Q449 -285 449 -309V-408Q400 -407 362 -400Q319 -393 290 -378Q261 -364 247 -344Q233 -324 233 -300Q233 -280 243 -265Q253 -250 276 -242Q298 -234 333 -234Q368 -234 398 -242Q425 -250 451 -263ZM232 -706Q196 -706 174 -728Q151 -750 151 -785Q151 -821 174 -844Q196 -866 232 -866Q267 -866 290 -844Q312 -821 312 -785Q312 -750 290 -728Q267 -706 232 -706ZM414 -706Q378 -706 356 -728Q333 -750 333 -785Q333 -821 356 -844Q378 -866 414 -866Q449 -866 472 -844Q494 -821 494 -785Q494 -750 472 -728Q449 -706 414 -706ZM2535 -184Q2536 -195 2536 -206Q2536 -264 2518 -291Q2500 -318 2470 -318Q2448 -318 2421 -304Q2394 -289 2365 -262Q2345 -243 2325 -218Q2347 -205 2374 -198Q2425 -184 2497 -184Q2515 -183 2535 -184Z"};
export function logo() {
  const k = kit(), a = k.shape('a', `<path d="${WORD.a}" fill-rule="evenodd"/>`), b = k.shape('b', `<path d="${WORD.b}" fill-rule="evenodd"/>`);
  const A = 'translate(26 130) scale(.13)', B = 'translate(26 262) scale(.0965)', at = (id, t, dy, fill, more = '') => `<g transform="translate(0 ${dy}) ${t}" fill="${fill}" ${more}><use href="#${id}"/></g>`;
  const word = (id, t, deep, top, line) => [9, 7, 5, 3, 1].map(d => at(id, t, d, deep, `stroke="${deep}" stroke-width="26" stroke-linejoin="round"`)).join('') + at(id, t, 0, top) + at(id, t, 0, 'none', `stroke="${line}" stroke-width="13" stroke-linejoin="round" opacity=".7"`);
  const eyeAt = x => O(x, 157, 15.5, INK) + O(x, 155, 12.5, SHELL) + O(x + 1.5, 156, 7.2, INK) + O(x - 1, 153, 2.3, '#fff');
  return `<svg class="su-logo" viewBox="0 0 400 284" role="img" aria-label="مافيا المحلة">${k.defs()}<linearGradient id="${a}t" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#C9FFF6"/><stop offset=".4" stop-color="#5FD6CA"/><stop offset="1" stop-color="#1F7C76"/></linearGradient><linearGradient id="${b}t" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF3C4"/><stop offset=".4" stop-color="#F2B136"/><stop offset="1" stop-color="#B9721A"/></linearGradient>`
    + word(a, A, '#0F4A4B', `url(#${a}t)`, '#E4FFFB') + word(b, B, '#6E3E0D', `url(#${b}t)`, '#FFF8D8') + eyeAt(26 + 510 * 0.13 - 7) + eyeAt(26 + 691 * 0.13 + 7) + '</svg>';
}

// ---------- the big picture on a card: the same people, larger, with a glazed arch behind ----------
const ROLES = { citizen: ['0042', 'turq', 'calm'], mafia: ['1172', 'coral', 'smug'], boss: ['316b', 'coral', 'smug'], doctor: ['2658', 'turq', 'calm'], detective: ['8312', 'gold', 'calm'] };
export function role(id) {
  const [code, tone, mood] = ROLES[id] || ROLES.citizen, k = kit(), m = M[tone];
  const arch = 'M30 340V150C30 76 84 26 150 26C216 26 270 76 270 150V340Z';
  const inner = face(code, { mood }).replace('<svg class="su-face"', '<svg x="0" y="40" width="300" height="300"');
  return `<svg class="su-role" viewBox="0 0 300 340" aria-hidden="true">${k.defs()}<linearGradient id="${k.shape('z', '')}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${m[1]}"/><stop offset=".5" stop-color="${m[2]}"/><stop offset="1" stop-color="${m[4]}"/></linearGradient>${P(arch, `url(#${k.shape('z', '')}r)`)}${S('M42 340V150C42 84 90 38 150 38C210 38 258 84 258 150V340', M.gold[1], 3, op(0.8))}${inner}</svg>`;
}
