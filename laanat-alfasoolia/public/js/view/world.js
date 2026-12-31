// The picture of the game: takes what the rules say is there (a state) and what just happened (events), and shows it.
// The map's x, y are x, -z in the world and y is up; the water has its own height at every metre of the river (river.high).
import * as THREE from 'three';
import { AIR, LOOKS, Sky, dress, readySky, skyOf, sunOf } from './look.js';
import { matter, readyMatter } from './matter.js';
import { Collars, Water } from './water.js';
import { Land } from './land.js';
import { Moving } from './moving.js';
import { PAINT, RaftView } from './raft.js';
import { Effects } from './effects.js';
import { Animal, Eyes, Spring, TINTS, readyCast } from './cast.js';
import { INK, dishShape, fishShape, foodShape, heapShape } from './goods.js';
import { River, clamp, mix, wrap } from '../../shared/river.js';
import { seatsFor } from '../../shared/sim.js';
import { FART } from '../../shared/tuning.js';
import { shred } from './danger.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a), UP = V(0, 1, 0), HANDFULS = 40, BOX = 15;
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };

export class World {
  constructor(canvas, { phone = false, quality = 1 } = {}) {
    this.phone = phone; const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); r.shadowMap.enabled = quality > 0; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping; this.best = Math.min(devicePixelRatio, phone ? 1.85 : 2); this.ratio = phone && (navigator.deviceMemory ?? 8) <= 3 ? Math.min(this.best, 1.25) : this.best;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(62, 1, 0.4, 420); this.clock = { value: 0 };
    this.over = new THREE.HemisphereLight('#fff', '#888', 1.6); const sun = this.sun = new THREE.DirectionalLight('#fff', 2.5); sun.castShadow = quality > 0; Object.assign(sun.shadow.camera, { left: -BOX, right: BOX, top: BOX, bottom: -BOX, near: 1, far: 130 }); sun.shadow.mapSize.setScalar(phone ? 1024 : 2048); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.035; sun.shadow.intensity = 0.72; this.scene.add(this.over, sun, sun.target); this.sunX = V(); this.sunY = V();
    this.sky = new Sky(); this.water = new Water(); this.land = new Land(this.clock); this.moving = new Moving(this.scene, this.land.solid, this.clock); this.moving.groundAt = (x, y) => this.land.ground.height(x, y); this.collars = new Collars(this.water); this.raft = new RaftView(); this.eyes = new Eyes(); this.fx = new Effects(this.scene, this.water); this.scene.add(this.sky.mesh, this.land.group, this.water.mesh, this.collars.mesh, this.raft.group, this.eyes.mesh);
    this.animals = []; this.seats = []; this.ducks = new Map(); this.foods = []; this.beanList = []; this.ropes = []; this.trauma = 0; this.steam = 0; this.last = null; this.H = 0; this.tip = 0; this.sink = 0; this.hot = 0; this.at = { s: 0, d: 0 }; this.snap = true; this.normal = V(0, 1, 0); this.lean = new THREE.Quaternion(); this.yaw = new THREE.Quaternion();
    this.cam = { x: 0, y: 0, h: 0, yaw: Math.PI / 2, up: 13, back: 15, ahead: 9, low: 0, shift: 0, close: 1, zoom: new Spring(30, 8, 1), kick: new Spring(90, 10), kickX: new Spring(90, 10) };
    this.goods = matter({ near: false, dim: true }); const many = (g, n) => { const m = new THREE.InstancedMesh(g, this.goods, n); m.count = 0; m.frustumCulled = false; m.castShadow = true; this.scene.add(m); return m; }; this.dishes = many(dishShape(), HANDFULS); this.heaps = many(heapShape(), HANDFULS); this.foodShape = {}; this.cord = dress(new THREE.MeshLambertMaterial({ color: '#e9d9b0', side: THREE.DoubleSide }), 'cord', null, { dim: true });
    const dot = new THREE.CircleGeometry(0.2, 14); dot.rotateX(-Math.PI / 2); this.path = new THREE.InstancedMesh(dot, dress(new THREE.MeshBasicMaterial({ color: '#ffc233', transparent: true, opacity: 0.92, depthWrite: false }), 'dots'), 30); this.path.frustumCulled = false; this.path.renderOrder = 3; this.path.visible = false; this.scene.add(this.path);
    const tag = new THREE.ConeGeometry(0.17, 0.3, 4, 1); tag.rotateX(Math.PI); this.tag = new THREE.Mesh(tag, dress(new THREE.MeshStandardMaterial({ color: '#ffc62e', emissive: '#f58d1c', emissiveIntensity: 0.45, roughness: 0.4, flatShading: true }), 'tag')); this.tag.visible = false; this.scene.add(this.tag);
    this.shreds = new THREE.InstancedMesh(shred('#ffffff'), this.goods, 16); this.shreds.count = 0; this.shreds.frustumCulled = false; this.shreds.castShadow = true; this.scene.add(this.shreds); this.#dye(4); this.bang = null;
    this.tmp = V(); this.tmp2 = V(); this.o = new THREE.Object3D(); this.P = { x: 0, y: 0 }; this.F = { s: 0, d: 0 }; this.resize();
  }
  /** everything a picture needs: the animals, the matters, the skies, and the letters on the signs */
  async ready(names, base) { const img = new URL('../img/', new URL(base, location.href)).href; await Promise.all([readyCast([...new Set([...names, 'duck'])], base), readyMatter(img), ...Object.values(LOOKS).map((l) => readySky(l.sky, img)), document.fonts.load('40px Lalezar', 'سيطرة').catch(() => {}), document.fonts.load('700 40px Tajawal', 'سيطرة').catch(() => {})]); }
  resize() { const w = innerWidth, h = innerHeight; this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(w, h, false); const a = this.camera.aspect = w / h; this.fov = a < 0.8 ? 62 : a < 1.3 ? 56 : 50; this.camera.fov = this.fov; this.camera.updateProjectionMatrix(); }
  /** seats: [{ animal, tint }] in their order around the ring */
  crew(seats) {
    for (const a of this.animals) { a.group.removeFromParent(); a.dispose(); } this.seats = seatsFor(seats.length); this.animals = seats.map((s, i) => { const a = new Animal(s.animal, TINTS[s.tint ?? 0], this.eyes, { shadow: this.renderer.shadowMap.enabled }); a.at = V(); a.was = this.seats[i].start; a.walk = 0; a.swims = false; this.raft.tilt.add(a.group); this.#sit(a, a.was); return a; }); this.raft.crew(this.seats, this.mine ?? null); this.#dye(seats.length);
    for (const r of this.ropes) { this.scene.remove(r); r.geometry.dispose(); } this.ropes = seats.map(() => { const g = new THREE.BufferGeometry(), n = 26; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); const idx = []; for (let i = 0; i < 12; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(idx); const m = new THREE.Mesh(g, this.cord); m.frustumCulled = false; m.visible = false; this.scene.add(m); return m; });
  }
  #sit(a, q) { const c = Math.cos(q), s = Math.sin(q); a.group.position.set(c * 1.6, 0.52, -s * 1.6); a.group.rotation.set(0, (a.face = Math.atan2(-c, s)), 0); }
  /** whose phone this is: the own part of the ring shines, a small golden marker floats over the head */
  mark(i) { this.mine = i; this.raft.mine(i); this.tag.visible = i !== null && this.animals.length > 1; }
  load(chapter) {
    this.chapter = chapter; const river = this.river = new River(chapter), kind = chapter.look ?? 'morning', look = this.look = LOOKS[kind], end = chapter.id === 1 ? river.put(chapter.length + 40, 0) : null;
    this.land.build(river, chapter, look); this.water.colours(look.water); this.water.shape(river, chapter, { dark: (s) => this.land.dark(s), sheets: this.land.sheets, lake: end ? { x: end.x, y: end.y, r: 60, h: river.high(chapter.length) - 0.03, near: chapter.length } : this.land.ground.marsh ? { x: -20, y: 184, r: 430, h: -0.12 } : null }); this.moving.build(river, chapter); this.collars.set(this.land.collars ?? [], river); this.sky.set(kind);
    this.land.group.updateMatrixWorld(true); this.land.group.traverse((o) => { o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false; });
    const d = sunOf(look); AIR.uSun.value.copy(d); AIR.uHazeA.value.set(look.haze[0]); AIR.uHazeB.value.set(look.haze[1]); AIR.uThick.value = look.thick; AIR.uFilm.value = look.film; AIR.uPano.value = skyOf(look.sky); AIR.uTurn.value = Math.atan2(-d.z, d.x); this.sun.color.set(look.light); this.sun.intensity = look.power; this.over.color.set(look.over); this.over.groundColor.set(look.under); this.over.intensity = look.fill; this.sunX.crossVectors(UP, d).normalize(); this.sunY.crossVectors(d, this.sunX).normalize();
    this.beanList = (chapter.beans ?? []).map((b, i) => ({ ...b, h: river.high(b.s), i, got: 0, t: 0 })); for (const f of this.foods) this.scene.remove(f.o); this.foods = (chapter.things ?? []).filter((q) => q.k === 'food').map((q, k) => { const o = new THREE.Mesh((this.foodShape[q.kind] ??= foodShape(q.kind)), this.goods); o.castShadow = true; this.scene.add(o); return { ...q, h: river.high(q.s), o, i: 1000 + k, on: true, show: 1, ring: Math.random() }; }); this.again();
  }
  /** the same chapter from its beginning or from a station, at once. taken: the beans that are gone already */
  again(taken = []) { this.land.restore(); const gone = new Set(taken); for (const b of this.beanList) { b.got = gone.has(b.i) ? 2 : 0; b.t = 0; } for (const f of this.foods) f.on = true; for (const d of this.ducks.values()) this.#dropDuck(d); this.ducks.clear(); this.#noFish(); this.showPath(false); this.last = null; this.trauma = 0; this.sink = 0; this.snap = true; this.fx.clear(); for (const a of this.animals) { a.mood = {}; a.group.scale.setScalar(1); } this.#whole(); }
  /** the pieces of the ring in the colours of its parts: one for every seat */
  #dye(n) { const c = new THREE.Color(); for (let i = 0; i < 16; i++) this.shreds.setColorAt(i, c.set(PAINT[i % n])); this.shreds.instanceColor.needsUpdate = true; }
  #whole() { this.bang = null; this.raft.gone(null); this.shreds.count = 0; }
  /** the ring is gone: rubber, beans and friends fly away from whatever it met */
  #burst(e, st) {
    const { fx, raft } = this, x = st.x, z = -st.y, y = this.H + 0.5, hx = e.x ?? x, hz = -(e.y ?? st.y), dx = x - hx, dz = z - hz, l = Math.hypot(dx, dz) || 1, ax = dx / l, az = dz / l, c = Math.cos(st.a), s = Math.sin(st.a), wood = e.w === 'caught' ? 1.7 : 1;
    const who = this.animals.map((_, i) => { const q = st.a + (st.p[i]?.a ?? 0), ox = Math.cos(q) * 1.7 + ax * 2.4 * wood + rnd(-0.8, 0.8), oz = -Math.sin(q) * 1.7 + az * 2.4 * wood + rnd(-0.8, 0.8); return { vx: ox * c - oz * s, vz: ox * s + oz * c, vy: rnd(7.4, 10) * (e.w === 'boom' ? 1.15 : 1), spin: [rnd(-7, 7), rnd(-5, 5), rnd(-7, 7)], wet: false }; });
    const bits = Array.from({ length: 16 }, (_, i) => { const q = (i / 16) * 6.283 + rnd(-0.2, 0.2), v = rnd(2.5, 7.5); return { x: x + Math.cos(q) * 1.5, y: y + rnd(0, 0.4), z: z - Math.sin(q) * 1.5, vx: Math.cos(q) * v + ax * 2, vz: -Math.sin(q) * v + az * 2, vy: rnd(2.5, 9), r: [rnd(0, 6), q, rnd(0, 6)], w: [rnd(-9, 9), rnd(-6, 6), rnd(-9, 9)], s: rnd(0.45, 0.95) }; });
    this.bang = { t: 0, who, bits, w: e.w }; for (let i = 0; i < 3; i++) fx.burst(x + rnd(-1, 1), y, z + rnd(-1, 1), null); fx.spark(hx, y + 0.3, hz, 16, 7); for (let i = 0; i < 4; i++) fx.splash(x + rnd(-1.4, 1.4), z + rnd(-1.4, 1.4), 1.5); fx.mist(x, y, z, 7, 1.8); fx.spill(x, y + 1.2, z, 0.5); fx.spill(x, y + 1.6, z, 0.5); for (let i = 0; i < 5; i++) fx.ring(x, z, { size: 3 + i * 1.2, time: 0.55 + i * 0.16, wait: i * 0.05, wide: 0.18 });
    if (e.w === 'boom') for (let i = 0; i < 22; i++) fx.flame(x + rnd(-1.8, 1.8), y + rnd(0, 0.8), z + rnd(-1.8, 1.8), rnd(2, 4)); this.shake(1); this.cam.zoom.kick(-1.5); this.cam.kick.kick(4); this.raft.gone(0);
  }
  #flying(dt) {
    const b = this.bang, { o, fx } = this; b.t += dt; this.raft.gone(b.t); let n = 0; for (const q of b.bits) { q.vy -= 15 * dt; const low = fx.floor; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < low && q.vy < 0) { if (!q.wet) { q.wet = true; fx.splash(q.x, q.z, 0.35); } q.y = low - 0.02; q.vy = 0; q.vx *= 0.9; q.vz *= 0.9; q.w = [0, q.w[1] * 0.95, 0]; } q.r = q.r.map((v, i) => v + q.w[i] * dt); o.position.set(q.x, q.y, q.z); o.rotation.set(...q.r); o.scale.setScalar(q.s); o.updateMatrix(); this.shreds.setMatrixAt(n++, o.matrix); } o.rotation.set(0, 0, 0); this.shreds.count = n; this.shreds.instanceMatrix.needsUpdate = true;
  }
  /** where a friend is, seconds after the bang: up, over, and into the water */
  #thrown(a, i) { const b = this.bang, f = b.who[i]; if (!f) return; const t = b.t, y = f.vy * t - 7.2 * t * t, low = -1.15; a.group.position.x += f.vx * Math.min(t, 1.25) * 1.15; a.group.position.z += f.vz * Math.min(t, 1.25) * 1.15; a.group.position.y += Math.max(low, y); a.group.rotation.set(f.spin[0] * Math.min(t, 1.2), a.face + f.spin[1] * Math.min(t, 1.2), f.spin[2] * Math.min(t, 1.2)); if (y < low + 0.5 && !f.wet) { f.wet = true; a.group.getWorldPosition(this.tmp2); this.fx.splash(this.tmp2.x, this.tmp2.z, 1.3); this.fx.ring(this.tmp2.x, this.tmp2.z, { size: 2 }); } }
  /** pictures of everything once, so that nothing is prepared in the middle of the game */
  async warm() { this.fishGeo ??= fishShape(); const off = []; this.scene.traverse((o) => { if (!o.visible) { off.push(o); o.visible = true; } }); try { await this.renderer.compileAsync(this.scene, this.camera); } finally { for (const o of off) o.visible = false; } }
  #dropDuck(d) { this.scene.remove(d.a.group); d.a.dispose(); }
  #noFish() { if (this.fish) this.scene.remove(this.fish.o); this.fish = null; }

  // ---- where things are on the glass -------------------------------------------------------------------------------
  toScreen(v) { this.tmp.set(v.x, v.y, v.z).project(this.camera); return { x: (this.tmp.x * 0.5 + 0.5) * innerWidth, y: (-this.tmp.y * 0.5 + 0.5) * innerHeight }; }
  seatOnScreen(i) { const a = this.animals[i]; if (!a) return { x: innerWidth / 2, y: innerHeight * 0.66 }; a.group.getWorldPosition(this.tmp2); this.tmp2.y += 0.5; return this.toScreen(this.tmp2); }
  raftOnScreen() { this.raft.group.getWorldPosition(this.tmp2); this.tmp2.y += 0.5; return this.toScreen(this.tmp2); }
  nearest(x, y) { let best = 0, d = 1e9; this.animals.forEach((_, i) => { const p = this.seatOnScreen(i), q = Math.hypot(p.x - x, p.y - y); if (q < d) { d = q; best = i; } }); return best; }
  /** the jackal's nose: a dotted way on the water */
  showPath(on) { this.path.visible = !!on && !!this.chapter?.way; }
  /** the water's height; at a waterfall it changes at the edge */
  floor(s) { const f = this.river.falls.find((q) => s > q.s && s < q.s + 1); return this.river.high(f ? f.s + 1 : s); }
  heightAt(x, y, near) { return this.floor(this.river.find(x, y, near, this.F).s); }

  // ---- one picture -------------------------------------------------------------------------------------------------
  /** guide: 0..1, how clearly the arrows along the own part of the ring show the way; rush: less of everything on a slow phone */
  frame(dt, st, { me = null, guide = null, rush = 1 } = {}) {
    const t = (this.clock.value += dt), { river, raft, fx, cam } = this, g = raft.group, v = this.last ?? st, k = (rate) => 1 - Math.exp(-rate * dt); if (this.snap) river.find(st.x, st.y, st.s, this.at); else river.find(st.x, st.y, this.at.s, this.at); const s = st.s, dark = this.land.dark(s);
    // where the raft lies: on the water's skin, and as steep as the river
    const H = st.step ? mix(this.floor(st.step[0]) + st.step[1], this.floor(st.step[2]) + st.step[3], st.step[4]) : this.floor(s) + st.z, rise = this.snap ? 0 : (H - this.H) / Math.max(dt, 0.008), slope = clamp((river.high(s - 1.5) - river.high(s + 1.5)) / 3 + (st.z > 0.1 ? clamp(-rise * 0.035, -0.22, 0.3) : 0), -0.3, 0.5), dir = river.dir(s); this.tip = this.snap ? slope : this.tip + (slope - this.tip) * k(st.z > 0.1 ? 4 : 9); this.H = H; this.sink = st.wreck === 'sunk' ? this.sink + dt * 0.85 : 0;
    g.position.set(st.x, H - this.sink, -st.y); this.normal.set(Math.cos(dir) * this.tip, 1, -Math.sin(dir) * this.tip).normalize(); this.lean.setFromUnitVectors(UP, this.normal); g.quaternion.copy(this.lean).multiply(this.yaw.setFromAxisAngle(UP, st.a)); fx.floor = H - st.z; fx.rate = rush;
    const cos = Math.cos(st.a), sin = Math.sin(st.a), ax = this.snap ? 0 : (st.vx - v.vx) / Math.max(dt, 0.008), ay = this.snap ? 0 : (st.vy - v.vy) / Math.max(dt, 0.008); this.last = st; this.ax = (this.ax ?? 0) * 0.8 + ax * 0.2; this.ay = (this.ay ?? 0) * 0.8 + ay * 0.2; const push = { x: this.ax * cos + this.ay * sin, z: this.ax * sin - this.ay * cos }, base = { x: st.vx, z: -st.vy }, w = st.w;
    raft.sx.v += push.z * 0.36 * dt; raft.sz.v -= push.x * 0.36 * dt; raft.update(dt, t, { holes: st.holes, air: st.air, amount: st.amount, heat: st.heat, leanX: clamp(push.x * 0.004, -0.09, 0.09), leanZ: clamp(push.z * 0.004, -0.09, 0.09), guide: guide ?? (me !== null && st.p[me]?.c >= 0 ? 1 : 0.28) }); raft.u.uGlow.value *= Math.exp(-9 * dt);

    if (this.bang) this.#flying(dt); fx.begin(); let hot = 0, hotAt = null; const red = st.p.findIndex((p) => p.m === 0 && p.h > FART.red);
    this.animals.forEach((a, i) => {
      const p = st.p[i]; if (!p) return; const q = a.state, wet = p.m === 1; if (wet !== a.swims) this.#swap(a, wet, p); if (dt > 0.001) { const step = wrap(p.a - a.was) / dt; a.walk += ((Math.abs(step) < 9 ? step : 0) - a.walk) * k(18); a.was = p.a; }
      q.on = !wet && p.c >= 0 && !(p.l > 0) && !st.wreck; q.heat = p.l > 0 ? 0 : p.h; q.lock = p.l > 0 ? clamp(p.l / FART.lock) : 0; q.walk = wet ? 0 : a.walk; q.lean = p.k; q.hot = p.f === 'radish' ? 0.45 + 0.35 * Math.sin(t * 21) : p.l > 0 ? 0.85 * clamp(p.l / FART.lock) : 0; q.dizzy = clamp((Math.abs(w) - 2.9) / 1.5); q.wet = wet || p.wet ? 1 : 0; q.swim = wet ? 1 : 0;
      if (st.feast && !wet) q.heat = Math.max(q.heat, 0.3 + 0.1 * Math.sin(t * 3 + i) + (st.feast.near ? 0.16 : 0));
      if (wet) {
        const h = this.heightAt(p.x, p.y, s); a.at.x += (p.x - a.at.x) * k(20); a.at.z += (-p.y - a.at.z) * k(20); a.at.y += (h - a.at.y) * k(9); a.group.position.set(a.at.x, a.at.y - 0.42 + Math.sin(t * 5 + i) * 0.09, a.at.z); a.group.rotation.set(-0.28, Math.atan2(st.x - a.at.x, -st.y - a.at.z), Math.sin(t * 4) * 0.12); q.push = { x: 0, z: 0 }; if (Math.random() < dt * 9) fx.splash(a.at.x + rnd(-0.4, 0.4), a.at.z + rnd(-0.4, 0.4), 0.2, { y: a.at.y }); if (Math.random() < dt * 3) fx.ring(a.at.x, a.at.z, { size: 1.3, time: 0.9, y: a.at.y });
      } else { this.#sit(a, p.a); const c = Math.cos(-a.face), n = Math.sin(-a.face); q.push = { x: clamp((push.x * c - push.z * n) * 0.12 + w * 0.9, -5, 5), z: clamp(-(push.x * n + push.z * c) * 0.12 - w * w * 0.24, -5, 5) }; if (p.on > 0) this.#pose(a, p, t, dt); else if (a.big) { a.group.scale.setScalar(1); a.big = false; } if (p.d) a.group.position.y += Math.abs(Math.sin(t * 9)) * 0.7; if (p.n) { a.group.position.multiplyScalar(0.72); a.group.position.y = 0.6; } if (p.u) a.group.rotation.x = -0.16 - 0.14 * Math.sin(t * 9); if (this.bang) this.#thrown(a, i); }
      // eyes: at whoever is about to go off, at the own bottom, else ahead and around
      const other = red >= 0 && red !== i ? st.p[red] : null; q.gaze = q.on && p.h > FART.red ? [0, -0.3] : other ? [clamp(-Math.sin(other.a - p.a) * 1.1, -0.9, 0.9), 0.05] : [Math.sin(t * 0.7 + i * 2) * 0.5 - a.walk * 0.2, 0.15 + Math.sin(t * 0.9 + i) * 0.15]; if (!(a.mood.left > 0)) { if (Math.abs(w) > 4 || st.z > 1.2) a.feel('fear', 0.3); else if (st.wreck) a.feel('fear', 0.4); else if (st.chase !== null && st.chase !== undefined && st.s - st.chase < 13) a.feel('fear', 0.3); }
      a.update(dt, t); if (p.on > 0) this.#after(a, t); a.marks.vent.getWorldPosition(a.vent ??= V());
      fx.stream(i, q.on, dt, a.vent.x, a.vent.y, a.vent.z, st.a + p.a, { power: (0.62 + 0.5 * p.h) * (st.turbo > 0 ? 1.35 : 1) * (p.f === 'laban' ? 0.7 : 1) * (p.b ? 0.35 : 1), heat: p.h, kind: p.f === 'laban' ? 'laban' : st.turbo > 0 ? 'rapid' : '', base });
      if (!wet && (p.l > 0 ? Math.random() < dt * 15 : p.h > FART.red && Math.random() < dt * 24 * (p.h - 0.35))) fx.smoke(a.vent.x, a.vent.y + 0.15, a.vent.z, p.l > 0 ? 1.7 : 1.1, base); if (p.f === 'radish' && Math.random() < dt * 9) fx.puffs.add({ x: a.vent.x, y: a.vent.y, z: a.vent.z, vy: 1, vx: base.x * 0.7, vz: base.z * 0.7, size: 0.1, grow: 1.4, left: 0.5, color: new THREE.Color('#c79f38') });
      const glow = p.l > 0 ? 0.35 : p.h * (q.on ? 1 : 0.7); if (!wet && glow > hot) { hot = glow; hotAt = a.vent; } const rope = this.ropes[i]; if (rope) { rope.visible = wet && !st.wreck; if (rope.visible) this.#rope(rope, a, p, st, t); }
    });
    if (this.tag.visible) { const a = this.animals[this.mine]; if (a) { a.group.getWorldPosition(this.tmp2); this.tag.position.set(this.tmp2.x, this.tmp2.y + 1.95 + 0.1 * Math.sin(t * 4), this.tmp2.z); this.tag.rotation.y = t * 1.6; } }

    this.#things(dt, t, st, base); { const fan = Math.tan((this.camera.fov * Math.PI) / 360) * this.camera.aspect + 0.12; this.land.show(st.s, cam.x, cam.y, cam.yaw, fan); if (!this.chapter.pool) this.water.show(st.s); } this.collars.begin(cam.x, cam.y); this.moving.update(st.t, dt, st, { fx, collars: this.collars }); this.collars.end(); this.water.update({ x: st.x, y: st.y, z: Math.max(0, st.z) + this.sink }, this.moving.sucks); this.#camera(dt, t, st); fx.update(dt, t, this.camera);
    // the light that goes with the raft: the sun's box of shadows moves in whole texels, and in the tunnel only hot bottoms shine
    this.hot += (hot - this.hot) * k(7); const lamp = AIR.uLamp.value; AIR.uTime.value = t; AIR.uFloor.value = fx.floor; AIR.uEye.value.set(st.x, H + 0.5, -st.y); AIR.uDim.value = 1 - dark * 0.9; if (dark > 0.001) { const n = hotAt ? smooth(0, 0.5, this.hot) * 0.75 : 0; lamp.set(mix(st.x, hotAt?.x ?? 0, n), H + 1.6 - n * 0.7, mix(-st.y, hotAt?.z ?? 0, n), dark * (0.34 + 0.95 * this.hot)); } else lamp.w = 0;
    this.#sunlight(st, fx.floor, cam.yaw); this.scene.updateMatrixWorld(); this.eyes.update(t); this.sky.mesh.position.copy(this.camera.position); this.sky.mesh.updateMatrixWorld(true); this.renderer.render(this.scene, this.camera); this.snap = false;
  }
  #swap(a, wet, p) { a.swims = wet; a.group.removeFromParent(); a.group.scale.setScalar(1); if (wet) { this.scene.add(a.group); a.at.set(p.x, this.floor(this.at.s), -p.y); } else { this.raft.tilt.add(a.group); a.was = p.a; a.squash.kick(12); } }
  #sunlight(st, h, yaw) { const { sun, sunX, sunY } = this, d = AIR.uSun.value, texel = (2 * BOX) / sun.shadow.mapSize.x, p = this.tmp.set(st.x + Math.cos(yaw) * 6.5, h, -st.y - Math.sin(yaw) * 6.5), a = Math.round(p.dot(sunX) / texel) * texel, b = Math.round(p.dot(sunY) / texel) * texel, c = p.dot(d); sun.target.position.set(0, 0, 0).addScaledVector(sunX, a).addScaledVector(sunY, b).addScaledVector(d, c); sun.position.copy(sun.target.position).addScaledVector(d, 60); }
  /** an ability at work: place and size before the springs ... */
  #pose(a, p, t, dt) {
    const fx = this.fx, spot = a.group.position; if (a.name === 'buffalo') { spot.y -= 0.22; a.group.scale.set(1.12, 0.86, 1.12); this.raft.tilt.rotation.x -= 0.09 * Math.sin(p.a); this.raft.tilt.rotation.z -= 0.09 * Math.cos(p.a); a.big = true; if (a.vent && Math.random() < dt * 7) fx.splash(a.vent.x, a.vent.z, 0.35); }
    else if (a.name === 'sheep') { a.group.scale.setScalar(1.16 + 0.03 * Math.sin(t * 7)); a.big = true; } else if (a.name === 'cat') { spot.multiplyScalar(0.66); spot.y = 0.62; }
    else if (a.name === 'horse' && a.vent && Math.random() < dt * 14) fx.puffs.add({ x: a.vent.x, y: a.vent.y, z: a.vent.z, vy: 0.7, vx: rnd(-1, 1), vz: rnd(-1, 1), size: 0.12, grow: 0.8, left: 0.35, color: new THREE.Color('#ff7a35') });
  }
  /** ... and limbs after them */
  #after(a, t) { if (a.name === 'dog') a.bones.tail1.rotation.z += Math.sin(t * 24) * 0.8; else if (a.name === 'jackal') a.bones.head.rotation.x -= 0.5 + 0.15 * Math.sin(t * 16); }
  #rope(m, a, p, st, t) { const q = st.a + p.a, x0 = Math.cos(q) * 1.95 + st.x, z0 = -st.y - Math.sin(q) * 1.95, y0 = this.H + 0.42, dx = a.at.x - x0, dy = a.at.y + 0.22 - y0, dz = a.at.z - z0, l = Math.hypot(dx, dz) || 1, sx = (-dz / l) * 0.045, sz = (dx / l) * 0.045, slack = Math.max(0, 1.3 - l * 0.3), b = m.geometry.attributes.position; for (let i = 0; i <= 12; i++) { const k = i / 12, bow = Math.sin(k * Math.PI), wave = 8 * bow * Math.sin(k * 7 + t * 4) * slack, x = x0 + dx * k + sx * wave, y = y0 + dy * k - bow * 0.3 * slack, z = z0 + dz * k + sz * wave; b.setXYZ(i * 2, x - sx, y, z - sz); b.setXYZ(i * 2 + 1, x + sx, y, z + sz); } b.needsUpdate = true; }

  /** what floats by, what swims, what steams */
  #things(dt, t, st, base) {
    const o = this.o, fx = this.fx, k = (rate) => 1 - Math.exp(-rate * dt); let n = 0; for (const b of this.beanList) {
      if (b.got === 2 || b.s < st.s - 14 || b.s > st.s + 74 || n >= HANDFULS) continue; const bob = Math.sin(t * 2.2 + b.i) * 0.03; let x = b.x, y = b.h + bob, z = -b.y, big = 1; o.position.set(x, y, z); o.rotation.set(Math.sin(t * 1.7 + b.i) * 0.07, t * 0.4 + b.i, Math.cos(t * 1.4 + b.i) * 0.07); o.scale.setScalar(b.got ? Math.max(0.01, 1 - b.t * 1.6) : 1.12); o.updateMatrix(); this.dishes.setMatrixAt(n, o.matrix);
      if (b.got) { b.t += dt * 2.9; const q = Math.min(1, b.t); x += (st.x - x) * q; z += (-st.y - z) * q; y += (this.H + 0.75 - y) * q + Math.sin(q * Math.PI) * 1.9; big = 1 - q * 0.45; if (q >= 1) { b.got = 2; this.raft.hop.kick(0.7); this.raft.sx.kick(rnd(-1.4, 1.4)); } } o.position.set(x, y, z); o.rotation.y += b.t * 9; o.scale.setScalar(1.12 * big); o.updateMatrix(); this.heaps.setMatrixAt(n++, o.matrix);
    } this.dishes.count = this.heaps.count = n; this.dishes.visible = this.heaps.visible = n > 0; this.dishes.instanceMatrix.needsUpdate = this.heaps.instanceMatrix.needsUpdate = true;
    for (const f of this.foods) { f.show += ((f.on ? 1 : 0) - f.show) * k(8); f.o.visible = f.s > st.s - 16 && f.s < st.s + 90 && f.show > 0.02; if (!f.o.visible) continue; f.o.position.set(f.x, f.h + 0.02 + Math.sin(t * 1.8 + f.x) * 0.045, -f.y); f.o.rotation.set(Math.sin(t * 1.3 + f.x) * 0.05, this.river.dir(f.s) - Math.PI / 2 + Math.sin(t * 0.5 + f.y) * 0.35, 0); f.o.scale.setScalar(1.3 * f.show); f.ring -= dt; if (f.on && f.ring < 0) { f.ring = 1.15; fx.ring(f.x, -f.y, { size: 2.3, from: 0.42, time: 1.4, wide: 0.1, color: INK[f.kind], y: f.h }); if (f.kind === 'lablabi') fx.steam(f.x, f.h + 0.7, -f.y, 1.1); } }
    const here = new Set(); for (const d of st.ducks) {
      here.add(d.id); let q = this.ducks.get(d.id); if (!q) { const a = new Animal('duck', null, this.eyes); a.group.scale.setScalar(0.72); a.group.position.set(d.x, this.heightAt(d.x, d.y, st.s), -d.y); this.scene.add(a.group); q = { a }; this.ducks.set(d.id, q); }
      const a = q.a, g = a.group, ring = d.s === 'ring', y = ring ? this.H + 0.62 + Math.abs(Math.sin(t * 9 + d.id)) * 0.12 : this.heightAt(d.x, d.y, st.s) - 0.12 + Math.sin(t * 3 + d.id) * 0.05; g.position.x += (d.x - g.position.x) * k(16); g.position.z += (-d.y - g.position.z) * k(16); g.position.y += (y - g.position.y) * k(14); g.rotation.set(ring ? 0.4 + Math.sin(t * 13) * 0.35 : 0, d.a + Math.PI / 2, d.s === 'stun' ? 0.5 : Math.sin(t * 5 + d.id) * 0.06); a.state.dizzy = d.s === 'stun' ? 1 : 0; a.state.gaze = [0, 0.1];
      if (d.s === 'chase' || ring) a.feel('proud', 0.2); else if (d.s === 'flee') a.feel('fear', 0.3); a.update(dt, t); if (d.s === 'flee') { a.bones.armL.rotation.z = -0.6 - Math.sin(t * 40) * 0.9; a.bones.armR.rotation.z = 0.6 + Math.sin(t * 40) * 0.9; if (Math.random() < dt * 14) fx.splash(d.x, -d.y, 0.2, { y }); } else if (d.s === 'chase' && Math.random() < dt * 5) fx.ring(d.x, -d.y, { size: 0.9, time: 0.6, y: y + 0.1 });
    } for (const [id, q] of this.ducks) if (!here.has(id)) { this.#dropDuck(q); this.ducks.delete(id); }
    if (st.heat > 0.12 && st.amount > 0.02 && !st.wreck && (this.steam -= dt) < 0) { this.steam = 0.3 - 0.17 * st.heat; const a = Math.random() * 6.28; fx.steam(st.x + Math.cos(a) * 0.3, this.H + 0.95, -st.y + Math.sin(a) * 0.3, 0.7 + 0.5 * st.heat, base); }
    fx.wake.update(dt, st.x, fx.floor, -st.y, st.vx, -st.vy, st.z <= 0.05 && !st.wreck);
    if (this.path.visible) { const way = this.chapter.way; for (let i = 0; i < 30; i++) { const s = Math.floor(st.s) + 2 + i + ((t * 1.4) % 1), fade = Math.min(1, (30 - i) / 6) * Math.min(1, i / 2), p = this.river.put(s, way.at(s), this.P); o.position.set(p.x, this.river.high(s) + 0.09, -p.y); o.rotation.set(0, 0, 0); o.scale.setScalar(fade * (0.9 + 0.35 * Math.sin(t * 6 - i * 0.8))); o.updateMatrix(); this.path.setMatrixAt(i, o.matrix); } this.path.instanceMatrix.needsUpdate = true; }
    if (this.fish) { const f = this.fish, q = (f.t += dt) / 0.95; if (q >= 1) { fx.splash(f.x + f.dx, f.z, 0.7, { y: f.h }); fx.ring(f.x + f.dx, f.z, { size: 1.6, y: f.h }); this.#noFish(); } else { f.o.position.set(f.x + f.dx * q, f.h + Math.sin(q * Math.PI) * 2.3 - 0.2, f.z); f.o.rotation.set(0, f.dx > 0 ? Math.PI / 2 : -Math.PI / 2, 0); f.o.rotateX(-1.1 + q * 2.2); f.o.rotateY(Math.sin(t * 40) * 0.25); } }
  }

  // ---- the eye: behind the raft and above it. It goes along with the river and never turns with the raft ----------------
  #camera(dt, t, st) {
    const { river, chapter, cam: c, camera } = this, snap = this.snap, k = (rate) => (snap ? 1 : 1 - Math.exp(-rate * dt)), v = Math.hypot(st.vx, st.vy), s = this.at.s, tall = camera.aspect < 0.8; this.trauma = Math.max(0, this.trauma - dt * 1.7); const q = this.trauma ** 2 * 0.42, sx = q * Math.sin(t * 47) + c.kickX.step(dt), sy = q * Math.cos(t * 53) + c.kick.step(dt), zoom = c.zoom.step(dt, 1); let fov = this.fov;
    if (chapter.pool) {
      c.shift += ((this.poolShift ?? 0) - c.shift) * k(7); c.close += ((this.wantNear ?? 1) - c.close) * k(7); c.x = 0; c.y = 0.6 + c.shift; c.h = 0; c.yaw = Math.PI / 2; const far = (tall ? 17.6 : 15.5) * c.close * zoom; camera.position.set(sx, far * 0.72 + sy * 0.4, -c.y + far * 0.7 - sy); camera.lookAt(sx * 0.6, 0.4, -c.y - sy);
    } else {
      // focus: between the raft and the middle of the river, so that both banks stay in the picture
      const F = river.put(s, this.at.d * 0.72, this.P), steep = clamp((river.high(s - 2) - river.high(s + 14)) / 16, 0, 0.42), fast = clamp((v - 4) / 7), night = chapter.things.find((w) => w.k === 'dark'), inside = night ? smooth(night.s - 7, night.s + 9, s) * (1 - smooth(night.s + night.len + 10, night.s + night.len + 24, s)) : 0, wall = river.piece(s).name === 'maze' ? 1 : 0;
      c.x += (F.x - c.x) * k(9); c.y += (F.y - c.y) * k(9); c.yaw += wrap(river.look(s + 5 + v * 0.55) - c.yaw) * k(3.1); c.h += (this.floor(s) + Math.min(st.z, 5) * 0.5 - c.h) * k(st.z < -0.5 ? 3 : 5.5); c.low += (river.high(s + 9) - c.low) * k(4);
      const back = mix(15.6 + fast * 1.6 - steep * 4 - wall * 1.5, 12.6, inside), up = mix(13.1 + steep * 13 + wall * 3 - fast * 0.7, 6.3, inside); c.back += (back - c.back) * k(2.6); c.up += (up - c.up) * k(2.6); c.ahead += (mix(9 + fast * 1.5, 8, inside) - c.ahead) * k(2.6); fov += fast * 4;
      const cos = Math.cos(c.yaw), sin = Math.sin(c.yaw), B = c.back * zoom; let ex = c.x - cos * B, ey = c.y - sin * B; if (inside > 0) { const p = river.put(s - B, this.at.d * 0.3, this.P); ex = mix(ex, p.x, inside); ey = mix(ey, p.y, inside); }
      const look = Math.min(c.h, mix(c.h, c.low, 0.85)) + 0.6 + Math.min(0, st.z) * 0.35, h = c.h + c.up * zoom; camera.position.set(ex + sin * sx, h + sy * 0.5, -(ey - cos * sx) - sy * 0.3); camera.lookAt(c.x + cos * c.ahead + sin * sx * 0.6, look, -(c.y + sin * c.ahead - cos * sx * 0.6) - sy * 0.3);
    }
    camera.rotation.z += q * 0.05 * Math.sin(t * 61); if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * k(3); camera.updateProjectionMatrix(); } camera.updateMatrixWorld(); AIR.uCam.value.copy(camera.matrixWorld);
  }

  // ---- what just happened -----------------------------------------------------------------------------------------
  shake(n) { this.trauma = Math.min(1, this.trauma + n); }
  bottom(i) { const p = V(); this.animals[i].marks.vent.getWorldPosition(p); return p; }
  #others(a, mood, seconds, odds = 1) { this.animals.forEach((o) => { if (o !== a && Math.random() < odds) o.feel(mood, seconds); }); }
  event(e, st) {
    const { fx, raft } = this, a = e.s >= 0 ? this.animals[e.s] : null, base = { x: st.vx, z: -st.vy }, seat = a ? st.p[e.s] : null, out = seat ? st.a + seat.a : 0, local = (x, y) => { const c = Math.cos(st.a), s = Math.sin(st.a); return [x * c + y * s, x * s - y * c]; }, mid = [st.x, -st.y], waves = (n, size, more = {}) => { for (let i = 0; i < n; i++) fx.ring(mid[0], mid[1], { size: size + i * 0.8, time: 0.75 + i * 0.14, wait: i * 0.07, ...more }); };
    switch (e.k) {
      case 'fart': { // the steady gas is drawn from the state; here only its first moment, and what comes all at once
        if (!a || e.shown) return; const big = e.p > 1.2, p = this.bottom(e.s); if (big || e.kind === 'slap') fx.gas(p.x, p.y, p.z, out, e.p, e.kind, base); a.fire(Math.min(1.7, e.p)); raft.knock(...local(-Math.cos(out), -Math.sin(out)), 0.25 + e.p * 0.8); if (big) { this.shake(0.5); this.#others(a, 'ouch', 0.8, 0.6); } this.cam.kick.kick(-Math.sin(out - this.cam.yaw + Math.PI / 2) * e.p * 1.2); this.cam.kickX.kick(-Math.cos(out - this.cam.yaw + Math.PI / 2) * e.p * 0.9); break; }
      case 'chorus': waves(Math.min(4, e.n), 2.6, { color: '#ffe27a' }); raft.u.uGlow.value = 0.9; raft.hop.kick(2 + e.n); this.cam.zoom.kick(0.25 * e.n); this.animals.forEach((o, i) => { if (st.p[i]?.c >= 0) { const p = this.bottom(i); fx.gas(p.x, p.y, p.z, st.a + st.p[i].a, 0.5 + 0.12 * e.n, '', base); o.feel('joy', 0.7); } }); this.shake(0.08 * e.n); break;
      case 'red': a?.feel('fear', 0.35); break;
      case 'burst': { const p = this.bottom(e.s); fx.burst(p.x, p.y + 0.1, p.z, out, base); a.fire(1.7); raft.knock(...local(-Math.cos(out), -Math.sin(out)), 1.7); this.shake(0.62); this.#others(a, 'fear', 1); break; }
      case 'cool': a?.feel('relief', 0.9); break;
      case 'blender': this.shake(0.35); this.#others(null, 'fear', 1.2); break;
      case 'bump': { const y = this.heightAt(e.x, e.y, st.s); fx.splash(e.x, -e.y, clamp(e.p * 0.28), { y }); fx.ring(e.x, -e.y, { size: 0.7 + e.p * 0.35, time: 0.6, y }); raft.knock(...local(st.x - e.x, st.y - e.y), clamp(e.p * 0.55, 0.3, 2.2)); if (['reed', 'dry', 'isle', 'rotor'].includes(e.w)) fx.leaves(e.x, -e.y, 5 + e.p * 4, 'leaf', y); else if (['wheel', 'boat', 'bridge', 'stake', 'doors'].includes(e.w) && e.p > 1.4) fx.leaves(e.x, -e.y, 3 + e.p * 2, 'wood', y); else if (e.p > 1.8) fx.dust(e.x, y + 0.7, -e.y, 3); this.shake(clamp(e.p * 0.11, 0.05, 0.5)); a?.hit(clamp(e.p * 0.5, 0.4, 1.5)); if (e.p > 1.6) this.animals.forEach((o) => o !== a && o.hit(0.4)); break; }
      case 'smash': { const y = this.heightAt(e.x, e.y, st.s); this.land.remove(e.r); fx.leaves(e.x, -e.y, 46, 'leaf', y); fx.leaves(e.x, -e.y, 14, 'wood', y); fx.dust(e.x, y + 0.8, -e.y, 7); fx.splash(e.x, -e.y, 1, { y }); this.shake(0.5); this.#others(null, 'proud', 1.2); break; }
      case 'ram': fx.leaves(e.x, -e.y, 20, 'wood'); fx.splash(e.x, -e.y, 0.9); this.shake(0.45); this.animals.forEach((o) => o.hit(0.7)); break;
      case 'lift': this.#others(null, 'joy', 0.8); break;
      case 'net': for (const d of [-1.4, 0, 1.4]) fx.splash(e.x + d, -e.y + d * 0.3, 0.8); raft.hop.kick(6); this.shake(0.4); this.animals.forEach((o) => o.hit(0.8)); break;
      case 'crash': if (e.hit) { this.shake(0.85); raft.hop.kick(9); raft.bob.kick(-5); this.animals.forEach((o) => o.hit(1.3)); } else this.shake(0.45 / (1 + (e.r ?? 0) / 5)); break;
      case 'crush': this.shake(0.95); raft.hop.kick(-12); fx.dust(e.x, this.H + 0.8, -e.y, 9); fx.splash(e.x, -e.y, 1.4); this.animals.forEach((o) => o.hit(1.6)); break;
      case 'squash': this.shake(0.5); fx.splash(e.x, -e.y, 0.8); this.animals.forEach((o) => o.hit(0.9)); break;
      case 'spill': fx.spill(st.x, this.H + 0.95, -st.y, e.n, base); raft.sx.kick(rnd(-3, 3)); raft.sz.kick(rnd(-3, 3)); break;
      case 'hole': { const q = st.a + e.a, x = st.x + Math.cos(q) * 1.95, z = -st.y - Math.sin(q) * 1.95; for (let i = 0; i < 16; i++) { const v = rnd(1, 7); fx.puffs.add({ x, y: this.H + 0.4, z, vx: base.x + Math.cos(q + rnd(-0.4, 0.4)) * v, vz: base.z - Math.sin(q + rnd(-0.4, 0.4)) * v, vy: rnd(0, 2.4), size: rnd(0.1, 0.18), grow: 1.8, left: rnd(0.35, 0.8), thick: 0.6, color: new THREE.Color('#e9f2ee') }); } this.#others(null, 'fear', 1.2); this.shake(0.28); break; }
      case 'pump': a?.fire(0.5); raft.hop.kick(3.2); raft.u.uGlow.value = 1; break;
      case 'mended': raft.hop.kick(6); raft.u.uGlow.value = 1; this.#others(null, 'joy', 1.2); break;
      case 'sinking': this.#others(null, 'fear', 2); break;
      case 'fall': { const p = this.bottom(e.s); fx.splash(p.x, p.z, 1.5); fx.ring(p.x, p.z, { size: 2.4 }); a.feel('fear', 2); this.shake(0.3); this.#others(a, 'joy', 1.4); break; }
      case 'back': a.squash.kick(12); fx.splash(st.x + Math.cos(out) * 2, -st.y - Math.sin(out) * 2, 0.8); a.feel('ouch', 0.6); break;
      case 'drop': this.cam.zoom.kick(0.35); this.#others(null, 'fear', 0.9); break;
      case 'leap': waves(5, 2.8); this.animals.forEach((o, i) => { const p = this.bottom(i); fx.gas(p.x, p.y, p.z, st.a + (st.p[i]?.a ?? 0), 1.7, 'radish', base); o.fire(1.6); }); this.cam.zoom.kick(0.8); this.shake(0.7); break;
      case 'land': for (const [x, z] of [[0, -1.8], [-1.9, 0], [1.9, 0], [0, 1.8]]) fx.splash(st.x + x, -st.y + z, 1.5 * e.p); waves(3, 3.2, { time: 0.95 }); if (e.p > 0.5) fx.mist(st.x, this.H + 0.3, -st.y, 5, 1.8); raft.hop.kick(9 * e.p); raft.bob.kick(-4 * e.p); this.shake(0.5 * e.p); this.animals.forEach((o) => o.hit(e.p)); break;
      case 'boing': raft.hop.kick(10); this.shake(0.4); this.animals.forEach((o) => o.hit(1)); break;
      case 'bean': { const b = this.beanList[e.i]; if (b && !b.got) { b.got = 1; b.t = 0; fx.ring(b.x, -b.y, { size: 0.9, time: 0.5, color: '#ffc233', y: b.h }); } break; }
      case 'food': { const f = this.foods[e.i - 1000]; if (f) { f.on = false; fx.ring(f.x, -f.y, { size: 2.9, time: 0.7, color: INK[e.w], wide: 0.16, y: f.h }); fx.splash(f.x, -f.y, 0.5, { y: f.h }); } (a ? [a] : this.animals).forEach((o) => { o.feel('joy', 1); o.puff.kick(3); }); break; }
      case 'again': { const f = this.foods[e.i - 1000]; if (f) f.on = true; break; }
      case 'kick': { a.squash.kick(-26); a.wag.kick(20); const p = this.bottom(e.s); fx.splash(p.x, p.z, 1); fx.ring(p.x, p.z, { size: 1.8, time: 0.4, wide: 0.2 }); this.shake(0.3); break; }
      case 'shake': a.group.getWorldPosition(this.tmp2); for (let i = 0; i < 4; i++) fx.splash(this.tmp2.x, this.tmp2.z, 0.9); a.jig.kick(30); break;
      case 'throw': fx.throwShoe(a.at.x, a.at.z, e.a, e.v, a.at.y + 0.6); a.nod.kick(8); break;
      case 'slap': fx.endShoe(e.x, -e.y); fx.ring(e.x, -e.y, { size: 1.1, time: 0.35, wide: 0.3, color: '#ffc233' }); if (e.d !== undefined) fx.leaves(e.x, -e.y, 12, 'feather'); this.shake(0.15); break;
      case 'plop': fx.endShoe(e.x, -e.y); fx.splash(e.x, -e.y, 0.4); break;
      case 'duck': if (e.w === 'hit') { const d = this.ducks.get(e.d); if (d) { fx.leaves(d.a.group.position.x, d.a.group.position.z, 9, 'feather', d.a.group.position.y); d.a.hit(1); } } break;
      case 'fish': { this.#noFish(); const o = new THREE.Mesh((this.fishGeo ??= fishShape()), this.goods), dx = (e.x > st.x ? -1 : 1) * 1.7, h = this.heightAt(e.x, e.y, st.s); o.castShadow = true; o.scale.setScalar(1.35); this.scene.add(o); this.fish = { o, x: e.x - dx / 2, dx, z: -e.y, h, t: 0 }; fx.splash(e.x - dx / 2, -e.y, 0.8, { y: h }); fx.ring(e.x - dx / 2, -e.y, { size: 1.5, y: h }); break; }
      case 'hop': a.feel('joy', 1.8); break; case 'scratch': a.jig.kick(20); this.shake(0.15); break;
      case 'stop': this.animals[e.o]?.hit(0.7); break; case 'ready': raft.u.uGlow.value = 0.6; raft.hop.kick(2.4); break;
      case 'act': if (a.name === 'jackal') this.showPath(true); a.feel('proud', 1.4); a.puff.kick(4); break;
      case 'actend': a.group.scale.setScalar(1); if (a.name === 'jackal') this.showPath(false); break;
      case 'save': { const s = this.at.s; for (const d of [-1, 1]) { const p = this.river.put(s + 1, d * (this.river.half(s) - 0.4), this.P); for (const k of ['leaf', 'spark', 'feather', 'red', 'milk']) fx.confetti(p.x, this.H + 2.6, -p.y, 9, k); } } waves(3, 3, { color: '#ffe27a' }); raft.u.uGlow.value = 0.8; this.#others(null, 'joy', 1.8); break;
      case 'hiss': this.moving.event(e); this.shake(0.18); this.#others(null, 'fear', 0.9); break;
      case 'hunt': this.shake(0.7); this.#others(null, 'fear', 2); break; case 'stuck': this.shake(0.4); this.#others(null, 'joy', 1.8); break; case 'close': this.#others(null, 'relief', 1.1); break;
      case 'wool': fx.leaves(e.x, -e.y, 26, 'feather'); raft.hop.kick(8); this.shake(0.4); a?.feel('ouch', 1.2); a?.squash.kick(-20); break;
      case 'wreck': if (['pop', 'boom', 'caught'].includes(e.w)) { this.moving.event(e); this.#burst(e, st); this.#others(null, 'fear', 2.4); break; } if (e.w === 'sunk') { waves(4, 2.4, { time: 1.2 }); fx.mist(st.x, this.H + 0.4, -st.y, 8, 1.6); } this.#others(null, 'fear', 1.6); this.shake(0.4); break;
      case 'return': this.#whole(); this.snap = true; this.sink = 0; this.last = null; fx.clear(); for (const f of this.foods) f.on = true; this.#others(null, 'relief', 1.2); break;
      case 'finish': this.animals.forEach((o) => o.feel('joy', 9)); break;
      case 'lose': this.animals.forEach((o) => o.feel('ouch', 9)); this.shake(0.5); break;
    }
  }
}
