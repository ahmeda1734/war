// The theatre: ballots drop one by one, the drum rolls, and somebody is embarrassed.
import { ballotLine, caughtLine, escapeLine, guessLine, innocentLine, say, verdictLine, NOBODY } from './lines.js';
import { act } from './net.js';
import { confetti } from './fx.js';
import { MODES, VERDICT, countPlan, revealPlan, num } from './shared.js';
import { buzz, play } from './sfx.js';
import { G, S, Y, who } from './store.js';
import { TopBar, Where } from './top.js';
import { Btn, Crowd, Face, Fit, Head, html, useEffect, useMoments, useState } from './ui.js';

/* ---------- counting ---------- */

export function Count() {
  const { ballots, tied, accused, no, lots } = S.v.count, plan = countPlan(ballots.length);
  const [n, live] = useMoments([0, ...plan.drops, plan.drops.length ? plan.drops.at(-1) + 950 : 1300]);
  const k = Math.min(ballots.length, n - 1), over = n > ballots.length + 1;
  const now = ballots.slice(0, k), votes = id => now.filter(x => x === id).length;
  const cols = [...new Set(now)], top = Math.max(1, ...cols.map(votes)), last = now.at(-1);
  useEffect(() => {
    if (!live(n - 1)) return;
    if (n === 1) play('roll', 1150);
    else if (!over) { play('ballot', votes(last)); buzz(25); } else if (tied) play('wrong'); else play('stamp');
  }, [n]);
  const max = Math.max(1, ...ballots.map(id => ballots.filter(x => x === id).length));
  return html`<main class="screen stage"><${TopBar}><${Where} /><//>
    <div class="urn">
      ${k <= 0 ? html`<div class="paper wait" key="w"><b>نفتح الأصوات…</b></div>`
        : over ? html`<div class="paper end" key="e"><b>${!ballots.length ? 'محد صوّت!' : tied ? 'تعادل!' : html`${lots ? 'القرعة على' : 'الأكثرية:'} <bdi>${who(accused).name}</bdi>`}</b>${tied && html`<small>${no === 1 ? 'نعيد التصويت بينهم.' : 'مرة ثانية هم تعادل!'}</small>`}${lots && html`<small>إنتوا بس اثنين، فسوينا قرعة.</small>`}</div>`
        : html`<div class="paper" key=${k}><${Fit} text=${ballotLine(who(last), votes(last) > 1, k)} max=${34} /></div>`}
    </div>
    <div class="stacks" style=${`--n:${Math.max(cols.length, 3)};--max:${max}`}>${cols.map(id => {
      const m = votes(id), lead = m === top && (k > 1 || over);
      return html`<div class="stack-col" key=${id}>
        <${Head} id=${id} name=${false} cls=${id === last && !over ? 'bump' : ''} mood=${over ? (id === accused || tied?.includes(id) ? 'shock' : 'laugh') : lead ? 'sweat' : m === 1 ? 'sus' : 'laugh'} />
        ${Array.from({ length: m }, (_, i) => html`<i class="brick" key=${i} />`)}
        <span class="nm">${who(id).name}</span><b>${num(m)}</b></div>`;
    })}</div>
  </main>`;
}

/* ---------- the reveal ---------- */

export function Reveal() {
  const r = S.v.result, plan = revealPlan(r), [n, live] = useMoments(plan.beats.map(b => b.at));
  const beat = plan.beats[Math.max(0, n - 1)].kind, A = who(r.accused), O = who(r.outsider);
  const guilty = r.caught || r.mode === 'allout';
  useEffect(() => {
    if (!live(n - 1)) return;
    if (beat === 'suspense') play('roll', 2500);
    if (beat === 'stamp') { play('stamp'); buzz([80, 60, 120]); setTimeout(() => play(guilty ? 'tones' : 'sad'), 420); if (r.caught) confetti(60, [innerWidth / 2, innerHeight * 0.4]); }
    if (beat === 'nobody') play('wrong');
    if (beat === 'who') play('roll', 1750);
    if (beat === 'out') { play('stamp'); setTimeout(() => play(r.outsider ? 'tones' : 'sad'), 300); }
    if (beat === 'mode') play(r.mode === 'normal' ? 'ready' : 'news');
  }, [n]);
  const all = (mood, text, small) => html`<div class="everybody">${S.v.in.map((id, i) => html`<span key=${id} style=${`--i:${i}`}><${Face} f=${who(id).face} mood=${mood} /></span>`)}</div><h1 class="slam">${text}</h1><p class="say">${small}</p>`;

  let body, tone = 'ink';
  if (beat === 'suspense') {
    body = html`<div class="spot shiver"><${Face} f=${A.face} mood="sweat" /></div><${Fit} text=${A.name} max=${72} /><p class="say">${G(A, 'هو اللي برا…؟', 'هي اللي برا…؟')}</p>`;
  } else if (beat === 'stamp') {
    tone = guilty ? 'coral' : 'teal';
    body = html`<div class="spot"><${Face} f=${A.face} mood=${guilty ? 'shock' : 'angry'} /><b class="stamp">${guilty ? 'برا!' : G(A, 'بريء!', 'بريئة!')}</b></div>
      <${Fit} text=${A.name} max=${64} /><p class="say">${r.caught ? caughtLine(A) : guilty ? 'بس لحظة…' : innocentLine(A)}</p>`;
  } else if (beat === 'nobody') {
    body = html`<h1 class="slam">محد انطرد!</h1><p class="say">${say(NOBODY)}</p>`;
  } else if (beat === 'who') {
    body = html`<${Reel} last=${r.outsider} /><h1>لعد منو البرا؟</h1>`;
  } else if (beat === 'out') {
    tone = 'violet';
    if (r.mode === 'allout') { body = all('shock', 'كلكم برا!', 'ولا واحد بيكم يعرف السالفة. شلون چنتوا تجاوبون؟'); tone = 'coral'; } else if (r.mode === 'allin') { body = all('angry', 'ماكو أحد برا!', 'كلكم تعرفون السالفة، وتتهمون بعض ببلاش.'); tone = 'teal'; } else if (r.mode === 'each') { body = all('dizzy', 'كلمن وسالفته!', 'كل واحد طلعتله كلمة غير، ومحد حس.'); tone = 'pink'; } else body = html`<div class="spot"><${Face} f=${O.face} mood="cool" /><b class="stamp">برا!</b></div><${Fit} text=${O.name} max=${72} /><p class="say">${escapeLine(O)}</p>`;
  } else {
    const M = MODES[r.mode], x = who(r.crazy ?? r.lawyer);
    tone = r.mode === 'normal' ? 'cream' : 'yellow';
    const role = r.crazy || r.lawyer;
    body = html`<p class="say">المود چان</p>${role ? html`<h1 class="slam">${M.name}</h1><div class="spot"><${Face} f=${x.face} mood=${r.lawyer ? 'cool' : 'laugh'} hat=${r.mode} /></div>`
        : html`<div class="mode-em">${M.emoji}</div><h1 class="slam">${M.name}</h1>`}
      ${role ? html`<p class="say"><bdi>${x.name}</bdi> ${r.crazy
          ? `${G(x, 'چان المخبل', 'چانت المخبلة')}، و${r.accused === r.crazy ? G(x, 'انطرد مثل ما يريد!', 'انطردت مثل ما تريد!') : G(x, 'محد طرده. مسكين.', 'محد طردها. مسكينة.')}`
          : html`${G(x, 'چان المحامي مال', 'چانت محامية')} <bdi>${O.name}</bdi>، ${G(x, 'ويدري', 'وتدري')} من البداية!`}</p>`
        : html`<p class="say">${r.mode === 'normal' ? 'جولة عادية، بلا حيَل.' : M.line.replace(' نادر.', '')}</p>`}`;
  }
  return html`<main class=${`screen stage tone-${tone}`}><${TopBar} /><div class="mid-fill beat" key=${n}>${body}</div></main>`;
}

/** Faces roll past like a fruit machine, slow down, and stop on the one; on «؟» when there is no one. */
function Reel({ last }) {
  const [ids] = useState(() => { const v = S.v.in, k = Math.floor(Math.random() * v.length); return Array.from({ length: 13 }, (_, i) => v[(k + i) % v.length]); });
  return html`<div class="spot reel"><div>${ids.map((id, i) => html`<${Face} key=${i} f=${who(id).face} mood="sus" />`)}${last ? html`<${Face} f=${who(last).face} mood="cool" />` : html`<b>؟</b>`}</div></div>`;
}

/* ---------- the last chance ---------- */

/** All six words have to be in sight at once, on small phones too. */
const choice = () => (innerHeight < 600 ? 24 : 30);

export function Guess() {
  const v = S.v, r = v.result, { options, hover } = v.guess, O = who(r.outsider), mine = r.outsider === v.me;
  const [pick, setPick] = useState(null);
  useEffect(() => { if (mine) play('turn'); }, []);
  const at = mine ? pick : hover;
  useEffect(() => { if (at !== null) play('hmm', O.face); }, [at]);
  const choose = i => { setPick(i); act('hover', { i }); };
  return html`<main class="screen guess"><${TopBar}><${Where} /><//>
    <div class="scroll">
      <div class="guess-head"><${Head} id=${O.id} mood="sweat" name=${false} cls="big" /><div><h1>${mine ? Y('انكمشت! بس بعدك تگدر تنقذ نفسك', 'انكمشتي! بس بعدچ تگدرين تنقذين نفسچ') : html`<bdi>${O.name}</bdi> ${G(O, 'يحزر السالفة', 'تحزر السالفة')}`}</h1>
        <p class="sub">${mine ? 'السالفة وحدة من هذني. إذا عرفتها، نقطتين.' : guessLine(O)}</p></div></div>
      <div class="options">${options.map((w, i) => html`<button type="button" key=${w} class=${at === i ? 'at' : ''} disabled=${!mine} aria-pressed=${at === i} onClick=${() => choose(i)}><${Fit} text=${w} max=${choice} two=${20} /></button>`)}</div>
    </div>
    <div class="dock">${mine ? html`<${Btn} c="yellow" cls="big" sound="vote" disabled=${pick === null} onClick=${() => act('guess', { i: pick })}>${pick === null ? 'اختار وحدة' : 'هاي هي!'}<//>`
      : html`<${Crowd} ids=${v.in.filter(id => id !== O.id)} moodOf=${() => 'sus'} cls="tiny" />`}</div>
  </main>`;
}

export function Verdict() {
  const v = S.v, { options, pick, ok, word } = v.guess, O = who(v.result.outsider), [n, live] = useMoments([0, VERDICT.roll]);
  const done = n > 1;
  useEffect(() => {
    if (!live(n - 1)) return;
    if (n === 1) play('roll', VERDICT.roll - 150);
    else { play(ok ? 'right' : 'wrong'); if (ok) confetti(60, [innerWidth / 2, innerHeight * 0.35]); }
  }, [n]);
  return html`<main class=${`screen guess verdict ${done ? (ok ? 'tone-teal' : 'tone-coral') : ''}`}><${TopBar}><${Where} /><//>
    <div class="scroll">
      <div class="guess-head"><${Head} id=${O.id} mood=${done ? (ok ? 'cool' : 'sad') : 'sweat'} name=${false} cls="big" /><div>
        <h1 key=${n} class="slam">${!done ? html`${G(O, 'اختار', 'اختارت')} «${options[pick] ?? '…'}»` : ok ? G(O, 'عرفها!', 'عرفتها!') : 'غلط!'}</h1>
        <p class="sub">${done ? verdictLine(ok, O) : 'وهي…'}</p></div></div>
      <div class="options">${options.map((w, i) => html`<button type="button" key=${w} disabled class=${done && w === word ? 'yes' : i === pick ? (done ? 'no' : 'at') : done ? 'off' : ''}><${Fit} text=${w} max=${choice} two=${20} /></button>`)}</div>
    </div>
  </main>`;
}
