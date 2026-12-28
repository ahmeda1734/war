// Decides which screen is up, and does what has to happen when the server says something new.
import { html, render } from '../vendor/preact.js';
import { air } from './air.js';
import { stage } from './fx.js';
import { heard, seated, takeBack } from './net.js';
import { S, isDark, isHost, isRef, nth, onChange, set, tab } from './store.js';
import { setMute } from './sfx.js';
import { Btn } from './ui.js';
import { AutoNight, Count, Vote } from './screens/auto.js';
import { Cards, Late } from './screens/card.js';
import { Day, Fall, Over, Paper, falling } from './screens/day.js';
import { ForgeSheet } from './screens/fake.js';
import { CodeSheet, Door, Home, Returning, Studio } from './screens/home.js';
import { JobSheet } from './screens/job.js';
import { BotsSheet, CastSheet, GuestSheet, Lobby, RefSheet } from './screens/lobby.js';
import { Lit, Night } from './screens/night.js';
import { AllSheet, ManSheet, RefCards, RefDay, RefNight, WinSheet } from './screens/referee.js';
import { ShareSheet } from './screens/share.js';
import { HowSheet, Menu, RoleSheet, RolesSheet } from './screens/sheets.js';

const SHEETS = { code: CodeSheet, share: ShareSheet, how: HowSheet, role: RoleSheet, roles: RolesSheet, menu: Menu, forge: ForgeSheet, job: JobSheet, cast: CastSheet, guest: GuestSheet, ref: RefSheet, bots: BotsSheet, man: ManSheet, all: AllSheet, win: WinSheet };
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
  if (v.auto && v.phase === 'night') return html`<${AutoNight} key=${v.n} />`;
  if (v.auto && v.phase === 'day') return html`<${{ vote: Vote, count: Count }[v.auto.stage] ?? Day} />`;
  if (v.phase === 'night') return isDark() ? html`<${Night} n=${nth(v)} code=${v.code} lost=${v.lost} boss=${isHost()} done=${v.done} live />` : html`<${Lit} />`;
  if (v.phase === 'cards' && !v.card) return html`<${Late} />`;
  return html`<${PLAYER[v.phase]} />`;
}

function App() {
  const { sheet, show, toast, link, v } = S, Page = sheet && SHEETS[sheet.is];
  if (link === 'taken') return html`<main class="page taken"><h1>انفتحت بشاشة ثانية</h1><p class="hint">مكانك مفتوح بتبويب لو موبايل ثاني.</p><${Btn} big on=${takeBack}>رجّعها هنا<//></main>`;
  return html`${screen()}
    ${show && v?.phase === 'day' && (show.is === 'paper' ? html`<${Paper} />` : html`<${Fall} key=${show.id} ...${show} />`)}
    ${Page && html`<${Page} key=${sheet.is} ...${sheet} />`}
    ${link === 'off' ? html`<p class="lost" role="status">النت راح يجيب صمون. دا نرجّعه…</p>` : v?.lost && v.phase !== 'night' && html`<p class="lost" role="status">الحكم اختفى، موبايله انقطع.${isHost() ? ' إذا طوّل: القائمة، وگف اللعبة.' : ''}</p>`}
    ${toast && html`<p class="toast" role="status" key=${toast.id}>${toast.text}</p>`}`;
}

setMute(S.mute);
const root = document.getElementById('app'), bar = document.querySelector('meta[name=theme-color]');
root.replaceChildren(); // the words that stood here while this file was on its way
const draw = () => {
  document.documentElement.dataset.at = S.v ? (isDark() ? 'dark' : S.v.phase) : tab.get('dark') && seated() ? 'dark' : 'home';
  render(html`<${App} />`, root);
  // the phone's own strip above the page goes on in the colour of its upper edge
  const page = [...root.querySelectorAll('main, .show')].at(-1), edge = getComputedStyle(page).getPropertyValue('--edge').trim();
  document.documentElement.style.setProperty('--edge', edge);
  bar.content = edge;
};
onChange(draw);

/* A thumb is quicker than the eye. Two presses in the same place within half a second are one, and a press on a page that
   came up a moment ago was meant for the page before. Where every press counts there is `data-quick`. */
let last = { x: 0, y: 0, at: -1e4 }, turned = -1e4;
const turn = patch => { turned = performance.now(); set(patch); };
document.addEventListener('click', e => {
  const { clientX: x, clientY: y, timeStamp: at } = e, gap = at - last.at;
  // no `detail`, or quicker than any thumb: keys, or a label that passes its press on to its switch
  const again = e.detail > 0 && gap > 40 && gap < 450 && Math.hypot(x - last.x, y - last.y) < 32;
  last = { x, y, at };
  if ((!again && performance.now() - turned > 350) || e.target.closest?.('input,[data-quick]')) return;
  e.preventDefault();
  e.stopPropagation();
}, true);

heard.add((v, old) => {
  const lead = v.ref === v.me, dark = v.phase === 'night' && !lead && !v.auto;
  tab.set('dark', dark ? { n: nth(v), code: v.code } : null);
  // what was open belongs to the phase before; at night no phone may show anything of its own
  if (v.phase !== old?.phase || v.auto?.stage !== old?.auto?.stage) {
    scrollTo(0, 0);
    turn({ sheet: null, show: null, studio: null, lit: false, ...(dark ? { toast: null } : {}) });
  } else if (v.lost && S.lit) set({ lit: false }); // when the referee is back nobody's phone may light up by itself
  if (v.phase === 'day') {
    const paper = `${v.code}/${v.games}/${v.n}`;
    if (tab.get('read') !== paper) { tab.set('read', paper); turn({ show: { is: 'paper' } }); }
    else if (old?.phase === 'day' && old.n === v.n && !v.auto) { // without a referee the counting shows it (auto.js)
      const fell = v.news.filter(x => x.how !== 'night' && !old.news.some(o => o.id === x.id)), saved = v.seats.find(s => s.open && !old.seats.find(o => o.id === s.id)?.open);
      if (fell.length || saved) turn({ show: fell.length ? falling(fell) : { is: 'fall', id: saved.id, how: 'prince' }, sheet: null });
    }
  }
  air(v, old);
  // the referee's phone is the loudspeaker of the game; without one everybody hears his own
  if (old && (lead || v.auto) && v.phase !== old.phase) { if (v.phase === 'cards') stage('deal', { n: v.seats.length - 1 }); else if (v.phase === 'night') stage('nightfall'); else if (v.phase === 'day' && old.phase === 'night') stage('dawn'); }
  if (old && v.phase === 'lobby' && isHost() && v.seats.length > old.seats?.length) stage('join', { n: v.seats.length - 1, gain: 0.8 });
  awake();
});

/* The screen stays on where a game depends on it. */
let lock = null;
async function awake() {
  const { v } = S, want = v && !document.hidden && !['lobby', 'over'].includes(v.phase) && (isRef() || v.auto || v.phase !== 'day' || v.timer?.run);
  try {
    if (want && (!lock || lock.released)) lock = await navigator.wakeLock?.request('screen');
    else if (!want && lock) { await lock.release(); lock = null; }
  } catch { /* an old phone, or its battery is low */ }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) set({ lit: false }); awake(); }); // put away is dark again

// a long press belongs to the card, not to the menu of the phone
document.addEventListener('contextmenu', e => { if (!e.target.closest?.('input')) e.preventDefault(); });

draw();
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
