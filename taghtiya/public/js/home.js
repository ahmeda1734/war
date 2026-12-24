// The front door: who are you, and do you open a room or walk into one.
import { lockup } from './brand.js';
import { nextPart, randomFace } from './faces.js';
import { create, join, knock, sitBack } from './net.js';
import { play, toggleMute } from './sfx.js';
import { LIMITS, latin, num } from './shared.js';
import { S, save, set, toast } from './store.js';
import { Btn, Face, Icon, IconBtn, html, raw, useRef, useState } from './ui.js';

export const freshMe = () => ({ name: '', face: randomFace(), g: 'm' });
const keep = me => { set({ me }); save('taghtiya.me', me); };

/** The face in the middle, its four parts around it, and a dice for people in a hurry. */
export function FaceMaker({ me, onChange }) {
  const [hop, bump] = useState(0);
  const go = (face, s = 'pop') => { play(s); bump(n => n + 1); onChange({ ...me, face }); };
  const part = (i, t) => html`<button type="button" class="part" onClick=${() => go(nextPart(me.face, i))}>${t}</button>`;
  return html`<div class="maker">
    <div class="parts">${part(3, 'الراس')}${part(1, 'العيون')}</div>
    <div class="me-face"><span key=${hop} class="hop"><${Face} f=${me.face} /></span>
      <button type="button" class="dice" aria-label="وجه عشوائي" onClick=${() => go(randomFace(), 'boing')}><${Icon} n="dice" /></button></div>
    <div class="parts">${part(0, 'اللون')}${part(2, 'الحلگ')}</div>
  </div>`;
}

export function NameField({ me, onChange, box, onEnter }) {
  return html`<div class="name-row" ref=${box}>
    <input class="name" type="text" placeholder="اسمك" aria-label="اسمك" maxlength="24" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"
      value=${me.name} onInput=${e => onChange({ ...me, name: [...e.target.value].slice(0, LIMITS.name).join('') })}
      onKeyDown=${e => { if (e.key === 'Enter') { e.target.blur(); onEnter?.(); } }} />
    <div class="he-she" role="radiogroup" aria-label="شلون نحچي عنك">
      ${[['m', 'هو'], ['f', 'هي']].map(([g, t]) => html`<button type="button" role="radio" aria-checked=${me.g === g} onClick=${() => { play('tap'); onChange({ ...me, g }); }}>${t}</button>`)}
    </div>
  </div>`;
}

export function Home() {
  const me = S.me ?? freshMe(), box = useRef(), [typing, setTyping] = useState(false), [code, setCode] = useState('');
  if (!S.me) set({ me });
  const door = S.door;
  const named = go => () => {
    if (S.me.name.trim()) return go();
    toast('اكتب اسمك أول.');
    box.current?.animate([0, -9, 8, -5, 3, 0].map(x => ({ transform: `translateX(${x}px)` })), 320);
    box.current?.querySelector('input').focus();
  };
  const type = async e => {
    const c = latin(e.target.value).replace(/\D/g, '').slice(0, 4);
    setCode(c);
    e.target.value = c;
    if (c.length === 4) { e.target.blur(); if (!(await knock(c))) setCode(''); }
  };
  const names = door?.players.filter(p => p.on).map(p => p.name) ?? [];

  return html`<main class="screen home">
    <div class="corner"><${IconBtn} n=${S.mute ? 'mute' : 'sound'} label="الصوت" onClick=${toggleMute} />
      <${IconBtn} n="help" label="شلون نلعب" onClick=${() => set({ sheet: 'rules' })} /></div>
    <div class="scroll home-in">
      <div class=${`hero ${door ? 'small' : ''}`} dangerouslySetInnerHTML=${raw(lockup())} />
      ${door ? html`<div class="door">
          <b>${door.seat ? `الغرفة ${num(door.code)}، ومكانك محفوظ` : `معزوم للغرفة ${num(door.code)}`}</b>
          <div class="door-faces">${door.players.slice(0, 12).map((p, i) => html`<${Face} key=${i} f=${p.face} mood=${p.on ? '' : 'sleep'} />`)}</div>
          <p>${names.length ? html`<bdi>${names.slice(0, 3).join('، ')}</bdi>${names.length > 3 ? ` و${num(names.length - 3)} بعد` : ''} ${names.length > 1 ? 'موجودين' : 'موجود'}${door.playing ? '، واللعبة ماشية' : ''}.` : 'محد بيها هسه.'}</p>
        </div>`
      : html`<p class="pitch">${S.note || 'واحد بيكم ما يدري شنو السالفة، ويسوي نفسه يدري. اكمشوه!'}</p>`}
      ${door?.seat ? null : html`<${FaceMaker} me=${me} onChange=${keep} /><${NameField} me=${me} onChange=${keep} box=${box} />`}
    </div>
    <div class="dock">
      ${door ? html`
        ${door.seat && html`<${Btn} c="yellow" cls="big" onClick=${sitBack}>ارجع مثل <bdi>${door.seat.name}</bdi><//>`}
        ${door.seat
          ? html`<${Btn} c=${door.seat.on ? 'teal' : 'plain'} onClick=${() => set({ door: { ...door, seat: null }, me: freshMe() })}>مو آني، أدخل لاعب جديد<//>`
          : html`<${Btn} c="yellow" cls="big" onClick=${named(() => join(door.code))}>ادخل الغرفة<//>
            <${Btn} c="plain" onClick=${() => { set({ door: null }); history.replaceState(null, '', '/'); }}>لا، أسوي غرفة ثانية<//>`}`
      : typing ? html`<label class="code-in"><span>اكتب رمز الغرفة</span>
            <span class="tiles" aria-hidden="true">${[0, 1, 2, 3].map(i => html`<i class=${i === code.length ? 'now' : ''}>${code[i] ? num(code[i]) : ''}</i>`)}</span>
            <input type="text" inputmode="numeric" autocomplete="off" aria-label="رمز الغرفة، أربع أرقام" value=${code} onInput=${type} autofocus ref=${e => e?.focus()} onBlur=${() => code.length < 4 && setTyping(false)} /></label>`
        : html`<${Btn} c="yellow" cls="big" onClick=${named(create)}>سوّي غرفة<//>
          <${Btn} c="teal" onClick=${() => { setCode(''); setTyping(true); }}>عندي رمز غرفة<//>`}
    </div>
  </main>`;
}
