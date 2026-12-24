// The line to the server: walking in, coming back to the same seat, and noticing when the line is dead.
import { io } from '../vendor/socket.io.js';
import { fill, latin, num } from '../shared/say.js';
import { S, read, save, set, toast, who, you } from './store.js';

const V = document.documentElement.dataset.v;
export const sock = io({
  transports: ['websocket', 'polling'], tryAllTransports: true,
  reconnectionDelay: 500, reconnectionDelayMax: 2500, timeout: 20_000,
});

/* ---------- seats this phone holds ---------- */

// the tab keeps its own seat, so that four tabs on one computer are four players
const tab = {
  get: () => { try { return JSON.parse(sessionStorage.getItem('seat')); } catch { return null; } },
  set: s => { try { s ? sessionStorage.setItem('seat', JSON.stringify(s)) : sessionStorage.removeItem('seat'); } catch { /* ignore */ } },
};
let seat = tab.get();
const oldSeats = () => read('sawalif.seats', []).filter(s => Date.now() - s.at < 6 * 3600_000);
const keepSeat = s => {
  seat = s;
  tab.set(s);
  if (s) save('sawalif.seats', [{ ...s, at: Date.now() }, ...oldSeats().filter(x => x.key !== s.key)].slice(0, 12));
};
const forget = key => save('sawalif.seats', oldSeats().filter(s => s.key !== key));

export const codeInUrl = () => { try { return /^\/r\/([^/]+)/.exec(latin(decodeURIComponent(location.pathname)))?.[1] ?? ''; } catch { return ''; } };
const url = code => history.replaceState(null, '', code ? `/r/${code}` : '/');
export const inviteUrl = () => `${location.origin}/r/${S.room?.code ?? ''}`;

/* ---------- talking ---------- */

export function call(event, msg = {}, ms = 9000) {
  if (!sock.connected) return Promise.resolve({ ok: false, err: 'النت مقطوع، دا نرجّعه…' });
  return new Promise(done => {
    sock.timeout(ms).emit(event, msg, (late, r) => done(late ? { ok: false, err: you('السيرفر ما رد، جرّب[|ي] بعد.') } : r?.err ? { ...r, err: you(r.err) } : r));
  });
}
/** Something the player pressed in the room. Problems are said out loud. */
export async function act(t, more = {}) {
  const r = await call('act', { ...more, t });
  if (!r.ok) {
    if (r.gone) comeBack();
    else if (r.err) toast(r.err);
  }
  return r;
}
/** An answer at the table. It carries the number of the moment, so a late press cannot answer the next question. */
export async function press(t, more = {}) {
  const r = await act(t, { ...more, n: S.t?.phase.n });
  if (r.late === 'late') toast(you(t === 'doubt' ? 'واحد غير[ك|چ] سبق[ك|چ]!' : 'فات[ك|چ] الوقت.'));
  return r;
}

/** The neighbour a waiting move was looking for. */
export function choose(to) {
  const move = S.pick;
  set({ pick: null });
  return press('move', { move, to });
}

const settled = s => {
  keepSeat({ code: s.code, key: s.key });
  url(s.code);
  set({ door: null, note: '' });
};
export async function create() {
  const r = await call('create', { who: S.me, set: read('sawalif.set', undefined), words: read('sawalif.words', undefined) });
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
    set({ door: null, note: r.gone ? `ماكو غرفة برمز ${num(code)}. يمكن السيرفر نام وراحت، سوّي وحدة جديدة.` : '' });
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
const EMPTY = { room: null, t: null, log: [], chat: [], sheet: null, aim: null, pick: null, door: null, hit: null, hurt: {}, mood: {} };
function goHome(note) {
  keepSeat(null);
  url('');
  set({ ...EMPTY, note });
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
    // memory of a sleeping server is empty when it wakes up
    goHome('الغرفة راحت، لأن السيرفر نام وصحى. سوّي وحدة جديدة، إعداداتك محفوظة.');
  }
}

/* ---------- listening ---------- */

/** Called with (new table, old table) for every message about the table, before the page draws. */
export const heard = new Set();
sock.on('connect', async () => {
  const code = codeInUrl();
  if (seat && code && seat.code !== code) keepSeat(null); // a new link beats an old seat
  if (seat) await comeBack();
  else if (code && !S.door) await knock(code);
  set({ link: 'on' });
});
sock.on('disconnect', () => { if (S.link !== 'taken') set({ link: 'off' }); });

sock.on('hi', ({ v }) => {
  // this page came from the phone's memory and the game has been updated since
  if (V && v !== V && sessionStorage.getItem('fresh') !== v) {
    sessionStorage.setItem('fresh', v);
    location.reload();
  }
});
let rooms = 0;
sock.on('room', room => {
  const old = S.room;
  room.got = ++rooms; // tells a landing slipper whether the room already knows about it
  if (room.host === room.me && room.words) { save('sawalif.set', room.set); save('sawalif.words', room.words); }
  set({ room, ...(room.stage === 'lobby' ? { t: null, log: [], chat: [], pick: null } : {}) });
  hallway.forEach(f => f(room, old));
});
export const hallway = new Set();
sock.on('table', t => {
  if (!t) return;
  const old = S.t, log = t.log.from ? [...S.log.slice(0, t.log.from), ...t.log.list] : t.log.list, now = performance.now();
  const anew = !old || t.phase.n < old.phase.n, fresh = anew || old.phase.n !== t.phase.n;
  set({ t, log, at: now - t.t, ...(fresh ? { came: now, pick: null } : {}), ...(t.whole || anew ? { chat: t.chat ?? [] } : {}) });
  heard.forEach(f => f(t, fresh ? old : t, fresh));
});
sock.on('out', ({ why }) => {
  if (why === 'taken') return set({ link: 'taken' });
  if (seat) forget(seat.key);
  goHome(why === 'kicked' ? fill(you('[h:المضيف طرد|المضيفة طردت][ك|چ] من الغرفة 😅'), { h: who(S.room?.host) }) : 'الغرفة انسدّت، لأن محد لعب بيها من زمان.');
});
/** The seat was opened on another screen; take it back here. */
export async function takeBack() {
  await comeBack();
  set({ link: sock.connected ? 'on' : 'off' });
}

/* ---------- phones that fall asleep ---------- */

let slept = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { slept = Date.now(); return; }
  if (S.link === 'taken') return;
  if (!sock.connected) { sock.connect(); return; }
  if (Date.now() - slept < 3000) return;
  // after a nap the line often looks alive and is not
  sock.timeout(1600).emit('alive', {}, late => { if (late) sock.disconnect().connect(); });
});
addEventListener('online', () => { if (!sock.connected) sock.connect(); });
