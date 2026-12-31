// النجادة: the black inner tube of a truck, every part of it painted for whoever sits there, laced with rope; a floor of old planks and the
// pot of beans. The tube sags where it leaks, the beans slosh. Angles are those of the rules: 0 = +x, a quarter turn = −z.
import * as THREE from 'three';
import { dress } from './look.js';
import { STUFF, WEAR, matter } from './matter.js';
import { C, TAU, V, at, join, noise, paint, pole, rope, skin, slab, turned } from './shapes.js';
import { Spring } from './cast.js';
import { clamp } from '../../shared/river.js';

/** the paint of the four seats. style.css and ui.js use the same ones */
export const PAINT = ['#f2b233', '#2f9a94', '#8c5bd6', '#e4442c'];
const MID = 1.58, FAT = 0.5, TUBE = 50; // TUBE: the "matter" that the shader paints itself

function tubeShape() {
  const ring = new THREE.TorusGeometry(MID, FAT, 18, 100), uv = ring.attributes.uv, n = uv.count, s = new Float32Array(n * 3); ring.rotateX(-Math.PI / 2); for (let i = 0; i < n; i++) s.set([uv.getX(i) * TAU * MID, uv.getY(i) * TAU, TUBE], i * 3);
  ring.setAttribute('aSkin', new THREE.BufferAttribute(s, 3)); paint(ring, '#fff'); const out = [ring], cord = '#cdb98d', spot = (a, r, y) => [Math.cos(a) * r, y, -Math.sin(a) * r];
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) * (TAU / 8); for (const e of [-0.035, 0.035]) out.push(at(skin(new THREE.TorusGeometry(FAT + 0.018, 0.034, 5, 18), 'cloth', cord), Math.cos(a + e) * MID, 0, -Math.sin(a + e) * MID, 0, a + e, 0)); out.push(pole(spot(a, MID - FAT, 0.06), spot(a + 0.1, 0.96, -0.02), 0.026, 0.026, 'cloth', cord, 4), pole(spot(a, MID - FAT, 0.06), spot(a - 0.1, 0.96, -0.02), 0.026, 0.026, 'cloth', cord, 4)); }
  const line = []; for (let i = 0; i < 8; i++) for (let k = 0; k < 4; k++) { const t = k / 4, a = (i + 0.5 + t) * (TAU / 8); line.push(V(...spot(a, MID + FAT + 0.045 + 0.03 * Math.sin(t * Math.PI), 0.04 - 0.2 * Math.sin(t * Math.PI)))); }
  out.push(skin(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line, true), 96, 0.032, 5, true), 'cloth', cord, { own: [1, 60] })); const a = 1.18; out.push(pole(spot(a, MID - FAT + 0.05, 0.2), spot(a, MID - FAT - 0.13, 0.36), 0.05, 0.04, 'rust', '#c99a45', 8), pole(spot(a, MID - FAT - 0.12, 0.35), spot(a, MID - FAT - 0.18, 0.41), 0.055, 0.055, 'rust', '#2a2a2c', 8)); return join(out);
}
function trayShape() {
  const out = [], tone = ['#b98d5c', '#a67b4d', '#c49a68', '#96703f', '#ad8455']; for (let i = -4; i <= 4; i++) { const x = i * 0.262, l = 2 * Math.sqrt(Math.max(0.05, 1.2 ** 2 - x * x)); out.push(slab(0.246, 0.08, l + ((i * 7) % 3) * 0.03, 'plank', tone[(i + 9) % 5], x, ((i * 5) % 3) * 0.008, 0, 0, ((i * 3) % 4) * 0.006, 0, { turn: true })); }
  for (const z of [-0.6, 0.6]) out.push(slab(2.0, 0.08, 0.15, 'plank', '#6b4a2c', 0, -0.08, z)); const mat = new THREE.CylinderGeometry(0.93, 0.93, 0.03, 26); out.push(at(skin(mat, 'mat', '#d8b777'), 0, 0.055, 0)); out.push(at(skin(new THREE.TorusGeometry(0.9, 0.035, 5, 30), 'cloth', '#a8402f'), 0, 0.07, 0, Math.PI / 2)); return join(out);
}
function potShape() {
  const wall = [[0, 0], [0.48, 0], [0.6, 0.05], [0.69, 0.2], [0.735, 0.44], [0.72, 0.7], [0.7, 0.77], [0.765, 0.8], [0.785, 0.835], [0.76, 0.865], [0.685, 0.85], [0.66, 0.78], [0.675, 0.45], [0.62, 0.18], [0.5, 0.08], [0, 0.07]], g = new THREE.LatheGeometry(wall.map(([x, y]) => new THREE.Vector2(x, y)), 44), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 - 0.05 * Math.max(0, noise(Math.atan2(z, x) * 2.2 + 20, y * 4) - 0.55) * (y > 0.1 && y < 0.76 ? 1 : 0) * 2; p.setXYZ(i, x * k, y, z * k); } g.computeVertexNormals();
  const metal = C('#cdd3d4'), soot = C('#1a1715'), c = C(), out = [skin(g, 'concrete', (q) => c.copy(metal).lerp(soot, clamp((0.34 - q.y + 0.2 * (noise(q.x * 5 + 9, q.z * 5 + q.y * 3) - 0.5)) * 5) * (Math.hypot(q.x, q.z) > 0.64 - (0.2 - Math.min(0.2, q.y)) || q.y < 0.02 ? 0.92 : 0.1)), { size: 1.6 })];
  for (const s of [-1, 1]) { const h = new THREE.TorusGeometry(0.17, 0.036, 7, 16, Math.PI); h.rotateX(-Math.PI / 2 + 0.35); h.rotateY((s * Math.PI) / 2); out.push(at(skin(h, 'concrete', '#b9c0c2'), s * 0.74, 0.62, 0), at(skin(new THREE.CylinderGeometry(0.06, 0.06, 0.17, 8), 'cloth', '#a8402f'), s * 0.905, 0.675, 0, Math.PI / 2)); }
  out.push(skin(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 20 }, (_, i) => V(Math.cos((i / 20) * TAU) * 0.745, 0.5 + 0.012 * Math.sin(i * 2.2), -Math.sin((i / 20) * TAU) * 0.745)), true), 40, 0.026, 5, true), 'cloth', '#cdb98d', { own: [1, 30] })); for (let i = 0; i < 4; i++) { const a = (i + 0.5) * (TAU / 4); out.push(rope([[Math.cos(a) * 0.75, 0.5, -Math.sin(a) * 0.75], [Math.cos(a + 0.05) * 0.9, 0.24, -Math.sin(a + 0.05) * 0.9], [Math.cos(a) * 1.0, 0.04, -Math.sin(a) * 1.0]], 0.022, 'cloth', '#cdb98d', { sides: 4, steps: 5 })); }
  return join(out);
}
/** a ladle as long as an arm, it stands in the beans */
const ladleShape = () => join([pole([0, 0.02, 0], [0.44, 0.78, 0], 0.03, 0.024, 'plank', '#8a6238', 7), turned([[0.03, 0], [0.13, 0.05], [0.16, 0.13], [0.145, 0.135], [0.1, 0.05], [0, 0.03]], 'concrete', '#b9c0c2', 12, -0.02, -0.05, 0)]);

const GLOSS = `vec3 eyeTo=normalize(cameraPosition-vWorld),skin=normalize((vec4(normal,0.)*viewMatrix).xyz),back=reflect(-eyeTo,skin);`;
export class RaftView {
  constructor() {
    this.group = new THREE.Group(); this.tilt = new THREE.Group(); this.group.add(this.tilt);
    this.u = { uSag: { value: new THREE.Vector4(1, 0, 0, 0) }, uAir: { value: 1 }, uGlow: { value: 0 }, uPart: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 0, 0)) }, uInk: { value: PAINT.map(C) }, uGuide: { value: 0 }, uHole: { value: Array.from({ length: 3 }, () => new THREE.Vector4(0, 0, 0, 0)) } };
    const rubber = dress(new THREE.MeshPhongMaterial({ vertexColors: true, specular: '#5a5a5c', shininess: 34 }), 'tube', (s) => {
      Object.assign(s.uniforms, this.u, { uMatter: STUFF.uMatter }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aSkin;uniform vec4 uSag;uniform float uAir;varying vec3 vRing;varying vec3 vSkin;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vRing=position;vSkin=aSkin;vec2 way=normalize(position.xz);float side=dot(way,uSag.xy)*.5+.5;float loss=(1.-uAir)*(.35+.65*side*side);
      vec2 mid=way*1.58;transformed.xz=mix(transformed.xz,mid+(transformed.xz-mid)*1.12,loss);transformed.y=transformed.y*(1.-loss*.55)-loss*.34;
      float pinch=1.-smoothstep(0.,.13,abs(cos(atan(position.z,position.x)*4.)));if(aSkin.z>40.){transformed.xz=mid+(transformed.xz-mid)*(1.-.06*pinch);transformed.y*=1.-.06*pinch;}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uGlow,uGuide,uAir;uniform vec4 uPart[4],uHole[3];uniform vec3 uInk[4];varying vec3 vRing;varying vec3 vSkin;float alarm=0.,shiny=0.;`).replace('#include <lights_phong_pars_fragment>', `#include <lights_phong_pars_fragment>\n${WEAR}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        float tube=step(40.,vSkin.z);vec2 on=vSkin.xy*mix(vec2(1.),vec2(.42,.5),tube);vec3 tex=worn(on,mix(floor(vSkin.z+.5),16.,tube));diffuseColor.rgb*=tex;
        if(tube>.5){
          float turn=atan(-vRing.z,vRing.x),up=vSkin.y,high=sin(up),chip=worn(vSkin.xy*vec2(.8,.7)+.37,14.).g*.55+worn(vSkin.xy*vec2(.31,.4),9.).g*.45;vec3 c=vec3(.030,.032,.036)*(.55+.75*tex.g);c=mix(c,vec3(.33,.28,.20),smoothstep(.9,1.6,tex.g)*.35*max(0.,high));shiny=.8;
          for(int i=0;i<4;i++){vec4 p=uPart[i];if(p.y<=0.)continue;float d=turn-p.x;d-=6.28318*floor(d/6.28318+.5);float end=p.y>3.?9.:(p.y-abs(d))*1.58;if(end<0.)continue;
            float shake=(tex.g-1.)*.07,band=smoothstep(.50,.56,high+shake)*smoothstep(.10,.15,end+shake),rim=band*(1.-smoothstep(.185,.215,end)),own=p.z;vec3 ink=uInk[i]*(.72+.28*tex.g)*mix(.84,1.12,own);ink=mix(ink,vec3(.93,.90,.80),rim);
            float across=(up-1.5708)*.5,arrow=fract((end-abs(across)*.9)/.29+uTime*1.5);ink=mix(ink,vec3(1.,.99,.94),step(arrow,.4)*step(.28,end)*step(end,1.16)*step(abs(across),.25)*uGuide*own);
            c=mix(c,ink,band*mix(smoothstep(.60,.74,chip),1.,.25*own+.55*uGuide*own));shiny=mix(shiny,.42,band);}
          for(int i=0;i<3;i++){vec4 h=uHole[i];if(h.y<=0.)continue;float d=turn-h.x;d-=6.28318*floor(d/6.28318+.5);vec2 q=vec2(d*1.58,(up-1.05)*.5);float r=length(q),beat=.5+.5*sin(uTime*10.);c=mix(c,vec3(.85,.05,.02),(1.-smoothstep(.20,.44,r))*(.55+.4*beat)*h.y);c=mix(c,vec3(.96,.93,.84),(1.-smoothstep(0.,.025,abs(r-.40-.05*beat)))*h.y);c=mix(c,vec3(.004),(1.-smoothstep(.05,.09,length(q*vec2(1.,2.3))))*h.y);alarm=max(alarm,exp(-r*r*7.)*beat*h.y);}
          diffuseColor.rgb=mix(c,vec3(1.,.95,.75),uGlow*.4);
        }`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=lifted(normal,tex.g,mix(.014,.006,tube));')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.,.10,.03)*alarm*.5;')
        .replace('#include <opaque_fragment>', `if(shiny>0.){${GLOSS}outgoingLight+=skyAt(normalize(vec3(back.x,abs(back.y)+.02,back.z)))*(.035+.42*pow(1.-max(0.,dot(eyeTo,skin)),4.))*shiny*uDim;}\n#include <opaque_fragment>`);
    }, { dim: true });
    this.ring = new THREE.Mesh(tubeShape(), rubber); this.ring.position.y = 0.06; this.ring.castShadow = this.ring.receiveShadow = true; this.tilt.add(this.ring);
    const solid = matter({ near: false, dim: true }), tray = new THREE.Mesh(trayShape(), solid); tray.position.y = -0.02; tray.receiveShadow = true; this.tilt.add(tray); this.tray = tray;

    this.pot = new THREE.Group(); this.pot.position.y = 0.05; this.tilt.add(this.pot);
    const metal = dress(new THREE.MeshPhongMaterial({ vertexColors: true, specular: '#9a9a96', shininess: 46 }), 'metal', (s) => {
      s.uniforms.uMatter = STUFF.uMatter; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aSkin;varying vec3 vSkin;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSkin=aSkin;');
      s.fragmentShader = s.fragmentShader.replace('#include <lights_phong_pars_fragment>', `#include <lights_phong_pars_fragment>\n${WEAR}\nvarying vec3 vSkin;`).replace('#include <color_fragment>', '#include <color_fragment>\nfloat iron=1.-step(.5,abs(vSkin.z-16.));vec3 tex=worn(vSkin.xy,floor(max(0.,vSkin.z)+.5));diffuseColor.rgb*=mix(tex,vec3(.86+.14*tex.g),iron);float bright=diffuseColor.g*iron;')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=lifted(normal,tex.g,.010);').replace('#include <opaque_fragment>', `{${GLOSS}vec3 mirror=skyAt(normalize(vec3(back.x,abs(back.y)*.8+.05,back.z)))*mix(.45,1.,smoothstep(-.25,.35,back.y));outgoingLight=mix(outgoingLight,mirror*(.35+.65*bright),bright*.5*uDim);}\n#include <opaque_fragment>`);
    }, { dim: true });
    const body = new THREE.Mesh(potShape(), metal); body.castShadow = body.receiveShadow = true; this.pot.add(body); this.metal = body;
    this.soup = new THREE.Group(); this.pot.add(this.soup); this.heatU = { value: 1 };
    const sauce = dress(new THREE.MeshPhongMaterial({ specular: '#b9a78c', shininess: 70 }), 'soup', (s) => { s.uniforms.uHeat = this.heatU; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=position.xz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uHeat;varying vec2 vQ;').replace('#include <color_fragment>', `#include <color_fragment>
      float w=sin(vQ.x*9.+sin(vQ.y*7.+uTime*.9)*1.4)*.5+.5,oil=smoothstep(.62,.7,sin(vQ.x*13.+sin(vQ.y*11.-uTime*.5)*1.7)*.5+.5)*smoothstep(.3,.6,sin(vQ.y*17.+vQ.x*5.)*.5+.5);vec3 hot=mix(vec3(.50,.045,.008),vec3(.86,.16,.02),w),cold=mix(vec3(.24,.09,.05),vec3(.34,.15,.09),w);hot=mix(hot,vec3(1.,.42,.05),oil*.7);diffuseColor.rgb=mix(cold,hot,smoothstep(.05,.45,uHeat));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95,.55,.25),smoothstep(.55,.66,length(vQ))*.3);`); }, { dim: true });
    const top = new THREE.CircleGeometry(0.675, 34); top.rotateX(-Math.PI / 2); const s = new THREE.Mesh(top, sauce); s.receiveShadow = true; this.soup.add(s); this.ladle = new THREE.Mesh(ladleShape(), solid); this.ladle.castShadow = true; this.ladle.position.set(0.3, 0.02, 0.12); this.soup.add(this.ladle);
    const kidney = new THREE.CapsuleGeometry(0.06, 0.085, 4, 8); kidney.rotateZ(Math.PI / 2); { const p = kidney.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + p.getX(i) ** 2 * 3.4); kidney.computeVertexNormals(); }
    this.beans = new THREE.InstancedMesh(kidney, dress(new THREE.MeshPhongMaterial({ color: '#f6e6c6', specular: '#77705f', shininess: 50 }), 'bean', null, { dim: true }), 36); this.beans.receiveShadow = true; this.beans.frustumCulled = false; this.soup.add(this.beans); this.spot = Array.from({ length: 36 }, (_, i) => ({ r: 0.6 * Math.sqrt((i + 0.5) / 36), a: i * 2.4, q: (i * 1.7) % 6.28, s: 0.9 + ((i * 7) % 5) * 0.06 }));
    this.sx = new Spring(60, 3.2); this.sz = new Spring(60, 3.2); this.tx = new Spring(42, 5); this.tz = new Spring(42, 5); this.bob = new Spring(55, 4.5); this.hop = new Spring(190, 9); this.level = 1; this.q = new THREE.Object3D(); this.stir = 0;
  }
  /** seconds since the ring burst, or null: whole again. The pot goes up with its beans, the planks stay behind and sink */
  gone(t) { this.ring.visible = t === null; const p = this.pot, y = t === null ? 0 : Math.max(-1.6, 8.2 * t - 7.6 * t * t); p.position.y = 0.05 + y; p.rotation.set(t === null ? 0 : t * 3.4, 0, t === null ? 0 : t * 2.1); this.tray.position.y = -0.02 - (t === null ? 0 : Math.max(0, t - 0.35) * 0.9); this.tray.rotation.z = t === null ? 0 : Math.min(0.5, t * 0.4); }
  /** seats: [{ mid, wide }] of the crew, mine: whose part is lit (or null) */
  crew(seats, mine = null) { this.u.uPart.value.forEach((p, i) => (seats[i] ? p.set(seats[i].mid, seats[i].wide, i === mine ? 1 : 0, 0) : p.set(0, 0, 0, 0))); }
  mine(i) { this.u.uPart.value.forEach((p, k) => (p.z = k === i ? 1 : 0)); }
  /** a push or a knock in the raft's own directions; the far side dips */
  knock(x, z, n = 1) { this.tx.kick(z * 0.9 * n); this.tz.kick(-x * 0.9 * n); this.sx.kick(z * 1.6 * n); this.sz.kick(-x * 1.6 * n); this.hop.kick(0.9 * n); }
  /** guide: 0..1, how clearly the arrows show the way along the own part */
  update(dt, t, st) {
    const u = this.u, h = st.holes, a = h.length ? h.reduce((s, q) => [s[0] + Math.cos(q), s[1] + Math.sin(q)], [0, 0]) : null, k = (n) => 1 - Math.exp(-n * dt); if (a) { const l = Math.hypot(...a) || 1; u.uSag.value.x += (a[0] / l - u.uSag.value.x) * k(3); u.uSag.value.y += (-a[1] / l - u.uSag.value.y) * k(3); } u.uHole.value.forEach((v, i) => { if (h[i] !== undefined) v.x = h[i]; v.y += ((h[i] !== undefined ? 1 : 0) - v.y) * k(9); if (v.y < 0.02) v.y = 0; });
    u.uAir.value += (st.air - u.uAir.value) * k(5); u.uGuide.value += ((st.guide ?? 0) - u.uGuide.value) * k(6); const low = 1 - u.uAir.value, sx = u.uSag.value.x, sz = u.uSag.value.y;
    this.tilt.rotation.x = this.tx.step(dt, Math.sin(t * 1.25) * 0.016 + sz * low * 0.16 + (st.leanZ ?? 0)); this.tilt.rotation.z = this.tz.step(dt, Math.cos(t * 1.05) * 0.016 - sx * low * 0.16 - (st.leanX ?? 0));
    this.tilt.position.y = this.bob.step(dt, Math.sin(t * 1.6) * 0.022 - low * 0.22); const hop = this.hop.step(dt); this.tilt.scale.set(1 + hop * 0.022, 1 - hop * 0.04, 1 + hop * 0.022);
    this.level += (st.amount - this.level) * k(4); this.heatU.value += (st.heat - this.heatU.value) * k(3);
    this.soup.position.y = 0.12 + 0.61 * Math.max(0.02, this.level); const w = 0.66 + 0.34 * Math.min(1, this.level * 2.4); this.soup.scale.set(w, 1, w); this.soup.rotation.x = this.sx.step(dt) * 0.55; this.soup.rotation.z = this.sz.step(dt) * 0.55; this.soup.visible = this.level > 0.012; this.ladle.rotation.y = Math.sin(t * 0.5) * 0.5 + this.sx.x * 0.4; this.ladle.rotation.z = this.sz.x * 0.25; this.ladle.scale.y = 1 / Math.max(0.6, w);
    const n = Math.round(36 * Math.min(1, this.level * 1.35)); this.beans.count = n; for (let i = 0; i < n; i++) { const s = this.spot[i], turn = t * 0.12 + s.a, b = Math.sin(t * 2.2 + s.q) * 0.014 * (0.4 + this.heatU.value); this.q.position.set(Math.cos(turn) * s.r, 0.016 + b, Math.sin(turn) * s.r); this.q.rotation.set(b * 4, s.q + t * 0.1, b * 3); this.q.scale.setScalar(s.s); this.q.updateMatrix(); this.beans.setMatrixAt(i, this.q.matrix); } this.beans.instanceMatrix.needsUpdate = true;
  }
}
