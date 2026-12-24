import { BLACK, HEAD, SKIN, both, chest } from '../art/faces.js';
import { C, E, F, G, INK, L, P, R } from '../art/ink.js';
import { fist } from '../art/props.js';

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
  look: {
    skin: SKIN.tan, head: HEAD.square, mood: 'smug', brow: [7.5, BLACK, 1], mouth: [92, 10], nose: [10.5, 9.5], eye: { r: 8.2, y: 58 },
    // the pole of the street, and everybody's wires on it
    back: L('M104 128V-2', 10) + L('M104 128V-2', 5, '#A8672F') + L('M84 10H126', 8.5) + L('M84 10H126', 4, '#A8672F') + [88, 97, 111, 120].map(x => C(x, 4, 3.4, '#fff', 2.6)).join('')
      + L('M88 6C60 34 20 26-8 14M97 6C80 44 24 44-8 34M120 6C122 24 112 30 98 28S88 14 104 18 118 40 126 38M111 6C100 26 92 40 126 54', 2.8),
    body: chest('#F4F0E6', E(88, 113, 7, 4.5, INK, 0, 'opacity=".22"')) + P('M34 128V110C34 106 38 105 42 105H78C82 105 86 106 86 110V128Z', '#3C7DD9') + L('M40 107 33 99M80 107 87 99', 8) + L('M40 107 33 99M80 107 87 99', 4, '#3C7DD9') + C(41, 110, 2.6, '#FFC93C', 2.2) + C(79, 110, 2.6, '#FFC93C', 2.2),
    beard: F('M28 72C28 92 42 104 60 104S92 92 92 72C86 86 78 80 72 77H48C42 80 34 86 28 72Z', '#7E4A2B', 'opacity=".42"'),
    extra: F('M76 66C82 62 90 66 88 72 84 76 78 74 76 66Z', INK, 'opacity=".3"') + F('M32 82C36 79 42 82 40 86 37 88 33 87 32 82Z', INK, 'opacity=".3"'),
    lip: P('M60 80C53 72 40 74 33 83C39 92 52 91 60 86C68 91 81 92 87 83C80 74 67 72 60 80Z', BLACK, 2.6),
    // a cap turned round
    front: both(F('M27 60C24 50 25 44 28 40L36 44C31 48 29 54 27 60Z', BLACK)) + P('M26 45C22 20 40 7 60 7S98 20 94 45Q60 31 26 45Z', '#19A08F') + L('M60 8V34M41 13C36 22 35 30 36 39M79 13C84 22 85 30 84 39', 2.6, '#0E7A6E') + P('M46 40Q60 34 74 40 73 27 60 27T46 40Z', SKIN.tan[0], 3) + L('M46 40Q60 34.500 74 40', 4.4, '#0E7A6E') + C(60, 7, 3, '#0E7A6E', 0),
    prop: [['#E8304F', 0], ['#FFD93D', 4.5], ['#2D2A32', 9]].map(([c, d]) => G(E(0, 0, 17 - d * 0.75, 21 - d, 'none', 0, `stroke="${INK}" stroke-width="5.400"`) + E(0, 0, 17 - d * 0.75, 21 - d, 'none', 0, `stroke="${c}" stroke-width="3"`), 19, 106, 1, 14)).join('')
      + G(L('M0-45V-51M-17-37-22-42M17-37 22-42M-22-22H-28M22-22H28', 4, '#FFFDF7') + P('M-7-8C-7-14-14-17-14-26A14 14 0 0 1 14-26C14-17 7-14 7-8Z', '#FFE27A', 3.2) + L('M-4-10V-20L0-15 4-20V-10', 2.4, '#D98A1C') + R(-7, -9, 14, 12, 2, '#B9B2BF', 3) + L('M-6-3H6', 2.2), 97, 92, 0.86, 8) + fist(SKIN.tan, 97, 104, 1.05, 8),
  },
};
