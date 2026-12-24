// Facts both sides need: the server imports this file too, so a rule or a timing lives in one place.

/** Built-in categories. `color` fills the card back, `ink` is readable text on it. */
export const CATS = [
  { id: 'food', name: 'أكلات', emoji: '🍗', color: '#FF6B6B' },
  { id: 'animals', name: 'حيوانات', emoji: '🐒', color: '#FFD93D' },
  { id: 'places', name: 'أماكن', emoji: '🗺️', color: '#2EC4B6' },
  { id: 'home', name: 'أغراض البيت', emoji: '🛋️', color: '#A794FF' },
  { id: 'jobs', name: 'مهن', emoji: '🧑‍🔧', color: '#62BDFF' },
  { id: 'iraqi', name: 'شغلات عراقية', emoji: '🌴', color: '#8FD14F' },
  { id: 'random', name: 'راندم', emoji: '🎲', color: '#FFA44F' },
  { id: 'adult', name: 'للكبار', emoji: '🔞', color: '#FF8FC7', adult: true },
];

/** Colours a home-made category can take. */
export const CUSTOM_COLORS = ['#FFD93D', '#2EC4B6', '#FF8FC7', '#A794FF', '#62BDFF', '#8FD14F', '#FFA44F', '#FF6B6B'];
export const CUSTOM_EMOJI = ['🤣', '👨‍👩‍👧‍👦', '💼', '⚽', '🎬', '🎵', '🚗', '🎮', '❤️', '🧠', '🍉', '👑'];

export const MODES = {
  normal: { name: 'العادي', emoji: '🙂', line: 'واحد برا، والباقين يعرفون السالفة.', min: 2 },
  allout: { name: 'الكل برا', emoji: '📵', line: 'كلكم برا، وكل واحد يحسب نفسه الوحيد. نادر.', min: 2 },
  allin: { name: 'الكل داخل', emoji: '🏠', line: 'ماكو أحد برا أصلاً، ومحد يدري.', min: 2 },
  each: { name: 'كلمن وسالفته', emoji: '🌀', line: 'كل واحد طلعتله كلمة غير، ومحد يدري.', min: 2 },
  crazy: { name: 'المخبل', emoji: '🤪', line: 'واحد يعرف السالفة، ويفوز إذا طردتوه هو.', min: 4 },
  lawyer: { name: 'المحامي', emoji: '🧑‍⚖️', line: 'واحد يعرف منو برا، ويفوز وياه إذا ما انكمش.', min: 4 },
};
export const SPECIAL = ['allout', 'allin', 'each', 'crazy', 'lawyer'];
/** Modes with one real outsider, where votes on people score. */
export const HAS_OUTSIDER = new Set(['normal', 'crazy', 'lawyer']);

export const FREQ = {
  low: { name: 'قليل', p: 0.25 },
  half: { name: 'نص', p: 0.5 },
  high: { name: 'هواي', p: 0.8 },
};

export const LIMITS = {
  players: 12, name: 14, target: [5, 10, 15, 20, 30], laps: [1, 2], free: [0, 60, 120],
  options: 6, customCats: 8, customWords: 150, word: 24, catName: 16, customMin: 6,
};

export const DEFAULTS = {
  cats: ['food', 'animals', 'places', 'home', 'jobs', 'iraqi', 'random'],
  modes: [...SPECIAL], freq: 'low', laps: 1, free: 60, hints: true, dares: true, target: 15,
};

/* ---------- timings (milliseconds) ---------- */

const gap = n => (n <= 4 ? 1100 : n <= 8 ? 880 : 700);
/** When each ballot drops, and when the counting scene ends. */
export function countPlan(ballots) {
  const lead = 1300, step = gap(ballots);
  const drops = Array.from({ length: ballots }, (_, i) => lead + i * step);
  return { drops, end: lead + ballots * step + 1500 };
}

/**
 * The reveal as a list of beats. The server waits `end`, the phones draw the beats, so every
 * screen turns at the same moment.
 */
export function revealPlan({ accused, caught, mode }) {
  const b = [];
  let t = 0;
  const add = (kind, ms) => { b.push({ kind, at: t }); t += ms; };
  if (accused) {
    add('suspense', 2700);
    add('stamp', 3000);
  } else {
    add('nobody', 2300);
  }
  if (!caught) {
    add('who', 1900);
    add('out', 4000); // a name, a verdict and a joke to read
  }
  add('mode', mode === 'normal' ? 2500 : 4200);
  return { beats: b, end: t };
}

export const VERDICT = { roll: 1900, end: 4600 };

/* ---------- small helpers ---------- */

const AR = '٠١٢٣٤٥٦٧٨٩';
/** 12 -> ١٢ ; -1 -> −١ */
export const num = n => String(n).replace('-', '−').replace(/\d/g, d => AR[d]);
/** One, two, a few, many: Arabic counts them differently. count(3, 'صوت واحد', 'صوتين', 'أصوات', 'صوت') */
export const count = (n, one, two, few, many) => (n === 1 ? one : n === 2 ? two : `${num(n)} ${n % 100 > 2 && n % 100 < 11 ? few : many}`);
/** «جاوب[|ي]» -> جاوب for him, جاوبي for her. */
export const bend = (s, g) => s.replace(/\[([^|\]]*)\|([^\]]*)\]/g, (_, m, f) => (g === 'f' ? f : m));
/** ٤٨٢٧ or ۴۸۲۷ -> 4827 */
export const latin = s => String(s).replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 0x6f0);
