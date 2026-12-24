import { C } from '../art/ink.js';

export default {
  id: 'mudharib', name: 'المضارب', kind: 'money', tint: ['#8FD14F', '#6DB02E'],
  moves: [{ id: 'gamble', line: 'تضاعف فلوسك', say: 'وأضارب بفلوسي', when: (t, me) => me.coins > 0, run: (t, a) => t.earn(a, Math.min(a.by.coins, 5)) }],
  stops: [],
  // a gambler who is caught pays the one who caught him, with everything
  caught(t, seat, hit) {
    const n = t.move(seat, hit.seat, seat.coins);
    if (n) t.note('lost', { s: seat.id, to: hit.seat.id, n });
  },
  rule: 'ياخذ من البنك بقدر ما عنده، أقصى شي ٥. بس إذا انكشف چذبه، كل فلوسه تروح للي كشفه.',
  look: {},
};
