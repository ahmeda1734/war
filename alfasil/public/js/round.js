// The talking part: look at your card, ask, argue, vote.
import { bars, meter } from './brand.js';
import { SKINS, skinOf } from './faces.js';
import { cardText, answerLine, say, votedLine, watchLine, FREE } from './lines.js';
import { act } from './net.js';
import { MODES, num } from './shared.js';
import { buzz, play } from './sfx.js';
import { G, S, Y, elapsed, isHost, marksOf, set, who } from './store.js';
import { TopBar, Where } from './top.js';
import { Btn, Crowd, Face, Fit, Head, Icon, Mug, html, raw, useEffect, useEvery, useHold, useState } from './ui.js';

/* ---------- the card ---------- */

const wordSize = box => Math.max(30, Math.min(84, box.closest('.front').clientHeight * 0.26));
/** One shape for every role: from across the room all cards look alike. */
export function CardFront() {
  const { top, big, small } = cardText(S.v.card);
  return html`<div class="front" style=${`--c:${S.v.cat.color}`}>
    <span class="tag">${S.v.cat.emoji} ${S.v.cat.name}</span>
    <div class="word"><span>${top}</span><${Fit} text=${big} max=${wordSize} two=${44} /></div>
    <p>${small}</p>
    <div class="lurk"><${Face} f=${who(S.v.me).face} mood="sus" marks=${marksOf(who(S.v.me))} /></div>
  </div>`;
}

function Card({ onSeen }) {
  const [open, setOpen] = useState(false), [drawn, setDrawn] = useState(false);
  const el = useHold(
    () => { setDrawn(true); setOpen(true); onSeen(); play('flip'); buzz(12); },
    () => { setOpen(false); play('unflip'); setTimeout(() => setDrawn(false), 260); },
  );
  const c = S.v.cat;
  return html`<div class=${`card ${open ? 'open' : ''}`} ref=${el} tabindex="0" role="button" aria-label="ورقتك. دوس وامسك حتى تشوفها">
    <div class="card-in" style=${`--c:${c.color}`}>
      <div class="back"><div class="wall" aria-hidden="true">${Array.from({ length: 15 }, (_, i) => html`<span key=${i}>${c.emoji}</span>`)}</div>
        <div class="press"><svg viewBox="0 0 64 64" aria-hidden="true"><path d="M26 60C16 54 9 43 7 37c-1-4 4-7 7-3l7 7V11a5 5 0 0 1 10 0v18a5 5 0 0 1 9 0 5 5 0 0 1 8 2 4.500 4.500 0 0 1 8 3c1 12-2 21-7 26Z" fill="#fff" stroke="#2D2A32" stroke-width="4" stroke-linejoin="round"/></svg>
          <b>دوس وامسك</b><small>وغطّيها عن اللي يمك</small></div></div>
      ${drawn ? html`<${CardFront} />` : html`<div class="front" />`}
    </div>
  </div>`;
}

export function CardScreen() {
  const v = S.v, mine = v.in.includes(v.me), ready = v.ready.includes(v.me), [seen, setSeen] = useState(false);
  const wait = v.in.filter(id => !v.ready.includes(id));
  return html`<main class="screen cards"><${TopBar}><${Where} /><//>
    ${mine ? html`<div class="mid-fill"><${Card} key=${v.no} onSeen=${() => setSeen(true)} /></div>` : html`<${Late} />`}
    <div class="dock">
      ${mine && !ready && html`<${Btn} c="teal" cls="big" sound="ready" disabled=${!seen} onClick=${() => act('ready')}>${seen ? 'جاهز!' : 'شوف ورقتك أول'}<//>`}
      ${(ready || !mine) && html`<p class="waiting">${wait.length === 1 ? html`بس <bdi>${who(wait[0]).name}</bdi> بعد${G(who(wait[0]), 'ه يقرا', 'ها تقرا')}…` : 'ننتظر الباقين يشوفون ورقهم'}</p>`}
      <${Crowd} ids=${v.in} done=${v.ready} cls="tiny" />
    </div>
  </main>`;
}

const Late = () => html`<div class="mid-fill late-in"><div class="big-bars" dangerouslySetInnerHTML=${raw(bars({ look: 'sleep', out: -1 }))} />
  <h1>الجولة ماشية</h1><p>تدخل وياهم بالجولة الجاية. بهالوقت تفرّج واضحك.</p></div>`;

/** «ورقتي»: everybody has this button, so using it gives nothing away. */
function PeekBtn() {
  const el = useHold(() => { set({ peek: true }); play('flip'); }, () => { set({ peek: false }); play('unflip'); });
  useEffect(() => () => set({ peek: false }), []);
  return html`<button type="button" class="peek-btn" ref=${el} aria-label="دوس وامسك حتى تشوف ورقتك"><${Icon} n="eye" />ورقتي</button>`;
}
export const PeekCard = () => S.peek && S.v?.card && html`<div class="peek"><${CardFront} /></div>`;

/* ---------- «علي يسأل حسين» ---------- */

const nameSize = box => Math.max(26, Math.min(92, box.closest('.half').clientHeight * 0.34));

export function Ask() {
  const v = S.v, { a, b, i, n } = v.turn, A = who(a), B = who(b);
  const asking = a === v.me, answering = b === v.me, last = i === n - 1;
  useEffect(() => {
    if (elapsed() > 1200) return;
    if (asking || answering) { play('turn'); buzz([40, 50, 40]); } else play('ask', { face: A.face, seed: v.no * 31 + i });
  }, [i]);
  const ca = skinOf(A.face);
  let cb = skinOf(B.face);
  if (ca === cb) cb = SKINS[(SKINS.indexOf(ca) + 3) % SKINS.length];
  const asleep = !A.on, waited = useEvery(5000) * 5;
  const next = () => act('next', { i });
  const steps = Math.min(n, 12), lit = Math.ceil((i + 1) / n * steps), you = html`<em>${Y('إنت', 'إنتي')}</em>`;
  return html`<main class="screen ask"><${TopBar}><span class="where"><span class="chip">${v.cat.emoji} ${v.cat.name}</span>
      <span class="steps-left" role="img" aria-label=${`سؤال ${num(i + 1)} من ${num(n)}`} dangerouslySetInnerHTML=${raw(meter(steps, lit, 'onink'))} /></span><//>
    <div class="duo" key=${i}>
      <div class="half a" style=${`--c:${ca[0]}`}>
        <${Head} id=${a} mood="sus" name=${false} cls="huge" badge=${asking && you} /><${Fit} text=${A.name} max=${nameSize} /></div>
      <div class="seam"><b>${G(A, 'يسأل', 'تسأل')}</b></div>
      <div class="half b" style=${`--c:${cb[0]}`}>
        <${Fit} text=${B.name} max=${nameSize} /><${Head} id=${b} mood="sweat" name=${false} cls="huge" badge=${answering && you} /></div>
    </div>
    <div class="dock ask-dock">
      ${asking && v.hints && html`<div class="hints" key=${v.hints[0]}><span>${Y('ما تدري شتسأل؟ هاك:', 'ما تدرين شتسألين؟ هاچ:')}<button type="button" class="again" onClick=${() => act('reroll', { i })}>غيرهن</button></span>
        <p>${v.hints[0]}</p><p class="silly">${v.hints[1]}</p></div>`}
      ${!asking && html`<p class="waiting">${answering ? answerLine(i) : asleep ? html`<bdi>${A.name}</bdi> ${G(A, 'نام بنص اللعبة.', 'نامت بنص اللعبة.')}` : watchLine(i, B)}</p>`}
      <div class="row middle"><${PeekBtnFor} />
        ${asking ? html`<${Btn} c="yellow" cls="big grow" sound="next" onClick=${next}>${last ? 'جاوب! خلصنا' : 'جاوب! التالي'}<//>`
          : asleep || (isHost() && waited >= 45) ? html`<${Btn} c="plain" cls="grow" onClick=${next}>تخطّى هالسؤال<//>` : null}
      </div>
    </div>
  </main>`;
}
const PeekBtnFor = () => (S.v.card ? html`<${PeekBtn} />` : null);

/* ---------- free questions ---------- */

export function Free() {
  const v = S.v;
  useEvery(250);
  const left = Math.max(0, Math.ceil((v.left - (elapsed() - v.t)) / 1000));
  const all = S.m?.set.free || 60, awake = Math.ceil(left / all * 5);
  useEffect(() => { if (left <= 10 && left > 0) play('tick'); }, [left]);
  useEffect(() => { if (elapsed() < 1200) play('bell'); }, []);
  const clock = `${num(Math.floor(left / 60))}:${num(String(left % 60).padStart(2, '0'))}`;
  return html`<main class="screen free"><${TopBar}><${Where} /><//>
    <div class="mid-fill">
      <h1>أسئلة حرة</h1><p class="sub">${say(FREE, `f${Math.floor(left / 14)}`)}</p>
      <div class=${`clock ${left <= 10 ? 'hot' : ''}`} dir="ltr" role="timer">${clock}</div>
      <div class="big-bars" dangerouslySetInnerHTML=${raw(drain(awake))} />
      <${Crowd} ids=${v.in} moodOf=${() => 'sus'} cls="tiny" />
    </div>
    <div class="dock"><div class="row"><${PeekBtnFor} />${isHost()
      ? html`<${Btn} c="coral" cls="big grow" onClick=${() => act('skip')}>كافي، نصوّت<//>`
      : html`<p class="waiting grow">اسألوا اللي تريدون.</p>`}</div></div>
  </main>`;
}
/** The mascots fall asleep one after another as the time runs out. */
const drain = awake => {
  const up = bars({ look: 'happy', out: -1 }), down = bars({ look: 'sleep', out: -1 });
  const parts = s => s.match(/<g class="bar[\s\S]*?<\/g>/g), A = parts(up), B = parts(down);
  return `<svg class="bars" viewBox="0 0 290 182" aria-hidden="true">${A.map((g, i) => (i < awake ? g : B[i].replace('class="bar', 'opacity=".45" class="bar'))).join('')}</svg>`;
};

/* ---------- the vote ---------- */

export function Vote() {
  const v = S.v, { no, cand, done, mine, modes, mute } = v.vote;
  const [to, setTo] = useState(null), [mode, setMode] = useState(null);
  useEffect(() => { if (elapsed() < 1200) play('bell'); }, []);
  const plays = v.in.includes(v.me), choices = cand.filter(id => id !== v.me), wait = v.in.filter(id => !done.includes(id));
  const only = no === 2 && plays && !choices.length;
  if (!plays || mine || only) {
    return html`<main class="screen"><${TopBar}><${Where} /><//>
      <div class="mid-fill voted">${mine
        ? html`<div class="ballot-done"><${Mug} id=${v.me} mood="cool" /><i class="tick"><${Icon} n="check" /></i></div><h1>${Y('وصل صوتك', 'وصل صوتچ')}</h1><p class="sub">${votedLine()}</p>`
        : html`<h1>يصوّتون هسه</h1><p class="sub">منو برا السالفة؟</p>`}
        <p class="still">${wait.length ? Y('بعدهم يفكرون. ذكّرهم بنعال:', 'بعدهم يفكرون. ذكّريهم بنعال:') : 'كملوا كلهم!'}</p>
        <${Crowd} ids=${wait} moodOf=${() => 'sus'} cls="tiny" /></div>
    </main>`;
  }
  return html`<main class="screen vote"><${TopBar}><${Where} /><//>
    <div class="scroll">
      <h1>${no === 2 ? 'تعادل! صوتوا مرة ثانية' : 'منو برا السالفة؟'}</h1>
      <div class=${`grid n${choices.length > 6 ? 'many' : choices.length > 4 ? 'some' : 'few'}`}>${choices.map(id => html`<${Head} key=${id} id=${id} pressed=${to === id} cls=${to === id ? 'sel' : to ? 'dim' : ''}
        mood=${to === id ? 'shock' : ''} onClick=${() => { play('pop'); setTo(id); }} badge=${to === id && html`<i class="tick"><${Icon} n="check" /></i>`} />`)}</div>
      ${modes.length > 0 && html`<section class="guess-mode"><h2>${Y('شتتوقع المود؟', 'شتتوقعين المود؟')} <small>${mute ? 'ما ينحسبلك، بس اختار حتى محد يشك.' : 'إذا تحس الجولة غريبة. صح +٢، غلط −١'}</small></h2>
        <div class="chips">${modes.map(k => html`<button type="button" class="chip pick-mode" key=${k} aria-pressed=${mode === k} onClick=${() => { play('tap'); setMode(mode === k ? null : k); }}>${MODES[k].emoji} ${MODES[k].name}</button>`)}</div></section>`}
    </div>
    <div class="dock"><div class="row"><${PeekBtnFor} /><${Btn} c="coral" cls="big grow" sound="vote" disabled=${!to} onClick=${() => act('vote', { to, mode })}>${to ? html`<span class=${`cut ${[...who(to).name].length > 8 ? 'long' : ''}`}>صوّت على <bdi>${who(to).name}</bdi></span>` : 'اختار واحد'}<//></div></div>
  </main>`;
}
