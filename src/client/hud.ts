// The interface during a battle.
import { AGE_UP, BUILDINGS, BUILD_MENU, DECREES, MARKET, TECHS, TRAINS, trainsOf, UNITS, BEACON, type BuildingType, type Cost, type Res, type TechId, type UnitType } from '../sim/data.ts';
import { T_BRIDGE, T_DIRT, T_LUSH, T_ROAD, T_SAND, T_WATER } from '../sim/map.ts';
import { S, type Building, type Player, type SimEvent, type Unit } from '../sim/sim.ts';
import { COLORS } from '../shared/protocol.ts';
import { icon } from './assets.ts';
import { tx, ty, wx, wy } from './iso.ts';
import type { Match } from './match.ts';
import type { Play } from './play.ts';
import { AGE_NAME, BUILD_TX, DECREE_TX, RES_NAME, TECH_TX, UNIT_TX } from './text.ts';
import { profile, keep } from './store.ts';
import { add, clock, h, img, isTouch, setText, noteButton } from './ui.ts';
import type { World } from './world.ts';

const RI = ['i/food', 'i/wood', 'i/gold', 'i/stone'], KEYS = ['Q', 'W', 'E', 'R', 'T', 'A', 'S', 'D', 'F', 'G', 'Z', 'X', 'C', 'V', 'B'];
const TI: Record<TechId, string> = { axe: 'i/axe', pick: 'i/pick', plow: 'i/plow', cart: 'i/cart', blade1: 'i/sword', blade2: 'i/swords', arrow1: 'i/arrow', arrow2: 'i/arrows', mail1: 'i/armor', mail2: 'i/helm', mason: 'i/wall', levy: 'i/drum' };
const DI = { granary: 'i/food', lumber: 'i/axe', vein: 'i/gold', quarry: 'i/stone', families: 'i/family', masons: 'i/hammer', tribute: 'i/chest', harvest: 'i/plow', oath: 'i/shield', fletch: 'i/bow', saddle: 'i/horse', shield: 'i/shields', drums: 'i/drum', medics: 'i/heart', plunder: 'i/chest', engineers: 'i/wheel', eagle: 'i/eye', fortress: 'i/tower', warBanner: 'i/flag', steel: 'i/swords', storm: 'i/boot', golden: 'i/crown' } as const;
interface Btn { id: string; ic: string; name: string; tip: string; cost?: Cost; gain?: number; lock?: string; on?: boolean; n?: string | number; go: (keep: boolean) => void; can?: () => boolean; warn?: boolean }

export class Hud {
  root: HTMLElement;
  onMenu: () => void = () => {};
  onChat: (s: string) => void = () => {};
  private res: { n: HTMLElement; w: HTMLElement; box: HTMLElement }[] = [];
  private pop!: HTMLElement; private age!: HTMLElement; private ageBar!: HTMLElement; private time!: HTMLElement; private hold!: HTMLElement;
  private info!: HTMLElement; private grid!: HTMLElement; private dock!: HTMLElement; private place!: HTMLElement;
  private idle!: HTMLElement; private army!: HTMLElement; private fight!: HTMLElement; private decree!: HTMLElement; private toastEl!: HTMLElement; private feed!: HTMLElement; private tip!: HTMLElement; private quest!: HTMLElement; private big!: HTMLElement; private net!: HTMLElement;
  private map!: HTMLCanvasElement; private base: HTMLCanvasElement | null = null; private small = document.createElement('canvas');
  private sig = ''; private infoSig = ''; private btns: { b: Btn; el: HTMLElement }[] = [];
  private tick = 0; private mapAt = 0; private toastT = 0; private alerts: { x: number; y: number; t: number }[] = []; private buildOpen = false; private armyAt = 0; private idleN = 0; private questI = -1; private dead = false; private tab = 0;

  constructor(private m: Match, private play: Play, private w: World, private spectator: boolean) {
    this.root = h('div', '', { id: 'hud' }); this.make(); this.paintBase();
    play.toast = (s, k) => this.toast(s, k);
    this.questI = profile.tips >= QUESTS.length ? -1 : 0;
  }
  destroy() { this.dead = true; clearTimeout(this.toastT); this.root.remove(); }
  get sim() { return this.m.sim; }
  get me(): Player { return this.sim.players[Math.max(0, this.m.me)]!; }
  get play1() { return this.play; }
  private col() { return this.me.color; }

  private make() {
    const c = this.col(), r = this.root;
    const chips = RI.map((ic, i) => { const n = h('b', '', null, 0), w = h('i', '', null, 0), box = h('button', 'chip', { title: `${RES_NAME[i]}: اضغط حتى تدز عامل`, onclick: () => { if (!this.spectator) this.play.assign(i); } }, img(icon(ic)), n, w); this.res.push({ n, w, box }); return box; });
    this.pop = h('b'); this.time = h('span', 'clock'); this.age = h('b'); this.ageBar = h('u');
    this.hold = h('div', 'hold hide'); this.net = h('div', 'net hide');
    const ageBtn = h('button', 'chip age', { onclick: () => this.gotoAge() }, img(icon('i/crown')), this.age, this.ageBar);
    r.append(h('div', 'top wood', null, h('div', 'chips', null, chips), h('div', 'chips two', null, h('button', 'chip pop', { onclick: () => { if (!this.spectator) this.startBuild('house'); } }, img(icon('i/pop')), this.pop), ageBtn, h('span', 'chip plain', null, this.time), noteButton('chip', this.play.sfx), h('button', 'chip menu', { 'aria-label': 'القائمة', onclick: () => this.onMenu() }, h('span', 'bars')))));
    this.feed = h('div', 'feed'); this.quest = h('button', 'quest parch hide', { onclick: () => this.quest.classList.toggle('mini') });
    r.append(h('div', 'under', null, this.hold, this.net, this.quest, this.feed));
    // map
    this.map = h('canvas', '', { width: 380, height: 248 }); const mini = h('div', 'mini wood', null, this.map); r.append(mini);
    const go = (e: PointerEvent) => { const b = this.map.getBoundingClientRect(), n = this.sim.n, k = b.width / (2 * n), X = (e.clientX - b.left - b.width / 2) / k, Y = (e.clientY - b.top) / (b.height / (2 * n)); const x = (X + Y) / 2, y = (Y - X) / 2; if (x < 0 || y < 0 || x > n || y > n) return; if (e.button === 2 || (e.type === 'pointerdown' && this.play.mode)) { if (this.play.mode === 'ping') { this.play.ping(x, y); this.play.mode = ''; } else this.play.order(x, y, e.shiftKey, this.play.aggressive); } else this.w.look(x, y, true); };
    this.map.addEventListener('pointerdown', (e) => { this.map.setPointerCapture(e.pointerId); go(e); }); this.map.addEventListener('pointermove', (e) => { if (e.buttons & 1) go(e); }); this.map.addEventListener('contextmenu', (e) => e.preventDefault());
    // quick buttons
    const q = (ic: string, title: string, f: () => void, k = '') => { const n = h('b'); const b = h('button', `quick wood ${k}`, { title, onclick: f }, img(icon(ic, c)), n); return [b, n] as const; };
    const [i1, i1n] = q('u/worker', 'عامل بلا شغل', () => this.nextIdle()), [a1, a1n] = q('i/swords', 'كل الجيش', () => this.pickArmy()), [f1] = q('i/shield', 'طريقة المشي', () => { this.play.aggressive = !this.play.aggressive; this.play.sfx.play('tap'); this.toast(this.play.aggressive ? 'الجنود يقاتلون بالطريق' : 'الجنود يمشون بدون قتال'); this.drawFight(); }, 'stance');
    this.idle = i1; this.army = a1; this.fight = f1; this.idle.append(); this.idle.dataset.n = ''; this.army.dataset.n = '';
    const [d1] = q('i/scroll', 'اختار مرسوم', () => this.openDecree(), 'gold hide'); this.decree = d1;
    const allies = this.sim.players.some((p) => p !== this.me && p.team === this.me.team);
    const [p1] = q('i/flag', 'أشّر لفريقك على مكان', () => { this.play.mode = 'ping'; this.toast('اضغط على المكان'); }, allies && this.m.online ? '' : 'hide'), [c1] = q('i/horn', 'رسالة', () => this.openChat(), this.m.online ? '' : 'hide');
    if (!this.spectator) r.append(h('div', 'quicks', null, d1, i1, a1, f1, p1, c1)); void i1n; void a1n; this.drawFight();
    // dock
    this.info = h('div', 'info parch'); this.grid = h('div', 'grid'); this.place = h('div', 'placing hide');
    this.dock = h('div', 'dock wood', null, this.info, this.grid, this.place); r.append(this.dock);
    new ResizeObserver(() => this.root.style.setProperty('--dh', `${this.dock.offsetHeight}px`)).observe(this.dock);
    this.toastEl = h('div', 'toast hide'); this.tip = h('div', 'tip parch hide'); this.big = h('div', 'bigmsg hide'); r.append(this.toastEl, this.tip, this.big);
    if (this.spectator) this.dock.classList.add('hide');
  }
  private drawFight() { this.fight.classList.toggle('on', this.play.aggressive); (this.fight.firstChild as HTMLImageElement).src = icon(this.play.aggressive ? 'i/sword' : 'i/boot', this.col()); }

  toast(s: string, k = '') { this.toastEl.className = `toast ${k}`; setText(this.toastEl, s); clearTimeout(this.toastT); this.toastT = window.setTimeout(() => this.toastEl.classList.add('hide'), 2200); }
  banner(a: string, b = '', ic = '') { const e = this.big; e.className = 'bigmsg'; e.replaceChildren(...(ic ? [img(ic)] : []), h('b', '', null, a), h('span', '', null, b)); void e.offsetWidth; e.classList.add('show'); window.setTimeout(() => e.classList.add('hide'), 3600); }
  say(who: number, s: string) { const p = this.sim.players[who]; this.line(h('span', '', null, h('b', '', { style: { color: COLORS[p?.color ?? 0]! } }, `${p?.name ?? ''}: `), s)); }
  private line(e: Node, x = -1, y = -1) { const l = h('button', 'line', { onclick: () => { if (x >= 0) this.w.look(x, y); } }, e); this.feed.prepend(l); while (this.feed.children.length > 4) this.feed.lastChild!.remove(); window.setTimeout(() => l.remove(), 7000); }
  link(s: string) { this.net.classList.toggle('hide', !s); setText(this.net, s); }

  // ------------------------------------------------------------------ actions
  private gotoAge() { const b = this.sim.buildings.find((q) => q.o === this.m.me && q.t === 'hall' && q.done); if (b) { this.play.set([b.id]); this.w.look(b.x + 2, b.y + 2); } }
  nextIdle() { const l = this.play.idleWorkers(); if (!l.length) { this.toast('كل العمال يشتغلون'); return; } const u = l[this.idleN++ % l.length]!; this.play.set([u.id]); this.w.look(u.x, u.y); this.play.sfx.play('pick'); }
  pickArmy() { const a = this.play.army(); if (!a.length) { this.toast('بعد ما عندك جيش'); return; } const now = performance.now(); if (now - this.armyAt < 450) { let x = 0, y = 0; for (const u of a) { x += u.x; y += u.y; } this.w.look(x / a.length, y / a.length); } this.armyAt = now; this.play.set(a.map((u) => u.id)); this.play.sfx.play('march'); }
  startBuild(b: BuildingType) { const p = this.me, d = BUILDINGS[b]; if (d.age > p.age) { this.toast(`يحتاج ${AGE_NAME[d.age]}`); return; } if (!this.sim.can(p, this.sim.bCost(p, b))) { this.toast('الموارد ما تكفي'); this.play.sfx.play('no'); return; } const c = this.w.toTile(this.w.cssW / 2, this.w.cssH * 0.42); this.play.startPlacing(b, c.x, c.y); this.buildOpen = false; this.play.sfx.play('tap'); this.hideTip(); }
  alertPlace(): { x: number; y: number } | null { return this.alerts.at(-1) ?? null; }
  hotkey(code: string, keep: boolean): boolean { const i = KEYS.findIndex((k) => code === `Key${k}`); const b = i >= 0 ? this.btns[i] : undefined; if (!b) return false; this.press(b.b, keep); return true; }
  private press(b: Btn, keepOn: boolean) { if (b.lock) { this.toast(b.lock); this.play.sfx.play('no'); return; } if (b.can && !b.can()) { this.toast('الموارد ما تكفي'); this.play.sfx.play('no'); return; } b.go(keepOn); }

  // ------------------------------------------------------------------ what the selection can do
  private commands(): Btn[] {
    if (this.spectator) return [];
    const p = this.me, sim = this.sim, play = this.play, c = p.color, us = play.units(), b = play.building(), out: Btn[] = [];
    const buildList = (): Btn[] => { const e: BuildingType[] = BUILD_MENU; return e.map((t) => { const d = BUILDINGS[t], cost = sim.bCost(p, t); return { id: `b${t}`, ic: `b/${t}`, name: BUILD_TX[t][0], tip: BUILD_TX[t][1], cost, lock: d.age > p.age ? `يحتاج ${AGE_NAME[d.age]}` : undefined, can: () => sim.can(p, cost), go: () => this.startBuild(t) }; }); };
    if (us.length) {
      const work = us.some((u) => u.t === 'worker'), fight = us.some((u) => u.t !== 'worker');
      if (work && !fight) { out.push(...buildList()); out.push({ id: 'st', ic: 'i/stop', name: 'توقّف', tip: 'يوقف شغله', go: () => play.send({ k: 'st', u: us.map((u) => u.id) }) }); return out; }
      out.push({ id: 'am', ic: 'i/swords', name: 'هجوم على مكان', tip: 'يمشون ويقاتلون كلشي بالطريق', on: play.mode === 'amove', go: () => { play.mode = 'amove'; play.changed = true; this.toast('اضغط على المكان'); } });
      out.push({ id: 'st', ic: 'i/stop', name: 'توقّف', tip: 'يوكفون بمكانهم', go: () => play.send({ k: 'st', u: us.map((u) => u.id) }) });
      const types = new Map<UnitType, number>(); for (const u of us) types.set(u.t, (types.get(u.t) ?? 0) + 1);
      if (types.size > 1) for (const [t, n] of types) out.push({ id: `f${t}`, ic: `u/${t}`, name: UNIT_TX[t][0], tip: 'اختار هذا النوع بس', n, go: () => play.set(us.filter((u) => u.t === t).map((u) => u.id)) });
      out.push({ id: 'dl', ic: 'i/trash', name: 'تسريح', tip: 'ينهي خدمة وحدة وحدة', warn: true, go: () => play.send({ k: 'dl', e: us[0]!.id }) });
      return out;
    }
    if (b && b.o === this.m.me) {
      if (!b.done) return [{ id: 'dl', ic: 'i/trash', name: 'إلغاء البناء', tip: 'ترجعلك كل الموارد', warn: true, go: () => { play.send({ k: 'dl', e: b.id }); play.clear(); } }];
      if (b.t === 'market') for (const y of [0, 1] as const) for (const r of [0, 1, 3] as Res[]) { const g = sim.deal(r, !!y), nm = RES_NAME[r]; out.push({ id: `m${y}${r}`, ic: RI[r]!, name: y ? `اشترِ ${nm}` : `بيع ${nm}`, tip: y ? `تدفع ${g} ذهب وتاخذ ${MARKET.lot} ${nm}` : `تنطي ${MARKET.lot} ${nm} وتاخذ ${g} ذهب`, cost: y ? [0, 0, g, 0] : undefined, gain: y ? undefined : g, can: () => (y ? p.res[2] >= sim.deal(r, true) : p.res[r] >= MARKET.lot), go: () => { play.send({ k: 'mk', b: b.id, r, y }); play.sfx.play('coin'); } }); }
      for (const t of trainsOf(b.t, p.faction)) { const d = UNITS[t], cost = p.stat[t].cost, full = !!d.max && sim.countType(p.id, t) >= d.max; out.push({ id: `t${t}`, ic: `u/${t}`, name: UNIT_TX[t][0], tip: UNIT_TX[t][1], cost, lock: d.age > p.age ? `يحتاج ${AGE_NAME[d.age]}` : full ? 'عندك واحد، وهذا الحد' : undefined, can: () => sim.can(p, cost), go: (k) => { play.send({ k: 'tr', b: b.id, t, n: k ? 5 : 1 }); play.sfx.play('tap'); } }); }
      if (b.t === 'hall' && p.age < 4) { const cost = sim.ageCost(p, p.age + 1), bl = sim.ageBlock(p), need = AGE_UP[p.age + 1]!.needs - sim.ageBuildings(p); out.push({ id: 'age', ic: 'i/crown', name: AGE_NAME[p.age + 1]!, tip: 'عصر جديد: أبنية وجنود أقوى ومرسوم تختاره', cost, lock: bl === 'busy' ? 'التطوير شغّال' : bl === 'buildings' ? `ابنِ ${need === 1 ? 'مبنى واحد' : 'مبنيين'} من هذا العصر (غير البيت والمزرعة)` : undefined, can: () => sim.can(p, cost), go: () => { play.send({ k: 'ag', b: b.id }); play.sfx.play('tech'); } }); }
      for (const id in TECHS) { const t = id as TechId, d = TECHS[t]; if (d.at !== b.t) continue; const bl = sim.techBlock(p, t); if (bl === 'done' || (bl === 'needs')) continue; out.push({ id: `r${t}`, ic: TI[t], name: TECH_TX[t][0], tip: TECH_TX[t][1], cost: d.cost, lock: bl === 'age' ? `يحتاج ${AGE_NAME[d.age]}` : bl === 'busy' ? 'شغّالين عليه' : undefined, can: () => sim.can(p, d.cost), go: () => { play.send({ k: 'rs', b: b.id, r: t }); play.sfx.play('tap'); } }); }
      if (TRAINS[b.t]) out.push({ id: 'rl', ic: 'i/flag', name: 'التجمّع', tip: 'وين يروحون الجدد. على شجرة أو ذهب يبدون شغل فوراً', on: play.mode === 'rally', go: () => { play.mode = 'rally'; play.changed = true; this.toast('اضغط على المكان'); } });
      if (b.t !== 'hall') out.push({ id: 'dl', ic: 'i/trash', name: 'هدم', tip: 'يهدم المبنى نهائياً', warn: true, go: () => { play.send({ k: 'dl', e: b.id }); play.clear(); } });
      return out;
    }
    if (b && b.o >= 0 && sim.players[b.o]!.team === p.team) { for (const r of [0, 1, 2, 3] as Res[]) out.push({ id: `g${r}`, ic: RI[r]!, name: `هدية ${RES_NAME[r]}`, tip: `100 ${RES_NAME[r]} لحليفك`, n: 100, can: () => p.res[r] >= 100, go: () => { play.send({ k: 'gv', p: b.o, r, n: 100 }); play.sfx.play('coin'); } }); return out; }
    // nothing chosen: the things people want most
    const hall = sim.buildings.find((q) => q.o === this.m.me && q.t === 'hall' && q.done);
    if (this.buildOpen) return [{ id: 'back', ic: 'i/stop', name: 'رجوع', tip: '', go: () => { this.buildOpen = false; play.changed = true; } }, ...buildList()];
    out.push({ id: 'build', ic: 'i/hammer', name: 'بناء', tip: 'اختار مبنى، وأقرب عامل يروح يبنيه', go: () => { this.buildOpen = true; play.changed = true; play.sfx.play('tap'); } });
    if (hall) { const cost = p.stat.worker.cost; out.push({ id: 'w', ic: 'u/worker', name: 'درّب عامل', tip: 'من الديوان', cost, n: hall.q.length || undefined, can: () => sim.can(p, cost), go: (k) => { play.send({ k: 'tr', b: hall.id, t: 'worker', n: k ? 5 : 1 }); play.sfx.play('tap'); } }); }
    const seen = new Set<UnitType>(); for (const q of sim.buildings) if (q.o === this.m.me && q.done && q.t !== 'hall') for (const t of trainsOf(q.t, p.faction)) if (!seen.has(t) && UNITS[t].age <= p.age) { seen.add(t); const cost = p.stat[t].cost; out.push({ id: `q${t}`, ic: `u/${t}`, name: UNIT_TX[t][0], tip: UNIT_TX[t][1], cost, can: () => sim.can(p, cost), go: (k) => { const bs = sim.buildings.filter((e) => e.o === this.m.me && e.done && trainsOf(e.t, p.faction).includes(t)).sort((x, y) => x.q.length - y.q.length || x.id - y.id); play.send({ k: 'tr', b: bs[0]!.id, t, n: k ? 5 : 1 }); play.sfx.play('tap'); } }); }
    if (hall && p.age < 4 && !sim.ageBlock(p)) { const cost = sim.ageCost(p, p.age + 1); out.push({ id: 'age', ic: 'i/crown', name: AGE_NAME[p.age + 1]!, tip: 'طوّر عصر مملكتك', cost, can: () => sim.can(p, cost), go: () => { play.send({ k: 'ag', b: hall.id }); play.sfx.play('tech'); } }); }
    void c; return out;
  }
  private drawGrid() {
    const list = this.commands(), sig = list.map((b) => `${b.id}${b.lock ? 'x' : ''}${b.on ? 'o' : ''}${b.n ?? ''}${b.cost ?? ''}${b.gain ?? ''}`).join('|') + this.col();
    if (sig !== this.sig) {
      const same = this.sig.split('|')[0] === sig.split('|')[0], sc = this.grid.scrollLeft; this.sig = sig; this.btns = [];
      this.grid.replaceChildren(...list.map((b, i) => {
        const el = h('button', `cmd${b.lock ? ' lock' : ''}${b.on ? ' on' : ''}${b.warn ? ' warn' : ''}`, { 'aria-label': b.name }, img(icon(b.ic, this.col())), h('span', b.name.length > 9 ? 'nm sm' : 'nm', null, b.name), b.cost ? h('span', 'cost', null, b.cost.map((v, r) => (v ? h('i', '', { 'data-r': r }, img(icon(RI[r]!)), v) : null))) : b.gain ? h('span', 'cost gain', null, h('i', '', null, img(icon(RI[2]!)), `\u200e+${b.gain}`)) : null, b.n ? h('em', '', null, b.n) : null, !isTouch && KEYS[i] ? h('kbd', '', null, KEYS[i]) : null);
        let t = 0, long = false; const show = () => this.showTip(b, el);
        el.addEventListener('pointerdown', (e) => { long = false; if (e.pointerType !== 'mouse') t = window.setTimeout(() => { long = true; show(); }, 380); });
        const off = () => clearTimeout(t); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', () => { off(); this.hideTip(); }); el.addEventListener('pointerleave', () => { off(); this.hideTip(); }); el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') show(); });
        el.addEventListener('click', (e) => { if (long) { window.setTimeout(() => this.hideTip(), 1600); return; } this.press(b, e.shiftKey); }); el.addEventListener('contextmenu', (e) => e.preventDefault());
        this.btns.push({ b, el }); return el;
      })); if (same) this.grid.scrollLeft = sc; this.hideTip();
    }
    list.forEach((b, i) => { const q = this.btns[i]; if (!q) return; q.b = b; if (b.cost) { const p = this.me; let poor = false; q.el.querySelectorAll<HTMLElement>('.cost i').forEach((e) => { const r = +e.dataset.r!, no = p.res[r]! < b.cost![r]!; e.classList.toggle('no', no); poor ||= no; }); q.el.classList.toggle('poor', poor && !b.lock); } else if (b.can) q.el.classList.toggle('poor', !b.can()); });
  }
  private showTip(b: Btn, el: HTMLElement) {
    const t = this.tip, c = b.cost; t.replaceChildren(h('b', '', null, b.name), h('p', '', null, b.lock ?? b.tip)); if (b.lock && b.tip) t.append(h('p', 'dim', null, b.tip));
    if (c) t.append(h('div', 'cost', null, c.map((v, r) => (v ? h('i', this.me.res[r]! < v ? 'no' : '', null, img(icon(RI[r]!)), v) : null))));
    t.classList.remove('hide'); const r = el.getBoundingClientRect(), w = t.offsetWidth, x = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)); t.style.left = `${x}px`; t.style.top = `${Math.max(8, r.top - t.offsetHeight - 10)}px`;
  }
  private hideTip() { this.tip.classList.add('hide'); }

  // ------------------------------------------------------------------ information panel
  private drawInfo() {
    const sim = this.sim, es = this.play.ents(), e = es[0], me = this.m.me; let sig = '', el: Node[] = [];
    const stat = (ic: string, v: string | number) => h('span', 'st', null, img(icon(ic)), v);
    const hp = (v: number, m: number) => h('div', 'hp', { 'data-v': '1' }, h('u', '', { style: { width: `${(100 * v) / m}%` } }), h('span', '', null, `${Math.ceil(v)} / ${m}`));
    if (es.length > 1) {
      const by = new Map<UnitType, Unit[]>(); for (const u of es) if (u.k === 0) (by.get(u.t) ?? by.set(u.t, []).get(u.t)!).push(u);
      let a = 0, b = 0; for (const u of es) { a += u.hp; b += u.mhp; } sig = `m${es.length}|${Math.round((a / b) * 40)}`;
      el = [h('div', 'who', null, h('b', '', null, `${es.length} ${es.every((u) => u.k === 0 && u.t === 'worker') ? 'عمال' : 'مقاتل'}`)), h('div', 'mix', null, [...by].map(([t, l]) => h('span', '', null, img(icon(`u/${t}`, this.col())), l.length))), hp(a, b)];
    } else if (e && e.k === 0) {
      const p = sim.players[e.o]!, s = p.stat[e.t], job = e.t !== 'worker' ? '' : e.st === S.Gather || e.st === S.Return ? `يجمع ${RES_NAME[e.ck]}` : e.st === S.Build ? 'يبني' : e.st === S.Idle ? 'بلا شغل' : 'يمشي';
      sig = `u${e.id}|${Math.ceil(e.hp)}|${job}|${Math.floor(e.ca)}|${s.atk}${s.armor}${s.pierce}`;
      el = [h('div', 'who', null, h('span', 'face', { style: { '--c': COLORS[p.color]! } }, img(icon(`u/${e.t}`, p.color))), h('div', '', null, h('b', '', null, UNIT_TX[e.t][0]), h('small', '', null, e.o === me ? job || UNIT_TX[e.t][1] : p.name))), hp(e.hp, e.mhp), h('div', 'stats', null, stat('i/sword', Math.round(s.atk)), stat('i/shield', s.armor), stat('i/arrow', s.pierce), e.ca >= 1 ? stat(RI[e.ck]!, Math.floor(e.ca)) : null)];
    } else if (e && e.k === 1) {
      const p = e.o >= 0 ? sim.players[e.o]! : null, d = BUILDINGS[e.t], own = e.wk ? sim.players[e.wk - 1] : null, q0 = e.q[0], tot = q0 ? (q0.k === 'u' ? this.me.stat[q0.id].time : q0.k === 't' ? TECHS[q0.id].time * 10 : AGE_UP[q0.id]!.time * 10) : 1;
      sig = `b${e.id}|${Math.ceil(e.hp)}|${e.done}|${Math.floor(e.prog / 4)}|${e.q.map((q) => q.id).join()}|${Math.floor((e.qt / tot) * 50)}|${e.t === 'beacon' ? e.wk : ''}`;
      const sub = e.t === 'beacon' ? (own ? `بيد ${own.name}` : 'ما مسيطر عليها أحد') : e.o === me ? (e.done ? BUILD_TX[e.t][1] : 'قيد البناء') : p!.name;
      el = [h('div', 'who', null, h('span', 'face', { style: { '--c': COLORS[p?.color ?? own?.color ?? 2]! } }, img(icon(`b/${e.t}`, p?.color ?? own?.color ?? '#b9b09c'))), h('div', '', null, h('b', '', null, BUILD_TX[e.t][0]), h('small', '', null, sub)))];
      if (e.t !== 'beacon') el.push(hp(e.hp, e.mhp));
      if (!e.done) el.push(h('div', 'work', null, h('u', '', { style: { width: `${(100 * e.prog) / (d.time * 10)}%` } })));
      if (e.o === me && e.q.length) el.push(h('div', 'queue', null, e.q.map((q, i) => h('button', '', { title: 'إلغاء', onclick: () => this.play.send({ k: 'cx', b: e.id, i }) }, img(icon(q.k === 'u' ? `u/${q.id}` : q.k === 't' ? TI[q.id] : 'i/crown', this.col())), i === 0 ? h('u', '', { style: { height: `${100 - (100 * e.qt) / tot}%` } }) : null))));
      else if (d.atk && e.done) el.push(h('div', 'stats', null, stat('i/arrow', d.atk), stat('i/shield', d.armor), stat('i/eye', d.range!)));
    } else if (this.play.tile >= 0) {
      const t = sim.map.resType[this.play.tile]!, r = [0, 0, 1, 2, 3][t]!; sig = `t${this.play.tile}|${sim.map.resAmt[this.play.tile]}`;
      el = [h('div', 'who', null, h('span', 'face', null, img(icon(RI[r]!))), h('div', '', null, h('b', '', null, ['', 'توت بري', 'شجرة', 'منجم ذهب', 'مقلع حجر'][t]!), h('small', '', null, `باقي ${sim.map.resAmt[this.play.tile]}`)))];
    } else { const p = this.me, n = this.play.workers(); sig = `n${p.age}|${n.join()}|${p.pop}`; el = [h('div', 'who', null, h('span', 'face', { style: { '--c': COLORS[p.color]! } }, img(icon('i/flag', p.color))), h('div', '', null, h('b', '', null, p.name), h('small', '', null, AGE_NAME[p.age]!))), h('div', 'stats', null, n.map((v, r) => stat(RI[r]!, v)))]; }
    if (sig !== this.infoSig) { this.infoSig = sig; this.info.replaceChildren(...el); }
    this.dock.classList.toggle('none', !es.length && this.play.tile < 0);
  }

  private drawPlacing() {
    const p = this.play.placing, on = !!p; this.dock.classList.toggle('put', on); this.place.classList.toggle('hide', !on); if (!p) { this.place.dataset.s = ''; return; }
    const wall = this.play.isWall(), n = this.play.tiles().length, s = `${p.b}|${wall ? n : ''}`; if (this.place.dataset.s === s) return; this.place.dataset.s = s;
    const c = this.sim.bCost(this.me, p.b);
    this.place.replaceChildren(img(icon(`b/${p.b}`, this.col())), h('div', '', null, h('b', '', null, BUILD_TX[p.b][0]), h('small', '', null, wall ? (n > 1 ? `${n} قطعة` : 'اسحب بإصبعك حتى ترسم السور') : isTouch ? 'اسحب المبنى لمكانه وبعدين أكّد' : 'اضغط على المكان. Shift حتى تبني أكثر'), h('span', 'cost', null, c.map((v, r) => (v ? h('i', '', null, img(icon(RI[r]!)), v * (wall ? n : 1)) : null)))),
      h('button', 'ok', { 'aria-label': 'ابنِ', onclick: () => this.play.place(this.play.isWall()) }, '✓'), h('button', 'no', { 'aria-label': 'إلغاء', onclick: () => { this.play.placing = null; this.play.changed = true; this.play.sfx.play('tap'); } }, '✕'));
  }

  // ------------------------------------------------------------------ decrees, chat
  openDecree() {
    const p = this.me, set = p.pend[0]; if (!set || document.querySelector('.modal.decrees')) return;
    const close = () => m.remove(), m = h('div', 'modal decrees', { onclick: (e: Event) => { if (e.target === m) close(); } }, h('div', 'sheet', null, h('h2', '', null, 'اختار مرسوم'), h('p', 'dim', null, 'يبقى وياك لآخر المعركة'), h('div', 'cards', null, set.map((d, i) => h('button', 'card parch', { onclick: () => { this.play.send({ k: 'dc', i }); this.play.sfx.play('tech'); this.decree.classList.add('hide'); close(); } }, img(icon(DI[d], p.color)), h('b', '', null, DECREE_TX[d][0]), h('span', '', null, DECREE_TX[d][1])))), h('button', 'link', { onclick: close }, 'بعدين')));
    this.root.append(m); void DECREES;
  }
  private openChat() { const m = h('div', 'modal', { onclick: (e: Event) => { if (e.target === m) m.remove(); } }), inp = h('input', '', { maxlength: 90, placeholder: 'اكتب رسالة', enterkeyhint: 'send', onkeydown: (e: KeyboardEvent) => { e.stopPropagation(); if (e.key === 'Enter' && inp.value.trim()) { this.onChat(inp.value.trim()); m.remove(); } if (e.key === 'Escape') m.remove(); } }); m.append(h('div', 'sheet parch chat', null, h('div', 'fast', null, ['هجوم هسه!', 'ساعدوني!', 'أحتاج ذهب', 'أحتاج خشب', 'المنارة الوسط', 'عاشت إيدك', 'سلام للكل'].map((s) => h('button', '', { onclick: () => { this.onChat(s); m.remove(); } }, s))), inp)); this.root.append(m); if (!isTouch) inp.focus(); }

  // ------------------------------------------------------------------ map
  private paintBase() {
    const n = this.sim.n, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d')!, im = g.createImageData(n, n), M = this.sim.map;
    for (let i = 0; i < n * n; i++) { const t = M.terrain[i]!, r = M.resType[i]!; const q = r === 2 ? [66, 88, 44] : r === 1 ? [180, 60, 62] : r === 3 ? [236, 190, 66] : r === 4 ? [178, 172, 160] : t === T_WATER ? [84, 134, 168] : t === T_SAND ? [196, 172, 124] : t === T_LUSH ? [108, 128, 62] : t === T_DIRT ? [166, 138, 98] : t === T_ROAD ? [198, 176, 134] : t === T_BRIDGE ? [214, 204, 184] : [134, 150, 80]; im.data.set([q[0]!, q[1]!, q[2]!, 255], i * 4); }
    g.putImageData(im, 0, 0); this.base = c; this.small.width = this.small.height = n;
  }
  private drawMap(now: number) {
    const n = this.sim.n, g = this.map.getContext('2d')!, W = this.map.width, H = this.map.height, k = W / (2 * n), kh = H / (2 * n), s = this.small.getContext('2d', { willReadFrequently: true })!, F = this.w.fog, me = this.me;
    s.drawImage(this.base!, 0, 0);
    if (!F.off) { const im = s.getImageData(0, 0, n, n), d = im.data; for (let i = 0; i < n * n; i++) { const f = F.vis[i] ? 1 : F.seen[i] ? 0.62 : 0; if (f < 1) { d[i * 4] = d[i * 4]! * f + (f ? 0 : 34); d[i * 4 + 1] = d[i * 4 + 1]! * f + (f ? 0 : 27); d[i * 4 + 2] = d[i * 4 + 2]! * f + (f ? 0 : 21); } } s.putImageData(im, 0, 0); }
    for (const b of this.sim.buildings) { const o = b.t === 'beacon' ? b.wk - 1 : b.o, vis = F.off || (o >= 0 && this.sim.players[o]!.team === me.team) || F.knows(b.x, b.y); if (!vis) continue; s.fillStyle = o >= 0 ? COLORS[this.sim.players[o]!.color]! : '#fff3d0'; const e = b.w > 1 ? 0.6 : 0; s.fillRect(b.x - e, b.y - e, b.w + e * 2, b.w + e * 2); if (b.t === 'beacon') { s.fillStyle = '#2a1a0e'; s.fillRect(b.x + 0.5, b.y + 0.5, 1, 1); } }
    for (const u of this.sim.units) { if (u.o !== this.m.me && !F.sees(u.x, u.y)) continue; s.fillStyle = COLORS[this.sim.players[u.o]!.color]!; s.fillRect(u.x - 0.9, u.y - 0.9, 1.8, 1.8); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.setTransform(k, kh, -k, kh, W / 2, 0); g.imageSmoothingEnabled = true; g.drawImage(this.small, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0);
    this.alerts = this.alerts.filter((a) => now - a.t < 5000); for (const a of this.alerts) { const r = 5 + (((now - a.t) / 500) % 1) * 16; g.strokeStyle = '#ff4a2e'; g.lineWidth = 3; g.beginPath(); g.ellipse((a.x - a.y) * k + W / 2, (a.x + a.y) * kh, r, r * 0.65, 0, 0, 7); g.stroke(); }
    const v = this.w.view(), pt = (X: number, Y: number) => { const x = tx(X, Y), y = ty(X, Y); return [(x - y) * k + W / 2, (x + y) * kh] as const; }; const a = pt(v.x0, v.y0), b = pt(v.x1, v.y1); g.strokeStyle = '#fff7de'; g.lineWidth = 2.5; g.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); void wx; void wy;
  }

  // ------------------------------------------------------------------ loop and events
  frame() {
    if (this.dead) return; const now = performance.now(), p = this.me, play = this.play;
    if (play.changed) { if (play.sel.length) this.buildOpen = false; play.prune(); }
    if (now > this.mapAt) { this.mapAt = now + 200; this.drawMap(now); }
    if (!play.changed && now < this.tick) { if (play.placing) this.drawPlacing(); return; } this.tick = now + 120; play.prune(); play.changed = false;
    const w = play.workers(); this.res.forEach((q, i) => { setText(q.n, Math.floor(p.res[i]!)); setText(q.w, w[i]!); });
    setText(this.pop, `${p.pop}/${p.cap}`); this.pop.parentElement!.classList.toggle('full', p.pop >= p.cap); setText(this.time, clock(this.sim.tick)); setText(this.age, ['', 'I', 'II', 'III', 'IV'][p.age]!);
    const up = this.sim.buildings.find((b) => b.o === this.m.me && b.q[0]?.k === 'a'); this.ageBar.style.width = up ? `${(100 * up.qt) / (AGE_UP[p.age + 1]!.time * 10)}%` : '0'; this.age.parentElement!.classList.toggle('ready', !up && p.age < 4 && !this.sim.ageBlock(p) && this.sim.can(p, this.sim.ageCost(p, p.age + 1)));
    const idle = play.idleWorkers().length, army = play.army().length; this.idle.classList.toggle('hot', idle > 0); setText(this.idle.lastChild as Element, idle || ''); setText(this.army.lastChild as Element, army || ''); this.idle.classList.toggle('off', !idle); this.army.classList.toggle('off', !army);
    this.decree.classList.toggle('hide', !p.pend.length || !p.alive);
    if (this.sim.holdTeam >= 0) { const left = BEACON.winSeconds - Math.floor(this.sim.holdTicks / 10), ours = this.sim.holdTeam === p.team, q = this.sim.players.find((x) => x.team === this.sim.holdTeam)!; this.hold.className = `hold ${ours ? 'ours' : 'theirs'}`; setText(this.hold, `${ours ? 'كل المنارات بيدكم' : `${q.name} مسيطر على كل المنارات`}: ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`); } else this.hold.className = 'hold hide';
    this.drawInfo(); this.drawGrid(); this.drawPlacing(); this.checkQuest();
  }
  hear(ev: SimEvent[]) {
    const me = this.m.me, p = this.me, sfx = this.play.sfx; if (this.spectator) return;
    for (const e of ev) switch (e.e) {
      case 'alarm': if (e.o === me && !this.alerts.some((a) => Math.abs(a.x - e.x) + Math.abs(a.y - e.y) < 14)) { this.alerts.push({ x: e.x, y: e.y, t: performance.now() }); const n = Object.hasOwn(UNITS, e.t!) ? UNIT_TX[e.t as UnitType][0] : BUILD_TX[e.t as BuildingType][0]; this.line(h('span', 'red', null, `هجوم على ${n}`), e.x, e.y); sfx.play('alarm', 0.8); } break;
      case 'built': if (e.o === me && !BUILDINGS[e.t as BuildingType].wall && e.t !== 'farm' && e.t !== 'house') this.line(h('span', '', null, `خلص بناء ${BUILD_TX[e.t as BuildingType][0]}`), e.x, e.y); break;
      case 'age': if (e.o === me) { this.banner(AGE_NAME[e.n!]!, 'مملكتك تطوّرت، واختار مرسوم جديد', icon('i/crown')); sfx.play('age'); window.setTimeout(() => { if (!this.dead) this.openDecree(); }, 1500); } else { const q = this.sim.players[e.o]!; this.line(h('span', '', null, h('b', '', { style: { color: COLORS[q.color]! } }, q.name), ` وصل ${AGE_NAME[e.n!]}`)); } break;
      case 'tech': if (e.o === me) { this.line(h('span', '', null, `${TECH_TX[e.t as TechId][0]}: ${TECH_TX[e.t as TechId][1]}`)); sfx.play('tech'); } break;
      case 'chest': if (e.o === me) { const g = e.t!.split(',').map(Number); this.toast(`صندوق! ${g.map((v, r) => (v ? `+${v} ${RES_NAME[r]}` : '')).filter(Boolean).join('، ')}`, 'good'); } break;
      case 'beacon': { const q = this.sim.players[e.o]!; this.line(h('span', '', null, h('b', '', { style: { color: COLORS[q.color]! } }, q.name), ' سيطر على منارة'), e.x, e.y); break; }
      case 'hold': { const q = this.sim.players[e.o]!; this.banner(q.team === p.team ? 'كل المنارات بيدكم' : 'العدو أخذ كل المنارات', q.team === p.team ? `احموها ${BEACON.winSeconds / 60} دقايق وتفوزون` : 'رجّعوا وحدة قبل ما يخلص الوقت'); sfx.play('beacon'); break; }
      case 'housed': if (e.o === me) this.toast('وصلت حد السكان، ابنِ بيت'); break;
      case 'defeat': if (e.o !== me) { const q = this.sim.players[e.o]!; this.banner(`سقطت راية ${q.name}`); sfx.play('age', 0.7); } break;
      case 'gift': if (e.o === me) { this.toast(`${this.sim.players[e.id!]!.name} دزلك ${e.n} ${RES_NAME[+e.t!]}`, 'good'); sfx.play('coin'); } break;
      case 'bearer': if (e.id === me) this.toast('سقط حامل راية العدو! +150 ذهب', 'good'); else if (e.o === me) this.toast('خسرت حامل الراية', 'bad'); break;
    }
  }

  // ------------------------------------------------------------------ first steps
  private checkQuest() {
    if (this.questI < 0 || this.spectator) return; const q = QUESTS[this.questI]; if (!q) return;
    if (q.ok(this)) { this.questI++; this.play.sfx.play('coin', 0.7); if (this.questI > profile.tips) { profile.tips = this.questI; profile.xp += 5; keep(); } if (this.questI >= QUESTS.length) { this.questI = -1; this.quest.classList.add('hide'); this.toast('أحسنت! هسه إنت جاهز', 'good'); return; } this.quest.dataset.i = ''; }
    if (this.quest.dataset.i !== String(this.questI)) { this.quest.dataset.i = String(this.questI); const s = QUESTS[this.questI]!; this.quest.classList.remove('hide'); this.quest.replaceChildren(img(icon(s.ic, this.col())), h('div', '', null, h('b', '', null, s.t), h('small', '', null, isTouch ? s.touch ?? s.d : s.d)), h('i', '', null, `${this.questI + 1}/${QUESTS.length}`)); this.quest.classList.remove('pop'); void this.quest.offsetWidth; this.quest.classList.add('pop'); }
  }
  has(t: BuildingType, done = true): number { let c = 0; for (const b of this.sim.buildings) if (b.o === this.m.me && b.t === t && (b.done || !done)) c++; return c; }
  setTab(i: number) { this.tab = i; void this.tab; }
}
const QUESTS: { t: string; d: string; touch?: string; ic: string; ok: (h: Hud) => boolean }[] = [
  { t: 'شغّل عمالك', d: 'اختار العمال وكليك يمين على التوت أو الشجر', touch: 'اضغط على صورة الطعام فوك، كل ضغطة تدز عامل', ic: 'i/food', ok: (x) => x.sim.units.filter((u) => u.o === x.play1.me && u.t === 'worker' && (u.st === S.Gather || u.st === S.Return)).length >= 4 },
  { t: 'درّب عمال أكثر', d: 'زر «درّب عامل» جوه. وصّلهم إلى 8', ic: 'u/worker', ok: (x) => x.sim.units.filter((u) => u.o === x.play1.me && u.t === 'worker').length >= 8 },
  { t: 'ابنِ بيت', d: 'البيت يزيد حد السكان. من زر «بناء»', ic: 'b/house', ok: (x) => x.has('house') >= 1 },
  { t: 'ابنِ مخزن يم الشجر', d: 'يقرّب المشوار على العمال ويزيد الخشب', ic: 'b/store', ok: (x) => x.has('store') >= 1 },
  { t: 'ابنِ ثكنة', d: 'حتى تدرّب جيش يحميك', ic: 'b/barracks', ok: (x) => x.has('barracks') >= 1 },
  { t: 'وصّل عصر النهوض', d: 'من الديوان، زر التاج. يحتاج 400 طعام', ic: 'i/crown', ok: (x) => x.me.age >= 2 },
  { t: 'سيطر على منارة', d: 'دز 4 جنود يوكفون يمها. تنطيك ذهب ببلاش', ic: 'b/beacon', ok: (x) => x.me.score.beacons >= 1 },
  { t: 'جيش من 12 مقاتل', d: 'نوّعهم: رمّاح ضد الخيل، ورماة من ورا', ic: 'i/swords', ok: (x) => x.play1.army().length >= 12 },
];
