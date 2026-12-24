// One match as one player lives it: shows each step in its time, then hands over the table until something is chosen.
import type { Action, ItemId, View } from '../sim/rules.ts';
import { OATH_MS, TURN_MS, paceAll } from '../shared/pace.ts';
import type { Step } from '../shared/protocol.ts';
import { esc, type Board, type Thing } from './board.ts';
import type { Stage } from './stage.ts';
import { ITEM, REASON, THROWN } from './text.ts';
import type { Ui } from './ui.ts';

type Got = Step & { got: number };
export class Play {
  send: (a: Action) => void = () => {}; over: (v: View) => void = () => {}; on = false;
  private queue: Got[] = []; private busy = false; private gen = 0; private now: Got | null = null; private mode: 'watch' | 'mine' | 'aim' | 'read' = 'watch'; private retry = 0; private seated: Promise<void> = Promise.resolve();
  constructor(private readonly stage: Stage, private readonly board: Board, private readonly ui: Ui) {
    const c = stage.renderer.domElement; let down: { x: number; y: number; t: number } | null = null; c.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: e.timeStamp }; }); c.addEventListener('pointerup', (e) => { if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 14 && e.timeStamp - down.t < 900) this.tap(e.clientX, e.clientY); down = null; });
    c.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') c.style.cursor = this.on && !this.busy && this.board.touch(e.clientX, e.clientY) ? 'pointer' : ''; });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && this.now && performance.now() > this.now.got + this.now.wait) this.stage.rate = 6; });
  }
  begin(names: string[], looks: number[], you: number) { this.stop(); this.heat = 0; const g = this.gen; this.on = true; this.ui.game(true); this.seated = this.board.setup(names, looks, you); void this.seated.then(() => { if (g === this.gen) void this.loop(); }); }
  /** Forgets the match; the table can be used for something else. */
  stop() { this.board.sfx.music.go('menu', 1.5); this.gen++; this.on = false; this.queue = []; this.busy = false; this.now = null; this.mode = 'watch'; this.stage.rate = 1; clearTimeout(this.retry); this.ui.game(false); }
  push(s: Step) { if (!this.on) return; this.queue.push({ ...s, got: performance.now() }); void this.loop(); }

  private async loop() {
    if (this.busy) return; this.busy = true; const g = this.gen; await this.seated; if (g !== this.gen) return; const { board, stage, ui } = this;
    while (this.queue.length) {
      const s = this.queue.shift()!; clearTimeout(this.retry); const due = s.got + s.wait; const first = !this.now; this.now = s;
      if (!s.ev.length && !first && s.v.phase === 'oath') continue;
      this.mode = 'watch'; ui.idle(); board.prefer = s.ev[0]?.e === 'use' && s.ev[0].seat === s.v.you ? board.prefer : null;
      if (!s.ev.length || document.hidden || (this.queue.length && performance.now() > due + 2500)) { if (board.armed) await board.arm(false); board.snap(s.v); if (first) void board.home(0); }
      else {
        for (let i = 0; i < s.ev.length; i++) {
          const e = s.ev[i]!; if (board.armed && !(e.e === 'shot' && e.by === s.v.you)) await board.arm(false); const left = due - performance.now(); stage.rate = Math.max(1, Math.min(2.6, paceAll(s.ev.slice(i)) / Math.max(200, left)));
          if (e.e === 'turn' || e.e === 'round') this.name(s.v, e.e === 'turn' ? e.seat : -1);
          await board.play(e, s.ev.slice(i + 1)); if (g !== this.gen) return;
        } stage.rate = 1; ui.hush(false); board.snap(s.v);
      }
      // only now: what the music knows must never be ahead of what has been seen
      this.heat = s.ev.some((e) => e.e === 'round') ? 0 : this.heat + 1; board.sfx.music.danger = this.peril(s.v); if (s.v.phase !== 'over') board.sfx.music.go('table', 1.2);
    }
    this.busy = false; if (this.now) this.stand();
  }
  /** How bad it looks from your chair, out of nothing but what everybody can see; and the longer they sit there, the worse. */
  private peril(v: View) { const me = v.seats[v.you], up = v.seats.filter((s) => s.lives > 0), least = Math.min(1, ...up.map((s) => s.lives / s.max)), mine = me && me.lives > 0 ? me.lives / me.max : least; return Math.min(1, 0.10 + 0.40 * (1 - mine) + 0.16 * (1 - least) + (me?.lives === 1 ? 0.14 : 0) + (v.hot ? 0.20 : 0) + (v.turn === v.you ? 0.06 : 0) + 0.22 * Math.min(1, this.heat / 22)); }
  private heat = 0;
  private name(v: View, seat: number) { if (seat < 0) return; this.ui.whose(seat === v.you ? 'دورك' : `دور ${esc(v.seats[seat]!.name)}`, '', seat === v.you, 0, 1); this.ui.still(); }

  // ---- your move ----------------------------------------------------------------------------------
  private stand() {
    const s = this.now!, v = s.v, { ui, board } = this, me = v.seats[v.you]; const left = s.left - (performance.now() - s.got); ui.hush(false); if (!me) return;
    if (v.phase === 'over') { ui.idle(); this.over(v); return; }
    if (v.phase === 'oath') {
      const o = v.oath!, by = esc(v.seats[o.by]!.name); if (o.by === v.you) { ui.whose('ننتظرهم…', 'يا يصدّگوك، يا يگولون چذّاب', true, left, OATH_MS); return; } const ask = me.lives > 0 && !o.trusted.includes(v.you); ui.whose(`${by} حلف`, ask ? 'صادگ لو چذّاب؟' : 'البقية يقررون', ask, left, OATH_MS); if (ask) { this.mode = 'read'; ui.oath(by, o.says, (call) => this.do({ k: call ? 'call' : 'trust' })); } return;
    }
    if (v.turn !== v.you) { ui.whose(`دور ${esc(v.seats[v.turn]!.name)}`, me.lives > 0 ? (me.items.length ? 'المس أي أداة وتقرا شتسوي' : '') : 'إنت متت. تفرّج.', false, left, TURN_MS); return; }
    ui.whose('دورك', me.items.length ? 'المس أداة لو امسك الشوتكن' : 'امسك الشوتكن', true, left, TURN_MS); this.base(); void board.home(0.6);
  }
  private base() {
    // an oath is offered only to somebody who has seen the next shell
    const v = this.now!.v, know = v.sworn ? null : v.notes[0] ?? null; this.mode = 'mine'; this.ui.unaim(); this.ui.buttons([{ t: 'امسك الشوتكن', cls: 'red', f: () => this.aim() }, ...(know ? [{ t: 'احلف', sub: 'صدگ لو چذب', cls: 'teal', f: () => { this.mode = 'read'; this.ui.swear(know, (says) => this.do({ k: 'swear', says }), () => this.base()); } }] : [])]);
  }
  private aim() {
    const v = this.now!.v; this.mode = 'aim'; void this.board.arm(true); this.ui.buttons([{ t: 'رجّع الشوتكن', cls: 'dark', f: () => { void this.board.arm(false); this.base(); } }]);
    this.ui.aim(v.seats.flatMap((s, i) => (s.lives <= 0 ? [] : [{ seat: i, t: i === v.you ? 'ارمي على نفسك' : `ارمي على ${esc(s.name)}`, ...(i === v.you ? { sub: 'إذا فارغة يبقى الدور إلك', cls: 'dark' } : { cls: 'red', ...(s.hidden ? { sub: 'بالدخان: الرمية تضيع' } : v.hot ? { sub: 'الماسورة مگصوصة: دبل' } : {}) }), f: () => { this.ui.unaim(); this.do({ k: 'shoot', at: i }); } }])));
  }
  /** Why an item cannot be used now, or nothing. */
  private why(id: ItemId): string {
    const v = this.now!.v, me = v.seats[v.you]!; const foes = v.seats.filter((s, i) => i !== v.you && s.lives > 0);
    if (id === 'drug' && me.lives >= me.max) return REASON.full!; if (id === 'saw' && v.hot) return REASON.hot!; if (id === 'smoke' && me.hidden) return REASON.hidden!; if (id === 'spoon' && foes.length < 2) return REASON.two!; if (id === 'beads' && !foes.some((s) => !s.tied && !s.spared)) return REASON.beads!; if (id === 'hook' && !foes.some((s) => s.items.some((x) => x !== 'hook'))) return REASON.hook!; return '';
  }
  private tap(x: number, y: number) {
    if (!this.on || !this.now) return; if (this.mode === 'read' && this.now.v.phase === 'oath') return; const hit = this.board.touch(x, y);
    if (this.mode === 'aim') { if (hit === 'gun') { void this.board.arm(false); this.base(); } return; }
    if (!hit) { if (this.mode === 'read') { this.ui.unslip(); if (!this.busy) this.resume(); } return; }
    if (hit === 'gun') { if (this.mode === 'mine') this.aim(); return; } this.read(hit.t, hit.seat);
  }
  private resume() { const v = this.now!.v; if (v.phase === 'turn' && v.turn === v.you) this.base(); else this.mode = 'watch'; }
  private read(t: Thing, seat: number) {
    if (this.busy) return; const v = this.now!.v, mine = seat === v.you, act = v.phase === 'turn' && v.turn === v.you && mine; const why = act ? this.why(t.id) : ''; this.mode = 'read'; const back = () => this.resume(); const use = (o: { at?: number; take?: ItemId } = {}) => { this.board.prefer = t; this.do({ k: 'use', item: t.id, ...o }); };
    const buttons = !act || why ? [] : t.id === 'beads' ? v.seats.flatMap((s, i) => (i === v.you || s.lives <= 0 || s.tied || s.spared ? [] : [{ t: `اربط ${esc(s.name)}`, cls: 'red', f: () => use({ at: i }) }])) : t.id === 'hook' ? v.seats.flatMap((s, i) => (i === v.you || s.lives <= 0 ? [] : [...new Set(s.items)].filter((k) => k !== 'hook').map((take) => ({ t: ITEM[take].name + (v.seats.length > 2 ? ` · ${esc(s.name)}` : ''), cls: 'red', f: () => use({ at: i, take }) })))) : [{ t: t.id === 'lighter' && v.seats[v.you]!.lives >= v.seats[v.you]!.max ? THROWN.do : 'استعملها', cls: 'red', f: () => use() }];
    this.ui.card(t.id, !mine ? `هاي أداة ${esc(v.seats[seat]!.name)}.` : why, buttons, back);
  }
  private do(a: Action) { this.ui.idle(); this.mode = 'watch'; this.send(a); clearTimeout(this.retry); const g = this.gen; this.retry = window.setTimeout(() => { if (g === this.gen && !this.busy) this.stand(); }, 3000); }

  /** Keeps words on the things they belong to. */
  frame() {
    if (!this.on) return; const { ui, board } = this, me = board.me, H = this.stage.h; const show = this.mode === 'mine' && !!me; const items = show ? me!.items : []; const can = (t: Thing) => ({ id: t.id, ok: !show || !this.why(t.id) }); ui.tags(items.map(can)); ui.bag(this.now && me && !me.dead && this.now.v.phase !== 'over' && (show || this.mode === 'watch') ? me.items.map(can) : [], show, (id) => { const t = board.me?.items.find((x) => x.id === id); if (t && !this.busy) this.read(t, board.you); }); const put: { x: number; y: number; w: number; h: number }[] = [];
    // under the thing; if somebody else's words are already there, above it
    items.forEach((t, i) => { const p = board.under(t), e = ui.labels[i]!, w = e.offsetWidth + 6, h = e.offsetHeight, low = Math.min(p.y, H - h - 5); const free = (y: number) => !put.some((q) => Math.abs(q.x - p.x) < (q.w + w) / 2 && y < q.y + q.h && q.y < y + h); const y = [low, low - h - 34, low - h, low - 2 * h - 34].find(free) ?? low; put.push({ x: p.x, y, w, h }); e.style.transform = `translate(${(p.x - (w - 6) / 2).toFixed(1)}px, ${y.toFixed(1)}px)`; });
    const page = `${this.stage.w} ${H} ${this.stage.camera.aspect}`; if (ui.aims.some((a) => a.put !== page)) this.lay(page);
  }
  /** Puts the aim buttons where the faces will be, once and all together: they do not follow the picture, or one runs away from the finger and another comes under it. */
  private lay(page: string) {
    const { ui, board } = this, { w: W, h: H } = this.stage, corner = ui.corner(); const all = ui.aims.map((a) => { a.put = page; const mine = a.seat === board.you, w = a.e.offsetWidth, h = a.e.offsetHeight, p = mine ? { x: W / 2, y: H * 0.80 + h / 2 } : board.over(a.seat), x = Math.max(8, Math.min(W - w - 8, p.x - w / 2)); return { e: a.e, w, h, x, y: Math.max(x < corner.x ? corner.y : 8, p.y - h / 2) }; }).sort((a, b) => a.y - b.y);
    all.forEach((a, i) => { for (const q of all.slice(0, i)) if (a.x < q.x + q.w + 4 && q.x < a.x + a.w + 4 && a.y < q.y + q.h + 4) a.y = q.y + q.h + 4; a.e.style.transform = `translate(${a.x.toFixed(1)}px, ${a.y.toFixed(1)}px)`; });
  }
}
