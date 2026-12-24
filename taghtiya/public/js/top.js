// The thin bar on top of every screen inside a room.
import { S, set } from './store.js';
import { toggleMute } from './sfx.js';
import { num } from './shared.js';
import { IconBtn, html } from './ui.js';

export const TopBar = ({ children }) => html`<header class="top">
  <${IconBtn} n="menu" label="القائمة" onClick=${() => set({ sheet: 'menu' })} />
  <div class="mid">${children}</div>
  <${IconBtn} n=${S.mute ? 'mute' : 'sound'} label=${S.mute ? 'شغّل الصوت' : 'اكتم الصوت'} onClick=${toggleMute} />
</header>`;

/** Which round, which category. Everybody may know the category. */
export const Where = () => html`<span class="where"><span class="chip" style=${`--c:${S.v.cat.color}`}>${S.v.cat.emoji} ${S.v.cat.name}</span><small>الجولة ${num(S.v.no)}</small></span>`;
