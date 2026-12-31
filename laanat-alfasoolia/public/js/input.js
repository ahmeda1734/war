// One finger: hold to fill the belly, pull to tilt, let go to fire. Several fingers work too: each holds its own seat.
const REACH = 62; // so many points of pulling tilt it all the way
export class Input {
  /** pick(x, y) -> seat or null; game: { press, aim, release, cancel } */
  constructor(pad, { pick, press, aim, release, cancel, first }) {
    this.on = true; this.held = new Map(); this.go = { pick, press, aim, release, cancel }; const at = (e) => this.held.get(e.pointerId);
    pad.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return; e.preventDefault(); first?.(); if (!this.on) return; const seat = pick(e.clientX, e.clientY); if (seat === null || [...this.held.values()].some((h) => h.seat === seat)) return;
      try { pad.setPointerCapture(e.pointerId); } catch { /* a finger that is already gone */ } const h = { seat, x: e.clientX, y: e.clientY, aim: { x: 0, y: 0 }, live: false, from: performance.now(), pulled: 0 }; this.held.set(e.pointerId, h); h.live = press(seat, 0, 0);
    });
    pad.addEventListener('pointermove', (e) => {
      const h = at(e); if (!h) return; let dx = e.clientX - h.x, dy = e.clientY - h.y; const l = Math.hypot(dx, dy); if (l > REACH * 1.25) { const k = 1 - (REACH * 1.25) / l; h.x += dx * k; h.y += dy * k; dx = e.clientX - h.x; dy = e.clientY - h.y; } // the middle follows, so turning back is felt at once
      h.aim = { x: dx / REACH, y: -dy / REACH }; h.pulled = Math.max(h.pulled, l / REACH); if (h.live) aim(h.seat, h.aim.x, h.aim.y);
    });
    const end = (e, fire) => { const h = at(e); if (!h) return; this.held.delete(e.pointerId); if (h.live) { if (fire) release(h.seat, h); else cancel(h.seat); } };
    pad.addEventListener('pointerup', (e) => end(e, true)); pad.addEventListener('pointercancel', (e) => end(e, false)); pad.addEventListener('contextmenu', (e) => e.preventDefault());
    for (const k of ['touchstart', 'touchmove', 'gesturestart', 'dblclick']) document.addEventListener(k, (e) => { if (e.target.closest?.('#pad,#view,.hud')) e.preventDefault(); }, { passive: false });
    addEventListener('blur', () => this.drop()); document.addEventListener('visibilitychange', () => document.hidden && this.drop());
    this.keys = new Map(); const WAY = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, 1], KeyS: [0, -1], KeyA: [-1, 0], KeyD: [1, 0], Space: [0, 0] };
    addEventListener('keydown', (e) => { const w = WAY[e.code]; if (!w || e.repeat || !this.on || /input/i.test(e.target.tagName)) return; e.preventDefault(); first?.(); const seat = this.keySeat?.(w[0], w[1]); if (seat === null || seat === undefined || this.held.has(e.code)) return; const h = { seat, aim: { x: w[0], y: w[1] }, live: press(seat, w[0], w[1]), from: performance.now(), pulled: 1 }; this.held.set(e.code, h); });
    addEventListener('keyup', (e) => { const h = this.held.get(e.code); if (!h) return; this.held.delete(e.code); if (h.live) release(h.seat, h); });
  }
  /** a finger that came down a moment too early is not lost: it starts as soon as the seat may */
  tick() { for (const h of this.held.values()) if (!h.live && this.on) h.live = this.go.press(h.seat, h.aim.x, h.aim.y); }
  /** the belly was emptied without the finger (burst, fell, hot): the same finger may start again after a moment */
  lost(seat) { for (const h of this.held.values()) if (h.seat === seat) { h.live = false; h.from = performance.now(); } }
  drop() { for (const h of this.held.values()) if (h.live) this.go.cancel(h.seat); this.held.clear(); }
  of(seat) { for (const h of this.held.values()) if (h.seat === seat) return h; return null; }
}
