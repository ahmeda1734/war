import { BLACK, HEAD, SKIN, both, chest } from '../art/faces.js';
import { C, E, F, G, INK, L, P, R } from '../art/ink.js';
import { fist } from '../art/props.js';

export default {
  id: 'shaykh', name: 'الشيخ', kind: 'money', tint: ['#FFD93D', '#EDB51C'],
  moves: [{ id: 'tax', line: 'تاخذ[|ين] ٣ دنانير', say: 'وآخذ ٣ دنانير', run: (t, a) => t.earn(a, 3) }],
  stops: ['debt'],
  rule: 'ياخذ ٣ دنانير من البنك. ويمنع التديّن.',
  look: {
    skin: SKIN.tan, head: HEAD.wide, noEars: 1, mood: 'smug', brow: [7, BLACK], mouth: [92, 10], nose: [11, 9.5], eye: { r: 8 },
    body: chest('#7A4A22', F('M44 98C40 108 42 118 44 128H76C78 118 80 108 76 98Z', '#FFFDF7') + L('M43 98C37 108 38 118 40 128M77 98C83 108 82 118 80 128', 5.5, '#FFC93C') + L('M39 100C33 110 34 118 36 128M81 100C87 110 86 118 84 128M60 104V128', 2.8), 6),
    back: P('M20 44C4 70 6 100 0 124H120C114 100 116 70 100 44Z', '#F1E9DA'),
    lip: P('M60 82C52 74 40 76 31 84C29 92 38 94 46 91C52 90 56 88 60 86C64 88 68 90 74 91C82 94 91 92 89 84C80 76 68 74 60 82Z', BLACK, 2.6),
    beard: P('M46 96C48 108 54 112 60 112S72 108 74 96Q60 104 46 96Z', BLACK, 2.6),
    front: P('M13 64C6 28 30 8 60 8C90 8 114 28 107 64L114 102C103 104 98 96 98 86L96 58C82 42 38 42 24 58L22 86C22 96 17 104 6 102Z', '#FFFDF7')
      + both(L('M16 74C18 84 17 92 14 97', 2.6, '#D9CFE2')) + L('M19 45C36 27 84 27 101 45', 8.5) + L('M22 35C38 19 82 19 98 35', 7) + both(F('M23 40.500l4-5 3 2.600-4 5Z', '#FFC93C') + F('M39 32l5.500-2.600 1.500 3.800-5.500 2.400Z', '#FFC93C')),
    // his little cup of bitter coffee
    prop: G(fist(SKIN.tan, 0, 0, 1.02, 8) + C(-10, 5, 3.4, '#E8304F', 2.6), 94, 106) + G(P('M-9-8H9L6 6C4 9-4 9-6 6Z', '#fff', 3) + F('M-6.500-5H6.500V-2H-6.500Z', '#5A2F1B') + L('M-4-15C-7-19-1-21-4-25M4-15C1-19 7-21 4-25', 2.6, '#fff'), 95, 84),
  },
};
