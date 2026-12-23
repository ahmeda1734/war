// Fingers, mouse and keyboard on the battlefield.
import type { Hud } from './hud.ts';
import type { Play } from './play.ts';
import { wx, wy, type Rect } from './iso.ts';
import type { World } from './world.ts';

interface Ptr { id: number; x: number; y: number; x0: number; y0: number; t: number; touch: boolean; btn: number }
export class Input {
  play: Play | null = null;
  hud: Hud | null = null;
  onEsc: () => void = () => {};
  onSelf: () => void = () => {};
  private p = new Map<number, Ptr>();
  private kind: '' | 'tap' | 'pan' | 'pinch' | 'box' | 'ghost' | 'wall' | 'dead' = '';
  private hold = 0; private pinch = 0; private mid = { x: 0, y: 0 };
  private vel = { x: 0, y: 0 }; private lastTap = { t: 0, x: 0, y: 0 };
  private keys = new Set<string>(); private mouse = { x: -1, y: -1, over: false };
  private box: HTMLElement; private groupAt = 0;
  constructor(private el: HTMLElement, private w: World) {
    this.box = document.createElement('div'); this.box.id = 'box'; this.box.className = 'hide'; document.body.append(this.box);
    el.addEventListener('pointerdown', (e) => this.down(e)); addEventListener('pointermove', (e) => this.move(e), { passive: true }); addEventListener('pointerup', (e) => this.up(e)); addEventListener('pointercancel', (e) => this.up(e, true));
    el.addEventListener('wheel', (e) => { e.preventDefault(); if (!this.play) return; if (e.ctrlKey || Math.abs(e.deltaY) >= Math.abs(e.deltaX)) this.w.zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0014))); }, { passive: false });
    el.addEventListener('contextmenu', (e) => e.preventDefault()); document.addEventListener('gesturestart', (e) => e.preventDefault());
    document.addEventListener('mouseleave', () => { this.mouse.over = false; }); document.addEventListener('mouseenter', () => { this.mouse.over = true; });
    addEventListener('keydown', (e) => this.key(e)); addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); this.mouse.over = false; });
  }
  reset() { this.p.clear(); this.kind = ''; this.keys.clear(); this.vel = { x: 0, y: 0 }; this.box.classList.add('hide'); clearTimeout(this.hold); }

  private at(x: number, y: number) { return this.w.toTile(x, y); }
  /** is the finger on the building about to be placed? */
  private onGhost(x: number, y: number): boolean { const p = this.play?.placing; if (!p) return false; const q = this.at(x, y), g = this.w.toWorld(x, y), w = this.play!.isWall() ? 1 : 2; const cx = p.x + w / 2, cy = p.y + w / 2; return Math.hypot(q.x - cx, q.y - cy) < w + 1.6 || Math.hypot(g.X - wx(cx, cy), g.Y - wy(cx, cy) + 50) < 95; }
  private down(e: PointerEvent) {
    const play = this.play; if (!play) return; (document.activeElement as HTMLElement | null)?.blur?.();
    try { this.el.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
    const q: Ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), touch: e.pointerType !== 'mouse', btn: e.button };
    this.p.set(q.id, q); this.vel = { x: 0, y: 0 }; clearTimeout(this.hold);
    if (this.p.size === 2) { const [a, b] = [...this.p.values()] as [Ptr, Ptr]; this.kind = 'pinch'; this.pinch = Math.hypot(a.x - b.x, a.y - b.y); this.mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; this.box.classList.add('hide'); return; }
    if (this.p.size > 2) { this.kind = 'dead'; return; }
    this.kind = 'tap';
    if (q.btn === 1) { this.kind = 'pan'; return; }
    const pl = play.placing;
    if (pl && q.btn === 0) {
      const t = this.at(q.x, q.y);
      if (play.isWall()) { if (!q.touch || this.onGhost(q.x, q.y) || pl.x1 === undefined) { if (!q.touch || !this.onGhost(q.x, q.y)) { pl.x = Math.floor(t.x); pl.y = Math.floor(t.y); } play.stretch(t.x, t.y); this.kind = 'wall'; } return; }
      if (q.touch && this.onGhost(q.x, q.y)) { this.kind = 'ghost'; return; }
      return;
    }
    if (q.touch) this.hold = window.setTimeout(() => { if (this.kind === 'tap' && !play.placing) { this.kind = 'box'; this.drawBox(q); navigator.vibrate?.(12); } }, 260);
  }
  private move(e: PointerEvent) {
    if (e.pointerType === 'mouse') { this.mouse.x = e.clientX; this.mouse.y = e.clientY; this.mouse.over = true; }
    const play = this.play; if (!play) return; const q = this.p.get(e.pointerId);
    if (!q) { if (e.pointerType === 'mouse' && play.placing && e.target === this.el) { const t = this.at(e.clientX, e.clientY); if (play.isWall()) { play.placing.x = Math.floor(t.x); play.placing.y = Math.floor(t.y); } else play.movePlacing(t.x, t.y); } return; }
    const dx = e.clientX - q.x, dy = e.clientY - q.y; q.x = e.clientX; q.y = e.clientY; const far = Math.hypot(q.x - q.x0, q.y - q.y0), z = this.w.zoom;
    if (this.kind === 'pinch' && this.p.size === 2) { const [a, b] = [...this.p.values()] as [Ptr, Ptr], d = Math.hypot(a.x - b.x, a.y - b.y), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; this.w.pan(-(m.x - this.mid.x) / z, -(m.y - this.mid.y) / z); if (this.pinch > 10) this.w.zoomAt(m.x, m.y, d / this.pinch); this.pinch = d; this.mid = m; return; }
    if (this.kind === 'tap' && far > (q.touch ? 9 : 5)) { clearTimeout(this.hold); this.kind = q.touch ? 'pan' : q.btn === 0 && !play.placing ? 'box' : q.btn === 2 ? 'pan' : 'tap'; }
    if (this.kind === 'pan') { this.w.pan(-dx / z, -dy / z); const k = 0.6; this.vel.x = this.vel.x * (1 - k) + (-dx / z) * k; this.vel.y = this.vel.y * (1 - k) + (-dy / z) * k; q.t = performance.now(); }
    else if (this.kind === 'box') this.drawBox(q);
    else if (this.kind === 'ghost') { const p = play.placing!; void p; const t = this.at(q.x, q.y - 34); play.movePlacing(t.x, t.y); play.changed = true; }
    else if (this.kind === 'wall') { const t = this.at(q.x, q.y); play.stretch(t.x, t.y); }
  }
  private up(e: PointerEvent, cancel = false) {
    const q = this.p.get(e.pointerId); if (!q) return; this.p.delete(q.id); clearTimeout(this.hold); const play = this.play, k = this.kind;
    if (k === 'pinch' || k === 'dead') { this.kind = this.p.size === 1 ? 'pan' : this.p.size ? 'dead' : ''; return; }
    this.kind = ''; this.box.classList.add('hide'); if (!play || cancel) return;
    if (k === 'pan') { if (performance.now() - q.t > 60) this.vel = { x: 0, y: 0 }; return; } this.vel = { x: 0, y: 0 };
    if (k === 'box') { const v = this.rect(q); if (Math.hypot(q.x - q.x0, q.y - q.y0) > 14) play.box(v, e.shiftKey); return; }
    if (k === 'wall') { if (!q.touch) play.place(true); else play.changed = true; return; }
    if (k !== 'tap') return;
    const t = this.at(q.x, q.y), now = performance.now(), dbl = now - this.lastTap.t < 330 && Math.hypot(q.x - this.lastTap.x, q.y - this.lastTap.y) < 26; this.lastTap = dbl ? { t: 0, x: 0, y: 0 } : { t: now, x: q.x, y: q.y };
    if (play.placing) { if (q.btn === 2) { play.placing = null; play.changed = true; return; } if (play.isWall()) return; play.movePlacing(t.x, t.y); if (!q.touch) play.place(e.shiftKey); else { play.changed = true; play.sfx.play('tap'); } return; }
    const v = this.w.view();
    if (q.touch) play.tap(t.x, t.y, dbl, v); else if (q.btn === 2) { if (play.mode) { play.mode = ''; play.changed = true; } else play.order(t.x, t.y, e.shiftKey, e.ctrlKey || e.metaKey); } else if (q.btn === 0) play.click(t.x, t.y, dbl, e.shiftKey, v);
  }
  private rect(q: Ptr): Rect { const a = this.w.toWorld(Math.min(q.x, q.x0), Math.min(q.y, q.y0)), b = this.w.toWorld(Math.max(q.x, q.x0), Math.max(q.y, q.y0)); return { x0: a.X, y0: a.Y, x1: b.X, y1: b.Y }; }
  private drawBox(q: Ptr) { const s = this.box.style; this.box.classList.remove('hide'); const m = q.touch && Math.hypot(q.x - q.x0, q.y - q.y0) < 24 ? 26 : 0; s.left = `${Math.min(q.x, q.x0) - m}px`; s.top = `${Math.min(q.y, q.y0) - m}px`; s.width = `${Math.abs(q.x - q.x0) + m * 2}px`; s.height = `${Math.abs(q.y - q.y0) + m * 2}px`; }

  private key(e: KeyboardEvent) {
    if (!this.play || (e.target as HTMLElement).tagName === 'INPUT') return; const p = this.play, h = this.hud!;
    if (e.code.startsWith('Arrow')) { this.keys.add(e.code); e.preventDefault(); return; }
    if (e.repeat) return;
    if (e.code === 'Escape') { if (document.querySelector('.modal')) this.onEsc(); else if (p.placing || p.mode || p.sel.length || p.tile >= 0) p.clear(); else this.onEsc(); return; }
    if (e.ctrlKey || e.metaKey) { const m = /^Digit([1-9])$/.exec(e.code); if (m) { e.preventDefault(); p.groups[+m[1]!] = p.units().map((u) => u.id); p.toast(`مجموعة ${m[1]}`); } return; }
    const d = /^Digit([1-9])$/.exec(e.code);
    if (d) { const g = (p.groups[+d[1]!] ?? []).filter((i) => p.sim.ent(i)); if (g.length) { const now = performance.now(), same = now - this.groupAt < 400; this.groupAt = now; p.set(g); if (same) { const u = p.sim.ent(g[0]!)!; this.w.look(u.x, u.y); } p.sfx.play('pick'); } return; }
    switch (e.code) { case 'Space': { e.preventDefault(); const a = h.alertPlace(); if (a) this.w.look(a.x, a.y); else this.onSelf(); break; } case 'Period': h.nextIdle(); break; case 'Comma': h.pickArmy(); break; case 'KeyH': this.onSelf(); break; case 'Equal': case 'NumpadAdd': this.w.zoomAt(innerWidth / 2, innerHeight / 2, 1.15); break; case 'Minus': case 'NumpadSubtract': this.w.zoomAt(innerWidth / 2, innerHeight / 2, 1 / 1.15); break; default: if (h.hotkey(e.code, e.shiftKey)) e.preventDefault(); }
  }
  /** once a frame: gliding, arrow keys, screen edges */
  frame(dt: number) {
    if (!this.play) return; let x = 0, y = 0; const k = this.keys, v = (dt * 0.95) / this.w.zoom;
    if (k.has('ArrowLeft')) x--; if (k.has('ArrowRight')) x++; if (k.has('ArrowUp')) y--; if (k.has('ArrowDown')) y++;
    if (this.mouse.over && !this.p.size && !document.querySelector('.modal') && matchMedia('(hover: hover)').matches) { const m = this.mouse; if (m.x <= 3) x--; if (m.x >= innerWidth - 4) x++; if (m.y <= 3) y--; if (m.y >= innerHeight - 4) y++; }
    if (x || y) this.w.pan(x * v, y * v);
    if (!this.p.size && (Math.abs(this.vel.x) > 0.2 || Math.abs(this.vel.y) > 0.2)) { this.w.pan((this.vel.x * dt) / 16, (this.vel.y * dt) / 16); const d = Math.exp(-dt / 170); this.vel.x *= d; this.vel.y *= d; }
  }
}
