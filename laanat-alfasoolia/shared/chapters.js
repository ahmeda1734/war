// The story, as places on the river. dx = metres to the right of the river's middle; the beans are laid along the best way by themselves.
import { River, wayThrough, dice } from './river.js';

const rock = (y, dx, r = 1) => ({ y, dx, r });
const reed = (y, dx, r = 1.1, more = {}) => ({ y, dx, r, ...more });
/** a hedge of reeds from one place to another; `dry` lists which clumps are dry (they prick), `weak` ones break when hit fast */
function hedge(y0, dx0, y1, dx1, { r = 1.05, dry = [], weak = false } = {}) {
  const n = Math.max(1, Math.round(Math.hypot(y1 - y0, dx1 - dx0) / (r * 1.55))), list = [];
  for (let i = 0; i <= n; i++) list.push(reed(y0 + ((y1 - y0) * i) / n, dx0 + ((dx1 - dx0) * i) / n, r * (0.92 + ((i * 7) % 5) * 0.04), { ...(dry.includes(i) || dry === 'all' ? { dry: true } : {}), ...(weak ? { weak: true } : {}) }));
  return list;
}

const STORY = [
  {
    id: 1, name: 'استلام الجدر', hint: 'push', length: 212, warm: 200, hard: 0.8, look: 'morning',
    river: [[-14, 0, 5.4, 0.5], [11, 0, 5.4, 0.7], [24, 0, 6.3, 0.85], [40, 0, 6.2, 0.95], [62, 2.2, 6, 1.1], [88, -2.4, 6, 1.2], [112, 0.6, 5.7, 1.25], [136, 0, 7.8, 1], [158, -1, 7.2, 1.05], [180, 2, 5.6, 1.45], [202, 0, 5.6, 1.35], [214, 0, 5.2, 0.6], [246, 0, 5.2, 0.3]],
    rocks: [rock(47, 4.9, 0.9), rock(58, -4.7, 1.05), rock(74, -3.4, 1.15), rock(85, 3.9, 1), rock(98, -0.3, 1), rock(110, 4.3, 1.1), rock(117, -4.2, 1), rock(168, -3.9, 1.25), rock(178, 3.5, 1), rock(189, -3, 1.05), rock(199, 3.3, 1)],
    whirls: [{ y: 146, dx: 0.4, r: 5.8, s: 2.5 }],
    trails: [[9, 22, 1.7], [30, 42, 1.7], [50, 70, 1.8], [78, 94, 1.8], [101, 122, 1.9], [128, 140, 1.9], [154, 172, 1.8], [180, 205, 1.9]],
  },
  {
    id: 2, name: 'متاهة الگصب', hint: 'reeds', length: 246, warm: 230, look: 'marsh',
    river: [[-14, 0, 5.4, 0.6], [11, 0, 5.4, 0.8], [22, 0, 6.6, 0.9], [34, 0, 8.2, 0.9], [66, 0, 8.2, 0.95], [78, 1, 7, 1], [90, 0, 7.6, 1.05], [128, 0, 7.6, 1.05], [142, -1, 6.4, 1.2], [156, 0, 9.4, 0.9], [196, 0, 9.4, 0.9], [210, 1.5, 5.4, 1.5], [232, -1, 5.4, 1.5], [248, 0, 5.2, 0.6], [280, 0, 5.2, 0.3]],
    reeds: [
      ...hedge(36, 0.2, 60, -0.2, { r: 1.25, dry: [3, 8, 9] }),
      ...hedge(92, -7.6, 94, 0.4, { dry: [4] }), ...hedge(107, 7.6, 109, -0.2, { dry: [4] }), ...hedge(122, -7.6, 124, 0.4, { dry: [3, 4] }),
      ...hedge(141, -5.4, 141, 4.6, { r: 0.95, weak: true }),
      ...hedge(158, -3.4, 178, -3.2, { r: 1.1, dry: [2, 6] }), ...hedge(166, 3.2, 192, 3.4, { r: 1.1, dry: [5, 10, 11] }), ...hedge(186, -8.8, 190, -2.8, { r: 1.05, dry: [3] }),
      reed(212, -4.6, 0.9, { dry: true }), reed(217, 4.4, 0.95, { dry: true }), reed(224, -4.4, 0.95, { dry: true }), reed(230, 4.4, 0.9, { dry: true }),
    ],
    rocks: [rock(74, 4.9, 1)],
    food: [{ y: 28, dx: 0, kind: 'laban' }, { y: 131, dx: 0.8, kind: 'lablabi' }, { y: 200, dx: 0.5, kind: 'lablabi' }],
    ducks: [{ y: 80, dx: 2, n: 2 }, { y: 150, dx: -3, n: 1 }],
    trails: [[8, 24, 1.7], [38, 60, 1.7], [70, 86, 1.8], [98, 104, 1.7], [113, 119, 1.7], [146, 162, 1.8], [168, 192, 1.8], [206, 238, 1.9]],
  },
  {
    id: 3, name: 'الجسر المكسور', hint: 'bridge', length: 262, warm: 250, hard: 1.15, look: 'evening',
    river: [[-14, 0, 5.4, 0.6], [11, 0, 5.4, 0.85], [22, 0, 6.3, 1], [40, 1.5, 6, 1], [50, 0, 6.6, 0.35], [66, 0, 6.6, 0.5], [78, 0, 6.4, 1.1], [104, -2, 6, 1.35], [122, 0, 7.6, 1.1], [138, 0, 6.8, 0.35], [156, 0, 6.8, 0.5], [170, 1, 7, 1.05], [186, -1.5, 5.6, 1.5], [208, 1.5, 5.6, 1.5], [222, 0, 7, 0.35], [240, 0, 7, 0.5], [262, 0, 5.2, 0.7], [296, 0, 5.2, 0.3]],
    rocks: [rock(28, -3.8, 1.1), rock(36, 3.9, 1), rock(82, 3.4, 1.15), rock(90, -3.6, 1.1), rock(98, 1.9, 1), rock(107, -4.2, 1.1), rock(132, 5.2, 1.1), rock(132, -5.2, 1.1), rock(180, 4.4, 1.1), rock(188, -3.6, 1.1), rock(196, 3.3, 1), rock(204, -3.4, 1.1), rock(213, 3.6, 1)],
    whirls: [{ y: 119, dx: -0.6, r: 5.2, s: -2.6 }],
    bridges: [{ y: 60 }, { y: 150 }, { y: 233 }],
    food: [{ y: 52, dx: 0, kind: 'bagilla' }, { y: 74, dx: -2, kind: 'laban' }, { y: 142, dx: 0.8, kind: 'bagilla' }, { y: 172, dx: 1, kind: 'radish' }, { y: 225, dx: -0.8, kind: 'bagilla' }],
    logs: [{ y: 44, dx: 3.4, a: 1.2 }, { y: 95, dx: -1, a: 0.5 }, { y: 127, dx: 3, a: 1.4 }, { y: 200, dx: 0, a: 0.9 }],
    ducks: [{ y: 168, dx: -3, n: 2 }, { y: 246, dx: 3, n: 1 }],
    trails: [[8, 26, 1.7], [30, 44, 1.7], [68, 84, 1.8], [88, 112, 1.9], [126, 136, 1.8], [158, 178, 1.8], [184, 216, 1.9], [242, 256, 1.8]],
  },
];

function lay(c) {
  const river = new River(c), put = (o) => { const { dx, ...rest } = o; return { ...rest, x: +(river.middle(o.y) + dx).toFixed(2) }; };
  const out = { ...c }; for (const k of ['rocks', 'reeds', 'whirls', 'food', 'logs', 'ducks']) out[k] = (c[k] ?? []).map(put); out.bridges = c.bridges ?? [];
  const way = wayThrough(new River(out)), roll = dice(c.id * 77); out.cost = way.cost;
  out.beans = (c.trails ?? []).flatMap(([a, b, step]) => { const list = [], swing = (roll() - 0.5) * 1.6; for (let y = a, i = 0, n = Math.round((b - a) / step); i <= n; i++, y += step) list.push({ y: +y.toFixed(2), x: +(way.at(y) + Math.sin((i / n) * Math.PI) * swing).toFixed(2) }); return list; });
  return out;
}
export const CHAPTERS = STORY.map(lay);
export const chapterOf = (id) => (id === 0 ? HOME : CHAPTERS.find((c) => c.id === id) ?? CHAPTERS[0]);
/** the pool at home: a toy while friends arrive, and the first thing a new player touches */
export const HOME = { id: 0, name: 'البيت', pool: [-4.2, 6.4], length: 1e6, look: 'morning', river: [[-28, 0, 5.4, 0], [34, 0, 5.4, 0]], rocks: [], reeds: [], food: [], logs: [], bridges: [], beans: [], trails: [], whirls: [{ x: 0, y: 1, r: 9, s: 0.55 }], ducks: [{ y: 4.6, x: -3.2, dx: -3.2, n: 1 }, { y: 5, x: 3, dx: 3, n: 1 }] };
