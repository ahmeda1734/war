// What a phone asks its own player at night: one question. Without a referee it fills the evening (auto.js), with one it is behind the dark page (night.js).
import { html } from '../../vendor/preact.js';
import { ASK, AUTO } from '../lines.js';
import { act } from '../net.js';
import { title } from '../shared/roles.js';
import { bend } from '../shared/say.js';
import { S, myself, seat } from '../store.js';
import { Btn, Mug, Name, cls, useSoon } from '../ui.js';

const BAN = { twice: 'البارحة', kin: 'ربعك' };

/** Small on a face: whoever has it in mind. */
export const By = ({ ids }) => html`<i class="by">${ids.map(seat).filter(Boolean).map(s => html`<${Mug} face=${s.face} key=${s.id} />`)}</i>`;
/** { who: [whom] } → those who mean this one. */
export const those = (said = {}, id) => Object.keys(said).filter(k => said[k].includes(id));

/**
 * A choice is sent at once, so the family and the referee see what he has in mind; the button only says that it stays.
 * `near`: the others sit beside him. From their places the page is the same on every phone: all the living, none of them darker
 * than the rest, the words small, two buttons below, and the faces are there too where the answer is yes or no.
 */
export function Ask({ task, last, next, near }) {
  const { v } = S, { g } = myself(), { kind, count, ban, kin, yes, why } = task, [q, tip] = ASK[kind];
  const [pick, choose] = useSoon(task.pick, ids => act('choose', { step: task.id, ids })), half = count > 1 && kind !== 'mafia' && pick.length === 1;
  const press = id => choose(pick.includes(id) ? pick.filter(x => x !== id) : [...pick, id].slice(-count));
  const list = v.seats.filter(s => s.id !== v.ref && !s.dead && !s.out && (near || s.id !== v.me || !ban[s.id]));
  const end = half ? 'باقي واحد' : last ? 'تم' : 'التالي', two = yes ? [['لا', []], ['إي', ['yes']]] : [['ولا واحد', []], [end, pick]];
  const face = s => html`<${Mug} face=${s.face} dim=${!near && !!ban[s.id]}><${By} ids=${those(kin, s.id)} /><//><${Name}>${s.id === v.me ? 'إنت' : s.name}<//>`;
  return html`<section class="say"><small>${kind === 'guess' ? 'سؤال للكل' : title(v.card.role, v.card.gang)}</small><p class="big">${bend(count > 1 && kind === 'mafia' ? 'ثار ابن الزعيم: اختاروا اثنين.' : q, g)}</p><p>${near && why ? AUTO[why] : bend(tip, g)}</p></section>
    ${!near && why && html`<p class="hint ghost">${AUTO[why]}</p>`}
    ${yes && !near ? html`<div class="yesno" role="radiogroup" aria-label=${bend(q, g)}>${[['إي', ['yes']], ['لا', []]].map(([word, ids]) => html`<button type="button" role="radio" key=${word} aria-checked=${pick.length === ids.length} data-quick onClick=${() => choose(ids)}>${word}</button>`)}</div>`
      : html`<div class=${cls('grid', 'picks', list.length < 7 && 'few')} aria-hidden=${yes}>${list.map(s => (yes ? html`<span class="pickme" key=${s.id}>${face(s)}</span>`
        : html`<button type="button" class=${cls('pickme', kind, pick.includes(s.id) && 'on')} key=${s.id} disabled=${!!ban[s.id]} aria-pressed=${pick.includes(s.id)} data-quick onClick=${() => press(s.id)}>${face(s)}${s.id !== v.me && BAN[ban[s.id]] && html`<small>${BAN[ban[s.id]]}</small>`}</button>`))}</div>`}
    <footer class=${cls('dock', near && 'two')}>${near ? two.map(([word, ids], i) => html`<${Btn} big key=${i} kind=${i && pick.length && !half ? 'main' : 'plain'} off=${i && !yes && (half || !pick.length)} on=${() => { if (ids.length !== pick.length) choose(ids); next(); }}>${word}<//>`)
      : html`<${Btn} big kind=${pick.length || yes ? 'main' : 'plain'} off=${half} on=${next}>${end}${pick.length || yes ? '' : '، بلا اختيار'}<//>`}</footer>`;
}
