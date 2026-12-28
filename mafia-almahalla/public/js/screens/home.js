// The way in: the first page, the picture every player has taken, and the door of a room somebody sent.
import { html, useEffect, useLayoutEffect, useRef, useState } from '../../vendor/preact.js';
import { toss } from '../air.js';
import { logo } from '../art/look.js';
import { calm } from '../fx.js';
import { ARMS, WAKING } from '../lines.js';
import { create, goHome, join, knock, sitBack } from '../net.js';
import { fits, randomFace, turn } from '../shared/face.js';
import { stain } from '../shared/marks.js';
import { bend, latin, num } from '../shared/say.js';
import { play } from '../sfx.js';
import { S, keepMe, set } from '../store.js';
import { Btn, IBtn, Icon, Mug, Name, Pic, Sheet, cls, picture, portrait } from '../ui.js';

/** Three of them wait on the first page and put up with everything. */
const CROWD = ['3429', '0000', '4291'], THINGS = Object.keys(ARMS);
function Crowd() {
  const [them, change] = useState(CROWD.map(() => ({ marks: '', hurt: false }))), next = useRef(0);
  const patch = (i, f) => change(all => all.map((x, k) => (k === i ? { ...x, ...f(x) } : x)));
  const hit = (i, el) => toss(el, THINGS[next.current++ % 4], CROWD[i], mark => {
    patch(i, x => ({ marks: stain(x.marks, mark), hurt: true }));
    play('ouch', { face: CROWD[i], gain: 0.6 });
    setTimeout(() => patch(i, () => ({ hurt: false })), 1300);
  });
  return html`<div class="crowd" data-lint="off"><div class="trio">${CROWD.map((f, i) => html`<button type="button" key=${f} data-quick tabindex="-1" aria-hidden="true" onClick=${e => hit(i, e.currentTarget)}><${Pic} src=${portrait(f, them[i].hurt ? 'ouch' : 'smug', them[i].marks, true)} /></button>`)}</div></div>`;
}

export const Logo = () => html`<h1 class="logo" data-lint="off" aria-label="مافيا المحلة"><img src=${picture('logo', logo)} alt="" draggable=${false} /></h1>`;

/** While the free server gets out of bed: the lamp is still off. */
function Asleep({ text = 'دا نصحّي المحلة…' }) {
  const [i, next] = useState(0);
  useEffect(() => { const t = setInterval(() => next(n => n + 1), 3400); return () => clearInterval(t); }, []);
  return html`<div class="asleep" role="status"><h2>${text}</h2><p key=${i}>${WAKING[i % WAKING.length]}</p><div class="lights">${[0, 1, 2, 3, 4].map(k => html`<i style=${`--k:${k}`} />`)}</div></div>`;
}

/** This phone has a seat and is on its way back to it. */
export const Returning = () => html`<main class="page deal back-soon"><${Asleep} text="دا نرجّعك لمكانك…" /></main>`;

export function Home() {
  const lit = S.link !== 'wait';
  // somebody without a picture takes one first
  const open = () => (S.me.name ? create() : set({ studio: { then: create, go: 'افتح الغرفة' } }));
  return html`<main class=${cls('home', !lit && 'dusk')}>
    <${Logo} />
    <${Crowd} />
    <div class="dock">
      ${S.note && html`<p class="note" role="alert"><${Icon} is="warn" />${S.note}</p>`}
      ${!lit ? html`<${Asleep} />` : html`
        ${S.me.name && html`<button type="button" class="idcard" onClick=${() => set({ studio: { go: 'تمام' } })}><${Mug} face=${S.me.face} /><span><small>${bend('إنت[|ي]', S.me.g)}</small><${Name}>${S.me.name}<//></span><${Icon} is="pen" /></button>`}
        <${Btn} big on=${open} off=${S.busy}>افتح غرفة<//>
        <${Btn} kind="plain" on=${() => set({ sheet: { is: 'code' } })} off=${S.busy}><${Icon} is="key" />عندي رمز<//>
        <button type="button" class="link" onClick=${() => set({ sheet: { is: 'how' } })}>شلون نلعب؟</button>`}
    </div>
  </main>`;
}

/** The four digits somebody shouted across the room. */
export function CodeSheet() {
  const [code, type] = useState(''), box = useRef();
  useLayoutEffect(() => box.current.focus(), []); // still inside the tap, so an iPhone opens its keys too
  const go = async c => { if (!await knock(c)) type(''); };
  const input = e => {
    const c = latin(e.target.value).replace(/\D/g, '').slice(0, 4);
    type(c);
    e.target.value = c;
    if (c.length === 4 && c !== code) { e.target.blur(); go(c); }
  };
  return html`<${Sheet} title="رمز الغرفة">
    <label class="digits" dir="ltr"><input ref=${box} inputmode="numeric" autocomplete="off" aria-label="رمز الغرفة، أربع أرقام" onInput=${input} />
      ${[0, 1, 2, 3].map(i => html`<b class=${cls(i === code.length && 'now', code[i] && 'full')}>${code[i] ? num(code[i]) : ''}</b>`)}</label>
    <p class="hint">أربع أرقام، تلگاها يم المضيف.</p>
  <//>`;
}

/* ---------- the photograph ---------- */

const PARTS = [[3, 'الراس'], [1, 'العيون'], [2, 'الحلگ'], [0, 'اللون']];

/** Face, name, he or she. */
export function Pose() {
  const { me } = S, photo = useRef(), [flash, burst] = useState(0);
  const change = face => { keepMe({ face }); burst(n => n + 1); play('tap'); };
  return html`<div class="pose">
    <div class="photo" ref=${photo}>
      <${Mug} face=${me.face} />
      ${flash > 0 && !calm.matches && html`<i class="flash" key=${flash} />`}
      <div class="turns prev" data-quick>${PARTS.map(([i, name]) => html`<${IBtn} is="prev" label=${`${name}: القبله`} on=${() => change(turn(me.face, i, -1))} />`)}</div>
      <div class="turns next" data-quick>${PARTS.map(([i, name]) => html`<${IBtn} is="next" label=${`${name}: البعده`} on=${() => change(turn(me.face, i))} />`)}</div>
    </div>
    <label class="plate"><small>اسمك بالمحلة</small><input value=${me.name} maxlength="24" placeholder="اكتب اسمك" autocomplete="off" enterkeyhint="done" aria-label="اسمك"
      onInput=${e => keepMe({ name: e.target.value })} onKeyDown=${e => { if (e.key === 'Enter') e.target.blur(); }} /></label>
    <div class="row">
      <div class="pick2" role="radiogroup" aria-label="شلون نحچي عنك">${[['m', 'هو'], ['f', 'هي']].map(([g, t]) => html`<button type="button" role="radio" aria-checked=${me.g === g} onClick=${() => { keepMe({ g }); if (!fits(me.face, g)) change(randomFace(g)); }}>${t}</button>`)}</div>
      <${Btn} kind="plain" data-quick on=${() => change(randomFace(me.g))}><${Icon} is="dice" />وجه ثاني<//>
    </div>
  </div>`;
}

export function Studio() {
  const { go, then } = S.studio, done = () => (then ? then() : set({ studio: null }));
  return html`<main class="page studio">
    <header class="top"><${IBtn} is="prev" label="رجوع" on=${() => set({ studio: null })} /><h1>${bend('منو إنت[|ي] بالمحلة؟', S.me.g)}</h1></header>
    <${Pose} />
    <footer class="dock"><${Btn} big off=${!S.me.name.trim() || S.busy} on=${done}>${go}<//></footer>
  </main>`;
}

/* ---------- a room, from outside ---------- */

export function Door() {
  const { door, me } = S;
  return html`<main class=${cls('page', 'studio', 'door', door.night && 'late')}>
    <header class="top"><${IBtn} is="prev" label="رجوع" on=${() => goHome('')} /><h1>غرفة ${num(door.code)}</h1></header>
    ${door.mine.map(s => html`<button type="button" class="idcard mine" key=${s.key} onClick=${() => sitBack(s.key)} disabled=${S.busy}><${Mug} face=${s.face} /><span><small>${s.on ? 'مفتوح بشاشة ثانية' : 'مكانك محفوظ'}</small><${Name}>${s.name}<//></span><b>ارجع</b></button>`)}
    <p class="inside">${door.seats.slice(0, 7).map(s => html`<${Mug} face=${s.face} />`)}<span>${door.playing ? 'اللعبة ماشية. ادخل وانتظر دورك.' : html`بالغرفة <${Name}>${door.host}<//>${door.seats.length > 1 ? ` و${num(door.seats.length - 1)} غيره` : ''}`}</span></p>
    <${Pose} />
    <footer class="dock"><${Btn} big off=${!me.name.trim() || S.busy} on=${() => join(door.code)}>${door.mine.length ? 'ادخل لاعب جديد' : 'ادخل'}<//></footer>
  </main>`;
}
