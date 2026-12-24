import { BLACK, HEAD, SKIN, chest } from '../art/faces.js';
import { C, F, G, INK, L, P, R } from '../art/ink.js';
import { fist } from '../art/props.js';

export default {
  id: 'harbaka', name: 'الحربكه', kind: 'always', tint: ['#FF7F5C', '#E65F3B'],
  moves: [{ id: 'hit', line: 'بـ٣، وتحرگ[|ين] ورقة', ask: 'منو تطگ[|ين]؟', say: 'وأطگ {to}', you: 'وأطگ[ك|چ]', no: 'وما تطگني', cost: 3, harm: true, stop: 'aim', aim: () => true, *run(t, a) { yield* t.burn(a.to, 'hit', a); } }],
  stops: [],
  rule: 'يدفع ٣ ويطگ لاعب، فتنحرگ منه ورقة. تمنعه الحجية.',
  look: {
    skin: SKIN.brown, head: HEAD.square, mood: 'angry', brow: [8.5, BLACK], mouth: [93, 10], nose: [11, 9], eye: { r: 7.8, y: 57 },
    // the club goes behind his shoulder
    back: G(L('M0 40V-8', 11) + L('M0 40V-8', 5, '#A8672F') + P('M-12-6C-16-16-12-30 0-30S16-16 12-6C8 0-8 0-12-6Z', '#3A3342', 3.4) + L('M-6-22C-8-18-8-14-7-11', 2.6, '#6F6579'), 105, 62, 1, 22),
    body: P('M-2 128C-2 104 24 100 42 92H78C96 100 122 104 122 128Z', '#3B2E5A') + P('M42 94 60 126 78 94 70 90H50Z', '#FFFDF7', 3) + L('M36 98 46 128M84 98 74 128', 3),
    lip: P('M60 81C50 72 34 76 22 72C24 86 38 93 48 91C54 90 58 88 60 85C62 88 66 90 72 91C82 93 96 86 98 72C86 76 70 72 60 81Z', BLACK, 2.8),
    extra: G(R(-13, -5, 26, 10, 4.5, '#FFE3C4', 2.6) + F('M-4-4H4V4H-4Z', '#EDB58E'), 84, 77, 0.8, -28) + L('M31 64 37 76M29 72 39 68', 2.6, '#7E4A2B'),
    // the old Baghdadi head cloth
    front: P('M22 46C14 26 30 8 60 8S106 26 98 46C104 38 108 48 100 53C78 36 42 36 20 53C12 48 16 38 22 46Z', '#FFFDF7') + P('M20 45C36 24 74 20 100 30C104 36 102 42 98 46C74 32 44 34 22 49Z', '#FFFDF7', 3.2)
      + [[34, 34], [46, 28], [59, 26], [72, 26], [85, 29], [94, 37], [28, 43], [40, 20], [54, 15], [68, 14], [82, 18]].map(([x, y]) => F(`M${x} ${y - 3.4}L${x + 3} ${y}L${x} ${y + 3.4}L${x - 3} ${y}Z`, INK)).join('')
      + P('M96 48C106 52 108 62 104 72L97 64C94 58 94 52 96 48Z', '#FFFDF7', 3.2),
    prop: fist(SKIN.brown, 98, 104, 1.1, 24),
  },
};
