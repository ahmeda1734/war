// Puts the right screen in front of the player, and the right sound under it.
import { render } from '../vendor/preact.js';
import { head, lockup } from '../art/logo.js';
import { Flip } from './flip.js';
import { asked, dinars, putAway, throwThing } from './fx.js';
import { Home } from './home.js';
import { LOST, WAKING, logLine } from './lines.js';
import { Lobby } from './lobby.js';
import { hallway, heard, sock, takeBack } from './net.js';
import { Over } from './over.js';
import { Panel, drain } from './panel.js';
import { buzz, drum, hush, play, setMute } from './sfx.js';
import { Sheets } from './sheets.js';
import { S, colorOf, meId, set, useStore, who, you } from './store.js';
import { Street, lit } from './street.js';
import { Mirror, Tray } from './throw.js';
import { TopBar } from './top.js';
import { Btn, html, raw, useEffect, useEvery, useMemo, useState } from './ui.js';

/* ---------- a round ---------- */

/** The last thing that happened, in one line; behind it the whole list. */
function Ticker() {
  const i = S.log.length - 1, e = S.log[i];
  return html`<button type="button" class=${`ticker ${e?.k === 'rumour' ? 'rumour' : ''}`} aria-label="سجل المحلة" onClick=${() => { play('tap'); set({ sheet: 'log' }); }}><span key=${i}>${e ? logLine(e) : 'بدت الطرة. اچذبوا براحتكم.'}</span></button>`;
}
/** One clock for everything, always in the same place. */
function Clock() {
  const P = S.t.phase, d = useMemo(drain, [P.n, S.at]), runs = !['deal', 'flip', 'burn', 'done', 'left', 'over'].includes(P.name);
  return html`<i class="clock" data-s="bank" style=${`--c:${colorOf(lit())}`}>${runs && html`<b key=${P.n} style=${d} />`}</i>`;
}
const Play = () => html`<main class=${`screen play ${S.t.box === undefined ? '' : 'sided'}`}><${TopBar}><${Ticker} /><//><${Street} /><${Clock} /><${Panel} /></main>`;

/* ---------- waiting for the server ---------- */

/** «دا نصحّي المنطقه…»: the free server naps when nobody plays and needs up to a minute to get up. */
function Waking() {
  const n = useEvery(2600);
  return html`<main class="screen waking"><div class="mid-fill">
    <div class="hero snore" dangerouslySetInnerHTML=${raw(lockup('sleep'))} />
    <h1>دا نصحّي المنطقه…</h1><p class="big-p" key=${n}>${WAKING[n % WAKING.length]}</p><p class="sub">أول مرة تاخذ دقيقة بالأكثر.</p></div></main>`;
}
function Lost() {
  const n = useEvery(3000);
  return html`<div class="lost" role="alert"><div class="mascot" dangerouslySetInnerHTML=${raw(head('cry', 5))} />
    <h1>انگطع الخط!</h1><p class="big-p" key=${n}>${LOST[n % LOST.length]}</p><p class="sub">${S.room ? you('دا نرجّع[ك|چ] لمكان[ك|چ] وبنفس ورق[ك|چ].') : 'دا نحاول نرجع.'}</p></div>`;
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
    return html`<main class="screen waking"><div class="mid-fill"><div class="mascot" dangerouslySetInnerHTML=${raw(head('look', 2))} /><h1>${you('مكان[ك|چ] مفتوح بشاشة ثانية')}</h1><p class="sub">كل لاعب إله شاشة وحدة.</p><${Btn} c="yellow" cls="big" onClick=${takeBack}>${you('ارجع[|ي] هنا')}<//></div></main>`;
  }
  if (S.link !== 'on' && !S.room) return slow ? html`<${Waking} />` : html`<main class="screen" />`;
  const r = S.room, P = S.t?.phase;
  const screen = !r ? html`<${Home} />` : r.stage === 'lobby' ? html`<${Lobby} />` : !S.t ? html`<main class="screen" />` : P.name === 'over' ? html`<${Over} key=${`o${r.round}`} />` : html`<${Play} key="play" />${P.name === 'flip' && html`<${Flip} key=${P.n} />`}`;
  return html`${screen}<${Tray} /><${Sheets} /><${Mirror} />
    ${S.link === 'off' && slow && html`<${Lost} />`}
    <div class="toasts" role="status">${S.toasts.map(t => html`<div key=${t.id}>${t.text}</div>`)}</div>
    <div class="sr" aria-live="polite">${S.log.length ? logLine(S.log.at(-1)) : ''}</div>`;
}

/* ---------- what every moment sounds like ---------- */

const NOISE = { steal: 'sneak', fly: 'wings', kept: 'hmm', swap: 'flip', stopped: 'boo', match: 'flip', cross: 'clatter', drag: 'clatter', box: 'sparkle', left: 'bye' };
heard.add((t, old, fresh) => {
  const P = t.phase, late = t.t > 900, me = t.me?.seat, mine = P.seat !== undefined && P.seat === me;
  if (!fresh) return;
  hush();
  const news = S.log.slice(t.log.from), sheets = ['menu', 'rules', 'log', 'whisper', 'spy', 'rumour', 'me', 'qr'];
  if (S.sheet && !sheets.includes(S.sheet)) set({ sheet: null });
  if (asked()) putAway();
  if (P.name === 'flip') set({ aim: null });
  if ((mine || (P.who?.includes(me) && P.aimed)) && ['turn', 'lose', 'show', 'judge', 'swap', 'match', 'block'].includes(P.name)) set({ sheet: null, aim: null });
  requestAnimationFrame(() => dinars(P.flow));
  if (news.some(e => e.k === 'rumour')) play('whisper');
  if (P.name === 'doubt') return void drum(P.ms, t.t);
  if (late) return;
  switch (P.name) {
    case 'deal': play('deal', t.seats.length * 2); break;
    case 'turn': if (mine && t.me.decider === meId()) { play('turn'); buzz(60); } else play('tick'); break;
    case 'salfa': if (mine) play('sparkle'); else play('say', { face: who(P.claim.person).face, seed: t.turns }); break;
    case 'block': if (P.aimed && P.who.includes(me)) { play('gasp'); buzz([60, 40, 60]); } else play('hmm', who(P.act.person).face); break;
    case 'shield': play('coin', 3); break;
    case 'lose': if (mine) { play('sad'); buzz([120, 60, 200]); } break;
    case 'show': if (mine) { play('gasp'); buzz(60); } break;
    case 'judge': case 'swap': case 'match': play(mine ? 'flip' : 'hmm', who(P.act.person).face); break;
    case 'burn': play(P.why === 'hit' ? 'punch' : 'burn'); if (P.out) setTimeout(() => play('shutter'), 900); if (mine) buzz([200, 80, 200]); break;
    case 'done': case 'left': { const e = news.findLast(x => NOISE[x.k]); if (e) play(NOISE[e.k], e.p && who(e.p).face); break; }
    default:
  }
});
hallway.add((r, old) => {
  if (old && r.stage === 'lobby' && old.stage === 'lobby' && r.people.length !== old.people.length) play(r.people.length > old.people.length ? 'join' : 'bye', r.people.length);
  if (old?.stage !== r.stage) set({ aim: null, sheet: ['menu', 'rules'].includes(S.sheet) ? S.sheet : null });
});
sock.on('fx', e => {
  if (e.t === 'throw') throwThing(e);
  if (e.t === 'whisper') { set({ chat: [...S.chat, { p: e.p, text: e.text }], unread: S.sheet !== 'whisper' && e.p !== meId() }); if (e.p !== meId()) play('whisper'); }
});

/* ---------- the phone itself ---------- */

let lock = null;
/** Keeps the screen lit during a game: a dark phone misses the shout. */
async function stayAwake() {
  if (document.hidden || !S.room || (lock && !lock.released)) return;
  try { lock = await navigator.wakeLock?.request('screen'); } catch { /* battery saver says no */ }
}
addEventListener('pointerup', stayAwake, { passive: true });
document.addEventListener('visibilitychange', stayAwake);
document.addEventListener('visibilitychange', () => { if (document.hidden) hush(); });
document.addEventListener('gesturestart', e => e.preventDefault());
// iPhones leave the page pushed up after the keyboard goes away
addEventListener('focusout', () => setTimeout(() => { if (!/INPUT|TEXTAREA/.test(document.activeElement?.tagName)) scrollTo(0, 0); }, 60));
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('/sw.js').catch(() => {});

setMute(S.mute);
render(html`<${App} />`, document.getElementById('app'));
document.documentElement.classList.add('ready');
