// Puts the right screen in front of the player.
import { render } from '../vendor/preact.js';
import { bars, lockup } from './brand.js';
import { throwThing } from './fx.js';
import { Home } from './home.js';
import { LOST, WAKING } from './lines.js';
import { bend } from './shared.js';
import { Lobby } from './lobby.js';
import { heard, sock, takeBack } from './net.js';
import { Ask, CardScreen, Free, PeekCard, Vote } from './round.js';
import { Over, Score } from './score.js';
import { play } from './sfx.js';
import { Sheets } from './sheets.js';
import { Count, Guess, Reveal, Verdict } from './show.js';
import { G, S, Y, set, toast, useStore, who } from './store.js';
import { Btn, Mirror, Tray, html, raw, useEffect, useEvery, useState } from './ui.js';

const PHASES = { lobby: Lobby, card: CardScreen, ask: Ask, free: Free, vote: Vote, count: Count, reveal: Reveal, guess: Guess, verdict: Verdict, score: Score, over: Over };

/** «دا نصحّي اللعبة…»: the free server naps when nobody plays and needs up to a minute to get up. */
function Waking() {
  const n = useEvery(2600);
  return html`<main class="screen waking"><div class="mid-fill">
    <div class="hero snore" dangerouslySetInnerHTML=${raw(lockup('sleep'))} />
    <h1>دا نصحّي اللعبة…</h1><p class="say" key=${n}>${WAKING[n % WAKING.length]}</p><p class="sub">أول مرة تاخذ دقيقة بالأكثر.</p></div></main>`;
}

/** The connection dropped in the middle: the one moment the game's name is about you. */
function Lost() {
  const n = useEvery(3000);
  return html`<div class="lost" role="alert"><div class="big-bars" dangerouslySetInnerHTML=${raw(bars({ look: 'out', out: 4 }))} />
    <h1>${Y('هسه إنت الفاصل!', 'هسه إنتي الفاصلة!')}</h1><p class="say" key=${n}>${bend(LOST[n % LOST.length], Y('m', 'f'))}</p><p class="sub">دا نرجّعك لمكانك.</p></div>`;
}

function App() {
  useStore();
  const [slow, setSlow] = useState(false);
  // a quick blink of the network is nobody's business; a long one gets a screen
  useEffect(() => {
    if (S.link === 'on') { setSlow(false); return; }
    const h = setTimeout(() => setSlow(true), S.link === 'boot' ? 900 : 2200);
    return () => clearTimeout(h);
  }, [S.link]);
  if (S.link === 'taken') {
    return html`<main class="screen waking"><div class="mid-fill"><div class="big-bars" dangerouslySetInnerHTML=${raw(bars())} /><h1>مكانك مفتوح بشاشة ثانية</h1><p class="sub">كل لاعب إله شاشة وحدة.</p><${Btn} c="yellow" cls="big" onClick=${takeBack}>ارجع هنا<//></div></main>`;
  }
  if (S.link !== 'on' && !S.v) return slow ? html`<${Waking} />` : html`<main class="screen" />`;
  const v = S.v, Screen = v ? PHASES[v.phase] : Home;
  return html`<${Screen} key=${v ? `${v.phase}${v.no ?? ''}${v.vote?.no ?? v.count?.no ?? ''}` : 'home'} />
    <${Tray} /><${Sheets} /><${PeekCard} /><${Mirror} />
    ${S.link === 'off' && slow && html`<${Lost} />`}
    <div class="toasts" role="status">${S.toasts.map(t => html`<div key=${t.id}>${t.text}</div>`)}</div>
    <div class="sr" aria-live="polite">${v?.phase === 'ask' ? `${who(v.turn.a).name} ${G(who(v.turn.a), 'يسأل', 'تسأل')} ${who(v.turn.b).name}` : ''}</div>`;
}

/* ---------- what the server says in passing ---------- */

sock.on('fx', e => {
  if (e.t === 'toast') toast(e.text);
  if (e.t === 'throw') throwThing(e);
});
heard.add((v, old) => {
  if (old && v.phase === 'lobby' && v.players.length !== old.players.length) play(v.players.length > old.players.length ? 'join' : 'bye', v.players.length);
  if (old?.phase !== v.phase) set({ sheet: S.sheet === 'menu' || S.sheet === 'rules' ? S.sheet : null, aim: null });
});

/* ---------- the phone itself ---------- */

let lock = null;
/** Keeps the screen lit during a game: a dark phone misses the vote. */
async function stayAwake() {
  if (document.hidden || !S.v || (lock && !lock.released)) return;
  try { lock = await navigator.wakeLock?.request('screen'); } catch { /* battery saver says no */ }
}
addEventListener('pointerup', stayAwake, { passive: true });
document.addEventListener('visibilitychange', stayAwake);
document.addEventListener('gesturestart', e => e.preventDefault());
// iPhones leave the page pushed up after the keyboard goes away
addEventListener('focusout', () => setTimeout(() => { if (!/INPUT|TEXTAREA/.test(document.activeElement?.tagName)) scrollTo(0, 0); }, 60));
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('/sw.js').catch(() => {});

render(html`<${App} />`, document.getElementById('app'));
document.documentElement.classList.add('ready');
