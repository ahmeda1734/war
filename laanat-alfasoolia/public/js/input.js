// One finger: down = gas for as long as it stays, sliding = the animal walks along the ring after the finger. No arrow, no waiting.
// The finger holds the animal like a bead: where it came down stands for the place where the animal sits, and from there it is pulled about.
const REACH = 58; // so many points of finger are one radius of the ring
export class Input {
  /** pick(x, y) -> seat or null; place(seat) -> where its bottom is on the glass (0 right, a quarter turn = up); press(seat, want|null), aim(seat, want), release(seat, how), cancel(seat) */
  constructor(pad, { pick, place, press, aim, release, cancel, first }) {
    this.on = true; this.held = new Map(); this.go = { pick, place, press, aim, release, cancel }; const at = (e) => this.held.get(e.pointerId);
    pad.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return; e.preventDefault(); first?.(); if (!this.on) return; const seat = pick(e.clientX, e.clientY); if (seat === null || [...this.held.values()].some((h) => h.seat === seat)) return;
      try { pad.setPointerCapture(e.pointerId); } catch { /* a finger that is already gone */ } const h = this.#down(seat); h.x = e.clientX; h.y = e.clientY; this.held.set(e.pointerId, h); h.live = press(seat, null);
    });
    pad.addEventListener('pointermove', (e) => { const h = at(e); if (!h) return; this.#pull(h, e.clientX - h.x, h.y - e.clientY); h.x = e.clientX; h.y = e.clientY; });
    const end = (e, fine) => { const h = at(e); if (!h) return; this.held.delete(e.pointerId); if (h.live) { if (fine) release(h.seat, h); else cancel(h.seat); } };
    pad.addEventListener('pointerup', (e) => end(e, true)); pad.addEventListener('pointercancel', (e) => end(e, false)); pad.addEventListener('contextmenu', (e) => e.preventDefault());
    for (const k of ['touchstart', 'touchmove', 'gesturestart', 'dblclick']) document.addEventListener(k, (e) => { if (e.target.closest?.('#pad,#view,.hud')) e.preventDefault(); }, { passive: false });
    addEventListener('blur', () => this.drop()); document.addEventListener('visibilitychange', () => document.hidden && this.drop());
    this.#keys(first);
  }
  #down(seat) { const a = this.go.place(seat); return { seat, x: 0, y: 0, a0: a, px: Math.cos(a), py: Math.sin(a), want: null, moved: 0, live: false, from: performance.now(), last: 0 }; }
  /** the finger slid by so many points, right and up */
  #pull(h, dx, dy) {
    h.moved += Math.hypot(dx, dy); h.px += dx / REACH; h.py += dy / REACH; const l = Math.hypot(h.px, h.py); if (l > 1.3) { h.px *= 1.3 / l; h.py *= 1.3 / l; } // the middle comes along: turning back is felt at once
    if (h.moved < 5 || l < 0.22) return; h.want = Math.atan2(h.py, h.px); if (h.live) this.go.aim(h.seat, h.want);
  }
  /** a keyboard: space holds; an arrow says where the raft should go, so the animal walks to the other side */
  #keys(first) {
    const WAY = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, 1], KeyS: [0, -1], KeyA: [-1, 0], KeyD: [1, 0], Space: [0, 0] }, down = new Set(); let h = null;
    const wish = () => { let x = 0, y = 0; for (const c of down) { x += WAY[c][0]; y += WAY[c][1]; } return x || y ? Math.atan2(-y, -x) : null; };
    addEventListener('keydown', (e) => { if (!WAY[e.code] || !this.on || /input/i.test(e.target.tagName)) return; e.preventDefault(); if (e.repeat) return; first?.(); down.add(e.code); const w = wish(); if (h && this.held.has('keys')) { if (w !== null) { h.want = w; if (h.live) this.go.aim(h.seat, w); } return; } const seat = this.go.pick(null, null); if (seat === null || [...this.held.values()].some((q) => q.seat === seat)) return; h = this.#down(seat); h.want = w; this.held.set('keys', h); h.live = this.go.press(seat, w); });
    addEventListener('keyup', (e) => { if (!down.delete(e.code)) return; if (!h || !this.held.has('keys')) return; if (down.size) { const w = wish(); if (w !== null) { h.want = w; if (h.live) this.go.aim(h.seat, w); } return; } this.held.delete('keys'); if (h.live) this.go.release(h.seat, h); h = null; }); this.lift = () => down.clear();
  }
  /** a finger that came down a moment too early is not lost: it starts as soon as the seat may */
  tick() { for (const h of this.held.values()) if (!h.live && this.on) { h.live = this.go.press(h.seat, h.want); if (h.live && h.want !== null) this.go.aim(h.seat, h.want); } }
  /** the gas stopped without the finger (bang, fell in, carried back): the same finger may go on after a moment */
  lost(seat) { for (const h of this.held.values()) if (h.seat === seat) { h.live = false; h.from = performance.now(); } }
  drop() { for (const h of this.held.values()) if (h.live) this.go.cancel(h.seat); this.held.clear(); this.lift?.(); }
  of(seat) { for (const h of this.held.values()) if (h.seat === seat) return h; return null; }
}
