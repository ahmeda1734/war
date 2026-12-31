// النجادة: the striped rubber ring, its wooden tray and the pot of beans. The ring sags where it leaks, the beans slosh.
import * as THREE from 'three';
import { paint, join } from './shapes.js';
import { Spring } from './cast.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), C = (h) => new THREE.Color(h);
const put = (g, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => { g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(s, s, s))); return g; };

export class RaftView {
  constructor() {
    this.group = new THREE.Group(); this.tilt = new THREE.Group(); this.group.add(this.tilt); this.sag = { value: new THREE.Vector4(1, 0, 0, 0) }; this.air = { value: 1 }; this.glow = { value: 0 };
    const ring = new THREE.TorusGeometry(1.58, 0.5, 22, 108); ring.rotateX(-Math.PI / 2); const rubber = new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0 });
    rubber.onBeforeCompile = (s) => {
      s.uniforms.uSag = this.sag; s.uniforms.uAir = this.air; s.uniforms.uGlow = this.glow;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uSag;uniform float uAir;varying vec3 vRing;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vRing=position;float side=dot(normalize(position.xz),uSag.xy)*.5+.5;float loss=(1.-uAir)*(.35+.65*side*side);
      vec2 mid=normalize(position.xz)*1.58;transformed.xz=mix(transformed.xz,mid+(transformed.xz-mid)*1.12,loss);transformed.y=transformed.y*(1.-loss*.55)-loss*.34;
      float pinch=abs(sin(atan(position.z,position.x)*4.));transformed.xz=mid+(transformed.xz-mid)*(1.-.07*smoothstep(.12,.0,pinch));transformed.y*=1.-.07*smoothstep(.12,.0,pinch);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGlow;varying vec3 vRing;').replace('#include <color_fragment>', `#include <color_fragment>
      float turn=atan(vRing.z,vRing.x)/6.2831853*8.,cell=floor(turn),f=fract(turn),soft=fwidth(turn)*.9;
      vec3 gold=vec3(.955,.475,.045),cream=vec3(.98,.88,.68),red=vec3(.80,.075,.035);
      vec3 p=mod(cell,2.)<.5?gold:cream;float edge=min(f,1.-f);p=mix(red,p,smoothstep(.045-soft,.045+soft,edge));
      p=mix(p,p*.72,smoothstep(.012+soft,.012-soft,edge));p*=1.-.12*smoothstep(.0,-.42,vRing.y);diffuseColor.rgb=mix(p,vec3(1.,.95,.75),uGlow*.45);`);
    };
    this.ring = new THREE.Mesh(ring, rubber); this.ring.position.y = 0.06; this.ring.castShadow = this.ring.receiveShadow = true; this.tilt.add(this.ring);

    const planks = [], tone = ['#c48b52', '#b57a43', '#d09a5f', '#a86f3c']; for (let i = -4; i <= 4; i++) { const x = i * 0.262, l = 2 * Math.sqrt(Math.max(0.05, 1.28 ** 2 - x * x)); planks.push(put(paint(new THREE.BoxGeometry(0.248, 0.09, l), tone[(i + 8) % 4]), x, 0, 0)); }
    for (const z of [-0.62, 0.62]) planks.push(put(paint(new THREE.BoxGeometry(2.1, 0.07, 0.14), '#8d5a30'), 0, -0.07, z)); planks.push(put(paint(new THREE.CylinderGeometry(0.075, 0.09, 0.2, 10), '#e5432d'), 1.58, 0.6, 0.0)); planks.push(put(paint(new THREE.CylinderGeometry(0.055, 0.055, 0.12, 10), '#fff1d6'), 1.58, 0.73, 0.0));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + 0.3927, g = paint(new THREE.CapsuleGeometry(0.03, 0.5, 2, 6), '#f0e2c0'); g.rotateZ(Math.PI / 2); planks.push(put(g, Math.cos(a) * 1.2, 0.12, Math.sin(a) * 1.2, 0, -a, 0.5)); }
    const tray = new THREE.Mesh(join(planks), new THREE.MeshLambertMaterial({ vertexColors: true })); tray.position.y = -0.02; tray.receiveShadow = true; this.tilt.add(tray);

    this.pot = new THREE.Group(); this.pot.position.y = 0.04; this.tilt.add(this.pot);
    const wall = [[0.0, 0], [0.5, 0], [0.6, 0.05], [0.68, 0.22], [0.71, 0.5], [0.7, 0.74], [0.76, 0.79], [0.78, 0.83], [0.75, 0.86], [0.68, 0.84], [0.655, 0.76], [0.66, 0.5], [0.62, 0.2], [0.5, 0.08], [0, 0.07]].map(([x, y]) => new THREE.Vector2(x, y));
    const body = [paint(new THREE.LatheGeometry(wall, 40), (p) => C('#e9eef0').lerp(C('#9fa9b0'), Math.max(0, 0.75 - p.y) * 0.9 + 0.12 * Math.sin(Math.atan2(p.z, p.x) * 3)))]; for (const s of [-1, 1]) { const g = paint(new THREE.TorusGeometry(0.17, 0.045, 8, 16, Math.PI), '#c4cdd2'); g.rotateX(-Math.PI / 2 + 0.35); g.rotateY(s > 0 ? Math.PI / 2 : -Math.PI / 2); body.push(put(g, s * 0.73, 0.6, 0)); }
    const metal = new THREE.Mesh(join(body), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.05 })); metal.castShadow = metal.receiveShadow = true; this.pot.add(metal); this.metal = metal;
    this.soup = new THREE.Group(); this.pot.add(this.soup); this.heatU = { value: 1 }; this.clock = { value: 0 };
    const sauce = new THREE.MeshStandardMaterial({ roughness: 0.25 }); sauce.onBeforeCompile = (s) => { s.uniforms.uHeat = this.heatU; s.uniforms.uTime = this.clock; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=position.xz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uHeat,uTime;varying vec2 vQ;').replace('#include <color_fragment>', '#include <color_fragment>\nfloat q=sin(vQ.x*9.+sin(vQ.y*7.+uTime*.9)*1.4)*.5+.5;vec3 hot=mix(vec3(.62,.07,.012),vec3(.93,.20,.03),q),cold=mix(vec3(.30,.12,.07),vec3(.42,.19,.12),q);diffuseColor.rgb=mix(cold,hot,smoothstep(.05,.45,uHeat));'); };
    const top = new THREE.CircleGeometry(0.665, 36); top.rotateX(-Math.PI / 2); const s = new THREE.Mesh(top, sauce); s.receiveShadow = true; this.soup.add(s);
    const kidney = new THREE.CapsuleGeometry(0.062, 0.085, 4, 8); kidney.rotateZ(Math.PI / 2); { const p = kidney.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + p.getX(i) ** 2 * 3.4); kidney.computeVertexNormals(); }
    this.beans = new THREE.InstancedMesh(kidney, new THREE.MeshStandardMaterial({ color: '#fff0d2', roughness: 0.35 }), 34); this.beans.receiveShadow = true; this.beans.frustumCulled = false; this.soup.add(this.beans); this.spot = Array.from({ length: 34 }, (_, i) => ({ r: 0.6 * Math.sqrt((i + 0.5) / 34), a: i * 2.4, q: (i * 1.7) % 6.28, s: 0.92 + ((i * 7) % 5) * 0.06 }));
    this.sx = new Spring(60, 3.2); this.sz = new Spring(60, 3.2); this.tx = new Spring(42, 5); this.tz = new Spring(42, 5); this.bob = new Spring(55, 4.5); this.hop = new Spring(190, 9); this.level = 1; this.q = new THREE.Object3D(); this.boil = 0;
  }
  /** a push or a knock in the raft's own directions; the far side dips */
  knock(x, z, n = 1) { this.tx.kick(z * 0.9 * n); this.tz.kick(-x * 0.9 * n); this.sx.kick(z * 1.6 * n); this.sz.kick(-x * 1.6 * n); this.hop.kick(0.9 * n); }
  update(dt, t, st) {
    this.clock.value = t; const h = st.holes, a = h.length ? h.reduce((s, q) => [s[0] + Math.cos(q), s[1] + Math.sin(q)], [0, 0]) : null; if (a) { const l = Math.hypot(...a) || 1; this.sag.value.x += (a[0] / l - this.sag.value.x) * Math.min(1, dt * 3); this.sag.value.y += (-a[1] / l - this.sag.value.y) * Math.min(1, dt * 3); }
    this.air.value += (st.air - this.air.value) * Math.min(1, dt * 5); const low = 1 - this.air.value, sx = this.sag.value.x, sz = this.sag.value.y;
    this.tilt.rotation.x = this.tx.step(dt, Math.sin(t * 1.25) * 0.018 + sz * low * 0.16 + (st.leanZ ?? 0)); this.tilt.rotation.z = this.tz.step(dt, Math.cos(t * 1.05) * 0.018 - sx * low * 0.16 - (st.leanX ?? 0));
    this.tilt.position.y = this.bob.step(dt, Math.sin(t * 1.6) * 0.025 - low * 0.22); const hop = this.hop.step(dt); this.tilt.scale.set(1 + hop * 0.03, 1 - hop * 0.05, 1 + hop * 0.03);
    this.level += (st.amount - this.level) * Math.min(1, dt * 4); this.heatU.value += (st.heat - this.heatU.value) * Math.min(1, dt * 3);
    this.soup.position.y = 0.12 + 0.61 * Math.max(0.02, this.level); const w = 0.62 + 0.38 * Math.min(1, this.level * 3); this.soup.scale.set(w, 1, w); this.soup.rotation.x = this.sx.step(dt) * 0.55; this.soup.rotation.z = this.sz.step(dt) * 0.55; this.soup.visible = this.level > 0.012;
    const n = Math.round(34 * Math.min(1, this.level * 1.35)); this.beans.count = n; for (let i = 0; i < n; i++) { const s = this.spot[i], turn = t * 0.12 + s.a, b = Math.sin(t * 2.2 + s.q) * 0.014 * (0.4 + this.heatU.value); this.q.position.set(Math.cos(turn) * s.r, 0.018 + b, Math.sin(turn) * s.r); this.q.rotation.set(b * 4, s.q + t * 0.1, b * 3); this.q.scale.setScalar(s.s); this.q.updateMatrix(); this.beans.setMatrixAt(i, this.q.matrix); } this.beans.instanceMatrix.needsUpdate = true;
  }
}
