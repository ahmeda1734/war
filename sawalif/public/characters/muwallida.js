import { C } from '../art/ink.js';

/** A dinar from every house that did not save itself. */
function collect(t, a) {
  const from = t.live().filter(s => s !== a.by && s.coins > 0 && !a.safe?.includes(s) && !t.friends(a.by, s));
  for (const s of from) { t.move(s, a.by, 1); t.harm('collect', a.person, s); }
  t.note('collect', { s: a.by.id, p: a.person, n: from.length });
}

export default {
  id: 'muwallida', name: 'أبو المولدة', kind: 'money', tint: ['#FFA44F', '#E9852A'],
  moves: [{ id: 'collect', line: 'دينار من كلمن', say: 'ودينار من كل واحد', no: 'وما أدفع', harm: true, stop: 'each', when: (t, me) => t.live().some(s => s !== me && s.coins > 0), run: collect }],
  stops: ['collect'],
  rule: 'ياخذ دينار من كل لاعب. كل واحد يحمي نفسه إذا گال «آني هم أبو المولدة».',
  look: {},
};
