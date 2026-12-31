// The animals: one skinned mesh each, all their eyes in a single draw call, every movement made here from springs.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const TINTS = [null, '#ff6b57', '#ffc233', '#5fd0c4', '#8f7bea', '#f29ac0', '#57606e', '#ffffff'];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;

/** A value on a spring: kick it and it swings back. */
export class Spring {
  constructor(stiff = 120, damp = 9, rest = 0) { this.k = stiff; this.c = damp; this.rest = rest; this.x = rest; this.v = 0; }
  kick(v) { this.v += v; }
  step(dt, to = this.rest) { for (let left = dt; left > 0; left -= 0.012) { const h = Math.min(0.012, left); this.v += (this.k * (to - this.x) - this.c * this.v) * h; this.x += this.v * h; } return this.x; }
}

const EYES = 40;
/** Every eye of the game. An eye is a ball whose look, lids and mood are painted by the shader. */
export class Eyes {
  constructor() {
    const ball = new THREE.SphereGeometry(1, 20, 14);
    this.look = new THREE.InstancedBufferAttribute(new Float32Array(EYES * 4), 4);   // look x, look y, upper lid 1 open .. -1 shut, lower lid -1 open .. 1
    this.lid = new THREE.InstancedBufferAttribute(new Float32Array(EYES * 4), 4);    // lid colour, tilt (+ angry, - sad)
    this.kind = new THREE.InstancedBufferAttribute(new Float32Array(EYES * 2), 2);   // pupil size, dizzy 0..1
    for (const a of [this.look, this.lid, this.kind]) a.setUsage(THREE.DynamicDrawUsage);
    ball.setAttribute('aLook', this.look); ball.setAttribute('aLid', this.lid); ball.setAttribute('aKind', this.kind);
    const skin = new THREE.MeshStandardMaterial({ roughness: 0.22, metalness: 0 });
    this.clock = { value: 0 };
    skin.onBeforeCompile = (s) => {
      s.uniforms.uClock = this.clock;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aLook,aLid;attribute vec2 aKind;varying vec4 vLook,vLid;varying vec2 vKind;varying vec3 vBall;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLook=aLook;vLid=aLid;vKind=aKind;vBall=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uClock;varying vec4 vLook,vLid;varying vec2 vKind;varying vec3 vBall;')
        .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 b=normalize(vBall);
        vec3 toward=normalize(vec3(vLook.xy,1.));
        float away=acos(clamp(dot(b,toward),-1.,1.)),soft=fwidth(away)+.01;
        vec3 paint=mix(vec3(.98,.97,.94),vec3(.80,.86,.88),smoothstep(.5,1.5,away));
        vec2 on=b.xy-toward.xy;
        float swirl=.5+.5*sin(length(on)*26.-atan(on.y,on.x)-uClock*9.);
        float pupil=mix(1.-smoothstep(vKind.x-soft,vKind.x+soft,away),smoothstep(.42,.58,swirl)*step(b.z,1.)*(1.-smoothstep(.95,1.,away)),vKind.y);
        paint=mix(paint,vec3(.035,.03,.05),pupil);
        float shine=distance(on,vec2(.17,.22)*(.6+vKind.x*.5));
        paint=mix(paint,vec3(1.),(1.-smoothstep(.10,.13,shine))*(1.-vKind.y));
        float upper=b.y+vLid.w*b.x*.75-vLook.z,lower=vLook.w-b.y,edge=fwidth(b.y)+.008;
        float lids=max(smoothstep(-edge,edge,upper),smoothstep(-edge,edge,lower));
        float line=max(1.-smoothstep(.0,.10,abs(upper)),1.-smoothstep(.0,.08,abs(lower)));
        paint=mix(paint,vLid.rgb*mix(1.,.35,line),lids);
        paint=mix(paint,paint*.55,(1.-lids)*(1.-smoothstep(.0,.22,-upper)));
        diffuseColor.rgb=paint;`);
    };
    this.mesh = new THREE.InstancedMesh(ball, skin, EYES);
    this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.name = 'eyes';
    this.list = [];
  }
  add(node, side) { const eye = { node, side, look: [0, 0], open: 1, low: 0, tilt: 0, pupil: 0.62, dizzy: 0, color: new THREE.Color('#888'), show: true }; this.list.push(eye); return eye; }
  remove(eye) { const i = this.list.indexOf(eye); if (i >= 0) this.list.splice(i, 1); }
  update(time) {
    this.clock.value = time; let n = 0;
    for (const e of this.list) {
      if (!e.show || n >= EYES) continue;
      this.mesh.setMatrixAt(n, e.node.matrixWorld);
      this.look.setXYZW(n, e.look[0], e.look[1], mix(-1.05, 1.05, e.open), mix(-1.05, 0.55, e.low));
      this.lid.setXYZW(n, e.color.r, e.color.g, e.color.b, e.tilt * e.side); this.kind.setXY(n, e.pupil, e.dizzy); n++;
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = this.look.needsUpdate = this.lid.needsUpdate = this.kind.needsUpdate = true;
  }
}

const files = new Map(); let texts;
export function loadCast(names, base = './models/') {
  const loader = new GLTFLoader(), text = document.documentElement.dataset.models; // a host that serves no .glb gets all of them in one text file (tools/preview.mjs)
  const open = (n) => (text ? (texts ??= fetch(base + text).then((r) => r.json())).then((all) => loader.parseAsync(Uint8Array.from(atob(all[n]), (c) => c.charCodeAt(0)).buffer, base)) : loader.loadAsync(`${base}${n}.glb`));
  return Promise.all(names.map((n) => files.get(n) ?? files.set(n, open(n).then((g) => prepare(g.scene))).get(n)));
}
const loaded = new Map();
function prepare(scene) {
  let mesh; scene.traverse((o) => { if (o.isSkinnedMesh) mesh = o; });
  return { scene, mesh };
}
export async function readyCast(names, base) { const all = await loadCast(names, base); names.forEach((n, i) => loaded.set(n, all[i])); }

const LID = { sheep: '#b06c42', buffalo: '#565e70', donkey: '#a6acb8', dog: '#eaa05a', cat: '#f2a24d', jackal: '#d9a35c', horse: '#9a5836', duck: '#ffe08a' };

export function skinOf(tint) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.74, metalness: 0 });
  m.userData.hot = { value: 0 }; m.userData.wet = { value: 0 }; m.userData.tint = { value: new THREE.Color(tint ?? '#fff') }; m.userData.dye = { value: tint ? 1 : 0 };
  m.onBeforeCompile = (s) => {
    s.uniforms.uHot = m.userData.hot; s.uniforms.uTint = m.userData.tint; s.uniforms.uDye = m.userData.dye; s.uniforms.uWet = m.userData.wet;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 uv;varying vec2 vMask;'.replace('attribute vec2 uv;', '')).replace('#include <begin_vertex>', '#include <begin_vertex>\nvMask=uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uHot,uDye,uWet;uniform vec3 uTint;varying vec2 vMask;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      float grey=dot(diffuseColor.rgb,vec3(.3,.5,.2));
      diffuseColor.rgb=mix(diffuseColor.rgb,uTint*(.18+grey*1.25),vMask.x*uDye);
      diffuseColor.rgb*=1.-.28*uWet;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.13,.06),vMask.y*uHot*.86);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.,.12,.03)*vMask.y*uHot*uHot*.75;');
  };
  return m;
}

/** One animal on its seat. `group` looks at the pot with +Z. */
export class Animal {
  constructor(name, tint, eyes, { shadow = true } = {}) {
    const from = loaded.get(name); this.name = name; this.eyes = eyes;
    this.group = new THREE.Group(); const copy = from.scene.clone(true), bones = {}, marks = {};
    let mesh; copy.traverse((o) => { if (o.isSkinnedMesh) mesh = o; });
    const order = from.mesh.skeleton.bones.map((b) => b.name);
    copy.traverse((o) => { if (order.includes(o.name)) bones[o.name] = o; else if (/^(eye|vent)/.test(o.name)) marks[o.name] = o; });
    mesh.bind(new THREE.Skeleton(order.map((n) => bones[n]), from.mesh.skeleton.boneInverses), mesh.matrixWorld);
    mesh.material = this.skin = skinOf(tint); mesh.castShadow = shadow; mesh.receiveShadow = shadow; mesh.frustumCulled = false; this.mesh = mesh;
    this.group.add(copy); this.bones = bones; this.marks = marks; this.rest = {};
    for (const [n, b] of Object.entries(bones)) this.rest[n] = { p: b.position.clone() };
    this.pair = ['eyeL', 'eyeR'].map((n) => eyes.add(marks[n], n === 'eyeL' ? 1 : -1));
    for (const e of this.pair) { e.color.set(tint && !['sheep'].includes(name) ? tint : LID[name] ?? '#999'); }
    this.puff = new Spring(170, 11); this.squash = new Spring(210, 9); this.nod = new Spring(90, 8); this.wag = new Spring(140, 6); this.lean = new Spring(70, 8); this.pitch = new Spring(70, 8); this.jig = new Spring(260, 7);
    this.phase = Math.random() * 9; this.blink = 1 + Math.random() * 3; this.mood = {}; this.look = [0, 0]; this.state = { charge: 0, hot: 0 };
  }
  dispose() { this.pair.forEach((e) => this.eyes.remove(e)); this.skin.dispose(); this.mesh.skeleton.dispose(); }
  /** a push went out: the bottom snaps, the head is thrown */
  fire(power) { this.squash.kick(-9 - 11 * power); this.nod.kick(3 + 5 * power); this.wag.kick(9 + 16 * power); this.jig.kick(7 * power); this.feel('relief', 0.55 + power * 0.7); }
  hit(power = 1) { this.squash.kick(6 * power); this.nod.kick(-5 * power); this.jig.kick(10 * power); this.feel('ouch', 0.45 + 0.4 * power); }
  feel(mood, seconds) { this.mood = { [mood]: seconds, name: mood, left: seconds }; }
  /** state: charge 0..1.7, hot 0..1, dizzy 0..1, swim 0..1, push {x, z} (what the ring did, in the animal's frame), gaze [x, y] */
  update(dt, t) {
    const s = this.state, b = this.bones, r = this.rest, c = Math.min(1, s.charge), over = clamp(s.charge - 1), w = t * 2.1 + this.phase;
    this.mood.left -= dt; const mood = this.mood.left > 0 ? this.mood.name : null;
    const tremble = (c > 0.55 ? (c - 0.55) * 0.02 : 0) + over * 0.05, shake = Math.sin(t * 71 + this.phase) * tremble, shake2 = Math.cos(t * 57 + this.phase) * tremble;
    const puff = this.puff.step(dt, c * 0.42 + over * 0.3), sq = this.squash.step(dt), jig = this.jig.step(dt), breathe = Math.sin(w) * 0.018;
    const push = s.push ?? { x: 0, z: 0 }, lean = this.lean.step(dt, clamp(-push.x * 0.09, -0.5, 0.5)), pitch = this.pitch.step(dt, clamp(push.z * 0.07, -0.4, 0.4));
    b.butt.scale.set(1 + puff * 0.8 - sq * 0.02 + jig * 0.012, 1 + puff * 0.85 - sq * 0.02 + breathe * 0.5 - jig * 0.012, 1 + puff * 0.62 + sq * 0.045);
    b.butt.position.set(r.butt.p.x + shake + jig * 0.004, r.butt.p.y + puff * 0.12 + shake2, r.butt.p.z + sq * 0.012 - puff * 0.04);
    b.butt.rotation.set(-c * 0.16 - pitch * 0.4, 0, lean * 0.35);
    b.belly.scale.set(1 + puff * 0.5 + breathe, 1 + puff * 0.42 + breathe, 1 + puff * 0.2);
    b.chest.rotation.set(c * 0.16 + pitch * 0.5, 0, lean * 0.45); b.chest.position.y = r.chest.p.y + breathe * 0.4;
    const nod = this.nod.step(dt), gaze = s.gaze ?? [0, 0]; this.look[0] += (gaze[0] - this.look[0]) * Math.min(1, dt * 7); this.look[1] += (gaze[1] - this.look[1]) * Math.min(1, dt * 7);
    b.neck.rotation.set(c * 0.24 + nod * 0.03 + pitch * 0.5, this.look[0] * 0.4, lean * 0.5);
    b.head.rotation.set(-c * 0.18 + nod * 0.05 + Math.sin(w * 0.9) * 0.03 - this.look[1] * 0.3, this.look[0] * 0.6 + shake * 2, lean * 0.4 + Math.sin(w * 0.55) * 0.05 + shake2 * 2);
    b.head.scale.setScalar(1 + puff * 0.12);
    const wag = this.wag.step(dt), up = c * 0.9 + over * 0.35;
    b.tail1.rotation.set(up + wag * 0.05 + Math.sin(w * 1.3) * 0.06, 0, Math.sin(w * 1.7) * 0.22 + wag * 0.05 * Math.sin(t * 40)); b.tail2.rotation.set(up * 0.6 + wag * 0.04, 0, Math.sin(w * 1.7 - 0.8) * 0.3 + wag * 0.06 * Math.cos(t * 43));
    const ears = c * 0.5 + (mood === 'ouch' ? 0.5 : 0) - nod * 0.03;
    b.earL.rotation.set(ears * -0.7, 0, Math.sin(w * 1.1) * 0.06 - ears * 0.4 + jig * 0.03); b.earR.rotation.set(ears * -0.7, 0, -Math.sin(w * 1.1 + 1) * 0.06 + ears * 0.4 - jig * 0.03);
    const grip = c * 0.12; b.armL.rotation.set(grip, 0, -grip); b.armR.rotation.set(grip, 0, grip); b.legL.rotation.set(0, 0, grip * 0.8); b.legR.rotation.set(0, 0, -grip * 0.8);
    if (s.swim) { const k = t * 9 + this.phase; b.armL.rotation.x = Math.sin(k) * 1.1 - 0.7; b.armR.rotation.x = Math.sin(k + 3.1) * 1.1 - 0.7; b.legL.rotation.x = Math.sin(k + 1.5) * 0.6; b.legR.rotation.x = Math.sin(k + 4.6) * 0.6; b.head.rotation.x -= 0.35; }
    this.skin.userData.hot.value += ((s.hot ?? 0) - this.skin.userData.hot.value) * Math.min(1, dt * 9); this.skin.userData.wet.value += ((s.wet ?? 0) - this.skin.userData.wet.value) * Math.min(1, dt * 4);
    this.blink -= dt; if (this.blink < -0.13) this.blink = 1.4 + Math.random() * 3.6;
    let open = this.blink < 0 ? 0.04 : 0.82, low = 0.1, tilt = 0, pupil = 0.6, dizzy = s.dizzy ?? 0;
    if (c > 0.12) { open = mix(open, 0.44, c); low = mix(low, 0.52, c); tilt = 0.75 * c; pupil = mix(0.6, 0.42, c); }
    if (over > 0) { open = 1; low = 0; pupil = 0.26 + 0.05 * Math.sin(t * 40); tilt = -0.2; }
    if (mood === 'relief') { open = 0.5; low = 0.42; tilt = -0.45; } else if (mood === 'ouch') { open = 0.12; low = 0.4; tilt = 0.6; } else if (mood === 'fear') { open = 1; low = 0; pupil = 0.3; tilt = -0.35; } else if (mood === 'joy') { open = 0.72; low = 0.62; tilt = -0.15; } else if (mood === 'proud') { open = 0.45; low = 0.3; tilt = 0.3; }
    for (const e of this.pair) { e.look[0] = this.look[0] * 0.55 + shake * 3; e.look[1] = this.look[1] * 0.5 + 0.12; e.open = open; e.low = low; e.tilt = tilt; e.pupil = pupil; e.dizzy = dizzy; }
  }
}
