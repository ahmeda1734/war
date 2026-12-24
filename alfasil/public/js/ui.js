// The pieces every screen is built from.
import { html, useEffect, useLayoutEffect, useRef, useState } from '../vendor/preact.js';
import { PALETTE } from './brand.js';
import { CROWN, draw } from './faces.js';
import { act } from './net.js';
import { S, elapsed, marksOf, me, set, who } from './store.js';
import { THINGS } from './fx.js';
import { play } from './sfx.js';

export { html, useEffect, useLayoutEffect, useRef, useState };
export const raw = s => ({ __html: s });

export const Face = ({ f, mood = '', cls = '', hat = '', marks = '', id }) =>
  html`<svg class=${`face ${cls}`} data-p=${id} viewBox="-2 -14 124 136" aria-hidden="true" dangerouslySetInnerHTML=${raw(draw(f, mood, hat, marks))} />`;
/** The face of a player, with everything thrown at it so far. Whatever flies next finds it by its id. */
export function Mug({ id, mood = '', hat = '' }) {
  const p = who(id);
  return html`<${Face} id=${id} f=${p.face} mood=${S.mood[id] ?? mood} hat=${hat} marks=${marksOf(p)} />`;
}
export const Crown = () => html`<svg class="crown" viewBox="18 -18 84 48" role="img" aria-label="المضيف" dangerouslySetInnerHTML=${raw(CROWN)} />`;

/** A player's face as a button: tapping it opens the tray. A dark phone puts it to sleep. */
export function Head({ id, mood = '', name = true, cls = '', badge, onClick, pressed, label }) {
  const p = who(id);
  return html`<button type="button" class=${`head ${cls}`} aria-pressed=${pressed} aria-label=${label ?? p.name}
    onClick=${onClick ?? (() => aim(id))}>
    <span class="fc"><${Mug} id=${id} mood=${p.on === false ? 'sleep' : mood} />${badge}</span>
    ${name && html`<span class="nm">${p.name}</span>`}
  </button>`;
}
/** The same without a name, for faces on a stage: nobody is safe there either. */
export const Spot = ({ id, cls = 'spot', mood, hat, children, ...rest }) => html`<button type="button" class=${cls} aria-label=${who(id).name} onClick=${() => aim(id)} ...${rest}>
  <${Mug} id=${id} mood=${mood} hat=${hat} />${children}</button>`;
export function aim(id) {
  if (!S.v || id === S.v.me || !S.v.players.some(p => p.id === id)) return;
  if (S.aim === id) play('tap'); else play('huh', who(id).face);
  set({ aim: S.aim === id ? null : id });
}

/** Three things to throw at the face that was tapped, and that face from close by, getting worse.
    Stays open, because one slipper is never enough. */
export function Tray() {
  const id = S.aim, [n, more] = useState(0);
  useEffect(() => {
    if (!id) return;
    const h = setTimeout(() => set({ aim: null }), 5000);
    return () => clearTimeout(h);
  }, [id, n]);
  if (!id || !S.v?.players.some(p => p.id === id)) return null;
  const go = what => { more(x => x + 1); act('throw', { to: id, what }); };
  return html`<div class="tray" role="group" aria-label=${`ارمي على ${who(id).name}`}>
    <div class="aimed" key=${id}><${Mug} id=${id} mood="sweat" /><bdi>${who(id).name}</bdi></div>
    ${Object.entries(THINGS).map(([k, t]) => html`<button type="button" key=${k} data-t=${k} aria-label=${t.name} onClick=${() => go(k)} dangerouslySetInnerHTML=${raw(t.svg)} />`)}
    <button type="button" class="x" aria-label="سد" onClick=${() => set({ aim: null })}><${Icon} n="x" /></button>
  </div>`;
}

/** Somebody threw something at this phone's owner: their own face, close up, taking it.
    Behind it a colour that no skin of that colour gets lost in. */
const BEHIND = '1311214321';
export function Mirror() {
  const h = S.hit;
  if (!h || !S.v) return null;
  const { left, top, width } = h.box;
  return html`<div class=${`mirror ${h.out ? 'out' : ''}`} style=${`left:${left}px;top:${top}px;width:${width}px;--c:${PALETTE[BEHIND[parseInt(me().face[0], 36)]]}`}>
    <div class="mug"><${Mug} id=${S.v.me} mood=${h.line ? '' : 'sweat'} /></div>
    ${h.line && html`<p key=${h.n}><span>${THINGS[h.what].name}${h.stray ? ` ${h.what === 'tomato' ? 'طايشة' : 'طايش'}` : ''} من <bdi>${h.name}</bdi></span><b>${h.line}</b></p>`}
  </div>`;
}

export function Btn({ c = 'yellow', cls = '', children, onClick, disabled, sound = 'tap', ...rest }) {
  const [busy, setBusy] = useState(false), alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  const press = e => {
    if (busy) return;
    play(sound);
    const r = onClick?.(e);
    if (r?.then) { setBusy(true); r.finally(() => alive.current && setBusy(false)); }
  };
  return html`<button type="button" class=${`btn ${c} ${cls}`} disabled=${disabled} aria-busy=${busy} onClick=${press} ...${rest}>${children}</button>`;
}

const ICONS = {
  menu: 'M4 7H20M4 12H20M4 17H20', x: 'M6 6 18 18M18 6 6 18', check: 'M5 12.500 10 17.500 19 7', plus: 'M12 5V19M5 12H19',
  sound: 'M4 10V14H8L13 18V6L8 10ZM16.500 9Q18.500 12 16.500 15M19 6.500Q22.500 12 19 17.500', mute: 'M4 10V14H8L13 18V6L8 10ZM17 10 21 14M21 10 17 14',
  share: 'M12 15V4M8 7.500 12 3.500 16 7.500M5 12V19.500H19V12', copy: 'M9 9H19V20H9ZM15 9V4H5V15H9', edit: 'M5 19 6 15 16 5 19 8 9 18ZM14 7 17 10',
  qr: 'M4 4H10V10H4ZM14 4H20V10H14ZM4 14H10V20H4ZM14 14H16V16H14ZM19 14V17M14 20H17M20 20V20.100', help: 'M8.500 9A3.500 3.500 0 1 1 13.500 12Q12 12.800 12 14.500M12 18.500V18.600',
  dice: 'M5 5H19V19H5ZM9 9V9.100M15 9V9.100M12 12V12.100M9 15V15.100M15 15V15.100', out: 'M14 5H19V19H14M4 12H14M8 8 4 12 8 16', eye: 'M2.500 12C6 6 18 6 21.500 12 18 18 6 18 2.500 12ZM12 9.500A2.500 2.500 0 1 1 11.900 9.500',
};
export const Icon = ({ n }) => html`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d=${ICONS[n]} /></svg>`;
export const IconBtn = ({ n, label, onClick, cls = '' }) =>
  html`<button type="button" class=${`icon ${cls}`} aria-label=${label} title=${label} onClick=${e => { play('tap'); onClick(e); }}><${Icon} n=${n} /></button>`;

/** One line of display type, as big as its box allows; may break in two when the line gets tiny.
    `max` is a number or a function of the box. */
export function Fit({ text, max = 64, two = 0, cls = '' }) {
  const box = useRef(), ink = useRef();
  useLayoutEffect(() => {
    const run = () => {
      const b = box.current, t = ink.current;
      if (!b || !t) return;
      const top = typeof max === 'function' ? max(b) : max;
      t.style.whiteSpace = 'nowrap';
      t.style.fontSize = `${top}px`;
      const k = Math.min(1, b.clientWidth / t.offsetWidth);
      if (two && top * k < two && /\s/.test(text)) {
        t.style.whiteSpace = 'normal';
        let s = Math.min(top, top * k * 1.75);
        t.style.fontSize = `${s}px`;
        while (s > 16 && (t.offsetWidth > b.clientWidth || t.scrollWidth > b.clientWidth || t.offsetHeight > s * 2.6)) t.style.fontSize = `${s -= 2}px`;
      } else t.style.fontSize = `${Math.floor(top * k)}px`;
    };
    run();
    document.fonts?.ready.then(run);
    addEventListener('resize', run);
    return () => removeEventListener('resize', run);
  }, [text, two]);
  return html`<span class=${`fit ${cls}`} ref=${box}><span ref=${ink}>${text}</span></span>`;
}

/** Press and hold. Letting go, sliding off, or the screen turning off all count as letting go. */
export function useHold(down, up) {
  const el = useRef(), on = useRef(false), fns = useRef({});
  fns.current = { down, up };
  useEffect(() => {
    const e = el.current;
    if (!e) return;
    const start = () => { if (!on.current) { on.current = true; fns.current.down(); } };
    const stop = () => { if (on.current) { on.current = false; fns.current.up(); } };
    const block = x => x.preventDefault();
    const key = x => { if ((x.key === ' ' || x.key === 'Enter') && !x.repeat) { x.preventDefault(); x.type === 'keydown' ? start() : stop(); } };
    e.addEventListener('pointerdown', start);
    // without this an iPhone answers a long press with its magnifier
    e.addEventListener('touchstart', block, { passive: false });
    e.addEventListener('contextmenu', block);
    e.addEventListener('keydown', key);
    e.addEventListener('keyup', key);
    const ends = ['pointerup', 'pointercancel', 'blur'];
    ends.forEach(n => addEventListener(n, stop));
    document.addEventListener('visibilitychange', stop);
    return () => {
      stop();
      ends.forEach(n => removeEventListener(n, stop));
      document.removeEventListener('visibilitychange', stop);
    };
  }, []);
  return el;
}

/** How many of these moments (ms since the phase began) have passed; draws again at each one. */
export function useMoments(times) {
  const [, bump] = useState(0), t = elapsed();
  let n = 0;
  while (n < times.length && times[n] <= t + 6) n++;
  useEffect(() => {
    if (n >= times.length) return;
    const h = setTimeout(() => bump(x => x + 1), Math.max(0, times[n] - elapsed()));
    return () => clearTimeout(h);
  });
  /** true when moment i is happening now, false when we joined later: no late drums */
  const live = i => elapsed() - times[i] < 700;
  return [n, live];
}
export function useEvery(ms) {
  const [n, bump] = useState(0);
  useEffect(() => { const h = setInterval(() => bump(x => x + 1), ms); return () => clearInterval(h); }, [ms]);
  return n;
}

export function Sheet({ title, onClose, children, cls = '' }) {
  const box = useRef();
  useEffect(() => {
    const before = document.activeElement;
    box.current?.focus();
    const esc = e => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', esc);
    return () => { removeEventListener('keydown', esc); before?.focus?.(); };
  }, []);
  return html`<div class="veil" onClick=${e => e.target === e.currentTarget && onClose()}>
    <section class=${`sheet ${cls}`} role="dialog" aria-modal="true" aria-label=${title} tabindex="-1" ref=${box}>
      <header><h2>${title}</h2><${IconBtn} n="x" label="سد" onClick=${onClose} /></header>
      <div class="sheet-in">${children}</div>
    </section>
  </div>`;
}

export const Toggle = ({ on, onClick, disabled, children, hint }) => html`<button type="button" class="toggle" role="switch" aria-checked=${on} disabled=${disabled}
  onClick=${() => { play('tap'); onClick(!on); }}><span class="tx"><b>${children}</b>${hint && html`<small>${hint}</small>`}</span><i /></button>`;

export const Seg = ({ label, value, items, onPick, disabled }) => html`<div class="seg" role="radiogroup" aria-label=${label}>
  <span class="lb">${label}</span>
  <div>${items.map(([v, t]) => html`<button type="button" key=${v} role="radio" aria-checked=${v === value} disabled=${disabled}
    onClick=${() => { play('tap'); onPick(v); }}>${t}</button>`)}</div>
</div>`;

/** Wide faces row: people we wait for, or everybody. Tapping one opens the tray. */
export const Crowd = ({ ids, moodOf = () => '', done, cls = '' }) => html`<div class=${`crowd ${cls} ${ids.length > 6 ? 'packed' : ''}`}>${ids.map(id => html`<${Head} key=${id} id=${id} cls=${done ? (done.includes(id) ? 'done' : 'late') : ''}
  mood=${moodOf(id)} badge=${done?.includes(id) && html`<i class="tick"><${Icon} n="check" /></i>`} />`)}</div>`;

export const myName = () => me()?.name ?? '';
