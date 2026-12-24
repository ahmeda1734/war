// The thin bar on top of every screen inside a room.
import { set } from './store.js';
import { IconBtn, MuteBtn, html } from './ui.js';

export const TopBar = ({ children, cls = '' }) => html`<header class=${`top ${cls}`}>
  <${IconBtn} n="menu" label="القائمة" onClick=${() => set({ sheet: 'menu' })} />
  <div class="mid">${children}</div>
  <${MuteBtn} />
</header>`;
