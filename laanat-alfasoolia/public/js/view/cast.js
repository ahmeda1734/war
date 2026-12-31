// The animals: one skinned mesh each, all their eyes in a single draw call, every movement made here from springs.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { dress } from './look.js';
import { STUFF } from './matter.js';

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
    this.clock = { value: 0 };
    const skin = dress(new THREE.MeshStandardMaterial({ roughness: 0.22, metalness: 0 }), 'eyes', (s) => {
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
    }, { dim: true });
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
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0 });
  m.userData.hot = { value: 0 }; m.userData.wet = { value: 0 }; m.userData.tint = { value: new THREE.Color(tint ?? '#fff') }; m.userData.dye = { value: tint ? 1 : 0 };
  return dress(m, 'skin', (s) => {
    s.uniforms.uHot = m.userData.hot; s.uniforms.uTint = m.userData.tint; s.uniforms.uDye = m.userData.dye; s.uniforms.uWet = m.userData.wet; s.uniforms.uMatter = STUFF.uMatter;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vMask;varying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMask=uv;vRest=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform mediump sampler2DArray uMatter;uniform float uHot,uDye,uWet;uniform vec3 uTint;varying vec2 vMask;varying vec3 vRest;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      float grey=dot(diffuseColor.rgb,vec3(.3,.5,.2));
      diffuseColor.rgb=mix(diffuseColor.rgb,uTint*(.18+grey*1.25),vMask.x*uDye);
      float hair=(texture(uMatter,vec3(vRest.xy*1.3+vRest.z*.7,0.)).g+texture(uMatter,vec3(vRest.zy*vec2(2.3,1.1)+.4,17.)).g)*1.19;
      diffuseColor.rgb*=mix(1.,hair,.34*(1.-uHot*vMask.y));
      diffuseColor.rgb*=1.-.30*uWet;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.11,.045),vMask.y*min(1.,uHot)*.88);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.32,max(uWet*.8,vMask.y*uHot*.7));')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.,.10,.025)*vMask.y*uHot*uHot*.8;')
      .replace('#include <opaque_fragment>', 'outgoingLight+=uHazeB*pow(1.-max(0.,dot(normalize(vViewPosition),normal)),3.)*(.16+.3*uWet)*uDim*(.35+diffuseColor.rgb);\n#include <opaque_fragment>');
  }, { dim: true });
}

/** One animal on its place of the ring. `group` looks at the pot with +Z, so its bottom is at -Z; walking the way the angles grow is towards -X. */
export class Animal {
  constructor(name, tint, eyes, { shadow = true } = {}) {
    const from = loaded.get(name); this.name = name; this.eyes = eyes;
    this.group = new THREE.Group(); const copy = from.scene.clone(true), bones = {}, marks = {};
    let mesh; copy.traverse((o) => { if (o.isSkinnedMesh) mesh = o; });
    const order = from.mesh.skeleton.bones.map((b) => b.name);
    copy.traverse((o) => { if (order.includes(o.name)) bones[o.name] = o; else if (/^(eye|vent)/.test(o.name)) marks[o.name] = o; });
    mesh.bind(new THREE.Skeleton(order.map((n) => bones[n]), from.mesh.skeleton.boneInverses), mesh.matrixWorld);
    mesh.material = this.skin = skinOf(tint); mesh.castShadow = shadow; mesh.receiveShadow = shadow; mesh.frustumCulled = false; this.mesh = mesh;
    this.group.add(copy); this.body = copy; this.bones = bones; this.marks = marks; this.rest = {};
    for (const [n, b] of Object.entries(bones)) this.rest[n] = { p: b.position.clone() };
    this.pair = ['eyeL', 'eyeR'].map((n) => eyes.add(marks[n], n === 'eyeL' ? 1 : -1));
    for (const e of this.pair) { e.color.set(tint && !['sheep'].includes(name) ? tint : LID[name] ?? '#999'); }
    this.go = new Spring(190, 17); this.puff = new Spring(170, 11); this.squash = new Spring(210, 9); this.nod = new Spring(90, 8); this.wag = new Spring(140, 6); this.lean = new Spring(70, 8); this.pitch = new Spring(70, 8); this.jig = new Spring(260, 7); this.side = new Spring(90, 11); this.feet = 0; this.gait = 0;
    this.phase = Math.random() * 9; this.blink = 1 + Math.random() * 3; this.mood = {}; this.look = [0, 0]; this.state = { on: false, heat: 0, hot: 0 };
  }
  dispose() { this.pair.forEach((e) => this.eyes.remove(e)); this.skin.dispose(); this.mesh.skeleton.dispose(); }
  /** the gas starts: the bottom snaps, the head is thrown */
  fire(power) { this.squash.kick(-9 - 11 * power); this.nod.kick(3 + 5 * power); this.wag.kick(9 + 16 * power); this.jig.kick(7 * power); if (power > 0.9) this.feel('relief', 0.5); }
  hit(power = 1) { this.squash.kick(6 * power); this.nod.kick(-5 * power); this.jig.kick(10 * power); this.feel('ouch', 0.45 + 0.4 * power); }
  feel(mood, seconds) { this.mood = { [mood]: seconds, name: mood, left: seconds }; }
  /** state: on (gas runs), heat 0..1 (1 = the bang), lock 0..1 (after it), walk (radians a second along the ring), lean -1..1, hot (what the skin shows on top),
   *  dizzy 0..1, swim 0..1, push {x, z} (what the raft did, in the animal's frame), gaze [x, y] */
  update(dt, t) {
    const s = this.state, b = this.bones, r = this.rest, go = clamp(this.go.step(dt, s.on ? 1 : 0), -0.15, 1.35), heat = clamp(s.heat ?? 0, 0, 1.15), red = clamp((heat - 0.44) / 0.5), lock = clamp(s.lock ?? 0), w = t * 2.1 + this.phase;
    this.mood.left -= dt; const mood = this.mood.left > 0 ? this.mood.name : null;
    // a fine buzz while gas runs; near the bang the whole animal shakes
    const quake = red * red * 0.06, buzz = go * 0.009, shake = Math.sin(t * 71 + this.phase) * (quake + buzz), shake2 = Math.cos(t * 57 + this.phase) * (quake + buzz), flap = go * (0.035 + 0.05 * heat) * Math.sin(t * (62 - 20 * heat) + this.phase);
    const puff = this.puff.step(dt, heat * 0.66 + Math.max(0, go) * 0.08 - lock * 0.1), sq = this.squash.step(dt), jig = this.jig.step(dt), breathe = Math.sin(w * (1 + lock * 2.4)) * (0.018 + lock * 0.03);
    const push = s.push ?? { x: 0, z: 0 }, lean = this.lean.step(dt, clamp(-push.x * 0.09, -0.5, 0.5)), pitch = this.pitch.step(dt, clamp(push.z * 0.07, -0.4, 0.4));
    // steps along the ring
    const walk = s.walk ?? 0, fast = clamp(Math.abs(walk) / 1.1); this.gait += (fast - this.gait) * Math.min(1, dt * 14); this.feet += Math.abs(walk) * dt * 7.5; const am = this.gait, foot = Math.sin(this.feet), hop = Math.abs(Math.cos(this.feet)) * am, way = Math.sign(walk || 1), over = this.side.step(dt, s.lean ?? 0);
    this.body.position.set(-over * 0.13, hop * 0.11, -go * 0.05); this.body.rotation.set(0, way * am * 0.3, over * 0.34 + foot * am * 0.11 + way * am * 0.07);
    b.butt.scale.set(1 + puff * 0.8 - sq * 0.02 + jig * 0.012 + flap, 1 + puff * 0.85 - sq * 0.02 + breathe * 0.5 - jig * 0.012 - flap * 0.8, 1 + puff * 0.62 + sq * 0.045 + go * 0.05);
    b.butt.position.set(r.butt.p.x + shake + jig * 0.004, r.butt.p.y + puff * 0.12 + shake2 + go * 0.05, r.butt.p.z + sq * 0.012 - puff * 0.04 - go * 0.05);
    b.butt.rotation.set(-go * 0.2 - red * 0.08 - pitch * 0.4, 0, lean * 0.35 + foot * am * 0.12);
    b.belly.scale.set(1 + puff * 0.4 + breathe, 1 + puff * 0.34 + breathe, 1 + puff * 0.16);
    b.chest.rotation.set(go * 0.2 + pitch * 0.5 + lock * 0.18, 0, lean * 0.45); b.chest.position.y = r.chest.p.y + breathe * 0.4;
    const nod = this.nod.step(dt), gaze = s.gaze ?? [0, 0]; this.look[0] += (gaze[0] - this.look[0]) * Math.min(1, dt * 7); this.look[1] += (gaze[1] - this.look[1]) * Math.min(1, dt * 7);
    b.neck.rotation.set(go * 0.12 - red * 0.2 + nod * 0.03 + pitch * 0.5 + lock * 0.3, this.look[0] * 0.4, lean * 0.5);
    b.head.rotation.set(-go * 0.14 - red * 0.28 + lock * 0.34 + nod * 0.05 + Math.sin(w * 0.9) * 0.03 - this.look[1] * 0.3, this.look[0] * 0.6 + shake * 2.4 - way * am * 0.2, lean * 0.4 + Math.sin(w * 0.55) * 0.05 + shake2 * 2.4 + lock * Math.sin(t * 2.6) * 0.16);
    b.head.scale.setScalar(1 + puff * 0.1);
    const wag = this.wag.step(dt), up = Math.max(0, go) * 0.75 + red * 0.5 - lock * 0.3, flag = go * Math.sin(t * 34 + this.phase) * 0.12;
    b.tail1.rotation.set(up + wag * 0.05 + Math.sin(w * 1.3) * 0.06, 0, Math.sin(w * 1.7) * 0.22 + flag + wag * 0.05 * Math.sin(t * 40)); b.tail2.rotation.set(up * 0.6 + wag * 0.04, 0, Math.sin(w * 1.7 - 0.8) * 0.3 + flag * 1.6 + wag * 0.06 * Math.cos(t * 43));
    const ears = go * 0.3 + red * 0.5 + (mood === 'ouch' ? 0.5 : 0) + lock * 0.5 - nod * 0.03;
    b.earL.rotation.set(ears * -0.7, 0, Math.sin(w * 1.1) * 0.06 - ears * 0.4 + jig * 0.03); b.earR.rotation.set(ears * -0.7, 0, -Math.sin(w * 1.1 + 1) * 0.06 + ears * 0.4 - jig * 0.03);
    const grip = go * 0.12 + red * 0.1, reach = foot * am * 0.55; b.armL.rotation.set(grip + reach * 0.4, 0, -grip - Math.max(0, reach)); b.armR.rotation.set(grip - reach * 0.4, 0, grip + Math.max(0, -reach)); b.legL.rotation.set(-reach * 0.5, 0, grip * 0.8 + Math.max(0, -reach) * 0.6); b.legR.rotation.set(reach * 0.5, 0, -grip * 0.8 - Math.max(0, reach) * 0.6);
    if (s.swim) { const k = t * 9 + this.phase; b.armL.rotation.x = Math.sin(k) * 1.1 - 0.7; b.armR.rotation.x = Math.sin(k + 3.1) * 1.1 - 0.7; b.legL.rotation.x = Math.sin(k + 1.5) * 0.6; b.legR.rotation.x = Math.sin(k + 4.6) * 0.6; b.head.rotation.x -= 0.35; }
    const glow = Math.max(s.hot ?? 0, clamp((heat - 0.3) / 0.6) * (1 - 0.14 * red * (0.5 + 0.5 * Math.sin(t * 19)))); this.skin.userData.hot.value += (glow - this.skin.userData.hot.value) * Math.min(1, dt * 12); this.skin.userData.wet.value += ((s.wet ?? 0) - this.skin.userData.wet.value) * Math.min(1, dt * 4);
    this.blink -= dt; if (this.blink < -0.13) this.blink = 1.4 + Math.random() * 3.6;
    let open = this.blink < 0 ? 0.04 : 0.82, low = 0.1, tilt = 0, pupil = 0.6; const dizzy = Math.max(s.dizzy ?? 0, lock > 0.55 ? 1 : 0);
    if (go > 0.1) { const k = Math.min(1, go); open = mix(open, 0.52, k); low = mix(low, 0.46, k); tilt = 0.6 * k; pupil = mix(0.6, 0.48, k); }
    if (red > 0.12) { open = mix(open, 1, Math.min(1, red * 1.6)); low = mix(low, 0, red); pupil = mix(pupil, 0.25 + 0.05 * Math.sin(t * 40), Math.min(1, red * 1.5)); tilt = mix(tilt, -0.25, red); }
    if (mood === 'relief') { open = 0.5; low = 0.42; tilt = -0.45; } else if (mood === 'ouch') { open = 0.12; low = 0.4; tilt = 0.6; } else if (mood === 'fear') { open = 1; low = 0; pupil = 0.3; tilt = -0.35; } else if (mood === 'joy') { open = 0.72; low = 0.62; tilt = -0.15; } else if (mood === 'proud') { open = 0.45; low = 0.3; tilt = 0.3; } else if (lock > 0 && lock <= 0.55) { open = 0.36; low = 0.2; tilt = -0.5; }
    for (const e of this.pair) { e.look[0] = this.look[0] * 0.55 + shake * 3; e.look[1] = this.look[1] * 0.5 + 0.12; e.open = open; e.low = low; e.tilt = tilt; e.pupil = pupil; e.dizzy = dizzy; }
  }
}
