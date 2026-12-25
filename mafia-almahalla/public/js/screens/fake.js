// «زوّر ورقتك»: a second card, made by its owner to be shown around. One press and hold is the real card, two quick
// presses and hold is this one, and from outside they are the same. It lives on this phone alone: the server is never
// told, so nobody can find out there either which of the two is true.
import { html, useState } from '../../vendor/preact.js';
import { GANGS, ROLES, mob, suggest } from '../shared/roles.js';
import { bend } from '../shared/say.js';
import { S, myself, set, tab, toast } from '../store.js';
import { Btn, Cast, Icon, Mug, Name, Scene, Sheet, cls } from '../ui.js';

const game = () => `${S.v.code}/${S.v.games}`;
/** The forged card of this game, or null. */
export const forged = () => { const f = tab.get('fake'); return f && f.game === game() && Object.hasOwn(ROLES, f.card.role) ? f.card : null; };

/** The way in. It never says whether there is a forged card already: this screen is seen by others too. */
export const Forge = () => html`<button type="button" class="forge" onClick=${() => set({ sheet: { is: 'forge' } })}><${Icon} is="card" />${bend('زوّر[|ي] ورقت[ك|چ]', myself()?.g)}</button>`;

const others = () => S.v.seats.filter(s => s.id !== S.v.me && s.id !== S.v.ref && !s.out);
/** How many names a true card of this character would show in this game. */
function names(role) {
  const { deck } = S.v, { kin, knows } = ROLES[role], sum = f => deck.cards.reduce((n, [r, k]) => n + (f(r) ? k : 0), 0);
  const family = deck.secret ? suggest(others().length + 1) : sum(mob) / deck.gangs;
  return Math.max(0, kin === 'mafia' ? family - 1 : knows === 'mafia' ? family : kin ? 1 : knows ? (deck.secret ? 1 : sum(r => r === knows)) : 0);
}
const some = (list, n) => list.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]);

export function ForgeSheet() {
  const g = myself()?.g, now = forged(), all = others(), [card, draft] = useState(null), [made, finish] = useState(false), close = () => set({ sheet: null });
  const print = c => {
    tab.set('fake', { game: game(), card: { ...c, kin: all.map(s => s.id).filter(id => c.kin.includes(id)) } }); // in the order of the seats, like a true one
    finish(true);
  };
  const take = role => {
    const c = { role, gang: (mob(role) || ROLES[role].knows === 'mafia') && S.v.deck.gangs > 1 ? 1 + Math.floor(Math.random() * 2) : 0, kin: some(all.map(s => s.id), names(role)) };
    if (c.kin.length || c.gang) draft(c); else print(c);
  };
  if (made) return html`<${Sheet} title="صارت، وما تنفرز">
    <ul class="ways"><li><i /><span><b>${bend('دوسة وامسك[|ي]', g)}</b>${bend('ورقت[ك|چ] الصدگ', g)}</span></li><li class="two"><i /><i /><span><b>${bend('دوستين وامسك[|ي]', g)}</b>المزوّرة</span></li></ul>
    <p class="hint">${bend('شوّف[|ي]ها للي تريد[|ين]. محد يگدر يثبت شي بموبايله بعد.', g)}</p>
    <${Btn} big on=${close}>فهمت<//>
  <//>`;
  const many = card ? names(card.role) : 0;
  if (card) return html`<${Sheet} title=${bend('منو ربع[ك|چ] بالمزوّرة؟', g)}>
    ${card.gang > 0 && html`<div class="pick2 two" role="radiogroup" aria-label="يا عصابة؟">${[1, 2].map(k => html`<button type="button" role="radio" aria-checked=${card.gang === k} onClick=${() => draft({ ...card, gang: k })}>${GANGS[k].replace('عصابة ', '')}</button>`)}</div>`}
    <p class="hint">${many === 1 ? 'الورقة الصدگ بيها اسم واحد.' : 'الورقة الصدگ بيها أسامي الربع.'} ${bend('ورّط[|ي] اللي تريد[|ين].', g)}</p>
    <div class="grid">${all.map(s => {
      const on = card.kin.includes(s.id);
      // one more pushes out the one that was chosen first: a true card never has too many names
      return html`<button type="button" key=${s.id} class=${cls('pickme', on && 'on')} aria-pressed=${on} data-quick onClick=${() => draft({ ...card, kin: on ? card.kin.filter(x => x !== s.id) : [...card.kin, s.id].slice(-many) })}><${Mug} face=${s.face} /><${Name}>${s.name}<//></button>`;
    })}</div>
    <${Btn} big off=${card.kin.length !== many} on=${() => print(card)}>اطبعها<//>
  <//>`;
  return html`<${Sheet} title=${bend('زوّر[|ي] ورقت[ك|چ]', g)}>
    <p class="hint">${bend(now ? 'عند[ك|چ] وحدة جاهزة: دوستين وامسك[|ي]. تريد[|ين] غيرها؟' : 'شتريد[|ين] يشوفون؟ ورقت[ك|چ] الصدگ ما تتغير، وبس إنت[|ي] تعرف[|ين].', g)}</p>
    <${Cast} deck=${S.v.deck} row=${k => html`<li key=${k}><button type="button" class=${cls('who give', now?.role === k && 'on')} aria-pressed=${now?.role === k} onClick=${() => take(k)}><i class="face"><${Scene} role=${k} way="small" /></i><span><b class=${ROLES[k].team}>${ROLES[k].name}</b><small>${bend(ROLES[k].what, g)}</small></span></button></li>`} />
    ${now && html`<${Btn} kind="plain" on=${() => { tab.set('fake', null); close(); toast('راحت المزوّرة. بقت الصدگ بس.'); }}>${bend('احرگ[|ي] المزوّرة', g)}<//>`}
  <//>`;
}
