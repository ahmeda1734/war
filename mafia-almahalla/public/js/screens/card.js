// The card. It shows only while a thumb holds it down; whatever happens to the thumb or the phone hides it again.
import { html, useEffect, useLayoutEffect, useRef, useState } from '../../vendor/preact.js';
import { logo } from '../art/look.js';
import { buzz } from '../fx.js';
import { act } from '../net.js';
import { GANGS, ROLES, TEAMS } from '../shared/roles.js';
import { bend } from '../shared/say.js';
import { play } from '../sfx.js';
import { S, auto, myself, seat, set } from '../store.js';
import { Done, Icon, Mug, Name, Scene, cls, picture } from '../ui.js';
import { Forge, forged } from './fake.js';

/** Whom somebody with this card knows. */
function Known({ r, kin, bond, g }) {
  const names = kin.map(seat).filter(Boolean), tied = bond && seat(bond), head = { mafia: 'المافيا:', detective: 'المحقق:' }[r.knows] ?? bend('ربع[ك|چ]:', g);
  return html`${names.length ? html`<small>${head}</small> ${names.map((s, i) => html`${i ? '، ' : ''}<${Name}>${s.name}<//>`)}`
    : html`<small>${bend(r.kin ? 'إنت[|ي] وحد[ك|چ]، بلا ربع.' : r.knows ? 'محد. طلعت[|ي] بلا فايدة.' : 'ما تعرف[|ين] أحد. الكل مشبوه.', g)}</small>`}${tied && html`<br /><small>${bend('مربوط[|ة] ويه', g)}</small> <${Name}>${tied.name}<//>`}`;
}

/** The front of a card, big. From across the room all of them look the same: the same frame, the same rows; only the words differ. */
export function Front({ role, gang, kin = [], bond, fresh, g = 'm' }) {
  const r = ROLES[role];
  return html`<div class="front">
    <${Scene} role=${role} way="card" />
    ${fresh && html`<b class="fresh">تبدّلت!</b>`}
    <div class="slip">
      <h2>${r.name}</h2>
      <p class="side">${gang ? GANGS[gang] : TEAMS[r.team].side}<span><${Icon} is=${r.when === 'night' ? 'moon' : 'sun'} />${bend(r.when === 'night' ? 'شغل[ك|چ] بالليل' : 'شغل[ك|چ] بالنهار', g)}</span></p>
      <p class="what">${bend(r.what, g)}</p>
      <p class="kin"><${Known} r=${r} kin=${kin} bond=${bond} g=${g} /></p>
    </div>
  </div>`;
}

export const Back = () => html`<div class="back"><img src=${picture('logo', logo)} alt="" draggable=${false} /><b>سرّي</b></div>`;

/** The card lies there this long before it turns. A quick press shows nothing, so two of them can ask for the forged one. */
const REST = 220, TWICE = 520;
/**
 * Hold to look. `children(shown, thumb)` draws the card: `thumb` is down at once, `shown` is false, 'real' or 'fake'.
 * The pressing place is below the card, so the hand does not cover it.
 */
export function Hold({ label, is = 'hold', children }) {
  const [thumb, feel] = useState(false), [shown, show] = useState(false), last = useRef({ from: -1e4, quick: false, t: 0 }).current;
  const { card } = S.v;
  // The thumb slid away, a call came in, the phone was locked. These listen all the time: attached only once the card
  // is open, they would miss a quick tap on a slow phone, and the card would stay open for everybody.
  useLayoutEffect(() => {
    const up = () => { clearTimeout(last.t); last.quick = performance.now() - last.from < REST; feel(false); show(false); };
    const ways = [[window, 'pointerup'], [window, 'pointercancel'], [window, 'blur'], [window, 'pagehide'], [document, 'visibilitychange'], [window, 'keyup']];
    ways.forEach(([t, e]) => t.addEventListener(e, up));
    return () => { clearTimeout(last.t); ways.forEach(([t, e]) => t.removeEventListener(e, up)); };
  }, []);
  useEffect(() => {
    if (!shown) return;
    play('flip');
    let told = shown === 'fake'; // only a look at the real one is a look
    const at = performance.now(), seen = () => { if (!told) { told = true; act('seen'); } }, t = setTimeout(seen, 250);
    return () => { clearTimeout(t); if (performance.now() - at > 200) seen(); play('unflip'); }; // a slow phone's clock may be late
  }, [shown]);
  if (!card) return null;
  const down = () => {
    const now = performance.now(), which = last.quick && now - last.from < TWICE && forged() ? 'fake' : 'real';
    Object.assign(last, { from: now, quick: false });
    clearTimeout(last.t);
    last.t = setTimeout(() => show(which), REST);
    if (S.toast) set({ toast: null }); // nothing may lie on the card
    feel(true);
    buzz(10);
  };
  return html`${children(shown, thumb)}<button type="button" class=${cls('hold', thumb && 'down')} aria-label=${`${label}: اضغط وامسك`} onPointerDown=${e => { if (e.button > 0) return; e.preventDefault(); down(); }} onContextMenu=${e => e.preventDefault()}
    onKeyDown=${e => { if ([' ', 'Enter'].includes(e.key)) { e.preventDefault(); if (!e.repeat) down(); } }}><${Icon} is=${is} /><span>${label}</span></button>`;
}

/** The card as a thing that turns over. A front is only in the page while it is held. */
export function Flip({ shown, thumb }) {
  const [front, keep] = useState(null), fresh = useRef(false), now = shown || front;
  if (shown === 'real' && S.v.card.fresh) fresh.current = true; // stays for the whole look, though the server hears of it after a moment
  if (!now) fresh.current = false;
  useEffect(() => {
    if (shown) return keep(shown);
    const t = setTimeout(() => keep(null), 260); // after it has turned back
    return () => clearTimeout(t);
  }, [shown]);
  const card = now === 'fake' ? forged() : S.v.card;
  return html`<div class=${cls('flip', shown && 'open', thumb && 'lift')}><div class="turning"><${Back} />${now && card && html`<${Front} ...${card} fresh=${now === 'real' && fresh.current} g=${myself()?.g} />`}</div></div>`;
}

export function Cards() {
  const a = auto(), hint = a?.done ? html`شفتها. خلصوا <${Done} />، وننتظر الباقين.` : 'خلي ظهرك للحايط، وشوف ورقتك وحدك.';
  return html`<main class="page deal"><header class="top"><h1>توزّع الورق</h1><${Forge} /></header>
    <${Hold} label="اضغط وامسك">${(shown, thumb) => html`<${Flip} shown=${shown} thumb=${thumb} /><p class="hint">${shown ? 'ارفع إصبعك وتختفي' : hint}</p>`}<//>
  </main>`;
}

/** Somebody who walked in during a game. */
export const Late = () => html`<main class="page deal"><header class="top"><h1>اللعبة ماشية</h1></header><${Mug} face="0000" mood="smug" /><p class="hint">${auto() ? 'وصلت متأخر. تفرّج عليهم الصبح، والجاية إلك.' : 'وصلت متأخر. الجاية إلك، إلا إذا الحكم نطاك ورقة هسه.'}</p></main>`;
