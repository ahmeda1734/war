// Cleaning whatever people type: names, room codes and home-made words.
import { latin } from '../public/js/shared.js';

const JUNK = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g;

/** Trims, drops control and direction characters, and cuts by visible characters, not bytes. */
export function clean(s, max) {
  if (typeof s !== 'string') return '';
  const flat = s.slice(0, 400).replace(JUNK, '').replace(/\s+/g, ' ').trim();
  return [...new Intl.Segmenter('ar', { granularity: 'grapheme' }).segment(flat)]
    .slice(0, max).map(x => x.segment).join('').trim();
}

/** Two spellings of one word compare equal: hamza, taa marbuta, tashkeel and spaces are ignored. */
export function same(s) {
  return latin(s).toLowerCase()
    .replace(/[\u064b-\u065f\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى|ی/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/ک/g, 'ك').replace(/[^\p{L}\p{N}]/gu, '');
}

export function code(s) {
  const c = latin(String(s ?? '')).replace(/\D/g, '');
  return /^\d{4}$/.test(c) ? c : '';
}

/** A face is four base-36 digits: colour, eyes, mouth, top. */
export const face = s => (typeof s === 'string' && /^[0-9a-z]{4}$/.test(s) ? s : '0000');
