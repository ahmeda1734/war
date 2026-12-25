// The day of the players: the paper on the door, the time left to shout, who is still standing, and the card in the pocket.
import { html, useEffect, useRef, useState } from '../../vendor/preact.js';
import { buzz, calm, shake, stage } from '../fx.js';
import { FALL, OVER, PAPER } from '../lines.js';
import { act } from '../net.js';
import { GANGS, team, title } from '../shared/roles.js';
import { bend, count, num, walk } from '../shared/say.js';
import { S, isHost, isRef, myself, nth, seat, set } from '../store.js';
import { Btn, Glyph, IBtn, Icon, Mug, Name, Player, RoleTag, Scene, clock, cls, useLeft } from '../ui.js';
import { Arms, Mute, hurl } from './arms.js';
import { Flip, Hold } from './card.js';
import { Forge } from './fake.js';

/* ---------- the paper ---------- */

/** What the paper says this morning; the same on every phone. */
export function news() {
  const { v } = S, dead = v.news.filter(x => x.how === 'night').map(x => seat(x.id)).filter(Boolean);
  const it = walk(PAPER[dead.length > 1 ? 'many' : dead.length ? 'one' : 'none'], nth(v), v.code), g = dead[0]?.g;
  // names stand in <bdi>, so a Latin one does not turn the line around
  const put = s => bend(s, g).split(/(\{\w+\})/).map(x => (x === '{who}' ? html`<${Name}>${dead[0].name}<//>` : x === '{names}' ? dead.map((s2, i) => html`${i ? ' و' : ''}<${Name}>${s2.name}<//>`) : x));
  return { dead, head: put(it.head), sub: put(it.sub), ad: walk(PAPER.ads, v.n + v.games, v.code) };
}

export function Paper() {
  const { v } = S, { dead, head, sub, ad } = news(), box = useRef(), close = () => set({ show: null });
  useEffect(() => {
    const t = setTimeout(() => { stage('paper'); shake(box.current, 0.7); buzz(dead.length ? [40, 60, 90] : 30); }, calm.matches ? 0 : 420);
    return () => clearTimeout(t);
  }, []);
  return html`<div class="show" ref=${box} role="dialog" aria-label="جريدة الصبح"><article class="gazette">
    <header><h1>جريدة المحلة</h1><p><span>العدد ${num(v.n)}</span><span>السعر: استكان چاي</span></p></header>
    <h2>${head}</h2>
    ${dead.length ? html`<div class="photos">${dead.map(s => html`<figure key=${s.id}><${Mug} face=${s.face} who=${s.id} dead="night" />${s.card && html`<figcaption class=${team(s.card.role)}><${Glyph} role=${s.card.role} />${bend('چان[|ت]', s.g)} ${title(s.card.role, s.card.gang)}</figcaption>`}</figure>`)}</div>`
      : html`<div class="photos all">${v.seats.filter(s => s.id !== v.ref && !s.dead && !s.out).slice(0, 5).map(s => html`<figure key=${s.id}><${Mug} face=${s.face} who=${s.id} mood="smug" /></figure>`)}</div>`}
    <p class="sub">${sub}</p>
    <footer><p><b>تنبيه</b>${PAPER.look}</p><p><b>إعلان</b>${ad}</p></footer>
  </article><${Btn} big on=${close}>${isRef() ? 'قريتها عليهم' : 'نبدي العركة'}<//></div>`;
}

/* ---------- somebody is thrown out ---------- */

export function Fall({ id, how }) {
  const s = seat(id), [beat, go] = useState(calm.matches ? 3 : 0), box = useRef();
  useEffect(() => {
    if (calm.matches) return;
    const hit = (p, b) => { shake(box.current, p); buzz(b); };
    const t = [[350, () => { go(1); hit(1, [60, 30, 60]); stage('gavel'); }], [1500, () => { go(2); stage('drum', { ms: 1800 }); }], [3300, () => { go(3); hit(0.8, 80); if (s?.card) stage(team(s.card.role) === 'mafia' ? 'good' : 'bad'); }]].map(([ms, f]) => setTimeout(f, ms));
    return () => t.forEach(clearTimeout);
  }, []);
  if (!s) return null;
  const say = (a, i = 0) => bend(walk(a, nth(S.v) + i, id), s.g), { card } = s;
  return html`<div class="show fall" ref=${box} role="dialog" aria-label=${s.name} onClick=${() => beat > 2 && set({ show: null })}>
    <div class=${cls('mugshot', beat > 2 && card && 'aside')}><${Mug} face=${s.face} who=${s.id} mood=${beat > 0 ? 'ouch' : 'calm'} marks=${s.marks} />${beat > 0 && html`<b class="bigstamp">${bend(FALL[how] ?? FALL.day, s.g)}</b>`}</div>
    <h2><${Name}>${s.name}<//></h2>
    ${beat < 2 ? html`<p class="wait"> </p>` : !card ? html`<p class="wait">${beat > 2 ? say(FALL.secret) : bend(FALL.wait, s.g)}</p>` : beat < 3 ? html`<p class="wait">${bend(FALL.wait, s.g)}</p>`
      : html`<div class=${cls('verdict', team(card.role))}><${Scene} role=${card.role} /><div><b>${title(card.role, card.gang)}</b><p>${say(FALL[team(card.role)] ?? FALL.town)}</p></div></div>`}
    ${beat > 2 && html`<${Btn} kind="plain" on=${() => set({ show: null })}>كمّلوا<//>`}
  </div>`;
}

/* ---------- the day ---------- */

/** The headline once more, small; a tap opens the paper. */
export const Headline = () => html`<button type="button" class="headline" onClick=${() => set({ show: { is: 'paper' } })}><${Icon} is="news" /><b>${news().head}</b></button>`;

export function Timer() {
  const { timer } = S.v, left = useLeft(timer), over = timer && left <= 0, was = useRef(over);
  useEffect(() => { if (over && !was.current) { buzz([200, 100, 200, 100, 400]); stage('bell'); } was.current = over; }, [over]);
  const n = timer?.run ? Math.ceil(left / 1000) : 0;
  useEffect(() => { if (n > 0 && n <= 10) stage('clock', { n }); }, [n]);
  if (!timer) return null;
  return html`<div class=${cls('timer', over ? 'over' : left < 15_500 && 'hot', !timer.run && !over && 'paused')} role="timer"><b>${over ? 'خلص الحچي' : clock(left)}</b><i style=${`--left:${left / timer.total}`} /></div>`;
}

/** A player to throw something at. */
export const Suspect = ({ s, more, style, children }) => html`<div class=${cls('suspect', !s.on && 'away', more)} style=${style}><button type="button" data-quick aria-label=${`اشمر على ${s.name}`} onClick=${() => hurl(s.id)}><${Player} s=${s} /></button><${Name}>${s.name}<//>${children}</div>`;

export function Day() {
  const { v } = S, me = myself(), all = v.seats.filter(s => s.id !== v.ref), alive = all.filter(s => !s.dead && !s.out).length;
  return html`<main class="page day">
    <header class="top"><h1>نهار ${num(v.n)}</h1><span class="alive"><${Icon} is="people" />${count(alive, 'واحد عايش', 'اثنين عايشين', 'عايشين', 'عايش')}</span><${Mute} /><${IBtn} is="more" label="القائمة" on=${() => set({ sheet: { is: 'menu' } })} /></header>
    <${Headline} />
    <${Timer} />
    <section class=${cls('grid suspects', all.length < 7 && 'few')}>${all.map(s => html`<${Suspect} s=${s} key=${s.id}>${s.dead ? html`<${RoleTag} card=${s.card} short />` : s.out && html`<small>ينتظر</small>`}<//>`)}</section>
    ${v.card && html`<${Forge} />`}
    ${me?.dead && html`<p class="hint ghost"><${Icon} is="skull" />${bend('إنت ميت[|ة]. اسكت[|ي]، بس الشمر مسموح.', me.g)}</p>`}
    ${!v.card && html`<p class="hint">وصلت متأخر. تفرّج واشمر، والجاية إلك.</p>`}
    <footer class="dock pocket">${v.card && html`<${Hold} label="ورقتك" is="card">${(shown, thumb) => html`<div class=${cls('raise', thumb && 'up')} aria-hidden=${!shown}><${Flip} shown=${shown} thumb=${thumb} /></div>`}<//>`}<${Arms} /></footer>
  </main>`;
}

/* ---------- the end ---------- */

export function Over() {
  const { v } = S, end = OVER[v.win] ?? OVER.town, side = v.win === 'town' ? 'town' : 'mafia', box = useRef();
  const all = v.seats.filter(s => s.card), won = s => (v.win === 'town' ? team(s.card.role) === 'town' : team(s.card.role) === 'mafia' && (v.win === 'mafia' || s.card.gang === v.win));
  const list = [...all.filter(won), ...all.filter(s => !won(s))], mine = isHost() || isRef();
  useEffect(() => { const t = setTimeout(() => { stage(side === 'town' ? 'winTown' : 'winMafia'); shake(box.current, 1); buzz([80, 40, 160]); }, calm.matches ? 0 : 480); return () => clearTimeout(t); }, []);
  return html`<main class=${cls('page', 'finish', side)}>
    <header class="top"><h1>القضية انسدّت</h1><${Mute} /><${IBtn} is="more" label="القائمة" on=${() => set({ sheet: { is: 'menu' } })} /></header>
    <section class="poster" ref=${box}><${Scene} role=${side === 'town' ? 'citizen' : 'mafia'} /><div><h2>${end.head}</h2><p>${end.sub}</p></div></section>
    <section class=${cls('grid suspects', list.length < 7 && 'few')}>${list.map((s, i) => html`<${Suspect} s=${s} key=${s.id} more=${cls('turned', won(s) && 'won')} style=${`--i:${i}`}><${RoleTag} card=${s.card} short />${s.card.gang > 0 && html`<small>${GANGS[s.card.gang].replace('عصابة ', '')}</small>`}<//>`)}</section>
    <footer class="dock"><${Arms} />${mine ? html`<${Btn} big on=${() => act('again')}>لعبة ثانية<//>` : html`<p class="state wait"><i class="dots" />الحكم دا يخلط الورق</p>`}</footer>
  </main>`;
}
