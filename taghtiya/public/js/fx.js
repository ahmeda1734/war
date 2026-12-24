// Things that fly: slippers, tomatoes, roses and confetti. All drawn above the page and removed after.
import { slipper } from './faces.js';
import { PALETTE } from './brand.js';
import { buzz, play } from './sfx.js';
import { S, set, who } from './store.js';

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const layer = () => document.getElementById('fx');

export const THINGS = {
  slipper: { name: 'نعال', svg: `<svg viewBox="-46 -30 92 60">${slipper()}</svg>`, mood: 'dizzy', hit: 'slap', cry: 'ouch' },
  tomato: {
    name: 'طماطة', mood: 'angry', hit: 'splat', cry: 'yuck',
    svg: '<svg viewBox="-46 -40 92 80"><circle cy="5" r="29" fill="#E5383B"/><ellipse cx="-11" cy="-5" rx="7" ry="9" fill="#FF7B7D" transform="rotate(25 -11 -5)"/><path d="M0-19C-8-30-18-27-20-21-12-22-9-17-12-9-5-13-2-12 0-6 2-12 5-13 12-9 9-17 12-22 20-21 18-27 8-30 0-19Z" fill="#4C9A2A"/><path d="M0-19Q1-29 7-33" stroke="#3B7A20" stroke-width="5" stroke-linecap="round" fill="none"/></svg>',
  },
  rose: {
    name: 'وردة', mood: 'love', hit: 'sparkle', cry: 'giggle',
    svg: '<svg viewBox="-46 -40 92 80"><path d="M0 2Q4 20 0 38" stroke="#4C9A2A" stroke-width="5.500" stroke-linecap="round" fill="none"/><path d="M2 24C10 12 22 14 25 18 20 28 10 30 2 24Z" fill="#5DB338"/><circle cy="-12" r="20" fill="#E63462"/><path d="M-20-12A20 20 0 0 1 0-32 24 24 0 0 0-6-6 22 22 0 0 1-20-12Z" fill="#FF6B92"/><path d="M-9-14Q-6-23 3-21T9-11 0-5-7-12Q-4-17 1-15" stroke="#A71E44" stroke-width="3.400" fill="none" stroke-linecap="round"/></svg>',
  },
};
const SPLAT = '<svg viewBox="-60 -60 120 120"><path d="M-4-50C6-52 8-34 18-34S36-46 42-36 34-20 38-10 58-2 54 10 36 14 32 22 38 44 26 46 12 34 2 38-10 56-22 50-20 32-28 26-52 26-54 14-38 4-38-6-54-22-46-32-28-28-22-34-14-48-4-50Z" fill="#E5383B" opacity=".92"/><circle cx="50" cy="-40" r="6" fill="#E5383B"/><circle cx="-50" cy="42" r="5" fill="#E5383B"/></svg>';

const faceOf = id => {
  const all = [...document.querySelectorAll(`[data-p="${id}"]`)];
  const box = all.map(e => [e, e.getBoundingClientRect()]).filter(([, b]) => b.width && b.bottom > 0 && b.top < innerHeight);
  return box.sort((a, b) => b[1].width - a[1].width)[0]?.[0];
};
const centre = b => [b.left + b.width / 2, b.top + b.height / 2];

function put(html, size, cls = '') {
  const e = document.createElement('div');
  e.className = `flying ${cls}`;
  e.style.width = `${size}px`;
  e.innerHTML = html;
  layer().append(e);
  return e;
}

/** Everybody sees the throw; the one who is hit gets it in the middle of the screen. */
export function throwThing({ from, to, what }) {
  const T = THINGS[what];
  if (!T || !layer()) return;
  const mine = to === S.v?.me, target = faceOf(to), start = faceOf(from);
  if (!target && !mine) return;
  const size = 62;
  const [bx, by] = mine ? [innerWidth / 2, innerHeight * 0.42] : centre(target.getBoundingClientRect());
  const [ax, ay] = start && !mine ? centre(start.getBoundingClientRect()) : [innerWidth * (0.2 + Math.random() * 0.6), innerHeight + 60];
  const e = put(T.svg, size);
  const land = () => {
    e.remove();
    if (mine) onMe(what, from); else hit(target, what, bx, by);
    feel(to, T.mood);
    play(T.hit);
    play(T.cry, who(to).face);
  };
  if (calm()) return land();
  play('whoosh');
  const at = (x, y, r, s) => `translate(${x - size / 2}px,${y - size / 2}px) rotate(${r}deg) scale(${s})`;
  const up = Math.min(ay, by) - 90 - Math.random() * 60, side = ax < bx ? 1 : -1;
  const fly = e.animate([
    { transform: at(ax, ay, 0, 0.7), easing: 'cubic-bezier(.2,.6,.5,1)' },
    { transform: at((ax + bx) / 2, up, 320 * side, mine ? 1.8 : 1.35), easing: 'cubic-bezier(.5,0,.9,.6)' },
    { transform: at(bx, by, 700 * side, mine ? 3.4 : 1.05) },
  ], { duration: mine ? 620 : 560 });
  fly.onfinish = land;
  fly.oncancel = () => e.remove();
}

function hit(target, what, x, y) {
  target.animate(what === 'rose'
    ? [{ transform: 'none' }, { transform: 'scale(1.18)' }, { transform: 'none' }]
    : [{ transform: 'none' }, { transform: 'translate(9px,5px) rotate(16deg) scale(.86)' }, { transform: 'translate(-6px,0) rotate(-11deg)' }, { transform: 'translate(3px,0) rotate(5deg)' }, { transform: 'none' }], { duration: 480, easing: 'ease-out' });
  burst(x, y, what === 'rose' ? ['#FF8FC7', '#E63462'] : what === 'tomato' ? ['#E5383B', '#FF7B7D'] : ['#FFC21A', '#2D2A32']);
}
function onMe(what, from) {
  const name = S.v?.players.find(p => p.id === from)?.name ?? '';
  const e = put(what === 'tomato' ? SPLAT : THINGS[what].svg, Math.min(innerWidth * 0.72, 320), 'on-me');
  const tag = document.createElement('b');
  tag.textContent = `${THINGS[what].name} من ${name}!`;
  e.append(tag);
  buzz(what === 'rose' ? 40 : [90, 40, 60]);
  if (what !== 'rose' && !calm()) document.getElementById('app').animate([0, 9, -7, 5, -3, 0].map(x => ({ transform: x ? `translate(${x}px,${x / 2}px)` : 'none' })), 340);
  const a = e.animate(calm() ? [{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }] : [
    { transform: 'translate(-50%,-50%) scale(1.5) rotate(-8deg)', opacity: 1 },
    { transform: 'translate(-50%,-50%) scale(1) rotate(4deg)', opacity: 1, offset: 0.12 },
    { transform: 'translate(-50%,-50%) scale(1) rotate(4deg)', opacity: 1, offset: 0.62, easing: 'cubic-bezier(.6,0,1,.6)' },
    { transform: 'translate(-50%,70vh) scale(.95) rotate(18deg)', opacity: 1 },
  ], { duration: 1500 });
  a.onfinish = a.oncancel = () => e.remove();
}

/** A face keeps its new expression for a moment. */
const timers = {};
export function feel(id, mood, ms = 1900) {
  set({ mood: { ...S.mood, [id]: mood } });
  clearTimeout(timers[id]);
  timers[id] = setTimeout(() => {
    const { [id]: _, ...rest } = S.mood;
    set({ mood: rest });
  }, ms);
}

export function burst(x, y, colors, n = 9) {
  if (calm() || !layer()) return;
  for (let i = 0; i < n; i++) {
    const e = document.createElement('i');
    e.className = 'spark';
    e.style.background = colors[i % colors.length];
    layer().append(e);
    const a = (i / n) * 6.283 + Math.random() * 0.5, d = 38 + Math.random() * 46;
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
