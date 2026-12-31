// The land: banks that follow the river metre by metre (mud, marsh, rock walls, the hanging channel) and the country behind them.
// The banks are two ribbons of ten points a metre; the country is a coarse net that dives under the ribbons, so nothing folds in a bend.
import * as THREE from 'three';
import { clamp, mix } from '../../shared/river.js';
import { C, noise, rough } from './shapes.js';
import { dress } from './look.js';
import { STUFF, WEAR } from './matter.js';

export const ease = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const COLS = 10, NET = 3, REACH = 66, VALLEY = 27;

/** the ribbons by kind: ten points from under the water to the land, [metres beyond the water's edge, height above the water] */
const PROFILE = {
  mud(s, side) { const n = rough(s * 0.13 + side * 40, 3) - 0.5, cut = ease(0.5, 0.62, noise(s * 0.075 + 9, side * 5)), h = 0.75 + n * 0.9, a = [[-1.7, -1], [-0.75, -0.42], [-0.06, -0.03], [0.24, 0.1], [0.62, 0.28 + 0.2 * n], [1.25, 0.5 + 0.4 * n], [2.1, h], [3.2, h + 0.15 + n * 0.3], [4.4, h + 0.3 + n * 0.4], [5.7, h - 0.1]], b = [[-1.7, -1.1], [-0.6, -0.6], [0.02, -0.05], [0.1, 0.12], [0.2, h * 0.7], [0.42, h + 0.08], [1.3, h + 0.05], [2.9, h + 0.15], [4.4, h + 0.3], [5.7, h - 0.1]]; return a.map((p, i) => [mix(p[0], b[i][0], cut), mix(p[1], b[i][1], cut)]); },
  reed(s, side) { const n = rough(s * 0.2 + side * 31, 5) - 0.5; return [[-1.7, -0.9], [-0.7, -0.38], [-0.05, -0.05], [0.3, 0.03], [0.8, 0.09], [1.5, 0.13 + 0.1 * n], [2.4, 0.13 + 0.2 * n], [3.4, 0.1 + 0.35 * n], [4.6, 0.05 + 0.45 * n], [5.7, -0.4]]; },
  stone(s, side) { const top = 4.7 + 3.6 * noise(s * 0.05 + 2, side * 7 + 3), j = (h) => (noise(s * 0.31, h * 0.8 + side * 13) - 0.42) * 0.95 + (noise(s * 0.9, h * 1.9 + side * 5) - 0.5) * 0.35, e = (b, h) => Math.max(0.02, b + j(h)); return [[-0.5, -1.8], [-0.16, -0.8], [0, -0.05], [e(0.05, 0.6), top * 0.13], [e(0.2, 2), top * 0.32], [e(0.36, 3.3), top * 0.52], [e(0.5, 4.6), top * 0.74], [e(0.95, 6), top * 0.96], [2.6, top + 0.3], [5.7, top - 0.2]]; },
  quay(s, side) { const n = noise(s * 0.4, side * 3) * 0.1; return [[0, -1.5], [0, -0.6], [0.01, 0.1], [0.02, 0.62], [0.03, 1.12 + n], [0.46, 1.16 + n], [0.5, 1.02], [2.4, 1.04], [4.4, 1.05], [5.7, 0.8]]; },
  boulder(s, side) { return PROFILE.stone(s, side).map(([e, h], i) => [i > 2 ? e * 1.9 : e, i > 2 ? h * (0.3 + 0.32 * noise(s * 0.16, side * 9)) : h]); },
  /** the tunnel: a wall that bends over the water until it meets the one from the other side */
  vault(s, side, gap, half) { return [[0, -1.5], [0, -0.1], [0, 2.4], ...[0, 1, 2, 3, 4, 5, 6].map((i) => { const a = (i / 6) * Math.PI * 0.5; return [-half * (1 - Math.cos(a)), 5 + 7.4 * Math.sin(a)]; })]; },
  flume(s, side, gap) { const jag = (noise(s * 1.7, side * 3) - 0.5) * 0.34, lip = mix(0.95, -0.3 + jag * 0.4, gap); return [[0, -1.6], [0, -0.8], [0, -0.3], [0, lip * 0.72], [0.05, lip], [0.52, lip + jag * gap], [0.58, lip - 0.12], [0.58, -1.3], [0.34, -2.3], [-0.6, -2.5]]; },
};

export class Ground {
  constructor() {
    this.group = new THREE.Group(); this.grass = { value: C('#fff') }; this.stone = { value: C('#fff') }; const m = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.mat = dress(m, 'ground', (s) => {
      s.uniforms.uMatter = STUFF.uMatter; s.uniforms.uGrass = this.grass; s.uniforms.uStone = this.stone;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aMix;attribute vec4 aSteep;varying vec4 vMix;varying vec4 vSteep;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMix=aMix;vSteep=aSteep;');
      s.fragmentShader = s.fragmentShader.replace('#include <lights_lambert_pars_fragment>', `#include <lights_lambert_pars_fragment>\n${WEAR}\nuniform vec3 uGrass,uStone;varying vec4 vMix;varying vec4 vSteep;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 g=vWorld.xz;float broad=worn(g*.029,8.).g*.55+worn(g*.0083+.3,0.).g*.45;vec3 earth=worn(g*.33,0.),turf=worn(g*.4+.4,2.),wall=worn(vSteep.xy,vMix.z>1.5?6.:vMix.z>.5?5.:3.);
        float gr=smoothstep(.32,.62,vMix.x+(broad-1.)*.9+(turf.g-1.)*.12),st=smoothstep(.3,.62,vMix.y+(earth.g-1.)*.2);
        vec3 c=mix(diffuseColor.rgb*earth,uGrass*turf,gr);c=mix(c,uStone*wall,st);c*=mix(.80,1.14,smoothstep(.72,1.25,broad));c*=1.-.5*vMix.w;diffuseColor.rgb=c;float tall=mix(mix(earth.g,turf.g*.6,gr),wall.g*1.5,st);`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=lifted(normal,tall,.03);').replace('#include <opaque_fragment>', 'outgoingLight*=vSteep.z;if(uLamp.w>0.)outgoingLight+=diffuseColor.rgb*lampAt(vWorld);\n#include <opaque_fragment>').replace('film(hazed(gl_FragColor.rgb,vWorld-cameraPosition))', 'film(mix(hazed(gl_FragColor.rgb,vWorld-cameraPosition),airAt(vWorld-cameraPosition),vSteep.w))');
    }, { near: 'raft' });
  }
  clear() { for (const m of [...this.group.children]) { this.group.remove(m); m.geometry.dispose(); } }
  /** how much of each kind the bank is made of near s: smooth from one piece to the next */
  #kinds(river, chapter) {
    const n = river.n, make = () => Object.keys(PROFILE).reduce((o, k) => ({ ...o, [k]: new Float32Array(n) }), {}), raw = { '-1': make(), 1: make() }, out = { '-1': make(), 1: make() }, night = (chapter.things ?? []).find((q) => q.k === 'dark'); this.gap = { '-1': new Float32Array(n), 1: new Float32Array(n) }; this.valley = new Float32Array(n); this.night = night;
    for (let i = 0; i < n; i++) { const s = river.from + i, name = river.piece(s).name, flume = name === 'flume' && s >= 0, vault = night && s >= night.s && s <= night.s + night.len; for (const side of [-1, 1]) { const e = river.bank(s, side); raw[side][vault ? 'vault' : flume ? 'flume' : PROFILE[e] ? e : 'mud'][i] = 1; for (const q of chapter.gaps ?? []) if (q.side === side) this.gap[side][i] = Math.max(this.gap[side][i], ease(q.from - 0.6, q.from + 0.8, s) * (1 - ease(q.to - 0.8, q.to + 0.6, s))); } if (flume) this.valley[i] = 1; }
    for (const side of [-1, 1]) for (const k in out[side]) { const w = k === 'flume' || k === 'quay' ? 1 : 3; for (let i = 0; i < n; i++) { if (raw[side].vault[i]) { out[side][k][i] = raw[side][k][i]; continue; } let q = 0, c = 0; for (let j = Math.max(0, i - w); j <= Math.min(n - 1, i + w); j++) { if (raw[side].vault[j]) continue; q += raw[side][k][j]; c++; } out[side][k][i] = q / c; } }
    const v = this.valley, soft = new Float32Array(n); for (let i = 0; i < n; i++) { let q = 0, c = 0; for (let j = Math.max(0, i - 4); j <= Math.min(n - 1, i + 4); j++) { q += v[j]; c++; } soft[i] = ease(0.45, 1, q / c); } this.valley = soft; return out;
  }
  /** where a side canal crosses (the street of the boats), and where the banks sink into the big river at the end */
  #sunk(s, e) { let k = 0; for (const q of this.canals) k = Math.max(k, 1 - ease(1.7, 3, Math.abs(q - s))); return Math.max(e > 16 ? 0 : k, this.sea ? ease(this.sea - 4, this.sea + 16, s) : 0); }
  build(river, chapter, look, land) {
    this.clear(); this.river = river; this.chapter = chapter; this.canals = (chapter.things ?? []).filter((q) => q.k === 'boat').map((q) => q.s); this.sea = chapter.id === 1 ? chapter.length + 4 : 0; this.marsh = chapter.look === 'marsh' && !chapter.pool; const soil = look.soil, wet = C(soil.wet), shore = C(soil.shore), dry = C(soil.dry), far = C(soil.far), n = river.n; this.grass.value.set(soil.grass); this.stone.value.set(soil.stone); this.kinds = this.#kinds(river, chapter); this.mean = this.#land(river);
    // ---- the ribbons
    const pos = [], col = [], mixes = [], steep = [], idx = [], P = { x: 0, y: 0 }, c = C('#fff'), calm = this.calm = this.#calm(river), dark = land.dark, lamps = land.lamps, lit = (s, x, y, z) => { const d = dark(s); if (d <= 0) return 1; let k = 1 - d * 0.965; for (const l of lamps) k += l.w / (1 + ((l.x - x) ** 2 + (l.y - y) ** 2 + (l.z - z) ** 2) * 0.2); return k; };
    for (const side of [-1, 1]) {
      for (let i = 0; i < n; i++) {
        const s = river.from + i, h = river.half(s), k = this.kinds[side], water = river.high(s), land = calm[i], rows = Object.keys(PROFILE).map((name) => (k[name][i] > 0 ? [k[name][i], PROFILE[name](s, side, this.gap[side][i], h), name] : null)).filter(Boolean), sunk = this.#sunk(s, 0), vault = k.vault[i] > 0, built = vault ? 2 : k.flume[i] + k.quay[i] > 0.5 ? 1 : 0, big = vault ? 2.6 : 3.4; let run = 0, was = null;
        for (let j = 0; j < COLS; j++) {
          let e = 0, y = 0; for (const [w, p] of rows) { e += w * p[j][0]; y += w * p[j][1]; } if (sunk > 0 && j > 1) y = mix(y, -0.8 - j * 0.03, sunk); river.put(s, side * (h + e), P); const Y = mix(water, land, ease(0.2, 1.4, e) * (1 - k.flume[i])) + y; pos.push(P.x, Y, -P.y); if (was) run += Math.hypot(e - was[0], y - was[1]); was = [e, y]; steep.push(s / (built ? big : 9), built ? run / big : (y + e * 0.5) / 9, lit(s, P.x, Y, -P.y), 0);
          const up = Y - water, rock = vault ? 1 : (k.stone[i] + k.boulder[i]) * (j > 7 ? 0.55 : 1) + k.flume[i] + k.quay[i] * (j > 6 ? 0.1 : 1), g = vault ? 0 : clamp((e - 1.1) * 0.35) * (k.mud[i] * 0.85 + k.reed[i] * 1.1) + (k.stone[i] + k.boulder[i]) * (j > 7 ? 0.3 : 0) + k.quay[i] * (j > 7 ? 0.25 : 0); c.copy(wet).lerp(shore, ease(0.05, 0.6, up)).lerp(dry, ease(0.8, 3.4, e)); col.push(c.r, c.g, c.b); mixes.push(g, clamp(rock), built, clamp(1 - (up + 0.05) / 0.3) * 0.75);
        }
      }
    }
    const starts = this.starts = []; for (let i = 0; i < n - 1; i++) { starts.push(idx.length); for (const side of [-1, 1]) { if (this.kinds[side].vault[i] !== this.kinds[side].vault[i + 1]) continue; for (let j = 0; j < COLS - 1; j++) { const a = (side > 0 ? n * COLS : 0) + i * COLS + j, b = a + COLS; if (side > 0) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1); } } } starts.push(idx.length);
    this.ribbon = this.#mesh(pos, col, mixes, steep, idx, true); if (this.night) this.#hill({ shore, dry, far });
    // ---- the country behind
    const x0 = Math.min(...river.X) - REACH, x1 = Math.max(...river.X) + REACH, y0 = Math.min(...river.Y) - REACH, y1 = Math.max(...river.Y) + REACH, W = Math.ceil((x1 - x0) / NET) + 1, H = Math.ceil((y1 - y0) / NET) + 1, p2 = [], c2 = [], m2 = [], s2 = [], i2 = [], keep = new Uint8Array(W * H), high = new Float32Array(W * H), spot = new Array(W * H);
    for (let r = 0; r < H; r++) for (let q = 0; q < W; q++) { const x = x0 + q * NET, y = y0 + r * NET, o = this.#place(x, y), at = r * W + q; spot[at] = o; keep[at] = o.e < REACH && o.e > -river.half(o.s) * 0.1 - 2.2 ? 1 : 0; high[at] = o.low + (o.high - o.low) * ease(2.5, 4.9, o.e); }
    for (let r = 0; r < H; r++) for (let q = 0; q < W; q++) { const at = r * W + q, x = x0 + q * NET, y = y0 + r * NET, o = spot[at], dx = (high[r * W + Math.min(W - 1, q + 1)] - high[r * W + Math.max(0, q - 1)]) / (2 * NET), dy = (high[Math.min(H - 1, r + 1) * W + q] - high[Math.max(0, r - 1) * W + q]) / (2 * NET), slope = Math.hypot(dx, dy), n1 = rough(x * 0.07, y * 0.07); p2.push(x, high[at], -y); c.copy(dry).lerp(far, ease(8, 30, o.e)); if (o.reed > 0.4) c.lerp(wet, clamp(1 - (high[at] - o.water) / 0.3) * 0.7); c2.push(c.r, c.g, c.b); m2.push(o.mud * (0.28 + n1 * 0.75) + o.reed * 0.75 + o.stone * 0.22 * n1 * 2, clamp((slope - 0.55) * 1.7) + o.stone * 0.35, 0, o.reed * clamp(1 - (high[at] - o.water) / 0.25) * 0.5); s2.push(((x - y) * 0.7) / 9, high[at] / 9, 1, this.marsh ? 0 : ease(REACH - 26, REACH - 3, o.e)); }
    this.lines = []; this.south = y0;
    for (let r = 0; r < H; r++) for (let q = r === H - 1 ? W : 0, _ = this.lines.push(i2.length); q < W - 1; q++) { const a = r * W + q, b = a + 1, d = a + W, e = d + 1; if (keep[a] || keep[b] || keep[d] || keep[e]) { if ((q + r) % 2) i2.push(a, b, d, b, e, d); else i2.push(a, b, e, a, e, d); } }
    this.country = this.#mesh(p2, c2, m2, s2, i2, false); const sand = { wet, shore, dry }; if (chapter.pool) { this.#beach(chapter.pool[1] + 0.5, sand, 1); this.#beach(chapter.pool[0] - 0.6, sand, -1); } else if (chapter.id > 1) this.#beach(chapter.length + 9, sand, 1);
  }
  /** the mountain over the tunnel */
  #hill({ shore, dry, far }) {
    const { river, night } = this, pos = [], col = [], mixes = [], steep = [], idx = [], P = { x: 0, y: 0 }, c = C('#fff'), across = 16, n = Math.round(night.len / 2) + 1; for (let r = 0; r <= n; r++) { const s = mix(night.s - 0.1, night.s + night.len + 0.1, r / n), w = river.half(s) + 11, y0 = river.high(s); for (let q = 0; q <= across; q++) { const u = (q / across) * 2 - 1; river.put(s, u * w, P); const o = this.#place(P.x, P.y), bump = (rough(P.x * 0.09, P.y * 0.09) - 0.5) * 4.5 * clamp((r + 0.5) / 4) * clamp((n - r + 0.5) / 4), y = mix(o.high - 0.6, y0 + 15.6 + bump, 1 - Math.abs(u) ** 3); pos.push(P.x, y, -P.y); c.copy(shore).lerp(dry, clamp(1 - u * u)).lerp(far, 0.3); col.push(c.r, c.g, c.b); mixes.push(0.22 + 0.5 * rough(P.x * 0.12, P.y * 0.12) * (1 - Math.abs(u)), clamp(Math.abs(u) * 1.7 - 0.5), 0, 0); steep.push((s + u * 4) / 9, y / 9, 1, 0); } }
    for (let r = 0; r < n; r++) for (let q = 0; q < across; q++) { const a = r * (across + 1) + q, b = a + across + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } this.#mesh(pos, col, mixes, steep, idx, true);
  }
  #mesh(pos, col, mixes, steep, idx, cast) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aMix', new THREE.Float32BufferAttribute(mixes, 4)); g.setAttribute('aSteep', new THREE.Float32BufferAttribute(steep, 4)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, this.mat); m.receiveShadow = true; m.castShadow = cast; m.frustumCulled = false; m.matrixAutoUpdate = false; this.group.add(m); return m;
  }
  /** only the stretch the eye can see goes to the graphics chip: the raft is at x, y, s metres down the river, and looks along (c, q); fan: how wide */
  show(s, x, y, c, q, fan) {
    const n = this.starts.length - 1, a = clamp(Math.floor(s - this.river.from - 34), 0, n), b = clamp(Math.ceil(s - this.river.from + 170), 0, n); this.ribbon.geometry.setDrawRange(this.starts[a], this.starts[b] - this.starts[a]);
    const ys = []; for (const f of [-34, 170]) for (const e of [-1, 1]) ys.push(y + f * q + e * (16 + (f + 34) * fan) * c); const m = this.lines.length - 1, i = clamp(Math.floor((Math.min(...ys) - this.south) / NET) - 1, 0, m), k = clamp(Math.ceil((Math.max(...ys) - this.south) / NET) + 1, 0, m); this.country.geometry.setDrawRange(this.lines[i], this.lines[k] - this.lines[i]);
  }
  /** the water's height without its steps: the land beside a waterfall comes down slowly */
  #calm(river) { const n = river.n, out = new Float32Array(n), w = 5; for (let i = 0; i < n; i++) { let q = 0, c = 0; for (let j = Math.max(0, i - w); j <= Math.min(n - 1, i + w); j++) { q += river.Z[j]; c++; } out[i] = q / c; } return out; }
  /** what the river is like around a point of the country: the nearer a stretch, the more it counts */
  #land(river) {
    const step = 4, list = []; for (let i = 0; i < river.n; i += step) { const k = this.kinds[1], o = this.kinds[-1]; list.push([river.X[i], river.Y[i], river.Z[i], (k.mud[i] + o.mud[i] + k.quay[i] + o.quay[i] + k.boulder[i] + o.boulder[i]) / 2, (k.reed[i] + o.reed[i]) / 2, (k.stone[i] + o.stone[i] + k.flume[i] + o.flume[i] + k.vault[i] + o.vault[i]) / 2, this.valley[i]]); }
    return (x, y) => { let w = 0, z = 0, mud = 0, reed = 0, stone = 0, valley = 0; for (const q of list) { const d = (q[0] - x) ** 2 + (q[1] - y) ** 2 + 16, k = 1 / (d * d * d); w += k; z += k * q[2]; mud += k * q[3]; reed += k * q[4]; stone += k * q[5]; valley += k * q[6]; } return { water: z / w, mud: mud / w, reed: reed / w, stone: stone / w, valley: valley / w }; };
  }
  #place(x, y) {
    const f = this.river.find(x, y), e = Math.abs(f.d) - this.river.half(f.s), o = this.mean(x, y), n = rough(x * 0.055, y * 0.055), big = rough(x * 0.017 + 5, y * 0.017), top = 4.7 + 3.6 * noise(f.s * 0.05 + 2, Math.sign(f.d) * 7 + 3), v = ease(0.25, 0.85, o.valley);
    const mesa = big * 4, terrace = (Math.floor(mesa) + ease(0.25, 0.75, mesa % 1)) / 4, h = o.mud * (0.95 + (n - 0.42) * 2.2 * ease(4, 16, e) + ease(22, 60, e) * 5 * big) + o.reed * (0.03 + (rough(x * 0.12, y * 0.12) - 0.53) * 1.7 * ease(2.5, 8, e)) + o.stone * (top + 0.35 + (n - 0.45) * 1.6 * ease(3, 9, e) + ease(15, 34, e) * (3 + 23 * terrace));
    const sunk = Math.max(this.#sunk(f.s, e), this.marsh ? ease(REACH - 30, REACH - 9, e) : 0); return { ...o, s: f.s, d: f.d, e, high: o.water + mix(h, -1.3, sunk) * (1 - v) - v * (VALLEY - 9 * n - ease(24, 60, e) * 16 * terrace), low: o.water - 2.7 - v * VALLEY };
  }
  /** the land's height at a point of the map, for whatever stands on it */
  height(x, y) { const o = this.#place(x, y); if (o.e > 5.2) return o.high; const i = clamp(Math.round(o.s - this.river.from), 0, this.river.n - 1), side = o.d < 0 ? -1 : 1, k = this.kinds[side]; let h = 0; for (const name of Object.keys(PROFILE)) if (k[name][i] > 0) { const p = PROFILE[name](o.s, side, this.gap[side][i], this.river.half(o.s)); let j = 0; while (j < COLS - 2 && p[j + 1][0] < o.e) j++; h += k[name][i] * mix(p[j][1], p[j + 1][1], clamp((o.e - p[j][0]) / Math.max(0.01, p[j + 1][0] - p[j][0]))); } return this.calm[i] + h; }
  /** sand right across the water: the end of the way, and both ends of the quiet bay */
  #beach(from, { wet, shore, dry }, way) {
    const { river } = this, pos = [], col = [], mixes = [], steep = [], idx = [], P = { x: 0, y: 0 }, c = C('#fff'), across = 24, deep = 16, H = river.half(from) + 5.5; for (let r = 0; r <= deep; r++) for (let q = 0; q <= across; q++) { const d = mix(-H, H, q / across), k = Math.abs(d) / H, u = r / deep, ahead = u * u * 34, bay = 2.6 - (this.chapter.pool ? 11 : 6) * k * k + (noise(d * 0.4, 3) - 0.5) * 1.6; river.put(from + way * (ahead + bay), d, P); const h = -1.1 + 1.3 * ease(0, 0.42, u) + 0.75 * ease(0.3, 0.9, u) + (noise(d * 0.5, ahead * 0.3) - 0.5) * 0.18 * u; pos.push(P.x, river.high(from) + h, -P.y); c.copy(wet).lerp(shore, ease(0.0, 0.35, h)).lerp(dry, ease(0.3, 0.8, h)); col.push(c.r, c.g, c.b); mixes.push(ease(0.75, 1.2, h) * 0.3 * k, 0, 0, clamp(1 - (h + 0.05) / 0.3) * 0.75); steep.push(d / 9, ahead / 9, 1, 0); }
    for (let r = 0; r < deep; r++) for (let q = 0; q < across; q++) { const a = r * (across + 1) + q, b = a + across + 1; if (way > 0) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1); } this.#mesh(pos, col, mixes, steep, idx, false);
  }
}
