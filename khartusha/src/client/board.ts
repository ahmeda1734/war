// Turns what happened into what is seen: who reaches for what, where the camera looks, how long the silence is.
import * as THREE from 'three';
import type { Event, ItemId, Kind, View } from '../sim/rules.ts';
import { pace } from '../shared/pace.ts';
import type { Fx } from './fx.ts';
import { BELLY, CUT, GATE, gun as makeGun, shell, type Gun } from './gun.ts';
import { LOOKS, SIT, namePlate, person, type Hand, type Person } from './keeper.ts';
import { boxGeo, coarse, dice, matte, mesh, once, paint, pbr, put, settled } from './kit.ts';
import { Candles, flame, halo } from './candles.ts';
import { fuse } from './fuse.ts';
import { Follow, Lead, done } from './glide.ts';
import { BAR } from './fingers.ts';
import { SAW, item, narghile } from './props.ts';
import type { Sound } from './sound.ts';
import { Held, READY, dirs, palm, turn, upright } from './hands.ts';
import { ease, type Shot, type Stage, type V3 } from './stage.ts';
import { DIST, TY, around, candleSpot, handSpot, itemSpot, oval, plateSpot, seatAngle } from './table.ts';
import { ITEM, KIND, ORD, ROUND, THROWN, USED, candles, num } from './text.ts';
import { HANG, Tray } from './tray.ts';

export interface Hud { say(html: string, sec?: number): void; banner(title: string, sub: string, sec: number): void; reveal(kind: Kind | null, text: string): void; tied(on: boolean): void; hush(on: boolean): void }
export interface Thing { id: ItemId; o: THREE.Object3D; slot: number }
export interface SeatObj { i: number; name: string; a: number; me: boolean; p: Person; candles: Candles; items: Thing[]; plate: THREE.Group; smoke: (() => void) | null; beads: THREE.Object3D | null; dead: boolean; lives: number; /** how far over the table: where to, and how fast */ slide: { k: Follow; to: number; w: number }; /** counts what the hands were told */ moves: number }
interface Pose { p: THREE.Vector3; q: THREE.Quaternion }
export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z); const Y = V(0, 1, 0), Q = new THREE.Quaternion();
/** A right hand flat on one's own chest. */
const PRESS = turn(V(0.12, 1, 0.10), V(0.10, 0.02, 1));
const LIE = new THREE.Quaternion().setFromAxisAngle(Y, 0.30).multiply(new THREE.Quaternion().setFromAxisAngle(V(1), -Math.PI / 2));
const REST: Pose = { p: V(-0.02, TY + 0.034, -0.045), q: LIE };
const point = (from: THREE.Vector3, to: THREE.Vector3, roll = 0): Pose => { const x = to.clone().sub(from).normalize(), z = x.clone().cross(Y).normalize(), y = z.clone().cross(x); return { p: from, q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)).multiply(new THREE.Quaternion().setFromAxisAngle(V(1), roll)) }; };

/** Your eyes when you bend over the table. */
const OVER: Shot = { p: [0, 1.60, 0.66], t: [0.02, 0.78, -0.10], f: 60 };

/** Where the shells are set down to be counted, by where the one who brings them sits (degrees): behind the gun, clear of names, things and candles. */
/** Where a thing goes that nobody shall have: so many degrees to the right of whoever throws it, and so many metres. Always through a gap between the chairs, and where it can be seen from yours. By how many chairs after you he sits. */
const WAYS: Record<2 | 3 | 4, readonly (readonly [deg: number, far: number])[]> = { 2: [[-40, 2.9], [-85, 2.2]], 3: [[-5, 2.9], [85, 2.2], [-85, 2.2]], 4: [[-30, 2.9], [30, 2.6], [-104, 2.3], [-22, 2.6]] };
const COUNT: Record<number, [number, number]> = { 180: [-0.19, -0.28], 120: [0.02, -0.41], 240: [-0.05, -0.33], 90: [0.165, 0.325], 270: [-0.21, -0.28] };
/** Shells in a right hand, seen from it: up to three lie in the fist with their brass out behind the little finger, the next one sticks out under the thumb. */
const SPARE = [0, 1, 2].map((i) => V(-0.063 + i * 0.004, BAR.y + 0.0215 * Math.cos(i * 2.094 + 0.5), BAR.z + 0.0215 * Math.sin(i * 2.094 + 0.5))), NEXT = V(0.026, BAR.y - 0.020, BAR.z);
/** The gun is a little larger than it was drawn; shells beside it are measured in metres. */
const SCALE = 1.08;
/** The hand that feeds the gun, seen from the gun: its thumb points forward and into the belly, its fingers across it and a little forward, so that the elbow can hang. */
const FEED = (() => { const tilt = 0.87, turned = 0.42, x = V(Math.cos(tilt) * Math.cos(turned), Math.sin(tilt), Math.cos(tilt) * Math.sin(turned)), f = V(Math.sin(turned), 0, -Math.cos(turned)); return turn(x, f.clone().cross(x)); })();
/** Where such a hand has to be so that this point of it (seen from the middle of its fist) is there: metres along the gun, out of its belly, and to its side. */
const fed = (own: THREE.Vector3, x: number, out: number, z = 0) => V(x, -out, z).sub(own.clone().applyQuaternion(FEED));
/** A shell that lies in the gun, nose to the muzzle. */
const FLAT = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -Math.PI / 2); const TIP = V(0.112, -0.020, -0.008); const LONG = 0.0966; // the end of a thumb that pushes; a shell in his hand

/** How far a body comes forward when it bends all the way over the table. */
const FAR = { me: 0.26, other: 0.155 };
export class Board {
  seats: SeatObj[] = []; readonly gun: Gun; readonly hold = new THREE.Group(); you = 0; n = 2; armed = false; private hot = false; private readonly protos = new Map<ItemId, THREE.Object3D>(); private root = new THREE.Group(); private arrows: THREE.Group | null = null;
  /** the item the player touched, so that very one is used */ prefer: Thing | null = null; private gen = 0; private dirNow: 1 | -1 = 1; private readonly led: Lead; private readonly luck = dice(77);
  /** What happens to the gun inside the hands that hold it: a rattle, a blow against the shoulder, a hop on the wood, and hands that cannot keep still. */
  private shake = 0; private blow = 0; private hop = 0; private nerve = 0; private readonly shove = V(); private readonly tray: Tray; private readonly spare: THREE.Group[];
  constructor(readonly stage: Stage, readonly fx: Fx, readonly sfx: Sound, readonly hud: Hud) {
    this.gun = makeGun(); this.gun.root.scale.setScalar(SCALE); this.hold.add(this.gun.root); this.tray = new Tray(stage); this.spare = Array.from({ length: 4 }, () => { const o = fuse(shell('dark')); o.visible = false; return stage.add(o); }); this.hold.position.copy(REST.p); this.hold.quaternion.copy(REST.q); stage.add(this.hold); stage.scene.add(this.root); this.led = new Lead(stage, this.hold);
    stage.ticks.add((t, dt) => {
      this.beat(dt); const m = sfx.music; m.tick(); stage.grade.throb = Math.max(stage.pulse * this.scared, m.throb * Math.max(0, m.danger - 0.3) * 0.8); this.shake = Math.max(0, this.shake - dt * 1.6); const k = this.shake, n = this.nerve * stage.shakeScale, g = this.gun.root; const w = (a: number, b: number) => Math.sin(t * a + b) * 0.6 + Math.sin(t * a * 1.73 + b * 2.1) * 0.4;
      g.position.set(0, this.hop, 0).applyQuaternion(Q.copy(this.hold.quaternion).invert()).add(this.shove); g.position.x -= 0.13 * this.blow; g.position.y += Math.sin(t * 57) * 0.004 * k + w(39, 1) * 0.0022 * n; g.position.z += Math.sin(t * 71) * 0.004 * k + w(46, 2) * 0.0022 * n; g.rotation.set(w(33, 5) * 0.010 * n, w(37, 3) * 0.007 * n, (this.hot ? 0.62 : 0.40) * this.blow + w(43, 4) * 0.008 * n);
      let lit = 0, all = 0; for (const s of this.seats) { const l = s.slide, by = (s.me ? FAR.me : FAR.other) * l.k.step(dt, l.to, l.w); s.p.root.position.copy(this.chair(s)).addScaledVector(dirs(s.a).away, by); s.p.hands.L.slid = s.p.hands.R.slid = by; if (s.p.root.visible) { if (s.me) this.aside(s, dt); s.p.tick(t, dt); } if (!s.me) { lit += s.candles.alight; all += s.candles.max; } } stage.candle = all ? lit / all : 0;
    });
  }
  /** Nobody looks down on his own back: your chest and shoulders stay behind the lower edge of the picture, and only arms come into it. */
  private aside(s: SeatObj, dt: number) {
    const v = this.stage.at, eye = V(...v.p), h = (Math.max(v.f, this.stage.camera.fov) * Math.PI) / 360, away = dirs(s.a).away, root = s.p.root; const n = V(0, Math.cos(h), -Math.sin(h)).applyAxisAngle(V(0, 0, 1), (v.roll ?? 0) + 0.012).applyQuaternion(Q.setFromRotationMatrix(new THREE.Matrix4().lookAt(eye, V(...v.t), Y)));
    const over = s.p.reaches(n.clone().applyQuaternion(Q.copy(root.quaternion).invert())) + root.position.clone().sub(eye).dot(n) + 0.03 + 0.05 * this.stage.trauma ** 2, need = Math.min(0.6, Math.max(0, over / Math.max(0.3, n.dot(away)))); this.behind = need > this.behind ? need : this.behind + (need - this.behind) * (1 - Math.exp(-dt * 5)); root.position.addScaledVector(away, -this.behind);
  }
  private behind = 0;
  async preload(ids: readonly ItemId[]) { await Promise.all(ids.map(async (id) => { const o = await item(id); matte(o); this.protos.set(id, fuse(o, { keep: (c) => !!c.name || id === 'dice' })); })); const plate = namePlate('·'); matte(plate); plate.visible = false; this.stage.scene.add(plate); /* keeps its shader alive between two matches */ }
  thing(id: ItemId): THREE.Object3D { const o = new THREE.Group(); o.add(this.protos.get(id)!.clone(true)); return this.stage.add(o); }

  /** Everything that will ever burn, break or shine is drawn once behind the curtain, so nothing stutters later. */
  async warm() { const at = V(0, 1.2, -0.6); this.fx.blast(at, V(1), true); this.fx.bleed(at, V(1), true); const things = [...this.protos.values()].map((o) => { const c = o.clone(true); c.position.copy(at); return c; }); for (const k of ['live', 'blank', 'dark'] as const) things.push(shell(k)); for (const [i] of LOOKS.entries()) { const p = await this.body(i, false); if (!p.root.parent) things.push(p.root); } await settled(); this.stage.scene.add(...things); await this.stage.warm(); this.stage.scene.remove(...things); for (let i = 0; i < 40; i++) this.stage.update(0.05); }

  // ---- setting the table --------------------------------------------------------------------------
  async setup(names: string[], looks: number[], you: number) {
    const gen = ++this.gen; this.clear(); this.you = you; this.n = names.length; this.stage.seat(this.n); const wide = 0.82 * (oval(this.n)[0] - 1); const list: SeatObj[] = [];
    for (let i = 0; i < names.length; i++) {
      const a = seatAngle(i, you, names.length), me = i === you; const p = await this.body(looks[i]! % LOOKS.length, me); await settled(); if (gen !== this.gen) return; for (const h of [p.hands.L, p.hands.R]) h.calm.copy(handSpot(names.length, h.side)); this.fresh(p, me); p.root.position.set(Math.sin(a) * (DIST + wide * Math.abs(Math.sin(a))), 0, Math.cos(a) * DIST); p.root.rotation.y = a + Math.PI; this.keep(p.root);
      const plate = new THREE.Group(); { const f = namePlate(names[i]!); f.position.y = 0.030; f.rotation.x = -0.42; plate.add(f, mesh(boxGeo(0.20, 0.012, 0.034), pbr('dark_wood', 4, 6, { color: 0x4a382e, metal: 0 }), 0, 0.006, -0.002)); } const pl = plateSpot(names.length); plate.position.set(Math.sin(a + pl.a) * pl.r, TY, Math.cos(a + pl.a) * pl.r); plate.scale.setScalar(1.6); plate.visible = !me && !!names[i]; plate.rotation.y = me ? 0 : Math.atan2(-plate.position.x, 1.3 - plate.position.z); this.keep(plate);
      const c = candleSpot(this.n), row = new Candles(this.stage, V(c.x, TY + 0.001, c.z + (this.n > 2 ? wide * Math.abs(Math.sin(a)) : 0)).applyAxisAngle(Y, a), a + c.turn, c.s, i + 1); this.keep(row.boat); for (const k of row.each) this.keep(k.o); row.lay(0);
      const s: SeatObj = { i, name: esc(names[i]!), a, me, p, candles: row, items: [], plate, smoke: null, beads: null, dead: false, lives: 0, slide: { k: new Follow(), to: 0, w: 8 }, moves: 0 }; list.push(s); if (!me) this.sit(s); if (me) { p.root.visible = false; this.lap(s, 0); }
    }
    this.seats = list; if (this.n > 2) { this.arrows = this.dirMark(); this.keep(this.arrows); }
    if (this.n < 3) this.keep(this.pipe());
  }
  /** The water pipe on the floor beside a table for two. */
  private readonly pipe = once(() => fuse(put(coarse(0.6, () => narghile(0x5a1616, [[0.13, 0.33, 0.02], [0.17, 0.18, 0.09], [0.12, 0.04, 0.17], [0.0, 0.012, 0.20], [-0.13, 0.012, 0.13], [-0.10, 0.012, -0.10], [0.06, 0.02, -0.15]], 11).root), 0.735, 0, -0.93, Math.PI, 1.52)));
  /** Bodies are heavy to make, so each is made once and sits down again. */
  private readonly bodies = new Map<string, Promise<Person>>();
  private body(look: number, me: boolean) { const k = `${look}${me ? 'me' : ''}`; let p = this.bodies.get(k); if (!p) { p = person(LOOKS[look]!, look * 3 + 1, me); this.bodies.set(k, p); } return p; }
  private fresh(p: Person, me: boolean) { p.root.visible = true; p.face.visible = true; Object.assign(p.pose, SIT(), me ? {} : { lean: 0.13 }); Object.assign(p.now, p.pose); p.speed = 5; p.soak(0); p.hands.L.rest(0); p.hands.R.rest(0); }
  private keep(o: THREE.Object3D) { this.stage.add(o); this.root.add(o); }
  clear() { this.quiet(); for (const s of this.seats) { if (s.dead) this.revive(s); s.candles.stop(); s.smoke?.(); for (const t of s.items) this.stage.scene.remove(t.o); if (s.beads) this.stage.scene.remove(s.beads); s.plate.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | THREE.Material[] | undefined; if (Array.isArray(m)) for (const q of new Set(m)) { (q as THREE.MeshStandardMaterial).map?.dispose(); q.dispose(); } }); } this.seats = []; this.root.clear(); this.litter = []; this.arrows = null; this.lay(0); this.hot = false; this.gun.saw(false); this.armed = false; this.holder = null; this.held?.release(); this.held = null; for (const h of this.carried) h.release(); this.carried.clear(); this.tray.root.visible = false; for (const o of this.spare) { this.stage.scene.add(o); o.visible = false; } this.gun.lid.rotation.z = 0; this.shove.set(0, 0, 0); }
  private spot(o: THREE.Object3D, a: number, x: number, z: number, turn: number, s: number) { if (this.n > 2) z += 0.82 * (oval(this.n)[0] - 1) * Math.abs(Math.sin(a)); o.position.copy(V(x, TY + 0.001, z).applyAxisAngle(Y, a)); o.rotation.set(0, a + turn, 0); o.scale.setScalar(s); }
  /** Which way the turn goes, painted on the wood. */
  private dirMark(): THREE.Group { const t = paint(1024, 1024, (c, w) => { c.clearRect(0, 0, w, w); c.translate(w / 2, w / 2); c.strokeStyle = c.fillStyle = 'rgba(214,190,140,.8)'; c.lineWidth = 9; for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * Math.PI / 2 + 0.5); c.beginPath(); c.arc(0, 0, w * 0.47, 0.1, 0.62); c.stroke(); const a = 0.1, x = Math.cos(a) * w * 0.47, y = Math.sin(a) * w * 0.47; c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(-24, 14); c.lineTo(2, -34); c.lineTo(24, 16); c.fill(); c.restore(); } }); const g = new THREE.Group(); const m = mesh(new THREE.PlaneGeometry(0.86, 0.86).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, roughness: 1, side: THREE.DoubleSide }), 0, TY + 0.0016, 0, false); g.add(m); return g; }

  /** Puts everything where the view says it is, without a story. */
  snap(v: View) {
    v.seats.forEach((q, i) => { const s = this.seats[i]; if (!s) return; this.count(s, q.lives, q.max);
      const want = [...q.items]; for (const t of [...s.items]) { const k = want.indexOf(t.id); if (k < 0) this.toss(s, t); else want.splice(k, 1); } for (const id of want) this.give(s, id);
      if (q.hidden && !s.smoke) this.veil(s); if (!q.hidden && s.smoke) { s.smoke(); s.smoke = null; } if (q.tied && !s.beads) this.tie(s); if (!q.tied) this.untie(s); if (s.me) this.hud.tied(q.tied);
      if (q.lives <= 0 && !s.dead) { s.dead = true; if (!s.me) { this.slump(s); s.p.face.visible = false; } } if (q.lives > 0 && s.dead) this.revive(s); });
    if (this.hot !== v.hot) { this.hot = v.hot; this.gun.saw(v.hot); } this.turnArrows(v.dir, 0); if (v.round >= 0) { const on = v.round % 2 === 0; if (this.stage.isNight === on) this.stage.power(on); this.sfx.music.night = !on; }
  }
  private turnArrows(dir: 1 | -1, sec: number) { if (!this.arrows || (dir === this.dirNow && sec)) return; this.dirNow = dir; const m = this.arrows.children[0]!; const to = dir > 0 ? 1 : -1, from = m.scale.x; void this.stage.tween(sec, (k) => { m.scale.x = from + (to - from) * k; this.arrows!.rotation.y = k * Math.PI * 2 * to; }); }
  private count(s: SeatObj, lives: number, max: number) { s.lives = lives; if (s.candles.max !== max) s.candles.lay(max); s.candles.each.forEach((_, i) => s.candles.set(i, i < lives)); }
  private free(s: SeatObj) { let i = 0; while (s.items.some((t) => t.slot === i)) i++; return i; }
  private give(s: SeatObj, id: ItemId): Thing { const slot = this.free(s), t: Thing = { id, o: this.thing(id), slot }; const q = itemSpot(slot, this.n, id); this.spot(t.o, s.a, q.x, q.z, q.turn, q.s); s.items.push(t); return t; }
  private toss(s: SeatObj, t: Thing) { s.items = s.items.filter((x) => x !== t); this.stage.scene.remove(t.o); }
  /** Everybody leans in a little: the table is what matters. */
  private lap(s: SeatObj, sec: number) { for (const h of [s.p.hands.L, s.p.hands.R]) h.rest(sec, V(h.side * 0.24, 0.58, 0.24)); }

  // ---- places for the camera ----------------------------------------------------------------------
  get wide(): Shot { return this.n > 2 ? { p: [0, 1.90, 1.24], t: [0, 0.80, -0.14], f: 59 } : { p: [0, 1.79, 1.18], t: [0, 0.82, -0.23], f: 60 }; }
  private head(s: SeatObj): THREE.Vector3 { if (s.me) return V(0, 1.42, 1.02); s.p.head.updateWorldMatrix(true, false); return s.p.head.localToWorld(V(0, 0.10, 0.10)); }
  private chest(s: SeatObj) { const h = this.head(s); h.y -= 0.22; return h; }
  /** The table; while somebody else thinks, the eye drifts up to his face. */
  /** While you lean over the table your eyes go with you; the way home waits for that. */
  private bending: Promise<void> | null = null;
  async home(sec = 0.9, who?: SeatObj): Promise<void> {
    while (this.bending) await this.bending; const w = this.wide; if (!who || who.me || this.seats[this.you]?.dead) return this.stage.go(w, sec); const x = Math.sin(who.a); return this.stage.go({ p: [x * 0.10, w.p[1] - 0.10, w.p[2] - 0.02], t: [x * 0.22, w.t[1] + 0.13, w.t[2] - 0.04], f: w.f - 4 }, sec); }
  /** Two people, or one of them, seen from your chair. */
  private sight(a: SeatObj, b: SeatObj): Shot { const m = this.head(a).lerp(this.head(b), 0.5); return { p: [-m.x * 0.35, 1.62, 1.22], t: [m.x * 0.95, 1.22, m.z * 0.9], f: a === b ? 40 : 46, roll: 0.02 }; }
  /** The same picture, creeping up. */
  private closer(v: Shot, k: number, roll: number): Shot { return { p: v.p.map((x, i) => x + (v.t[i]! - x) * k) as V3, t: v.t, f: v.f * (1 - k * 0.9), roll: (v.roll ?? 0) + roll }; }

  // ---- the gun ------------------------------------------------------------------------------------
  /** `lift`: how much higher than a straight line; `land`: how hard it arrives. */
  private gunTo(to: Pose, sec: number, lift: number | THREE.Vector3 = 0, land = 0) { return this.led.go(to.p, to.q, sec, lift, land); }
  private lay(sec: number) { if (!sec) { this.led.jump(REST.p, REST.q); return Promise.resolve(); } return this.gunTo(REST, sec, 0.05); }
  private holder: SeatObj | null = null;
  /** One hand after the other, so that the gun is never in nobody's. A newer word cancels what has not begun yet. */
  private move(s: SeatObj, ...list: [h: Hand, to: THREE.Object3D | null, after: number, sec: number][]) {
    const g = ++s.moves; for (const [h, to, after, sec] of list) { const go = () => { if (g !== s.moves || (to && h.grab === to)) return; if (to) h.take(to, sec); else if (h.grab) this.relax(s, h, sec); }; if (after > 0) void this.stage.wait(after).then(go); else go(); }
  }
  private relax(s: SeatObj, h: Hand, sec: number) { if (s.me) this.wait(h, sec); else h.rest(sec); }
  /** Your free hand waits at the edge of the table, just out of sight. */
  private wait(h: Hand, sec: number) { h.place(sec, V(h.side * 0.19, 0.92, 0.33), h.side > 0 ? READY : turn(V(0, 1, 0), V(-1, 0, 0))); }
  /** Hands move along the gun to where one shoots from. Whoever holds it with one hand brings the other one first. */
  private grip(s: SeatObj, sec: number) { s.p.root.visible = true; this.holder = s; const g = this.gun.grip, { L, R } = s.p.hands; const alone = !L.grab, a = sec * 0.60; if (s.me && alone) { this.move(s, [L, g.L, sec * 0.72, sec * 0.95], [R, g.R, sec * 1.60, a]); return; } this.move(s, alone ? [L, g.L, 0, a] : [R, g.R, 0, a], alone ? [R, g.R, a * 0.92, a] : [L, g.L, a * 0.92, a]); }
  /** Is the muzzle to his right? Then his right hand is at the stock with its thumb inwards; whoever sits opposite sees it the other way round. */
  private muzzleRight(s: SeatObj, q = this.hold.quaternion) { return V(1).applyQuaternion(q).dot(dirs(s.a).right) > 0; }
  /** Who holds what on a gun that lies on the table, left hand first. Arms never cross: with the muzzle to his right he either lifts it with the right hand alone (to shoot), or holds the stock in the left hand and the pump in the right one (to look at it). */
  private places(s: SeatObj, look: boolean, q?: THREE.Quaternion): [THREE.Object3D | null, THREE.Object3D] { const g = this.gun.grip; return !this.muzzleRight(s, q) ? [g.pump, g.stock] : look ? [g.stock, g.pump] : [null, g.tableR]; }
  /** Whoever sits where the gun points (1) or where it ends (-1) cannot reach both grips; everybody else (0) sits beside it. */
  private end(s: SeatObj): -1 | 0 | 1 { return Math.abs(Math.sin(s.a)) < 0.5 ? 0 : V(1).applyQuaternion(REST.q).dot(dirs(s.a).away) < 0 ? 1 : -1; }
  /** Leans over the table and puts both hands on the gun where it lies. */
  private async reach(s: SeatObj, sec = 0.5, look = false) {
    if (this.holder === s) return; if (this.stowing) await this.stowing; s.p.root.visible = true; if (s.me) void this.stage.go(OVER, sec * 1.2); const e = this.end(s), { L, R } = s.p.hands;
    // hands that are still under the table come up first, and then he bends
    if (!s.me && [L, R].some((h) => h.root.getWorldPosition(V()).y < TY - 0.08)) void this.stage.wait(sec * 0.34).then(() => { if (!s.dead) this.lunge(s, 1, sec * 0.7); }); else this.lunge(s, s.me ? 0.85 : 1, sec);
    if (e) { // the right hand draws it over by the near end, and in the air the left one joins it
      const g = ++this.grabs, k = this.gun.grip, d = dirs(s.a); this.move(s, [R, e > 0 ? k.tableL : k.tableR, 0, sec]); await this.stage.wait(sec * 1.04); if (g !== this.grabs) return; this.holder = s; this.sfx.play('lift', this.hold.position); const at = this.from(s, -0.02, 1.02, 0.60, 0.45); this.lunge(s, 0.45, 0.6); void this.gunTo(point(at, at.clone().addScaledVector(e > 0 ? d.right : d.away, -e).add(V(0, 0.10, 0))), 0.6, 0.04); this.move(s, [L, k.L, 0.22, 0.36]); await this.stage.wait(0.6); return;
    }
    const [l, r] = this.places(s, look); this.move(s, [R, r, 0, sec], [L, l, sec * 0.16, sec]); if (s.me && !l) this.wait(L, sec * 1.1); const g = ++this.grabs; await this.stage.wait(sec * (l ? 1.18 : 1.04)); if (g !== this.grabs) return; this.holder = s; this.sfx.play('lift', this.hold.position);
  }
  /** Where somebody sits. */
  private chair(s: SeatObj) { const w = Math.abs(Math.sin(s.a)); return V(Math.sin(s.a) * (DIST + 0.82 * (oval(this.n)[0] - 1) * w), 0, Math.cos(s.a) * DIST); }
  /** A point of somebody's own space, as if he bent `k` of the way over the table, wherever he is at this moment. */
  private from(s: SeatObj, x: number, y: number, z: number, k = 0) { return V(x, y, z).applyAxisAngle(Y, s.a + Math.PI).add(this.chair(s)).addScaledVector(dirs(s.a).away, (s.me ? FAR.me : FAR.other) * k); }
  /** How far somebody bends over the table: 0 sits, 1 reaches the middle. Your own body only has to bring its arms. */
  private lunge(s: SeatObj, k: number, sec: number) { if (s.me) this.sit(s, { lean: 0.16 + 0.24 * k }, 3.2 / Math.max(0.2, sec)); else this.sit(s, { lean: 0.13 + 0.50 * k, nod: -0.30 * k }, 3.2 / Math.max(0.2, sec)); s.slide.to = k; s.slide.w = 5.2 / Math.max(0.15, sec); }
  /** A hand that has nothing to do goes back to its place, or into the beads if it was tied. */
  private calm(s: SeatObj, h: SeatObj['p']['hands']['L'], sec: number) { if (s.beads) h.rest(sec, V(h.side * 0.075, 0.772, 0.332), h.side * 0.2); else h.rest(sec); }
  private letGo(s: SeatObj, sec: number) {
    if (this.holder === s) this.holder = null; const { L, R } = s.p.hands; const g = ++s.moves; this.lunge(s, 0, sec); if (!s.me) { for (const [h, t] of [[R, sec], [L, sec * 1.15]] as const) if (h.root.getWorldPosition(V()).y > TY - 0.08) this.calm(s, h, t); else void this.stage.wait(sec * 0.35).then(() => { if (g === s.moves) this.calm(s, h, t); }); return; } this.lap(s, sec); void this.stage.wait(sec * 1.05).then(() => { if (!R.grab && !L.grab) s.p.root.visible = false; });
  }
  private sit(s: SeatObj, o: Partial<ReturnType<typeof SIT>> = {}, speed = 5) { Object.assign(s.p.pose, SIT(), s.me ? {} : { lean: 0.13 }, o); s.p.speed = speed; }
  /** Yaw, in the figure's own frame, towards a point. */
  private yaw(s: SeatObj, to: THREE.Vector3) { const l = to.clone().sub(this.chair(s)).applyAxisAngle(Y, -(s.a + Math.PI)); return Math.atan2(l.x, l.z); }
  private aimAt(s: SeatObj, to: THREE.Vector3): { pose: Pose; yaw: number } { const y = this.yaw(s, to); const l = (s.me ? V(-0.15, 1.27, 0.24) : V(-0.070, 1.235, 0.42)).applyAxisAngle(Y, y * 0.9); return { pose: point(this.from(s, l.x, l.y, l.z, s.me ? 0.1 : 1), to, s.me ? 0 : -0.10), yaw: y }; }
  private atSelf(s: SeatObj): Pose { return s.me ? point(V(0.07, 1.00, 0.30), V(0, 1.47, 1.02)) : point(this.from(s, -0.03, 1.02, 0.665, 1), this.from(s, 0, 1.42, 0.20, 1)); }
  /** The blow against the shoulder. The hands stay on it and take it. */
  private kick(sec: number) { void this.stage.tween(sec, (k) => { this.blow = Math.min(1, k * 9) * (1 - k) ** 2.2; }, ease.line); }
  private muzzle() { this.gun.muzzle.updateWorldMatrix(true, false); const at = this.gun.muzzle.getWorldPosition(V()); const dir = V(1).applyQuaternion(this.hold.quaternion); return { at, dir }; }
  /** The player lifted it and is choosing. */
  async arm(on: boolean) { const s = this.seats[this.you]; if (!s || on === this.armed) return; this.armed = on; const g = ++this.arming; if (on) { this.dread(0.14, 1.2); await this.reach(s, 0.45); if (g !== this.arming) return; void this.home(0.8); this.lunge(s, 0.1, 0.7); this.grip(s, 0.62); await this.gunTo({ p: V(0.13, 1.06, 0.50), q: point(V(), V(-0.15, 0.10, -1)).q }, 0.78, 0.03); } else { this.dread(0, 0.6); await this.down(s, 0.62); } }
  private arming = 0;
  /** Lays it back in the middle, hands on it to the end. */
  private grabs = 0;
  private async down(s: SeatObj, sec: number, look = false) {
    this.grabs++;
    let free = () => {}; if (s.me) { this.bending = new Promise((ok) => { free = () => { this.bending = null; ok(); }; }); void this.stage.go(OVER, sec); }
    const g = this.gunTo(REST, sec, 0.04), n = this.grabs; void this.stage.wait(sec * 0.14).then(() => { if (n === this.grabs) this.lunge(s, s.me ? 0.85 : 1, sec * 0.9); }); if (this.holder === s) { const [l, r] = this.places(s, look, REST.q), { L, R } = s.p.hands, d = sec * 0.44, e = this.end(s), k = this.gun.grip; if (e) this.move(s, [R, e > 0 ? k.tableL : k.tableR, sec * 0.06, d], [L, null, sec * 0.10, d]); else if (l) this.move(s, [L, l, sec * 0.10, d], [R, r, sec * 0.52, d]); else this.move(s, [R, r, sec * 0.10, d], [L, null, sec * 0.52, d]); }
    await g; this.sfx.play('put', REST.p); this.hum(0.25); await this.stage.wait(0.10); this.letGo(s, 0.6); if (!s.me && !s.dead) this.sit(s, {}, 4); free(); if (s.me) void this.home(0.75);
  }
  private hum(k: number) { this.shake = Math.max(this.shake, k); }
  private async rack(sec = 0.5) { this.sfx.play('pump', this.hold.position); const p = this.gun.pump; await this.stage.tween(sec, (k) => { const a = Math.min(1, k / 0.42), b = Math.max(0, (k - 0.55) / 0.45); p.position.x = -0.075 * (ease.out(a) - ease.io(b)); }, ease.line); p.position.x = 0; this.hum(0.5); }

  // ---- fear ---------------------------------------------------------------------------------------
  /** One heart for the whole table. */
  private readonly heart = { k: 0, rate: 62, phase: 0 }; private scared = 0; private dreads = 0;
  private beat(dt: number) { const h = this.heart; if (h.k <= 0) return; h.phase += (dt * h.rate) / 60; if (h.phase < 1) return; h.phase %= 1; this.stage.pulse = h.k; this.sfx.beat(h.k, h.rate); if (h.k > 0.5) this.stage.buzz(16 + 20 * h.k); }
  private afraid(v: number) { this.scared = v; this.stage.tremble = v; this.nerve = v; this.heart.k = v > 0 ? Math.min(1, 0.30 + 0.70 * v) : 0; this.heart.rate = 62 + 94 * v ** 1.15; this.sfx.dread(v); }
  /** Fear comes slowly: the picture trembles, the heart runs, something hums under the floor. */
  private dread(to: number, sec: number) { const g = ++this.dreads, a = this.scared; if (!this.heart.k && to > 0) this.heart.phase = 0.6; void this.stage.tween(sec, (k) => { if (g === this.dreads) this.afraid(a + (to - a) * k); }, ease.io); }
  /** And is gone at once. */
  private quiet() { this.dreads++; this.afraid(0); }

  // ---- what lies under a finger ---------------------------------------------------------------------
  get me() { return this.seats[this.you]; }
  /** Where to put the words that belong to a thing: just below it on the page. */
  under(t: Thing) { const s = this.me!; const p = t.o.position.clone().add(V(0, 0, 0.062 * (this.n < 3 ? 1 : 0.8)).applyAxisAngle(Y, s.a)); return this.stage.screen(p); }
  /** The face of somebody sitting straight, as you see it from your chair, whatever he and the camera are doing right now: a button there must not run away from a finger. */
  over(i: number) { return this.stage.screen(this.from(this.seats[i]!, 0, 1.458, 0.21), this.wide); }
  /** The nearest thing to a point of the page: an item of anybody, or the gun. */
  touch(x: number, y: number): { t: Thing; seat: number } | 'gun' | null {
    let best: { t: Thing; seat: number } | 'gun' | null = null, bd = this.stage.h * 0.085; for (const s of this.seats) for (const t of s.items) { const p = this.stage.screen(t.o.position.clone().add(V(0, 0.02, 0))); const d = Math.hypot(p.x - x, p.y - y) * (s.me ? 1 : 1.6); if (d < bd) { bd = d; best = { t, seat: s.i }; } }
    const a = this.stage.screen(this.hold.localToWorld(V(-0.48))), b = this.stage.screen(this.hold.localToWorld(V(0.56))); const l = Math.max(1, (b.x - a.x) ** 2 + (b.y - a.y) ** 2), k = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / l)); const d = Math.hypot(a.x + (b.x - a.x) * k - x, a.y + (b.y - a.y) * k - y); if (d < Math.min(bd, this.stage.h * 0.075)) best = 'gun'; return best;
  }

  // ---- one event ----------------------------------------------------------------------------------
  /** `next`: what follows in the same step, so a last shot is not shown as a wound. */
  async play(e: Event, next: Event[]): Promise<void> {
    const S = this.seats, st = this.stage; const who = 'seat' in e && e.seat !== undefined ? S[e.seat] : undefined; void pace;
    switch (e.e) {
      case 'round': return this.round(e.round, e.lives);
      case 'load': return this.load(e.live, e.blank);
      // everybody at once, so the first of these events shows all of them
      case 'deal': { if (this.dealt.delete(e)) return; const all = [e]; for (const f of next) { if (f.e !== 'deal') break; all.push(f); this.dealt.add(f); } await Promise.all(all.map((f, i) => this.bring(S[f.seat]!, f.items, i * 0.13))); return st.wait(0.2); }
      case 'turn': { this.hud.hush(false); st.gloom = 1; this.sfx.music.go('table', 1.2); if (who && !who.me) this.sit(who, { lean: 0.20, nod: 0.05 }); void this.home(0.7, who); return st.wait(0.4); }
      case 'freed': { this.hud.say(who!.me ? 'راح عليك دورك… انفكت إيدك' : `<b>${who!.name}</b> راح عليه دوره`); this.sfx.play('beads', who!.p.root.position); this.untie(who!); if (who!.me) this.hud.tied(false); return st.wait(1.0); }
      case 'use': return this.use(who!, e.item, e.at === undefined ? null : S[e.at]!, e.off);
      case 'peek': return this.peek(who!, e.kind ?? null);
      case 'fate': return this.fate(who!, e.pos ?? 0, e.kind ?? null);
      case 'steal': return this.steal(who!, S[e.from]!, e.item);
      case 'dose': return this.dose(who!, e.good, e.candles, next);
      case 'eject': return this.eject(e.kind);
      case 'shot': return this.shot(S[e.by]!, S[e.at]!, e.kind, e.hurt, e.missed, next);
      case 'out': return this.out(who!);
      case 'swear': { this.hud.say(`<b>${who!.me ? 'إنت' : who!.name}</b> ${who!.me ? 'حلفت' : 'يحلف'} إن الطلقة الجاية <i class="${e.says}">${KIND[e.says]}</i>`, 3); this.sfx.play('oath'); st.gloom = 0.7; if (!who!.me) { this.sit(who!, { lean: 0.16, nod: 0.05, tilt: 0.16, glow: 1.6 }, 3.5); who!.moves++; who!.p.hands.R.place(0.65, V(0.03, 1.13, 0.262), PRESS); } return st.wait(1.0); }
      case 'judge': return this.judge(e);
      case 'win': return this.win(who!, e.match);
    }
  }
  private async round(r: number, lives: number) {
    const st = this.stage, on = r % 2 === 0, gen = this.gen; this.sfx.music.end(0.5); this.sfx.music.night = !on; const clean = () => { for (const s of this.seats) { if (s.dead) this.revive(s); s.smoke?.(); s.smoke = null; this.untie(s); for (const t of [...s.items]) this.toss(s, t); this.sit(s); if (!s.me) this.letGo(s, 0.4); } this.quiet(); this.hot = false; this.gun.saw(false); void this.lay(0.3); this.turnArrows(1, 0); st.grade.colour = 0.84; for (const s of this.seats) { this.count(s, 0, lives); s.p.soak(0); } this.fx.wash(); }; st.gloom = 1; void this.home(1.4); this.hud.tied(false);
    // what was on the table goes while nobody can see it
    if (st.isNight === on) { this.sfx.play('power'); for (const v of [0.2, 1, 0.1, 0.7, 0]) { st.flicker = v; await st.wait(0.09); } if (gen !== this.gen) return; clean(); st.power(on); st.flicker = on ? 0.3 : 0; await st.wait(on ? 0.15 : 0.5); st.flicker = 1; } else { clean(); await st.wait(0.2); } if (gen !== this.gen) return;
    this.hud.banner(ROUND[r] ?? 'راوند', on ? candles(lives) : `انطفت الكهرباء · ${candles(lives)}`, 2.6); this.sfx.play('round'); this.sfx.music.go('table', 1.4);
    for (let i = 0; i < lives; i++) { for (const s of this.seats) { s.candles.light(i); s.lives = i + 1; } this.sfx.play('flame', undefined, 0.8, 0.9 + i * 0.07); await st.wait(0.30); } await st.wait(1.0);
  }
  /** Who brings the shells: the one across from you, if nobody tied his hands. */
  private loader() { return this.seats.filter((q) => !q.me && !q.dead).sort((p, q) => (Number(!!p.beads) - Number(!!q.beads)) * 4 + Math.cos(p.a) - Math.cos(q.a))[0]; }
  private async load(live: number, blank: number) {
    const st = this.stage, n = live + blank, who = this.loader(), gen = this.gen, gone = () => gen !== this.gen; this.hot = false; this.gun.saw(false); st.gloom = 0.8; if (!who) return;
    const { L, R } = who.p.hands, K = this.gun.grip, G = this.gun.root, lid = this.gun.lid, tray = this.tray, e = this.end(who), T = e < 0 ? L : R, d = dirs(who.a);
    // up beside his chair, over his candles and down behind the gun, hanging from one fist
    const [sx, sz] = COUNT[Math.round((who.a * 180) / Math.PI)] ?? COUNT[180]!, set = V(sx, TY + 0.0015 + HANG, sz), f = (x: number, y: number, z: number) => this.from(who, T.side * x, y, z), near: Shot = { p: [sx * 0.6, 1.36, sz + 0.64], t: [sx, 0.815, sz + 0.01], f: 40 };
    const over = f(0.47, 1.36, 0.40), way = new THREE.CatmullRomCurve3([f(0.47, 0.50, 0.10), f(0.54, 0.95, 0.17), over, set.clone().lerp(over, 0.24).setY(1.27), set], false, 'centripetal'), /* low beside his chair the arm hangs and the fingers point down; the roller lets the fist turn while the tray hangs */ along = (k: number) => { const x = Math.min(1, Math.max(0, k)); way.getPointAt(x, tray.g.position); tray.g.quaternion.copy(palm(d, T.side, -1.25 * done(Math.min(1, Math.max(0, (0.98 - tray.g.position.y) / 0.46))), 0.25)); };
    along(0); tray.show(live, blank, Math.atan2(near.p[0] - sx, near.p[2] - sz)); who.moves++; T.firm = 2.3; T.take(tray.g, 0.50); void st.go({ p: [sx * 0.3, 1.66, 1.00], t: [sx * 0.6, 0.95, sz], f: 52 }, 0.8); await st.wait(0.50); if (gone()) return;
    tray.root.visible = true; this.sfx.play('rattle', tray.g.position, 0.4, 0.8); void st.wait(0.40).then(() => { if (!gone()) { this.lunge(who, 0.8, 0.95); void st.go(near, 1.2); } }); await st.tween(1.25, along, done); if (gone()) return; tray.land(); this.sfx.play('put', set, 0.5); this.sfx.play('clink', set, 0.6, 0.8); who.candles.gust = 0.3;
    // it stands there for as long as it takes to count them once; nobody says a number
    who.p.pose.nod = 0.10; await st.wait(0.75 + n * 0.10); who.p.pose.nod = -0.22; who.p.pose.glow = 1.7; await st.wait(0.75 + n * 0.10); if (gone()) return;
    // it goes back the way it came, and meanwhile his other hand has the gun: from here on nobody sees a shell again
    st.gloom = 0.5; tray.lift(); void st.go({ p: [sx * 0.22, 1.60, 1.02], t: [Math.sin(who.a) * 0.20, 0.90, Math.cos(who.a) * 0.20 - 0.02], f: 50 }, 1.1); if (e < 0) R.rest(0.55, V(-0.20, 0.79, 0.35)); this.sfx.play('rattle', set, 0.4, 0.9); void st.wait(0.22).then(() => { if (!gone()) this.lunge(who, 0.1, 0.5); }); const cleared = st.tween(1.0, (k) => along(1 - k), done).then(() => { if (!gone()) { tray.root.visible = false; T.firm = 2; T.rest(0.45, V(T.side * 0.34, 0.60, 0.04)); } });
    const [first, at] = e < 0 ? [R, K.tableR] : [L, e ? K.tableL : K.pump]; await st.wait(0.66); if (gone()) return; this.lunge(who, 1, 0.5); first.take(at, 0.55); await st.wait(0.57); if (gone()) return; this.holder = who; this.sfx.play('lift', this.hold.position);
    // up in front of his chest, muzzle to his left, and it rolls over until its belly looks up at you
    const pose = this.feeding(who), up = this.gunTo(pose, 0.9, 0.05); this.lunge(who, 0.12, 0.9); void st.go(this.gate(pose), 1.3); await cleared; if (gone()) return;
    // the other hand comes to it before the first one lets go
    L.firm = 1.6; if (e < 0) { await st.wait(0.46); if (gone()) return; L.take(K.load, 0.48); await st.wait(0.50); } else { /* not before he has sat up again: bent forward, his shoulder is where the stock will be */ await st.wait(0.50); if (gone()) return; R.take(K.stock, 0.48); await st.wait(0.50); if (gone()) return; L.take(K.load, 0.36); await st.wait(0.38); } await up; if (gone()) return;
    // everything from here on is measured from the gun: `X` along it, `D` out of its belly
    G.updateWorldMatrix(true, false); const inv = G.getWorldQuaternion(new THREE.Quaternion()).invert(), g = new THREE.Object3D(), led = new Lead(st, g), on = (x: number, out: number) => V(x / SCALE, -out / SCALE); G.add(g);
    const lean = V(1).applyQuaternion(FEED), B = fed(NEXT.clone().sub(BAR), 0.0579, 0.108, -LONG * lean.z).divideScalar(SCALE), A = B.clone().add(on(-0.022, 0.056)), D = fed(TIP, 0.127, 0.045).divideScalar(SCALE), wA = G.localToWorld(A.clone()), wLap = this.from(who, -0.27, 0.55, 0.08, 0.12), lap = G.worldToLocal(wLap.clone()), lapQ = inv.clone().multiply(upright(d, -1, 0.2)); const bow = (a: THREE.Vector3, b: THREE.Vector3) => around(a, b)?.applyQuaternion(inv).divideScalar(SCALE) ?? 0.02;
    led.jump(lap, lapQ); R.take(g, 0.42); await st.wait(0.44); const one = n > 5 ? 0.86 : 1;
    for (let i = 0; i < n && !gone();) {
      // a handful out of his lap, where he mixed them
      const hand = Math.min(4, n - i), own = this.spare.slice(0, hand); own.forEach((o, k) => { R.root.add(o); o.visible = true; o.scale.setScalar(1.05); o.rotation.set(0, 0, -Math.PI / 2); o.position.copy(SPARE[k] ?? SPARE[0]!); }); if (i === 0) { this.sfx.play('rattle', wLap, 0.9); await st.tween(0.34, (k) => { g.position.y = lap.y + Math.sin(k * Math.PI * 5) * 0.012 * (1 - k); }, ease.line); led.jump(lap, lapQ); } else this.sfx.play('rattle', wLap, 0.5, 1.15);
      const slide = (o: THREE.Object3D, sec: number) => { const a = o.position.clone(); void st.tween(sec, (k) => { if (o.parent === R.root) o.position.lerpVectors(a, NEXT, k); }); }; void st.wait(0.30).then(() => slide(own[hand - 1]!, 0.18)); await led.go(A, FEED, 0.50, bow(wLap, wA));
      for (let j = hand - 1; j >= 0 && !gone(); j--, i++) {
        const sh = own[j]!; if (i % 3 === 1) { who.p.pose.nod = -0.06; who.p.pose.glow = 2.1; } else { who.p.pose.nod = 0.17; who.p.pose.glow = 1.3; }
        // the nose goes in under the lid; the thumb lays it flat and pushes it home, until the catch behind it clicks
        void st.tween(0.20 * one, (k) => { lid.rotation.z = 0.30 * Math.max(0, k * 2 - 1); }, ease.line); await led.go(B, FEED, 0.20 * one, 0, 0.35); G.attach(sh); const p0 = sh.position.clone(), q0 = sh.quaternion.clone(); void led.go(D, FEED, 0.30 * one, 0, 0.2);
        await st.tween(0.30 * one, (k) => { const u = ease.io(Math.min(1, k / 0.55)), w = Math.max(0, (k - 0.45) / 0.55) ** 1.4; sh.position.copy(p0).lerp(on(0.0590, 0.0300), u); sh.position.x += (0.140 - 0.0590) / SCALE * w; sh.quaternion.slerpQuaternions(q0, FLAT, u); lid.rotation.z = 0.30 + 0.30 * u; R.push = Math.min(1, k * 1.7); this.shove.set(0.006, 0.004, 0).multiplyScalar(w); }, ease.line);
        this.sfx.play('insert', undefined, 0.85, 0.94 + i * 0.015); this.hum(0.45); sh.visible = false; void st.tween(0.16, (k) => { this.shove.set(0.006, 0.004, 0).multiplyScalar(1 - k); }); void st.tween(0.18 * one, (k) => { R.push = 1 - k; }); void st.wait(0.09 * one).then(() => st.tween(0.16, (k) => { lid.rotation.z = 0.60 * (1 - k) * (1 - k) * Math.abs(Math.cos(k * 7)); }, ease.line)); if (j > 0) { slide(own[j - 1]!, 0.20 * one); await led.go(A, FEED, 0.26 * one); }
      }
      if (i < n) await led.go(lap, lapQ, 0.44, bow(wA, wLap));
    }
    led.stop(); if (gone()) { G.remove(g); return; }
    // the first of them goes up in front of the hammer, and he lays it back
    R.take(K.stock, 0.44); this.sit(who, { lean: 0.13 + 0.06, nod: -0.08, glow: 1.8 }, 4); await st.wait(0.46); G.remove(g); if (gone()) return; await this.rack(0.6); if (gone()) return; st.gloom = 1; void this.home(1.0); await this.down(who, 0.8, true); L.firm = 2;
  }
  /** How somebody holds the gun to feed it. */
  private feeding(s: SeatObj): Pose { const yaw = 0.20, up = 0.11, x = V(Math.cos(yaw) * Math.cos(up), Math.sin(up), Math.sin(yaw) * Math.cos(up)), y = V(0, -Math.cos(BELLY), -Math.sin(BELLY)); y.addScaledVector(x, -y.dot(x)).normalize(); return { p: this.from(s, -0.13, 1.03, 0.47, 0.12), q: new THREE.Quaternion().setFromAxisAngle(Y, s.a + Math.PI).multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)))) }; }
  /** Close enough to see the shells go in, far enough to see his face. */
  private gate(at: Pose): Shot { const c = V((GATE.a + GATE.b) / 2, GATE.y).multiplyScalar(SCALE).applyQuaternion(at.q).add(at.p), u = V(0, 0, 1.0).sub(c).setY(0).normalize(); return { p: [c.x + u.x * 0.80, c.y + 0.66, c.z + u.z * 0.80], t: [c.x, c.y + 0.115, c.z - 0.10], f: 42 }; }

  // ---- items --------------------------------------------------------------------------------------
/** The thing somebody is using, while it is in his hand. */
  private held: Held | null = null; private last: SeatObj | null = null;
  /** Leans towards a thing as far as an arm needs. */
  private bend(s: SeatObj, t: Thing) { s.items = s.items.filter((x) => x !== t); this.reachFor(s, t.o.position); }
  private reachFor(s: SeatObj, p: THREE.Vector3) { s.p.root.visible = true; const l = p.clone().sub(this.chair(s)).applyAxisAngle(Y, -(s.a + Math.PI)); const far = Math.min(1, Math.max(0, (Math.hypot(l.x - 0.23, l.z) - 0.55) / 0.42)); if (s.me) { this.lunge(s, 0.35 + far * 0.6, 0.45); s.p.pose.twist = far * 0.3; } else this.sit(s, { lean: 0.20 + far * 0.26, nod: 0.25, twist: far * 0.35, yaw: 0.25 }, 5); }
  private readonly dealt = new WeakSet<Event>();
  /** What somebody gets at every load comes out of his own pocket: up from under the table in his left hand, one thing after the other, each set down in its place. */
  private async bring(s: SeatObj, ids: readonly ItemId[], late: number) {
    const st = this.stage, gen = this.gen, { L } = s.p.hands, size = new THREE.Box3(), v = V(), from = this.below(s), round = Math.abs(Math.sin(s.a)) > 0.5 ? 0.1 : 0; let way = 0.7; await st.wait(late); if (gen !== this.gen) return; s.moves++;
    for (const [i, id] of ids.entries()) {
      const t = this.give(s, id), d = dirs(s.a), back = 0.30 + way * 0.24; this.reachFor(s, t.o.position); way = from.distanceTo(t.o.position); size.setFromObject(t.o).getSize(v); const half = 0.4 * (Math.abs(d.away.x) * v.x + Math.abs(d.away.z) * v.z); t.o.visible = false;
      const h = await Held.bring(st, L, t.o, id, d, from, back); this.carried.add(h); if (gen !== this.gen) { h.release(); this.carried.delete(h); return; } t.o.visible = true; await h.set(0.40 + round + way * 0.32, half); this.carried.delete(h); if (gen !== this.gen) return; this.sfx.play('drop', t.o.position, s.me ? 0.8 : 0.6, 0.92 + ((i * 7 + s.i * 3) % 5) * 0.05); if (s.me) this.hum(0.3);
    }
    if (!s.me) this.sit(s); this.letGo(s, 0.55);
  }
  private readonly carried = new Set<Held>();
  /** The left hand takes it from the table: they all lie on that side. */
  private async pick(s: SeatObj, t: Thing): Promise<Held> {
    const o = t.o; this.bend(s, t);
    const under = o.children[0]?.children.filter((c) => c.name === 'under') ?? []; const h = await Held.take(this.stage, s.p.hands.L, o, t.id, dirs(s.a), 0.50); for (const u of under) { this.stage.scene.attach(u); void this.stage.wait(0.9).then(() => this.stage.tween(0.3, (k) => u.scale.setScalar(1.7 * (1 - k) + 0.001))).then(() => this.stage.scene.remove(u)); } this.sfx.play('pick', o.position, 0.8); if (s.me) this.lunge(s, 0.1, 0.6); else this.sit(s, { lean: 0.14, nod: 0.08 }, 4); this.held = h; return h;
  }
  /** In front of whoever uses it: for you, close to the eye. */
  private show(s: SeatObj, dx = 0, dy = 0, dz = 0) { return s.me ? V(-0.05 + dx, 1.27 + dy, 0.47 + dz) : this.from(s, 0.12 - dx, 1.12 + dy, 0.46 - dz); }
  /** Under the table, where nobody can see what a hand does. Whoever sits at your side has to reach in below the edge for that; the table hides the one across from you anyway. */
  private below(s: SeatObj, side = 1) { return s.me ? this.from(s, side * 0.30, 0.55, 0.05, 0.1) : Math.abs(Math.sin(s.a)) > 0.5 ? this.from(s, side * 0.30, 0.56, 0.36, 0.1) : this.from(s, side * 0.38, 0.55, 0.19, 0.1); }
  /** Hand and thing go under the table; the hand comes back alone. */
  private async away(s: SeatObj, h: Held, sec = 0.5) { this.held = null; const p = this.stowing = h.stow(this.below(s), sec); await p; if (this.stowing === p) this.stowing = null; if (this.holder !== s && h.hand.grab === h.g) { this.sit(s); this.letGo(s, 0.5); } }
  private stowing: Promise<void> | null = null;
  /** Opens a lighter and lights it. What comes back puts it out and shuts it. `far`: it has to be seen across the room. */
  private strike(o: THREE.Object3D, far = false): () => void {
    const st = this.stage, lid = o.getObjectByName('lid')!, fire = new THREE.Group(), f = flame(), all = far ? [f, halo(1.5)] : [f], k = far ? 1.5 : 1, turn = (a: number, b: number, sec: number) => st.tween(sec, (k) => { lid.rotation.z = -1.95 * (a + (b - a) * k); }); fire.add(...all); fire.visible = false; o.getObjectByName('spark')!.add(fire); this.sfx.play('flick', o.position); void turn(0, 1, 0.16).then(() => { fire.visible = true; });
    const burn = (t: number) => { f.scale.set((0.017 + 0.002 * Math.sin(t * 31)) * k, (0.036 + 0.005 * Math.sin(t * 23) * Math.sin(t * 7)) * k, 1); f.material.rotation = 0.10 * Math.sin(t * 9); }; st.ticks.add(burn); return () => { fire.removeFromParent(); st.ticks.delete(burn); for (const x of all) x.material.dispose(); void turn(1, 0, 0.12); };
  }
  /** He has nothing to light with it, so nobody else shall have it either: it burns once, for nothing, and flies between the chairs into the dark. */
  private async fling(s: SeatObj, h: Held) {
    const st = this.stage, { o, d } = h, [deg, far] = WAYS[this.n < 3 ? 2 : this.n < 4 ? 3 : 4][(s.i - this.you + this.n) % this.n]!, r = (deg * Math.PI) / 180, out = r < 0 ? 1 : -1; const dir = d.away.clone().multiplyScalar(Math.cos(r)).addScaledVector(d.right, Math.sin(r)), at = (k: number, y: number) => this.show(s, Math.sin(r) * k, y, -Math.cos(r) * k), hold = (swing: number, tip: number) => upright(d, 1, tip, 0, Math.max(-1.2, Math.min(1.25, swing)));
    void h.to(this.show(s), hold(0.5, 0), 0.46); await st.wait(0.18); const snuff = this.strike(o, true); await st.wait(0.40);
    // back against the way it shall go, and out along it; it leaves the fingers where they are fastest
    this.sit(s, { lean: 0.16, twist: -0.25 * out, yaw: 0.15 * out }, 5); if (s.me) this.lunge(s, 0.35, 0.4); await h.to(at(-0.10 - 0.10 * Math.abs(Math.sin(r)), 0), hold(r + 0.95 * out, 0.12), 0.28); this.sit(s, { lean: 0.24, twist: 0.35 * out, yaw: s.me ? 0 : -r * 0.6 }, 7); void h.to(at(0.28, s.me ? 0.08 : r > 1 ? 0.10 : 0.20), hold(r, -0.35), 0.28, 0, 0.3); await st.wait(0.09); h.hand.firm = 0.3; await st.wait(0.06); h.drop(); this.held = null; this.sfx.play('whoosh', o.position, 0.7, 1.25);
    const top = s.me ? 1.5 : 1.9, low = 0.0065 * o.scale.x, y = o.position.y, sec = (top + Math.sqrt(top * top + 2 * 9.81 * (y - low))) / 9.81, v = st.at, end = o.position.clone().addScaledVector(dir, far), k = s.me ? 0.24 : 0.30; const down = this.tumble(o, dir.multiplyScalar(far / sec).setY(top), low).then(snuff); void st.go({ p: v.p, t: [v.t[0] + (end.x - v.t[0]) * k, v.t[1] + (s.me ? 0.10 : -0.12), v.t[2] + (end.z - v.t[2]) * k], f: v.f + 4 }, 0.75);
    await st.wait(0.20); h.release(); h.hand.firm = 2; this.letGo(s, 0.55); this.sit(s, s.me ? {} : { yaw: -r * 0.6 }, 4); await down; await st.wait(0.25); if (!s.me && !s.dead) this.sit(s, {}, 4);
  }
  /** Tumbles down, jumps twice on the tiles and stays there until the match is over. Told when it touches the floor. */
  private tumble(o: THREE.Object3D, v: THREE.Vector3, low: number): Promise<void> {
    const st = this.stage, axis = V(v.z, 0, -v.x).normalize(), q = new THREE.Quaternion(), mid = V(0, 0.025, 0).multiplyScalar(o.scale.x), c = mid.clone().applyQuaternion(o.quaternion).add(o.position), flat = new THREE.Quaternion().setFromAxisAngle(Y, Math.atan2(v.x, v.z) + 0.7).multiply(new THREE.Quaternion().setFromAxisAngle(V(1), -Math.PI / 2)); this.root.add(o); this.litter.push(o); if (this.litter.length > 4) this.root.remove(this.litter.shift()!); let hops = 0;
    return new Promise((down) => {
      const tick = (_t: number, dt: number) => {
        v.y -= 9.81 * dt; c.addScaledVector(v, dt); if (hops) o.quaternion.slerp(flat, 1 - Math.exp(-15 * dt)); else o.quaternion.premultiply(q.setFromAxisAngle(axis, 17 * dt));
        if (c.y < low && v.y < 0) { c.y = low; if (!hops++) { this.sfx.play('toss', c); down(); } v.set(v.x * 0.38, -v.y * 0.28, v.z * 0.38); if (hops > 2) { o.quaternion.copy(flat); st.ticks.delete(tick); } }
        o.position.copy(mid).applyQuaternion(o.quaternion).negate().add(c); if (o.parent !== this.root) { st.ticks.delete(tick); down(); }
      }; st.ticks.add(tick);
    });
  }
  private litter: THREE.Object3D[] = [];
  private async use(s: SeatObj, id: ItemId, at: SeatObj | null, off = false) {
    const st = this.stage, t = (this.prefer && this.prefer.id === id && s.items.includes(this.prefer) ? this.prefer : s.items.find((x) => x.id === id)) ?? this.give(s, id); this.prefer = null; this.last = s; const who = s.me ? 'إنت' : s.name; const o = t.o, d = dirs(s.a), m = s.me ? 1 : -1;
    if (id !== 'hook') this.hud.say(id === 'beads' ? (at!.me ? `<b>${who}</b> ربط إيدك` : `<b>${who}</b> ${s.me ? 'ربطت' : 'ربط'} إيد <b>${at!.name}</b>`) : s.me ? `<b>${ITEM[id].name}</b> · ${off ? THROWN.mine : ITEM[id].short}` : `<b>${who}</b> ${off ? THROWN.his : USED[id]}`, 2.8);
    void st.go(s.me ? { p: [-0.10, 1.62, 0.82], t: [-0.17, 0.82, 0.16], f: 60 } : { p: [0.10 * Math.sin(s.a), 1.58, 1.02], t: [Math.sin(s.a) * 0.62, 1.10, Math.cos(s.a) * 0.62], f: 45 }, s.me ? 0.5 : 0.8);
    if (id === 'saw') return this.saw(s, t); const h = await this.pick(s, t); const L = 1 as const; if (s.me) void st.go({ p: [0, 1.62, 1.00], t: [-0.03, 1.02, 0.0], f: 54 }, 0.6); if (off) return this.fling(s, h);
    switch (id) {
      case 'eye': {
        void h.shift(V(0, -0.085, 0), palm(d, L).invert().multiply(new THREE.Quaternion().setFromAxisAngle(Y, s.me ? s.a : s.a + Math.PI)).multiply(new THREE.Quaternion().setFromAxisAngle(V(1), Math.PI / 2)), 0.5); if (!s.me) { s.p.pose.nod = 0.1; s.p.pose.glow = 2; } const up = palm(d, L, 0.15, s.me ? 0.75 : 0.3); await h.to(s.me ? this.show(s, 0.02, 0.10, -0.10) : this.show(s, 0.06, 0.16, -0.04), up, 0.6); this.sfx.play('eye');
        await st.tween(0.75, (k) => { h.g.quaternion.copy(up).premultiply(new THREE.Quaternion().setFromAxisAngle(d.away, Math.sin(k * 9) * 0.20 * (1 - k) * Math.min(1, k * 6))); }, ease.line); void this.away(s, h); return; }
      case 'lighter': {
        // the left hand holds the fire, the right one brings it a dead candle and puts it back where it stood
        const R = s.p.hands.R, i = Math.min(s.lives, s.candles.max - 1), c = s.candles.each[i]!; const up = upright(d, L, s.me ? 0.08 : -0.04), here = this.show(s, s.me ? 0.02 : 0.03, s.me ? -0.03 : 0); void h.to(here, up, 0.65); this.lunge(s, s.me ? 0.5 : 0.3, 0.6); const w = await Held.take(st, R, c.o, 'candle', d, 0.62); this.lunge(s, 0.1, 0.6);
        const snuff = this.strike(o);
        const lean = upright(d, -1, s.me ? 0.12 : 0, -0.85, 0.5), meet = h.aim(V(0.002, 0.064, 0), here, up); await w.to(w.where(V(0, c.tip.position.y - 0.004, 0), meet, lean), lean, 0.7); await st.wait(0.14); s.candles.light(i); s.lives = i + 1; this.sfx.play('flame', meet); await st.wait(0.32); snuff(); this.lunge(s, s.me ? 0.5 : 0.22, 0.5); void this.away(s, h, 0.55); await w.home(0.62); c.o.position.copy(c.home.p); c.o.quaternion.copy(c.home.q); this.sfx.play('cup', c.o.position, 0.5); this.sit(s); this.letGo(s, 0.5); return; }
      case 'drug': {
        const mouth = s.me ? V(-0.02, 1.40, 0.80) : this.from(s, 0.055, 1.375, 0.335); await h.to(this.show(s, 0.02, 0.10), upright(d, L), 0.5); if (!s.me) s.p.pose.nod = -0.22; const sip = (e: number) => upright(d, L, 0.45 + e * 0.75, -0.12, 1.15); await h.to(mouth, sip(0), 0.45, 0); this.sfx.play('gulp', o.position); const p = h.g.position.clone(); await st.tween(0.8, (k) => { const e = Math.sin(Math.min(1, k * 1.25) * Math.PI / 2) ** 2; h.g.quaternion.copy(sip(e)); h.g.position.y = p.y + e * 0.03; }, ease.line); void this.away(s, h, 0.5); return; }
      case 'can': {
        await h.to(this.show(s, 0, 0.04), upright(d, L, 0.1), 0.5); this.sfx.play('crush', o.position); const z = o.scale.x, x0 = h.g.position.x; await st.tween(0.42, (k) => { o.scale.set(z * (1 - 0.35 * k), z * (1 - 0.12 * k), z * (1 - 0.40 * k)); h.g.position.x = x0 + Math.sin(k * 60) * 0.0022 * Math.min(1, k * 5); }, ease.line); const back = this.show(s, -0.20, 0.14, 0.06); await h.to(back, upright(d, L, 0.5, 0.5), 0.34, 0.02, 1.3); h.release(); this.held = null; const a = o.position.clone(), v = d.right.clone().multiplyScalar(-1.9).addScaledVector(d.away, -0.5);
        void st.tween(0.6, (k) => { o.position.copy(a).addScaledVector(v, k); o.position.y = a.y + 0.75 * k - 2.1 * k * k; o.rotation.x += 0.35; o.rotation.z += 0.2; }, ease.line).then(() => { st.scene.remove(o); this.sfx.play('can', o.position); }); this.sit(s, {}, 3); this.letGo(s, 0.6); await st.wait(0.2); return; }
      case 'beads': {
        void h.shift(V(0, -0.075, 0), palm(d, L).invert().multiply(new THREE.Quaternion().setFromAxisAngle(Y, s.a)).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -Math.PI / 2)), 0.45); const up = palm(d, L, 0.2, s.me ? 0.75 : 0.3), hang = s.me ? this.show(s, 0.02, 0.09, -0.06) : this.show(s, 0.02, 0.10); await h.to(hang, up, 0.55); this.sfx.play('beads', o.position); await st.tween(0.55, (k) => { const w = Math.min(1, k * 6) * (1 - k); h.g.position.y = hang.y + Math.sin(k * 22) * 0.010 * w; h.g.quaternion.copy(up).premultiply(new THREE.Quaternion().setFromAxisAngle(d.away, Math.sin(k * 14) * 0.32 * w)); }, ease.line);
        await h.to(this.show(s, -0.04, 0.16, 0.08), palm(d, L, 0.6), 0.28); void h.to(this.show(s, 0.08, 0.02, -0.22), palm(d, L, -0.3), 0.26, 0, 0.6); await st.wait(0.15); h.release(); this.held = null; const a = o.position.clone(), b = this.wrists(at!); this.sfx.play('whoosh'); await st.tween(0.42, (k) => { o.position.lerpVectors(a, b, k); o.position.y += Math.sin(k * Math.PI) * 0.28; o.rotation.y += 0.45; }, ease.line); st.scene.remove(o); this.sit(s, {}, 3.5); this.letGo(s, 0.55); this.tie(at!); this.sfx.play('beads', b); if (at!.me) { this.hud.tied(true); st.trauma = 0.35; } else this.sit(at!, { lean: 0.22, nod: 0.45 }); await st.wait(0.45); return; }
      case 'hook': { await h.to(this.show(s, -0.04, 0.16, 0.06), upright(d, L, 0.25, 0.2), 0.5); this.sfx.play('hook', o.position); if (!s.me) s.p.pose.glow = 2; return; }
      case 'coin': {
        void h.shift(V(0.060, 0.012, s.me ? -0.012 : 0.012), upright(d, L).invert().multiply(new THREE.Quaternion().setFromAxisAngle(Y, s.a)), 0.4); await h.to(this.show(s, 0.02, 0.02), upright(d, L, -0.1), 0.55); await h.to(this.show(s, 0.02, -0.03), upright(d, L, -0.25), 0.24, 0); void h.to(this.show(s, 0.02, 0.06), upright(d, L, 0.1), 0.20, 0, 0.4).then(() => { this.held = null; h.release(); this.sit(s, s.me ? {} : { nod: -0.25 }, 4); this.letGo(s, 0.55); }); await st.wait(0.09); this.sfx.play('coin', o.position); const c = o; h.drop(); const a = c.position.clone(), b = V(0.02, TY + 0.075, -0.05), z = c.scale.x;
        await st.tween(0.95, (k) => { c.position.lerpVectors(a, b, k); c.position.y += Math.sin(k * Math.PI) * 0.36; c.rotation.set(k * Math.PI * 11, 0, 0); c.scale.setScalar(z * (1 + 0.3 * Math.sin(k * Math.PI))); }, ease.line); this.sfx.play('clang', b); this.hum(1); st.trauma = 0.25; this.fx.sparks(b, V(0, 1, 0), 10); void this.jolt(); await st.wait(0.5); this.sit(s); void st.tween(0.25, (k) => { c.scale.setScalar(z * (1 - k) + 0.001); }).then(() => st.scene.remove(c)); return; }
      case 'cup': { await h.to(this.show(s, 0.02, 0.06), upright(d, L), 0.5); this.sfx.play('cup', o.position); await h.to(this.show(s, 0.06, 0.02, -0.05), upright(d, L, 0, 2.5), 0.6, 0); this.sfx.play('clink', o.position); await st.wait(0.18); if (!s.me) { s.p.pose.nod = 0.42; s.p.pose.glow = 1.8; } await h.to(this.show(s, 0.04, 0.10, 0.10), upright(d, L, 0.75, 0.1), 0.55, 0); void this.away(s, h); return; }
      case 'spoon': { const c = V().addScaledVector(d.away, -0.36); const pest = upright(d, L, -0.25); const tip = V(-0.105, 0, 0); void h.shift(tip.clone().multiplyScalar(0.4), new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI), 0.4); const high = c.clone().add(V(0.06, TY + 0.175, 0)); await h.to(high, pest, 0.55); this.sfx.play('stir', o.position); await st.tween(1.0, (k) => { const w = ease.io(k) * Math.PI * 6; h.g.position.set(c.x + Math.cos(w) * 0.06, high.y, c.z + Math.sin(w) * 0.06); }, ease.line); void this.away(s, h); this.sfx.play('whoosh'); this.turnArrows(this.dirNow > 0 ? -1 : 1, 0.9); await st.wait(0.65); return; }
      case 'smoke': { await h.to(this.show(s, 0.02, 0.10), upright(d, L, 0.2), 0.55); this.sfx.play('smoke', o.position); const p = this.head(s); if (s.me) p.set(0, 1.18, 0.55); this.fx.cloud(o.position.clone(), 6, 0.35, 0.5, 1.6); await st.wait(0.35); this.fx.cloud(p, 12, 0.8, 0.55, 2.4); this.veil(s); await st.wait(0.5); await this.away(s, h, 0.45); return; }
      case 'dice': {
        const p = this.show(s, 0, 0.02); await h.to(p, upright(d, L, -0.1), 0.45); this.sfx.play('dice', o.position); await st.tween(0.55, (k) => { const w = Math.min(1, k * 7, (1 - k) * 7); h.g.position.set(p.x, p.y + Math.sin(k * 32) * 0.026 * w, p.z).addScaledVector(d.right, Math.sin(k * 27) * 0.008 * w); }, ease.line); await h.to(this.show(s, 0.08, -0.14, -0.20), palm(d, L, -0.5), 0.30, 0.02, 1.2); h.release(); this.held = null; const a = o.position.clone(), b = V(0.10 * m, TY + 0.004, 0.17 * m); void st.wait(0.12).then(() => { this.sit(s, {}, 4); this.letGo(s, 0.6); });
        await st.tween(0.5, (k) => { o.position.lerpVectors(a, b, k); o.position.y += Math.abs(Math.sin(k * Math.PI * 1.6)) * 0.10 * (1 - k); o.rotation.set((1 - k) * 12, (1 - k) * 7, 0); }, ease.line); this.hum(1.6); this.sfx.play('rattle', REST.p); await st.wait(0.65); const z = o.scale.x; void st.tween(0.25, (k) => o.scale.setScalar(z * (1 - k) + 0.001)).then(() => st.scene.remove(o)); return; }
      case 'domino': {
        await h.to(this.show(s, 0.02, 0.08, 0.02), palm(d, L, 0.45), 0.5); const b = V().addScaledVector(d.away, -0.30).add(V(0, TY + 0.010, 0)); this.lunge(s, 0.45, 0.35); await h.to(b.clone().add(V(0, 0.050, 0)), palm(d, L), 0.30, 0.02, 1.6); h.release(); this.held = null; o.position.copy(b); o.rotation.set(0, s.a, 0); this.sfx.play('slap', b); st.trauma = 0.25; void this.jolt(); await st.wait(0.32); this.sit(s, {}, 4); this.letGo(s, 0.6); await st.wait(0.5); const z = o.scale.x; void st.tween(0.25, (k) => o.scale.setScalar(z * (1 - k) + 0.001)).then(() => st.scene.remove(o)); return; }
    }
  }
  /** The gun jumps where it lies: something inside it changed. */
  private async jolt() { await this.stage.tween(0.40, (k) => { this.hop = Math.sin(k * Math.PI) * 0.045 * (1 - k); }, ease.line); this.hop = 0; }
  private wrists(s: SeatObj) { return s.me ? V(0, TY + 0.02, 0.80) : this.from(s, 0, 0.80, 0.392); }
  private tie(s: SeatObj) { this.untie(s); const o = this.thing('beads'); o.position.copy(this.wrists(s)); o.rotation.set(0, s.a, 0); o.scale.setScalar(2.1); s.beads = o; if (!s.me && !s.dead) { s.moves++; this.calm(s, s.p.hands.L, 0.45); this.calm(s, s.p.hands.R, 0.45); } }
  private untie(s: SeatObj) { if (!s.beads) return; this.stage.scene.remove(s.beads); s.beads = null; if (!s.me && !s.dead) this.letGo(s, 0.55); }
  private veil(s: SeatObj) { s.smoke?.(); const m = s.me ? V(0, 1.02, 0.62) : this.head(s).add(V(0, -0.22, 0).addScaledVector(V(-Math.sin(s.a), 0, -Math.cos(s.a)), 0.12)); s.smoke = this.stage.breath(m, s.me ? 7 : 13, s.me ? 0.55 : 0.75, s.me ? 0.13 : 0.34, 3.4, 0x9a8a78); }
  /** Candles that light themselves, and candles that go out. */
  private refill(s: SeatObj, n: number) { for (let i = 0; i < n; i++) { const k = s.lives; if (k >= s.candles.max) return; s.lives++; void this.stage.wait(i * 0.45).then(() => { s.candles.light(k); this.sfx.play('flame', s.candles.wick(k)); }); } }
  private snuff(s: SeatObj, n: number) { for (let i = 0; i < n; i++) { s.lives = Math.max(0, s.lives - 1); const k = s.lives; void this.stage.wait(i * 0.35).then(() => { this.sfx.play('snuff', s.candles.wick(k)); s.candles.snuff(k); }); } }
  /** One hand saws, the other holds the gun down on the table. Never a third. Whoever has the muzzle on his right saws with the right hand, the one across from him with the left. */
  private async saw(s: SeatObj, t: Thing) {
    const st = this.stage, d = dirs(s.a), { L, R } = s.p.hands, o = t.o, right = this.muzzleRight(s), out = d.right.clone().multiplyScalar(right ? 1 : -1), saws = right ? R : L, holds = right ? L : R, S = 3.1;
    const handle = new THREE.Object3D(); handle.name = 'handle'; handle.position.set(...SAW.handle); if (right) handle.rotation.z = Math.PI; else handle.rotation.y = Math.PI; o.children[0]!.add(handle);
    // the cut is in front of him, a little to that side; the gun is pulled there and stays flat on the wood
    const near = d.away.clone().multiplyScalar(-0.17), flat = new THREE.Quaternion().setFromAxisAngle(Y, s.a + (right ? 0 : Math.PI) + (right ? 0.10 : -0.10)); const axis = V(1).applyQuaternion(flat); flat.multiply(new THREE.Quaternion().setFromAxisAngle(V(1), -Math.PI / 2)); const cut = near.clone().addScaledVector(out, 0.13); cut.y = TY + 0.062; const lie: Pose = { p: cut.clone().addScaledVector(axis, -CUT * 1.08).setY(REST.p.y), q: flat };
    /** Teeth at `at`, blade away from him, the handle `up` radians higher than the tip. */
    const pose = (at: THREE.Vector3, up: number): Pose => { const z = d.away.clone().applyAxisAngle(d.right, -up), y = d.right.clone().negate(), x = y.clone().cross(z); const w = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); const q = w.clone().multiply(o.children[0]!.quaternion.clone().invert()); return { q, p: at.clone().sub(V(...SAW.teeth).multiplyScalar(S).applyQuaternion(w)) }; };
    const ready = pose(cut.clone().add(V(0, 0.10, 0)).addScaledVector(d.away, -0.05), 0.30); const f = near.clone();
    void st.go(s.me ? { p: [-0.02, 1.50, 0.55], t: [0.05, 0.80, 0.17], f: 60 } : { p: f.clone().addScaledVector(d.away, 0.62).addScaledVector(out, 0.62).setY(1.34).toArray() as V3, t: f.clone().addScaledVector(d.away, -0.20).addScaledVector(out, 0.02).setY(0.98).toArray() as V3, f: 46 }, 0.8);
    const led = new Lead(st, o); const grow = (sec: number) => { const z = o.scale.x; void st.tween(sec, (k) => o.scale.setScalar(z + (S - z) * k)); };
    if (right) { // the left hand brings it by the blade and gives the handle to the right one
      const h = await this.pick(s, t); void h.to(this.show(s, 0.04, -0.03, 0.02), turn(d.away.clone().negate(), d.right.clone().negate()), 0.55); await st.wait(0.18); saws.take(handle, 0.45); await st.wait(0.46); h.release(); this.held = null;
    } else { this.bend(s, t); saws.take(handle, 0.5); await st.wait(0.48); this.sfx.play('pick', o.position, 0.8); }
    this.lunge(s, s.me ? 0.75 : 0.62, 0.6); s.moves++; const press = this.gun.grip.tableL, far = this.end(s) < 0, first = far ? this.gun.grip.tableR : s.me ? this.gun.grip.stock : press; holds.take(first, 0.52); if (first !== press) this.move(s, [holds, press, 0.62, 0.36]); grow(0.6); void led.go(ready.p, ready.q, 0.75, 0.05); await st.wait(0.52); this.sfx.play('lift', this.hold.position); this.holder = s; if (!s.me) { s.p.pose.nod = 0.30; s.p.pose.glow = 1.6; } await this.gunTo(lie, 0.45, 0.03);
    // long strokes: slow away, hard back, a little deeper each time
    led.free(); this.sfx.play('saw', cut, 1, 0.8); let last = 0; const lean = s.p.pose.lean; const from = { p: o.position.clone(), q: o.quaternion.clone() }; await st.tween(1.6, (k) => { const w = Math.sin(k * Math.PI * 9 - 0.6), e = ease.io(Math.min(1, k * 7)); const to = pose(cut.clone().addScaledVector(d.away, w * 0.065).add(V(0, 0.004 - 0.044 * k, 0)), 0.20 - 0.06 * k + w * 0.015); o.position.lerpVectors(from.p, to.p, e); o.quaternion.slerpQuaternions(from.q, to.q, e); s.p.pose.lean = lean + w * 0.025; s.p.speed = 9; this.hum(0.45); if (Math.floor(k * 14) !== last) { last = Math.floor(k * 14); this.fx.sparks(cut, d.away.clone().multiplyScalar(w > 0 ? 1 : -1).add(V(0, 0.6, 0)), 6); st.trauma = Math.max(st.trauma, 0.14); } }, ease.line);
    const tip = this.gun.tip.clone(true); this.gun.root.updateMatrixWorld(true); st.scene.add(tip); this.gun.tip.matrixWorld.decompose(tip.position, tip.quaternion, tip.scale); this.gun.saw(true); this.hot = true; const a = tip.position.clone(), q0 = tip.quaternion.clone(); this.sfx.play('clang', a); st.trauma = 0.35; this.fx.sparks(cut, V(0, 1, 0), 12);
    // the end breaks off, hops, spins away and lies there
    const mid = V(CUT + 0.07, 0, 0), m0 = mid.clone().multiply(tip.scale).applyQuaternion(q0).add(a); void st.tween(0.6, (k) => { const q = new THREE.Quaternion().setFromAxisAngle(Y, k * 2.2 * (right ? -1 : 1)).multiply(q0); const c = m0.clone().addScaledVector(out, 0.13 * k).addScaledVector(d.away, 0.10 * k); c.y += Math.abs(Math.sin(k * Math.PI * 2)) * 0.05 * (1 - k); tip.quaternion.copy(q); tip.position.copy(c).sub(mid.clone().multiply(tip.scale).applyQuaternion(q)); }, ease.out).then(async () => { this.sfx.play('drop', tip.position); await st.wait(1.1); const z = tip.scale.x, c = tip.position.clone(); await st.tween(0.3, (k) => { tip.scale.setScalar(z * (1 - k) + 0.001); tip.position.lerpVectors(c, m0, k); }); st.scene.remove(tip); });
    const under = this.below(s, right ? -1 : 1).add(o.position).sub(handle.getWorldPosition(V())), p1 = o.position.clone(), up = p1.clone().add(V(0, 0.12, 0)).addScaledVector(d.away, -0.10); void st.tween(0.6, (k) => { o.position.copy(p1).multiplyScalar((1 - k) * (1 - k)).addScaledVector(up, 2 * k * (1 - k)).addScaledVector(under, k * k); }).then(() => { led.stop(); st.scene.remove(o); if (s.me && saws.grab === handle) this.relax(s, saws, 0.5); }); if (far) this.move(s, [holds, this.gun.grip.tableR, 0, 0.32]); await st.wait(0.35); const laid = this.gunTo(REST, 0.55, 0.03); void st.wait(s.me ? 0.42 : 0).then(() => this.home(0.8)); await laid; this.sfx.play('put', REST.p); await st.wait(0.1); this.letGo(s, 0.55); if (!s.me) this.sit(s, {}, 4);
  }
  private async peek(s: SeatObj, kind: Kind | null) {
    const st = this.stage; await this.reach(s, 0.5, true);
    if (!s.me || !kind) { this.lunge(s, 0.2, 0.5); const lying = this.hold.quaternion.clone(); await this.gunTo({ p: this.show(s, s.me ? 0 : -0.06, -0.12, -0.04), q: new THREE.Quaternion().setFromAxisAngle(dirs(s.a).right, 0.5).multiply(lying) }, 0.5, 0.03); this.sit(s, { lean: 0.22, nod: 0.45, glow: 2.4 }, 5); await st.wait(0.6); this.sit(s, { lean: 0.10, tilt: 0.14, glow: 1.6 }, 4); await st.wait(0.25); await this.down(s, 0.6, true); return; }
    st.gloom = 0.45; this.lunge(s, 0.2, 0.55); void st.go({ p: [0, 1.38, 0.86], t: [0, 1.00, 0.12], f: 44 }, 0.6); await this.gunTo({ p: V(-0.08, 1.00, 0.20), q: new THREE.Quaternion().setFromAxisAngle(V(1), -0.75) }, 0.55); const sh = st.add(shell(kind)); const at = V(0, 1.14, 0.38); this.gun.port.updateWorldMatrix(true, false); const a = this.gun.port.getWorldPosition(V()); this.sfx.play('insert'); this.hud.reveal(kind, `الجاية: ${KIND[kind]}`); await st.tween(0.4, (k) => { sh.position.lerpVectors(a, at, k); sh.rotation.set(0.9, 0, k * 2); sh.scale.setScalar(1 + k * 0.7); }); await st.tween(1.1, (k) => { sh.rotation.z = 2 + k * 2.4; }, ease.line); await st.tween(0.3, (k) => { sh.position.lerpVectors(at, a, k); sh.scale.setScalar(1.7 - k); }); st.scene.remove(sh); this.hud.reveal(null, ''); this.sfx.play('insert'); st.gloom = 1; void this.home(0.7); await this.down(s, 0.55, true);
  }
  private async fate(s: SeatObj, pos: number, kind: Kind | null) {
    const st = this.stage; if (s.me && !kind) { this.sfx.play('oath'); this.hud.say('الفنجان فارغ: ماكو طلقة ورا الجاية', 3); await st.wait(1.4); return; } if (!s.me || !kind) { this.sit(s, { lean: 0.1, tilt: -0.2, glow: 1.8 }); await st.wait(0.9); this.sit(s); return; }
    st.gloom = 0.5; this.sfx.play('oath'); const sh = st.add(shell(kind)); sh.scale.setScalar(1.7); this.hud.reveal(kind, `الطلقة ${ORD[pos]}: ${KIND[kind]}`); await st.tween(2.4, (k) => { sh.position.set(0, 1.17 + Math.sin(k * 6) * 0.008, 0.40); sh.rotation.set(0.8, 0, k * 4); sh.scale.setScalar(1.7 * Math.min(1, k * 8, (1 - k) * 8)); }, ease.line); st.scene.remove(sh); this.hud.reveal(null, ''); st.gloom = 1; void this.home(0.6);
  }
  private async steal(s: SeatObj, from: SeatObj, id: ItemId) {
    const st = this.stage, t = from.items.find((x) => x.id === id) ?? this.give(from, id); this.hud.say(`<b>${s.me ? 'إنت' : s.name}</b> ${s.me ? 'بگت' : 'باگ'} <b>${ITEM[id].name}</b> من ${from.me ? '<b>عندك</b>' : `<b>${from.name}</b>`}`, 2.6); void this.home(0.4); const b = t.o.position.clone(), h = this.held; this.held = null; h?.drop(); const fist = h?.g.position ?? this.show(s, 0.02), up = upright(dirs(s.a), 1, 0.2); const hk = h?.o ?? this.thing('hook'); hk.scale.setScalar(1.5); hk.rotation.set(0, 0, 0); const line = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 1, 5).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0x8a7350, roughness: 1 })); st.scene.add(line);
    const rope = (p: THREE.Vector3) => { const d = fist.clone().sub(p); if (d.lengthSq() < 1e-6) d.set(0, 0.001, 0); line.position.copy(p); line.scale.y = d.length(); line.quaternion.setFromUnitVectors(Y, d.normalize()); hk.position.copy(p); hk.rotation.y = Math.atan2(-(b.x - fist.x), -(b.z - fist.z)) + Math.PI / 2 + 3.14; }; this.sfx.play('whoosh'); const a = fist.clone(); void h?.to(this.show(s, 0.02, 0, -0.20), up, 0.28, 0, 0.5); await st.wait(0.1); await st.tween(0.36, (k) => { const p = a.clone().lerp(b, k); p.y += Math.sin(k * Math.PI) * 0.2; rope(p); }, ease.line); this.sfx.play('hook', b); st.trauma = 0.3; from.items = from.items.filter((x) => x !== t); if (!from.me) this.sit(from, { lean: 0.2, nod: 0.2 }); await st.wait(0.1);
    const slot = this.free(s), q = itemSpot(slot, this.n, t.id); this.spot(t.o, s.a, q.x, q.z, 0, t.o.scale.x); const goal = t.o.position.clone(), sc = t.o.scale.x; s.items.push(t); t.slot = slot; this.sfx.play('slide'); void h?.to(this.show(s, 0.02, 0.10, 0.10), up, 0.7, 0); await st.tween(0.75, (k) => { t.o.position.lerpVectors(b, goal, k); t.o.position.y += Math.sin(k * Math.PI) * 0.17; /* over the gun, not through it */ t.o.rotation.y += 0.06; t.o.scale.setScalar(sc + (q.s - sc) * k); rope(t.o.position.clone().add(V(0, 0.02, 0))); }); st.scene.remove(line, hk); h?.release(); this.letGo(s, 0.55); if (!s.me) this.sit(s, {}, 4); this.spot(t.o, s.a, q.x, q.z, q.turn, q.s); this.sit(from); await st.wait(0.2);
  }
  private async dose(s: SeatObj, good: boolean, n: number, next: Event[]) {
    const st = this.stage; if (good) { this.hud.say(s.me ? `نفعك! اشتعلت ${n > 1 ? 'شمعتين' : 'شمعة'}` : `<b>${s.name}</b> نفعه الدوه`, 2); this.refill(s, n); this.sit(s, { nod: -0.15, glow: 2 }); await st.wait(1.2); this.sit(s); return; }
    this.hud.say(s.me ? 'سم! انطفت شمعتك' : `<b>${s.name}</b> طلع سم`, 2); this.sfx.play('choke', this.head(s)); if (s.me) { st.trauma = 0.8; st.grade.hurt(0.34); st.gloom = 0.4; } else { this.sit(s, { lean: 0.5, nod: 0.6, roll: 0.12 }, 9); } await st.wait(0.45); this.snuff(s, n); await st.wait(0.8); st.gloom = 1; if (next[0]?.e !== 'out') { this.sit(s); if (s.me) void this.blink(1); } }
  private async eject(kind: Kind) {
    const st = this.stage, s = this.last ?? this.seats[this.you]!; void st.go({ p: [0, 1.50, s.me ? 0.80 : 0.98], t: [0, 0.88, s.me ? 0.06 : -0.10], f: s.me ? 54 : 48 }, 0.6); await this.reach(s, 0.48, true); this.lunge(s, 0.35, 0.5); const m = dirs(s.a).away; const lying = this.hold.quaternion.clone(); await this.gunTo({ p: V(-0.03, 1.00, 0).addScaledVector(m, DIST - 0.20 - this.chair(s).length() + 0.12 * Math.min(0, this.end(s))), q: new THREE.Quaternion().setFromAxisAngle(dirs(s.a).right, 0.45).multiply(lying) }, 0.45); this.gun.port.updateWorldMatrix(true, false); const a = this.gun.port.getWorldPosition(V()); const sh = st.add(shell(kind)); const b = V(0.14, TY + 0.0175 * 1.3, 0.24); void this.rack(0.5); await st.wait(0.2); this.hud.say(`طلعت <i class="${kind}">${KIND[kind]}</i>`, 2); await st.tween(0.42, (k) => { sh.position.lerpVectors(a, b, k); sh.position.y = a.y + (b.y - a.y) * k * k + Math.sin(k * Math.PI) * 0.16; sh.rotation.set(Math.PI / 2 + (1 - k) * 9, 0, 0.6 + (1 - k) * 5); sh.scale.setScalar(1.3); }, ease.line); this.sfx.play('shell', b); void st.tween(0.4, (k) => { sh.position.x = b.x + 0.05 * k; }); await st.wait(0.45); void this.home(0.7); await this.down(s, 0.55, true); void st.wait(1.2).then(() => st.tween(0.3, (k) => sh.scale.setScalar(1.3 * (1 - k)))).then(() => st.scene.remove(sh));
  }

  // ---- the shot -----------------------------------------------------------------------------------
  private async shot(by: SeatObj, at: SeatObj, kind: Kind, hurt: number, missed: boolean, next: Event[]) {
    const st = this.stage, self = by === at, live = kind === 'live', big = this.hot, dies = next[0]?.e === 'out', mine = by.me || at.me; this.hud.hush(true); this.armed = false; this.arming++; this.sfx.breath(true); this.dread(0.16, 1.2); this.sfx.music.go('hold', 0.7);
    // 1. somebody reaches for it, and looks up
    if (!by.me) void (at.me ? this.home(1.1, by) : st.go(this.sight(by, self ? by : at), 1.1)); if (this.holder !== by) await this.reach(by, by.me ? 0.5 : 0.75); if (!by.me) { by.p.pose.nod = -0.10; by.p.pose.glow = 1.8; await st.wait(0.35); } this.lunge(by, by.me ? 0.1 : 0, 0.8); this.grip(by, by.me ? 0.5 : 0.6);
    // 2. and points it
    this.dread(0.42, 1.1); const target = this.head(at), slow = by.me ? 0.95 : 1.25; st.gloom = 0.34; let see = this.sight(by, at);
    if (self) { if (by.me) { see = { p: [0, 1.50, 1.04], t: [0.045, 1.13, 0.34], f: 50, roll: 0.03 }; this.sit(by, { lean: 0.30 }, 3.5); } else { const h = this.head(by); see = { p: [h.x * 0.10, 1.50, 1.02 + h.z * 0.12], t: [h.x * 0.94, h.y - 0.16, h.z], f: 36, roll: 0.02 }; this.sit(by, { lean: 0.16, nod: -0.12, glow: 1.5 }, 4); void st.wait(slow * 0.6).then(() => { by.p.pose.lean = 0.02; by.p.speed = 1.6; }); } void st.go(see, slow + 0.15); await this.gunTo(this.atSelf(by), slow, by.me ? 0.06 : dirs(by.a).away.multiplyScalar(-0.17).setY(0.05)); }
    else if (by.me) { const { pose, yaw } = this.aimAt(by, this.chest(at).add(V(0, 0.10, 0))); this.sit(by, { twist: yaw * 0.7, lean: 0.10 }, 4); see = { p: [-0.03 + Math.sin(yaw) * -0.1, 1.50, 1.10], t: [target.x, target.y - 0.10, target.z], f: 38, roll: -0.02 }; void st.go(see, slow + 0.15); this.sit(at, { lean: -0.10, nod: 0.06, glow: 0.7 }, 3); await this.gunTo(pose, slow, 0.05); }
    else {
      const eye = V(0, 1.30, 0.95), goal = at.me ? eye : this.chest(at), { yaw } = this.aimAt(by, goal); this.sit(by, { lean: 0.16, twist: yaw * 0.62, yaw: yaw * 0.38, nod: -0.05, tilt: 0.14, glow: 2.4 }, 4);
      if (at.me) { const from = this.aimAt(by, eye).pose.p, u = V(0, 0, 1.0).sub(V(from.x, 0, from.z)).normalize(), c = from.clone().addScaledVector(u, 0.98); c.y = 1.345; const look = this.head(by).lerp(from, 0.42); look.y = 1.385; see = { p: c.toArray() as V3, t: look.toArray() as V3, f: 45, roll: -0.05 }; void st.go(see, slow + 0.2); await this.gunTo(point(from, c.clone().add(V(0, -0.02, 0)), -0.10), slow, 0.05); }
      else { void st.go(see, 1.0); this.sit(at, { lean: -0.12, yaw: this.yaw(at, this.head(by)) * 0.5, glow: 0.7 }, 3); await this.gunTo(this.aimAt(by, goal).pose, slow, 0.05); }
    }
    // 3. nothing happens, for longer than anybody would like: a heart, a tremble, and everything comes nearer. It says nothing about what is inside
    const hold = (mine ? 2.1 : 1.6) + this.luck() * 0.6; at.candles.fear = 1; this.dread(1, hold * 0.8); void st.go(this.closer(see, at.me && !self ? 0.10 : 0.13, self ? 0.03 : 0.07), hold + 0.7); if (!by.me) { by.p.pose.tilt = self ? 0.10 : -0.22; by.p.speed = 1.3; } await st.wait(hold);
    // and then nobody breathes
    this.quiet(); this.sfx.music.end(0.36); await st.wait(0.30); this.sfx.still(true); await st.wait(0.20); this.sfx.play('creak', this.hold.position); await st.wait(0.26); at.candles.fear = 0;
    // 4. click, or not
    if (!live) {
      this.sfx.play('click', this.hold.position); this.shake = 0.8; st.trauma = 0.3; at.candles.gust = 0.35; await st.wait(0.7); this.sfx.still(false); this.sfx.music.relief(); this.sfx.music.go('table', 0.12); this.hud.say(self ? (by.me ? 'فارغة… بعده دورك' : `فارغة… بعده دور <b>${by.name}</b>`) : 'فارغة!', 2); if (!by.me) this.sit(by, self ? { nod: 0.2, glow: 1.5 } : { lean: 0.06, twist: by.p.pose.twist, yaw: by.p.pose.yaw, tilt: 0.24, glow: 1 }, 4); st.gloom = 1; await st.wait(0.45); void this.back(by, 0.7); await this.home(0.9); this.sfx.breath(false); return;
    }
    const { at: m, dir } = this.muzzle(), near = at.me || (by.me && !self) ? 1.9 : 2.9; this.sfx.play(big ? 'shotbig' : 'shot', m); st.thick(0.35); st.trauma = 1; st.swing = big ? 3.8 : 2.8; this.kick(0.7); st.buzz(big ? 420 : 300); st.gloom = 1; for (const s of this.seats) s.candles.gust = 1;
    if (!at.me) this.sfx.ring(by.me ? 1.7 : 1.2);
    // two flat pictures, like a page torn out: the shape of him, and the colour of what he did
    st.grade.hit(1, near); await st.wait(0.05); this.fx.blast(m, dir, big); this.fx.ceiling(big); st.grade.hit(2, near);
    if (hurt && !at.me) { this.fx.bleed(target.clone().add(V(0, -0.14, 0)), dir, big); at.p.soak(Math.min(1, at.p.wound + (dies ? 1 : 0.34 * hurt))); at.p.blow(dir.clone().multiplyScalar(big ? 3.4 : 2.4)); if (self) void this.gunTo({ p: this.hold.position.clone().addScaledVector(dirs(at.a).away, -0.44).add(V(0, -0.05, 0)), q: this.hold.quaternion.clone() }, 0.14); this.sit(at, self ? { lean: -0.42, nod: -0.75, roll: 0.10, glow: 0.2 } : { lean: -0.38, nod: -0.55, twist: 0.25, glow: 0.3 }, self ? 15 : 26); } await st.wait(big ? 0.08 : 0.06); st.grade.hit(0); this.sfx.still(false);
    if (missed) { this.hud.say(at.me ? 'ضاعت بالدخان! نجيت' : `ضاعت بالدخان… نجا <b>${at.name}</b>`, 2.4); at.smoke?.(); at.smoke = null; this.fx.cloud(target, 10, 0.8, 0.5, 1.6, dir); if (at.me) this.sfx.ring(1.4); await st.wait(1.2); this.sfx.music.relief(); this.sfx.music.go('table', 0.5); void this.back(by, 0.7); this.sit(at); await this.home(1.0); this.sfx.breath(false); return; }
    if (at.me) {
      st.grade.hurt(dies ? 1 : big ? 0.85 : 0.62); at.p.soak(Math.min(1, at.p.wound + 0.34 * hurt)); this.fx.drip(V(0, 1.2, 0.86), dir, big ? 26 : 16); this.sfx.ring(dies ? 6 : 3.6); if (dies) { this.snuff(at, hurt); await this.fall(by, self); this.sfx.breath(false); return; }
      const v = st.at; void st.go({ p: [v.p[0] + 0.05, 1.36, Math.max(v.p[2], 0.9) + 0.30], t: [0.12, 2.35, -0.35], f: 58, roll: 0.24 }, 0.26, ease.out); await st.wait(1.0); st.gloom = 0.6; if (!by.me) this.sit(by, { lean: 0.40, nod: 0.12, tilt: 0.26, glow: 2.2 }, 4); void this.back(by, 0.8); void this.blink(0.45); this.sfx.music.go('table', 4); await this.home(1.15); st.gloom = 1; this.snuff(at, hurt); this.hud.say(hurt > 1 ? 'انطفتلك شمعتين' : 'انطفتلك شمعة', 2.2); await st.wait(0.8); void this.blink(1); await st.wait(0.9); if (!by.me) this.sit(by); this.sfx.breath(false); return;
    }
    // he looks at what came out of him, presses a hand on it, and then he looks up
    await st.wait(0.7); this.snuff(at, hurt); this.hud.say(`${hurt > 1 ? 'انطفت شمعتين' : 'انطفت شمعة'} من <b>${at.name}</b>`, 2.2); if (dies) { await st.wait(0.45); if (!self) void this.back(by, 0.7); this.sfx.breath(false); return; }
    if (!self && !at.beads) { at.moves++; at.p.hands.R.place(0.6, V(0.015, 1.10, 0.265), PRESS); } if (self) { const p = this.from(at, 0.02, 0.98, 0.62, 0.2); void this.gunTo(point(p, p.clone().addScaledVector(dirs(at.a).right, -1).add(V(0, 0.12, 0))), 0.7); } this.sit(at, { lean: 0.20, nod: 0.55, glow: 0.8 }, 3); await st.wait(0.75); void this.back(by, 0.8); await st.wait(0.25); this.sfx.music.go('table', 3.2); at.p.pose.nod = -0.02; at.p.pose.tilt = 0.18; at.p.pose.glow = 2.2; at.p.speed = 2.2; await st.wait(0.75); void this.home(1.1); await st.wait(0.9); this.sit(at, {}, 3); if (!self && !at.beads && !at.dead && this.holder !== at) this.letGo(at, 0.7); this.sfx.breath(false); await st.wait(0.35);
  }
  /** Eyes that shut for a moment; when they open again, only this much of the blood is still in them (1: none). */
  private async blink(wiped: number) { const g = this.stage.grade; await this.stage.tween(0.10, (k) => { g.dim = 1 - k; }); g.wipe(wiped); await this.stage.wait(0.05); await this.stage.tween(0.20, (k) => { g.dim = k; }); }
  /** Puts the gun down. The front end is whole again by the time anybody looks. */
  private async back(s: SeatObj, sec = 0.7) { if (s.dead) await this.lay(sec); else await this.down(s, sec); this.whole(); }
  /** You are on the floor. Somebody leans over the table to make sure. */
  private async fall(by: SeatObj, self: boolean) {
    const st = this.stage; const killer = !by.me ? by : this.seats.filter((s) => !s.me && !s.dead)[0]; void st.go({ p: [0.10, 1.30, 1.35], t: [0.1, 2.3, -0.2], f: 60, roll: 0.3 }, 0.30, ease.out); await st.wait(0.55); const k = killer ? this.head(killer) : V(0, 1.5, -1); if (self || !killer) await this.lay(0); this.sfx.play('body'); void st.go({ p: [0.34, 0.66, 1.86], t: [k.x * 0.5, 1.22, k.z * 0.55], f: 46, roll: 0.42 }, 0.55, ease.in).then(() => { st.trauma = 0.7; });
    if (killer) { if (!self) void this.back(by, 0.7); await st.wait(1.0); killer.moves++; this.sit(killer, { lean: 0.80, nod: 0.02, tilt: 0.30, glow: 3 }, 2.2); killer.p.hands.L.rest(0.9, V(0.30, 0.775, 0.60)); killer.p.hands.R.rest(1.0, V(-0.28, 0.775, 0.66)); st.gloom = 0.55; } await st.wait(1.4);
  }
  /** The gun falls out of dead hands. */
  private slump(s: SeatObj) { if (this.holder === s) { this.holder = null; void this.gunTo(REST, 0.45, 0, 1.4).then(() => { this.sfx.play('drop', REST.p); this.shake = 1; this.whole(); }); } this.lunge(s, 0, 0.6); this.sit(s, { lean: -0.24, nod: -0.85, roll: 0.16, tilt: 0.3, glow: 0 }, 4); s.moves++; s.p.hands.L.rest(0.75, V(0.34, 0.50, 0.12)); s.p.hands.R.rest(0.85, V(-0.36, 0.52, 0.10)); }
  /** The front end is there again. */
  private whole() { if (this.hot) { this.hot = false; this.gun.saw(false); } }
  /** Where the face of a dead man comes to lie: in front of him, where his hands were, and not on the gun. */
  private fallen(s: SeatObj) { return this.n < 3 ? V(Math.sin(s.a) * 0.355, TY + 0.012, Math.cos(s.a) * 0.355) : V(-0.10, TY + 0.012, 0.682 + 0.82 * (oval(this.n)[0] - 1) * Math.abs(Math.sin(s.a))).applyAxisAngle(Y, s.a); }
  private async out(s: SeatObj) {
    const st = this.stage; s.dead = true; s.smoke?.(); s.smoke = null; this.untie(s); for (const t of [...s.items]) this.toss(s, t); this.sfx.music.end(0.3); this.sfx.music.go('grave', 1.2);
    if (s.me) { this.hud.banner('متت', this.seats.filter((q) => !q.dead).length > 1 ? 'گاعد تتفرج عليهم' : 'الميز ياخذ حقه', 2.6); const g = st.grade; await st.tween(1.9, (k) => { g.dim = 1 - k; }); this.lap(s, 0); s.p.root.visible = false; await st.wait(0.35); await this.lay(0); this.whole(); void st.go(this.wide, 0); g.wipe(1); g.colour = 0.42; for (const q of this.seats) if (!q.me && !q.dead) { this.sit(q); this.letGo(q, 0.2); } await st.tween(0.7, (k) => { g.dim = k; }); return; }
    // the tray comes off his face, and there is nobody behind it
    this.slump(s); this.fx.pool(V(Math.sin(s.a) * 0.60, 0, Math.cos(s.a) * 0.60), 0.21); const f = s.p.face; f.userData.home = { parent: f.parent, p: f.position.clone(), q: f.quaternion.clone(), s: f.scale.clone() }; st.scene.attach(f); const a = f.position.clone(), q0 = f.quaternion.clone(); const c = V(Math.sin(s.a) * 0.40, 0, Math.cos(s.a) * 0.40), b = this.fallen(s); void st.go({ p: [c.x * 0.35, 1.40, c.z + 1.18], t: [c.x, 0.98, c.z - 0.25], f: 44 }, 0.8); this.hud.say(`<b>${s.name}</b> مات`, 2.6); const flat = new THREE.Quaternion().setFromAxisAngle(V(1), -Math.PI / 2);
    await st.tween(0.52, (k) => { f.position.lerpVectors(a, b, k); f.position.y = a.y + (b.y - a.y) * k * k + 0.10 * Math.sin(k * Math.PI); f.quaternion.slerpQuaternions(q0, flat, k); }, ease.line); this.sfx.play('tray', b); st.trauma = 0.3; this.fx.drip(b.clone().add(V(0, 0.06, 0)), V(0, 1, 0), 10); const w = new THREE.Quaternion(); await st.tween(1.6, (k) => { const tilt = 0.42 * (1 - k) ** 1.6, sp = 9 + k * k * 60; w.setFromAxisAngle(V(Math.cos(sp), 0, Math.sin(sp)), tilt); f.quaternion.copy(w).multiply(flat); f.position.y = b.y + 0.10 * Math.sin(tilt); }, ease.line); await st.wait(0.8);
  }
  private revive(s: SeatObj) { s.dead = false; const f = s.p.face, h = f.userData.home as { parent: THREE.Object3D; p: THREE.Vector3; q: THREE.Quaternion; s: THREE.Vector3 } | undefined; if (h) { h.parent.add(f); f.position.copy(h.p); f.quaternion.copy(h.q); f.scale.copy(h.s); delete f.userData.home; } f.visible = true; this.sit(s); if (s.me) { this.stage.grade.colour = 0.84; } else this.letGo(s, 0.1); }
  private async judge(e: Extract<Event, { e: 'judge' }>) {
    const st = this.stage, by = this.seats[e.by]!, lied = e.says !== e.truth; const he = by.me ? 'إنت' : `<b>${by.name}</b>`; st.gloom = 1; if (!by.me) this.letGo(by, 0.4);
    if (e.caller < 0) { if (!lied) { this.hud.say('صدّگوه… وما چذب', 2); this.sit(by); return st.wait(1.0); } this.sfx.play('lie'); this.hud.say(e.stole ? `${he} چذب وصدّگوه! باگ <b>${ITEM[e.stole].name}</b>` : `${he} چذب وصدّگوه!`, 3); if (!by.me) this.sit(by, { lean: 0.2, nod: -0.2, glow: 2.2 }); if (e.stole) { const from = this.seats[e.from]!; await st.wait(0.5); await this.steal(by, from, e.stole); } else await st.wait(1.4); this.sit(by); return; }
    const c = this.seats[e.caller]!, loser = this.seats[e.loser]!; this.hud.say(`<b>${c.me ? 'إنت' : c.name}</b>: چذّاب!`, 1.6); this.sfx.play('slap', this.head(c)); if (!c.me) { this.sit(c, { lean: 0.36, yaw: this.yaw(c, this.head(by)) * 0.6 }, 9); } st.trauma = 0.35; await st.wait(1.0); this.hud.say(lied ? `${he} ${by.me ? 'انكشفت' : 'انكشف'}! الطلقة <i class="${e.truth}">${KIND[e.truth]}</i>` : `${he} ${by.me ? 'چنت صادگ' : 'چان صادگ'}! الطلقة <i class="${e.truth}">${KIND[e.truth]}</i>`, 3); this.sfx.play('lie'); await st.wait(0.7);
    if (e.cost === 'candle') { loser.candles.gust = 1; await st.wait(0.25); this.snuff(loser, 1); if (loser.me) { st.trauma = 0.6; st.buzz(60); } else this.sit(loser, { lean: 0.1, nod: 0.5 }, 9); } else if (e.cost === 'items') { for (const t of [...loser.items]) this.toss(loser, t); this.sfx.play('drop'); } await st.wait(0.9); for (const s of this.seats) if (!s.dead) this.sit(s);
  }
  private async win(s: SeatObj, match: boolean) {
    const st = this.stage; this.hud.hush(true); this.sfx.music.go(s.me ? 'won' : 'grave', 0.5); if (s.me) { this.hud.banner(match ? 'فزت' : 'إلك الراوند', match ? 'طلعت من الگهوة عايش' : 'بعد راوند وتفوز', match ? 3.4 : 2.2); void st.go({ p: [0, 1.95, 1.7], t: [0, 0.9, -0.2], f: 52 }, 2.4); } else { this.hud.banner(match ? `فاز ${s.name}` : `الراوند إله: ${s.name}`, match ? 'الميز اختار' : 'باقيله راوند ويفوز', match ? 3.4 : 2.2); const h = this.head(s); st.gloom = 0.5; void st.go({ p: [h.x * 0.32, 1.44, h.z * 0.32 + 0.10], t: [h.x, h.y - 0.02, h.z], f: 40 }, 1.0); this.sit(s, { lean: 0.26, tilt: 0.22, glow: 3 }, 2); for (let i = 0; i < 6; i++) void st.wait(0.8 + i * 0.17).then(() => { s.p.pose.nod = i % 2 ? -0.10 : 0.06; s.p.speed = 14; }); }
    this.sfx.play('win'); await st.wait(match ? 3.6 : 2.5); st.gloom = 1; this.sit(s); if (match) { this.hud.hush(true); } else void this.home(0.6);
  }
}
