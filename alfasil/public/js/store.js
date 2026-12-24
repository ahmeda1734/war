// One small box of state for the whole page. `set` tells the page to draw again.
import { useLayoutEffect, useState } from '../vendor/preact.js';

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
export const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: play without memory */ } };

export const S = {
  link: 'boot',          // boot | on | off
  offAt: 0,              // when the connection dropped
  v: null,               // the server's view of the room, for this phone only
  at: 0,                 // local time at which the current phase began
  m: null,               // settings and categories
  me: read('fasil.me', null),
  mute: read('fasil.mute', false),
  door: null,            // the room behind a /r/1234 link, before walking in
  sheet: null,           // which bottom sheet is open
  aim: null,             // whose face was tapped
  mood: {},              // id -> passing expression after a slipper or a rose
  hurt: {},              // id -> the marks to show while something is still in the air
  hit: null,             // what is happening to this phone's own face right now
  peek: false,           // holding the card up during questions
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
  // listens before anything else can run: with useEffect a quick server answered into the gap
  // between the first drawing and the first listening, and the page stayed blank
  useLayoutEffect(() => {
    const f = () => bump(n => n + 1);
    subs.add(f);
    return () => subs.delete(f);
  }, []);
  return S;
}
export { read };

/* ---------- reading the view ---------- */

export const me = () => S.v?.players.find(p => p.id === S.v.me);
export const isHost = () => S.v?.host === S.v?.me;
/** Anybody of this round, even after they left. */
export const who = id => S.v?.players.find(p => p.id === id) ?? S.v?.gone?.find(p => p.id === id) ?? { id, name: 'واحد طلع', face: '0000', g: 'm' };
/** What the others threw at this face so far (hurt.js). */
export const marksOf = p => S.hurt[p.id] ?? p.hurt ?? '';
export const elapsed = () => performance.now() - S.at;
/** he/she wording for somebody we talk about */
export const G = (p, m, f) => (p?.g === 'f' ? f : m);
/** and for the person holding this phone */
export const Y = (m, f) => (((S.v && me()) ?? S.me)?.g === 'f' ? f : m);

let n = 0;
export function toast(text, ms = 2600) {
  if (S.toasts.some(t => t.text === text)) return;
  const t = { id: ++n, text };
  set({ toasts: [...S.toasts.slice(-2), t] });
  setTimeout(() => set({ toasts: S.toasts.filter(x => x !== t) }), ms);
}
