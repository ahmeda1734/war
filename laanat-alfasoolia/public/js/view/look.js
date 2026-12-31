// Light, air and colours. Every material of the game is dressed here: the same haze, the same soft film curve, the same dark in the tunnel.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = (h) => new THREE.Color(h);
/** sun: its direction on the map in degrees (0 east, 90 the way every chapter begins) and its height. `sky` is a real one, see tools/textures.py */
export const LOOKS = {
  morning: { sky: 'sky1', sun: [148, 36], light: '#ffdfae', power: 2.75, over: '#cfeef2', under: '#dcc59a', fill: 1.8, haze: ['#bcd9d3', '#ffe9bd'], thick: 0.0082, film: 0.88,
    water: { deep: '#1d6f69', mid: '#2f9a90', thin: '#7fd6c6', foam: '#f3fbf4', bank: '#5d6a45' }, soil: { wet: '#7d6245', shore: '#b3925f', dry: '#d3b27a', far: '#c8b27c', grass: '#8b9c45', stone: '#c9a878' } },
  marsh: { sky: 'sky2', sun: [28, 50], light: '#fff0cd', power: 2.7, over: '#d3f1f2', under: '#bcc78c', fill: 1.8, haze: ['#c6e4dc', '#f6f3d2'], thick: 0.0088, film: 0.88,
    water: { deep: '#1c6660', mid: '#2f948a', thin: '#8ad9bd', foam: '#f6fbef', bank: '#4b6535' }, soil: { wet: '#5f5a38', shore: '#8f8650', dry: '#a99c5c', far: '#93a158', grass: '#7f9f40', stone: '#b7a878' } },
  evening: { sky: 'sky3', sun: [172, 21], light: '#ffbe7d', power: 3.0, over: '#c3c2ee', under: '#d39c7c', fill: 1.75, haze: ['#b3a6bd', '#ffc08a'], thick: 0.0086, film: 0.9,
    water: { deep: '#1e5a66', mid: '#33858d', thin: '#86cfc4', foam: '#fff4e2', bank: '#7a4d3c' }, soil: { wet: '#6d4a3a', shore: '#9d7052', dry: '#c69066', far: '#b98563', grass: '#8f8a4c', stone: '#cf8a5c' } },
};

/** what all materials share; world.js fills it once a picture */
export const AIR = { uCam: { value: new THREE.Matrix4() }, uSun: { value: V(0, 1, 0) }, uHazeA: { value: C('#fff') }, uHazeB: { value: C('#fff') }, uThick: { value: 0.006 }, uFloor: { value: 0 }, uFilm: { value: 1 }, uClear: { value: 14 }, uDim: { value: 1 }, uTime: { value: 0 }, uPano: { value: null }, uTurn: { value: 0 }, uEye: { value: V() }, uLamp: { value: new THREE.Vector4(0, 0, 0, 0) }, uLampTint: { value: C('#ffb26b') } };
export const HEAD_V = '\nuniform mat4 uCam;varying vec3 vWorld;\n', HEAD_F = `
uniform vec3 uSun,uHazeA,uHazeB,uEye,uLampTint;uniform vec4 uLamp;uniform float uThick,uFloor,uFilm,uClear,uDim,uTime,uTurn;uniform sampler2D uPano;varying vec3 vWorld;
vec3 airAt(vec3 d){float k=max(0.,dot(normalize(vec3(d.x,0.,d.z)+1e-5),normalize(vec3(uSun.x,0.,uSun.z))));return mix(uHazeA,uHazeB,k*k*k*.9);}
vec3 hazed(vec3 c,vec3 ray){float l=length(ray),low=exp(-max(0.,vWorld.y-uFloor)*.03),x=max(0.,l-20.)*uThick,t=1.-exp(-3.2*x*x*sqrt(x)*(.4+.6*low));return mix(c,airAt(ray),t*mix(.12,1.,uDim));}
vec3 film(vec3 c){c*=uFilm;vec3 q=c*(2.2*c+.10)/(c*(2.0*c+.62)+.13);return clamp(q,0.,1.);}
vec3 skyAt(vec3 d){float u=fract(.5+(atan(-d.z,d.x)-uTurn)/6.28318),v=clamp(asin(clamp(d.y,-1.,1.))/1.5708,.012,.985);return texture2D(uPano,vec2(u,v)).rgb;}
float grain(vec2 p){return fract(52.9829189*fract(dot(floor(p),vec2(.06711056,.00583715))));}
vec3 lampAt(vec3 p){vec3 q=p-uLamp.xyz;return uLampTint*uLamp.w/(1.+dot(q,q)*.07);}
/* what stands between the eye and the raft opens like a sieve; so does what comes too near to the eye */
float hides(float clear){vec3 to=uEye-cameraPosition,ray=vWorld-cameraPosition;float l=length(to),k=dot(ray,to)/(l*l),off=length(ray-to*k);return max(1.-smoothstep(clear*.6,clear,length(ray)),(1.-smoothstep(2.5,3.7,off))*(1.-smoothstep(.76,.88,k))*smoothstep(.3,1.1,vWorld.y-uEye.y));}
`;
/** Gives a material the common air. key: one word for one meaning. near: it opens in front of the eye ('raft' = only where it hides the raft). dim: it goes dark in the tunnel (what moves; what stands there is painted dark) */
export function dress(m, key, more = null, { near = false, dim = false } = {}) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, AIR);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${HEAD_V}`).replace('#include <project_vertex>', '#include <project_vertex>\nvWorld=(uCam*mvPosition).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>${HEAD_F}`).replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>${near ? `\nif(hides(${near === 'raft' ? '.1' : 'uClear'})>grain(gl_FragCoord.xy))discard;` : ''}`)
      .replace('#include <opaque_fragment>', `${dim ? 'outgoingLight*=uDim;' : ''}${m.isMeshBasicMaterial ? '' : 'if(uLamp.w>0.)outgoingLight+=diffuseColor.rgb*lampAt(vWorld);'}\n#include <opaque_fragment>\ngl_FragColor.rgb=film(hazed(gl_FragColor.rgb,vWorld-cameraPosition));`).replace('#include <fog_fragment>', '');
    more?.(s);
  };
  m.fog = false; m.customProgramCacheKey = () => key; return m;
}
/** for the few shaders that are written from nothing: put HEAD_F in, and end with this */
export const END = '\n#include <colorspace_fragment>\n';

const pictures = new Map(), loader = new THREE.TextureLoader();
/** the panorama of a look, and the colours of its horizon away from the sun and under it */
export async function readySky(name, base) {
  if (pictures.has(name)) return pictures.get(name); const t = await loader.loadAsync(`${base}${name}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; pictures.set(name, t); return t;
}
export const skyOf = (name) => pictures.get(name) ?? null;

/** what stands on the horizon, all around: r = far away, g = nearer. Painted once for each look; its foot drowns in the mist */
function skyline(kind) {
  const W = 4096, H = 160, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); let seed = { morning: 11, marsh: 23, evening: 37 }[kind] ?? 5; const roll = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const wave = (x, a) => { let y = 0; for (const [f, h, p] of a) y += Math.sin((x / W) * Math.PI * 2 * f + p) * h; return y; };
  const palm = (x, y, h) => { g.lineWidth = Math.max(1.1, h * 0.05); const lean = (roll() - 0.5) * h * 0.16; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x, y - h * 0.5, x + lean, y - h); g.stroke(); g.lineWidth = Math.max(1, h * 0.045); for (let i = 0; i < 11; i++) { const a = (i / 10) * Math.PI * 1.16 - 0.25, l = h * (0.34 + 0.08 * Math.sin(i * 2.3)); g.beginPath(); g.moveTo(x + lean, y - h); g.quadraticCurveTo(x + lean + Math.cos(a) * l * 0.62, y - h - Math.sin(a) * l * 0.72 - h * 0.05, x + lean + Math.cos(a) * l, y - h + l * 0.2 - Math.sin(a) * l * 0.5); g.stroke(); } };
  const land = (base, a) => { g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 4) g.lineTo(x, base - wave(x, a)); g.lineTo(W, H); g.fill(); }, grove = (n, y, h, groups) => { for (let i = 0; i < n; i++) { const k = roll(); palm((Math.floor(k * groups) / groups + roll() ** 1.4 * 0.055) * W, y, h * (0.75 + roll() * 0.55)); } };
  const house = (x, y) => { const w = 12 + roll() * 20, h = 7 + roll() * 8; g.fillRect(x, y - h, w, 40); if (roll() < 0.5) g.fillRect(x + w * 0.2, y - h - 5, w * 0.35, 6); if (roll() < 0.4) { g.fillRect(x + w * 0.75, y - h - 11, 1.4, 12); g.fillRect(x + w * 0.75 - 4, y - h - 10, 9, 1.2); } };
  for (const far of [1, 0]) {
    g.fillStyle = g.strokeStyle = far ? 'rgb(255,0,0)' : 'rgb(0,255,0)';
    if (kind === 'evening') { const a = [[3, 15, 1 + far], [7, 9, 2], [13, 6, 4 + far * 2], [31, 3, 1], [57, 2, 0.4], [113, 1, 2]]; land(H - (far ? 78 : 40), a); }
    else if (kind === 'marsh') { land(H - (far ? 30 : 20), [[4, 2, 1], [23, 1.5, far], [61, 1.4, 2], [140, 1.2, 3]]); for (let i = 0; i < (far ? 320 : 460); i++) { const x = roll() * W, h = (far ? 9 : 15) + roll() * 10; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x, H - 14); g.lineTo(x + (roll() - 0.5) * 6, H - 18 - h); g.stroke(); } if (!far) for (const x of [420, 1180, 2090, 2960, 3700]) { g.beginPath(); g.ellipse(x, H - 18, 30, 24, 0, Math.PI, 0); g.fill(); for (const e of [-31, 28]) g.fillRect(x + e, H - 48, 3, 34); } grove(far ? 46 : 26, H - 22, far ? 24 : 36, 9); }
    else { land(H - (far ? 34 : 22), [[3, 3, far * 2], [11, 2, 1], [37, 1.2, 2], [90, 0.8, 1]]); grove(far ? 210 : 130, H - (far ? 30 : 20), far ? 21 : 34, far ? 17 : 11); if (far) for (const x of [420, 1510, 2640, 3480]) { for (const e of [0, 8, 16]) g.fillRect(x + e, H - 74, 1.6, 42); g.beginPath(); g.ellipse(x + 9, H - 78, 13, 8.5, 0, 0, 7); g.fill(); for (let k = 0; k < 4; k++) { const p = x + 90 + k * 82; g.lineWidth = 1.2; g.beginPath(); g.moveTo(p - 5, H - 30); g.lineTo(p, H - 88); g.lineTo(p + 5, H - 30); g.moveTo(p - 10, H - 80); g.lineTo(p + 10, H - 80); g.moveTo(p - 7, H - 72); g.lineTo(p + 7, H - 72); g.stroke(); g.lineWidth = 0.7; g.beginPath(); g.moveTo(p + 10, H - 80); g.quadraticCurveTo(p + 41, H - 71, p + 72, H - 80); g.stroke(); } } else for (let i = 0; i < 46; i++) house((Math.floor(roll() * 8) / 8 + roll() * 0.05) * W, H - 22); }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t;
}
export class Sky {
  constructor() {
    this.u = { ...AIR, uLine: { value: null }, uLift: { value: 0 } }; this.lines = new Map();
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(50, 40, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec3 vWorld;varying vec3 vDir;void main(){vDir=position;vWorld=cameraPosition+position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader: `${HEAD_F}uniform sampler2D uLine;uniform float uLift;varying vec3 vDir;void main(){vec3 d=normalize(vDir);float el=asin(d.y),az=atan(-d.z,d.x);vec3 air=airAt(d),c=skyAt(vec3(d.x,max(d.y,.02),d.z)/length(vec3(d.x,max(d.y,.02),d.z)));float s=max(0.,dot(d,uSun));c+=uHazeB*(pow(s,700.)*2.4+pow(s,40.)*.22);c=mix(c,air,1.-smoothstep(-.01,.17,el));
        vec2 at=vec2(az/6.28318+.5,(el+uLift)/.245);if(at.y>.01&&at.y<1.){vec4 l=texture2D(uLine,at);vec3 ground=uHazeA*uHazeA*vec3(.60,.72,.70);float up=smoothstep(.0,.075,el);c=mix(c,mix(air,ground,.45),l.r*up*.8);c=mix(c,mix(air,ground,.8),l.g*up*.85);}
        c=mix(air,c,smoothstep(-.012,.02,el));
        gl_FragColor=vec4(film(c),1.);${END}}` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.name = 'sky';
  }
  set(kind) { let t = this.lines.get(kind); if (!t) this.lines.set(kind, (t = skyline(kind))); this.u.uLine.value = t; this.u.uLift.value = kind === 'evening' ? 0.02 : 0.012; }
}
/** direction of the light in the world of the picture */
export const sunOf = (look) => { const [a, e] = look.sun.map((q) => (q * Math.PI) / 180); return V(Math.cos(a) * Math.cos(e), Math.sin(e), -Math.sin(a) * Math.cos(e)); };
