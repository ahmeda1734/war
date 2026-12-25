// What flies through the room: slippers, knives, pistols, grenades. The server has already decided how each throw ends
// (server/throws.js) and which marks everybody wears; here it is only shown. Nothing in this file can be pressed, and
// nothing of it stays when the phase changes: the night is dark and silent at once.
//
//   air(v, old)          new throws in what the server said (called for every view)
//   aim(id)              this phone has thrown something; the answer is a moment away
//   toss(el, what, …)    the same flight at any picture, without a server: for the faces on the first page
//   still()              everything stops at once, the sounds too
import { item, knifeAt, wears } from './art/look.js';
import { buzz, calm, shake } from './fx.js';
import { BANG, HITS } from './lines.js';
import { stain } from './shared/marks.js';
import { fill, walk } from './shared/say.js';
import { S, seat, set } from './store.js';
import { hush, play } from './sfx.js';
import { picture, portrait } from './ui.js';

const FULL = 12; // more than this in the air at once is only noise
let layer, turn = 0, flying = 0, seen = null, room = '', big = -1e4;
let waiting = {}, sore = {}, said = [], aimed = [];

const wait = ms => new Promise(r => setTimeout(r, ms));
const mix = (a, b, t) => a + (b - a) * t;
const done = a => a.finished.catch(() => {});

/** A piece of the picture in the air, with its middle at (x, y). */
function put(cls, x, y, size, inner = '') {
  if (!layer?.isConnected) { layer = Object.assign(document.createElement('div'), { id: 'air' }); layer.setAttribute('aria-hidden', 'true'); document.body.append(layer); }
  const el = document.createElement('div');
  el.className = cls;
  if (size) el.style.cssText = `width:${size}px;height:${size}px;left:${x - size / 2}px;top:${y - size / 2}px`;
  el.innerHTML = inner;
  layer.append(el);
  return el;
}

/** Something that can be thrown, `size` wide. fly() moves it in a bow, over and over, and it stays where it lands. */
function thing(what, at, size) {
  const el = put('thing', at.x, at.y, size, `<img src="${picture(`item/${what}`, () => item(what))}" alt="">`);
  let now = { ...at, lean: 0, scale: 1 };
  return {
    el, size, img: el.firstChild, off: () => el.remove(),
    /** The steps are worked out once; from then on the phone only moves a finished picture. */
    fly(to, { ms, turns = 0, bow = 0.2, from = now.scale, scale = now.scale, lean = 0, fade }) {
      const a = now, far = Math.hypot(to.x - a.x, to.y - a.y), n = 14, first = lean - turns * 360;
      const steps = Array.from({ length: n + 1 }, (_, i) => {
        const t = i / n, x = mix(a.x, to.x, t) - at.x, y = mix(a.y, to.y, t) - bow * far * 4 * t * (1 - t) - at.y;
        return { transform: `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${mix(first, lean, t).toFixed(1)}deg) scale(${mix(from, scale, t).toFixed(3)})`, ...(fade ? { opacity: t < 0.55 ? 1 : (1 - t) / 0.45 } : {}) };
      });
      now = { x: to.x, y: to.y, lean, scale };
      return done(el.animate(steps, { duration: ms, easing: 'linear', fill: 'forwards' }));
    },
    /** Slides off and is gone. */
    drop(turns = 0.35) { this.fly({ x: now.x + (Math.random() - 0.5) * 80, y: now.y + 210 }, { ms: 560, turns, lean: now.lean + turns * 360, bow: 0.12, fade: true }).then(() => el.remove()); },
  };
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

/**
 * One throw from a point to a picture. `then`: the picture that really gets it, when that is another one.
 * `land()` is called in the moment it hits, or misses. `code`: the face it leaves its mark on.
 */
async function flight({ what, did, mark, from, to, then, code, loud, land }) {
  const mine = turn, off = () => mine !== turn, a = box(to), size = Math.max(50, Math.min(170, a.w * 0.8)), it = thing(what, from, size);
  if ((did === 'next' || did === 'back') && !then) did = 'gone'; // whoever really gets it is not on the screen
  const b = then ? box(then) : a, got = then ?? to, away = { x: a.x + (a.x > from.x ? 1 : -1) * innerWidth * 0.8, y: a.y - 80 };
  const say = (name, o = {}) => play(name, { gain: loud, ...o }), hit = () => { land(); wobble(got); };
  const past = async () => { dodge(to); say('duck'); if (did === 'duck') land(); await it.fly(away, { ms: 440, turns: 1.4, lean: 500, bow: 0.05, fade: true }); it.off(); if (did === 'gone' && !off()) land(); };

  if (what === 'gun') {
    // it stops beside the face, takes its time, and goes off by itself
    const goal = did === 'back' ? b : a, left = goal.left > size * 0.75, flip = left ? 1 : -1, x = left ? goal.left - size * 0.16 : goal.left + goal.w + size * 0.16;
    it.img.style.transform = `scaleX(${flip})`;
    say('flap', { ms: 380 });
    await it.fly({ x, y: goal.y }, { ms: 400, turns: 1, from: 1.4 }); if (off()) return;
    say('cock');
    await wait(340); if (off()) return;
    const kick = far => it.img.animate([{ rotate: '0deg', translate: '0 0' }, { rotate: `${-26 * flip * far}deg`, translate: `${-20 * flip * far}px 0`, offset: 0.22 }, { rotate: '0deg', translate: '0 0' }], { duration: 280, easing: 'ease-out' });
    if (did === 'dud') {
      for (const last of [false, true]) { say('click'); kick(0.25); if (last) land(); await wait(250); if (off()) return; }
    } else {
      say('bang'); kick(1);
      const light = put('muzzle', x + flip * size * 0.62, goal.y - size * 0.15, size * 0.9);
      done(light.animate([{ transform: 'scale(.3)', opacity: 1 }, { transform: 'scale(1.1)', opacity: 1, offset: 0.35 }, { transform: 'scale(1.25)', opacity: 0 }], { duration: 190, fill: 'forwards' })).then(() => light.remove());
      if (did === 'next') dodge(to);
      if (did === 'gone') land(); else hit();
      await wait(440); if (off()) return;
    }
    return it.drop(0.3 * flip);
  }

  if (what === 'grenade') {
    say('pin');
    const foot = p => ({ x: p.x, y: p.top + p.w * 0.8 });
    await it.fly(foot(a), { ms: 580, turns: 1, bow: 0.34, from: 1.5, scale: 0.75 }); if (off()) return;
    if (did === 'duck' || did === 'gone') { const quiet = loud * 0.3; await past(); return off() || play('boom', { gain: quiet }); }
    if (did === 'back') { wobble(to); say('flap', { ms: 440 }); await it.fly(foot(b), { ms: 480, turns: -1, bow: 0.4 }); if (off()) return; }
    say('fuse', { ms: 600 });
    await done(it.img.animate([1, 1.16, 1, 1.2, 1, 1.3].map(s => ({ scale: String(s), filter: s > 1 ? 'brightness(1.6) drop-shadow(0 0 12px #FF6B57)' : 'brightness(1) drop-shadow(0 0 0 #FF6B57)' })), { duration: 600, easing: 'ease-in-out' })); if (off()) return;
    say(mark === 'p' ? 'seeds' : 'boom');
    burst({ x: b.x, y: b.y + b.w * 0.05 }, Math.max(110, b.w * 1.4), mark === 'p' ? SEEDS : FIRE);
    it.off();
    return hit();
  }

  const knife = what === 'knife', ms = knife ? 380 : 540, k = knifeAt(code);
  const goal = p => (knife ? { x: p.left + p.w * k.x, y: p.top + p.w * k.y } : { x: p.x, y: p.y + p.w * 0.06 }), end = p => (knife ? { lean: k.lean, scale: p.w * k.size / size } : { scale: Math.min(0.8, p.w * 0.66 / size) });
  say(knife ? 'fling' : 'flap', { ms });
  await it.fly(did === 'hit' ? goal(a) : { x: a.x, y: a.top - 4 }, { ms, turns: knife ? 2 : 2.2, bow: knife ? 0.1 : 0.22, from: 1.6, ...end(a) }); if (off()) return;
  if (did === 'duck' || did === 'gone') return past();
  if (did === 'next') { dodge(to); say('duck', { gain: loud * 0.6 }); await it.fly(goal(b), { ms: 280, turns: 1, bow: 0.15, ...end(b) }); if (off()) return; }
  say(knife ? 'stick' : 'slap');
  hit();
  if (knife) return it.off(); // from now on it is part of the picture
  it.img.animate([{ scale: '1.35 .7' }, { scale: '1.2 .85', offset: 0.5 }, { scale: '1 1' }], { duration: 220, easing: 'ease-out' });
  if (wears(code)) say(wears(code), { gain: loud * 0.7 });
  await wait(240);
  if (!off()) it.drop();
}

/* ---------- what everybody hears of it ---------- */

/** One line below the face, never outside the screen. A new one for the same face takes the place of the old one. */
function caption(text, at, key) {
  const el = put('said');
  el.textContent = text;
  const w = el.offsetWidth, h = el.offsetHeight, x = Math.max(8, Math.min(innerWidth - w - 8, at.x - w / 2)), y = Math.min(innerHeight - h - 12, at.top + at.w + 4);
  el.style.cssText = `left:${x}px;top:${y}px`;
  // one for each face, three at most, and none on top of another: the newest stays
  const under = o => o.offsetLeft < x + w && x < o.offsetLeft + o.offsetWidth && o.offsetTop < y + h && y < o.offsetTop + o.offsetHeight;
  for (const s of [...said]) if (s.key === key || said.length > 2 || under(s.el)) { s.el.remove(); said.splice(said.indexOf(s), 1); }
  const mine = { key, el };
  said.push(mine);
  setTimeout(() => { el.remove(); said = said.filter(s => s !== mine); }, 2300);
}
/** Over everything on the phone of whoever got it. It is gone by itself and stops no thumb. */
function mine(s, marks, mark, from, text) {
  const el = put('ouch');
  el.append(Object.assign(new Image(), { src: portrait(s.face, 'ouch', marks), alt: '' }), Object.assign(document.createElement('b'), { textContent: BANG[mark] }), Object.assign(document.createElement('p'), { textContent: text }));
  if (from && from !== s) { const small = document.createElement('small'), name = document.createElement('bdi'); name.textContent = from.name; small.append('من ', name); el.append(small); }
  shake(el, 1);
  setTimeout(() => el.remove(), 1700);
}

const top = () => document.querySelector('.show') ?? [...document.querySelectorAll('.sheet')].at(-1) ?? document.getElementById('app');
/** The largest picture of this player in whatever lies on top, if it can be seen. */
function find(id) {
  let best = null, size = 0;
  for (const el of top().querySelectorAll('[data-who]')) {
    if (el.dataset.who !== id) continue;
    const r = el.getBoundingClientRect();
    if (r.width > size && r.bottom > 20 && r.top < innerHeight - 20) { best = el; size = r.width; }
  }
  return best;
}

export function aim(id) {
  const el = find(id);
  if (!el || calm.matches) return;
  const a = box(el), ring = put('aim', a.x, a.y, a.w * 1.16);
  ring.animate([{ transform: 'scale(1.5) rotate(-50deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 150, easing: 'ease-out' });
  aimed.push(ring);
  setTimeout(() => ring.remove(), 1600); // the line is gone, or the pistol takes its time
}

const hold = (id, marks) => { const held = { ...S.held }; if (marks == null) delete held[id]; else held[id] = marks; set({ held }); };
function hurt(id) {
  clearTimeout(sore[id]);
  set({ moods: { ...S.moods, [id]: 'ouch' } });
  sore[id] = setTimeout(() => { const moods = { ...S.moods }; delete moods[id]; set({ moods }); }, 1500);
}
/** The next faces, painted before they are needed: some phones show nothing while a new picture is on its way. */
const prepare = (face, marks) => { for (const mood of ['ouch', 'calm']) { const i = new Image(); i.src = portrait(face, mood, marks); i.decode?.().catch(() => {}); } };

function show(t, old) {
  const [from, to, at] = [t.from, t.to, t.at].map(seat), { me } = S.v, now = turn;
  if (!at || !to) return;
  if (t.mark) {
    waiting[t.at] = (waiting[t.at] ?? 0) + 1;
    S.held = { ...S.held, [t.at]: S.held[t.at] ?? old.seats.find(s => s.id === t.at)?.marks ?? '' };
    prepare(at.face, stain(S.held[t.at], t.mark));
  }
  const target = find(t.to), real = t.at === t.to ? null : find(t.at), ring = t.from === me ? aimed.shift() : null;
  // many phones lie in one room: the one that got it is loud, the one that threw it less, the others hardly
  const loud = t.at === me ? 1 : t.from === me ? 0.75 : 0.22;
  const land = () => {
    ring?.remove();
    if (now !== turn) return;
    const lines = HITS[t.what][t.what === 'grenade' && t.did === 'hit' ? t.mark : t.did], text = fill(walk(lines, t.n, S.v.code), { from, to, at }), place = find(t.at) ?? target;
    if (t.mark) {
      const marks = --waiting[t.at] > 0 ? stain(S.held[t.at] ?? '', t.mark) : null;
      const after = marks ?? at.marks;
      hold(t.at, marks);
      hurt(t.at);
      if (target || t.at === me) setTimeout(() => now === turn && play('ouch', { face: at.face, g: at.g, gain: loud * 0.8 }), 90);
      if (t.at === me) {
        buzz(t.what === 'grenade' ? [40, 30, 160] : [70, 40, 50]);
        // not while he looks at his card, not over somebody's last scene, and not all the time
        if (performance.now() - big > 3200 && !document.querySelector('.flip.open, .show.fall')) { big = performance.now(); return mine(at, after, t.mark, from, text); }
      }
    }
    if (place && !document.querySelector('.flip.open')) caption(text, box(place), t.at);
  };
  if (document.hidden) return land();
  if (calm.matches || !target || flying >= FULL) {
    if (t.mark && (target || t.at === me)) play({ s: 'slap', k: 'stick', h: 'bang', b: 'boom', p: 'seeds' }[t.mark], { gain: loud });
    return land();
  }
  // from the hand of this phone, or from the face of whoever threw it
  const hand = t.from === me ? top().querySelector(`[data-arm=${t.what}]`) : find(t.from), start = hand ? box(hand) : { x: innerWidth / 2, y: innerHeight + 60 };
  flying++;
  flight({ what: t.what, did: t.did, mark: t.mark, from: start, to: target, then: real, code: at.face, loud, land }).catch(land).finally(() => { flying--; });
}

export function air(v, old) {
  if (v.code !== room) { room = v.code; seen = null; }
  const list = v.air ?? [], same = old?.phase === v.phase;
  if (!same) still();
  // the first view after opening the page is not news: the marks are there already
  else if (seen !== null) list.filter(t => t.n > seen).slice(-4).forEach((t, i) => (i ? setTimeout(() => S.v && show(t, old), i * 140) : show(t, old)));
  seen = Math.max(seen ?? 0, list.at(-1)?.n ?? 0);
}

/** A flight without a server. `code`: the face, so a knife knows where to stay. `land(mark)` when it has hit. */
export function toss(el, what, code, land) {
  const mark = { slipper: 's', knife: 'k', gun: 'h', grenade: Math.random() < 0.4 ? 'p' : 'b' }[what];
  if (calm.matches) return land(mark);
  if (flying >= FULL) return;
  flying++;
  flight({ what, did: 'hit', mark, from: { x: innerWidth * (0.2 + Math.random() * 0.6), y: innerHeight + 70 }, to: el, code, loud: 0.8, land: () => { land(mark); buzz(30); } }).catch(() => {}).finally(() => { flying--; });
}

export function still() {
  turn++;
  hush();
  layer?.replaceChildren();
  Object.values(sore).forEach(clearTimeout);
  waiting = {}; sore = {}; said = []; aimed = [];
  if (Object.keys(S.held).length || Object.keys(S.moods).length) set({ held: {}, moods: {} });
}
