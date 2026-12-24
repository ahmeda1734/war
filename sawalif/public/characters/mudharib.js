import { BLACK, HEAD, SKIN, both, chest } from '../art/faces.js';
import { C, F, INK, L, P } from '../art/ink.js';
import { fist, notes, phone } from '../art/props.js';

export default {
  id: 'mudharib', name: 'المضارب', kind: 'money', tint: ['#8FD14F', '#6DB02E'],
  moves: [{ id: 'gamble', line: 'تضاعف[|ين] فلوس[ك|چ]', say: 'وأضارب بفلوسي', when: (t, me) => me.coins > 0, run: (t, a) => t.earn(a, Math.min(a.by.coins, 5)) }],
  stops: [],
  // a gambler who is caught pays the one who caught him, with everything
  caught(t, seat, hit) {
    const n = t.move(seat, hit.seat, seat.coins);
    if (n) t.note('lost', { s: seat.id, to: hit.seat.id, n });
  },
  rule: 'ياخذ من البنك بقدر ما عنده، أقصى شي ٥. بس إذا انكشف چذبه، كل فلوسه تروح للي كشفه.',
  look: {
    skin: SKIN.fair, head: HEAD.chin, mood: 'smug', brow: [5.5, BLACK], mouth: [90, 11], nose: [8.5, 7.5], eye: { r: 8 },
    body: chest('#3B2E5A', P('M43 97 60 126 77 97 69 91H51Z', '#FFFDF7', 3) + L('M41 97C36 108 44 118 56 128M79 97C84 108 76 118 64 128', 3) + L('M49 97Q60 120 71 97', 6) + L('M49 97Q60 120 71 97', 3, '#FFC93C') + C(60, 111, 5, '#FFC93C', 2.8)),
    lip: L('M46 83Q53 78 60 81.500 67 78 74 83', 3.4, BLACK),
    // dark glasses, and what he sees in everything
    front: P('M25 56C15 26 36 6 62 6C90 6 104 28 95 56C94 45 91 38 87 32C70 38 46 36 33 30C29 38 26 46 25 56Z', BLACK) + L('M38 25C52 14 74 12 88 22M34 31C36 26 40 22 44 19', 3, '#6F6579')
      + both(P('M31 49H57.500C58.500 61 53 68.500 44.500 68.500S30 61 31 49Z', INK, 3)) + L('M57 51.500Q60 49 63 51.500M31 51 25.500 54M89 51 94.500 54', 3.8) + [44, 76].map(x => C(x, 57.500, 6, '#FFC93C', 0) + L(`M${x - 2.6} 56.500V59.800H${x + 2.6}V54.500`, 2, '#A8640A')).join('') + L('M35 53 38 51.500M67 53 70 51.500', 2.4, '#fff'),
    prop: phone(16, 66, 1.05, -14) + fist(SKIN.fair, 17, 82, 0.95, -12) + notes(99, 98, 0.96, 6) + fist(SKIN.fair, 99, 104, 1.02, 6),
  },
};
