// Small helpers for Iraqi Arabic text, used by the server and the phones.

const AR = '٠١٢٣٤٥٦٧٨٩';
/** 12 -> ١٢ ; -1 -> −١ */
export const num = n => String(n).replace('-', '−').replace(/\d/g, d => AR[d]);
/** ٤٨٢٧ or ۴۸۲۷ -> 4827, for codes people type */
export const latin = s => String(s).replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 0x6f0);
/** One, two, a few, many: count(3, 'صوت واحد', 'صوتين', 'أصوات', 'صوت') -> ٣ أصوات */
export const count = (n, one, two, few, many) => (n === 1 ? one : n === 2 ? two : `${num(n)} ${n % 100 > 2 && n % 100 < 11 ? few : many}`);
export const dinars = n => (n ? count(n, 'دينار', 'دينارين', 'دنانير', 'دينار') : 'ولا دينار');
export const times = n => count(n, 'مرة', 'مرتين', 'مرات', 'مرة');

/** «جاوب[|ي]» -> جاوب for him, جاوبي for her. The picture somebody chose decides, never the name. */
export const bend = (s, g) => s.replace(/\[([^|\]:]*)\|([^\]]*)\]/g, (_, m, f) => (g === 'f' ? f : m));
/**
 * A line about several people: fill('{out} [out:فلت|فلتت] من {acc}', { out: { name, g }, acc: { name, g } }, { word: 'دولمة' })
 * Names are isolated, so a Latin name cannot scramble the sentence.
 */
export const fill = (s, people = {}, values = {}) => s
  .replace(/\[(\w+):([^|\]]*)\|([^\]]*)\]/g, (_, k, m, f) => (people[k]?.g === 'f' ? f : m))
  .replace(/\{(\w+)\}/g, (all, k) => (people[k] ? `\u2068${people[k].name}\u2069` : values[k] !== undefined ? String(values[k]) : all));

const hash = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
/** Goes through a list without repeating: the first line first, then the others, starting somewhere else in every room. */
export const walk = ([first, ...rest], n, room = '') => (n % (rest.length + 1) ? rest[(hash(room) + n) % rest.length] : first);

const JUNK = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g;
/** What people type: trims it, drops control and direction characters, cuts by visible characters. */
export function clean(s, max) {
  if (typeof s !== 'string') return '';
  const flat = s.slice(0, 400).replace(JUNK, '').replace(/\s+/g, ' ').trim();
  return [...new Intl.Segmenter('ar', { granularity: 'grapheme' }).segment(flat)].slice(0, max).map(x => x.segment).join('').trim();
}
/** Two spellings of one word compare equal: hamza, taa marbuta, tashkeel, spaces and Persian letters. */
export const same = s => latin(s).toLowerCase()
  .replace(/[\u064b-\u065f\u0670\u0640]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ى|ی/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
  .replace(/ک/g, 'ك').replace(/[^\p{L}\p{N}]/gu, '');
/** Four digits in any script, or nothing. */
export const code = s => { const c = latin(String(s ?? '')).replace(/\D/g, ''); return /^\d{4}$/.test(c) ? c : ''; };
