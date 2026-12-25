// «مقص»: everything is cut with scissors out of a few sheets of paper. No outlines, no texture.
// Depth is one shadow per layer, light from the upper left. Only strings are built here, so it runs on a phone and on a server.
export const info = {
  id: 'cut', name: 'مقص', title: 'Changa 800', text: 'Changa 600',
  colors: { ink: '#0B2224', teal: '#275B57', turquoise: '#52ABA0', light: '#97EBE4', neon: '#5CF5DF', paper: '#F1FBF9', coral: '#F4503F', wine: '#8E2338', gold: '#FFB936', skin: '#EBAA7E' },
};
export const PARTS = [8, 11, 11, 14];

// ---------------------------------------------------------------- the sheets: [light, dark], light falls from the upper left
const SHEET = {
  ink: ['#1F4D4A', '#0B2224'], ink2: ['#2F6B66', '#143B3B'], teal: ['#3F958B', '#1F5853'], turq: ['#8CE8DF', '#419A8F'], mint: ['#D6FFF8', '#7FE3D6'],
  neon: ['#B4FFF4', '#5CF5DF'], paper: ['#FFFFFF', '#D3EAE6'], shade: ['#DDEFEC', '#A9CFC9'], coral: ['#FF8066', '#E23A3C'], hot: ['#F2503F', '#B92237'], wine: ['#A83046', '#681A30'],
  gold: ['#FFDA7A', '#F29D22'], amber: ['#F2A432', '#C06A14'], tan: ['#B87246', '#75401F'],
  // four tones of one skin: face, then the darker cut (nose, ears, neck, lids), then the light one
  a0: ['#FFDDBF', '#F3B68D'], a1: ['#E79C72', '#D07C54'], b0: ['#F9C69C', '#E39B6C'], b1: ['#D5885C', '#B96C43'],
  c0: ['#E3A173', '#C07549'], c1: ['#B26A41', '#94512F'], d0: ['#B87850', '#894D31'], d1: ['#844829', '#66341E'],
  x0: ['#D6E9E5', '#A4C6C0'], x1: ['#8FB5AF', '#7BA39D'],
};
let N = 0, cx = null;
const paint = c => { if (!SHEET[c]) return c; cx.used.add(c); return `url(#${cx.id}${c})`; };
/** One svg. `body` is a function, so that it can ask for paint and holes while it is drawn. */
function draw(w, h, body, attr = '') {
  const up = cx; cx = { id: `k${(++N).toString(36)}_`, used: new Set(), defs: '', n: 0, w, h };
  const inner = body(), { id, used, defs } = cx; cx = up;
  const grads = [...used].map(c => `<linearGradient id="${id}${c}" x1=".1" y1="0" x2=".8" y2="1"><stop stop-color="${SHEET[c][0]}"/><stop offset="1" stop-color="${SHEET[c][1]}"/></linearGradient>`).join('');
  const m = Math.max(w, h), sh = (n, x, y, b, o) => `<filter id="${id}${n}" filterUnits="userSpaceOnUse" x="${-m * .6}" y="${-m * .6}" width="${w + m * 1.2}" height="${h + m * 1.2}" color-interpolation-filters="sRGB"><feDropShadow dx="${x}" dy="${y}" stdDeviation="${b}" flood-color="#06191B" flood-opacity="${o}"/></filter>`;
  const k = m / 200;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" overflow="visible" ${attr}><defs>${grads}${sh('s', 2 * k, 3.4 * k, 1.3 * k, .36)}${sh('S', 3.6 * k, 6.6 * k, 2.4 * k, .38)}${defs}</defs>${inner}</svg>`;
}
/** A piece of paper. */ const P = (d, c, more = '') => `<path d="${d}" fill="${paint(c)}" ${more}/>`;
/** One layer (its own shadow); LL lies higher. */ const L = (...p) => `<g filter="url(#${cx.id}s)">${p.join('')}</g>`, LL = (...p) => `<g filter="url(#${cx.id}S)">${p.join('')}</g>`;
const G = (t, ...p) => `<g transform="${t}">${p.join('')}</g>`;
const C = (x, y, r, c = 'ink') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${paint(c)}"/>`;
/** A hole cut into the sheet: what lies below shows, with the shadow of the upper-left edge on it. */
const hole = (d, below, depth = 2.2, dark = '#06191B') => { const i = `${cx.id}h${cx.n++}`; cx.defs += `<clipPath id="${i}"><path d="${d}"/></clipPath>`; return `<g clip-path="url(#${i})">${P(d, below)}<path d="${d}" fill="none" stroke="${dark}" stroke-opacity=".5" stroke-width="${depth * 2}" transform="translate(${depth * .55} ${depth * .9})"/></g>`; };
/** A disc cut by hand: n straight snips, never quite round. */
const disc = (x, y, r, n = 11, a = .3) => 'M' + Array.from({ length: n }, (_, i) => { const t = a + i * 2 * Math.PI / n, k = r * (1 + .035 * Math.sin(i * 2.4 + a * 7)); return `${(x + k * Math.cos(t)).toFixed(1)} ${(y + k * Math.sin(t)).toFixed(1)}`; }).join('L') + 'Z';
/** A star with n teeth: curls, bursts, splats. `k(i)` stretches single teeth. */
const star = (x, y, R, r, n, a = 0, k = () => 1, sy = 1) => 'M' + Array.from({ length: n * 2 }, (_, i) => { const t = a + i * Math.PI / n, q = (i % 2 ? r : R * k(i / 2)); return `${(x + q * Math.cos(t)).toFixed(1)} ${(y + q * sy * Math.sin(t)).toFixed(1)}`; }).join('L') + 'Z';

// ---------------------------------------------------------------- the players
// colour: the suit and the hat, what goes with it, the skin and the hair
const SUITS = [
  { c: 'coral', lap: 'hot', shirt: 'paper', tie: 'ink', band: 'ink', skin: 'a', hair: 'ink' },
  { c: 'gold', lap: 'amber', shirt: 'ink', tie: 'coral', band: 'ink', skin: 'd', hair: 'ink' },
  { c: 'ink', lap: 'ink2', shirt: 'paper', tie: 'coral', band: 'coral', skin: 'b', hair: 'ink' },
  { c: 'paper', lap: 'shade', shirt: 'ink', tie: 'coral', band: 'ink', skin: 'c', hair: 'ink' },
  { c: 'teal', lap: 'ink2', shirt: 'paper', tie: 'gold', band: 'gold', skin: 'c', hair: 'tan' },
  { c: 'mint', lap: 'turq', shirt: 'paper', tie: 'ink', band: 'coral', skin: 'b', hair: 'wine' },
  { c: 'wine', lap: 'hot', shirt: 'paper', tie: 'gold', band: 'gold', skin: 'a', hair: 'paper' },
  { c: 'tan', lap: 'amber', shirt: 'paper', tie: 'teal', band: 'paper', skin: 'b', hair: 'ink' },
];

const EARS = (s, [xl, xr, y]) => L(P(`M${xl + 8} ${y - 14}L${xl - 9} ${y - 20} ${xl - 6} ${y + 10} ${xl + 9} ${y + 16}Z`, `${s}1`), P(`M${xr - 8} ${y - 16}L${xr + 9} ${y - 23} ${xr + 7} ${y + 7} ${xr - 9} ${y + 14}Z`, `${s}1`));
const NOSES = {
  wedge: 'M105 94L80 131 111 134Z', beak: 'M107 90L73 121 88 135 112 132Z', thin: 'M101 88L90 134 111 135Z', short: 'M102 110L88 130 113 131Z', wide: 'M100 97L77 133 124 132Z',
};

/** Bodies: a suit, a bow tie, a roll neck, a coat, a cloak with a gold hem. Only the shoulders show: these people have no neck. */
const TORSO = {
  suit: s => L(P('M-4 206L12 184 60 165 142 164 190 182 204 206Z', s.c)) + P('M66 166L138 165 110 206 92 206Z', s.shirt) + L(P('M91 176L110 175 114 186 109 206 95 206 88 187Z', s.tie)) + L(P('M62 163L93 206 38 206 44 182Z', s.lap), P('M141 162L108 206 164 206 160 180Z', s.lap)),
  bow: s => L(P('M-4 206L12 184 60 165 142 164 190 182 204 206Z', s.c)) + P('M66 166L138 165 110 206 92 206Z', s.shirt) + L(P('M62 163L92 206 38 206 44 182Z', s.lap), P('M141 162L109 206 164 206 160 180Z', s.lap)) + LL(P('M101 188L70 176 73 206ZM101 188L134 174 131 205Z', s.tie), P('M94 183L110 182 109 197 95 198Z', s.tie)),
  roll: s => L(P('M0 206L18 184 62 170 140 169 184 182 202 206Z', s.c)) + L(P('M56 164L146 162 152 190 101 200 52 192Z', s.lap)),
  coat: s => L(P('M-8 206L10 180 58 166 144 164 192 180 208 206Z', s.c)) + P('M70 166L134 165 101 206Z', s.shirt) + LL(P('M54 150L96 206 22 206 26 170Z', s.lap), P('M150 148L106 206 180 206 176 168Z', s.lap)),
  cloak: s => L(P('M-8 206L8 184 60 166 142 165 192 182 208 206Z', s.c)) + P('M70 166L134 165 118 206 84 206Z', 'paper') + L(P('M68 164L82 206 68 206 54 166ZM136 163L120 206 134 206 150 165Z', 'gold')),
};

// Every head is its own caricature: face (jaw), nose, body, tilt (r), ears [left, right, y] and where eyes, nose and mouth go: [x, y, scale].
// b lies behind the face, f in front. `cloth` heads keep their hair and cloth in peace: whatever is thrown lands on the shoulder.
const HEADS = [
  { // 0 fedora: the brim is wider than the man
    jaw: 'M52 66L153 60 149 134 122 179 86 181 53 138Z', nose: 'wedge', body: 'suit', r: -3, ears: [52, 152, 112], e: [102, 106, 1.22], n: [99, 128, 1.16], m: [103, 157, 1.1], top: [100, 34],
    f: s => LL(P('M49 78L62 10 91 -2 104 13 119 -5 146 6 156 72Z', s.c), P('M46 82L50 54 154 48 158 76Z', s.band), P('M-6 98Q38 62 100 58T208 72L199 91Q150 78 102 81T7 111Z', s.c)),
  },
  { // 1 flat cap: a brick with a slab on it
    jaw: 'M36 62L163 57 167 140 146 176 62 179 33 143Z', nose: 'beak', body: 'coat', r: 2, ears: [36, 165, 116], e: [100, 109, 1.18], n: [97, 131, 1.12], m: [101, 157, 1.16], top: [112, 40],
    f: s => LL(P('M30 80L36 34 88 6 150 6 182 40 174 74Z', s.c)) + L(P('M88 6L150 6 164 72 74 82Z', s.lap)) + LL(P('M-4 108L22 70 142 60 160 78 128 82 18 113Z', s.c)),
  },
  { // 2 sidara: long, thin, educated
    jaw: 'M62 62L140 60 137 140 112 187 91 187 64 142Z', nose: 'thin', body: 'bow', r: -1, ears: [62, 139, 112], e: [101, 107, 1.04], n: [100, 130, 1.04], m: [101, 160, .96], top: [104, 40],
    f: s => LL(P('M47 84L38 4 100 22 160 -12 164 74Z', s.c)) + L(P('M46 88L43 46 163 32 167 78Z', s.lap)),
  },
  { // 3 shmagh with iqal: a tent
    jaw: 'M58 62L146 60 144 136 118 176 88 177 60 139Z', nose: 'beak', body: 'cloak', cloth: 1, e: [102, 108, 1.08], n: [100, 130, 1.04], m: [102, 156, 1.02],
    b: () => L(P('M2 206L32 78 60 24 100 6 144 24 170 78 198 206Z', 'shade')),
    f: s => {
      const k = s.c === 'paper' ? 'ink' : s.c;
      return LL(P('M28 84L58 26 100 6 146 26 176 80 148 98 102 66 56 100Z', 'paper')) + LL(P('M28 84L57 98 60 142 82 192 48 210 -4 206Z', 'paper'), P('M176 80L147 96 144 140 122 192 156 210 204 206Z', 'paper'))
        + P('M34 112L47 122 37 138 26 126ZM30 152L45 163 34 179 21 166ZM170 108L181 121 171 134 159 122ZM173 148L187 161 176 175 163 163Z', k)
        + LL(P('M30 82L60 34 100 14 144 33 174 78 168 93 138 52 101 36 66 54 36 98Z', 'ink')) + L(P('M50 46L70 20 101 4 134 18 156 42 152 54 130 35 101 22 74 38 54 59Z', 'ink'));
    },
  },
  { // 4 headscarf: an arch
    jaw: 'M50 70L154 68 150 130 108 183 95 183 52 133Z', nose: 'short', body: 'coat', cloth: 1, scarf: 1, r: 1, e: [102, 108, 1.16], n: [101, 129, 1], m: [102, 158, 1.02],
    b: s => L(P('M8 206L26 88Q42 0 104 -2 160 0 174 88L190 206Z', s.lap)),
    f: s => LL(P('M24 96Q42 2 104 -2 162 2 176 90L154 100Q138 52 101 48 66 50 52 102L52 136 99 188 54 212 4 206Z', s.c)) + LL(P('M176 86L188 170 162 206 76 212 40 204 99 186 151 133 155 98 136 58Z', s.lap)) + L(P('M168 116L180 126 168 137 157 126Z', s.band)),
  },
  { // 5 bald: a light bulb, everything important sits low
    jaw: 'M30 86Q32 -4 101 -6 170 -4 171 86L148 138 125 180 81 182 55 140Z', nose: 'wide', body: 'roll', bare: 1, r: 2, ears: [44, 158, 114], e: [101, 113, 1.14], n: [101, 133, .92], m: [102, 160, .98], top: [104, 30],
    f: () => P('M48 62Q54 20 88 10L92 19Q66 30 61 62Z', '#fff', 'opacity=".5"'),
  },
  { // 6 slicked back: a wedge with a blade of hair
    jaw: 'M40 54L162 46 142 142 108 185 94 185 60 145Z', nose: 'beak', body: 'suit', r: -4, ears: [50, 154, 108], e: [101, 104, 1.18], n: [99, 128, 1.06], m: [101, 157, 1], top: [104, 24],
    f: s => LL(P('M44 122L28 50 52 8 140 -10 206 22 164 60 158 118 147 110 150 72 104 84 64 58 54 74 58 122Z', s.hair)) + P('M66 20L146 6 160 14 72 30ZM60 42L152 26 158 33 68 51Z', s.hair === 'paper' ? 'shade' : 'teal'),
  },
  { // 7 curls: a storm with a small face in it
    jaw: 'M54 78L148 74 146 142 124 178 80 180 54 145Z', nose: 'wide', body: 'roll', e: [101, 113, 1.1], n: [101, 134, .9], m: [101, 160, .98], r: 1, top: [100, 22],
    b: s => L(P(star(100, 84, 98, 76, 13, .12, i => 1 + .07 * Math.sin(i * 2.1)), s.hair)),
    f: s => LL(P('M42 126L26 74 50 28 100 12 150 26 176 72 160 124 150 104 140 114 130 92 117 106 105 86 92 108 80 92 66 112 56 100 51 120Z', s.hair)),
  },
  { // 8 bun with a gold pin
    jaw: 'M48 62L154 58 150 126 107 184 95 184 52 130Z', nose: 'short', body: 'coat', r: -3, ring: [50, 152, 140], e: [101, 106, 1.2], n: [100, 128, 1], m: [101, 157, 1.04], top: [84, 34],
    b: s => L(P(disc(132, 4, 33, 8, .4), s.hair)) + L(P('M76 -16L190 20 187 29 73 -6Z', 'gold')) + L(P('M38 130L34 60 66 16 138 12 168 50 166 128Z', s.hair)),
    f: s => LL(P('M40 134L34 60 66 16 128 12 78 62 58 84 56 134Z', s.hair), P('M126 12L158 32 168 60 165 132 151 128 148 86 96 62Z', s.hair)),
  },
  { // 9 the one who balances a glass of tea
    jaw: 'M31 74L47 58 154 53 170 69 166 142 133 181 72 183 36 146Z', nose: 'thin', body: 'bow', bare: 1, ears: [38, 163, 116], e: [101, 108, 1.24], n: [100, 130, 1], m: [101, 159, 1.08], top: [150, 62],
    f: () => L(P('M46 48L156 42 138 57 66 60Z', 'paper')) + L(P('M72 47L83 24 71 -14 132 -16 121 22 134 44Z', 'mint'), P('M74 43L85 22 77 0 128 -2 118 21 130 41Z', 'hot'), P('M71 -14L132 -16 131 -9 73 -7Z', 'paper')),
  },
  { // 10 bob: a helmet
    jaw: 'M50 70L154 66 150 128 107 183 96 183 54 132Z', nose: 'thin', body: 'coat', e: [101, 110, 1.18], n: [100, 131, .92], m: [101, 159, 1.02], top: [104, 30],
    b: s => L(P('M16 172L30 46 62 4 142 0 172 42 186 168Z', s.hair)),
    f: s => LL(P('M16 174L30 46 62 2 142 -2 172 42 187 170 150 176 152 86 53 91 56 178Z', s.hair)),
  },
  { // 11 a very small tarboosh on a very big head
    jaw: 'M32 92Q34 30 100 28 168 30 170 90L166 142 136 181 68 183 36 146Z', nose: 'wedge', body: 'bow', bare: 1, r: -2, ears: [36, 167, 118], e: [101, 104, 1.26], n: [98, 128, 1.14], m: [101, 159, 1.18], top: [60, 48],
    f: s => G('rotate(9 110 30)', LL(P('M80 42L90 -10 134 -12 144 38Z', s.c)) + L(P('M110 -13L117 -14 160 0 163 40 151 42 150 8 110 -5Z', s.c === 'ink' ? 'gold' : 'ink'))),
  },
  { // 12 long hair over one eye
    jaw: 'M46 60L156 56 152 126 108 184 96 184 50 130Z', nose: 'short', body: 'suit', r: 2, e: [102, 105, 1.2], n: [102, 128, 1], m: [103, 157, 1.04], top: [130, 26],
    b: s => L(P('M0 206L26 60 66 6 132 0 172 40 198 206Z', s.hair)),
    f: s => LL(P('M0 208L26 60 66 4 134 -4 108 58 84 116 70 208Z', s.hair), P('M132 -4L174 40 199 208 144 200 156 96 146 58Z', s.hair)),
  },
  { // 13 the quiff: a ship's bow
    jaw: 'M50 62L154 58 150 136 122 180 86 182 54 140Z', nose: 'thin', body: 'coat', r: -2, ears: [52, 153, 112], e: [101, 107, 1.2], n: [100, 129, 1], m: [102, 158, 1.06], top: [110, 20],
    f: s => LL(P('M42 122L38 72 -8 40 34 -8 128 -16 176 16 164 114 151 110 152 78 98 66 58 82 56 122Z', s.hair)) + L(P('M-8 40L34 -8 128 -16 98 36 50 56Z', s.hair === 'paper' ? 'shade' : 'teal')),
  },
];

// Eyes stand at (80, 100) and (122, 98). Every entry: (skin, mood) → what is cut; `over` lies on top (glasses, patch).
const Y = 100, EL = [80, Y], ER = [122, Y - 2];
const at = ([x, y], ...p) => G(`translate(${x} ${y})`, ...p);
const brow = (a, b, c = 'ink') => L(P(a, c), P(b, c));
const white = 'M-15 -6L14 -8 11 7 -10 9Z';
const EYES = [
  { calm: () => C(80, 100, 6.2) + C(123, 98, 6.2) + brow('M63 87L93 90 93 82 64 79Z', 'M109 89L140 83 139 75 109 81Z') },
  { over: () => LL(P('M54 86L148 82 147 98 136 114 113 115 104 100 98 100 91 116 68 117 56 103Z', 'ink')) + P('M64 91L77 90 67 109 60 101ZM112 89L124 88 116 107 109 99Z', 'neon'), dark: 1 },
  { calm: s => [EL, ER].map((e, i) => at(e, P('M-16 -2L16 -3 11 12 -10 13Z', 'paper'), C(i ? -1 : 1, 3, 6), L(P('M-19 -13L18 -15 19 1 -19 2Z', `${s}1`)), P('M-11 17L12 16 7 21 -7 22Z', `${s}1`))).join('') },
  { calm: () => at(EL, P(white, 'paper'), C(1, 1, 5.6)) + at(ER, P('M-15 -8L15 -9 13 9 -11 10Z', 'paper'), C(1, 1, 5.6)) + brow('M62 90L95 94 95 87 63 82Z', 'M106 84L126 70 143 82 140 88 126 79 110 91Z') },
  { calm: () => at(ER, P('M-14 -3L15 -5 11 7 -10 8Z', 'paper'), C(-1, 1, 5.2)) + brow('M0 0Z', 'M107 90L140 84 139 77 107 82Z'), over: () => P('M52 112L150 64 152 70 54 118Z', 'ink') + LL(P('M61 90L97 87 99 105 84 118 66 111Z', 'ink')) },
  { calm: () => at(EL, L(P(disc(0, 0, 16.5, 11, .2), 'paper')), C(1, 1, 3.8)) + at(ER, L(P(disc(1, 1, 12.5, 10, .5), 'paper')), C(1, 1, 3.8)) },
  { calm: () => at(EL, P('M-16 -5L15 3 11 10 -10 9Z', 'paper'), C(3, 4, 4.8)) + at(ER, P('M-15 3L16 -7 11 8 -10 10Z', 'paper'), C(-2, 4, 4.8)) + L(P('M58 84L100 97 145 79 146 90 101 109 58 95Z', 'ink')) },
  { calm: () => C(82, 101, 4.8) + C(122, 99, 4.8), over: () => L(...[[80, 100], [124, 98]].map(([x, y]) => `${P(disc(x, y, 18.5, 12, .1) + disc(x, y, 13, 12, .1), 'gold', 'fill-rule="evenodd"')}`), P('M97 97L107 96 107 101 97 102Z', 'gold')) + P('M72 91L79 89 72 103 69 98ZM116 89L123 87 116 101 113 96Z', '#fff', 'opacity=".6"') },
  { calm: () => [EL, ER].map(e => at(e, P('M-17 -5L16 -7 12 8 -11 9Z', 'paper'), C(9, 1, 5.6), P('M-19 -11L17 -13 18 -5 -19 -3Z', 'ink'))).join('') },
  { calm: () => [[EL, -1], [ER, 1]].map(([e, f]) => at(e, G(`scale(${f} 1)`, P('M-13 -4L15 -9 12 8 -9 9Z', 'paper'), C(1, 0, 5.8), P('M-15 -3L13 -12 27 -19 18 -3 -12 2Z', 'ink')))).join('') },
  { calm: () => C(82, 101, 4.6) + C(121, 99, 4.6), over: s => L(P('M50 82L98 92 95 112 72 117 60 108ZM69 96L88 99 87 107 74 109Z', 'coral', 'fill-rule="evenodd"'), P('M152 78L105 90 108 110 131 114 143 105ZM133 93L114 97 116 105 129 106Z', 'coral', 'fill-rule="evenodd"'), P('M96 95L107 94 107 99 96 100Z', 'coral')) },
];
const MOODS = {
  ouch: () => L(P('M65 86L96 100 66 114 65 106 80 100 65 94ZM139 84L108 98 138 112 139 104 124 98 139 92Z', 'ink')),
  smug: s => [EL, ER].map(e => at(e, P('M-15 1L15 0 9 10 -9 11Z', 'paper'), C(4, 4, 5), L(P('M-18 -10L17 -12 18 2 -18 3Z', `${s}1`)))).join('') + brow('M62 86L95 90 95 83 63 79Z', 'M107 80L127 68 143 79 140 85 127 77 110 88Z'),
  dead: () => L(P('M67 90L73 85 81 94 90 86 95 92 87 100 95 109 89 114 80 106 72 114 66 108 74 100ZM109 88L115 83 123 92 131 84 137 90 129 98 137 106 131 112 122 104 114 112 108 106 116 98Z', 'ink')),
};

// Mouths stand around (100, 146). `f` is what grows or hangs there and stays in every mood; a scarf never gets a beard: see SWAP.
const BOW = 'M100 136L122 127 142 134 156 150 138 157 113 156 101 148 89 158 62 159 44 154 58 137 78 129Z';
const MOUTHS = [
  { f: s => LL(P(BOW, s.hair)), hairy: 1 },
  { calm: () => P('M84 154L119 151 119 156 84 159Z', 'ink'), f: s => L(P('M99 139L99 145 66 151 72 142ZM103 139L136 139 141 147 103 145Z', s.hair)), hairy: 1 },
  { calm: () => P('M67 139L137 134 127 160 80 163Z', 'ink') + P('M71 142L83 141 85 155 77 156ZM86 141L98 140 98 155 88 155ZM116 139L132 137 126 152 115 153Z', 'paper') + L(P('M101 140L114 139 113 157 102 158Z', 'gold')) },
  { calm: () => P('M79 146L123 142 123 149 80 153Z', 'ink') + L(P('M112 146L164 126 165 130 114 151Z', 'gold')) },
  { calm: () => L(P('M73 148L93 139 101 143 109 138 134 133 118 148 99 151Z', 'hot'), P('M80 151L99 152 119 149 106 161 92 162Z', 'coral')) },
  { calm: () => P('M83 149L119 147 116 154 87 156Z', 'coral'), f0: s => L(P('M55 108L70 136 100 130 131 134 148 104 150 146 122 190 84 192 53 150Z', s.hair)), hairy: 1 },
  { calm: () => P('M77 147L127 143 127 150 77 154Z', 'ink') },
  { calm: () => P('M78 149L112 148 135 133 134 143 115 157 78 157Z', 'ink') },
  { f: () => LL(P('M76 141L125 137 131 151 115 164 86 166 71 154Z', 'mint')) + L(P(disc(101, 152, 13, 11, .2) + disc(101, 152, 7.5, 11, .2), 'coral', 'fill-rule="evenodd"')) },
  { calm: () => P('M80 144L124 140 124 147 80 151Z', 'ink') + L(P('M91 149L101 148 101 163 92 164ZM103 148L113 147 112 161 103 162Z', 'paper')) },
  { calm: () => P('M85 151L118 148 118 154 85 157Z', 'ink'), f: s => L(P('M99 138L99 145 68 151 74 141ZM103 138L134 138 138 147 103 145Z', s.hair), P('M88 161L114 159 104 192Z', s.hair)), hairy: 1 },
];
const SWAP = { 0: 4, 1: 7, 5: 6, 10: 9 };
const SAYS = {
  ouch: () => P('M80 144L122 140 130 158 116 167 86 168 74 161Z', 'ink') + P('M83 146L120 142 122 150 82 154Z', 'paper'),
  smug: () => P('M78 149L112 148 137 131 136 142 115 157 78 157Z', 'ink'),
  dead: () => P('M78 147L126 143 126 150 78 154Z', 'ink') + L(P('M102 148L120 147 121 163 112 170 103 164Z', 'coral')),
};

// ---------------------------------------------------------------- what the others threw at it
const SOLE = 'M-9 -29L6 -31 14 -22 13 -6 10 8 13 22 5 31 -8 31 -13 21 -10 5 -14 -10 -14 -22Z';
const knifeStuck = (x, y, a, k = 1) => G(`translate(${x} ${y}) rotate(${a}) scale(${k})`, P('M-17 -3L17 -4 16 3 -16 4Z', '#06191B'), L(P('M-9 0L-9 -34 10 -36 12 0Z', 'paper')), P('M4 0L4 -35 10 -36 12 0Z', 'shade'), L(P('M-13 -34L14 -37 15 -44 -14 -42Z', 'gold')), L(P('M-10 -42L11 -44 14 -86 -8 -90Z', 'ink')), C(1, -57, 2.6, 'gold'), C(2, -73, 2.6, 'gold'));
const puff = (x, y, k = 1) => G(`translate(${x} ${y}) scale(${k})`, L(P('M-3 0L4 0 9 -12 2 -22 10 -36 4 -50 -3 -36 -7 -21 -1 -12Z', 'paper', 'opacity=".92"')));
const HITS = {
  slipper: () => G('rotate(28)', hole(SOLE, 'hot', 2.4), P('M-10 -20L9 -22 9 -18 -10 -16ZM-10 -12L9 -14 9 -10 -9 -8ZM-7 16L8 14 8 18 -7 20ZM-7 23L6 22 5 26 -6 27Z', 'wine')),
  shot: (h, x0, y0) => (h.cloth ? [[26, 192, 7], [44, 180, 6]] : [[x0 - 26, y0 + 8, 7.5], [x0 + 2, y0 - 6, 6], [x0 + 26, y0 + 6, 7]]).map(([x, y, r], i) => (i === 1 ? puff(x + 2, y - 6, .9) : '') + hole(disc(x, y, r, 9, i), 'neon', 2.6)).join(''),
  soot: () => P(star(62, 122, 17, 9, 7, .3, i => 1 + .25 * Math.sin(i * 2.7)) + star(141, 118, 18, 10, 7, .9, i => 1 + .25 * Math.sin(i * 1.7)) + star(108, 72, 17, 9, 7, .5, i => 1 + .3 * Math.sin(i * 2.1), .8), 'ink', 'opacity=".82"'),
  splat: () => L(P(star(66, 74, 33, 17, 9, .5, i => 1 + .3 * Math.sin(i * 1.9)) + 'M52 88L64 88 60 124 55 126ZM72 88L82 86 79 108 75 108Z', 'coral')) + P('M56 66L61 69 56 74ZM70 60L76 62 71 67ZM68 78L74 79 69 85ZM80 72L85 73 81 78Z', 'gold'),
  knife: (h, x0, y0) => (h.cloth ? knifeStuck(172, 192, 38, .9) : knifeStuck(x0 + 26, y0 + 12, 42, 1)),
};
const BURST = () => L(P(star(100, 78, 112, 62, 12, .1, i => 1 - .12 * Math.abs(Math.sin(i * 1.7))), 'gold')) + P(star(100, 80, 92, 52, 12, .34, i => 1 - .14 * Math.abs(Math.sin(i * 2.3))), 'coral');

/** A player. code = four base-36 digits: colour, eyes, mouth, head. */
export function face(code, { mood = 'calm', marks = [], cls = '' } = {}) {
  const [a, b, c, d] = [...String(code).padStart(4, '0')].map(x => parseInt(x, 36) || 0);
  const suit = { ...SUITS[a % SUITS.length] }, eyes = EYES[b % EYES.length], h = HEADS[d % HEADS.length];
  let m = c % MOUTHS.length; if (h.scarf && m in SWAP) m = SWAP[m];
  const mouth = MOUTHS[m], dead = mood === 'dead', sk = dead ? 'x' : suit.skin, has = k => marks.includes(k), rough = mood === 'ouch' || dead;
  const [tx, ty] = h.top ?? [100, 34], hop = rough && !h.cloth && !h.bare && h.f && !h.b ? 'translate(5 -9) rotate(6 100 70)' : '';
  const put = ([x, y, k], [ox, oy], ...p) => G(`translate(${x} ${y}) scale(${k}) translate(${-ox} ${-oy})`, ...p);
  return draw(200, 200, () => {
    const look = mood === 'calm' ? eyes.calm : eyes.dark ? null : MOODS[mood], say = mood === 'calm' ? mouth.calm : mouth.f && !mouth.hairy ? null : SAYS[mood];
    const over = eyes.over?.(sk) ?? '';
    return G('translate(6 11) scale(.94)', has('soot') ? BURST() : '', G(`rotate(${(h.r ?? 0) + (dead ? 9 : 0)} 100 190)`, h.b?.(suit) ?? ''), TORSO[h.body](suit),
      G(`rotate(${(h.r ?? 0) + (dead ? 9 : 0)} 100 190)`, h.ears ? EARS(sk, h.ears) : '',
        LL(P(h.jaw, `${sk}0`)), h.ring ? L(P(`M${h.ring[0] - 6} ${h.ring[2] - 14}L${h.ring[0] + 6} ${h.ring[2] - 14} ${h.ring[0]} ${h.ring[2] + 14}ZM${h.ring[1] - 6} ${h.ring[2] - 16}L${h.ring[1] + 6} ${h.ring[2] - 16} ${h.ring[1]} ${h.ring[2] + 12}Z`, 'gold')) : '',
        put(h.m, [100, 148], mouth.f0?.(suit) ?? '', say?.(sk) ?? '', mouth.f?.(suit) ?? ''),
        put(h.n, [100, 115], L(P(NOSES[h.nose], `${sk}1`))),
        has('soot') ? put(h.e, [101, 99], HITS.soot()) : '',
        put(h.e, [101, 99], look?.(sk) ?? '', rough ? G('translate(-6 12) rotate(-9 100 100)', over) : mood === 'smug' ? G('translate(0 5)', over) : over),
        has('slipper') ? G(h.cloth ? 'translate(136 134) scale(.8)' : `translate(${h.m[0] + 41} ${h.m[1] - 31}) scale(.98)`, HITS.slipper()) : '',
        G(hop, h.f?.(suit) ?? '', has('splat') ? HITS.splat(h) : '', has('soot') ? puff(h.cloth ? 22 : tx - 34, h.cloth ? 176 : ty + 4, 1.1) + puff(h.cloth ? 186 : tx + 32, h.cloth ? 170 : ty + 2, .9) : '', has('shot') ? HITS.shot(h, tx, ty) : '', has('knife') ? HITS.knife(h, tx, ty) : '')));
  }, `class="face ${cls}" role="img"`);
}

export function item(kind) { return draw(100, 100, () => ITEMS[kind](), `class="item" role="img"`); }
const ITEMS = {
  slipper: () => G('rotate(32 50 50)', LL(P('M34 6L58 2 72 14 74 38 67 58 72 80 62 98 40 99 29 84 32 58 25 36 26 14Z', 'ink')), L(P('M37 12L56 9 66 18 67 38 60 58 65 79 58 91 43 92 36 81 38 58 32 36 32 18Z', 'gold')), LL(P('M46 24L55 23 78 50 74 62 51 38 27 64 22 53Z', 'coral'))),
  knife: () => G('rotate(-45 50 50)', LL(P('M-12 52L48 34 50 62 14 63Z', 'paper')), P('M-12 52L14 63 50 62 50 55Z', 'shade'), L(P('M46 32L55 31 57 65 48 66Z', 'gold')), LL(P('M55 35L108 32 113 58 57 61Z', 'ink')), C(71, 47, 3, 'gold'), C(90, 46, 3, 'gold')),
  gun: () => LL(P('M62 46L82 40 98 82 92 92 74 91Z', 'coral')) + L(P('M40 48L70 48 66 70 46 70ZM46 53L51 65 61 65 64 53Z', 'ink', 'fill-rule="evenodd"')) + P('M53 48L58 48 56 62 52 61Z', 'ink') + LL(P('M2 22L74 18 82 10 92 14 86 30 86 44 66 54 42 52 40 40 4 42Z', 'ink')) + L(P('M42 20L66 18 68 48 44 50Z', 'teal')) + P('M44 28L64 26 64 30 44 32ZM45 39L65 37 65 41 45 43Z', 'ink') + P('M6 27L38 25 38 29 6 31Z', 'teal'),
  grenade: () => LL(P('M48 32L74 38 90 58 83 82 62 97 37 97 16 81 11 57 26 38Z', 'coral')) + ['M34 46L43 56 35 68 25 58Z', 'M55 45L65 56 56 69 46 57Z', 'M75 50L83 61 76 72 67 61Z', 'M31 71L41 80 35 91 24 82Z', 'M54 72L64 82 55 93 45 82Z', 'M74 74L81 80 72 90 66 82Z'].map(d => hole(d, 'wine', 1.6)).join('') + L(P('M34 40L28 16 41 24 50 9 58 24 71 15 65 41 49 46Z', 'hot')) + LL(P('M40 20L62 14 88 30 96 66 87 68 79 38 60 26 42 30Z', 'ink')) + L(P(disc(24, 20, 14, 11, .2) + disc(24, 20, 8.5, 11, .2), 'gold', 'fill-rule="evenodd"')),
  tomato: () => LL(P('M30 28L70 26 92 44 90 74 68 94 32 94 10 74 8 44Z', 'coral')) + P('M18 48L32 38 28 54 20 64Z', '#fff', 'opacity=".4"') + LL(P(star(51, 30, 30, 10, 6, .2), 'teal')) + L(P('M47 30L46 8 55 6 55 30Z', 'ink')),
  rose: () => L(P('M50 52L57 52 50 100 43 100Z', 'teal')) + L(P('M50 74L76 58 80 74 60 84Z', 'teal')) + LL(P('M20 20L48 4 78 16 86 42 66 62 36 62 16 44Z', 'hot')) + L(P('M20 20L48 32 40 62 16 44Z', 'coral')) + L(P('M78 16L86 42 66 62 46 58 56 28Z', 'coral')) + L(P('M36 16L62 14 66 34 50 46 36 36Z', 'hot')) + L(P('M44 20L60 22 52 36Z', 'coral')),
};
// the wordmark, snipped out of the letters with straight cuts only (generated once from Changa 800)
const WORD = ['M70.0 124.2 80.5 134.4 69.9 144.4 60.5 133.5ZM93.7 124.1 103.4 134.3 92.9 144.7 82.5 133.3ZM172.1 60.7 172.0 114.8 28.8 114.2 29.4 38.5 48.8 39.5 48.5 92.5 72.0 93.0 72.0 58.5 91.8 57.7 91.4 92.9 114.6 92.6 113.3 70.3 124.3 59.3 147.9 56.4ZM151.3 91.5 152.7 78.5 132.6 78.9 132.0 92.6ZM289.0 66.9 291.5 114.8 188.1 114.7 188.4 39.2 207.3 38.7 207.3 92.6 229.6 93.1 229.3 72.0 235.6 60.7 271.3 56.7 281.9 59.6ZM247.9 92.4 272.1 92.1 271.9 77.9 247.8 79.5ZM143.8 23.7 153.1 33.7 143.2 44.2 132.4 34.5Z', 'M53.5 213.6 54.6 193.8 58.3 189.5 66.6 187.3 91.7 187.6 91.5 209.3 106.3 209.4 106.4 175.0 119.0 175.2 118.9 209.3 140.0 208.8 147.3 205.3 149.5 202.8 145.6 200.4 129.7 200.7 127.8 187.4 139.6 186.0 149.2 187.6 156.7 191.2 166.0 208.8 178.7 209.1 180.7 189.8 201.5 186.4 210.4 187.8 215.0 191.0 217.4 209.1 232.4 209.2 232.8 175.6 244.5 175.6 244.6 222.9 161.9 222.5 157.9 220.8 155.7 215.4 148.0 220.6 139.9 222.5 68.1 222.8 57.7 220.3ZM65.8 201.9 67.3 208.4 79.6 208.7 79.0 201.2ZM191.2 208.9 205.3 208.8 205.5 199.9 190.6 200.9ZM254.9 223.0 254.8 175.1 266.8 175.7 266.7 222.9ZM67.6 166.1 73.4 172.7 67.6 178.9 60.5 172.7ZM81.3 166.3 88.0 172.7 81.2 178.9 74.8 172.0Z'];
/** The wordmark: white letters on a sheet of ink, the second word on a strip of coral, a fedora on the last alef. Reads on any ground. */
export function logo() {
  return draw(320, 300, () => G('translate(0 34)', LL(P('M8 26L306 12 315 178 12 190Z', 'ink')) + LL(P('M34 158L292 150 300 252 28 262Z', 'coral')) + LL(P(WORD[0], 'paper', 'fill-rule="evenodd"')) + L(P(WORD[1], 'paper', 'fill-rule="evenodd"'))
    + G('translate(-2 -26) rotate(-9 40 40) scale(.52)', LL(P('M49 78L62 10 91 -2 104 13 119 -5 146 6 156 72Z', 'gold'), P('M46 82L50 54 154 48 158 76Z', 'ink2'), P('M-6 98Q38 62 100 58T208 72L199 91Q150 78 102 81T7 111Z', 'gold')))), 'class="logo" role="img" aria-label="مافيا المحلة"');
}
/** The big pictures on the card: a poster with one player on it, far too large, and the thing he is known for. */
const ROLES = {
  citizen: ['turq', '4166', () => ''], mafia: ['wine', '2060', () => G('translate(196 214) scale(1.1)', ITEMS.knife())], boss: ['hot', '2820', () => ''],
  doctor: ['mint', '3755', () => G('translate(214 40)', LL(P('M20 0L44 -1 45 20 66 19 67 43 46 44 47 66 22 67 21 45 0 46 -1 21 20 20Z', 'coral')))], detective: ['teal', '7311', () => G('translate(178 190)', LL(P('M62 60L74 50 116 104 100 116Z', 'gold')), LL(P(disc(38, 34, 42, 13, .2) + disc(38, 34, 30, 13, .2), 'ink', 'fill-rule="evenodd"')), P(disc(38, 34, 30, 13, .2), 'neon', 'opacity=".45"'))],
};
export function role(id) {
  const [bg, code, prop] = ROLES[id] ?? ROLES.citizen;
  return draw(300, 340, () => P('M0 0H300V340H0Z', bg) + P('M300 0L300 150 40 340 0 340 0 210Z', '#fff', 'opacity=".12"') + `<svg x="-12" y="30" width="324" height="324" viewBox="0 0 200 200" overflow="visible">${face(code)}</svg>` + prop(), 'class="role" role="img" style="overflow:hidden"');
}
