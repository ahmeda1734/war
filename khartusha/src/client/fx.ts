// Fire, sparks, smoke, blood in the air. Fire is drawn on fourteen pictures a second, like somebody flipping pages.
import * as THREE from 'three';
import { Flying, Stains, VEIL, sheet } from './blood.ts';
import { dice } from './kit.ts';
import type { Stage } from './stage.ts';
import { TY } from './table.ts';

const FIRE = /* glsl */`
  uniform float k, seed, jet; varying vec2 vUv;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p){ return n(p) * .55 + n(p * 2.1 + 7.) * .3 + n(p * 4.3 + 3.) * .15; }
  void main(){
    vec2 p = vUv * 2. - 1.; float a = fbm(p * 2.6 + seed + vec2(jet * -k * 3., -k * 1.6)), b = fbm(p * 6.5 + seed * 3.1 - k * 2.); float d;
    if (jet > .5) { float x = vUv.x, w = .10 + .85 * pow(x, .7) * (1. - x * .55); d = max(abs(p.y) / w, x / mix(.35, .95, pow(k, .35))); } else d = length(p) / mix(.20, .90, pow(k, .42));
    float body = 1. - d + (a - .5) * 1.15 + (b - .5) * .55; float v = body - smoothstep(.22, 1., k) * 1.25 * (.55 + b); if (v < 0.) discard;
    float heat = v * 1.5 + (1. - k) * 1.25 - .42 + (b - .5) * .5; vec3 c = heat > 1.15 ? vec3(3.2, 2.7, 1.8) : heat > .78 ? vec3(2.4, 1.05, .22) : heat > .42 ? vec3(1.5, .26, .04) : heat > .16 ? vec3(.42, .045, .02) : vec3(.045, .026, .022);
    gl_FragColor = vec4(c, 1.);
  }`;
export class Fx {
  private r = dice(97); private stage: Stage; private flash = new THREE.PointLight(0xffb060, 0, 7, 1.3);
  private readonly stains = new Stains(); private readonly wet: Flying;
  constructor(stage: Stage) {
    this.stage = stage; stage.scene.add(this.flash); const y = TY + 0.0024; this.wet = new Flying((b) => this.stains.land(b.p, b.v, b.s, y, this.r), (x, z) => stage.onTable(x, z), TY + 0.004); stage.scene.add(this.stains.o, this.wet.o); stage.ticks.add((t, dt) => { this.stains.tick(t); this.wet.tick(dt); });
    // a shader is thrown away with the last thing that wears it, and made again for the next shot, which stops the picture: one of each always stays, unseen
    const one = new THREE.InstancedMesh(this.bit, new THREE.MeshBasicMaterial(), 1); one.setColorAt(0, new THREE.Color(0)); for (const o of [new THREE.Mesh(this.card, this.flame(false, 0)), new THREE.Mesh(this.card, sheet()), one, new THREE.Sprite(new THREE.SpriteMaterial({ map: stage.puffMap, transparent: true, depthWrite: false }))]) { o.name = 'pilot'; o.visible = false; o.frustumCulled = false; o.scale.setScalar(0.001); stage.scene.add(o); }
  }
  private flame(jet: boolean, seed: number) { return new THREE.ShaderMaterial({ uniforms: { k: { value: 0 }, seed: { value: seed }, jet: { value: jet ? 1 : 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: FIRE, side: THREE.DoubleSide, ...VEIL }); }
  private fire(size: number, sec: number, jet: boolean, seed: number): THREE.Mesh {
    const m = this.flame(jet, seed);
    const g = new THREE.PlaneGeometry(size, jet ? size * 0.62 : size); if (jet) g.translate(size / 2, 0, 0); const o = new THREE.Mesh(g, m); o.renderOrder = 8; this.stage.scene.add(o);
    let t = 0; const f = (_: number, dt: number) => { t += dt; m.uniforms.k!.value = Math.min(1, Math.floor((t / sec) * sec * 14 + 0.6) / (sec * 14)); if (!jet) o.quaternion.copy(this.stage.camera.quaternion); if (t > sec) { this.stage.ticks.delete(f); this.stage.scene.remove(o); g.dispose(); m.dispose(); } }; this.stage.ticks.add(f); return o;
  }
  /** Out of the barrel at `at`, along `dir`. `big`: the sawn-off one. */
  blast(at: THREE.Vector3, dir: THREE.Vector3, big: boolean) {
    const s = big ? 1.65 : 1; const seed = this.r() * 50; const ball = this.fire(0.62 * s, 0.55 * (big ? 1.3 : 1), false, seed); ball.position.copy(at).addScaledVector(dir, 0.10 * s); this.fire(0.34 * s, 0.4, false, seed + 9).position.copy(at).addScaledVector(dir, 0.34 * s);
    // seen from the front, a tongue of fire is only a line across the eye
    const facing = this.stage.camera.position.clone().sub(at).normalize().dot(dir) > 0.75;
    for (let i = 0; i < (facing ? 0 : 2); i++) { const j = this.fire(0.85 * s, 0.42, true, seed + 20 + i * 7); j.position.copy(at); j.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), (i * Math.PI) / 2 + 0.4)); }
    this.flash.position.copy(at).addScaledVector(dir, 0.1); this.flash.position.y += 0.08; void this.stage.tween(0.30, (k) => { this.flash.intensity = (big ? 34 : 20) * (1 - k); }, (k) => k ** 0.6);
    this.burst(at, { n: big ? 46 : 26, colors: [0xffd08a, 0xff7a24, 0xd83a10], speed: 3.4 * s, dir, spread: 0.55, size: 0.006, life: 0.7, glow: 3 }); this.cloud(at.clone().addScaledVector(dir, 0.25), 9 * s, 0.75 * s, 0.5, 2.6, dir, 0x8a7a6a);
  }
  /** Smoke that is pushed out once and hangs. */
  cloud(at: THREE.Vector3, n: number, size: number, a: number, life: number, dir = new THREE.Vector3(0, 1, 0), color = 0x9a8f80) {
    for (let i = 0; i < n; i++) { const m = new THREE.SpriteMaterial({ map: this.stage.puffMap, transparent: true, depthWrite: false, color, rotation: this.r() * 6 }); const o = new THREE.Sprite(m); o.renderOrder = 6; this.stage.scene.add(o); const v = new THREE.Vector3(this.r() - 0.5, this.r() - 0.4, this.r() - 0.5).multiplyScalar(0.7).addScaledVector(dir, 0.5 * this.r()); const l = life * (0.6 + this.r() * 0.5); void this.stage.tween(l, (k) => { const e = 1 - (1 - k) ** 3; o.position.copy(at).addScaledVector(v, e * 0.8); o.position.y += k * 0.16; o.scale.setScalar(size * (0.25 + e * 0.8)); m.opacity = a * (1 - k) ** 1.6 * Math.min(1, k * 12); }, (k) => k).then(() => { this.stage.scene.remove(o); m.dispose(); }); }
  }
  private readonly bit = new THREE.BoxGeometry(1, 1, 1); private readonly chip = new THREE.TetrahedronGeometry(1);
  /** A handful of anything thrown from a point. With `stay` it lies on the table where it falls. */
  burst(at: THREE.Vector3, o: { n: number; colors: number[]; speed: number; size: number; life: number; dir?: THREE.Vector3; spread?: number; glow?: number; stay?: boolean; chips?: boolean }) {
    const m = new THREE.MeshBasicMaterial(); const im = new THREE.InstancedMesh(o.chips ? this.chip : this.bit, m, o.n); im.frustumCulled = false; im.renderOrder = 7; const c = new THREE.Color(); const r = this.r; const dir = o.dir ?? new THREE.Vector3(0, 1, 0), q = o.spread ?? 1;
    const p = Array.from({ length: o.n }, (_, i) => { im.setColorAt(i, c.setHex(o.colors[Math.floor(r() * o.colors.length)]!).multiplyScalar(o.glow ?? 1)); const v = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(2 * q).add(dir).normalize().multiplyScalar(o.speed * (0.25 + r())); return { p: at.clone(), v, w: r() * 9, s: o.size * (0.4 + r() * 1.3), down: false }; });
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), A = new THREE.Vector3(1, 0.4, 0.2).normalize(), X = new THREE.Vector3(1, 0, 0); let t = 0;
    const f = (_: number, dt: number) => { t += dt; const end = Math.min(1, Math.max(0, (t - o.life * 0.7) / (o.life * 0.3)));
      p.forEach((b, i) => { if (!b.down) { b.v.y -= 6.5 * dt; b.p.addScaledVector(b.v, dt); const on = this.stage.onTable(b.p.x, b.p.z); if (b.p.y < TY + 0.004 && b.v.y < 0 && (on || b.p.y < 0.01)) { b.p.y = on ? TY + 0.003 : 0.01; if (o.stay) b.down = true; else { b.v.y *= -0.3; b.v.x *= 0.5; b.v.z *= 0.5; } } }
        if (b.down) { S.set(b.s * 1.7, b.s * 0.18, b.s * 1.2); Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), b.w); } else if (o.chips) { S.setScalar(b.s); Q.setFromAxisAngle(A, b.w + t * 11); } else { const l = b.v.length(); S.set(b.s * (1 + l * 0.7), b.s * 0.6, b.s * 0.6); Q.setFromUnitVectors(X, l > 0.01 ? b.v.clone().normalize() : X); } S.multiplyScalar(1 - end); im.setMatrixAt(i, M.compose(b.p, Q, S)); }); im.instanceMatrix.needsUpdate = true;
      if (t > o.life) { this.stage.ticks.delete(f); this.stage.scene.remove(im); im.dispose(); m.dispose(); } }; f(0, 0); this.stage.ticks.add(f); this.stage.scene.add(im);
  }
  sparks(at: THREE.Vector3, dir?: THREE.Vector3, n = 14) { this.burst(at, { n, colors: [0xffd08a, 0xff8a30, 0xf0501a], speed: 1.6, size: 0.0042, life: 0.5, glow: 2.6, ...(dir ? { dir, spread: 0.7 } : {}) }); }
  /** Out of somebody at `at`, who was hit along `dir`: threads that break, mist, and what falls stays where it fell. */
  bleed(at: THREE.Vector3, dir: THREE.Vector3, big: boolean) {
    const r = this.r, s = big ? 1.4 : 1, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), up = Math.max(0, dir.y); const from = at.clone().addScaledVector(dir, -0.12); this.sheet(from, 1.25 * s, 0.70, dir, true); for (let i = 0; i < (big ? 4 : 3); i++) this.sheet(from.clone().add(V((r() - 0.5) * 0.07, (r() - 0.4) * 0.07 + up * 0.10, 0)).addScaledVector(dir, -0.03 * i), (1.20 + r() * 0.35 - i * 0.20) * s, 0.46 + r() * 0.20 + (big ? 0.10 : 0), dir, false);
    // some of it comes back at whoever fired, over the table between them; the rest goes where the lead went
    const back = V(-dir.x, 0, -dir.z); if (back.lengthSq() < 0.05) back.set(-at.x, 0, -at.z); back.normalize(); const side = V(-back.z, 0, back.x);
    for (let i = 0; i < (big ? 9 : 6); i++) { const a = (r() - 0.5) * 1.5, v = back.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a)).multiplyScalar(0.7 + r() * 1.7 * s).setY(0.5 + r() * 1.5 + up * 1.6), q = 0.0021 + r() * 0.0024; for (let k = 0; k < 13; k++) this.wet.throw(at, v.clone().multiplyScalar(0.58 + k * 0.042).add(V((r() - 0.5) * 0.10, (r() - 0.5) * 0.10, (r() - 0.5) * 0.10)), q * (0.5 + r() * 1.1)); }
    for (let i = 0; i < (big ? 90 : 60); i++) this.wet.throw(at, dir.clone().multiplyScalar(1.2 + r() * 3.4).add(V((r() - 0.5) * 3.0, (r() - 0.2) * 2.5, (r() - 0.5) * 3.0)), 0.0014 + r() ** 3 * 0.0046);
    for (let i = 0; i < (big ? 26 : 16); i++) this.wet.throw(at.clone().addScaledVector(back, 0.05), back.clone().multiplyScalar(0.25 + r() * 1.0).add(V((r() - 0.5) * 0.7, r() * 0.7, (r() - 0.5) * 0.7)), 0.0024 + r() * 0.0036);
    this.cloud(at.clone().addScaledVector(dir, -0.08), big ? 11 : 7, 0.42 * s, 0.55, 0.95, dir, 0x4c0d08);
    // and one long splash on the wood in front of him, once it has had the time to fall
    const p = at.clone().addScaledVector(back, 0.40); void this.stage.wait(0.26).then(() => { for (let i = 0; i < (big ? 3 : 2); i++) { const q = p.clone().addScaledVector(back, i * 0.17 + r() * 0.08).addScaledVector(side, (r() - 0.5) * 0.34); if (this.stage.onTable(q.x * 1.12, q.z * 1.12)) this.stains.splash(q.x, TY + 0.002, q.z, (0.13 + r() * 0.07) * s, Math.atan2(-back.z, back.x) + (r() - 0.5) * 0.6, i === 1); } const c = p.clone().addScaledVector(back, 0.05); if (this.stage.onTable(c.x * 1.15, c.z * 1.15)) for (let i = 0; i < (big ? 3 : 2); i++) this.stains.pool(c.x + (r() - 0.5) * 0.10, TY + 0.0016 + i * 0.0001, c.z + (r() - 0.5) * 0.08, (0.055 + r() * 0.045) * s, r() * 6, 1.1 + r() * 1.6); });
  }
  private sheet(at: THREE.Vector3, size: number, sec: number, dir: THREE.Vector3, mist: boolean) {
    const m = sheet(), u = m.uniforms, cam = this.stage.camera; u.seed!.value = this.r() * 60; u.mist!.value = mist ? 1 : 0; (u.blown!.value as THREE.Vector2).set(dir.dot(new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion)), dir.dot(new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion)) + 0.25); const o = new THREE.Mesh(this.card, m); o.renderOrder = mist ? 7 : 8; this.stage.scene.add(o); let t = 0; const v = dir.clone().multiplyScalar(0.35).add(new THREE.Vector3((this.r() - 0.5) * 0.3, 0.30 * this.r(), 0));
    const f = (_: number, dt: number) => { t += dt; const k = Math.min(1, t / sec); u.k!.value = k; if (!mist) v.y -= 2.6 * dt; o.position.copy(at).addScaledVector(v, t * 0.6); o.quaternion.copy(cam.quaternion); o.scale.setScalar(size * (1 + 0.16 * k)); if (k >= 1) { this.stage.ticks.delete(f); this.stage.scene.remove(o); m.dispose(); } }; f(0, 0); this.stage.ticks.add(f);
  }
  private readonly card = new THREE.PlaneGeometry(1, 1);
  /** It only falls: from your own chin, or from something that was dropped. */
  drip(at: THREE.Vector3, dir: THREE.Vector3, n: number) { const r = this.r; for (let i = 0; i < n; i++) this.wet.throw(at.clone().add(new THREE.Vector3((r() - 0.5) * 0.22, r() * 0.10, (r() - 0.5) * 0.10)), new THREE.Vector3((r() - 0.5) * 1.0 - dir.x * 0.25, r() * 0.8, (r() - 0.5) * 0.9 - 0.45 * Math.abs(dir.z) - 0.25), 0.0022 + r() ** 2 * 0.0050); }
  /** Nobody stops it: it creeps over the wood for as long as anybody looks. */
  pool(p: THREE.Vector3, r: number) { const a = Math.atan2(-p.x, -p.z), y = TY + 0.0022; this.stains.pool(p.x * 0.96, y, p.z * 0.96, r, a, 3.4); void this.stage.wait(0.8).then(() => this.stains.pool(p.x * 0.80, y + 0.0002, p.z * 0.80, r * 0.72, a + 1.9, 4.5)); for (let i = 0; i < 14; i++) void this.stage.wait(0.25 + i * 0.24 + this.r() * 0.2).then(() => this.wet.throw(new THREE.Vector3(p.x * (1.02 + this.r() * 0.05) + (this.r() - 0.5) * 0.10, TY + 0.34, p.z * (1.02 + this.r() * 0.05)), new THREE.Vector3((this.r() - 0.5) * 0.12, 0, (this.r() - 0.5) * 0.12), 0.0027 + this.r() * 0.0018)); }
  /** Somebody threw a bucket of water over the table. */
  wash(now = false) { this.wet.clear(); if (now) { this.stains.left = 0; return; } if (this.stains.any) void this.stage.tween(1.1, (k) => { this.stains.left = Math.max(0.001, 1 - k); }).then(() => { this.stains.left = 0; }); }
  /** What a blast shakes loose above everybody's heads. */
  ceiling(big: boolean) { const r = this.r; for (let i = 0; i < (big ? 6 : 4); i++) { const p = new THREE.Vector3((r() - 0.5) * 1.7, 2.35 + r() * 0.3, -0.75 + r() * 1.1); void this.stage.wait(0.10 + r() * 0.45).then(() => { this.burst(p, { n: 7, colors: [0x6a5c4a, 0x4a3c30, 0x857660], speed: 0.45, size: 0.0065, life: 1.7, dir: new THREE.Vector3(0, -1, 0), spread: 1, chips: true }); this.cloud(p, 2, 0.42, 0.20, 2.6, new THREE.Vector3(0, -1.6, 0), 0x8a7a66); }); } }
  smash(at: THREE.Vector3) { this.burst(at, { n: 26, colors: [0xcfc4a8, 0x8a8070, 0xf0e4c6], speed: 1.3, size: 0.010, life: 2.6, spread: 1, chips: true }); this.burst(at, { n: 30, colors: [0xb0380c, 0x7a2206, 0xd8561a], speed: 1.0, size: 0.009, life: 6, spread: 1, stay: true }); }
}
