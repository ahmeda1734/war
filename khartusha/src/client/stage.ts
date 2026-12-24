// The place itself: picture, light, camera and time. Knows nothing about the game.
import * as THREE from 'three';
import { dice, flat, grime, lathe, matte, mesh, paint, texturesReady, tube } from './kit.ts';
import { oldBrass } from './props.ts';
import { ROOM, buildRoom, type Room } from './room.ts';
import { LINES, MOODS, makeComposer, type Grade, type Mood } from './post.ts';
import { TR, TY, buildTable, oval, rim } from './table.ts';
import { fuse } from './fuse.ts';
import { Run } from './glide.ts';

export type V3 = [number, number, number]; export type Level = 1 | 2 | 3;
export interface Shot { p: V3; t: V3; f: number; roll?: number }
export const ease = { io: (k: number) => k * k * (3 - 2 * k), out: (k: number) => 1 - (1 - k) ** 3, in: (k: number) => k * k * k, line: (k: number) => k, back: (k: number) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2 };
interface Tween { t: number; d: number; f: (k: number) => void; e: (k: number) => number; done: () => void }
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export class Stage {
  readonly renderer: THREE.WebGLRenderer; readonly scene = new THREE.Scene(); readonly camera = new THREE.PerspectiveCamera(46, 1, 0.02, 30); grade!: Grade; room!: Room; readonly lamp = new THREE.Group(); readonly table = buildTable();
  readonly ticks = new Set<(t: number, dt: number) => void>(); /** what leads things, before anybody's hands follow them */ readonly before = new Set<(t: number, dt: number) => void>();
  time = 0; /** how fast things happen; above 1 only to catch up */ rate = 1;
  /** the light somebody takes away before a shot: 1 is all of it */ gloom = 1; private gloomNow = 1;
  /** a blow: 1 is the hardest, gone in a second */ trauma = 0; /** fear: 0 to 1, stays as long as somebody means it */ tremble = 0; private fear = 0; /** one beat of a heart, 1 falling to 0 */ pulse = 0; shakeScale = 1; swing = 1; /** how many of the lives on the table still burn: 0 to 1 */ candle = 0; private hum = 1; private drag = 1;
  private readonly tweens = new Set<Tween>(); private composer!: ReturnType<typeof makeComposer>['composer']; private ao!: ReturnType<typeof makeComposer>['ao'];
  private key!: THREE.SpotLight; private under!: THREE.PointLight; private spill!: THREE.PointLight; private bulb!: THREE.MeshBasicMaterial; private beam!: THREE.ShaderMaterial; private hemi!: THREE.HemisphereLight; private fill!: THREE.PointLight; private near!: THREE.PointLight;
  private night = 0; private readonly eye = new Run([0, 1.6, 1.4, 0, 0.9, 0, 50, 0]); private move: Tween | null = null;
  constructor(readonly still = false) {
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: still }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; { /* things of one shader side by side: every change of it sends all the lamps once more */ const P = r.properties as unknown as { get(m: THREE.Material): { currentProgram?: { id: number } } }, p = (x: THREE.RenderItem) => P.get(x.material).currentProgram?.id ?? 0; r.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || p(a) - p(b) || a.material.id - b.material.id || a.z - b.z || a.id - b.id); } r.toneMapping = THREE.NoToneMapping; r.domElement.style.imageRendering = 'pixelated'; r.domElement.id = 'view';
    this.scene.background = new THREE.Color(0x020303); this.scene.fog = new THREE.FogExp2(0x0c0f10, 0.045);
  }
  async build() {
    const { scene, lamp } = this; const M = MOODS.ink!; scene.add(this.table, lamp); const LY = 1.93, drop = ROOM.h - LY; lamp.position.set(0, ROOM.h, -0.12);
    const enamel = new THREE.MeshStandardMaterial({ map: paint(512, 256, (c, w, h) => { c.fillStyle = '#2e1a14'; c.fillRect(0, 0, w, h); grime(c, w, h, 60, 2, '60,26,8', 0.8, 0.07); }), roughness: 0.4, metalness: 0.2, side: THREE.DoubleSide }); const inside = flat(0xcabf9f, 0.5, 0, { emissive: 0xff9a40, emissiveIntensity: 0.42, side: THREE.DoubleSide }); const prof: [number, number][] = [[0.030, 0.150], [0.034, 0.110], [0.060, 0.095], [0.120, 0.060], [0.180, 0.012], [0.186, 0]];
    this.bulb = new THREE.MeshBasicMaterial(); const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.032, 24, 18), this.bulb); bulb.position.y = -drop + 0.030; bulb.scale.y = 1.25; lamp.add(mesh(lathe(prof.map(([r, y]) => [r + 0.002, y + 0.002]), 64), enamel, 0, -drop, 0, true), mesh(lathe(prof, 64), inside, 0, -drop, 0, false), bulb, mesh(tube([[0, 0, 0], [0.004, -drop * 0.5, 0.003], [0, -drop + 0.15, 0]], 0.0035, 30, 8), flat(0x0c0a09, 0.9)), mesh(lathe([[0, 0.185], [0.020, 0.180], [0.024, 0.150], [0.020, 0.142]], 24), oldBrass(), 0, -drop, 0));
    const key = this.key = new THREE.SpotLight(M.lampColor, M.lamp, 6, 1.12, 0.62, 1.7); key.position.set(0, -drop + 0.012, 0); key.target.position.set(0, -ROOM.h, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.camera.near = 0.05; key.shadow.camera.far = 5; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.006; key.shadow.radius = 3; lamp.add(key, key.target);
    this.under = new THREE.PointLight(0xffc898, 1, 2.6, 1.5); this.under.position.set(0, TY + 0.30, -0.34); scene.add(this.under); this.spill = new THREE.PointLight(M.lampColor, 1, 5, 1.6); this.spill.position.set(0, -drop - 0.12, 0); lamp.add(this.spill);
    this.beam = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(M.lampColor) }, k: { value: 0 } }, vertexShader: 'varying vec3 n,v;varying float h;void main(){vec4 p=modelViewMatrix*vec4(position,1.);v=-normalize(p.xyz);n=normalize(normalMatrix*normal);h=-position.y/1.35;gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform vec3 c;uniform float k;varying vec3 n,v;varying float h;void main(){float f=pow(abs(dot(normalize(n),normalize(v))),2.2);gl_FragColor=vec4(c*k*f*pow(1.-h,1.6),1.);}' }); const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 1.15, 1.35, 64, 1, true).translate(0, -0.675, 0), this.beam); beam.position.y = -drop; lamp.add(beam);
    const room = this.room = await buildRoom(); scene.add(room.root); this.hemi = new THREE.HemisphereLight(0x90989c, 0x64483a, 1); this.fill = new THREE.PointLight(0xffb888, 5.5, 8, 1.4); this.fill.position.set(0.4, 2.7, -2.3); this.near = new THREE.PointLight(0xffb080, 1, 2.0, 1.2); this.near.position.set(-0.30, 1.95, 1.42); scene.add(this.hemi, this.fill, this.near);
    room.moon.shadow.autoUpdate = false; room.moon.shadow.needsUpdate = true; this.smoke(); const dust = this.dust(); this.light();
    matte(scene); await texturesReady(); fuse(room.root, { keep: (o) => room.live.has(o), part: (m) => (m.z > 1.25 ? 'behind' : 'ahead'), order: 2 }); room.root.traverse((o) => { for (let q: THREE.Object3D | null = o; q; q = q.parent) if (room.live.has(q)) return; o.updateMatrix(); o.matrixAutoUpdate = false; }); { const hide = [dust, beam]; hide.forEach((o) => (o.visible = false)); const rt = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); const cc = new THREE.CubeCamera(0.1, 20, rt); cc.position.set(0, 1.35, -0.1); scene.add(cc); this.renderer.shadowMap.needsUpdate = true; cc.update(this.renderer, scene); const pm = new THREE.PMREMGenerator(this.renderer); scene.environment = pm.fromCubemap(rt.texture).texture; scene.environmentIntensity = 1.28; scene.remove(cc); rt.dispose(); pm.dispose(); hide.forEach((o) => (o.visible = true)); }
    const p = makeComposer(this.renderer, scene, this.camera, M); this.composer = p.composer; this.ao = p.ao; this.grade = p.grade; this.measure(); this.make(); new ResizeObserver(() => this.measure()).observe(this.renderer.domElement);
  }
  /** The table for this many people. */
  seat(n: number) { const [x, z] = oval(n); this.table.scale.set(x, 1, z); rim.a = TR * x; rim.b = TR * z; }
  onTable(x: number, z: number) { return Math.hypot(x / this.table.scale.x, z / this.table.scale.z) < TR; }
  /** Something new on the stage: takes its shine off first. */
  add<T extends THREE.Object3D>(o: T): T { matte(o); this.scene.add(o); return o; }
  /** Lines and colours are the same on every machine: that is the look of this game, and the owner does not want it spared for old phones. 3 everything; 2 the same picture for less work (the soft shadows in corners are worked out at half the width: nobody can tell); 1 without them, only for somebody who asks for it */
  quality(q: Level) { if (q === this.level) return; this.level = q; this.ao.enabled = q > 1; this.ao.configuration.halfRes = q < 3; const s = q > 1 ? 2048 : 1024; if (this.key.shadow.mapSize.x !== s) { this.key.shadow.mapSize.set(s, s); this.key.shadow.map?.dispose(); this.key.shadow.map = null; } }

  // ---- the window ---------------------------------------------------------------------------------
  /** The page as it is laid out now, in CSS pixels. */
  w = 1; h = 1; private due = 0; private readonly tall = matchMedia('(orientation: portrait) and (pointer: coarse)');
  /** A phone held upright. The page asks to turn it, and nothing of the picture behind that is seen. */
  get upright() { return this.tall.matches; }
  /** Told by the browser once the page has really been laid out; the size in its `resize` event may still be the old one on an iPhone. */
  private measure() { const v = this.renderer.domElement, w = v.clientWidth, h = v.clientHeight; if (!w || !h || (w === this.w && h === this.h)) return; this.w = w; this.h = h; this.due = performance.now() + 250; }
  /**
   * Asked before every picture. A phone that is being turned goes through three or four sizes, and each of them used to throw fifty megabytes away and
   * ask for fifty new ones: that is where it got stuck. Now the old picture stays up, cut to the window and never pulled out of shape, until the window
   * has kept its size for a moment. `now`: no waiting.
   */
  fit(now = false) { if ((!this.due && !now) || this.upright) return; this.measure(); /* what was told while it stood upright is not true any more */ if (!this.due || (!now && performance.now() < this.due)) return; this.due = 0; this.make(); }
  private make() {
    // upright, it is made for the way the phone will lie in a moment: then nothing has to be made again, and how fast this machine is gets measured with the real thing
    const [w, h] = this.upright ? [Math.max(screen.width, screen.height), Math.min(screen.width, screen.height)] : [this.w, this.h]; const a = Math.min(2.8, w / h), H = LINES.now, W = Math.floor(H * a), r = this.renderer, v = r.domElement; this.camera.aspect = a;
    if (v.width !== W || v.height !== H) { r.setSize(W, H, false); this.composer.setSize(W, H, false); } this.aim();
  }
  /** How the picture lies on the page: it covers it, and what is too much hangs over the edges (`object-fit`). */
  private spread() { const a = this.camera.aspect, w = Math.max(this.w, this.h * a), h = w / a; return { x: (this.w - w) / 2, y: (this.h - h) / 2, w, h }; }

  // ---- light: 0 the lamp is on, 1 the power is cut ------------------------------------------------
  power(on: boolean) { this.night = on ? 0 : 1; this.room.power(on); this.grade.mood(on ? MOODS.ink! : MOODS.night!); this.light(); }
  get isNight() { return this.night > 0.5; }
  /** Somebody plays with the switch: 1 is steady light. */
  set flicker(v: number) { this.hum = v; }
  private light() {
    const a: Mood = MOODS.ink!, b: Mood = MOODS.night!, k = this.night, g = this.gloomNow; const w = Math.max(0, 1 - 0.10 * Math.max(0, Math.sin(this.time * 13) * Math.sin(this.time * 2.3) * Math.sin(this.time * 0.7))) * this.hum; const lamp = mix(a.lamp, b.lamp, k), col = k > 0.5 ? b.lampColor : a.lampColor, ex = mix(a.exposure, b.exposure, k);
    this.renderer.toneMappingExposure = ex; this.key.color.set(col); this.spill.color.set(col); this.key.intensity = lamp * w * g; const low = 0.35 + 0.65 * g, fire = this.candle * mix(0.55, 1.5, k) * low * (0.88 + 0.12 * Math.sin(this.time * 11) * Math.sin(this.time * 6.1)); this.under.intensity = lamp * 0.12 * w * g * (1 - 0.35 * this.candle) + fire; this.spill.intensity = lamp * 0.05 * w * g; this.bulb.color.set(col).multiplyScalar(lamp * 0.42 * w * (0.4 + 0.6 * g)); (this.beam.uniforms.c!.value as THREE.Color).set(col); this.beam.uniforms.k!.value = 0.0042 * lamp * w * g; this.hemi.intensity = 1.6 * ex * low * low; this.fill.intensity = 5.5 * low * low; /* what you hold up in front of you would be only a black shape against the lamp */ this.near.intensity = 4.5 * low * mix(1, 0.6, k) * w;
    const { hearth, moon } = this.room; hearth.intensity = 5.5 * mix(a.hearth, b.hearth, k) * (0.9 + 0.1 * Math.sin(this.time * 7) * Math.sin(this.time * 3.7)) * low; moon.intensity = 70 * mix(a.moon, b.moon, k) * low; moon.color.set(k > 0.5 ? b.moonColor : a.moonColor);
  }

  // ---- time ---------------------------------------------------------------------------------------
  tween(sec: number, f: (k: number) => void, e: (k: number) => number = ease.io): Promise<void> { return new Promise((done) => { f(e(0)); this.tweens.add({ t: 0, d: Math.max(0.0001, sec), f, e, done }); }); }
  wait(sec: number) { return this.tween(sec, () => {}); }
  update(real: number) {
    this.drag = Math.min(1, this.drag + real * (this.drag < 0.6 ? 1.1 : 3)); const dt = real * this.rate * this.drag; this.time += dt; const t = this.time;
    for (const w of [...this.tweens]) { w.t += dt; const k = Math.min(1, w.t / w.d); w.f(w.e(k)); if (k >= 1) { this.tweens.delete(w); w.done(); } }
    this.grade.tick(dt); this.gloomNow += (this.gloom - this.gloomNow) * (1 - Math.exp(-dt * 5)); this.swing += (1 - this.swing) * (1 - Math.exp(-dt * 0.5)); this.lamp.rotation.z = Math.sin(t * 0.9) * 0.022 + Math.sin(t * 2.6) * 0.10 * (this.swing - 1); this.lamp.rotation.x = Math.cos(t * 0.7) * 0.014 + Math.cos(t * 2.3) * 0.05 * (this.swing - 1);
    this.room.fan.rotation.y = 0.4 + t * 0.12; this.room.tick(t); this.light(); for (const f of this.before) f(t, dt); for (const f of this.ticks) f(t, dt); this.eye.step(dt); this.trauma = Math.max(0, this.trauma - real * 1.1); this.fear += (this.tremble - this.fear) * (1 - Math.exp(-real * (this.tremble < this.fear ? 30 : 3))); this.pulse *= Math.exp(-real * 6); this.aim();
  }
  /** Shadows are drawn once for a picture, however many times the composer goes over the scene. */
  render(dt: number) { if (!this.thrift || (this.odd = !this.odd)) this.renderer.shadowMap.needsUpdate = true; this.composer.render(dt); }
  /** On a slow machine shadows move with every second picture. */
  thrift = false; private odd = false; private level: Level | -1 = -1;
  /** How long one picture takes on this machine, in milliseconds: drawn, and waited for until it is really there. */
  took(n = 3) { const g = this.renderer.getContext(), px = new Uint8Array(4), there = () => { this.renderer.setRenderTarget(null); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); }; this.render(0.016); there(); const t = performance.now(); for (let i = 0; i < n; i++) { this.update(0.016); this.render(0.016); } there(); return (performance.now() - t) / n; }
  /** A phone in the hand feels it too. */
  buzz(ms: number) { if (this.shakeScale > 0) navigator.vibrate?.(ms); }
  /** Time thickens: `k` is how fast it still runs; it comes back by itself. */
  thick(k: number) { this.drag = k; }
  /** Draws everything once, also what is hidden or behind you, while the loading screen is still up. A shader made later freezes the picture, usually at the first shot. */
  async warm() {
    const r = this.renderer, was = new Map<THREE.Object3D, [boolean, boolean]>(); const all = () => this.scene.traverse((o) => { if (!(o as THREE.Light).isLight) { was.set(o, [o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; } }); const back = () => { for (const [o, [v, c]] of was) { o.visible = v; o.frustumCulled = c; } was.clear(); };
    r.setRenderTarget(this.composer.inputBuffer); const made = r.compileAsync(this.scene, this.camera); r.setRenderTarget(null); await made; // for the picture the composer draws into, not for the screen
    all(); try { this.render(0.016); } finally { back(); }
  }

  // ---- camera -------------------------------------------------------------------------------------
  /** Glides to a place; the promise ends when it is there. A later call takes over from wherever it is. */
  go(s: Shot, sec = 0.9, e = ease.io): Promise<void> {
    if (this.move) { this.tweens.delete(this.move); this.move.done(); this.move = null; } const eye = this.eye, a = [...eye.now], b = [...s.p, ...s.t, s.f, s.roll ?? 0]; if (e === ease.io && sec > 0) { eye.go(b, sec); e = ease.line; } else eye.free(); const led = e === ease.line && sec > 0 && eye.busy;
    return new Promise((done) => { const f = (k: number) => { if (!led) eye.now = a.map((x, i) => mix(x, b[i]!, k)); }; if (sec <= 0) { eye.jump(b); done(); return; } const w: Tween = { t: 0, d: sec, f, e, done: () => { if (this.move === w) this.move = null; done(); } }; this.move = w; this.tweens.add(w); });
  }
  get at(): Shot { const n = this.eye.now; return { p: n.slice(0, 3) as V3, t: n.slice(3, 6) as V3, f: n[6]!, roll: n[7]! }; }
  private aim() {
    const c = this.camera, t = this.time, v = this.at, q = this.trauma ** 2 * this.shakeScale; c.position.set(...v.p); c.position.x += Math.sin(t * 0.5) * 0.006; c.position.y += Math.sin(t * 0.8) * 0.004;
    // a tremble is many small pushes, never the same twice; the heart pulls the picture closer at every beat
    const y = this.fear * this.shakeScale, n = (a: number, b: number) => Math.sin(t * a + b) * 0.55 + Math.sin(t * a * 1.618 + b * 2.3) * 0.3 + Math.sin(t * a * 2.41 + b * 4.1) * 0.15; const w = y * (0.75 + 0.25 * Math.sin(t * 1.9)) + this.pulse * y * 0.8; c.position.x += n(47, 1) * 0.0055 * w; c.position.y += n(53, 2) * 0.0065 * w;
    c.fov = this.lens(v.f) - this.pulse * y * 1.5; c.updateProjectionMatrix();
    c.lookAt(v.t[0], v.t[1], v.t[2]); c.rotateZ(0.012 + Math.sin(t * 0.21) * 0.010 + (v.roll ?? 0) + q * 0.09 * Math.sin(t * 61) + n(41, 5) * 0.0085 * w); c.rotateX(q * 0.07 * Math.sin(t * 73 + 1) + n(59, 3) * 0.0060 * w); c.rotateY(q * 0.07 * Math.sin(t * 67 + 2) + n(43, 4) * 0.0055 * w); c.updateMatrixWorld();
  }
  /** A wide phone sees more to the sides, a square screen must not lose them. */
  private lens(f: number) { const wide = this.camera.aspect; return wide < 1.7 ? (2 * Math.atan(Math.tan((f * Math.PI) / 360) * (1.7 / wide)) * 180) / Math.PI : f; }
  private readonly later = new THREE.PerspectiveCamera(46, 1, 0.02, 30);
  /** Where a point of the world is on the page, in CSS pixels; with a place for the camera: where it will be when the camera has come to rest there. */
  screen(p: THREE.Vector3, rest?: Shot): { x: number; y: number; behind: boolean } {
    let c = this.camera; if (rest) { c = this.later; c.aspect = this.camera.aspect; c.fov = this.lens(rest.f); c.updateProjectionMatrix(); c.position.set(...rest.p); c.lookAt(...rest.t); c.rotateZ(0.012 + (rest.roll ?? 0)); c.updateMatrixWorld(); } const v = p.clone().project(c), o = this.spread(); return { x: o.x + (v.x + 1) / 2 * o.w, y: o.y + (1 - v.y) / 2 * o.h, behind: v.z > 1 };
  }

  // ---- air ----------------------------------------------------------------------------------------
  readonly puffMap = paint(256, 256, (c, w) => { c.clearRect(0, 0, w, w); const r = dice(8); for (let i = 0; i < 60; i++) { const a = r() * 6.28, d = r() * w * 0.30, x = w / 2 + Math.cos(a) * d, y = w / 2 + Math.sin(a) * d, s = w * (0.05 + r() * 0.14); const g = c.createRadialGradient(x, y, 0, x, y, s); g.addColorStop(0, 'rgba(255,255,255,.11)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, w); } });
  private rr = dice(4);
  /** Steam or smoke that never stops; answers how to stop it. */
  breath(from: THREE.Vector3, count: number, size: number, a: number, life: number, color: number): () => void {
    const list = Array.from({ length: count }, (_, i) => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.puffMap, transparent: true, depthWrite: false, color, opacity: 0, rotation: this.rr() * 6 })); o.renderOrder = 5; this.scene.add(o); return { o, at: (i / count) * life, dx: (this.rr() - 0.5) * 0.22, dz: (this.rr() - 0.5) * 0.12 }; });
    const f = (t: number) => { for (const p of list) { const k = ((t + p.at) % life) / life; p.o.position.set(from.x + p.dx * k + Math.sin(k * 5 + p.at) * 0.03 * k, from.y + k * 0.55 * Math.min(1, size * 1.5), from.z + p.dz * k + 0.02); p.o.scale.setScalar(size * (0.12 + k * 0.9)); p.o.material.opacity = a * Math.min(1, k * 7) * (1 - k) ** 1.3 * 2; } }; this.ticks.add(f);
    return () => { this.ticks.delete(f); for (const p of list) { this.scene.remove(p.o); p.o.material.dispose(); } };
  }
  private smoke() { for (const s of this.room.steam) this.breath(s, 5, 0.5, 0.12, 6, 0x9a8f80); for (let i = 0; i < 7; i++) this.breath(new THREE.Vector3((this.rr() - 0.5) * 3.4, 1.15 + this.rr() * 0.5, -1.9 - this.rr() * 1.4), 1, 2.2, 0.075, 22, 0x6f7470); }
  private dust() { const N = 420, p = new Float32Array(N * 3), r = this.rr; for (let i = 0; i < N; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 1.2; p.set([Math.cos(a) * d, 0.8 + r() * 1.2, Math.sin(a) * d - 0.1], i * 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const o = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffdab4, size: 0.0042, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending, map: this.puffMap })); this.scene.add(o); this.ticks.add((t) => { o.rotation.y = t * 0.02; }); return o; }
}
