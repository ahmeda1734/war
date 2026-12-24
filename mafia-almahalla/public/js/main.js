// Decides which screen is up, and does what has to happen when the server says something new.
import { html, render } from '../vendor/preact.js';
import { heard, seated, takeBack } from './net.js';
import { S, isHost, isRef, onChange, set, tab } from './store.js';
import { Btn } from './ui.js';
import { Cards, Late } from './screens/card.js';
import { Day, Fall, Over, Paper } from './screens/day.js';
import { CodeSheet, Door, Home, Returning, Studio } from './screens/home.js';
import { BotsSheet, GuestSheet, Lobby, RefSheet } from './screens/lobby.js';
import { Night } from './screens/night.js';
import { AllSheet, ManSheet, RefCards, RefDay, RefNight, WinSheet } from './screens/referee.js';
import { HowSheet, Menu, RoleSheet, RolesSheet } from './screens/sheets.js';

const SHEETS = { code: CodeSheet, how: HowSheet, role: RoleSheet, roles: RolesSheet, menu: Menu, guest: GuestSheet, ref: RefSheet, bots: BotsSheet, man: ManSheet, all: AllSheet, win: WinSheet };
const PLAYER = { cards: Cards, day: Day, over: Over, lobby: Lobby }, LEADER = { cards: RefCards, night: RefNight, day: RefDay, over: Over, lobby: Lobby };

function screen() {
  const { v } = S;
  if (!v) {
    // coming back in the middle of the night: the same dark screen as everybody
    const dark = tab.get('dark');
    if (dark && seated()) return html`<${Night} ...${dark} />`;
    if (seated()) return html`<${Returning} />`;
    return S.studio ? html`<${Studio} />` : S.door ? html`<${Door} />` : html`<${Home} />`;
  }
  if (S.studio) return html`<${Studio} />`;
  if (isRef()) return html`<${LEADER[v.phase]} />`;
  if (v.phase === 'night') return html`<${Night} n=${v.n} code=${v.code} lost=${v.lost} boss=${isHost()} />`;
  if (v.phase === 'cards' && !v.card) return html`<${Late} />`;
  return html`<${PLAYER[v.phase]} />`;
}

function App() {
  const { sheet, show, toast, link, v } = S, Page = sheet && SHEETS[sheet.is];
  if (link === 'taken') return html`<main class="page taken"><h1>انفتحت بشاشة ثانية</h1><p class="hint">مكانك مفتوح بتبويب لو موبايل ثاني.</p><${Btn} big on=${takeBack}>رجّعها هنا<//></main>`;
  return html`${screen()}
    ${show && v && v.phase === 'day' && (show.is === 'paper' ? html`<${Paper} />` : html`<${Fall} key=${show.id} ...${show} />`)}
    ${Page && html`<${Page} key=${sheet.is} ...${sheet} />`}
    ${link === 'off' ? html`<p class="lost" role="status">النت راح يجيب صمون. دا نرجّعه…</p>` : v?.lost && v.phase !== 'night' && html`<p class="lost" role="status">الحكم اختفى، موبايله انقطع.${isHost() ? ' إذا طوّل: القائمة، وگف اللعبة.' : ''}</p>`}
    ${toast && html`<p class="toast" role="status" key=${toast.id}>${toast.text}</p>`}`;
}

const root = document.getElementById('app');
root.replaceChildren(); // the words that stood here while this file was on its way
const draw = () => {
  document.documentElement.dataset.at = S.v ? (S.v.phase === 'night' && !isRef() ? 'dark' : S.v.phase) : tab.get('dark') && seated() ? 'dark' : 'home';
  render(html`<${App} />`, root);
};
onChange(draw);

heard.add((v, old) => {
  const lead = v.ref === v.me;
  tab.set('dark', v.phase === 'night' && !lead ? { n: v.n, code: v.code } : null);
  // what was open belongs to the phase before; at night no phone may show anything of its own
  if (v.phase !== old?.phase) {
    scrollTo(0, 0);
    set({ sheet: null, show: null, studio: null, ...(v.phase === 'night' && !lead ? { toast: null } : {}) });
  }
  if (v.phase === 'day') {
    const paper = `${v.code}/${v.games}/${v.n}`;
    if (tab.get('read') !== paper) { tab.set('read', paper); set({ show: { is: 'paper' } }); }
    else if (old?.phase === 'day' && old.n === v.n) {
      const s = v.seats.find(s => s.dead && s.dead !== 'night' && !old.seats.find(o => o.id === s.id)?.dead);
      if (s) set({ show: { is: 'fall', id: s.id, how: s.dead }, sheet: null });
    }
  }
  awake();
});

/* The screen stays on where a game depends on it. */
let lock = null;
async function awake() {
  const { v } = S, want = v && !document.hidden && !['lobby', 'over'].includes(v.phase) && (isRef() || v.phase !== 'day' || v.timer?.run);
  try {
    if (want && (!lock || lock.released)) lock = await navigator.wakeLock?.request('screen');
    else if (!want && lock) { await lock.release(); lock = null; }
  } catch { /* an old phone, or its battery is low */ }
}
document.addEventListener('visibilitychange', awake);

// a long press belongs to the card, not to the menu of the phone
document.addEventListener('contextmenu', e => { if (!e.target.closest?.('input')) e.preventDefault(); });

draw();
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
