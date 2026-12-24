// Everything that slides up from the bottom.
import { qrcode } from '../vendor/qrcode.js';
import { act, inviteUrl, leave } from './net.js';
import { FaceMaker, NameField } from './home.js';
import { CUSTOM_COLORS, CUSTOM_EMOJI, LIMITS, MODES, SPECIAL, count, num } from './shared.js';
import { play, toggleMute } from './sfx.js';
import { S, isHost, marksOf, me, save, set, toast } from './store.js';
import { Btn, Crown, Face, Icon, IconBtn, Sheet, html, raw, useEffect, useState } from './ui.js';

const close = () => set({ sheet: null });
const inWords = n => count(n, 'كلمة وحدة', 'كلمتين', 'كلمات', 'كلمة');

/** A button that asks once more before it does something you cannot take back. */
function Sure({ children, ask = 'متأكد؟ دوس مرة لخ', onClick, c = 'plain' }) {
  const [armed, arm] = useState(false);
  useEffect(() => { if (armed) { const h = setTimeout(() => arm(false), 3000); return () => clearTimeout(h); } }, [armed]);
  return html`<${Btn} c=${armed ? 'coral' : c} onClick=${() => (armed ? onClick() : arm(true))}>${armed ? ask : children}<//>`;
}

function Menu() {
  const v = S.v, host = isHost(), playing = v.phase !== 'lobby';
  const stuck = ['card', 'ask', 'free', 'vote', 'guess'].includes(v.phase);
  return html`<${Sheet} title=${`الغرفة ${num(v.code)}`} onClose=${close}>
    <ul class="people">${v.players.map(p => html`<li key=${p.id}><${Face} f=${p.face} mood=${p.on ? '' : 'sleep'} marks=${marksOf(p)} /><b><bdi>${p.name}</bdi>${p.id === v.host ? html`<small>المضيف</small>` : ''}${!p.on ? html`<small>مطفّي</small>` : ''}</b>
      ${host && p.id !== v.me && html`<${IconBtn} n="out" label=${`اطرد ${p.name}`} onClick=${() => act('kick', { id: p.id })} />
        <button type="button" class="icon" aria-label=${`سلّم الغرفة لـ${p.name}`} onClick=${() => act('crown', { id: p.id })}><${Crown} /></button>`}</li>`)}</ul>
    <div class="stack">
      ${host && stuck && html`<${Btn} c="teal" onClick=${() => { close(); act('skip'); }}>تخطّى، لا ننتظر أحد<//>`}
      <${Btn} c="plain" onClick=${() => set({ sheet: 'rules' })}>شلون نلعب؟<//>
      <${Btn} c="plain" onClick=${toggleMute}>${S.mute ? 'شغّل الأصوات' : 'اكتم الأصوات'}<//>
      ${playing && html`<${Btn} c="plain" onClick=${() => set({ sheet: 'qr' })}>ادخل واحد جديد<//>`}
      ${host && playing && v.phase !== 'over' && html`<${Sure} onClick=${() => { close(); act('end'); }}>نهي اللعبة ونشوف الفايز<//>`}
      ${host && playing && html`<${Sure} onClick=${() => { close(); act('lobby'); }}>رجوع للإعدادات<//>`}
      <${Sure} onClick=${leave}>طلعني من الغرفة<//>
    </div><//>`;
}

export function Rules() {
  const pts = [['صوّتت على البرا وطلع صح', '+١'], ['إنت برا وفلتت منهم', '+٣'], ['انكمشت بس حزرت السالفة', '+٢'], ['إنت المخبل وطردوك', '+٤'], ['إنت المحامي وموكلك فلت', '+٣'], ['حزرت المود السري', '+٢'], ['حزرته غلط', '−١']];
  return html`<${Sheet} title="شلون نلعب؟" onClose=${close}>
    <ol class="steps">
      <li><${Face} f="0000" /><p>كلكم تشوفون <b>السالفة</b>، إلا واحد يطلعله <b>إنت برا السالفة</b>. هو يعرف الفئة وبس.</p></li>
      <li><${Face} f="1100" mood="sus" /><p>اللعبة تختار منو يسأل منو. <b>اسألوا وجاوبوا بالحچي</b>، واللي برا يمثّل إنه يدري.</p></li>
      <li><${Face} f="5000" mood="angry" /><p>صوّتوا بالسر: <b>منو برا؟</b> وإذا حسيتوا الجولة غريبة، احزروا المود.</p></li>
      <li><${Face} f="4000" mood="sweat" /><p>إذا انكمش، عنده فرصة أخيرة: <b>يحزر السالفة من ٦</b>.</p></li>
    </ol>
    <h3>النقاط</h3>
    <table class="pts"><tbody>${pts.map(([t, n]) => html`<tr><td>${t}</td><td class=${n[0] === '−' ? 'bad' : ''}>${n}</td></tr>`)}</tbody></table>
    <h3>المودات السرية</h3>
    <ul class="modes">${SPECIAL.map(k => html`<li key=${k}><span class="em">${MODES[k].emoji}</span><p><b>${MODES[k].name}</b> ${MODES[k].line}</p></li>`)}</ul>
  <//>`;
}

function Me() {
  const p = me(), [d, setD] = useState({ name: p.name, face: p.face, g: p.g });
  const done = async () => {
    if (!d.name.trim()) return toast('اكتب اسمك.');
    const r = await act('profile', d);
    if (r.ok) { save('fasil.me', d); set({ me: d }); close(); }
  };
  return html`<${Sheet} title="وجهك واسمك" onClose=${close}><${FaceMaker} me=${d} onChange=${setD} /><${NameField} me=${d} onChange=${setD} />
    <${Btn} c="yellow" cls="big" onClick=${done}>تمام<//><//>`;
}

function Qr() {
  const q = qrcode(0, 'M');
  q.addData(inviteUrl());
  q.make();
  const n = q.getModuleCount();
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  return html`<${Sheet} title="خلي يصوّره بالكاميرا" onClose=${close}>
    <svg class="qr" viewBox=${`-2 -2 ${n + 4} ${n + 4}`} role="img" aria-label="باركود الغرفة"><rect x="-2" y="-2" width=${n + 4} height=${n + 4} rx="2" fill="#fff" /><path d=${d} fill="#2D2A32" /></svg>
    <p class="qr-code">أو يكتب الرمز <b dir="ltr">${num(S.v.code)}</b></p>
    <p class="sub center" dir="ltr">${inviteUrl().replace(/^https?:\/\//, '')}</p><//>`;
}

function Adult() {
  const yes = () => { set({ adultOk: true }); close(); act('settings', { set: { cats: [...S.m.set.cats, 'adult'] } }); };
  return html`<${Sheet} title="للكبار 🔞" onClose=${close}><p class="big-p">كلمات محرجة تموّت من الضحك. كلكم فوگ الـ١٨؟</p>
    <div class="stack"><${Btn} c="pink" cls="big" onClick=${yes}>إي، كلنا كبار<//><${Btn} c="plain" onClick=${close}>لا، خليها مطفية<//></div><//>`;
}

function NewCat() {
  const [name, setName] = useState(''), [emoji, setEmoji] = useState(CUSTOM_EMOJI[0]), [color, setColor] = useState(CUSTOM_COLORS[1]), [words, setWords] = useState('');
  const n = new Set(words.split(/[\n،,؛;]+/).map(w => w.trim()).filter(Boolean)).size;
  const add = async () => { if ((await act('addCat', { name, emoji, color, words })).ok) { play('ready'); close(); } };
  return html`<${Sheet} title="فئة من عندك" onClose=${close}>
    <label class="field"><span>اسم الفئة</span><input type="text" maxlength="16" placeholder="مثلاً: ربعنا" value=${name} onInput=${e => setName(e.target.value)} /></label>
    <div class="pick">${CUSTOM_EMOJI.map(e => html`<button type="button" aria-pressed=${e === emoji} onClick=${() => setEmoji(e)}>${e}</button>`)}</div>
    <div class="pick colors">${CUSTOM_COLORS.map(c => html`<button type="button" aria-label="لون" aria-pressed=${c === color} style=${`background:${c}`} onClick=${() => setColor(c)} />`)}</div>
    <label class="field"><span>الكلمات: كل وحدة بسطر، أو بينهن فارزة</span><textarea rows="5" placeholder=${'شخير حيدر\nسيارة علي\nطبخ أم حسين'} value=${words} onInput=${e => setWords(e.target.value)} /></label>
    <p class="sub">${n < LIMITS.customMin ? `بعد ${inWords(LIMITS.customMin - n)} بالأقل.` : `${inWords(n)}. حلو!`}</p>
    <${Btn} c="yellow" cls="big" disabled=${!name.trim() || n < LIMITS.customMin} onClick=${add}>ضيف الفئة<//><//>`;
}

function Words({ id }) {
  const c = S.m.cats.find(x => x.id === id), [words, setWords] = useState('');
  if (!c) return null;
  const mine = c.custom ? S.m.mine?.custom.find(x => x.id === id)?.words ?? [] : S.m.mine?.extra[id] ?? [];
  const add = async () => { const r = await act('addWords', { cat: id, words }); if (r.ok) { setWords(''); play('ready'); toast(`انضافت ${num(r.n)}.`); } };
  return html`<${Sheet} title=${`${c.emoji} ${c.name}`} onClose=${close}>
    <label class="field"><span>ضيف كلمات: كل وحدة بسطر، أو بينهن فارزة</span><textarea rows="3" value=${words} onInput=${e => setWords(e.target.value)} /></label>
    <${Btn} c="yellow" disabled=${!words.trim()} onClick=${add}>ضيفها<//>
    ${mine.length > 0 && html`<h3>اللي ضفتها إنت</h3><div class="mine">${mine.map(w => html`<button type="button" key=${w} aria-label=${`امسح ${w}`} onClick=${() => act('dropWord', { cat: id, word: w })}><bdi>${w}</bdi><${Icon} n="x" /></button>`)}</div>`}
    ${c.custom ? html`<${Sure} onClick=${async () => { if ((await act('dropCat', { cat: id })).ok) close(); }}>امسح الفئة كلها<//>`
      : html`<p class="sub">الفئة بيها ${inWords(c.n)}. ما نعرضهن حتى ما تغش.</p>`}<//>`;
}

export function Sheets() {
  const [name, arg] = (S.sheet ?? '').split(':');
  if (name === 'rules') return html`<${Rules} />`;
  if (!S.v) return null;
  switch (name) {
    case 'menu': return html`<${Menu} />`;
    case 'me': return html`<${Me} />`;
    case 'qr': return html`<${Qr} />`;
    case 'adult': return S.m && html`<${Adult} />`;
    case 'newcat': return S.m && html`<${NewCat} />`;
    case 'words': return S.m && html`<${Words} id=${arg} />`;
    default: return null;
  }
}
export { raw };
