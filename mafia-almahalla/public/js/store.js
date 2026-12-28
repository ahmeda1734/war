// What this phone knows and shows: one object, one way to change it.
import { isFace, randomFace } from './shared/face.js';

export const read = (k, other) => { try { return JSON.parse(localStorage.getItem(`mahalla.${k}`)) ?? other; } catch { return other; } };
export const save = (k, v) => { try { localStorage.setItem(`mahalla.${k}`, JSON.stringify(v)); } catch { /* a private window */ } };
/** The same for this tab only: every tab is a player of its own. */
export const tab = {
  get: k => { try { return JSON.parse(sessionStorage.getItem(`mahalla.${k}`)); } catch { return null; } },
  set: (k, v) => { try { v == null ? sessionStorage.removeItem(`mahalla.${k}`) : sessionStorage.setItem(`mahalla.${k}`, JSON.stringify(v)); } catch { /* the same */ } },
};

/* The name and the face are in a cookie too: an app on a home screen has a memory of its own, and of what the browser knew it is given nothing but the cookies. */
const carried = () => { try { return JSON.parse(decodeURIComponent(/(?:^|; )me=([^;]+)/.exec(document.cookie)[1])); } catch { return {}; } };
function remember(me) {
  save('me', me);
  document.cookie = `me=${encodeURIComponent(JSON.stringify(me))}; path=/; max-age=31536000; samesite=strict${location.protocol === 'https:' ? '; secure' : ''}`;
}
/** The picture and the name this phone used the last time. */
export function kept() {
  const m = read('me', null) ?? carried(), g = m.g === 'f' ? 'f' : 'm';
  return { name: String(m.name ?? '').slice(0, 40), face: isFace(m.face) ? m.face : randomFace(g), g };
}
export const S = {
  v: null,          // what the server told this phone (server/game.js, view)
  at: 0,            // when it said so
  link: 'wait',     // wait: never connected yet; on; off: lost; taken: the seat is open on another screen
  me: kept(),
  spare: false,     // a second player on the same phone, in another tab: not the one to remember
  door: null,       // a room seen through the keyhole
  studio: null,     // taking the picture: what happens after it
  sheet: null,      // { is, … } the page that slides up
  show: null,       // a scene that fills the screen: the paper, or somebody being thrown out
  lit: false,       // at night with a referee: the question is on the screen, and not the dark page that everybody has
  toast: null,
  arm: 'slipper',   // what the next press on a face throws
  held: {},         // marks as they were, while something is still on its way to that face
  moods: {},        // who has just been hit
  mute: read('mute', false),
  blind: read('blind', false), // the referee has covered the names of the characters
  busy: false,
};

let draw = () => {}, waiting = false;
export const onChange = f => { draw = f; };
export function set(patch) {
  Object.assign(S, patch);
  if (waiting) return;
  waiting = true;
  queueMicrotask(() => { waiting = false; draw(); });
}
export const keepMe = patch => { const me = { ...S.me, ...patch }; if (!S.spare) remember(me); set({ me }); };
if (S.me.name) remember(S.me);

let hush;
export function toast(text) {
  clearTimeout(hush);
  set({ toast: { text, id: Date.now() } });
  hush = setTimeout(() => set({ toast: null }), 2600 + text.length * 35);
}

/** Which of the ready lines is next; the second game in a room does not begin with those of the first. */
export const nth = v => v.n - 1 + 2 * (v.games - 1);
export const isHost = () => !!S.v && S.v.host === S.v.me;
export const isRef = () => !!S.v && S.v.ref === S.v.me;
/** A game without a referee: what this phone is told about its course (server/auto.js), or undefined. */
export const auto = () => S.v?.auto;
/** With a referee every phone is dark at night until its owner opens it, and all of them are when the referee's phone is gone. */
export const isDark = () => S.v?.phase === 'night' && !isRef() && !auto() && (!S.lit || !!S.v.lost);
export const seat = id => S.v?.seats?.find(s => s.id === id);
export const myself = () => seat(S.v?.me);
