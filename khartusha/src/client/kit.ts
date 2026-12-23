// Small helpers shared by everything that builds the scene: loading, materials, painted textures, shapes.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const gltf = new GLTFLoader(); gltf.setMeshoptDecoder(MeshoptDecoder);
const cache = new Map<string, Promise<THREE.Group>>();
export type Tweak = { color?: number; rough?: number; metal?: number; env?: number };
/** Some models come with glass, lacquer and the like written on them. One such thing in sight, and the whole picture is drawn a second time behind it: here it is a plain surface. */
function simple(m: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial { return (m as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial ? THREE.MeshStandardMaterial.prototype.copy.call(new THREE.MeshStandardMaterial(), m) as THREE.MeshStandardMaterial : m.clone(); }
/** How round things are turned here. What stands at the other end of the room is ten points of the picture wide and needs no hundred edges. */
let fine = 1; export function coarse<T>(k: number, f: () => T): T { const was = fine; fine = k; try { return f(); } finally { fine = was; } } const cut = (n: number, least: number) => Math.max(Math.min(n, least), Math.round(n * fine));
/** A copy of a model, standing on y = 0 and centred, with its colours pulled towards the game's palette. */
export async function model(id: string, tw: Tweak = {}): Promise<THREE.Group> {
  if (!cache.has(id)) cache.set(id, gltf.loadAsync(`models/${id}.glb`).then((g) => g.scene));
  const src = await cache.get(id)!; const o = src.clone(true); const mats = new Map<THREE.Material, THREE.Material>();
  o.traverse((n) => {
    const m = n as THREE.Mesh; if (!m.isMesh) return; m.castShadow = m.receiveShadow = true;
    const old = m.material as THREE.MeshStandardMaterial; let mat = mats.get(old) as THREE.MeshStandardMaterial | undefined;
    if (!mat) { mat = simple(old); if (tw.color !== undefined) mat.color.multiply(new THREE.Color(tw.color)); if (tw.rough !== undefined) mat.roughness *= tw.rough; if (tw.metal !== undefined) mat.metalness = tw.metal; if (tw.env !== undefined) mat.envMapIntensity = tw.env; mats.set(old, mat); }
    m.material = mat;
  });
  const box = new THREE.Box3().setFromObject(o); const c = box.getCenter(new THREE.Vector3()); o.position.set(-c.x, -box.min.y, -c.z);
  const g = new THREE.Group(); g.add(o); return g;
}
export async function rawMesh(id: string): Promise<THREE.Mesh> { const g = await gltf.loadAsync(`models/${id}.glb`); let r: THREE.Mesh | null = null; g.scene.updateMatrixWorld(true); g.scene.traverse((n) => { if ((n as THREE.Mesh).isMesh) r = n as THREE.Mesh; }); const m = r! as THREE.Mesh; m.castShadow = m.receiveShadow = true; return m; }

const tl = new THREE.TextureLoader(); const texs = new Map<string, THREE.Texture>(); interface Pic { t: THREE.Texture; here: boolean; all: THREE.Texture[] } const pics = new Map<string, Pic>();
/** One picture is loaded, and kept on the graphics card, once, however often it is laid over something. */
function picture(file: string) { let p = pics.get(file); if (!p) { const n: Pic = p = { t: null as unknown as THREE.Texture, here: false, all: [] }; pics.set(file, n); waits.push(new Promise<void>((ok) => { n.t = tl.load(`tex/${file}.webp`, () => { n.here = true; for (const t of n.all) t.needsUpdate = true; ok(); }, undefined, () => ok()); })); } return p; } const waits: Promise<unknown>[] = [];
export const texturesReady = () => Promise.all(waits);
/** Waits until every picture asked for so far is here. A cloth drawn before its picture arrives comes out black. */
export async function settled() { for (let n = -1; n !== waits.length;) { n = waits.length; await Promise.all(waits); } }
export function tex(file: string, rx = 1, ry = rx, srgb = false): THREE.Texture {
  const key = `${file}|${rx}|${ry}`; let t = texs.get(key); if (t) return t;
  const p = picture(file); t = p.t.clone(); if (!p.here) t.version = 0; p.all.push(t); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; texs.set(key, t); return t;
}
export type Pbr = { color?: number; rough?: number; metal?: number; bump?: number; map?: THREE.Texture; env?: number; ao?: number; vertexColors?: boolean; side?: THREE.Side; noMap?: boolean };
/** Poly Haven texture set as a material; `rx`,`ry` repeats per unit of uv (uv is in metres for shapes made here). */
export function pbr(id: string, rx: number, ry = rx, o: Pbr = {}): THREE.MeshStandardMaterial {
  const arm = tex(`${id}_a`, rx, ry);
  const m = new THREE.MeshStandardMaterial({ map: o.noMap ? null : (o.map ?? tex(`${id}_c`, rx, ry, true)), normalMap: tex(`${id}_n`, rx, ry), roughnessMap: arm, aoMap: arm, metalnessMap: o.metal === undefined ? arm : null, metalness: o.metal ?? 1, roughness: o.rough ?? 1, color: o.color ?? 0xffffff, envMapIntensity: o.env ?? 1, aoMapIntensity: o.ao ?? 1, vertexColors: o.vertexColors ?? false, side: o.side ?? THREE.FrontSide });
  const b = o.bump ?? 1; m.normalScale.set(b, b); return m;
}
export const flat = (color: number, rough = 0.6, metal = 0, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...o });

export function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, srgb = true): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')!, w, h); const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
/** same numbers every time, so two players see the same room */
export function dice(seed: number) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
export function grime(c: CanvasRenderingContext2D, w: number, h: number, n: number, seed: number, color = '20,14,8', maxA = 0.25, size = 0.12) {
  const r = dice(seed); for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, q = (0.15 + r()) * size * w; const g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, `rgba(${color},${r() * maxA})`); g.addColorStop(1, `rgba(${color},0)`); c.fillStyle = g; c.fillRect(x - q, y - q, q * 2, q * 2); }
}
export function specks(c: CanvasRenderingContext2D, w: number, h: number, n: number, seed: number, colors: string[], s = 2) { const r = dice(seed); for (let i = 0; i < n; i++) { c.fillStyle = colors[Math.floor(r() * colors.length)]!; c.globalAlpha = 0.1 + r() * 0.4; c.fillRect(r() * w, r() * h, 0.5 + r() * s, 0.5 + r() * s); } c.globalAlpha = 1; }

export function mesh(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0, cast = true): THREE.Mesh { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; return o; }
/** Box whose uv is in metres, so wood and brick keep their size on every part. */
export function boxGeo(w: number, h: number, d: number, shift = 0): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d); const p = g.attributes.position!, n = g.attributes.normal!, uv = g.attributes.uv!; const long = w >= h && w >= d ? 0 : h >= d ? 1 : 2;
  for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i), p.getZ(i)]; const a = Math.abs(n.getX(i)) > 0.5 ? 0 : Math.abs(n.getY(i)) > 0.5 ? 1 : 2; const rest = [0, 1, 2].filter((k) => k !== a); const u = rest.includes(long) ? long : rest[0]!; const q = rest.find((k) => k !== u)!; uv.setXY(i, v[u]! + shift, v[q]! + shift * 1.7); }
  return g;
}
export const lathe = (pts: [number, number][], seg = 48) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), cut(seg, 9));
/** Rounds a handful of profile points into a smooth turned shape. */
export const turned = (pts: [number, number][], seg = 48, n = 60) => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(cut(n, 14)).map((v) => new THREE.Vector2(Math.max(0, v.x), v.y)), cut(seg, 9));
export const tube = (pts: [number, number, number][], r: number, n = 64, seg = 10) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), cut(n, 6), r, cut(seg, 4));
/** Skin over ellipses placed along x: [x, y, half height, half width]. */
export function loft(sec: [number, number, number, number][], seg = 28, n = 40, pow = 2.4): THREE.BufferGeometry {
  const curve = (k: number) => new THREE.CatmullRomCurve3(sec.map((s, i) => new THREE.Vector3(s[k]!, i, 0)), false, 'centripetal').getPoints(n).map((v) => v.x);
  const X = curve(0), Y = curve(1), H = curve(2), W = curve(3); const p: number[] = [], uv: number[] = [], id: number[] = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= seg; j++) { const a = (j / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); p.push(X[i]!, Y[i]! + Math.sign(s) * Math.abs(s) ** (2 / pow) * H[i]!, Math.sign(c) * Math.abs(c) ** (2 / pow) * W[i]!); uv.push(X[i]!, (j / seg) * 0.15); }
  for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; id.push(a, a + 1, b, a + 1, b + 1, b); }
  for (const [i, f] of [[0, 1], [n, 0]] as const) { const c = p.length / 3; p.push(X[i]!, Y[i]!, 0); uv.push(0, 0); for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j; if (f) id.push(c, a + 1, a); else id.push(c, a, a + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(id); g.computeVertexNormals(); return g;
}
export function arch(w: number, h: number, x = 0, y = 0): THREE.Path { const r = w / 2; const p = new THREE.Path(); p.moveTo(x - r, y); p.lineTo(x - r, y + h - r * 1.15); p.quadraticCurveTo(x - r, y + h - r * 0.25, x, y + h); p.quadraticCurveTo(x + r, y + h - r * 0.25, x + r, y + h - r * 1.15); p.lineTo(x + r, y); p.closePath(); return p; }
export function put<T extends THREE.Object3D>(o: T, x: number, y: number, z: number, ry = 0, s = 1): T { o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s); return o; }

export const once = <T>(f: () => T) => { let v: T | undefined; return () => (v ??= f()); };
/** Every triangle its own flat plane, with uv in metres taken from the side it faces. */
export function facet(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = src.index ? src.toNonIndexed() : src; g.computeVertexNormals(); const p = g.attributes.position!, n = g.attributes.normal!; const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const x = Math.abs(n.getX(i)), y = Math.abs(n.getY(i)), z = Math.abs(n.getZ(i)); const v = x > y && x > z ? [p.getZ(i), p.getY(i)] : y > z ? [p.getX(i), p.getZ(i)] : [p.getX(i), p.getY(i)]; uv.set(v as [number, number], i * 2); }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
/** Tiling worn paint in a few hard-edged tones, dark to light, then the odd one out (rust, dirt). One tile is 22 cm. */
export function patina(tones: [string, string, string, string, string], seed: number, stretch: [number, number] = [1, 1], N = 256): THREE.CanvasTexture {
  const r = dice(seed); const L = 64, lat = Array.from({ length: L * L }, () => r()); const at = (x: number, y: number) => lat[(((y % L) + L) % L) * L + (((x % L) + L) % L)]!; const ease = (t: number) => t * t * (3 - 2 * t);
  const noise = (u: number, v: number, f: number, k: number) => { const X = u * f * stretch[0], Y = v * f * stretch[1]; const x = Math.floor(X), y = Math.floor(Y), a = ease(X - x), b = ease(Y - y), px = f * stretch[0], py = f * stretch[1]; const q = (i: number, j: number) => at((i % px) + k * 7, (j % py) + k * 13); return (q(x, y) * (1 - a) + q(x + 1, y) * a) * (1 - b) + (q(x, y + 1) * (1 - a) + q(x + 1, y + 1) * a) * b; };
  const rgb = tones.map((t) => [1, 3, 5].map((i) => parseInt(t.slice(i, i + 2), 16)));
  const t = paint(N, N, (c) => { const im = c.createImageData(N, N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N, v = y / N; const n = noise(u, v, 3, 1) * 0.42 + noise(u, v, 7, 2) * 0.28 + noise(u, v, 17, 3) * 0.18 + r() * 0.12; const odd = noise(u, v, 4, 5) * 0.6 + noise(u, v, 13, 6) * 0.3 + r() * 0.1; const k = odd > 0.64 ? 4 : n < 0.36 ? 0 : n < 0.50 ? 1 : n < 0.62 ? 2 : 3; const q = rgb[k]!; im.data.set([q[0]!, q[1]!, q[2]!, 255], (y * N + x) * 4); } c.putImageData(im, 0, 0); });
  t.repeat.set(1 / 0.22, 1 / 0.22); return t;
}
/** Takes the shine off everything: old things under one lamp do not sparkle. */
// bones and copies throw their shadows with a material of their own: one that has to be both is made ready again every time it changes
const bonesDark = new THREE.MeshDepthMaterial(), copiesDark = new THREE.MeshDepthMaterial();
export function matte(root: THREE.Object3D) {
  root.traverse((o) => { const q = o as THREE.Mesh; if ((o as THREE.SkinnedMesh).isSkinnedMesh) q.customDepthMaterial ??= bonesDark; else if ((o as THREE.InstancedMesh).isInstancedMesh) q.customDepthMaterial ??= copiesDark;
    const m = q.material; for (const x of Array.isArray(m) ? m : m ? [m] : []) { if (x.transparent && x.side === THREE.DoubleSide) x.forceSinglePass = true; /* or it is drawn twice, and its shader looked up each time */ const s = x as THREE.MeshPhysicalMaterial; if (!s.isMeshStandardMaterial || s.userData.matte) continue; s.userData.matte = true; const wet = s.transparent && s.opacity < 0.95; s.metalness *= 0.22; s.roughness = wet ? Math.max(s.roughness, 0.38) : 1; if (!wet && s.roughnessMap && !s.metalnessMap) s.roughnessMap = null; s.envMapIntensity = Math.min(s.envMapIntensity, wet ? 1.1 : 0.7); if (s.clearcoat) s.clearcoat = 0; s.needsUpdate = true; } });
}
