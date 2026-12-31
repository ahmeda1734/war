// What flies and what the water remembers: gas, steam, smoke, dust and mist are one pool of soft puffs that take the light of the sun; the
// stream that a bottom blows for as long as it is pressed; drops, leaves, feathers and sparks; rings and the wake; slippers.
// Every pool is made once and never grows. Heights are those of the world: `floor` is the water under the raft.
import * as THREE from 'three';
import { AIR, END, HEAD_F, dress } from './look.js';
import { matter } from './matter.js';
import { at, join } from './shapes.js';
import { plain } from './build.js';

const rnd = (a, b) => a + Math.random() * (b - a), list = (...h) => h.map((q) => new THREE.Color(q)), TAU = Math.PI * 2, move = (a) => a.setUsage(THREE.DynamicDrawUsage);
const TONE = {
  gas: list('#b7c64b', '#c9d265', '#a3b743'), rich: list('#c79f38', '#b58431', '#dcbc58'), milk: list('#f4f8f4', '#e4eeec'), red: list('#ff7a35', '#e5432d', '#ffb24a'), smoke: list('#4a4647', '#5e5858', '#393536'),
  steam: list('#f4f7f3', '#e4ecea'), dust: list('#cbb489', '#b59a6e', '#dcc89f'), water: list('#f0fbf8', '#c9ece6', '#a3ddd3'), sauce: list('#c9401a', '#a82c0d', '#e07a34'), bean: list('#f6e6c6'), leaf: list('#7f9f45', '#5f8a3f', '#cdb465'), feather: list('#fbf6ea', '#efe3c6'), spark: list('#ffd98a', '#ff9a3c'), wood: list('#a9825a', '#8a6540', '#c49a68'),
};
const pick = (k) => { const l = TONE[k] ?? TONE.gas; return l[Math.floor(Math.random() * l.length)]; };

/** soft puffs: each a square that looks at the eye, with a ball's light and torn by noise */
class Puffs {
  constructor(tile, room = 360) {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2); g.setIndex(q.index); g.setAttribute('position', q.attributes.position); this.at = move(new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4)); this.how = move(new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4)); this.tone = move(new THREE.InstancedBufferAttribute(new Float32Array(room * 3), 3)); g.setAttribute('aAt', this.at); g.setAttribute('aHow', this.how); g.setAttribute('aTone', this.tone); g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...AIR, uTile: tile }, vertexShader: `attribute vec4 aAt,aHow;attribute vec3 aTone;uniform vec3 uSun;varying vec2 vP;varying vec4 vHow;varying vec3 vTone,vWorld,vLight;void main(){vP=position.xy;vHow=aHow;vTone=aTone;vWorld=aAt.xyz;
      vec3 c=aAt.xyz;c+=normalize(cameraPosition-c)*aAt.w*.5;vec4 p=viewMatrix*vec4(c,1.);float k=cos(aHow.x),s=sin(aHow.x);p.xy+=mat2(k,s,-s,k)*position.xy*aAt.w;vLight=(viewMatrix*vec4(uSun,0.)).xyz;gl_Position=projectionMatrix*p;}`,
      fragmentShader: `${HEAD_F}uniform sampler2D uTile;varying vec2 vP;varying vec4 vHow;varying vec3 vTone,vLight;void main(){
        /* vHow: turn, how much is eaten away, thickness, its own piece of noise */
        float r=dot(vP,vP);if(r>1.)discard;vec2 at=vP*.16+vHow.w;float n=texture2D(uTile,at).a,m=texture2D(uTile,at*2.4+vHow.y*.06+.31).a,lump=n*.6+m*.4;float body=(1.-r)*.95+(lump-.5)*1.3-vHow.y*1.2-.1,alpha=smoothstep(0.,.45,body)*vHow.z;if(alpha<.012)discard;
        float k=cos(vHow.x),s=sin(vHow.x);vec3 N=normalize(vec3(mat2(k,s,-s,k)*(vP+(vec2(n,m)-.5)*1.2),sqrt(max(.05,1.-r))));float lit=dot(N,vLight)*.5+.5;
        vec3 c=vTone*mix(vec3(.46,.54,.58),vec3(1.28,1.2,1.06),smoothstep(.1,.9,lit*.78+lump*.28))*uDim;if(uLamp.w>0.)c+=vTone*lampAt(vWorld)*.9;gl_FragColor=vec4(film(hazed(c,vWorld-cameraPosition)),alpha);${END}}` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.room = room; this.list = [];
  }
  add(p) { if (this.list.length >= this.room) this.list.shift(); const b = { size: 0.3, grow: 1, vx: 0, vy: 0, vz: 0, drag: 2, rise: 0, spin: rnd(-1, 1), wait: 0, thick: 0.85, melt: 0.35, turn: Math.random() * TAU, seed: Math.random() * 9, far: 0, ...p }; b.all = b.left; this.list.push(b); return b; }
  update(dt, eye, way) {
    this.list = this.list.filter((b) => { if (b.wait > 0) { b.wait -= dt; return true; } b.left -= dt; if (b.left <= 0) return false; const k = Math.exp(-b.drag * dt); b.vx *= k; b.vz *= k; b.vy = b.vy * k + b.rise * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.turn += b.spin * dt; b.far = (b.x - eye.x) * way.x + (b.y - eye.y) * way.y + (b.z - eye.z) * way.z; return true; });
    this.list.sort((a, b) => b.far - a.far); let n = 0; for (const b of this.list) { if (b.wait > 0) continue; const t = 1 - b.left / b.all, q = Math.max(0, (t - b.melt) / (1 - b.melt)), s = b.size * (1 + b.grow * (1 - (1 - t) ** 2.4)) * Math.min(1, t * 14 + 0.4); this.at.setXYZW(n, b.x, b.y, b.z, s); this.how.setXYZW(n, b.turn, q * 0.95, b.thick * Math.min(1, t * 18 + 0.25) * (1 - 0.45 * q), b.seed); this.tone.setXYZ(n++, b.color.r, b.color.g, b.color.b); }
    this.mesh.geometry.instanceCount = n; this.mesh.visible = n > 0; this.at.needsUpdate = this.how.needsUpdate = this.tone.needsUpdate = true;
  }
}

/** small things that fly: 0 drops, 1 leaves and splinters, 2 lines of wind, 3 sparks. Each is stretched along its way */
class Bits {
  constructor(room = 260) {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2); g.setIndex(q.index); g.setAttribute('position', q.attributes.position); this.at = move(new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4)); this.way = move(new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4)); this.tone = move(new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4)); g.setAttribute('aAt', this.at); g.setAttribute('aWay', this.way); g.setAttribute('aTone', this.tone); g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...AIR }, vertexShader: `attribute vec4 aAt,aWay,aTone;varying vec2 vP;varying float vKind;varying vec4 vTone;varying vec3 vWorld;void main(){vP=position.xy;vKind=aWay.w;vTone=aTone;vWorld=aAt.xyz;vec4 p=viewMatrix*vec4(aAt.xyz,1.);vec2 v=(viewMatrix*vec4(aWay.xyz,0.)).xy;float l=length(v);vec2 d=l>.01?v/l:vec2(0.,1.);float far=aWay.w<.5?1.+min(l*.11,2.2):aWay.w<1.5?1.5:aWay.w<2.5?26.:1.+l*.5;p.xy+=d*position.y*aAt.w*far+vec2(-d.y,d.x)*position.x*aAt.w;gl_Position=projectionMatrix*p;}`,
      fragmentShader: `${HEAD_F}varying vec2 vP;varying float vKind;varying vec4 vTone;void main(){float r=dot(vP,vP);vec3 c=vTone.rgb;float a=vTone.a;if(vKind<.5){if(r>1.)discard;c=mix(c*.72,c*1.25,smoothstep(-.6,.5,vP.x*.4+vP.y*.6));a*=1.-smoothstep(.55,1.,r);}else if(vKind<1.5){float e=abs(vP.x)*1.5+vP.y*vP.y;if(e>1.)discard;c*=.8+.35*vP.x;}else if(vKind<2.5){a*=(1.-abs(vP.x))*(1.-vP.y*vP.y);}else{if(r>1.)discard;c*=2.2;a*=1.-r;}
        c*=vKind>2.5?1.:uDim;if(uLamp.w>0.&&vKind<2.5)c+=vTone.rgb*lampAt(vWorld);gl_FragColor=vec4(film(hazed(c,vWorld-cameraPosition)),a);${END}}` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.room = room; this.list = [];
  }
  add(p) { if (this.list.length >= this.room) this.list.shift(); const b = { kind: 0, size: 0.06, vx: 0, vy: 0, vz: 0, drag: 0.4, fall: 11, low: -99, alpha: 1, left: 1.5, ...p }; b.all = b.left; this.list.push(b); }
  update(dt, landed) {
    let n = 0; this.list = this.list.filter((b) => { b.left -= dt; if (b.left <= 0) return false; const k = Math.exp(-b.drag * dt); b.vx *= k; b.vz *= k; b.vy = b.vy * k - b.fall * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < b.low && b.vy < 0) { landed(b); return false; } const t = b.left / b.all; this.at.setXYZW(n, b.x, b.y, b.z, b.size); this.way.setXYZW(n, b.vx, b.vy, b.vz, b.kind); this.tone.setXYZW(n++, b.color.r, b.color.g, b.color.b, b.alpha * Math.min(1, t * 3) * (b.kind === 2 ? Math.min(1, (1 - t) * 5) : 1)); return true; });
    this.mesh.geometry.instanceCount = n; this.mesh.visible = n > 0; this.at.needsUpdate = this.way.needsUpdate = this.tone.needsUpdate = true;
  }
}

/** the beginning of a stream: a torn cone that stays at the bottom while it blows. Puffs carry it on */
class Jets {
  constructor(tile, room = 4) {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 1, 2, 12); q.translate(0, 0.5, 0); g.setIndex(q.index); g.setAttribute('position', q.attributes.position); this.from = move(new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4)); this.to = move(new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4)); this.tone = move(new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4)); g.setAttribute('aFrom', this.from); g.setAttribute('aTo', this.to); g.setAttribute('aTone', this.tone); g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...AIR, uTile: tile }, vertexShader: `attribute vec4 aFrom,aTo,aTone;uniform float uTime;varying vec2 vP;varying vec4 vTone;varying vec3 vWorld;varying float vFlow,vLong;void main(){float y=position.y;vP=vec2(position.x,y);vTone=aTone;vFlow=aTo.w;vLong=length(aTo.xyz);vec3 axis=aTo.xyz/max(vLong,.001),c=aFrom.xyz+aTo.xyz*y,side=normalize(cross(axis,cameraPosition-c));c+=side*sin(y*8.-uTime*31.+aFrom.x)*.05*y*vLong;c+=side*position.x*(.13+aFrom.w*(pow(y,.75)*.62+.02))*sqrt(aTo.w);c+=normalize(cameraPosition-c)*.25*y;vWorld=c;gl_Position=projectionMatrix*viewMatrix*vec4(c,1.);}`,
      fragmentShader: `${HEAD_F}uniform sampler2D uTile;varying vec2 vP;varying vec4 vTone;varying float vFlow,vLong;void main(){float run=vP.y*vLong,n=texture2D(uTile,vec2(vP.x*.10+vTone.a*.2,run*.17-uTime*1.55)).a,m=texture2D(uTile,vec2(vP.x*.24-vTone.a*.1,run*.40-uTime*2.7)).a,x=abs(vP.x);float body=1.-x*x*1.15+(n*.6+m*.4-.5)*(.5+1.1*vP.y)-pow(vP.y,2.2)*1.1,a=smoothstep(.05,.5,body)*min(1.,vFlow*1.4)*(.92-.35*vP.y);if(a<.01)discard;
        float hot=vTone.a;vec3 c=vTone.rgb*mix(vec3(.62,.68,.66),vec3(1.35,1.28,1.1),smoothstep(.2,.9,m*.7+(1.-x)*.5));vec3 fire=mix(vec3(1.5,.22,.03),vec3(1.9,1.15,.35),smoothstep(.35,.85,(1.-x)*.8+m*.4-vP.y*.5));c=mix(c*uDim,fire,hot*(1.-smoothstep(.12,.62,vP.y+n*.3)));if(uLamp.w>0.)c+=vTone.rgb*lampAt(vWorld)*.7;gl_FragColor=vec4(film(hazed(c,vWorld-cameraPosition)),a);${END}}` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.n = 0; this.room = room;
  }
  begin() { this.n = 0; }
  /** flow 0..1, heat 0..1: the share of fire at its root */
  add(x, y, z, dx, dy, dz, wide, flow, heat, color) { if (this.n >= this.room || flow < 0.02) return; const i = this.n++; this.from.setXYZW(i, x, y, z, wide); this.to.setXYZW(i, dx, dy, dz, flow); this.tone.setXYZW(i, color.r, color.g, color.b, heat); }
  end() { this.mesh.geometry.instanceCount = this.n; this.mesh.visible = this.n > 0; this.from.needsUpdate = this.to.needsUpdate = this.tone.needsUpdate = true; }
}

/** what the raft leaves behind on the water: churned white in the middle, a torn line on each side */
const LONG = 44;
class Wake {
  constructor(tile, foam) {
    const g = new THREE.BufferGeometry(), idx = []; this.pos = move(new THREE.BufferAttribute(new Float32Array(LONG * 9), 3)); this.info = move(new THREE.BufferAttribute(new Float32Array(LONG * 12), 4)); for (let i = 0; i < LONG - 1; i++) for (const k of [0, 1]) { const a = i * 3 + k; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } g.setAttribute('position', this.pos); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(LONG * 9).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('aInfo', this.info); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, dress(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), 'wake', (s) => { s.uniforms.uTile = tile; s.uniforms.uFoam = foam; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aInfo;varying vec4 vI;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvI=aInfo;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uTile;uniform vec3 uFoam;varying vec4 vI;').replace('#include <color_fragment>', `
        /* vI: how fresh, -1..1 across, metres along, how strong */
        float x=abs(vI.y),n=texture2D(uTile,vec2(vI.z*.11,vI.y*.32+.2)).a,m=texture2D(uTile,vec2(vI.z*.34+.4,vI.y*.6)).a,q=texture2D(uTile,vWorld.xz*.31).a;float line=1.-smoothstep(.0,.17,abs(x-.80+(n-.5)*.24)+(1.-vI.x)*.06);float churn=(1.-smoothstep(.05,.70,x+(q-.5)*.4))*smoothstep(.66-vI.x*.4,1.02-vI.x*.4,n*.42+m*.36+q*.26);
        float a=clamp(line*(.4+.6*smoothstep(.22,.5,m+vI.x*.25))+churn*.62,0.,1.)*vI.x*vI.w;if(a<.012)discard;diffuseColor=vec4(uFoam*mix(.86,1.,m),a*.9);`).replace('#include <opaque_fragment>', 'outgoingLight*=uDim;\n#include <opaque_fragment>'); })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.clear();
  }
  clear() { this.trail = []; this.road = 0; this.gone = 9; }
  update(dt, x, y, z, vx, vz, wet) {
    const v = Math.hypot(vx, vz), strong = wet ? Math.min(1, Math.max(0, (v - 0.9) / 3.2)) : 0; this.road += v * dt; this.gone += v * dt; const l = this.trail, a = Math.atan2(vz, vx), p = { x, y, z, a: v > 0.5 ? a : (l[0]?.a ?? a), life: 1, strong, far: this.road }; if (!l.length || this.gone > 0.5) { this.gone = 0; l.unshift(p); if (l.length > LONG) l.pop(); } else Object.assign(l[0], p);
    for (let i = 1; i < l.length; i++) l[i].life = Math.max(0, l[i].life - dt * 0.42);
    for (let i = 0; i < LONG; i++) { const q = l[Math.min(i, l.length - 1)], b = l[Math.max(0, Math.min(i, l.length - 1) - 1)], gap = i >= l.length || (i && Math.hypot(b.x - q.x, b.z - q.z) > 2.4), wide = i ? 1.75 + (1 - q.life) * 2.6 : 1.5, sx = -Math.sin(q.a) * wide, sz = Math.cos(q.a) * wide; for (let k = 0; k < 3; k++) { const e = k - 1; this.pos.setXYZ(i * 3 + k, q.x + sx * e, q.y + 0.03, q.z + sz * e); this.info.setXYZW(i * 3 + k, q.life * q.life * (3 - 2 * q.life), e, q.far, gap ? 0 : q.strong); } }
    this.pos.needsUpdate = this.info.needsUpdate = true;
  }
}

const RINGS = 80;
export class Effects {
  /** water: the river's water, whose noise and foam are used here too */
  constructor(scene, water) {
    const tile = water.u.uTile, foam = water.u.uFoam; this.floor = 0; this.puffs = new Puffs(tile); this.bits = new Bits(); this.jets = new Jets(tile); this.wake = new Wake(tile, foam); this.rate = 1; this.flow = [0, 0, 0, 0]; this.next = [0, 0, 0, 0];
    const flat = new THREE.PlaneGeometry(2, 2); flat.rotateX(-Math.PI / 2); this.ringData = move(new THREE.InstancedBufferAttribute(new Float32Array(RINGS * 4), 4)); this.ringTint = new THREE.InstancedBufferAttribute(new Float32Array(RINGS * 3), 3); flat.setAttribute('aRing', this.ringData); flat.setAttribute('aTint', this.ringTint);
    this.rings = new THREE.InstancedMesh(flat, dress(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }), 'ring', (s) => { s.uniforms.uTile = tile; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aRing;attribute vec3 aTint;varying vec2 vP;varying vec4 vR;varying vec3 vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position.xz;vR=aRing;vT=aTint;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uTile;varying vec2 vP;varying vec4 vR;varying vec3 vT;').replace('#include <color_fragment>', 'float n=texture2D(uTile,vWorld.xz*.21+vR.z).a-.5,w=length(vP)+n*.13,e=fwidth(w)+.01,edge=(1.-smoothstep(.94-e,.94+e,w))*smoothstep(.94-vR.y*2.2,.94-vR.y*.3,w)*(.55+.9*step(-.12,n));diffuseColor=vec4(vT,min(1.,edge)*vR.x);if(diffuseColor.a<.01)discard;').replace('#include <opaque_fragment>', 'outgoingLight*=uDim;\n#include <opaque_fragment>'); }), RINGS); this.rings.frustumCulled = false; this.rings.renderOrder = 2; this.ringList = Array.from({ length: RINGS }, () => ({ left: 0 })); this.ringNext = 0;
    const sole = new THREE.Shape(); sole.moveTo(-0.16, -0.42); sole.bezierCurveTo(-0.3, -0.1, -0.16, 0.05, -0.2, 0.25); sole.bezierCurveTo(-0.22, 0.55, 0.24, 0.55, 0.22, 0.2); sole.bezierCurveTo(0.2, 0, 0.26, -0.15, 0.16, -0.42); sole.bezierCurveTo(0.08, -0.55, -0.08, -0.55, -0.16, -0.42);
    const base = new THREE.ExtrudeGeometry(sole, { depth: 0.09, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }); base.rotateX(-Math.PI / 2); this.slipper = new THREE.InstancedMesh(join([plain(base, '#d8432e'), plain(at(new THREE.TorusGeometry(0.2, 0.05, 6, 12, Math.PI), 0, 0.08, -0.14), '#f3e6cd')]), matter({ near: false, dim: true }), 10); this.slipper.count = 0; this.slipper.frustumCulled = false; this.slipper.castShadow = true; this.shoes = [];
    this.o = new THREE.Object3D(); this.eye = new THREE.Vector3(); this.way = new THREE.Vector3(); scene.add(this.puffs.mesh, this.bits.mesh, this.jets.mesh, this.wake.mesh, this.rings, this.slipper);
  }
  // ---- gas ---------------------------------------------------------------------------------------------------------------
  #kind(kind, heat) { return kind === 'laban' ? 'milk' : kind === 'radish' || kind === 'rocket' || kind === 'rapid' ? 'rich' : heat > 0.72 && Math.random() < (heat - 0.6) ? 'red' : heat > 0.5 && Math.random() < 0.5 ? 'rich' : 'gas'; }
  /** every picture, for every seat: gas that runs for as long as it is pressed. a = where to (radians on the map), power 0..2, base = the raft's own speed {x, z} */
  stream(i, on, dt, x, y, z, a, { power = 1, heat = 0, kind = '', base = { x: 0, z: 0 } } = {}) {
    this.flow[i] += ((on ? 1 : 0) - this.flow[i]) * (1 - Math.exp(-dt * (on ? 26 : 11))); const f = this.flow[i], dx = Math.cos(a), dz = -Math.sin(a), hot = Math.max(0, (heat - 0.5) * 2); if (f < 0.02) return; const tone = kind === 'laban' ? TONE.milk[0] : kind === 'radish' || kind === 'rocket' ? TONE.rich[0] : TONE.gas[1], long = (1.5 + 1.1 * power) * (0.4 + 0.6 * f); this.jets.add(x, y, z, dx * long, -0.16 * long, dz * long, 0.8 + 0.35 * power, f, Math.min(1, hot * 0.9 + (kind === 'rocket' ? 0.8 : 0)), tone); if (!on) return;
    this.next[i] -= dt * this.rate; while (this.next[i] <= 0) {
      this.next[i] += 0.026; const v = (6.5 + 4.5 * power) * rnd(0.82, 1.12), side = rnd(-1, 1) * (0.55 + 0.35 * power), k = Math.random() * 0.026; this.puffs.add({ x: x + dx * (0.35 + v * k), y: y + rnd(-0.05, 0.05) - 0.05, z: z + dz * (0.35 + v * k), vx: base.x * 0.55 + dx * v - dz * side, vz: base.z * 0.55 + dz * v + dx * side, vy: rnd(-0.6, 0.35), rise: rnd(0.7, 1.7), size: rnd(0.14, 0.21) * (0.8 + 0.3 * power), grow: rnd(2.6, 4.2), left: rnd(0.65, 1.15) * (0.8 + 0.25 * power), drag: 2.5, thick: rnd(0.6, 0.85), melt: 0.16, color: pick(this.#kind(kind, heat)) });
      if (Math.random() < 0.3) this.bits.add({ x: x + dx * (1.1 + Math.random()), y: this.floor + 0.06, z: z + dz * (1.1 + Math.random()), vx: dx * rnd(2, 6) - dz * rnd(-2, 2), vz: dz * rnd(2, 6) + dx * rnd(-2, 2), vy: rnd(1, 3.4), size: rnd(0.025, 0.055), low: this.floor, color: pick('water') }); if (Math.random() < 0.10) this.ring(x + dx * rnd(1.1, 2.3), z + dz * rnd(1.1, 2.3), { size: rnd(0.7, 1.3), from: 0.4, time: 0.55, wide: 0.12, alpha: 0.7 });
      if (hot > 0.2 && Math.random() < hot * 0.6) this.bits.add({ kind: 3, x: x + dx * 0.2, y, z: z + dz * 0.2, vx: base.x + dx * rnd(4, 10) - dz * rnd(-2.5, 2.5), vz: base.z + dz * rnd(4, 10) + dx * rnd(-2.5, 2.5), vy: rnd(-0.5, 3), size: rnd(0.018, 0.04), left: rnd(0.25, 0.6), fall: 6, drag: 1.5, color: pick('spark') });
    }
  }
  /** gas that leaves at once: the first moment of a push, a chorus, a leap */
  gas(x, y, z, a, power, kind = '', base = { x: 0, z: 0 }) {
    const dx = Math.cos(a), dz = -Math.sin(a), n = Math.round(3 + 6 * Math.min(1.8, power)); for (let i = 0; i < n; i++) { const k = (i + 0.5) / n, v = (3 + 8 * power) * (0.4 + 0.7 * k), side = rnd(-1, 1) * (0.9 + power * 1.5) * (0.4 + k); this.puffs.add({ x: x + dx * (0.15 + k * 0.4), y: y + rnd(-0.1, 0.12), z: z + dz * (0.15 + k * 0.4), vx: base.x * 0.6 + dx * v - dz * side, vz: base.z * 0.6 + dz * v + dx * side, vy: rnd(-0.2, 1.3), rise: 0.8, size: rnd(0.18, 0.28) * (0.7 + power * 0.6), grow: rnd(1.8, 2.8), left: rnd(0.7, 1.15) + power * 0.3, drag: 3.1, melt: 0.22, color: pick(this.#kind(kind, power > 1.3 ? 0.8 : 0)) }); }
    this.splash(x + dx * 0.9, z + dz * 0.9, 0.25 + power * 0.45, { dx: dx * (1 + 3 * power), dz: dz * (1 + 3 * power) });
  }
  /** the bang: flash, fire, black smoke that hangs in the air */
  burst(x, y, z, a = null, base = { x: 0, z: 0 }) {
    const out = a === null ? null : [Math.cos(a), -Math.sin(a)]; for (let i = 0; i < 16; i++) { const q = Math.random() * TAU, v = rnd(2, 9), ox = out ? out[0] * rnd(1, 7) : 0, oz = out ? out[1] * rnd(1, 7) : 0; this.puffs.add({ x, y: y + rnd(-0.1, 0.3), z, vx: base.x * 0.7 + Math.cos(q) * v * 0.6 + ox, vz: base.z * 0.7 + Math.sin(q) * v * 0.6 + oz, vy: rnd(0.4, 4), size: rnd(0.22, 0.42), grow: rnd(1.4, 2.4), left: i < 7 ? rnd(0.18, 0.36) : rnd(0.7, 1.5), drag: 3.2, rise: 1.2, thick: 0.95, melt: 0.2, color: pick(i < 7 ? 'red' : 'smoke') }); }
    for (let i = 0; i < 26; i++) { const q = Math.random() * TAU, v = rnd(3, 11); this.bits.add({ kind: 3, x, y, z, vx: base.x + Math.cos(q) * v, vz: base.z + Math.sin(q) * v, vy: rnd(1, 7), size: rnd(0.02, 0.05), left: rnd(0.3, 0.9), fall: 9, drag: 1.2, color: pick('spark') }); } for (let i = 0; i < 3; i++) this.ring(x, z, { size: 2.4 + i, time: 0.6 + i * 0.2, wait: i * 0.07, wide: 0.1 });
  }
  // ---- the air ---------------------------------------------------------------------------------------------------------------
  smoke(x, y, z, big = 1, base = { x: 0, z: 0 }) { this.puffs.add({ x: x + rnd(-0.12, 0.12), y, z: z + rnd(-0.12, 0.12), vy: rnd(0.8, 1.7), vx: base.x * 0.7 + rnd(-0.3, 0.3), vz: base.z * 0.7 + rnd(-0.3, 0.3), rise: 0.5, size: rnd(0.10, 0.16) * big, grow: 2.6, left: rnd(0.7, 1.3), drag: 1, thick: 0.75, melt: 0.2, color: pick('smoke') }); }
  confetti(x, y, z, n, tone) { for (let i = 0; i < n; i++) this.bits.add({ kind: 1, x, y: y + rnd(0, 3), z, vx: rnd(-4, 4), vz: rnd(-4, 4), vy: rnd(3, 8), fall: 4.5, drag: 1.3, size: rnd(0.07, 0.13), left: rnd(1.4, 2.6), color: pick(tone) }); }
  /** a tongue of fire that goes up */
  flame(x, y, z, big = 1) { this.puffs.add({ x, y, z, vy: rnd(1.1, 2.2) * (0.7 + 0.3 * big), vx: rnd(-0.3, 0.3), vz: rnd(-0.3, 0.3), size: rnd(0.2, 0.32) * big, grow: -0.45, left: rnd(0.4, 0.75), drag: 0.6, thick: 0.95, melt: 0.2, color: pick('red') }); if (Math.random() < 0.25) this.bits.add({ kind: 3, x, y: y + 0.3, z, vx: rnd(-0.7, 0.7), vz: rnd(-0.7, 0.7), vy: rnd(1.5, 3.4), fall: -0.4, size: 0.04, left: rnd(0.4, 1), color: pick('spark') }); }
  spark(x, y, z, n = 1, v = 3) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU; this.bits.add({ kind: 3, x, y, z, vx: Math.cos(a) * rnd(0.4, 1) * v, vz: Math.sin(a) * rnd(0.4, 1) * v, vy: rnd(0.4, 1.1) * v, fall: 8, size: 0.045, left: rnd(0.25, 0.6), color: pick('spark') }); } }
  steam(x, y, z, big = 1, base = { x: 0, z: 0 }) { this.puffs.add({ x, y, z, vx: base.x * 0.75, vz: base.z * 0.75, vy: rnd(0.8, 1.3), size: rnd(0.13, 0.2) * big, grow: 2.6, left: rnd(0.9, 1.5), drag: 0.6, thick: 0.38, melt: 0.12, color: pick('steam') }); }
  dust(x, y, z, n = 1) { for (let i = 0; i < n; i++) this.puffs.add({ x: x + rnd(-0.4, 0.4), y: y + rnd(-0.2, 0.3), z: z + rnd(-0.4, 0.4), vx: rnd(-1.4, 1.4), vz: rnd(-1.4, 1.4), vy: rnd(0.1, 1.2), size: rnd(0.24, 0.5), grow: 1.8, left: rnd(0.7, 1.5), drag: 1.6, thick: 0.6, melt: 0.15, color: pick('dust') }); }
  mist(x, y, z, n = 1, wide = 1) { for (let i = 0; i < n; i++) this.puffs.add({ x: x + rnd(-1, 1) * wide, y: y + rnd(-0.1, 0.4), z: z + rnd(-1, 1) * wide, vx: rnd(-1.6, 1.6), vz: rnd(-1.6, 1.6), vy: rnd(0.5, 2.6), rise: -1.2, size: rnd(0.35, 0.7), grow: 1.5, left: rnd(0.6, 1.3), drag: 1.4, thick: 0.5, melt: 0.1, color: pick('steam') }); }
  streak(x, y, z, vx, vz) { this.bits.add({ kind: 2, x, y, z, vx, vz, vy: 0, fall: 0, drag: 0, size: 0.022, left: rnd(0.35, 0.7), alpha: 0.55, color: TONE.steam[0] }); }
  // ---- the water ---------------------------------------------------------------------------------------------------------------
  splash(x, z, power = 1, { dx = 0, dz = 0, color = 'water', y = this.floor } = {}) {
    const n = Math.round((4 + 11 * power) * (0.6 + 0.4 * this.rate)); for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = rnd(0.6, 2.8) * (0.6 + power * 0.6); this.bits.add({ x: x + Math.cos(a) * 0.15, y: y + 0.06, z: z + Math.sin(a) * 0.15, vx: Math.cos(a) * v + dx * Math.random(), vz: Math.sin(a) * v + dz * Math.random(), vy: rnd(1.4, 4.4) * (0.6 + power * 0.5), size: rnd(0.025, 0.065) * (0.8 + power * 0.3), low: y, color: pick(color) }); }
    if (power > 0.6) for (let i = 0; i < Math.min(9, power * 4); i++) { const a = Math.random() * TAU, v = rnd(0.5, 2.2) * power; this.puffs.add({ x, y: y + 0.15, z, vx: Math.cos(a) * v + dx * 0.4, vz: Math.sin(a) * v + dz * 0.4, vy: rnd(1, 3.2) * (0.5 + power * 0.4), rise: -5, size: rnd(0.2, 0.34) * (0.7 + power * 0.3), grow: 1.4, left: rnd(0.4, 0.8), drag: 1.6, thick: 0.6, melt: 0.1, color: pick('water') }); }
  }
  ring(x, z, { size = 1, from = 0.3, time = 0.9, wide = 0.12, alpha = 0.9, color = '#f2fbf6', wait = 0, y = this.floor } = {}) { const i = this.ringNext, r = this.ringList[i]; Object.assign(r, { x, y, z, size, from, left: time, all: time, wide, alpha, wait, seed: Math.random() * 9 }); const c = new THREE.Color(color); this.ringTint.setXYZ(i, c.r, c.g, c.b); this.ringTint.needsUpdate = true; this.ringNext = (i + 1) % RINGS; }
  spill(x, y, z, n, base = { x: 0, z: 0 }) { for (let i = 0; i < Math.min(26, 6 + n * 260); i++) { const a = Math.random() * TAU, v = rnd(0.8, 3); this.bits.add({ x, y, z, vx: base.x + Math.cos(a) * v, vz: base.z + Math.sin(a) * v, vy: rnd(2, 4.6), size: rnd(0.035, 0.075), drag: 0.3, left: 1.8, low: this.floor, color: pick(i % 3 ? 'sauce' : 'bean') }); } }
  leaves(x, z, n = 14, kind = 'leaf', y = this.floor) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = rnd(1, 5); this.bits.add({ kind: 1, x: x + rnd(-0.6, 0.6), y: y + rnd(0.3, 1.6), z: z + rnd(-0.6, 0.6), vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rnd(1.5, 4.4), size: rnd(0.05, 0.12), left: 1.6, drag: 1.5, fall: 7, low: y, color: pick(kind) }); } }
  throwShoe(x, z, a, v, y = this.floor + 0.6) { this.shoes.push({ x, z, vx: Math.cos(a) * v, vz: -Math.sin(a) * v, t: 0, y, low: this.floor }); if (this.shoes.length > 10) this.shoes.shift(); }
  endShoe(x, z) { let best = -1, d = 9; this.shoes.forEach((s, i) => { const q = Math.hypot(s.x - x, s.z - z); if (q < d) { d = q; best = i; } }); if (best >= 0) this.shoes.splice(best, 1); }
  clear() { this.puffs.list.length = 0; this.bits.list.length = 0; this.shoes.length = 0; for (const r of this.ringList) r.left = 0; this.flow.fill(0); this.wake.clear(); }
  /** begin() before the streams of a picture, update() after them */
  begin() { this.jets.begin(); }
  update(dt, t, camera) {
    this.jets.end(); this.eye.copy(camera.position); camera.getWorldDirection(this.way); this.puffs.update(dt, this.eye, this.way); this.bits.update(dt, (b) => { if (b.kind === 0 && Math.random() < 0.3) this.ring(b.x, b.z, { size: 0.22 + b.size * 2.4, from: 0.1, time: 0.45, wide: 0.2, alpha: 0.6, y: b.low }); });
    let n = 0; const o = this.o; this.ringList.forEach((r, i) => { let s = 0, alpha = 0, wide = 0; if (r.left > 0) { if (r.wait > 0) r.wait -= dt; else { r.left -= dt; const k = 1 - Math.max(0, r.left) / r.all, q = 1 - (1 - k) ** 2; s = r.size * (r.from + (1 - r.from) * q); alpha = r.alpha * (1 - k) ** 0.8; wide = r.wide * (1 - k * 0.6); n++; } } o.position.set(r.x ?? 0, (r.y ?? 0) + 0.04, r.z ?? 0); o.rotation.set(0, 0, 0); o.scale.set(s, 1, s); o.updateMatrix(); this.rings.setMatrixAt(i, o.matrix); this.ringData.setXYZW(i, alpha, wide, r.seed ?? 0, 0); });
    if (n || this.ringBusy) { this.rings.instanceMatrix.needsUpdate = true; this.ringData.needsUpdate = true; } this.ringBusy = n > 0; this.rings.visible = n > 0;
    this.shoes = this.shoes.filter((s) => (s.t += dt) < 0.9); this.shoes.forEach((s, i) => { s.x += s.vx * dt; s.z += s.vz * dt; const k = s.t / 0.62; o.position.set(s.x, Math.max(s.low + 0.05, s.y + 1.5 * Math.sin(Math.min(1, k) * Math.PI) - k * 0.4), s.z); o.rotation.set(t * 13, s.t * 17, 0); o.scale.setScalar(1.05); o.updateMatrix(); this.slipper.setMatrixAt(i, o.matrix); }); this.slipper.count = this.shoes.length; this.slipper.visible = this.shoes.length > 0; this.slipper.instanceMatrix.needsUpdate = true;
  }
}
