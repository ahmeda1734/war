import { BLACK, HEAD, SKIN, both, chest } from '../art/faces.js';
import { C, E, F, G, INK, L, P, R } from '../art/ink.js';
import { fist } from '../art/props.js';

const flower = (x, y, s = 1) => G([0, 72, 144, 216, 288].map(a => G(E(0, -4.4, 2.9, 3.6, '#FFB3D1', 0), 0, 0, 1, a)).join('') + C(0, 0, 2.3, '#FFD93D', 0), x, y, s);
const heart = (x, y, s = 1, r = 0) => G(P('M0 10C-16 0-13-12-6-12-2-12 0-8 0-7 0-8 2-12 6-12 13-12 16 0 0 10Z', '#E8304F', 3), x, y, s, r);
/** A photograph of somebody's son or daughter. */
const photo = (body, x, y, r) => G(R(-13, -17, 26, 34, 3, '#FFFDF7', 3) + R(-9.500, -13.500, 19, 21, 1.5, '#BFE4EE', 0) + body, x, y, 0.94, r);

/**
 * One card from a neighbour, one from the deck. She may keep one of the two in place of a card of her own;
 * then one card goes to the neighbour and one to the deck.
 */
function* match(t, a) {
  const got = yield* t.show(a.to, a), drew = t.draw();
  const pool = [...a.by.hand, got, drew], has = uid => pool.some(c => c.uid === uid), fresh = uid => uid === got.uid || uid === drew.uid;
  const { give, deck } = yield {
    name: 'match', seat: a.by.id, to: a.to.id, ms: t.times.match, secret: { [a.by.id]: { got, drew } },
    // two different cards leave her hands, and at most one of them was hers
    ask: (s, p, m) => (s === a.by && m.t === 'match' && m.give !== m.deck && has(m.give) && has(m.deck) && (fresh(m.give) || fresh(m.deck)) ? { answer: { give: m.give, deck: m.deck } } : undefined),
    late: () => ({ give: got.uid, deck: drew.uid }),
  };
  const [theirs, away] = [give, deck].map(uid => pool.find(c => c.uid === uid)), changed = theirs !== got;
  a.to.hand = a.to.hand.map(c => (c === got ? theirs : c));
  a.by.hand = pool.filter(c => c !== theirs && c !== away);
  t.giveUp(away);
  t.limbo = t.limbo.filter(c => c !== drew);
  if (changed) t.harm('match', a.person, a.to);
  // whether anything changed is between the two of them
  t.note('match', { s: a.by.id, p: a.person, to: a.to.id });
}

export default {
  id: 'khattaba', name: 'الخطّابة', kind: 'cards', tint: ['#FF6B9A', '#E0447A'],
  moves: [{ id: 'match', line: 'تبدّل[|ين] ورق ويه واحد', ask: 'من منو تاخذ[|ين] ورقة؟', say: 'وآخذ ورقة من {to}', you: 'وآخذ ورقة من[ك|چ]', no: 'وورقي مو للخطبة', harm: true, stop: 'aim', aim: () => true, run: match }],
  stops: ['steal', 'match'],
  rule: 'تاخذ ورقة من لاعب هو يختارها، وورقة من الدكّة. تبدّل وحدة من ورقها إذا تريد، وترجّع وحدة لصاحبها ووحدة للدكّة. وتمنع البوگ، وتمنع خطّابة غيرها.',
  look: {
    skin: SKIN.wheat, head: HEAD.wide, noEars: 1, lash: 1, lips: '#D6345A', mood: 'smug', browUp: 1, brow: [4.6, BLACK], mouth: [89, 11], nose: [8, 7.5], eye: { r: 8.8, y: 57 }, cheeks: 1,
    body: chest('#4A2E7D', L('M40 101Q60 124 80 101', 7) + L('M40 101Q60 124 80 101', 3.8, '#FFC93C') + [48, 60, 72].map((x, i) => C(x, 111 + (i === 1 ? 4 : 0), 4, '#FFC93C', 2.6)).join(''), 4),
    back: P('M17 60C0 86 2 108-2 128H122C118 108 120 86 103 60Z', '#4A2E7D'),
    extra: C(82, 82, 2, INK, 0),
    front: P('M12 72C4 30 30 4 60 4S116 30 108 72L111 106C101 109 95 102 95 93C100 62 88 41 60 41S20 62 25 93C25 102 19 109 9 106Z', '#7C4FD0') + P('M27 57C32 42 46 37 60 37S88 42 93 57C84 46 74 43 60 43S36 46 27 57Z', BLACK, 2.8)
      + flower(60, 20, 1.15) + flower(36, 28) + flower(84, 28) + flower(18, 52, 0.95) + flower(102, 52, 0.95) + flower(16, 80, 0.85) + flower(104, 80, 0.85),
    prop: photo(C(0, -2, 5.5, '#EFBC90', 0) + F('M-6-3C-6-10 6-10 6-3Z', BLACK) + L('M-3 0Q0-2 3 0', 1.8, BLACK) + F('M-8 7.500C-7 3 7 3 8 7.500Z', INK), 87, 91, -15) + photo(F('M-8 7.500C-9-14 9-14 8 7.500Z', '#fff') + C(0, -2, 5, '#EFBC90', 0) + F('M-2.500 1Q0 3 2.500 1', 'none') + C(-2, -2, 0.9, INK, 0) + C(2, -2, 0.9, INK, 0), 109, 91, 12)
      + heart(99, 71, 0.72, 4) + fist(SKIN.wheat, 99, 110, 0.98, 0),
  },
};
