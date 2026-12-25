// The parts every screen is made of.
import { html, useEffect, useRef, useState } from '../vendor/preact.js';
import { draw as mugshot } from './art/mug.js';
import { icon } from './art/icons.js';
import { glyph, scene } from './art/people.js';
import { cat } from './art/town.js';
import { ROLES, team, title } from './shared/roles.js';
import { num } from './shared/say.js';
import { S, set } from './store.js';

export const Svg = ({ box = '0 0 24 24', inner, cls = '', fit }) => html`<svg viewBox=${box} class=${cls} preserveAspectRatio=${fit} aria-hidden="true" dangerouslySetInnerHTML=${{ __html: inner }} />`;
export const Icon = ({ is }) => html`<${Svg} cls="ico" inner=${icon(is)} />`;
export const Glyph = ({ role }) => html`<${Svg} cls=${`ico glyph ${team(role)}`} inner=${glyph(role)} />`;
export const Cat = ({ c }) => html`<${Svg} box="0 0 100 100" cls="cat-sign" inner=${cat(c)} />`;
export const Scene = ({ role }) => html`<${Svg} box="0 0 200 230" cls="scene" fit="xMidYMid slice" inner=${scene(role, team(role))} />`;

export const cls = (...a) => a.filter(Boolean).join(' ');

/** A button. `kind`: main (red), plain, paper, bare. */
export const Btn = ({ kind = 'main', big, off, on, label, children, ...rest }) => html`<button type="button" class=${cls('btn', kind, big && 'big')} disabled=${off} onClick=${on} aria-label=${label} ...${rest}>${children}</button>`;
export const IBtn = ({ is, label, on, off, kind = '' }) => html`<button type="button" class=${cls('ibtn', kind)} aria-label=${label} title=${label} disabled=${off} onClick=${on}><${Icon} is=${is} /></button>`;

const spin = id => { let h = 7; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 360; };
/** A bullet hole with the glass around it. */
const HOLE = '<g fill="none" stroke="#F3E9D4" stroke-width="1.300" stroke-linejoin="round" opacity=".92"><path d="M60 60 42 28 46 6M60 60 88 34 118 28M60 60 96 74 120 98M60 60 66 104 58 150M60 60 30 86 0 96M60 60 22 52 0 38M60 60 44 120 20 150M60 60 74 24 72 0M60 60 104 60 120 62M60 60 84 100 104 150"/><path d="M42 28 74 24 88 34 104 60 96 74 84 100 66 104 44 96 30 86 22 52ZM50 42 68 40 78 50 80 62 74 74 62 80 48 74 40 62 41 50Z" stroke-width="1"/></g><circle cx="60" cy="60" r="10.500" fill="#F3E9D4" opacity=".9"/><circle cx="60" cy="60" r="7.500" fill="#08080D"/>';

/** The photograph of a player. `dead`: null, 'night', 'vote' or 'day'. */
export const Mug = ({ face, id = face, dead, dim, children }) => html`<span class=${cls('mug', dead && 'gone', dim && 'dim')}>
  <${Svg} box="0 0 120 150" inner=${mugshot(face)} />
  ${dead === 'night' && html`<${Svg} box="0 0 120 150" cls="hole" inner=${`<g transform="rotate(${spin(id)} 60 60)">${HOLE}</g>`} />`}
  ${dead && dead !== 'night' && html`<b class="stamp">${dead === 'vote' ? 'انطرد' : 'راح'}</b>`}
  ${children}
</span>`;
export const Name = ({ children }) => html`<bdi class="name">${children}</bdi>`;

/** The name of a character with its sign, in the colour of its team. */
export const RoleTag = ({ card, short }) => card && html`<span class=${cls('role', team(card.role))}><${Glyph} role=${card.role} />${short ? ROLES[card.role].name : title(card.role, card.gang)}</span>`;

/**
 * What is pressed shows at once, though the server hears of it a moment later: the next press belongs to what is on the
 * screen. `send(value)` ends when the server has answered; by then its new view is here. → [value, press, settled]
 */
export function useSoon(now, send) {
  const [soon, show] = useState(null), turn = useRef(0);
  const press = async value => {
    const mine = ++turn.current;
    show({ value });
    await send(value);
    if (mine === turn.current) show(null);
  };
  return [soon ? soon.value : now, press, !soon];
}

export function Switch({ on: now, flip, off, label }) {
  const [on, press] = useSoon(now, flip);
  return html`<button type="button" role="switch" class="switch" aria-checked=${on} aria-label=${label} disabled=${off} onClick=${() => press(!on)}><i /></button>`;
}
export function Stepper({ n: now, min, max, to, label }) {
  const [n, press] = useSoon(now, to);
  return html`<span class="stepper" role="group" aria-label=${label} data-quick>
    <${IBtn} is="minus" label=${`${label}: أقل`} off=${n <= min} on=${() => press(n - 1)} /><b>${num(n)}</b><${IBtn} is="plus" label=${`${label}: أكثر`} off=${n >= max} on=${() => press(n + 1)} />
  </span>`;
}

/** A page that slides up from below. */
export function Sheet({ title: head, close = () => set({ sheet: null }), paper, children }) {
  const box = useRef();
  useEffect(() => {
    const key = e => { if (e.key === 'Escape') close(); };
    addEventListener('keydown', key);
    if (!box.current?.contains(document.activeElement)) box.current?.focus({ preventScroll: true });
    document.documentElement.classList.add('held');
    return () => { removeEventListener('keydown', key); document.documentElement.classList.remove('held'); };
  }, []);
  return html`<div class="veil" onClick=${e => { if (e.target === e.currentTarget) close(); }}>
    <section class=${cls('sheet', paper && 'paper')} role="dialog" aria-modal="true" aria-label=${head} tabindex="-1" ref=${box}>
      <header><h2>${head}</h2><${IBtn} is="x" label="سدّها" on=${close} /></header>
      <div class="sheet-in">${children}</div>
    </section>
  </div>`;
}

/** True while the screen fits the question, for what the stylesheet cannot do alone. */
export function useMedia(query) {
  const [m] = useState(() => matchMedia(query)), [, again] = useState(0);
  useEffect(() => { const f = () => again(n => n + 1); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return m.matches;
}
export const LYING = '(orientation: landscape) and (max-height: 520px)';

/** Time left to talk, the same on every phone. Milliseconds. */
export function useLeft(timer) {
  const [, tick] = useState(0);
  const run = !!timer?.run;
  useEffect(() => {
    if (!run) return;
    const t = setInterval(() => tick(n => n + 1), 200);
    return () => clearInterval(t);
  }, [run]);
  if (!timer) return null;
  return Math.max(0, timer.left - (run ? performance.now() - S.at : 0));
}
export const clock = ms => { const s = Math.ceil(ms / 1000); return num(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`); };
