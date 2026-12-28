// The referee's papers: every name with its character, the order of the night with the lines to read, and who fell.
import { html, useEffect, useRef } from '../../vendor/preact.js';
import { ANSWER, CALL, DAWN, DID, FATE, FROM, HINT, PAPER, REMIND, STEP, TASK } from '../lines.js';
import { act } from '../net.js';
import { GANGS, ROLES, mob, team } from '../shared/roles.js';
import { bend, count, num, walk } from '../shared/say.js';
import { S, nth, save, seat, set } from '../store.js';
import { Btn, Cast, Done, Glyph, IBtn, Icon, Mug, Name, Player, RoleTag, Scene, Sheet, cls, name, named, useSoon } from '../ui.js';
import { Arms } from './arms.js';
import { By, those } from './ask.js';
import { Headline, Timer, Today } from './day.js';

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

const call = step => CALL[step.id] ?? CALL[step.kind];
const BAN = { self: 'هو نفسه', twice: 'البارحة' };

/** Everybody who can still be pointed at. `chosen`: the ids of those who are. `said`: whom they have pressed on their own phones. note(id): a word on the picture. */
function Pick({ step, chosen, press, said, note }) {
  const list = players().filter(s => s.card && !s.dead), shot = !step || ['mafia', 'killer', 'poison', 'sniper'].includes(step.kind);
  return html`<div class="grid picks">${list.map(s => {
    const ban = step?.ban[s.id], on = chosen.includes(s.id), word = ban ? BAN[ban] : on && note?.(s.id);
    return html`<button type="button" class=${cls('pickme', on && 'on', step?.kind)} key=${s.id} disabled=${!!ban} aria-pressed=${on} onClick=${() => press(s.id, on)}>
      <${Mug} face=${s.face} dead=${on && shot ? 'night' : null} dim=${!!ban}>${!S.blind && html`<i class=${cls('corner', team(s.card.role))}><${Glyph} role=${s.card.role} /></i>`}<${By} ids=${those(said, s.id)} /><//><${Name}>${s.name}<//>${word && html`<small>${word}</small>`}</button>`;
  })}</div>`;
}

/** Names one after the other, with «و» before the last ones. */
const names = ids => ids.map(seat).filter(Boolean).map((s, i) => html`${i ? ' و' : ''}${name(s)}`);

function Dawn({ night, sure }) {
  const { steps, picks, by, turned, doomed, cut } = night, did = steps.filter(s => DID[s.kind] && picks[s.id]?.length), about = (line, id) => named(bend(DAWN[line], seat(id)?.g), { who: name(seat(id)) });
  const [dead, mark] = useSoon(night.dead, ids => act('fall', { ids }));
  return html`<section class="say"><small>اقراها بصوت عالي</small><p class="big">${CALL.dawn}</p></section>
    ${!sure ? html`<p class="hint">دا نعدّهم…</p>` : html`<ul class="facts">
      ${cut ? html`<li><${Glyph} role="power" /><span>${DAWN.cut}</span></li>`
        : did.map(s => html`<li key=${s.id}><${Glyph} role=${s.kind} /><span>${s.kind === 'mafia' ? `${s.gang ? GANGS[s.gang] : 'المافيا'} ` : ''}${DID[s.kind]} ${names(picks[s.id])}</span></li>`)}
      ${turned.map(id => html`<li key=${id}><${Glyph} role="cursed" /><span>${about('turned', id)}</span></li>`)}
      ${doomed.map(id => html`<li key=${id}><${Glyph} role="tough" /><span>${about('doomed', id)}</span></li>`)}
    </ul>
    <h2>${dead.length ? `${count(dead.length, 'ميت واحد', 'ميتين اثنين', 'ميتين', 'ميت')} الليلة` : 'محد مات الليلة'}</h2>
    <p class="hint">إذا أكو غلط، دوس على الوجه وصلّحه.</p>
    <${Pick} chosen=${dead} note=${id => DAWN.by[by[id]]} press=${(id, on) => mark(on ? dead.filter(x => x !== id) : [...dead, id])} />`}`;
}

/** The answer for whoever asks. The empty box keeps its place, so the faces below do not move under the thumb. */
function Answer({ kind, says }) {
  const [word, how] = says ? ANSWER[kind][says.yes ? 0 : 1] : ANSWER.none;
  return html`<div class=${cls('answer', kind === 'inspector' && 'tall', !says ? 'none' : how.startsWith('نزّل') ? 'mafia' : 'town')} role="status"><b>${word}</b><span>${how}${says?.near?.length > 0 && html`<small>ويا ${names(says.near)}</small>`}</span></div>`;
}

/** Have those of them who hold a phone all finished there? null when it is only pretend players. */
const through = (who, ready) => { const real = who.filter(id => !seat(id)?.bot); return real.length ? real.every(id => ready.includes(id)) : null; };

/** What the phones have to do with this step. There is always one line, or the faces below would move under the thumb. */
function source({ id, who, asks, yes }, { said, ready }, pick) {
  const over = through(who, ready), own = Object.values(said[id] ?? {}).some(ids => ids.some(x => pick.includes(x)));
  const how = pick.length ? (asks ? 'asks' : own ? 'phone' : 'ref') : over === null ? 'bot' : over ? (yes ? 'no' : 'none') : 'wait';
  return bend((who.length > 1 ? FROM.all[how] : null) ?? FROM[how], seat(who[0])?.g);
}

/** `told`: the server knows the pick, so its answer is about this one and not the one before. */
function Step({ step, night, first, pick, choose, told }) {
  const { v } = S, line = call(step), idle = step.decoy || (step.meet && 'meet') || (step.sick && 'sick');
  return html`<section class="say">
      <small>اقراها بصوت عالي</small>
      ${first && html`<p>${walk(CALL.open, nth(v), v.code)}</p>`}
      <p class="big">${line.wake}</p>
      <p>${step.meet ? CALL.meet : line.ask}</p>
    </section>
    ${step.who.length > 0 && html`<div class="awake">${step.who.map(seat).filter(Boolean).map(s => html`<span key=${s.id}><${Mug} face=${s.face} /><${Name}>${s.name}<//>${night.said[step.id]?.[s.id]?.length > 0 && html`<${Icon} is="check" />`}</span>`)}</div>`}
    ${idle ? html`<p class="hint ghost">${step.decoy && html`<${Icon} is=${step.decoy === 'dead' ? 'skull' : 'check'} />`}${TASK[idle]}</p>`
      : step.yes ? html`<h2>${TASK[step.kind]}</h2><p class="hint">${source(step, night, pick)}</p><div class="yesno" role="radiogroup" aria-label=${TASK[step.kind]}>${[['إي', ['yes']], ['لا', []]].map(([word, ids]) => html`<button type="button" role="radio" key=${word} aria-checked=${pick.length === ids.length} onClick=${() => choose(ids)}>${word}</button>`)}</div>`
        : html`<h2>${step.kind === 'mafia' && step.count > 1 ? TASK.two : TASK[step.kind]}</h2><p class="hint">${source(step, night, pick)}</p>
          ${step.asks && html`<${Answer} kind=${step.kind} says=${pick.length && told ? night.says[step.id] : null} />`}
          <${Pick} step=${step} chosen=${pick} said=${night.said[step.id]} press=${(id, on) => choose(on ? pick.filter(x => x !== id) : [...pick, id].slice(-step.count))} />`}
    <p class="then"><small>وبعدها</small>${line.sleep}</p>`;
}

export function RefNight() {
  const { night } = S.v.desk, [at, go, sure] = useSoon(night.i, i => act('step', { i })), i = Math.min(at, night.steps.length - 1);
  return html`<${Way} steps=${night.steps} i=${i} go=${go}><${Station} key=${i} i=${i} go=${go} sure=${sure} /><//>`;
}

/** The whole night in a row of signs. It goes along with the referee when there are more than fit. */
function Way({ steps, i, go, children }) {
  const { v } = S, row = useRef(), { picks, ready } = v.desk.night, settled = s => picks[s.id]?.length >= (s.first ? s.count : 1) || (s.pick && through(s.who, ready));
  useEffect(() => {
    const box = row.current, now = box.children[i].getBoundingClientRect(), all = box.getBoundingClientRect();
    box.scrollBy({ left: now.left + now.width / 2 - all.left - all.width / 2, behavior: 'instant' });
  }, [i, steps.length]);
  return html`<main class="page ref script">
    <header class="top"><h1>ليلة ${num(v.n)}</h1><${Eye} /><${IBtn} is="people" label="كل الأدوار" on=${() => set({ sheet: { is: 'all' } })} /><${More} /></header>
    <ol class="stations" data-lint="row" ref=${row}>${steps.map((s, k) => html`<li key=${s.id}><button type="button" class=${cls(k === i && 'now', k < i && 'past', settled(s) && 'set')} aria-current=${k === i ? 'step' : null} onClick=${() => go(k)}>${s.kind === 'dawn' ? html`<${Icon} is="sun" />` : html`<${Glyph} role=${s.kind} />`}<span>${s.gang ? GANGS[s.gang].replace('عصابة ', '') : STEP[s.kind]}</span></button></li>`)}</ol>
    ${children}
  </main>`;
}

/** One stop on the way through the night. `sure`: the server knows that we are here. */
function Station({ i, go, sure }) {
  const { night } = S.v.desk, step = night.steps[i], dawn = step.kind === 'dawn';
  const [pick, choose, told] = useSoon(night.picks[step.id] ?? [], ids => act('pick', { step: step.id, ids })), none = step.pick && !pick.length, half = step.first && step.count > 1 && pick.length === 1;
  useEffect(() => scrollTo(0, 0), []);
  return html`${dawn ? html`<${Dawn} night=${night} sure=${sure} />` : html`<${Step} step=${step} night=${night} first=${i === 0} pick=${pick} choose=${choose} told=${told} />`}
    <footer class="dock two"><${Phones} night=${night} go=${dawn ? null : go} /><${Btn} kind="plain" on=${() => (i ? go(i - 1) : act('back'))}>${i ? 'رجوع' : 'ألغي الليل'}<//>
      ${dawn ? html`<${Btn} on=${() => act('day')}><${Icon} is="sun" />طلّع الصبح<//>` : html`<${Btn} kind=${none ? 'plain' : 'main'} off=${half} on=${() => go(i + 1)}>${half ? 'باقي واحد' : none ? 'التالي، بلا اختيار' : 'التالي'}<//>`}</footer>`;
}

/** How many have finished on their own phones, and when all have, the short way to the morning. */
function Phones({ night: { ready, steps }, go }) {
  const all = players().filter(s => s.card && !s.dead && !s.bot), k = all.filter(s => ready.includes(s.id)).length, [count, over, none] = FROM.done;
  if (!all.length) return null;
  return k === all.length && go ? html`<button type="button" class="state" onClick=${() => go(steps.length - 1)}><${Icon} is="check" /><u>${over}</u></button>` : html`<p class="state">${k ? html`${count} <${Done} k=${k} of=${all.length} />` : none}</p>`;
}

/* ---------- the day ---------- */

const MINUTES = [2, 3, 5];

export function RefDay() {
  const { v } = S, { timer } = v, { hint } = v.desk, t = (d, more) => act('timer', { do: d, ...more });
  const notes = S.blind ? [] : v.seats.filter(s => s.card && REMIND[s.card.role] && !s.dead === (s.card.role !== 'ghost')).map(s => html`<li key=${s.id}><${Glyph} role=${s.card.role} /><span>${named(bend(REMIND[s.card.role], s.g), { who: name(s) })}</span></li>`);
  return html`<main class="page ref day">
    <header class="top"><h1>نهار ${num(v.n)}</h1><${Eye} /><${More} /></header>
    <${Headline} />
    <section class="talk">
      ${timer ? html`<${Timer} /><div class="acts">${timer.left > 0 && html`<${Btn} kind="plain" on=${() => t(timer.run ? 'pause' : 'go')}><${Icon} is=${timer.run ? 'pause' : 'play'} />${timer.run ? 'وگف' : 'كمّل'}<//>`}<${Btn} kind="plain" data-quick on=${() => t('more')}>زيد ${num(30)} ثانية<//><${Btn} kind="plain" on=${() => t('stop')}><${Icon} is="stop" />سدّه<//></div>`
        : html`<h2>وقت الحچي</h2><div class="acts">${MINUTES.map(m => html`<${Btn} kind="plain" key=${m} on=${() => t('start', { ms: m * 60_000 })}>${count(m, 'دقيقة', 'دقيقتين', 'دقايق', 'دقيقة')}<//>`)}</div>`}
    </section>
    ${hint && html`<button type="button" class=${cls('verdict-hint', { town: 'town', killer: 'solo', traitor: 'solo', none: 'solo' }[hint] ?? 'mafia')} onClick=${() => set({ sheet: { is: 'win' } })}><${Icon} is="warn" /><span>${HINT[hint] ?? `${GANGS[hint]} صارت گد الباقين.`}</span><b>خلّصها</b></button>`}
    ${v.paper.two && html`<p class="hint ghost">${PAPER.two}</p>`}
    ${notes.length > 0 && html`<ul class="facts remind" aria-label="لا تنسى">${notes}</ul>`}
    <p class="hint">دوس على اللي انطرد لو مات.</p>
    <${Roster} note=${s => (s.dead ? html`<small class="fate">${FATE[s.dead]}</small>` : html`<${Today} s=${s} />`)} />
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
  const row = r => (deck.gangs > 1 && (mob(r) || ROLES[r].knows === 'mafia') ? [1, 2] : [0]).map(g => {
    const on = now?.role === r && now.gang === g;
    return html`<li key=${`${r}${g}`}><button type="button" class=${cls('who', 'give', on && 'on')} disabled=${on} onClick=${() => give(r, g)}><i class="face"><${Scene} role=${r} way="small" /></i><span><b class=${ROLES[r].team}>${ROLES[r].name}</b><small>${g ? GANGS[g] : bend(ROLES[r].what, s.g)}</small></span>${on && html`<${Icon} is="check" />`}</button></li>`;
  });
  return html`<${Sheet} title=${`ورقة ${s.name}`}><p class="hint">${bend('محد يعرف غيرك. [هو|هي] [يعرف|تعرف] من [يشوف|تشوف] ورقت[ه|ها].', s.g)}</p><${Cast} deck=${deck} row=${row} /><//>`;
}

export const AllSheet = () => html`<${Sheet} title="كل الأدوار"><${Roster} note=${s => (s.dead ? html`<small class="fate">ميت</small>` : S.v.desk.night?.ready.includes(s.id) && html`<small class="fate">${bend('خلّص[|ت]', s.g)}</small>`)} /><//>`;

export function WinSheet() {
  const { deck, desk } = S.v, has = r => players().some(s => s.card?.role === r);
  const sides = [...(deck.gangs > 1 ? ['town', 1, 2] : ['town', 'mafia']), ...['killer', 'traitor'].filter(has), ...(desk.hint === 'none' ? ['none'] : [])];
  const call = { town: 'أهل المحلة', mafia: 'المافيا', none: 'محد', ...GANGS };
  return html`<${Sheet} title="منو فاز؟"><p class="hint">كل الورق ينكشف للكل.</p><div class="acts tall">${sides.map(w => html`<${Btn} big kind=${desk.hint === w ? 'main' : 'plain'} key=${w} on=${() => { act('over', { win: w }); close(); }}>${call[w] ?? ROLES[w].name}<//>`)}</div><//>`;
}
