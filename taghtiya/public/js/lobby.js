// The room before the game: the code, the crowd, and the host's switches.
import { meter } from './brand.js';
import { act, inviteUrl } from './net.js';
import { signal } from './lines.js';
import { FREQ, LIMITS, MODES, SPECIAL, count, num } from './shared.js';
import { play } from './sfx.js';
import { S, isHost, set, toast, who } from './store.js';
import { Btn, Crown, Head, Icon, IconBtn, Seg, Toggle, aim, html, raw } from './ui.js';
import { TopBar } from './top.js';

const change = patch => act('settings', { set: patch });
const minutes = s => (s ? (s === 60 ? 'دقيقة' : 'دقيقتين') : 'بلا');

export async function share() {
  const url = inviteUrl(), text = `تعال العب «خارج التغطية» ويانا! رمز الغرفة ${num(S.v.code)}`;
  if (navigator.share) {
    try { await navigator.share({ text, url }); } catch { /* closed the share sheet */ }
  } else copyLink();
}
export async function copyLink() {
  try { await navigator.clipboard.writeText(inviteUrl()); toast('انتسخ الرابط. دزه للربع.'); } catch { toast(inviteUrl(), 6000); }
}

function CatTile({ c, on, host }) {
  const flip = () => {
    play('tap');
    if (c.adult && !on && !S.adultOk) return set({ sheet: 'adult' });
    const cats = on ? S.m.set.cats.filter(x => x !== c.id) : [...S.m.set.cats, c.id];
    if (!cats.length) return toast('خلي فئة وحدة بالأقل.');
    change({ cats });
  };
  return html`<div class=${`cat-tile ${on ? 'on' : ''}`} style=${`--c:${c.color}`}>
    <button type="button" role="switch" aria-checked=${on} disabled=${!host} onClick=${flip}>
      <span class="em" aria-hidden="true">${c.emoji}</span><b>${c.name}</b><small>${count(c.n, 'كلمة وحدة', 'كلمتين', 'كلمات', 'كلمة')}</small></button>
    ${host && html`<button type="button" class="pen" aria-label=${`كلمات ${c.name}`} onClick=${() => { play('tap'); set({ sheet: `words:${c.id}` }); }}><${Icon} n="edit" /></button>`}
  </div>`;
}

function HostSettings({ m }) {
  const s = m.set, n = S.v.players.length;
  return html`
    <section class="box"><h2>شنو السوالف؟</h2>
      <div class="cats">${m.cats.map(c => html`<${CatTile} key=${c.id} c=${c} on=${s.cats.includes(c.id)} host />`)}
        <button type="button" class="cat-new" onClick=${() => { play('tap'); set({ sheet: 'newcat' }); }}><${Icon} n="plus" /><b>فئة من عندك</b></button></div>
    </section>
    <section class="box"><h2>شلون نلعب؟</h2>
      <${Seg} label="لفات الأسئلة" value=${s.laps} items=${[[1, 'لفة'], [2, 'لفتين']]} onPick=${laps => change({ laps })} />
      <${Seg} label="أسئلة حرة بعدها" value=${s.free} items=${LIMITS.free.map(x => [x, minutes(x)])} onPick=${free => change({ free })} />
      <${Seg} label="الفايز يوصل لـ" value=${s.target} items=${LIMITS.target.map(x => [x, num(x)])} onPick=${target => change({ target })} />
      <${Toggle} on=${s.hints} onClick=${hints => change({ hints })} hint="سؤالين جاهزين للي ما يدري شيسأل، واحد منهم غبي.">أسئلة مساعدة<//>
      <${Toggle} on=${s.dares} onClick=${dares => change({ dares })} hint="حكم خفيف على واحد بعد كل جولة.">أحكام<//>
    </section>
    <section class="box"><h2>المودات السرية</h2>
      <p class="sub">تطلع فجأة وبدون ما نگول. العادي شغال دائماً.</p>
      ${SPECIAL.map(k => html`<${Toggle} key=${k} on=${s.modes.includes(k)} onClick=${on => change({ modes: on ? [...s.modes, k] : s.modes.filter(x => x !== k) })}
        hint=${MODES[k].line + (n < MODES[k].min ? ` يحتاج ${num(MODES[k].min)} لاعبين.` : '')}><span class="em">${MODES[k].emoji}</span> ${MODES[k].name}<//>`)}
      ${s.modes.length > 0 && html`<${Seg} label="شكد تطلع" value=${s.freq} items=${Object.entries(FREQ).map(([k, f]) => [k, f.name])} onPick=${freq => change({ freq })} />`}
    </section>`;
}

function GuestSettings({ m }) {
  const s = m.set, on = m.cats.filter(c => s.cats.includes(c.id));
  return html`<section class="box quiet"><h2>شنو راح نلعب</h2>
    <div class="chips">${on.map(c => html`<span key=${c.id} class="chip" style=${`--c:${c.color}`}>${c.emoji} ${c.name}</span>`)}</div>
    <p class="sub">${s.laps === 1 ? 'لفة أسئلة وحدة' : 'لفتين أسئلة'}${s.free ? `، وبعدها ${minutes(s.free)} أسئلة حرة` : ''}. الفايز يوصل ${num(s.target)}.
      ${s.modes.length ? ` المودات السرية: ${FREQ[s.freq].name}.` : ' بدون مودات سرية.'}</p>
  </section>`;
}

export function Lobby() {
  const v = S.v, m = S.m, host = isHost(), n = v.players.length, on = v.players.filter(p => p.on).length;
  return html`<main class="screen lobby">
    <${TopBar}><b class="where">الغرفة</b><//>
    <div class="scroll">
      <div class="tiles code" role="img" aria-label=${`رمز الغرفة ${num(v.code)}`} dir="ltr">${[...v.code].map((d, i) => html`<i key=${i}>${num(d)}</i>`)}</div>
      <div class="share-row"><${Btn} c="teal" onClick=${share}><${Icon} n="share" /> دز الرابط للربع<//>
        <${IconBtn} n="copy" label="انسخ الرابط" cls="solid" onClick=${copyLink} /><${IconBtn} n="qr" label="باركود" cls="solid" onClick=${() => set({ sheet: 'qr' })} /></div>
      <div class="crowd-head"><span dangerouslySetInnerHTML=${raw(meter(LIMITS.players, n))} /><b>${num(n)}</b><span>${signal(n)}</span></div>
      <div class="crowd lobby-crowd">${v.players.map(p => html`<${Head} key=${p.id} id=${p.id} cls=${p.id === v.me ? 'me' : ''} label=${p.id === v.me ? 'غيّر وجهك واسمك' : p.name}
        onClick=${p.id === v.me ? () => { play('tap'); set({ sheet: 'me' }); } : () => aim(p.id)}
        badge=${html`${p.id === v.host && html`<${Crown} />`}${p.id === v.me && html`<i class="pen-badge"><${Icon} n="edit" /></i>`}`} />`)}</div>
      ${n > 1 && html`<p class="tip">دوس على وجه أي واحد وارمي عليه نعال.</p>`}
      ${m && (host ? html`<${HostSettings} m=${m} />` : html`<${GuestSettings} m=${m} />`)}
    </div>
    <div class="dock">${host
      ? html`<${Btn} c="yellow" cls="big" sound="start" disabled=${on < 2} onClick=${() => act('start')}>${on < 2 ? 'ننتظر واحد بعد…' : on === 2 ? 'يلا نجرّب' : 'يلا نبدي'}<//>`
      : html`<p class="waiting">ننتظر <bdi>${who(v.host).name}</bdi> ${who(v.host).g === 'f' ? 'تبدي' : 'يبدي'}…</p>`}</div>
  </main>`;
}
