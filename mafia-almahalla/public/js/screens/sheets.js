// The menu, and the pages anybody may open at any time.
import { html, useState } from '../../vendor/preact.js';
import { HOW } from '../lines.js';
import { act, leave } from '../net.js';
import { ROLES, TEAMS } from '../shared/roles.js';
import { bend, num } from '../shared/say.js';
import { S, isHost, isRef, set } from '../store.js';
import { Btn, Cast, Icon, Scene, Sheet, Switch, cls } from '../ui.js';
import { silence } from './arms.js';
import { invite } from './share.js';

export const HowSheet = () => html`<${Sheet} title="شلون نلعب؟" paper><ol class="how">${HOW.map(([h, t], i) => html`<li key=${h}><b>${num(i + 1)}</b><span><strong>${h}</strong>${t}</span></li>`)}</ol>
  <${Btn} kind="ink" on=${() => set({ sheet: { is: 'roles' } })}>منو بالمحلة؟<//><//>`;

export function RoleSheet({ role }) {
  const r = ROLES[role], both = s => bend(s, 'm');
  return html`<${Sheet} title=${r.name}><div class="about"><${Scene} role=${role} /><p class=${cls('side', r.team)}>${TEAMS[r.team].side}<span><${Icon} is=${r.when === 'night' ? 'moon' : 'sun'} />${r.when === 'night' ? 'شغله بالليل' : 'شغله بالنهار'}</span></p><p>${both(r.what)}</p><p class="hint">${both(r.more)}</p></div><//>`;
}
export const RolesSheet = () => html`<${Sheet} title="منو بالمحلة؟"><${Cast} deck=${S.v?.deck} row=${k => html`<li class="who" key=${k}><i class="face"><${Scene} role=${k} way="small" /></i><span><b class=${ROLES[k].team}>${ROLES[k].name}</b><small>${bend(ROLES[k].what, 'm')}</small></span></li>`} /><//>`;

export function Menu() {
  const { v } = S, playing = !['lobby', 'over'].includes(v.phase), [sure, ask] = useState(null);
  /** What cannot be taken back is pressed twice. */
  const twice = (k, text, again, f) => html`<${Btn} kind=${sure === k ? 'main' : 'plain'} on=${() => (sure === k ? f() : ask(k))}>${sure === k ? again : text}<//>`;
  return html`<${Sheet} title=${`غرفة ${num(v.code)}`}><label class="line"><span>الصوت</span><${Switch} label="الصوت" on=${!S.mute} flip=${silence} /></label><div class="acts tall">
    <${Btn} kind="plain" on=${invite}><${Icon} is="qr" />دز الرابط<//>
    <${Btn} kind="plain" on=${() => set({ sheet: { is: 'how' } })}>شلون نلعب؟<//>
    <${Btn} kind="plain" on=${() => set({ sheet: { is: 'roles' } })}>منو بالمحلة؟<//>
    ${v.auto && isHost() && html`<${Btn} kind="plain" on=${() => { act('skip'); set({ sheet: null }); }}>مشّيها بلا انتظار<//>`}
    ${playing && (isRef() || isHost()) && twice('stop', 'وگف اللعبة', 'أكيد؟ ترجعون للغرفة', () => { act('stop'); set({ sheet: null }); })}
    ${twice('leave', 'اطلع من الغرفة', playing && isRef() ? 'أكيد؟ اللعبة تنتهي' : 'أكيد؟ مكانك يروح', leave)}
  </div><//>`;
}
