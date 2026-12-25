// The characters: everything the rules, the cards and the referee's screen know about them.
// Pictures are in ../art/look.js (role), the lines the referee reads are in ../lines.js.
//
// team   whose side: mafia (red), town (blue), solo (purple: plays for himself)
// when   the card says when it acts: 'night' or 'day'
// what   one simple line on the card; [him|her] bends with bend()
// more   one more line for whoever asks «منو هذا؟»
// wakes  the steps of the night (server/night.js) in which this character has something to choose
// looks  what the detective is told, when it is not the truth
// kin    'mafia': one of the family, who kill together; 'brother'. They see each other's names on their cards
// knows  sees those names without being seen: the whole family, or the detective
// many   there can be several of them, and the host sets how many;  pair  one switch, two cards
//
// Adding a character: a row here, a picture, and a step in server/night.js if it wakes up.
export const ROLES = {
  mafia: {
    name: 'المافيا', team: 'mafia', when: 'night', wakes: ['mafia'], kin: 'mafia', many: true,
    what: 'تتفقون على واحد وتقتلونه، والصبح تعزّون بيه.',
    more: 'يعرفون بعض من ورقهم. يفوزون من يصيرون گد الباقين.',
  },
  boss: {
    name: 'الزعيم', team: 'mafia', when: 'night', wakes: ['mafia'], kin: 'mafia', looks: 'town',
    what: 'تقتل[|ين] وياهم، والمحقق يشوف[ك|چ] بريء[|ة]. حتى أم[ك|چ] مصدگة.',
    more: 'واحد من المافيا، بس وجهه وجه ملاك. ينحسب من عدد المافيا.',
  },
  son: {
    name: 'ابن الزعيم', team: 'mafia', when: 'night', wakes: ['mafia'], kin: 'mafia',
    what: 'تقتل[|ين] وياهم. وإذا رحت[|ي]، ياخذون ثار[ك|چ] باثنين الليلة البعدها.',
    more: 'المدلل. محد يگدر يزعّله، ولا حتى بعد موته.',
  },
  bomber: {
    name: 'أبو الطگاگيات', team: 'mafia', when: 'day', wakes: ['mafia'], kin: 'mafia',
    what: 'تقتل[|ين] وياهم. وبالنهار تگدر[|ين] تفجّر[|ين] روح[ك|چ] وتاخذ[|ين] واحد ويا[ك|چ].',
    more: 'من يولّعها يخلص النهار بنصه وينزل الليل. ماكو تصويت.',
  },
  forger: {
    name: 'المزوّر', team: 'mafia', when: 'night', wakes: ['mafia', 'forger'], kin: 'mafia',
    what: 'تقتل[|ين] وياهم، وكل ليلة تلبّس[|ين] واحد تهمة: المحقق يشوفه مافيا.',
    more: 'التهمة لليلة وحدة. الصبح يرجع بريء، بس السمعة راحت.',
  },
  hush: {
    name: 'المسكّت', team: 'mafia', when: 'night', wakes: ['mafia', 'hush'], kin: 'mafia',
    what: 'تقتل[|ين] وياهم، وكل ليلة تسكّت[|ين] واحد: باچر ولا كلمة.',
    more: 'الساكت يأشّر ويصوّت، بس ما يحچي. أصعب عقوبة بالمحلة.',
  },
  spy: {
    name: 'الجاسوس', team: 'mafia', when: 'night', wakes: ['mafia', 'spy'], kin: 'mafia',
    what: 'تقتل[|ين] وياهم، وكل ليلة تسأل[|ين] عن واحد: هو المحقق؟',
    more: 'إذا لگاه، المحقق خل يكتب وصيته.',
  },
  eye: {
    name: 'العين', team: 'mafia', when: 'day', knows: 'mafia', looks: 'town',
    what: 'تعرف[|ين] المافيا كلهم وهمّه ما يعرفو[ك|چ]. ساعد[|ي]هم بلسان[ك|چ].',
    more: 'ما يقتل وما ينحسب من عددهم، بس يفوز وياهم.',
  },

  detective: {
    name: 'المحقق', team: 'town', when: 'night', wakes: ['detective'],
    what: 'كل ليلة تسأل[|ين] عن واحد: هو مافيا لو لا؟',
    more: 'أقوى واحد بالمحلة، وأول واحد يدوّرون عليه.',
  },
  doctor: {
    name: 'الطبيب', team: 'town', when: 'night', wakes: ['doctor'],
    what: 'تختار[|ين] واحد وتحمي[|ن]ه من القتل، والكشفية علينا.',
    more: 'إذا حمى نفس اللي ضربته المافيا، محد يموت.',
  },
  helper: {
    name: 'مساعد المحقق', team: 'town', when: 'night',
    what: 'إذا راح المحقق، تستلم[|ين] شغله من الليلة البعدها.',
    more: 'ينتظر الترقية من سنين. لا تسألوه شلون يتمناها.',
  },
  witch: {
    name: 'العطّارة', team: 'town', when: 'night', wakes: ['cure', 'poison'],
    what: 'عند[ك|چ] دوا ينقذ واحد وسم يقتل واحد. كل قنينة مرة باللعبة.',
    more: 'القنينتين نفس اللون. يمكن تتذكر.',
  },
  sniper: {
    name: 'القنّاص', team: 'town', when: 'night', wakes: ['sniper'],
    what: 'تطگ[|ين] واحد بالليل. إذا طلع بريء، تروح[|ين] إنت[|ي] بداله.',
    more: 'مو كل ليلة لازم يطگ. إيده ما ترجف، عقله شوية.',
  },
  inspector: {
    name: 'المفتّش', team: 'town', when: 'night', wakes: ['inspector'],
    what: 'مرة باللعبة تفحص[|ين] واحد واللي على يمينه ويساره: بيهم مافيا؟',
    more: 'ثلاث بيوت بدگة وحدة. منو منهم؟ هاي شغلتكم.',
  },
  avenger: {
    name: 'أبو الثار', team: 'town', when: 'night', wakes: ['avenger'],
    what: 'تأشّر[|ين] على واحد بالليل. إذا رحت[|ي]، يروح ويا[ك|چ].',
    more: 'ما ينام على ثار. يگدر يغيّر اللي براسه كل ليلة.',
  },
  hero: {
    name: 'أبو النخوة', team: 'town', when: 'night', wakes: ['hero'],
    what: 'تختار[|ين] واحد بالليل. إذا طردوه باچر، تطلع[|ين] إنت[|ي] بداله.',
    more: 'گال «فداك» مرة، وصدگوه.',
  },
  mayor: {
    name: 'المختار', team: 'town', when: 'day',
    what: 'صوت[ك|چ] ينحسب صوتين. والختم بجيب[ك|چ].',
    more: 'محد انتخبه. بس الختم عنده.',
  },
  prince: {
    name: 'ابن الأكابر', team: 'town', when: 'day',
    what: 'أول مرة يطردو[ك|چ] بالتصويت، تنكشف ورقت[ك|چ] وتبقى[|ين].',
    more: 'أبوه يعرف ناس. المرة الثانية ما تنفع الواسطة.',
  },
  tough: {
    name: 'أبو العضلات', team: 'town', when: 'night',
    what: 'إذا ضربو[ك|چ] بالليل، تبقى[|ين] واگف[|ة] لليلة البعدها.',
    more: 'يمشي يوم كامل والسچينة بظهره، ويسأل منو فتح الشباچ.',
  },
  sick: {
    name: 'أبو الزكام', team: 'town', when: 'night',
    what: 'إذا المافيا قتلت[ك|چ]، تعدي[|ن]هم: الليلة البعدها ما يقتلون أحد.',
    more: 'عطسة وحدة، والعصابة كلها بالفراش.',
  },
  brother: {
    name: 'الأخوان', team: 'town', when: 'day', kin: 'brother', pair: true,
    what: 'اثنين تعرفون بعض، واثنينكم أبرياء.',
    more: 'ورقتين سوا. واحد يشهد للثاني، ومحد يصدگهم.',
  },
  beholder: {
    name: 'الشاهد', team: 'town', when: 'day', knows: 'detective',
    what: 'تعرف[|ين] منو المحقق. دير[|ي] بال[ك|چ] من لسان[ك|چ].',
    more: 'شاف كلشي، وما يريد يطلع شاهد.',
  },
  granny: {
    name: 'العجوز', team: 'town', when: 'night', wakes: ['granny'],
    what: 'كل ليلة تطرد[|ين] واحد من گعدة باچر: لا يحچي ولا يصوّت.',
    more: 'نعالها أسرع من لسانها. باليوم الثاني يرجع.',
  },
  trouble: {
    name: 'أبو المشاكل', team: 'town', when: 'night', wakes: ['trouble'],
    what: 'مرة باللعبة تولّع[|ين]ها: باچر ينطردون اثنين بدال واحد.',
    more: 'يگول «أنا ما گلت شي» بعد ما گال كلشي.',
  },
  power: {
    name: 'أبو المولدة', team: 'town', when: 'night', wakes: ['power'],
    what: 'مرة باللعبة تطفي[|ن] الكهربا: كل شغل ذيچ الليلة يخرب.',
    more: 'لا قتل ولا حماية ولا تحقيق. الكل يدوّر الشمعة.',
  },
  dog: {
    name: 'أبو الچلب', team: 'town', when: 'day',
    what: 'إذا يمّ[ك|چ] بالگعدة واحد مافيا، چلب[ك|چ] ينبح الصبح والكل يسمعه.',
    more: 'يمين لو يسار؟ ما ينطي تفاصيل. بالنهاية چلب.',
  },
  goat: {
    name: 'كبش الفدا', team: 'town', when: 'day',
    what: 'إذا تعادلت الأصوات، تنطرد[|ين] إنت[|ي]. ليش؟ هيچ.',
    more: 'دائماً بالمكان الغلط بالوقت الغلط.',
  },
  suspect: {
    name: 'المشبوه', team: 'town', when: 'day', looks: 'mafia',
    what: 'بريء[|ة]، بس المحقق يشوف[ك|چ] مافيا. حظ[ك|چ] هيچ.',
    more: 'چان يم الباب بكل جريمة. بالصدفة.',
  },
  cursed: {
    name: 'الملعون', team: 'town', when: 'night',
    what: 'مواطن[|ة] عادي[|ة]. بس إذا المافيا ضربت[ك|چ] ما تموت[|ين]: تصير[|ين] منهم.',
    more: 'الصبح ورقته تتبدل، وهو يبتسم.',
  },
  sleeper: {
    name: 'النايم', team: 'town', when: 'night',
    what: 'يتصوّر نفسه مواطن. من الليلة الثالثة يگعد ويعرف دوره الصدگ.',
    more: 'إذا ورقتك «المواطن»، لا تطمئن هواي.',
  },
  ghost: {
    name: 'الشبح', team: 'town', when: 'day',
    what: 'تموت[|ين] أول ليلة. وبعدها كل نهار تكتب[|ين] حرف واحد للمحلة.',
    more: 'حرف واحد باليوم. والحبر غالي.',
  },
  fool: {
    name: 'الغشيم', team: 'town', when: 'day',
    what: 'لازم تصوّت[|ين] على أحد كل مرة. «محد» مو إل[ك|چ].',
    more: 'الكل عنده مذنب لحد ما يثبت العكس.',
  },
  dove: {
    name: 'المسالم', team: 'town', when: 'day',
    what: 'ما تصوّت[|ين] على أحد أبد. كل الناس خوش ناس.',
    more: 'ولا يگدر يگول ليش.',
  },
  citizen: {
    name: 'المواطن', team: 'town', when: 'day', many: true,
    what: 'ما عند[ك|چ] غير لسان[ك|چ] وصوت[ك|چ]. اتهم[|ي] الكل وارتاح[|ي].',
    more: 'ينام بالليل ويصيح بالنهار. مثلنا كلنا.',
  },

  matchmaker: {
    name: 'الخطّابة', team: 'solo', when: 'night', wakes: ['match'],
    what: 'أول ليلة تربط[|ين] اثنين: يروح واحد، يروح الثاني. تفوز[|ين] إذا بقوا.',
    more: 'حتى لو واحد منهم مافيا. القسمة هيچ.',
  },
  mimic: {
    name: 'المقلّد', team: 'solo', when: 'night', wakes: ['mimic'],
    what: 'أول ليلة تختار[|ين] واحد. من يروح، تاخذ[|ين] ورقته وفريقه.',
    more: 'لحد هذاك اليوم ما عنده فريق، وما يفوز.',
  },
  traitor: {
    name: 'الخاين', team: 'solo', when: 'night', wakes: ['mafia'], kin: 'mafia',
    what: 'تقتل[|ين] ويه المافيا، بس تفوز[|ين] إذا بقيت[|ي] آخر واحد منهم.',
    more: 'يضحك وياهم ويعدّهم. بالتنازلي.',
  },
  killer: {
    name: 'السفّاح', team: 'solo', when: 'night', wakes: ['killer'],
    what: 'تقتل[|ين] وحد[ك|چ] كل ليلة. تفوز[|ين] إذا ما بقى غير[ك|چ].',
    more: 'ما عنده فريق، ولا يريد.',
  },
  rascal: {
    name: 'المشاغب', team: 'solo', when: 'night', wakes: ['rascal'],
    what: 'أول ليلة تختار[|ين] اثنين. تفوز[|ين] إذا راحوا وإنت[|ي] باقي[|ة].',
    more: 'ما يقتل. بس يدز الناس على الناس.',
  },
};

export const TEAMS = {
  mafia: { name: 'المافيا', side: 'فريق المافيا' },
  town: { name: 'أهل المحلة', side: 'فريق المحلة' },
  solo: { name: 'المستقلين', side: 'يلعب لنفسه' },
};
/** Two families that do not know each other. */
export const GANGS = { 1: 'عصابة السطوح', 2: 'عصابة السرداب' };

/** Characters the host switches on and off, one of each at most. */
export const SPECIALS = Object.keys(ROLES).filter(r => !ROLES[r].many);
/** How many mafia for this many players. */
export const suggest = n => (n < 7 ? 1 : n < 10 ? 2 : 3);
export const team = role => ROLES[role]?.team;
/** One of those who kill together and are counted against the village. */
export const mob = role => ROLES[role]?.kin === 'mafia';
/** What the detective hears about this character. */
export const looksMafia = role => (ROLES[role].looks ?? (mob(role) ? 'mafia' : 'town')) === 'mafia';
/** The name on the card: with two families it also says which one. */
export const title = (role, gang) => (role === 'mafia' && gang ? GANGS[gang] : ROLES[role].name);
