// The news, the points, the dare, and the ending.
import { confetti } from './fx.js';
import { winnerLine } from './lines.js';
import { act } from './net.js';
import { MODES, bend, count, num } from './shared.js';
import { play } from './sfx.js';
import { G, S, Y, isHost, who } from './store.js';
import { TopBar, Where } from './top.js';
import { Btn, Crown, Face, Head, html, useEffect, useLayoutEffect, useMoments, useRef } from './ui.js';

const WHY = { right: 'كمش[|ت] البرا', escape: 'فلت[|ت]', client: 'موكل[ه|ها] فلت', word: 'حزر[|ت] السالفة', crazy: 'انطرد[|ت] وفاز[|ت]', mode: 'حزر[|ت] المود', nomode: 'مود غلط' };

export function Score() {
  const v = S.v, s = v.score, host = isHost();
  const [n, live] = useMoments([0, 1500, 2300, 3100]);
  const moved = n > 2;
  const rows = v.players.map(p => ({ ...p, was: s.before[p.id] ?? p.score, got: s.points[p.id] ?? [] }))
    .sort((a, b) => (moved ? b.score - a.score : b.was - a.was) || a.name.localeCompare(b.name));
  const max = Math.max(...rows.map(p => p.score));
  useEffect(() => {
    if (!live(n - 1)) return;
    if (n === 1) play('news');
    if (n === 2) rows.filter(p => p.got.length).slice(0, 6).forEach((p, i) => setTimeout(() => play('coin', i), i * 90));
    if (n === 3) play('next');
    if (n === 4 && s.dare) play('pop');
  }, [n]);
  const list = useRef(), old = useRef({});
  useLayoutEffect(() => { // rows slide to their new places instead of jumping
    for (const li of list.current.children) {
      const id = li.dataset.id, y = li.offsetTop, d = (old.current[id] ?? y) - y;
      old.current[id] = y;
      if (d) li.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.3,1.4,.5,1)' });
    }
  });
  const r = v.result, d = s.dare;
  return html`<main class="screen score"><${TopBar}><${Where} /><//>
    <div class="scroll">
      <div class="news"><b>عاجل</b><p>${s.news}</p></div>
      <div class="was" style=${`--c:${v.cat.color}`}><span>${s.words ? 'السوالف چانت' : 'السالفة چانت'}</span>
        ${s.words ? html`<div class="was-each">${v.in.map(id => html`<i key=${id}><${Face} f=${who(id).face} /><b>${s.words[id]}</b></i>`)}</div>` : html`<strong>${s.word}</strong>`}
        <small>${MODES[r.mode].emoji} ${MODES[r.mode].name}</small></div>
      ${d && n > 3 && html`<div class="dare"><${Face} f=${who(d.to).face} mood="shock" /><p><b>حكم على <bdi>${who(d.to).name}</bdi></b>${d.text}</p>
        ${host && html`<button type="button" class="again" onClick=${() => act('dare')}>غيره</button>`}</div>`}
      <ol class="rows" ref=${list} style=${`--t:${s.target}`}>${rows.map(p => {
        const sum = p.got.reduce((t, x) => t + x.n, 0);
        return html`<li key=${p.id} data-id=${p.id} class=${p.id === v.me ? 'me' : ''}>
          <${Head} id=${p.id} name=${false} mood=${sum > 1 ? 'laugh' : sum < 0 ? 'sad' : ''} />
          <div class="who"><b>${p.name}</b><span class="got">${n > 1 && p.got.map(x => html`<i class=${x.n < 0 ? 'bad' : ''}>${x.n > 0 ? '+' : ''}${num(x.n)} ${bend(WHY[x.k], p.g)}</i>`)}</span>
            <span class="track"><i style=${`width:${Math.max(0, Math.min(100, (n > 1 ? p.score : p.was) / s.target * 100))}%`} /></span></div>
          <strong key=${n > 1} class=${n > 1 && sum ? 'jump' : ''}>${num(n > 1 ? p.score : p.was)}${max === p.score && moved && max > 0 ? html`<em><${Crown} /></em>` : ''}</strong></li>`;
      })}</ol>
    </div>
    <div class="dock">${host ? html`<${Btn} c="yellow" cls="big" sound="start" onClick=${() => act('round')}>${s.final ? 'منو الفايز؟' : 'الجولة الجاية'}<//>`
      : html`<p class="waiting">${s.final ? 'وصلنا للنهاية…' : 'المضيف يبدي الجولة الجاية…'}</p>`}</div>
  </main>`;
}

const TITLES = {
  fox: [p => G(p, 'الثعلب', 'الثعلبة'), (p, n) => `${G(p, 'فلت', 'فلتت')} ${times(n)} ${G(p, 'وهو برا', 'وهي برا')}`],
  detective: [p => G(p, 'المحقق', 'المحققة'), (p, n) => `${G(p, 'كمش', 'كمشت')} البرا ${times(n)}`],
  victim: [p => G(p, 'المظلوم', 'المظلومة'), (p, n) => `${count(n, 'صوت واحد', 'صوتين', 'أصوات', 'صوت')} ${G(p, 'وهو بريء', 'وهي بريئة')}`],
};
const times = n => count(n, 'مرة', 'مرتين', 'مرات', 'مرة');

export function Over() {
  const { winners, titles, rounds } = S.v.over, W = winners.map(who), host = isHost(), mine = winners.includes(S.v.me);
  useEffect(() => {
    play('win');
    confetti(150);
    const h = [900, 2000, 3300].map(ms => setTimeout(() => confetti(70), ms));
    return () => h.forEach(clearTimeout);
  }, []);
  const rest = [...S.v.players].sort((a, b) => b.score - a.score);
  return html`<main class="screen over tone-yellow"><${TopBar} />
    <div class="scroll">
      <div class=${`winner w${Math.min(W.length, 3)}`}>${W.map(p => html`<div key=${p.id} class="champ" data-p=${p.id}><${Face} f=${p.face} mood=${S.mood[p.id] ?? 'laugh'} hat="crown" /></div>`)}</div>
      <h1 class="slam">${W.length > 1 ? 'الفايزين!' : mine ? Y('إنت الفايز!', 'إنتي الفايزة!') : G(W[0], 'الفايز!', 'الفايزة!')}</h1>
      <p class="win-names"><bdi>${W.map(p => p.name).join(' و')}</bdi> ${count(W[0]?.score ?? 0, 'نقطة وحدة', 'نقطتين', 'نقاط', 'نقطة')}</p>
      <p class="say">${winnerLine(rounds, W[0])}</p>
      <div class="titles">${Object.entries(TITLES).map(([k, [name, why]]) => {
        const t = titles[k];
        if (!t) return null;
        const p = who(t.ids[0]);
        return html`<div class=${`title ${k}`} key=${k}><div class="title-face">${t.ids.slice(0, 3).map(id => html`<${Face} key=${id} f=${who(id).face} mood=${k === 'fox' ? 'cool' : k === 'victim' ? 'sad' : ''} hat=${k} />`)}</div>
          <b>${name(p)}</b><span class="t-name">${t.ids.slice(0, 2).map(id => who(id).name).join(' و')}${t.ids.length > 2 ? ` و${num(t.ids.length - 2)} بعد` : ''}</span><small>${why(p, t.n)}</small></div>`;
      })}</div>
      <ol class="final">${rest.map(p => html`<li key=${p.id}><${Face} f=${p.face} /><b>${p.name}</b><strong>${num(p.score)}</strong></li>`)}</ol>
    </div>
    <div class="dock">${host ? html`<${Btn} c="coral" cls="big" sound="start" onClick=${() => act('again')}>وحدة بعد!<//><${Btn} c="plain" onClick=${() => act('lobby')}>نغيّر الإعدادات<//>`
      : html`<p class="waiting">المضيف يگدر يبدي وحدة بعد…</p>`}</div>
  </main>`;
}
