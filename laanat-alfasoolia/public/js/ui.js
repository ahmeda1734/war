// Everything on the glass: gauges, buttons, sayings, sheets, the board of shame. It is told what to show and tells back what was pressed.
import { CAST, CHAPTER_TEXT, COLOURS, LOST, num, rings, shame, verdict } from './say.js';
import { ABILITY, JUMP } from '../shared/tuning.js';
import { CHAPTERS } from '../shared/chapters.js';
const HERE = new URL('..', import.meta.url).href;
const $ = (s, from = document) => from.querySelector(s), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const NAMES = Object.keys(CAST), DYE = ['conic-gradient(#565e70,#a6acb8,#eaa05a,#b06c42,#565e70)', '#ff6b57', '#ffc233', '#5fd0c4', '#8f7bea', '#f29ac0', '#57606e', '#ffffff'];
export function face(el, animal, tint = 0) { const row = NAMES.indexOf(animal), z = 1.04, at = (i, n) => `${((i * z + (z - 1) / 2) / (n * z - 1)) * 100}%`; el.style.backgroundPosition = `${at(tint, 8)} ${at(row, 7)}`; return el; } // a little enlarged, or the neighbour's edge shows
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }, icon = (id, cls = '') => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', `#i-${id}`); if (cls) s.setAttribute('class', cls); s.append(u); return s; };
document.documentElement.style.setProperty('--lock', `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M14 21v-6a10 10 0 0 1 20 0v6" fill="none" stroke="#000" stroke-width="5"/><rect x="8" y="20" width="32" height="23" rx="6"/></svg>')}")`);

/** the Sheikh at the end of the river: 2 delighted, 1 puzzled, 0 speechless */
function sheikh(mood) {
  const brow = ['M34 47q8 5 15 2M71 49q7 3 15-2', 'M33 44q8-6 16-1M71 48q8-1 15 1', 'M33 43q8-7 16-2M71 41q8-5 16 2'][mood], eyes = mood === 2 ? '<path d="M35 54q7-7 14 0M71 54q7-7 14 0" stroke="#2b1a10" stroke-width="4" stroke-linecap="round"/>' : `<circle cx="42" cy="55" r="${mood ? 6 : 7.500}" fill="#fff"/><circle cx="78" cy="55" r="${mood ? 6 : 7.500}" fill="#fff"/><circle cx="${mood ? 44 : 42}" cy="57" r="3.200" fill="#2b1a10"/><circle cx="${mood ? 80 : 78}" cy="57" r="3.200" fill="#2b1a10"/>`, mouth = ['<ellipse cx="60" cy="87" rx="6" ry="8" fill="#5a1f16"/>', '<path d="M53 87q8-4 15 1" stroke="#5a1f16" stroke-width="4" stroke-linecap="round"/>', '<path d="M46 82q14 17 28 0Z" fill="#5a1f16"/><path d="M50 83.500h20l-3 3H53Z" fill="#fff"/>'][mood];
  return `<svg viewBox="0 0 120 124"><defs><pattern id="ysh" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="9" height="9" fill="#fffdf6"/><path d="M0 0h9M0 0v9" stroke="#0f3532" stroke-width="3"/></pattern></defs><path d="M14 122C2 92 6 20 60 18s58 74 46 104Z" fill="url(#ysh)" stroke="#0f3532" stroke-width="4"/><path d="M28 60c0-22 12-32 32-32s32 10 32 32-10 46-32 46S28 82 28 60Z" fill="#e9b283" stroke="#0f3532" stroke-width="3.500"/><path d="M19 38C24 18 40 9 60 9s36 9 41 29c-10-9-24-13-41-13s-31 4-41 13Z" fill="url(#ysh)" stroke="#0f3532" stroke-width="3.500"/><path d="M21 34c9-10 23-14 39-14s30 4 39 14M24 27c9-9 21-13 36-13s27 4 36 13" stroke="#171310" stroke-width="6" stroke-linecap="round"/><path d="${brow}" stroke="#2b1a10" stroke-width="5" stroke-linecap="round"/>${eyes}<path d="M60 56q-9 14 0 15 5 0 6-3" stroke="#a9693f" stroke-width="3.500" stroke-linecap="round"/><path d="M60 74c-7-5-19-4-28 5 11 4 21 4 28 0 7 4 17 4 28 0-9-9-21-10-28-5Z" fill="#2b1a10"/>${mouth}</svg>`;
}

export class UI {
  constructor(tell) {
    this.tell = tell; this.was = {}; document.addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b && !b.disabled) tell(b.dataset.go, b); }); $('#bPause').addEventListener('click', () => tell('pause'));
    const holds = (el, down, up) => { el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); try { el.setPointerCapture(e.pointerId); } catch { /* gone */ } el.classList.add('down'); down(); }); const end = () => { if (el.classList.contains('down')) { el.classList.remove('down'); up?.(); } }; el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('contextmenu', (e) => e.preventDefault()); };
    this.holds = holds; for (const b of document.querySelectorAll('#helps button')) holds(b, () => tell('help', { what: b.dataset.do, on: true }), () => tell('help', { what: b.dataset.do, on: false }));
    this.g = Object.fromEntries(['amount', 'heat', 'air'].map((k) => [k, { el: $(`.gauge.${k}`), bar: $(`.gauge.${k} i`) }])); this.hand = $('#hand'); this.line = $('#route i'); this.dot = $('#route b'); this.helps = Object.fromEntries([...document.querySelectorAll('#helps button')].map((b) => [b.dataset.do, b])); this.feast = $('#feast');
    document.querySelectorAll('.sheet').forEach((s) => s.addEventListener('scroll', () => {}, { passive: true }));
  }
  screen(name) { document.body.dataset.screen = name; $(`#${name}`)?.scrollTo?.(0, 0); }
  get at() { return document.body.dataset.screen; }
  load(k, text) { $('.load i').style.width = `${Math.round(4 + 96 * k)}%`; if (text) $('#bootSay').textContent = text; }
  muted(on) { for (const b of document.querySelectorAll('[data-go=mute] use')) b.setAttribute('href', on ? '#i-mute' : '#i-sound'); }
  toast(text, ms = 2300) { const t = $('#toast'); t.textContent = text; t.classList.add('show'); clearTimeout(this.toasting); this.toasting = setTimeout(() => t.classList.remove('show'), ms); }
  offline(on, text) { const o = $('#offline'); if (text) o.firstChild.textContent = text; o.classList.toggle('show', on); }

  // ---- while playing ------------------------------------------------------------------------------------------------
  /** seats: [{ animal, tint, name }], mine: the seats this phone plays */
  crew(seats, mine) {
    const box = $('#acts'); box.replaceChildren(); document.body.classList.toggle('one', mine.length === 1); this.acts = mine.map((i) => { const b = make('button', 'act'), f = make('i', 'face'); face(f, seats[i].animal, seats[i].tint); b.append(f, make('span', '', CAST[seats[i].animal].act)); this.holds(b, () => this.tell('act', { i })); box.append(b); return { i, b, w: -1, rule: ABILITY[seats[i].animal] }; });
    const l = $('#labels'); l.replaceChildren(); this.labels = seats.map((s, i) => { const e = make('span', '', s.label ?? ''); e.style.opacity = s.label ? 1 : 0; l.append(e); void i; return e; });
  }
  /** the way up the edge: stations are little flags, the leap is a gap; `n`: so many stations are behind us */
  route(chapter, n = 0) { const d = $('#route div'), at = (s, cls) => { const u = make('u', cls); u.style.bottom = `${(s / chapter.length) * 100}%`; d.append(u); return u; }; d.querySelectorAll('u').forEach((u) => u.remove()); this.stops = (chapter.saves ?? []).map((q) => at(q.s, 'save')); for (const b of (chapter.things ?? []).filter((q) => q.k === 'bridge')) at(b.s, 'jump'); this.long = chapter.length; this.was.way = -1; this.station(n); }
  station(n) { this.stops?.forEach((u, i) => u.classList.toggle('on', i < n)); }
  #bar(k, v, low) { const g = this.g[k], w = this.was; if (Math.abs((w[k] ?? -1) - v) > 0.004) { w[k] = v; g.bar.style.transform = `scaleX(${v.toFixed(3)})`; } if (w[k + 'low'] !== low) { w[k + 'low'] = low; g.el.classList.toggle('low', low); } }
  bump(k) { const e = this.g[k].el; e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); }
  hud(st, help = {}) {
    this.#bar('amount', clamp(st.amount), st.amount < 0.3); this.#bar('heat', clamp(st.heat), st.heat < 0.3); this.#bar('air', clamp(st.air), st.air < 0.5); const w = this.was, air = st.air < 0.985 || st.holes.length > 0; if (w.airOn !== air) this.g.air.el.classList.toggle('show', (w.airOn = air));
    const k = clamp(st.s / this.long); if (Math.abs((w.way ?? -1) - k) > 0.002) { w.way = k; this.line.style.transform = `scaleY(${k.toFixed(3)})`; this.dot.style.bottom = `${(k * 100).toFixed(1)}%`; }
    for (const a of this.acts) { const p = st.p[a.i]; if (!p) continue; const wait = p.on > 0 ? 0 : clamp(p.w / a.rule.wait), no = p.m === 1 || p.d; if (Math.abs(wait - a.w) > 0.012 || (wait === 0) !== (a.w === 0)) { a.w = wait; a.b.style.setProperty('--w', wait.toFixed(3)); } if (a.on !== p.on > 0) a.b.classList.toggle('on', (a.on = p.on > 0)); if (a.no !== no) a.b.classList.toggle('no', (a.no = no)); }
    for (const [n, b] of Object.entries(this.helps)) { const on = !!help[n]; if (w['h' + n] !== on) { w['h' + n] = on; b.classList.toggle('show', on); } }
    const f = st.feast; if (!!f !== !!w.feast) { this.feast.classList.toggle('show', !!f); if (f) this.hush(); } // the call to jump together stands alone
    w.feast = !!f; if (f) { const n = st.p.length, say = !f.near ? 'جهّزوا الطفرة... يم الجسر' : n < 2 ? 'هسه! دوس وطير!' : `هسه! كلكم دوسوا سوه ${num(f.got)}/${num(n)}`; if (w.near !== f.near) this.feast.classList.toggle('now', (w.near = f.near)); if (w.feastSay !== say) this.feast.firstChild.textContent = w.feastSay = say; this.feast.lastChild.firstChild.style.transform = `scaleX(${clamp(f.left / JUMP.time).toFixed(3)})`; }
  }
  tags(place, dim) { this.labels?.forEach((e, i) => { if (!e.textContent) return; const p = place(i); e.style.transform = `translate(${p.x.toFixed(1)}px,${(p.y - 58).toFixed(1)}px) translate(-50%,-100%)`; const o = dim ? 0 : 1; if (e.o !== o) e.style.opacity = e.o = o; }); }
  nudge(i, on) { this.acts?.find((a) => a.i === i)?.b.classList.toggle('ready', on); }
  /** the teaching hand: what 'hold' | 'slide' | 'tap' | null, and where */
  point(what, x = 0, y = 0) { const h = this.hand; if (this.was.hand !== what) { this.was.hand = what; h.classList.toggle('show', !!what); if (what) { h.dataset.do = what; h.lastElementChild.textContent = { hold: 'دوس وخلّي إصبعك', slide: 'اسحب يمنة ويسرة', tap: 'قدرتك' }[what]; } } if (what) h.style.transform = `translate(${x.toFixed(0)}px,${y.toFixed(0)}px) scale(var(--hand,1))`; }
  say(text, animal, tint) { const s = $('#say'), p = make('p', '', text); s.replaceChildren(...(animal ? [face(make('i', 'face'), animal, tint)] : []), p); s.classList.remove('show'); void s.offsetWidth; s.classList.add('show'); }
  card(small, big, text) { const c = $('#card'); c.children[0].textContent = small; c.children[1].textContent = big; c.children[2].textContent = text; c.classList.remove('show'); void c.offsetWidth; c.classList.add('show'); }
  hush() { $('#say').classList.remove('show'); $('#card').classList.remove('show'); }
  /** a red ring for the own bottom, a white blink when the whole raft goes */
  flash(kind = '') { const f = $('#flash'); f.className = ''; void f.offsetWidth; f.className = `show ${kind}`; }
  /** the own bottom is about to go off, or something is behind the raft: the edge of the glass glows */
  warn(k) { if (Math.abs((this.was.warn ?? 0) - k) < 0.03 && (k > 0 || !this.was.warn)) return; this.was.warn = k; $('#warn').style.opacity = (k * 0.85).toFixed(2); }
  /** from the place of the wreck to the checkpoint: a blink */
  cut() { const c = $('#cut'); c.classList.remove('show'); void c.offsetWidth; c.classList.add('show'); }
  confetti(n = 46) { for (let i = 0; i < n; i++) { const b = make('i', 'bit'); b.style.cssText = `left:${Math.random() * 100}%;background:${['#ffc62e', '#f4452f', '#5fd0c4', '#fffdf6', '#8f7bea'][i % 5]};--d:${1.7 + Math.random() * 1.6}s;--x:${(Math.random() - 0.5) * 160}px;--r:${Math.random() * 1400 - 700}deg;animation-delay:${Math.random() * 0.7}s`; b.addEventListener('animationend', () => b.remove()); document.body.append(b); } }

  // ---- sheets -------------------------------------------------------------------------------------------------------
  chapters(box, save, pick, { chosen = null, mini = false } = {}) {
    box.replaceChildren(...CHAPTERS.map((c) => { const done = save.done[c.id], shut = c.id > 1 && !save.done[c.id - 1] && !save.open?.[c.id], b = make('button', `chapter${shut ? ' shut' : ''}${chosen === c.id ? ' on' : ''}`), pic = make('div', 'pic'), t = make('div'); pic.style.backgroundImage = `url(${HERE}img/ch${c.id}.webp)`; t.append(make('small', '', `الفصل ${num(c.id)}`), make('b', '', CHAPTER_TEXT[c.id].name)); const st = make('div', 'st'); for (let i = 0; i < 3; i++) st.append(icon('star', i < (done?.stars ?? 0) ? 'on' : '')); t.append(st); b.append(pic, t); b.addEventListener('click', () => pick(c.id, shut)); void mini; return b; }));
  }
  cast(me, open, pick) {
    const box = $('#pick .cast'); box.replaceChildren(...NAMES.map((n) => { const shut = !open(n), b = make('button', `${shut ? 'shut' : ''}${me.animal === n ? ' on' : ''}`); b.append(face(make('i', 'face'), n, shut ? 0 : me.tint)); if (shut) b.append(icon('lock')); b.addEventListener('click', () => pick({ animal: n }, shut)); return b; }));
    $('#pick .dyes').replaceChildren(...DYE.map((c, i) => { const b = make('button', me.tint === i ? 'on' : ''); b.style.background = c; b.ariaLabel = COLOURS[i]; b.addEventListener('click', () => pick({ tint: i })); return b; })); this.who(me.animal);
  }
  who(n, shut) { const c = CAST[n]; $('.who b').textContent = `${c.name} «${c.nick}»`; $('.who .good').textContent = shut ? `ينفتح بعد ما تكملون الفصل ${num(c.after)}` : c.good; $('.who .bad').textContent = shut ? '' : c.bad; }
  faces(me) { for (const f of document.querySelectorAll('.face-btn .face')) face(f, me.animal, me.tint); }
  lost(why, skip, station = 0) { $('#lost [data-go=retry]').lastChild.textContent = station ? 'كمّل من الچك بوينت' : 'مرة ثانية'; const t = LOST[why] ?? LOST.empty; $('#lost h1').textContent = t.t; $('#lost p').textContent = t.s; $('.skip').classList.toggle('show', skip); }
  end(result, seats, { unlock = null, last = false, chapter }) {
    const v = verdict(result.amount, result.heat), box = $('#end'), nicks = [...new Set(result.crew.map((p) => CAST[p.animal].nick))].slice(0, 4); $('.sheikh', box).innerHTML = sheikh(v.good); $('h2', box).textContent = v.t; $('.sub', box).textContent = v.good === 2 ? `«ها خوتي ها... جابوها حارّة ${nicks.join(' و')}!»` : v.s; $('.rings', box).textContent = rings(result.wrecks ?? 0);
    const got = [result.amount >= 0.75, result.heat >= 0.55, result.beans / result.all >= 0.85]; [...box.querySelectorAll('.stars i')].forEach((s, i) => { s.classList.remove('on'); clearTimeout(s.wait); if (got[i]) s.wait = setTimeout(() => { s.classList.add('on'); this.tell('star', i); }, 500 + 330 * i); });
    $('.shame', box).replaceChildren(...shame(result.crew).map((r, k) => { const li = make('li'), t = make('div'), p = result.crew[r.i]; t.append(make('b', '', p.name ? `${r.t}: ${p.name}` : r.t), make('span', '', r.s)); li.append(face(make('i', 'face'), p.animal, p.tint), t); li.style.animationDelay = `${1.4 + k * 0.16}s`; return li; }));
    const u = $('.unlock', box); u.classList.toggle('show', !!unlock); if (unlock) { const t = make('div'); t.append(make('b', '', `${unlock === 'cat' ? 'انفتحت' : 'انفتح'} ${CAST[unlock].name} «${CAST[unlock].nick}»!`), make('span', '', CAST[unlock].good)); u.replaceChildren(face(make('i', 'face'), unlock, 0), t); } $('[data-go=next]', box).textContent = last ? 'يتبع...' : 'الفصل الجاي'; void seats; void chapter;
  }
}
