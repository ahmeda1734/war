// The parts every screen is made of.
import { html, useEffect, useRef, useState } from '../vendor/preact.js';
import { face as drawFace, item, role as drawRole } from './art/look.js';
import { glyph, icon } from './art/icons.js';
import { MARKS } from './shared/marks.js';
import { ROLES, TEAMS, team, title } from './shared/roles.js';
import { num } from './shared/say.js';
import { S, set } from './store.js';

export const Svg = ({ box = '0 0 24 24', inner, cls = '', fit }) => html`<svg viewBox=${box} class=${cls} preserveAspectRatio=${fit} aria-hidden="true" dangerouslySetInnerHTML=${{ __html: inner }} />`;
export const Icon = ({ is }) => html`<${Svg} cls="ico" inner=${icon(is)} />`;
export const Glyph = ({ role }) => html`<${Svg} cls=${`ico glyph ${team(role)}`} inner=${glyph(role)} />`;

/* The drawings are long. As pictures the phone paints each of them once and keeps it, and their inner names cannot collide. */
const kept = new Map();
export function picture(key, draw) {
  const url = kept.get(key) ?? URL.createObjectURL(new Blob([draw()], { type: 'image/svg+xml' }));
  kept.delete(key);
  kept.set(key, url); // the last used stand last
  if (kept.size > 260) for (const [k, old] of [...kept].slice(0, 60)) { URL.revokeObjectURL(old); kept.delete(k); }
  return url;
}
/** A face as a picture. mood: calm, ouch, smug, dead; marks: letters, see shared/marks.js. `bare`: without the arch behind. */
export const portrait = (face, mood = 'calm', marks = '', bare = false) => {
  const has = [...new Set(marks)].sort();
  return picture(`face/${face}/${mood}/${has.join('')}/${bare}`, () => drawFace(face, { mood, marks: has.map(m => MARKS[m]), bare }));
};
export const Pic = ({ src }) => html`<span class="pic"><img src=${src} alt="" draggable=${false} /></span>`;
export const Thing = ({ is }) => html`<img class="thing-pic" src=${picture(`item/${is}`, () => item(is))} alt="" draggable=${false} />`;
/** A character. way: undefined, 'card' or 'small', see art/look.js. */
export const Scene = ({ role, way }) => html`<span class="scene"><img src=${picture(`role/${role}/${way}`, () => drawRole(role, way))} alt="" draggable=${false} /></span>`;

export const cls = (...a) => a.filter(Boolean).join(' ');

/** A button. `kind`: main (red), plain, paper, bare. */
export const Btn = ({ kind = 'main', big, off, on, label, children, ...rest }) => html`<button type="button" class=${cls('btn', kind, big && 'big')} disabled=${off} onClick=${on} aria-label=${label} ...${rest}>${children}</button>`;
export const IBtn = ({ is, label, on, off, kind = '' }) => html`<button type="button" class=${cls('ibtn', kind)} aria-label=${label} title=${label} disabled=${off} onClick=${on}><${Icon} is=${is} /></button>`;

/** The picture of a player. `dead`: null, or how he went (`how` in server/game.js, kill). `who`: the seat, so what flies can find it. */
export const Mug = ({ face, who, dead, dim, mood = 'calm', marks = '', children }) => html`<span class=${cls('mug', dead && 'gone', dim && 'dim')} data-who=${who}>
  <${Pic} src=${portrait(face, dead ? 'dead' : mood, marks)} />
  ${dead && dead !== 'night' && html`<b class="stamp">${{ vote: 'انطرد', boom: 'طار', hero: 'فداه' }[dead] ?? 'راح'}</b>`}
  ${children}
</span>`;
/** The same for a seat at the table, with everything that has hit it so far. What is still flying has not hit it yet. */
export const Player = ({ s, dead = s.dead, ...more }) => html`<${Mug} face=${s.face} who=${s.id} dead=${dead} mood=${S.moods[s.id]} marks=${S.held[s.id] ?? s.marks} ...${more} />`;
export const Name = ({ children }) => html`<bdi class="name">${children}</bdi>`;
export const name = s => html`<${Name}>${s.name}<//>`;
/** A line with names in it: {who: name(seat)}. They stand in <bdi>, so a Latin one does not turn the line around. */
export const named = (text, who) => text.split(/(\{\w+\})/).map(x => who[x.slice(1, -1)] ?? x);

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

/** «٣ من ٥»: how many are done; in a game without a referee the server counts them. */
export const Done = ({ k = S.v.auto.k, of = S.v.auto.of }) => html`<b class="done">${num(k)} من ${num(of)}</b>`;

/** Characters (`all` of them, or some) as a list with headings: those of this deck first, when it is no secret. row(role) draws one. */
export function Cast({ row, deck, all: list = Object.keys(ROLES) }) {
  const here = deck && !deck.secret ? deck.cards.map(([r]) => r) : [], rest = list.filter(r => !here.includes(r));
  const parts = [['بهاي اللعبة', here], ...Object.keys(TEAMS).map(t => [TEAMS[t].name, rest.filter(r => team(r) === t)])].filter(([, a]) => a.length);
  return html`${parts.map(([head, all]) => html`<h3 class="part" key=${head}>${head}<small>${num(all.length)}</small></h3><ul class="list" key=${`${head}/`}>${all.map(row)}</ul>`)}`;
}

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
