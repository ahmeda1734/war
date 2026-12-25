// The night of the players. Every phone shows exactly this, whoever holds it: no colour, no movement, no difference.
import { html, useState } from '../../vendor/preact.js';
import { NIGHT } from '../lines.js';
import { act } from '../net.js';
import { walk } from '../shared/say.js';

/** `n`: which line it is. `lost`: the referee's phone has been gone for a while. Then, and only then, the host (`boss`) gets a way out of the dark. */
export const Night = ({ n, code, lost, boss }) => html`<main class=${lost ? 'night gone' : 'night'}><i class="moon" />${lost
  ? html`<h1>الحكم اختفى</h1><p>موبايله انقطع. إذا رجع نكمّل من نفس المكان.</p>${boss && html`<${Way} />`}`
  : html`<h1>غمضوا عيونكم</h1><p>${walk(NIGHT, n, code)}</p>`}</main>`;

function Way() {
  const [sure, ask] = useState(false);
  return html`<button type="button" onClick=${() => (sure ? act('stop') : ask(true))}>${sure ? 'أكيد؟ ترجعون للغرفة' : 'وگف اللعبة'}</button>`;
}
