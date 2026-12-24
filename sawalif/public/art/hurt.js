// What stays on a face after something hit it. shared/hurt.js decides, one letter per mark; this only draws.
import { many } from '../shared/hurt.js';
import { BY_ID, NOSE_Y, mirror, reach } from './faces.js';
import { C, E, F, G, L, P, R } from './ink.js';
import { rose, slipper } from './props.js';

const splat = (x, y, s, r) => G(
  P('M-13-3C-17-11-9-16-4-12-1-19 8-17 9-11 17-13 19-4 13 0 19 5 14 13 8 10 8 18 4 24 1 19-1 12-5 14-8 11-16 13-19 3-13-3Z', '#E8412F', 2.8)
  + F('M-7-5C-7-9-3-10 0-9-3-7-4-5-4-2-6-1-7-3-7-5Z', '#FF9A86') + [[5, -4, 20], [2, 4, -30], [-5, 4, 60]].map(([a, b, c]) => E(a, b, 2, 1.3, '#FFE08A', 0, `transform="rotate(${c} ${a} ${b})"`)).join(''), x, y, s, r);
const SPLATS = [[86, 78, 0.92, 8], [38, 38, 0.8, -24], [36, 88, 0.72, 36], [78, 34, 0.7, 100]];

/** Half shut, blue and yellow around it. */
function shiner(x, y, r) {
  const a = r + 5;
  return E(x, y + 1, a + 2, a, '#8A5BD0', 0, 'opacity=".42"')
    + P(`M${x - r - 1.500} ${y + 1.500}C${x - r} ${y - r - 4} ${x + r} ${y - r - 4} ${x + r + 1.500} ${y + 1.500}Q${x} ${y + 5} ${x - r - 1.500} ${y + 1.500}Z`, '#8F62CF', 3)
    + L(`M${x - 5} ${y - 6}Q${x} ${y - 9} ${x + 5} ${y - 6}`, 2.4, '#B794EA')
    + L(`M${x - 7} ${y + a - 1}Q${x} ${y + a + 3} ${x + 7} ${y + a - 1}`, 2.6, '#6A3FAE');
}
const lump = (x, y) => G(P('M-10 8C-14-8-8-19 1-19S15-8 11 8Z', '#F2917F', 3.2) + F('M-5-9C-4-13-1-15 2-15-1-12-2-9-2-6-4-5-5-7-5-9Z', '#FFC9BC')
  + G(R(-9, -3, 18, 6.5, 3, '#FFE8CF', 2.2), 1, -3, 1, 34) + G(R(-9, -3, 18, 6.5, 3, '#FFE8CF', 2.2) + C(-1.6, 0.2, 0.9, '#D9A777', 0) + C(1.6, 0.2, 0.9, '#D9A777', 0), 1, -3, 1, -34), x, y, 0.95, 8);
const STACK = [[60, 0, -7], [57, -14, 9], [62, -28, -10]];

/** Over the head: tomatoes, black eyes, the lump, the pile of slippers, the rose. */
export function marks(face, hurt = '') {
  if (!hurt) return '';
  const f = BY_ID[face], y = f.eye?.y ?? 56, r = f.eye?.r ?? 9.2, top = f.top + 3, n = k => many(hurt, k);
  return SPLATS.slice(0, n('t')).map(a => splat(...a)).join('')
    + [75.5, 44.5].slice(0, n('e')).map(x => shiner(x, y, r)).join('')
    + (n('b') ? lump(81, top + 7) : '')
    + STACK.slice(0, n('s')).map(([x, dy, a]) => slipper(x, top + dy, 0.8, a)).join('')
    + (n('r') ? rose(101, 40, 0.78, 24) : '');
}
/** Over the nose: a slipper somebody hung up there. */
export function hang(face, hurt = '', level = 0, flip = false) {
  if (!level || !many(hurt, 'k')) return '';
  const len = reach(level), k = 0.5, s = slipper(60 - len * k, NOSE_Y - (2 + level * 1.6) * k + 22, 0.62, 82);
  return flip ? mirror(s) : s;
}
