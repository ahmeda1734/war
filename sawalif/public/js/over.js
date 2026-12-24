// After the round: who is left, who lied best, what nobody noticed, and what we will not forget.
import { CHAR } from '../characters/index.js';
import { bend, count } from '../shared/say.js';
import { confetti } from './fx.js';
import { TITLES, WON, claimOf, grudges, joke, line } from './lines.js';
import { act } from './net.js';
import { play } from './sfx.js';
import { S, elapsed, here, house, isHost, meId, seatOf, who, you } from './store.js';
import { aim } from './throw.js';
import { TopBar } from './top.js';
import { Btn, Bust, Mug, html, useEffect } from './ui.js';

function Titles() {
  const all = Object.entries(S.t.titles ?? {}).filter(([, x]) => x);
  if (!all.length) return null;
  return html`<section class="titles">${all.map(([k, x]) => {
    const T = TITLES[k], g = who(x.who[0]).g, [name, line] = x.who.length > 1 ? T.many : [bend(T.name, g), bend(T.line, g)];
    return html`<div key=${k} class=${`title ${k}`}><span class=${`title-faces n${Math.min(4, x.who.length)}`}>${x.who.slice(0, 4).map(id => html`<${Mug} key=${id} id=${id} bare mood=${{ liar: 'smug', doubter: 'angry', poor: 'cry' }[k]} />`)}</span>
      <b>${name}</b><span class="who"><bdi>${x.who.slice(0, 4).map(id => who(id).name).join('، ')}</bdi></span><small>${line.replace('{n}', T.n(x.n))}</small></div>`;
  })}</section>`;
}

/** Every lie that went through, with what was really in the hand. */
function Scandals() {
  const L = S.t.lies ?? [];
  return html`<section class="box"><h2>فضايح الطرة</h2>${L.length ? html`<p class="sub">${count(L.length, 'چذبة وحدة عبرت ومحد انتبه.', 'چذبتين عبرن ومحد انتبه.', 'چذبات عبرن ومحد انتبه.', 'چذبة عبرت ومحد انتبه.')}</p>
    <ul class="lies">${L.map((x, i) => html`<li key=${i}><${Mug} id=${x.p} bare mood="smug" /><p><b><bdi>${who(x.p).name}</bdi></b> ${line(`[p:گال|گالت] «${claimOf({ char: x.c, not: x.not, block: x.block }, { move: x.m, to: x.to }).filter(Boolean).join('، ')}»`, { p: who(x.p) })}
      ${x.word && html`<span class="told">${x.word}</span>`}<small>${line('والصدگ [p:عنده|عدها]:', { p: who(x.p) })} ${x.had.map(c => CHAR[c].name).join(' و')}</small></p></li>`)}</ul>`
    : html`<p class="sub">ولا چذبة عبرت! يا إما كلكم صادگين، يا إما ما تعرفون تچذبون.</p>`}</section>`;
}

/** My notebook of revenge: it stays open for the next rounds in this room. */
function Notebook() {
  const mine = Object.keys(S.room.grudges ?? {}).map(id => [id, grudges(id)]).filter(([, l]) => l.length).sort((a, b) => b[1].length - a[1].length);
  if (!mine.length) return null;
  return html`<section class="box note"><h2>دفتر الثارات</h2><p class="sub">${you('بس إنت[ تشوفه|ي تشوفينه].')}</p><ul class="lies">${mine.map(([id, l]) => html`<li key=${id}><${Mug} id=${id} bare mood="smug" /><p><b><bdi>${who(id).name}</bdi></b> ${l.join('، ')}.</p>
    ${here(id) && html`<button type="button" class="undo" onClick=${() => aim(id)}>${you('خذ[|ي] ثار[ك|چ]')}</button>`}</li>`)}</ul></section>`;
}

export function Over() {
  const t = S.t, s = seatOf(t.winner), folk = s ? (s.people.length ? s.people : s.folk) : [], mine = folk.includes(meId()), h = house(t.winner), host = isHost();
  useEffect(() => { if (elapsed() < 1500) { play('win'); confetti(mine ? 170 : 100); } }, []);
  return html`<main class="screen over"><${TopBar}><b class="where">خلصت الطرة</b><//>
    <div class="scroll">
      ${s && html`<div class="champ"><span class=${`champs n${folk.length}`}>${folk.map(id => html`<button type="button" key=${id} aria-label=${who(id).name} onClick=${() => aim(id)}><${Mug} id=${id} mood="laugh" crown /></button>`)}</span>
        <h1>${mine ? (folk.length > 1 ? 'فزتوا!' : you('فزت[|ي]!')) : line('[h:فاز|فازت] {h}!', { h })}</h1><p>${line(bend(joke(WON, S.room.round), folk.length > 1 ? 'm' : h.g))}</p></div>`}
      <div class="tales"><${Titles} /><${Scandals} /><${Notebook} /></div>
    </div>
    <div class="dock ${host ? 'again' : ''}">${host ? html`<${Btn} c="yellow" cls="big" sound="start" onClick=${() => act('start')}>وحدة بعد<//><${Btn} c="plain" onClick=${() => act('lobby')}>الإعدادات<//>`
      : html`<p class="waiting">ننتظر <bdi>${who(S.room.host).name}</bdi> ${who(S.room.host).g === 'f' ? 'تگول' : 'يگول'} «وحدة بعد»…</p>`}</div></main>`;
}
