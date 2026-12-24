// Everything that slides up from the bottom.
import { ALL, BASE, CHAR } from '../characters/index.js';
import { LIMITS } from '../shared/beats.js';
import { bend, count, num } from '../shared/say.js';
import { qrcode } from '../vendor/qrcode.js';
import { FacePick, NameField } from './home.js';
import { RUMOUR_LINES, line, logLine, moveOf, rumour } from './lines.js';
import { Crown, secs } from './lobby.js';
import { act, inviteUrl, leave, press } from './net.js';
import { play } from './sfx.js';
import { S, colorOf, house, isHost, meId, mySeat, save, set, toast, who, you } from './store.js';
import { Btn, Bust, Card, Icon, Mug, Sheet, Sure, html, toggleMute, useEffect, useRef, useState } from './ui.js';

const close = () => set({ sheet: null });
const WAITS = ['turn', 'salfa', 'doubt', 'block', 'shield', 'lose', 'show', 'judge', 'swap', 'match'];

/** The crown and the door: one slip of the thumb must not throw a friend out, so both ask twice. */
function Twice({ label, ask, cls = '', onSure, children }) {
  const [armed, arm] = useState(false);
  useEffect(() => { if (armed) { const h = setTimeout(() => arm(false), 3000); return () => clearTimeout(h); } }, [armed]);
  return html`<button type="button" class=${`icon ${cls} ${armed ? 'armed' : ''}`} aria-label=${label} title=${label} onClick=${() => { play('tap'); if (armed) { arm(false); onSure(); } else { arm(true); toast(ask); } }}>${children}</button>`;
}

function Menu() {
  const r = S.room, host = isHost(), playing = r.stage !== 'lobby';
  return html`<${Sheet} title=${`الغرفة ${num(r.code)}`}>
    <ul class="people">${r.people.map(p => html`<li key=${p.id}><${Mug} id=${p.id} bare level=${Math.min(1, p.nose)} /><b><bdi>${p.name}</bdi>${p.id === r.host ? html`<small>${bend('المضيف[|ة]', who(p.id).g)}</small>` : ''}${!p.on ? html`<small>مطفّي</small>` : ''}</b>
      ${host && p.id !== r.me && html`<${Twice} label=${`سلّم الغرفة لـ${p.name}`} ask=${line(you('دوس[|ي] مرة لخ حتى [p:يصير|تصير] {p} [p:المضيف|المضيفة].'), { p: who(p.id) })} onSure=${() => act('crown', { id: p.id })}><${Crown} /><//>
        <${Twice} label=${`اطرد ${p.name}`} ask=${line(you('دوس[|ي] مرة لخ حتى تطرد[|ين] {p}.'), { p: who(p.id) })} onSure=${() => act('kick', { id: p.id })}><${Icon} n="out" /><//>`}</li>`)}</ul>
    <div class="stack">
      ${host && r.stage === 'play' && WAITS.includes(S.t?.phase.name) && html`<${Btn} c="teal" onClick=${() => { close(); act('skip'); }}>تخطّى، لا ننتظر أحد<//>`}
      <${Btn} c="plain" onClick=${() => set({ sheet: 'rules' })}>شلون نلعب؟<//>
      ${playing && html`<${Btn} c="plain" onClick=${() => set({ sheet: 'log' })}>شنو صار لحد هسه؟<//>`}
      ${playing && html`<${Btn} c="plain" onClick=${() => set({ sheet: 'me' })}>${you('وجه[ك|چ] واسم[ك|چ]')}<//>`}
      <${Btn} c="plain" onClick=${toggleMute}>${S.mute ? 'شغّل الأصوات' : 'اكتم الأصوات'}<//>
      ${playing && html`<${Btn} c="plain" onClick=${() => set({ sheet: 'qr' })}>ادخل واحد جديد<//>`}
      ${host && playing && html`<${Sure} onClick=${() => { close(); act('lobby'); }}>خلّص الطرة وارجع للإعدادات<//>`}
      <${Sure} onClick=${leave}>طلعني من الغرفة<//>
    </div><//>`;
}

/* ---------- the rules ---------- */

const Person = ({ c }) => html`<li class="person" style=${`--c:${c.tint[0]}`}><${Bust} c=${c.id} /><p><b>${c.name}</b>${c.rule}</p></li>`;
function Rules() {
  const cast = S.t?.cast ?? BASE, rest = ALL.filter(c => !cast.includes(c.id)), s = S.room?.set, sides = S.t?.seats[0]?.side !== undefined;
  return html`<${Sheet} title="شلون نلعب؟">
    <ol class="steps">
      <li><i>١</i><p>كلمن عنده <b>ورقتين مخفية</b> ودينارين. آخر واحد يبقاله ورق هو <b>الفايز</b>.</p></li>
      <li><i>٢</i><p>بدورك تسوي حركة وحدة. وتگدر <b>تدّعي أي شخصية</b>، حتى لو ما عندك.</p></li>
      <li><i>٣</i><p>شكّيت؟ دوس <b>چذّاب!</b> إذا طلع چذّاب تنحرگ ورقته ويطول خشمه. وإذا طلع صادگ تنحرگ ورقتك إنت.</p></li>
      <li><i>٤</i><p>أكو حركات <b>تنمنع</b> إذا ادّعيت الشخصية اللي توگفها. والمنع هم ينشك بيه.</p></li>
    </ol>
    <h3>بلا ادعاء، محد يشك بيها</h3>
    <ul class="plain-moves"><li><b>اشتغل</b> تاخذ دينار. ما تنمنع.</li><li><b>تديّن</b> تاخذ دينارين. ${cast.some(c => CHAR[c].stops.includes('debt')) ? `يمنعها ${cast.filter(c => CHAR[c].stops.includes('debt')).map(c => CHAR[c].name).join(' و')}.` : 'هالطرة ما يمنعها أحد.'}</li>
      <li><b>فضيحة</b> تدفع ٧ وتحرگ ورقة واحد. ما تنمنع. وإذا عندك ١٠ أو أكثر، لازم تسويها.</li></ul>
    <h3>${S.t ? 'شخصيات هالطرة' : 'الشخصيات'}، من كل وحدة ٣ ورقات</h3>
    <ul class="persons">${cast.map(c => html`<${Person} key=${c} c=${CHAR[c]} />`)}</ul>
    ${sides || s?.sides ? html`<h3>طرفين</h3><ul class="plain-moves"><li>أهل فوگ وأهل جوه. ما تگدر تأذي واحد من طرفك ما دام الطرف الثاني موجود، بس تگدر تشك بيه.</li>
      <li><b>أعبر</b> تدفع دينار وتغير طرفك. <b>أجرّك</b> تدفع دينارين وتغير طرف غيرك. الفلوس تروح لصندوق المحلة.</li>
      <li><b>خمط الصندوق</b> تگول «آني مو الشيخ» وتاخذ كل اللي بيه. إذا أحد شك، تكشف ورقك.</li><li>إذا خلص طرف كامل، الباقين كلمن لنفسه.</li></ul>` : ''}
    <h3>إذا طلعت</h3><p>تگعد بالشباك: كل لفّة تتلصص على ورقة، وتذب إشاعة باسم مجهول.</p>
    ${s?.swap || !S.room ? html`<h3>شخصيات تجي وتروح</h3><ul class="persons">${rest.map(c => html`<${Person} key=${c.id} c=${c} />`)}</ul>` : ''}
  <//>`;
}
const CharSheet = ({ id }) => {
  const c = CHAR[id], burned = S.t.seats.flatMap(s => s.burned).filter(x => x === id).length;
  return html`<${Sheet} title=${c.name}><div class="one-card"><${Card} c=${id} /><div><p>${c.rule}</p><p class="sub">${burned ? `انحرگ منه لحد هسه ${num(burned)} من ٣.` : 'بعد ما انحرگت منه ولا ورقة.'}</p></div></div><//>`;
};

/* ---------- what happened ---------- */

function Log() {
  const list = S.log.map((e, i) => ({ e, i })).reverse(), dead = S.t.seats.flatMap(s => s.burned);
  return html`<${Sheet} title="سجل المحلة" cls="tall">
    ${dead.length > 0 && html`<div class="grave"><b>المحروگ</b>${S.t.cast.map(c => { const n = dead.filter(x => x === c).length; return html`<span key=${c} class=${n ? '' : 'none'} style=${`--c:${CHAR[c].tint[0]}`}>${CHAR[c].name} <i>${num(n)}/٣</i></span>`; })}</div>`}
    <ol class="log">${list.map(({ e, i }) => html`<li key=${i} class=${`k-${e.k}`}>${e.s && html`<i style=${`background:${colorOf(e.s)}`} />`}<span>${logLine(e)}</span></li>`)}</ol><//>`;
}

/* ---------- at the windows ---------- */

const Neighbours = ({ ids, at, onPick }) => html`<div class="crowd" style=${`--k:${ids.length === 4 ? 4 : 3}`}>${ids.map(id => { const s = S.t.seats.find(x => x.id === id), folk = s.people.length ? s.people : s.folk; return html`<button type="button" key=${id} class=${`folk tile ${at === id ? 'sel' : ''}`} style=${`--c:${colorOf(id)}`} onClick=${() => { play('tap'); onPick(id); }}><span class="fc duo">${folk.map(p => html`<${Mug} key=${p} id=${p} bare level=${Math.min(1, who(p).nose)} />`)}</span><span class="nm">${folk.map(p => html`<bdi key=${p}>${who(p).name}</bdi>`)}</span></button>`; })}</div>`;
const live = () => S.t.seats.filter(s => !s.out && s.cards).map(s => s.id);
function Spy() {
  const [to, go] = useState(null), seen = S.t.me?.seen[0], got = to && seen?.to === to && !S.t.me.peeks;
  if (got) return html`<${Sheet} title="شفت ورقة!"><div class="one-card"><${Card} c=${seen.char} /><div><b class="big-p">${line('{h} [h:عنده|عدها] {c}', { h: house(to) }, { c: CHAR[seen.char].name })}</b><p class="sub">${you('إنت[|ي] وحد[ك|چ] تدر[ي|ين]. تسكت[|ين] لو تذب[|ين] إشاعة؟')}</p></div></div>
    ${S.t.me.rumours > 0 && html`<${Btn} c="pink" onClick=${() => set({ sheet: 'rumour' })}>${you('ذب[|ي] إشاعة')}<//>`}<//>`;
  if (!S.t.me?.peeks) return html`<${Sheet} title=${you('تلصص[|ي]')}><p>${you('تلصصت[|ي] هاللفة. ارجع[|ي] للشباك باللفة الجاية.')}</p><//>`;
  return html`<${Sheet} title=${you('على منو تتلصص[|ين]؟')}><p class="sub">${you('تشوف[|ين] ورقة وحدة بالقرعة، ومحد يعرف منو تلصص.')}</p><${Neighbours} ids=${live()} at=${to} onPick=${id => { go(id); press('spy', { to: id }); }} /><//>`;
}
function Rumour() {
  const [to, setTo] = useState(live()[0]), [c, setC] = useState(S.t.cast[0]), [text, write] = useState(''), [at, turn] = useState(Math.floor(Math.random() * RUMOUR_LINES.length));
  if (!S.t.me?.rumours) return html`<${Sheet} title=${you('ذب[|ي] إشاعة')}><p>إشاعة وحدة بكل لفة. الجاية باللفة الجاية.</p><//>`;
  const say = async m => { const r = await press('rumour', m); if (r.ok) { play('whisper'); close(); } };
  return html`<${Sheet} title=${you('ذب[|ي] إشاعة')}><p class="sub">تطلع للكل بلا اسم، صدگ لو چذب.</p>
    <${Neighbours} ids=${live()} at=${to} onPick=${setTo} />
    <div class="chars">${S.t.cast.map(x => html`<button type="button" key=${x} aria-pressed=${x === c} style=${`--c:${CHAR[x].tint[0]}`} onClick=${() => { play('tap'); setC(x); }}>${CHAR[x].name}</button>`)}</div>
    <div class="sentence"><p>${rumour(at, to, c)}</p><button type="button" class="undo" onClick=${() => { play('pop'); turn((at + 1) % RUMOUR_LINES.length); }}>غيرها</button></div>
    <${Btn} c="pink" onClick=${() => say({ i: at, to, c })}>${you('ذب[|ي] هاي')}<//>
    <label class="field"><span>${you('لو اكتب[|ي] إشاعة من عند[ك|چ]')}</span><input type="text" maxlength=${LIMITS.rumour} value=${text} onInput=${e => write(e.target.value)} placeholder="شفت واحد يبيع…" /></label>
    <${Btn} c="plain" disabled=${!text.trim()} onClick=${() => say({ text })}>${you('ذب[|ي] اللي كتبت[|ي]ها')}<//><//>`;
}

/* ---------- two in a house ---------- */

function Whisper() {
  const s = mySeat(), [text, write] = useState(''), end = useRef();
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); if (S.unread) set({ unread: false }); }, [S.chat.length]);
  if (!s || s.folk.length < 2) return null;
  const other = s.folk.find(p => p !== meId()), send = async e => { e?.preventDefault(); if (!text.trim()) return; const say = text; write(''); await act('whisper', { text: say }); };
  return html`<${Sheet} title=${line('همس ويه {o}', { o: who(other) })} cls="tall"><div class="chat">${S.chat.length ? S.chat.map((m, i) => html`<p key=${i} class=${m.p === meId() ? 'mine-say' : ''}><bdi>${m.text}</bdi></p>`) : html`<p class="none">محد يسمعكم. توشوشوا.</p>`}<i ref=${end} /></div>
    <div class="quick">${['خلينا نچذب', 'لا تشك[|ين]!', 'گول[|ي] چذّاب', 'عبّر[|ي]ها', `عنده ${CHAR[S.t.cast[0]].name} أكيد`].map(q => bend(q, who(other).g)).map(q => html`<button type="button" key=${q} onClick=${() => { play('whisper'); act('whisper', { text: q }); }}>${q}</button>`)}</div>
    <form class="say-row" onSubmit=${send}><input type="text" maxlength=${LIMITS.whisper} value=${text} onInput=${e => write(e.target.value)} placeholder=${you('اهمس[|ي]…')} aria-label="همس" enterkeyhint="send" /><${Btn} c="violet" onClick=${send}>${you('دز[|ي]')}<//></form><//>`;
}

/* ---------- the room ---------- */

function Me() {
  const p = who(meId()), [d, setD] = useState({ name: p.name, face: p.face }), taken = S.room.people.filter(x => x.id !== meId()).map(x => x.face);
  const done = async () => {
    if (!d.name.trim()) return toast(you('اكتب[|ي] اسم[ك|چ].'));
    const r = await act('profile', d);
    if (r.ok) { const me = { name: r.name, face: r.face }; save('sawalif.me', me); set({ me }); close(); }
  };
  return html`<${Sheet} title=${you('وجه[ك|چ] واسم[ك|چ]')}><${FacePick} me=${d} onChange=${setD} taken=${taken} /><${NameField} me=${d} onChange=${setD} onEnter=${done} /><${Btn} c="yellow" cls="big" onClick=${done}>تمام<//><//>`;
}
function Qr() {
  const q = qrcode(0, 'M');
  q.addData(inviteUrl());
  q.make();
  const n = q.getModuleCount();
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  return html`<${Sheet} title="خلي يصوّره بالكاميرا">
    <svg class="qr" viewBox=${`-2 -2 ${n + 4} ${n + 4}`} role="img" aria-label="باركود الغرفة"><rect x="-2" y="-2" width=${n + 4} height=${n + 4} rx="2" fill="#fff" /><path d=${d} fill="#2D2A32" /></svg>
    <p class="qr-code">أو يكتب الرمز <b dir="ltr">${num(S.room.code)}</b></p><p class="sub center" dir="ltr">${inviteUrl().replace(/^https?:\/\//, '')}</p><//>`;
}
function Words() {
  const [words, setWords] = useState(''), mine = S.room.words ?? [];
  const add = async () => { const r = await act('addWords', { text: words }); if (r.ok) { setWords(''); play('sparkle'); toast(r.n ? `انضافت ${count(r.n, 'كلمة وحدة', 'كلمتين', 'كلمات', 'كلمة')}.` : 'هاي موجودة من زمان.'); } };
  return html`<${Sheet} title="كلمات السالفة">
    <p class="sub">عدنا ١٠٠ كلمة غريبة جاهزة. ضيف كلمات يعرفوها ربعكم.</p>
    <label class="field"><span>كل وحدة بسطر، أو بينهن فارزة</span><textarea rows="4" placeholder=${'شخير حيدر\nسيارة علي\nطبخ أم حسين'} value=${words} onInput=${e => setWords(e.target.value)} /></label>
    <${Btn} c="yellow" disabled=${!words.trim()} onClick=${add}>ضيفها<//>
    ${mine.length > 0 && html`<h3>اللي ضفتوها</h3><div class="mine-words">${mine.map(w => html`<button type="button" key=${w} aria-label=${`امسح ${w}`} onClick=${() => { play('tap'); act('dropWord', { word: w }); }}><bdi>${w}</bdi><${Icon} n="x" /></button>`)}</div>`}<//>`;
}

export function Sheets() {
  const [name, arg] = (S.sheet ?? '').split(':');
  if (name === 'rules') return html`<${Rules} />`;
  if (!S.room) return null;
  switch (name) {
    case 'menu': return html`<${Menu} />`;
    case 'me': return html`<${Me} />`;
    case 'qr': return html`<${Qr} />`;
    case 'words': return isHost() && html`<${Words} />`;
    default:
  }
  if (!S.t) return null;
  switch (name) {
    case 'log': return html`<${Log} />`;
    case 'char': return html`<${CharSheet} id=${arg} />`;
    case 'spy': return S.t.me && html`<${Spy} />`;
    case 'rumour': return S.t.me && html`<${Rumour} />`;
    case 'whisper': return html`<${Whisper} />`;
    default: return null;
  }
}
