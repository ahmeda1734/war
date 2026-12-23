// How a hand takes a thing, carries it and lets go of it. Nothing on this table may move without a hand on it.
import * as THREE from 'three';
import type { ItemId } from '../sim/rules.ts';
import type { Hand } from './keeper.ts';
import { ease, type Stage } from './stage.ts';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
/** Which way somebody sits: away from him, and to his right. */
export interface Dirs { away: THREE.Vector3; right: THREE.Vector3 }
export const dirs = (a: number): Dirs => ({ away: V(-Math.sin(a), 0, -Math.cos(a)), right: V(Math.cos(a), 0, -Math.sin(a)) });
/** A turn from where the thumb points and where the back of the hand faces. */
export const turn = (thumb: THREE.Vector3, back: THREE.Vector3) => { const x = thumb.clone().normalize(), y = back.clone().addScaledVector(x, -back.dot(x)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y))); };
/** Thumb up, as one holds a glass; `tip` leans its top towards the holder, `roll` turns the hand over, `swing` turns the fingers inwards, so that the wrist follows the arm. */
export const upright = (d: Dirs, side: 1 | -1, tip = 0, roll = 0, swing = 0.5) => turn(UP, d.right.clone().multiplyScalar(-side)).premultiply(new THREE.Quaternion().setFromAxisAngle(UP, -side * swing)).premultiply(new THREE.Quaternion().setFromAxisAngle(d.right, tip)).premultiply(new THREE.Quaternion().setFromAxisAngle(d.away, roll));
/** Palm down. */
export const palm = (d: Dirs, side: 1 | -1, tip = 0, swing = 0) => turn(d.right.clone().multiplyScalar(side), UP).premultiply(new THREE.Quaternion().setFromAxisAngle(UP, -side * swing)).premultiply(new THREE.Quaternion().setFromAxisAngle(d.right, tip));

/** Where each thing is taken: tall things around the middle, flat ones from above along `axis`. `s`: its size inside a fist. */
interface Grasp { at: [number, number, number]; tall?: true; axis?: 'x' | 'z'; s: number }
const GRASP: Record<ItemId, Grasp> = {
  tea: { at: [0, 0.040, 0], tall: true, s: 1.45 }, can: { at: [0, 0.036, 0], tall: true, s: 1.12 }, drug: { at: [0, 0.030, 0], tall: true, s: 1.5 }, cup: { at: [0, 0.030, 0], tall: true, s: 1.35 },
  eye: { at: [0.03, 0.004, -0.036], axis: 'x', s: 1.5 }, beads: { at: [-0.05, 0.004, 0], axis: 'z', s: 1.6 }, coin: { at: [0, 0.002, 0], axis: 'x', s: 1.5 }, dice: { at: [0.01, 0.010, 0.004], axis: 'x', s: 1.2 }, domino: { at: [0, 0.006, 0], axis: 'x', s: 1.5 },
  hook: { at: [-0.036, 0.0105, 0], axis: 'z', s: 1.7 }, spoon: { at: [-0.034, 0.006, 0], axis: 'x', s: 1.7 }, smoke: { at: [0.004, 0.0105, 0], axis: 'x', s: 1.6 }, saw: { at: [0.004, 0.0058, -0.028], axis: 'z', s: 3.1 },
};
/** One thing in one hand. `g` is where the hand is; the thing keeps its place inside it until told otherwise. */
export class Held {
  readonly g = new THREE.Object3D(); private readonly off = { p: V(), q: new THREE.Quaternion() }; private on = false; private readonly tick = () => { if (this.on) this.follow(); };
  private constructor(private readonly stage: Stage, readonly hand: Hand, readonly o: THREE.Object3D, readonly d: Dirs) { stage.scene.add(this.g); }
  /** The hand goes there open, closes, and from then on the thing is in it. */
  static async take(stage: Stage, hand: Hand, o: THREE.Object3D, id: ItemId, d: Dirs, sec: number): Promise<Held> {
    const h = new Held(stage, hand, o, d), k = GRASP[id], s = o.scale.x; const at = V(...k.at).multiplyScalar(s).applyQuaternion(o.quaternion).add(o.position); let q: THREE.Quaternion;
    if (k.tall) q = upright(d, hand.side); else { const x = V(k.axis === 'x' ? 1 : 0, 0, k.axis === 'z' ? 1 : 0).applyQuaternion(o.quaternion); const want = d.right.clone().multiplyScalar(hand.side); if (x.dot(want) < 0) x.negate(); x.lerp(want, 0.25); q = turn(x, UP); at.y += 0.045; }
    h.g.position.copy(at); h.g.quaternion.copy(q); hand.take(h.g, sec); await stage.wait(sec * 0.86); h.off.q.copy(q).invert().multiply(o.quaternion); h.off.p.copy(o.position).sub(at).applyQuaternion(q.clone().invert());
    // it comes to its real size on the way up, around the place where it is held
    h.on = true; stage.ticks.add(h.tick); const p0 = h.off.p.clone(), c = V(...k.at).applyQuaternion(h.off.q); const goal = k.tall ? c.clone().multiplyScalar(-k.s) : c.clone().multiplyScalar(-k.s).add(V(0, -0.028, 0)); void stage.tween(0.35, (t) => { if (!h.on) return; o.scale.setScalar(s + (k.s - s) * t); h.off.p.lerpVectors(p0, goal, t); }); return h;
  }
  private follow() { this.o.quaternion.copy(this.g.quaternion).multiply(this.off.q); this.o.position.copy(this.off.p).applyQuaternion(this.g.quaternion).add(this.g.position); }
  /** Carries it. `arc`: how much higher than a straight line. */
  async to(p: THREE.Vector3, q: THREE.Quaternion, sec: number, arc = 0.03, e = ease.io) { const a = this.g.position.clone(), b = this.g.quaternion.clone(); await this.stage.tween(sec, (k) => { this.g.position.lerpVectors(a, p, k); this.g.position.y += Math.sin(k * Math.PI) * arc; this.g.quaternion.slerpQuaternions(b, q, k); }, e); }
  /** Changes how it lies in the hand: place and turn as seen from the fist. */
  async shift(p: THREE.Vector3, q: THREE.Quaternion | null, sec: number) { const a = this.off.p.clone(), b = this.off.q.clone(); await this.stage.tween(sec, (k) => { this.off.p.lerpVectors(a, p, k); if (q) this.off.q.slerpQuaternions(b, q, k); }); }
  get inside() { return this.off; }
  /** Another hand takes over: the thing is no longer led by this one. */
  release() { this.on = false; this.stage.ticks.delete(this.tick); this.stage.scene.remove(this.g); }
  /** Down below the edge of the table and out of the game. */
  async stow(p: THREE.Vector3, sec = 0.4) { await this.to(p, palm(this.d, this.hand.side, -0.3), sec, 0.02); this.release(); this.stage.scene.remove(this.o); }
}
