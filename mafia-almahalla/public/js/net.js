// The line to the server: walking in, coming back to the same seat, and noticing when the line is dead.
import { io } from '../vendor/socket.io.js';
import { SPARE } from './lines.js';
import { randomFace } from './shared/face.js';
import { latin, num } from './shared/say.js';
import { S, isHost, kept, read, save, set, tab, toast } from './store.js';

const V = document.documentElement.dataset.v;
const sock = io({ transports: ['websocket', 'polling'], tryAllTransports: true, reconnectionDelay: 500, reconnectionDelayMax: 2500, timeout: 20_000 });

/* ---------- seats this phone holds ---------- */

let seat = tab.get('seat');
const oldSeats = () => read('seats', []).filter(s => Date.now() - s.at < 6 * 3600_000);
function keepSeat(s) {
  seat = s;
  tab.set('seat', s);
  if (s) save('seats', [{ ...s, at: Date.now() }, ...oldSeats().filter(x => x.key !== s.key)].slice(0, 16));
}
const forget = key => save('seats', oldSeats().filter(s => s.key !== key));
export const seated = () => !!seat;
/** Opened from the home screen: no bars of a browser around the page, and never a second tab. */
const asApp = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

export const codeInUrl = () => { try { return /^\/r\/([^/]+)/.exec(latin(decodeURIComponent(location.pathname)))?.[1] ?? ''; } catch { return ''; } };
const url = code => history.replaceState(null, '', code ? `/r/${code}` : '/');
export const inviteUrl = () => `${location.origin}/r/${S.v?.code ?? ''}`;

/* ---------- talking ---------- */

function call(event, msg = {}, ms = 9000) {
  if (!sock.connected) return Promise.resolve({ ok: false, err: 'النت مقطوع، دا نرجّعه…' });
  return new Promise(done => {
    sock.timeout(ms).emit(event, msg, (late, r) => done(late ? { ok: false, err: 'السيرفر ما رد، جرّب بعد.' } : r));
  });
}
/** Something the player pressed. Problems are said out loud. */
export async function act(t, more = {}) {
  const r = await call('act', { ...more, t });
  if (!r.ok) {
    if (r.gone) comeBack();
    else if (r.err) toast(r.err);
  }
  return r.ok;
}
/** One press at a time, for buttons that open or enter a room. */
async function once(f) {
  if (S.busy) return false;
  set({ busy: true });
  try { return await f(); } finally { set({ busy: false }); }
}

const settled = ({ code, key }) => {
  keepSeat({ code, key });
  url(code);
  set({ door: null, studio: null, sheet: null, note: '' });
};
export const create = () => once(async () => {
  const r = await call('create', { who: S.me, set: read('set', undefined) });
  if (r.ok) settled(r); else toast(r.err);
  return r.ok;
});
async function enter(code) {
  const r = await call('join', { code, who: S.me });
  if (r.ok) settled(r);
  else if (r.gone) goHome(r.err);
  else toast(r.err);
  return r;
}
async function sit(code, key) {
  const r = await call('back', { code, key });
  if (r.ok) settled({ code, key }); else toast(r.err);
  return r;
}
export const join = code => once(async () => (await enter(code)).ok);
export const sitBack = key => once(async () => (await sit(S.door.code, key)).ok);
/** The link, the QR code or the four digits. Whoever has a seat there is back in it at once, and whoever has a name walks
 *  straight in. The door is for the others: no name yet, several seats, a second tab, or a room that is full. */
export const knock = code => once(async () => {
  const r = await call('peek', { code, keys: oldSeats().filter(s => s.code === code).map(s => s.key) });
  if (r.ok) {
    const [mine] = r.mine;
    const way = mine ? r.mine.length === 1 && !mine.on && await sit(code, mine.key) : S.me.name.trim() && await enter(code);
    if (way?.ok) return true;
    if (way?.gone && !mine) return false; // closed in this very moment
    url(code);
    set({ door: r, sheet: null, note: '' });
    // another tab of the same phone is another player: somebody new, not the same name twice
    if (r.mine.some(s => s.on)) set({ spare: true, me: { ...S.me, name: SPARE.filter(n => !r.seats.some(s => s.name === n))[Math.floor(Math.random() * 5)] ?? '', face: randomFace(S.me.g) } });
  } else if (r.gone) goHome(`ماكو غرفة برمز ${num(code)}. يمكن خلصت.`);
  else toast(r.err);
  return r.ok;
});
export function leave() {
  const old = seat;
  goHome('');
  if (old) { forget(old.key); call('leave'); }
}
export function goHome(note) {
  keepSeat(null);
  tab.set('dark', null);
  url('');
  set({ v: null, sheet: null, show: null, studio: null, door: null, note, ...(S.spare ? { spare: false, me: kept() } : {}) });
}

/** After every (re)connect, and whenever the server says it does not know us. */
let returning = false;
async function comeBack() {
  if (!seat || returning) return;
  returning = true;
  const { code, key } = seat, r = await call('back', { code, key });
  returning = false;
  if (!r.ok && r.gone && seat?.key === key) {
    forget(key);
    goHome('الغرفة خلصت وراحت. افتح وحدة جديدة، إعداداتك محفوظة.');
  }
}

/** The app on a home screen always opens on its first page, also when the phone has closed it in the middle of a game: back to the seat it had. */
async function resume() {
  const [last] = oldSeats();
  if (!last) return;
  const { code, key } = last, r = await call('peek', { code, keys: [key] });
  if (r.ok && r.mine.length) await sit(code, key);
  else if (r.ok || r.gone) forget(key); // that evening is over, and nobody needs to hear of it
}

/* ---------- listening ---------- */

/** Called with every new view and the one before it. */
export const heard = new Set();
sock.on('connect', async () => {
  const code = codeInUrl();
  if (seat && code && seat.code !== code) keepSeat(null); // a new link beats an old seat
  if (seat) await comeBack();
  else if (code && !S.door) await knock(code);
  else if (asApp && S.link === 'wait') await resume();
  set({ link: 'on' });
});
sock.on('disconnect', () => { if (S.link === 'on') set({ link: 'off' }); });

sock.on('hi', ({ v }) => {
  // this page came from the phone's memory and the game has been updated since
  if (V && v !== V && tab.get('fresh') !== v) {
    tab.set('fresh', v);
    location.reload();
  }
});
sock.on('state', v => {
  if (!seat) return; // left a moment ago
  const old = S.v;
  set({ v, at: performance.now() });
  heard.forEach(f => f(v, old));
  if (v.phase === 'lobby' && isHost()) save('set', v.set);
});
sock.on('out', ({ why }) => {
  if (why === 'taken') return set({ link: 'taken' });
  if (seat) forget(seat.key);
  goHome(why === 'kicked' ? 'المضيف طلّعك من الغرفة.' : 'الغرفة سدّت، محد بيها من زمان.');
});
/** The seat was opened on another screen; take it back here. */
export function takeBack() {
  set({ link: 'on' });
  comeBack();
}

/* ---------- phones that fall asleep, and a server that does ---------- */

let slept = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { slept = Date.now(); return; }
  if (!sock.connected) { sock.connect(); return; }
  if (Date.now() - slept < 3000) return;
  // after a nap the line often looks alive and is not
  sock.timeout(1600).emit('alive', {}, late => { if (late) sock.disconnect().connect(); });
});
addEventListener('online', () => { if (!sock.connected) sock.connect(); });
// a free server goes to bed after a quarter of an hour without a visitor, and an open line is not a visitor
setInterval(() => { if (S.v) fetch('/health').catch(() => {}); }, 5 * 60_000);
