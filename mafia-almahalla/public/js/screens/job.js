// «شغلك»: what a character has to do or to read during the day. Every phone has the button, so having it says nothing;
// what is behind it is for the owner of the phone alone.
import { html, useState } from '../../vendor/preact.js';
import { act } from '../net.js';
import { ROLES } from '../shared/roles.js';
import { bend, num } from '../shared/say.js';
import { S, auto, myself, seat, set } from '../store.js';
import { Btn, Icon, Mug, Name, RoleTag, Sheet, cls } from '../ui.js';

/** Is there a reason for the button? Everybody knows the deck, unless it is a surprise. */
const wanted = () => auto() || S.v.deck.secret || S.v.deck.cards.some(([r]) => r === 'bomber' || r === 'ghost');
export const Job = () => wanted() && html`<button type="button" class="forge job" onClick=${() => set({ sheet: { is: 'job' } })}><${Icon} is="file" />${bend('شغل[ك|چ]', myself()?.g)}</button>`;

const SAID = { detective: ['مافيا', 'مو مافيا'], spy: ['هو المحقق', 'مو المحقق'], inspector: ['بيهم مافيا', 'نظاف'] };

/** The answers of the nights, the last one first. */
function Notes({ notes }) {
  return html`<ul class="notes">${[...notes].reverse().map(({ n, kind, id, near = [], yes }) => {
    const them = [id, ...near].map(seat).filter(Boolean);
    return html`<li key=${`${n}${kind}`} class=${yes === null ? 'none' : yes ? 'yes' : 'no'}><small>ليلة ${num(n)}</small><span class="them">${them.map(s => html`<${Mug} face=${s.face} key=${s.id} />`)}</span><span class="names">${them.map((s, i) => html`${i ? '، ' : ''}<${Name}>${s.name}<//>`)}</span><b>${yes === null ? 'انگطعت الكهربا' : SAID[kind][yes ? 0 : 1]}</b></li>`;
  })}</ul>`;
}

function Boom({ g }) {
  const [id, aim] = useState(null), [sure, ask] = useState(false), s = id && seat(id);
  const all = S.v.seats.filter(x => x.id !== S.v.me && x.id !== S.v.ref && !x.dead && !x.out);
  return html`<p class="hint">${bend('منو تاخذ[|ين] ويا[ك|چ]؟ اليوم يخلص بلا تصويت.', g)}</p>
    <div class="grid">${all.map(x => html`<button type="button" key=${x.id} class=${cls('pickme', 'hot', id === x.id && 'on')} aria-pressed=${id === x.id} data-quick onClick=${() => { aim(x.id); ask(false); }}><${Mug} face=${x.face} /><${Name}>${x.name}<//></button>`)}</div>
    <${Btn} kind="hot" big off=${!s} on=${() => { if (!sure) return ask(true); act('boom', { id }); set({ sheet: null }); }}><${Icon} is="warn" />${!s ? bend('اختار[|ي] واحد', g) : sure ? 'أكيد؟ ماكو رجعة' : bend('ولّع[|ي]ها', g)}<//>`;
}

function Letter({ g }) {
  const [c, write] = useState(''), { wrote } = S.v.card;
  if (wrote) return html`<p class="hint">حرف اليوم وصل للمحلة. باچر حرف ثاني.</p>`;
  return html`<p class="hint">${bend('اكتب[|ي] حرف واحد، والكل يشوفه.', g)}</p><form class="letter" onSubmit=${e => { e.preventDefault(); if (c) act('letter', { c }); }}><input value=${c} maxlength="2" aria-label="الحرف" autocomplete="off" enterkeyhint="send" onInput=${e => write([...e.target.value.trim()].at(-1) ?? '')} /><${Btn} big off=${!c} on=${() => act('letter', { c })}>${bend('دز[|ي]ه', g)}<//></form>`;
}

export function JobSheet() {
  const { v } = S, { card } = v, me = myself();
  if (!card || !me) return null;
  const { role, notes } = card, { g } = me, asks = Object.hasOwn(SAID, role);
  const own = role === 'bomber' && !me.dead ? html`<${Boom} g=${g} />` : role === 'ghost' && me.dead ? html`<${Letter} g=${g} />`
    : !notes && html`<p class="hint ghost">${asks && v.auto ? bend('بعد ماكو جواب. اسأل[|ي] بالليل، والصبح تلگا[|ين]ه هنا.', g) : bend(me.dead ? 'خلص شغل[ك|چ]. ارتاح[|ي].' : 'ما عند[ك|چ] شغل بالنهار غير لسان[ك|چ] وصوت[ك|چ].', g)}</p>`;
  return html`<${Sheet} title=${bend('شغل[ك|چ]', g)}><p class="line"><${RoleTag} card=${card} /></p><p>${bend(ROLES[role].what, g)}</p>${notes && html`<${Notes} notes=${notes} />`}${own}<//>`;
}
