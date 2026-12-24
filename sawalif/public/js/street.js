// The street: a house for everybody, in the same order and the same colour on every phone.
import { CHAR } from '../characters/index.js';
import { SIDE_NAMES } from '../shared/moves.js';
import { num } from '../shared/say.js';
import { choose } from './net.js';
import { play } from './sfx.js';
import { S, colorOf, house, meId, who } from './store.js';
import { aim } from './throw.js';
import { Coin, Mug, Peeper, Bust, html } from './ui.js';

/** Whoever everybody is looking at right now. */
export function lit() {
  const { phase: P, turn } = S.t;
  return P.claim?.seat ?? P.seat ?? (P.aimed ? P.who[0] : turn);
}
/** Expressions tell what somebody is doing, never what they hold. */
function moodOf(s, id) {
  const P = S.t.phase, on = lit() === s.id;
  if (P.name === 'burn' && on) return 'cry';
  if (P.name === 'salfa' && P.claim.person === id) return 'talk';
  if (P.name === 'doubt' && P.claim.person === id) return 'smug';
  if (['lose', 'show'].includes(P.name) && on) return 'sweat';
  if (P.name === 'block' && P.aimed && on) return 'sweat';
  if (['turn', 'judge', 'swap', 'match'].includes(P.name) && on) return 'look';
  if (P.who?.includes(s.id) && !P.passed?.includes(id)) return 'look';
  return 'calm';
}

/** Burned cards lie open for everybody; the others show their backs. */
export const Minis = ({ s }) => html`<span class="minis">${Array.from({ length: s.cards }, (_, i) => html`<i key=${`h${i}`} class="mini" />`)}
  ${s.burned.map((c, i) => html`<i key=${`b${i}`} class="mini burnt" style=${`--c:${CHAR[c].tint[0]}`} title=${`محروگة: ${CHAR[c].name}`}><${Bust} c=${c} /></i>`)}</span>`;

function House({ s, flip, can }) {
  const mine = s.people.includes(meId()), on = lit() === s.id, folk = s.people.length ? s.people : s.folk, two = folk.length > 1;
  // a lone neighbour can be tapped anywhere on the house: a face is a small thing on a small phone
  const tap = can === 'can' ? () => { play('tap'); choose(s.id); } : !can && !two && !s.out ? () => aim(folk[0]) : undefined;
  return html`<div class=${`house ${on && !can ? 'on' : ''} ${s.out ? 'out' : ''} ${mine ? 'me' : ''} ${two ? 'two' : ''} ${can ?? ''}`} style=${`--c:${colorOf(s.id)}`} data-s=${s.id} onClick=${tap}>
    <div class="win">${s.out ? folk.map(id => html`<${Peeper} key=${id} />`) : folk.map(id => html`<button type="button" key=${id} class="mug" aria-label=${can === 'can' ? `اختار ${who(id).name}` : who(id).name} onClick=${two && !can ? () => aim(id) : undefined}>
      <${Mug} id=${id} mood=${moodOf(s, id)} flip=${flip} /></button>`)}</div>
    <b class="nm">${two ? folk.map(id => html`<bdi key=${id} class=${`${id === meId() ? 'myself' : ''} ${who(id).name.length > 6 ? 'lengthy' : ''}`}>${who(id).name}</bdi>`) : html`<bdi>${house(s.id).name}</bdi>`}</b>
    <span class="has"><span class="money" key=${s.coins}>${num(s.coins)}<${Coin} /></span><${Minis} s=${s} /></span>
  </div>`;
}

/** «طرفين»: the ones upstairs, the ones downstairs, and the neighbourhood's box on the landing between them. */
function Floors({ can }) {
  const t = S.t, split = [0, 1].every(x => t.seats.some(s => s.side === x && !s.out)), mine = t.seats.find(s => s.id === t.me?.seat)?.side;
  const floor = x => { const l = t.seats.filter(s => s.side === x); return html`<div class=${`floor ${l.length > 3 ? 'many' : ''}`} style=${`--n:${Math.max(3, l.length)}`}>${l.map((s, i) => html`<${House} key=${s.id} s=${s} flip=${i > 0 && i === l.length - 1} can=${can(s)} />`)}</div>`; };
  const sign = x => html`<b class=${`side${x} ${mine === x ? 'mine-side' : ''}`}><span>${SIDE_NAMES[x]}</span></b>`;
  return html`<section class="street floors" aria-label="المحلة">${floor(0)}
    <div class="landing">${split ? sign(0) : html`<b>كلمن لنفسه!</b>`}<span class="till" data-s="box">الصندوق <span class="money" key=${t.box}>${num(t.box)}<${Coin} /></span></span>${split ? sign(1) : html`<b>ماكو طرف ثاني</b>`}</div>
    ${floor(1)}</section>`;
}

export function Street() {
  const t = S.t, n = t.seats.length, cols = n === 2 || n === 4 ? 2 : 3, may = S.pick && t.me.moves?.find(m => m.id === S.pick)?.to;
  const can = s => (may ? (may.includes(s.id) ? 'can' : 'cannot') : undefined);
  if (t.box !== undefined) return html`<${Floors} can=${can} />`;
  return html`<section class=${`street n${n}`} aria-label="المحلة">${t.seats.map((s, i) => html`<${House} key=${s.id} s=${s}
    flip=${i % cols === cols - 1 || i === n - 1 || (n === 3 && i === 1)} can=${can(s)} />`)}</section>`;
}
