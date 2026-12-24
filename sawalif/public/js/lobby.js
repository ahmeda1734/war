// The room before a round: the code, the street, and the host's switches.
import { CHOICES, LIMITS } from '../shared/beats.js';
import { count, num } from '../shared/say.js';
import { act, inviteUrl } from './net.js';
import { play } from './sfx.js';
import { COLORS, S, isHost, meId, set, toast, who, you } from './store.js';
import { aim } from './throw.js';
import { TopBar } from './top.js';
import { Btn, Icon, IconBtn, Mug, Seg, Toggle, html, useState } from './ui.js';

const change = patch => act('settings', { set: patch });
export const secs = s => (s < 60 ? `${num(s)} ثانية` : s === 60 ? 'دقيقة' : 'دقيقتين');

export async function share() {
  const url = inviteUrl(), text = `تعال العب «سوالف الچذابين» ويانا! رمز الغرفة ${num(S.room.code)}`;
  if (navigator.share) {
    try { await navigator.share({ text, url }); } catch { /* closed the share sheet */ }
  } else copyLink();
}
export async function copyLink() {
  try { await navigator.clipboard.writeText(inviteUrl()); toast(you('انتسخ الرابط. دز[ّه|يه] للربع.')); } catch { toast(inviteUrl(), 6000); }
}
export const Crown = () => html`<svg class="crown" viewBox="22 -26 76 44" aria-hidden="true"><path d="M34 14 28-14 45-2 60-20 75-2 92-14 86 14Q60 6 34 14Z" fill="#FFC93C" stroke="#8A6112" stroke-width="4" stroke-linejoin="round" /></svg>`;

/** Somebody in the lobby. Tapping others opens the slippers, tapping yourself the wardrobe. */
function Head({ id, sel, onClick }) {
  const p = who(id), me = id === meId();
  const tap = onClick ?? (me ? () => { play('tap'); set({ sheet: 'me' }); } : () => aim(id));
  return html`<button type="button" class=${`folk ${me ? 'me' : ''} ${sel ? 'sel' : ''}`} aria-label=${me ? you('غيّر[|ي] وجه[ك|چ] واسم[ك|چ]') : p.name} onClick=${tap}>
    <span class="fc"><${Mug} id=${id} />${id === S.room.host && html`<${Crown} />`}${me && !onClick && html`<i class="pen"><${Icon} n="edit" /></i>`}</span><span class="nm"><bdi>${p.name}</bdi></span></button>`;
}

const HEADS = ['ننتظر الربع', 'واحد وحده ما يصير', 'تكفي للتجربة', 'هسه صارت محلة', 'حلو، كملوا', 'لمّة حلوة', 'المحلة كاملة', 'صارت بيوت من اثنين', 'المحلة تفور', 'منو بعد؟', 'زحمة!', 'واحد بعد ونسد', 'المحلة متروسة'];

/** More than six people: two to a house. The host taps two of them and they change places. */
function Houses() {
  const r = S.room, host = isHost(), [one, pick] = useState(null);
  const tap = id => { play('tap'); if (!one) pick(id); else { if (one !== id) act('places', { a: one, b: id }); pick(null); } };
  return html`<div class="houses">${r.houses.map((h, i) => html`<div key=${i} class="home-of" style=${`--c:${COLORS[i]}`}>${h.map(id => html`<${Head} key=${id} id=${id} sel=${one === id} onClick=${host ? () => tap(id) : undefined} />`)}</div>`)}</div>
    ${host && html`<div class="mix"><span>${you(one ? 'هسه دوس[|ي] على اللي يبدّل وياه.' : 'دوس[|ي] على اثنين حتى يبدّلون البيوت.')}</span><${Btn} c="plain" onClick=${() => { pick(null); return act('mix'); }}><${Icon} n="dice" /> بالقرعة<//></div>`}`;
}

function HostSettings() {
  const s = S.room.set, n = S.room.people.length;
  return html`<section class="box"><h2>شلون نلعب؟</h2>
      <${Seg} label="وقت الدور" value=${s.turn} items=${CHOICES.turn.map(x => [x, secs(x)])} onPick=${turn => change({ turn })} />
      <${Seg} label="وقت «چذّاب!»" value=${s.doubt} items=${CHOICES.doubt.map(x => [x, `${num(x)} ${x < 11 ? 'ثواني' : 'ثانية'}`])} onPick=${doubt => change({ doubt })} />
      <${Toggle} on=${s.salfa} onClick=${salfa => change({ salfa })} hint="تدّعي شخصية؟ لازم تحچي سالفة بيها كلمة غريبة.">السالفة<//>
      ${s.salfa && html`<${Btn} c="plain" onClick=${() => set({ sheet: 'words' })}><${Icon} n="plus" /> ${you('كلمات من عند[ك|چ]')}${S.room.extra ? ` (${num(S.room.extra)})` : ''}<//>`}
    </section>
    <section class="box"><h2>تريدوها أصعب؟</h2>
      <${Toggle} on=${s.swap} onClick=${swap => change({ swap })} hint="كل طرة تجي شخصيات غير: أبو المولدة، المضارب، أبو الواسطة، الخطّابة.">الشخصيات تتبدل<//>
      <${Toggle} on=${s.sides} onClick=${sides => change({ sides })} hint=${`أهل فوگ ضد أهل جوه، وصندوق للمحلة.${n < LIMITS.sides ? ` يحتاج ${num(LIMITS.sides)} بيوت.` : ''}`}>طرفين<//>
    </section>`;
}
function GuestSettings() {
  const s = S.room.set;
  return html`<section class="box quiet"><h2>شنو راح نلعب</h2><p class="sub">وقت الدور ${secs(s.turn)}، و«چذّاب!» ${num(s.doubt)} ${s.doubt < 11 ? 'ثواني' : 'ثانية'}.
    ${s.salfa ? ' ويه كل ادعاء سالفة بيها كلمة غريبة.' : ''}${s.swap ? ' الشخصيات تتبدل كل طرة.' : ''}${s.sides ? ' وطرفين: أهل فوگ ضد أهل جوه.' : ''}</p></section>`;
}

export function Lobby() {
  const r = S.room, n = r.people.length, on = r.people.filter(p => p.on).length, many = n > LIMITS.houses;
  return html`<main class="screen lobby">
    <${TopBar}><b class="where">الغرفة</b><//>
    <div class="scroll">
      <div class="way-in"><div class="tiles code" role="img" aria-label=${`رمز الغرفة ${num(r.code)}`} dir="ltr">${[...r.code].map((d, i) => html`<i key=${i}>${num(d)}</i>`)}</div>
      <div class="share-row"><${Btn} c="teal" onClick=${share}><${Icon} n="share" /> دز الرابط للربع<//>
        <${IconBtn} n="copy" label="انسخ الرابط" cls="solid" onClick=${copyLink} /><${IconBtn} n="qr" label="باركود" cls="solid" onClick=${() => set({ sheet: 'qr' })} /></div></div>
      <div class="gathering"><div class="crowd-head"><b>${count(n, 'جار واحد', 'جارين', 'جيران', 'جار')}</b><span>${HEADS[n]}</span>${isHost() && html`<button type="button" class="undo" onClick=${() => { play('tap'); document.querySelector('.lobby .box')?.scrollIntoView({ behavior: 'smooth' }); }}>الإعدادات</button>`}</div>
      ${many ? html`<${Houses} />` : html`<div class="crowd" style=${`--k:${n < 4 ? 3 : n === 4 ? 4 : 3}`}>${r.people.map(p => html`<${Head} key=${p.id} id=${p.id} />`)}</div>`}
      ${n > 1 && !many && html`<p class="tip">${you('دوس[|ي] على وجه أي واحد واشمر[|ي] عليه نعال.')}</p>`}
      ${isHost() ? html`<${HostSettings} />` : html`<${GuestSettings} />`}</div>
    </div>
    <div class="dock">${isHost()
      ? html`<${Btn} c="yellow" cls="big" sound="start" disabled=${on < 2} onClick=${() => act('start')}>${on < 2 ? 'ننتظر واحد بعد…' : on === 2 ? 'يلا نجرّب' : 'يلا نبدي'}<//>`
      : html`<p class="waiting">ننتظر <bdi>${who(r.host).name}</bdi> ${who(r.host).g === 'f' ? 'تبدي' : 'يبدي'}…</p>`}</div>
  </main>`;
}
