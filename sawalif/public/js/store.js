// One small box of state for the whole page. `set` tells the page to draw again.
import { useLayoutEffect, useState } from '../vendor/preact.js';
import { BY_ID } from '../art/faces.js';
import { bend } from '../shared/say.js';

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
export const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: play without memory */ } };
export { read };

export const S = {
  link: 'boot',          // boot | on | off | taken
  room: null,            // who is here and what the host chose
  t: null,               // the table as this phone may see it
  log: [],               // everything that happened in this round
  chat: [],              // whispers of the two in this house
  unread: false,         // and there is a new one
  at: 0,                 // local time at which the current moment began
  came: 0,               // and when this phone heard of it: fresh buttons ignore the first instant
  me: read('sawalif.me', null),
  mute: read('sawalif.mute', false),
  door: null,            // the room behind a /r/1234 link, before walking in
  sheet: null,           // which bottom sheet is open
  pick: null,            // a move that still needs a neighbour
  aim: null,             // whom the slippers fly at
  spot: null,            // where the tray with the slippers stands: { top, left, width }
  mood: {},              // id -> passing expression after a slipper or a rose
  hurt: {},              // id -> the marks to show while something is still in the air
  hit: null,             // what is happening to this phone's own face right now
  toasts: [],
  note: '',              // why we landed on the home page
};
const subs = new Set();
let queued = false;
export function set(patch) {
  Object.assign(S, typeof patch === 'function' ? patch(S) : patch);
  if (queued) return;
  queued = true;
  queueMicrotask(() => { queued = false; subs.forEach(f => f()); });
}
export function useStore() {
  const [, bump] = useState(0);
  // listens before anything else can run: with useEffect a quick server answers into the gap
  // between the first drawing and the first listening, and the page stays blank
  useLayoutEffect(() => {
    const f = () => bump(n => n + 1);
    subs.add(f);
    return () => subs.delete(f);
  }, []);
  return S;
}

/* ---------- people ---------- */

/** Anybody of this room or this round, even after they left. Their picture decides between him and her. */
export function who(id) {
  const p = S.room?.people.find(x => x.id === id) ?? S.room?.gone?.find(x => x.id === id) ?? { id, name: 'واحد راح', face: 'effendi' };
  return { nose: 0, hurt: '', ...p, g: BY_ID[p.face]?.g ?? 'm' };
}
export const meId = () => S.room?.me;
export const isHost = () => !!S.room && S.room.host === S.room.me;
export const here = id => !!S.room?.people.some(p => p.id === id);
/** What the others threw at this face so far (shared/hurt.js). */
export const marksOf = id => S.hurt[id] ?? who(id).hurt ?? '';
/** he/she wording for somebody we talk about */
export const G = (id, m, f) => (who(id).g === 'f' ? f : m);
/** «دير[|ي] بال[ك|چ]!» said to whoever holds this phone: the face they chose decides, also at the front door */
export const you = s => bend(s, BY_ID[S.room ? who(S.room.me).face : S.me?.face]?.g ?? 'm');

/* ---------- houses ---------- */

export const COLORS = ['#62BDFF', '#FFA44F', '#2EC4B6', '#FF8FC7', '#FFD93D', '#8FD14F'];
export const seatOf = id => S.t?.seats.find(s => s.id === id);
export const mySeat = () => seatOf(S.t?.me?.seat);
export const colorOf = id => COLORS[Math.max(0, S.t?.seats.findIndex(s => s.id === id) ?? 0) % COLORS.length];
/** A house has the name of its neighbour; two neighbours make it «بيت علي وحيدر». */
export function house(id) {
  const s = seatOf(id), folk = s?.folk ?? [];
  if (folk.length > 1) return { name: `بيت ${who(folk[0]).name} و${who(folk[1]).name}`, g: 'm' };
  return folk.length ? who(folk[0]) : { name: 'بيت فارغ', g: 'm' };
}
export const elapsed = () => performance.now() - S.at;
export const leftMs = () => Math.max(0, (S.t?.phase.ms ?? 0) - elapsed());

let n = 0;
export function toast(text, ms = 2600) {
  if (!text || S.toasts.some(t => t.text === text)) return;
  const t = { id: ++n, text };
  set({ toasts: [...S.toasts.slice(-1), t] });
  setTimeout(() => set({ toasts: S.toasts.filter(x => x !== t) }), ms);
}
