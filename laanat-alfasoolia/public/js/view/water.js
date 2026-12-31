// The river's water: one ribbon that knows how far the bank is, where the water runs and how wild it is, the still water of the marsh,
// and the sheets that fall over an edge. Colour comes from the depth, light from the sky's picture, white from speed.
// Lines of foam that rise in cells are the idea of the look «Cel-shaded» of dxu/wobble-fx (MIT, see CREDITS.md), written anew for phones.
import * as THREE from 'three';
import { clamp, mix } from '../../shared/river.js';
import { dress } from './look.js';
import { ease } from './ground.js';

/** a picture that repeats without a seam: r, g = the slope of small waves, b = nearness of a cell's edge (foam), a = soft noise */
export function waveTile(size = 256, cells = 8) {
  let s = 77; const roll = () => ((s = (s * 16807) % 2147483647) / 2147483647), pts = Array.from({ length: cells * cells }, () => [roll(), roll()]), grid = (n) => Array.from({ length: n * n }, roll), g1 = grid(5), g2 = grid(11), g3 = grid(23), g4 = grid(47), fade = (t) => t * t * (3 - 2 * t);
  const soft = (g, n, u, v) => { const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), a = fade(x - i), b = fade(y - j), q = (p, r) => g[(p % n) + (r % n) * n]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; }, high = new Float32Array(size * size), data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const u = x / size, v = y / size; high[x + y * size] = soft(g1, 5, u, v) * 0.42 + soft(g2, 11, u, v) * 0.3 + soft(g3, 23, u, v) * 0.18 + soft(g4, 47, u, v) * 0.1; }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, wu = u * cells + (soft(g1, 5, u, v) - 0.5) * 1.5, wv = v * cells + (soft(g1, 5, (u + 0.37) % 1, (v + 0.71) % 1) - 0.5) * 1.5, i = Math.floor(wu), j = Math.floor(wv); let a = 9, b = 9;
    for (let q = -2; q < 3; q++) for (let r = -2; r < 3; r++) { const p = pts[(((i + q) % cells) + cells) % cells + ((((j + r) % cells) + cells) % cells) * cells], d = Math.hypot(i + q + 0.1 + 0.8 * p[0] - wu, j + r + 0.1 + 0.8 * p[1] - wv); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    const k = (x + y * size) * 4, h = (p, q) => high[((x + p) % size) + ((y + q) % size) * size]; data[k] = clamp((h(1, 0) - h(size - 1, 0)) * 11 + 0.5) * 255; data[k + 1] = clamp((h(0, 1) - h(0, size - 1)) * 11 + 0.5) * 255; data[k + 2] = clamp((b - a) * 1.5 + (soft(g3, 23, u, v) - 0.5) * 0.35) * 255; data[k + 3] = clamp((high[x + y * size] - 0.5) * 1.7 + 0.5) * 255;
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

const list0 = (chapter) => (chapter.things ?? []).filter((q) => q.k === 'boat').map((q) => q.s);
export class Water {
  constructor() {
    const col = () => ({ value: new THREE.Color() }); this.u = { uTile: { value: waveTile() }, uDeep: col(), uMid: col(), uThin: col(), uFoam: col(), uBank: col(), uRaft: { value: new THREE.Vector4(0, 0, 0, 0) }, uWhirl: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uPump: { value: [new THREE.Vector4(), new THREE.Vector4()] } };
    this.mat = dress(new THREE.MeshLambertMaterial({ color: '#fff' }), 'water', (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aWater;attribute vec4 aRun;attribute vec2 aPath;varying vec4 vWater;varying vec4 vRun;varying vec2 vPath;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWater=aWater;vRun=aRun;vPath=aPath;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uTile;uniform vec3 uDeep,uMid,uThin,uFoam,uBank;uniform vec4 uRaft,uWhirl[2],uPump[2];varying vec4 vWater;varying vec4 vRun;varying vec2 vPath;`)
        .replace('#include <color_fragment>', `
        /* vWater: metres to the bank, wildness, darkness, steepness. vRun: place on the water's skin, speed there. vPath: metres down the river and across it */
        vec2 at=vRun.xy,run=vRun.zw;float wild=vWater.y,hole=0.,arms=0.;
        for(int i=0;i<2;i++){vec4 w=uWhirl[i];if(w.z<=0.)continue;vec2 d=vWorld.xz-w.xy;float r=length(d),k=1.-smoothstep(w.z*.2,w.z,r);if(k<=0.)continue;float turn=uTime*1.5*w.w,a=k*k*2.4*w.w+turn*.0;float arm=fract(atan(d.y,d.x)/6.28318*4.+r*.36*w.w-turn*.45);arms=max(arms,(1.-smoothstep(.05,.34,abs(arm-.5)))*k*smoothstep(.12,.5,r/w.z*1.6));hole=max(hole,1.-smoothstep(.0,w.z*.42,r));float c=cos(a),n=sin(a);at=mix(at,w.xy+mat2(c,-n,n,c)*d,smoothstep(0.,.3,k));run=mix(run,vec2(d.y,-d.x)/max(r,.2)*w.w*2.2,k);wild=max(wild,k*.35);}
        for(int i=0;i<2;i++){vec4 w=uPump[i];if(w.z<=0.||w.w<=.01)continue;vec2 d=vWorld.xz-w.xy;float r=length(d),k=(1.-smoothstep(1.,w.z,r))*w.w,q=fract(r*.42+uTime*1.5);run-=d/max(r,.3)*k*3.;arms=max(arms,(1.-smoothstep(.0,.2,abs(q-.5)))*k*.75);wild=max(wild,k*.4);}
        float speed=length(run),beat=uTime*.42,pa=fract(beat),pb=fract(beat+.5),mixer=abs(pa*2.-1.);vec2 ua=at-run*(pa-.5)*2.4,ub=at-run*(pb-.5)*2.4+vec2(5.3,2.7);
        vec4 A=mix(texture2D(uTile,ua*.095+uTime*.004),texture2D(uTile,ub*.095-uTime*.003),mixer),B=mix(texture2D(uTile,ua*.27+uTime*.011),texture2D(uTile,ub*.27+uTime*.008),mixer);
        float broad=texture2D(uTile,vec2(vPath.x*.019-uTime*.012,vPath.y*.03)).a,edge=vWater.x;
        vec2 slope=((A.rg-.5)*1.15+(B.rg-.5)*.8)*(.34+.13*min(speed,4.)+wild*.9);
        float thin=1.-smoothstep(-.1,2.7,edge+(A.a-.5)*1.3);
        vec3 c=mix(uDeep,uMid,smoothstep(.25,.8,broad*.65+A.a*.35));c=mix(c,uThin,thin*.62);c=mix(c,uMid*1.18,smoothstep(.55,.95,A.a)*.35);
        float cells=max(A.b,B.b*.82),web=1.-smoothstep(.05,.3,cells-wild*.2);
        float foam=web*smoothstep(.52,.82,broad+wild*.55+min(.18,speed*.03))*(.42+wild*.6);
        /* white water: torn stripes along the way it runs */
        float flows=vPath.x-uTime*4.6;float torn=texture2D(uTile,vec2(flows*.05,vPath.y*.23)).a*.55+texture2D(uTile,vec2(flows*.12+.4,vPath.y*.52)).a*.45;
        foam=max(foam,smoothstep(1.02-wild*1.06,1.34-wild*1.06,torn+.32*B.a));if(vWater.w>.98){float down=clamp((vWater.y-.86)*7.14,0.,1.);if(torn+.3*(B.a-.5)<.40+down*.24)discard;foam=max(foam*.5,.12+.8*smoothstep(.0,.3,down));}
        float lap=edge+(B.a-.5)*.55+.1*sin(uTime*1.4+at.x*.7+at.y*.5);foam=max(foam,(1.-smoothstep(.05,.3,lap))*(.6+.4*step(.4,B.a)));foam=max(foam,(1.-smoothstep(.0,.13,abs(lap-.75-.2*sin(uTime*.7+at.y*.3))))*.38*step(.35,A.a));foam=max(foam,arms*(.5+.5*B.a));
        vec2 rd=vWorld.xz-uRaft.xy;float ring=length(rd)+(B.a-.5)*.5;foam=max(foam,uRaft.z*(1.-smoothstep(.1,.32,abs(ring-2.24-.05*sin(uTime*2.6+atan(rd.y,rd.x)*4.)))));
        c=mix(c,uDeep*.42,uRaft.z*(1.-smoothstep(1.5,2.9,length(rd-vec2(.3,.1))))*.75);c=mix(c,uDeep*.25,hole*.9);foam*=1.-hole*.8;foam=clamp(foam,0.,1.);
        diffuseColor.rgb=mix(c,uFoam*mix(vec3(.62,.80,.82),vec3(1.),smoothstep(.22,.62,B.a*.5+torn*.5+foam*.12)),foam*.94);`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nvec3 up=normalize(cross(dFdx(vWorld),dFdy(vWorld)));up*=sign(up.y+1e-4);vec3 wave=normalize(up+vec3(-slope.x,0.,-slope.y));normal=normalize((viewMatrix*vec4(normalize(mix(up,wave,.8)),0.)).xyz);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*mix(.16,.10,foam);')
        .replace('#include <opaque_fragment>', `vec3 eye=normalize(cameraPosition-vWorld),bounce=reflect(-eye,wave);bounce.y=abs(bounce.y)+.02;float glance=pow(1.-max(0.,dot(eye,wave)),4.)*.86+.035;
        vec3 seen=mix(skyAt(normalize(bounce)),uBank*(uHazeA*.5+.5),(1.-smoothstep(.3,5.,edge))*(1.-smoothstep(.12,.62,bounce.y))*.85);outgoingLight=mix(outgoingLight,seen,glance*(1.-foam)*(1.-hole));
        float sunny=pow(max(0.,dot(normalize(bounce),uSun)),420.)*1.5+pow(max(0.,dot(normalize(bounce),uSun)),48.)*.13;outgoingLight+=uHazeB*sunny*(1.-foam);
        outgoingLight*=1.-vWater.z*.93;if(uLamp.w>0.)outgoingLight+=mix(diffuseColor.rgb,vec3(.8),.25)*lampAt(vWorld)*(.6+1.6*pow(max(0.,dot(normalize(bounce),normalize(uLamp.xyz-vWorld))),6.));\n#include <opaque_fragment>`);
    }, { near: 'raft' });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.name = 'water'; this.more = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.more.receiveShadow = true; this.more.frustumCulled = false; this.more.visible = false; this.mesh.add(this.more);
  }
  colours({ deep, mid, thin, foam, bank }) { this.u.uDeep.value.set(deep); this.u.uMid.value.set(mid); this.u.uThin.value.set(thin); this.u.uFoam.value.set(foam); this.u.uBank.value.set(bank); }
  /** dark(s): 0..1, how deep in the tunnel. sheets: falling water [{ from: [x, y, z], to: [x, y, z], down, out: [x, z] }] */
  shape(river, chapter, { dark = () => 0, sheets = [], lake = null } = {}) {
    const across = 16, pos = [], water = [], run = [], path = [], index = [], f = { x: 0, y: 0 }, P = { x: 0, y: 0 }, still = new (river.constructor)({ ...chapter, things: [] }), mouths = list0(chapter), rows = this.rows = [], starts = this.starts = [], extra = []; for (let s = river.from; s <= river.to; s++) { rows.push(s); if (river.falls.some((q) => s === Math.floor(q.s))) rows.push(s + 0.12, s + 0.3, s + 0.6, s + 0.85); }
    const high = (s) => { const q = river.falls.find((w) => s > Math.floor(w.s) && s < Math.floor(w.s) + 1); if (!q) return river.high(s); const i = Math.floor(q.s), k = s - i; return mix(river.high(i), river.high(i + 1), k ** 1.9); }; // it bends over the edge
    rows.forEach((s) => {
      const h = river.half(s), hang = river.piece(s).name === 'flume' && s > 0, w = h + (hang ? 0.3 : 0.9), y = high(s), slope = (river.high(s - 1.5) - river.high(s + 1.5)) / 3, after = river.falls.reduce((m, q) => Math.max(m, s > q.s ? (1 - ease(1, 5 + q.h * 3, s - q.s)) * 0.95 : s > q.s - 1.5 ? 0.3 : 0), 0), wild = clamp(Math.max(ease(0.05, 0.17, slope) * 0.8, after, ease(2.6, 7, river.run(s)) * 0.55)), night = dark(s), sunk = lake ? ease(chapter.length, chapter.length + 16, s) : 0;
      for (let i = 0; i <= across; i++) { const k = (i / across) * 2 - 1, d = Math.sign(k) * Math.abs(k) ** 0.85 * w; river.put(s, d, P); pos.push(P.x, y, -P.y); still.flow(P.x, P.y, 0, s, f); water.push(h - Math.abs(d) + sunk * 4 + mouths.reduce((m, q) => Math.max(m, 1 - ease(1.7, 3.2, Math.abs(q - s))), 0) * 3.4, wild, night, slope); run.push(P.x, -P.y, f.x, -f.y); path.push(s, d); }
    });
    for (let r = 0; r < rows.length - 1; r++) { starts.push(index.length); for (let i = 0; i < across; i++) { const a = r * (across + 1) + i, b = a + across + 1; index.push(a, a + 1, b, a + 1, b + 1, b); } } starts.push(index.length); this.spots = lake ? [lake.near ?? river.from, 1e6] : [1e6, -1e6];
    if (lake) { const n = 12, o = pos.length / 3; for (let r = 0; r <= n; r++) for (let q = 0; q <= n; q++) { const x = mix(lake.x - lake.r, lake.x + lake.r, q / n), y = mix(lake.y - lake.r, lake.y + lake.r, r / n); pos.push(x, lake.h, -y); water.push(3.2, 0, 0, 0); run.push(x, -y, 0.12, -0.05); path.push(x, y); } for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) { const a = o + r * (n + 1) + q, b = a + n + 1; extra.push(a, a + 1, b, a + 1, b + 1, b); } }
    for (const q of sheets) { const w = river.find(q.from[0], -q.from[2]).s; this.spots = [Math.min(this.spots[0], w), Math.max(this.spots[1], w)]; const o = pos.length / 3, n = 8, [ax, ay, az] = q.from, [bx, by, bz] = q.to, l = Math.hypot(bx - ax, bz - az); for (let r = 0; r <= n; r++) { const k = r / n, out = Math.sqrt(k) * (q.throw ?? 1.6), y = k * k * q.down; for (const e of [0, 0.25, 0.5, 0.75, 1]) { const x = mix(ax, bx, e), z = mix(az, bz, e); pos.push(x + q.out[0] * out, mix(ay, by, e) - y, z + q.out[1] * out); water.push(2.4 - Math.abs(e - 0.5) * 2.4 * k, 0.86 + 0.14 * k, q.dark ?? 0, 1); run.push(e * l * 1.4 + q.from[0], y * 0.8, 0, 5.5); path.push(y, e * l + q.from[0]); } } for (let r = 0; r < n; r++) for (let e = 0; e < 4; e++) { const a = o + r * 5 + e, b = a + 5; extra.push(a, b, a + 1, a + 1, b, b + 1, a, a + 1, b, a + 1, b + 1, b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('aWater', new THREE.Float32BufferAttribute(water, 4)); g.setAttribute('aRun', new THREE.Float32BufferAttribute(run, 4)); g.setAttribute('aPath', new THREE.Float32BufferAttribute(path, 2)); g.setIndex(index); this.mesh.geometry.dispose(); this.mesh.geometry = g; const g2 = new THREE.BufferGeometry(); for (const k of Object.keys(g.attributes)) g2.setAttribute(k, g.attributes[k]); g2.setIndex(extra); this.more.geometry.dispose(); this.more.geometry = g2; this.more.visible = extra.length > 0;
    const list = chapter.things ?? [], w = chapter.pool ? [] : list.filter((q) => q.k === 'whirl'), p = list.filter((q) => q.k === 'pump'); this.pumps = p; this.u.uWhirl.value.forEach((v, i) => (w[i] ? v.set(w[i].x, -w[i].y, w[i].r, Math.sign(w[i].v)) : v.set(0, 0, 0, 0))); this.u.uPump.value.forEach((v, i) => (p[i] ? v.set(p[i].x, -p[i].y, p[i].r, 0) : v.set(0, 0, 0, 0)));
  }
  /** only the stretch the eye can see */
  show(s) { const at = (w) => { let i = 0; while (i < this.rows.length - 1 && this.rows[i] < w) i++; return i; }, a = this.starts[at(s - 34)], b = this.starts[at(s + 170)]; this.mesh.geometry.setDrawRange(a, b - a); this.more.visible = s > this.spots[0] - 170 && s < this.spots[1] + 34; }
  /** raft: its place and how high above the water; sucks: how strongly each pump works now */
  update(raft, sucks = []) { this.u.uRaft.value.set(raft.x, -raft.y, clamp(1 - raft.z * 0.8), 0); this.u.uPump.value.forEach((v, i) => { v.w = sucks[i] ?? 0; }); }
}

/** foam around everything that stands or swims in the river: a torn collar and a tail that the current draws out */
export class Collars {
  constructor(water, room = 190) {
    const g = new THREE.PlaneGeometry(2, 2); g.rotateX(-Math.PI / 2); this.info = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4); g.setAttribute('aInfo', this.info);
    this.mesh = new THREE.InstancedMesh(g, dress(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }), 'collar', (s) => {
      s.uniforms.uTile = water.u.uTile; s.uniforms.uFoam = water.u.uFoam; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aInfo;varying vec4 vInfo;varying vec2 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvInfo=aInfo;vAt=position.xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uTile;uniform vec3 uFoam;varying vec4 vInfo;varying vec2 vAt;').replace('#include <color_fragment>', `
        /* vInfo: radius, half size, strength, run of the water. -z of the sheet lies down the river */
        vec2 p=vAt*vInfo.y;float r=vInfo.x,n=texture2D(uTile,vWorld.xz*.16+vec2(uTime*.05,0.)).a,m=texture2D(uTile,vWorld.xz*.41-vec2(0.,uTime*.09)).a;float l=length(p)-r+(n-.5)*.34;
        float ring=(1.-smoothstep(.0,.18+.2*vInfo.w,l))*(.45+.55*smoothstep(.3,.55,m));float back=-p.y-r*.2,side=abs(abs(p.x)-r*(.86+back*.10))+(m-.5)*.24;float tail=step(0.,back)*(1.-smoothstep(.05,.24,side))*(1.-smoothstep(.2,1.,back/(vInfo.y*.95-r*.2)))*vInfo.w*step(.3,n);
        diffuseColor=vec4(uFoam,clamp(max(ring,tail),0.,1.)*vInfo.z*.9);if(diffuseColor.a<.02)discard;`).replace('#include <opaque_fragment>', 'outgoingLight*=uDim;\n#include <opaque_fragment>');
    }), room); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; this.room = room; this.still = []; this.o = new THREE.Object3D(); this.n = 0; this.mesh.count = 0;
  }
  set(list, river) { this.still = list.map((q) => ({ ...q, run: clamp(river.run(river.find(q.x, q.y).s) / 3, 0.15, 1) })); this.at = null; }
  begin(x, y) { this.n = 0; for (const q of this.still) if (Math.hypot(q.x - x, q.y - y) < 75) this.add(q.x, q.y, q.h, q.r, q.a, 1, q.run); }
  /** something in the water at x, y (map), the water's height there, its radius, the way the river goes */
  add(x, y, h, r, a, strength = 1, run = 0.4) { if (this.n >= this.room) return; const big = r + 1.5 + run * 2.2, o = this.o; o.position.set(x, h + 0.035, -y); o.rotation.set(0, a - Math.PI / 2, 0); o.scale.set(big, 1, big); o.updateMatrix(); this.mesh.setMatrixAt(this.n, o.matrix); this.info.setXYZW(this.n++, r, big, strength, run); }
  end() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.needsUpdate = this.info.needsUpdate = true; }
}
