// The story, as places down the river. A chapter is a list of pieces; everything in a piece stands at metres from the piece's own beginning
// and d metres to the right of the river's middle. The beans are laid along the best way by themselves.
import { River, wayThrough, dice } from './river.js';

const pier = (at, d, r = 1.2, look = 'stone') => ({ k: 'pier', at, d, r, look });
const rock = (at, d, r = 1.1) => ({ k: 'rock', at, d, r });
const stake = (at, d) => ({ k: 'stake', at, d, r: 0.34 });
const food = (at, d, kind) => ({ k: 'food', at, d, kind });
/** a hedge of reeds from one place to another; `dry` lists which clumps are dry (they prick), `weak` ones break when hit fast */
function hedge(at0, d0, at1, d1, { r = 1.05, dry = [], weak = false } = {}) {
  const n = Math.max(1, Math.round(Math.hypot(at1 - at0, d1 - d0) / (r * 1.5))), list = [];
  for (let i = 0; i <= n; i++) list.push({ k: 'reed', at: at0 + ((at1 - at0) * i) / n, d: d0 + ((d1 - d0) * i) / n, r: r * (0.92 + ((i * 7) % 5) * 0.04), ...(dry.includes(i) || dry === 'all' ? { dry: true } : {}), ...(weak ? { weak: true } : {}) });
  return list;
}

const STORY = [
  {
    id: 1, name: 'استلام الجدر', warm: 300, rough: 1.9, look: 'morning', // rough: how much a knock spills here
    course: [
      { len: 24, half: 7, run: 0.7, name: 'jetty' },
      { len: 42, turn: 80, half: 6.5, run: 1.6, name: 'bend' },
      { len: 48, half: 6.9, run: 1.8, name: 'piers', things: [pier(9, -2.7, 1.25), pier(23, 2.8, 1.25), pier(37, -2.5, 1.25)] },
      { len: 46, turn: -152, half: 6.2, run: 2.1, name: 'round' },
      { len: 14, fall: 1.1, half: 6.8, run: 2.4, bank: 'quay', name: 'weir' },
      { len: 48, turn: 4, half: 6.8, run: 1.7, name: 'wheel', things: [{ k: 'wheel', at: 26, R: 9.4, up: 8, n: 5, v: 0.26 }] },
      { len: 26, turn: 42, half: 7.8, run: 0.9, save: 1, name: 'save1' },
      { len: 52, turn: 104, half: 7.4, run: 1.4, name: 'herd', things: [{ k: 'herd', at: 16, dir: 1, v: 2, row: [0, 2.5, 9.6, 12.1, 14.6], rest: 2.8 }, { k: 'herd', at: 36, dir: -1, v: 2.4, row: [0, 2.5, 5, 12.4], rest: 2.6, at0: 4 }] },
      { len: 46, half: 5.8, run: 1.5, bank: 'quay', name: 'check', things: [{ k: 'wall', at: 10, d: -5.4, w: 1.9 }, { k: 'wall', at: 20, d: 5.4, w: 1.9 }, { k: 'boom', at: 33, zone: 9 }] },
      { len: 44, turn: -138, half: 4.9, run: 2.4, bank: 'quay', name: 'twist', things: [stake(10, 3.7), stake(17, 3.6), stake(24, 3.6), stake(31, 3.8)] },
      { len: 34, turn: 62, half: 4.9, run: 2.5, bank: 'quay', name: 'twist2', things: [stake(9, -3.7), stake(16, -3.6), stake(23, -3.7)] },
      { len: 26, turn: -34, half: 7.6, run: 0.9, save: 2, name: 'save2' },
      { len: 60, turn: -30, half: 6.8, run: 1.9, name: 'wheels', things: [{ k: 'wheel', at: 18, R: 9.4, up: 8, n: 6, v: 0.32 }, { k: 'wheel', at: 45, R: 9.4, up: 8, n: 6, v: -0.36, at0: 1.4 }] },
      { len: 62, turn: 138, half: 5.8, run: 6.4, drop: 7, bank: 'boulder', name: 'slide', things: [rock(16, -2.9, 1.3), rock(29, 2.7, 1.3), rock(42, -2.2, 1.2), rock(52, 3.4, 1.1)] },
      { len: 24, turn: -46, half: 9, run: 1.4, name: 'home' },
    ],
    trails: [[8, 40], [62, 108], [150, 158], [190, 232], [262, 292], [312, 330], [346, 368], [388, 418], [470, 500], [518, 560]],
  },
  {
    id: 2, name: 'متاهة الگصب', warm: 330, rough: 2.4, look: 'marsh',
    course: [
      { len: 22, half: 7, run: 0.8, edge: 'reed', name: 'gate' },
      { len: 34, turn: -84, half: 5.3, run: 1.5, edge: 'reed', name: 'lane', things: [...hedge(10, 5.2, 27, 5.2, { r: 0.9, dry: [2, 3, 4, 8, 9] })] },
      { len: 20, half: 5.2, run: 1.7, edge: 'reed', name: 'lane2' },
      { len: 46, turn: 162, half: 5.2, run: 1.7, edge: 'reed', name: 'lane3', things: [...hedge(13, -5.1, 33, -5.1, { r: 0.9, dry: [2, 3, 4, 8, 9, 10] })] },
      { len: 60, turn: 4, half: 10.4, run: 1.4, edge: 'reed', name: 'fork', things: [{ k: 'isle', at: 11, len: 37, d0: -1.6, d1: -1.9, w: 2.7, look: 'reed' }, stake(20, -8.6), stake(27, -6.6), stake(35, -8.8), stake(42, -6.8), { k: 'whirl', at: 31, d: 5.8, r: 4.4, v: 2.3 }] },
      { len: 34, turn: -66, half: 6, run: 1.5, edge: 'reed', name: 'burst', things: [food(5, 0, 'lablabi'), ...hedge(24, -6, 24, 6, { r: 0.95, weak: true })] },
      { len: 26, turn: -46, half: 7.6, run: 0.9, edge: 'reed', save: 1, name: 'save1' },
      { len: 56, turn: -52, half: 6.2, run: 1.9, edge: 'reed', name: 'nets', things: [{ k: 'net', at: 16, every: 5, down: 2.8 }, { k: 'net', at: 40, every: 4.4, down: 2.6, at0: 1.8 }] },
      { len: 60, turn: 6, half: 7.2, run: 1.8, edge: 'mud', name: 'pumps', things: [{ k: 'pump', at: 15, d: -6.9, r: 11, v: 6, every: 6, on: 3.8 }, { k: 'pump', at: 42, d: 6.9, r: 11, v: 6.4, every: 5.4, on: 3.6, at0: 2 }, rock(29, 1.4, 1.4)] },
      { len: 48, turn: 120, half: 10, run: 1.1, edge: 'reed', name: 'rotor', things: [{ k: 'rotor', at: 24, d: 0, len: 7.9, w: 1.5, v: 0.7 }] },
      { len: 26, turn: 34, half: 7.4, run: 0.9, edge: 'reed', save: 2, name: 'save2' },
      { len: 58, turn: -4, half: 8.6, run: 1.6, edge: 'reed', name: 'boats', things: [{ k: 'boat', at: 11, dir: 1, v: 3.2, every: 5.8, len: 4.6 }, { k: 'boat', at: 27, dir: -1, v: 3.9, every: 5.1, len: 4.6, at0: 1 }, { k: 'boat', at: 43, dir: 1, v: 4.6, every: 4.7, len: 4.6, at0: 2.4 }] },
      { len: 76, turn: -148, half: 8, run: 2.1, edge: 'reed', name: 'maze', things: [...hedge(10, -8, 12, 1.5, { dry: [6] }), ...hedge(26, 8, 28, -1.6, { dry: [5, 6] }), ...hedge(43, -8, 45, 1.8, { dry: [5, 6] }), ...hedge(60, 8, 62, -1.8, { dry: [5, 6] }), { k: 'whirl', at: 52, d: -4.4, r: 4.4, v: -2.4 }] },
      { len: 50, turn: 42, half: 5.7, run: 3.6, edge: 'reed', name: 'ducks', things: [{ k: 'duck', at: 6, d: 3, n: 2 }, { k: 'duck', at: 16, d: -3, n: 2 }, stake(12, -3.6), stake(22, 3.6), stake(32, -3.5), stake(41, 3.6)] },
      { len: 26, turn: 26, half: 8, run: 1.2, edge: 'reed', name: 'home' },
    ],
    trails: [[8, 50], [62, 104], [126, 170], [190, 200], [252, 266], [282, 300], [320, 362], [416, 438], [462, 494], [518, 580], [594, 634]],
  },
  {
    id: 3, name: 'الجسر المكسور', warm: 360, rough: 1.6, look: 'evening',
    course: [
      { len: 20, half: 6.8, run: 1, edge: 'stone', name: 'gorge' },
      { len: 54, turn: -78, half: 6.2, run: 5, drop: 5, edge: 'stone', name: 'rapids', things: [rock(12, 2.9, 1.3), rock(22, -2.8, 1.4), rock(33, 1.2, 1.2), rock(43, -3.4, 1.3)] },
      { len: 16, fall: 1.8, half: 7, run: 2.4, edge: 'stone', name: 'fall' },
      { len: 62, turn: 150, half: 6.6, run: 2, edge: 'stone', name: 'crane', things: [{ k: 'swing', at: 16, A: 5.6, v: 1.25, r: 1.25 }, { k: 'swing', at: 34, A: 5.6, v: 1.5, r: 1.25, at0: 1.2 }, { k: 'swing', at: 50, A: 5.6, v: 1.5, r: 1.25, at0: 3.2 }] },
      { len: 66, turn: 6, half: 4.5, run: 2.3, edge: 'stone', name: 'flume', open: [[12, 30, 1], [36, 54, -1]], things: [{ k: 'wind', at: 12, len: 42, every: 5, on: 2.2, push: 2.6 }] },
      { len: 26, turn: -46, half: 7.4, run: 0.9, edge: 'stone', save: 1, name: 'save1' },
      { len: 74, turn: -116, half: 5.6, run: 2, edge: 'stone', name: 'tunnel', things: [{ k: 'dark', at: 8, len: 60 }, pier(19, -1.9, 1.1, 'brick'), pier(34, 2.1, 1.1, 'brick'), pier(48, -2.2, 1.1, 'brick'), pier(60, 1.8, 1.1, 'brick')] },
      { len: 54, turn: 4, half: 7, run: 2.6, edge: 'stone', name: 'pontoon', things: [{ k: 'doors', at: 18, every: 5.6, open: 2.7 }, { k: 'doors', at: 40, every: 5, open: 2.4, at0: 2.4 }] },
      { len: 26, turn: 42, half: 7.4, run: 0.9, edge: 'stone', save: 2, name: 'save2' },
      { len: 60, turn: 116, half: 7, run: 1.9, edge: 'stone', name: 'rain', things: [{ k: 'drop', at: 12, d: -2.6, every: 3.6 }, { k: 'drop', at: 18, d: 2.8, every: 3.6, at0: 1.8 }, { k: 'drop', at: 27, d: 0, every: 3.2, at0: 0.6 }, { k: 'drop', at: 35, d: -3.4, every: 3.2, at0: 2 }, { k: 'drop', at: 35, d: 3.4, every: 3.2, at0: 0.4 }, { k: 'drop', at: 46, d: -0.6, every: 2.8, at0: 1.2 }] },
      { len: 46, half: 7, run: 1, edge: 'stone', name: 'leap', things: [food(9, 0, 'bagilla'), { k: 'bridge', at: 31 }] },
      { len: 14, fall: 3, half: 7, run: 2.4, edge: 'stone', name: 'fall2' },
      { len: 78, turn: -140, half: 5.8, run: 6.2, drop: 9, edge: 'stone', name: 'jaws', things: [{ k: 'jaws', at: 22, every: 3.4, reach: 4.6 }, rock(36, -2.8, 1.2), { k: 'jaws', at: 49, every: 3.1, reach: 4.6, at0: 1.5 }, rock(62, 2.8, 1.2)] },
      { len: 28, turn: 52, half: 9, run: 1.3, edge: 'mud', name: 'home' },
    ],
    trails: [[6, 20], [28, 72], [92, 104], [150, 208], [226, 244], [252, 316], [330, 344], [408, 432], [446, 456], [536, 606]],
  },
];

/** pieces with things at their metres become a chapter with everything at its place on the map */
export function lay(c) {
  const river = new River({ ...c, things: [] }), things = [], out = { ...c, length: 0 }; let start = 0, id = 0;
  for (const p of c.course) { for (const q of p.things ?? []) things.push({ ...q, id: id++, s: +(start + q.at).toFixed(2), d: q.d ?? 0, ...(p.name ? { in: p.name } : {}) }); start += p.len; }
  out.length = start - 6; out.saves = []; out.gaps = []; start = 0; for (const p of c.course) { if (p.save) out.saves.push({ n: p.save, s: start + p.len * 0.45 }); for (const [a, b, side] of p.open ?? []) out.gaps.push({ from: start + a, to: start + b, side }); start += p.len; }
  for (const q of things) { const w = river.put(q.s, q.d); q.x = +w.x.toFixed(2); q.y = +w.y.toFixed(2); q.a = +river.dir(q.s).toFixed(3); q.half = +river.half(q.s).toFixed(2); const m = river.put(q.s, 0); q.mx = +m.x.toFixed(2); q.my = +m.y.toFixed(2); }
  out.things = things; const real = new River(out), solid = things.filter((q) => ['pier', 'rock', 'stake'].includes(q.k) || (q.k === 'reed' && !q.weak)).map((q) => ({ x: q.x, y: q.y, r: q.r })); for (const q of things) { if (q.k === 'whirl') solid.push({ x: q.x, y: q.y, r: q.r * 0.5, soft: true }); if (q.k === 'isle') for (const b of isle(real, q)) solid.push(b); if (q.k === 'wall') for (let e = -q.w + 0.5; e <= q.w - 0.4; e += 0.9) { const w = real.put(q.s, q.d + e); solid.push({ x: w.x, y: w.y, r: 0.5 }); } }
  const way = wayThrough(real, solid), roll = dice(c.id * 77); out.solid = solid; out.cost = way.cost; out.way = way;
  out.beans = (c.trails ?? []).flatMap(([a, b]) => { const list = [], swing = (roll() - 0.5) * 1.6, n = Math.round((b - a) / 2.1); for (let i = 0; i <= n; i++) { const s = a + ((b - a) * i) / n, w = real.put(s, way.at(s) + Math.sin((i / n) * Math.PI) * swing); list.push({ s: +s.toFixed(1), x: +w.x.toFixed(2), y: +w.y.toFixed(2) }); } return list; });
  return out;
}
/** a long island as a row of circles, for whoever has to go round it */
export function isle(river, q) { const n = Math.round(q.len / 1.4), list = []; for (let i = 0; i <= n; i++) { const u = i / n, w = isleHalf(q, u), p = river.put(q.s + q.len * u, q.d0 + (q.d1 - q.d0) * u); list.push({ x: p.x, y: p.y, r: Math.max(0.5, w) }); } return list; }
export const isleHalf = (q, u) => q.w * Math.sqrt(Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, u)))));

export const CHAPTERS = STORY.map(lay);
export const chapterOf = (id) => (id === 0 ? HOME : CHAPTERS.find((c) => c.id === id) ?? CHAPTERS[0]);
/** the pool at home: a toy while friends arrive, and the first thing a new player touches */
export const HOME = { id: 0, name: 'البيت', pool: [-4.2, 6.4], length: 1e6, look: 'morning', course: [{ len: 40, half: 5.4, run: 0 }], things: [{ k: 'whirl', x: 0, y: 1, s: 1, d: 0, r: 9, v: 0.55 }, { k: 'duck', x: -3.2, y: 4.6, s: 4.6, d: -3.2, n: 1 }, { k: 'duck', x: 3, y: 5, s: 5, d: 3, n: 1 }], beans: [], saves: [], gaps: [], solid: [] };
