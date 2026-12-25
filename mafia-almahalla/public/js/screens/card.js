// The card. It shows only while a thumb holds it down; whatever happens to the thumb or the phone hides it again.
import { html, useEffect, useLayoutEffect, useRef, useState } from '../../vendor/preact.js';
import { logo } from '../art/look.js';
import { buzz } from '../fx.js';
import { act } from '../net.js';
import { GANGS, ROLES, TEAMS } from '../shared/roles.js';
import { bend } from '../shared/say.js';
import { play } from '../sfx.js';
import { S, myself, seat } from '../store.js';
import { Icon, Mug, Name, Scene, cls, picture } from '../ui.js';

/** The front of a card, big. From across the room all of them look the same: the same frame, the same rows; only the words differ. */
export function Front({ role, gang, kin = [], fresh, g = 'm' }) {
  const r = ROLES[role];
  return html`<div class="front">
    <${Scene} role=${role} way="card" />
    ${fresh && html`<b class="fresh">تبدّلت!</b>`}
    <div class="slip">
      <h2>${r.name}</h2>
      <p class="side">${gang ? GANGS[gang] : TEAMS[r.team].side}<span><${Icon} is=${r.when === 'night' ? 'moon' : 'sun'} />${bend(r.when === 'night' ? 'شغل[ك|چ] بالليل' : 'شغل[ك|چ] بالنهار', g)}</span></p>
      <p class="what">${bend(r.what, g)}</p>
      <p class="kin">${!r.kin ? html`<small>${bend('ما تعرف[|ين] أحد. الكل مشبوه.', g)}</small>` : kin.length ? html`<small>${bend('ربع[ك|چ]:', g)}</small> ${kin.map(seat).filter(Boolean).map((s, i) => html`${i ? '، ' : ''}<${Name}>${s.name}<//>`)}` : html`<small>${bend('إنت[|ي] وحد[ك|چ]، بلا ربع.', g)}</small>`}</p>
    </div>
  </div>`;
}

export const Back = () => html`<div class="back"><img src=${picture('logo', logo)} alt="" draggable=${false} /><b>سرّي</b></div>`;

/**
 * Hold to look. `children(shown)` draws the card; the pressing place is below it, so the hand does not cover it.
 */
export function Hold({ label, is = 'hold', children }) {
  const [down, press] = useState(false);
  const { card } = S.v;
  // The thumb slid away, a call came in, the phone was locked. These listen all the time: attached only once the card
  // is open, they would miss a quick tap on a slow phone, and the card would stay open for everybody.
  useLayoutEffect(() => {
    const up = () => press(false);
    const ways = [[window, 'pointerup'], [window, 'pointercancel'], [window, 'blur'], [window, 'pagehide'], [document, 'visibilitychange'], [window, 'keyup']];
    ways.forEach(([t, e]) => t.addEventListener(e, up));
    return () => ways.forEach(([t, e]) => t.removeEventListener(e, up));
  }, []);
  useEffect(() => {
    if (!down) return;
    buzz(10);
    play('flip');
    let told = false;
    const at = performance.now(), seen = () => { if (!told) { told = true; act('seen'); } }, t = setTimeout(seen, 450);
    return () => { clearTimeout(t); if (performance.now() - at > 400) seen(); play('unflip'); }; // a slow phone's clock may be late
  }, [down]);
  if (!card) return null;
  const start = e => { if (e.button > 0) return; e.preventDefault(); press(true); };
  return html`${children(down)}<button type="button" class=${cls('hold', down && 'down')} aria-label=${`${label}: اضغط وامسك`} onPointerDown=${start} onContextMenu=${e => e.preventDefault()}
    onKeyDown=${e => { if ([' ', 'Enter'].includes(e.key)) { e.preventDefault(); if (!e.repeat) press(true); } }}><${Icon} is=${is} /><span>${label}</span></button>`;
}

/** The card as a thing that turns over. The front is only in the page while it is held. */
export function Flip({ shown }) {
  const [front, keep] = useState(false), fresh = useRef(false);
  if (shown && S.v.card.fresh) fresh.current = true; // stays for the whole look, though the server hears of it after a moment
  if (!shown && !front) fresh.current = false;
  useEffect(() => {
    if (shown) return keep(true);
    const t = setTimeout(() => keep(false), 260); // after it has turned back
    return () => clearTimeout(t);
  }, [shown]);
  return html`<div class=${cls('flip', shown && 'open')}><div class="turning"><${Back} />${(shown || front) && html`<${Front} ...${S.v.card} fresh=${fresh.current} g=${myself()?.g} />`}</div></div>`;
}

export function Cards() {
  return html`<main class="page deal"><header class="top"><h1>توزّع الورق</h1></header>
    <${Hold} label="اضغط وامسك">${shown => html`<${Flip} shown=${shown} /><p class="hint">${shown ? 'ارفع إصبعك وتختفي' : 'خلي ظهرك للحايط، وشوف ورقتك وحدك.'}</p>`}<//>
  </main>`;
}

/** Somebody who walked in during a game. */
export const Late = () => html`<main class="page deal"><header class="top"><h1>اللعبة ماشية</h1></header><${Mug} face="0000" mood="smug" /><p class="hint">وصلت متأخر. الجاية إلك، إلا إذا الحكم نطاك ورقة هسه.</p></main>`;
