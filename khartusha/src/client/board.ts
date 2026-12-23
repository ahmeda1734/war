// Turns what happened into what is seen: who reaches for what, where the camera looks, how long the silence is.
import * as THREE from 'three';
import type { Event, ItemId, Kind, View } from '../sim/rules.ts';
import { pace } from '../shared/pace.ts';
import type { Fx } from './fx.ts';
import { CUT, gun as makeGun, shell, shellTray, type Gun } from './gun.ts';
import { LOOKS, SIT, namePlate, person, type Person } from './keeper.ts';
import { boxGeo, mesh, paint, pbr, put, settled } from './kit.ts';
import { SAW, istikan, item, narghile } from './props.ts';
import type { Sound } from './sound.ts';
import { Held, dirs, palm, turn, upright } from './hands.ts';
import { ease, type Shot, type Stage, type V3 } from './stage.ts';
import { DIST, TY, glassSpot, itemSpot, oval, seatAngle } from './table.ts';
import { ITEM, KIND, ORD, ROUND, USED, num } from './text.ts';

export interface Hud { say(html: string, sec?: number): void; banner(title: string, sub: string, sec: number): void; reveal(kind: Kind | null, text: string): void; tied(on: boolean): void; hush(on: boolean): void }
interface Glass { root: THREE.Group; full: THREE.Group; empty: THREE.Group; state: 0 | 1 | 2 }
export interface Thing { id: ItemId; o: THREE.Object3D; slot: number }
export interface SeatObj { i: number; name: string; a: number; me: boolean; p: Person; glasses: Glass[]; items: Thing[]; plate: THREE.Group; smoke: (() => void) | null; beads: THREE.Object3D | null; dead: boolean; lives: number }
interface Pose { p: THREE.Vector3; q: THREE.Quaternion }
export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z); const Y = V(0, 1, 0);
const LIE = new THREE.Quaternion().setFromAxisAngle(Y, 0.30).multiply(new THREE.Quaternion().setFromAxisAngle(V(1), -Math.PI / 2));
const REST: Pose = { p: V(-0.02, TY + 0.034, -0.045), q: LIE };
const point = (from: THREE.Vector3, to: THREE.Vector3, roll = 0): Pose => { const x = to.clone().sub(from).normalize(), z = x.clone().cross(Y).normalize(), y = z.clone().cross(x); return { p: from, q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)).multiply(new THREE.Quaternion().setFromAxisAngle(V(1), roll)) }; };

/** Your eyes when you bend over the table. */
const OVER: Shot = { p: [0, 1.60, 0.66], t: [0.02, 0.78, -0.10], f: 60 };

export class Board {
  seats: SeatObj[] = []; readonly gun: Gun; readonly hold = new THREE.Group(); you = 0; n = 2; armed = false; private hot = false; private shake = 0; private readonly protos = new Map<ItemId, THREE.Object3D>(); private root = new THREE.Group(); private arrows: THREE.Group | null = null;
  /** the item the player touched, so that very one is used */ prefer: Thing | null = null; private gen = 0; private dirNow: 1 | -1 = 1;
  constructor(readonly stage: Stage, readonly fx: Fx, readonly sfx: Sound, readonly hud: Hud) {
    this.gun = makeGun(); this.gun.root.scale.setScalar(1.08); this.hold.add(this.gun.root); this.hold.position.copy(REST.p); this.hold.quaternion.copy(REST.q); stage.add(this.hold); stage.scene.add(this.root);
    stage.ticks.add((t, dt) => { this.shake = Math.max(0, this.shake - dt * 1.6); const k = this.shake; this.gun.root.position.set(0, Math.sin(t * 57) * 0.004 * k, Math.sin(t * 71) * 0.004 * k); for (const s of this.seats) if (s.p.root.visible) s.p.tick(t, dt); });
  }
  async preload(ids: readonly ItemId[]) { await Promise.all(ids.map(async (id) => { const o = await item(id); this.protos.set(id, o); })); }
  thing(id: ItemId): THREE.Object3D { const o = new THREE.Group(); o.add(this.protos.get(id)!.clone(true)); return this.stage.add(o); }

  /** Everything that will ever burn, break or shine is drawn once behind the curtain, so nothing stutters later. */
  async warm() { const at = V(0, 1.2, -0.6); this.fx.blast(at, V(1), true); this.fx.smash(at); const things = [...this.protos.values()].map((o) => { const c = o.clone(true); c.position.copy(at); return c; }); for (const k of ['live', 'blank'] as const) things.push(shell(k)); this.stage.scene.add(...things); await this.stage.renderer.compileAsync(this.stage.scene, this.stage.camera); this.stage.render(0.016); this.stage.scene.remove(...things); }

  // ---- setting the table --------------------------------------------------------------------------
  async setup(names: string[], looks: number[], you: number) {
    const gen = ++this.gen; this.clear(); this.you = you; this.n = names.length; this.stage.seat(this.n); const wide = 0.82 * (oval(this.n)[0] - 1); const list: SeatObj[] = [];
    for (let i = 0; i < names.length; i++) {
      const a = seatAngle(i, you, names.length), me = i === you; const p = await this.body(looks[i]! % LOOKS.length, me); await settled(); if (gen !== this.gen) return; this.fresh(p, me); p.root.position.set(Math.sin(a) * (DIST + wide * Math.abs(Math.sin(a))), 0, Math.cos(a) * DIST); p.root.rotation.y = a + Math.PI; this.keep(p.root);
      const plate = new THREE.Group(); { const f = namePlate(names[i]!); f.position.y = 0.030; f.rotation.x = -0.42; plate.add(f, mesh(boxGeo(0.20, 0.012, 0.034), pbr('dark_wood', 4, 6, { color: 0x4a382e, metal: 0 }), 0, 0.006, -0.002)); } const pr = 0.520; plate.position.set(Math.sin(a) * pr, TY, Math.cos(a) * pr); plate.scale.setScalar(1.6); plate.visible = !me && !!names[i]; plate.rotation.y = me ? 0 : Math.atan2(-plate.position.x, 1.3 - plate.position.z); this.keep(plate);
      const s: SeatObj = { i, name: esc(names[i]!), a, me, p, glasses: [], items: [], plate, smoke: null, beads: null, dead: false, lives: 0 }; list.push(s); if (me) { p.root.visible = false; this.lap(s, 0); }
      for (let g = 0; g < 5; g++) { const q = glassSpot(g, this.n), root = new THREE.Group(), full = istikan(true), empty = istikan(false); root.add(full, empty); this.spot(root, a, q.x, q.z, q.turn, q.s); if (!me) this.sit(s); root.visible = false; this.keep(root); s.glasses.push({ root, full, empty, state: 0 }); }
    }
    this.seats = list; if (this.n > 2) { this.arrows = this.dirMark(); this.keep(this.arrows); }
    if (this.n < 3) { const N = narghile(0x5a1616, [[0.13, 0.33, 0.02], [0.17, 0.18, 0.09], [0.12, 0.04, 0.17], [0.0, 0.012, 0.20], [-0.13, 0.012, 0.13], [-0.10, 0.012, -0.10], [0.06, 0.02, -0.15]], 11); put(N.root, 0.735, 0, -0.93, Math.PI, 1.52); this.keep(N.root); }
  }
  /** Bodies are heavy to make, so each is made once and sits down again. */
  private readonly bodies = new Map<string, Promise<Person>>();
  private body(look: number, me: boolean) { const k = `${look}${me ? 'me' : ''}`; let p = this.bodies.get(k); if (!p) { p = person(LOOKS[look]!, look * 3 + 1, me); this.bodies.set(k, p); } return p; }
  private fresh(p: Person, me: boolean) { p.root.visible = true; p.face.visible = true; Object.assign(p.pose, SIT(), me ? {} : { lean: 0.13 }); Object.assign(p.now, p.pose); p.speed = 5; p.hands.L.rest(0); p.hands.R.rest(0); }
  private keep(o: THREE.Object3D) { this.stage.add(o); this.root.add(o); }
  clear() { for (const s of this.seats) { if (s.dead) this.revive(s); s.smoke?.(); for (const t of s.items) this.stage.scene.remove(t.o); if (s.beads) this.stage.scene.remove(s.beads); s.plate.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | THREE.Material[] | undefined; if (Array.isArray(m)) for (const q of new Set(m)) { (q as THREE.MeshStandardMaterial).map?.dispose(); q.dispose(); } }); } this.seats = []; this.root.clear(); this.arrows = null; this.lay(0); this.hot = false; this.gun.saw(false); this.armed = false; this.holder = null; this.held?.release(); this.held = null; }
  private spot(o: THREE.Object3D, a: number, x: number, z: number, turn: number, s: number) { if (this.n > 2) z += 0.82 * (oval(this.n)[0] - 1) * Math.abs(Math.sin(a)); o.position.copy(V(x, TY + 0.001, z).applyAxisAngle(Y, a)); o.rotation.set(0, a + turn, 0); o.scale.setScalar(s); }
  /** Which way the turn goes, painted on the wood. */
  private dirMark(): THREE.Group { const t = paint(1024, 1024, (c, w) => { c.clearRect(0, 0, w, w); c.translate(w / 2, w / 2); c.strokeStyle = c.fillStyle = 'rgba(214,190,140,.8)'; c.lineWidth = 9; for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * Math.PI / 2 + 0.5); c.beginPath(); c.arc(0, 0, w * 0.47, 0.1, 0.62); c.stroke(); const a = 0.1, x = Math.cos(a) * w * 0.47, y = Math.sin(a) * w * 0.47; c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(-24, 14); c.lineTo(2, -34); c.lineTo(24, 16); c.fill(); c.restore(); } }); const g = new THREE.Group(); const m = mesh(new THREE.PlaneGeometry(0.86, 0.86).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, roughness: 1, side: THREE.DoubleSide }), 0, TY + 0.0016, 0, false); g.add(m); return g; }

  /** Puts everything where the view says it is, without a story. */
  snap(v: View) {
    v.seats.forEach((q, i) => { const s = this.seats[i]; if (!s) return; this.count(s, q.lives, q.max);
      const want = [...q.items]; for (const t of [...s.items]) { const k = want.indexOf(t.id); if (k < 0) this.toss(s, t); else want.splice(k, 1); } for (const id of want) this.give(s, id);
      if (q.hidden && !s.smoke) this.veil(s); if (!q.hidden && s.smoke) { s.smoke(); s.smoke = null; } if (q.tied && !s.beads) this.tie(s); if (!q.tied) this.untie(s); if (s.me) this.hud.tied(q.tied);
      if (q.lives <= 0 && !s.dead) { s.dead = true; if (!s.me) { this.slump(s); s.p.face.visible = false; } } if (q.lives > 0 && s.dead) this.revive(s); });
    if (this.hot !== v.hot) { this.hot = v.hot; this.gun.saw(v.hot); } this.turnArrows(v.dir, 0); if (v.round >= 0) { const on = v.round % 2 === 0; if (this.stage.isNight === on) this.stage.power(on); }
  }
  private turnArrows(dir: 1 | -1, sec: number) { if (!this.arrows || (dir === this.dirNow && sec)) return; this.dirNow = dir; const m = this.arrows.children[0]!; const to = dir > 0 ? 1 : -1, from = m.scale.x; void this.stage.tween(sec, (k) => { m.scale.x = from + (to - from) * k; this.arrows!.rotation.y = k * Math.PI * 2 * to; }); }
  private count(s: SeatObj, lives: number, max: number) { s.lives = lives; s.glasses.forEach((g, i) => { g.root.visible = i < max; const st = i >= max ? 0 : i < lives ? 1 : 2; g.state = st; g.full.visible = st === 1; g.empty.visible = st === 2; }); }
  private free(s: SeatObj) { let i = 0; while (s.items.some((t) => t.slot === i)) i++; return i; }
  private give(s: SeatObj, id: ItemId): Thing { const slot = this.free(s), t: Thing = { id, o: this.thing(id), slot }; const q = itemSpot(slot, this.n); this.spot(t.o, s.a, q.x, q.z, q.turn, q.s); s.items.push(t); return t; }
  private toss(s: SeatObj, t: Thing) { s.items = s.items.filter((x) => x !== t); this.stage.scene.remove(t.o); }
  /** Everybody leans in a little: the table is what matters. */
  private lap(s: SeatObj, sec: number) { for (const h of [s.p.hands.L, s.p.hands.R]) h.rest(sec, V(h.side * 0.24, 0.42, 0.25)); }

  // ---- places for the camera ----------------------------------------------------------------------
  get wide(): Shot { return this.n > 2 ? { p: [0, 1.90, 1.24], t: [0, 0.80, -0.14], f: 59 } : { p: [0, 1.79, 1.18], t: [0, 0.82, -0.23], f: 60 }; }
  private head(s: SeatObj): THREE.Vector3 { if (s.me) return V(0, 1.42, 1.02); s.p.head.updateWorldMatrix(true, false); return s.p.head.localToWorld(V(0, 0.10, 0.10)); }
  private chest(s: SeatObj) { const h = this.head(s); h.y -= 0.22; return h; }
  /** The table; while somebody else thinks, the eye drifts up to his face. */
  /** While you lean over the table your eyes go with you; the way home waits for that. */
  private bending: Promise<void> | null = null;
  async home(sec = 0.9, who?: SeatObj): Promise<void> {
    while (this.bending) await this.bending; const w = this.wide; if (!who || who.me || this.seats[this.you]?.dead) return this.stage.go(w, sec); const x = Math.sin(who.a); return this.stage.go({ p: [x * 0.10, w.p[1] - 0.10, w.p[2] - 0.02], t: [x * 0.22, w.t[1] + 0.13, w.t[2] - 0.04], f: w.f - 4 }, sec); }
  private watch(a: SeatObj, b: SeatObj, sec: number) { const m = this.head(a).lerp(this.head(b), 0.5); return this.stage.go({ p: [-m.x * 0.35, 1.62, 1.22], t: [m.x * 0.95, 1.22, m.z * 0.9], f: a === b ? 40 : 46, roll: 0.02 }, sec); }

  // ---- the gun ------------------------------------------------------------------------------------
  private gunTo(to: Pose, sec: number, e = ease.io, lift = 0) { const p = this.hold.position.clone(), q = this.hold.quaternion.clone(); return this.stage.tween(sec, (k) => { this.hold.position.lerpVectors(p, to.p, k); this.hold.position.y += Math.sin(Math.min(1, k) * Math.PI) * lift; this.hold.quaternion.slerpQuaternions(q, to.q, k); }, e); }
  private lay(sec: number) { if (!sec) { this.hold.position.copy(REST.p); this.hold.quaternion.copy(REST.q); return Promise.resolve(); } return this.gunTo(REST, sec, ease.io, 0.05); }
/** Hands move along the gun to where one shoots from. */
  private grip(s: SeatObj, sec: number) { s.p.root.visible = true; s.p.hands.R.take(this.gun.grip.R, sec); s.p.hands.L.take(this.gun.grip.L, sec * 1.15); this.holder = s; }
  private holder: SeatObj | null = null;
  /** Is the muzzle to his right? Then his right hand is at the stock with its thumb inwards; whoever sits opposite sees it the other way round. */
  private muzzleRight(s: SeatObj, q = this.hold.quaternion) { return V(1).applyQuaternion(q).dot(dirs(s.a).right) > 0; }
  /** Arms never cross: with the muzzle to his right he either lifts it with the right hand alone (to shoot), or holds the stock in the left hand and the pump in the right one (to look at it). */
  private onTable(s: SeatObj, sec: number, look: boolean, q?: THREE.Quaternion) {
    const g = this.gun.grip, { L, R } = s.p.hands; if (!this.muzzleRight(s, q)) { R.take(g.stock, sec); L.take(g.pump, sec * 1.08); } else if (look) { L.take(g.stock, sec); R.take(g.pump, sec * 1.08); } else { R.take(g.tableR, sec); if (L.grab) this.relax(s, L, sec); }
  }
  private relax(s: SeatObj, h: Person['hands']['L'], sec: number) { h.rest(sec, s.me ? V(h.side * 0.24, 0.42, 0.25) : undefined); }
  /** Leans over the table and puts both hands on the gun where it lies. */
  private async reach(s: SeatObj, sec = 0.42, look = false) { if (this.holder === s) return; if (this.stowing) await this.stowing; s.p.root.visible = true; if (s.me) void this.stage.go(OVER, sec); this.lunge(s, s.me ? 0.85 : 1, sec); this.onTable(s, sec, look); const g = ++this.grabs; await this.stage.wait(sec * 1.1); if (g !== this.grabs) return; this.holder = s; this.sfx.play('lift', this.hold.position); }
  /** Where somebody sits. */
  private chair(s: SeatObj) { const w = Math.abs(Math.sin(s.a)); return V(Math.sin(s.a) * (DIST + 0.82 * (oval(this.n)[0] - 1) * w), 0, Math.cos(s.a) * DIST); }
  /** How far somebody bends over the table: 0 sits, 1 reaches the middle. Your own body only has to bring its arms. */
  private lunge(s: SeatObj, k: number, sec: number) {
    if (s.me) this.sit(s, { lean: 0.16 + 0.24 * k }, 9); else this.sit(s, { lean: 0.13 + 0.50 * k, nod: -0.30 * k }, 3.6 / Math.max(0.2, sec));
    const from = s.p.root.position.clone(), to = this.chair(s).addScaledVector(dirs(s.a).away, (s.me ? 0.26 : 0.13) * k); const g = (this.slides.get(s) ?? 0) + 1; this.slides.set(s, g); void this.stage.tween(sec, (t) => { if (this.slides.get(s) === g) s.p.root.position.lerpVectors(from, to, t); });
  }
  private readonly slides = new WeakMap<SeatObj, number>();
  private letGo(s: SeatObj, sec: number) { if (this.holder === s) this.holder = null; if (s.me) { this.lunge(s, 0, sec); this.lap(s, sec); void this.stage.wait(sec).then(() => { if (!s.p.hands.R.grab && !s.p.hands.L.grab) s.p.root.visible = false; }); } else { this.lunge(s, 0, sec); s.p.hands.R.rest(sec); s.p.hands.L.rest(sec); } }
  private sit(s: SeatObj, o: Partial<ReturnType<typeof SIT>> = {}, speed = 5) { Object.assign(s.p.pose, SIT(), s.me ? {} : { lean: 0.13 }, o); s.p.speed = speed; }
  /** Yaw, in the figure's own frame, towards a point. */
  private yaw(s: SeatObj, to: THREE.Vector3) { const l = s.p.root.worldToLocal(to.clone()); return Math.atan2(l.x, l.z); }
  private aimAt(s: SeatObj, to: THREE.Vector3): { pose: Pose; yaw: number } { const y = this.yaw(s, to); s.p.root.updateMatrixWorld(); const from = s.p.root.localToWorld((s.me ? V(-0.15, 1.27, 0.24) : V(-0.070, 1.235, 0.42)).applyAxisAngle(Y, y * 0.9)); return { pose: point(from, to, s.me ? 0 : -0.10), yaw: y }; }
  private atSelf(s: SeatObj): Pose { if (s.me) return point(V(0.07, 1.00, 0.30), V(0, 1.47, 1.02)); s.p.root.updateMatrixWorld(); return point(s.p.root.localToWorld(V(-0.03, 1.02, 0.665)), s.p.root.localToWorld(V(0, 1.42, 0.20))); }
  private kick(sec: number, big: boolean) { const p = this.hold.position.clone(), q = this.hold.quaternion.clone(); const back = V(-1).applyQuaternion(q), up = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), big ? 0.62 : 0.40); void this.stage.tween(sec, (k) => { const e = Math.min(1, k * 9) * (1 - k) ** 2.2; this.hold.position.copy(p).addScaledVector(back, 0.13 * e); this.hold.quaternion.copy(q).slerp(q.clone().multiply(up), e); }, ease.line); }
  private muzzle() { this.gun.muzzle.updateWorldMatrix(true, false); const at = this.gun.muzzle.getWorldPosition(V()); const dir = V(1).applyQuaternion(this.hold.quaternion); return { at, dir }; }
  /** The player lifted it and is choosing. */
  async arm(on: boolean) { const s = this.seats[this.you]; if (!s || on === this.armed) return; this.armed = on; const g = ++this.arming; if (on) { await this.reach(s, 0.3); if (g !== this.arming) return; void this.home(0.5); this.lunge(s, 0.1, 0.5); this.grip(s, 0.34); await this.gunTo({ p: V(0.13, 1.06, 0.50), q: point(V(), V(-0.15, 0.10, -1)).q }, 0.48, ease.io, 0.03); } else await this.down(s, 0.45); }
  private arming = 0;
  /** Lays it back in the middle, hands on it to the end. */
  private grabs = 0;
  private async down(s: SeatObj, sec: number, look = false) {
    this.grabs++;
    let free = () => {}; if (s.me) { this.bending = new Promise((ok) => { free = () => { this.bending = null; ok(); }; }); void this.stage.go(OVER, sec * 0.9); }
    const g = this.gunTo(REST, sec, ease.io, 0.04); this.lunge(s, s.me ? 0.85 : 1, sec * 0.8); await this.stage.wait(sec * 0.35); if (this.holder === s) this.onTable(s, sec * 0.5, look, REST.q); await g; this.sfx.play('put', REST.p); this.letGo(s, 0.45); if (!s.me && !s.dead) this.sit(s); free(); if (s.me) void this.home(0.6);
  }
  private async rack(sec = 0.34) { this.sfx.play('pump', this.hold.position); const p = this.gun.pump; await this.stage.tween(sec, (k) => { p.position.x = -0.075 * Math.sin(k * Math.PI); }); p.position.x = 0; }

  // ---- what lies under a finger ---------------------------------------------------------------------
  get me() { return this.seats[this.you]; }
  /** Where to put the words that belong to a thing: just below it on the page. */
  under(t: Thing) { const s = this.me!; const p = t.o.position.clone().add(V(0, 0, 0.062 * (this.n < 3 ? 1 : 0.8)).applyAxisAngle(Y, s.a)); return this.stage.screen(p); }
  over(i: number) { const s = this.seats[i]!; const p = this.head(s); p.y -= 0.02; return this.stage.screen(p); }
  /** The nearest thing to a point of the page: an item of anybody, or the gun. */
  touch(x: number, y: number): { t: Thing; seat: number } | 'gun' | null {
    let best: { t: Thing; seat: number } | 'gun' | null = null, bd = innerHeight * 0.085; for (const s of this.seats) for (const t of s.items) { const p = this.stage.screen(t.o.position.clone().add(V(0, 0.02, 0))); const d = Math.hypot(p.x - x, p.y - y) * (s.me ? 1 : 1.6); if (d < bd) { bd = d; best = { t, seat: s.i }; } }
    const a = this.stage.screen(this.hold.localToWorld(V(-0.48))), b = this.stage.screen(this.hold.localToWorld(V(0.56))); const l = Math.max(1, (b.x - a.x) ** 2 + (b.y - a.y) ** 2), k = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / l)); const d = Math.hypot(a.x + (b.x - a.x) * k - x, a.y + (b.y - a.y) * k - y); if (d < Math.min(bd, innerHeight * 0.075)) best = 'gun'; return best;
  }

  // ---- one event ----------------------------------------------------------------------------------
  /** `next`: what follows in the same step, so a last shot is not shown as a wound. */
  async play(e: Event, next: Event[]): Promise<void> {
    const S = this.seats, st = this.stage; const who = 'seat' in e && e.seat !== undefined ? S[e.seat] : undefined; void pace;
    switch (e.e) {
      case 'round': return this.round(e.round, e.lives);
      case 'load': return this.load(e.live, e.blank);
      case 'deal': { for (const id of e.items) { const t = this.give(who!, id); const y = t.o.position.y; void st.tween(0.26, (k) => { t.o.position.y = y + (1 - k) * 0.55; t.o.rotation.z = (1 - k) * 0.9; }, ease.in).then(() => { this.sfx.play('drop', t.o.position, 0.7); this.shake = Math.max(this.shake, 0.3); }); await st.wait(0.17); } return st.wait(0.35); }
      case 'turn': { this.hud.hush(false); st.gloom = 1; if (who && !who.me) this.sit(who, { lean: 0.20, nod: 0.05 }); void this.home(0.7, who); return st.wait(0.4); }
      case 'freed': { this.hud.say(who!.me ? 'راح عليك دورك… انفكت إيدك' : `<b>${who!.name}</b> راح عليه دوره`); this.sfx.play('beads', who!.p.root.position); this.untie(who!); if (who!.me) this.hud.tied(false); return st.wait(1.0); }
      case 'use': return this.use(who!, e.item, e.at === undefined ? null : S[e.at]!);
      case 'peek': return this.peek(who!, e.kind ?? null);
      case 'fate': return this.fate(who!, e.pos ?? 0, e.kind ?? null);
      case 'steal': return this.steal(who!, S[e.from]!, e.item);
      case 'dose': return this.dose(who!, e.good, e.glasses, next);
      case 'eject': return this.eject(e.kind);
      case 'shot': return this.shot(S[e.by]!, S[e.at]!, e.kind, e.hurt, e.missed, next);
      case 'out': return this.out(who!);
      case 'swear': { this.hud.say(`<b>${who!.me ? 'إنت' : who!.name}</b> ${who!.me ? 'حلفت' : 'يحلف'} إن الطلقة الجاية <i class="${e.says}">${KIND[e.says]}</i>`, 3); this.sfx.play('oath'); st.gloom = 0.7; if (!who!.me) { this.sit(who!, { lean: 0.16, nod: 0.05, tilt: 0.16, glow: 1.6 }); who!.p.hands.R.rest(0.4, V(-0.07, 1.16, 0.10), 0.9); } return st.wait(0.75); }
      case 'judge': return this.judge(e);
      case 'win': return this.win(who!, e.match);
    }
  }
  private async round(r: number, lives: number) {
    const st = this.stage, on = r % 2 === 0; for (const s of this.seats) { if (s.dead) this.revive(s); s.smoke?.(); s.smoke = null; this.untie(s); for (const t of [...s.items]) this.toss(s, t); this.sit(s); if (!s.me) this.letGo(s, 0.4); } this.hot = false; this.gun.saw(false); void this.lay(0.3); this.turnArrows(1, 0); st.grade.colour = 0.84; st.gloom = 1; void this.home(1.4); this.hud.tied(false);
    if (st.isNight === on) { this.sfx.play('power'); for (const v of [0.2, 1, 0.1, 0.7, 0]) { st.flicker = v; await st.wait(0.09); } st.power(on); st.flicker = on ? 0.3 : 0; await st.wait(on ? 0.15 : 0.5); st.flicker = 1; } else await st.wait(0.2);
    this.hud.banner(ROUND[r] ?? 'راوند', on ? `${num(lives)} استكانات` : `انطفت الكهرباء · ${num(lives)} استكانات`, 2.2); this.sfx.play('round');
    for (let i = 0; i < lives; i++) { for (const s of this.seats) { this.count(s, i + 1, i + 1); } this.sfx.play('clink', undefined, 0.6, 0.94 + i * 0.05); await st.wait(0.14); } for (const s of this.seats) this.count(s, lives, lives); await st.wait(1.25);
  }
  private async load(live: number, blank: number) {
    const st = this.stage; this.hot = false; this.gun.saw(false); const n = live + blank; const kinds: Kind[] = [...Array<Kind>(live).fill('live'), ...Array<Kind>(blank).fill('blank')]; const tray = st.add(shellTray(kinds)); tray.scale.setScalar(1.25); const y = TY + 0.002; st.gloom = 0.8;
    void st.go({ p: [0, 1.40, 0.86], t: [0, 0.80, 0.04], f: 46 }, 0.7); this.sfx.play('slide'); await st.tween(0.55, (k) => tray.position.set(-0.95 * (1 - k), y, 0.20 - 0.02 * k), ease.out); this.hud.say(`<i class="live">${num(live)} حيّة</i> و <i class="blank">${num(blank)} فارغة</i>`, 2.2); await st.wait(1.35);
    const shells = tray.children.slice(-n), who = this.seats.filter((q) => !q.me && !q.dead).sort((x, y) => Math.cos(x.a) - Math.cos(y.a))[0]; if (!who) return; const d = dirs(who.a), hands = who.p.hands;
    // one hand sweeps them up, the other holds the gun, and he looks at you while he does it
    st.gloom = 0.9; this.lunge(who, 1, 0.3); const g = new THREE.Object3D(); st.scene.add(g); g.position.copy(tray.position).add(V(0, 0.055, 0)); g.quaternion.copy(palm(d, -1)); hands.R.take(g, 0.36); void st.go({ p: [Math.sin(who.a) * 0.15, 1.56, 1.10], t: [Math.sin(who.a) * 0.5, 1.08, Math.cos(who.a) * 0.5], f: 47 }, 0.8); await st.wait(0.33); this.sfx.play('rattle', tray.position, 0.7); for (const q of shells) tray.remove(q);
    const port = V(), at = (p: THREE.Vector3) => { this.gun.port.updateWorldMatrix(true, false); return this.gun.port.getWorldPosition(p); }; const a = g.position.clone(), q0 = g.quaternion.clone(), chest = who.p.root.localToWorld(V(-0.30, 1.05, 0.46)), side = palm(d, -1, 0.5); void st.tween(0.4, (k) => { g.position.lerpVectors(a, chest, k); g.quaternion.slerpQuaternions(q0, side, k); }); void st.tween(0.35, (k) => { tray.position.x = 1.4 * k; }, ease.in).then(() => st.scene.remove(tray));
    this.gun.root.visible = true; const hold: Pose = { p: who.p.root.localToWorld(V(-0.13, 1.06, 0.45)), q: new THREE.Quaternion().setFromAxisAngle(Y, who.a + Math.PI + 0.22).multiply(new THREE.Quaternion().setFromAxisAngle(V(1), 0.30)) }; hands.L.take(this.muzzleRight(who) ? this.gun.grip.tableL : this.gun.grip.pump, 0.26); await st.wait(0.28); this.holder = who; this.sfx.play('lift'); this.lunge(who, 0.12, 0.45); hands.L.take(this.gun.grip.L, 0.3); await this.gunTo(hold, 0.42, ease.io, 0.05); who.p.pose.nod = 0.34;
    for (let i = 0; i < n; i++) { const p0 = g.position.clone(); at(port); const into = port.clone().addScaledVector(d.right, 0.02).add(V(0, -0.045, 0)).addScaledVector(d.away, 0.035); await st.tween(0.075, (k) => { g.position.lerpVectors(p0, into, k); }); this.shake = 0.6; this.sfx.play('insert', undefined, 0.8, 0.95 + i * 0.02); const out = into.clone().addScaledVector(d.right, 0.05).add(V(0, -0.035, 0)); await st.tween(0.07, (k) => { g.position.lerpVectors(into, out, k); }); }
    hands.R.take(this.gun.grip.R, 0.24); who.p.pose.nod = -0.08; who.p.pose.glow = 1.8; await st.wait(0.22); st.scene.remove(g); await this.rack(0.32); st.gloom = 1; void this.home(0.7); await this.down(who, 0.5);
  }

  // ---- items --------------------------------------------------------------------------------------
/** The thing somebody is using, while it is in his hand. */
  private held: Held | null = null; private last: SeatObj | null = null;
  /** Leans towards a thing as far as an arm needs. */
  private bend(s: SeatObj, t: Thing) { s.p.root.visible = true; s.items = s.items.filter((x) => x !== t); const l = s.p.root.worldToLocal(t.o.position.clone()); const far = Math.min(1, Math.max(0, (Math.hypot(l.x - 0.23, l.z) - 0.55) / 0.42)); if (s.me) { this.lunge(s, 0.35 + far * 0.6, 0.32); s.p.pose.twist = far * 0.3; } else this.sit(s, { lean: 0.20 + far * 0.26, nod: 0.25, twist: far * 0.35, yaw: 0.25 }, 8); }
  /** The left hand takes it from the table: they all lie on that side. */
  private async pick(s: SeatObj, t: Thing): Promise<Held> {
    const o = t.o; this.bend(s, t);
    const under = o.children[0]?.children.filter((c) => c.name === 'under') ?? []; const h = await Held.take(this.stage, s.p.hands.L, o, t.id, dirs(s.a), 0.36); for (const u of under) { this.stage.scene.attach(u); void this.stage.wait(0.9).then(() => this.stage.tween(0.3, (k) => u.scale.setScalar(1.7 * (1 - k) + 0.001))).then(() => this.stage.scene.remove(u)); } this.sfx.play('pick', o.position, 0.8); if (s.me) this.lunge(s, 0.1, 0.45); else this.sit(s, { lean: 0.14, nod: 0.08 }, 6); this.held = h; return h;
  }
  /** In front of whoever uses it: for you, close to the eye. */
  private show(s: SeatObj, dx = 0, dy = 0, dz = 0) { return s.me ? V(-0.05 + dx, 1.27 + dy, 0.47 + dz) : s.p.root.localToWorld(V(0.12 - dx, 1.12 + dy, 0.46 - dz)); }
  private below(s: SeatObj, side = 1) { return s.p.root.localToWorld(V(side * 0.30, 0.52, s.me ? 0.05 : 0.14)); }
  /** Hand and thing go under the table; the hand comes back alone. */
  private async away(s: SeatObj, h: Held, sec = 0.36) { this.held = null; const p = this.stowing = h.stow(this.below(s), sec); await p; if (this.stowing === p) this.stowing = null; if (this.holder !== s && h.hand.grab === h.g) { this.sit(s); this.letGo(s, 0.35); } }
  private stowing: Promise<void> | null = null;
  private async use(s: SeatObj, id: ItemId, at: SeatObj | null) {
    const st = this.stage, t = (this.prefer && this.prefer.id === id && s.items.includes(this.prefer) ? this.prefer : s.items.find((x) => x.id === id)) ?? this.give(s, id); this.prefer = null; this.last = s; const who = s.me ? 'إنت' : s.name; const o = t.o, d = dirs(s.a), m = s.me ? 1 : -1;
    if (id !== 'hook') this.hud.say(id === 'beads' ? (at!.me ? `<b>${who}</b> ربط إيدك` : `<b>${who}</b> ${s.me ? 'ربطت' : 'ربط'} إيد <b>${at!.name}</b>`) : s.me ? `<b>${ITEM[id].name}</b> · ${ITEM[id].short}` : `<b>${who}</b> ${USED[id]}`, 2.8);
    void st.go(s.me ? { p: [-0.10, 1.62, 0.82], t: [-0.17, 0.82, 0.16], f: 60 } : { p: [0.10 * Math.sin(s.a), 1.58, 1.02], t: [Math.sin(s.a) * 0.62, 1.10, Math.cos(s.a) * 0.62], f: 45 }, s.me ? 0.34 : 0.6);
    if (id === 'saw') return this.saw(s, t); const h = await this.pick(s, t); const L = 1 as const; if (s.me) void st.go({ p: [0, 1.62, 1.00], t: [-0.03, 1.02, 0.0], f: 54 }, 0.45);
    switch (id) {
      case 'eye': { void h.shift(V(0, -0.085, 0), palm(d, L).invert().multiply(new THREE.Quaternion().setFromAxisAngle(Y, s.me ? s.a : s.a + Math.PI)).multiply(new THREE.Quaternion().setFromAxisAngle(V(1), Math.PI / 2)), 0.4); if (!s.me) { s.p.pose.nod = 0.1; s.p.pose.glow = 2; } const up = palm(d, L, 0.15, s.me ? 1.0 : 0.3); await h.to(s.me ? this.show(s, 0.12, 0.16, -0.06) : this.show(s, 0.06, 0.16, -0.04), up, 0.45); this.sfx.play('eye'); await st.tween(0.5, (k) => { h.g.quaternion.copy(up).premultiply(new THREE.Quaternion().setFromAxisAngle(d.away, Math.sin(k * 9) * 0.22 * (1 - k))); }, ease.line); void this.away(s, h); return; }
      case 'tea': case 'drug': {
        const mouth = s.me ? V(-0.02, 1.40, 0.80) : s.p.root.localToWorld(V(0.055, 1.375, 0.335)); await h.to(this.show(s, 0.02, 0.10), upright(d, L), 0.38); if (!s.me) s.p.pose.nod = -0.22; const sip = (e: number) => upright(d, L, 0.45 + e * 0.75, -0.12, 1.15); await h.to(mouth, sip(0), 0.32, 0); this.sfx.play(id === 'tea' ? 'sip' : 'gulp', o.position); const p = h.g.position.clone(); await st.tween(0.6, (k) => { const e = Math.sin(Math.min(1, k * 1.25) * Math.PI / 2); h.g.quaternion.copy(sip(e)); h.g.position.y = p.y + e * 0.03; }, ease.line);
        if (id === 'tea') { this.refill(s, 1); void this.away(s, h, 0.34); await st.wait(0.45); } else void this.away(s, h, 0.34); return; }
      case 'can': { await h.to(this.show(s, 0, 0.04), upright(d, L, 0.1), 0.38); this.sfx.play('crush', o.position); const z = o.scale.x; await st.tween(0.32, (k) => { o.scale.set(z * (1 - 0.35 * k), z * (1 - 0.12 * k), z * (1 - 0.40 * k)); h.g.position.x += Math.sin(k * 60) * 0.0015; }, ease.line); const back = this.show(s, -0.24, 0.18, 0.06); await h.to(back, upright(d, L, 0.5, 0.5), 0.2, 0, ease.out); h.release(); this.held = null; const a = o.position.clone(), v = d.right.clone().multiplyScalar(-1.9).addScaledVector(d.away, -0.5); void st.tween(0.6, (k) => { o.position.copy(a).addScaledVector(v, k); o.position.y = a.y + 0.75 * k - 2.1 * k * k; o.rotation.x += 0.35; o.rotation.z += 0.2; }, ease.line).then(() => { st.scene.remove(o); this.sfx.play('can', o.position); }); this.sit(s); this.letGo(s, 0.4); await st.wait(0.15); return; }
      case 'beads': { void h.shift(V(0, -0.075, 0), palm(d, L).invert().multiply(new THREE.Quaternion().setFromAxisAngle(Y, s.a)).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -Math.PI / 2)), 0.35); const up = palm(d, L, 0.2, s.me ? 1.0 : 0.3); await h.to(s.me ? this.show(s, 0.12, 0.14, -0.04) : this.show(s, 0.02, 0.10), up, 0.4); this.sfx.play('beads', o.position); await st.tween(0.4, (k) => { h.g.position.y += Math.sin(k * 25) * 0.0022; h.g.quaternion.copy(up).premultiply(new THREE.Quaternion().setFromAxisAngle(d.away, Math.sin(k * 14) * 0.3)); }, ease.line);
        await h.to(this.show(s, -0.05, 0.20, 0.10), palm(d, L, 0.7), 0.16, 0, ease.out); void h.to(this.show(s, 0.10, 0.02, -0.22), palm(d, L, -0.3), 0.18, 0, ease.out); await st.wait(0.09); h.release(); this.held = null; const a = o.position.clone(), b = this.wrists(at!); this.sfx.play('whoosh'); await st.tween(0.36, (k) => { o.position.lerpVectors(a, b, k); o.position.y += Math.sin(k * Math.PI) * 0.28; o.rotation.y += 0.5; }, ease.line); st.scene.remove(o); this.sit(s); this.letGo(s, 0.4); this.tie(at!); this.sfx.play('beads', b); if (at!.me) { this.hud.tied(true); st.trauma = 0.35; } else this.sit(at!, { lean: 0.22, nod: 0.45 }); await st.wait(0.35); return; }
      case 'hook': { await h.to(this.show(s, -0.04, 0.16, 0.06), upright(d, L, 0.25, 0.2), 0.36); this.sfx.play('hook', o.position); if (!s.me) s.p.pose.glow = 2; return; }
      case 'coin': { void h.shift(V(0.060, 0.012, s.me ? -0.012 : 0.012), upright(d, L).invert().multiply(new THREE.Quaternion().setFromAxisAngle(Y, s.a)), 0.3); await h.to(this.show(s, 0.02, 0.02), upright(d, L, -0.1), 0.42); await h.to(this.show(s, 0.02, -0.03), upright(d, L, -0.25), 0.14, 0); void h.to(this.show(s, 0.02, 0.07), upright(d, L, 0.1), 0.12, 0, ease.out).then(() => { this.held = null; h.release(); this.sit(s, s.me ? {} : { nod: -0.25 }); this.letGo(s, 0.4); }); await st.wait(0.06); this.sfx.play('coin', o.position); const c = o; h.release(); const a = c.position.clone(), b = V(0.02, TY + 0.075, -0.05), z = c.scale.x; await st.tween(0.8, (k) => { c.position.lerpVectors(a, b, k); c.position.y += Math.sin(k * Math.PI) * 0.36; c.rotation.set(k * Math.PI * 11, 0, 0); c.scale.setScalar(z * (1 + 0.3 * Math.sin(k * Math.PI))); }, ease.line); this.sfx.play('clang', b); this.shake = 1; st.trauma = 0.25; this.fx.sparks(b, V(0, 1, 0), 10); void this.jolt(); await st.wait(0.4); this.sit(s); void st.tween(0.25, (k) => { c.scale.setScalar(z * (1 - k) + 0.001); }).then(() => st.scene.remove(c)); return; }
      case 'cup': { await h.to(this.show(s, 0.02, 0.06), upright(d, L), 0.4); this.sfx.play('cup', o.position); await h.to(this.show(s, 0.06, 0.02, -0.05), upright(d, L, 0, 2.5), 0.45, 0); this.sfx.play('clink', o.position); await st.wait(0.12); if (!s.me) { s.p.pose.nod = 0.42; s.p.pose.glow = 1.8; } await h.to(this.show(s, 0.04, 0.10, 0.10), upright(d, L, 0.75, 0.1), 0.42, 0); void this.away(s, h); return; }
      case 'spoon': { const c = V().addScaledVector(d.away, -0.36); const pest = upright(d, L, -0.25); const tip = V(-0.105, 0, 0); void h.shift(tip.clone().multiplyScalar(0.4), new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI), 0.3); const high = c.clone().add(V(0, TY + 0.175, 0)); await h.to(high, pest, 0.4); this.sfx.play('stir', o.position); await st.tween(0.8, (k) => { const w = k * Math.PI * 5; h.g.position.copy(high).add(V(Math.cos(w) * 0.06, 0, Math.sin(w) * 0.06)); }, ease.line); void this.away(s, h); this.sfx.play('whoosh'); this.turnArrows(this.dirNow > 0 ? -1 : 1, 0.7); await st.wait(0.5); return; }
      case 'smoke': { await h.to(this.show(s, 0.02, 0.10), upright(d, L, 0.2), 0.42); this.sfx.play('smoke', o.position); const p = this.head(s); if (s.me) p.set(0, 1.18, 0.55); this.fx.cloud(o.position.clone(), 6, 0.35, 0.5, 1.6); await st.wait(0.25); this.fx.cloud(p, 12, 0.8, 0.55, 2.4); this.veil(s); await st.wait(0.45); await this.away(s, h, 0.3); return; }
      case 'dice': { await h.to(this.show(s, 0, 0.02), upright(d, L, -0.1), 0.34); this.sfx.play('dice', o.position); const p = h.g.position.clone(); await st.tween(0.42, (k) => { h.g.position.y = p.y + Math.sin(k * 34) * 0.035; h.g.position.addScaledVector(d.right, Math.cos(k * 29) * 0.002); }, ease.line); await h.to(this.show(s, 0.10, -0.16, -0.22), palm(d, L, -0.5), 0.2, 0.02, ease.in); h.release(); this.held = null; const a = o.position.clone(), b = V(0.10 * m, TY + 0.004, 0.17 * m); void st.wait(0.12).then(() => { this.sit(s); this.letGo(s, 0.45); }); await st.tween(0.42, (k) => { o.position.lerpVectors(a, b, k); o.position.y += Math.abs(Math.sin(k * Math.PI * 1.6)) * 0.10 * (1 - k); o.rotation.set((1 - k) * 12, (1 - k) * 7, 0); }, ease.line); this.shake = 1.6; this.sfx.play('rattle', REST.p); await st.wait(0.55); const z = o.scale.x; void st.tween(0.25, (k) => o.scale.setScalar(z * (1 - k) + 0.001)).then(() => st.scene.remove(o)); return; }
      case 'domino': { await h.to(this.show(s, 0.02, 0.10, 0.05), palm(d, L, 0.6), 0.38); const b = V().addScaledVector(d.away, -0.30).add(V(0, TY + 0.010, 0)); this.lunge(s, 0.45, 0.2); await h.to(b.clone().add(V(0, 0.050, 0)), palm(d, L), 0.17, 0, ease.in); h.release(); this.held = null; o.position.copy(b); o.rotation.set(0, s.a, 0); this.sfx.play('slap', b); st.trauma = 0.25; void this.jolt(); await st.wait(0.22); this.sit(s); this.letGo(s, 0.45); await st.wait(0.45); const z = o.scale.x; void st.tween(0.25, (k) => o.scale.setScalar(z * (1 - k) + 0.001)).then(() => st.scene.remove(o)); return; }
    }
  }
  /** The gun jumps where it lies: something inside it changed. */
  private async jolt() { const p = this.hold.position.clone(); await this.stage.tween(0.35, (k) => { this.hold.position.y = p.y + Math.sin(k * Math.PI) * 0.045 * (1 - k); }, ease.line); this.hold.position.copy(p); }
  private wrists(s: SeatObj) { return s.me ? V(0, TY + 0.02, 0.80) : s.p.root.localToWorld(V(0, 0.80, 0.56)); }
  private tie(s: SeatObj) { this.untie(s); const o = this.thing('beads'); o.position.copy(this.wrists(s)); o.rotation.set(0, s.a, 0); o.scale.setScalar(2.1); s.beads = o; if (!s.me && !s.dead) { s.p.hands.L.rest(0.3, V(0.075, 0.772, 0.50), 0.2); s.p.hands.R.rest(0.3, V(-0.075, 0.772, 0.50), -0.2); } }
  private untie(s: SeatObj) { if (!s.beads) return; this.stage.scene.remove(s.beads); s.beads = null; if (!s.me && !s.dead) this.letGo(s, 0.4); }
  private veil(s: SeatObj) { s.smoke?.(); const m = s.me ? V(0, 1.02, 0.62) : this.head(s).add(V(0, -0.22, 0).addScaledVector(V(-Math.sin(s.a), 0, -Math.cos(s.a)), 0.12)); s.smoke = this.stage.breath(m, s.me ? 7 : 13, s.me ? 0.55 : 0.75, s.me ? 0.13 : 0.34, 3.4, 0x9a8a78); }
  private refill(s: SeatObj, n: number) { for (let i = 0; i < n; i++) { const k = s.lives; const g = s.glasses[k]; if (!g) return; s.lives++; g.root.visible = true; void this.stage.wait(i * 0.3).then(() => { g.state = 1; g.full.visible = true; g.empty.visible = false; this.sfx.play('clink', g.root.position); const y = g.root.position.y; void this.stage.tween(0.3, (q) => { g.root.position.y = y + Math.sin(q * Math.PI) * 0.05; }); }); } }
  private spill(s: SeatObj, n: number) { for (let i = 0; i < n; i++) { s.lives = Math.max(0, s.lives - 1); const g = s.glasses[s.lives]; if (!g) continue; void this.stage.wait(i * 0.18).then(() => { g.state = 2; g.full.visible = false; g.empty.visible = true; const p = g.root.position.clone(); p.y += 0.06; this.sfx.play('glass', p); this.fx.smash(p); }); } }
  /** One hand saws, the other holds the gun down on the table. Never a third. Whoever has the muzzle on his right saws with the right hand, the one across from him with the left. */
  private async saw(s: SeatObj, t: Thing) {
    const st = this.stage, d = dirs(s.a), { L, R } = s.p.hands, o = t.o, right = this.muzzleRight(s), out = d.right.clone().multiplyScalar(right ? 1 : -1), saws = right ? R : L, holds = right ? L : R, S = 3.1;
    const handle = new THREE.Object3D(); handle.name = 'handle'; handle.position.set(...SAW.handle); if (right) handle.rotation.z = Math.PI; else handle.rotation.y = Math.PI; o.children[0]!.add(handle);
    // the cut is in front of him, a little to that side; the gun is pulled there and stays flat on the wood
    const near = d.away.clone().multiplyScalar(-0.17), flat = new THREE.Quaternion().setFromAxisAngle(Y, s.a + (right ? 0 : Math.PI) + (right ? 0.10 : -0.10)); const axis = V(1).applyQuaternion(flat); flat.multiply(new THREE.Quaternion().setFromAxisAngle(V(1), -Math.PI / 2)); const cut = near.clone().addScaledVector(out, 0.13); cut.y = TY + 0.062; const lie: Pose = { p: cut.clone().addScaledVector(axis, -CUT * 1.08).setY(REST.p.y), q: flat };
    /** Teeth at `at`, blade away from him, the handle `up` radians higher than the tip. */
    const pose = (at: THREE.Vector3, up: number): Pose => { const z = d.away.clone().applyAxisAngle(d.right, -up), y = d.right.clone().negate(), x = y.clone().cross(z); const w = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); const q = w.clone().multiply(o.children[0]!.quaternion.clone().invert()); return { q, p: at.clone().sub(V(...SAW.teeth).multiplyScalar(S).applyQuaternion(w)) }; };
    const ready = pose(cut.clone().add(V(0, 0.10, 0)).addScaledVector(d.away, -0.05), 0.30); const f = near.clone();
    void st.go(s.me ? { p: [-0.02, 1.50, 0.55], t: [0.05, 0.80, 0.17], f: 60 } : { p: f.clone().addScaledVector(d.away, 0.62).addScaledVector(out, 0.62).setY(1.34).toArray() as V3, t: f.clone().addScaledVector(d.away, -0.20).addScaledVector(out, 0.02).setY(0.98).toArray() as V3, f: 46 }, 0.6);
    const lead = async (to: Pose, sec: number, arc: number) => { const p = o.position.clone(), q = o.quaternion.clone(), z = o.scale.x; await st.tween(sec, (k) => { o.position.lerpVectors(p, to.p, k); o.position.y += Math.sin(k * Math.PI) * arc; o.quaternion.slerpQuaternions(q, to.q, k); o.scale.setScalar(z + (S - z) * k); }); };
    if (right) { // the left hand brings it by the blade and gives the handle to the right one
      const h = await this.pick(s, t); void h.to(this.show(s, 0.04, -0.03, 0.02), turn(d.away.clone().negate(), d.right.clone().negate()), 0.42); await st.wait(0.14); saws.take(handle, 0.32); await st.wait(0.34); h.release(); this.held = null;
    } else { this.bend(s, t); saws.take(handle, 0.36); await st.wait(0.34); this.sfx.play('pick', o.position, 0.8); }
    this.lunge(s, s.me ? 0.75 : 0.62, 0.45); holds.take(this.gun.grip.tableL, 0.38); void lead(ready, 0.55, 0.05); await st.wait(0.36); this.sfx.play('lift', this.hold.position); this.holder = s; if (!s.me) { s.p.pose.nod = 0.30; s.p.pose.glow = 1.6; } await this.gunTo(lie, 0.30, ease.io, 0.03);
    // long strokes: slow away, hard back, a little deeper each time
    this.sfx.play('saw', cut); let last = 0; const lean = s.p.pose.lean; const from = { p: o.position.clone(), q: o.quaternion.clone() }; await st.tween(1.25, (k) => { const w = Math.sin(k * Math.PI * 9 - 0.6), e = Math.min(1, k * 9); const to = pose(cut.clone().addScaledVector(d.away, w * 0.065).add(V(0, 0.004 - 0.044 * k, 0)), 0.20 - 0.06 * k + w * 0.015); o.position.lerpVectors(from.p, to.p, e); o.quaternion.slerpQuaternions(from.q, to.q, e); s.p.pose.lean = lean + w * 0.025; s.p.speed = 14; this.shake = 0.45; if (Math.floor(k * 14) !== last) { last = Math.floor(k * 14); this.fx.sparks(cut, d.away.clone().multiplyScalar(w > 0 ? 1 : -1).add(V(0, 0.6, 0)), 6); st.trauma = Math.max(st.trauma, 0.14); } }, ease.line);
    const tip = this.gun.tip.clone(true); this.gun.root.updateMatrixWorld(true); st.scene.add(tip); this.gun.tip.matrixWorld.decompose(tip.position, tip.quaternion, tip.scale); this.gun.saw(true); this.hot = true; const a = tip.position.clone(), q0 = tip.quaternion.clone(); this.sfx.play('clang', a); st.trauma = 0.35; this.fx.sparks(cut, V(0, 1, 0), 12);
    // the end breaks off, hops, spins away and lies there
    const mid = V(CUT + 0.07, 0, 0), m0 = mid.clone().multiply(tip.scale).applyQuaternion(q0).add(a); void st.tween(0.6, (k) => { const q = new THREE.Quaternion().setFromAxisAngle(Y, k * 2.2 * (right ? -1 : 1)).multiply(q0); const c = m0.clone().addScaledVector(out, 0.13 * k).addScaledVector(d.away, 0.10 * k); c.y += Math.abs(Math.sin(k * Math.PI * 2)) * 0.05 * (1 - k); tip.quaternion.copy(q); tip.position.copy(c).sub(mid.clone().multiply(tip.scale).applyQuaternion(q)); }, ease.out).then(async () => { this.sfx.play('drop', tip.position); await st.wait(1.1); const z = tip.scale.x, c = tip.position.clone(); await st.tween(0.3, (k) => { tip.scale.setScalar(z * (1 - k) + 0.001); tip.position.lerpVectors(c, m0, k); }); st.scene.remove(tip); });
    const under = this.below(s, right ? -1 : 1), p1 = o.position.clone(), up = p1.clone().add(V(0, 0.12, 0)).addScaledVector(d.away, -0.10); void st.tween(0.45, (k) => { o.position.copy(p1).multiplyScalar((1 - k) * (1 - k)).addScaledVector(up, 2 * k * (1 - k)).addScaledVector(under, k * k); }).then(() => { st.scene.remove(o); saws.rest(0.35, s.me ? V(saws.side * 0.24, 0.42, 0.25) : undefined); }); await st.wait(0.25); void this.home(0.5); await this.gunTo(REST, 0.4, ease.io, 0.03); this.sfx.play('put', REST.p); this.letGo(s, 0.4); if (!s.me) this.sit(s);
  }
  private async peek(s: SeatObj, kind: Kind | null) {
    const st = this.stage; await this.reach(s, 0.34, true); this.sfx.play('lift', this.hold.position);
    if (!s.me || !kind) { this.lunge(s, 0.2, 0.35); const lying = this.hold.quaternion.clone(); await this.gunTo({ p: this.show(s, s.me ? 0 : -0.06, -0.12, -0.04), q: new THREE.Quaternion().setFromAxisAngle(dirs(s.a).right, 0.5).multiply(lying) }, 0.32, ease.io, 0.03); this.sit(s, { lean: 0.22, nod: 0.45, glow: 2.4 }, 9); await st.wait(0.45); this.sit(s, { lean: 0.10, tilt: 0.14, glow: 1.6 }); await st.wait(0.15); await this.down(s, 0.4, true); return; }
    st.gloom = 0.45; this.lunge(s, 0.2, 0.4); void st.go({ p: [0, 1.38, 0.86], t: [0, 1.00, 0.12], f: 44 }, 0.4); await this.gunTo({ p: V(-0.08, 1.00, 0.20), q: new THREE.Quaternion().setFromAxisAngle(V(1), -0.75) }, 0.4); const sh = st.add(shell(kind)); const at = V(0, 1.14, 0.38); this.gun.port.updateWorldMatrix(true, false); const a = this.gun.port.getWorldPosition(V()); this.sfx.play('insert'); this.hud.reveal(kind, `الجاية: ${KIND[kind]}`); await st.tween(0.3, (k) => { sh.position.lerpVectors(a, at, k); sh.rotation.set(0.9, 0, k * 2); sh.scale.setScalar(1 + k * 0.7); }); await st.tween(0.85, (k) => { sh.rotation.z = 2 + k * 2.4; }, ease.line); await st.tween(0.22, (k) => { sh.position.lerpVectors(at, a, k); sh.scale.setScalar(1.7 - k); }); st.scene.remove(sh); this.hud.reveal(null, ''); this.sfx.play('insert'); st.gloom = 1; void this.home(0.5); await this.down(s, 0.36, true);
  }
  private async fate(s: SeatObj, pos: number, kind: Kind | null) { const st = this.stage; if (!s.me || !kind) { this.sit(s, { lean: 0.1, tilt: -0.2, glow: 1.8 }); await st.wait(0.7); this.sit(s); return; } st.gloom = 0.5; this.sfx.play('oath'); const sh = st.add(shell(kind)); sh.scale.setScalar(1.7); this.hud.reveal(kind, `الطلقة ${ORD[pos]}: ${KIND[kind]}`); await st.tween(2.2, (k) => { sh.position.set(0, 1.17 + Math.sin(k * 6) * 0.008, 0.40); sh.rotation.set(0.8, 0, k * 4); sh.scale.setScalar(1.7 * Math.min(1, k * 8, (1 - k) * 8)); }, ease.line); st.scene.remove(sh); this.hud.reveal(null, ''); st.gloom = 1; void this.home(0.5); }
  private async steal(s: SeatObj, from: SeatObj, id: ItemId) {
    const st = this.stage, t = from.items.find((x) => x.id === id) ?? this.give(from, id); this.hud.say(`<b>${s.me ? 'إنت' : s.name}</b> ${s.me ? 'بگت' : 'باگ'} <b>${ITEM[id].name}</b> من ${from.me ? '<b>عندك</b>' : `<b>${from.name}</b>`}`, 2.6); void this.home(0.4); const b = t.o.position.clone(), h = this.held; this.held = null; h?.release(); const fist = h?.g.position ?? this.show(s, 0.02), up = upright(dirs(s.a), 1, 0.2); const hk = h?.o ?? this.thing('hook'); hk.scale.setScalar(1.5); hk.rotation.set(0, 0, 0); const line = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 1, 5).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0x8a7350, roughness: 1 })); st.scene.add(line);
    const rope = (p: THREE.Vector3) => { const d = fist.clone().sub(p); if (d.lengthSq() < 1e-6) d.set(0, 0.001, 0); line.position.copy(p); line.scale.y = d.length(); line.quaternion.setFromUnitVectors(Y, d.normalize()); hk.position.copy(p); hk.rotation.y = Math.atan2(-(b.x - fist.x), -(b.z - fist.z)) + Math.PI / 2 + 3.14; }; this.sfx.play('whoosh'); const a = fist.clone(); void h?.to(this.show(s, 0.02, -0.02, -0.24), up, 0.16, 0, ease.out); await st.tween(0.3, (k) => { const p = a.clone().lerp(b, k); p.y += Math.sin(k * Math.PI) * 0.2; rope(p); }, ease.line); this.sfx.play('hook', b); st.trauma = 0.3; from.items = from.items.filter((x) => x !== t); if (!from.me) this.sit(from, { lean: 0.2, nod: 0.2 }); await st.wait(0.1);
    const slot = this.free(s), q = itemSpot(slot, this.n); this.spot(t.o, s.a, q.x, q.z, 0, t.o.scale.x); const goal = t.o.position.clone(), sc = t.o.scale.x; s.items.push(t); t.slot = slot; this.sfx.play('slide'); void h?.to(this.show(s, 0.02, 0.10, 0.12), up, 0.55, 0); await st.tween(0.6, (k) => { t.o.position.lerpVectors(b, goal, k); t.o.rotation.y += 0.06; t.o.scale.setScalar(sc + (q.s - sc) * k); rope(t.o.position.clone().add(V(0, 0.02, 0))); }); st.scene.remove(line, hk); this.letGo(s, 0.4); if (!s.me) this.sit(s); this.spot(t.o, s.a, q.x, q.z, q.turn, q.s); this.sit(from); await st.wait(0.2);
  }
  private async dose(s: SeatObj, good: boolean, n: number, next: Event[]) {
    const st = this.stage; if (good) { this.hud.say(s.me ? `نفعك! رجعلك ${n > 1 ? 'استكانين' : 'استكان'}` : `<b>${s.name}</b> نفعه الدوه`, 2); this.refill(s, n); this.sit(s, { nod: -0.15, glow: 2 }); await st.wait(1.0); this.sit(s); return; }
    this.hud.say(s.me ? 'سم! انكسر استكانك' : `<b>${s.name}</b> طلع سم`, 2); this.sfx.play('choke', this.head(s)); if (s.me) { st.trauma = 0.8; st.grade.wet = 0.35; st.gloom = 0.4; } else { this.sit(s, { lean: 0.5, nod: 0.6, roll: 0.12 }, 14); } await st.wait(0.4); this.spill(s, n); await st.wait(0.7); st.gloom = 1; if (next[0]?.e !== 'out') { this.sit(s); this.dry(); } }
  private dry(sec = 2.5) { const g = this.stage.grade, a = g.wet; void this.stage.tween(sec, (k) => { g.wet = a * (1 - k); }); }
  private async eject(kind: Kind) {
    const st = this.stage, s = this.last ?? this.seats[this.you]!; void st.go({ p: [0, 1.50, s.me ? 0.80 : 0.98], t: [0, 0.88, s.me ? 0.06 : -0.10], f: s.me ? 54 : 48 }, 0.35); await this.reach(s, 0.30, true); this.lunge(s, 0.35, 0.35); const m = dirs(s.a).away; const lying = this.hold.quaternion.clone(); await this.gunTo({ p: V(-0.03, 1.00, 0).addScaledVector(m, -0.20), q: new THREE.Quaternion().setFromAxisAngle(dirs(s.a).right, 0.45).multiply(lying) }, 0.3); this.gun.port.updateWorldMatrix(true, false); const a = this.gun.port.getWorldPosition(V()); const sh = st.add(shell(kind)); const b = V(0.14, TY + 0.0175 * 1.3, 0.24); void this.rack(0.3); this.hud.say(`طلعت <i class="${kind}">${KIND[kind]}</i>`, 2); await st.tween(0.42, (k) => { sh.position.lerpVectors(a, b, k); sh.position.y = a.y + (b.y - a.y) * k * k + Math.sin(k * Math.PI) * 0.16; sh.rotation.set(Math.PI / 2 + (1 - k) * 9, 0, 0.6 + (1 - k) * 5); sh.scale.setScalar(1.3); }, ease.line); this.sfx.play('shell', b); void st.tween(0.4, (k) => { sh.position.x = b.x + 0.05 * k; }); await st.wait(0.35); void this.home(0.5); await this.down(s, 0.36, true); void st.wait(1.2).then(() => st.tween(0.3, (k) => sh.scale.setScalar(1.3 * (1 - k)))).then(() => st.scene.remove(sh));
  }

  // ---- the shot -----------------------------------------------------------------------------------
  private async shot(by: SeatObj, at: SeatObj, kind: Kind, hurt: number, missed: boolean, next: Event[]) {
    const st = this.stage, self = by === at, live = kind === 'live', big = this.hot, dies = next[0]?.e === 'out'; this.hud.hush(true); this.armed = false; this.sfx.breath(true);
    // 1. somebody reaches for it
    if (!by.me && self) void this.watch(by, by, 0.8); if (this.holder !== by) await this.reach(by, by.me ? 0.26 : 0.42); this.lunge(by, by.me ? 0.1 : 0, 0.5); this.grip(by, by.me ? 0.26 : 0.4); if (by.me) this.sit(by, { lean: 0.18 });
    // 2. and points it
    const target = this.head(at); st.gloom = 0.34; let cam: Promise<void> = Promise.resolve(), stare: Shot | null = null;
    if (self) { const pose = this.atSelf(by); if (by.me) { cam = st.go({ p: [0, 1.50, 1.04], t: [0.045, 1.13, 0.34], f: 50, roll: 0.03 }, 0.75); this.sit(by, { lean: 0.30 }); } else this.sit(by, { lean: 0.02, nod: -0.12, glow: 1.5 }, 6); await this.gunTo(pose, by.me ? 0.55 : 0.6, ease.io, 0.06); }
    else if (by.me) { const { pose, yaw } = this.aimAt(by, this.chest(at).add(V(0, 0.10, 0))); this.sit(by, { twist: yaw * 0.7, lean: 0.10 }); cam = st.go({ p: [-0.03 + Math.sin(yaw) * -0.1, 1.50, 1.10], t: [target.x, target.y - 0.10, target.z], f: 38, roll: -0.02 }, 0.7); this.sit(at, { lean: -0.10, nod: 0.06, glow: 0.7 }, 3); await this.gunTo(pose, 0.55, ease.io, 0.05); }
    else {
      const eye = V(0, 1.30, 0.95); const goal = at.me ? eye : this.chest(at); const { yaw } = this.aimAt(by, goal); this.sit(by, { lean: 0.16, twist: yaw * 0.62, yaw: yaw * 0.38, nod: -0.05, tilt: 0.14, glow: 2.4 }, 6);
      if (at.me) { const from = this.aimAt(by, eye).pose.p; const u = V(0, 0, 1.0).sub(V(from.x, 0, from.z)).normalize(); const c = from.clone().addScaledVector(u, 0.98); c.y = 1.345; const look = this.head(by).lerp(from, 0.42); look.y = 1.385; stare = { p: c.toArray() as V3, t: look.toArray() as V3, f: 45, roll: -0.05 }; cam = st.go(stare, 0.75); await this.gunTo(point(from, c.clone().add(V(0, -0.02, 0)), -0.10), 0.6, ease.io, 0.05); }
      else { void this.watch(by, at, 0.8); this.sit(at, { lean: -0.12, yaw: this.yaw(at, this.head(by)) * 0.5, glow: 0.7 }, 3); await this.gunTo(this.aimAt(by, goal).pose, 0.6, ease.io, 0.05); }
    }
    // 3. nothing happens, for longer than anybody would like
    const long = by.me ? 0.75 : at.me ? 1.15 : 0.95; this.sfx.heart(at.me || by.me); this.shake = 0.25; if (stare) { const v = stare; await cam; void st.go({ ...v, p: [v.p[0], v.p[1] + 0.012, v.p[2] - 0.06], f: 39, roll: 0.03 }, long + 0.3, ease.line); by.p.pose.tilt = -0.22; by.p.speed = 1.6; } await st.wait(long); this.sfx.heart(false);
    // 4. click, or not
    if (!live) { this.sfx.play('click', this.hold.position); this.shake = 0.8; st.trauma = 0.22; await st.wait(0.5); this.hud.say(self ? (by.me ? 'فارغة… بعده دورك' : `فارغة… بعده دور <b>${by.name}</b>`) : 'فارغة!', 2); if (!by.me) this.sit(by, self ? { nod: 0.2, glow: 1.5 } : { lean: 0.02, tilt: 0.24, glow: 1 }, 4); st.gloom = 1; await st.wait(0.35); void this.back(by); await this.home(0.75); this.sfx.breath(false); return; }
    const { at: m, dir } = this.muzzle(); this.sfx.play(big ? 'shotbig' : 'shot', m); st.trauma = big ? 1 : 0.85; st.swing = big ? 3.4 : 2.4; this.kick(0.7, big); const near = at.me || (by.me && !self) ? 1.9 : 2.9; const me = at.me && !missed; st.gloom = 1;
    // two flat pictures, like a page torn out: the shape of him, and the colour of what he did
    st.grade.hit(1, near); await st.wait(0.07); this.fx.blast(m, dir, big); st.grade.hit(2, near); if (hurt && !at.me) this.fx.bleed(target, dir, big); if (hurt && !at.me) { this.sit(at, self ? { lean: -0.42, nod: -0.75, roll: 0.10, glow: 0.2 } : { lean: -0.38, nod: -0.55, twist: 0.25, glow: 0.3 }, 26); this.fx.sparks(target, dir.clone().negate(), 24); } await st.wait(big ? 0.13 : 0.10); st.grade.hit(0);
    if (missed) { this.hud.say(at.me ? 'ضاعت بالدخان! نجيت' : `ضاعت بالدخان… نجا <b>${at.name}</b>`, 2.4); at.smoke?.(); at.smoke = null; this.fx.cloud(target, 10, 0.8, 0.5, 1.6, dir); await st.wait(0.9); void this.back(by); this.sit(at); await this.home(0.9); this.sfx.breath(false); return; }
    if (me) {
      st.grade.wet = dies ? 0.80 : big ? 0.62 : 0.48; this.sfx.ring(dies ? 5 : 2.6); if (dies) { this.spill(at, hurt); await this.fall(by, self); this.sfx.breath(false); return; }
      const v = st.at; void st.go({ p: [v.p[0] + 0.05, 1.36, Math.max(v.p[2], 0.9) + 0.30], t: [0.12, 2.35, -0.35], f: 58, roll: 0.24 }, 0.22, ease.out); await st.wait(0.75); st.gloom = 0.6; if (!by.me) this.sit(by, { lean: 0.40, nod: 0.12, tilt: 0.26, glow: 2.2 }, 4); void this.back(by, 0.7); await this.home(0.95); st.gloom = 1; this.spill(at, hurt); this.hud.say(hurt > 1 ? 'انكسرلك استكانين' : 'انكسرلك استكان', 2); this.dry(3); await st.wait(0.9); if (!by.me) this.sit(by); this.sfx.breath(false); return;
    }
    await st.wait(0.5); this.spill(at, hurt); this.hud.say(`انكسر${hurt > 1 ? ' استكانين' : ' استكان'} من <b>${at.name}</b>`, 2); if (dies) { await st.wait(0.35); if (!self) void this.back(by, 0.5); this.sfx.breath(false); return; }
    await st.wait(0.45); if (!self) this.sit(at, { lean: 0.22, nod: 0.5, glow: 0.8 }, 3); void this.back(by, 0.6); void this.home(1.0); await st.wait(1.0); this.sit(at); this.sfx.breath(false); await st.wait(0.3);
  }
  /** Puts the gun down. The front end is whole again by the time anybody looks. */
  private async back(s: SeatObj, sec = 0.55) { if (s.dead) await this.lay(sec); else await this.down(s, sec); if (this.hot) { this.hot = false; this.gun.saw(false); } }
  /** You are on the floor. Somebody leans over the table to make sure. */
  private async fall(by: SeatObj, self: boolean) {
    const st = this.stage; const killer = !by.me ? by : this.seats.filter((s) => !s.me && !s.dead)[0]; void st.go({ p: [0.10, 1.30, 1.35], t: [0.1, 2.3, -0.2], f: 60, roll: 0.3 }, 0.25, ease.out); await st.wait(0.35); const k = killer ? this.head(killer) : V(0, 1.5, -1); if (self || !killer) await this.lay(0.01); this.sfx.play('body'); void st.go({ p: [0.34, 0.66, 1.86], t: [k.x * 0.5, 1.22, k.z * 0.55], f: 46, roll: 0.42 }, 0.45, ease.in).then(() => { st.trauma = 0.7; });
    if (killer) { void this.back(by, 0.5); await st.wait(0.75); this.sit(killer, { lean: 0.80, nod: 0.02, tilt: 0.30, glow: 3 }, 2.6); killer.p.hands.L.rest(0.7, V(0.30, 0.775, 0.60)); killer.p.hands.R.rest(0.8, V(-0.28, 0.775, 0.66)); st.gloom = 0.55; } await st.wait(1.0);
  }
  private slump(s: SeatObj) { if (this.holder === s) { this.holder = null; void this.gunTo(REST, 0.36, ease.in).then(() => { this.sfx.play('drop', REST.p); this.shake = 1; if (this.hot) { this.hot = false; this.gun.saw(false); } }); } this.lunge(s, 0, 0.4); this.sit(s, { lean: -0.24, nod: -0.85, roll: 0.16, tilt: 0.3, glow: 0 }, 4); s.p.hands.L.rest(0.5, V(0.34, 0.50, 0.12)); s.p.hands.R.rest(0.5, V(-0.36, 0.52, 0.10)); }
  private async out(s: SeatObj) {
    const st = this.stage; s.dead = true; s.smoke?.(); s.smoke = null; this.untie(s); for (const t of [...s.items]) this.toss(s, t);
    if (s.me) { this.hud.banner('متت', this.seats.filter((q) => !q.dead).length > 1 ? 'گاعد تتفرج عليهم' : 'الميز ياخذ حقه', 2.2); const g = st.grade; await st.tween(1.5, (k) => { g.dim = 1 - k; }); this.lap(s, 0); s.p.root.visible = false; await st.wait(0.2); await this.lay(0); void st.go(this.wide, 0); g.wet = 0; g.colour = 0.42; for (const q of this.seats) if (!q.me && !q.dead) { this.sit(q); this.letGo(q, 0.2); } await st.tween(0.5, (k) => { g.dim = k; }); return; }
    // the tray comes off his face, and there is nobody behind it
    this.slump(s); const f = s.p.face; f.userData.home = { parent: f.parent, p: f.position.clone(), q: f.quaternion.clone(), s: f.scale.clone() }; st.scene.attach(f); const a = f.position.clone(), q0 = f.quaternion.clone(); const b = V(Math.sin(s.a) * 0.40, TY + 0.012, Math.cos(s.a) * 0.40); void st.go({ p: [b.x * 0.35, 1.40, b.z + 1.18], t: [b.x, 0.98, b.z - 0.25], f: 44 }, 0.5); this.hud.say(`<b>${s.name}</b> مات`, 2.4); const flat = new THREE.Quaternion().setFromAxisAngle(V(1), -Math.PI / 2);
    await st.tween(0.45, (k) => { f.position.lerpVectors(a, b, k); f.position.y = a.y + (b.y - a.y) * k * k + 0.10 * Math.sin(k * Math.PI); f.quaternion.slerpQuaternions(q0, flat, k); }, ease.line); this.sfx.play('tray', b); st.trauma = 0.3; const w = new THREE.Quaternion(); await st.tween(1.35, (k) => { const tilt = 0.42 * (1 - k) ** 1.6, sp = 9 + k * k * 60; w.setFromAxisAngle(V(Math.cos(sp), 0, Math.sin(sp)), tilt); f.quaternion.copy(w).multiply(flat); f.position.y = b.y + 0.10 * Math.sin(tilt); }, ease.line); await st.wait(0.25);
  }
  private revive(s: SeatObj) { s.dead = false; const f = s.p.face, h = f.userData.home as { parent: THREE.Object3D; p: THREE.Vector3; q: THREE.Quaternion; s: THREE.Vector3 } | undefined; if (h) { h.parent.add(f); f.position.copy(h.p); f.quaternion.copy(h.q); f.scale.copy(h.s); delete f.userData.home; } f.visible = true; this.sit(s); if (s.me) { this.stage.grade.colour = 0.84; } else this.letGo(s, 0.1); }
  private async judge(e: Extract<Event, { e: 'judge' }>) {
    const st = this.stage, by = this.seats[e.by]!, lied = e.says !== e.truth; const he = by.me ? 'إنت' : `<b>${by.name}</b>`; st.gloom = 1; if (!by.me) this.letGo(by, 0.4);
    if (e.caller < 0) { if (!lied) { this.hud.say('صدّگوه… وما چذب', 2); this.sit(by); return st.wait(1.0); } this.sfx.play('lie'); this.hud.say(e.stole ? `${he} چذب وصدّگوه! باگ <b>${ITEM[e.stole].name}</b>` : `${he} چذب وصدّگوه!`, 3); if (!by.me) this.sit(by, { lean: 0.2, nod: -0.2, glow: 2.2 }); if (e.stole) { const from = this.seats[e.from]!; await st.wait(0.5); await this.steal(by, from, e.stole); } else await st.wait(1.4); this.sit(by); return; }
    const c = this.seats[e.caller]!, loser = this.seats[e.loser]!; this.hud.say(`<b>${c.me ? 'إنت' : c.name}</b>: چذّاب!`, 1.6); this.sfx.play('slap', this.head(c)); if (!c.me) { this.sit(c, { lean: 0.36, yaw: this.yaw(c, this.head(by)) * 0.6 }, 9); } st.trauma = 0.35; await st.wait(1.0); this.hud.say(lied ? `${he} ${by.me ? 'انكشفت' : 'انكشف'}! الطلقة <i class="${e.truth}">${KIND[e.truth]}</i>` : `${he} ${by.me ? 'چنت صادگ' : 'چان صادگ'}! الطلقة <i class="${e.truth}">${KIND[e.truth]}</i>`, 3); this.sfx.play('lie'); await st.wait(0.7);
    if (e.cost === 'glass') { this.spill(loser, 1); if (loser.me) { st.trauma = 0.6; } else this.sit(loser, { lean: 0.1, nod: 0.5 }, 9); } else if (e.cost === 'items') { for (const t of [...loser.items]) this.toss(loser, t); this.sfx.play('drop'); } await st.wait(0.9); for (const s of this.seats) if (!s.dead) this.sit(s);
  }
  private async win(s: SeatObj, match: boolean) {
    const st = this.stage; this.hud.hush(true); if (s.me) { this.hud.banner(match ? 'فزت' : 'إلك الراوند', match ? 'طلعت من الگهوة عايش' : 'بعد راوند وتفوز', match ? 3.4 : 2.2); void st.go({ p: [0, 1.95, 1.7], t: [0, 0.9, -0.2], f: 52 }, 2.4); } else { this.hud.banner(match ? `فاز ${s.name}` : `الراوند إله: ${s.name}`, match ? 'الميز اختار' : 'باقيله راوند ويفوز', match ? 3.4 : 2.2); const h = this.head(s); st.gloom = 0.5; void st.go({ p: [h.x * 0.32, 1.44, h.z * 0.32 + 0.10], t: [h.x, h.y - 0.02, h.z], f: 40 }, 1.0); this.sit(s, { lean: 0.26, tilt: 0.22, glow: 3 }, 2); for (let i = 0; i < 6; i++) void st.wait(0.8 + i * 0.17).then(() => { s.p.pose.nod = i % 2 ? -0.10 : 0.06; s.p.speed = 14; }); }
    this.sfx.play('win'); await st.wait(match ? 3.6 : 2.5); st.gloom = 1; this.sit(s); if (match) { this.hud.hush(true); } else void this.home(0.6);
  }
}
