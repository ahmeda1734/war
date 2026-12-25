// What can be thrown: four things to choose from, how many are left today, and the button for silence.
import { html } from '../../vendor/preact.js';
import { aim } from '../air.js';
import { ARMS } from '../lines.js';
import { act } from '../net.js';
import { num } from '../shared/say.js';
import { play, setMute } from '../sfx.js';
import { S, save, set, toast } from '../store.js';
import { IBtn, Thing, cls } from '../ui.js';

export function silence() {
  const mute = !S.mute;
  save('mute', mute);
  setMute(mute);
  set({ mute });
  if (!mute) play('tap');
}
export const Mute = () => html`<${IBtn} is=${S.mute ? 'mute' : 'sound'} label=${S.mute ? 'رجّع الصوت' : 'اكتم الصوت'} on=${silence} />`;

/** Counted only during the day; the server says how many are left. */
const left = () => S.v.arms ?? Infinity;
let last = -1e4;
export function hurl(id, what = S.arm) {
  if (id === S.v.me) return toast('على نفسك؟ وفّرها لغيرك.');
  if (left() < 1) return toast('خلصن رمياتك. باچر إلك غيرهن.');
  if (performance.now() - last < 620) return; // the server would not count it either
  last = performance.now();
  set({ arm: what });
  aim(id);
  play('tap');
  act('throw', { id, what });
}

/** With `at` (a player) a press throws at once. Without it the press chooses, and the next press on a face throws. */
export function Arms({ at }) {
  const n = left();
  return html`<div class=${cls('arms', n <= 0 && 'empty')} role=${at ? 'group' : 'radiogroup'} aria-label="شنو تشمر؟" data-quick>
    ${Object.entries(ARMS).map(([k, name]) => html`<button type="button" key=${k} role=${at ? undefined : 'radio'} aria-checked=${at ? undefined : S.arm === k} class=${cls(!at && S.arm === k && 'on')} aria-label=${name} data-arm=${k} onClick=${() => { if (at) hurl(at, k); else { set({ arm: k }); play('tap'); } }}><${Thing} is=${k} /><small>${name}</small></button>`)}
    ${n < Infinity && html`<b class="left" aria-label=${`باقيلك ${num(n)}`}>${num(n)}</b>`}
  </div>`;
}
