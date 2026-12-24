import { BLACK, HEAD, SKIN, chest } from '../art/faces.js';
import { C, E, F, G, INK, L, P } from '../art/ink.js';
import { fist } from '../art/props.js';

export default {
  id: 'harami', name: 'الحرامي', kind: 'money', tint: ['#A08BFF', '#7B61FF'],
  moves: [{ id: 'steal', line: 'تبوگ[|ين] دينارين', ask: 'من منو تبوگ[|ين]؟', say: 'وأبوگ من {to}', you: 'وأبوگ من[ك|چ]', no: 'وما تبوگ مني', harm: true, stop: 'aim', aim: (t, s) => s.coins > 0, run: (t, a) => t.steal(a, 2) }],
  stops: ['steal'],
  rule: 'يبوگ دينارين من لاعب، أو دينار إذا ما عنده غيره. ويمنع البوگ.',
  look: {
    skin: SKIN.wheat, head: HEAD.chin, mood: 'smug', brow: [5, BLACK], mouth: [90, 11], nose: [9, 7.5],
    body: chest('#fff', [103, 112, 121].map(y => L(`M${y < 106 ? 24 : 14} ${y}Q60 ${y + 7} ${y < 106 ? 96 : 106} ${y}`, 5.5)).join('') + P('M46 97Q60 110 74 97L72 91H48Z', '#3A3342', 3)),
    // the sack, and a hen that did not agree to any of this
    back: P('M70 40C96 22 124 44 124 78C126 104 112 118 92 116C76 114 72 60 70 40Z', '#C08A52') + L('M104 60C112 72 114 88 108 102', 3, '#8F5A33')
      + G(P('M-12 14C-16-2-10-16 2-16C12-16 15-6 14 4L16 16Z', '#fff', 3.2) + P('M-4-15C-8-23 0-25 1-20C4-26 11-22 7-15Z', '#E8304F', 2.8) + P('M13-4L23 0 13 4Z', '#F6B52E', 2.8) + C(6, -6, 2.2, INK, 0) + P('M12 5C16 8 15 13 11 12Z', '#E8304F', 2.4), 98, 33, 0.95, 10),
    beard: F('M31 78C34 94 48 105 60 105S86 94 89 78C82 88 74 82 60 82S38 88 31 78Z', '#8F5C40', 'opacity=".4"'),
    extra: P('M24 50C40 42 52 48 60 50C68 48 80 42 96 50C98 62 90 70 78 70C68 70 64 65 60 62C56 65 52 70 42 70C30 70 22 62 24 50Z', '#3A3342', 3.2),
    front: P('M26 46C22 22 40 10 60 10S98 22 94 46Q60 34 26 46Z', '#3A3342') + L('M27 45Q60 33 93 45', 7, '#5B5266') + L('M27 48.500Q60 36.500 93 48.500M27 41Q60 29 93 41', 2.6),
    prop: fist(SKIN.wheat, 88, 100, 0.95, -20),
  },
};
