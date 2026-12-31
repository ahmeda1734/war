// Clouds, drops, rings on the water, arrows, slippers: pools that are made once and never grow.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';


const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a);
/** clouds and drops: balls that fly, swell and are eaten away by holes, painted without lamps so that they stay bright and cheap */
class Balls {
  constructor(n, geometry, material) {
    this.eat = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); geometry.setAttribute('aEat', this.eat);
    this.mesh = new THREE.InstancedMesh(geometry, material, n); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.setColorAt(0, new THREE.Color('#fff')); this.room = n; this.list = []; this.o = new THREE.Object3D();
  }
  add(p) { const b = { size: 0.3, grow: 1, vx: 0, vy: 0, vz: 0, drag: 2, fall: 0, spin: rnd(-2, 2), wait: 0, floor: false, stretch: 0, melt: 0.45, ...p }; b.all = b.left; b.a = Math.random() * 6; if (this.list.length >= this.room) this.list.shift(); this.list.push(b); return b; }
  update(dt, landed) {
    let n = 0; const o = this.o; if (!this.list.length && !this.mesh.count) return;
    this.list = this.list.filter((b) => {
      if (b.wait > 0) { b.wait -= dt; return true; } b.left -= dt; if (b.left <= 0) return false;
      const k = Math.exp(-b.drag * dt); b.vx *= k; b.vz *= k; b.vy = b.vy * k - b.fall * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.a += b.spin * dt;
      if (b.floor && b.y < 0.02 && b.vy < 0) { landed?.(b); return false; }
      const t = 1 - b.left / b.all, q = Math.max(0, (t - b.melt) / (1 - b.melt)), s = b.size * (1 + b.grow * (1 - (1 - t) ** 2.6)) * Math.min(1, t * 10 + 0.35) * (b.floor ? 1 : 1 - 0.82 * q ** 1.7);
      o.position.set(b.x, b.y, b.z); o.rotation.set(b.a, b.a * 0.7, 0); if (b.stretch) { o.rotation.set(0, 0, 0); o.scale.set(s, s * (1 + b.stretch * Math.abs(b.vy)), s); } else o.scale.setScalar(s); o.updateMatrix(); this.mesh.setMatrixAt(n, o.matrix); this.mesh.setColorAt(n, b.color); this.eat.setX(n++, b.floor ? 0 : q ** 2 * 0.5); return true;
    });
    this.mesh.count = n; this.mesh.visible = n > 0; this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor.needsUpdate = this.eat.needsUpdate = true;
  }
}
const cloudy = (tone, alpha = 1, shine = 0, soft = false) => new THREE.ShaderMaterial({ transparent: alpha < 1, depthWrite: alpha === 1, uniforms: { uTone: tone, uAlpha: { value: alpha } }, vertexShader: `attribute float aEat;varying vec3 vLump,vInk;varying float vEat,vUp,vSide;void main(){vLump=position;vEat=aEat;vInk=instanceColor;vec3 n=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);vUp=n.y;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vSide=dot(n,normalize(cameraPosition-w.xyz));gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: `uniform vec3 uTone;uniform float uAlpha;varying vec3 vLump,vInk;varying float vEat,vUp,vSide;void main(){
  float n=.5+.24*sin(vLump.x*3.9+vLump.y*3.1)+.26*sin(vLump.z*4.3-vLump.y*3.7+vLump.x*2.1);${soft ? '' : 'if(n<vEat)discard;'}
  vec3 dark=vInk*vInk*vec3(.80,.86,.62),c=mix(dark,vInk,smoothstep(-.55,.35,vUp));c=mix(c,min(vec3(1.),vInk*1.22+.06),smoothstep(.55,.8,vUp));c=mix(c,dark,(1.-smoothstep(.10,.34,vSide))*.75);
  ${shine ? 'c+=smoothstep(.86,.93,vUp)*.5;' : ''}c=mix(c*1.15+.05,c,smoothstep(0.,.10,n-vEat));gl_FragColor=vec4(c*uTone,uAlpha${soft ? '*smoothstep(.05,.95,vSide)*(1.-min(1.,vEat*1.3))' : ''});
  #include <colorspace_fragment>
}` });
const smoothBall = (detail, lumps) => { let g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); const p = g.attributes.position, a = V(); if (lumps) for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i); const r = 0.94 + 0.13 * Math.abs(Math.sin(a.x * 3.1 + 1) * Math.sin(a.y * 3.3 + 0.5)) + 0.13 * Math.abs(Math.sin(a.z * 3.2 + a.x * 1.7)); p.setXYZ(i, a.x * r, a.y * r, a.z * r); } g.computeVertexNormals(); return g; };

/** two torn foam lines that spread behind the raft, like behind any boat */
const LONG = 34;
class Wake {
  constructor(scene) {
    const g = new THREE.BufferGeometry(), n = LONG * 4, idx = []; this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.info = new THREE.BufferAttribute(new Float32Array(n * 3), 3); for (const s of [0, 1]) for (let i = 0; i < LONG - 1; i++) { const a = (s * LONG + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setAttribute('position', this.pos.setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aInfo', this.info.setUsage(THREE.DynamicDrawUsage)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'attribute vec3 aInfo;varying vec3 vI;void main(){vI=aInfo;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 vI;void main(){float n=.5+.32*sin(vI.z*2.7+sin(vI.z*1.3)*2.)+.18*sin(vI.z*7.1+vI.y*2.);float w=1.-abs(vI.y),k=vI.x,d=w-(1.-k)*(.18+.95*n),e=fwidth(d)+.02;gl_FragColor=vec4(.95,1.,.985,smoothstep(0.,e,d)*min(.85,k*2.2));\n#include <colorspace_fragment>\n}' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; scene.add(this.mesh); this.clear();
  }
  clear() { this.lines = [[], []]; this.gone = 9; this.way = null; this.road = 0; }
  /** x, z of the raft, its speed on the picture's floor, and whether it touches the water */
  update(dt, x, z, vx, vz, wet) {
    const v = Math.hypot(vx, vz), on = wet && v > 1.25; if (on) { const a = Math.atan2(vz, vx); this.way = this.way === null ? a : this.way + Math.atan2(Math.sin(a - this.way), Math.cos(a - this.way)) * Math.min(1, dt * 7); } this.gone += v * dt; this.road += v * dt; const fresh = this.gone > 0.36; if (fresh) this.gone = 0;
    this.lines.forEach((l, s) => {
      const k = s ? 1 : -1, a = (this.way ?? 0) + k * 1.72, p = { x: x + Math.cos(a) * 2.02, z: z + Math.sin(a) * 2.02, vx: Math.cos(a) * 0.5, vz: Math.sin(a) * 0.5, life: on ? Math.min(1, 0.45 + v * 0.13) : 0, far: this.road }; if (fresh || !l.length) { l.unshift(p); if (l.length > LONG) l.pop(); } else l[0] = p;
      for (let i = 1; i < l.length; i++) { const q = l[i]; q.life = Math.max(0, q.life - dt * 0.72); q.x += q.vx * dt; q.z += q.vz * dt; }
      for (let i = 0; i < LONG; i++) { const q = l[Math.min(i, l.length - 1)], r = l[Math.min(i + 1, l.length - 1)], b = l[Math.max(0, Math.min(i, l.length) - 1)], jump = i && Math.hypot(b.x - q.x, b.z - q.z) > 1.1; let tx = r.x - b.x, tz = r.z - b.z; const n = Math.hypot(tx, tz) || 1; tx /= n; tz /= n; const w = 0.12 + 0.3 * (1 - q.life), at = (s * LONG + i) * 2, life = i >= l.length || jump ? 0 : q.life; for (const [o, u] of [[0, -1], [1, 1]]) { this.pos.setXYZ(at + o, q.x - tz * w * u, 0.05, q.z + tx * w * u); this.info.setXYZ(at + o, life, u, q.far); } }
    }); this.pos.needsUpdate = this.info.needsUpdate = true;
  }
}

export class Effects {
  constructor(scene, clock) {
    this.tone = { value: new THREE.Color('#fff') }; this.puffs = new Balls(220, smoothBall(3, true), cloudy(this.tone)); this.drops = new Balls(240, smoothBall(1, false), cloudy(this.tone, 1, 1)); this.steam = new Balls(40, smoothBall(2, true), cloudy({ value: new THREE.Color('#fff') }, 0.5, 0, true)); this.steam.mesh.renderOrder = 5; scene.add(this.puffs.mesh, this.drops.mesh, this.steam.mesh);
    this.wake = new Wake(scene);
    // rings on the water
    const flat = new THREE.PlaneGeometry(2, 2); flat.rotateX(-Math.PI / 2); this.rings = new THREE.InstancedMesh(flat, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'attribute vec4 aRing;attribute vec3 aTint;varying vec2 vP;varying vec4 vR;varying vec3 vT;void main(){vP=position.xz;vR=aRing;vT=aTint;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 vP;varying vec4 vR;varying vec3 vT;void main(){float r=length(vP),a=atan(vP.y,vP.x),w=r+.025*sin(a*5.+vR.z)+.018*sin(a*9.-vR.z*2.);float e=fwidth(w);float edge=smoothstep(.96+e,.96-e,w)*smoothstep(.96-vR.y-e,.96-vR.y+e,w);gl_FragColor=vec4(vT,edge*vR.x);\n#include <colorspace_fragment>\n}' }), 90);
    this.ringData = new THREE.InstancedBufferAttribute(new Float32Array(90 * 4), 4); this.ringTint = new THREE.InstancedBufferAttribute(new Float32Array(90 * 3), 3); flat.setAttribute('aRing', this.ringData); flat.setAttribute('aTint', this.ringTint); this.rings.frustumCulled = false; this.ringList = Array.from({ length: 90 }, () => ({ left: 0 })); this.ringNext = 0; this.rings.renderOrder = 2; scene.add(this.rings);
    // where the raft will go: a flat arrow with running stripes, and a bent one for the turn
    this.arrows = Array.from({ length: 4 }, () => this.#arrow(scene, clock));
    const sole = new THREE.Shape(); sole.moveTo(-0.16, -0.42); sole.bezierCurveTo(-0.3, -0.1, -0.16, 0.05, -0.2, 0.25); sole.bezierCurveTo(-0.22, 0.55, 0.24, 0.55, 0.22, 0.2); sole.bezierCurveTo(0.2, 0, 0.26, -0.15, 0.16, -0.42); sole.bezierCurveTo(0.08, -0.55, -0.08, -0.55, -0.16, -0.42);
    const base = new THREE.ExtrudeGeometry(sole, { depth: 0.09, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }); base.rotateX(-Math.PI / 2); const strap = new THREE.TorusGeometry(0.2, 0.05, 6, 12, Math.PI); strap.translate(0, 0.08, -0.14); this.slipperParts = [[base, '#e5432d'], [strap, '#fff1d6']].map(([g, c]) => { const m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: c }), 10); m.count = 0; m.frustumCulled = false; m.castShadow = true; scene.add(m); return m; }); this.shoes = [];
    this.c = { gas: ['#d3e06a', '#c3d654', '#e6ec8c'].map((h) => new THREE.Color(h)), rich: ['#d2b04a', '#b99a3a', '#e8cf6e'].map((h) => new THREE.Color(h)), milk: ['#ffffff', '#f3fbff', '#e8f4f5'].map((h) => new THREE.Color(h)), red: ['#ff8a4a', '#e5432d', '#ffc46b'].map((h) => new THREE.Color(h)), smoke: ['#7d7982', '#99949c', '#625e68'].map((h) => new THREE.Color(h)), water: ['#f2fffb', '#c9f4ee', '#97ebe4'].map((h) => new THREE.Color(h)), sauce: ['#d9481f', '#b9300f', '#f08a3c'].map((h) => new THREE.Color(h)), bean: [new THREE.Color('#fff0d2')], leaf: ['#8cc56a', '#5fae62', '#e9cf7a'].map((h) => new THREE.Color(h)), feather: ['#fffaf0', '#fff0cf'].map((h) => new THREE.Color(h)) };
  }
  #pick(k) { const l = this.c[k]; return l[Math.floor(Math.random() * l.length)]; }
  #arrow(scene, clock) {
    const g = new THREE.PlaneGeometry(1, 1, 1, 1); g.rotateX(-Math.PI / 2); g.translate(0, 0, -0.5);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { uTime: clock, uLong: { value: 2 }, uPower: { value: 0 }, uShow: { value: 0 }, uMine: { value: 1 } }, vertexShader: 'varying vec2 vP;void main(){vP=vec2(position.x,-position.z);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `
      uniform float uTime,uLong,uPower,uShow,uMine;varying vec2 vP;void main(){float y=vP.y*uLong,x=abs(vP.x)*1.7,head=.95,neck=uLong-head;float half_=y<neck?.26+.10*smoothstep(0.,neck,y):.80*(1.-(y-neck)/head);float d=half_-x,e=fwidth(d)+.004;
      float body=smoothstep(-e,e,d)*smoothstep(0.,.25,y),rim=smoothstep(.075+e,.075-e,d);float run=fract(y*.9-uTime*(1.2+uPower*2.)-x*.55);
      vec3 cool=vec3(1.,.97,.86),gold=vec3(1.,.72,.13),red=vec3(.95,.16,.06);vec3 c=mix(cool,gold,smoothstep(.25,.8,uPower));c=mix(c,red,smoothstep(1.,1.25,uPower));c=mix(c,vec3(1.),smoothstep(.55,.65,run)*.38);c=mix(c,c*.42,rim*.75);
      gl_FragColor=vec4(c,body*uShow*mix(.42,.92,uMine));\n#include <colorspace_fragment>\n}` })); m.renderOrder = 6; m.visible = false; m.frustumCulled = false; scene.add(m); return m;
  }
  /** i-th arrow: from x, z towards a (radians on the sea chart), power 0..1.35 */
  arrow(i, on, x, z, a, power, mine) { const m = this.arrows[i]; if (!m) return; const u = m.material.uniforms; u.uShow.value += ((on ? 1 : 0) - u.uShow.value) * 0.35; m.visible = u.uShow.value > 0.02; if (!on) return; const long = 1.35 + 2.5 * Math.min(1.35, power); u.uLong.value = long; u.uPower.value = power; u.uMine.value = mine ? 1 : 0; m.position.set(x, 0.12, z); m.rotation.y = a - Math.PI / 2; m.scale.set(1.7, 1, long); }
  ring(x, z, { size = 1, from = 0.3, time = 0.9, wide = 0.12, alpha = 0.9, color = '#f2fffb', wait = 0 } = {}) { const r = this.ringList[this.ringNext], i = this.ringNext; Object.assign(r, { x, z, size, from, left: time, all: time, wide, alpha, wait, seed: Math.random() * 9 }); const c = new THREE.Color(color); this.ringTint.setXYZ(i, c.r, c.g, c.b); this.ringTint.needsUpdate = true; this.ringNext = (i + 1) % 90; }
  /** gas leaves a bottom at x, y, z towards a: first a bang, then jet() goes on for as long as it pushes */
  gas(x, y, z, a, power, kind = '', base = { x: 0, z: 0 }) {
    const tone = this.#tone(power, kind), dx = Math.cos(a), dz = -Math.sin(a), n = Math.round(4 + 6 * Math.min(1.7, power));
    for (let i = 0; i < n; i++) { const k = (i + 0.5) / n, v = (2 + 9 * power) * (0.35 + 0.75 * k), side = rnd(-1, 1) * (1.1 + power * 1.6) * (0.4 + k); this.puffs.add({ x: x + dx * (0.1 + k * 0.45 * power), y: y + rnd(-0.1, 0.12), z: z + dz * (0.1 + k * 0.45 * power), vx: base.x + dx * v - dz * side, vz: base.z + dz * v + dx * side, vy: rnd(-0.2, 1.1), size: rnd(0.15, 0.22) * (0.7 + power * 0.75), grow: rnd(1.1, 1.8), left: rnd(0.75, 1.15) + power * 0.35, drag: 3.6, fall: -0.5, color: this.#pick(tone), melt: 0.38 }); }
    if (power > 1.18 || kind === 'radish' || kind === 'rocket') for (let i = 0; i < 12; i++) { const v = rnd(3, 13), side = rnd(-2, 2); this.puffs.add({ x, y, z, vx: base.x + dx * v - dz * side, vz: base.z + dz * v + dx * side, vy: rnd(0, 1.8), size: rnd(0.13, 0.24), grow: 0.8, left: rnd(0.22, 0.5), drag: 4, color: this.#pick('red'), melt: 0.3 }); }
    this.splash(x + dx * 0.9, z + dz * 0.9, 0.35 + power * 0.7, { dx: dx * (1 + 3 * power), dz: dz * (1 + 3 * power) }); for (let i = 0; i < 1 + Math.round(power * 2); i++) this.ring(x + dx * (0.7 + i * 0.9 * power), z + dz * (0.7 + i * 0.9 * power), { size: 0.7 + power * 1.1 + i * 0.25, time: 0.7 + i * 0.15, wait: i * 0.07, wide: 0.11 });
  }
  jet(x, y, z, a, power, kind, base) { const dx = Math.cos(a), dz = -Math.sin(a), v = (1.5 + 7 * power) * rnd(0.7, 1.15), side = rnd(-1, 1) * (0.5 + power); this.puffs.add({ x: x + dx * 0.12, y: y + rnd(-0.08, 0.1), z: z + dz * 0.12, vx: base.x + dx * v - dz * side, vz: base.z + dz * v + dx * side, vy: rnd(0, 0.9), size: rnd(0.1, 0.17) * (0.7 + power * 0.7), grow: rnd(1.6, 2.5), left: rnd(0.7, 1.1) + power * 0.3, drag: 3.3, fall: -0.6, color: this.#pick(this.#tone(power, kind)), melt: 0.4 }); }
  #tone(power, kind) { return kind === 'laban' ? 'milk' : kind === 'mega' || kind === 'radish' || kind === 'rocket' || power > 1.18 ? 'rich' : 'gas'; }
  smoke(x, y, z, big = 1) { this.puffs.add({ x: x + rnd(-0.15, 0.15), y, z: z + rnd(-0.15, 0.15), vy: rnd(0.8, 1.7), vx: rnd(-0.3, 0.3), vz: rnd(-0.3, 0.3), size: rnd(0.08, 0.15) * big, grow: 1.7, left: rnd(0.6, 1.1), drag: 0.8, color: this.#pick('smoke'), melt: 0.3 }); }
  burst(x, y, z) { for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, v = rnd(2, 8); this.puffs.add({ x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rnd(0.5, 4), size: rnd(0.16, 0.34), grow: 1.5, left: rnd(0.5, 1.2), drag: 3.4, color: this.#pick(i % 3 ? 'smoke' : 'red') }); } for (let i = 0; i < 3; i++) this.ring(x, z, { size: 2 + i, time: 0.7 + i * 0.2, wait: i * 0.08, wide: 0.1 }); }
  splash(x, z, power = 1, { dx = 0, dz = 0, color = 'water' } = {}) { const n = Math.round(5 + 12 * power); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = rnd(0.6, 2.6) * (0.6 + power * 0.6); this.drops.add({ x: x + Math.cos(a) * 0.15, y: 0.08, z: z + Math.sin(a) * 0.15, vx: Math.cos(a) * v + dx * Math.random(), vz: Math.sin(a) * v + dz * Math.random(), vy: rnd(1.4, 4.2) * (0.6 + power * 0.5), size: rnd(0.04, 0.1) * (0.8 + power * 0.35), grow: 0, left: 1.6, drag: 0.5, fall: 11, floor: true, stretch: 0.09, color: this.#pick(color) }); } }
  spill(x, y, z, n) { for (let i = 0; i < Math.min(26, 6 + n * 260); i++) { const a = Math.random() * 6.28, v = rnd(0.8, 3); this.drops.add({ x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rnd(2, 4.6), size: rnd(0.045, 0.1), grow: 0, left: 1.8, drag: 0.3, fall: 11, floor: true, color: this.#pick(i % 3 ? 'sauce' : 'bean') }); } }
  leaves(x, z, n = 14, kind = 'leaf') { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = rnd(1, 4.5); this.drops.add({ x: x + rnd(-0.6, 0.6), y: rnd(0.4, 1.5), z: z + rnd(-0.6, 0.6), vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rnd(1.5, 4), size: rnd(0.05, 0.12), grow: 0, left: 1.5, drag: 1.6, fall: 7, floor: true, stretch: 0.25, color: this.#pick(kind) }); } }
  throwShoe(x, z, a, v, y0 = 0.6) { this.shoes.push({ x, z, vx: Math.cos(a) * v, vz: -Math.sin(a) * v, t: 0, y0 }); if (this.shoes.length > 10) this.shoes.shift(); }
  endShoe(x, z) { let best = -1, d = 9; this.shoes.forEach((s, i) => { const q = Math.hypot(s.x - x, s.z - z); if (q < d) { d = q; best = i; } }); if (best >= 0) this.shoes.splice(best, 1); }
  update(dt, t) {
    this.puffs.update(dt); this.steam.update(dt); this.drops.update(dt, (b) => { if (Math.random() < 0.3) this.ring(b.x, b.z, { size: 0.22 + b.size * 2, from: 0.1, time: 0.45, wide: 0.2, alpha: 0.7 }); });
    let n = 0; const o = this.puffs.o; this.ringList.forEach((r, i) => { let s = 0, alpha = 0, wide = 0; if (r.left > 0) { if (r.wait > 0) r.wait -= dt; else { r.left -= dt; const k = 1 - Math.max(0, r.left) / r.all, q = 1 - (1 - k) ** 2; s = r.size * (r.from + (1 - r.from) * q); alpha = r.alpha * (1 - k) ** 0.8; wide = r.wide * (1 - k * 0.6); n++; } } o.position.set(r.x ?? 0, 0.05, r.z ?? 0); o.rotation.set(0, 0, 0); o.scale.set(s, 1, s); o.updateMatrix(); this.rings.setMatrixAt(i, o.matrix); this.ringData.setXYZW(i, alpha, wide, r.seed ?? 0, 0); });
    if (n || this.ringBusy) { this.rings.instanceMatrix.needsUpdate = true; this.ringData.needsUpdate = true; } this.ringBusy = n > 0; this.rings.visible = n > 0;
    this.shoes = this.shoes.filter((s) => (s.t += dt) < 0.9); this.shoes.forEach((s, i) => { s.x += s.vx * dt; s.z += s.vz * dt; const k = s.t / 0.62; o.position.set(s.x, Math.max(0.05, s.y0 + 1.5 * Math.sin(Math.min(1, k) * Math.PI) - k * 0.4), s.z); o.rotation.set(t * 13, s.t * 17, 0); o.scale.setScalar(1.05); o.updateMatrix(); for (const m of this.slipperParts) m.setMatrixAt(i, o.matrix); }); for (const m of this.slipperParts) { m.count = this.shoes.length; m.instanceMatrix.needsUpdate = true; }
  }
}
