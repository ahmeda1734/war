// Motion that never jumps. A thing keeps the speed it has: whatever it is told next starts from there, and the place it is going to may move meanwhile.
import * as THREE from 'three';

const V = () => new THREE.Vector3(); const a = V(), b = V(), u = V(); const s = new THREE.Quaternion();
/** What is left of the way, and of the first speed, when the share `k` of the time is over. Both come to rest without a knock. */
const left = (k: number) => 1 - k * k * k * (10 - k * (15 - 6 * k)), run = (k: number) => k * (1 - k * k * (6 - k * (8 - 3 * k)));
/** How much of the way is over at that share of the time. */
export const done = (k: number) => 1 - left(k);
/** 0 at both ends, 1 half way, and never a sudden start. */
export const hump = (k: number) => 16 * k * k * (1 - k) * (1 - k);
/** A turn as an arrow: the axis, as long as the angle. */
export const arrow = (q: THREE.Quaternion, out: THREE.Vector3) => { const l = Math.hypot(q.x, q.y, q.z), g = q.w < 0 ? -1 : 1; return out.set(q.x, q.y, q.z).multiplyScalar(l > 1e-9 ? (g * 2 * Math.atan2(l, Math.abs(q.w))) / l : 2 * g); };
export const unarrow = (r: THREE.Vector3, out: THREE.Quaternion) => { const l = r.length(); return l < 1e-9 ? out.identity() : out.setFromAxisAngle(u.copy(r).divideScalar(l), l); };
const under = (v: THREE.Vector3, most: number) => { const l = v.length(); return l > most ? v.multiplyScalar(most / l) : v; };

/** What the start of a way decides: how it bows, and which way round a big turn goes (the smaller answer wins). */
export interface Bow { (angle: number, way: number): THREE.Vector3 | null }
export class Glide {
  readonly p = V(); readonly q = new THREE.Quaternion(); /** speeds */ readonly v = V(); readonly w = V();
  private readonly x = V(); private readonly vx = V(); private readonly r = V(); private readonly vr = V(); private readonly bow = V(); private readonly land = V(); private readonly tp = V(); private readonly tq = new THREE.Quaternion(); private t = 1; private d = 1; private wake = 0;
  /** share of the way that is over */
  get k() { return this.wake ? 0 : Math.min(1, this.t / this.d); }
  get angle() { return this.r.length(); }
  set(p: THREE.Vector3, q: THREE.Quaternion) { this.p.copy(p); this.q.copy(q); this.v.set(0, 0, 0); this.w.set(0, 0, 0); this.t = this.d; this.wake = 0; }
  /** Somebody else moves it for now; only its speed is noted. */
  follow(dt: number, p: THREE.Vector3, q: THREE.Quaternion) { this.t = this.d; this.wake = 0; this.note(dt, p, q); }
  /** `land`: the speed it still has when it gets there, for a slap or a throw. */
  go(sec: number, land?: THREE.Vector3) { this.d = Math.max(0.02, sec); this.t = 0; this.wake = sec < 0.03 ? 3 : 2; if (land) this.land.copy(land); else this.land.set(0, 0, 0); }
  private note(dt: number, p: THREE.Vector3, q: THREE.Quaternion) { if (dt > 1e-5) { under(this.v.copy(p).sub(this.p).divideScalar(dt), 5); under(arrow(s.copy(this.q).invert().premultiply(q), this.w).divideScalar(dt), 22); } this.p.copy(p); this.q.copy(q); }
  /** One step towards a place that may itself be moving. */
  step(dt: number, P: THREE.Vector3, Q: THREE.Quaternion, bow?: Bow, odd?: (mid: THREE.Quaternion) => number) {
    if (dt <= 0) return; if (this.wake === 3) { this.set(P, Q); return; }
    // the first step only looks where the place is, the second one knows how fast it moves
    if (this.wake === 2) { this.wake = 1; this.t += dt; this.tp.copy(P); this.tq.copy(Q); this.p.addScaledVector(this.v, dt); this.q.premultiply(unarrow(a.copy(this.w).multiplyScalar(dt), s)).normalize(); return; }
    if (this.wake === 1) {
      this.wake = 0; this.d = Math.max(0.016, this.d - this.t); this.t = 0; this.x.copy(this.p).sub(this.tp); const far = this.x.length(); under(this.vx.copy(this.v).sub(under(a.copy(P).sub(this.tp).divideScalar(dt), 5)), (3 * far + 0.25) / this.d); arrow(s.copy(this.tq).invert().premultiply(this.q), this.r); const l = this.r.length();
      if (odd && l > 1.6) { const other = b.copy(this.r).multiplyScalar(1 - (2 * Math.PI) / l); const cost = (r: THREE.Vector3) => odd(unarrow(a.copy(r).multiplyScalar(0.5), s).multiply(this.tq)) + r.length() * 0.22; if (cost(other) < cost(this.r)) this.r.copy(other); }
      under(this.vr.copy(this.w).sub(under(arrow(s.copy(this.tq).invert().premultiply(Q), a).divideScalar(dt), 22)), (2 * this.r.length() + 0.6) / this.d); this.bow.copy(bow?.(this.r.length(), far) ?? a.set(0, 0, 0));
    }
    this.t += dt; const k = Math.min(1, this.t / this.d), A = left(k), B = run(k) * this.d;
    b.copy(P).addScaledVector(this.x, A).addScaledVector(this.vx, B).addScaledVector(this.bow, hump(k)).addScaledVector(this.land, -run(1 - k) * this.d); const q = unarrow(a.copy(this.r).multiplyScalar(A).addScaledVector(this.vr, B), new THREE.Quaternion()).multiply(Q); this.note(dt, b, q);
  }
}
export interface Place { p: THREE.Vector3; q: THREE.Quaternion }
/** What leads time: steps that come before anybody's hands are moved. */
interface Clock { before: Set<(t: number, dt: number) => void>; wait(sec: number): Promise<void> }
/** Leads one thing from place to place. Told something new on the way, it bends there without stopping; left alone, it may be moved by anybody. */
export class Lead {
  private readonly way = new Glide(); private to: Place | null = null; private readonly up = V(); private readonly bow: Bow = () => this.up; private readonly tick = (_t: number, dt: number) => { const { way: w, o } = this; if (!this.to) { w.follow(dt, o.position, o.quaternion); return; } w.step(dt, this.to.p, this.to.q, this.bow); o.position.copy(w.p); o.quaternion.copy(w.q); if (w.k >= 1) this.to = null; };
  constructor(private readonly clock: Clock, readonly o: THREE.Object3D) { this.way.set(o.position, o.quaternion); clock.before.add(this.tick); }
  /** `arc`: how much higher than a straight line, or which way it bows; `land`: how fast it still is at the end, 1 is its average speed. */
  go(p: THREE.Vector3, q: THREE.Quaternion, sec: number, arc: number | THREE.Vector3 = 0, land = 0) { this.to = { p: p.clone(), q: q.clone() }; if (typeof arc === 'number') this.up.set(0, arc, 0); else this.up.copy(arc); this.way.go(sec, land ? p.clone().sub(this.o.position).multiplyScalar(land / sec) : undefined); return this.clock.wait(sec); }
  jump(p: THREE.Vector3, q: THREE.Quaternion) { this.to = null; this.o.position.copy(p); this.o.quaternion.copy(q); this.way.set(p, q); }
  /** Wherever it is now, somebody else moves it. */
  free() { this.to = null; }
  stop() { this.clock.before.delete(this.tick); }
}
/** Several numbers that go somewhere together, as one glide. */
export class Run {
  private to: number[] | null = null; private x: number[] = []; private vx: number[] = []; private last: number[]; private v: number[]; private t = 0; private d = 1;
  constructor(public now: number[]) { this.last = [...now]; this.v = now.map(() => 0); }
  go(to: number[], sec: number) { this.to = [...to]; this.x = this.now.map((n, i) => n - to[i]!); this.d = sec; this.t = 0; const cap = (i: number) => (3 * Math.abs(this.x[i]!) + 0.1) / sec; this.vx = this.v.map((v, i) => Math.max(-cap(i), Math.min(cap(i), v))); }
  free() { this.to = null; }
  /** A cut: it was never anywhere else. */
  jump(to: number[]) { this.to = null; this.now = [...to]; this.last = [...to]; this.v = to.map(() => 0); }
  get busy() { return !!this.to; }
  step(dt: number) { if (dt <= 0) return; if (this.to) { this.t += dt; const k = Math.min(1, this.t / this.d), A = left(k), B = run(k) * this.d; this.now = this.to.map((to, i) => to + this.x[i]! * A + this.vx[i]! * B); if (k >= 1) this.to = null; } this.v = this.now.map((n, i) => (n - this.last[i]!) / dt); this.last = [...this.now]; }
}
/** One number that follows another like something heavy on a soft spring: it starts slowly, arrives slowly and never swings past. */
export class Follow { v = 0; constructor(public x = 0) {} step(dt: number, to: number, w: number) { const y = this.x - to, j = this.v + w * y, e = Math.exp(-w * dt); this.x = to + (y + j * dt) * e; this.v = (this.v - w * j * dt) * e; return this.x; } }
