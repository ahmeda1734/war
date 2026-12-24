// Everything on the page that is not the picture. It shows what it is told and answers what was pressed.
import { OFFLINE, store } from './offline.ts';
import type { ItemId, Kind } from '../sim/rules.ts';
import { ITEM_IDS } from '../sim/rules.ts';
import type { Lobby } from '../shared/protocol.ts';
import { esc, type Hud } from './board.ts';
import { HOW, ITEM, KIND, num } from './text.ts';

const root = document.getElementById('ui')!;
const el = (id: string, html = '', cls = '', tag = 'div') => { const e = document.createElement(tag); e.id = id; e.innerHTML = html; if (cls) e.className = cls; root.append(e); return e; };
const on = (e: Element | null, f: () => void) => e?.addEventListener('click', (x) => { x.stopPropagation(); f(); });
const $ = <T extends Element = HTMLElement>(q: string, from: ParentNode = root) => from.querySelector<T>(q);
export interface TitleDo { create(name: string): Promise<string | null>; join(name: string, code: string): Promise<string | null>; solo(name: string, foes: number): void }
export interface Sets { volume: number; /** 0 is off */ music: number; /** how loud it was before it was turned off */ tune: number; shake: boolean; labels: boolean; quality: 'auto' | 'high' | 'low' }

/** Two notes, and the line through them when it is off. */
const NOTES = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.600 5.200 20.400 3v12.300a3.300 2.600 0 1 1-2.300-2.500V7.600l-7.200 1.350v8.750a3.300 2.600 0 1 1-2.300-2.500z" fill="currentColor"/><path class="x" d="M3.500 3.500l17 17"/></svg>';
export class Ui implements Hud {
  private readonly turnBox = el('turn', '<b></b><i><u></u></i><span></span>', 'hide'); private readonly sayBox = el('say'); private readonly bannerBox = el('banner'); private readonly revealBox = el('reveal'); private readonly acts = el('acts', '', 'hide'); private readonly more = el('more', '؟', 'dark', 'button'); private readonly tune = el('song', NOTES, 'dark', 'button'); private readonly tiedBox = el('tied', 'إيدك مربوطة: يروح عليك الدور الجاي', 'hide'); private readonly bagBox = el('bag'); private readonly line = el('line', '', 'hide');
  private sayT = 0; private banT = 0; private slip: HTMLElement | null = null; private screen: HTMLElement | null = null; readonly aims: { seat: number; e: HTMLElement; /** for which size of the page it was put in its place */ put?: string }[] = []; labels: HTMLElement[] = []; private until = 0; private full = 1; private drops: (() => void)[] = [];
  constructor(readonly sets: Sets, private readonly saveSets: () => void) { on(el('tilt', `<b>دير التلفون بالعرض</b><span>الميز ما يوسعه بالطول</span><small>${'requestFullscreen' in document.documentElement ? 'لو المس الشاشة وتدور وحدها' : 'ما دارت؟ طفّي قفل الدوران من التلفون'}</small>`), () => this.onTilt?.()); on(this.more, () => this.menu()); this.more.classList.add('hide'); on(this.tune, () => this.song(sets.music <= 0)); this.note(); setInterval(() => this.clock(), 200); }

  /** Somebody touched the page that asks him to turn the phone. */
  onTilt: (() => void) | null = null;
  /** The music on or off with one touch, from every page. It comes back as loud as it was. */
  private song(yes: boolean) { const s = this.sets; if (!yes && s.music > 0) s.tune = s.music; s.music = yes ? s.tune || 0.8 : 0; this.saveSets(); this.note(); }
  private note() { const off = this.sets.music <= 0; this.tune.classList.toggle('mute', off); this.tune.setAttribute('aria-pressed', String(!off)); this.tune.setAttribute('aria-label', off ? 'شغّل الموسيقى' : 'طفّي الموسيقى'); }

  // ---- what the table tells -----------------------------------------------------------------------
  say(html: string, sec = 2.4) { this.sayBox.innerHTML = html; this.sayBox.classList.add('on'); clearTimeout(this.sayT); this.sayT = window.setTimeout(() => this.sayBox.classList.remove('on'), sec * 1000); }
  banner(a: string, b: string, sec: number) { this.bannerBox.innerHTML = `<b>${a}</b><span>${b}</span>`; this.bannerBox.classList.add('on'); clearTimeout(this.banT); this.banT = window.setTimeout(() => this.bannerBox.classList.remove('on'), sec * 1000); }
  reveal(kind: Kind | null, text: string) { this.revealBox.className = kind ? `on ${kind}` : ''; if (text) this.revealBox.textContent = text; }
  tied(v: boolean) { this.tiedBox.classList.toggle('hide', !v); }
  hush(v: boolean) { root.classList.toggle('hush', v); }

  // ---- during the match ---------------------------------------------------------------------------
  game(v: boolean) { for (const e of [this.turnBox, this.more]) e.classList.toggle('hide', !v); if (!v) { this.idle(); this.tied(false); this.hush(false); this.reveal(null, ''); this.sayBox.classList.remove('on'); this.bannerBox.classList.remove('on'); } }
  whose(title: string, hint: string, me: boolean, left: number, full: number) { this.turnBox.className = me ? 'me' : ''; $('b', this.turnBox)!.innerHTML = title; $('span', this.turnBox)!.innerHTML = hint; this.until = performance.now() + left; this.full = Math.max(1, full); this.clock(); }
  private clock() { const k = Math.max(0, Math.min(1, (this.until - performance.now()) / this.full)); for (const u of root.querySelectorAll<HTMLElement>('#turn u, .slip .t u')) u.style.width = `${k * 100}%`; $('i', this.turnBox)?.classList.toggle('late', k < 0.25); }
  /** Something is being shown: whose turn it is stays, what he can do and how long he has goes away with it. */
  still() { this.turnBox.classList.add('still'); }
  /** Nothing to press. */
  idle() { this.still(); this.acts.classList.add('hide'); this.unslip(); this.unaim(); for (const l of this.labels) l.classList.remove('on'); }
  buttons(list: { t: string; sub?: string; cls?: string; f: () => void }[]) { this.acts.innerHTML = ''; this.acts.classList.toggle('hide', !list.length); for (const b of list) { const e = document.createElement('button'); e.className = b.cls ?? ''; e.innerHTML = b.t + (b.sub ? `<small>${b.sub}</small>` : ''); on(e, b.f); this.acts.append(e); } }
  aim(list: { seat: number; t: string; sub?: string; cls?: string; f: () => void }[]) { this.unaim(); root.classList.add('aiming'); for (const b of list) { const e = document.createElement('button'); e.className = `aim ${b.cls ?? ''}`; e.innerHTML = b.t + (b.sub ? `<small>${b.sub}</small>` : ''); on(e, b.f); root.append(e); this.aims.push({ seat: b.seat, e }); } }
  /** Up to here the two buttons in the corner reach: nothing else to press may lie under them. */
  corner() { const r = this.tune.getBoundingClientRect(); return { x: r.right + 6, y: r.bottom + 6 }; }
  unaim() { root.classList.remove('aiming'); for (const a of this.aims.splice(0)) a.e.remove(); }
  /** Everything you have, by name. Touching a name is touching the thing. */
  bag(ids: { id: ItemId; ok: boolean }[], mine: boolean, pick: (id: ItemId) => void) {
    const key = this.sets.labels ? ids.map((t) => `${t.id}${t.ok ? 1 : 0}`).join() : ''; this.bagBox.classList.toggle('mine', mine); if (key === this.bagKey) return; this.bagKey = key; this.bagBox.innerHTML = ''; if (!key) return;
    for (const id of new Set(ids.map((t) => t.id))) { const same = ids.filter((t) => t.id === id), e = document.createElement('div'); e.className = same[0]!.ok ? '' : 'no'; e.innerHTML = `<b>${ITEM[id].name}</b>${same.length > 1 ? `<i>×${num(same.length)}</i>` : ''}`; on(e, () => pick(id)); this.bagBox.append(e); }
  }
  private bagKey = '';
  /** One name under each thing in front of you, in the order of `ids`. */
  tags(ids: { id: ItemId; ok: boolean }[]) { while (this.labels.length < ids.length) { const e = document.createElement('div'); e.className = 'lab'; root.prepend(e); this.labels.push(e); } this.labels.forEach((e, i) => { const t = ids[i]; e.classList.toggle('on', !!t && this.sets.labels); if (t) { e.classList.toggle('no', !t.ok); const h = `<b>${ITEM[t.id].name}</b>`; if (e.innerHTML !== h) e.innerHTML = h; } }); }

  // ---- slips of paper -----------------------------------------------------------------------------
  private paper(html: string, buttons: { t: string; cls?: string; f: () => void }[], cancel: (() => void) | null): HTMLElement {
    this.unslip(); const e = document.createElement('div'); e.className = 'slip'; e.innerHTML = `${html}<div class="row"></div>`; const row = $('.row', e)!; for (const b of buttons) { const x = document.createElement('button'); x.className = b.cls ?? ''; x.innerHTML = b.t; on(x, () => { this.unslip(); b.f(); }); row.append(x); } if (cancel) { const x = document.createElement('button'); x.className = 'plain'; x.textContent = 'رجوع'; on(x, () => { this.unslip(); cancel(); }); row.append(x); } on(e, () => {}); root.append(e); this.slip = e; this.acts.classList.add('hide'); this.sayBox.classList.remove('on'); this.clock(); return e;
  }
  unslip() { this.slip?.remove(); this.slip = null; }
  get asking() { return !!this.slip; }
  card(id: ItemId, note: string, buttons: { t: string; cls?: string; f: () => void }[], back: () => void) { const t = ITEM[id]; this.paper(`<h3>${t.name}</h3><p>${t.does}</p><p class="tip">${note || t.tip}</p>`, buttons, back); }
  swear(kind: Kind, f: (k: Kind) => void, back: () => void) { this.paper(`<h3>احلف گدامهم</h3><p>إنت تعرف الجاية <i class="${kind}">${KIND[kind]}</i>. تگدر تگول الصدگ لو تچذب.</p><p class="tip">چذبت وصدّگوك؟ تبوگ أداة. كشفوك؟ تنطفي شمعتك. واللي يكذّبك وإنت صادگ، تنطفي شمعته.</p>`, (['live', 'blank'] as const).map((k) => ({ t: `والله <i>${KIND[k]}</i>`, cls: k === 'live' ? 'red' : 'teal', f: () => f(k) })), back); }
  oath(name: string, says: Kind, answer: (call: boolean) => void) { this.paper(`<h3>${name} يحلف: الجاية <i class="${says}">${KIND[says]}</i></h3><p>تصدّگه؟ إذا چان چذّاب وصدّگته، يبوگ أداة. إذا كذّبته وهو صادگ، تنطفي شمعتك إنت.</p><div class="t"><u></u></div>`, [{ t: 'چذّاب!', cls: 'red', f: () => answer(true) }, { t: 'أصدّگه', f: () => answer(false) }], null); }

  // ---- screens ------------------------------------------------------------------------------------
  private show(id: string, html: string): HTMLElement { this.close(); const e = el(id, html, 'screen'); this.screen = e; return e; }
  close() { this.screen?.remove(); this.screen = null; for (const f of this.drops.splice(0)) f(); }
  loaded() { const l = document.getElementById('load'); l?.classList.add('gone'); setTimeout(() => l?.remove(), 900); }
  /** How many of the files are there, 0 to 1. It never goes back, although new ones are still being asked for. */
  progress(k: number) { const u = $('#load u'); if (!u || k <= this.far) return; this.far = k; u.style.transform = `scaleX(${0.04 + k * 0.56})`; }
  private far = 0;
  /** Now only the shaders are missing. Nobody can count them, and the page stands still meanwhile; the line creeps on by itself. */
  nearly() { this.far = 1; const u = $('#load u'); if (!u) return; u.style.transition = 'transform 10s cubic-bezier(.12, .55, .35, 1)'; u.style.transform = 'scaleX(.97)'; }

  title(name: string, code: string, d: TitleDo) {
    const e = this.show('title', `<h1>شوتكن روليت</h1><p>گهوة مهجورة، شوتكن واحد، والكل يحلف. آخر واحد تبقى شمعته شاعلة يفوز.</p><div class="name"><input class="who" maxlength="14" placeholder="اكتب اسمك" autocomplete="off" spellcheck="false" enterkeyhint="done"></div>
      ${code ? '<div class="row"><button class="red join">ادخل على الميز</button><button class="dark make">سوّي ميز غيره</button></div>' : OFFLINE ? '<div class="row"><button class="red solo">العب ضد الكمبيوتر</button></div>' : '<div class="row"><button class="red make">سوّي ميز لأصدقائك</button><button class="dark solo">العب ضد الكمبيوتر</button></div><div class="row"><input class="code" maxlength="4" placeholder="CODE" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go"><button class="dark join">ادخل بالكود</button></div>'}
      <div class="row foes hide"><span>كم واحد گدامك؟</span><button class="red" data-n="1">١</button><button class="red" data-n="2">٢</button><button class="red" data-n="3">٣</button></div><div class="err" role="status"></div><button class="plain how">شلون تنلعب؟</button>`);
    const who = $<HTMLInputElement>('.who', e)!, err = $('.err', e)!, c = $<HTMLInputElement>('.code', e); who.value = name; if (c) c.value = ''; let busy = false;
    const need = () => { const n = who.value.trim(); if (!n) { err.textContent = 'اكتب اسمك أول، راح ينكتب گدامك عالميز.'; who.focus(); return null; } store.set('kh-name', n); return n; };
    const go = async (f: (n: string) => Promise<string | null>) => { const n = need(); if (!n || busy) return; busy = true; err.textContent = 'لحظة…'; const w = await f(n); busy = false; if (w && e.isConnected) err.textContent = w; };
    on($('.make', e), () => void go((n) => d.create(n))); on($('.join', e), () => { const k = (c ? c.value : code).trim(); if (k.length !== 4) { err.textContent = 'الكود أربع حروف.'; c?.focus(); return; } void go((n) => d.join(n, k)); }); on($('.solo', e), () => { if (need()) $('.foes', e)!.classList.toggle('hide'); }); for (const b of e.querySelectorAll<HTMLElement>('[data-n]')) on(b, () => { const n = need(); if (n) d.solo(n, Number(b.dataset.n)); }); on($('.how', e), () => this.help(() => this.title(who.value, code, d)));
    c?.addEventListener('keydown', (k) => { if (k.key === 'Enter') $('.join', e)!.click(); });
  }
  lobby(l: Lobby, link: string, d: { look(): void; bot(): void; kick(i: number): void; start(): void; leave(): void }) {
    const boss = l.you === l.host; const seats = Array.from({ length: 4 }, (_, i) => { const s = l.seats[i]; return s ? `<div class="seat ${s.on ? '' : 'gone'}"><b>${esc(s.name)}</b><span>${i === l.you ? 'إنت' : s.bot ? 'كمبيوتر' : !s.on ? 'انقطع' : i === l.host ? 'صاحب الميز' : 'گاعد'}</span>${i === l.you ? '<button class="dark look">غيّر وجهك</button>' : boss ? `<button class="dark kick" data-i="${i}">گوّمه</button>` : ''}</div>` : `<div class="seat empty"><b>كرسي فارغ</b>${boss && i === l.seats.length ? '<button class="dark bot">حط كمبيوتر</button>' : ''}</div>`; }).join('');
    const e = this.show('lobby', `<h2>الميز</h2><div class="code">الكود <b>${l.code}</b></div><div class="seats">${seats}</div><div class="row"><button class="red share">دز الرابط لأصدقائك</button>${boss ? `<button class="${l.seats.length > 1 ? '' : 'off'} start">ابدي</button>` : '<span>ننتظر صاحب الميز يبدي…</span>'}</div><div class="err" role="status"></div><button class="plain leave">اطلع</button>`); const err = $('.err', e)!;
    on($('.look', e), d.look); on($('.bot', e), d.bot); on($('.leave', e), d.leave); for (const b of e.querySelectorAll<HTMLElement>('.kick')) on(b, () => d.kick(Number(b.dataset.i))); on($('.start', e), () => { if (l.seats.length > 1) d.start(); else err.textContent = 'لازم واحد ثاني يگعد وياك. دز الرابط، لو حط كمبيوتر.'; });
    on($('.share', e), () => { const copy = () => navigator.clipboard?.writeText(link).then(() => { err.textContent = 'انسخ الرابط. دزه لأصدقائك.'; }, () => { err.textContent = link; }); if (navigator.share && matchMedia('(pointer: coarse)').matches) navigator.share({ title: 'شوتكن روليت', text: 'تعال اگعد ويانا عالميز', url: link }).catch((x: Error) => { if (x.name !== 'AbortError') void copy(); }); else void copy(); });
  }
  end(title: string, sub: string, again: { t: string; f: () => void } | null, leave: () => void) { this.game(false); const e = this.show('end', `<h2>${title}</h2><p>${sub}</p><div class="row">${again ? `<button class="red again">${again.t}</button>` : ''}<button class="dark leave">اطلع</button></div>`); if (again) on($('.again', e), again.f); on($('.leave', e), leave); }
  help(back: () => void) { const e = this.over('help', `<div class="top"><h2>شلون تنلعب</h2><button class="dark back">رجوع</button></div><div class="cards">${HOW.map((c) => `<div class="c"><b>${c.t}</b><p>${c.d}</p></div>`).join('')}</div><h3>الأدوات</h3><div class="cards">${ITEM_IDS.map((i) => `<div class="c"><b>${ITEM[i].name}</b><p>${ITEM[i].does}</p><p class="tip">${ITEM[i].tip}</p></div>`).join('')}</div>`); on($('.back', e), () => { e.remove(); back(); }); }
  private over(id: string, html: string) { document.getElementById(id)?.remove(); return el(id, html, 'screen'); }
  /** What the corner button opens: the rules, and a few switches. */
  onLeave: (() => void) | null = null;
  private menu() {
    const s = this.sets; const yes = (v: boolean) => (v ? 'إي' : 'لا'); const song = () => (s.music > 0 ? 'شغّالة' : 'مطفية'); const q = { auto: 'تلقائي', high: 'عالية', low: 'أخف' }; const e = this.over('sets', `<div class="top"><h2>وگفة</h2><button class="dark back">رجوع للميز</button></div><div class="opt"><b>الصوت</b><input type="range" min="0" max="1" step="0.05" value="${s.volume}" aria-label="الصوت" class="vol"></div><div class="opt"><b>الموسيقى</b><span class="two"><input type="range" min="0" max="1" step="0.05" value="${s.music}" aria-label="الموسيقى" class="mus"><button class="dark song">${song()}</button></span></div><div class="opt"><b>هزّة الكامرة</b><button class="dark shake">${yes(s.shake)}</button></div><div class="opt"><b>أسماء الأدوات</b><button class="dark labels">${yes(s.labels)}</button></div><div class="opt"><b>جودة الصورة</b><button class="dark quality">${q[s.quality]}</button></div><div class="row"><button class="how">شلون تنلعب؟</button><button class="red leave">اطلع من اللعبة</button></div>`);
    const save = () => this.saveSets(); on($('.back', e), () => e.remove()); $<HTMLInputElement>('.vol', e)!.addEventListener('input', (x) => { s.volume = Number((x.target as HTMLInputElement).value); save(); }); const mus = $<HTMLInputElement>('.mus', e)!, son = $('.song', e)!; mus.addEventListener('input', () => { s.music = Number(mus.value); if (s.music > 0) s.tune = s.music; son.textContent = song(); save(); this.note(); }); on(son, () => { this.song(s.music <= 0); mus.value = String(s.music); son.textContent = song(); }); const flip = (c: string, f: () => string) => { const b = $(c, e)!; on(b, () => { b.textContent = f(); save(); }); }; flip('.shake', () => yes(s.shake = !s.shake)); flip('.labels', () => yes(s.labels = !s.labels)); flip('.quality', () => q[s.quality = s.quality === 'auto' ? 'high' : s.quality === 'high' ? 'low' : 'auto']); on($('.how', e), () => this.help(() => {})); on($('.leave', e), () => { e.remove(); this.onLeave?.(); });
  }
  lost(v: boolean, why = 'انقطع الخط… دنرجّعك لكرسيك') { this.line.innerHTML = why; this.line.classList.toggle('hide', !v); }
}
