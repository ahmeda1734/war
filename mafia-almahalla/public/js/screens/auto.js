// A game without a referee: what a phone asks its own player at night, the vote, and the counting (server/auto.js leads).
import { html, useEffect, useState } from '../../vendor/preact.js';
import { calm, stage } from '../fx.js';
import { ASK, AUTO, TALLY } from '../lines.js';
import { act } from '../net.js';
import { title } from '../shared/roles.js';
import { bend, fill, num, walk } from '../shared/say.js';
import { S, myself, nth, seat, set } from '../store.js';
import { Btn, Done, IBtn, Icon, Mug, Name, clock, cls, useLeft, useSoon } from '../ui.js';
import { Mute } from './arms.js';
import { falling } from './day.js';
import { Job } from './job.js';

/** What is left of this stage, small. The last seconds are heard. */
function Left() {
  const { timer } = S.v, left = useLeft(timer), n = Math.ceil(left / 1000);
  useEffect(() => { if (n > 0 && n <= 5) stage('clock', { n }); }, [n]);
  return timer && html`<b class=${cls('chrono', n <= 10 && 'hot')} role="timer">${clock(left)}</b>`;
}
const Top = ({ children }) => html`<header class="top"><h1>${children}</h1><${Left} /><${Mute} /><${IBtn} is="more" label="القائمة" on=${() => set({ sheet: { is: 'menu' } })} /></header>`;
const Waiting = () => html`<p class="state wait"><i class="dots" />${S.v.auto.k ? html`خلصوا <${Done} />` : 'ننتظر الباقين'}</p>`;

/* ---------- the night ---------- */

const BAN = { twice: 'البارحة', kin: 'ربعك' };

/** One question. A choice is sent at once, so a family sees what the others have in mind; the button only says that it stays. */
function Ask({ task, last, next }) {
  const { v } = S, { g } = myself(), { kind, count, ban, kin = {}, yes, why } = task, [q, tip] = ASK[kind];
  const [pick, choose] = useSoon(task.pick, ids => act('choose', { step: task.id, ids })), half = count > 1 && kind !== 'mafia' && pick.length === 1;
  const press = id => choose(pick.includes(id) ? pick.filter(x => x !== id) : [...pick, id].slice(-count));
  const list = v.seats.filter(s => !s.dead && !s.out && (s.id !== v.me || !ban[s.id]));
  const by = id => Object.entries(kin).filter(([, ids]) => ids.includes(id)).map(([k]) => seat(k)).filter(Boolean);
  return html`<section class="say"><small>${kind === 'guess' ? 'سؤال للكل' : title(v.card.role, v.card.gang)}</small><p class="big">${bend(count > 1 && kind === 'mafia' ? 'ثار ابن الزعيم: اختاروا اثنين.' : q, g)}</p><p>${bend(tip, g)}</p></section>
    ${why && html`<p class="hint ghost">${AUTO[why]}</p>`}
    ${yes ? html`<div class="yesno" role="radiogroup" aria-label=${bend(q, g)}>${[['إي', ['yes']], ['لا', []]].map(([word, ids]) => html`<button type="button" role="radio" key=${word} aria-checked=${pick.length === ids.length} data-quick onClick=${() => choose(ids)}>${word}</button>`)}</div>`
      : html`<div class=${cls('grid', 'picks', list.length < 7 && 'few')}>${list.map(s => {
        const no = ban[s.id], on = pick.includes(s.id);
        return html`<button type="button" class=${cls('pickme', kind, on && 'on')} key=${s.id} disabled=${!!no} aria-pressed=${on} data-quick onClick=${() => press(s.id)}><${Mug} face=${s.face} dim=${!!no}><i class="by">${by(s.id).map(k => html`<${Mug} face=${k.face} key=${k.id} />`)}</i><//><${Name}>${s.id === v.me ? 'إنت' : s.name}<//>${no && html`<small>${BAN[no]}</small>`}</button>`;
      })}</div>`}
    <footer class="dock"><${Btn} big kind=${pick.length || yes ? 'main' : 'plain'} off=${half} on=${next}>${half ? 'باقي واحد' : `${last ? 'تم' : 'التالي'}${pick.length || yes ? '' : '، بلا اختيار'}`}<//></footer>`;
}

/** Everybody gets the same dark page, whether he has something to do or not. */
export function AutoNight() {
  const { v } = S, a = v.auto, { g, dead } = myself(), tasks = a.tasks ?? [], [i, go] = useState(0), [done, finish] = useSoon(a.done, yes => (yes ? act('ready') : null)), [open, reopen] = useState(false);
  const wait = !tasks.length || (done && !open), task = tasks[Math.min(i, tasks.length - 1)], line = a => bend(walk(a, nth(v), v.code), g);
  const next = () => { scrollTo(0, 0); if (i < tasks.length - 1) return go(i + 1); reopen(false); finish(true); };
  return html`<main class="page ref script auto">
    <${Top}>ليلة ${num(v.n)}<//>
    <p class="hint mic"><${Icon} is="mute" />${walk(AUTO.dusk, nth(v), v.code)}</p>
    ${wait ? html`<section class="say"><p class="big">${line(dead ? AUTO.dead : v.card ? AUTO.done : AUTO.late)}</p>${tasks.some(t => ['detective', 'spy', 'inspector'].includes(t.kind)) && html`<p>${AUTO.later}</p>`}</section>
        ${tasks.length > 0 && html`<div class="awake">${tasks.flatMap(t => t.pick).map(seat).filter(Boolean).map(s => html`<span key=${s.id}><${Mug} face=${s.face} /><${Name}>${s.name}<//></span>`)}</div>`}
        <${Waiting} />
        ${tasks.length > 0 && html`<footer class="dock"><${Btn} kind="plain" on=${() => { go(0); reopen(true); }}>${bend('غيّرت رأيي', g)}<//></footer>`}`
      : html`<${Ask} key=${task.id} task=${task} last=${i >= tasks.length - 1} next=${next} />`}
  </main>`;
}

/* ---------- the vote ---------- */

export function Vote() {
  const { v } = S, a = v.auto, me = myself(), may = a.vote, [round] = a.round, [head, sub] = round > 1 ? AUTO.again : AUTO.vote;
  const [draft, choose] = useState(may?.only === 'none' ? null : undefined), [mine, send] = useSoon(may?.mine, id => act('vote', { id })), [again, change] = useState(false);
  const sent = mine !== undefined && !again, now = sent ? mine : draft, who = now && seat(now);
  const list = v.seats.filter(s => !s.dead && !s.out && !s.gone && s.id !== v.me);
  return html`<main class="page ballot">
    <${Top}>التصويت<//>
    <section class="say"><p class="big">${head}</p><p>${sub}</p></section>
    ${!may ? html`<p class="hint ghost">${bend(!v.card ? AUTO.late[0] : me.dead ? AUTO.ghost : AUTO.gone, me.g)}</p>` : may.only && html`<p class="hint ghost">${bend(AUTO.only[may.only], me.g)}</p>`}
    <div class=${cls('grid', 'picks', list.length < 7 && 'few')}>${list.map(s => html`<button type="button" class=${cls('pickme', 'hot', now === s.id && 'on')} key=${s.id} disabled=${!may || sent || may.only === 'none'} aria-pressed=${now === s.id} data-quick onClick=${() => choose(s.id)}><${Mug} face=${s.face} marks=${s.marks} /><${Name}>${s.name}<//></button>`)}</div>
    <div class="mine"><${Job} /></div>
    <footer class="dock">${!may ? html`<${Waiting} />` : sent ? html`<p class="state">${who ? html`صوتك على <${Name}>${who.name}<//>.` : 'صوتك: محد.'} صوّتوا <${Done} /></p><${Btn} kind="plain" on=${() => { change(true); choose(mine); }}>غيّر صوتي<//>`
      : html`${may.only !== 'some' && html`<button type="button" class=${cls('nobody', now === null && 'on')} aria-pressed=${now === null} data-quick onClick=${() => choose(null)}>محد ينطرد اليوم</button>`}<${Btn} big kind="hot" off=${now === undefined} on=${() => { change(false); send(now); }}>${now === undefined ? bend('اختار[|ي]', me.g) : who ? html`صوتي على <${Name}>${who.name}<//>` : 'صوتي: محد'}<//>`}</footer>
  </main>`;
}

/* ---------- the counting ---------- */

const STEP = 260; // from one hand to the next
export function Count() {
  const { v } = S, a = v.auto, t = a.tally, me = myself(), [round, of] = a.round, all = Object.keys(t.votes), last = calm.matches || t.why === 'boom' ? 0 : 500 + all.length * STEP;
  const [told, tell] = useState(false), [done, press] = useSoon(a.done, () => act('ready'));
  const rows = Object.entries(t.n).sort((x, y) => y[1] - x[1]).map(([id, n]) => ({ s: seat(id), n, by: all.filter(k => t.votes[k] === id) })).filter(x => x.s);
  if (t.none) rows.push({ n: t.none, by: all.filter(k => !t.votes[k]) });
  let k = 0; // the hands go up one after the other, the row with the most of them last
  const at = new Map([...rows].reverse().flatMap(row => row.by).map(id => [id, k++]));
  useEffect(() => {
    const scene = t.fell.length ? falling(t.fell) : t.why === 'prince' ? { is: 'fall', id: t.for, how: 'prince' } : null;
    const ticks = calm.matches ? [] : all.map((_, i) => setTimeout(() => stage('tap'), 300 + i * STEP));
    const end = setTimeout(() => { tell(true); if (!scene) stage('gavel'); }, last), show = scene && setTimeout(() => set({ show: scene, sheet: null }), last + (t.why === 'boom' ? 0 : 1300));
    return () => { ticks.forEach(clearTimeout); clearTimeout(end); clearTimeout(show); };
  }, []);
  const names = Object.fromEntries(['out', 'for', 'by'].map(key => [key, seat(t[key])]).filter(([, s]) => s));
  return html`<main class="page ballot count">
    <${Top}>${t.why === 'boom' ? 'انفجار' : 'العد'}<//>
    ${rows.length > 0 && html`<ul class="tally">${rows.map(({ s, n, by }) => html`<li key=${s?.id ?? 'none'} class=${cls(told && s && s.id === (t.for ?? t.out) && 'out')}>${s ? html`<${Mug} face=${s.face} marks=${s.marks} />` : html`<i class="nil"><${Icon} is="x" /></i>`}<span><b>${s ? html`<${Name}>${s.name}<//>` : 'محد'}</b><span class="hands">${by.map(seat).filter(Boolean).map(x => html`<i key=${x.id} style=${`--i:${at.get(x.id)}`} title=${x.name}><${Mug} face=${x.face} /></i>`)}</span></span><b class="sum" style=${`--i:${Math.max(0, ...by.map(id => at.get(id)))}`}>${num(n)}</b></li>`)}</ul>`}
    <p class=${cls('verdict-line', told && 'told')} role="status">${told && fill(walk(TALLY[t.why], nth(v), v.code), names)}</p>
    <footer class="dock">${told && (me.dead || !v.card || done ? html`<${Waiting} />` : html`<${Btn} big on=${() => press(true)}>${round < of ? 'للطردة الثانية' : 'كمّلوا'}<//>`)}</footer>
  </main>`;
}
