// EXAMPLE from a shipped game: take the shape, not the file. `store.js` there is one object `S` with set(patch).
//
// The line to the server: walking in, coming back to the same seat, and noticing when the line is dead.
import { io } from '../vendor/socket.io.js';
import { latin, num } from './shared.js';
import { S, isHost, read, save, set, toast } from './store.js';

const V = document.documentElement.dataset.v;
export const sock = io({
  transports: ['websocket', 'polling'], tryAllTransports: true,
  reconnectionDelay: 500, reconnectionDelayMax: 2500, timeout: 20_000,
});

/* ---------- seats this phone holds ---------- */

const tab = {
  get: () => { try { return JSON.parse(sessionStorage.getItem('seat')); } catch { return null; } },
  set: s => { try { s ? sessionStorage.setItem('seat', JSON.stringify(s)) : sessionStorage.removeItem('seat'); } catch { /* ignore */ } },
};
let seat = tab.get();
const oldSeats = () => read('game.seats', []).filter(s => Date.now() - s.at < 6 * 3600_000);
const keepSeat = s => {
  seat = s;
  tab.set(s);
  if (s) save('game.seats', [{ ...s, at: Date.now() }, ...oldSeats().filter(x => x.key !== s.key)].slice(0, 6));
};
const forget = key => save('game.seats', oldSeats().filter(s => s.key !== key));

export const codeInUrl = () => /^\/r\/([^/]+)/.exec(latin(decodeURIComponent(location.pathname)))?.[1] ?? '';
const url = code => history.replaceState(null, '', code ? `/r/${code}` : '/');
export const inviteUrl = () => `${location.origin}/r/${S.v?.code ?? ''}`;

/* ---------- talking ---------- */

export function call(event, msg = {}, ms = 9000) {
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
  return r;
}

const settled = s => {
  keepSeat({ code: s.code, key: s.key });
  url(s.code);
  set({ door: null, note: '' });
};
export async function create() {
  const r = await call('create', {
    who: S.me, set: read('game.set', undefined), custom: read('game.custom', undefined),
    extra: read('game.extra', undefined), seen: read('game.seen', undefined),
  });
  if (r.ok) settled(r); else toast(r.err);
  return r.ok;
}
export async function join(code) {
  const r = await call('join', { code, who: S.me });
  if (r.ok) settled(r); else toast(r.err);
  return r.ok;
}
/** Looks through the keyhole: who is inside, and do I have an old seat there? */
export async function knock(code) {
  const old = oldSeats().filter(s => s.code === code).map(s => s.key);
  const r = await call('peek', { code, keys: old });
  if (r.ok) set({ door: r, note: '' });
  else {
    set({ door: null, note: r.gone ? `ماكو غرفة برمز ${num(code)}. يمكن خلصت، سوّي وحدة جديدة.` : '' });
    if (r.gone) { url(''); old.forEach(forget); } else toast(r.err);
  }
  return r.ok;
}
export async function sitBack() {
  const { code, seat: { key } } = S.door;
  const r = await call('back', { code, key });
  if (r.ok) settled({ code, key }); else toast(r.err);
}
export async function leave() {
  const old = seat;
  goHome('');
  if (old) forget(old.key);
  await call('leave');
}
function goHome(note) {
  keepSeat(null);
  url('');
  set({ v: null, m: null, sheet: null, aim: null, door: null, note });
}

/** After every (re)connect, and whenever the server says it does not know us. */
let returning = false;
async function comeBack() {
  if (!seat || returning) return;
  returning = true;
  const { code, key } = seat;
  const r = await call('back', { code, key });
  returning = false;
  if (!r.ok && r.gone) {
    forget(key);
    goHome('الغرفة خلصت وراحت. سوّي وحدة جديدة، إعداداتك محفوظة.');
  }
}

/* ---------- listening ---------- */

export const heard = new Set();
sock.on('connect', async () => {
  const code = codeInUrl();
  if (seat && code && seat.code !== code) keepSeat(null); // a new link beats an old seat
  if (seat) await comeBack();
  else if (code && !S.door) await knock(code);
  set({ link: 'on' });
});
sock.on('disconnect', () => set({ link: 'off', offAt: Date.now() }));

sock.on('hi', ({ v }) => {
  // this page came from the phone's memory and the game has been updated since
  if (V && v !== V && sessionStorage.getItem('fresh') !== v) {
    sessionStorage.setItem('fresh', v);
    location.reload();
  }
});
let states = 0;
sock.on('state', v => {
  const old = S.v;
  v.got = ++states; // tells a landing slipper whether the view already knows about it
  set({ v, at: performance.now() - v.t });
  heard.forEach(f => f(v, old));
});
sock.on('meta', m => {
  set({ m });
  if (m.mine && isHostSoon(m)) {
    save('game.set', m.set);
    save('game.custom', m.mine.custom);
    save('game.extra', m.mine.extra);
  }
});
const isHostSoon = m => !!m.mine && (!S.v || isHost());
sock.on('seen', ({ cat, words }) => save('game.seen', { ...read('game.seen', {}), [cat]: words }));
sock.on('out', ({ why }) => {
  if (why === 'taken') return set({ link: 'taken' });
  if (seat) forget(seat.key);
  goHome(why === 'kicked' ? 'المضيف طردك من الغرفة 😅' : 'الغرفة سدّت من زمان محد بيها.');
});
/** The seat was opened on another screen; take it back here. */
export function takeBack() {
  set({ link: 'on' });
  comeBack();
}

/* ---------- phones that fall asleep ---------- */

let slept = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { slept = Date.now(); return; }
  if (!sock.connected) { sock.connect(); return; }
  if (Date.now() - slept < 3000) return;
  // after a nap the line often looks alive and is not
  sock.timeout(1600).emit('alive', {}, late => { if (late) sock.disconnect().connect(); });
});
addEventListener('online', () => { if (!sock.connected) sock.connect(); });
