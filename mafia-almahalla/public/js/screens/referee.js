// The referee's papers: every name with its character, the order of the night with the lines to read, and who fell.
import { html, useEffect } from '../../vendor/preact.js';
import { CALL, TASK } from '../lines.js';
import { act } from '../net.js';
import { GANGS, ROLES, team } from '../shared/roles.js';
import { bend, count, num, walk } from '../shared/say.js';
import { S, nth, save, seat, set } from '../store.js';
import { Btn, Glyph, IBtn, Icon, Mug, Name, Player, RoleTag, Scene, Sheet, cls, useSoon } from '../ui.js';
import { Arms, Mute } from './arms.js';
import { Headline, Timer } from './day.js';

const players = () => S.v.seats.filter(s => s.id !== S.v.ref);
const blind = () => { save('blind', !S.blind); set({ blind: !S.blind }); };
const Eye = () => html`<${IBtn} is=${S.blind ? 'shut' : 'eye'} label=${S.blind ? 'بيّن الأدوار' : 'غطّي الأدوار'} on=${blind} />`;
const More = () => html`<${IBtn} is="more" label="القائمة" on=${() => set({ sheet: { is: 'menu' } })} />`;

/** Everybody with the character; a press opens what can be done with somebody. */
function Roster({ note }) {
  const all = players(), sort = [...all.filter(s => !s.dead), ...all.filter(s => s.dead)];
  return html`<ul class="roster">${sort.map(s => html`<li key=${s.id}><button type="button" class=${cls('row-man', s.dead && 'gone')} onClick=${() => set({ sheet: { is: 'man', id: s.id } })}>
    <${Player} s=${s} /><span><b><${Name}>${s.name}<//></b>${s.card ? (S.blind ? html`<small>الدور مغطى</small>` : html`<${RoleTag} card=${s.card} />`) : html`<small>بلا ورقة</small>`}</span>${note?.(s)}</button></li>`)}</ul>`;
}

/* ---------- the cards are out ---------- */

export function RefCards() {
  const { v } = S, seen = players().filter(s => v.desk.seen.includes(s.id)), left = players().length - seen.length;
  return html`<main class="page ref">
    <header class="top"><h1>إنت الحكم</h1><${Eye} /><${More} /></header>
    <p class="hint">${left ? `خليهم يشوفون ورقهم وحدهم. باقي ${count(left, 'واحد', 'اثنين', 'ناس', 'واحد')} ما شاف.` : 'كلهم شافوا ورقهم. نزّل الليل من تريد.'}</p>
    <${Roster} note=${s => html`<i class=${cls('looked', v.desk.seen.includes(s.id) && 'yes')} title=${v.desk.seen.includes(s.id) ? 'شاف ورقته' : 'بعده ما شاف'}><${Icon} is=${v.desk.seen.includes(s.id) ? 'eye' : 'shut'} /></i>`} />
    <footer class="dock"><${Btn} big on=${() => act('night')}><${Icon} is="moon" />نزّل الليل<//></footer>
  </main>`;
}

/* ---------- the night, step by step ---------- */

const NAMES = { doctor: 'الطبيب', mafia: 'المافيا', detective: 'المحقق', dawn: 'الصبح' };
const call = step => CALL[step.id] ?? CALL[step.kind];

/** Everybody who can still be pointed at. `chosen`: the ids of those who are. */
function Pick({ step, chosen, press }) {
  const list = players().filter(s => s.card && !s.dead), shot = !step || step.kind === 'mafia';
  return html`<div class="grid picks">${list.map(s => {
    const ban = step?.ban[s.id], on = chosen.includes(s.id);
    return html`<button type="button" class=${cls('pickme', on && 'on', step?.kind)} key=${s.id} disabled=${!!ban} aria-pressed=${on} onClick=${() => press(s.id, on)}>
      <${Mug} face=${s.face} dead=${on && shot ? 'night' : null} dim=${!!ban}>${!S.blind && html`<i class=${cls('corner', team(s.card.role))}><${Glyph} role=${s.card.role} /></i>`}<//><${Name}>${s.name}<//>${ban && html`<small>${ban === 'self' ? 'هو نفسه' : 'البارحة'}</small>`}</button>`;
  })}</div>`;
}

function Dawn({ night, sure }) {
  const { steps, picks } = night, hit = steps.filter(s => s.kind === 'mafia' && s.pick), saved = picks.doctor;
  const [dead, mark] = useSoon(night.dead, ids => act('fall', { ids }));
  return html`<section class="say"><small>اقراها بصوت عالي</small><p class="big">${CALL.dawn}</p></section>
    ${!sure ? html`<p class="hint">دا نعدّهم…</p>` : html`<ul class="facts">
      ${hit.map(s => html`<li key=${s.id}><${Glyph} role="mafia" /><span>${s.gang ? GANGS[s.gang] : 'المافيا'} ${picks[s.id] ? html`ضربت <${Name}>${seat(picks[s.id])?.name}<//>` : 'ما اختارت أحد'}</span></li>`)}
      ${saved && html`<li><${Glyph} role="doctor" /><span>الطبيب حمى <${Name}>${seat(saved)?.name}<//></span></li>`}
    </ul>
    <h2>${dead.length ? `${count(dead.length, 'ميت واحد', 'ميتين اثنين', 'ميتين', 'ميت')} الليلة` : 'محد مات الليلة'}</h2>
    <p class="hint">إذا أكو غلط، دوس على الوجه وصلّحه.</p>
    <${Pick} chosen=${dead} press=${(id, on) => mark(on ? dead.filter(x => x !== id) : [...dead, id])} />`}`;
}

/** What the referee shows the detective. The empty box keeps its place, so the faces below do not move under the thumb. */
const ANSWER = { none: ['؟', 'الجواب يطلع هنا'], mafia: ['مافيا', 'نزّل إبهامك، بلا صوت'], town: ['مو مافيا', 'ارفع إبهامك، بلا صوت'] };

/** `told`: the server knows the pick, so its answer is about this one and not the one before. */
function Step({ step, night, first, pick, choose, told }) {
  const { v } = S, line = call(step), is = !pick || !told ? 'none' : night.says[step.id] ? 'mafia' : 'town';
  return html`<section class="say">
      <small>اقراها بصوت عالي</small>
      ${first && html`<p>${walk(CALL.open, nth(v), v.code)}</p>`}
      <p class="big">${line.wake}</p>
      <p>${step.meet ? CALL.meet : line.ask}</p>
    </section>
    <div class="awake">${step.who.map(id => seat(id)).filter(Boolean).map(s => html`<span key=${s.id}><${Mug} face=${s.face} /><${Name}>${s.name}<//></span>`)}</div>
    ${step.decoy ? html`<p class="hint ghost"><${Icon} is="skull" />${TASK.decoy}</p>` : step.meet ? html`<p class="hint">${TASK.meet}</p>` : html`
      <h2>${TASK[step.kind]}</h2>
      ${step.kind === 'detective' && html`<div class=${cls('answer', is)} role="status"><b>${ANSWER[is][0]}</b><span>${ANSWER[is][1]}</span></div>`}
      <${Pick} step=${step} chosen=${[pick]} press=${(id, on) => choose(on ? null : id)} />`}
    <p class="then"><small>وبعدها</small>${line.sleep}</p>`;
}

export function RefNight() {
  const { night } = S.v.desk, [at, go, sure] = useSoon(night.i, i => act('step', { i })), i = Math.min(at, night.steps.length - 1);
  return html`<${Station} key=${i} i=${i} go=${go} sure=${sure} />`;
}

/** One stop on the way through the night. `sure`: the server knows that we are here. */
function Station({ i, go, sure }) {
  const { v } = S, { night } = v.desk, { steps } = night, step = steps[i], dawn = step.kind === 'dawn';
  const [pick, choose, told] = useSoon(night.picks[step.id] ?? null, id => act('pick', { step: step.id, id })), none = step.pick && !pick;
  useEffect(() => scrollTo(0, 0), []);
  return html`<main class="page ref script">
    <header class="top"><h1>ليلة ${num(v.n)}</h1><${Eye} /><${IBtn} is="people" label="كل الأدوار" on=${() => set({ sheet: { is: 'all' } })} /><${More} /></header>
    <ol class="stations">${steps.map((s, k) => html`<li key=${s.id}><button type="button" class=${cls(k === i && 'now', k < i && 'past')} aria-current=${k === i ? 'step' : null} onClick=${() => go(k)}>${s.kind === 'dawn' ? html`<${Icon} is="sun" />` : html`<${Glyph} role=${s.kind} />`}<span>${s.gang ? GANGS[s.gang].replace('عصابة ', '') : NAMES[s.kind]}</span></button></li>`)}</ol>
    ${dawn ? html`<${Dawn} night=${night} sure=${sure} />` : html`<${Step} step=${step} night=${night} first=${i === 0} pick=${pick} choose=${choose} told=${told} />`}
    <footer class="dock two"><${Btn} kind="plain" on=${() => (i ? go(i - 1) : act('back'))}>${i ? 'رجوع' : 'ألغي الليل'}<//>
      ${dawn ? html`<${Btn} on=${() => act('day')}><${Icon} is="sun" />طلّع الصبح<//>` : html`<${Btn} kind=${none ? 'plain' : 'main'} on=${() => go(i + 1)}>${none ? 'التالي، بلا اختيار' : 'التالي'}<//>`}</footer>
  </main>`;
}

/* ---------- the day ---------- */

const MINUTES = [2, 3, 5];

export function RefDay() {
  const { v } = S, { timer } = v, { hint } = v.desk, t = (d, more) => act('timer', { do: d, ...more });
  return html`<main class="page ref day">
    <header class="top"><h1>نهار ${num(v.n)}</h1><${Eye} /><${More} /></header>
    <${Headline} />
    <section class="talk">
      ${timer ? html`<${Timer} /><div class="acts">${timer.left > 0 && html`<${Btn} kind="plain" on=${() => t(timer.run ? 'pause' : 'go')}><${Icon} is=${timer.run ? 'pause' : 'play'} />${timer.run ? 'وگف' : 'كمّل'}<//>`}<${Btn} kind="plain" data-quick on=${() => t('more')}>زيد ${num(30)} ثانية<//><${Btn} kind="plain" on=${() => t('stop')}><${Icon} is="stop" />سدّه<//></div>`
        : html`<h2>وقت الحچي</h2><div class="acts">${MINUTES.map(m => html`<${Btn} kind="plain" key=${m} on=${() => t('start', { ms: m * 60_000 })}>${count(m, 'دقيقة', 'دقيقتين', 'دقايق', 'دقيقة')}<//>`)}</div>`}
    </section>
    ${hint && html`<button type="button" class=${cls('verdict-hint', hint === 'town' ? 'town' : 'mafia')} onClick=${() => set({ sheet: { is: 'win' } })}><${Icon} is="warn" /><span>${hint === 'town' ? 'ما بقى مافيا. المحلة فازت.' : hint === 'mafia' ? 'المافيا صارت گد الباقين.' : `${GANGS[hint]} صارت گد الباقين.`}</span><b>خلّصها</b></button>`}
    <p class="hint">دوس على اللي انطرد لو مات.</p>
    <${Roster} note=${s => s.dead && html`<small class="fate">${{ night: 'مات بالليل', vote: 'انطرد', day: 'مات' }[s.dead]}</small>`} />
    <footer class="dock two"><${Btn} kind="plain" on=${() => set({ sheet: { is: 'win' } })}>خلصت اللعبة<//><${Btn} on=${() => act('night')}><${Icon} is="moon" />نزّل الليل<//></footer>
  </main>`;
}

/* ---------- pages that slide up here ---------- */

const close = () => set({ sheet: null });

/** One player: what happened to him, and his card. */
export function ManSheet({ id, change }) {
  const s = seat(id), { phase, set: cfg } = S.v, day = phase === 'day';
  if (!s) return null;
  const mark = how => { act('dead', { id, how }); close(); };
  if (change || !s.card) return html`<${CardSheet} s=${s} />`;
  return html`<${Sheet} title=${s.name}><div class="person"><${Player} s=${s} /><div class="acts">
    ${!S.blind && html`<${RoleTag} card=${s.card} />`}
    ${day && !s.dead && html`<${Btn} on=${() => mark('vote')}>${bend('انطرد[|ت] بالتصويت', s.g)}<//><${Btn} kind="plain" on=${() => mark('day')}><${Icon} is="skull" />${bend('مات[|ت]', s.g)}<//>`}
    ${day && s.dead && html`<${Btn} on=${() => { act('alive', { id }); close(); }}>${bend('رجّع[ه|ها] عايش[|ة]', s.g)}<//>`}
    <${Btn} kind="plain" on=${() => set({ sheet: { is: 'man', id, change: true } })}><${Icon} is="file" />${bend('بدّل ورقت[ه|ها]', s.g)}<//>
  </div></div>${day && html`<${Arms} at=${id} />`}${day && !s.dead && html`<p class="hint">${bend(cfg.rules.reveal ? 'ورقت[ه|ها] تنكشف للكل.' : 'ورقت[ه|ها] تبقى سر.', s.g)}</p>`}<//>`;
}

/** The referee swaps the card in somebody's hand. */
function CardSheet({ s }) {
  const { deck } = S.v, now = s.card, give = (role, gang) => { act('card', { id: s.id, role, gang }); close(); };
  const all = Object.keys(ROLES).flatMap(r => (deck.gangs > 1 && ROLES[r].team === 'mafia' ? [[r, 1], [r, 2]] : [[r, 0]]));
  return html`<${Sheet} title=${`ورقة ${s.name}`}><p class="hint">${bend('محد يعرف غيرك. [هو|هي] [يعرف|تعرف] من [يشوف|تشوف] ورقت[ه|ها].', s.g)}</p>
    <ul class="list">${all.map(([r, g]) => { const on = now?.role === r && now.gang === g; return html`<li key=${`${r}${g}`}><button type="button" class=${cls('who', 'give', on && 'on')} disabled=${on} onClick=${() => give(r, g)}><i class="face"><${Scene} role=${r} way="small" /></i><span><b class=${ROLES[r].team}>${ROLES[r].name}</b><small>${g ? GANGS[g] : ROLES[r].team === 'mafia' ? 'من المافيا' : 'من أهل المحلة'}</small></span>${on && html`<${Icon} is="check" />`}</button></li>`; })}</ul><//>`;
}

export const AllSheet = () => html`<${Sheet} title="كل الأدوار"><${Roster} note=${s => s.dead && html`<small class="fate">ميت</small>`} /><//>`;

export function WinSheet() {
  const { deck, desk } = S.v, sides = deck.gangs > 1 ? ['town', 1, 2] : ['town', 'mafia'];
  return html`<${Sheet} title="منو فاز؟"><p class="hint">كل الورق ينكشف للكل.</p><div class="acts tall">${sides.map(w => html`<${Btn} big kind=${desk.hint === w ? 'main' : 'plain'} key=${w} on=${() => { act('over', { win: w }); close(); }}>${w === 'town' ? 'أهل المحلة' : w === 'mafia' ? 'المافيا' : GANGS[w]}<//>`)}</div><//>`;
}
