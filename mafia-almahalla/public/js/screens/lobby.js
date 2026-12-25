// The room before the game: the board with everybody's picture, and the host's file with the cards and the rules.
import { html } from '../../vendor/preact.js';
import { LEAD, PRESETS, RULES } from '../lines.js';
import { act } from '../net.js';
import { ROLES, SPECIALS, mob } from '../shared/roles.js';
import { bend, count, num } from '../shared/say.js';
import { S, isHost, myself, seat, set } from '../store.js';
import { Btn, Cast, Glyph, IBtn, Icon, LYING, Mug, Name, Player, Scene, Sheet, Stepper, Switch, cls, useMedia, useSoon } from '../ui.js';
import { Arms, hurl } from './arms.js';
import { invite } from './share.js';

const players = n => count(n, 'لاعب واحد', 'لاعبين', 'لاعبين', 'لاعب');

/** Everybody who is in the room. */
export function Board({ press }) {
  const { v } = S, cols = useMedia(LYING) ? 8 : 4;
  return html`<section class="board" style=${`--cols:${cols}`}>
    ${v.seats.map(s => html`<button type="button" class=${cls('pinned', !s.on && 'away')} key=${s.id} data-quick onClick=${() => press?.(s)} aria-label=${`${s.name}${s.id === v.ref ? '، الحكم' : ''}`}>
      <${Player} s=${s}>${s.id === v.ref && html`<b class="badge"><${Icon} is="whistle" />الحكم</b>`}<//>
      <span class="cap"><${Name}>${s.name}<//>${s.id === v.host && html`<${Icon} is="key" />`}</span>
    </button>`)}
  </section>`;
}

const change = m => act('set', m);
/** The special characters: the switched-on ones, or all of them. */
const chosen = cfg => SPECIALS.filter(r => cfg.on[r]);

/** One line of the deck. `plain`: only the character and its switch, for the page where they are picked. */
function HostRow({ role, set: cfg, plan, plain }) {
  const { name, what, many, pair } = ROLES[role];
  const end = role === 'mafia' ? html`<${Stepper} label="عدد المافيا" n=${plan.mafia} min=${plan.min} max=${plan.max} to=${mafia => change({ mafia })} />`
    : many ? html`<${Stepper} label="عدد المواطنين" n=${plan.citizens} min=${0} max=${12} to=${citizens => change({ citizens })} />`
      : html`<${Switch} label=${name} on=${cfg.on[role]} flip=${v => change({ on: { [role]: v } })} />`;
  const tip = plan.mafia === plan.tip ? (plan.gangs > 1 ? 'بكل عصابة' : 'المقترح لهالعدد') : html`<button type="button" class="tip" onClick=${() => change({ mafia: null })}>المقترح ${num(plan.tip)}، رجّعه</button>`;
  const words = html`<b class=${ROLES[role].team}>${name}${pair && html` <small>ورقتين</small>`}</b><small>${role === 'mafia' ? tip : bend(what, 'm')}</small>`;
  return html`<li class=${cls('who', !many && !plain && !cfg.on[role] && 'off')} key=${role}>${plain ? html`<i class="face"><${Scene} role=${role} way="small" /></i>`
    : html`<button type="button" class="face" aria-label=${`منو ${name}؟`} onClick=${() => set({ sheet: { is: 'role', role } })}><${Scene} role=${role} way="small" /></button>`}
    <span>${words}</span>${end}</li>`;
}

/** Who leads: one of them, or the app, for people who are not in one place. */
function Lead() {
  const { v } = S, { set: cfg } = v, ref = seat(v.ref), [lead, choose] = useSoon(cfg.auto ? 'auto' : 'ref', k => change({ auto: k === 'auto' }));
  return html`<h2>منو الحكم؟</h2>
    <div class="pick2 two" role="radiogroup" aria-label="منو الحكم؟">${Object.entries(LEAD).map(([k, { name }]) => html`<button type="button" role="radio" key=${k} aria-checked=${lead === k} onClick=${() => choose(k)}>${name}</button>`)}</div>
    <p class="hint">${LEAD[lead].note}</p>
    ${!ref ? html`<div class="line"><span>وقت الحچي بالدقايق</span><${Stepper} label="وقت الحچي" n=${cfg.talk} min=${1} max=${10} to=${talk => change({ talk })} /></div>`
      : html`<div class="who"><${Mug} face=${ref.face} /><span><b><${Name}>${ref.name}<//></b><small>حكم هاي اللعبة</small></span><${Btn} kind="plain" on=${() => set({ sheet: { is: 'ref' } })}>غيّره<//></div>
        <label class="line"><span>يتبدل كل لعبة</span><${Switch} label="الحكم يتبدل كل لعبة" on=${cfg.rotate} flip=${rotate => change({ rotate })} /></label>`}`;
}

/** The file: everything the host decides. */
function File() {
  const { set: cfg, plan } = S.v, preset = PRESETS[cfg.preset], [kind, choose] = useSoon(cfg.preset, p => change({ preset: p }));
  return html`<section class="file">
    <${Lead} />
    <h2>الورق</h2>
    <div class="presets" role="radiogroup" aria-label="التشكيلة">
      ${['classic', 'surprise', 'chaos', 'gangs'].map(p => html`<button type="button" role="radio" key=${p} aria-checked=${kind === p} onClick=${() => choose(p)}>${PRESETS[p].name}</button>`)}
    </div>
    <p class="hint">${cfg.preset === 'custom' ? html`<b>${preset.name}:</b> ` : ''}${preset.note}</p>
    ${!plan.auto && html`<ul class="list">${['mafia', ...chosen(cfg), 'citizen'].map(r => html`<${HostRow} key=${r} role=${r} set=${cfg} plan=${plan} />`)}</ul>`}
    <${Btn} kind="plain more" on=${() => set({ sheet: { is: 'cast' } })}><${Icon} is=${plan.auto ? 'people' : 'plus'} />${plan.auto ? `يختار من ${count(chosen(cfg).length, 'شخصية', 'شخصيتين', 'شخصيات', 'شخصية')}` : 'ضيف شخصيات'}<//>

    <h2>القوانين</h2>
    <ul class="list">${Object.entries(RULES).map(([k, r]) => html`<li class="who rule" key=${k}><span><b>${r.name}</b><small>${cfg.rules[k] ? r.on : r.off}</small></span><${Switch} label=${r.name} on=${cfg.rules[k]} flip=${on => change({ rules: { [k]: on } })} /></li>`)}</ul>
  </section>`;
}

/** Everybody who can be in the deck, with a switch. */
export function CastSheet() {
  const { set: cfg, plan } = S.v, fix = FIX[plan.why]?.(plan);
  return html`<${Sheet} title=${plan.auto ? 'منو مسموح يطلع؟' : 'ضيف شخصيات'}>
    <p class="tells" role="status">${plan.auto ? html`<b>${num(chosen(cfg).length)}</b> من ${num(SPECIALS.length)}` : fix ? fix[0] : html`<b>${num(plan.mafia * plan.gangs)}</b> مافيا، <b>${num(plan.need - plan.mafia * plan.gangs - plan.citizens)}</b> شخصيات، <b>${num(plan.citizens)}</b> مواطنين`}</p>
    <${Cast} all=${SPECIALS} row=${r => html`<${HostRow} key=${r} role=${r} set=${cfg} plan=${plan} plain />`} />
  <//>`;
}

/** What the others see of it. */
function Summary() {
  const { set: cfg, plan } = S.v, lead = LEAD[cfg.auto ? 'auto' : 'ref'], preset = PRESETS[cfg.preset], on = chosen(cfg);
  const cards = [['mafia', plan.mafia * plan.gangs - on.filter(mob).length], ...on.map(r => [r]), ['citizen', plan.citizens]].filter(([, n]) => n !== 0);
  return html`<section class="file">
    ${cfg.auto && html`<h2>الحكم: ${lead.name}</h2><p class="hint">${lead.note}</p>`}
    <h2>الورق: ${preset.name}</h2>
    <p class="hint">${preset.note}</p>
    ${!plan.auto && html`<div class="chips">${cards.map(([r, n]) => html`<button type="button" class=${cls('chip', ROLES[r].team)} key=${r} onClick=${() => set({ sheet: { is: 'role', role: r } })}><${Glyph} role=${r} />${ROLES[r].name}${n ? html` <b>×${num(n)}</b>` : ''}</button>`)}</div>`}
    <${Btn} kind="plain" on=${() => set({ sheet: { is: 'roles' } })}><${Icon} is="people" />منو بالمحلة؟<//>
    <h2>القوانين</h2>
    <ul class="facts">${Object.entries(RULES).map(([k, r]) => html`<li key=${k}><${Icon} is=${cfg.rules[k] ? 'check' : 'x'} /><span>${r.name}</span></li>`)}</ul>
  </section>`;
}

/** Switches off the last ones of `list` until `extra` cards are gone. */
const without = (list, extra) => { const on = {}; for (const r of [...list].reverse()) if (extra > 0) { on[r] = false; extra -= ROLES[r].pair ? 2 : 1; } return on; };
/** Why the cards cannot be dealt yet, and one press that repairs it. */
const FIX = {
  few: p => [`ناقصكم ${players(p.by)}${S.v.set.auto ? '' : '، غير الحكم'}.`, 'دز الرابط', invite],
  many: p => [`بالكثير ${num(12)}. زايدين ${players(p.by)}.`, 'خلوا واحد حكم', () => change({ auto: false })],
  gangs: p => [`عصابتين تحتاج ${num(10)}. ناقصكم ${players(p.by)}.`, 'خليها كلاسيك', () => change({ preset: 'classic' })],
  mob: p => ['المافيا أكثر من اللازم لهالعدد.', 'عدّلها', () => change({ mafia: null, on: without(chosen(S.v.set).filter(mob), p.by) })],
  short: p => [`${players(p.by)} بلا ورق.`, 'كمّلها بمواطنين', () => change({ citizens: null })],
  over: p => [`${count(p.by, 'ورقة وحدة زايدة', 'ورقتين زايدة', 'ورقات زايدة', 'ورقة زايدة')}.`, 'عدّلها', () => {
    const good = chosen(S.v.set).filter(r => !mob(r)), has = good.reduce((n, r) => n + (ROLES[r].pair ? 2 : 1), 0);
    change({ citizens: null, mafia: null, on: without(good, p.gangs * p.tip + has - p.need) });
  }],
};

function Start() {
  const { plan, seats, set: cfg } = S.v, fix = FIX[plan.why]?.(plan), bots = seats.some(s => s.bot), alone = seats.every(s => s.bot || s.id === S.v.me);
  return html`<footer class="dock">
    <p class="state">${fix ? fix[0] : `${players(plan.need)}${cfg.auto ? '' : ' والحكم'}، والورق جاهز.`}${(bots || plan.why === 'few' || plan.why === 'gangs') && html` <button type="button" class="link" onClick=${() => set({ sheet: { is: 'bots' } })}>${bots ? 'الوهميين' : alone ? 'تجربها وحدك؟' : 'كمّلها بوهميين'}</button>`}</p>
    ${fix ? html`<${Btn} big kind="plain" on=${fix[2]}>${fix[1]}<//>` : html`<${Btn} big on=${() => act('start')}>وزّع الورق<//>`}
  </footer>`;
}

export function Lobby() {
  const { v } = S, host = isHost(), me = myself();
  const press = s => (s.id === v.me ? set({ studio: { go: 'تمام', then: () => { act('me', S.me); set({ studio: null }); } }, me: { ...S.me, name: me.name, face: me.face, g: me.g } }) : host ? set({ sheet: { is: 'guest', id: s.id } }) : hurl(s.id));
  return html`<main class="page lobby">
    <header class="top"><button type="button" class="case" onClick=${invite} aria-label=${`رمز الغرفة ${num(v.code)}، دز الرابط`}><small>رمز الغرفة</small><b>${num(v.code)}</b></button><${Btn} kind="paper" on=${invite}><${Icon} is="qr" />دز الرابط<//><${IBtn} is="more" label="القائمة" on=${() => set({ sheet: { is: 'menu' } })} /></header>
    <${Board} press=${press} />
    ${host ? html`<${File} />` : html`<${Summary} />`}
    ${host ? html`<${Start} />` : html`<footer class="dock"><p class="state wait"><i class="dots" />${v.ref === v.me ? bend('إنت[|ي] الحكم. المضيف دا يرتب الورق', me.g) : 'المضيف دا يرتب الورق'}</p><${Arms} /></footer>`}
  </main>`;
}

/* ---------- pages that slide up here ---------- */

export function GuestSheet({ id }) {
  const s = seat(id), close = () => set({ sheet: null });
  if (!s) return null;
  return html`<${Sheet} title=${s.name}><div class="person"><${Player} s=${s} /><div class="acts">
    ${!s.bot && S.v.ref && s.id !== S.v.ref && html`<${Btn} on=${() => { act('ref', { id }); close(); }}><${Icon} is="whistle" />${bend('خلي[ه|ها] الحكم', s.g)}<//>`}
    <${Btn} kind="plain" on=${() => { act('kick', { id }); close(); }}><${Icon} is="door" />${bend('طلّع[ه|ها] من الغرفة', s.g)}<//>
  </div></div><${Arms} at=${id} /><//>`;
}

export const RefSheet = () => html`<${Sheet} title="منو الحكم؟"><p class="hint">الحكم ما يلعب. يشوف كل الورق ويقرا الليل بصوته.</p>
  <div class="grid">${S.v.seats.filter(s => !s.bot).map(s => html`<button type="button" class=${cls('pickme', s.id === S.v.ref && 'on')} key=${s.id} onClick=${() => { act('ref', { id: s.id }); set({ sheet: null }); }}><${Mug} face=${s.face} /><${Name}>${s.name}<//></button>`)}</div><//>`;

export function BotsSheet() {
  const to = n => { act('bots', { to: n }); set({ sheet: null }); };
  return html`<${Sheet} title="لاعبين وهميين"><p class="hint">للتجربة: يكمّلون العدد وياخذون ورق مثل الناس. وتگدر تفتح الرابط بتبويب ثاني وتدخل لاعب.</p>
    <div class="acts">${[4, 7, 10, 12].map(n => html`<${Btn} kind="plain" key=${n} on=${() => to(n)}>${players(n)}<//>`)}${S.v.seats.some(s => s.bot) && html`<${Btn} on=${() => to(0)}>روّحهم كلهم<//>`}</div><//>`;
}
