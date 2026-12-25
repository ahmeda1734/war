// The room before the game: the board with everybody's picture, and the host's file with the cards and the rules.
import { html } from '../../vendor/preact.js';
import { PRESETS, RULES } from '../lines.js';
import { act, inviteUrl } from '../net.js';
import { ROLES } from '../shared/roles.js';
import { bend, count, num } from '../shared/say.js';
import { S, isHost, myself, seat, set, toast } from '../store.js';
import { Btn, Glyph, IBtn, Icon, LYING, Mug, Name, Scene, Sheet, Stepper, Switch, cls, useMedia, useSoon } from '../ui.js';

const players = n => count(n, 'لاعب واحد', 'لاعبين', 'لاعبين', 'لاعب');

export async function invite() {
  const url = inviteUrl(), text = `مافيا المحلة. رمز الغرفة ${num(S.v.code)}`;
  try {
    if (navigator.share) return await navigator.share({ title: 'مافيا المحلة', text, url });
    await navigator.clipboard.writeText(url);
    toast('الرابط انّسخ. دزّه للربع.');
  } catch (e) {
    if (e?.name !== 'AbortError') toast(`گوللهم الرمز: ${num(S.v.code)}`);
  }
}

/** Everybody on the wall, with the thread that ties them together. */
export function Board({ press }) {
  const { v } = S, cols = useMedia(LYING) ? 8 : 4, all = v.seats, rows = Math.ceil(all.length / cols);
  const at = i => [cols - 0.5 - (i % cols), Math.floor(i / cols) + 0.07].join(','); // from the right, like the writing
  // from one row to the next it runs behind the pictures: nobody gets a line through the face
  const thread = (kind, lines) => html`<svg class=${`thread ${kind}`} viewBox=${`0 0 ${cols} ${rows}`} preserveAspectRatio="none" aria-hidden="true">${lines.map(l => html`<polyline points=${l.map(at).join(' ')} />`)}</svg>`;
  return html`<section class="board" style=${`--cols:${cols}`}>
    ${thread('under', [all.map((_, i) => i)])}${thread('over', Array.from({ length: rows }, (_, r) => all.map((_, i) => i).slice(r * cols, (r + 1) * cols)))}
    ${all.map((s, i) => html`<button type="button" class=${cls('pinned', !s.on && 'away')} key=${s.id} style=${`--tilt:${((i * 37) % 7) - 3}deg`} onClick=${() => press?.(s)} aria-label=${`${s.name}${s.id === v.ref ? '، الحكم' : ''}`}>
      <${Mug} face=${s.face}>${s.id === v.ref && html`<b class="badge"><${Icon} is="whistle" />الحكم</b>`}<//>
      <span class="cap"><${Name}>${s.name}<//>${s.id === v.host && html`<${Icon} is="key" />`}</span>
    </button>`)}
  </section>`;
}

const HostRow = ({ role, set: cfg, plan }) => {
  const { name, what, many } = ROLES[role], change = m => act('set', m);
  let end;
  if (plan.secret && many) end = html`<small class="auto">التطبيق يقرر</small>`;
  else if (role === 'mafia') end = html`<${Stepper} label="عدد المافيا" n=${plan.mafia} min=${plan.min} max=${plan.max} to=${mafia => change({ mafia })} />`;
  else if (role === 'citizen') end = html`<${Stepper} label="عدد المواطنين" n=${plan.citizens} min=${0} max=${12} to=${citizens => change({ citizens })} />`;
  else end = html`<${Switch} label=${name} on=${cfg.on[role]} flip=${v => change({ on: { [role]: v } })} />`;
  const off = !many && !cfg.on[role];
  const tip = plan.mafia === plan.tip ? (plan.gangs > 1 ? 'بكل عصابة' : 'المقترح لهالعدد') : html`<button type="button" class="tip" onClick=${() => change({ mafia: null })}>المقترح ${num(plan.tip)}، رجّعه</button>`;
  return html`<li class=${cls('who', off && 'off')}><button type="button" class="face" aria-label=${`منو ${name}؟`} onClick=${() => set({ sheet: { is: 'role', role } })}><${Scene} role=${role} /></button>
    <span><b class=${ROLES[role].team}>${name}</b><small>${role === 'mafia' && !plan.secret ? tip : bend(what, 'm')}</small></span>${end}</li>`;
};

/** The file: everything the host decides. */
function File() {
  const { v } = S, { set: cfg, plan } = v, preset = PRESETS[cfg.preset], ref = seat(v.ref);
  const [chosen, choose] = useSoon(cfg.preset, p => act('set', { preset: p }));
  return html`<section class="file">
    <h2>منو الحكم؟</h2>
    <div class="who"><${Mug} face=${ref.face} /><span><b><${Name}>${ref.name}<//></b><small>يشوف كل الورق ويمشّي اللعبة</small></span><${Btn} kind="plain" on=${() => set({ sheet: { is: 'ref' } })}>غيّره<//></div>
    <label class="line"><span>يتبدل كل لعبة</span><${Switch} label="الحكم يتبدل كل لعبة" on=${cfg.rotate} flip=${rotate => act('set', { rotate })} /></label>

    <h2>الورق</h2>
    <div class="presets" role="radiogroup" aria-label="التشكيلة">
      ${['classic', 'surprise', 'gangs'].map(p => html`<button type="button" role="radio" aria-checked=${chosen === p} onClick=${() => choose(p)}>${PRESETS[p].name}</button>`)}
      <button type="button" class="soon" onClick=${() => toast('الفوضى جاية ويه باقي الشخصيات.')}><${Icon} is="lock" />فوضى</button>
    </div>
    <p class="hint">${cfg.preset === 'custom' ? html`<b>${preset.name}:</b> ` : ''}${preset.note}</p>
    <ul class="list">${Object.keys(ROLES).map(r => html`<${HostRow} key=${r} role=${r} set=${cfg} plan=${plan} />`)}</ul>

    <h2>القوانين</h2>
    <ul class="list">${Object.entries(RULES).map(([k, r]) => html`<li class="who rule" key=${k}><span><b>${r.name}</b><small>${cfg.rules[k] ? r.on : r.off}</small></span><${Switch} label=${r.name} on=${cfg.rules[k]} flip=${on => act('set', { rules: { [k]: on } })} /></li>`)}</ul>
  </section>`;
}

/** What the others see of it. */
function Summary() {
  const { set: cfg, plan } = S.v;
  const cards = Object.keys(ROLES).filter(r => (ROLES[r].many ? plan.secret || r === 'mafia' || plan.citizens : cfg.on[r]));
  return html`<section class="file">
    <h2>الورق: ${PRESETS[cfg.preset].name}</h2>
    <p class="hint">${PRESETS[cfg.preset].note}</p>
    <div class="chips">${cards.map(r => html`<button type="button" class=${cls('chip', ROLES[r].team)} key=${r} onClick=${() => set({ sheet: { is: 'role', role: r } })}><${Glyph} role=${r} />${ROLES[r].name}${!plan.secret && ROLES[r].many ? html` <b>×${num((r === 'mafia' ? plan.mafia * plan.gangs : plan.citizens))}</b>` : ''}</button>`)}</div>
    <h2>القوانين</h2>
    <ul class="facts">${Object.entries(RULES).map(([k, r]) => html`<li key=${k}><${Icon} is=${cfg.rules[k] ? 'check' : 'x'} /><span>${r.name}</span></li>`)}</ul>
  </section>`;
}

/** Why the cards cannot be dealt yet, and one press that repairs it. */
const FIX = {
  few: p => [`ناقصكم ${players(p.by)}، غير الحكم.`, 'دز الرابط', invite],
  gangs: p => [`عصابتين تحتاج ١٠. ناقصكم ${players(p.by)}.`, 'خليها كلاسيك', () => act('set', { preset: 'classic' })],
  short: p => [`${count(p.by, 'لاعب واحد', 'لاعبين', 'لاعبين', 'لاعب')} بلا ورق.`, 'كمّلها بمواطنين', () => act('set', { citizens: null })],
  over: p => [`${count(p.by, 'ورقة وحدة زايدة', 'ورقتين زايدة', 'ورقات زايدة', 'ورقة زايدة')}.`, 'عدّلها', () => act('set', { citizens: null, mafia: null, ...(S.v.plan.have - S.v.plan.citizens >= p.need ? { preset: 'classic' } : {}) })],
};

function Start() {
  const { plan, seats } = S.v, fix = FIX[plan.why]?.(plan), bots = seats.some(s => s.bot), alone = seats.every(s => s.bot || s.id === S.v.me);
  return html`<footer class="dock">
    <p class="state">${fix ? fix[0] : `${players(plan.need)} والحكم، والورق جاهز.`}${(bots || plan.why === 'few' || plan.why === 'gangs') && html` <button type="button" class="link" onClick=${() => set({ sheet: { is: 'bots' } })}>${bots ? 'الوهميين' : alone ? 'تجربها وحدك؟' : 'كمّلها بوهميين'}</button>`}</p>
    ${fix ? html`<${Btn} big kind="plain" on=${fix[2]}>${fix[1]}<//>` : html`<${Btn} big on=${() => act('start')}>وزّع الورق<//>`}
  </footer>`;
}

export function Lobby() {
  const { v } = S, host = isHost(), me = myself();
  const press = s => (s.id === v.me ? set({ studio: { go: 'تمام', then: () => { act('me', S.me); set({ studio: null }); } }, me: { ...S.me, name: me.name, face: me.face, g: me.g } }) : host && set({ sheet: { is: 'guest', id: s.id } }));
  return html`<main class="page lobby">
    <header class="top"><button type="button" class="case" onClick=${invite} aria-label=${`رمز الغرفة ${num(v.code)}، دز الرابط`}><small>رمز الغرفة</small><b>${num(v.code)}</b></button><${Btn} kind="paper" on=${invite}><${Icon} is="share" />دز الرابط<//><${IBtn} is="more" label="القائمة" on=${() => set({ sheet: { is: 'menu' } })} /></header>
    <${Board} press=${press} />
    ${host ? html`<${File} />` : html`<${Summary} />`}
    ${host ? html`<${Start} />` : html`<footer class="dock"><p class="state wait"><i class="dots" />${v.ref === v.me ? bend('إنت[|ي] الحكم. المضيف دا يرتب الورق', me.g) : 'المضيف دا يرتب الورق'}</p></footer>`}
  </main>`;
}

/* ---------- pages that slide up here ---------- */

export function GuestSheet({ id }) {
  const s = seat(id), close = () => set({ sheet: null });
  if (!s) return null;
  return html`<${Sheet} title=${s.name}><div class="person"><${Mug} face=${s.face} /><div class="acts">
    ${!s.bot && s.id !== S.v.ref && html`<${Btn} on=${() => { act('ref', { id }); close(); }}><${Icon} is="whistle" />${bend('خلي[ه|ها] الحكم', s.g)}<//>`}
    <${Btn} kind="plain" on=${() => { act('kick', { id }); close(); }}><${Icon} is="door" />${bend('طلّع[ه|ها] من الغرفة', s.g)}<//>
  </div></div><//>`;
}

export const RefSheet = () => html`<${Sheet} title="منو الحكم؟"><p class="hint">الحكم ما يلعب. يشوف كل الورق ويقرا الليل بصوته.</p>
  <div class="grid">${S.v.seats.filter(s => !s.bot).map(s => html`<button type="button" class=${cls('pickme', s.id === S.v.ref && 'on')} key=${s.id} onClick=${() => { act('ref', { id: s.id }); set({ sheet: null }); }}><${Mug} face=${s.face} /><${Name}>${s.name}<//></button>`)}</div><//>`;

export function BotsSheet() {
  const to = n => { act('bots', { to: n }); set({ sheet: null }); };
  return html`<${Sheet} title="لاعبين وهميين"><p class="hint">للتجربة: يكمّلون العدد وياخذون ورق مثل الناس. وتگدر تفتح الرابط بتبويب ثاني وتدخل لاعب.</p>
    <div class="acts">${[4, 7, 10, 12].map(n => html`<${Btn} kind="plain" key=${n} on=${() => to(n)}>${players(n)}<//>`)}${S.v.seats.some(s => s.bot) && html`<${Btn} on=${() => to(0)}>روّحهم كلهم<//>`}</div><//>`;
}
