import { C } from '../art/ink.js';

/** Three from the bank, one of them for a friend. */
function favour(t, a) {
  t.give(a.by, 3);
  t.move(a.by, a.to, 1);
  t.note('favour', { s: a.by.id, p: a.person, to: a.to.id });
}

export default {
  id: 'wasta', name: 'أبو الواسطة', kind: 'money', tint: ['#2EC4B6', '#1FA397'],
  moves: [{ id: 'favour', line: '٣، ودينار لغيرك', ask: 'لمنو تنطي الدينار؟', say: 'وآخذ ٣، دينار منهن لـ{to}', you: 'وآخذ ٣، دينار منهن إلك', aim: () => true, run: favour }],
  stops: ['debt'],
  rule: 'ياخذ ٣ دنانير وينطي دينار منهن للاعب يختاره. ويمنع التديّن.',
  look: {},
};
