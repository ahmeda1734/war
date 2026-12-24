// The lower half of the screen: my cards, what is going on, and the buttons for it.
import { CHAR } from '../characters/index.js';
import { PLAIN, SIDES } from '../shared/moves.js';
import { dinars, num } from '../shared/say.js';
import { BURNT, DOTS, HEAR, NO, PASSED, SWEAT, THINKS, claimOf, grudges, joke, line, logLine, moveOf } from './lines.js';
import { choose, press } from './net.js';
import { play } from './sfx.js';
import { G, S, colorOf, elapsed, house, meId, mySeat, seatOf, set, toast, who, you } from './store.js';
import { Throws } from './throw.js';
import { Btn, Bust, Card, Coin, Fit, Icon, IconBtn, Mug, early, html, raw, useEvery, useMemo, useState } from './ui.js';
import { flame, icon } from '../art/moves.js';

const has = c => S.t.me?.hand.some(x => x.char === c);
const mineIs = id => S.t.me?.seat === id;

/* ---------- pieces ---------- */

/** A coloured sweet with a picture on one side and big words on the other. */
const Scene = ({ c = '#F7EBD5', head, big, small, art, cls = '', more }) => html`<div class=${`scene ${cls}`} style=${`--c:${c}`}>
  <${Fit}>${head && html`<span class="by">${head}</span>`}<b class="say">${big}</b>${small && html`<p>${small}</p>`}<//>
  ${art && html`<div class="art">${art}</div>`}${more}</div>`;
const By = ({ id, says }) => html`<${Mug} id=${id} bare flip /><span><bdi>${who(id).name}</bdi> ${says}</span>`;

/** Somebody says who they are. The picture is the character; whether it is true is the whole game. */
function Claim({ small, word }) {
  const { claim, act } = S.t.phase, [i, what] = claimOf(claim, act);
  return html`<${Scene} c=${CHAR[claim.char].tint[0]} cls=${claim.not ? 'not' : ''} head=${html`<${By} id=${claim.person} says=${G(claim.person, 'يگول:', 'تگول:')} />`}
    big=${`${i}${what ? '،' : '!'}`} small=${small ?? `${what}!`} art=${html`<${Bust} c=${claim.char} />`} more=${word && html`<span class="told">${word}</span>`} />`;
}

/** Whoever has nothing to press may at least throw something at whoever keeps everybody waiting. */
const Hurry = ({ id, text }) => (id && id !== meId() ? html`<div class="hurry"><span>${text ?? line(you('استعجل[|ي][p:ه|ها]:'), { p: who(id) })}</span><${Throws} to=${id} /></div>` : html`<div class="hurry"><span>${text ?? ''}</span></div>`);

/** From the windows: a look at somebody's card and a rumour, once every lap. */
function Shutters() {
  const { peeks, rumours } = S.t.me;
  return html`<div class="pair"><${Btn} c="sky" disabled=${!peeks} onClick=${() => set({ sheet: 'spy' })}><${Icon} n="eye" /> ${peeks ? you('تلصص[|ي]') : 'اللفة الجاية'}<//>
    <${Btn} c="pink" disabled=${!rumours} onClick=${() => set({ sheet: 'rumour' })}><${Icon} n="talk" /> ${rumours ? you('ذب[|ي] إشاعة') : 'اللفة الجاية'}<//></div>`;
}
/** The foot of a moment in which this phone has nothing to answer. */
const Rest = ({ id, text }) => (S.t.me && mySeat()?.out ? html`<${Shutters} />` : html`<${Hurry} id=${id} text=${text} />`);

/** The sticker on a claim: is it true for my cards? Only this phone shows it. */
const Truth = ({ ok }) => html`<i class=${ok ? 'yes' : 'lie'}>${ok ? 'صدگ' : 'چذبة'}</i>`;

/* ---------- my turn ---------- */

/** Money in the first rows, burning in the third, cards in the last, the sides below. */
function order(moves) {
  const kind = m => { const x = moveOf(m.id); return x.char && !SIDES.includes(x) ? CHAR[x.char].kind : ''; }, ids = l => moves.filter(l);
  return {
    main: [...ids(m => m.id === 'work' || m.id === 'debt'), ...ids(m => kind(m) === 'money'), ...ids(m => m.id === 'scandal' || kind(m) === 'always'), ...ids(m => kind(m) === 'cards')],
    side: ids(m => SIDES.some(x => x.id === m.id)),
  };
}
function Move({ m }) {
  const x = moveOf(m.id), c = x.char && CHAR[x.char], plain = PLAIN.includes(x) || SIDES.includes(x);
  const go = () => {
    if (early()) return;
    if (m.no) { play('boing'); return toast(you(NO[m.no]).replace('{n}', dinars(x.cost ?? 0))); }
    play('tap');
    if (m.to) set({ pick: m.id }); else press('move', { move: m.id });
  };
  return html`<button type="button" class=${`mv ${plain ? 'plain' : ''} ${c?.name.length > 9 ? 'long' : ''}`} data-m=${m.id} style=${c && !plain ? `--c:${c.tint[0]}` : undefined} aria-disabled=${!!m.no} onClick=${go}>
    ${plain ? html`<span class="ico" dangerouslySetInnerHTML=${raw(icon(m.id))} />` : html`<${Bust} c=${c.id} />`}${c && html`<${Truth} ok=${has(x.char) !== !!x.not} />`}
    <span class="tx"><b>${plain ? x.name : c.name}</b><small>${you(x.line)}</small></span></button>`;
}
function Actions() {
  const { main, side } = order(S.t.me.moves);
  return html`<div class=${`moves ${side.length ? 'more' : ''}`}><div class="two">${main.map(m => html`<${Move} key=${m.id} m=${m} />`)}</div>
    ${side.length > 0 && html`<div class="three">${side.map(m => html`<${Move} key=${m.id} m=${m} />`)}</div>`}</div>`;
}
/** Who gets it? Their old sins stand under their names. */
function Pick() {
  const m = S.t.me.moves.find(x => x.id === S.pick), x = moveOf(S.pick);
  if (!m?.to) return null;
  return html`<div class="pick"><div class="pick-head"><b>${you(x.ask)}</b><button type="button" class="undo" onClick=${() => { play('tap'); set({ pick: null }); }}>غير حركة</button></div>
    <div class=${`targets t${m.to.length}`}>${m.to.map(id => {
      const s = seatOf(id), folk = s.people.length ? s.people : s.folk, old = folk.flatMap(grudges)[0];
      return html`<button type="button" key=${id} class="target" style=${`--c:${colorOf(id)}`} onClick=${() => { if (!early()) { play('tap'); choose(id); } }}>
        <span class=${`faces n${folk.length}`}>${folk.map(p => html`<${Mug} key=${p} id=${p} bare level=${Math.min(1, who(p).nose)} />`)}</span>
        <b>${folk.map(p => html`<bdi key=${p}>${who(p).name}</bdi>`)}</b><small>${old ?? html`${num(s.coins)}<${Coin} />`}</small></button>`;
    })}</div></div>`;
}

function Turn() {
  const t = S.t, P = t.phase, n = useEvery(4200);
  if (mineIs(P.seat)) {
    if (t.me.decider === meId()) return S.pick ? html`<${Pick} />` : html`<${Actions} />`;
    const p = t.me.decider;
    return html`<${Scene} c=${colorOf(P.seat)} head="دور بيتكم" big=${line('القرار [p:عنده|عدها]: {p}', { p: who(p) })} small=${you('انصح[|ي] بالهمس، والدور الجاي قرار[ك إنت|چ إنتي].')} art=${html`<${Mug} id=${p} mood="look" />`} />
      <div class="hurry"><${Btn} c="violet" onClick=${() => set({ sheet: 'whisper' })}><${Icon} n="talk" /> ${line(you('توشوش[|ي] ويا[p:ه|ها]'), { p: who(p) })}<//></div>`;
  }
  const s = seatOf(P.seat), p = s.people[0] ?? s.folk[0];
  return html`<${Scene} c=${colorOf(P.seat)} head="الدور على" big=${html`<bdi>${house(P.seat).name}</bdi>`} small=${html`<span key=${n}>${line(joke(THINKS, t.turns + n), { p: who(p) })}</span>`} art=${html`<${Mug} id=${p} mood="look" />`} />
    <${Rest} id=${p} />`;
}

/* ---------- claims ---------- */

function Story() {
  const P = S.t.phase, t = S.t, word = P.secret?.word ?? '';
  if (!mineIs(P.seat)) return html`<${Claim} small=${joke(HEAR, t.turns).replace(/\[p:([^|]*)\|([^\]]*)\]/g, who(P.claim.person).g === 'f' ? '$2' : '$1')} /><${Rest} id=${P.claim.person} text="السالفة مملة؟" />`;
  return html`<${Scene} c="#A08BFF" cls="word" head="احچي سالفة بيها هالكلمة:" big=${html`<span style=${`font-size:${word.length < 8 ? 46 : word.length < 14 ? 36 : 28}px`}>${word}</span>`} small=${`وابديها: «${claimOf(P.claim, P.act)[0]}»`} art=${html`<${Mug} id=${meId()} bare mood="talk" flip />`} />
    <div class="foot"><${Btn} c="yellow" cls="big" guard onClick=${() => press('told')}>خلصت السالفة<//></div>`;
}

/** How many have neither shouted nor let it go. */
function thinking() {
  const { who: seats = [], passed = [], said = [] } = S.t.phase;
  return seats.filter(id => !said.includes(id)).flatMap(id => seatOf(id).people).filter(p => !passed.includes(p) && who(p).on !== false).length;
}
const Left = () => { const n = thinking(); return html`<span class="left">${n ? `${n === 1 ? 'باقي واحد يفكر' : n === 2 ? 'باقي اثنين يفكرون' : `باقي ${num(n)} يفكرون`}…` : ''}</span>`; };

/** Drains with the time that is left; the darbuka does the rest. */
export const drain = () => `--ms:${S.t.phase.ms}ms;--late:${-Math.round(elapsed())}ms`;
function Doubt() {
  const P = S.t.phase, mine = mineIs(P.claim.seat), can = P.who.includes(S.t.me?.seat) && !P.passed?.includes(meId()), d = useMemo(drain, [P.n, S.at]);
  const claim = html`<${Claim} word=${P.claim.word} />`;
  if (can) {
    return html`${claim}<div class="shout">
      <button type="button" class="accuse" onClick=${() => { if (!early()) press('doubt'); }}><i style=${d} /><b>چذّاب!</b></button>
      <${Btn} c="plain" guard onClick=${() => press('pass')}>${you('عبّر[|ي]ها')}<//></div>`;
  }
  const say = mine ? you(joke(SWEAT, S.t.turns)) : P.who.includes(S.t.me?.seat) ? you(joke(PASSED, S.t.turns)) : '';
  return html`${claim}${S.t.me && !mySeat()?.out ? html`<div class="calm"><b>${say}</b><${Left} /></div>` : html`<${Rest} />`}`;
}

/* ---------- stopping ---------- */

/** What the one who may stop it reads, and what everybody else reads. */
const AIMED = {
  steal: ['[p:يريد يبوگ|تريد تبوگ] من[ك|چ]!', '[p:يريد يبوگ|تريد تبوگ] من {to}'],
  hit: ['[p:يريد يطگ|تريد تطگ][ك|چ]!', '[p:يريد يطگ|تريد تطگ] {to}'],
  match: ['[p:يريد|تريد] ورقة من[ك|چ]!', '[p:يريد|تريد] ورقة من {to}'],
};

function Block() {
  const P = S.t.phase, a = P.act, m = moveOf(a.move), each = P.name === 'shield', me = S.t.me?.seat;
  const can = P.who.includes(me) && !P.passed?.includes(meId());
  const what = each ? line('{p} [p:يلم|تلم] دينار من كل واحد', { p: who(a.person) })
    : AIMED[a.move] ? line(you(`{p} ${AIMED[a.move][a.to === me ? 0 : 1]}`), { p: who(a.person), to: house(a.to) })
      : line('{p} [p:يتديّن|تتديّن] دينارين', { p: who(a.person) });
  const c = m.char ? CHAR[m.char].tint[0] : '#F7EBD5', art = m.char ? html`<${Bust} c=${m.char} />` : html`<${Mug} id=${a.person} mood="look" />`;
  if (can) {
    return html`<${Scene} cls="slim" c=${c} head=${each ? you('تحم[ي|ين] دينار[ك|چ]؟') : a.to === me ? you('دير[|ي] بال[ك|چ]!') : line(you('توگف[|ين] بوجه[p:ه|ها]؟'), { p: who(a.person) })} big=${what} art=${art} />
      <div class="stops"><div class="two">${P.chars.map(x => html`<button type="button" key=${x} class="mv" style=${`--c:${CHAR[x].tint[0]}`} onClick=${() => { if (!early()) { play('tap'); press('block', { char: x }); } }}>
          <${Bust} c=${x} /><${Truth} ok=${has(x)} /><span class="tx"><b>${P.chars.length > 1 ? '' : each ? 'آني هم ' : 'آني '}${CHAR[x].name}</b><small>${m.no}</small></span></button>`)}</div>
        <${Btn} c="plain" guard onClick=${() => press('pass')}>${each ? 'أدفع الدينار' : a.to === me ? 'خلّيها تصير' : you('عبّر[|ي]ها')}<//></div>`;
  }
  const wait = each ? 'ننتظر منو يحمي ديناره…' : !P.aimed ? 'أحد يوگفها؟' : seatOf(P.who[0]).people.length > 1 ? 'القرار يمهم: يوگفوها لو يسكتون؟'
    : line('القرار [to:يمه|يمها]: [to:يوگفها|توگفها] لو [to:يسكت|تسكت]؟', { to: house(P.who[0]) });
  return html`<${Scene} c=${c} big=${what} small=${wait} art=${art} />${S.t.me && !mySeat()?.out && (P.who.includes(me) || a.by === me) ? html`<div class="calm"><b>${a.by === me ? 'ننتظر…' : P.said?.includes(me) ? 'گلتها. ننتظر الباقين.' : 'سكتنا.'}</b><${Left} /></div>` : html`<${Rest} id=${P.aimed ? seatOf(P.who[0]).people[0] : undefined} />`}`;
}

/* ---------- choosing cards ---------- */

const Choice = ({ ask, small, cards, onPick, cls = '' }) => html`<div class=${`choice ${cls}`}><div class="ask"><b>${ask}</b>${small && html`<span>${small}</span>`}</div>
  <div class="hand" style=${`--n:${cards.length}`}>${cards.map(({ uid, char, tag }) => html`<button type="button" key=${uid} class="pick-card" aria-label=${CHAR[char].name} onClick=${() => { if (!early()) { play('flip'); onPick(uid, char); } }}>
    <${Card} c=${char}>${tag && html`<i class="tag">${tag}</i>`}<//></button>`)}</div></div>`;
const Waiting = ({ id, big, small, c }) => { const p = seatOf(id).people[0] ?? seatOf(id).folk[0]; return html`<${Scene} c=${c ?? colorOf(id)} big=${big} small=${small} art=${html`<${Mug} id=${p} mood="sweat" />`} /><${Rest} id=${p} />`; };

function Lose() {
  const P = S.t.phase, s = house(P.seat);
  if (mineIs(P.seat)) return html`<${Choice} cls="burny" ask="منو تنحرگ؟" small=${you('الورقة اللي تختار[|ين]ها تنكشف للكل.')} cards=${S.t.me.hand} onPick=${uid => press('lose', { card: uid })} />`;
  return html`<${Waiting} id=${P.seat} big=${line('{s} [s:يودّع|تودّع] ورقة', { s })} small=${line(joke(BURNT[P.why], S.t.turns), { s })} />`;
}
function Burn() {
  const P = S.t.phase, s = house(P.seat), left = seatOf(P.seat).cards;
  return html`<div class="ashes"><div class="fire"><${Card} c=${P.char} cls="burning" />${[0, 1, 2].map(i => html`<i key=${i} dangerouslySetInnerHTML=${raw(flame)} />`)}</div>
    <${Fit}><b>${line('انحرگت {c}', {}, { c: CHAR[P.char].name })}</b><p>${P.out ? line('{s} [s:طلع|طلعت] من اللعبة، و[s:گعد|گعدت] بالشباك!', { s }) : line(left === 1 ? 'بقت لـ{s} ورقة وحدة.' : '{s} [s:خسر|خسرت] ورقة.', { s })}</p><small>${line(joke(BURNT[P.why], S.t.turns), { s })}</small><//></div>`;
}
function Show() {
  const P = S.t.phase, a = who(P.act.person);
  if (mineIs(P.seat)) return html`<${Choice} ask=${line(you('يا ورقة تراو[ي|ين] لـ{a}؟'), { a })} small=${line(you('بس [a:هو يشوفها|هي تشوفها]، وتختار[ إنت|ين إنتي].'), { a })} cards=${S.t.me.hand} onPick=${uid => press('show', { card: uid })} />`;
  return html`<${Waiting} id=${P.seat} big=${line('{s} [s:يختار|تختار] ورقة لـ{a}', { s: house(P.seat), a })} small="بس واحد راح يشوفها." />`;
}
function Judge() {
  const P = S.t.phase, to = house(P.to);
  if (!mineIs(P.seat)) return html`<${Waiting} id=${P.seat} c="#62BDFF" big=${line('{p} [p:يباوع|تباوع] بورقة {to}', { p: who(P.act.person), to })} small=${line('[p:يخليها لو يطيّرها|تخليها لو تطيّرها]؟', { p: who(P.act.person) })} />`;
  const c = P.secret.char;
  return html`<div class="look"><div class="hand" style="--n:1"><${Card} c=${c} /></div><div class="tx"><b>${line('[to:عنده|عدها] {c}!', { to }, { c: CHAR[c].name })}</b><small>${you('لا تگول[|ين] لأحد.')}</small>
    <${Btn} c="sky" guard onClick=${() => press('fly')}>${you('طيّر[|ي]ها!')}<//><${Btn} c="plain" guard onClick=${() => press('keep')}>${line('خليها [to:عنده|عدها]', { to })}<//></div></div>`;
}
function Swap() {
  const P = S.t.phase;
  if (!mineIs(P.seat)) return html`<${Waiting} id=${P.seat} c="#62BDFF" big=${line('{p} [p:دا ينقّي|دا تنقّي] ورقة', { p: who(P.act.person) })} small="وحدة ترجع للدكّة، ومحد يدري ياهي." />`;
  return html`<${Choice} ask="يا ورقة ترجع للدكّة؟" cards=${[...S.t.me.hand, { ...P.secret.card, tag: 'جديدة' }]} onPick=${uid => press('swap', { card: uid })} />`;
}
/** The matchmaker sends one card home and one to the deck; at most one of them may be her own. */
function Match() {
  const P = S.t.phase, to = house(P.to), [give, setGive] = useState(null);
  if (!mineIs(P.seat)) return html`<${Waiting} id=${P.seat} c="#FF6B9A" big=${line('{p} [p:دا يخطب|دا تخطب] ورقة من {to}', { p: who(P.act.person), to })} small=${line('وحدة ترجع [to:إله|إلها]، ووحدة للدكّة.', { to })} />`;
  const { got, drew } = P.secret, fresh = [got.uid, drew.uid], all = [...S.t.me.hand, { ...got, tag: line('ورقت[to:ه|ها]', { to }) }, { ...drew, tag: 'الدكّة' }];
  if (!give) return html`<${Choice} cls="four" ask=${line('يا ورقة ترجع لـ{to}؟', { to })} cards=${all} onPick=${setGive} />`;
  const rest = all.filter(c => c.uid !== give && (fresh.includes(give) || fresh.includes(c.uid)));
  return html`<${Choice} cls="four" ask="ويا ورقة للدكّة؟" small=${html`<button type="button" class="undo" onClick=${() => { play('tap'); setGive(null); }}>لا، غيّرت رأيي</button>`} cards=${rest} onPick=${uid => press('match', { give, deck: uid })} />`;
}

/* ---------- news ---------- */

/** What the last thing in the log was worth: the face of whoever did it, and the sentence. */
function News() {
  const P = S.t.phase, e = [...S.log].reverse().find(x => !['spy', 'rumour', 'act'].includes(x.k));
  if (!e) return html`<${Scene} big="…" />`;
  const id = e.p ?? seatOf(e.s)?.folk[0], m = P.act && moveOf(P.act.move), char = e.k === 'stopped' ? P.act?.block?.char : m?.char && !m.not ? m.char : null;
  return html`<${Scene} cls="news" c=${char ? CHAR[char].tint[0] : e.s ? colorOf(e.s) : undefined} big=${logLine(e)} art=${html`<${Mug} id=${id} mood=${P.name === 'left' ? 'cry' : 'laugh'} />`} />${mySeat()?.out ? html`<${Shutters} />` : ''}`;
}
function Deal() {
  const h = S.t.me?.hand;
  if (!h) return html`<${Scene} big="دا يتوزع الورق…" small=${joke(DOTS, S.room.round)} /><${Rest} />`;
  return html`<div class="choice deal"><div class="ask"><b>${you('هذني ورقات[ك|چ]')}</b><span>${you(h.every(c => c.char === h[0].char) ? 'ثنينهن نفس الشي. الله ويا[ك|چ].' : 'لا تراوي[|ن]هن لأحد.')}</span></div><div class="hand" style="--n:2">${h.map((c, i) => html`<span class="dealt" style=${`--i:${i}`} key=${c.uid}><${Card} c=${c.char} /></span>`)}</div></div>`;
}

const PHASES = { deal: Deal, turn: Turn, salfa: Story, doubt: Doubt, block: Block, shield: Block, lose: Lose, burn: Burn, show: Show, judge: Judge, swap: Swap, match: Match, done: News, left: News, flip: News };

/** My cards and my dinars, always in the same place. */
function Mine() {
  const s = mySeat(), t = S.t;
  if (!s) return html`<div class="mine watch"><span>${you('إنت[|ي] تتفرج[|ين] هالطرة، وتلعب[|ين] بالجاية.')}</span></div>`;
  const chat = s.people.length > 1, seen = t.me.seen[0];
  return html`<div class=${`mine ${chat ? 'duo' : ''} ${s.out ? 'gone' : ''}`}>
    ${t.me.hand.map(c => html`<button type="button" key=${c.uid} class="my" style=${`--c:${CHAR[c.char].tint[0]}`} onClick=${() => { play('tap'); set({ sheet: `char:${c.char}` }); }}><${Bust} c=${c.char} /><b>${CHAR[c.char].name}</b></button>`)}
    ${s.burned.map((c, i) => html`<span key=${`b${i}`} class="my burnt" role="img" aria-label=${`انحرگت: ${CHAR[c].name}`}><${Bust} c=${c} /><i dangerouslySetInnerHTML=${raw(flame)} /></span>`)}
    ${chat ? html`<${IconBtn} n="talk" label="الهمس" cls=${`solid ${S.unread ? 'unread' : ''}`} onClick=${() => set({ sheet: 'whisper', unread: false })} />` : ''}
    ${s.out ? html`<span class="seen">${seen ? line(you('آخر شي شفت[|ي]ه: {to} [to:عنده|عدها] {c}.'), { to: house(seen.to) }, { c: CHAR[seen.char].name }) : you('طلعت[|ي]، بس الشباك مفتوح.')}</span>`
      : html`<span class="purse" aria-label=${dinars(s.coins)}><b key=${s.coins}>${num(s.coins)}</b><${Coin} /></span>`}
  </div>`;
}

export function Panel() {
  const P = S.t.phase, Now = PHASES[P.name] ?? News;
  return html`<section class=${`panel is-${P.name}`}><${Mine} /><div class="now"><${Now} key=${P.n} /></div></section>`;
}
