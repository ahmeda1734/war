import { INK, uid, path, ring, ink, fill, dot, oval, at, form } from './ink.js';
import { COLORS, JAWS, skull, ear, nose, WHITE, GLOW, GOLD, WEAR } from './body.js';
import { HEADS, hoop } from './heads.js';
import { EYES, MOUTHS } from './feat.js';
const CHIN = [[84, 166], [90, 176], [88, 170], [94, 169], [78, 174], [94, 158], [90, 164], [90, 169]];
export const face = ([c, e, m, h], w = 380, mood = 'calm') => { const o = COLORS[c], H = HEADS[h], M = MOUTHS[m], ch = CHIN[H.jaw];
 return `<svg viewBox="0 0 200 200" width="${w}">${WEAR[H.wear](o)}<g transform="translate(${4 + 100 * (0.95 - (H.sc || .95))} ${12 + (H.dy||0)}) scale(${H.sc||.95})">${H.back?.(o) || ''}${skull(H.jaw, o, H.under(o) + (M.on?.(o) || ''))}${H.noEar ? '' : ear(o) + (H.hoop ? hoop(GOLD) : '')}${EYES[e](o, mood)}${M.draw(o, mood, ch)}${nose(e % 8, o)}${M.over?.(o, mood) || ''}${H.front(o)}</g></svg>`; };
const all = HEADS.map((_, i) => i), row = (l, w) => l.map(x => face(x, w)).join('');
export const draft = () => `<div class=r>${row(EYES.map((_, i) => [i % 10, i, 6, [0, 5, 6, 12, 1, 7, 2, 9][i % 8]]), 188)}</div><div class=r>${row(MOUTHS.map((_, i) => [(i + 4) % 10, [0, 2, 1, 5, 9, 11, 7, 8][i % 8], i, [6, 5, 0, 1, 10, 12, 2, 7, 0, 5, 1, 12, 13, 9][i]]), 188)}</div><div class=r>${['calm', 'ouch', 'smug', 'dead'].map(m => face([0, 0, 0, 0], 188, m) + face([2, 1, 6, 9], 188, m)).join('')}</div>`;
