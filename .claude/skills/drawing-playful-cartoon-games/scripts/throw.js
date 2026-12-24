// Slapstick for a web game: a thing flies from one face to another, lands, hurts, and whatever it knocks
// off falls out of the picture. No dependencies besides the drawings.
//
//   const table = slapstick({ layer, faceOf, look, show, say, play });
//   server: const { marks, did } = strike(face, marks, 'slipper');  -> tell every phone { from, to, what, did, now: marks }
//   phone:  table.throwThing(event);
//
// layer        a fixed, full-screen element above the page with `pointer-events: none; overflow: hidden`
// faceOf(id)   the element that shows this player's face now (the biggest one), or nothing
// look(id)     { face, marks } as drawn at this moment
// show(id, marks, mood)  draw the face again; `mood` is '' when the passing expression is over
// say(event)   the words above the face (hits.js), or nothing
// play(name, face)  a sound, by the names used in making-funny-sounds-in-code
import { piece, pile, rose, slipper, tomato } from './faces.js';
import { many } from './hurt.js';

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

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
const TOO_MANY = 14; // in the air at once: the rest just happen, without the show

export function slapstick({ layer, faceOf, look, show, say = () => '', play = () => {} }) {
  const air = {}, moods = {}, cries = {}, caps = {};
  let up = 0;

  const put = (html, size) => {
    const e = document.createElement('div');
    e.className = 'flying';
    e.style.width = `${size}px`;
    e.innerHTML = html;
    layer.append(e);
    return e;
  };
  const run = (e, frames, options) => { const a = e.animate(frames, options); a.onfinish = a.oncancel = () => e.remove(); return a; };
  const centre = b => [b.left + b.width / 2, b.top + b.height / 2];

  /** Everybody sees the throw. `from` may be nobody on this screen: then it comes from below. */
  function throwThing(e) {
    if (!THINGS[e.what]) return;
    air[e.to] = (air[e.to] ?? 0) + 1;
    const target = faceOf(e.to);
    // nobody is looking, or there is no room left in the air: just let it have happened
    if (document.hidden || up >= TOO_MANY || !target) return land(e);
    if (calm()) return hit(e, 1);
    const L = LANDS[e.did] ?? { y: 0.56 }, to = target.getBoundingClientRect(), size = 62, start = e.from !== e.to && faceOf(e.from);
    const [ax, ay] = start ? centre(start.getBoundingClientRect()) : [innerWidth * (0.2 + Math.random() * 0.6), innerHeight + 60];
    const bx = to.left + to.width * (0.5 + (e.did === 'r' ? 0.34 : 0)), by = to.top + to.height * L.y;
    const fits = to.width * 92 / 124 / size; // it lands at the size a slipper has on that face
    const o = put(THINGS[e.what].svg, size), side = ax < bx ? 1 : -1, high = Math.max(-20, Math.min(ay, by) - 90 - Math.random() * 60);
    const at = (x, y, r, s) => `translate(${x - size / 2}px,${y - size / 3}px) rotate(${r}deg) scale(${s})`;
    play('whoosh');
    up++;
    const a = o.animate([
      { transform: at(ax, ay, 0, 0.7), easing: 'cubic-bezier(.2,.6,.5,1)' },
      { transform: at((ax + bx) / 2, high, 330 * side, 1.35), easing: 'cubic-bezier(.5,0,.9,.6)' },
      { transform: at(bx, by, 720 * side - 9, fits) },
    ], { duration: 560 });
    if (e.did === 'o') setTimeout(() => duck(faceOf(e.to)), 390);
    a.onfinish = () => { o.remove(); up--; hit(e, side); };
    a.oncancel = () => { o.remove(); up--; land(e); };
  }

  function land(e, mood = '') {
    if (--air[e.to] <= 0) delete air[e.to];
    show(e.to, e.now, mood);
  }

  const duck = face => face?.animate([{ transform: 'none' }, { transform: 'translateY(24%) scale(1.12,.62)', offset: 0.3 }, { transform: 'translateY(24%) scale(1.12,.62)', offset: 0.6 }, { transform: 'translateY(-6%) scale(.97,1.06)', offset: 0.85 }, { transform: 'none' }], { duration: 620, easing: 'ease-out' });

  /** It has arrived: the face changes, parts come loose, and everybody hears about it. */
  function hit(e, side) {
    const T = THINGS[e.what], L = LANDS[e.did] ?? {}, { face: code, marks: before = '' } = look(e.to);
    const missed = e.did === 'o', kind = e.what === 'rose', off = 'gm'.includes(e.did || '?') && many(e.now, e.did) > 1; // glasses or moustache are gone for good
    land(e, L.mood ?? (off ? 'shock' : T.mood));
    clearTimeout(moods[e.to]);
    moods[e.to] = setTimeout(() => show(e.to, look(e.to).marks ?? '', ''), 1500);
    const face = faceOf(e.to);
    if (!face) return;
    const box = face.getBoundingClientRect();
    caption(e.to, say(e), box);
    if (missed) return play('duck');

    play(T.hit);
    const now = performance.now(); // one voice per face at a time, however many slippers arrive
    if (now - (cries[e.to] ?? -999) > 260) { cries[e.to] = now; play(T.cry, code); }
    const more = off && e.did === 'g' ? 'glass' : e.did[0] === '-' ? 'wipe' : L.sound;
    if (more) setTimeout(() => play(more), 90);
    if (calm()) return;

    const k = side;
    if (kind) face.animate([{ transform: 'none' }, { transform: 'scale(1.16) rotate(4deg)' }, { transform: 'none' }], { duration: 480, easing: 'ease-out' });
    else face.animate([{ transform: 'none' }, { transform: `translate(${9 * k}%,4%) rotate(${17 * k}deg) scale(1.1,.82)` }, { transform: `translate(${-6 * k}%,0) rotate(${-11 * k}deg) scale(.95,1.06)` }, { transform: `translate(${3 * k}%,0) rotate(${5 * k}deg)` }, { transform: 'none' }], { duration: 520, easing: 'ease-out' });

    const x = box.left + box.width / 2, y = box.top + box.height * (L.y ?? 0.56);
    if (e.what === 'tomato') drops(x, y, box.width); else burst(x, y, T.juice, 9, Math.max(0.8, box.width / 90));
    const loose = off || e.did === 'h' || e.did === 'd' ? [piece(e.did, code, before)] : e.did === 'x' ? pile.map(s => [s, 60, 4]) : [];
    if (many(before, 'r') > many(e.now, 'r') && !kind) loose.push(piece('r', code, before));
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

  const spark = (color, size = 11) => {
    const e = document.createElement('i');
    e.className = 'spark';
    Object.assign(e.style, { background: color, width: `${size}px`, height: `${size}px` });
    layer.append(e);
    return e;
  };
  /** Tomato juice goes everywhere, and then down. */
  function drops(x, y, w, n = 12) {
    for (let i = 0; i < n; i++) {
      const dx = (Math.random() - 0.5) * (90 + w * 1.5), hop = 20 + Math.random() * (50 + w * 0.5);
      run(spark(THINGS.tomato.juice[i % 6 === 5 ? 2 : i % 3 === 2 ? 1 : 0], 5 + Math.random() * Math.min(15, 5 + w / 14)), [
        { transform: `translate(${x}px,${y}px)`, easing: 'cubic-bezier(.1,.7,.5,1)' },
        { transform: `translate(${x + dx * 0.7}px,${y - hop}px)`, offset: 0.4, easing: 'cubic-bezier(.5,0,.9,.6)' },
        { transform: `translate(${x + dx}px,${y + 120 + Math.random() * 160}px) scale(.7,1.5)`, opacity: 1, offset: 0.9 },
        { transform: `translate(${x + dx}px,${y + 200 + Math.random() * 160}px) scale(.4,1.6)`, opacity: 0 },
      ], { duration: 640 + Math.random() * 320 });
    }
  }
  function burst(x, y, colors, n = 9, k = 1) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + Math.random() * 0.5, d = (38 + Math.random() * 46) * k;
      run(spark(colors[i % colors.length]), [{ transform: `translate(${x}px,${y}px) scale(1)` }, { transform: `translate(${x + Math.cos(a) * d}px,${y + Math.sin(a) * d}px) scale(0)` }], { duration: 420 + Math.random() * 200, easing: 'cubic-bezier(.1,.7,.4,1)' });
    }
  }

  /** Words above the face, like in a comic. The newest one wins. */
  function caption(id, text, box) {
    if (!text) return;
    caps[id]?.remove();
    const e = (caps[id] = document.createElement('div'));
    e.className = 'cap';
    e.textContent = text;
    layer.append(e);
    const w = e.offsetWidth, h = e.offsetHeight, top = box.top - h * 0.7;
    e.style.left = `${Math.max(6, Math.min(innerWidth - w - 6, box.left + box.width / 2 - w / 2))}px`;
    e.style.top = `${top < 6 ? box.bottom - h * 0.3 : top}px`;
    run(e, calm() ? [{ opacity: 1 }, { opacity: 1 }] : [
      { transform: 'scale(.4) rotate(-8deg)', easing: 'cubic-bezier(.3,1.6,.5,1)' }, { transform: 'scale(1) rotate(-3deg)', offset: 0.14 },
      { transform: 'scale(1) rotate(-3deg)', opacity: 1, offset: 0.86 }, { transform: 'translateY(-10px) scale(.9)', opacity: 0 },
    ], { duration: 1700 });
  }

  /** `flying(id)`: something is on its way, so keep the old marks until it lands. */
  return { throwThing, flying: id => (air[id] ?? 0) > 0, burst };
}
