// What flies through the room: slippers, knives, pistols, grenades. The server has already decided how each throw ends
// (server/throws.js) and which marks everybody wears; here it is only shown. Nothing in this file can be pressed, and
// nothing of it stays when the night falls.
//
//   air(v, old)          new throws in what the server said (called for every view)
//   toss(el, what, …)    the same flight at any picture, without a server: for the faces on the first page
//   still()              everything stops at once, the sounds too
import { item, knifeAt } from './art/look.js';
import { buzz, calm, shake } from './fx.js';
import { BANG, HITS } from './lines.js';
import { stain } from './shared/marks.js';
import { fill, walk } from './shared/say.js';
import { S, seat, set } from './store.js';
import { hush, play } from './sfx.js';
import { picture, portrait } from './ui.js';

const FULL = 14; // more than this in the air at once is only noise
let layer, turn = 0, flying = 0, seen = null, room = '';
const waiting = {}, sore = {}, said = {};

const wait = ms => new Promise(r => setTimeout(r, ms));
const mix = (a, b, t) => a + (b - a) * t;

/** A piece of the picture in the air, with its middle at (x, y). */
function put(cls, x, y, size, inner = '') {
  if (!layer?.isConnected) { layer = Object.assign(document.createElement('div'), { id: 'air' }); layer.setAttribute('aria-hidden', 'true'); document.body.append(layer); }
  const el = document.createElement('div');
  el.className = cls;
  el.style.cssText = `width:${size}px;height:${size}px;left:${x - size / 2}px;top:${y - size / 2}px`;
  el.innerHTML = inner;
  layer.append(el);
  return el;
}
const thing = (what, x, y, size) => put('thing', x, y, size, `<img src="${picture(`item/${what}`, () => item(what))}" alt="">`);
const done = a => a.finished.catch(() => {});

/** From where it is now to (x, y), in a bow. The steps are worked out once; the phone only moves the picture. */
function fly(el, from, to, { ms, turns = 0, bow = 0.2, big = [1, 1], start = 0, fade }) {
  const far = Math.hypot(to.x - from.x, to.y - from.y), n = 12, x0 = parseFloat(el.style.left) + el.offsetWidth / 2, y0 = parseFloat(el.style.top) + el.offsetHeight / 2;
  const steps = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, x = mix(from.x, to.x, t) - x0, y = mix(from.y, to.y, t) - bow * far * 4 * t * (1 - t) - y0;
    return { transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${(start + turns * 360 * t).toFixed(1)}deg) scale(${mix(...big, t).toFixed(3)})`, ...(fade ? { opacity: t < 0.55 ? 1 : 1 - (t - 0.55) / 0.45 } : {}) };
  });
  return done(el.animate(steps, { duration: ms, easing: 'linear', fill: 'forwards' }));
}
/** Falls off the picture and is gone. */
function drop(el, at, turns = 0.4) {
  const y = at.y + 190;
  fly(el, at, { x: at.x + (Math.random() - 0.5) * 70, y }, { ms: 520, turns, bow: 0.1, start: el.lean ?? 0, fade: true }).then(() => el.remove());
}
function burst(at, size, colours) {
  const ring = put('ring', at.x, at.y, size * 1.5);
  done(ring.animate([{ transform: 'scale(.15)', opacity: 1 }, { transform: 'scale(1)', opacity: 0 }], { duration: 420, easing: 'cubic-bezier(.1,.7,.3,1)', fill: 'forwards' })).then(() => ring.remove());
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * Math.PI * 2 + Math.random() * 0.4, d = size * (0.55 + Math.random() * 0.6), p = put('bit', at.x, at.y, 6 + Math.random() * size * 0.09);
    p.style.background = colours[i % colours.length];
    done(p.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d * 0.8 + 40}px) scale(.4)`, opacity: 0 }], { duration: 480 + Math.random() * 260, easing: 'cubic-bezier(.15,.6,.5,1)', fill: 'forwards' })).then(() => p.remove());
  }
}
const FIRE = ['#FFF3C4', '#FFBE4D', '#FF6B57', '#0B2224'], SEEDS = ['#D8353A', '#FF6B57', '#8E1D28'];

/* ---------- the flights ---------- */

const box = el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, left: r.left, top: r.top }; };
const dodge = el => el.animate([{ transform: 'none' }, { transform: 'translateY(34%) scale(1.06, .72)', offset: 0.35 }, { transform: 'translateY(34%) scale(1.06, .72)', offset: 0.7 }, { transform: 'none' }], { duration: 620, easing: 'ease-out' });
const wobble = el => el.animate([0, -9, 7, -5, 3, -1, 0].map(r => ({ transform: `rotate(${r}deg)` })), { duration: 420, easing: 'linear' });

/** One throw from a point to a picture. `land()` is called in the moment it hits. `then`: the picture that really gets it. */
async function flight({ what, did, mark, from, to, then = to, code, loud, land }) {
  const mine = turn, off = () => mine !== turn, a = box(to), size = Math.max(46, Math.min(150, a.w * 0.78));
  const el = thing(what, from.x, from.y, size), b = did === 'hit' ? a : box(then), away = { x: a.x + (a.x > from.x ? 1 : -1) * innerWidth * 0.7, y: a.y - 60 };
  const say = (name, o = {}) => play(name, { gain: loud, ...o });
  const hit = at => { land(); if (at) wobble(at); };

  if (what === 'gun') {
    // it stops beside the face, looks at it, and goes off by itself
    const goal = did === 'back' ? b : did === 'next' ? b : a, right = goal.left > size * 0.7, side = { x: right ? goal.left - size * 0.12 : goal.left + goal.w + size * 0.12, y: goal.y };
    const flip = right ? 1 : -1;
    el.firstChild.style.transform = `scaleX(${flip})`;
    say('flap', { ms: 380 });
    await fly(el, from, side, { ms: 400, turns: 1, big: [1.3, 1] }); if (off()) return;
    say('cock');
    await wait(330); if (off()) return;
    const kick = far => done(el.animate([{ rotate: '0deg', translate: '0 0' }, { rotate: `${-26 * flip * far}deg`, translate: `${-16 * flip * far}px 0`, offset: 0.25 }, { rotate: '0deg', translate: '0 0' }], { duration: 260, easing: 'ease-out' }));
    if (did === 'dud') {
      say('click'); kick(0.25); await wait(230); if (off()) return;
      say('click'); kick(0.25); land(); await wait(260); if (off()) return;
    } else {
      say('bang');
      const muzzle = put('flash', side.x + flip * size * 0.62, side.y - size * 0.14, size * 0.8);
      done(muzzle.animate([{ transform: 'scale(.3)', opacity: 1 }, { transform: 'scale(1.1)', opacity: 1, offset: 0.3 }, { transform: 'scale(1.2)', opacity: 0 }], { duration: 170, fill: 'forwards' })).then(() => muzzle.remove());
      hit(did === 'hit' ? to : then); kick(1); await wait(420); if (off()) return;
    }
    return drop(el, side, 0.3 * flip);
  }

  if (what === 'grenade') {
    say('pin');
    const foot = p => ({ x: p.x, y: p.top + p.w * 0.78 });
    await fly(el, from, foot(a), { ms: 560, turns: 1, bow: 0.34, big: [1.4, 0.8] }); if (off()) return;
    if (did === 'duck') { dodge(to); say('duck'); land(); await fly(el, foot(a), away, { ms: 520, turns: 1.5, bow: 0.12, big: [0.8, 0.5], fade: true }); if (!off()) play('boom', { gain: loud * 0.3 }); return el.remove(); }
    if (did === 'back') { await fly(el, foot(a), foot(b), { ms: 480, turns: -1, bow: 0.34, big: [0.8, 0.8] }); if (off()) return; }
    say('fuse', { ms: 560 });
    const spot = foot(did === 'back' ? b : a);
    await done(el.animate([1, 1.16, 1, 1.2, 1, 1.28].map(s => ({ scale: String(s), filter: s > 1 ? 'brightness(1.5) drop-shadow(0 0 12px #FF6B57)' : 'none' })), { duration: 560, easing: 'ease-in-out' })); if (off()) return;
    say(mark === 'p' ? 'seeds' : 'boom');
    burst({ x: spot.x, y: spot.y - a.w * 0.25 }, Math.max(110, a.w * 1.5), mark === 'p' ? SEEDS : FIRE);
    el.remove();
    return hit(did === 'back' ? then : to);
  }

  const knife = what === 'knife', ms = knife ? 380 : 540, [kx, ky] = knife ? knifeAt(code) : [0.5, 0.55], goal = p => ({ x: p.left + p.w * kx, y: p.top + p.w * ky });
  say(knife ? 'fling' : 'flap', { ms });
  await fly(el, from, did === 'hit' ? goal(a) : { x: a.x, y: a.top - 6 }, { ms, turns: knife ? 1.6 : 2.2, bow: knife ? 0.1 : 0.22, big: [1.5, 1] }); if (off()) return;
  if (did === 'duck') { dodge(to); say('duck'); land(); await fly(el, { x: a.x, y: a.top - 6 }, away, { ms: 420, turns: 1.5, bow: 0.05, fade: true }); return el.remove(); }
  if (did === 'next') { dodge(to); say('duck', { gain: loud * 0.6 }); await fly(el, { x: a.x, y: a.top - 6 }, goal(b), { ms: 260, turns: 0.8, bow: 0.15 }); if (off()) return; }
  const at = did === 'next' ? then : to, spot = goal(did === 'next' ? b : a);
  say(knife ? 'stick' : 'slap');
  hit(at);
  if (knife) return el.remove(); // now it is part of the picture
  el.animate([{ scale: '1.25 .8' }, { scale: '1' }], { duration: 160, easing: 'ease-out' });
  await wait(230);
  if (!off()) drop(el, spot);
}

/* ---------- what everybody hears of it ---------- */

/** One line below the face, never outside the screen; a new one for the same face takes the place of the old one. */
function caption(text, at, key) {
  said[key]?.remove();
  const el = put('said', 0, 0, 0);
  el.removeAttribute('style');
  el.textContent = text;
  const w = el.offsetWidth, x = Math.max(8, Math.min(innerWidth - w - 8, at.x - w / 2)), y = Math.min(innerHeight - el.offsetHeight - 12, at.top + at.w + 4);
  el.style.cssText = `left:${x}px;top:${y}px`;
  said[key] = el;
  setTimeout(() => el.remove(), 2100);
}
/** Over everything on the phone of whoever got it. It is gone by itself and stops no thumb. */
function mine(s, marks, mark, from, text) {
  if (document.querySelector('.flip.open')) return; // he is looking at his card
  const el = put('ouch', 0, 0, 0);
  el.removeAttribute('style');
  el.append(Object.assign(new Image(), { src: portrait(s.face, 'ouch', marks), alt: '' }), Object.assign(document.createElement('b'), { textContent: BANG[mark] }), Object.assign(document.createElement('p'), { textContent: text }));
  if (from && from !== s) { const small = document.createElement('small'), name = document.createElement('bdi'); name.textContent = from.name; small.append('من ', name); el.append(small); }
  shake(el, 0.9);
  setTimeout(() => el.remove(), 1700);
}

/** The largest picture of this player in whatever lies on top. */
function find(id) {
  const top = document.querySelector('.show') ?? [...document.querySelectorAll('.sheet')].at(-1) ?? document.getElementById('app');
  let best = null, size = 0;
  for (const el of top.querySelectorAll('[data-who]')) {
    if (el.dataset.who !== id) continue;
    const r = el.getBoundingClientRect();
    if (r.width > size && r.bottom > 20 && r.top < innerHeight - 20) { best = el; size = r.width; }
  }
  return best;
}
const hold = (id, marks) => { const held = { ...S.held }; if (marks == null) delete held[id]; else held[id] = marks; set({ held }); };
function hurt(id) {
  clearTimeout(sore[id]);
  set({ moods: { ...S.moods, [id]: 'ouch' } });
  sore[id] = setTimeout(() => { const moods = { ...S.moods }; delete moods[id]; set({ moods }); }, 1500);
}

function show(t, old) {
  const [from, to, at] = [t.from, t.to, t.at].map(seat), me = S.v.me;
  if (!at) return;
  if (t.mark) { waiting[t.at] = (waiting[t.at] ?? 0) + 1; S.held = { ...S.held, [t.at]: S.held[t.at] ?? old.seats.find(s => s.id === t.at)?.marks ?? '' }; }
  // many phones lie in one room: the one that got it is loud, the one that threw it less, the others hardly
  const loud = t.at === me ? 1 : t.from === me ? 0.75 : 0.22;
  const g = turn, target = find(t.to), real = t.at === t.to ? target : find(t.at), who = find(t.from), line = HITS[t.what][t.what === 'grenade' && t.mark && t.did === 'hit' ? t.mark : t.did];
  const land = () => {
    if (g !== turn) return;
    if (t.mark && --waiting[t.at] <= 0) { delete waiting[t.at]; hold(t.at, null); } else if (t.mark) hold(t.at, stain(S.held[t.at] ?? '', t.mark));
    const text = fill(walk(line, t.n, S.v.code), { from, to, at }), place = find(t.at) ?? target;
    if (t.mark) { hurt(t.at); setTimeout(() => g === turn && play('ouch', { face: at.face, g: at.g, gain: loud * 0.8 }), 90); }
    if (t.at === me && t.mark) { mine(at, S.held[t.at] ?? at.marks, t.mark, from, text); buzz(t.what === 'grenade' ? [40, 30, 160] : [70, 40, 50]); } else if (place) caption(text, box(place), t.at);
  };
  if (calm.matches || document.hidden || !target || flying >= FULL) {
    if (t.mark && !document.hidden) play({ s: 'slap', k: 'stick', h: 'bang', b: 'boom', p: 'seeds' }[t.mark], { gain: loud });
    return land();
  }
  flying++;
  const start = who ? box(who) : { x: innerWidth / 2, y: innerHeight + 60 };
  flight({ what: t.what, did: t.did, mark: t.mark, from: start, to: target, then: real ?? who ?? target, code: at.face, loud, land }).catch(land).finally(() => { flying--; });
}

export function air(v, old) {
  if (v.code !== room) { room = v.code; seen = null; }
  const list = v.air ?? [], last = list.at(-1)?.n ?? 0;
  if (['night', 'cards'].includes(v.phase) || v.phase !== old?.phase) still();
  // the first view after opening the page is not news: the marks are there already
  if (seen !== null && old && old.phase === v.phase) for (const t of list) if (t.n > seen) show(t, old);
  seen = Math.max(seen ?? 0, last);
}

/** A flight without a server. `code`: the face, so a knife knows where to stay. Ends when it has hit. */
export const toss = (el, what, code, land) => {
  const mark = { slipper: 's', knife: 'k', gun: 'h', grenade: Math.random() < 0.4 ? 'p' : 'b' }[what];
  if (calm.matches) return land(mark);
  if (flying >= FULL) return;
  flying++;
  flight({ what, did: 'hit', mark, from: { x: innerWidth * (0.2 + Math.random() * 0.6), y: innerHeight + 70 }, to: el, code, loud: 0.8, land: () => { land(mark); buzz(30); } }).catch(() => {}).finally(() => { flying--; });
};

export function still() {
  turn++;
  hush();
  layer?.replaceChildren();
  for (const o of [waiting, said]) for (const k of Object.keys(o)) delete o[k];
  for (const k of Object.keys(sore)) { clearTimeout(sore[k]); delete sore[k]; }
  if (Object.keys(S.held).length || Object.keys(S.moods).length) set({ held: {}, moods: {} });
}
