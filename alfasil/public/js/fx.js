// Things that fly: slippers, tomatoes, roses, whatever they knock off, and confetti. All drawn above the
// page and removed after. The server decides what a hit does (hurt.js); here it takes off, lands and hurts.
import { PALETTE } from './brand.js';
import { piece, pile, rose, slipper, tomato } from './faces.js';
import { many } from './hurt.js';
import { hitLine } from './lines.js';
import { buzz, play } from './sfx.js';
import { S, marksOf, set, who } from './store.js';

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const layer = () => document.getElementById('fx');
const after = (ms, fn) => setTimeout(fn, ms);

export const THINGS = {
  slipper: { name: 'نعال', svg: `<svg viewBox="-46 -30 92 60">${slipper()}</svg>`, mood: 'dizzy', hit: 'slap', cry: 'ouch', juice: ['#FFC21A', '#2D2A32'] },
  tomato: { name: 'طماطة', svg: `<svg viewBox="-46 -40 92 80">${tomato()}</svg>`, mood: 'angry', hit: 'splat', cry: 'yuck', juice: ['#DB2B33', '#F4604F', '#FFE59A'] },
  rose: { name: 'وردة', svg: `<svg viewBox="-46 -40 92 80">${rose()}</svg>`, mood: 'love', hit: 'sparkle', cry: 'giggle', juice: ['#FF8FC7', '#E63462'] },
};
/** By `did`: how far down the face it lands, one more sound, and another expression where it is funnier. */
const LANDS = {
  h: { y: 0.24, sound: 'whee', mood: 'shock' }, s: { y: 0.2, sound: 'boing' }, x: { y: 0.1, sound: 'clatter' },
  e: { y: 0.56, sound: 'bonk' }, n: { y: 0.67, sound: 'honk' }, c: { y: 0.67, sound: 'honk' }, d: { y: 0.8, sound: 'tooth' },
  m: { y: 0.74, sound: 'rip', mood: 'shock' }, g: { y: 0.56, sound: 'clink' }, r: { y: 0.36 }, o: { y: 0.1, mood: 'cool' },
};

/* ---------- finding faces ---------- */

/** The biggest picture of this player on the screen; the little one in the tray only if there is no other. */
const faceOf = id => {
  const all = [...document.querySelectorAll(`[data-p="${id}"]`)].map(e => [e, e.getBoundingClientRect(), e.closest('.tray') ? 0 : 1]);
  return all.filter(([, b]) => b.width && b.bottom > 0 && b.top < innerHeight).sort((a, b) => b[2] - a[2] || b[1].width - a[1].width)[0]?.[0];
};
const centre = b => [b.left + b.width / 2, b.top + b.height / 2];
/** Where this phone's own face shows up when somebody throws at it. Mirror() in ui.js uses the same box. */
const myBox = () => {
  const width = Math.min(innerWidth * 0.5, innerHeight * 0.3, 230), height = width * 136 / 124;
  return { left: (innerWidth - width) / 2, top: innerHeight * 0.4 - height / 2, width, height };
};
/** A close-up of my own face, but never over the show, and not for longer than people can bear. */
let since = 0, until = 0;
function closeUp() {
  const t = performance.now();
  if (['count', 'reveal', 'verdict'].includes(S.v.phase) || (faceOf(S.v.me)?.getBoundingClientRect().width ?? 0) > myBox().width * 0.7 && !S.hit) return false;
  if (S.hit) return t - since < 4500;
  if (t < until) return false;
  since = t;
  return true;
}

function put(html, size, cls = '') {
  const e = document.createElement('div');
  e.className = `flying ${cls}`;
  e.style.width = `${size}px`;
  e.innerHTML = html;
  layer().append(e);
  return e;
}
const run = (e, frames, options) => { const a = e.animate(frames, options); a.onfinish = a.oncancel = () => e.remove(); return a; };

/* ---------- a face keeps its old look until the thing lands ---------- */

const air = {}; // id -> { n: how many are on their way, got: the view that was current when the last one left }
function hold(id) {
  const a = (air[id] ??= { n: 0 });
  a.n++;
  a.got = S.v.got;
  S.hurt[id] ??= marksOf(who(id));
}
function land(id, now) {
  const a = air[id];
  if (!a) return;
  if (--a.n > 0) return void set({ hurt: { ...S.hurt, [id]: now } });
  delete air[id];
  const { [id]: _, ...hurt } = S.hurt;
  // a view that came in after the throw already carries the marks, or a wash that came after them
  set(a.got === S.v?.got ? { hurt, v: { ...S.v, players: S.v.players.map(p => (p.id === id ? { ...p, hurt: now } : p)) } } : { hurt });
}

/* ---------- the throw ---------- */

let up = 0;
/** Everybody sees the throw. The one who is hit gets their own face, big, in the middle of the screen. */
export function throwThing(e) {
  if (!THINGS[e.what] || !S.v || !layer()) return;
  hold(e.to);
  // a stray slipper leaves the head that ducked under it
  if (e.by && !calm()) after(500, () => fly(e)); else fly(e);
}

function fly(e) {
  // nobody is looking, or there is no room left in the air: just let it have happened
  if (!S.v || document.hidden || up > 14) return land(e.to, e.now);
  const T = THINGS[e.what], mine = e.to === S.v.me && closeUp(), L = LANDS[e.did] ?? { y: 0.56 };
  if (!mine && !faceOf(e.to)) return land(e.to, e.now);
  if (mine) mirror({ e });
  if (calm()) return hit(e, 1, mine);
  const to = mine ? myBox() : faceOf(e.to).getBoundingClientRect(), size = 62;
  const mineToThrow = e.from === S.v.me && !e.by && document.querySelector(`.tray [data-t="${e.what}"]`);
  const start = mineToThrow || (e.from !== e.to && faceOf(e.from));
  const [ax, ay] = start ? centre(start.getBoundingClientRect()) : [innerWidth * (0.2 + Math.random() * 0.6), innerHeight + 60];
  const bx = to.left + to.width * (0.5 + (e.did === 'r' ? 0.34 : 0)), by = to.top + to.height * L.y;
  const fits = to.width * 92 / 124 / size, big = mine ? 1.9 : 1.35; // lands at the size a slipper has on that face
  const o = put(T.svg, size), side = ax < bx ? 1 : -1, high = Math.max(-20, Math.min(ay, by) - 90 - Math.random() * 60);
  const at = (x, y, r, s) => `translate(${x - size / 2}px,${y - size / 3}px) rotate(${r}deg) scale(${s})`;
  const ms = mine ? 640 : 560;
  play('whoosh');
  up++;
  const a = o.animate([
    { transform: at(ax, ay, 0, 0.7), easing: 'cubic-bezier(.2,.6,.5,1)' },
    { transform: at((ax + bx) / 2, high, 330 * side, big), easing: 'cubic-bezier(.5,0,.9,.6)' },
    { transform: at(bx, by, 720 * side - 9, fits) },
  ], { duration: ms });
  if (e.did === 'o') after(ms - 170, () => duck(faceOf(e.to)));
  a.onfinish = () => { o.remove(); up--; hit(e, side, mine); };
  a.oncancel = () => { o.remove(); up--; land(e.to, e.now); };
}

const duck = face => face?.animate([{ transform: 'none' }, { transform: 'translateY(24%) scale(1.12,.62)', offset: 0.3 }, { transform: 'translateY(24%) scale(1.12,.62)', offset: 0.6 }, { transform: 'translateY(-6%) scale(.97,1.06)', offset: 0.85 }, { transform: 'none' }], { duration: 620, easing: 'ease-out' });

/** It has arrived: the face changes, parts come loose, and everybody hears about it. */
function hit(e, side, mine) {
  const p = who(e.to), T = THINGS[e.what], L = LANDS[e.did] ?? {}, before = marksOf(p);
  land(e.to, e.now);
  const face = faceOf(e.to);
  if (!S.v || (!face && !mine)) return;
  const box = mine ? myBox() : face.getBoundingClientRect(), line = hitLine(p, e);
  const missed = e.did === 'o', kind = e.what === 'rose', off = 'gm'.includes(e.did) && many(e.now, e.did) > 1; // glasses or moustache are gone for good
  feel(e.to, L.mood ?? (off ? 'shock' : T.mood), mine ? 1000 : 1500);
  if (mine) mirror({ e, line }); else caption(e.to, line, box);
  if (e.to === S.v.me) buzz(kind || missed ? 40 : [90, 40, 60]);
  if (missed) return play('duck');

  play(T.hit);
  shout(T.cry, e.to, p.face);
  const more = off && e.did === 'g' ? 'glass' : e.did[0] === '-' ? 'wipe' : L.sound;
  if (more) after(90, () => play(more));
  if (calm()) return;

  if (kind) face?.animate([{ transform: 'none' }, { transform: 'scale(1.16) rotate(4deg)' }, { transform: 'none' }], { duration: 480, easing: 'ease-out' });
  else {
    const k = side;
    face?.animate([{ transform: 'none' }, { transform: `translate(${9 * k}%,4%) rotate(${17 * k}deg) scale(1.1,.82)` }, { transform: `translate(${-6 * k}%,0) rotate(${-11 * k}deg) scale(.95,1.06)` }, { transform: `translate(${3 * k}%,0) rotate(${5 * k}deg)` }, { transform: 'none' }], { duration: 520, easing: 'ease-out' });
    if (mine) document.getElementById('app').animate([0, 9, -7, 5, -3, 0].map(x => ({ transform: x ? `translate(${x}px,${x / 2}px)` : 'none' })), 340);
  }
  const x = box.left + box.width / 2, y = box.top + box.height * (L.y ?? 0.56);
  if (e.what === 'tomato') drops(x, y, box.width); else burst(x, y, T.juice, 9, Math.max(0.8, box.width / 90));

  const loose = off || e.did === 'h' || e.did === 'd' ? [piece(e.did, p.face, before)] : e.did === 'x' ? pile.map(s => [s, 60, 4]) : [];
  if (many(before, 'r') > many(e.now, 'r') && !kind) loose.push(piece('r', p.face, before));
  loose.forEach((part, i) => fall(part, box, i % 2 ? -side : side, 1 + i * 0.35));
  // what did not stay bounces off
  if (e.what === 'slipper' && e.did !== 's') fall([slipper(60, 14 + 122 * ((L.y ?? 0.56) - 0.2), 1, -9), 60, 40], box, -side, 1.2);
}

/** A loose part starts exactly where it sat on the face, hops, spins, and falls out of the picture. */
function fall([art, ox, oy], box, side, k = 1) {
  if (!art) return;
  const e = put(`<svg viewBox="-2 -14 124 136">${art}</svg>`, box.width);
  e.style.transformOrigin = `${(ox + 2) / 1.24}% ${(oy + 14) / 1.36}%`;
  const at = (x, y, r, s) => `translate(${box.left + x}px,${box.top + y}px) rotate(${r}deg) scale(${s})`;
  const grow = Math.max(1, Math.min(1.9, 80 / box.width)), hop = (50 + box.width * 0.45) * k, far = (70 + box.width * 0.5) * k;
  run(e, [
    { transform: at(0, 0, 0, 1), easing: 'cubic-bezier(.15,.7,.5,1)' },
    { transform: at(far * 0.45 * side, -hop, 170 * side, grow), offset: 0.36, easing: 'cubic-bezier(.5,0,.85,.5)' },
    { transform: at(far * 1.3 * side, innerHeight - box.top + 60, 620 * side, grow) },
  ], { duration: 1250 });
}

/** Tomato juice goes everywhere, and then down. */
function drops(x, y, w, n = 12) {
  for (let i = 0; i < n; i++) {
    const e = document.createElement('i'), s = 5 + Math.random() * Math.min(15, 5 + w / 14), dx = (Math.random() - 0.5) * (90 + w * 1.5), hop = 20 + Math.random() * (50 + w * 0.5);
    e.className = 'spark';
    Object.assign(e.style, { width: `${s}px`, height: `${s}px`, background: THINGS.tomato.juice[i % 6 === 5 ? 2 : i % 3 === 2 ? 1 : 0] });
    layer().append(e);
    run(e, [
      { transform: `translate(${x}px,${y}px)`, easing: 'cubic-bezier(.1,.7,.5,1)' },
      { transform: `translate(${x + dx * 0.7}px,${y - hop}px)`, offset: 0.4, easing: 'cubic-bezier(.5,0,.9,.6)' },
      { transform: `translate(${x + dx}px,${y + 120 + Math.random() * 160}px) scale(.7,1.5)`, opacity: 1, offset: 0.9 },
      { transform: `translate(${x + dx}px,${y + 200 + Math.random() * 160}px) scale(.4,1.6)`, opacity: 0 },
    ], { duration: 640 + Math.random() * 320 });
  }
}

/* ---------- what people say about it ---------- */

const last = {};
/** One voice per face at a time, however many slippers arrive. */
function shout(cry, id, face) {
  const t = performance.now();
  if (t - (last[id] ?? -999) < 260) return;
  last[id] = t;
  play(cry, face);
}

const caps = {};
/** A word above the face, like in a comic. The newest one wins. */
function caption(id, text, box) {
  if (!text || (S.hit && !S.hit.out)) return; // the close-up has the floor
  caps[id]?.remove();
  const e = (caps[id] = document.createElement('div'));
  e.className = 'cap';
  e.textContent = text;
  layer().append(e);
  const w = e.offsetWidth, h = e.offsetHeight, top = box.top - h * 0.7;
  e.style.left = `${Math.max(6, Math.min(innerWidth - w - 6, box.left + box.width / 2 - w / 2))}px`;
  e.style.top = `${top < 54 ? box.bottom - h * 0.3 : top}px`;
  run(e, calm() ? [{ opacity: 1 }, { opacity: 1 }] : [
    { transform: 'scale(.4) rotate(-8deg)', easing: 'cubic-bezier(.3,1.6,.5,1)' }, { transform: 'scale(1) rotate(-3deg)', offset: 0.14 },
    { transform: 'scale(1) rotate(-3deg)', opacity: 1, offset: 0.86 }, { transform: 'translateY(-10px) scale(.9)', opacity: 0 },
  ], { duration: 1700 });
}

let closing, gone;
/** This phone's own face, looking back at its owner while the others are at it. */
function mirror({ e, line }) {
  clearTimeout(closing);
  clearTimeout(gone);
  const old = S.hit?.out ? null : S.hit;
  if (!old) for (const c of Object.values(caps)) c.remove();
  set({ hit: line === undefined ? { ...old, box: myBox() } : { box: myBox(), what: e.what, stray: !!e.by, name: who(e.by ?? e.from).name, line, n: (old?.n ?? 0) + 1 } });
  closing = after(line === undefined ? 1600 : 2000, () => {
    if (performance.now() - since > 4500) until = performance.now() + 4000; // it had its time, now the screen has
    set({ hit: S.hit && { ...S.hit, out: true } });
    gone = after(200, () => set({ hit: null }));
  });
}

/** A face keeps its new expression for a moment. */
const timers = {};
export function feel(id, mood, ms = 1500) {
  set({ mood: { ...S.mood, [id]: mood } });
  clearTimeout(timers[id]);
  timers[id] = setTimeout(() => {
    const { [id]: _, ...rest } = S.mood;
    set({ mood: rest });
  }, ms);
}

export function burst(x, y, colors, n = 9, k = 1) {
  if (calm() || !layer()) return;
  for (let i = 0; i < n; i++) {
    const e = document.createElement('i');
    e.className = 'spark';
    e.style.background = colors[i % colors.length];
    layer().append(e);
    const a = (i / n) * 6.283 + Math.random() * 0.5, d = (38 + Math.random() * 46) * k;
    e.animate([{ transform: `translate(${x}px,${y}px) scale(1)` }, { transform: `translate(${x + Math.cos(a) * d}px,${y + Math.sin(a) * d}px) scale(0)` }], { duration: 420 + Math.random() * 200, easing: 'cubic-bezier(.1,.7,.4,1)' }).onfinish = () => e.remove();
  }
}

/* ---------- confetti, in the shape of signal bars ---------- */

let bits = [], running = false;
export function confetti(n = 110, from = null) {
  const c = document.getElementById('confetti');
  if (!c || calm()) return;
  const k = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight;
  if (c.width !== W * k) { c.width = W * k; c.height = H * k; }
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1;
    bits.push(from
      ? { x: from[0], y: from[1], vx: (Math.random() - 0.5) * 620, vy: -260 - Math.random() * 520 }
      : { x: W / 2 + side * (W / 2 + 10), y: H * (0.55 + Math.random() * 0.25), vx: -side * (120 + Math.random() * 460), vy: -420 - Math.random() * 620 });
    Object.assign(bits.at(-1), { w: 6 + Math.random() * 5, h: 10 + Math.random() * 16, r: Math.random() * 6, vr: (Math.random() - 0.5) * 14, c: PALETTE[i % 5], life: 3.6 });
  }
  if (running) return;
  running = true;
  const g = c.getContext('2d');
  let last = performance.now();
  const step = now => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, W, H);
    bits = bits.filter(b => b.y < H + 40 && (b.life -= dt) > 0);
    for (const b of bits) {
      b.vy += 900 * dt; b.vx *= 1 - 1.1 * dt; b.vy *= 1 - 0.6 * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt;
      g.save();
      g.translate(b.x, b.y); g.rotate(b.r); g.scale(1, Math.cos(b.r * 1.7));
      g.globalAlpha = Math.min(1, b.life * 2);
      g.fillStyle = b.c;
      g.beginPath();
      g.roundRect(-b.w / 2, -b.h / 2, b.w, b.h, b.w / 2);
      g.fill();
      g.restore();
    }
    if (bits.length) requestAnimationFrame(step);
    else { running = false; g.clearRect(0, 0, W, H); }
  };
  requestAnimationFrame(step);
}
