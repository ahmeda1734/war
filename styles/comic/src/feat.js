import { INK, uid, path, ring, ink, fill, dot, oval, at, form } from './ink.js';
import { NEON, GLOW, WHITE, CORAL, GOLD, RED } from './body.js';

// ---- brows: [near, far]
const BROWS = {
  flat: ['92,84! 98,75 114,70 130,73 139,81! 129,81 114,79 102,82 z', '52,78! 60,71 72,72 84,82! 71,81 60,80 z'],
  up: ['93,75! 100,62 116,54 132,60 140,73! 129,68 115,64 104,70 z', '52,79! 60,73 72,74 84,84! 71,83 60,82 z'],
  high: ['93,72! 100,61 115,55 131,59 139,70! 128,67 115,64 103,69 z', '53,71! 60,62 71,61 82,71! 71,70 61,71 z'],
  angry: ['90,90! 96,79 114,71 132,68 141,73! 130,77 114,81 101,89 z', '51,71! 60,69 74,76 87,90! 72,85 60,79 z'],
  sad: ['95,73! 104,70 118,72 131,79 139,88! 127,85 114,81 103,80 z', '53,87! 60,79 72,73 83,73! 72,81 61,87 z'],
  thin: ['94,81! 104,69 118,63 132,67 141,79! 130,72 118,69 106,75 z', '53,77! 60,68 72,66 84,77! 72,72 62,73 z'],
  bush: ['88,88! 92,75 112,65 133,67 144,81! 133,84 114,81 101,86 z', '49,79! 56,67 72,68 88,84! 72,85 60,84 z'],
};
const brows = (o, k, [a, b] = [0, 0]) => at(fill(BROWS[k][0], o.k), 0, a) + at(fill(BROWS[k][1], o.k), 0, b);

/** One eye, seen from three quarters. open: how far the lid is up, low: how far the lower lid hangs. */
const eye = (o, near, { open = 1, low = 1, look = [-4, 1], pr = 7.6, lid = o.t, lash = 5.6, bare = 0, crease = 1 } = {}) => {
  const i = uid('e'), u = open, v = low;
  const w = near ? `92,97 101,${95 - 9 * u} 113,${94 - 12 * u} 125,${94 - 9 * u} 134,94 124,${95 + 7 * v} 111,${95 + 10 * v} 100,${95 + 7 * v} z` : `58,96 63,${95 - 8 * u} 71,${94 - 11 * u} 78,${95 - 8 * u} 84,98 76,${95 + 7 * v} 69,${95 + 9 * v} 62,${95 + 6 * v} z`;
  const l = near ? '89,97 97,83 112,76 128,80 137,93 124,96 108,96 z' : '55,96 60,83 71,77 81,83 86,98 72,97 z';
  const p = near ? [113 + look[0], 95 + look[1]] : [71 + look[0] * 0.75, 95 + look[1]];
  return (bare ? '' : fill(l, lid)) + (crease && !bare ? ink(near ? '94,87 104,79 117,77 130,83' : '58,87 65,80 74,79 81,85', 2.2, 0.4, 0.5) : '')
    + `<clipPath id="${i}"><path d="${path(w)}"/></clipPath>` + fill(w, WHITE) + `<g clip-path="url(#${i})">${dot(p[0], p[1], near ? pr : pr * 0.9)}${dot(p[0] - pr * 0.32, p[1] + pr * 0.12 + (u < 0.4 ? pr * 0.3 : -pr * 0.35), pr * 0.27, WHITE)}</g>`
    + ink(near ? `89,98 100,${94 - 9 * u} 113,${93 - 12 * u} 125,${93.5 - 9 * u} 137,93` : `54,96 62,${94 - 8 * u} 71,${93 - 11 * u} 79,${94.5 - 8 * u} 86,100`, lash, near ? 0.25 : 0.4, near ? 0.4 : 0.3)
    + ink(near ? `99,${97 + 7 * v} 111,${97.5 + 10 * v} 125,${96.5 + 7 * v}` : `62,${97 + 6 * v} 69,${97.5 + 9 * v} 77,${96.5 + 7 * v}`, 2.4);
};
const both = (o, a, b = a) => eye(o, 0, b) + eye(o, 1, a);
const shut = (o, near) => near ? fill('89,97 97,84 112,78 128,81 137,94 124,104 108,105 z', o.t) + ink('136,83! 100,96! 137,103!', 5.6, 0.35, 0.35) + ink('98,88 92,95 97,104', 2.6) : fill('55,96 60,84 71,79 81,85 86,98 74,104 62,103 z', o.t) + ink('56,86! 82,97! 58,105!', 5.2, 0.35, 0.35);
const cross = near => near ? ink('100,83 112,94 126,106', 6.4, 0.3, 0.3) + ink('127,83 113,94 99,106', 6.4, 0.3, 0.3) : ink('60,84 70,95 80,106', 5.8, 0.3, 0.3) + ink('80,84 70,95 60,106', 5.8, 0.3, 0.3);

// ---- glasses and the patch
const SUN = ['86,85! 112,80 138,79! 140,92 133,106 115,111 98,107 88,97 z', '49,87! 66,84 82,87! 82,98 76,108 64,110 54,105 49,95 z'];
const sun = (dead) => ink('136,82 146,85 154,90', 6, 0, 0, INK, 1) + ink('80,90 84,87 90,89', 6, 0, 0, INK, 1) + [0, 1].map(i => form(SUN[i], '#143B3B', dead ? '' : fill(i ? '64,78! 74,78! 58,116! 48,116! z' : '112,74! 128,74! 106,116! 90,116! z', NEON) + fill(i ? '78,78! 81,78! 65,116! 62,116! z' : '133,74! 138,74! 116,116! 111,116! z', NEON), { w: 4 })).join('') + (dead ? at(ink('102,86 112,95 124,105', 4.6, 0.3, 0.3, GLOW) + ink('124,85 113,95 102,106', 4.6, 0.3, 0.3, GLOW) + ink('58,88 66,97 74,106', 4.2, 0.3, 0.3, GLOW) + ink('74,88 66,97 58,106', 4.2, 0.3, 0.3, GLOW)) : '');
const rims = () => ink('132,90 144,88 154,91', 4, 0, 0, INK, 1) + `<g fill="none" stroke="${INK}" stroke-width="7.4"><ellipse cx="113" cy="95" rx="21" ry="20"/><ellipse cx="67" cy="96" rx="15" ry="18.500"/><path d="M82 93q5-5 10-1"/></g><g fill="none" stroke="${GOLD}" stroke-width="3.6"><ellipse cx="113" cy="95" rx="21" ry="20"/><ellipse cx="67" cy="96" rx="15" ry="18.500"/><path d="M82 93q5-5 10-1"/></g>` + fill('124,80! 129,84! 118,111! 112,112! z', '#FFFFFFA0');
const patch = o => ink('60,58 76,70 94,85', 5, 0, 0, INK, 1) + ink('136,84 146,82 158,78', 5, 0, 0, INK, 1) + form('90,86! 114,78 138,82! 136,99 125,111 108,111 95,103 z', INK, fill('98,90 112,84 122,84 108,92 100,98 z', '#3E6A6D'), { w: 1.5 });

const BEAT = { ouch: 'high', smug: 'up', dead: 'sad' };
/** Twelve pairs of eyes. m = mood. Glasses and patch stay on in every mood, only crooked. */
export const EYES = [
  (o, m) => pair(o, m, () => both(o, { open: 0.12, low: 0.85, look: [-3, 1], pr: 8 }) + brows(o, 'flat')), // heavy lids
  (o, m) => pair(o, m, () => eye(o, 0, { open: 0.45, low: 0.8, look: [2, 0] }) + eye(o, 1, { open: 1.05, look: [2, 0] }) + ink('100,52 114,46 130,50', 2.4) + brows(o, 'up')), // one brow up
  (o, m) => (m === 'ouch' ? eye(o, 0, { open: 1.2, pr: 4 }) + shut(o, 1) + brows(o, 'high', [-4, -4]) + at(sun(), 3, 12, 1, 9, 100, 95) : m === 'dead' ? brows(o, 'sad', [-4, -4]) + sun(1) : brows(o, m === 'smug' ? 'up' : 'flat', [-3, -3]) + sun()), // sunglasses
  (o, m) => (m === 'dead' ? cross(0) : m === 'ouch' ? eye(o, 0, { open: 1.35, low: 1.2, pr: 4.4 }) : eye(o, 0, { open: m === 'smug' ? 0.2 : 0.4, low: 0.9 })) + patch(o) + brows(o, m === 'ouch' ? 'high' : m === 'smug' ? 'up' : 'flat', [-4, 0]), // patch
  (o, m) => pair(o, m, () => eye(o, 0, { open: 1.3, low: 1.35, look: [0, 1], pr: 3.6, bare: 1 }) + eye(o, 1, { open: 1.45, low: 1.5, look: [-1, 1], pr: 4.4, bare: 1 }) + brows(o, 'high', [-4, -5])), // staring
  (o, m) => pair(o, m, () => both(o, { open: 0.02, low: 0.36, look: [-5, 1], pr: 7 }) + ink('137,90 144,86', 2.4) + ink('138,95 146,95', 2.4) + ink('137,100 143,104', 2.4) + brows(o, 'angry', [-2, 0])), // slits
  (o, m) => (m === 'dead' ? cross(0) + cross(1) : m === 'ouch' ? eye(o, 0, { open: 1.2, low: 1.2, pr: 4, bare: 1 }) + shut(o, 1) : both(o, { open: m === 'smug' ? 0.3 : 0.95, low: 1.05, look: [-2, 1], pr: 9 })) + brows(o, m === 'ouch' ? 'high' : 'thin', [-6, -5]) + at(rims(), 0, m === 'ouch' ? 7 : 0, 1, m === 'ouch' ? 7 : 0, 95, 95), // round glasses
  (o, m) => pair(o, m, () => fill('97,104 112,112 128,103 125,114 111,118 99,113 z', o.t) + fill('60,103 69,109 79,103 77,112 69,115 62,111 z', o.t) + both(o, { open: 0.3, low: 1, look: [-3, 3], pr: 7 }) + ink('99,113 111,117.500 125,113', 2.4) + ink('62,111 69,114.500 77,111', 2.2) + brows(o, 'sad')), // no sleep
  (o, m) => pair(o, m, () => both(o, { open: 0.5, low: 0.7, look: [-4, 1], pr: 7 }) + fill('49,76! 60,68 76,77 87,82 98,74 116,66 134,67 144,79! 130,79 114,79 99,87 87,92 74,87 61,81 z', o.k)), // one brow for two eyes
  (o, m) => pair(o, m, () => eye(o, 0, { open: 0.4, low: 0.8, lid: o.c, lash: 6.6, look: [-3, 0] }) + eye(o, 1, { open: 0.45, low: 0.85, lid: o.c, lash: 7, look: [-3, 0] }) + fill('126,91! 136,91 149,80! 143,92 134,97 z', INK) + fill('60,92! 55,94 46,86! 50,96 57,99 z', INK) + brows(o, 'thin')), // drawn eyes
  (o, m) => pair(o, m, () => eye(o, 0, { open: 0.7, low: 0.9, look: [-2, 0] }) + fill('89,97 97,84 112,78 128,81 137,94 124,103 108,104 z', o.t) + ink('92,95 102,101 114,102 126,99 136,92', 5.4, 0.3, 0.3) + ink('124,102 128,107', 2.6) + ink('130,99 136,103', 2.6) + brows(o, 'up', [6, 0])), // wink
  (o, m) => pair(o, m, () => both(o, { open: 0.25, low: 0.9, look: [10, 0], pr: 7 }) + brows(o, 'bush')), // looks at the neighbour
];
const pair = (o, m, calm) => m === 'ouch' ? eye(o, 0, { open: 1.4, low: 1.35, look: [-1, 0], pr: 3.8, bare: 1 }) + shut(o, 1) + brows(o, 'high', [2, -6])
  : m === 'smug' ? eye(o, 0, { open: 0.2, low: 0.7, look: [2, 0] }) + eye(o, 1, { open: 0.3, low: 0.75, look: [2, 0] }) + brows(o, 'up')
  : m === 'dead' ? cross(0) + cross(1) + brows(o, 'sad', [-3, -3]) : calm();
export const sootEyes = o => eye(o, 0, { open: 1.35, low: 1.3, look: [0, 0], pr: 4, bare: 1 }) + eye(o, 1, { open: 1.45, low: 1.45, look: [0, 0], pr: 4.8, bare: 1 });

// ---- mouths. on: painted on the skull (stubble) · draw: under the nose · over: in front of the nose
const line = (s = '63,144 82,144 106,141') => ink(s, 5, 0.3, 0.35) + ink('72,152 82,154 94,151', 2.6);
const teeth = (gold = -1) => { // an open mouth full of teeth
  const i = uid('m'), s = '60,137! 74,138 92,136 111,130! 111,142 101,153 84,157 68,152 z';
  return `<path d="${ring(s, 2.4, 0.2)}" fill="${INK}"/><clipPath id="${i}"><path d="${path(s)}"/></clipPath>${fill(s, INK)}<g clip-path="url(#${i})">${fill('56,132! 116,126! 116,140! 96,146! 60,146! z', WHITE)}${gold >= 0 ? fill('83,132! 94,130! 94,150! 83,150! z', GOLD) : ''}${[71, 82.5, 94, 104].map((x, k) => ink(`${x},132 ${x + 0.5},147`, 2.2, 0, 0, INK, 1)).join('')}${fill('70,157 84,149 100,151 104,162! 70,162! z', CORAL)}</g>`;
};
const spark = (x, y, r, c = WHITE) => { const q = (a, b) => `${x + a * r},${y + b * r}!`; return fill([q(0, -1), q(0.2, -0.2), q(1, 0), q(0.2, 0.2), q(0, 1), q(-0.2, 0.2), q(-1, 0), q(-0.2, -0.2), 'z'].join(' '), c); };
const lips = (c, d) => fill('62,144! 69,138 75,140 83,136 96,138 108,136! 99,144 84,146 72,146 z', c) + fill('65,146! 74,146 84,147 102,142! 96,153 83,157 71,153 z', d) + ink('61,144 72,145.500 84,146 98,143 111,136', 3.6, 0.2, 0.3) + fill('74,150 82,151 86,149 82,153 z', '#FFFFFFB0');
const WALRUS = '74,131! 84,127 100,130 114,137 124,147! 114,152 100,152 86,148 74,145 63,149 53,150 45,145! 52,137 62,130 z', PENCIL = '58,139! 65,133 74,132! 90,131 109,134! 92,137 75,137! 67,137 z';
const CURL = '74,132! 86,128 100,131 112,139 121,138 125,130 120,126 117,131! 115,122 126,119 133,128 131,141 119,150 103,149 88,145 74,142! 62,147 50,149 41,142 40,130 47,122 55,126 52,133! 49,129 46,134 49,140 57,138 65,131 z';
const BEARD = '132,96! 136,116 128,130 114,136 98,131 84,128 72,129 62,134 56,132 50,126! 47,146 54,166 70,180 92,186 114,180 134,162 148,140 152,118! 146,108 144,98! z';
const HAIRY = new Set([0, 1, 5, 8, 9, 10]);
export const isHairy = i => HAIRY.has(i);
/** Fourteen mouths. chin = [x, y] of this jaw. */
export const MOUTHS = [
  { draw: (o, m) => say(o, m, '66,152 82,154 99,151') + form(WALRUS, o.k, fill('84,131 98,133 110,140 100,138 88,136 z', o.d), { w: 2.6 }) }, // walrus
  { draw: (o, m) => (m === 'calm' ? line('65,146 82,146.500 102,143') : say(o, m)) + fill(PENCIL, o.k) }, // pencil line
  { draw: (o, m) => (m === 'dead' ? say(o, m) : teeth(1) + spark(89, 139, 9)) }, // gold tooth
  { draw: (o, m) => say(o, m), over: (o, m) => m === 'ouch' ? at(form('-20,-1.500! 18,-2! 18,2! -20,1.500! z', '#FFE2AE', '', { w: 2.2 }), 40, 160, 1, -50) : form('40,157! 84,142.500! 85,146! 41,160.500! z', '#FFE2AE', '', { w: 2.4 }) }, // toothpick
  { draw: (o, m) => m === 'ouch' ? teeth() : m === 'dead' ? say(o, m) : lips('#C8203A', RED) }, // lipstick smirk
  { draw: (o, m) => form(BEARD, o.k, fill('62,140 74,170 104,178 136,150 130,176 90,192 54,176 z', '#0B222455') + fill('120,136 134,128 140,114 142,128 130,144 z', o.d), { w: 4.4 }) + (m === 'ouch' ? teeth() : m === 'dead' ? say(o, m) : ink('66,143 82,144 102,141', 4.6, 0.3, 0.3, INK) + fill('70,147 82,150 98,146 90,153 80,154 z', '#C8786A')) }, // full beard
  { draw: (o, m) => say(o, m) }, // nothing to declare
  { draw: (o, m) => m === 'calm' ? ink('60,152 70,143 84,140 98,142 109,149', 5.4, 0.3, 0.3) + ink('74,153 84,151 94,153', 2.6) + ink('112,144 116,150 114,156', 2.6) : say(o, m) }, // the frown
  { on: (o, j) => fill('40,126! 58,132 72,128 90,127 108,132 122,118 134,100! 170,110! 170,190! 40,190! z', '#24474C4D'), draw: (o, m) => say(o, m, '64,146 82,144 104,138') }, // three days without a razor
  { draw: (o, m) => say(o, m, '68,151 82,153 97,150') + form(CURL, o.k, '', { w: 2.4 }) }, // handlebar
  { draw: (o, m, [x, y]) => (m === 'calm' ? line('66,146 82,146 101,143') : say(o, m)) + fill(PENCIL, o.k) + form(`${x - 15},${y - 12} ${x},${y - 9} ${x + 16},${y - 13} ${x + 15},${y + 3} ${x + 3},${y + 14} ${x - 8},${y + 9} ${x - 14},${y} z`, o.k, '', { w: 2.4 }) }, // goatee
  { draw: (o, m) => m === 'ouch' ? teeth() : m === 'dead' ? say(o, m) : ink('66,140 72,144 66,149', 4.4) + ink('72,144 84,143', 2.6), over: (o, m) => m === 'ouch' ? ['34,140 44,134 50,142 46,152 36,152 z'].map(s => form(s, '#FF8FA8', '', { w: 3 })).join('') : m === 'dead' ? '' : form('66,145 62,131 48,126 33,131 27,146 33,161 48,166 62,160 z', '#FF8FA8', fill('62,124 52,146 60,170 80,170 80,124 z', '#E8627F') + fill('36,140 42,133 50,132 44,138 39,146 z', WHITE), { w: 4.4 }) }, // bubble gum
  { draw: (o, m) => (m === 'ouch' ? teeth() : say(o, m, '60,141 82,145 108,139') + (m === 'dead' ? '' : form('77,145! 88,144.500! 88,155 82,157 77,154 z', WHITE, '', { w: 2.8 }))) }, // one tooth looks out
  { draw: (o, m) => (m === 'ouch' ? teeth() : m === 'dead' ? say(o, m) : lips('#8E2B4E', '#B8436A')) + dot(116, 132, 3.2, INK) }, // beauty spot
];
/** The bare mouth in every mood; calm is a straight line. */
const say = (o, m, calm) => m === 'ouch' ? teeth() : m === 'smug' ? ink('64,146 80,148 97,143 112,131', 5.2, 0.3, 0.3) + ink('113,124 118,130 115,138', 3) + ink('74,155 84,156 94,152', 2.6)
  : m === 'dead' ? ink('62,146 82,143 106,145', 5, 0.3, 0.3) + form('84,146! 100,146! 101,157 93,163 85,157 z', CORAL, ink('92,146 92,156', 2.2), { w: 3 }) : line(calm);
export { eye, spark, BROWS, both, brows, lips };
