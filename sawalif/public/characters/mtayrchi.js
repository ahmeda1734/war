import { BLACK, HEAD, SKIN, chest } from '../art/faces.js';
import { C, F, G, INK, L, P } from '../art/ink.js';
import { fist, pigeon } from '../art/props.js';

/** The neighbour picks a card to show; the pigeon keeper leaves it or lets it fly back to the deck. */
function* peek(t, a) {
  const card = yield* t.show(a.to, a);
  t.saw(a.by, a.to, card.char);
  const fly = yield {
    name: 'judge', seat: a.by.id, to: a.to.id, ms: t.times.judge, secret: { [a.by.id]: { char: card.char } },
    ask: (s, p, m) => (s === a.by && (m.t === 'keep' || m.t === 'fly') ? { answer: m.t === 'fly' } : undefined), late: () => false,
  };
  if (fly) { t.trade(a.to, [card]); t.harm('fly', a.person, a.to); }
  t.note(fly ? 'fly' : 'kept', { s: a.by.id, p: a.person, to: a.to.id });
}

/** One card from the deck; one of all the cards in the hand goes back. */
function* swap(t, a) {
  const drawn = t.draw();
  const uid = yield {
    name: 'swap', seat: a.by.id, ms: t.times.swap, secret: { [a.by.id]: { card: drawn } },
    ask: (s, p, m) => (s === a.by && m.t === 'swap' && [drawn, ...a.by.hand].some(c => c.uid === m.card) ? { answer: m.card } : undefined), late: () => drawn.uid,
  };
  t.giveUp(uid === drawn.uid ? drawn : t.replace(a.by, uid, drawn));
  t.note('swap', { s: a.by.id, p: a.person });
}

export default {
  id: 'mtayrchi', name: 'المطيرجي', kind: 'cards', tint: ['#62BDFF', '#3A9AE4'],
  moves: [
    { id: 'peek', line: 'تتلصص[|ين] على ورقة', ask: 'على منو تتلصص[|ين]؟', say: 'وأتلصص على {to}', you: 'وأتلصص علي[ك|چ]', harm: true, aim: () => true, run: peek },
    { id: 'swap', line: 'تبدّل[|ين] ورقة', say: 'وأبدّل ورقة', run: swap },
  ],
  stops: ['steal'],
  rule: 'يشوف ورقة لاعب ويخليها أو يطيّرها. لو يسحب ورقة من الدكّة ويبدلها بورقة من عنده إذا يريد. ويمنع البوگ.',
  look: {
    skin: SKIN.brown, head: HEAD.egg, mood: 'look', brow: [4.5, BLACK], mouth: [89, 9], nose: [8.5, 9], eye: { r: 9 },
    body: P('M18 128C18 108 34 101 46 97H74C86 101 102 108 102 128Z', SKIN.brown[0]) + P('M38 128 41 100C46 116 74 116 79 100L82 128Z', '#fff', 3.2),
    front: P('M29 46C26 28 42 18 60 18S94 28 91 46Q60 34 29 46Z', '#FFFDF7') + L('M31 42Q60 30 89 42M40 27 44 34M52 22 54 30M68 22 66 30M80 27 76 34', 2.4, '#C9BDDD'),
    lip: L('M44 82Q52 77 60 81Q68 77 76 82', 4.6, BLACK),
    prop: pigeon(63, 3, 0.82, 0) + pigeon(103, 82, 0.74, 0, '#C7D3EA') + G(L('M0 34V-30', 7) + L('M0 34V-30', 3, '#C08A52') + P('M0-30C10-38 16-26 27-32L25-14C15-8 10-20 0-13Z', '#E8304F', 3), 12, 92, 0.95, -8) + fist(SKIN.brown, 13, 106, 0.85, 0),
  },
};
