// «بدلات»: flat, big and tailored. Everything is drawn in code: big trapezoids, one gradient per shape (light from the
// upper left) and at most one darker plane. No outlines. See NOTES.md for the rules.
export const info = {
  id: 'suits', name: 'بدلات', title: 'Alexandria', text: 'Alexandria',
  colors: {
    paper: '#F1FBF9', ink: '#0B2224', ink2: '#143B3B', quiet: '#3B6663', neon: '#5CF5DF',
    turquoise: ['#97EBE4', '#65BDB5', '#32736D', '#275B57'], coral: ['#FF8A70', '#E2463C', '#8E1D28'], gold: ['#FFDC94', '#E9A32E', '#A5650F'],
  },
};

const INK = '#0B2224', INK2 = '#143B3B', WHITE = '#F7FFFD', NEON = '#5CF5DF', PAPER = '#F1FBF9';
const GOLD = ['#FFE3A3', '#E9A32E', '#A5650F'], STEEL = ['#F3FFFD', '#A9CFCB', '#5F8C89'], CORAL = ['#FF8A70', '#E2463C', '#9C2230'];

// ---------------------------------------------------------------- pens
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, t) => { const p = hex(a), q = hex(b); return `#${p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join('')}`; };
const LIGHT = [0.1, 0, 0.9, 1], DOWN = [0.35, 0, 0.65, 1];
let serial = 0;
/** One pen per picture: its gradients and clips get ids nobody else has. */
function Pen() {
  const u = `su${(serial++).toString(36)}`, defs = []; let n = 0;
  const id = () => `${u}-${(n++).toString(36)}`;
  return {
    g(stops, v = LIGHT) { const i = id(); defs.push(`<linearGradient id="${i}" x1="${v[0]}" y1="${v[1]}" x2="${v[2]}" y2="${v[3]}">${stops.map((c, k) => `<stop offset="${+(k / (stops.length - 1)).toFixed(3)}" stop-color="${c}"/>`).join('')}</linearGradient>`); return `url(#${i})`; },
    clip(d) { const i = id(); defs.push(`<clipPath id="${i}"><path d="${d}"/></clipPath>`); return `clip-path="url(#${i})"`; },
    /** Everything except the holes. */
    holes(list, box = '-40 -40 280 320') { const i = id(), [x, y, w, h] = box.split(' '); defs.push(`<mask id="${i}" maskUnits="userSpaceOnUse" x="${x}" y="${y}" width="${w}" height="${h}"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff"/>${list.map(([a, b, r]) => `<circle cx="${a}" cy="${b}" r="${r}" fill="#000"/>`).join('')}</mask>`); return `mask="url(#${i})"`; },
    get defs() { return defs.length ? `<defs>${defs.join('')}</defs>` : ''; },
  };
}
const P = (d, fill, more = '') => `<path d="${d}" fill="${fill}"${more ? ` ${more}` : ''}/>`;
const L = (d, w, c, more = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${more ? ` ${more}` : ''}/>`;
const O = (x, y, r, fill, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"${more ? ` ${more}` : ''}/>`;
const G = (t, s) => (s ? `<g transform="${t}">${s}</g>` : '');
const SHADE = (d, a = 0.2) => P(d, INK, `fill-opacity="${a}"`);
const LITE = (d, a = 0.25) => P(d, '#fff', `fill-opacity="${a}"`);
/** The same path on the other side of the axis x = 100, so that the light still comes from the left. Absolute commands only. */
const flip = d => d.replace(/([MLCQSTHV])([^MLCQSTHVZ]*)/g, (_, c, a) => {
  if (c === 'V') return c + a;
  const n = a.trim().split(/[\s,]+|(?=-)/).filter(Boolean).map(Number);
  return c + (c === 'H' ? n.map(x => 200 - x) : n.map((v, i) => (i % 2 ? v : +(200 - v).toFixed(2)))).join(' ');
});
/** A symmetric outline from its right half: start on the axis, cubic pieces, end on the axis. */
const sym = (s, segs) => {
  const pts = [s, ...segs.map(q => [q[4], q[5]])]; let d = `M${s.join(' ')}`;
  for (const q of segs) d += `C${q.join(' ')}`;
  for (let i = segs.length - 1; i >= 0; i--) { const q = segs[i], p = pts[i]; d += `C${200 - q[2]} ${q[3]} ${200 - q[0]} ${q[1]} ${200 - p[0]} ${p[1]}`; }
  return `${d}Z`;
};

// ---------------------------------------------------------------- colours of people
const SKINS = [
  ['#F8D3AE', '#DB9C6D', '#B26C45'], // 0 light olive
  ['#EDB98C', '#C48152', '#955432'], // 1 tan
  ['#D49A6A', '#A0633C', '#754125'], // 2 brown
  ['#AD7049', '#74432B', '#4E2A1A'], // 3 deep brown
  ['#FBCBB6', '#E09378', '#B96451'], // 4 rosy
  ['#A9F4EC', '#62BBB2', '#35807A'], // 5 turquoise
  ['#FFB19A', '#E8604A', '#B23C33'], // 6 coral
  ['#FFE09A', '#EDAA3E', '#BB771D'], // 7 amber
  ['#CBCCF8', '#8A86D8', '#5C559F'], // 8 lilac
];
const DEADSKIN = ['#E3EFEC', '#A3BDB9', '#73918D'];
export const COLORS = [
  { suit: ['#97EBE4', '#4AA39A', '#256059'], shirt: '#F7FFFD', tie: ['#FF8A70', '#CF372F'], skin: 1 },  // turquoise
  { suit: ['#3C7C7A', '#174445', '#0B2224'], shirt: '#E8F7F4', tie: ['#A6FFF3', '#3CB8A8'], skin: 0 },  // ink
  { suit: ['#FFA48C', '#E4513F', '#A42B2C'], shirt: '#FFF4EA', tie: ['#2B6361', '#0B2224'], skin: 5 },  // coral
  { suit: ['#FFE09A', '#EDA631', '#B87013'], shirt: '#FFFBF0', tie: ['#2F6B6B', '#143B3B'], skin: 3 },  // amber
  { suit: ['#A877C9', '#66348C', '#3A1957'], shirt: '#FBF3FF', tie: ['#FFDC94', '#E9A32E'], skin: 4 },  // plum
  { suit: ['#8DB4FF', '#3F66D6', '#203A8C'], shirt: '#F5F9FF', tie: ['#FFC58A', '#E87F3C'], skin: 2 },  // cobalt
  { suit: ['#C3D086', '#7B9142', '#485923'], shirt: '#FCFDF0', tie: ['#A93A4B', '#641A2A'], skin: 0 },  // olive
  { suit: ['#F6E3C6', '#CDA36C', '#8F6636'], shirt: '#FFFDF7', tie: ['#7A3B2A', '#40190F'], skin: 2 },  // camel
  { suit: ['#FFCAD6', '#EA83A0', '#AF4A70'], shirt: '#FFF7FA', tie: ['#7A3FA0', '#44205F'], skin: 7 },  // rose
  { suit: ['#D35A6D', '#8E1D34', '#520D1E'], shirt: '#FFF3F2', tie: ['#FFDC94', '#E9A32E'], skin: 8 },  // burgundy
];
const HAIR = { ink: ['#33595B', '#0D2426'], silver: ['#F6FCFA', '#A3BFBB'], chestnut: ['#96543A', '#46211A'], copper: ['#F08F4C', '#A4431F'], plum: ['#5B3E66', '#21142B'] };

// ---------------------------------------------------------------- the body: an enormous trapezoid with pagoda shoulders
const BODY = 'M100 108C117 108 127 111 137 115.500C152 122 168 124.500 183 120.500C193 118 199 123.500 198 133.500L188 244H12L2 133.500C1 123.500 7 118 17 120.500C32 124.500 48 122 63 115.500C73 111 83 108 100 108Z';
const SLEEVE_R = 'M159 122.400C157 146 159 180 156 244H188L198 133.500C199 123.500 193 118 183 120.500C175 122.600 167 123 159 122.400Z', FOLD_L = 'M41 123C42 150 40 186 43 244H37C36 200 35 150 41 123Z';
const COLLAR_L = 'M76 108C68 110 61 114 57 117L45 139L57 149L80 150Z', LAPEL_L = 'M64 146L23 137C28 168 58 200 100 226L100 200C86 180 76 158 72 130Z';
const NOTCH_L = 'M66 143L36 150C38 174 64 204 100 226L100 200C86 180 76 158 72 130Z';
const SHAWL_L = 'M76 108C64 112 52 120 47 131C40 150 62 194 100 228L100 204C86 184 74 158 74 124Z';
const VEE = 'M66 108H134L100 206Z', WING_L = 'M74 114L100 139L85 158L66 128Z';
const TIE = 'M94.500 151L105.500 151L114 196L100 214L86 196Z', KNOT = 'M89 138H111L106.500 153H93.500Z', TIE_DARK = 'M100 153H105.500L114 196L100 214Z';

/** Clothes. c is a palette entry; the picture is drawn down to y = 244 so that a role can show more of it. */
const CLOTHES = {
  suit(p, c, { lapel = LAPEL_L, collar = COLLAR_L, neck = 'tie', square = true, deep = false } = {}) {
    const [a, b, d] = c.suit, lo = mix(a, b, 0.55), out = [];
    out.push(cloth(p, [lo, mix(b, d, 0.15), d]));
    out.push(necks[neck](p, c));
    out.push(SHADE(shift(lapel, 2.500, 5), 0.2), SHADE(shift(flip(lapel), 2.500, 5), 0.2));
    if (collar) out.push(P(collar, p.g([mix(a, b, 0.3), b])), P(flip(collar), p.g([b, mix(b, d, 0.55)])));
    out.push(P(lapel, p.g(deep ? [b, mix(b, d, 0.7)] : [mix(a, '#ffffff', 0.12), mix(a, b, 0.75)])), P(flip(lapel), p.g(deep ? [mix(b, d, 0.5), d] : [mix(a, b, 0.45), mix(b, d, 0.35)])));
    if (square) out.push(P('M142 162L148 149L155 157L162 146L169 158Z', p.g([c.shirt, mix(c.shirt, c.tie[0], 0.35)])), P('M140 161L171 156.500V160.500L140 165Z', mix(b, d, 0.75)));
    return out.join('');
  },
  tux(p, c) { return CLOTHES.suit(p, c, { lapel: SHAWL_L, collar: '', neck: 'bow', deep: true }); },
  roll(p, c) { return CLOTHES.suit(p, c, { lapel: NOTCH_L, neck: 'roll', square: false }); },
  dish(p, c) { return CLOTHES.suit(p, c, { lapel: NOTCH_L, neck: 'dish' }); },
  wrap(p, c) { return CLOTHES.suit(p, c, { lapel: LAPEL_L, neck: 'none', square: false }); },
  /** A leather jacket: wide flaps, a slanted zip, a roll neck. */
  leather(p, c) {
    const [a, b, d] = c.suit, out = [cloth(p, [mix(a, b, 0.5), b, d]), necks.roll(p, c)];
    out.push(SHADE(shift('M70 118L38 142L62 176L100 236L118 200L84 150Z', 2, 5), 0.22));
    out.push(P('M134 118C146 122 160 130 164 144L138 172L112 232L88 214L122 156Z', p.g([mix(a, b, 0.75), d])));
    out.push(L('M126 146L94 216', 3.400, p.g(STEEL), 'stroke-dasharray="1.500 5"'));
    out.push(P('M66 118C54 122 40 130 36 145L64 170L82 192L100 206L84 156Z', p.g([mix(a, '#ffffff', 0.2), b])));
    out.push(O(46, 143, 2.600, p.g(STEEL)), O(154, 143, 2.600, p.g(STEEL)));
    return out.join('');
  },
  /** A linen shirt, collar open, braces. */
  linen(p, c) {
    const [a, b, d] = c.suit, out = [cloth(p, [a, mix(a, b, 0.7), mix(b, d, 0.35)])];
    out.push(P('M76 112H124L100 168Z', p.g([c.skin3[1], c.skin3[2]], DOWN)));
    out.push(P('M44 118.500L58 114L66 244H50Z', p.g([INK2, INK])), P(flip('M44 118.500L58 114L66 244H50Z'), p.g([INK2, INK])));
    out.push(SHADE('M99 168L103 168L106 244H99Z', 0.16));
    out.push(P('M78 109L100 166L84 160L58 134L66 116Z', p.g([mix(a, '#ffffff', 0.45), a])), P(flip('M78 109L100 166L84 160L58 134L66 116Z'), p.g([a, mix(a, b, 0.7)])));
    out.push(O(100, 182, 2.600, mix(b, d, 0.5)), P('M50 158H67L67.500 168H51Z', p.g(GOLD)), P(flip('M50 158H67L67.500 168H51Z'), p.g(GOLD)));
    return out.join('');
  },
  /** A waistcoat over a shirt with a tie. */
  vest(p, c) {
    const [a, b, d] = c.suit, pale = mix(c.shirt, a, 0.42), out = [cloth(p, [mix(pale, '#ffffff', 0.4), pale, mix(pale, b, 0.55)])];
    out.push(necks.tie(p, c));
    out.push(P('M62 114C50 128 46 160 48 244H102V202C88 184 78 160 73 126Z', p.g([a, b])), P(flip('M62 114C50 128 46 160 48 244H102V202C88 184 78 160 73 126Z'), p.g([mix(a, b, 0.7), d])));
    out.push(P('M126 176L150 172V177L126 181Z', mix(b, d, 0.8)), L('M100 214C112 222 122 214 132 178', 1.800, GOLD[1]));
    return out.join('');
  },
};
const shift = (d, x, y) => d.replace(/([MLCQ])([^MLCQHVZ]*)/g, (_, k, a) => k + a.trim().split(/[\s,]+|(?=-)/).filter(Boolean).map((v, i) => +(+v + (i % 2 ? y : x)).toFixed(2)).join(' '));
const cloth = (p, stops) => P(BODY, p.g(stops, [0.05, 0, 0.8, 1])) + SHADE(SLEEVE_R, 0.17) + SHADE(FOLD_L, 0.14);
const shirt = (p, c) => P(VEE, p.g([c.shirt, mix(c.shirt, c.suit[1], 0.28)], DOWN));
const wings = (p, c) => SHADE(shift(WING_L, 1.500, 3), 0.14) + SHADE(shift(flip(WING_L), 1.500, 3), 0.14) + P(WING_L, p.g(['#ffffff', c.shirt])) + P(flip(WING_L), p.g([c.shirt, mix(c.shirt, c.suit[1], 0.3)]));
const necks = {
  none: () => '',
  tie: (p, c) => shirt(p, c) + P(TIE, p.g(c.tie)) + SHADE(TIE_DARK, 0.16) + wings(p, c) + P(KNOT, p.g([mix(c.tie[0], '#ffffff', 0.15), c.tie[1]])),
  bow: (p, c) => shirt(p, c) + O(100, 176, 2.400, INK) + O(100, 192, 2.400, INK) + wings(p, c) + P('M100 145L72 133C69 141 69 152 72 160L100 149Z', p.g(c.tie)) + P('M100 145L128 133C131 141 131 152 128 160L100 149Z', p.g([c.tie[0], mix(c.tie[1], INK, 0.3)])) + P('M94 140H106V154H94Z', c.tie[1]),
  roll: (p, c) => { const a = c.shirt, b = mix(c.shirt, c.suit[1], 0.42); return P('M62 110H138L104 220H96Z', p.g([a, b], DOWN)) + P('M66 116C80 130 120 130 134 116L138 144C120 157 80 157 62 144Z', p.g(['#ffffff', a, b])) + SHADE('M62 144C80 157 120 157 138 144L138.500 148C120 162 80 162 61.500 148Z', 0.16); },
  dish: (p, c) => P(VEE, p.g(['#ffffff', '#DCEFEB'], DOWN)) + P('M72 118C84 132 116 132 128 118L130 138C116 149 84 149 70 138Z', p.g(['#ffffff', '#D3EAE5'])) + [158, 172, 186].map(y => O(100, y, 2.200, '#7FA7A2')).join('') + SHADE('M70 138C84 149 116 149 130 138L130 141C116 153 84 153 70 141Z', 0.12),
};

// ---------------------------------------------------------------- noses, drawn for an eye line at y = 64
const NOSES = {
  wedge: 'M94 52C93 66 87 79 83 87C79 96 85 101 94 99.500C100 102 108 101 113 98.500C120 95 116 87 112 81C108 73 106 62 106 52Z',
  hawk: 'M96 50C89 57 90 64 86 72C81 81 72 88 73 96C74 103 85 102 92 99L107 100.500C115 99 115 91 111 83C107 75 107 62 107 50Z',
  bulb: 'M95 54C95 65 93 73 88 77C77 82 77 102 94 103.500C100 105 104 104.500 108 103.500C125 101 123 81 112 77C107 73 106 65 106 54Z',
  broad: 'M94 55C94 69 85 77 80 85C75 95 82 103 92 99.500C97 103 104 103 109 99.500C119 103 126 95 121 85C116 77 107 69 107 55Z',
  blade: 'M96 50C96 68 91 88 88 99C86 108 93 111 100 111C108 111 114 107 111 99C108 88 105 68 105 50Z',
  boxer: 'M96 52L89 63L98 73L86 88C81 98 88 103 97 101.500H108C118 101.500 121 94 114 85L109 74L103 63L107 52Z',
  sharp: 'M98 52L83 92C81 98 87 100.500 94 99L110 99.500C116 98 116 93 112 88L107 52Z',
  plain: 'M95 52C95 68 90 80 87 90C85 98 92 102 99 102C108 102 115 98 113 90C110 80 107 68 107 52Z',
};

// ---------------------------------------------------------------- skulls: a trapezoid, wider below than above, ten and two of them
const SKULL = {
  trapeze: sym([100, 16], [[122, 16, 135, 28, 137, 50], [139, 72, 150, 88, 150, 108], [150, 125, 138, 134, 121, 134], [113, 134, 106, 134, 100, 134]]),
  bulldog: sym([100, 22], [[126, 22, 142, 32, 143, 54], [144, 70, 158, 82, 158, 104], [158, 122, 140, 131, 122, 131], [114, 131, 108, 128, 100, 128]]),
  brick: sym([100, 14], [[128, 14, 139, 26, 140, 48], [141, 70, 143, 92, 143, 112], [143, 128, 133, 137, 118, 137], [110, 137, 106, 137, 100, 137]]),
  long: sym([100, 16], [[122, 16, 133, 28, 134, 50], [135, 74, 141, 94, 139, 116], [137, 134, 124, 145, 110, 145], [106, 145, 103, 145, 100, 145]]),
  oval: sym([100, 24], [[122, 24, 133, 34, 135, 56], [137, 76, 144, 88, 143, 106], [142, 124, 126, 135, 112, 135], [107, 135, 103, 135, 100, 135]]),
  thug: sym([100, 10], [[126, 10, 140, 24, 142, 48], [143, 66, 154, 84, 154, 106], [154, 126, 140, 136, 122, 136], [113, 136, 108, 133, 100, 133]]),
  lantern: sym([100, 14], [[122, 14, 134, 28, 135, 50], [136, 72, 145, 92, 145, 110], [145, 122, 136, 126, 130, 134], [126, 140, 116, 141, 100, 141]]),
  pear: sym([100, 18], [[118, 18, 130, 28, 132, 48], [134, 66, 160, 78, 160, 106], [160, 128, 134, 137, 100, 137], [100, 137, 100, 137, 100, 137]]),
  shield: sym([100, 24], [[122, 24, 135, 36, 137, 56], [139, 76, 146, 90, 144, 106], [142, 120, 128, 134, 116, 135], [110, 135.500, 105, 135.500, 100, 135.500]]),
  tall: sym([100, 30], [[124, 30, 133, 36, 134, 54], [135, 78, 138, 98, 137, 118], [136, 134, 126, 141, 112, 141], [108, 141, 104, 141, 100, 141]]),
  blade: sym([100, 20], [[122, 20, 135, 34, 136, 54], [137, 76, 140, 92, 137, 108], [134, 122, 122, 136, 111, 137], [107, 137.500, 104, 137.500, 100, 137.500]]),
  strong: sym([100, 20], [[122, 20, 135, 32, 137, 52], [139, 74, 147, 88, 146, 106], [145, 122, 134, 134, 118, 134], [110, 134, 105, 134, 100, 134]]),
};

// ---------------------------------------------------------------- heads. e: eye line, ex: half distance of the eyes, ear: [x, y] of the left ear or none
/** Hair on end, a fan of n spikes on a base line. */
const spikes = (x0, x1, y, h, n = 7) => {
  const w = (x1 - x0) / n, mid = (x0 + x1) / 2; let d = `M${x0} ${y}`;
  for (let i = 0; i < n; i++) { const cx = x0 + w * (i + 0.5), k = (cx - mid) / (x1 - x0), up = h * (1 - Math.abs(k) * 0.75) * (i % 2 ? 0.78 : 1); d += `L${(cx + k * h * 1.1).toFixed(1)} ${(y - up).toFixed(1)}L${(x0 + w * (i + 1)).toFixed(1)} ${(y - (i < n - 1 ? h * 0.18 : 0)).toFixed(1)}`; }
  return `${d}L${x1} ${y + 14}H${x0}Z`;
};
const hatTones = c => [mix(c.suit[0], c.suit[1], 0.45), c.suit[1], c.suit[2]];
const HEADS = [
  { n: 'fedora', skull: 'trapeze', nose: 'hawk', hair: 'ink', wear: 'suit', e: 66, ex: 18, ear: [50, 72], hat: 'rotate(-6 100 46)', hx: 118, hy: 24,
    front(p, x) {
      const t = hatTones(x.c), crown = 'M57 44C54 24 59 7 74 4C84 2 92 9.500 101 9.500C110 9.500 118 1 129 3.500C144 7 146 25 143 44C116 52 84 52 57 44Z';
      return G(this.hat, P(crown, p.g(t)) + SHADE('M85 4.500C90 17 95 27 102 35C108 27 113 15 117 3.500C111 6 107 9.500 101 9.500C95 9.500 90 6.500 85 4.500Z', 0.24)
        + P('M56.300 32C84 41 116 41 144 32L143 46C116 54 84 54 57 46Z', p.g(x.c.tie)) + P('M16 42C15 34 30 33 50 37.500C84 46 116 46 150 37.500C170 33 185 34 184 42C180 54 142 61 100 61C58 61 20 54 16 42Z', p.g([mix(t[0], '#ffffff', 0.16), t[1], t[2]])));
    } },
  { n: 'cap', skull: 'bulldog', nose: 'boxer', hair: 'silver', wear: 'leather', e: 67, ex: 20, ear: [45, 76], hat: '', hx: 116, hy: 24,
    front(p, x) {
      const t = hatTones(x.c);
      return P('M47 48C36 26 56 7 94 5C136 3 170 18 160 47C140 39 70 39 47 48Z', p.g([mix(t[0], '#ffffff', 0.1), t[1], t[2]])) + SHADE('M104 5C136 5 168 18 160 47C151 43.500 138 41 124 40C126 26 118 13 104 5Z', 0.18) + P('M94 8C94 1 114 1 114 8Z', t[1])
        + P('M49 47C58 36 82 33 102 33C128 33 149 37 159 46C163 55 156 61 147 58C122 50.500 86 51 62 60C51 63.500 43 55 49 47Z', p.g([t[1], t[2], mix(t[2], INK, 0.35)]));
    }, back: (p, x) => P('M46 52H60V80C52 80 46 74 46 66Z', p.g(x.hr)) + P('M154 52H140V80C148 80 155 74 155 66Z', p.g(x.hr)) },
  { n: 'sidara', skull: 'brick', nose: 'blade', hair: 'silver', wear: 'sidara', e: 68, ex: 18, ear: [58, 76], hat: 'rotate(-4 100 50)', hx: 122, hy: 26,
    front(p, x) {
      const t = [mix(x.c.suit[1], INK2, 0.55), mix(x.c.suit[2], INK, 0.55), INK];
      return G(this.hat, P('M55 56C50 40 54 22 65 11C72 4 83 2.500 94 4.500L141 14C153 17 156 38 151 54C126 46 82 46 55 56Z', p.g(t)) + P('M55 56C51.500 45 53 34 58 26L86 21L97 44L110 20.500C126 22 142 25.500 153.500 30C155 39 153.500 47 151 54C126 46 82 46 55 56Z', p.g([mix(t[0], x.c.suit[0], 0.35), t[0], t[1]])));
    }, back: (p, x) => P('M57 52H66V84C60 84 57 78 57 72Z', p.g(x.hr)) + P('M143 52H134V84C140 84 143 78 143 72Z', p.g(x.hr)) },
  { n: 'shmagh', skull: 'oval', nose: 'hawk', hair: 'ink', wear: 'dish', e: 68, ex: 17, cloth: true,
    back: p => P('M100 6C136 6 151 30 152 58C153 88 164 112 176 134C160 150 134 154 100 154C66 154 40 150 24 134C36 112 47 88 48 58C49 30 64 6 100 6Z', p.g(['#ffffff', '#DDEFEB', '#A9C9C4'])),
    front(p, x) {
      const t = ['#ffffff', '#E9F6F3', '#BCD8D3'], tone = mix(x.c.suit[1], x.c.suit[2], 0.4);
      const l = 'M58 40C51 62 52 88 44 112C40 124 32 134 24 142C44 156 72 154 86 146C72 132 64 104 65 72C65 62 66 52 69 44Z', r = 'M142 40C149 62 148 88 156 112C160 124 168 132 178 138C160 158 130 158 112 148C130 134 136 104 135 72C135 62 134 52 131 44Z';
      const row = (pts, k) => pts.map(([a, b, r = 0]) => `<rect x="${a - 3}" y="${b - 3}" width="6" height="6" fill="${tone}" transform="rotate(${45 + r} ${a} ${b})"/>`).join('');
      return P(l, p.g(t)) + P(r, p.g([t[1], '#C6DEDA', '#9FBFBA'])) + row([[58, 78], [57, 92], [59, 106], [63, 119], [69, 131], [77, 142]]) + row([[142, 78], [143, 92], [141, 106], [137, 119], [131, 131], [123, 142]])
        + P('M55 47C55 21 74 6 100 6C126 6 145 21 145 47L143 57C128 50 113 52 100 60C87 52 72 50 57 57Z', p.g(t)) + row([[72, 45], [86, 45.500], [100, 50], [114, 45.500], [128, 45]])
        + L('M57 39C84 29 116 29 143 39', 7.500, p.g([INK2, INK])) + L('M59 29C84 19 116 19 141 29', 7.500, p.g([INK2, INK]));
    } },
  { n: 'scarf', skull: 'oval', nose: 'plain', hair: 'ink', fem: true, wear: 'wrap', e: 68, ex: 17, cloth: true,
    back: (p, x) => P('M100 6C137 6 150 34 150 66C150 92 158 108 172 124C156 150 130 160 100 160C70 160 44 150 28 124C42 108 50 92 50 66C50 34 63 6 100 6Z', p.g(x.cloth)),
    front(p, x) {
      const [a, b, d] = x.cloth;
      return P('M100 6C137 6 150 34 150 66C150 88 148 108 138 124C126 142 74 142 62 124C52 108 50 88 50 66C50 34 63 6 100 6ZM100 34C80 34 68 44 66 64C64 84 58 94 61 108C64 124 82 131 100 131C118 131 136 124 139 108C142 94 136 84 134 64C132 44 120 34 100 34Z', p.g([a, b, d]), 'fill-rule="evenodd"')
        + P('M67 58C70 43 82 34 100 34C118 34 130 43 133 58C122 48 112 46 100 46C88 46 78 48 67 58Z', mix(d, INK, 0.25))
        + P('M56 104C64 132 108 146 148 108C160 116 166 122 172 128C158 166 104 190 62 160C44 148 36 134 30 124C42 118 50 112 56 104Z', p.g([a, b, mix(b, d, 0.6)]))
        + SHADE('M148 108C108 146 64 132 56 104C54 107 52 110 49 112C62 146 118 152 156 113Z', 0.14) + P('M92 170C106 172 124 168 138 160L148 218L120 244H98Z', p.g([b, d]));
    } },
  { n: 'bald', skull: 'thug', nose: 'bulb', hair: 'chestnut', wear: 'roll', e: 62, ex: 20, ear: [47, 68],
    front(p, x) { return P('M70 24C80 13 102 12 112 17C98 17 84 23 75 34C71 37 66 31 70 24Z', '#fff', 'fill-opacity=".38"') + (x.soot ? L('M104 10C102 2 108 -2 105 -10', 3.200, x.hr[1]) : L('M84 40C92 37 108 37 116 40M88 32C95 30 105 30 112 32', 2.400, x.sk[2], 'stroke-opacity=".55"')); } },
  { n: 'slick', skull: 'lantern', nose: 'hawk', hair: 'ink', wear: 'tux', e: 66, ex: 18, ear: [58, 74],
    front(p, x) {
      if (x.soot) return P(spikes(58, 142, 46, 48, 7), p.g(x.hr)) + P('M59 66C54 50 58 36 66 32H134C142 36 146 50 141 66L135 52C120 44 80 44 65 52Z', p.g(x.hr));
      return P('M59 72C48 36 64 6 102 6C140 6 152 36 141 72L136 54C130 42 118 38 110 41C105 43 102 47 100 52C97 46 91 41 84 40C74 39 66 46 64 56Z', p.g(x.hr)) + P('M59 72C56 62 55 52 57 43C60 48 64 52 65 56Z', '#DDEFEB', 'fill-opacity=".85"') + P('M141 72C144 62 145 52 143 43C140 48 136 50 136 54Z', '#A9C9C4', 'fill-opacity=".85"') + P('M72 24C84 12 108 11 124 19C108 17 88 22 77 33C73 36 68 29 72 24Z', '#fff', 'fill-opacity=".2"');
    } },
  { n: 'curls', skull: 'pear', nose: 'broad', hair: 'chestnut', wear: 'linen', e: 70, ex: 17, ear: [52, 80],
    back: (p, x) => { const k = x.soot ? 1.16 : 1; return [[56, 66, 17], [144, 66, 17], [50, 48, 17], [150, 48, 17]].map(([a, b, r]) => O(100 + (a - 100) * k, 60 + (b - 60) * k, r * k, p.g(x.hr))).join(''); },
    front(p, x) { const k = x.soot ? 1.16 : 1; return [[58, 34, 18], [142, 34, 18], [76, 20, 18], [124, 20, 18], [100, 16, 19], [70, 44, 14], [131, 44, 14], [86, 38, 15], [115, 38, 15], [100, 34, 14]].map(([a, b, r]) => O(100 + (a - 100) * k, 60 + (b - 60) * k, r * k, p.g(x.hr))).join(''); } },
  { n: 'bun', skull: 'strong', nose: 'plain', hair: 'chestnut', fem: true, wear: 'suit', e: 68, ex: 18, ear: [57, 76], rings: true,
    back: (p, x) => (x.soot ? P(spikes(78, 122, 26, 34, 5), p.g(x.hr)) : O(100, 16, 17, p.g(x.hr)) + L('M76 25L128 5', 3.600, p.g(GOLD)) + O(128, 5, 4, p.g(GOLD))),
    front: (p, x) => P('M59 78C48 44 64 22 100 22C136 22 152 44 141 78L137 62C134 46 122 40 104 44C88 41 68 46 63 62Z', p.g(x.hr)) + P('M74 38C84 28 104 26 118 30C102 31 88 36 79 46C75 48 71 42 74 38Z', '#fff', 'fill-opacity=".18"') },
  { n: 'tea', skull: 'tall', nose: 'bulb', hair: 'copper', wear: 'vest', e: 72, ex: 17, ear: [57, 82],
    front(p, x) {
      const glass = P('M80 33.500H120C119 39 112 40 100 40C88 40 81 39 80 33.500Z', p.g(['#ffffff', '#BFE0DB'])) + P('M90 5H110C110 13 106 17 106.500 22C107 26 111 29 110 34H90C89 29 93 26 93.500 22C94 17 90 13 90 5Z', p.g(['#EFFFFC', '#B9E3DD'])) + P('M90.500 10H109.500C108.600 15 106 18 106.500 22C107 26 110 29 109 32H91C90 29 93 26 93.500 22C94 18 91.400 15 90.500 10Z', p.g(['#F0813A', '#A22F16']));
      if (x.soot) return P(spikes(60, 140, 56, 46, 7), p.g(x.hr)) + P('M62 80C54 62 58 46 66 44H134C142 46 146 62 138 80L134 66C120 58 80 58 66 66Z', p.g(x.hr)) + G('translate(44 -2) rotate(38 100 30)', glass);
      return P('M62 84C52 62 56 40 68 38H134C146 40 148 62 138 84L135 68C134 58 128 55 118 55H84C72 55 66 60 65 70Z', p.g(x.hr)) + SHADE('M84 55L78 38H81L88 55Z', 0.35) + glass + L('M96 -2C92 -8 100 -10 97 -18', 2.600, '#9CCFC8', 'stroke-opacity=".9"');
    } },
  { n: 'bob', skull: 'shield', nose: 'sharp', hair: 'plum', fem: true, wear: 'tux', e: 68, ex: 18,
    back: (p, x) => P(x.soot ? 'M100 8C136 8 152 30 156 58L178 116L160 112L164 134L142 126H58L36 134L40 112L22 116L44 58C48 30 64 8 100 8Z' : 'M100 8C136 8 151 28 154 58L162 122C163 130 157 134 150 133L100 130L50 133C43 134 37 130 38 122L46 58C49 28 64 8 100 8Z', p.g(x.hr)),
    front: (p, x) => P('M100 8C136 8 151 28 154 58L161 118C162 127 156 132 149 131C142 130 140 126 140 120L138 60C116 57 84 57 62 60L60 120C60 126 58 130 51 131C44 132 38 127 39 118L46 58C49 28 64 8 100 8Z', p.g(x.hr)) + P('M66 30C78 16 104 14 124 20C104 21 84 28 72 42C66 46 60 38 66 30Z', '#fff', 'fill-opacity=".2"') },
  { n: 'grand', skull: 'blade', nose: 'sharp', hair: 'ink', fem: true, wear: 'grand', e: 70, ex: 17, ear: [59, 80], rings: true, hat: 'rotate(-9 100 46)', hx: 118, hy: 24,
    back: (p, x) => P('M58 60C46 74 46 104 62 112C80 120 120 120 138 112C154 104 154 74 142 60Z', p.g(x.hr)),
    front(p, x) {
      const t = [mix(x.c.suit[0], '#ffffff', 0.15), x.c.suit[1], x.c.suit[2]];
      return G(this.hat, P('M62 40C60 16 76 6 100 6C124 6 140 16 138 40C116 47 84 47 62 40Z', p.g(hatTones(x.c))) + P('M61.500 30C84 38 116 38 138.500 30L138 45C116 52 84 52 62 45Z', p.g(x.c.tie)) + P('M-4 44C-8 34 14 30 44 35C80 43 120 43 156 35C186 30 208 34 204 44C196 58 150 64 100 64C50 64 4 58 -4 44Z', p.g(t)) + SHADE('M44 35C80 43 120 43 156 35C150 44 128 48 100 48C72 48 50 44 44 35Z', 0.2));
    } },
];
CLOTHES.sidara = (p, c) => CLOTHES.suit(p, c, { neck: 'bow' });
CLOTHES.grand = (p, c) => CLOTHES.suit(p, c, { neck: 'roll', square: false });

// ---------------------------------------------------------------- eyes: small, high, deadpan
/** An eye open by o (0..1), flat upper lid. */
function eye(x, y, sk, { o = 0.45, look = 0, dy = 0, r = 10.5, ry = 9, pr = 4.6, ink = INK } = {}) {
  const yl = y - ry + 2 * ry * (1 - o), w = r * Math.sqrt(Math.max(0, 1 - ((yl - y) / ry) ** 2)), big = o > 0.5 ? 1 : 0;
  const px = x + look, py = Math.max(y + dy, yl + pr * 0.25), pw = py - pr < yl ? Math.sqrt(Math.max(0, pr * pr - (yl - py) ** 2)) : 0;
  const pupil = pw ? `M${px - pw} ${yl}A${pr} ${pr} 0 ${py > yl ? 1 : 0} 0 ${px + pw} ${yl}Z` : `M${px - pr} ${py}A${pr} ${pr} 0 1 0 ${px + pr} ${py}A${pr} ${pr} 0 1 0 ${px - pr} ${py}Z`;
  const lid = o < 1 ? P(`M${x - w - 1.4} ${yl + 0.6}A${r + 1.4} ${ry + 1.4} 0 ${1 - big} 1 ${x + w + 1.4} ${yl + 0.6}Z`, sk[2]) : '';
  return (o < 1 ? '' : O(x, y, r + 1.2, sk[2], 'fill-opacity=".45"')) + P(o < 1 ? `M${x - w} ${yl}A${r} ${ry} 0 ${big} 0 ${x + w} ${yl}Z` : `M${x - r} ${y}A${r} ${ry} 0 1 0 ${x + r} ${y}A${r} ${ry} 0 1 0 ${x - r} ${y}Z`, WHITE) + P(pupil, ink) + lid;
}
/** A brow: a slab that gets thinner outwards. a: anger in degrees, side -1 left, 1 right. */
const brow = (x, y, side, a, c, { w = 24, t = 6.5 } = {}) => `<path d="M${-side * w / 2} ${-t / 2}L${side * w / 2} ${-t * 0.32}L${side * w / 2} ${t * 0.32}L${-side * w / 2} ${t / 2}Z" transform="translate(${x} ${y}) rotate(${-side * a})" fill="${c}" stroke="${c}" stroke-width="1.8" stroke-linejoin="round"/>`;
const cross = (x, y, c, s = 6.5, w = 4.4) => L(`M${x - s} ${y - s}L${x + s} ${y + s}M${x + s} ${y - s}L${x - s} ${y + s}`, w, c);
const EYES = [
  { n: 'heavy', o: [0.42, 0.42], a: [3, 3], dy: [0, 0], bags: true },
  { n: 'shades', o: [0.5, 0.5], a: [2, 2], dy: [-5, -5], gear: 'shades' },
  { n: 'raised', o: [0.36, 0.78], a: [9, -9], dy: [2, -8], t: 7 },
  { n: 'patch', o: [0.44, 0.44], a: [5, 0], dy: [0, -3], gear: 'patch' },
  { n: 'stare', o: [1, 1], a: [-3, -3], dy: [-6, -6], pr: 2.9, r: 9.5, ry: 9.5, t: 5 },
  { n: 'side', o: [0.52, 0.52], look: 5, a: [0, 0], dy: [1, 1], t: 9 },
  { n: 'specs', o: [0.58, 0.58], a: [-4, -4], dy: [-9, -9], pr: 3.8, r: 8.5, ry: 7.5, t: 5, gear: 'specs' },
  { n: 'uni', o: [0.42, 0.42], a: [11, 11], dy: [2, 2], t: 9.5, uni: true },
  { n: 'liner', o: [0.5, 0.5], look: -2, a: [-7, -7], dy: [-5, -5], t: 4.6, gear: 'liner' },
  { n: 'shut', o: [0, 0], a: [-6, -6], dy: [-3, -3], t: 5.5, shut: true },
];
const FEEL = { ouch: { o: [0, 1], a: [-15, -13], dy: [0, -6], pr: 2.9, look: 0 }, smug: { o: [0.32, 0.5], a: [5, -8], dy: [1, -6], look: -4.5 }, dead: { a: [-9, -9], dy: [-1, -1] } };
const SHADES = 'M58 -9H142C144 -9 145 -7 144.500 -4C142.500 9 136 15 124 15C112 15 106 9 104 -1C102.500 -3.500 97.500 -3.500 96 -1C94 9 88 15 76 15C64 15 57.500 9 55.500 -4C55 -7 56 -9 58 -9Z';

function eyes(p, x) {
  const k = EYES[x.eyes], m = FEEL[x.mood], s = { ...k, ...m, t: k.t ?? 6.5 }, { sk, h } = x, y = h.e, X = [100 - h.ex, 100 + h.ex], c = x.browc, out = [], over = [];
  const on = i => !(k.gear === 'patch' && i === 1), hidden = k.gear === 'shades' && x.mood !== 'ouch';
  if (!hidden) for (const i of [0, 1]) {
    if (!on(i)) continue;
    if (x.mood === 'dead') out.push(cross(X[i], y, mix(sk[2], INK, 0.6)));
    else if (s.o[i] === 0 && x.mood === 'ouch') out.push(L(i ? `M${X[i] + 8} ${y - 7}L${X[i] - 7} ${y}L${X[i] + 8} ${y + 6}` : `M${X[i] - 8} ${y - 7}L${X[i] + 7} ${y}L${X[i] - 8} ${y + 6}`, 4.2, mix(sk[2], INK, 0.6)));
    else if (k.shut && x.mood !== 'ouch') out.push(L(`M${X[i] - 10} ${y}C${X[i] - 6} ${y + 6} ${X[i] + 6} ${y + 6} ${X[i] + 10} ${y}`, 4.2, mix(sk[2], INK, 0.6)));
    else {
      out.push(eye(X[i], y, sk, { o: s.o[i], look: s.look ?? 0, r: k.r, ry: k.ry, pr: s.pr }));
      if (k.bags && !m) out.push(L(`M${X[i] - 9} ${y + 13}C${X[i] - 4} ${y + 16.5} ${X[i] + 4} ${y + 16.5} ${X[i] + 9} ${y + 12}`, 2.6, sk[2], 'stroke-opacity=".7"'));
      if (k.gear === 'liner') { const yl = y - (k.ry ?? 9) + 2 * (k.ry ?? 9) * (1 - s.o[i]), q = i ? 1 : -1; out.push(P(`M${X[i] - q * 12} ${yl + 1}C${X[i] - q * 6} ${yl - 6} ${X[i] + q * 7} ${yl - 6} ${X[i] + q * 20} ${yl - 8}C${X[i] + q * 15} ${yl} ${X[i] + q * 12} ${yl + 2} ${X[i] + q * 9} ${yl + 1.500}Z`, INK)); }
    }
  }
  if (k.uni && !m) out.push(`<path d="M${X[0] - 14} ${y - 17}L100 ${y - 10}L${X[1] + 14} ${y - 17}L${X[1] + 14} ${y - 12}L100 ${y - 1.5}L${X[0] - 14} ${y - 12}Z" fill="${c}" stroke="${c}" stroke-width="2.4" stroke-linejoin="round"/>`);
  else for (const i of [0, 1]) if (on(i) || x.mood !== 'calm') out.push(brow(X[i] + (i ? 1.5 : -1.5), y - 14 + s.dy[i], i ? 1 : -1, s.a[i], c, { t: s.t }));
  const slip = x.mood === 'ouch' ? `translate(4 ${y + 10}) rotate(9 100 0)` : `translate(0 ${y})`;
  if (k.gear === 'shades') { over.push(G(slip, P(SHADES, p.g(['#2F6B6B', INK, INK])) + P('M66 -6L78 -6L66 11C62 8 60 3 59 -3Z', '#fff', 'fill-opacity=".22"') + P('M114 -6L126 -6L114 11C110 8 108 3 107 -3Z', '#fff', 'fill-opacity=".16"') + L('M57 -6L46 -9M143 -6L154 -9', 4, INK)) + (x.mood === 'dead' ? cross(X[0] - 5, y + 2, '#A6FFF3', 5.5, 3.4) + cross(X[1] + 5, y + 2, '#A6FFF3', 5.5, 3.4) : '')); }
  if (k.gear === 'specs') over.push(G(slip, X.map(a => O(a, 0, 15.5, '#fff', 'fill-opacity=".2"') + `<circle cx="${a}" cy="0" r="15.5" fill="none" stroke="${p.g(GOLD)}" stroke-width="3.4"/>`).join('') + L(`M${X[0] + 15.5} -2C${X[0] + 17} -5 ${X[1] - 17} -5 ${X[1] - 15.5} -2M${X[0] - 15.5} -2L${X[0] - 26} -5M${X[1] + 15.5} -2L${X[1] + 26} -5`, 3.2, GOLD[1])));
  if (k.gear === 'patch') over.push(L(`M${X[0] - 26} ${y - 26}L${X[1]} ${y - 4}L${X[1] + 24} ${y + 8}`, 4, INK) + P(`M${X[1] - 15} ${y - 9}C${X[1] - 6} ${y - 14} ${X[1] + 8} ${y - 12} ${X[1] + 16} ${y - 5}C${X[1] + 17} ${y + 8} ${X[1] + 8} ${y + 16} ${X[1] - 1} ${y + 16}C${X[1] - 10} ${y + 15} ${X[1] - 16} ${y + 6} ${X[1] - 15} ${y - 9}Z`, p.g([INK2, INK])));
  return [out.join(''), over.join('')];
}

// ---------------------------------------------------------------- mouths, drawn round (0, 0)
const MOUTHS = ['walrus', 'pencil', 'gold', 'toothpick', 'lipstick', 'beard', 'stubble', 'lolly', 'frown', 'goatee'];
const SWAP = { walrus: 'frown', pencil: 'lipstick', beard: 'toothpick', stubble: 'gold', goatee: 'lipstick' };
const WALRUS = 'M0 -10C-9 -16 -26 -14 -34 0C-37 6 -41 10 -47 10C-39 19 -21 19 -10 10.500C-5 14 5 14 10 10.500C21 19 39 19 47 10C41 10 37 6 34 0C26 -14 9 -16 0 -10Z';
const beardRegion = e => `M20 ${e + 6}L62 ${e + 6}C66 ${e + 24} 76 ${e + 33} 100 ${e + 33}C124 ${e + 33} 134 ${e + 24} 138 ${e + 6}L180 ${e + 6}V200H20Z`;
function mouth(p, x) {
  const { sk, hr, mood, h } = x, kind = x.mouth, y = h.e + 46, dark = mix(sk[2], INK, 0.62), low = P('M-8 6C-3 9 3 9 8 6C4 12.500 -4 12.500 -8 6Z', sk[2], 'fill-opacity=".55"');
  const grit = P('M-17 -5C-7 -9 7 -9 17 -5C20 0 20 5 17 9C7 13 -7 13 -17 9C-20 5 -20 0 -17 -5Z', dark) + P('M-14.500 -3C-6 -6 6 -6 14.500 -3C16.500 0 16.500 4 14.500 7C6 10 -6 10 -14.500 7C-16.500 4 -16.500 0 -14.500 -3Z', WHITE) + (kind === 'gold' ? P('M1 -5H8V9H1Z', p.g(GOLD)) : '') + L('M-7.500 -5V9M0 -5V9M7.500 -5V9M-16 2H16', 1.900, dark);
  const smirk = L('M-13 3C-5 5.500 6 4.500 15 -5', 4, dark) + L('M18 -10C21 -7 21 -2 18.500 1', 2.800, sk[2]) + low;
  const flat = L('M-12 1C-6 -0.500 6 -0.500 12 1', 4, dark) + low;
  const base = mood === 'ouch' ? grit : mood === 'smug' ? smirk : mood === 'dead' ? L('M-12 2H12', 4, dark) : null;
  const lipred = [mix(CORAL[0], '#D42A46', 0.45), '#C22440'], hand = mood === 'ouch' ? 'rotate(9)' : mood === 'smug' ? 'rotate(-6)' : '';
  let s = '', behind = '';
  switch (kind) {
    case 'walrus': s = (base && mood === 'ouch' ? G('translate(0 9)', grit) : '') + P('M-8 11C-3 15 3 15 8 11C6 20 -6 20 -8 11Z', mood === 'ouch' ? 'none' : sk[2]) + G(hand, SHADE(shift(WALRUS, 2, 4), 0.16) + P(WALRUS, p.g(hr))); break;
    case 'pencil': s = (base ?? flat) + G(`translate(0 ${mood === 'ouch' ? -4 : 0}) ${hand}`, P('M-1.500 -8C-8 -11 -17 -8 -25 1C-16 -3 -8 -3.500 -1.500 -3Z', hr[1]) + P('M1.500 -8C8 -11 17 -8 25 1C16 -3 8 -3.500 1.500 -3Z', hr[1])); break;
    case 'gold': s = mood === 'ouch' || mood === 'dead' ? base : P('M-18 -3C-7 0 9 -2 20 -8C19 5 11 11 0 11C-10 11 -17 6 -18 -3Z', dark) + P('M-16 -1.500C-7 1 9 -1 18.500 -6L17 2C9 5.500 -6 6 -14 3.500Z', WHITE) + P('M2 0L10 -2.200V3.800L2 5.500Z', p.g(GOLD)); break;
    case 'toothpick': s = (base ?? flat) + (mood === 'ouch' ? L('M12 0L24 -5L28 4', 2.800, GOLD[0]) : mood === 'dead' ? L('M8 2L22 16', 2.800, GOLD[0]) : L('M7 1L37 -10', 3, GOLD[0])); break;
    case 'lipstick': s = mood === 'ouch' ? P('M-20 -6C-8 -13 8 -13 20 -6C24 0 24 6 20 11C8 17 -8 17 -20 11C-24 6 -24 0 -20 -6Z', lipred[1]) + grit
      : G(mood === 'dead' ? 'rotate(4)' : '', P('M-17 2C-10 -5 -6 -8 -2.500 -6.500L0 -5L2.500 -6.500C7 -9 12 -7 19 -4C13 1 7 2.500 0 2.500C-7 2.500 -12 2 -17 2Z', p.g([lipred[1], '#9A1836'])) + P('M-15 2.500C-9 3.500 9 3.500 17 -2C14 7 7 11 0 11C-7 11 -12 7.500 -15 2.500Z', p.g(lipred))) + (mood === 'smug' ? L('M22 -9C25 -6 25 -1 22.500 2', 2.800, sk[2]) : ''); break;
    case 'beard': { const c = p.clip(beardRegion(h.e)); behind = `<g ${c}>${`<path d="${SKULL[h.skull]}" fill="${p.g(hr, [0.2, 0.3, 0.8, 1])}" stroke="${hr[1]}" stroke-width="7" stroke-linejoin="round"/>`}</g>` + P(`M60 ${y + 8}H140C142 ${y + 34} 128 ${y + 48} 100 ${y + 48}C72 ${y + 48} 58 ${y + 34} 60 ${y + 8}Z`, p.g(hr, [0.2, 0, 0.8, 1])); s = mood === 'ouch' ? grit : (mood === 'smug' ? L('M-11 3C-4 5 6 4 13 -4', 4.400, sk[1]) : L('M-11 1H11', 4.400, sk[1])); break; }
    case 'stubble': { const c = p.clip(beardRegion(h.e)); behind = `<g ${c}>${P(SKULL[h.skull], mix(sk[2], INK, 0.45), 'fill-opacity=".5"')}</g>`; s = base ?? flat; break; }
    case 'lolly': s = mood === 'ouch' ? grit + G('translate(24 20) rotate(40)', lolly(p)) : L('M-9 0C-4 -1.500 2 -1.500 6 0', 4, dark) + G('translate(11 3)', lolly(p)); break;
    case 'frown': s = base ?? L('M-15 6C-9 -4 9 -4 15 6', 4.400, dark) + L('M-7 14C-3 11 3 11 7 14', 2.800, sk[2]); break;
    case 'goatee': s = P('M-11 7C-5 11 5 11 11 7C14 20 7 36 0 40C-7 36 -14 20 -11 7Z', p.g(hr)) + (base ?? L('M-11 1H11', 4, dark)) + G(`translate(0 ${mood === 'ouch' ? -4 : 0}) ${hand}`, L('M-2 -6C-10 -11 -17 -3 -27 -9M2 -6C10 -11 17 -3 27 -9', 4, hr[1])); break;
  }
  return [behind, G(`translate(100 ${y})`, s)];
}
const lolly = p => L('M5 5L25 25', 3.400, WHITE) + L('M8 6L26 24', 1.200, '#A9CFCB') + O(0, 0, 10, p.g(['#FFB19A', '#E2463C', '#A42B2C'])) + L('M-4 1C-4 -4 4 -5 5 0C5 5 -2 6 -6 4', 2.200, '#fff', 'stroke-opacity=".75"');

// ---------------------------------------------------------------- things that fly (100 × 100)
const WOOD = ['#B56A3C', '#6E3517', '#42200E'];
const ITEMS = {
  slipper: p => G('rotate(38 50 50)', P('M50 6C68 6 74 20 72 38C70 52 74 62 71 78C69 92 60 98 50 98C40 98 31 92 29 78C26 62 30 52 28 38C26 20 32 6 50 6Z', '#143B3B') + P('M50 3C67 3 73 17 71 35C69 49 73 59 70 74C68 88 60 93 50 93C40 93 32 88 30 74C27 59 31 49 29 35C27 17 33 3 50 3Z', p.g(['#97EBE4', '#52ABA0', '#32736D'])) + SHADE('M50 56C60 56 64 64 63 72C62 82 57 86 50 86C43 86 38 82 37 72C36 64 40 56 50 56Z', 0.16) + P('M25 47C27 28 40 17 50 13C60 17 73 28 75 47L64 52C62 40 56 33 50 30C44 33 38 40 36 52Z', p.g(CORAL)) + O(50, 19, 4, p.g(GOLD))),
  knife: p => G('rotate(45 50 50)', P('M41 60V16C41 6 48 0 57 -6C60 10 60 40 59 60Z', p.g(STEEL)) + SHADE('M52 -2L57 -6C60 10 60 40 59 60H52Z', 0.16) + P('M35 58H65V67H35Z', p.g(GOLD)) + P('M40 67H60L62 100C62 107 38 107 38 100Z', p.g(WOOD)) + O(50, 77, 2.600, GOLD[0]) + O(50, 92, 2.600, GOLD[0])),
  gun: p => P('M52 46H70C74 46 74 64 60 64H50Z', INK2) + P('M56 50H66C68 52 66 60 58 60H54Z', PAPER) + P('M22 42H54L46 86C45 90 41 91 38 90L20 87C16 86 15 83 17 79L27 52Z', p.g(WOOD)) + P('M12 22C12 18 15 16 19 16H88C93 16 95 18 95 22V36C95 39 93 41 90 41H58L54 48H24C16 48 12 42 12 34Z', p.g(['#5E9C98', '#1F5152', INK])) + P('M19 16H88C93 16 95 18 95 22V25H12V22C12 18 15 16 19 16Z', '#fff', 'fill-opacity=".28"') + P('M12 12H21V18H12ZM84 11H90V17H84Z', INK2) + O(94, 30, 3, INK) + O(34, 70, 2.800, GOLD[1]),
  grenade: p => P('M40 22L34 6L45 12L51 3L57 12L68 6L62 22Z', p.g(CORAL)) + O(50, 59, 37, p.g(['#FF9A80', '#E2463C', '#8E1D28'])) + P('M64 26C84 36 94 58 80 80C70 95 48 98 36 93C66 90 82 62 64 26Z', INK, 'fill-opacity=".17"') + P('M24 46C27 36 34 31 41 30C36 38 32 44 30 52C27 55 23 52 24 46Z', '#fff', 'fill-opacity=".45"') + P('M38 16H70C80 16 88 24 91 36L95 58C95 62 89 63 88 59L84 41C81 32 76 28 68 28H38Z', p.g(STEEL)) + `<circle cx="24" cy="22" r="11" fill="none" stroke="${p.g(GOLD)}" stroke-width="5"/>`,
  tomato: p => P('M50 22C76 12 96 32 92 58C89 84 70 94 50 94C30 94 11 84 8 58C4 32 24 12 50 22Z', p.g(CORAL)) + P('M50 26L34 34L38 22L22 18L42 14L48 4L56 14L78 18L62 22L66 34Z', p.g(['#8DCB74', '#3C7A43'])) + LITE('M20 46C22 36 28 32 34 32C28 40 26 48 25 56C21 58 18 52 20 46Z', 0.4),
  rose: p => L('M52 50C54 70 50 84 46 98', 6, '#2F7A5A') + P('M52 76C62 62 78 62 86 66C80 80 66 86 52 80Z', p.g(['#8DCB74', '#2F7A5A'])) + O(50, 32, 27, p.g(CORAL)) + P('M50 12C64 12 70 24 66 34C62 46 44 48 38 38C34 30 40 22 48 24C56 26 56 34 50 35', 'none', 'stroke="#8E1D28" stroke-width="5" stroke-linecap="round"'),
};
export function item(kind) { const p = Pen(), s = (ITEMS[kind] ?? ITEMS.slipper)(p); return `<svg viewBox="0 0 100 100" overflow="visible" class="item item-${kind}">${p.defs}${s}</svg>`; }

// ---------------------------------------------------------------- what a hit leaves behind
const puff = (x, y, s = 1) => G(`translate(${x} ${y}) scale(${s})`, L('M0 0C-8 -8 8 -14 0 -24C-6 -32 6 -36 3 -44', 5, '#A9CFCB', 'stroke-opacity=".95"'));
const hole = (x, y) => O(x, y, 6.4, '#A6FFF3', 'fill-opacity=".55"') + O(x, y, 4.8, INK) + puff(x, y - 5, 0.72);
const TOPS_OK = new Set(['curls', 'bun', 'slick', 'bob', 'tea']);
function marksOn(p, x, marks) {
  const { h } = x, out = [], hat = h.hat !== undefined, has = k => marks.includes(k);
  if (has('slipper')) out.push(G(`translate(68 ${h.e + 32}) rotate(-24) scale(.44)`, P('M0 -46C17 -46 22 -30 20 -12C18 2 22 12 19 28C17 42 10 46 0 46C-10 46 -17 42 -19 28C-22 12 -18 2 -20 -12C-22 -30 -17 -46 0 -46Z', '#D92F3F', 'fill-opacity=".82"') + L('M-13 -26H13M-15 -14H15M-14 -2H14M-14 22H14M-12 33H12', 4.6, '#fff', 'stroke-opacity=".6"')));
  if (has('splat')) out.push(G(`translate(131 ${h.e + 20})`, P('M0 -22C6 -26 9 -14 15 -16C24 -19 22 -8 28 -4C32 0 22 5 24 11C26 20 17 17 15 24C14 34 7 34 6 24C4 18 -3 24 -8 19C-14 14 -24 17 -21 8C-19 2 -27 -3 -20 -8C-14 -11 -16 -20 -8 -17C-4 -16 -4 -20 0 -22Z', p.g(CORAL)) + LITE('M-10 -8C-6 -13 2 -12 5 -9C-1 -8 -5 -5 -7 0C-10 1 -12 -4 -10 -8Z', 0.45) + [[4, 2], [12, -4], [-2, 10], [10, 11]].map(([a, b]) => O(a, b, 1.9, GOLD[0])).join('')));
  if (has('shot')) out.push(hat ? G(h.hat, hole(82, 24) + hole(108, 30)) : hole(44, 150) + hole(158, 166) + hole(30, 176));
  if (has('knife')) {
    const top = hat || TOPS_OK.has(h.n), [a, b, r] = top ? [h.hx ?? 122, h.hy ?? 26, 52] : [160, 128, 40];
    out.push(G(`${hat ? h.hat : ''} translate(${a} ${b}) rotate(${r}) scale(1.05)`, P('M-9 2L9 -2L8 4L-8 7Z', INK, 'fill-opacity=".4"') + P('M-7.500 3L7.500 -2V-30H-7.500Z', p.g(STEEL)) + P('M-11 -36H11V-29H-11Z', p.g(GOLD)) + P('M-7.500 -36H7.500L9 -62C9 -68 -9 -68 -9 -62Z', p.g(WOOD)) + O(0, -44, 2, GOLD[0]) + O(0, -56, 2, GOLD[0])));
  }
  if (has('soot')) out.push(puff(74, 4, 0.8), puff(128, 0, 0.7));
  return out.join('');
}

// ---------------------------------------------------------------- a whole person
export const PARTS = [COLORS.length, EYES.length, MOUTHS.length, HEADS.length];
const SOOT = P('M40 0H160V46C150 40 146 52 138 46C130 40 126 50 118 44C110 38 104 50 96 44C88 38 82 52 74 45C66 40 58 52 50 46L40 50Z', '#1B2B2D', 'fill-opacity=".8"') + P('M40 84C50 76 56 88 64 84C74 80 78 92 72 98C78 106 66 114 58 108C50 114 40 108 40 98Z', '#1B2B2D', 'fill-opacity=".8"') + P('M132 98C140 90 150 96 160 92V130C150 136 142 128 134 130C122 134 122 118 128 114C122 108 126 100 132 98Z', '#1B2B2D', 'fill-opacity=".8"');
function bust(p, code, { mood = 'calm', marks = [], wear } = {}) {
  const [ci, ei, mi, hi] = [...`${code}0000`].slice(0, 4).map((k, i) => (parseInt(k, 36) || 0) % PARTS[i]), h = HEADS[hi], hr = HAIR[h.hair], soot = marks.includes('soot');
  const clean = mood === 'dead' ? DEADSKIN : SKINS[COLORS[ci].skin], sk = clean, c = { ...COLORS[ci], skin3: sk };
  const kind = h.fem ? SWAP[MOUTHS[mi]] ?? MOUTHS[mi] : MOUTHS[mi];
  const x = { h, hr, sk, c, soot, mood, eyes: ei, mouth: kind, browc: soot ? INK : h.hair === 'silver' ? '#6F928E' : hr[1], cloth: [mix(c.tie[0], '#ffffff', 0.3), c.tie[0], c.tie[1]] };
  const [open, over] = eyes(p, x), [behind, lips] = mouth(p, x), skull = SKULL[h.skull], in_ = p.clip(skull);
  const ear = h.ear ? [h.ear, [200 - h.ear[0], h.ear[1]]].map(([a, b], i) => `<ellipse cx="${a}" cy="${b}" rx="9.5" ry="14" fill="${p.g([sk[i ? 1 : 0], sk[i ? 2 : 1]])}"/>${h.rings ? O(a, b + 17, 4.6, p.g(GOLD)) : ''}`).join('') : '';
  return [h.back?.(p, x) ?? '', P('M76 96H124L130 150H70Z', p.g([sk[1], sk[2]], DOWN)), CLOTHES[wear ?? h.wear](p, c), SHADE(shift(skull, 3, 7), 0.15), ear, P(skull, p.g(sk, [0.1, 0, 0.95, 1])),
    `<g ${in_}>${SHADE('M138 10C126 56 146 96 116 160H210V0Z', 0.1)}</g>`,
    behind, soot ? `<g ${in_}>${G(`translate(0 ${h.e - 64})`, SOOT)}</g>` : '', open, G(`translate(0 ${h.e - 64})`, P(NOSES[h.nose], p.g([mix(sk[0], sk[1], 0.25), sk[1], sk[2]]))), lips, h.front(p, x), over, marksOn(p, x, marks)].join('');
}
export function face(code, opts = {}) { const p = Pen(), s = bust(p, code, opts); return `<svg viewBox="0 0 200 200" overflow="visible" class="face">${p.defs}${s}</svg>`; }

const ROLES = { citizen: ['0067', ['#97EBE4', '#52ABA0', '#275B57'], 'calm'], mafia: ['9130', ['#FF8A70', '#E2463C', '#8E1D28'], 'calm'], boss: ['1026', ['#FF8A70', '#D93A38', '#6E1420'], 'smug'], doctor: ['068b', ['#A6FFF3', '#65BDB5', '#32736D'], 'calm'], detective: ['7252', ['#8CE8DF', '#418F86', '#143B3B'], 'calm'] };
export function role(id) { const p = Pen(), [code, bg, mood] = ROLES[id] ?? ROLES.citizen; return `<svg viewBox="0 0 300 340" class="role role-${id}">${`<rect width="300" height="340" fill="${p.g(bg)}"/>`}${LITE('M150 40C230 40 280 110 280 190V340H20V190C20 110 70 40 150 40Z', 0.14)}${G('translate(-15 44) scale(1.65)', bust(p, code, { mood }))}${p.defs}</svg>`; }

// ---------------------------------------------------------------- the wordmark: a man in a suit, the word is his chest
export function logo() {
  const p = Pen(), t = (s, x, y, z, f) => `<text x="${x}" y="${y}" font-family="Alexandria" font-weight="900" font-size="${z}" text-anchor="middle" direction="rtl" fill="${f}">${s}</text>`;
  return `<svg viewBox="0 0 320 190" class="logo" role="img" aria-label="مافيا المحلة">`
    + P('M28 190L14 112C12 98 20 90 34 88C64 84 92 80 110 70H210C228 80 256 84 286 88C300 90 308 98 306 112L292 190Z', p.g(['#97EBE4', '#52ABA0', '#275B57'])) + SHADE('M262 85C256 120 262 160 254 190H292L306 112C308 98 300 90 286 88C276 87 268 86 262 85Z', 0.15)
    + P('M124 66H196L160 108Z', WHITE) + P('M118 68L160 112L140 122L104 78Z', p.g(['#C9FFF8', '#75CCC3'])) + P('M202 68L160 112L180 122L216 78Z', p.g(['#75CCC3', '#418F86'])) + P('M160 88L138 77C135 84 135 92 138 99L160 91Z', p.g(CORAL)) + P('M160 88L182 77C185 84 185 92 182 99L160 91Z', p.g(CORAL)) + P('M154 82H166V96H154Z', CORAL[2])
    + P('M116 42C112 20 120 4 136 2C146 1 152 8 160 8C168 8 174 1 184 2C200 4 208 20 204 42Z', p.g(['#3C7C7A', INK2, INK])) + P('M115 30C140 37 180 37 205 30L204 44H116Z', p.g(CORAL)) + P('M74 44C72 36 92 34 112 39C142 46 178 46 208 39C228 34 248 36 246 44C240 56 204 62 160 62C116 62 80 56 74 44Z', p.g(['#4F9994', INK2, INK]))
    + t('مافيا المحلة', 157, 162, 39, INK) + p.defs + '</svg>';
}
