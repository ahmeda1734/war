// The moves that belong to nobody: everyone may do them without claiming to be somebody.
// A move is { id, name, line, run } and, where it applies (`line` is the one line on its button, up to 18 letters, with [him|her] endings):
//   cost   dinars paid at once; they come back only when the claim behind the move is caught as a lie
//   box    the cost goes into the neighbourhood's box and not to the bank
//   aim    it needs somebody to do it to; a function says who is possible
//   harm   it hurts, so neighbours of one side cannot do it to each other
//   when   a function: is there any sense in it now?
//   stop   who may stop it: 'any' neighbour, the one it is 'aim'ed at, or 'each' for themselves
//   ask    the question when a neighbour has to be chosen, with [him|her] endings for whoever chooses
//   say    what comes after «آني فلان»; `you` the same to the one it is aimed at, for [him|her]; `no` what a stopper adds
//   run    what it does, with the tools of server/table.js; a generator when somebody has to answer
// Characters bring moves of the same shape in public/characters/.

export const PLAIN = [
  { id: 'work', name: 'اشتغل', line: 'تاخذ[|ين] دينار', run: (t, a) => t.earn(a, 1) },
  { id: 'debt', name: 'تديّن', line: 'تاخذ[|ين] دينارين', no: 'وممنوع الدين', stop: 'any', run: (t, a) => t.earn(a, 2) },
  { id: 'scandal', name: 'فضيحة', line: 'بـ٧، وتحرگ[|ين] ورقة', ask: 'منو تفضح[|ين]؟', cost: 7, harm: true, aim: () => true, *run(t, a) { yield* t.burn(a.to, 'scandal', a); } },
];
/** You must make a scandal when your turn starts with this many. */
export const RICH = 10;

export const SIDES = [
  { id: 'cross', name: 'أعبر', line: 'تغيّر[|ين] طرف[ك|چ] بـ١', cost: 1, box: true, run: (t, a) => t.turnCoat(a, a.by) },
  { id: 'drag', name: 'أجرّك', line: 'تنقل[|ين] غير[ك|چ] بـ٢', ask: 'منو تجرّ[|ين] لغير طرف؟', cost: 2, box: true, aim: () => true, run: (t, a) => t.turnCoat(a, a.to) },
  // the one claim about who you are not
  { id: 'box', name: 'خمط الصندوق', line: 'آني مو الشيخ', say: 'وأخمط الصندوق', char: 'shaykh', not: true, when: t => t.box > 0, run: (t, a) => t.emptyBox(a) },
];
export const SIDE_NAMES = ['أهل فوگ', 'أهل جوه'];
