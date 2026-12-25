// The characters: everything the rules, the cards and the referee's screen know about them.
// Pictures are in ../art/look.js (role), the lines the referee reads are in ../lines.js.
//
// team   whose side: mafia (red), town (blue), solo (purple; none yet)
// when   the card says when it acts: 'night' or 'day'
// what   one simple line on the card; [him|her] bends with bend()
// more   one more line for whoever asks «منو هذا؟»
// wakes  the step of the night (server/night.js) in which this character opens its eyes
// looks  what the detective is told, when it is not the truth
// kin    characters of one family see each other's names on their cards
// many   there can be several of them, and the host sets how many
//
// Adding a character: a row here, a picture, and a step in server/night.js if it wakes up.
export const ROLES = {
  mafia: {
    name: 'المافيا', team: 'mafia', when: 'night', wakes: 'mafia', kin: true, many: true,
    what: 'تتفقون على واحد وتقتلونه، والصبح تعزّون بيه.',
    more: 'يعرفون بعض من ورقهم. يفوزون من يصيرون گد الباقين.',
  },
  boss: {
    name: 'الزعيم', team: 'mafia', when: 'night', wakes: 'mafia', kin: true, looks: 'town',
    what: 'تقتل[|ين] وياهم، والمحقق يشوف[ك|چ] بريء[|ة]. حتى أم[ك|چ] مصدگة.',
    more: 'واحد من المافيا، بس وجهه وجه ملاك. ينحسب من عدد المافيا.',
  },
  detective: {
    name: 'المحقق', team: 'town', when: 'night', wakes: 'detective',
    what: 'تأشّر[|ين] على واحد، والحكم يگول[لك|لچ]: مافيا لو لا.',
    more: 'أقوى واحد بالمحلة، وأول واحد يدوّرون عليه.',
  },
  doctor: {
    name: 'الطبيب', team: 'town', when: 'night', wakes: 'doctor',
    what: 'تختار[|ين] واحد وتحمي[|ن]ه من القتل، والكشفية علينا.',
    more: 'إذا حمى نفس اللي ضربته المافيا، محد يموت.',
  },
  citizen: {
    name: 'المواطن', team: 'town', when: 'day', many: true,
    what: 'ما عند[ك|چ] غير لسان[ك|چ] وصوت[ك|چ]. اتهم[|ي] الكل وارتاح[|ي].',
    more: 'ينام بالليل ويصيح بالنهار. مثلنا كلنا.',
  },
};

export const TEAMS = {
  mafia: { name: 'المافيا', side: 'فريق المافيا' },
  town: { name: 'أهل المحلة', side: 'فريق المحلة' },
  solo: { name: 'مستقل', side: 'يلعب لنفسه' },
};
/** Two families that do not know each other. */
export const GANGS = { 1: 'عصابة السطوح', 2: 'عصابة السرداب' };

/** Characters the host switches on and off, one of each at most. */
export const SPECIALS = Object.keys(ROLES).filter(r => !ROLES[r].many);
/** How many mafia for this many players. */
export const suggest = n => (n < 7 ? 1 : n < 10 ? 2 : 3);
export const team = role => ROLES[role]?.team;
/** What the detective hears about this character. */
export const looksMafia = role => (ROLES[role].looks ?? ROLES[role].team) === 'mafia';
/** The name on the card: with two families it also says which one. */
export const title = (role, gang) => (role === 'mafia' && gang ? GANGS[gang] : ROLES[role].name);
