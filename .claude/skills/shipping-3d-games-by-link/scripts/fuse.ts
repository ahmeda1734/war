// Things that stand still and look alike become one thing. A phone pays for every single thing it is told to draw, however small it is.
import * as THREE from 'three';

type Mat = THREE.MeshStandardMaterial;
const MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'bumpMap', 'alphaMap'] as const;
const near = (x: number, step: number) => Math.round(x / step) * step;
const custom = (m: THREE.Material) => m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile;
/** Two materials with the same words here look the same once their colour and the repeats of their pictures are written into the shape. */
function look(m: Mat): { key: string; uv: THREE.Matrix3 | null } {
  const used = MAPS.map((k) => m[k] ?? null), first = used.find((t) => t) ?? null; for (const t of used) if (t?.matrixAutoUpdate) t.updateMatrix(); const same = used.every((t) => !t || (t.channel === 0 && t.matrix.equals(first!.matrix)));
  const std = m.isMeshStandardMaterial; const pics = used.map((t) => (t ? `${t.source.uuid}${t.wrapS}${t.wrapT}${t.colorSpace}${same ? '' : t.matrix.elements.map((x) => x.toFixed(4))}` : '-'));
  return { uv: same && first ? first.matrix : null, key: [m.type, ...pics, m.side, m.transparent, m.opacity.toFixed(2), m.depthWrite, m.blending, m.alphaTest, m.polygonOffset, m.toneMapped, m.flatShading, ...(std ? [near(m.roughness, 0.1), near(m.metalness, 0.1), m.normalMap ? near(m.normalScale.x, 0.25) : 0, near(m.envMapIntensity, 0.15), m.aoMap ? near(m.aoMapIntensity, 0.5) : 0, m.emissive.getHex() ? m.emissive.getHex() * 100 + m.emissiveIntensity : 0] : [])].join('|') };
}
const bares = new Map<string, THREE.Texture>();
/** The same picture without repeats of its own. It shares its place in the memory of the graphics card. */
function bare(t: THREE.Texture) { const k = `${t.source.uuid}${t.wrapS}${t.wrapT}${t.colorSpace}`; let b = bares.get(k); if (!b) { b = t.clone(); b.repeat.set(1, 1); b.offset.set(0, 0); b.rotation = 0; b.updateMatrix(); bares.set(k, b); } return b; }
interface Raw { p: Float32Array; n: Float32Array; uv: Float32Array; c: Float32Array | null; id: Uint32Array }
const raws = new WeakMap<THREE.BufferGeometry, Raw>();
function raw(g: THREE.BufferGeometry): Raw {
  let r = raws.get(g); if (r) return r; if (!g.attributes.normal) g.computeVertexNormals(); const N = g.attributes.position!.count; const read = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, k: number) => { const o = new Float32Array(N * k); for (let i = 0; i < N; i++) { o[i * k] = a.getX(i); o[i * k + 1] = a.getY(i); if (k > 2) o[i * k + 2] = a.getZ(i); } return o; };
  r = { p: read(g.attributes.position!, 3), n: read(g.attributes.normal!, 3), uv: g.attributes.uv ? read(g.attributes.uv, 2) : new Float32Array(N * 2), c: g.attributes.color ? read(g.attributes.color, 3) : null, id: g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: N }, (_, i) => i) }; raws.set(g, r); return r;
}
interface Piece { g: Raw; from: number; count: number; m: THREE.Matrix4; c: THREE.Color; uv: THREE.Matrix3 | null }
interface Heap { mat: Mat; bake: boolean; cast: boolean; receive: boolean; order: number; list: Piece[] }
export interface Fusing { /** what must stay by itself, because it moves, changes or is looked for by its name */ keep?: (o: THREE.Object3D) => boolean; /** things with different answers are not put together: what lies behind you need not be drawn */ part?: (middle: THREE.Vector3) => string; /** opaque things with a higher number are drawn later: what is far away comes last, so that nothing is painted twice */ order?: number }
/** Everything below `root` that does not move by itself, as few meshes as possible. `root` stays where it is. */
export function fuse<T extends THREE.Object3D>(root: T, o: Fusing = {}): T {
  root.updateWorldMatrix(true, true); const inv = root.matrixWorld.clone().invert(), heaps = new Map<string, Heap>(), gone: THREE.Mesh[] = []; const mid = new THREE.Vector3(), box = new THREE.Box3();
  const visit = (n: THREE.Object3D) => {
    if (n !== root && (!n.visible || o.keep?.(n))) return; const m = n as THREE.Mesh, many = n as THREE.InstancedMesh; for (const c of [...n.children]) visit(c); if (!m.isMesh || (n as THREE.SkinnedMesh).isSkinnedMesh) return;
    const mats = [m.material].flat() as Mat[]; if (mats.some((x) => custom(x) || !(x.isMeshStandardMaterial || (x as unknown as THREE.MeshBasicMaterial).isMeshBasicMaterial || (x as unknown as THREE.MeshLambertMaterial).isMeshLambertMaterial))) return;
    const g = raw(m.geometry), base = inv.clone().multiply(m.matrixWorld), all = many.isInstancedMesh ? Array.from({ length: many.count }, (_, i) => { const q = new THREE.Matrix4(); many.getMatrixAt(i, q); return q.premultiply(base); }) : [base]; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    const groups = Array.isArray(m.material) ? m.geometry.groups : [{ start: 0, count: g.id.length, materialIndex: 0 }];
    for (const u of groups) { const mat = mats[u.materialIndex ?? 0]; if (!mat || !mat.visible) continue; const { key, uv } = look(mat); for (const at of all) {
      const side = o.part ? o.part(box.copy(m.geometry.boundingBox!).applyMatrix4(at).getCenter(mid)) : ''; const order = mat.transparent ? m.renderOrder : m.renderOrder + (o.order ?? 0); const k = `${key}|${m.castShadow}|${m.receiveShadow}|${order}|${side}`; let h = heaps.get(k); if (!h) heaps.set(k, h = { mat, bake: !!uv, cast: m.castShadow, receive: m.receiveShadow, order, list: [] }); h.list.push({ g, from: u.start, count: Math.min(u.count, g.id.length - u.start), m: at, c: mat.color, uv }); } } gone.push(m);
  };
  visit(root); for (const m of gone) { if (m.children.length) { const stay = new THREE.Group(); stay.name = m.name; stay.position.copy(m.position); stay.quaternion.copy(m.quaternion); stay.scale.copy(m.scale); stay.add(...m.children); m.parent!.add(stay); } m.removeFromParent(); } prune(root, o.keep);
  for (const h of heaps.values()) root.add(one(h)); return root;
}
/** Groups with nothing in them any more. */
function prune(o: THREE.Object3D, keep?: (o: THREE.Object3D) => boolean) { for (const c of [...o.children]) { if (keep?.(c)) continue; prune(c, keep); if (c.type === 'Group' && !c.children.length && !c.name) o.remove(c); } }
const v = new THREE.Vector3(), M3 = new THREE.Matrix3(), t2 = new THREE.Vector2();
function one(h: Heap): THREE.Mesh {
  // only the corners that are used: a box with six materials gives a few to each
  const maps = h.list.map((q) => { const to = new Map<number, number>(); for (let i = 0; i < q.count; i++) { const k = q.g.id[q.from + i]!; if (!to.has(k)) to.set(k, to.size); } return to; }); const N = maps.reduce((s, m) => s + m.size, 0), I = h.list.reduce((s, q) => s + q.count, 0);
  const P = new Float32Array(N * 3), Nn = new Float32Array(N * 3), U = new Float32Array(N * 2), C = new Float32Array(N * 3), id = N > 65535 ? new Uint32Array(I) : new Uint16Array(I); let at = 0, e = 0;
  h.list.forEach((q, k) => {
    const to = maps[k]!, { g } = q; M3.getNormalMatrix(q.m); for (const [a, b] of to) { const i = at + b; v.fromArray(g.p, a * 3).applyMatrix4(q.m).toArray(P, i * 3); v.fromArray(g.n, a * 3).applyMatrix3(M3).normalize().toArray(Nn, i * 3); t2.fromArray(g.uv, a * 2); if (q.uv) t2.applyMatrix3(q.uv); t2.toArray(U, i * 2); C[i * 3] = q.c.r * (g.c ? g.c[a * 3]! : 1); C[i * 3 + 1] = q.c.g * (g.c ? g.c[a * 3 + 1]! : 1); C[i * 3 + 2] = q.c.b * (g.c ? g.c[a * 3 + 2]! : 1); }
    const turn = q.m.determinant() < 0; for (let i = 0; i < q.count; i += 3) { const x = at + to.get(g.id[q.from + i]!)!, y = at + to.get(g.id[q.from + i + 1]!)!, z = at + to.get(g.id[q.from + i + 2]!)!; id[e++] = x; id[e++] = turn ? z : y; id[e++] = turn ? y : z; } at += to.size;
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(id, 1));
  const m = h.mat.clone(); m.color.set(0xffffff); m.vertexColors = true; if (h.bake) for (const k of MAPS) if (m[k]) m[k] = bare(m[k]!); const o = new THREE.Mesh(g, m); o.castShadow = h.cast; o.receiveShadow = h.receive; o.renderOrder = h.order; return o;
}
