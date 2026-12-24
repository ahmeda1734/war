// Everything the game says. Short, sure of itself, and about what just happened.
//   {p} a name     [p:راح|راحت] by his or her picture     [me:ك|چ] by the picture of whoever holds this phone
import { CHAR } from '../characters/index.js';
import { PLAIN, SIDES, SIDE_NAMES } from '../shared/moves.js';
import { bend, count, dinars, fill, times, walk } from '../shared/say.js';
import { S, house, meId, who, you } from './store.js';

const me = () => who(meId());
export const line = (s, people = {}, values = {}) => fill(s, { me: me(), ...people }, values);
/** Picks a line by a number that all phones share, so everybody reads the same joke. */
export const joke = (list, n) => walk(list, Math.abs(n), S.room?.code ?? '');

const MOVES = new Map([...PLAIN, ...SIDES].map(m => [m.id, m]));
for (const c of Object.values(CHAR)) for (const m of c.moves) MOVES.set(m.id, { ...m, char: c.id });
export const moveOf = id => MOVES.get(id);
export const moveName = id => { const m = MOVES.get(id); return m.name ?? CHAR[m.char].name; };

/* ---------- what somebody claims ---------- */

/** «آني الشيخ، وآخذ ٣ دنانير!» in two parts: who, and what for. */
export function claimOf(claim, act) {
  const m = MOVES.get(act?.move), i = claim.not ? `آني مو ${CHAR[claim.char].name}` : `${claim.block && act?.move === 'collect' ? 'آني هم' : 'آني'} ${CHAR[claim.char].name}`;
  if (claim.block) return [i, m?.no ?? ''];
  const to = act?.to && house(act.to), mine = act?.to && act.to === S.t?.me?.seat;
  return [i, m ? line(mine ? you(m.you ?? m.say) : m.say, { to }) : ''];
}

/* ---------- the log ---------- */

const WHY = {
  scandal: 'فضيحة', hit: 'طگة', lie: 'چذبة', wrong: 'شك غلط',
};
const DONE = {
  work: '{p} [p:اشتغل|اشتغلت] و[p:أخذ|أخذت] دينار.',
  debt: '{p} [p:تديّن|تديّنت] دينارين.',
  tax: '{p} [p:أخذ|أخذت] ٣ دنانير من البنك.',
  gamble: '{p} [p:ضارب وطلع|ضاربت وطلعت] بـ{n}.',
};
const LOG = {
  act: e => {
    const m = MOVES.get(e.m), [say, what] = m.char ? claimOf({ char: m.char, not: m.not }, { move: e.m, to: e.to }) : [];
    if (m.char) return line(`{p}: ${say}، ${what}.`);
    if (e.m === 'scandal') return '{p} [p:سوّى|سوّت] فضيحة لـ{to}!';
    return { work: '{p} [p:راح|راحت] للشغل.', debt: '{p} [p:يريد يتديّن|تريد تتديّن] دينارين.', cross: '{p} [p:دا يغيّر|دا تغيّر] الطرف.', drag: '{p} [p:دا يجرّ|دا تجرّ] {to} لغير طرف.' }[e.m];
  },
  late: () => '{p} [p:نام|نامت] على الدور، وراح [p:يشتغل|تشتغل] غصب.',
  earn: e => DONE[e.m],
  steal: e => (e.n ? '{p} [p:باگ|باگت] {n} من {to}.' : '{p} [p:دوّر|دوّرت] بجيوب {to} وما [p:لگى|لگت] شي.'),
  doubt: () => '{p} [p:صاح|صاحت] «چذّاب!» على {tp}.',
  true: () => '{p} [p:طلع صادگ|طلعت صادگة]!',
  lie: () => '{p} [p:انكمش|انكمشت] بالچذبة!',
  back: () => '{s} [s:رجعتله|رجعتلها] {n}.',
  block: () => '{p}: آني {c}، ما تعبر!',
  stopped: e => (e.n ? '{p} [p:وگف|وگفت] {to}، وراحت [to:عليه|عليها] {n}.' : '{p} [p:وگف|وگفت] بوجه {to}.'),
  burn: () => 'انحرگت من {s} ورقة: {c}.',
  out: () => '{s} [s:طلع|طلعت]، و[s:گعد|گعدت] بالشباك.',
  left: () => '{s} [s:انتقل|انتقلت] لغير محلة.',
  cross: () => '{p} [p:عبر|عبرت] لـ{side}.',
  drag: () => '{p} [p:جرّ|جرّت] {to} لـ{side}.',
  box: () => '{p} [p:خمط|خمطت] الصندوق: {n}!',
  kept: () => '{p} [p:شاف|شافت] ورقة من {to} و[p:خلاها|خلتها].',
  fly: () => '{p} [p:طيّر|طيّرت] ورقة من {to}!',
  swap: () => '{p} [p:باوع|باوعت] بالدكّة و[p:رجّع|رجّعت] ورقة.',
  spy: () => 'واحد من الشبابيك تلصص على ورقة…',
  collect: e => (e.n ? '{p} [p:لم|لمّت] {n} من المحلة.' : 'محد دفع لـ{p} ولا دينار!'),
  lost: () => 'كل فلوس {s} راحت لـ{to}: {n}!',
  favour: () => '{p} [p:أخذ|أخذت] ٣، دينار منهن لـ{to}.',
  match: () => '{p} [p:لعب|لعبت] بورق {to}، ومحد يدري شسوّت.',
};
const RUMOURS = [
  '{to} [to:عنده|عدها] {c}، شفتها بعيني.',
  'سمعت من الچايچي: {to} [to:ضام|ضامّة] {c}.',
  '{to} [to:يحلف ما عنده|تحلف ما عدها] {c}، يعني [to:عنده|عدها].',
  'باوعوا على وجه {to} من تگولون «{c}».',
  'عمتي حلمت بـ{to} [to:ويه|ويه] {c}.',
  '{c}؟ دوّروها تحت مخدة {to}.',
  '{to} [to:ما عنده|ما عدها] {c}، [to:چذب|چذبت] عليكم كلكم.',
  'النعال مال {c} يم باب {to}.',
  '{to} [to:باع|باعت] {c} البارحة بالسوگ.',
  'شمّيت ريحة {c} من بيت {to}.',
  '{to} [to:يحچي|تحچي] بالنوم: «{c}، {c}…»',
  'أم حسين تگول: {to} و{c} ما يتفارگون.',
];
export const RUMOUR_LINES = RUMOURS;
export const rumour = (i, to, c) => line(RUMOURS[i % RUMOURS.length], { to: house(to) }, { c: CHAR[c].name });

/** One line of the log in words. `s` is a house, `p` the person whose thumb it was. */
export function logLine(e) {
  if (e.k === 'rumour') return `إشاعة: ${e.text ?? rumour(e.i, e.to, e.c)}`;
  const people = { p: e.p ? who(e.p) : undefined, tp: e.tp ? who(e.tp) : undefined, s: e.s ? house(e.s) : undefined, to: e.to ? house(e.to) : undefined };
  if (e.k === 'lost' || e.k === 'doubt') people.to = house(e.to);
  return line(LOG[e.k]?.(e) ?? '', people, { n: e.n === undefined ? '' : dinars(e.n), c: e.c ? CHAR[e.c].name : '', side: e.side === undefined ? '' : SIDE_NAMES[e.side], why: WHY[e.why] ?? '' });
}

/* ---------- moments ---------- */

export const THINKS = ['[p:دا يفكر|دا تفكر] شلون [p:يچذب|تچذب]…', '[p:يعد فلوسه|تعد فلوسها] مرة لخ…', '[p:دا يتذكر|دا تتذكر] منو [p:باگه|باگها]…', '[p:خشمه بدا يحكه|خشمها بدا يحكها]…', '[p:يباوع|تباوع] عليكم واحد واحد…', '[p:دا يسأل|دا تسأل] الحايط…', 'السكوت علامة چذبة.'];
export const HEAR = ['اسمعوا السالفة، وركزوا على الخشم.', 'إذا [p:بلع ريگه|بلعت ريگها]، اكمشوا.', 'هاي السالفة تنضم للتاريخ.'];
export const SWEAT = ['لا ترمش[|ين]!', 'تنفس[|ي] طبيعي…', 'لا تحك[|ين] خشم[ك|چ]!', 'سوّي نفس[ك|چ] عادي.'];
export const PASSED = ['عبّرت[|ي]ها. الله يستر.', 'صدّگت[|ي]؟ طيب گلب[ك|چ].', 'عبّرت[|ي]ها، وراح تندم[|ين].', 'مرّت هاي، نشوف الجاية.'];
export const TRUTH = ['طلع الصدگ!', 'والله صدگ!', 'شفتوا؟ صدگ!'];
export const LIES = ['چذبة بالعافية!', 'چذبة وبعيون وگحة!', 'والخشم يشهد!'];
export const SHOUT = 'چذّاب!';

export const BURNT = {
  scandal: ['الفضيحة وصلت لآخر الدربونة.', 'الجيران كلهم سمعوا.', 'حتى الچايچي عرف.'],
  hit: ['طگة عراقية أصلية.', 'سمعها الشارع كله.', 'هاي الطگة إلها تاريخ.'],
  lie: ['حبل الچذب قصير، والخشم طويل.', 'مو كل مرة تسلم الجرة.', 'الخشم فضح القصة.'],
  wrong: ['[s:شكّيت|شكّيتي] غلط؟ [s:ادفع|ادفعي].', 'سوء الظن غالي.', 'الظن السيء إله ثمن.'],
};
export const NO = {
  must: 'عند[ك|چ] ١٠ دنانير أو أكثر: لازم فضيحة!', poor: 'فلوس[ك|چ] ما تكفي، تحتاج[|ين] {n}.', when: 'ما بيها فايدة هسه.', nobody: 'ماكو أحد تسوي[|ن]ها بيه هسه.',
};
export const DOTS = ['دا نخلط الورق…', 'لا أحد يباوع بورق غيره!'];

/* ---------- the notebook of revenge ---------- */

const GRUDGE = {
  steal: '[p:باگ|باگت][me:ك|چ]', hit: '[p:طگ|طگت][me:ك|چ]', scandal: '[p:فضح|فضحت][me:ك|چ]', lie: '[p:كمش|كمشت][me:ك|چ] تچذب[me:|ين]',
  fly: '[p:طيّر|طيّرت] ورقت[me:ك|چ]', stop: '[p:وگف|وگفت] بوجه[me:ك|چ]', drag: '[p:جرّ|جرّت][me:ك|چ] لغير طرف', collect: '[p:لم|لمّت] من[me:ك|چ] مولدة', match: '[p:لعب|لعبت] بورق[me:ك|چ]',
};
/** What somebody did to me, worst first: [«باگك مرتين», …] */
export function grudges(id) {
  const g = S.room?.grudges?.[id] ?? {};
  return Object.entries(g).sort((a, b) => b[1] - a[1]).map(([k, n]) => line(GRUDGE[k], { p: who(id) }) + (n > 1 ? ` ${times(n)}` : ''));
}

/* ---------- things that fly ---------- */

const HITS = {
  s: ['نعال بنص الراس!', 'تاج على المقاس!', 'قبعة ماركة!', 'هاي موضة السنة!'],
  k: ['خشم[ه|ها] صار معلاگ!', 'علّگناه على الخشم!', 'خشم[ه|ها] ينفع للنعل!'],
  e: ['عين[ه|ها] صارت باذنجانة!', 'كحل ببلاش!', '[شاف|شافت] نجوم الظهر!'],
  t: ['زلاطة بنص الوجه!', '[صار|صارت] تبسي!', 'عصير طماطة طازج!', 'معجون الدار!'],
  x: ['وگع رف النعل كله!', 'طاح سوگ النعل!'],
  r: ['[شم|شمت] الوردة و[نسى|نست] الزعل.', 'وردة للورد!', '[ذاب|ذابت] من الخجل.'],
  '-': ['الوردة خير دكتور.', '[طاب|طابت] بشمّة وحدة!', 'صلح عشائري.'],
  o: ['[زاغ|زاغت] منها!', 'ولا لمست[ه|ها]!', '[نزّل|نزّلت] [راسه|راسها] بالوكت!'],
  '': ['بعد ماكو مكان!', 'الوجه متروس!'],
};
/** What to shout about a throw; the marks count, so every phone picks the same line. */
export function hitLine(p, e) {
  const k = e.did[0] === '-' ? '-' : e.did, list = HITS[k] ?? HITS[''];
  return bend(joke(list, e.now.length + e.to.length + [...`${e.from}${e.to}`].reduce((n, c) => n + c.charCodeAt(0), 0)), p.g);
}

/* ---------- waiting ---------- */

export const WAKING = ['الچايچي دا يحمّي الماي.', 'المختار بعده بالدشداشة.', 'البزونة نايمة على الباب، لا تگعدوها.', 'أبو المولدة دا يشمّر.', 'نفتح الشبابيك وحدة وحدة.'];
export const LOST = ['يمكن المولدة طفت.', 'النت راح يجيب صمون.', 'خشم واحد انلف على الواير.'];

/* ---------- the end ---------- */

export const TITLES = {
  liar: { name: '[أبو|أم] الچذب', line: 'عبرت [منه|منها] {n}', many: ['أهل الچذب', 'كل واحد عبرت منه {n}'], n: n => count(n, 'چذبة وحدة', 'چذبتين', 'چذبات', 'چذبة') },
  doubter: { name: '[الشكّاك|الشكّاكة]', line: '[صاح|صاحت] چذّاب {n}', many: ['الشكّاكين', 'كل واحد صاح چذّاب {n}'], n: times },
  poor: { name: '[المسكين|المسكينة]', line: '[أكلها|أكلتها] {n}', many: ['المساكين', 'كل واحد أكلها {n}'], n: times },
};
export const WON = ['[بقى|بقت] وورق[ه|ها] ويا[ه|ها].', '[چذب|چذبت] على الكل و[نام|نامت] [مرتاح|مرتاحة].', 'المحلة كلها بيت[ه|ها].', 'آخر شباك بيه ضوه.'];
