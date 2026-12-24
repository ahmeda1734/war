// Everything before and after a battle: title, solo setup, friends' room, result, settings.
import { freshPeople, FACTION_IDS, UNITS, UNIT_TYPES, type FactionId, type UnitType } from '../sim/data.ts';
import type { Seat, Sim } from '../sim/sim.ts';
import { COLORS, SIM_VERSION, cleanName, teamsFor, type Lobby, type TeamMode } from '../shared/protocol.ts';
import { icon } from './assets.ts';
import type { Sfx } from './audio.ts';
import type { Save } from './match.ts';
import type { Net } from './net.ts';
import { BOT_NAMES, FACTION_TX, LEVEL, UNIT_TX } from './text.ts';
import { DEEDS, keep, profile, rank, savedGame, today, type Outcome } from './store.ts';
import { $, clock, h, img, isTouch, setText, noteButton } from './ui.ts';
import { local } from './storage.ts';

export interface Host { sfx: Sfx; solo(seed: number, seats: Seat[], daily?: string, speed?: number): void; resume(s: Save): void; online(code?: string): Promise<Net | string>; leaveRoom(): void; /** the friends' room this device was in a moment ago */ back(): string | null }
const OWN = Object.fromEntries(FACTION_IDS.map((f) => [f, UNIT_TYPES.find((t) => UNITS[t].people === f)!])) as Record<FactionId, UnitType>;
const MODE: Record<TeamMode, string> = { ffa: 'الكل ضد الكل', teams: 'فريقين', coop: 'كلنا ضد الآلي' };

/** A copy hosted without the game server: everything works except rooms. */
const SOLO = import.meta.env?.MODE === 'solo';

export class Menu {
  root = $('menu');
  setup = { foes: 1, lvl: 1 as 1 | 2 | 3, mode: 'ffa' as TeamMode, speed: 1 };
  private net: Net | null = null;
  private last = '';
  private note = '';
  constructor(private g: Host) { try { Object.assign(this.setup, JSON.parse(local.getItem('rayat.setup') ?? '{}')); } catch { /* first visit */ } }
  hide() { this.root.classList.add('hide'); this.root.replaceChildren(); this.last = ''; }
  private page(cls: string, ...kids: Parameters<typeof h>[3][]) { this.root.className = `menu ${cls}`; this.root.replaceChildren(...(kids.filter(Boolean) as Node[])); this.root.scrollTop = 0; }
  private tap = (f: () => void) => () => { this.g.sfx.play('tap'); f(); };
  private back(f: () => void) { return h('button', 'back', { 'aria-label': 'رجوع', onclick: this.tap(f) }, '‹'); }

  // ------------------------------------------------------------------ title
  title() {
    this.net = null; const r = rank(profile.xp), s = savedGame(SIM_VERSION), t = today(), done = profile.daily === t, room = SOLO ? null : this.g.back();
    this.page('title', noteButton('float wood', this.g.sfx), h('div', 'logo', null, h('h1', '', null, 'رايات'), h('p', '', null, 'ابنِ مملكتك، وارفع رايتك')),
      h('div', 'stack', null,
        room ? h('button', 'big wood glow', { onclick: this.tap(() => this.friends(room, '', true)) }, img(icon('i/shields', 1)), h('span', '', null, 'ارجع لأصدقائك', h('small', '', null, 'مكانك محفوظ بغرفة ', h('span', 'ltr', null, room)))) : null,
        s ? h('button', 'big wood glow', { onclick: this.tap(() => this.g.resume(s)) }, img(icon('i/scroll')), h('span', '', null, 'كمّل معركتك', h('small', '', null, `الدقيقة ${clock(s.tick)} ضد ${s.seats.length - 1}`))) : null,
        h('button', 'big wood', { onclick: this.tap(() => this.solo()) }, img(icon('i/sword')), h('span', '', null, 'العب وحدك', h('small', '', null, 'ضد الكمبيوتر، من سهل لحد صعب'))),
        SOLO ? null : h('button', 'big wood', { onclick: this.tap(() => this.friends()) }, img(icon('i/shields', 1)), h('span', '', null, 'العب ويا أصدقاءك', h('small', '', null, 'دز رابط واحد، لحد 8 لاعبين'))),
        h('button', `big wood ${done ? 'done' : ''}`, { onclick: this.tap(() => this.daily()) }, img(icon('i/crown')), h('span', '', null, 'تحدي اليوم', h('small', '', null, done ? `فزت اليوم. ${profile.streak} أيام ورا بعض` : 'نفس الخريطة لكل الناس، ومرة باليوم')))),
      h('button', 'me parch', { onclick: this.tap(() => this.deeds()) }, img(icon('i/flag', 0)), h('span', '', null, h('b', '', null, profile.name || 'لاعب جديد'), h('small', '', null, `${r.name}: ${profile.xp} نقطة`)), h('u', '', null, h('i', '', { style: { width: `${r.to > r.from ? (100 * (profile.xp - r.from)) / (r.to - r.from) : 100}%` } }))),
      h('div', 'foot', null, h('button', '', { onclick: this.tap(() => this.help(() => this.title())) }, 'شلون ألعب؟'), h('button', '', { onclick: this.tap(() => this.settings(() => this.title())) }, 'الإعدادات')));
  }

  // ------------------------------------------------------------------ pieces
  private factions(now: FactionId, pick: (f: FactionId) => void) { return h('div', 'factions', null, FACTION_IDS.map((f) => h('button', f === now ? 'on' : '', { onclick: this.tap(() => pick(f)) }, img(icon(`u/${OWN[f]}`, 0)), h('b', '', null, FACTION_TX[f][0]), h('small', '', null, `${FACTION_TX[f][1]}. جنديهم: ${UNIT_TX[OWN[f]][0]}`)))); }
  private seg<T>(items: [T, string][], now: T, pick: (v: T) => void) { return h('div', 'seg', null, items.map(([v, s]) => h('button', v === now ? 'on' : '', { onclick: this.tap(() => pick(v)) }, s))); }
  private name(done?: (s: string) => void) { return h('input', 'name', { value: profile.name, maxlength: 14, placeholder: 'اسمك', enterkeyhint: 'done', onchange: (e: Event) => { const v = (e.target as HTMLInputElement).value.trim(); profile.name = v ? cleanName(v) : ''; keep(); done?.(profile.name); }, onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter') (e.target as HTMLElement).blur(); } }); }

  // ------------------------------------------------------------------ solo
  solo() {
    const o = this.setup, re = () => { local.setItem('rayat.setup', JSON.stringify(o)); const y = this.root.querySelector('.scroll')?.scrollTop ?? 0; this.solo(); this.root.querySelector('.scroll')!.scrollTop = y; };
    if (o.foes === 1) o.mode = 'ffa';
    this.page('form', h('div', 'panel parch', null, h('header', '', null, this.back(() => this.title()), h('h2', '', null, 'العب وحدك')), h('div', 'scroll', null,
      h('label', '', null, 'قوة الخصم'), this.seg([[1, 'سهل'], [2, 'متوسط'], [3, 'صعب']], o.lvl, (v) => { o.lvl = v as 1; re(); }), h('p', 'dim', null, ['', 'أول هجوم من الدقيقة 12، زين حتى تتعلم', 'يهجم من الدقيقة 10 تقريباً، كل مرة قبيلة وحدة', 'يهجم من الدقيقة 6 وما يرحم، ويمكن قبيلتين سوه'][o.lvl]!),
      h('label', '', null, 'عدد الخصوم'), this.seg([1, 2, 3, 5, 7].map((n) => [n, String(n)] as [number, string]), o.foes, (v) => { o.foes = v; re(); }),
      o.foes > 1 ? [h('label', '', null, 'النظام'), this.seg([['ffa', 'الكل ضد الكل'], ['teams', 'فريقين'], ['coop', 'أنا ضدهم كلهم']] as [TeamMode, string][], o.mode, (v) => { o.mode = v; re(); })] : null,
      h('label', '', null, 'السرعة'), this.seg([[1, 'عادية'], [1.5, 'سريعة']], o.speed, (v) => { o.speed = v; re(); }),
      h('label', '', null, 'قومك'), this.factions(profile.faction, (f) => { profile.faction = f; keep(); re(); })),
      h('button', 'go', { onclick: () => { this.g.sfx.play('flag'); this.g.solo(1 + Math.floor(Math.random() * 2 ** 30), this.seats(o.foes, o.lvl, o.mode), undefined, o.speed); } }, 'ابدأ المعركة')));
  }
  private seats(foes: number, lvl: 1 | 2 | 3, mode: TeamMode, rnd = Math.random): Seat[] {
    const s: Seat[] = [{ name: profile.name || 'أنت', team: 0, faction: profile.faction, ai: 0, color: 0 }], names = [...BOT_NAMES].sort(() => rnd() - 0.5);
    for (let i = 0; i < foes; i++) s.push({ name: names[i]!, team: 0, faction: freshPeople(s.map((q) => q.faction), rnd()), ai: lvl, color: (i + 1) % COLORS.length });
    const t = teamsFor(mode, s); s.forEach((q, i) => { q.team = t[i]!; }); return s;
  }
  private daily() {
    const d = today(); let k = 7; for (const c of d) k = (k * 31 + c.charCodeAt(0)) % 1000003; const rnd = () => { k = (k * 16807 + 11) % 2147483647; return k / 2147483647; }; for (let i = 0; i < 5; i++) rnd();
    const kinds: [number, 1 | 2 | 3, TeamMode, string][] = [[1, 3, 'ffa', 'مبارزة ضد خصم صعب'], [2, 2, 'ffa', 'ثلاث رايات، وراية وحدة تبقى'], [3, 1, 'coop', 'ثلاثة ضدك، بس سهلين'], [3, 2, 'teams', 'اثنين ضد اثنين'], [2, 2, 'coop', 'اثنين اتفقوا عليك']], q = kinds[Math.floor(rnd() * kinds.length)]!, seed = 1 + Math.floor(rnd() * 2 ** 30), f = FACTION_IDS[Math.floor(rnd() * 6)]!;
    this.page('form', h('div', 'panel parch', null, h('header', '', null, this.back(() => this.title()), h('h2', '', null, 'تحدي اليوم')), h('div', 'scroll', null, h('p', 'lead', null, q[3]), h('p', '', null, `قومك اليوم: ${FACTION_TX[f][0]}. ${FACTION_TX[f][1]}`), h('p', 'dim', null, 'كل اللاعبين عندهم نفس الخريطة اليوم. الفوز ينطيك 100 نقطة زيادة')),
      h('button', 'go', { onclick: () => { this.g.sfx.play('flag'); const s = this.seats(q[0], q[1], q[2], rnd); s[0]!.faction = f; this.g.solo(seed, s, d, 1); } }, 'اقبل التحدي')));
  }

  // ------------------------------------------------------------------ friends
  /** `now`: straight in, without waiting for a tap */
  friends(code = '', err = '', now = false) {
    const inp = h('input', 'code', { value: code, maxlength: 5, placeholder: 'ABCDE', autocapitalize: 'characters', autocomplete: 'off', dir: 'ltr', enterkeyhint: 'go' }), msg = h('p', 'err', null, err);
    const run = async (c?: string) => { const b = this.root.querySelectorAll<HTMLButtonElement>('button'); b.forEach((q) => { q.disabled = true; }); setText(msg, 'جاي نتصل...'); msg.className = 'dim'; const r = await this.g.online(c); if (typeof r === 'string') { b.forEach((q) => { q.disabled = false; }); msg.className = 'err'; setText(msg, r); this.g.sfx.play('no'); } else this.room(r); };
    this.page('form', h('div', 'panel parch small', null, h('header', '', null, this.back(() => this.title()), h('h2', '', null, code ? 'أصدقاءك ينتظروك' : 'العب ويا أصدقاءك')), h('div', 'scroll', null, h('label', '', null, 'اسمك'), this.name(), msg,
      code ? null : h('button', 'go in', { onclick: () => { this.g.sfx.play('tap'); void run(); } }, 'سوّي غرفة جديدة'), h('label', '', null, code ? 'رمز الغرفة' : 'أو ادخل برمز غرفة'), h('div', 'row', null, inp, h('button', 'go in', { onclick: () => { this.g.sfx.play('tap'); if (inp.value.trim().length === 5) void run(inp.value.trim()); else setText(msg, 'الرمز 5 حروف'); } }, 'ادخل')))));
    if (now) void run(code);
  }
  room(n: Net, note = '') { this.net = n; this.note = note; n.onLobby = (l) => { if (this.net === n && !l.started) this.lobby(l); }; if (n.lobby && !n.lobby.started) this.lobby(n.lobby); }
  /** what the room's screen says about the line to the server */
  link(s: string) { const e = this.root.querySelector('.line'); if (e) { setText(e, s || this.note); e.classList.toggle('hide', !s && !this.note); } }
  private lobby(l: Lobby) {
    const n = this.net!, boss = l.you === l.host, me = l.seats[l.you], url = `${location.origin}${location.pathname}?r=${l.code}`, y = this.root.querySelector('.scroll')?.scrollTop ?? 0, first = this.last !== 'lobby';
    if ((document.activeElement as HTMLElement | null)?.classList.contains('name') && !first) { this.seatsList(l, boss); return; }
    this.last = 'lobby';
    const share = async () => { this.g.sfx.play('tap'); try { if (navigator.share && isTouch) { await navigator.share({ title: 'رايات', text: 'تعال نلعب رايات', url }); return; } await navigator.clipboard.writeText(url); setText(cp, 'انسخ الرابط ✓'); setTimeout(() => setText(cp, 'دز الرابط'), 1600); } catch { const i = this.root.querySelector<HTMLInputElement>('.url'); i?.select(); } };
    const cp = h('button', 'go in', { onclick: () => void share() }, 'دز الرابط'), teams = new Set(l.seats.map((s) => s.team)).size, wait = l.seats.filter((s, i) => !s.ai && !s.ready && i !== l.host).length;
    this.page('form', h('div', 'panel parch', null, h('header', '', null, this.back(() => { this.g.leaveRoom(); this.title(); }), h('h2', '', null, 'غرفة ', h('span', 'ltr', null, l.code)), h('span', 'count', null, `${l.seats.length}/8`)), h('p', `err line ${this.note ? '' : 'hide'}`, null, this.note), h('div', 'scroll', null,
      h('div', 'row share', null, h('input', 'url', { readonly: true, dir: 'ltr', value: url, onclick: (e: Event) => (e.target as HTMLInputElement).select() }), cp),
      h('div', 'seats', { id: 'seats' }),
      boss ? h('div', 'row bots', null, h('button', '', { disabled: l.seats.length >= 8, onclick: this.tap(() => n.tell({ m: 'bot', op: 'add' })) }, '+ لاعب آلي')) : null,
      h('label', '', null, 'النظام'), boss ? this.seg(Object.entries(MODE) as [TeamMode, string][], l.mode, (v) => n.tell({ m: 'mode', mode: v })) : h('p', '', null, MODE[l.mode]),
      boss ? [h('label', '', null, 'السرعة'), this.seg([[1, 'عادية'], [1.5, 'سريعة']], l.speed, (v) => n.tell({ m: 'speed', speed: v }))] : null,
      me ? [h('label', '', null, 'اسمك'), this.name((s) => n.tell({ m: 'me', name: s })), h('label', '', null, 'لونك'), h('div', 'colors', null, COLORS.map((c, i) => h('button', i === me.color ? 'on' : l.seats.some((s) => s.color === i) ? 'off' : '', { 'aria-label': `لون ${i + 1}`, style: { '--c': c }, onclick: this.tap(() => n.tell({ m: 'me', color: i })) }))), h('label', '', null, 'قومك'), this.factions(me.faction, (f) => { profile.faction = f; keep(); n.tell({ m: 'me', faction: f }); })] : null),
      !me ? h('p', 'dim', null, 'الغرفة ممتلئة، تكدر تتفرج') : boss ? h('button', 'go', { disabled: l.seats.length < 2 || teams < 2, onclick: () => { this.g.sfx.play('flag'); n.tell({ m: 'start' }); } }, l.seats.length < 2 ? 'انتظر أصدقاءك أو ضيف آلي' : teams < 2 ? 'لازم فريقين على الأقل' : wait ? `ابدأ (${wait} بعدهم مو جاهزين)` : 'ابدأ المعركة') : h('button', `go ${me.ready ? 'soft' : ''}`, { onclick: this.tap(() => n.tell({ m: 'me', ready: !me.ready })) }, me.ready ? 'جاهز ✓ ننتظر صاحب الغرفة' : 'أنا جاهز')));
    this.seatsList(l, boss); this.root.querySelector('.scroll')!.scrollTop = y;
  }
  private seatsList(l: Lobby, boss: boolean) {
    const n = this.net!, box = document.getElementById('seats'); if (!box) return; const team = l.mode !== 'ffa' || new Set(l.seats.map((s) => s.team)).size !== l.seats.length;
    box.replaceChildren(...l.seats.map((s, i) => { const mine = i === l.you, can = mine || (boss && s.ai > 0); return h('div', `seat ${s.on || s.ai ? '' : 'away'}`, null, h('span', 'dot', { style: { '--c': COLORS[s.color]! } }), h('b', '', null, s.name, i === l.host ? h('small', '', null, ' صاحب الغرفة') : null), h('small', '', null, FACTION_TX[s.faction][0]),
      h('button', 'tm', { disabled: !can || !team, onclick: this.tap(() => (mine ? n.tell({ m: 'me', team: (s.team + 1) % Math.max(2, l.seats.length) }) : n.tell({ m: 'bot', op: 'team', i }))) }, `فريق ${s.team + 1}`),
      s.ai ? h('button', 'lv', { disabled: !boss, onclick: this.tap(() => n.tell({ m: 'bot', op: 'lvl', i })) }, LEVEL[s.ai]!) : h('span', `rd ${s.ready || i === l.host ? 'yes' : ''}`, null, i === l.host || s.ready ? '✓' : '…'),
      boss && !mine ? h('button', 'x', { 'aria-label': 'إخراج', onclick: this.tap(() => (s.ai ? n.tell({ m: 'bot', op: 'del', i }) : n.tell({ m: 'kick', i }))) }, '✕') : null); }));
  }

  // ------------------------------------------------------------------ deeds, help, settings
  private deeds() { const r = rank(profile.xp); this.page('form', h('div', 'panel parch', null, h('header', '', null, this.back(() => this.title()), h('h2', '', null, r.name)), h('div', 'scroll', null, h('label', '', null, 'اسمك'), this.name(), h('div', 'nums', null, ([['معارك', profile.games], ['انتصارات', profile.wins], ['أعداء', profile.kills], ['نقاط', profile.xp]] as const).map(([a, b]) => h('span', '', null, h('b', '', null, b), a))), r.to > r.from ? h('p', 'dim', null, `باقي ${r.to - profile.xp} نقطة للرتبة الجاية`) : null, h('div', 'deeds', null, Object.entries(DEEDS).map(([k, [a, b]]) => h('div', profile.done.includes(k) ? 'on' : '', null, img(icon(profile.done.includes(k) ? 'i/crown' : 'i/scroll')), h('span', '', null, h('b', '', null, a), h('small', '', null, b)))))))); }
  help(back: () => void) {
    const li = (ic: string, a: string, b: string) => h('div', 'li', null, img(icon(ic, 0)), h('span', '', null, h('b', '', null, a), b));
    this.modal('شلون ألعب؟', [li('b/hall', 'شلون تفوز', 'اهدم ديوان كل خصومك وأبنيتهم، أو سيطر على كل المنارات 5 دقايق.'), li('i/food', 'الموارد', isTouch ? 'اضغط على صورة المورد فوك، وكل ضغطة تدز عامل يجمعه.' : 'اختار العمال وكليك يمين على الشجر أو التوت أو الذهب.'), li('i/hammer', 'البناء', 'زر «بناء»، وبعدين المكان. البيت يزيد السكان، والمخزن يسرّع الجمع. السور تسحبه سحب.'),
      li('i/crown', 'العصور', 'ابنِ مبنيين من عصرك وبعدين طوّره من الديوان. كل عصر ينطيك مرسوم تختاره.'), li('u/spear', 'منو يغلب منو', 'الرمّاح يكسر الخيل، والخيل تصيد الرماة، والرماة يتعبون المشاة، والسيّاف يغلب الرمّاح. الأسوار يهدمها الكبش والمنجنيق.'),
      li('b/market', 'السوق', 'بيع الزايد بالذهب واشترِ الناقص. كلما بعت من شي ينزل سعره، ويرجع ويا الوقت.'), li('b/castle', 'جندي قومك', 'كل قوم عنده جندي ما موجود عند غيره، تدرّبه بالقلعة من العصر الثالث.'),
      li('b/beacon', 'المنارات', 'كل منارة تسيطر عليها تنطيك ذهب طول المعركة.'), li('u/bearer', 'حامل الراية', 'خلّيه ويا جيشك: يقوّي اللي حواليه. لا تخسره.'),
      isTouch ? li('i/eye', 'اللمس', 'إصبع يحرّك الخريطة، إصبعين تكبير. ضغطة طويلة وسحب تختار مجموعة. ضغطتين على جندي تختار كل نوعه.') : li('i/eye', 'الماوس والكيبورد', 'يسار اختيار وسحب مجموعة، يمين أمر، العجلة تكبير. Ctrl+رقم يحفظ مجموعة. نقطة: عامل فاضي، فاصلة: الجيش، H: الديوان.')], back);
  }
  settings(back: () => void, extra: Node[] = []) {
    const v = this.g.sfx.vol, sl = (n: string, k: 'sfx' | 'music') => h('label', 'slide', null, n, h('input', '', { type: 'range', min: 0, max: 1, step: 0.05, value: v[k], oninput: (e: Event) => { v[k] = +(e.target as HTMLInputElement).value; if (k === 'music') v.on = v.music > 0; this.g.sfx.apply(); if (k === 'music') dispatchEvent(new Event('rayat-music')); }, onchange: () => this.g.sfx.play('ok') }));
    this.modal('الإعدادات', [sl('المؤثرات', 'sfx'), sl('الموسيقى', 'music'), noteButton('go soft', this.g.sfx, true), ...extra], back);
  }
  modal(t: string, body: Node[], back: () => void) { document.querySelector('.modal.sys')?.remove(); const close = () => { m.remove(); back(); }, m = h('div', 'modal sys', null, h('div', 'panel parch', null, h('header', '', null, this.back(close), h('h2', '', null, t)), h('div', 'scroll', null, body))); document.body.append(m); return m; }

  // ------------------------------------------------------------------ result
  result(sim: Sim, me: number, o: Outcome | null, again: () => void, home: () => void, watch?: () => void, running = false) {
    const p = sim.players[me], won = o?.won ?? false, r0 = rank(o?.before ?? 0), r1 = rank(profile.xp), cv = h('canvas', '', { width: 720, height: 240 }), W = sim.over >= 0 ? sim.players.filter((q) => q.team === sim.over).map((q) => q.name).join(' و') : '';
    this.page(`result ${won ? 'won' : 'lost'}`, h('div', 'panel parch', null, h('div', 'scroll', null, h('h1', '', null, !p ? 'خلصت المعركة' : won ? 'النصر إلك!' : 'سقطت رايتك'), h('p', 'dim', null, `${W ? `الفائز: ${W}. ` : ''}المدة ${clock(sim.tick)}`),
      o ? h('div', 'xp', null, h('b', '', null, `+${o.xp} نقطة`), h('div', 'bar', null, h('u', '', { style: { width: '0%' } })), h('small', '', null, r1.i > r0.i ? `رتبة جديدة: ${r1.name}` : `${r1.name}${r1.to > r1.from ? `، باقي ${r1.to - profile.xp}` : ''}`), h('p', 'parts', null, o.parts.map(([a, b]) => h('span', '', null, `${a} +${b}`)))) : null,
      o?.fresh.length ? h('div', 'deeds', null, o.fresh.map((k) => h('div', 'on', null, img(icon('i/crown')), h('span', '', null, h('b', '', null, DEEDS[k]![0]), h('small', '', null, DEEDS[k]![1]))))) : null,
      h('label', '', null, 'قوة كل مملكة طول المعركة'), cv, h('table', '', null, h('tr', '', null, ['', 'موارد', 'أعداء', 'خسائر', 'هدم'].map((s) => h('th', '', null, s))), [...sim.players].sort((a, b) => Number(b.team === sim.over) - Number(a.team === sim.over) || b.score.gathered - a.score.gathered).map((q) => h('tr', q.id === me ? 'me' : '', null, h('td', '', null, h('span', 'dot', { style: { '--c': COLORS[q.color]! } }), q.name), [Math.round(q.score.gathered), q.score.kills, q.score.lost, q.score.razed].map((v) => h('td', '', null, v)))))),
      h('div', 'row end', null, h('button', 'go', { onclick: this.tap(again) }, this.net ? (running ? 'تفرّج على الباقين' : 'ارجع للغرفة') : won ? 'معركة ثانية' : 'خذ ثأرك'), watch ? h('button', 'go soft', { onclick: this.tap(watch) }, 'تفرّج') : null, h('button', 'go soft', { onclick: this.tap(home) }, 'القائمة'))));
    const g = cv.getContext('2d')!, n = Math.max(2, ...sim.players.map((q) => q.curve.length)), top = Math.max(1, ...sim.players.flatMap((q) => q.curve)); g.lineJoin = 'round';
    g.strokeStyle = 'rgba(70,42,18,.25)'; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(0, i * 60); g.lineTo(720, i * 60); g.stroke(); }
    for (const q of sim.players) for (const [c, w] of [['#2a1a0e', 7], [COLORS[q.color]!, 4]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); q.curve.forEach((v, i) => { const x = 6 + (708 * i) / (n - 1), yy = 232 - (222 * v) / top; if (i) g.lineTo(x, yy); else g.moveTo(x, yy); }); g.stroke(); }
    if (o) setTimeout(() => { const u = this.root.querySelector<HTMLElement>('.bar u'); if (u) u.style.width = `${r1.to > r1.from ? (100 * (profile.xp - r1.from)) / (r1.to - r1.from) : 100}%`; }, 60);
  }
}
