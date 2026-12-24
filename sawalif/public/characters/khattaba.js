import { C } from '../art/ink.js';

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
  moves: [{ id: 'match', line: 'تبدّل ورق ويه واحد', ask: 'من منو تاخذ ورقة؟', say: 'وآخذ ورقة من {to}', you: 'وآخذ ورقة منك', no: 'وورقي مو للخطبة', harm: true, stop: 'aim', aim: () => true, run: match }],
  stops: ['steal', 'match'],
  rule: 'تاخذ ورقة من لاعب هو يختارها، وورقة من الدكّة. تبدّل وحدة من ورقها إذا تريد، وترجّع وحدة لصاحبها ووحدة للدكّة. وتمنع البوگ، وتمنع خطّابة غيرها.',
  look: {},
};
