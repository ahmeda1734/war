// "عاجل": one silly headline about what just happened. Written like a news bar, because
// «التغطية» is phone coverage and news coverage at the same time.
//
// {out} {acc} {law} {crazy} are names, {word} the word, {n} a number.
// [out:فلت|فلتت] picks the masculine or feminine form for that person.
import { num } from '../public/js/shared.js';
import { pick } from './rules.js';

const LINES = {
  caught: [
    'القبض على {out} [out:وهو ما يدري|وهي ما تدري] السالفة شنو.',
    '{out} [out:يعترف|تعترف]: «چنت أهز راسي وبس».',
    'مصادر مطلعة: {out} خارج التغطية من أول سؤال.',
    'شهود عيان: {out} [out:جاوب|جاوبت] على كلشي بـ«يعني… تقريباً».',
    'السالفة چانت «{word}»، و{out} لحد هسه [out:يفكر|تفكر].',
    'خبراء الوجوه: عرگ {out} فضح كلشي.',
    'الأهالي يطالبون {out} بشرح جوابه الأخير.',
  ],
  word: [
    '{out} [out:انكمش|انكمشت] و[out:طلعها|طلعتها] «{word}» عيني عينك.',
    'تحقيق عاجل: منو فضح «{word}» گدام {out}؟',
    '{out}: انكمشت إي، بس مو [out:غبي|غبية].',
    'خسارة مرّة: كمشتوا {out} وراحت عليكم «{word}».',
    '{out} [out:يحزر|تحزر] «{word}» والربع مصدومين.',
  ],
  innocent: [
    'ظلم تاريخي: {acc} [acc:بريء|بريئة]، و{out} [out:يضحك|تضحك] من ورا الپردة.',
    '{out} [out:يشكر|تشكر] {acc} على التعاون.',
    'منظمات دولية تستنكر اللي صار بـ{acc}.',
    '{out} [out:فلت|فلتت]، والمحققين يحتاجون عوينات.',
    '{acc}: گلتلكم مو آني. والربع: إي صحيح، صدگ.',
    'لجنة التحقيق تعتذر من {acc} [acc:وتوعده|وتوعدها] بلفة فلافل.',
  ],
  tie: [
    'تعادل يحيّر الخبراء، و{out} [out:طلع|طلعت] من الباب الوراني.',
    'لجنة التحقيق تعلن النتيجة: ما ندري.',
    'الربع ما اتفقوا، و{out} [out:راح يشرب|راحت تشرب] چاي.',
    'الشعب منقسم، و{out} [out:مرتاح|مرتاحة].',
  ],
  crazy: [
    '[crazy:المخبل|المخبلة] {crazy} [crazy:يحقق حلمه وينطرد|تحقق حلمها وتنطرد].',
    'انطلت عليكم: {crazy} [crazy:چان يريدكم تطردوه|چانت تريدكم تطردوها].',
    '{crazy} [crazy:يحتفل بطرده|تحتفل بطردها]، والدكاترة حايرين.',
  ],
  lawyer: [
    '[law:المحامي|المحامية] {law} [law:يطلّع|تطلّع] {out} براءة، والفاتورة بالطريق.',
    '{law}: [out:موكلي|موكلتي] {out} [out:بريء|بريئة]، والدليل إني أگول.',
    'فضيحة بالمحكمة: {law} [law:چان يدري|چانت تدري] بكلشي.',
  ],
  allout: [
    'كلكم برا! صارلكم ساعة تحچون على شي محد يعرفه.',
    'انقطاع شامل بالتغطية، ولا واحد بيكم يعرف السالفة.',
    'العلماء يسألون: شلون جاوبتوا أصلاً؟',
  ],
  allin: [
    'ماكو أحد برا. تتهمون بعض ببلاش.',
    'نتيجة التحقيق: المشكلة بيكم كلكم.',
    'التغطية كاملة، والشك كامل.',
  ],
  each: [
    'اكتشاف خطير: چنتوا تلعبون {n} لعبات بنفس الوقت.',
    'كل واحد يحچي على شي، ومحد انتبه.',
    'هذا مو نقاش، هذا راديو يدوّر محطات.',
  ],
};

/** Which shelf of headlines a finished round belongs to. */
export function outcome(r) {
  if (['allout', 'allin', 'each'].includes(r.mode)) return r.mode;
  if (r.accused === r.outsider) return r.guessedWord ? 'word' : 'caught';
  if (r.crazy && r.accused === r.crazy) return 'crazy';
  if (r.lawyer) return 'lawyer';
  return r.accused ? 'innocent' : 'tie';
}

/** `who(id)` returns { name, g }. Names are isolated so a Latin name cannot scramble the line. */
export function headline(r, who, rng, avoid = '') {
  const people = { out: r.outsider, acc: r.accused, crazy: r.crazy, law: r.lawyer };
  const shelf = LINES[outcome(r)];
  const fresh = shelf.filter(l => l !== avoid);
  const line = pick(fresh.length ? fresh : shelf, rng);
  const text = line
    .replace(/\[(\w+):([^|\]]*)\|([^\]]*)\]/g, (_, k, m, f) => (who(people[k])?.g === 'f' ? f : m))
    .replace(/\{(out|acc|law|crazy)\}/g, (_, k) => `\u2068${who(people[k])?.name ?? 'واحد'}\u2069`)
    .replace('{word}', r.word ?? '').replace('{n}', num(r.players.length));
  return { line, text };
}
export { LINES };
