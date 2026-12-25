// «سبعينات»: airbrush in plain SVG. One rule makes the whole look:
//   every inner form is a path with ONE razor-sharp edge, and its colour fades out on the other side (fade), or a soft round spray (spray).
// Warm sun from the upper right, turquoise bounce light on the lower left. No outlines, no filters, no textures.
import { team } from '../shared/roles.js';
import { glyph } from './icons.js';

export const PARTS = [10, 11, 11, 13];

// ───────────────────────── palettes
const T = ['#0B2224', '#143B3B', '#275B57', '#32736D', '#418F86', '#52ABA0', '#65BDB5', '#75CCC3', '#7ED6CD', '#8CE8DF', '#97EBE4', '#C9F6F1', '#F1FBF9'];
const INK = T[0], PAPER = T[12], NEON = '#5CF5DF';
const GOLD = ['#FFF3C4', '#FFC95E', '#D98A22', '#8A4A14'];

const SKIN = [
  { hi: '#FFE3BC', lt: '#F6BC86', md: '#E0935C', dk: '#AD5D3B', dp: '#6E2F26' },
  { hi: '#FFD3A2', lt: '#EBA66B', md: '#CB7A47', dk: '#944B2E', dp: '#58241C' },
  { hi: '#F2B985', lt: '#D08A55', md: '#AA6138', dk: '#773A24', dp: '#451C16' },
];
const HAIR = {
  black: { dk: '#150D12', md: '#2B1A20', hi: '#94675B' },
  brown: { dk: '#2B130F', md: '#5A2C1D', hi: '#D08A55' },
  henna: { dk: '#4A160F', md: '#94361A', hi: '#FFA25C' },
  silver: { dk: '#4C6D6E', md: '#93B1AE', hi: '#F6FFFD' },
};
// colour = wardrobe: arch behind [light, rich], jacket [light, middle, dark], shirt [light, dark], hat [light, middle, dark], cut of the clothes
const OUTFIT = [
  { arch: ['#DDFAF6', '#8CE8DF'], coat: ['#7ED6CD', '#41998F', '#1F4F4C'], shirt: ['#FFFFFF', '#BFE4DF'], hat: ['#7ED6CD', '#3C8E86', '#173F3E'], band: '#FF6B57', cut: 'open' },
  { arch: ['#FFD9CB', '#FF8F78'], coat: ['#FF8069', '#DB3F3D', '#7E1A2A'], shirt: ['#B9F3EC', '#418F86'], hat: ['#F46A58', '#B92F36', '#5F1323'], band: '#FFD98A', cut: 'turtle' },
  { arch: ['#FFF3D2', '#FFC75F'], coat: ['#3E8D86', '#20605C', '#0F3435'], shirt: ['#FFF4D8', '#EDB458'], hat: ['#F7A94A', '#C96A1F', '#6D2D12'], band: '#143B3B', cut: 'open' },
  { arch: ['#4FA79D', '#275B57'], coat: ['#FFFFFF', '#D3E8E4', '#7FA9A4'], shirt: ['#FF9A7F', '#C2333A'], hat: ['#FFFFFF', '#D3E8E4', '#7FA9A4'], band: '#FF6B57', cut: 'open' },
  { arch: ['#EBD6F0', '#B98BC4'], coat: ['#9A5AA6', '#66306F', '#35143F'], shirt: ['#FFE3A6', '#F0A23A'], hat: ['#8E4F9A', '#5A2A63', '#2E1138'], band: '#FFBE4D', cut: 'open' },
  { arch: ['#F1F6C4', '#BFD25F'], coat: ['#9DB53C', '#637B25', '#33430F'], shirt: ['#FFB27A', '#D8602A'], hat: ['#A9BF48', '#68802A', '#374711'], band: '#FF7A45', cut: 'turtle' },
  { arch: ['#DDF0FD', '#8FC6F0'], coat: ['#62A3DC', '#2D6BA6', '#153A60'], shirt: ['#FFFFFF', '#BAD8EE'], hat: ['#5A9AD2', '#28619A', '#143757'], band: '#F1FBF9', cut: 'bow' },
  { arch: ['#FFE2E8', '#F79DB2'], coat: ['#F0728F', '#BE3C62', '#701B3B'], shirt: ['#7ED6CD', '#275B57'], hat: ['#E96A8A', '#B23658', '#661734'], band: '#143B3B', cut: 'open' },
  { arch: ['#FFF9EE', '#F1DDB9'], coat: ['#3B6D6A', '#173F40', '#081B1D'], shirt: ['#FFFFFF', '#C6DEDA'], hat: ['#2F5F5D', '#143B3B', '#081B1D'], band: '#FF6B57', cut: 'tie' },
  { arch: ['#1F5552', '#0B2224'], coat: ['#A6F2EA', '#5BB9AF', '#256460'], shirt: ['#2A5C5A', '#0B2224'], hat: ['#A6F2EA', '#5BB9AF', '#256460'], band: '#0B2224', cut: 'open' },
];

// ───────────────────────── the airbrush
let N = 0;
class Kit {
  constructor() { this.key = `sv${(N++).toString(36)}_`; this.n = 0; this.defs = ''; this.memo = new Map(); }
  def(make) { const probe = make('@'); let u = this.memo.get(probe); if (!u) { const id = this.key + (this.n++).toString(36); this.defs += make(id); this.memo.set(probe, u = `url(#${id})`); } return u; }
  lin([a, b, c, d], s) { return this.def(id => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${a}" y1="${b}" x2="${c}" y2="${d}">${stops(s)}</linearGradient>`); }
  rad([x, y, rx, ry = rx, rot = 0], s) { return this.def(id => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(${x} ${y})${rot ? ` rotate(${rot})` : ''} scale(${rx} ${ry})">${stops(s)}</radialGradient>`); }
  clip(d) { return this.def(id => `<clipPath id="${id}"><path d="${d}"/></clipPath>`); }
  in(d, inner) { return `<g clip-path="${this.clip(d)}">${inner}</g>`; }
  p(d, fill, more = '') { return `<path d="${d}" fill="${fill}" ${more}/>`; }
  /** hard edge where the colour is full, gone at the other end of the axis */
  fade(d, c, axis, a = 1) { return this.p(d, this.lin(axis, EASE(c, a))); }
  spray(x, y, rx, ry, c, a = 1, rot = 0) { return `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" ${rot ? `transform="rotate(${rot} ${x} ${y})"` : ''} fill="${this.rad([x, y, rx, ry], EASE(c, a))}"/>`; }
  line(d, w, c, more = '') { return `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`; }
}
const EASE = (c, a) => `0 ${c} ${+a.toFixed(3)},.28 ${c} ${+(a * .8).toFixed(3)},.58 ${c} ${+(a * .36).toFixed(3)},.82 ${c} ${+(a * .1).toFixed(3)},1 ${c} 0`;
const stops = s => s.split(',').map(x => { const [o, c, a] = x.trim().split(' '); return `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`; }).join('');
const flip = s => `<g transform="matrix(-1 0 0 1 200 0)">${s}</g>`;
const at = (t, s) => `<g transform="${t}">${s}</g>`;
const f1 = v => +(+v).toFixed(1);

// ───────────────────────── the head
const JAW = {
  lantern: { t: 36, w: 45, k: 88, jw: 42, jy: 136, cw: 21, cy: 160 },
  long: { t: 34, w: 42, k: 86, jw: 35, jy: 136, cw: 14, cy: 165 },
  wide: { t: 38, w: 49, k: 92, jw: 49, jy: 134, cw: 27, cy: 159 },
  fine: { t: 36, w: 43, k: 88, jw: 34, jy: 133, cw: 10, cy: 159 },
  egg: { t: 26, w: 46, k: 84, jw: 45, jy: 136, cw: 25, cy: 160 },
  sharp: { t: 36, w: 44, k: 90, jw: 37, jy: 134, cw: 12, cy: 162 },
};
const NOSE = { big: [16, 119, 1], hook: [14, 122, 1.7], broad: [19, 117, .5], slim: [12, 118, .7], long: [14, 124, 1.2] };

const skull = ({ t, w, k, jw, jy, cw, cy }) => {
  const m = (jy - k) * .5, side = s => { const x = v => f1(100 + s * v); return { x }; }, R = side(1).x, L = side(-1).x;
  return `M100 ${t}C${R(w * .64)} ${t} ${R(w)} ${f1(t + (k - t) * .34)} ${R(w)} ${k}C${R(w)} ${f1(k + m)} ${R(jw + 2)} ${f1(jy - m * .5)} ${R(jw)} ${jy}C${R(jw - 2.5)} ${jy + 12} ${R(cw + 12)} ${cy} ${R(cw)} ${cy}`
    + `Q100 ${cy + 2.5} ${L(cw)} ${cy}C${L(cw + 12)} ${cy} ${L(jw - 2.5)} ${jy + 12} ${L(jw)} ${jy}C${L(jw + 2)} ${f1(jy - m * .5)} ${L(w)} ${f1(k + m)} ${L(w)} ${k}C${L(w)} ${f1(t + (k - t) * .34)} ${L(w * .64)} ${t} 100 ${t}Z`;
};

function skin(k, p) {
  const { S, J } = p, { w, jw, jy, cy } = J, l = 100 - w;
  const hollow = p.her ? .34 : .62;
  return k.p(p.head, k.rad([124, 78, 76, 98], `0 ${S.hi},.3 ${S.lt},.64 ${S.md},.95 ${S.dk},1 ${S.dk}`))
    + k.in(p.head,
      k.spray(122, 56, 26, 14, S.hi, .75)
      // cheekbones: sharp above, gone below
      + k.fade(`M${l - 4} 112C${l + 10} 116 ${l + 18} 124 ${100 - 24} 142C${100 - 30} 152 ${l + 6} 156 ${l - 4} 150Z`, S.dp, [l + 12, 116, l + 22, 152], hollow)
      + k.fade(`M${100 + w + 4} 108C${100 + w - 8} 114 ${100 + w - 16} 124 ${100 + 25} 142C${100 + 32} 152 ${100 + w} 154 ${100 + w + 4} 148Z`, S.dk, [100 + w - 12, 114, 100 + w - 20, 150], hollow * .8)
      + k.spray(127, 111, 15, 9, S.hi, .7, -24)
      // chin
      + k.spray(108, cy - 9, 15, 7, S.hi, .55)
      + k.fade(`M80 ${cy - 13}C90 ${cy - 9} 110 ${cy - 9} 120 ${cy - 13}C112 ${cy - 17} 88 ${cy - 17} 80 ${cy - 13}Z`, S.dp, [100, cy - 9, 100, cy - 18], .5)
      + (p.her ? '' : k.fade(`M100 ${cy - 8}C98 ${cy - 4} 98 ${cy} 99 ${cy + 3}L104 ${cy + 3}C101 ${cy} 101 ${cy - 4} 100 ${cy - 8}Z`, S.dp, [98, 0, 105, 0], .7))
      + k.p(p.head, k.lin([l, 0, l + 17, 0], `0 ${T[9]} .95,.18 ${T[8]} .6,.55 ${T[6]} .18,1 ${T[6]} 0`)));
}

function nose(k, p) {
  const { S } = p, [w, y, h] = p.N, x = 102 + 3 * h, L = 100 - w, R = 100 + w;
  return k.fade(`M95 80C${x - 2} 88 ${x + 4} ${y - 26} ${x + 3} ${y - 12}C${x + 3} ${y - 3} ${x} ${y + 5} 100 ${y + 8}C92 ${y + 8} ${L - 1} ${y + 7} ${L} ${y - 2}C${L + 3} ${y - 11} 87 ${y - 20} 88 78Z`, S.dk, [x + 4, 0, L - 7, 0], .95)
    + k.spray(x + 6, y - 18, 5, 19, S.hi, .95, -2)
    + k.fade(`M${R - 3} ${y - 9}C${R + 5} ${y - 6} ${R + 5} ${y + 4} ${R - 1} ${y + 6}C${R - 8} ${y + 7} ${R - 7} ${y - 5} ${R - 3} ${y - 9}Z`, S.dk, [R + 4, 0, R - 9, 0], .75)
    + k.spray(x + 3, y - 2, 6, 5.5, S.hi, 1)
    // the underside and what it throws on the lip
    + k.p(`M${L} ${y - 1}C${L} ${y + 6} ${L + 7} ${y + 5} 91 ${y + 5}C95 ${y + 9} 105 ${y + 9} 109 ${y + 5}C${R - 7} ${y + 5} ${R} ${y + 6} ${R} ${y - 1}C${R + 2} ${y + 8} ${R - 6} ${y + 10} 109 ${y + 9.5}C105 ${y + 13} 95 ${y + 13} 91 ${y + 9.5}C${L + 6} ${y + 10} ${L - 2} ${y + 8} ${L} ${y - 1}Z`, S.dp)
    + k.fade(`M${L + 2} ${y + 7}L107 ${y + 12}L95 ${y + 24}C86 ${y + 22} ${L - 3} ${y + 16} ${L + 2} ${y + 7}Z`, S.dp, [98, y + 7, 90, y + 24], .5);
}

const ear = (k, p, right) => {
  const S = p.S, d = 'M58 84C49 77 42 83 43 95C44 108 49 119 58 116Z';
  const s = k.p(d, right ? S.lt : S.dk) + k.fade('M56 88C49 85 46 90 47 97C48 105 51 111 56 111C52 104 51 95 56 88Z', S.dp, [47, 0, 59, 0], right ? .6 : .8);
  return right ? flip(s) : s + k.fade(d, T[8], [42, 0, 52, 0], .8);
};

// ───────────────────────── eyes
const Y = 95, W = 14;
/** open: how far the lid is up (13 wide … 0 half … −7 shut) */
function eye(k, p, x, { open = 2, look = [0, 0], r = 7, pupil = 3.4, lid, lash = 2.8, bag = .55, big = 1 } = {}) {
  const { S } = p, w = W * big, up = 13 * big, lo = 9 * big, s = x < 100 ? -1 : 1, v = open * big;
  const ball = `M${f1(x - w)} ${Y + 1}C${f1(x - w * .55)} ${f1(Y - up)} ${f1(x + w * .55)} ${f1(Y - up)} ${f1(x + w)} ${Y + 1}C${f1(x + w * .5)} ${f1(Y + lo)} ${f1(x - w * .5)} ${f1(Y + lo)} ${f1(x - w)} ${Y + 1}Z`;
  const edge = `M${f1(x - w - 1.5)} ${Y + 1.5}C${f1(x - w * .5)} ${f1(Y - v)} ${f1(x + w * .5)} ${f1(Y - v)} ${f1(x + w + 1.5)} ${Y + 1.5}`;
  const cover = `${edge}C${f1(x + w * .7)} ${f1(Y - 17 * big)} ${f1(x - w * .7)} ${f1(Y - 17 * big)} ${f1(x - w - 1.5)} ${Y + 1.5}Z`;
  const [l1, l2] = lid ?? [S.lt, S.dk], mid = Y - v * .75;
  return k.spray(x, Y - 2, w * 1.65, 16 * big, S.dp, .5)
    + k.fade(`M${x - w} ${Y + 7}C${x - w * .5} ${Y + 14} ${x + w * .5} ${Y + 14} ${x + w} ${Y + 7}C${x + w * .55} ${Y + 20} ${x - w * .55} ${Y + 20} ${x - w} ${Y + 7}Z`, S.dp, [x, Y + 17, x, Y + 6], bag)
    + (open > -5 ? k.p(ball, '#FFF8EC') + k.in(ball,
      `<circle cx="${x + look[0]}" cy="${Y + 1 + look[1]}" r="${r}" fill="${k.rad([x + look[0], Y + 3 + look[1], r], '0 #B4703A,.55 #6B3318,.9 #2C120C,1 #2C120C')}"/><circle cx="${x + look[0]}" cy="${Y + 1 + look[1]}" r="${pupil}" fill="#140709"/><circle cx="${x + look[0] + r * .36}" cy="${Y + 1 + look[1] - r * .1}" r="${f1(r * .22)}" fill="#fff"/>`
      + k.fade(`M${x - w} ${Y - 20}H${x + w}V${f1(mid + 6)}H${x - w}Z`, S.dp, [x, mid, x, mid + 6], .55)) : '')
    + (open < 12 ? k.p(cover, k.lin([x, Y - 13, x, mid + 1], `0 ${l2},.45 ${l1},1 ${l1}`)) : '')
    + k.line(`${edge}l${s * 1} -1`, lash, '#1B0B0E')
    + k.line(`M${s < 0 ? f1(x - w - 1.5) : f1(x + w + 1.5)} ${Y + 1.5}l${s * 3.2} ${lash > 3 ? -4 : 2}`, lash * .8, '#1B0B0E');
}
const BROW = 'M-16 4C-14 -4 -4 -7.500 7 -5.500C14 -4 18 0 20 5C13 1 5 -.500 -3 1C-9 2 -12 5 -14 7.500C-16 7.500 -16.500 6 -16 4Z';
const THIN = 'M-14 3C-9 -4 2 -7 11 -3C15 -1 18 2 19 5C12 0 4 -2.500 -4 -.500C-9 .500 -12 2 -14 4Z';
/** left and right brow: [up, turn] */
const brows = (k, p, [lu, lt] = [0, 0], [ru, rt] = [0, 0], thin = p.her) => {
  const d = thin ? THIN : BROW, c = p.H.md === HAIR.silver.md ? '#6E8F8E' : p.H.dk, one = (x, u, t, s) => at(`translate(${x} ${83 - u}) scale(${s} 1) rotate(${t})`, k.p(d, c) + k.fade('M-10 -2C-2 -6 8 -5 14 -1C8 -2 -2 -3 -10 1Z', p.H.hi, [4, -6, 4, 0], s > 0 ? .8 : .35));
  return (lu > 30 ? '' : one(78, lu, lt, -1)) + (ru > 30 ? '' : one(122, ru, rt, 1));
};
const shut = (k, p, x) => eye(k, p, x, { open: -7, bag: .5 });
const squeezed = (k, p, x) => { const s = x < 100 ? 1 : -1, d = `M${x - s * 13} ${Y - 9}C${x - s * 4} ${Y - 5} ${x + s * 4} ${Y - 2} ${x + s * 11} ${Y + 1}C${x + s * 2} ${Y + 3} ${x - s * 6} ${Y + 6} ${x - s * 13} ${Y + 10}`; return k.spray(x, Y, 23, 18, p.S.dp, .55) + k.line(d, 4.4, '#1B0B0E') + k.line(`M${x - s * 17} ${Y + 1}l${-s * 6} ${-1}M${x - s * 17} ${Y - 5}l${-s * 5} ${-4}M${x - s * 17} ${Y + 7}l${-s * 5} ${3}`, 2.4, p.S.dp, 'opacity=".7"'); };
const shocked = (k, p, x) => k.spray(x, Y - 1, 25, 21, p.S.dp, .5) + `<circle cx="${x}" cy="${Y - 1}" r="14.5" fill="${k.rad([x + 3, Y - 4, 17], '0 #FFFFFF,.7 #FFF6EA,1 #E2B79C')}"/><circle cx="${x}" cy="${Y}" r="5" fill="#5A2814"/><circle cx="${x}" cy="${Y}" r="2.500" fill="#140709"/><circle cx="${x + 1.8}" cy="${Y - 1.6}" r="1.500" fill="#fff"/>` + k.line(`M${x - 15} ${Y - 4}A15.500 15.500 0 0 1 ${x + 15} ${Y - 4}`, 2.6, '#1B0B0E');

const EYES = [
  { glasses: 'aviator' },
  { draw: (k, p) => brows(k, p, [-1, 2], [-1, 2]) + eye(k, p, 78, { open: -1, look: [0, 2] }) + eye(k, p, 122, { open: -1, look: [0, 2] }) },
  { draw: (k, p) => brows(k, p, [-3, 6], [9, -6]) + eye(k, p, 78, { open: 0, look: [1, 1] }) + eye(k, p, 122, { open: 9, look: [1, 0] }) },
  { draw: (k, p) => brows(k, p, [40, 0], [0, 2]) + patch(k) + eye(k, p, 122, { open: 3, look: [-1, 1] }) },
  { draw: (k, p) => brows(k, p, [7, -4], [7, -4]) + eye(k, p, 78, { open: 15, r: 5.4, pupil: 2.6, big: 1.12, bag: .7 }) + eye(k, p, 122, { open: 15, r: 5.4, pupil: 2.6, big: 1.12, bag: .7 }) },
  { glasses: 'square' },
  { draw: (k, p) => brows(k, p, [-2, 8], [1, 4]) + eye(k, p, 78, { open: 3, look: [7, 1] }) + eye(k, p, 122, { open: 3, look: [7, 1] }) },
  { glasses: 'round', draw: (k, p) => brows(k, p, [3, 0], [3, 0]) + eye(k, p, 78, { open: 1, look: [0, 1] }) + eye(k, p, 122, { open: 1, look: [0, 1] }) },
  { draw: (k, p) => k.p('M58 88C62 78 78 74 92 82C97 85 103 85 108 82C122 74 138 78 142 88C132 84 118 83 108 90C103 92 97 92 92 90C82 83 68 84 58 88Z', p.H.dk) + k.fade('M108 82C122 75 136 79 141 87C130 81 118 80 108 85Z', p.H.hi, [124, 77, 124, 86], .7) + eye(k, p, 78, { open: 1, look: [2, 1] }) + eye(k, p, 122, { open: 1, look: [-2, 1] }) },
  { draw: (k, p) => brows(k, p, [5, -2], [5, -2], true) + eye(k, p, 78, { open: 0, look: [0, 2], lid: [T[9], T[4]], lash: 4.2, bag: .3 }) + eye(k, p, 122, { open: 0, look: [0, 2], lid: [T[10], T[5]], lash: 4.2, bag: .3 }) },
  { glasses: 'reading', draw: (k, p) => brows(k, p, [8, 0], [8, 0]) + eye(k, p, 78, { open: 4, r: 8.500, pupil: 4, big: 1.16 }) + eye(k, p, 122, { open: 4, r: 8.500, pupil: 4, big: 1.16 }) },
];
const patch = k => k.line('M52 66C66 74 82 82 94 90M62 104C56 106 52 110 50 114', 3.4, '#1A1114') + k.p('M60 84C70 78 88 80 97 87C98 100 91 111 79 112C67 112 59 100 60 84Z', k.rad([84, 88, 26, 26], '0 #4B3A3C,.5 #2A1C20,1 #120B0E')) + k.fade('M66 86C76 82 88 84 94 89C86 87 74 87 66 92Z', T[8], [80, 82, 80, 92], .55);

/** big tinted glasses, lens goes from ink to daylight like a shop window at five in the afternoon */
function glasses(k, kind) {
  if (kind === 'aviator') {
    const L = 'M54 83C62 78 86 78 95 82C98 88 96 101 90 109C84 116 70 117 62 111C54 105 51 92 54 83Z', lens = x => k.lin([x, 80, x, 116], '0 #071517 .98,.34 #143B3B .97,.68 #418F86 .95,1 #A6FFF3 .92');
    const one = (s, a) => k.p(L, lens(78)) + k.in(L, k.fade('M80 74L92 74L70 120L52 120Z', '#FFFFFF', [84, 0, 60, 0], a) + k.fade('M95 74L98 74L78 120L74 120Z', '#FFFFFF', [90, 0, 78, 0], a * .7)) + k.line(L, 3.2, k.lin([54, 78, 96, 116], `0 ${GOLD[1]},.45 ${GOLD[2]},1 ${GOLD[1]}`));
    return one(0, .34) + flip(one(1, .5)) + k.line('M95 86C98 83 102 83 105 86M93 80.500H107', 3, GOLD[1]) + k.line('M54 86L45 90M146 86L155 90', 3.2, GOLD[2]);
  }
  if (kind === 'square') {
    const O = 'M48 79C60 74 88 75 96 79C99 84 98 96 94 106C90 116 80 119 69 118C57 117 50 110 48 98C47 90 46 83 48 79Z', L = 'M54 84C64 80 84 81 91 84C93 89 92 97 89 104C86 111 78 113 70 112C60 111 55 106 54 97C53 91 53 87 54 84Z';
    const one = a => k.p(O, k.lin([50, 76, 92, 118], '0 #4B1420,.5 #7E1F2C,1 #3A0E1A')) + k.p(L, k.lin([70, 82, 70, 113], '0 #2A0D1A,.32 #7A1E33,.66 #F0584E,1 #FFD27A')) + k.in(L, k.fade('M78 76L90 76L68 118L50 118Z', '#FFFFFF', [82, 0, 58, 0], a)) + k.fade('M50 80C62 76 86 77 95 80L94 82C84 79 62 79 51 83Z', '#FFFFFF', [70, 76, 70, 84], .7);
    return one(.35) + flip(one(.5)) + k.p('M94 84C98 81 102 81 106 84L105 91C102 87 98 87 95 91Z', '#5E1826') + k.line('M49 84L45 88M151 84L155 88', 5, '#5E1826');
  }
  if (kind === 'round') {
    const one = a => `<circle cx="78" cy="96" r="17" fill="${k.lin([78, 79, 78, 113], '0 #E0413F .9,.5 #FF7A4D .62,1 #FFD27A .5')}"/>` + k.in('M61 96a17 17 0 1 0 34 0a17 17 0 1 0 -34 0Z', k.fade('M80 76L90 76L68 116L58 116Z', '#FFFFFF', [84, 0, 62, 0], a)) + `<circle cx="78" cy="96" r="17" fill="none" stroke="${GOLD[1]}" stroke-width="3"/>`;
    return one(.4) + flip(one(.55)) + k.line('M95 94C97 89 103 89 105 94', 3, GOLD[1]) + k.line('M61 93L45 90M139 93L155 90', 3, GOLD[2]);
  }
  const L = 'M52 82C62 77 88 77 96 82C97 96 94 112 84 115C74 118 60 117 55 109C51 102 50 90 52 82Z';
  const one = a => k.p(L, '#FFFFFF', 'fill-opacity=".16"') + k.in(L, k.fade('M80 72L92 72L66 122L52 122Z', '#FFFFFF', [84, 0, 58, 0], a)) + k.line(L, 5.6, k.lin([52, 78, 96, 116], '0 #143B3B,.5 #0B2224,1 #275B57'));
  return one(.4) + flip(one(.5)) + k.line('M96 88C98 85 102 85 104 88', 5.6, '#143B3B') + k.line('M51 86L45 89M149 86L155 89', 5, '#143B3B');
}

// ───────────────────────── mouths (drawn for a nose that ends at 118, see dy)
const LIPS = { bare: ['#E08E6A', '#B25B45', '#4A1A1A'], red: ['#FF8A76', '#DE3240', '#6B0F22'], plum: ['#D98AA0', '#9C3A5E', '#421029'] };
const lips = (k, [hi, md, dk], up = 0, full = 1) => k.p(`M80 ${137 - up * .3}C88 ${136 - 3 * full} 94 ${135 - 5 * full} 100 ${135 - 2.4 * full}C106 ${135 - 5 * full} 112 ${136 - 3 * full - up * .5} 121 ${136 - up}C113 ${140 - up * .5} 90 140 80 ${137 - up * .3}Z`, md)
  + k.p(`M80 ${137 - up * .3}C90 ${139 + 0} 112 ${139 - up * .5} 121 ${136 - up}C116 ${143 + 3 * full} 106 ${143 + 5 * full} 99 ${143 + 5 * full}C90 ${142 + 4 * full} 84 ${141 + full} 80 ${137 - up * .3}Z`, k.lin([100, 137, 100, 143 + 5 * full], `0 ${md},.5 ${hi},1 ${md}`))
  + k.line(`M79 ${136.500 - up * .3}C90 ${138} 112 ${138 - up * .5} 122 ${135 - up}`, 2.6, dk);
const stern = (k, p, up = 0) => k.line(`M80 ${139 - up * .2}C88 ${135.500} 108 ${136 - up * .4} 121 ${137.500 - up}`, 3.4, p.S.dp) + k.fade(`M86 140C94 143 108 143 115 139.500C110 148 92 148 86 140Z`, p.S.dk, [100, 139, 100, 149], .8) + k.spray(105, 143.500, 9, 3, p.S.hi, .8);
const tash = (k, H, d, sheen, sheen2) => k.p(d, k.lin([124, 122, 92, 150], `0 ${H.md},.5 ${H.dk},1 ${H.dk}`)) + k.fade(sheen, H.hi, [120, 124, 114, 139], .95) + (sheen2 ? k.fade(sheen2, H.hi, [84, 126, 82, 140], .5) : '');
const CHEVRON = 'M100 124C91 121 79 125 70 133C64 138 59 141 60 146C72 150 90 149 100 142C110 149 128 150 140 146C141 141 136 138 130 133C121 125 109 121 100 124Z';
const lower = (k, p) => k.fade('M88 146C94 150 107 150 113 146C108 154 93 154 88 146Z', p.S.dk, [100, 145, 100, 155], .9) + k.spray(104, 149, 8, 2.6, p.S.hi, .7);
const BEARD = J => { const { w, k, jw, jy, cw, cy } = J, R = v => f1(100 + v), L = v => f1(100 - v); return `M${L(w + 1)} 92C${L(w + 3)} ${f1((92 + jy) / 2 + 6)} ${L(jw + 5)} ${jy + 2} ${L(jw + 1)} ${jy + 8}C${L(jw - 6)} ${cy + 6} ${L(cw + 8)} ${cy + 12} 100 ${cy + 13}C${R(cw + 8)} ${cy + 12} ${R(jw - 6)} ${cy + 6} ${R(jw + 1)} ${jy + 8}C${R(jw + 5)} ${jy + 2} ${R(w + 3)} ${f1((92 + jy) / 2 + 6)} ${R(w + 1)} 92C${R(w - 5)} 104 ${R(w - 7)} 118 ${R(w - 15)} 124C${R(20)} 128 ${R(14)} 122 100 124C${L(14)} 122 ${L(20)} 128 ${L(w - 15)} 124C${L(w - 7)} 118 ${L(w - 5)} 104 ${L(w + 1)} 92Z`; };

const MOUTHS = [
  (k, p, up) => lower(k, p) + at(`rotate(${-up} 100 134)`, tash(k, p.H, CHEVRON, 'M104 127C114 125 126 131 136 142C124 136 112 134 104 134Z', 'M66 140C74 131 84 127 95 128C86 130 76 135 66 140Z')),
  (k, p, up) => stern(k, p, up) + at(`rotate(${-up * .7} 100 130)`, k.p('M98.500 127C90 126 80 128 71 134C80 134.500 92 134 98.500 131.500Z', p.H.dk) + k.p('M101.500 127C110 126 120 128 129 134C120 134.500 108 134 101.500 131.500Z', p.H.dk) + k.fade('M104 127.500C112 127 119 129 125 132C118 130.500 110 130.500 104 130Z', p.H.hi, [114, 126, 114, 132], .8)),
  (k, p, up) => k.p(`M88 138C100 140 112 138 124 ${128 - up}C126 138 118 147 106 147C98 147 91 143 88 138Z`, '#3A0D16') + k.p(`M93 139.200C103 140.500 113 138 123 ${130.500 - up}C122.500 135 120 138.500 116 141C108 143.500 99 142.500 93 139.200Z`, '#FFF8EC') + k.p(`M108 140L115 ${137.500 - up * .4}L117.500 141.500C115 143 111 144 108.500 144Z`, k.lin([108, 136, 117, 144], `0 ${GOLD[0]},.5 ${GOLD[1]},1 ${GOLD[2]}`)) + k.line(`M78 138C90 139 110 139 125 ${127 - up}`, 3.2, p.S.dp) + k.line(`M127 ${122 - up}C130 126 130 130 128 134`, 2.6, p.S.dp, 'opacity=".6"') + star(113, 139 - up * .3, 5.500),
  (k, p, up) => stern(k, p, up) + k.fade('M112 140L150 132L148 136L112 143Z', p.S.dp, [130, 132, 130, 143], .5) + k.p(`M109 ${136 - up * .6}L152 ${123 - up}L154 ${124 - up}L111 ${139 - up * .6}Z`, k.lin([130, 126, 132, 134], '0 #FFF3C9,.5 #F5C169,1 #B8702A')),
  (k, p, up) => lips(k, LIPS.red, 4 + up, 1.25) + k.spray(108, 143, 6, 2, '#FFFFFF', .85) + k.line(`M125 ${125 - up}C128 128 128 132 126 135`, 2.2, p.S.dp, 'opacity=".5"'),
  (k, p, up) => { const d = BEARD(p.J), H = p.H, c = p.J.cy; return k.p(d, k.rad([124, 116, 70, 62], `0 ${H.md},.6 ${H.dk},1 ${H.dk}`)) + k.in(d, k.fade(`M108 128C122 128 132 134 140 122C140 140 128 158 112 164C124 150 122 138 108 134Z`, H.hi, [132, 126, 112, 150], .65) + k.fade(`M80 130C70 132 62 128 57 116C58 136 66 152 78 162C72 148 72 138 80 134Z`, T[7], [58, 130, 78, 140], .4)) + k.p(`M84 139C92 137 108 137 116 ${138 - up * .6}C112 142 90 143 84 139Z`, '#2B0B10') + k.fade('M86 141C94 144 106 144 114 140.500C110 149 92 149 86 141Z', p.S.lt, [100, 150, 100, 139], 1) + k.fade(`M96 ${c - 5}L100 ${c + 12}L104 ${c - 5}C102 ${c - 3} 98 ${c - 3} 96 ${c - 5}Z`, INK, [100, c - 6, 100, c + 12], .5); },
  (k, p, up) => stern(k, p, up) + at(`rotate(${-up * .5} 100 134)`, tash(k, p.H, 'M100 124C88 120 76 125 71 136C67 146 66 156 69 164C73 167 79 166 80 161C79 152 80 143 86 139C92 137 97 137 100 134C103 137 108 137 114 139C120 143 121 152 120 161C121 166 127 167 131 164C134 156 133 146 129 136C124 125 112 120 100 124Z', 'M104 126C116 124 125 132 130 146C124 137 114 133 104 132Z', 'M70 148C72 134 82 126 95 127C84 130 75 138 70 148Z')),
  (k, p, up) => (p.her ? '' : k.in(p.head, k.p('M50 122C66 128 74 124 84 126C94 122 106 122 116 126C126 124 134 128 150 118V176H50Z', k.lin([100, 118, 100, 166], '0 #2F5A58 0,.3 #2F5A58 .3,1 #1D4442 .5')))) + stern(k, p, up),
  (k, p, up) => stern(k, p, up) + k.p('M99 126C91 125 82 128 77 134C84 135.500 93 135 99 132Z', p.H.dk) + k.p('M101 126C109 125 118 128 123 134C116 135.500 107 135 101 132Z', p.H.dk) + k.p(`M90 148C95 146 105 146 110 148C113 154 109 168 100 173C91 168 87 154 90 148Z`, k.lin([108, 146, 92, 170], `0 ${p.H.md},.6 ${p.H.dk}`)) + k.fade('M102 149C108 150 109 158 104 168C105 160 104 154 102 149Z', p.H.hi, [109, 0, 102, 0], .8),
  (k, p, up) => lower(k, p) + at(`rotate(${-up} 100 134)`, tash(k, p.H, 'M100 125C90 121 78 127 70 135C62 142 50 142 47 133C46 128 52 125 54 129C50 131 54 137 60 134C54 144 76 151 100 141C124 151 146 144 140 134C146 137 150 131 146 129C148 125 154 128 153 133C150 142 138 142 130 135C122 127 110 121 100 125Z', 'M104 128C114 126 124 133 134 140C124 139 112 137 104 134Z', 'M66 141C74 133 84 128 95 129C86 131 76 138 66 141Z')),
  (k, p, up) => lips(k, LIPS.plum, -2 + up, 1.1) + k.spray(107, 142, 6, 2, '#FFFFFF', .7) + '<circle cx="124" cy="129" r="2.100" fill="#3A1414"/>',
];
const star = (x, y, r, c = '#FFFFFF') => `<path d="M${x} ${f1(y - r)}L${f1(x + r * .18)} ${f1(y - r * .18)}L${f1(x + r)} ${y}L${f1(x + r * .18)} ${f1(y + r * .18)}L${x} ${f1(y + r)}L${f1(x - r * .18)} ${f1(y + r * .18)}L${f1(x - r)} ${y}L${f1(x - r * .18)} ${f1(y - r * .18)}Z" fill="${c}"/>`;
const FUZZ = new Set([0, 1, 5, 6, 8, 9]), HERS = { 0: 4, 1: 10, 5: 3, 6: 7, 8: 2, 9: 10 };

// ───────────────────────── clothes
const SHOULDERS = 'M66 154C52 164 30 166 15 178C6 187 3 200 2 218L198 218C197 200 194 187 185 178C170 166 148 164 134 154Z';
const WING = 'M72 146C67 157 54 171 35 185C50 193 76 194 94 184C95 177 93 171 88 166C81 160 76 153 72 146Z';
function body(k, p) {
  const { S, O } = p, [c1, c2, c3] = O.coat, [s1, s2] = O.shirt, open = O.cut === 'open' && !p.wrap;
  const neck = 'M70 138V166C76 184 92 200 100 212C108 200 124 184 130 166V138Z';
  const wing = (lit) => k.p(WING, k.lin(lit ? [60, 150, 78, 192] : [92, 160, 44, 190], `0 ${s1},1 ${lit ? s1 : s2}`)) + k.fade('M72 146C76 156 82 162 88 166C93 171 95 177 94 184C88 176 78 166 72 146Z', s2, [92, 172, 76, 172], .9);
  const lapel = (lit) => k.p('M66 150C54 164 44 170 38 176L54 186L44 194L86 224L100 224L92 184Z', k.lin([90, 170, 44, 200], lit ? `0 ${c2},1 ${c1}` : `0 ${c1},1 ${c2}`)) + k.fade('M38 176L54 186L44 194L46 188Z', c3, [48, 184, 42, 180], .9);
  let s = k.p(SHOULDERS, k.lin([170, 158, 26, 214], `0 ${c1},.42 ${c2},1 ${c3}`))
    // folds in the linen: sharp on one side
    + k.in(SHOULDERS, k.fade('M172 168C166 184 164 200 166 220L150 220C150 200 158 180 172 168Z', c3, [170, 0, 148, 0], .55) + k.fade('M192 186C184 192 180 206 180 220L198 220V190Z', c1, [180, 0, 196, 0], .8) + k.fade('M30 170C40 184 44 200 42 220L58 220C58 200 48 182 30 170Z', c3, [38, 0, 60, 0], .7) + k.p(SHOULDERS, k.lin([2, 0, 24, 0], `0 ${T[9]} .75,.3 ${T[8]} .3,1 ${T[8]} 0`)));
  if (p.wrap) return s + lapel(0) + flip(lapel(1));
  if (O.cut === 'turtle') {
    s += k.p('M64 152L100 226L136 152Z', k.lin([124, 150, 76, 210], `0 ${s1},1 ${s2}`)) + lapel(0) + flip(lapel(1))
      + k.p('M68 138C74 150 126 150 132 138C136 150 136 164 133 173C120 186 80 186 67 173C64 164 64 150 68 138Z', k.lin([130, 150, 70, 170], `0 ${s1},.5 ${s1},1 ${s2}`))
      + k.fade('M67 173C80 186 120 186 133 173C131 178 129 182 126 184C112 192 88 192 74 184C71 182 69 178 67 173Z', INK, [100, 178, 100, 194], .55)
      + [78, 89, 100, 111, 122].map(x => k.fade(`M${x} 150L${f1(100 + (x - 100) * .94)} 183L${f1(100 + (x - 100) * .94) - 5} 183L${x - 6} 150Z`, s2, [x, 0, x - 7, 0], .6)).join('');
    return s;
  }
  s += k.p('M62 150L100 228L138 150Z', k.lin([120, 156, 84, 210], `0 ${s1},1 ${s2}`));
  const cast = k.in(neck, at('translate(-5 13)', k.p(p.head, S.dp, 'opacity=".62"')));
  if (open) {
    s += k.p(neck, k.lin([132, 150, 70, 176], `0 ${S.lt},.45 ${S.md},1 ${S.dk}`)) + cast
      + k.line('M76 168C84 188 94 196 100 197C106 196 117 188 125 168', 2.8, k.lin([76, 0, 125, 0], `0 ${GOLD[2]},.6 ${GOLD[1]},1 ${GOLD[0]}`)) + `<circle cx="100" cy="198" r="5" fill="${k.rad([102, 196, 6], `0 ${GOLD[0]},.6 ${GOLD[1]},1 ${GOLD[2]}`)}"/>`
      + lapel(0) + flip(lapel(1)) + k.fade('M35 185C50 193 76 194 94 184L98 192C80 202 52 200 33 192Z', INK, [66, 188, 64, 202], .4) + flip(k.fade('M35 185C50 193 76 194 94 184L98 192C80 202 52 200 33 192Z', INK, [66, 188, 64, 202], .25)) + wing(0) + flip(wing(1));
    return s;
  }
  s += k.p('M70 138V164C78 172 90 176 100 178C110 176 122 172 130 164V138Z', k.lin([132, 150, 70, 176], `0 ${S.lt},.45 ${S.md},1 ${S.dk}`)) + cast + lapel(0) + flip(lapel(1)) + wing(0) + flip(wing(1));
  if (O.cut === 'tie') s += k.p('M86 170C94 167 106 167 114 170C114 178 111 184 107 187H93C89 184 86 178 86 170Z', k.lin([112, 168, 90, 186], '0 #FF9A7F,.5 #E8463F,1 #9E1F30')) + k.p('M93 186H107L124 226H76Z', k.lin([116, 188, 82, 214], '0 #FF7D66,.5 #E0413F,1 #8E1A2C')) + k.fade('M93 186H107C105 191 95 191 93 186Z', '#5F1020', [100, 186, 100, 192], .8);
  else s += [0, 1].map(i => { const w = k.p('M99 172C88 160 66 158 58 164C54 174 55 186 60 194C72 196 90 188 99 180Z', k.lin([90, 162, 60, 192], '0 #2A5C5A,.5 #143B3B,1 #0B2224')) + k.fade('M94 172C84 164 70 162 62 166C72 166 84 170 92 175Z', T[9], [80, 162, 80, 176], .5); return i ? flip(w) : w; }).join('') + k.p('M92 168H108C110 173 110 180 108 185H92C90 180 90 173 92 168Z', k.lin([108, 168, 92, 186], '0 #3E7D79,1 #0B2224'));
  return s;
}

// ───────────────────────── what is on the head. back: behind everything, front: over the face
const burn = (k, p, y = 80) => k.in(p.head, k.p(`M36 40H164V${y}C140 ${y + 5} 120 ${y + 7} 100 ${y + 8}C82 ${y + 10} 64 ${y + 14} 50 ${y + 22}C44 ${y + 12} 40 ${y} 36 40Z`, p.S.dp, 'opacity=".5"'));
const burns = (k, H, y) => { const d = `M54 74C53 90 53 ${y - 14} 54 ${y}C56 ${y + 6} 63 ${y + 4} 66 ${y - 4}C66 ${y - 18} 62 96 63 74Z`; return k.p(d, H.dk) + flip(k.p(d, H.md) + k.fade(`M55 78C54 94 55 ${y - 12} 56 ${y - 2}C60 ${y - 14} 59 92 60 78Z`, H.hi, [54, 0, 62, 0], .6)); };
const rim = (k, d, x, a = .8) => k.p(d, k.lin([x, 0, x + 18, 0], `0 ${T[9]} ${a},.3 ${T[8]} ${f1(a * 5) / 10},1 ${T[8]} 0`));

const HEADS = [
  { // 0 fedora
    jaw: 'lantern', nose: 'big', skin: 1, hair: 'black', kind: 'hat', holes: [[80, 34], [104, 28], [127, 36]],
    front(k, p) {
      const [a, b, c] = p.O.hat, crown = 'M57 56C54 40 59 17 75 10C86 5 93 12 101 13C109 12 117 4 128 9C143 16 147 40 144 56C128 64 74 64 57 56Z', brim = 'M4 59C14 45 44 50 58 56C78 64 124 64 143 55C156 49 186 43 196 56C193 69 152 80 100 80C48 80 8 72 4 59Z';
      return burns(k, p.H, 122) + burn(k, p, 80) + at('rotate(-3 100 60)', k.p(crown, k.rad([126, 22, 78, 60], `0 ${a},.45 ${b},1 ${c}`)) + k.in(crown,
        k.fade('M76 8C70 22 74 38 86 48C84 34 86 20 94 11C88 8 82 6 76 8Z', c, [72, 24, 92, 26], .85) + k.fade('M112 9C118 20 118 36 108 48C122 44 132 26 126 8Z', c, [118, 26, 102, 26], .0) + k.fade('M112 9C120 22 119 38 109 50C108 36 104 22 101 13C105 13 109 12 112 9Z', c, [117, 28, 102, 30], .8) + rim(k, crown, 56))
        + k.p('M56.500 45C74 54 127 54 144.500 45C145.500 50 145 54 143.500 57C126 65 75 65 57.500 57C56 53 56 49 56.500 45Z', k.lin([144, 0, 56, 0], `0 ${p.O.band},.5 ${p.O.band},1 ${mix(p.O.band, INK, .55)}`))
        + k.p(brim, k.lin([176, 48, 40, 84], `0 ${a},.45 ${b},1 ${c}`)) + k.fade('M57 57C75 65 126 65 144 56C140 66 122 71 100 71C78 71 62 67 57 57Z', c, [100, 60, 100, 73], .8) + k.fade('M4 59C8 72 48 80 100 80C152 80 193 69 196 56C192 74 152 84 100 84C46 84 6 76 4 59Z', INK, [100, 84, 100, 76], .5) + rim(k, brim, 4)) ;
    },
  },
  { // 1 flat cap
    jaw: 'wide', nose: 'broad', skin: 2, hair: 'brown', kind: 'hat', holes: [[78, 40], [102, 32], [128, 42]],
    front(k, p) {
      const [a, b, c] = p.O.hat, top = 'M42 62C32 42 58 14 104 12C148 11 172 36 164 58C160 68 146 68 138 66C118 58 84 60 64 69C54 70 46 69 42 62Z', peak = 'M54 67C74 54 126 52 147 62C156 67 154 78 145 81C124 72 82 74 60 83C49 81 47 72 54 67Z';
      return burns(k, p.H, 124) + burn(k, p, 82) + at('rotate(3 100 60)', k.p(top, k.rad([134, 26, 98, 62], `0 ${a},.42 ${b},1 ${c}`)) + k.in(top,
        k.fade('M103 12C88 22 72 40 66 70L82 66C84 44 92 26 105 12Z', c, [74, 40, 100, 40], .75) + k.fade('M106 12C122 22 136 42 140 68L126 64C124 44 116 26 104 12Z', c, [134, 40, 112, 44], .7) + k.fade('M42 62C60 44 78 40 104 40C130 40 150 44 166 58L160 74H44Z', c, [104, 66, 104, 38], .45) + rim(k, top, 40))
        + `<ellipse cx="104" cy="13" rx="8" ry="4" fill="${a}"/>` + k.p(peak, k.lin([146, 56, 62, 84], `0 ${a},.5 ${b},1 ${c}`)) + k.fade('M54 67C74 54 126 52 147 62C126 58 82 60 54 74Z', c, [100, 56, 100, 68], .7) + k.fade('M60 83C82 74 124 72 145 81C124 77 82 79 60 87Z', INK, [100, 82, 100, 74], .6));
    },
  },
  { // 2 sidara
    jaw: 'long', nose: 'hook', skin: 0, hair: 'silver', kind: 'hat', holes: [[84, 36], [106, 44], [128, 50]],
    front(k, p) {
      const all = 'M55 68C48 44 58 14 86 4C100 0 128 6 139 28C146 42 148 56 146 66C120 75 80 78 55 68Z', flap = 'M55 68C50 52 56 36 72 28C94 38 124 46 146 54C148 58 147 63 146 66C120 75 80 78 55 68Z';
      return burns(k, p.H, 116) + burn(k, p, 78) + at('rotate(-6 100 62)', k.p(all, k.lin([140, 12, 60, 60], '0 #4F8F89,.4 #1F4E4C,1 #0A1D1F')) + k.fade('M86 4C94 14 116 22 140 30C128 8 102 -1 86 4Z', '#050F10', [108, 6, 112, 28], .95) + k.fade('M86 4C94 14 116 22 140 30L139 34C114 28 92 20 82 7Z', T[10], [128, 20, 92, 14], .5)
        + k.p(flap, k.lin([146, 44, 56, 66], '0 #3E7D79,.35 #1B4746,1 #0A1D1F')) + k.fade('M72 28C94 38 124 46 146 54L146 58C122 52 92 43 69 31Z', T[11], [146, 50, 80, 34], .8) + rim(k, all, 53, .7));
    },
  },
  { // 3 shmagh and iqal
    jaw: 'long', nose: 'long', skin: 2, hair: 'black', kind: 'cloth', wrap: 0,
    back(k) { return k.p('M100 14C56 14 40 44 41 78C42 112 32 138 14 164C26 186 52 198 76 200L124 200C148 198 174 186 186 164C168 138 158 112 159 78C160 44 144 14 100 14Z', k.lin([160, 40, 40, 190], '0 #FFFFFF,.5 #DCEBE8,1 #8FB4B0')); },
    front(k, p) {
      const l = 'M58 60C48 74 47 98 50 122C52 146 44 166 26 182C38 194 56 200 72 200C76 176 66 150 62 124C59 104 58 82 66 68Z', top = 'M100 13C60 13 42 38 42 74C58 60 78 66 100 67C122 66 142 60 158 74C158 38 140 13 100 13Z';
      const net = (d, c = '#143B3B') => k.in(d, k.line('M20 60L80 140M20 90L80 170M20 120L80 200M20 30L80 110M80 60L20 140M80 90L20 170M80 120L20 200M80 30L20 110', 2.6, c, 'opacity=".5"'));
      const net2 = k.in(top, k.line('M30 20L90 80M50 0L120 74M80 0L150 74M110 0L170 66M170 20L110 80M150 0L80 74M120 0L50 74M90 0L30 66', 2.6, '#143B3B', 'opacity=".42"'));
      const side = lit => k.p(l, k.lin(lit ? [48, 0, 74, 0] : [74, 0, 26, 0], lit ? '0 #FFFFFF,1 #E3F0ED' : '0 #E8F3F1,1 #9FC2BE')) + net(l) + k.fade('M58 60C62 76 60 98 62 124C66 150 76 176 72 200L64 200C68 176 58 150 55 124C52 98 52 76 58 60Z', '#3B5F5E', [68, 0, 52, 0], .5);
      return burn(k, p, 74) + side(0) + flip(side(1)) + k.p(top, k.rad([124, 26, 84, 58], '0 #FFFFFF,.5 #EEF7F5,1 #A8C8C4')) + net2 + k.fade('M42 74C58 60 78 66 100 67C122 66 142 60 158 74C142 66 122 72 100 73C78 72 58 66 42 74Z', INK, [100, 66, 100, 76], .55)
        + [[44, 41], [55, 52]].map(([y, z]) => k.line(`M43 ${y + 8}C62 ${z - 4} 138 ${z - 4} 157 ${y + 8}`, 8.500, k.lin([156, 0, 44, 0], '0 #5C7C7A,.25 #1D2E30,1 #0A1517')) + k.line(`M60 ${y + 1}C80 ${z - 7} 122 ${z - 7} 146 ${y + 1}`, 1.8, '#FFFFFF', 'opacity=".35"')).join('');
    },
  },
  { // 4 headscarf
    her: 1, jaw: 'fine', nose: 'slim', skin: 0, hair: 'black', kind: 'cloth', wrap: 1,
    front(k, p) {
      const [a, b, c] = p.O.coat, hole = 'M100 45C126 45 143 62 143 90C143 118 130 146 100 162C70 146 57 118 57 90C57 62 74 45 100 45Z', out = 'M100 12C54 12 36 46 37 86C38 122 34 142 22 160C36 188 66 200 100 200C134 200 164 188 178 160C166 142 162 122 163 86C164 46 146 12 100 12Z';
      const [x, y, z] = scarf(a, b, c);
      return k.in(p.head, k.p('M40 30H160V74C140 58 120 54 100 54C80 54 62 62 56 92C52 110 58 130 66 146L40 150Z', p.S.dp, 'opacity=".45"'))
        + `<path d="${out}${hole}" fill-rule="evenodd" fill="${k.rad([134, 40, 112, 170], `0 ${x},.38 ${y},1 ${z}`)}"/>`
        + `<g clip-path="${k.clip(out)}">`
        + k.line(hole, 5, x, 'transform="translate(100 100) scale(1.050 1.045) translate(-100 -100)"') + k.line(hole, 4, '#FFBE4D', 'transform="translate(100 100) scale(1.180 1.120) translate(-100 -99)"') + k.line(hole, 4, '#FF6B57', 'transform="translate(100 100) scale(1.280 1.200) translate(-100 -98)"')
        + k.fade('M66 142C78 158 90 164 100 164C116 160 128 148 136 132C146 150 158 158 172 164C150 192 110 206 64 194C40 186 30 176 22 162C40 164 56 156 66 142Z', y, [150, 150, 60, 190], 1) + k.p('M136 132C124 156 98 170 66 166C48 164 34 162 22 160C34 186 64 200 100 200C134 200 164 188 178 160C160 154 146 146 136 132Z', k.lin([160, 146, 50, 192], `0 ${x},.5 ${y},1 ${z}`))
        + k.fade('M136 132C126 158 98 172 62 168C94 178 126 166 144 142Z', z, [110, 162, 116, 178], .8) + k.fade('M158 154C140 178 110 190 70 190C110 200 150 186 170 162Z', z, [120, 180, 126, 196], .6) + k.fade('M44 164C54 176 72 184 92 186C70 188 48 180 34 166Z', z, [66, 176, 60, 188], .6)
        + k.fade('M118 14C146 24 156 52 156 84C158 62 150 34 128 17Z', '#FFFFFF', [158, 40, 134, 46], .55) + rim(k, out, 34, .8) + '</g>'
        + `<circle cx="140" cy="146" r="7" fill="${k.rad([142, 143, 9], `0 ${GOLD[0]},.5 ${GOLD[1]},1 ${GOLD[2]}`)}"/><circle cx="140" cy="146" r="3.200" fill="#52ABA0"/>`;
    },
  },
  { // 5 bald
    jaw: 'egg', nose: 'broad', skin: 1, hair: 'black', kind: 'skin', ears: 1,
    front(k, p) { return k.in(p.head, k.fade('M112 32C130 36 141 52 142 70C134 56 124 46 106 42C104 36 107 32 112 32Z', '#FFFFFF', [128, 38, 118, 58], .9) + k.fade('M64 58C80 62 120 62 136 56C120 66 80 67 64 58Z', p.S.dk, [100, 66, 100, 57], .5) + k.fade('M66 68C82 72 118 72 134 66C118 76 82 77 66 68Z', p.S.dk, [100, 76, 100, 67], .5)); },
  },
  { // 6 slicked back, long sideburns
    jaw: 'lantern', nose: 'hook', skin: 1, hair: 'black', kind: 'hair', ears: 1,
    front(k, p) {
      const H = p.H, d = 'M52 104C44 76 46 44 66 30C84 18 118 17 136 30C156 44 157 76 148 104L142 98C146 80 142 66 132 58C122 53 112 53 100 60C88 53 78 53 68 58C58 66 54 80 58 98Z';
      return burns(k, H, 130) + k.fade('M58 98C54 80 58 66 68 58C78 53 88 53 100 60C112 53 122 53 132 58C142 66 146 80 142 98C140 78 132 66 122 64C112 62 106 66 100 70C92 64 80 64 74 70C66 78 62 88 58 98Z', p.S.dp, [100, 58, 100, 76], .5)
        + k.p(d, k.rad([128, 28, 90, 60], `0 ${H.md},.6 ${H.dk},1 ${H.dk}`)) + k.in(d, k.fade('M104 58C104 40 116 26 136 28C150 40 154 60 150 84C148 62 138 42 124 40C112 42 107 48 104 58Z', H.hi, [140, 34, 116, 54], .95) + k.fade('M92 56C86 40 74 32 60 40C70 34 86 28 100 32C96 40 95 48 96 58Z', H.hi, [96, 34, 74, 46], .5) + k.line('M110 56C114 42 124 36 134 38M118 54C124 44 132 42 142 50M84 54C80 44 72 42 62 48M76 56C70 50 64 52 56 62', 1.8, H.hi, 'opacity=".4"') + rim(k, d, 48));
    },
  },
  { // 7 curls
    jaw: 'long', nose: 'big', skin: 2, hair: 'brown', kind: 'hair',
    back: (k, p) => curls(k, p, 0), front: (k, p) => burn(k, p, 66) + curls(k, p, 1),
  },
  { // 8 bun, big hoops
    her: 1, jaw: 'sharp', nose: 'hook', skin: 1, hair: 'black', kind: 'hair', ears: 1, hoops: 1,
    back(k, p) { const H = p.H, b = 'M100 -1C120 -1 131 10 131 23C131 38 118 47 100 47C82 47 69 38 69 23C69 10 80 -1 100 -1Z'; return k.p(b, k.rad([112, 14, 44, 40], `0 ${H.md},.7 ${H.dk},1 ${H.dk}`)) + k.in(b, k.fade('M74 34C72 14 92 2 116 6C98 8 84 18 86 38Z', H.hi, [104, 4, 80, 32], .5) + k.fade('M126 14C132 30 116 44 96 42C112 38 120 28 118 12Z', H.hi, [128, 22, 108, 38], .95) + rim(k, b, 69)); },
    front(k, p) {
      const H = p.H, d = 'M53 104C46 70 62 32 100 32C138 32 154 70 147 104C146 82 136 62 112 56C104 54 96 54 88 56C64 62 54 82 53 104Z';
      return burn(k, p, 58) + k.p(d, k.rad([126, 38, 84, 60], `0 ${H.md},.6 ${H.dk},1 ${H.dk}`)) + k.in(d, k.fade('M106 32C130 36 148 60 148 96C144 70 130 48 104 46Z', H.hi, [142, 52, 118, 60], .95) + k.fade('M94 32C70 38 54 62 52 96C58 70 72 50 96 45Z', H.hi, [66, 50, 82, 62], .4) + rim(k, d, 50));
    },
  },
  { // 9 long blow-dried hair
    her: 1, jaw: 'fine', nose: 'big', skin: 2, hair: 'henna', kind: 'hair',
    back(k, p) { const H = p.H; return k.p('M100 10C50 8 28 48 30 92C31 122 24 142 6 152C22 164 40 164 54 158C62 176 138 176 146 158C160 164 178 164 194 152C176 142 169 122 170 92C172 48 150 8 100 10Z', k.lin([160, 30, 36, 160], `0 ${H.md},1 ${H.dk}`)); },
    front(k, p) {
      const H = p.H, l = 'M104 24C92 10 62 12 44 36C26 62 34 96 28 124C25 138 17 147 6 152C24 160 46 154 54 136C60 120 52 104 56 86C60 66 78 52 104 24Z', r = 'M98 26C108 10 140 12 158 36C174 62 166 96 172 124C175 138 183 147 194 152C176 160 154 154 146 136C140 120 148 104 144 86C140 66 124 52 98 26Z';
      const strands = k.fade('M100 24C70 30 46 58 44 92C44 118 38 138 22 150C44 148 54 128 50 104C48 74 68 46 100 24Z', H.hi, [34, 92, 60, 96], .5);
      const lit = k.fade('M102 26C130 30 154 56 156 92C156 118 164 138 180 150C158 150 146 130 150 104C152 76 132 48 102 26Z', H.hi, [166, 90, 142, 96], 1);
      return burn(k, p, 62) + k.p(l, k.lin([90, 20, 30, 140], `0 ${H.md},1 ${H.dk}`)) + strands + k.fade('M100 24C82 40 62 58 57 84C54 102 60 118 54 136C66 116 58 104 62 88C66 68 84 46 100 24Z', H.dk, [58, 90, 68, 92], .8) + rim(k, l, 10, .6) + k.p(r, k.lin([110, 20, 176, 140], `0 ${H.md},.5 ${H.md},1 ${H.dk}`)) + lit + k.fade('M112 22C140 28 164 54 164 86C166 110 172 130 184 146C176 124 176 104 172 84C166 50 142 24 112 22Z', H.hi, [170, 70, 154, 76], .7);
    },
  },
  { // 10 bald, and a pigeon who lives there
    jaw: 'egg', nose: 'long', skin: 0, hair: 'silver', kind: 'bird', ears: 1,
    front(k, p) {
      const H = p.H, tuft = 'M54 100C46 96 42 84 47 74C54 70 58 78 58 90Z';
      return k.p(tuft, H.md) + flip(k.p(tuft, H.hi)) + k.in(p.head, k.fade('M62 44C80 52 124 52 142 42C130 60 74 62 62 44Z', p.S.dp, [100, 44, 98, 62], .6) + k.fade('M66 70C82 74 118 74 134 68C118 78 82 79 66 70Z', p.S.dk, [100, 78, 100, 69], .5)) + pigeon(k);
    },
  },
  { // 11 blow-dried like a singer
    jaw: 'lantern', nose: 'long', skin: 0, hair: 'silver', kind: 'hair',
    back(k, p) { return k.p('M100 10C54 8 32 40 36 78C38 100 38 122 50 138H150C162 122 162 100 164 78C168 40 146 8 100 10Z', p.H.dk); },
    front(k, p) {
      const H = p.H, d = 'M52 138C38 128 34 104 36 82C32 44 60 10 104 9C146 8 172 40 166 80C168 106 162 128 148 138C142 128 146 112 145 96C144 80 136 66 118 60C98 74 78 76 62 70C54 84 58 106 56 120C56 128 55 134 52 138Z';
      return burn(k, p, 66) + k.p(d, k.rad([132, 24, 104, 96], `0 ${H.hi},.4 ${H.md},1 ${H.dk}`)) + k.in(d, k.fade('M118 60C100 50 92 34 98 14C70 18 48 40 46 74C54 60 74 54 92 58C102 60 110 62 118 60Z', H.dk, [98, 40, 56, 58], .85) + k.fade('M118 60C104 46 104 28 120 14C146 24 162 50 160 88C156 72 142 62 118 60Z', H.hi, [156, 40, 110, 46], .95) + k.fade('M145 96C146 80 134 66 118 60C140 62 156 76 160 100C160 116 156 128 148 138C142 128 146 112 145 96Z', H.dk, [142, 100, 162, 100], .6) + k.line('M106 54C98 40 102 26 112 16M126 58C116 42 120 28 130 20M138 62C134 46 138 38 146 34', 2, H.dk, 'opacity=".35"') + rim(k, d, 34));
    },
  },
  { // 12 turban of the evening
    her: 1, jaw: 'sharp', nose: 'long', skin: 0, hair: 'black', kind: 'cloth', ears: 1, drops: 1,
    front(k, p) {
      const [x, y, z] = scarf(...p.O.coat), d = 'M50 92C36 62 50 12 102 9C152 8 166 60 150 92C146 74 126 62 100 61C74 62 56 74 50 92Z';
      return burn(k, p, 70) + k.p(d, k.rad([132, 24, 104, 84], `0 ${x},.42 ${y},1 ${z}`)) + k.in(d, k.fade('M150 92C142 60 118 42 84 20C64 28 50 44 46 64C76 48 118 54 150 92Z', z, [110, 58, 96, 30], .0) + k.fade('M46 92C48 66 72 46 112 34C146 26 160 40 160 54C140 44 118 48 98 58C76 68 58 78 46 92Z', x, [104, 36, 110, 62], .85) + k.fade('M46 92C48 66 72 46 112 34C78 38 48 52 40 78Z', z, [70, 56, 58, 44], .85) + k.fade('M156 94C152 70 136 52 100 44C126 44 152 54 162 78Z', z, [140, 62, 148, 48], .7) + k.fade('M100 61C74 62 56 74 50 92C50 74 66 58 96 54C130 56 146 70 150 92C146 74 126 62 100 61Z', z, [100, 62, 100, 50], .6) + rim(k, d, 42))
        + `<ellipse cx="103" cy="42" rx="11" ry="13" fill="${k.lin([110, 30, 96, 54], `0 ${GOLD[0]},.5 ${GOLD[1]},1 ${GOLD[2]}`)}"/><ellipse cx="103" cy="42" rx="7" ry="9" fill="${k.rad([106, 37, 11, 13], '0 #D9FFFB,.5 #52ABA0,1 #1F4F4C')}"/>`;
    },
  },
];
const scarf = (a, b, c) => [mix(a, '#FFFFFF', .25), mix(a, b, .35), mix(b, c, .55)];
const CURLS = [[52, 60, 17], [60, 36, 18], [80, 20, 18], [104, 15, 18], [128, 22, 18], [145, 40, 18], [152, 64, 17], [46, 84, 15], [156, 88, 15], [50, 106, 13], [152, 110, 13]];
function curls(k, p, front) {
  const H = p.H, ball = k.def(id => `<radialGradient id="${id}" cx=".68" cy=".26" r=".85">${stops(`0 ${H.hi},.3 ${mix(H.md, H.hi, .4)},.62 ${H.md},1 ${H.dk}`)}</radialGradient>`), dark = k.def(id => `<radialGradient id="${id}" cx=".7" cy=".3" r=".9">${stops(`0 ${H.md},.7 ${H.dk},1 ${H.dk}`)}</radialGradient>`);
  const put = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${x > 74 ? ball : dark}"/>`;
  return front ? [[62, 60, 14], [78, 48, 15], [98, 44, 16], [119, 48, 15], [137, 60, 14]].map(c => put(...c)).join('') : `<ellipse cx="100" cy="66" rx="52" ry="50" fill="${H.dk}"/>` + CURLS.map(c => put(...c)).join('');
}
function pigeon(k) {
  const b = 'M62 22C62 12 70 5 78 6C88 7 90 15 94 20C108 18 124 24 134 34L160 40L132 48C116 54 90 52 78 44C68 38 63 30 62 22Z';
  return k.line('M96 48V56M108 48V56M92 57H100M104 57H112', 2.8, '#E8604E') + k.p(b, k.lin([120, 14, 84, 52], '0 #DDF3F0,.45 #8DBDB8,1 #3F7370')) + k.in(b, k.fade('M60 16C74 14 88 20 92 32C88 42 80 44 74 40C64 34 60 26 60 16Z', '#B65C9A', [78, 40, 74, 14], .85) + k.fade('M62 24C72 24 82 28 88 36C84 42 78 42 72 38C66 34 63 30 62 24Z', '#5CF5DF', [84, 40, 70, 26], .7) + k.p('M94 28C108 22 124 28 136 38C124 46 106 48 96 42C92 38 91 32 94 28Z', k.lin([124, 26, 100, 46], '0 #F1FBF9,.6 #A9D3CE,1 #5D9490')) + k.fade('M112 26C118 32 119 40 115 46L121 45C125 39 123 32 118 27ZM125 31C129 36 129 41 126 45L131 43C134 39 133 36 130 33Z', INK, [112, 0, 132, 0], .9))
    + k.p('M62 18L50 21C53 24 58 25 63 23Z', '#FFBE4D') + '<circle cx="73" cy="16" r="4.600" fill="#FFF8EC"/><circle cx="72.500" cy="16.800" r="2.300" fill="#140709"/>' + k.p('M67.500 15.500C70 10.500 76 10.500 78.500 15.500Z', '#5D9490');
}
const hoops = k => { const h = `<ellipse cx="47" cy="133" rx="12" ry="14" fill="none" stroke="${k.lin([36, 122, 58, 146], `0 ${GOLD[1]},.5 ${GOLD[2]},1 ${GOLD[1]}`)}" stroke-width="4"/>`; return h + flip(h.replace(/stroke="[^"]+"/, `stroke="${k.lin([36, 122, 58, 146], `0 ${GOLD[1]},.4 ${GOLD[0]},1 ${GOLD[1]}`)}"`)); };
const drops = k => { const one = `<circle cx="48" cy="132" r="13" fill="#FF6B57"/><circle cx="48" cy="132" r="9" fill="#FFBE4D"/><circle cx="48" cy="132" r="5" fill="${PAPER}"/>`; return one + k.fade('M35 132a13 13 0 0 1 13 -13v26a13 13 0 0 1 -13 -13Z', '#6B1422', [35, 0, 52, 0], .5) + flip(one); };

// ───────────────────────── a player
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
function mix(a, b, t) { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
const ARCH = 'M10 108A90 90 0 0 1 190 108V172A26 26 0 0 1 164 198H36A26 26 0 0 1 10 172Z', FRAME = 'M-60 -60H260V108H190V172A26 26 0 0 1 164 198H36A26 26 0 0 1 10 172V108H-60Z';
// the dead go turquoise: every colour is printed again in one ink
const DUO = ['#0B2224', '#133636', '#1B4644', '#275B57', '#32736D', '#418F86', '#5BB3AA', '#8FDDD5'];
const duo = c => { const [r, g, b] = hex(c), l = Math.pow((r * .3 + g * .59 + b * .11) / 255, .95) * 6.999, i = Math.floor(l); return mix(DUO[i], DUO[i + 1], l - i); };

function person(code) {
  const d = [...String(code).padEnd(4, '0')].map(x => parseInt(x, 36) || 0).map((v, i) => v % PARTS[i]), h = HEADS[d[3]];
  const p = { O: OUTFIT[d[0]], E: EYES[d[1]], m: h.her && FUZZ.has(d[2]) ? HERS[d[2]] : d[2], h, S: SKIN[h.skin], H: HAIR[h.hair], J: JAW[h.jaw], N: NOSE[h.nose], her: !!h.her, wrap: h.wrap };
  p.head = skull(p.J); p.dy = p.N[1] - 118; return p;
}

function portrait(k, p, { mood = 'calm', marks = [] } = {}) {
  const has = m => marks.includes(m), { E, h } = p, spec = E.glasses, hurt = mood === 'ouch', dead = mood === 'dead', smug = mood === 'smug';
  const state = !spec ? '' : hurt || dead || has('soot') || has('slipper') ? 'crooked' : smug && spec !== 'reading' ? 'low' : 'on';
  const both = f => f(k, p, 78) + f(k, p, 122);
  let eyes;
  if (dead) eyes = brows(k, p, [5, -6], [5, -6]) + both(shut);
  else if (hurt) eyes = brows(k, p, [-2, 16], [11, -8]) + squeezed(k, p, 78) + shocked(k, p, 122);
  else if (smug) eyes = brows(k, p, [-2, 8], [10, -8]) + (E.lidded ?? '') + eye(k, p, 78, { open: 0, look: [5, 1], ...(E === EYES[9] ? { lid: [T[9], T[4]], lash: 4.2 } : {}) }) + eye(k, p, 122, { open: 1, look: [5, 1], ...(E === EYES[9] ? { lid: [T[10], T[5]], lash: 4.2 } : {}) });
  else eyes = E.draw ? E.draw(k, p) : state === 'on' ? '' : brows(k, p, [2, 0], [6, -4]) + eye(k, p, 78, { open: 5, r: 6 }) + eye(k, p, 122, { open: 8, r: 6 });
  if (E === EYES[3] && !dead) eyes = (hurt ? brows(k, p, [60, 0], [11, -8]) + shocked(k, p, 122) : smug ? brows(k, p, [60, 0], [9, -6]) + eye(k, p, 122, { open: 1, look: [5, 1] }) : '') + (hurt || smug ? patch(k) : eyes);
  const g = spec ? at({ on: 'translate(0 0)', low: 'translate(0 15)', crooked: 'translate(3 13) rotate(14 100 96)' }[state], glasses(k, spec)) : '';
  const up = smug ? 5 : 0;
  let mouth = MOUTHS[p.m](k, p, up);
  if (hurt) mouth = grimace(k) + (FUZZ.has(p.m) ? (p.m === 5 ? '' : '') : '');
  return (has('soot') ? singed(k, p) : '') + (h.back?.(k, p) ?? '') + body(k, p)
    + (h.ears || h.kind === 'hat' ? ear(k, p, 0) + ear(k, p, 1) : '')
    + skin(k, p) + nose(k, p) + (has('soot') ? soot(k, p) : '')
    + at(`translate(0 ${p.dy})`, hurt && FUZZ.has(p.m) ? (p.m === 5 ? MOUTHS[5](k, p, 0) + at('translate(0 3)', grimace(k, .8)) : at('translate(0 6)', grimace(k, .85)) + at('translate(0 -4) rotate(7 100 134)', MOUTHS[p.m](k, { ...p, S: { ...p.S } }, 0).replace(/^/, ''))) : mouth)
    + (has('slipper') ? sole(k, p) : '')
    + eyes + h.front(k, p) + (h.hoops ? hoops(k) : '') + (h.drops ? drops(k) : '') + g + marksOn(k, p, has);
}
const grimace = (k, s = 1) => at(`translate(100 141) scale(${s}) translate(-100 -141)`, k.p('M80 134C88 128 112 126 121 131C125 138 122 149 112 151C100 153 88 152 82 148C77 144 77 138 80 134Z', '#3A0D16') + k.p('M83 135C92 130.500 110 129 119 133C120 136 119 138 118 139.500C106 138 95 139 82 141.500C81 139 81.500 137 83 135Z', '#FFFFFF') + k.p('M82.500 143.500C95 141 106 140 118 141.500C117.500 145 115 148 111.500 148.500C100 150 90 149.500 84.500 147C83 146 82.500 145 82.500 143.500Z', '#E4F2EF') + k.line('M92 131.500V139M101 130.500V138.500M110 130.500V138.500M93 142V149M102 141V149.500M110 141V148.500', 1.6, '#8FB4B0'));

export function face(code, { mood = 'calm', marks = [], bare = false } = {}) {
  const k = new Kit(), p = person(code), inner = portrait(k, p, { mood, marks });
  const [a, b] = p.O.arch, bg = bare ? '' : k.p(ARCH, k.lin([160, 18, 40, 200], `0 ${a},1 ${b}`));
  const s = bg + `<g clip-path="${k.clip(bare ? 'M-60 -60H260V200H-60Z' : FRAME)}">${inner}</g>`;
  const svg = `<svg class="face" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" overflow="visible" aria-hidden="true"><defs>${k.defs}</defs>${s}</svg>`;
  return mood === 'dead' ? svg.replace(/#[0-9a-f]{6}\b/gi, duo) : svg;
}

// ───────────────────────── the things that fly, each in a 100×100 box
const SOLE = 'M50 3C67 3 75 18 73 37C71 50 71 62 71 75C71 90 63 97 50 97C37 97 29 90 29 75C29 62 28 50 26 37C24 18 33 3 50 3Z', STRAP = 'M20 44C30 26 70 26 80 44L77 63C64 52 36 52 23 63Z';
const THINGS = {
  slipper: k => at('rotate(24 50 50)', k.p(SOLE, k.lin([72, 10, 26, 92], '0 #418F86,1 #0F3435'), 'transform="translate(-4 4)"') + k.p(SOLE, k.lin([72, 6, 30, 96], '0 #C9F6F1,.4 #75CCC3,1 #32736D')) + k.fade('M50 9C62 9 68 20 66 36C60 32 40 32 34 38C32 20 38 9 50 9Z', '#275B57', [40, 30, 66, 12], .35) + k.fade('M23 63C36 52 64 52 77 63L75 72C64 62 36 62 25 72Z', INK, [50, 56, 50, 74], .6)
    + k.p(STRAP, k.lin([78, 34, 24, 62], '0 #FF9A7F,.5 #FF6B57,1 #A3232F')) + k.line('M22.500 50C34 35 66 35 78 50', 4.6, '#FFBE4D') + k.line('M23.500 57C36 44 64 44 77 57', 2.6, '#FFF3D2') + `<circle cx="50" cy="34" r="6" fill="${k.rad([52, 32, 7], `0 ${GOLD[0]},.5 ${GOLD[1]},1 ${GOLD[2]}`)}"/>`),
  knife: (k, cut) => { const B = cut ? 'M41 40H60L59 74H42.500Z' : 'M41 40H60C60 62 60 76 50 98C43 86 41 66 41 40Z'; return k.p('M42 6C44 1 57 1 59 6C61 16 57 24 60 35H41C44 24 40 16 42 6Z', k.lin([60, 6, 40, 30], '0 #FF9A7F,.45 #DB3F3D,1 #6B1422')) + '<circle cx="50.500" cy="12" r="2.400" fill="#FFD98A"/><circle cx="50.500" cy="26" r="2.400" fill="#FFD98A"/>' + k.p(B, k.lin([60, 50, 41, 60], '0 #FFFFFF,.45 #D9F1EE,.5 #7FB4AE,1 #3B7470')) + k.fade('M44 42H49V78C46 70 44 58 44 42Z', '#143B3B', [44, 0, 50, 0], .35) + k.p('M34 34H67C70 34 70 41 67 41H34C31 41 31 34 34 34Z', k.lin([68, 34, 32, 41], `0 ${GOLD[0]},.5 ${GOLD[1]},1 ${GOLD[2]}`)); },
  gun: k => at('rotate(-8 50 50)', k.line('M39 55C39 72 57 72 58 54', 4.6, '#275B57') + k.line('M48 55C49 60 47 64 44 65', 4, '#143B3B')
    + k.p('M14 36C20 32 30 34 38 38L36 56C32 68 31 80 30 92C24 97 10 96 5 90C7 76 12 62 17 54C12 48 10 40 14 36Z', k.lin([36, 44, 8, 88], '0 #FFB27A,.45 #C96A1F,1 #5E2412')) + `<circle cx="20" cy="76" r="4" fill="${GOLD[1]}"/>`
    + k.p('M16 30C20 25 32 24 40 26H95C98 26 98 40 95 40H64V54C56 58 42 58 34 54C26 52 18 46 15 40C13 36 13 33 16 30Z', k.lin([60, 24, 56, 58], '0 #E9FFFC,.3 #7ED6CD,.7 #32736D,1 #143B3B')) + k.p('M88 26V20C90 18 94 19 95 26Z', '#275B57') + k.p('M16 30C12 24 8 22 6 18C12 16 20 20 24 26Z', '#32736D')
    + k.p('M38 28H61C64 28 64 53 61 53H38C35 53 35 28 38 28Z', k.lin([50, 28, 50, 53], '0 #FFFFFF,.35 #A6F2EA,.75 #418F86,1 #1F4F4C')) + k.line('M44 32V49M50 32V49M56 32V49', 2.6, '#1F4F4C', 'opacity=".6"') + k.line('M66 30H92', 2.4, '#FFFFFF', 'opacity=".8"')),
  grenade: k => { const b = 'M48 28C70 26 84 42 83 62C82 82 68 96 48 96C28 96 14 82 13 62C12 42 28 26 48 28Z'; return k.p(b, k.rad([60, 48, 56, 56], '0 #FFB09C,.28 #FF6B57,.68 #C22C3A,1 #5F1020')) + k.in(b, k.line('M30 26C18 48 18 76 32 98M48 26V98M66 26C78 48 78 76 64 98M10 50C34 58 62 58 86 50M10 74C34 82 62 82 86 74', 3, '#6B1422', 'opacity=".55"') + k.spray(64, 44, 13, 9, '#FFFFFF', .85, -30) + k.p(b, k.lin([13, 0, 28, 0], `0 ${T[9]} .8,.4 ${T[7]} .3,1 ${T[7]} 0`)))
    + k.p('M34 30L30 15L41 21L48 11L55 21L66 15L62 30C54 34 42 34 34 30Z', k.lin([64, 16, 34, 30], `0 ${GOLD[0]},.45 ${GOLD[1]},1 ${GOLD[2]}`)) + k.p('M50 8C62 4 76 10 84 22C92 34 94 48 92 60L85 59C86 46 82 34 75 26C68 19 58 17 50 18Z', k.lin([90, 20, 56, 20], '0 #C9F6F1,.5 #52ABA0,1 #275B57')) + `<circle cx="30" cy="11" r="8.500" fill="none" stroke="${GOLD[1]}" stroke-width="3.600"/>` + k.line('M38 12L50 13', 3.6, GOLD[2]); },
  tomato: k => { const b = 'M50 28C74 18 94 36 92 58C90 82 72 95 50 95C28 95 10 82 8 58C6 36 26 18 50 28Z'; return k.p(b, k.rad([64, 46, 60, 58], '0 #FFB09C,.3 #FF5B47,.7 #C92A32,1 #6B1422')) + k.spray(68, 42, 13, 8, '#FFFFFF', .85, 24) + k.p('M50 32C42 24 32 24 25 28C32 30 36 34 38 42C42 38 46 36 50 36C54 36 58 38 62 42C64 34 68 30 75 28C68 24 58 24 50 32Z', '#637B25') + k.line('M50 30C50 22 53 16 58 13', 5, '#9DB53C'); },
  rose: k => k.line('M50 52C48 70 52 84 46 97', 4.600, '#637B25') + k.p('M49 78C60 66 74 66 80 72C72 82 60 84 49 78Z', '#9DB53C') + k.p('M50 6C70 4 82 18 78 36C74 52 62 58 50 58C38 58 26 52 22 36C18 18 30 4 50 6Z', k.rad([60, 22, 40, 42], '0 #FFB09C,.35 #F0584E,1 #8E1A2C')) + k.fade('M28 26C40 38 62 38 74 22C72 40 60 48 50 48C38 48 28 40 28 26Z', '#6B1422', [50, 34, 50, 50], .7) + k.fade('M40 16C48 10 60 12 62 20C58 28 46 28 40 16Z', '#6B1422', [50, 26, 50, 12], .7),
};
// ───────────────────────── what they leave behind
const smoke = (k, x, y, s = 1) => k.line(`M${x} ${y}c${-7 * s} ${-9 * s} ${8 * s} ${-14 * s} ${1 * s} ${-24 * s}c${-6 * s} ${-9 * s} ${6 * s} ${-13 * s} ${3 * s} ${-21 * s}`, 5 * s, k.lin([0, y, 0, y - 46 * s], '0 #FFFFFF 1,.45 #A9C9C6 .9,1 #6B8C8A 0'));
const hole = (k, x, y, r = 5.4) => `<circle cx="${x}" cy="${y}" r="${r + 2.4}" fill="${k.rad([x, y, r + 2.4], `0 ${INK},.7 ${INK},1 ${INK} 0`)}"/><circle cx="${x}" cy="${y}" r="${r}" fill="#080D10"/>` + k.line(`M${x - r + .5} ${y + 1.500}a${r} ${r} 0 0 0 ${r * 1.7} ${r * .5}`, 1.8, '#FFE9C9');
const sole = (k, p) => k.in(p.head, at(`translate(70 ${118 + p.dy * .3}) rotate(-24) scale(.6) translate(-50 -50)`, k.p(SOLE, '#D8353A', 'opacity=".72"') + k.line('M34 20H66M31 30H69M31 41H69M32 52H68M33 63H67M33 74H67M36 85H64', 4, p.S.hi, 'opacity=".75"') + k.line(SOLE, 3.4, '#8E1A2C', 'opacity=".6"')));
const smudge = (k, x, y, a, b, r) => k.spray(x, y, a, b, '#23393A', .8, r) + k.spray(x + a * .5, y + b * .5, a * .5, b * .5, '#23393A', .7, r);
const soot = (k, p) => k.in(p.head, smudge(k, 70, 108, 17, 9, 30) + smudge(k, 134, 114, 15, 8, -28) + smudge(k, 118, 70, 19, 7, -8) + smudge(k, 101, 116, 8, 7, 0) + smudge(k, 96, 157, 17, 6, 6));
const singed = (k, p) => p.h.kind === 'cloth' ? '' : p.h.kind !== 'hair' ? smoke(k, 52, 22, .8) + smoke(k, 150, 20, .8) : [[-62, 58], [-40, 66], [-18, 72], [4, 74], [26, 70], [50, 62]].map(([a, l]) => at(`translate(100 62) rotate(${a})`, k.p(`M-11 0L${a > 0 ? 5 : -5} ${-l - 14}L11 0Z`, k.lin([0, 0, 0, -l - 14], `0 ${p.H.dk},.7 ${p.H.dk},1 #FF7A4D`)))).join('') + smoke(k, 36, 26, .8) + smoke(k, 164, 28, .8);
const splat = (k, p) => at(`translate(0 ${p.h.kind === 'cloth' || p.h.kind === 'hat' ? 34 : 6})`, k.fade('M96 60C120 50 146 56 152 72C166 74 164 88 152 90C154 106 150 118 146 118C141 118 142 104 138 98C134 104 135 128 129 128C123 128 126 104 120 98C112 104 98 98 98 88C84 88 80 74 92 70C90 64 92 62 96 60Z', '#5F1020', [120, 80, 112, 134], .5) + k.p('M96 56C120 46 146 52 152 68C166 70 164 84 152 86C154 102 150 114 146 114C141 114 142 100 138 94C134 100 135 124 129 124C123 124 126 100 120 94C112 100 98 94 98 84C84 84 80 70 92 66C90 60 92 58 96 56Z', k.rad([136, 60, 50, 56], '0 #FF9A7F,.35 #F0473F,1 #A81F2C')) + k.spray(134, 62, 12, 5, '#FFFFFF', .85, 12) + [[108, 70], [120, 78], [138, 76], [112, 84], [144, 70]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2" ry="3.200" fill="#FFD98A" transform="rotate(30 ${x} ${y})"/>`).join('') + '<circle cx="78" cy="58" r="4" fill="#D8353A"/><circle cx="168" cy="54" r="3" fill="#D8353A"/>');
function marksOn(k, p, has) {
  const h = p.h, stick = h.kind === 'hat' || h.kind === 'hair';
  return (has('splat') ? splat(k, p) : '')
    + (has('shot') ? (h.holes ?? [[42, 172], [60, 186], [150, 180]]).map(([x, y], i) => hole(k, x, y) + smoke(k, x, y - 4, i === 1 ? .8 : .6)).join('') : '')
    + (has('knife') ? at(stick ? 'translate(134 40) rotate(34) scale(.86) translate(-50 -73)' : 'translate(163 188) rotate(5) scale(.8) translate(-50 -73)', THINGS.knife(k, 1) + k.p('M36 73C42 69 59 69 65 73C59 77 42 77 36 73Z', INK, 'opacity=".75"')) : '');
}
/** What a slipper knocks out of place: glasses, a hat or nothing. */
export const wears = code => { const p = person(code); return p.E.glasses ? 'glasses' : p.h.kind === 'hat' ? 'hat' : ''; };
/** Where a knife stays in this one: its middle and its size as parts of the picture, and how it leans. The same as in marksOn(). */
export const knifeAt = code => (['hat', 'hair'].includes(person(code).h.kind) ? { x: 0.725, y: 0.118, size: 0.43, lean: 34 } : { x: 0.823, y: 0.848, size: 0.4, lean: 5 });
export function item(kind) {
  const k = new Kit(), s = (THINGS[kind] ?? THINGS.slipper)(k);
  return `<svg class="item" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" overflow="visible" aria-hidden="true"><defs>${k.defs}</defs>${s}</svg>`;
}
/** A character. way: 'card' in the hand of a player, where every character has the same colours, so that nobody can tell
 *  them apart from across the room; 'small' for lists: one head, no rings. */
export function role(id, way) { return `<svg viewBox="${way === 'small' ? '34 62 232 232' : '0 0 300 340'}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${roleArt(id, way)}</svg>`; }
const ROLES = {
  citizen: ['0170', '0411'], mafia: ['1060', '1066'], boss: ['1000'], doctor: ['3a77'], detective: ['2232'],
  son: ['1536'], bomber: ['1421'], forger: ['1a81'], hush: ['1675'], spy: ['1510'], eye: ['1249'],
  helper: ['2a11'], witch: ['5244'], sniper: ['8632'], inspector: ['2a90'], avenger: ['8656'], hero: ['0826'], mayor: ['6a03'], prince: ['7036'], tough: ['5665'], sick: ['691b'],
  brother: ['5106', '5121'], beholder: ['641a'], granny: ['8a94'], trouble: ['7227'], power: ['2162'], dog: ['5801'], goat: ['3475'], suspect: ['8260'], cursed: ['9696'], sleeper: ['6972'],
  ghost: ['391b'], fool: ['2427'], dove: ['3727'], matchmaker: ['704c'], mimic: ['4590'], traitor: ['4280'], killer: ['4655'], rascal: ['4221'],
};
/** Behind a character: turquoise for the village, red for the mafia, violet for those who play for themselves. night, sun, rings, small. */
const SIDES = {
  town: ['0 #275B57,1 #0B2224', '0 #FFF3C4,.5 #FFBE4D,1 #FF6B57', '#8CE8DF', '#418F86', '0 #97EBE4,1 #32736D'],
  mafia: ['0 #8E1A2C,1 #3A0E1A', '0 #FFD98A,.5 #FF8A5C,1 #D8353A', '#FFB09C', '#5F1020', '0 #FF9A7F,1 #C92B34'],
  solo: ['0 #4A35A8,1 #1A1244', '0 #FFE9B8,.5 #FF9FB0,1 #8E6BFF', '#C9B8FF', '#3A2A86', '0 #C3B2FF,1 #5B3FD6'],
};
/** What the later characters have in the hand: their sign, on a coin. */
const medal = id => at('translate(232 272)', `<circle r="47" fill="#0B2224"/><circle r="43" fill="none" stroke="${GOLD[1]}" stroke-width="6"/><g transform="translate(-28.800 -28.800) scale(2.400)" color="#F1FBF9" fill="#F1FBF9">${glyph(id)}</g>`);
function roleArt(id, way) {
  const k = new Kit(), small = way === 'small', card = way === 'card', side = SIDES[card ? 'town' : team(id)], who = (ROLES[id] ?? ROLES.citizen).map(c => (card ? `0${c.slice(1)}` : c));
  const bg = k.p('M0 0H300V340H0Z', k.lin([240, 0, 60, 340], side[0])) + `<circle cx="150" cy="170" r="122" fill="${k.lin([150, 48, 150, 292], side[1])}"/>`;
  const rings = [[136, '#FFBE4D'], [152, '#FF6B57'], [168, side[2]], [184, side[3]]].map(([q, c]) => `<circle cx="150" cy="170" r="${q}" fill="none" stroke="${c}" stroke-width="11"/>`).join('');
  const prop = { citizen: at('translate(150 298) scale(.74)', '<ellipse cx="0" cy="40" rx="44" ry="10" fill="#F1FBF9"/><ellipse cx="0" cy="38" rx="30" ry="6" fill="#8CE8DF"/>' + k.p('M-24 -42H24C22 -22 13 -14 13 0C13 16 25 20 22 38H-22C-25 20 -13 16 -13 0C-13 -14 -22 -22 -24 -42Z', '#FFFFFF', 'opacity=".55"') + k.p('M-22 -30H22C20 -18 12 -12 12 0C12 16 23 20 20 35H-20C-23 20 -12 16 -12 0C-12 -12 -20 -18 -22 -30Z', k.lin([20, -30, -20, 36], '0 #FF8A3C,.5 #C43A1C,1 #6B1422')) + k.line('M16 -36C14 -20 7 -12 8 0', 3, '#FFFFFF', 'opacity=".8"')),
    doctor: at('translate(-20 30) scale(1.7)', k.line('M50 70C74 56 126 56 150 70', 8, '#F1FBF9') + `<circle cx="100" cy="52" r="19" fill="${k.lin([112, 34, 88, 70], '0 #FFFFFF,.4 #C9F6F1,.75 #52ABA0,1 #275B57')}" stroke="${GOLD[1]}" stroke-width="3"/><circle cx="100" cy="52" r="4.500" fill="#0B2224"/>`),
    detective: at('translate(216 262)', k.line('M26 26L64 66', 15, '#FF6B57') + `<circle r="40" fill="#C9F6F1" fill-opacity=".45" stroke="${GOLD[1]}" stroke-width="9"/>` + k.line('M-20 -14C-14 -24 -2 -28 8 -26', 6, '#FFFFFF')) }[id] ?? (id === 'mafia' || id === 'boss' ? '' : medal(id));
  const one = (c, x, y, s) => { const q = person(c); return at(`translate(${x} ${y}) scale(${s})`, portrait(k, q, { mood: 'calm' })); };
  if (small) {
    const back = k.p('M0 0H300V340H0Z', k.lin([240, 40, 60, 300], side[4])), head = one(who[0], 6, 56, 1.44);
    return `<defs>${k.defs}</defs>${back}${head}${id === 'citizen' ? '' : at('translate(26 40) scale(.84)', prop)}`;
  }
  const art = who.length === 2 ? one(who[0], -22, 116, 1.12) + one(who[1], 98, 116, 1.12) : one(who[0], -20, 30, 1.7) + '';
  return `<defs>${k.defs}</defs>${bg.replace('<circle', rings + '<circle')}${art}${prop}`;
}
const WORDS = [{"d": "M119 -12Q93 -49 93 -107Q93 -134 98 -174Q102 -213 110 -262Q117 -310 126 -363Q135 -416 144 -468Q154 -521 163 -570Q168 -598 172 -622L116 -702Q160 -734 208 -754Q257 -775 308 -775Q352 -775 370 -758Q388 -740 388 -704Q388 -680 382 -644Q375 -607 365 -562Q355 -516 344 -464Q332 -413 322 -358Q312 -302 306 -246Q299 -191 299 -138Q299 -137 299 -136H479Q479 -136 479 -136Q480 -136 480 -136H600V-138Q600 -170 604 -197Q609 -224 616 -248Q622 -272 628 -295Q635 -318 640 -342Q644 -365 644 -391Q644 -419 638 -444Q633 -468 623 -481Q667 -504 710 -517Q752 -530 786 -530Q825 -530 842 -512Q858 -493 858 -459Q858 -432 850 -400Q843 -368 832 -334Q822 -301 814 -268Q807 -236 807 -208Q807 -172 824 -154Q840 -136 874 -136H960Q960 -136 960 -136Q961 -136 961 -136H1090Q1089 -142 1088 -148Q1085 -175 1085 -204Q1085 -292 1110 -365Q1136 -438 1184 -492Q1232 -546 1300 -576Q1368 -605 1452 -605Q1518 -605 1570 -589Q1622 -573 1658 -550Q1694 -526 1715 -504Q1736 -483 1741 -472Q1741 -456 1737 -432Q1733 -408 1726 -378Q1720 -347 1712 -313Q1704 -279 1696 -242Q1688 -206 1682 -169Q1675 -132 1671 -97L1591 25H935Q935 25 935 25Q934 25 934 25H832Q783 25 760 -0Q751 -11 745 -27H737L703 25H454Q454 25 454 25Q453 25 453 25H414Q374 25 332 18Q311 14 286 6Q277 10 268 13Q235 25 203 25Q145 25 119 -12ZM1900 -12Q1874 -49 1874 -107Q1874 -134 1878 -174Q1883 -213 1890 -262Q1898 -310 1907 -363Q1916 -416 1926 -468Q1935 -521 1944 -570Q1949 -598 1953 -622L1897 -702Q1941 -734 1990 -754Q2038 -775 2089 -775Q2133 -775 2151 -758Q2169 -740 2169 -704Q2169 -680 2162 -644Q2156 -607 2146 -562Q2136 -516 2124 -464Q2113 -413 2103 -358Q2093 -302 2086 -246Q2080 -191 2080 -138Q2080 -137 2080 -136H2260Q2260 -136 2260 -136Q2261 -136 2261 -136H2329Q2360 -136 2382 -146Q2404 -157 2418 -173Q2431 -189 2434 -203L2479 -478Q2529 -522 2576 -550Q2624 -578 2674 -592Q2724 -605 2780 -605Q2874 -605 2942 -572Q3011 -538 3049 -476Q3087 -414 3087 -329Q3087 -262 3062 -198Q3038 -133 2990 -76Q2942 -19 2872 25H2503L2489 -27H2481Q2473 -11 2448 7Q2422 25 2382 25H2235Q2235 25 2235 25Q2234 25 2234 25H2195Q2155 25 2113 18Q2092 14 2067 6Q2058 10 2050 13Q2016 25 1984 25Q1926 25 1900 -12ZM2621 -136H2799Q2810 -145 2824 -160Q2850 -189 2870 -234Q2890 -279 2890 -334Q2890 -383 2867 -414Q2844 -444 2783 -444Q2738 -444 2698 -428Q2680 -420 2665 -412L2621 -136ZM1478 -136Q1481 -159 1485 -185Q1491 -223 1499 -261Q1507 -299 1515 -335Q1523 -371 1530 -402Q1533 -415 1536 -426Q1522 -433 1502 -438Q1471 -444 1448 -444Q1397 -444 1360 -414Q1323 -384 1302 -332Q1282 -279 1282 -209Q1282 -190 1284 -173Q1285 -156 1288 -142Q1288 -139 1289 -136H1478ZM1401 -716Q1377 -738 1377 -772Q1377 -824 1412 -856Q1446 -887 1498 -887Q1539 -887 1564 -866Q1588 -844 1588 -809Q1588 -758 1554 -726Q1519 -695 1466 -695Q1425 -695 1401 -716ZM453 276Q429 254 429 220Q429 168 464 136Q498 105 550 105Q591 105 616 126Q640 148 640 183Q640 234 606 266Q571 297 518 297Q477 297 453 276ZM679 276Q655 254 655 220Q655 168 690 136Q724 105 776 105Q817 105 842 126Q866 148 866 183Q866 234 832 266Q797 297 744 297Q703 297 679 276Z", "b": [93, -887, 3087, 297]}, {"d": "M977 -136Q979 -156 982 -186Q989 -234 1000 -297Q1010 -360 1022 -427Q1033 -494 1044 -554Q1051 -592 1056 -622L1000 -702Q1043 -733 1091 -754Q1139 -775 1191 -775Q1235 -775 1254 -758Q1272 -740 1272 -704Q1272 -680 1266 -644Q1259 -609 1249 -564Q1239 -520 1228 -467Q1217 -414 1207 -355Q1199 -308 1193 -258Q1193 -251 1192 -246Q1190 -226 1190 -210Q1190 -176 1206 -156Q1222 -136 1256 -136H1377Q1377 -136 1377 -136Q1378 -136 1378 -136H1937Q1935 -149 1932 -162Q1924 -199 1910 -230Q1895 -261 1878 -286Q1860 -312 1841 -332Q1823 -326 1790 -322Q1756 -318 1727 -318Q1682 -318 1642 -328Q1601 -338 1568 -357Q1534 -376 1510 -402Q1486 -428 1472 -460Q1459 -491 1459 -527Q1459 -549 1464 -565Q1469 -581 1478 -600Q1534 -585 1608 -569Q1681 -553 1758 -539Q1836 -525 1906 -516Q1977 -508 2028 -508Q2070 -508 2106 -515Q2143 -522 2165 -538Q2188 -510 2199 -490Q2210 -471 2210 -436Q2210 -378 2176 -354Q2142 -331 2061 -330Q2083 -309 2099 -284Q2125 -245 2140 -204Q2141 -202 2142 -199L2142 -200Q2147 -188 2156 -173Q2164 -158 2183 -147Q2202 -136 2235 -136H2323Q2323 -136 2323 -136Q2324 -136 2324 -136H2392Q2423 -136 2445 -146Q2467 -157 2480 -173Q2494 -189 2497 -203L2542 -478Q2592 -522 2640 -550Q2687 -578 2737 -592Q2787 -605 2843 -605Q2937 -605 3006 -572Q3074 -538 3112 -476Q3150 -414 3150 -329Q3150 -262 3126 -198Q3113 -166 3096 -136H3218Q3218 -136 3218 -136Q3219 -136 3219 -136H3359Q3361 -156 3364 -186Q3371 -234 3382 -297Q3392 -360 3404 -427Q3415 -494 3426 -554Q3433 -592 3438 -622L3382 -702Q3425 -733 3473 -754Q3521 -775 3573 -775Q3617 -775 3636 -758Q3654 -740 3654 -704Q3654 -680 3648 -644Q3641 -609 3631 -564Q3621 -520 3610 -467Q3599 -414 3589 -355Q3579 -296 3572 -232Q3566 -167 3566 -98L3487 25H3193Q3193 25 3193 25Q3192 25 3192 25H2566L2552 -27H2544Q2536 -11 2510 7Q2485 25 2445 25H2298Q2298 25 2298 25Q2297 25 2297 25H2232Q2189 25 2166 -3Q2156 -14 2150 -27H2144L2110 25H1352Q1352 25 1352 25Q1351 25 1351 25H1232Q1183 25 1160 -0Q1151 -11 1145 -27H1138L1105 25H811Q811 25 811 25Q810 25 810 25H368Q275 25 206 -6Q138 -36 100 -96Q63 -155 63 -240Q63 -324 98 -391Q132 -458 192 -506Q252 -553 328 -578Q405 -604 489 -604Q557 -604 605 -589Q653 -574 684 -552Q714 -530 728 -507L664 -136H836Q836 -136 836 -136Q837 -136 837 -136H977ZM3780 -12Q3754 -49 3754 -107Q3754 -134 3758 -174Q3763 -213 3770 -262Q3778 -310 3787 -363Q3796 -416 3806 -468Q3815 -521 3824 -570Q3829 -598 3833 -622L3777 -702Q3821 -734 3870 -754Q3918 -775 3969 -775Q4013 -775 4031 -758Q4049 -740 4049 -704Q4049 -680 4042 -644Q4036 -607 4026 -562Q4016 -516 4004 -464Q3993 -413 3983 -358Q3973 -302 3966 -246Q3960 -191 3960 -138Q3960 -103 3964 -82Q3967 -62 3974 -50Q3981 -37 3991 -24Q3963 1 3930 13Q3896 25 3864 25Q3806 25 3780 -12ZM2862 -136Q2873 -145 2886 -160Q2913 -189 2933 -234Q2953 -279 2953 -334Q2953 -383 2930 -414Q2907 -444 2846 -444Q2801 -444 2762 -428Q2743 -420 2728 -412L2684 -136H2862ZM465 -136 518 -442Q506 -443 489 -443Q420 -443 368 -418Q317 -393 288 -346Q260 -299 260 -231Q260 -176 284 -156Q307 -136 368 -136H465ZM284 -716Q260 -738 260 -772Q260 -824 294 -856Q329 -887 381 -887Q422 -887 446 -866Q471 -844 471 -809Q471 -758 436 -726Q402 -695 349 -695Q308 -695 284 -716ZM510 -716Q486 -738 486 -772Q486 -824 520 -856Q555 -887 607 -887Q648 -887 672 -866Q697 -844 697 -809Q697 -758 662 -726Q628 -695 575 -695Q534 -695 510 -716ZM536 -433 537 -427Q537 -430 536 -433Z", "b": [63, -887, 4049, 25]}];
export function logo() {
  const k = new Kit(), [a, b] = WORDS, sa = .98, wa = (a.b[2] - a.b[0]) * sa, sb = .74, wb = (b.b[2] - b.b[0]) * sb, W = Math.max(wa, wb), ha = (a.b[3] - a.b[1]) * sa, hb = (b.b[3] - b.b[1]) * sb, P = 130;
  const w1 = `translate(${f1((W - wa) / 2 - a.b[0] * sa)} ${f1(-a.b[1] * sa)}) scale(${sa})`, w2 = `translate(${f1((W - wb) / 2 - b.b[0] * sb)} ${f1(ha + 96 - b.b[1] * sb)}) scale(${sb})`;
  const band = (w, c) => `<path d="${a.d}" transform="${w1}" stroke="${c}" stroke-width="${f1(w / sa)}"/><path d="${b.d}" transform="${w2}" stroke="${c}" stroke-width="${f1(w / sb)}"/>`;
  const vb = [-P, -P, W + 2 * P, ha + hb + 96 + 2 * P].map(f1), fire = k.lin([0, a.b[1], 0, a.b[3]], '0 #FFB04A,.34 #FF5A2B,.7 #F42A1A,1 #C90F20');
  return `<svg class="logo" viewBox="${vb.join(' ')}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="مافيا المحلة"><defs>${k.defs}</defs><g fill="none" stroke-linejoin="round">${band(236, '#FFBE4D')}${band(194, '#FF6B57')}${band(150, '#8CE8DF')}${band(108, '#418F86')}${band(66, '#143B3B')}</g><path d="${a.d}" transform="${w1}" fill="${fire}"/><path d="${b.d}" transform="${w2}" fill="#5CF5DF"/></svg>`;
}
