import { BLACK, HEAD, SKIN, both, chest } from '../art/faces.js';
import { E, F, G, L, P, R } from '../art/ink.js';
import { fist } from '../art/props.js';

/** Three from the bank, one of them for a friend. */
function favour(t, a) {
  t.give(a.by, 3);
  t.move(a.by, a.to, 1);
  t.note('favour', { s: a.by.id, p: a.person, to: a.to.id });
}

export default {
  id: 'wasta', name: 'أبو الواسطة', kind: 'money', tint: ['#2EC4B6', '#1FA397'],
  moves: [{ id: 'favour', line: '٣، ودينار لغير[ك|چ]', ask: 'لمنو تنط[ي|ين] الدينار؟', say: 'وآخذ ٣، دينار منهن لـ{to}', you: 'وآخذ ٣، دينار منهن إل[ك|چ]', aim: () => true, run: favour }],
  stops: ['debt'],
  rule: 'ياخذ ٣ دنانير وينطي دينار منهن للاعب يختاره. ويمنع التديّن.',
  look: {
    skin: SKIN.wheat, head: HEAD.pear, mood: 'talk', brow: [6.5, BLACK], mouth: [91, 10], nose: [9.5, 8.5], eye: { r: 7.8, y: 55 }, cheeks: 1,
    body: chest('#4B5C86', P('M44 97 60 122 76 97 68 91H52Z', '#fff', 3) + P('M56 103H64L68 128H52Z', '#E8304F', 3) + L('M43 97 36 109 52 128M77 97 84 109 68 128', 3) + L('M92 116V106M97 116V105M102 116V107', 3.4, '#FFC93C') + L('M89 115H105', 3), 5),
    lip: P('M60 80C53 75 44 77 40 84C48 87 55 86 60 84C65 86 72 87 80 84C76 77 67 75 60 80Z', BLACK, 2.4),
    // eleven hairs, and every one of them has a job
    front: both(P('M21 70C13 56 20 42 33 38C32 46 30 54 28 60 26 64 23 66 21 70Z', BLACK, 3)) + L('M33 37C42 17 74 11 90 33M34 32C48 15 72 17 88 38M36 41C44 25 66 19 80 26', 3, BLACK) + E(75, 32, 7, 3.4, '#fff', 0, 'opacity=".6" transform="rotate(24 75 32)"'),
    // a paper that needed three months, and the stamp that needs a second
    prop: G(P('M-17-21H11L18-14V22H-17Z', '#FFFDF7', 3.2) + L('M-10-11H4M-10-4H10', 2.8, '#C9BDDD') + L('M-9 9-2 16 11 1', 5.4, '#35A860'), 17, 100, 0.98, -12)
      + G(P('M-17 5H17V15H-17Z', '#A8672F', 3.2) + R(-15, 15, 30, 5, 1.5, '#E8304F', 2.8) + P('M-6 6C-3-2-4-6-8-11-11-19-6-25 0-25S11-19 8-11C4-6 3-2 6 6Z', '#C98B52', 3.2), 98, 94, 0.98, 10) + fist(SKIN.wheat, 100, 84, 0.86, 10),
  },
};
