// The night of the players when somebody leads it. Every phone shows exactly this, whoever holds it: no colour, no movement, no difference.
// Behind it is what the phone asks its owner; he may answer there, or point and let the referee press.
import { html, useState } from '../../vendor/preact.js';
import { AUTO, DARK, NEAR, NIGHT } from '../lines.js';
import { act } from '../net.js';
import { bend, num, walk } from '../shared/say.js';
import { S, myself, nth, set } from '../store.js';
import { Btn, IBtn, Icon } from '../ui.js';
import { Ask } from './ask.js';

/** `n`: which line it is. `done`: he has answered. `live`: the server is there, so the phone can be opened; everybody has the button, the dead as well.
 *  `lost`: the referee's phone has been gone for a while. Then, and only then, the host (`boss`) gets a way out of the dark. */
export const Night = ({ n, code, lost, boss, done, live }) => html`<main class=${lost ? 'night gone' : 'night'}><i class="moon" />${lost
  ? html`<h1>الحكم اختفى</h1><p>موبايله انقطع. إذا رجع نكمّل من نفس المكان.</p>${boss && html`<${Way} />`}`
  : html`<h1>غمضوا عيونكم</h1><p>${done ? DARK.done : walk(NIGHT, n, code)}</p>${live && html`<footer><button type="button" onClick=${() => set({ lit: true })}>${DARK.open}</button><p>${DARK.all}</p></footer>`}`}</main>`;

function Way() {
  const [sure, ask] = useState(false);
  return html`<button type="button" onClick=${() => (sure ? act('stop') : ask(true))}>${sure ? 'أكيد؟ ترجعون للغرفة' : 'وگف اللعبة'}</button>`;
}

/** The phone is open: his questions one after the other, then it is dark again. */
export function Lit() {
  const { v } = S, { g, dead } = myself(), tasks = v.tasks ?? [], [i, go] = useState(0), last = i >= tasks.length - 1, task = tasks[last ? tasks.length - 1 : i];
  const cover = () => set({ lit: false }), next = () => { scrollTo(0, 0); if (!last) return go(i + 1); act('ready'); cover(); };
  return html`<main class="page ref script auto near">
    <header class="top"><h1>ليلة ${num(v.n)}</h1><${IBtn} is="shut" label="غطّيها" on=${cover} /></header>
    ${task ? html`<p class="hint mic"><${Icon} is="hold" />${bend(task.ref ? NEAR.ref : NEAR.ask, g)}</p><${Ask} key=${task.id} task=${task} last=${last} next=${next} near />`
      : html`<section class="say"><p class="big">${bend(walk(dead ? AUTO.dead : AUTO.late, nth(v), v.code), g)}</p></section><footer class="dock"><${Btn} big kind="plain" on=${cover}>غطّيها<//></footer>`}
  </main>`;
}
