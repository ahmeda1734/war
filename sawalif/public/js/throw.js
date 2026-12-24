// Tap a neighbour's face and pick what flies: slipper, tomato or rose. And the mirror for whoever gets it.
import { THINGS, faceOf } from './fx.js';
import { act } from './net.js';
import { play } from './sfx.js';
import { S, colorOf, here, meId, seatOf, set, who } from './store.js';
import { Icon, Mug, html, raw, useEffect, useState } from './ui.js';

export function aim(id) {
  if (!S.room || id === meId() || !here(id)) return;
  if (S.aim === id) play('tap'); else play('huh', who(id).face);
  set({ aim: S.aim === id ? null : id, spot: spot(id) });
}
const HIGH = 72; // the tray
/** Right under the one it is about, or above them where the buttons begin; never over either. */
function spot(id) {
  const face = faceOf(id), b = (face?.closest('.house, .folk, .champs button, .lies li, .scene') ?? face)?.getBoundingClientRect(), edge = e => e?.getBoundingClientRect();
  const frame = edge(document.querySelector('.street')) ?? edge(document.querySelector('.dock')), now = edge(document.querySelector('.now, .dock'));
  if (!b || !frame) return { top: innerHeight * 0.4, left: 16, width: innerWidth - 32 };
  // on a phone lying on its side the buttons are beside the street and not below it
  const floor = now && now.left < frame.right - 9 && now.right > frame.left + 9 ? now.top : innerHeight;
  return { top: b.bottom + 6 + HIGH <= floor ? b.bottom + 6 : Math.max(6, b.top - HIGH - 6), left: frame.left, width: frame.width };
}
/** The three buttons, wherever they stand. */
export const Throws = ({ to, onThrow }) => html`<span class="throws">${Object.entries(THINGS).map(([k, t]) => html`<button type="button" key=${k} data-t=${k} aria-label=${`${t.name} على ${who(to).name}`}
  onClick=${() => { onThrow?.(); act('throw', { to, what: k }); }} dangerouslySetInnerHTML=${raw(t.svg)} />`)}</span>`;

/** Stays open for a while, because one slipper is never enough. */
export function Tray() {
  const id = S.aim, [n, more] = useState(0);
  useEffect(() => {
    if (!id) return;
    const away = () => set({ aim: null }), h = setTimeout(away, 5000), on = { capture: true, passive: true };
    addEventListener('scroll', away, on);
    addEventListener('resize', away);
    return () => { clearTimeout(h); removeEventListener('scroll', away, on); removeEventListener('resize', away); };
  }, [id, n]);
  if (!id || !here(id)) return null;
  const { top, left, width } = S.spot;
  return html`<div class="tray" role="group" style=${`top:${top}px;left:${left}px;width:${width}px`} aria-label=${`ارمي على ${who(id).name}`}>
    <div class="aimed" key=${id}><${Mug} id=${id} mood="sweat" flip /><bdi>${who(id).name}</bdi></div>
    <${Throws} to=${id} onThrow=${() => more(x => x + 1)} />
    <button type="button" class="x" aria-label="سد" onClick=${() => set({ aim: null })}><${Icon} n="x" /></button>
  </div>`;
}

/** Somebody threw something at this phone's owner: their own face, close up, taking it. */
export function Mirror() {
  const h = S.hit;
  if (!h || !S.room) return null;
  const { left, top, width } = h.box, seat = S.t?.seats.find(s => s.people.includes(meId()));
  return html`<div class=${`mirror ${h.out ? 'out' : ''}`} style=${`left:${left}px;top:${top}px;width:${width}px;--c:${seat && seatOf(seat.id) ? colorOf(seat.id) : '#FFD93D'}`}>
    <${Mug} id=${meId()} mood=${h.line ? 'calm' : 'sweat'} />
    ${h.line && html`<p key=${h.n}><span>${THINGS[h.what].name} من <bdi>${h.name}</bdi></span><b>${h.line}</b></p>`}
  </div>`;
}
