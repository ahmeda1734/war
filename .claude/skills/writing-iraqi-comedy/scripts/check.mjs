// Reads text files with one word or line per row (# is a note, == a heading, * a silly question) and finds what people trip over.
//   node check.mjs words FILE...    no word twice, not even spelled another way or in another file; none longer than 24
//   node check.mjs lines FILE...    brackets that bend for him and her, digits, letters, words from other dialects, long lines
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { bend, same } from './say.js';

const [what, ...files] = process.argv.slice(2), found = [], seen = new Map();
if (!['words', 'lines'].includes(what) || !files.length) { console.error('node check.mjs words|lines FILE...'); process.exit(2); }

// formal, Egyptian, Levantine and Gulf words that slip in, and what Iraqis say
const FOREIGN = {
  'ماذا': 'شنو', 'لماذا': 'ليش', 'الآن': 'هسه', 'جداً': 'كلش', 'سوف': 'راح', 'يجب': 'لازم', 'هذه': 'هاي', 'الذي': 'اللي', 'التي': 'اللي', 'ليس': 'مو', 'أيضاً': 'هم',
  'مش': 'مو', 'عايز': 'يريد', 'عايزة': 'تريد', 'دلوقتي': 'هسه', 'كده': 'هيچي', 'إزاي': 'شلون', 'فين': 'وين',
  'شو': 'شنو', 'بدي': 'أريد', 'بدك': 'تريد', 'هلق': 'هسه', 'كتير': 'هواي', 'هيك': 'هيچ', 'وش': 'شنو', 'ايش': 'شنو', 'الحين': 'هسه',
};
let n = 0;
for (const file of files) {
  readFileSync(file, 'utf8').split('\n').forEach((raw, i) => {
    const s = raw.trim().replace(/^\*\s*/, ''), at = `${basename(file)}:${i + 1}`, bad = why => found.push(`${at}  ${why}  «${s}»`);
    if (!s || /^(#|==)/.test(s)) return;
    n++;
    if (/[0-9]/.test(s)) bad('Latin digits: use ٠-٩');
    if (/[\u200b-\u200f\u202a-\u202e]/.test(s)) bad('hidden direction characters');
    if (what === 'words') {
      if ([...s].length > 24) bad('longer than 24');
      const k = same(s);
      if (seen.has(k)) bad(`already in ${seen.get(k)}`); else seen.set(k, at);
      return;
    }
    const flat = s.replace(/\[\w+:/g, '[').replace(/\{\w+\}/g, 'فلان');
    for (const g of ['m', 'f']) {
      const t = bend(flat, g);
      if (/[[\]{}|]/.test(t)) { bad('a bracket is left over; write [him|her]'); break; }
      if ([...t].length > 90) { bad('too long to be funny: 90 at most'); break; }
      const w = t.split(/[^\p{L}\p{M}]+/u).find(x => FOREIGN[x]);
      if (w) { bad(`«${w}» is not Iraqi: ${FOREIGN[w]}`); break; }
    }
    if (seen.has(s)) bad(`already in ${seen.get(s)}`); else seen.set(s, at);
  });
}
console.log(found.join('\n') || 'nothing to fix', `\n${n} ${what} in ${files.length} files`);
process.exitCode = found.length ? 1 : 0;
