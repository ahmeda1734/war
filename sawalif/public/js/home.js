// The front door: which neighbour are you, and do you open a room or walk into one.
import { FACES } from '../art/faces.js';
import { lockup } from '../art/logo.js';
import { LIMITS } from '../shared/beats.js';
import { latin, num } from '../shared/say.js';
import { create, join, knock, sitBack } from './net.js';
import { play } from './sfx.js';
import { S, save, set, toast, you } from './store.js';
import { Btn, IconBtn, Icon, MuteBtn, Pic, html, raw, useEffect, useRef, useState } from './ui.js';

export const freshMe = () => ({ name: '', face: FACES[Math.floor(Math.random() * FACES.length)].id });
const keep = me => { set({ me }); save('sawalif.me', me); };

/** One big neighbour in the window, the others left and right of it. `taken` are faces somebody else has. */
export function FacePick({ me, onChange, taken = [] }) {
  const [hop, bump] = useState(0), free = FACES.filter(f => !taken.includes(f.id) || f.id === me.face), at = Math.max(0, free.findIndex(f => f.id === me.face)), x0 = useRef(null);
  const go = (i, s = 'pop') => { play(s); bump(n => n + 1); onChange({ ...me, face: free[(i + free.length) % free.length].id }); };
  const swipe = { onPointerDown: e => { x0.current = e.clientX; }, onPointerUp: e => { const d = x0.current === null ? 0 : e.clientX - x0.current; x0.current = null; if (Math.abs(d) > 28) go(at + (d > 0 ? 1 : -1)); } };
  return html`<div class="maker">
    <button type="button" class="turn" aria-label="الجار اللي گبله" onClick=${() => go(at - 1)}><${Icon} n="prev" /></button>
    <div class="me-win" ...${swipe}><span class="win"><span key=${hop} class="hop"><${Pic} face=${me.face} /></span></span><b>${free[at].name}</b>
      <button type="button" class="dice" aria-label="جار بالقرعة" onClick=${() => go(at + 1 + Math.floor(Math.random() * (free.length - 1)), 'boing')}><${Icon} n="dice" /></button></div>
    <button type="button" class="turn" aria-label="الجار اللي بعده" onClick=${() => go(at + 1)}><${Icon} n="next" /></button>
  </div>`;
}
export const NameField = ({ me, onChange, box, onEnter }) => html`<div class="name-row" ref=${box}>
  <input class="name" type="text" placeholder=${you('اسم[ك|چ]')} aria-label=${you('اسم[ك|چ]')} maxlength="24" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"
    value=${me.name} onInput=${e => onChange({ ...me, name: [...e.target.value].slice(0, LIMITS.name).join('') })}
    onKeyDown=${e => { if (e.key === 'Enter') { e.target.blur(); onEnter?.(); } }} /></div>`;

export function Home() {
  const [first] = useState(freshMe), me = S.me ?? first, box = useRef(), [typing, setTyping] = useState(false), [code, setCode] = useState(''), door = S.door;
  useEffect(() => { if (!S.me) set({ me: first }); }, []);
  const named = go => () => {
    if (S.me.name.trim()) return go();
    toast(you('اكتب[|ي] اسم[ك|چ] أول.'));
    box.current?.animate([0, -9, 8, -5, 3, 0].map(x => ({ transform: `translateX(${x}px)` })), 320);
    box.current?.querySelector('input').focus();
  };
  const type = async e => {
    const c = latin(e.target.value).replace(/\D/g, '').slice(0, 4);
    setCode(c);
    e.target.value = c;
    if (c.length === 4) { e.target.blur(); if (!(await knock(c))) setCode(''); }
  };
  const names = door?.people.filter(p => p.on).map(p => p.name) ?? [];
  return html`<main class="screen home">
    <div class="corner"><${MuteBtn} /><${IconBtn} n="help" label="شلون نلعب" onClick=${() => set({ sheet: 'rules' })} /></div>
    <div class="scroll home-in">
      <div class=${`hero ${door ? 'small' : ''}`} dangerouslySetInnerHTML=${raw(lockup())} />
      ${door ? html`<div class="door">
          <b>${you(door.seat ? `الغرفة ${num(door.code)}، ومكان[ك|چ] محفوظ` : `معزوم[|ة] للغرفة ${num(door.code)}`)}</b>
          <div class="door-faces">${door.people.slice(0, 12).map((p, i) => html`<${Pic} key=${i} face=${p.face} mood=${p.on ? 'calm' : 'sleep'} />`)}</div>
          <p>${names.length ? html`<bdi>${names.slice(0, 3).join('، ')}</bdi>${names.length > 3 ? ` و${num(names.length - 3)} بعد` : ''} ${names.length > 1 ? 'موجودين' : 'موجود'}${door.playing ? '، واللعبة ماشية' : ''}.` : 'محد بيها هسه.'}</p>
        </div>` : html`<p class="pitch">${S.note || you('ورقتين مخفية وخشم يفضح[ك|چ]. اچذب[|ي] على جيران[ك|چ]، وآخر واحد يبقى هو الفايز.')}</p>`}
      ${door?.seat ? null : html`<${FacePick} me=${me} onChange=${keep} /><${NameField} me=${me} onChange=${keep} box=${box} />`}
    </div>
    <div class="dock">
      ${door ? html`
        ${door.seat ? html`<${Btn} c="yellow" cls="big" onClick=${sitBack}>${you('ارجع[|ي]')} مثل <bdi>${door.seat.name}</bdi><//>
            <${Btn} c=${door.seat.on ? 'teal' : 'plain'} onClick=${() => set({ door: { ...door, seat: null }, me: freshMe() })}>مو آني، أدخل لاعب جديد<//>`
          : html`<${Btn} c="yellow" cls="big" disabled=${door.full} onClick=${named(() => join(door.code))}>${door.full ? 'الغرفة متروسة' : you('ادخل[|ي] الغرفة')}<//>
            <${Btn} c="plain" onClick=${() => { set({ door: null }); history.replaceState(null, '', '/'); }}>لا، أسوي غرفة ثانية<//>`}`
      : typing ? html`<label class="code-in"><span>${you('اكتب[|ي] رمز الغرفة')}</span>
            <span class="tiles" aria-hidden="true">${[0, 1, 2, 3].map(i => html`<i class=${i === code.length ? 'now' : ''}>${code[i] ? num(code[i]) : ''}</i>`)}</span>
            <input type="text" inputmode="numeric" autocomplete="off" aria-label="رمز الغرفة، أربع أرقام" value=${code} onInput=${type} ref=${e => e?.focus()} onBlur=${() => code.length < 4 && setTyping(false)} /></label>`
        : html`<${Btn} c="yellow" cls="big" onClick=${named(create)}>سوّي غرفة<//>
          <${Btn} c="teal" onClick=${() => { setCode(''); setTyping(true); }}>عندي رمز غرفة<//>`}
    </div>
  </main>`;
}
