// «ورق»: everybody is a court card. Circles, arcs and bars on one axis; light falls from the right, the left half
// is one tone darker, and the edge of that shade is the nose in profile: one head, two faces.
export const info = {
  id: 'court', name: 'ورق', title: 'Alexandria', text: 'Alexandria',
  colors: { ink: '#0B2224', deep: '#143B3B', teal: '#275B57', turquoise: '#75CCC3', light: '#97EBE4', neon: '#5CF5DF', paper: '#F1FBF9', coral: '#FF6B57', wine: '#8E1F2E', gold: '#F6BE4A' },
};

// Every ink of the printer: in the light, in the shade, (skins) under the lid in the shade.
const K = {
  ink: ['#1E4E4D', '#0D2A2B'], deep: ['#32736D', '#225450'], mid: ['#5DB8AD', '#3B867D', '#2A655E'], turq: ['#97EBE4', '#5BB9AE', '#3F9389'], mint: ['#DDF8F4', '#A9DFD7'],
  paper: ['#FBFFFE', '#CBE9E5', '#93CDC4'], coral: ['#FF7763', '#DD4B42'], wine: ['#A52C3C', '#731725'], peach: ['#FFCFBA', '#F0A189', '#D47C68'],
  gold: ['#FBC95A', '#DC9C33', '#B97A1C'], sand: ['#FFEBC4', '#F1C985', '#D7A458'], copper: ['#D8925F', '#B06A40', '#85472B'],
};
const INK = '#0D2A2B', PAPER = '#FBFFFE', NEON = '#5CF5DF';

// Colour of a player: ground of the card, skin, hat or scarf (a), its ornament (b), hair, cloth, shirt, lips.
const WAYS = [
  { bg: ['#A6F4EB', '#55B0A5'], skin: 'sand', a: 'ink', b: 'coral', hair: 'ink', cloth: 'ink', c2: 'paper', lip: 'coral' },
  { bg: ['#FF8F7B', '#E2493B'], skin: 'paper', a: 'ink', b: 'turq', hair: 'ink', cloth: 'ink', c2: 'gold', lip: 'wine' },
  { bg: ['#2C6A66', '#0F3233'], skin: 'turq', a: 'coral', b: 'gold', hair: 'gold', cloth: 'paper', c2: 'coral', lip: 'coral' },
  { bg: ['#FFD97F', '#E6A235'], skin: 'peach', a: 'deep', b: 'paper', hair: 'ink', cloth: 'deep', c2: 'paper', lip: 'wine' },
  { bg: ['#FFFFFF', '#D3EEE9'], skin: 'copper', a: 'mid', b: 'gold', hair: 'ink', cloth: 'mid', c2: 'paper', lip: 'wine' },
  { bg: ['#66C2B7', '#2F716A'], skin: 'peach', a: 'paper', b: 'coral', hair: 'ink', cloth: 'ink', c2: 'coral', lip: 'coral' },
  { bg: ['#B93647', '#701523'], skin: 'gold', a: 'turq', b: 'ink', hair: 'ink', cloth: 'turq', c2: 'ink', lip: 'wine' },
  { bg: ['#FFF2D6', '#F1CC8C'], skin: 'mid', a: 'coral', b: 'ink', hair: 'ink', cloth: 'coral', c2: 'paper', lip: 'coral' },
  { bg: ['#DFFBF7', '#A6DFD6'], skin: 'gold', a: 'wine', b: 'gold', hair: 'wine', cloth: 'wine', c2: 'paper', lip: 'wine' },
  { bg: ['#1E4E4D', '#0B2224'], skin: 'copper', a: 'gold', b: 'ink', hair: 'paper', cloth: 'gold', c2: 'ink', lip: 'coral' },
];
const GREY = { bg: ['#CFE0DD', '#93B0AC'], skin: ['#EAF3F1', '#C3D6D3', '#9DB8B4'], a: ['#55797A', '#3C5C5D'], b: ['#A9C2BF', '#8AA7A4'], hair: ['#55797A', '#3C5C5D'], cloth: ['#55797A', '#3C5C5D'], c2: ['#DDE9E7', '#B7CCC9'], lip: ['#8AA7A4', '#6D8C89'] };

let n = 0;
const P = (d, f, x = '') => `<path d="${d}" fill="${f}" ${x}/>`;
const O = (x, y, r, f, e = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${e}/>`;
const B = (x, y, w, h, r, f, e = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${e}/>`;
const L = (d, w, c, cap = 'butt', e = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="${cap}" stroke-linejoin="round" ${e}/>`;
const RING = (x, y, r, w, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
const G = (t, s) => `<g transform="${t}">${s}</g>`;

/** A pen for one drawing: its own ids, and shapes that are light on the right and shaded on the left of the axis. */
function pen(axis = 100) {
  const id = `ct${(++n).toString(36)}`;
  const defs = [`<clipPath id="${id}l"><rect x="${axis - 900}" y="-900" width="900" height="1800"/></clipPath><clipPath id="${id}r"><rect x="${axis - .4}" y="-900" width="900" height="1800"/></clipPath>`];
  const two = (draw, c) => { const [a, b] = Array.isArray(c) ? c : K[c]; return `<g clip-path="url(#${id}r)">${draw(a)}</g><g clip-path="url(#${id}l)">${draw(b)}</g>`; };
  return {
    id, defs, two,
    S: (d, c, x = '') => two(f => P(d, f, x), c),
    SO: (x, y, r, c) => two(f => O(x, y, r, f), c),
    SL: (d, w, c, cap) => two(f => L(d, w, f, cap), c),
    clip: (d, s, k, rule = 'nonzero') => { defs.push(`<clipPath id="${id}${k}"><path d="${d}" clip-rule="${rule}"/></clipPath>`); return `<g clip-path="url(#${id}${k})">${s}</g>`; },
    grad: (k, stops, [x1, y1, x2, y2] = [1, 0, .1, 1]) => { defs.push(`<linearGradient id="${id}${k}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`); return `url(#${id}${k})`; },
  };
}

// ───────────────────────── the head ─────────────────────────
const JAW = {
  u: 'M48 64V122A52 56 0 0 0 152 122V64Z',
  sq: 'M47 64V146A32 32 0 0 0 79 178H121A32 32 0 0 0 153 146V64Z',
  v: 'M48 64V112C48 146 78 168 100 180 122 168 152 146 152 112V64Z',
  dome: 'M48 92A52 56 0 0 1 152 92V122A52 56 0 0 1 48 122Z',
};
const NOSE = [
  'M99 88H100L119 132A6 6 0 0 1 113 141H99Z',
  'M99 90H100C113 92 121 108 121 134A7 7 0 0 1 112 141L99 137Z',
  'M99 112H100A15 15 0 0 1 100 142H99Z',
  'M99 84H100L128 134 99 142Z',
];
const EY = 108, XL = 74, XR = 126;

/** Half-closed eye: a circle cut by its lid. k = how far the lid is down, p = where the pupil looks. */
function eye(x, lid, { k = .5, p = 5, r = 18, pr = 8.5 } = {}) {
  const h = -r + 2 * r * k, w = Math.sqrt(Math.max(0, r * r - h * h));
  if (k >= 1) return O(x, EY, r, lid) + L(`M${x - r - 2} ${EY + 3}A${r + 2} ${r} 0 0 0 ${x + r + 2} ${EY + 3}`, 5.5, INK, 'round') + L(`M${x - 11} ${EY + 18}l-4 7M${x} ${EY + 21}v8M${x + 11} ${EY + 18}l4 7`, 4, INK, 'round');
  const y = k ? Math.max(EY + h + 2, EY - r + pr + 3) : EY;
  return O(x, EY, r, '#fff') + O(x + p, y, pr, INK) + O(x + p + pr * .36, y + pr * .36, pr * .26, '#fff')
    + (k ? P(`M${x - w} ${EY + h}A${r} ${r} 0 ${k > .5 ? 1 : 0} 1 ${x + w} ${EY + h}Z`, lid) + B(x - w - 3, EY + h - 3, 2 * w + 6, 5.5, 2.7, INK) : '');
}
const brow = (x, y, w, h, c, t = 0) => { const r = (w * w + h * h) / (2 * h); return P(`M${x - w} ${y}A${r} ${r} 0 0 1 ${x + w} ${y}Z`, c, t ? `transform="rotate(${t} ${x} ${y})"` : ''); };
const both = (c, o, o2 = o) => eye(XL, c.skin[2], o) + eye(XR, c.skin[1], o2);
const PATCH = L('M44 86L158 98', 6, INK) + P('M50 92H98V104A24 24 0 0 1 50 104Z', INK);
const SHADES = P('M52 91H148V98H52Z', INK) + P('M49 91H97V104A24 24 0 0 1 49 104Z', INK) + P('M103 91H151V104A24 24 0 0 1 103 104Z', INK) + P('M66 91H78L63 118A24 24 0 0 1 55 113Z', NEON) + P('M120 91H132L117 118A24 24 0 0 1 109 113Z', NEON);
const RIMS = RING(XL, EY, 22, 6, K.gold[1]) + RING(XR, EY, 22, 6, K.gold[0]) + B(95, 103, 10, 6, 3, K.gold[0]);
const MONO = RING(XR, EY, 22, 7, K.gold[0]) + L('M148 112V172', 3, K.gold[0]);

const EYES = [
  /* 0 bored            */ { draw: c => both(c, { k: .5 }) },
  /* 1 one brow doubts  */ { draw: c => eye(XL, c.skin[2], { k: .62 }) + eye(XR, c.skin[1], { k: .28 }) + brow(XL, 90, 20, 7, c.hair[1], 5) + brow(XR, 80, 21, 9, c.hair[0], 8) },
  /* 2 sunglasses       */ { draw: () => '', on: SHADES, hide: 1 },
  /* 3 wide awake       */ { draw: c => both(c, { k: 0, p: 0, r: 21, pr: 6 }) },
  /* 4 patch            */ { draw: c => eye(XR, c.skin[1], { k: .42 }), on: PATCH, one: 1 },
  /* 5 gold spectacles  */ { draw: c => both(c, { k: .42, r: 17, p: 0 }), on: RIMS },
  /* 6 from the side    */ { draw: c => both(c, { k: .36, p: -8.5 }) + P('M50 82H150V90H50Z', c.hair[1]) },
  /* 7 asleep, he says  */ { draw: c => both(c, { k: 1 }) },
  /* 8 monocle          */ { draw: c => eye(XL, c.skin[2], { k: .66 }) + eye(XR, c.skin[1], { k: .3, p: 0 }) + brow(XL, 90, 20, 7, c.hair[1], 6), on: MONO },
  /* 9 one brow for two */ { draw: c => both(c, { k: .4, p: 4 }, { k: .4, p: -4 }) + P('M48 82L100 97 152 82V95L100 110 48 95Z', c.hair[1]) },
];

const TEETH = (x, y, w, h, m) => B(x, y, w, h, h / 2, INK) + B(x + 3, y + 3, w - 6, h - 6, (h - 6) / 2, '#fff') + L(Array.from({ length: m - 1 }, (_, i) => `M${x + (w * (i + 1)) / m} ${y + 2}v${h - 4}`).join('') + `M${x + 2} ${y + h / 2}h${w - 4}`, 2.4, INK);
// fur: what stays on the face in every mood; draw: the mouth itself
const MOUTHS = [
  /* 0 bored        */ { draw: c => B(82, 151, 36, 7, 3.5, INK) + P('M90 163H110A10 6 0 0 1 90 163Z', c.skin[2]) },
  /* 1 the great 'n'*/ { fur: (c, k) => k.S('M100 161H64A19 19 0 0 1 83 141A20 14 0 0 1 100 147A20 14 0 0 1 117 141A19 19 0 0 1 136 161Z', c.hair) + k.two(f => RING(54, 151, 10.5, 8.5, f) + RING(146, 151, 10.5, 8.5, f), c.hair), low: 1 },
  /* 2 pencil       */ { fur: (c, k) => k.two(f => L('M97 148Q86 145 73 154M103 148Q114 145 127 154', 6, f), c.hair), draw: () => B(86, 160, 28, 6, 3, INK) },
  /* 3 lipstick     */ { draw: (c, k) => G('rotate(-5 100 154)', k.S('M78 153Q90 140 100 147.500 110 140 122 153Z', c.lip) + k.S('M78 153H122A22 13 0 0 1 78 153Z', c.lip) + B(76, 151.5, 48, 3.4, 1.7, INK)) + O(137, 144, 3.4, INK) },
  /* 4 gold tooth   */ { draw: () => P('M68 145H132A32 27 0 0 1 68 145Z', INK) + P('M71 145H129L127 155H73Z', '#fff') + B(103, 145, 14, 13, 1, K.gold[0]) },
  /* 5 toothpick    */ { draw: () => B(80, 152, 40, 7, 3.5, INK) + L('M112 154L168 137', 5.5, K.gold[0], 'round') },
  /* 6 beard        */ { fur: (c, k) => k.S('M42 128H56C62 142 74 141 82 141A20 14 0 0 1 100 146A20 14 0 0 1 118 141C126 141 138 142 144 128H158C160 170 128 190 100 190S40 170 42 128Z', c.hair) + k.two(f => L('M62 158A42 26 0 0 0 138 158M74 156A28 26 0 0 0 126 156', 4.5, f), [c.hair[1], c.hair[0]]), draw: c => B(85, 153, 30, 8, 4, c.skin[0]), low: 1 },
  /* 7 the broom    */ { fur: (c, k) => k.S('M62 141H138V150A38 22 0 0 1 62 150Z', c.hair) + k.two(f => L('M74 145V166M87 145V171M100 145V172M113 145V171M126 145V166', 3.4, f), [c.hair[1], c.hair[0]]), low: 1 },
  /* 8 no comment   */ { draw: (c, k) => k.S('M87 154Q94 144 100 149 106 144 113 154A13 13 0 0 1 87 154Z', c.lip) + B(88, 152.6, 24, 3, 1.5, INK) },
  /* 9 not impressed*/ { draw: () => L('M76 163A26 22 0 0 1 124 163', 7.5, INK, 'round') },
];

const dark = c => (c.bg[0] === WAYS[2].bg[0] || c.bg[0] === WAYS[9].bg[0] ? K.copper : c.bg === GREY.bg ? c.a : K.ink);
const HEADS = [
  /* 0 fedora, price tag still on */ (k, c) => ({ nose: 0, jaw: 'v', hat: 1, front: k.S('M56 62V42C56 18 66 6 80 6 90 6 93 15 100 15 107 15 110 6 120 6 134 6 144 18 144 42V62Z', c.a) + k.S('M55 44H145V64H55Z', c.b) + k.S('M4 62C4 54 14 53 24 56 60 66 140 66 176 56 186 53 196 54 196 62 192 76 146 84 100 84 54 84 8 76 4 62Z', c.a) }),
  /* 1 flat cap */ (k, c) => ({ nose: 2, jaw: 'sq', hat: 1, front: k.S('M30 58A70 46 0 0 1 170 58C170 74 140 78 100 78S30 74 30 58Z', c.a) + k.S('M44 72A76 26 0 0 1 156 72A58 20 0 0 1 44 72Z', [c.a[1], INK]) + k.SO(100, 13, 5.5, c.b) }),
  /* 2 sidara */ (k, c) => { const d = dark(c); return { nose: 1, jaw: 'u', hat: 1, front: G('rotate(-6 100 76)', k.S('M50 72L58 26C60 10 74 4 86 6 94 8 97 14 100 20 103 14 106 8 114 6 126 4 140 10 142 26L150 72Z', d) + k.S('M45 80L51 44C70 44 88 50 100 60 112 50 130 44 149 44L155 80Q100 94 45 80Z', [d[1], d[0]])) }; },
  /* 3 shmagh with iqal */ (k, c) => ({ nose: 1, jaw: 'u', ears: false, back: k.S('M28 200V90A72 78 0 0 1 172 90V200Z', c.dead ? c.c2 : 'paper'), front: k.S('M28 200V90A72 78 0 0 1 172 90V200H147V112A47 42 0 0 0 53 112V200Z', c.dead ? c.c2 : 'paper') + k.SL('M36 54A74 46 0 0 1 164 54', 8.5, c.dead ? c.a : 'ink') + k.SL('M32 69A74 46 0 0 1 168 69', 8.5, c.dead ? c.a : 'ink') + [0, 1, 2, 3, 4, 5].map(i => k.two(f => [36, 151].map(x => B(x, 104 + i * 16, 7, 8, 0, f) + B(x + 7, 112 + i * 16, 7, 8, 0, f)).join(''), c.dead ? c.a : c.b === K.paper ? 'coral' : c.b)).join('') }),
  /* 4 headscarf */ (k, c) => ({ nose: 0, jaw: 'v', ears: false, scarf: 1, front: k.S('M100 14A70 76 0 0 1 170 92C170 124 158 140 152 154L172 200H28L48 154C42 140 30 124 30 92A70 76 0 0 1 100 14ZM100 62A47 52 0 0 0 53 114C53 150 78 170 100 176 122 170 147 150 147 114A47 52 0 0 0 100 62Z', c.a, 'fill-rule="evenodd"') + k.S('M53 114A47 52 0 0 1 147 114 47 40 0 0 0 53 114Z', c.b) + L('M156 150C140 176 110 186 74 200', 6, c.a[1]) }),
  /* 5 bald */ (k, c) => ({ nose: 3, jaw: 'dome', back: k.SO(44, 100, 15, c.hair) + k.SO(156, 100, 15, c.hair), front: P('M116 48A40 40 0 0 1 140 78L131 81A31 31 0 0 0 112 57Z', '#fff'), spikes: 1 }),
  /* 6 slicked back */ (k, c) => ({ nose: 0, jaw: 'sq', spikes: 1, front: k.S('M44 106V76A56 52 0 0 1 156 76V106H148V84A14 14 0 0 0 134 70H66A14 14 0 0 0 52 84V106Z', c.hair) + L('M60 60A62 44 0 0 1 128 32M70 64A62 42 0 0 1 140 42M82 67A60 40 0 0 1 149 55', 4, c.b[0]) }),
  /* 7 curls */ (k, c) => ({ nose: 2, jaw: 'u', ears: false, spikes: 1, back: [[41, 102, 20], [43, 70, 22], [66, 44, 23], [100, 34, 25], [134, 44, 23], [157, 70, 22], [159, 102, 20]].map(q => k.SO(...q, c.hair)).join(''), front: [[60, 72, 15], [80, 64, 16], [100, 67, 15], [120, 64, 16], [140, 72, 15]].map(q => k.SO(...q, c.hair)).join('') }),
  /* 8 bun */ (k, c) => ({ nose: 0, jaw: 'v', spikes: 1, front: k.SO(100, 25, 22, c.hair) + k.SO(100, 25, 11, c.b) + k.S('M44 112V88A56 52 0 0 1 156 88V112A56 46 0 0 0 100 66A56 46 0 0 0 44 112Z', c.hair) + O(45, 140, 8.5, K.gold[1]) + O(155, 140, 8.5, K.gold[0]) }),
  /* 9 bob with rolled ends */ (k, c) => ({ nose: 1, jaw: 'u', ears: false, spikes: 1, back: k.S('M34 158V88A66 66 0 0 1 166 88V158Z', c.hair), front: k.S('M34 158V88A66 66 0 0 1 166 88V158H148V88H52V158Z', c.hair) + k.SO(45, 156, 18, c.hair) + k.SO(155, 156, 18, c.hair) + k.two(f => O(45, 156, 7.5, f) + O(155, 156, 7.5, f), c.b) }),
  /* 10 the pigeon is at home */ (k, c) => ({ nose: 3, jaw: 'sq', front: k.S('M46 104V88A54 32 0 0 1 154 88V104H147A21 21 0 0 0 126 80H74A21 21 0 0 0 53 104Z', c.hair) + (c.dead ? '' : PIGEON) }),
  /* 11 the auntie */ (k, c) => ({ nose: 1, jaw: 'u', ears: false, scarf: 1, front: k.S('M100 10C142 10 162 48 166 92L184 200H16L34 92C38 48 58 10 100 10ZM72 72A18 18 0 0 0 54 90V126A46 52 0 0 0 146 126V90A18 18 0 0 0 128 72Z', c.a, 'fill-rule="evenodd"') + k.S('M54 92V90A18 18 0 0 1 72 72H128A18 18 0 0 1 146 90V92A60 14 0 0 0 54 92Z', c.b) + L('M160 116C158 160 128 184 86 190', 6, c.a[1]) + O(86, 189, 8, K.gold[0]) }),
  /* 12 hair over one shoulder */ (k, c) => ({ nose: 0, jaw: 'v', spikes: 1, ears: false, back: k.SO(154, 116, 12, c.skin) + k.S('M30 200V86A64 62 0 0 1 158 86V110H30Z', c.hair), front: k.S('M30 200V86A64 62 0 0 1 160 84V106H150C146 86 132 76 116 74 104 100 78 112 60 114V200Z', c.hair) + O(155, 141, 9, K.gold[0]) }),
];
const PIGEON = [
  P('M88 62V74M104 62V74', 'none', `stroke="${K.coral[1]}" stroke-width="4"`),
  P('M26 34L78 30V60L30 50Z', K.deep[0]), P('M26 34L38 33V52L30 50Z', INK),
  P('M62 32H112L128 18V44A26 24 0 0 1 102 68H92A34 36 0 0 1 62 32Z', K.paper[0]),
  P('M112 32L117 14H141L138 38A20 20 0 0 1 128 50Z', K.mid[1]),
  O(129, 18, 13, K.paper[1]), P('M140 13L155 19 140 24Z', K.gold[0]), O(132, 16, 4.2, K.coral[1]), O(132, 16, 1.8, INK),
  P('M50 34H98A24 24 0 0 1 74 58C62 58 52 48 50 34Z', K.turq[1]), L('M62 38L72 58M74 36L84 56', 5, INK),
].join('');

const SOLE = 'M-20 -20A20 21 0 0 1 20 -20C20 -5 12 4 13.500 22A13.500 14 0 0 1 -13.500 22C-12 4 -20 -5 -20 -20Z';
const star = (x, y, p, a, b, f, r = 0) => P(Array.from({ length: p * 2 }, (_, i) => { const q = (i * Math.PI) / p + r, s = i % 2 ? b : a; return `${i ? 'L' : 'M'}${(x + Math.sin(q) * s).toFixed(1)} ${(y - Math.cos(q) * s).toFixed(1)}`; }).join('') + 'Z', f);
const HOLES = [[78, 28, 8], [158, 78, 8], [47, 158, 8]], BURN = [[24, 0, 36], [64, -8, 24], [18, 42, 22], [92, -10, 15]];

/** A player. code = colour, eyes, mouth, head. The card itself is damaged by what hits it, and stays so. bare = without the card. */
export function face(code, { mood = 'calm', marks = [], bare = false } = {}) {
  const [ci, ei, mi, hi] = [...String(code).padEnd(4, '0')].map(x => parseInt(x, 36) || 0);
  const w = WAYS[ci % WAYS.length], k = pen(), { S, SO, id } = k, dead = mood === 'dead', has = m => marks.includes(m);
  const c = dead ? { ...GREY, dead } : { bg: w.bg, ...Object.fromEntries(['skin', 'a', 'b', 'hair', 'cloth', 'c2', 'lip'].map(q => [q, K[w[q]]])) };
  const h = HEADS[hi % HEADS.length](k, c);
  let mo = mi % MOUTHS.length; if (h.scarf && MOUTHS[mo].fur) mo = { 1: 9, 2: 0, 6: 8, 7: 3 }[mo]; // never a moustache under a headscarf
  const E = EYES[ei % EYES.length], M = MOUTHS[mo];

  const body = S('M20 210V200A46 30 0 0 1 66 171H134A46 30 0 0 1 180 200V210Z', c.cloth) + S('M74 168H126L100 204Z', c.c2);
  const skin = S(JAW[h.jaw], c.skin) + P(NOSE[h.nose], c.skin[1]);
  const ears = h.ears === false ? '' : SO(46, 116, 12, c.skin) + SO(154, 116, 12, c.skin);

  // expression
  const squint = (x, s) => L(`M${x - 13 * s} ${EY - 11}L${x + 11 * s} ${EY}L${x - 13 * s} ${EY + 11}`, 8, INK, 'round');
  const cross = x => L(`M${x - 11} ${EY - 11}l22 22m0 -22l-22 22`, 8, INK, 'round');
  let eyes = E.draw(c, k), on = E.on || '', mouth = (M.fur ? M.fur(c, k) : '') + (M.draw ? M.draw(c, k) : '');
  if (mood === 'ouch') {
    eyes = (E.one ? '' : squint(XL, 1)) + squint(XR, -1) + brow(XR, 86, 20, 7, c.hair[0], 14) + (E.one ? '' : brow(XL, 86, 20, 7, c.hair[1], -14));
    if (E.hide) on = G('translate(0 17) rotate(13 100 100)', SHADES);
    mouth = M.low ? G('rotate(7 100 150)', M.fur(c, k)) + TEETH(84, 162, 32, 13, 4) : (M.fur ? M.fur(c, k) : '') + TEETH(74, 149, 52, 20, 5);
  } else if (mood === 'smug') {
    eyes = E.one ? eye(XR, c.skin[1], { k: .55, p: -8 }) : both(c, { k: .55, p: 8 }) + brow(XL, 92, 20, 6, c.hair[1], 0) + brow(XR, 82, 21, 9, c.hair[0], 6);
    mouth = M.fur ? (mo === 6 ? M.fur(c, k) + L('M86 154Q104 164 116 151', 7, c.skin[0], 'round') : G('rotate(-7 100 150)', M.fur(c, k)) + (M.low ? '' : L('M84 160Q104 170 120 156', 6.5, INK, 'round'))) : mo === 3 || mo === 4 ? mouth : L('M78 152Q106 172 128 145', 7.5, INK, 'round') + (mo === 5 ? L('M120 154L172 142', 5.5, K.gold[0], 'round') : '');
  } else if (dead) {
    eyes = E.hide ? '' : (E.one ? '' : cross(XL)) + cross(XR);
    if (E.hide) on += L('M64 100l16 14m0-14l-16 14M118 100l16 14m0-14l-16 14', 5, '#fff', 'round');
    mouth = (M.fur ? M.fur(c, k) : '') + (M.low ? '' : B(80, 158, 40, 7, 3.5, INK));
  }

  // what the others threw
  let over = '', cut = '', rim = '', back = h.back || '', smoke = '';
  if (has('soot')) {
    cut += BURN.map(q => O(...q, '#000')).join('');
    rim += BURN.map(([x, y, r]) => O(x, y, r + 11, INK)).join('') + BURN.map(([x, y, r]) => O(x, y, r + 4.5, K.gold[0])).join('') + BURN.map(([x, y, r]) => O(x, y, r + 1.5, K.coral[1])).join('');
    if (h.spikes) back = Array.from({ length: 9 }, (_, i) => { const q = (-64 + i * 16) * Math.PI / 180, s = Math.sin(q), t = Math.cos(q), r = i % 2 ? 98 : 88; return P(`M${100 + 52 * s - 9 * t} ${96 - 52 * t - 9 * s}L${100 + r * s} ${100 - r * t}L${100 + 52 * s + 9 * t} ${96 - 52 * t + 9 * s}Z`, i < 4 ? c.hair[1] : c.hair[0]); }).join('') + back;
  }
  const sootOn = has('soot') ? `<g fill="${INK}" fill-opacity=".86">${star(XL, EY, 9, 31, 23, INK, .2)}${E.one ? '' : ''}${star(XR, EY, 9, 31, 23, INK)}</g>` + L('M66 150l-9 9M76 154l-11 11M136 148l9 9', 5, INK, 'round', 'stroke-opacity=".86"') : '';
  if (has('splat')) over += G('translate(66 70) rotate(-8)', B(-20, 0, 11, 62, 5.5, '#E8432F') + B(3, 0, 13, 84, 6.5, '#E8432F') + B(24, 0, 9, 44, 4.5, '#FF6A45') + [[0, 0, 25], [-24, -8, 12], [-14, -24, 11], [8, -28, 12], [26, -16, 12], [29, 6, 11], [-24, 14, 11]].map(([x, y, r]) => O(x, y, r, x > 4 ? '#FF6A45' : '#E8432F')).join('') + P('M4 -25A25 25 0 0 1 4 25Z', '#FF6A45') + [[-8, -8, 20], [9, -10, -30], [-6, 10, 80], [12, 8, 140]].map(([x, y, r]) => P('M0 -6C4 -1 4 4 0 5C-4 4 -4 -1 0 -6Z', K.gold[0], `transform="translate(${x} ${y}) rotate(${r})"`)).join(''));
  if (has('slipper')) { const f = ['1', '6'].includes(String(ci)) ? K.wine[1] : K.coral[1]; over += G('translate(132 134) rotate(24) scale(1.22)', k.clip(SOLE, [-38, -29, -20, -11, -2, 7, 16, 25, 34].map(y => B(-24, y, 48, 5.6, 0, f)).join('') + L('M0 -26L-19 0M0 -26L19 0', 6, f), 'so') ); }
  if (has('shot')) {
    cut += HOLES.map(([x, y, r]) => O(x, y, r, '#000')).join('');
    rim += HOLES.map(([x, y, r], i) => star(x, y, 9, r + 11, r + 5, PAPER, i) + O(x, y, r + 3.5, INK)).join('');
    smoke = L('M78 22C66 8 92 -2 80 -16M158 72C148 60 170 52 160 38', 6, '#DDF8F4', 'round', 'stroke-opacity=".92"');
  }
  const blade = has('knife') ? G('translate(118 44) rotate(38)', KNIFE_IN) : '';

  const ground = bare ? '' : `<rect x="26" y="2" width="148" height="196" rx="17" fill="${k.grad('g', [[0, c.bg[0]], [1, c.bg[1]]])}"/>`;
  k.defs.push(`<clipPath id="${id}c"><path d="M-60 -60H260V168H${bare ? 260 : 174}V181A17 17 0 0 1 157 198H43A17 17 0 0 1 26 181V168H-60Z"/></clipPath>`);
  if (rim) k.defs.push(`<clipPath id="${id}k"><rect x="26" y="2" width="148" height="196" rx="17"/></clipPath>`);
  if (cut) k.defs.push(`<mask id="${id}m" maskUnits="userSpaceOnUse" x="-20" y="-20" width="240" height="240"><rect x="-20" y="-20" width="240" height="240" fill="#fff"/>${cut}</mask>`);
  const ribbon = dead && !bare ? k.clip('M43 2H157A17 17 0 0 1 174 19V181A17 17 0 0 1 157 198H43A17 17 0 0 1 26 181V19A17 17 0 0 1 43 2Z', P('M20 74L96 -2H128L20 106Z', INK), 'rb') : '';
  const figure = `<g clip-path="url(#${id}c)">${back}${body}${ears}${skin}${h.mid || ''}${sootOn}${mouth}${eyes}${on}${h.front || ''}${MOOD_OVER(mood, E, c)}</g>`;
  const all = `<g ${cut ? `mask="url(#${id}m)"` : ''}>${ground}${figure}${ribbon}${over}${rim ? `<g clip-path="url(#${id}k)">${rim}</g>` : ''}</g>${smoke}${blade}`;
  return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" style="overflow:visible"><defs>${k.defs.join('')}</defs>${has('knife') ? G('rotate(-5 118 44)', all) : all}</svg>`;
}
const MOOD_OVER = () => '';
// blade first (0,0) = where it goes in, pointing down, handle up
const KNIFE_IN = P('M-9 2A9 4 0 0 0 9 2L9 -30H-9Z', K.paper[0]) + P('M-9 2A9 4 0 0 0 0 5V-30H-9Z', K.turq[1]) + `<ellipse cx="0" cy="2" rx="13" ry="4.500" fill="${INK}"/>` + P('M-9 0L-9 -30H9L9 0A9 4 0 0 1 -9 0Z', K.paper[0]) + P('M-9 0L-9 -30H0V4A9 4 0 0 1 -9 0Z', K.turq[1]) + B(-15, -38, 30, 9, 3, K.gold[0]) + P('M-10 -38V-70A10 10 0 0 1 10 -70V-38Z', K.coral[0]) + P('M-10 -38V-70A10 10 0 0 1 0 -80V-38Z', K.wine[0]) + O(0, -48, 3, PAPER) + O(0, -64, 3, PAPER);

export const PARTS = [WAYS.length, EYES.length, MOUTHS.length, HEADS.length];

// ───────────────────────── the four suits, tomato and rose ─────────────────────────
const RED = ['#FF6A50', '#D63C36'];
const ITEMS = {
  slipper: k => G('rotate(24 60 60)', k.S('M60 4C82 4 90 20 88 40 86 56 80 64 80 82 80 102 74 116 60 116S40 102 40 82C40 64 34 56 32 40 30 20 38 4 60 4Z', 'deep') + k.S('M60 11C76 11 82 24 81 40 79 54 73 64 73 82 73 98 70 109 60 109S47 98 47 82C47 64 41 54 39 40 38 24 44 11 60 11Z', 'turq')
    + k.S('M60 20C64 20 66 23 68 27L89 50C90 57 85 62 80 59L60 40 40 59C35 62 30 57 31 50L52 27C54 23 56 20 60 20Z', RED) + O(60, 29, 5, K.gold[0])),
  knife: () => G('rotate(42 60 60)', P('M49 66V22C49 10 60 -2 60 -2S73 14 73 34V66Z', K.paper[0]) + P('M49 66V22C49 10 60 -2 60 -2V66Z', K.turq[1]) + B(38, 64, 44, 11, 4, K.gold[0]) + P('M38 68A4 4 0 0 1 42 64H60V75H42A4 4 0 0 1 38 71Z', K.gold[1]) + P('M48 75H72V110A12 12 0 0 1 48 110Z', RED[0]) + P('M48 75H60V122A12 12 0 0 1 48 110Z', K.wine[0]) + O(60, 86, 4, PAPER) + O(60, 105, 4, PAPER)),
  gun: () => G('rotate(-8 60 60)', P('M70 58H98L107 104A7 7 0 0 1 100 112H82A7 7 0 0 1 75 106Z', RED[0]) + P('M70 58H84L94 112H82A7 7 0 0 1 75 106Z', K.wine[0]) + `<path d="M46 60V66A13 13 0 0 0 59 79H74" fill="none" stroke="${K.ink[1]}" stroke-width="7"/>` + P('M10 28H96A10 10 0 0 1 106 38V62H40L34 54H10A4 4 0 0 1 6 50V32A4 4 0 0 1 10 28Z', K.ink[1]) + P('M10 28H96A10 10 0 0 1 106 38V44H6V32A4 4 0 0 1 10 28Z', K.mid[0]) + B(14, 20, 10, 10, 2, K.ink[1]) + P('M94 28L104 18H112V30L104 38Z', K.ink[1]) + L('M78 33V43M86 33V43M94 33V43', 4, K.ink[1]) + O(90, 84, 5, K.gold[0])),
  grenade: k => k.SO(60, 74, 40, RED) + k.S('M44 40L36 12 50 22 60 8 70 22 84 12 76 40A34 12 0 0 1 44 40Z', RED) + k.clip('M60 50L82 74 60 98 38 74Z', B(30, 44, 60, 60, 0, K.wine[1]) + [[60, 60], [50, 70], [70, 70], [60, 79], [51, 86], [69, 86], [42, 76], [78, 76]].map(([x, y]) => O(x, y, 5.2, x < 60 ? K.gold[1] : K.gold[0])).join(''), 'sd') + L('M74 30H88C102 32 108 50 106 74', 9, K.gold[0], 'round') + RING(24, 34, 11, 6, K.gold[1]) + L('M34 34H50', 6, K.gold[1], 'round'),
  tomato: k => k.S('M60 26C92 18 114 42 110 70 107 96 84 110 60 110S13 96 10 70C6 42 28 18 60 26Z', RED) + star(60, 32, 5, 34, 10, K.deep[0]) + B(55, 6, 10, 24, 5, K.deep[1]) + P('M88 50A26 26 0 0 1 96 74L88 75A20 20 0 0 0 82 55Z', '#fff'),
  rose: k => L('M60 62V116', 8, K.deep[0], 'round') + P('M60 104C78 104 90 94 92 78 76 78 62 88 60 104Z', K.mid[0]) + P('M60 96C44 96 32 88 28 74 44 74 58 82 60 96Z', K.deep[1]) + k.SO(60, 38, 34, RED) + L('M60 12A26 26 0 1 1 34 38A18 18 0 0 1 70 34A10 10 0 0 1 58 46', 6, K.wine[1], 'round'),
};
export function item(kind) {
  const k = pen(60), s = (ITEMS[kind] || ITEMS.slipper)(k);
  return `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" style="overflow:visible"><defs>${k.defs.join('')}</defs>${s}</svg>`;
}

// ───────────────────────── wordmark: two lines, a knife through the card ─────────────────────────
export function logo() {
  const k = pen(160), t = (y, s, f, w) => `<text x="160" y="${y}" text-anchor="middle" direction="rtl" font-family="Alexandria, Cairo, sans-serif" font-weight="900" font-size="${s}" fill="${f}" textLength="${w}" lengthAdjust="spacingAndGlyphs">`;
  const g = k.grad('g', [[0, '#A6FFF3'], [.45, '#5DB8AD'], [.55, '#8CE8DF'], [1, '#32736D']], [1, 0, 0, 1]);
  return `<svg viewBox="0 0 320 210" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="مافيا المحلة" style="overflow:visible"><defs>${k.defs.join('')}</defs>${B(16, 14, 288, 184, 26, INK)}${B(16, 6, 288, 184, 26, g)}${t(84, 74, INK, 200)}مافيا</text>${t(168, 58, PAPER, 222)}المحلة</text>${G('translate(286 34) rotate(34)', KNIFE_IN)}</svg>`;
}

// ───────────────────────── role pictures: a court figure and its other half, upside down ─────────────────────────
const ROLES = { citizen: ['0070', 'slipper', ['#A6F4EB', '#3F9C91']], mafia: ['1201', 'knife', ['#FF8571', '#A32B3A']], boss: ['3210', 'gun', ['#FF7763', '#731725']], doctor: ['7588', 'tomato', ['#DDF8F4', '#5DB8AD']], detective: ['0820', 'rose', ['#5DB8AD', '#143B3B']] };
export function role(id) {
  const [code, sign, bg] = ROLES[id] || ROLES.citizen, k = pen(150), f = face(code, { bare: true, mood: id === 'boss' ? 'smug' : 'calm' }).replace('<svg ', '<svg x="64" y="-2" width="172" height="172" ');
  const half = k.clip('M0 0H300V170.5H0Z', k.S('M24 171V166A44 26 0 0 1 68 142H232A44 26 0 0 1 276 166V171Z', WAYS[+code[0]].cloth) + f, 'h');
  const s = item(sign).replace('<svg ', '<svg x="14" y="14" width="42" height="42" ');
  return `<svg viewBox="0 0 300 340" xmlns="http://www.w3.org/2000/svg"><defs>${k.defs.join('')}<linearGradient id="${k.id}b" x1="1" y1="0" x2="0" y2="1"><stop stop-color="${bg[0]}"/><stop offset="1" stop-color="${bg[1]}"/></linearGradient></defs><rect width="300" height="340" rx="22" fill="url(#${k.id}b)"/>${half}<g transform="rotate(180 150 170)">${half}${s}</g>${s}</svg>`;
}
