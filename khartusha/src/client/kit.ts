// Small helpers shared by everything that builds the scene: loading, materials, painted textures, shapes.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const gltf = new GLTFLoader(); gltf.setMeshoptDecoder(MeshoptDecoder);
const cache = new Map<string, Promise<THREE.Group>>();
export type Tweak = { color?: number; rough?: number; metal?: number; env?: number };
/** A copy of a model, standing on y = 0 and centred, with its colours pulled towards the game's palette. */
export async function model(id: string, tw: Tweak = {}): Promise<THREE.Group> {
  if (!cache.has(id)) cache.set(id, gltf.loadAsync(`models/${id}.glb`).then((g) => g.scene));
  const src = await cache.get(id)!; const o = src.clone(true); const mats = new Map<THREE.Material, THREE.Material>();
  o.traverse((n) => {
    const m = n as THREE.Mesh; if (!m.isMesh) return; m.castShadow = m.receiveShadow = true;
    const old = m.material as THREE.MeshStandardMaterial; let mat = mats.get(old) as THREE.MeshStandardMaterial | undefined;
    if (!mat) { mat = old.clone(); if (tw.color !== undefined) mat.color.multiply(new THREE.Color(tw.color)); if (tw.rough !== undefined) mat.roughness *= tw.rough; if (tw.metal !== undefined) mat.metalness = tw.metal; if (tw.env !== undefined) mat.envMapIntensity = tw.env; mats.set(old, mat); }
    m.material = mat;
  });
  const box = new THREE.Box3().setFromObject(o); const c = box.getCenter(new THREE.Vector3()); o.position.set(-c.x, -box.min.y, -c.z);
  const g = new THREE.Group(); g.add(o); return g;
}
export async function rawMesh(id: string): Promise<THREE.Mesh> { const g = await gltf.loadAsync(`models/${id}.glb`); let r: THREE.Mesh | null = null; g.scene.updateMatrixWorld(true); g.scene.traverse((n) => { if ((n as THREE.Mesh).isMesh) r = n as THREE.Mesh; }); const m = r! as THREE.Mesh; m.castShadow = m.receiveShadow = true; return m; }

const tl = new THREE.TextureLoader(); const texs = new Map<string, THREE.Texture>(); const waits: Promise<unknown>[] = [];
export const texturesReady = () => Promise.all(waits);
export function tex(file: string, rx = 1, ry = rx, srgb = false): THREE.Texture {
  const key = `${file}|${rx}|${ry}`; let t = texs.get(key); if (t) return t;
  waits.push(new Promise<void>((ok) => { t = tl.load(`tex/${file}.webp`, () => ok(), undefined, () => ok()); }));
  t!.wrapS = t!.wrapT = THREE.RepeatWrapping; t!.repeat.set(rx, ry); t!.anisotropy = 8; if (srgb) t!.colorSpace = THREE.SRGBColorSpace; texs.set(key, t!); return t!;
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
export const lathe = (pts: [number, number][], seg = 48) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
/** Rounds a handful of profile points into a smooth turned shape. */
export const turned = (pts: [number, number][], seg = 48, n = 60) => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(n).map((v) => new THREE.Vector2(Math.max(0, v.x), v.y)), seg);
export const tube = (pts: [number, number, number][], r: number, n = 64, seg = 10) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, seg);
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
