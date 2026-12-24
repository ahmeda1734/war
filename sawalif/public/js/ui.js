// The pieces every screen is built from.
import { html, useEffect, useLayoutEffect, useMemo, useRef, useState } from '../vendor/preact.js';
import { back, bust } from '../art/cards.js';
import { face, nose, peeper } from '../art/faces.js';
import { hang, marks } from '../art/hurt.js';
import { CHAR } from '../characters/index.js';
import { GUARD } from '../shared/beats.js';
import { play, setMute } from './sfx.js';
import { S, elapsed, marksOf, save, set, toast, who, you } from './store.js';

export { html, useEffect, useLayoutEffect, useMemo, useRef, useState };
export const raw = s => ({ __html: s });

/* ---------- faces ---------- */

/** A neighbour's picture. The nose is a drawing of its own, so that it can lie over the house next door. */
export function Pic({ face: f, mood = 'calm', nose: n = 0, hurt = '', flip = false, crown = false, cls = '', id, grow = 0 }) {
  const head = useMemo(() => face(f, mood, { crown }) + marks(f, hurt), [f, mood, crown, hurt]);
  const tip = useMemo(() => nose(f, n, flip) + hang(f, hurt, n, flip), [f, n, flip, hurt]);
  return html`<span class=${`pic ${cls}`} data-p=${id}>
    <svg class="head" viewBox="0 0 120 120" aria-hidden="true" dangerouslySetInnerHTML=${raw(head)} />
    <svg class=${`nose ${grow ? 'grow' : ''}`} key=${`n${n}`} style=${grow ? `--from:${grow}` : undefined} viewBox="0 0 120 120" aria-hidden="true" dangerouslySetInnerHTML=${raw(tip)} /></span>`;
}
/** Somebody of this room, with everything thrown at them so far. Whatever flies next finds them by the id. */
export function Mug({ id, mood = 'calm', flip, crown, cls, level, grow, bare = false }) {
  const p = who(id);
  return html`<${Pic} id=${id} face=${p.face} mood=${S.mood[id] ?? (p.on === false ? 'sleep' : mood)} nose=${level ?? p.nose} hurt=${bare ? '' : marksOf(id)} flip=${flip} crown=${crown} cls=${cls} grow=${grow} />`;
}
/** Two eyes in a dark window. */
export function Peeper() {
  const [shut, set] = useState(false);
  useEffect(() => {
    let h;
    const go = () => { set(x => !x); h = setTimeout(go, shutFor()); };
    const shutFor = () => 160 + Math.random() * 3600;
    h = setTimeout(go, 900 + Math.random() * 2500);
    return () => clearTimeout(h);
  }, []);
  return html`<svg class="eyes" viewBox="20 36 80 48" aria-hidden="true" dangerouslySetInnerHTML=${raw(peeper(shut))} />`;
}

/** A character: the bust alone, or the whole card with its name. */
export const Bust = ({ c, mood, cls = '' }) => { const s = useMemo(() => bust(c, mood), [c, mood]); return html`<span class=${`bust ${cls}`} dangerouslySetInnerHTML=${raw(s)} />`; };
export const Card = ({ c, cls = '', children, ...rest }) => html`<span class=${`card ${CHAR[c].name.length > 9 ? 'long' : ''} ${cls}`} style=${`--c:${CHAR[c].tint[0]};--d:${CHAR[c].tint[1]}`} ...${rest}><b>${CHAR[c].name}</b><${Bust} c=${c} />${children}</span>`;
export const Back = ({ cls = '' }) => html`<span class=${`card back ${cls}`} dangerouslySetInnerHTML=${raw(back)} />`;

export const Coin = () => html`<svg class="coin" viewBox="-15 -15 30 30" aria-hidden="true"><circle r="13" cy="1.500" fill="#C67F12" /><circle r="12.500" cy="-.500" fill="#FFC93C" /><circle r="8" cy="-.500" fill="none" stroke="#E39A1C" stroke-width="2.600" /><path d="M-3.500-1V2.500H3.500V-3.500" fill="none" stroke="#A8640A" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" /></svg>`;

/** Long names make long sentences: the words shrink until they fit into the box around them. */
export function Fit({ children }) {
  const words = useRef(), fit = () => {
    const e = words.current, s = getComputedStyle(e.parentElement), room = e.parentElement.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom);
    for (let k = 1; k > 0.6; k -= 0.06) { e.style.setProperty('--fit', k.toFixed(2)); if (e.scrollHeight <= room + 1) break; }
  };
  useLayoutEffect(fit);
  useEffect(() => { addEventListener('resize', fit); return () => removeEventListener('resize', fit); }, []);
  return html`<div class="tx" ref=${words}>${children}</div>`;
}

/* ---------- buttons ---------- */

/** True during the first instant of a new moment: a thumb that was on its way to the old button does nothing. */
export const early = () => performance.now() - S.came < GUARD;

export function Btn({ c = 'yellow', cls = '', children, onClick, disabled, sound = 'tap', guard = false, ...rest }) {
  const [busy, setBusy] = useState(false), alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  const press = e => {
    if (busy || (guard && early())) return;
    play(sound);
    const r = onClick?.(e);
    if (r?.then) { setBusy(true); r.finally(() => alive.current && setBusy(false)); }
  };
  return html`<button type="button" class=${`btn ${c} ${cls}`} disabled=${disabled} aria-busy=${busy} onClick=${press} ...${rest}>${children}</button>`;
}
/** Asks once more before something that cannot be taken back. */
export function Sure({ children, ask = 'متأكد[|ة]؟ دوس[|ي] مرة لخ', onClick, c = 'plain', cls }) {
  const [armed, arm] = useState(false);
  useEffect(() => { if (armed) { const h = setTimeout(() => arm(false), 3000); return () => clearTimeout(h); } }, [armed]);
  return html`<${Btn} c=${armed ? 'coral' : c} cls=${cls} onClick=${() => (armed ? onClick() : arm(true))}>${armed ? you(ask) : children}<//>`;
}

const ICONS = {
  menu: 'M4 7H20M4 12H20M4 17H20', x: 'M6 6 18 18M18 6 6 18', check: 'M5 12.500 10 17.500 19 7', plus: 'M12 5V19M5 12H19', back: 'M9 5 16 12 9 19',
  sound: 'M4 10V14H8L13 18V6L8 10ZM16.500 9Q18.500 12 16.500 15M19 6.500Q22.500 12 19 17.500', mute: 'M4 10V14H8L13 18V6L8 10ZM17 10 21 14M21 10 17 14',
  share: 'M12 15V4M8 7.500 12 3.500 16 7.500M5 12V19.500H19V12', copy: 'M9 9H19V20H9ZM15 9V4H5V15H9', edit: 'M5 19 6 15 16 5 19 8 9 18ZM14 7 17 10',
  qr: 'M4 4H10V10H4ZM14 4H20V10H14ZM4 14H10V20H4ZM14 14H16V16H14ZM19 14V17M14 20H17M20 20V20.100', help: 'M8.500 9A3.500 3.500 0 1 1 13.500 12Q12 12.800 12 14.500M12 18.500V18.600',
  dice: 'M5 5H19V19H5ZM9 9V9.100M15 9V9.100M12 12V12.100M9 15V15.100M15 15V15.100', out: 'M14 5H19V19H14M4 12H14M8 8 4 12 8 16', eye: 'M2.500 12C6 6 18 6 21.500 12 18 18 6 18 2.500 12ZM12 9.500A2.500 2.500 0 1 1 11.900 9.500',
  prev: 'M9 5 16 12 9 19', next: 'M15 5 8 12 15 19', swap: 'M4 9H19L15 5M20 15H5L9 19', talk: 'M4 5H20V16H11L6 20V16H4ZM8 10.500V10.600M12 10.500V10.600M16 10.500V10.600',
};
export const Icon = ({ n }) => html`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d=${ICONS[n]} /></svg>`;
export const IconBtn = ({ n, label, onClick, cls = '', children }) =>
  html`<button type="button" class=${`icon ${cls}`} aria-label=${label} title=${label} onClick=${e => { play('tap'); onClick(e); }}><${Icon} n=${n} />${children}</button>`;

export function toggleMute() {
  const mute = !S.mute;
  set({ mute });
  save('sawalif.mute', mute);
  setMute(mute);
  if (mute) return;
  play('join', 4);
  if (/iPhone|iPad|iPod/.test(navigator.userAgent)) toast(you('إذا ما تسمع[|ين] شي، طفّي وضع الصامت مال الآيفون.'), 4200);
}
export const MuteBtn = ({ cls }) => html`<${IconBtn} n=${S.mute ? 'mute' : 'sound'} cls=${cls} label=${S.mute ? 'شغّل الصوت' : 'اكتم الصوت'} onClick=${toggleMute} />`;

/* ---------- time ---------- */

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

/* ---------- sheets and switches ---------- */

export function Sheet({ title, onClose = () => set({ sheet: null }), children, cls = '' }) {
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
