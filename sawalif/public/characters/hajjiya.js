import { BLACK, HEAD, SKIN } from '../art/faces.js';
import { C, F, L, P } from '../art/ink.js';
import { fist, slipper } from '../art/props.js';

export default {
  id: 'hajjiya', name: 'الحجية', kind: 'always', tint: ['#FF8FC7', '#EA67AB'],
  moves: [],
  stops: ['hit'],
  rule: 'ما إلها حركة، بس توگف بوجه الحربكه وتمنعه.',
  look: {
    skin: SKIN.fair, head: HEAD.pear, noEars: 1, mood: 'angry', brow: [5.5, '#8C8296'], mouth: [90, 9], nose: [9, 9], eye: { r: 7.6, y: 58 },
    body: P('M2 128C4 104 28 98 46 96H74C92 98 116 104 118 128Z', '#3A3342'),
    back: P('M16 60C0 84-2 108-4 128H124C122 108 120 84 104 60Z', '#3A3342'),
    extra: L('M31 67 24 63M32 73 25 74M89 67 96 63M88 73 95 74M44 40 51 42M76 40 69 42', 2.2, '#D59A74') + [[60, 103], [55, 100], [65, 100]].map(([x, y]) => C(x, y, 1.6, '#2E7D6B', 0)).join(''),
    front: P('M23 98C16 92 18 76 22 62C26 40 42 32 60 32S94 40 98 62C102 76 104 92 97 98C94 72 88 48 60 47C32 48 26 72 23 98Z', '#FFFDF7', 3.2)
      + P('M6 104C-2 62 10 4 60 4S122 62 114 104C106 108 100 102 99 92C104 58 92 28 60 28S16 58 21 92C20 102 14 108 6 104Z', '#3A3342') + L('M20 44C28 22 44 14 62 14M12 82C12 90 11 95 9 99', 3, '#6F6579'),
    prop: slipper(92, 64, 0.74, -62) + fist(SKIN.fair, 98, 96, 0.98, -10),
  },
};
