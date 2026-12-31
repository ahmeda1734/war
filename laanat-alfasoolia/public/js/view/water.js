// The river's water: one strip of mesh that knows how far the bank is and where the water runs, and one small picture of cells made here.
// The foam that rises to the surface in crisp lines is the idea of the look «Cel-shaded» of dxu/wobble-fx (MIT, see CREDITS.md), written anew for phones.
import * as THREE from 'three';
import { landing } from './shapes.js';

/** a picture that repeats without a seam: r = nearness of a cell's edge, g and a = soft noise, b = nearness of a cell's middle */
export function cellTile(size = 256, cells = 9) {
  let s = 77; const roll = () => ((s = (s * 16807) % 2147483647) / 2147483647), pts = Array.from({ length: cells * cells }, () => [roll(), roll()]), grid = (n) => Array.from({ length: n * n }, roll);
  const g1 = grid(6), g2 = grid(13), g3 = grid(27), fade = (t) => t * t * (3 - 2 * t);
  const soft = (g, n, u, v) => { const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), a = fade(x - i), b = fade(y - j), q = (p, r) => g[(p % n) + (r % n) * n]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; };
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, wu = u * cells + (soft(g1, 6, u, v) - 0.5) * 1.3, wv = v * cells + (soft(g1, 6, (u + 0.37) % 1, (v + 0.71) % 1) - 0.5) * 1.3, i = Math.floor(wu), j = Math.floor(wv); let a = 9, b = 9;
    for (let q = -2; q < 3; q++) for (let r = -2; r < 3; r++) { const p = pts[(((i + q) % cells) + cells) % cells + ((((j + r) % cells) + cells) % cells) * cells], d = Math.hypot(i + q + 0.15 + 0.7 * p[0] - wu, j + r + 0.15 + 0.7 * p[1] - wv); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    const k = (x + y * size) * 4; data[k] = Math.min(255, (b - a) * 330); data[k + 1] = 255 * (soft(g1, 6, u, v) * 0.6 + soft(g2, 13, u, v) * 0.4); data[k + 2] = Math.min(255, a * 255); data[k + 3] = 255 * (soft(g2, 13, u, v) * 0.6 + soft(g3, 27, u, v) * 0.4);
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

export class Water {
  constructor(tile) {
    this.u = { uTile: { value: tile }, uTime: { value: 0 }, uDeep: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uLight: { value: new THREE.Color() }, uFoam: { value: new THREE.Color() }, uSand: { value: new THREE.Color() }, uRaft: { value: new THREE.Vector4(0, 0, 0, 0) }, uWhirl: { value: [new THREE.Vector4(), new THREE.Vector4()] } };
    this.mat = new THREE.MeshLambertMaterial({ color: '#fff' });
    this.mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aEdge;attribute vec2 aFlow;varying float vEdge;varying vec2 vFlow;varying vec2 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEdge=aEdge;vFlow=aFlow;vAt=position.xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uTile;uniform float uTime;uniform vec3 uDeep,uMid,uLight,uFoam,uSand;uniform vec4 uRaft,uWhirl[2];varying float vEdge;varying vec2 vFlow,vAt;
      float inkLine(float v,float w){float e=fwidth(v)*1.1+.012;return 1.-smoothstep(w-e,w+e,v);}`)
        .replace('#include <color_fragment>', `
        vec2 at=vAt,run=vFlow;float spin=0.;
        for(int i=0;i<2;i++){vec4 w=uWhirl[i];if(w.z<=0.)continue;vec2 d=at-w.xy;float r=length(d),k=1.-smoothstep(w.z*.25,w.z,r);spin=max(spin,k);float a=k*k*w.w*(uTime*.55+r*.22);d=mat2(cos(a),-sin(a),sin(a),cos(a))*d;at=mix(at,w.xy+d,smoothstep(0.,.25,k));run*=1.-k;}
        float beat=uTime*.22,pa=fract(beat),pb=fract(beat+.5),mixer=abs(pa*2.-1.);
        vec2 sway=(texture2D(uTile,at*.031+uTime*.006).ga-.5)*.55;
        vec2 ua=at-run*pa*4.5+sway,ub=at-run*pb*4.5+sway+7.3;
        vec4 A=mix(texture2D(uTile,ua*.092),texture2D(uTile,ub*.092),mixer);
        vec4 B=mix(texture2D(uTile,ua*.092+vec2(.021,.034)),texture2D(uTile,ub*.092+vec2(.021,.034)),mixer);
        float broad=texture2D(uTile,at*.017-run*uTime*.004).g,fine=texture2D(uTile,at*.23+vec2(uTime*.02,-uTime*.014)).a;
        float patches=smoothstep(.42,.68,broad+(fine-.5)*.22+min(.25,length(run)*.06));
        float torn=smoothstep(.40,.60,texture2D(uTile,at*.067-run*uTime*.02+.31).a)*.55;
        float shallow=1.-smoothstep(.0,3.4,vEdge+(fine-.5)*1.1);
        vec3 c=mix(uDeep,uMid,smoothstep(.2,.75,broad*.7+A.g*.3));
        c=mix(c,uLight,shallow*.75);c=mix(c,uSand,(1.-smoothstep(-.15,.75,vEdge+(fine-.5)*.3))*.55);
        c=mix(c,uDeep*.86,inkLine(B.r+torn*.5,.14)*.3*(1.-shallow)*(.35+.65*patches));
        float lines=inkLine(A.r+torn,.05+.045*patches)*mix(.05,.6,patches*patches);
        c=mix(c,uFoam,lines);
        float e=vEdge+(fine-.5)*.7+(broad-.5)*.8,lap=fract(e*.62+uTime*.23),near=1.-smoothstep(.5,2.6,e);
        c=mix(c,uFoam,near*.8*(1.-smoothstep(.07*near,.07*near+.045,abs(lap-.5))));
        float rim=vEdge+(fine-.5)*.42+(broad-.5)*.25;c=mix(c,uFoam,.94*(1.-smoothstep(.13,.19,rim+.06*sin(uTime*1.6+at.y))));
        vec2 rd=vAt-uRaft.xy;float ring=length(rd)+(fine-.5)*.42;
        c=mix(c,uDeep*.72,(1.-smoothstep(1.7,2.75,length(rd-vec2(.25,-.2))))*.5*uRaft.z);
        c=mix(c,uFoam,uRaft.z*.9*(1.-smoothstep(.07,.13,abs(ring-2.16-.05*sin(uTime*2.3+atan(rd.y,rd.x)*3.)))));
        if(spin>0.){float r=0.;for(int i=0;i<2;i++)if(uWhirl[i].z>0.){vec2 d=vAt-uWhirl[i].xy;float q=length(d);if(q<uWhirl[i].z){float arm=fract((atan(d.y,d.x)/6.2832)*3.+q*.42*sign(uWhirl[i].w)-uTime*.55*sign(uWhirl[i].w));r=max(r,(1.-smoothstep(.10,.16,abs(arm-.5)))*(1.-smoothstep(.55,.95,q/uWhirl[i].z))*smoothstep(.1,.5,q));c=mix(c,uDeep*.6,(1.-smoothstep(.0,.5,q/uWhirl[i].z))*.7);}}c=mix(c,uFoam,r*.85);}
        float glint=smoothstep(.80,.86,A.g*.5+fine*.62)*smoothstep(.4,.9,sin(uTime*2.+vAt.x*3.+vAt.y*2.)*.5+.5);
        c+=glint*.35;
        diffuseColor.rgb=c;`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*.30;');
    };
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.name = 'water';
  }
  colours({ deep, mid, light, foam, sand }) { this.u.uDeep.value.set(deep); this.u.uMid.value.set(mid); this.u.uLight.value.set(light); this.u.uFoam.value.set(foam); this.u.uSand.value.set(sand); }
  shape(river, chapter) {
    const across = 18, rows = river.to - river.from + 1, pos = [], edge = [], flow = [], index = [], f = { x: 0, y: 0 }, calm = new (river.constructor)({ ...chapter, whirls: [] }), end = chapter.pool ? () => 1e9 : landing(river, chapter);
    for (let r = 0; r < rows; r++) { const y = river.from + r, m = river.middle(y), h = river.half(y), w = h + 2; for (let i = 0; i <= across; i++) { const k = (i / across) * 2 - 1, x = m + Math.sign(k) * Math.abs(k) ** 0.8 * w; pos.push(x, 0, -y); edge.push(Math.min(h - Math.abs(x - m), end(x) - y)); calm.flow(x, y, f); flow.push(f.x, -f.y); } }
    for (let r = 0; r < rows - 1; r++) for (let i = 0; i < across; i++) { const a = r * (across + 1) + i, b = a + across + 1; index.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1)); g.setAttribute('aFlow', new THREE.Float32BufferAttribute(flow, 2)); g.setIndex(index);
    this.mesh.geometry.dispose(); this.mesh.geometry = g; const w = chapter.pool ? [] : chapter.whirls ?? []; this.u.uWhirl.value.forEach((v, i) => (w[i] ? v.set(w[i].x, -w[i].y, w[i].r, -Math.sign(w[i].s)) : v.set(0, 0, 0, 0)));
  }
  update(t, raft) { this.u.uTime.value = t; this.u.uRaft.value.set(raft.x, -raft.y, Math.max(0, 1 - raft.z * 0.8), 0); }
}
