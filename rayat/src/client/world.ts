// Draws the battle: reads the simulation, never writes to it.
import * as Phaser from 'phaser';
import { BEACON, BUILDINGS, UNITS, UNIT_TYPES, type BuildingType } from '../sim/data.ts';
import { R_BERRY, R_GOLD, R_STONE, R_TREE, T_BRIDGE, T_DIRT, T_GRASS, T_LUSH, T_SAND, T_WATER } from '../sim/map.ts';
import { hash2 } from '../sim/rng.ts';
import { S, type Building, type Sim, type SimEvent, type Unit } from '../sim/sim.ts';
import { COLORS } from '../shared/protocol.ts';
import { FRAMES, indexArt, loadArt, loadOwn, makeTextures } from './assets.ts';
import type { Sfx } from './audio.ts';
import { Fog } from './fog.ts';
import { Ground } from './ground.ts';
import { HH, HW, tx, ty, wx, wy, type Rect } from './iso.ts';
import type { Match } from './match.ts';
import type { Mark, Play } from './play.ts';

type Img = Phaser.GameObjects.Image;
interface Still { X: number; Y: number; key: string; s: number; d: number; flip: boolean; tile: number; img: Img | null }
interface UView { b: Img; m: Img; sh: Img; dir: number; key: string; ph: number; lift: number; flash: number; hp: number; seen: number }
interface BView { b: Img; m: Img; site: Img | null; key: string; hp: number; flash: number; x: number; y: number; w: number; t: BuildingType; o: number; id: number; pop: number; seen: number; smoke: number; has: boolean }
const CELL = 560, OVER = 85000;
export const hex = (c: number): number => parseInt((COLORS[c] ?? '#888888').slice(1), 16);
const FLOOR = -40000;
/** Units are baked finer than the ground (UNIT_RES in tools/bake/page.js), facing left; the other side is the same picture mirrored. */
const UNIT_SCALE = 1 / 1.6, FACE = [2, 1, 2, 3, 4, 5, 4, 3], MIRROR = [true, false, false, false, false, false, true, true];

/** stands in for a people's own soldier until its pictures are here */
const PLAIN: Record<string, string> = { inf: 'sword', arc: 'archer', cav: 'rider' };

export class World extends Phaser.Scene {
  pages: string[] = [];
  match: Match | null = null;
  play: Play | null = null;
  fog!: Fog;
  sfx!: Sfx;
  ground: Ground | null = null;
  cx = 0; cy = 0; zoom = 0.75; dpr = 1;
  /** camera glides here when set */
  goal: { x: number; y: number } | null = null;
  onFrame: (dt: number) => void = () => {};
  onReady: () => void = () => {};
  onProgress: (v: number) => void = () => {};
  /** missed turns are played out of sight: how many are left */
  onSkip: (left: number) => void = () => {};
  shake = 0;
  heat = 0;
  private id = 0;
  private uv = new Map<number, UView>();
  private bv = new Map<number, BView>();
  private pool: Img[] = [];
  private cells = new Map<number, Still[]>();
  private byTile = new Map<number, Still>();
  private live = new Set<Still>();
  private range = '';
  private fixed: Phaser.GameObjects.GameObject[] = [];
  private under!: Phaser.GameObjects.Graphics;
  private over!: Phaser.GameObjects.Graphics;
  private plan!: Phaser.GameObjects.Graphics;
  private halos = new Map<number, Img>();
  private shotImg = new Map<object, { a: Img; s: Img }>();
  private ghosts: Img[] = [];
  private marks: { x: number; y: number; k: Mark; t: number; img: Img }[] = [];
  private pings: { x: number; y: number; t: number; c: number }[] = [];
  private corpses: { b: Img; m: Img; t: number; r: number }[] = [];
  private floats: { t: Phaser.GameObjects.Text; at: number; y: number }[] = [];
  private chestImg = new Map<number, Img>();
  private em!: Record<'smoke' | 'dust' | 'chip' | 'leaf' | 'spark' | 'fire' | 'rock' | 'gold', Phaser.GameObjects.Particles.ParticleEmitter>;
  private fogAt = 0;
  private col: number[] = [];
  private flagImg: Img | null = null;

  constructor() { super('world'); }
  preload() { this.load.on('progress', (v: number) => this.onProgress(v)); loadArt(this, this.pages); }
  create() {
    indexArt(this, this.pages); makeTextures(this);
    this.under = this.add.graphics().setDepth(FLOOR); this.over = this.add.graphics().setDepth(OVER + 900); this.plan = this.add.graphics().setDepth(OVER - 150);
    const mk = (tex: string, o: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig, d = OVER) => this.add.particles(0, 0, tex, { emitting: false, ...o }).setDepth(d);
    this.em = {
      smoke: mk('puff', { lifespan: { min: 1600, max: 2800 }, speedY: { min: -34, max: -18 }, speedX: { min: 4, max: 16 }, scale: { start: 0.16, end: 0.7 }, alpha: { start: 0.5, end: 0 }, tint: [0x8d8880, 0xa8a29a, 0x6f6a64] }),
      dust: mk('puff', { lifespan: { min: 350, max: 800 }, speed: { min: 8, max: 46 }, scale: { start: 0.14, end: 0.42 }, alpha: { start: 0.55, end: 0 }, tint: [0xc9b48c, 0xb39b72] }),
      chip: mk('chip', { lifespan: 480, speed: { min: 40, max: 120 }, angle: { min: 200, max: 340 }, gravityY: 420, scale: { min: 0.3, max: 0.6 }, rotate: { min: 0, max: 360 }, tint: [0xb98a55, 0x8a5f3a, 0xd8b27a] }),
      leaf: mk('leaf', { lifespan: { min: 700, max: 1300 }, speed: { min: 20, max: 80 }, angle: { min: 200, max: 340 }, gravityY: 110, scale: { min: 0.35, max: 0.7 }, rotate: { min: 0, max: 360 }, tint: [0x6b8a3c, 0x86a24b, 0x4c6b2e] }),
      spark: mk('spark', { lifespan: { min: 110, max: 230 }, speed: { min: 0, max: 40 }, scale: { start: 0.75, end: 0.1 }, rotate: { min: 0, max: 360 }, tint: [0xfff3c4, 0xffffff, 0xffd877] }),
      fire: mk('flame', { lifespan: { min: 420, max: 800 }, speedY: { min: -46, max: -20 }, speedX: { min: -5, max: 9 }, scale: { start: 0.62, end: 0.12 }, alpha: { start: 1, end: 0.5 } }),
      rock: mk('chip', { lifespan: { min: 500, max: 900 }, speed: { min: 60, max: 210 }, angle: { min: 200, max: 340 }, gravityY: 520, scale: { min: 0.4, max: 1.1 }, rotate: { min: 0, max: 360 }, tint: [0x857d72, 0xaba497, 0x5f574d] }),
      gold: mk('drop', { lifespan: { min: 500, max: 900 }, speed: { min: 40, max: 130 }, angle: { min: 220, max: 320 }, gravityY: 300, scale: { start: 0.5, end: 0.15 }, tint: [0xffd45a, 0xfff0b0, 0xe0a92e] }),
    };
    this.onReady();
  }

  // ------------------------------------------------------------------ opening and closing a match
  open(m: Match, fog: Fog, play: Play | null) {
    this.close();
    this.match = m; this.fog = fog; this.play = play; this.id++;
    const sim = m.sim, n = sim.n; this.col = sim.players.map((p) => hex(p.color));
    this.ground = new Ground(this, sim, fog, this.id);
    loadOwn(this, this.pages, UNIT_TYPES.filter((t) => sim.players.some((p) => p.faction === UNITS[t].people)));
    for (const b of sim.buildings) if (b.o < 0 || fog.off) this.ground.wear(b);
    this.lay(sim); void n;
    const h = m.me >= 0 ? sim.buildings.find((b) => b.o === m.me && b.t === 'hall') : null;
    if (h) this.look(h.x + 2, h.y + 2.6, true); else this.look(n / 2, n / 2, true);
    this.fogAt = 0; this.refreshFog(true);
  }
  close() {
    if (!this.match) return;
    for (const v of this.uv.values()) { this.give(v.b); this.give(v.m); this.give(v.sh); } for (const v of this.bv.values()) this.dropB(v);
    for (const s of this.live) { if (s.img) this.give(s.img); s.img = null; } for (const i of this.halos.values()) this.give(i); for (const q of this.shotImg.values()) { this.give(q.a); this.give(q.s); }
    for (const g of this.ghosts) this.give(g); for (const q of this.marks) this.give(q.img); for (const q of this.corpses) { this.give(q.b); this.give(q.m); } for (const i of this.chestImg.values()) this.give(i); for (const f of this.floats) f.t.destroy();
    if (this.flagImg) this.give(this.flagImg);
    this.uv.clear(); this.bv.clear(); this.live.clear(); this.halos.clear(); this.shotImg.clear(); this.chestImg.clear(); this.cells.clear(); this.byTile.clear(); this.flagImg = null;
    this.ghosts = []; this.marks = []; this.corpses = []; this.floats = []; this.pings = []; this.range = '';
    for (const f of this.fixed) f.destroy(); this.fixed = []; for (const e of Object.values(this.em)) e.killAll();
    this.cameras.main.visible = true; this.under.clear(); this.over.clear(); this.plan.clear(); this.ground?.destroy(); this.ground = null; this.match = null; this.play = null; this.goal = null;
  }
  private take(): Img { const i = this.pool.pop() ?? this.add.image(0, 0, 'soft'); return i.setVisible(true).setActive(true); }
  private give(i: Img) { i.setVisible(false).setActive(false).clearTint().setAlpha(1).setScale(1).setRotation(0).setFlipX(false).setTintMode(Phaser.TintModes.MULTIPLY); if (i.isCropped) i.setCrop(); this.pool.push(i); }
  private frame(i: Img, key: string): boolean { const f = FRAMES.get(key); if (!f) { i.setVisible(false); return false; } if (i.isCropped) i.setCrop(); i.setTexture(f[0], f[1]); if (f[1] === '__BASE') i.setOrigin(0.5, 0.93); return true; }

  /** Trees, ore, flowers, rocks and bridges: things that never move. */
  private lay(sim: Sim) {
    const n = sim.n, M = sim.map, sd = M.seed & 0xffff;
    const put = (x: number, y: number, key: string, s = 1, tile = -1, d = 0, flip = false) => {
      const X = wx(x, y), Y = wy(x, y), it: Still = { X, Y, key, s, d: d || Y, flip, tile, img: null }, c = this.cell(X, Y);
      const l = this.cells.get(c); if (l) l.push(it); else this.cells.set(c, [it]);
      if (tile >= 0) this.byTile.set(tile, it);
    };
    const T = (x: number, y: number) => (x < 0 || y < 0 || x >= n || y >= n ? T_GRASS : M.terrain[y * n + x]!);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = y * n + x, r = M.resType[i]!, h = hash2(x, y, sd), h2 = hash2(x, y, sd + 7), t = M.terrain[i]!, jx = x + 0.5 + (h - 0.5) * 0.36, jy = y + 0.5 + (h2 - 0.5) * 0.36;
      if (r === R_TREE) {
        const grove = hash2(Math.floor(x / 9), Math.floor(y / 9), sd + 3); let k = `tree${Math.floor(h * 4) === 3 ? 5 : Math.floor(h * 4)}`;
        if (grove > 0.62) k = h2 < 0.8 ? `pine${Math.floor(h * 3)}` : 'tree3'; else if (grove < 0.1 && h2 < 0.6) k = 'tree4'; else if (h2 > 0.975) k = 'dead'; else if (h2 < 0.12) k = 'tree3';
        put(jx, jy, k, 0.9 + h2 * 0.25, i);
      } else if (r === R_GOLD) put(x + 0.5, y + 0.5, `gold${Math.floor(h * 3)}`, 1.15, i);
      else if (r === R_STONE) put(x + 0.5, y + 0.5, `stone${Math.floor(h * 3)}`, 1.15, i);
      else if (r === R_BERRY) put(x + 0.5, y + 0.5, `berry${Math.floor(h * 2)}`, 1.1, i);
      else if (t === T_WATER) {
        // rocky banks where the meadow falls into the water
        const back = T(x - 1, y) !== T_WATER || T(x, y - 1) !== T_WATER, bridge = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]].some(([a, b]) => T(x + a!, y + b!) === T_BRIDGE);
        const W = (a: number, b: number) => T(a, b) === T_WATER, up = !W(x, y - 1) && ((W(x + 1, y) && !W(x + 1, y - 1)) || (W(x - 1, y) && !W(x - 1, y - 1))), left = !W(x - 1, y) && ((W(x, y + 1) && !W(x - 1, y + 1)) || (W(x, y - 1) && !W(x - 1, y - 1)));
        if (!bridge && (up || left) && hash2(Math.floor(x / 5), Math.floor(y / 5), sd + 11) > 0.46) put(x + 0.5 - (T(x - 1, y) !== T_WATER ? 0.3 : 0), y + 0.5 - (T(x, y - 1) !== T_WATER ? 0.3 : 0), `cliff${Math.floor(h * 3)}`, 0.9 + h2 * 0.35, -1, 0, h > 0.5);
        else if (h2 > 0.93 && !bridge && (back || T(x + 1, y) !== T_WATER)) put(jx, jy, 'reed', 1.1);
      } else if ((t === T_GRASS || t === T_LUSH) && h < 0.12) { const q = h / 0.12, k = q < 0.3 ? 'tuft0' : q < 0.5 ? 'tuft1' : q < 0.58 ? 'bush0' : q < 0.67 ? 'bloomY' : q < 0.76 ? 'bloomW' : q < 0.84 ? 'bloomR' : q < 0.93 ? 'pebble' : 'boulder'; put(jx, jy, k, 0.85 + h2 * 0.3, -1, FLOOR + 10 + wy(x, y) * 0.01); }
      else if ((t === T_SAND || t === T_DIRT) && h < 0.05) put(jx, jy, h < 0.02 ? 'pebble' : 'straw', 0.9, -1, FLOOR + 10 + wy(x, y) * 0.01);
    }
    for (const b of M.bridges) for (let q = 0; q < b.len; q++) for (let j = 0; j < 3; j++) {
      const x = b.ax ? b.x + j : b.x + q, y = b.ax ? b.y + q : b.y + j, X = x + 0.5, Y = y + 0.5;
      put(X, Y, 'bridge/deck', 1, -1, -60000 + wy(X, Y) * 0.1);
      if (b.ax ? j === 0 : j === 0) put(X, Y, b.ax ? 'bridge/w' : 'bridge/n', 1, -1, wy(X, Y) - HH * 0.9);
      if (j === 2) { const deep = T(b.ax ? x + 1 : x, b.ax ? y : y + 1) === T_WATER; put(X, Y, (b.ax ? 'bridge/x' : 'bridge/z') + (deep ? '' : 's'), 1, -1, wy(X, Y) + HH * 0.9); }
    }
  }
  private cell(X: number, Y: number): number { return Math.floor(Y / CELL) * 4096 + Math.floor(X / CELL) + 2048; }
  private stills(v: Rect) {
    const x0 = Math.floor((v.x0 - 160) / CELL), x1 = Math.floor((v.x1 + 160) / CELL), y0 = Math.floor((v.y0 - 60) / CELL), y1 = Math.floor((v.y1 + 200) / CELL), k = `${x0},${x1},${y0},${y1}`;
    if (k === this.range) return; this.range = k;
    const want = new Set<Still>(); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) for (const s of this.cells.get(y * 4096 + x + 2048) ?? []) want.add(s);
    for (const s of this.live) if (!want.has(s)) { if (s.img) this.give(s.img); s.img = null; this.live.delete(s); }
    for (const s of want) if (!s.img) { const i = this.take(); this.frame(i, s.key); i.setPosition(s.X, s.Y).setScale(s.flip ? -s.s : s.s, s.s).setDepth(s.d); s.img = i; this.live.add(s); }
  }
  private fell(i: number) {
    const s = this.byTile.get(i); if (!s) return; this.byTile.delete(i);
    const l = this.cells.get(this.cell(s.X, s.Y)); if (l) l.splice(l.indexOf(s), 1);
    const tree = /^(tree|pine|dead)/.test(s.key);
    if (s.img) {
      const img = s.img; s.img = null; this.live.delete(s);
      if (tree && this.fog.sees(tx(s.X, s.Y), ty(s.X, s.Y))) { this.em.leaf.explode(9, s.X, s.Y - 50); this.tweens.add({ targets: img, rotation: s.X % 2 > 0 ? 1.45 : -1.45, alpha: { value: 0, delay: 480, duration: 260 }, duration: 620, ease: 'Quad.easeIn', onComplete: () => this.give(img) }); }
      else this.tweens.add({ targets: img, scale: 0.2, alpha: 0, duration: 260, onComplete: () => this.give(img) });
    }
    if (tree) { const c = this.cell(s.X, s.Y), st: Still = { X: s.X, Y: s.Y, key: 'stump', s: 1.1, d: FLOOR + 20, flip: false, tile: -1, img: null }; (this.cells.get(c) ?? this.cells.set(c, []).get(c)!).push(st); this.range = ''; this.ground?.clearWood(i); }
  }

  // ------------------------------------------------------------------ camera
  get cssW() { return this.scale.width / this.dpr; }
  get cssH() { return this.scale.height / this.dpr; }
  view(): Rect { const w = this.scale.width / this.dpr / this.zoom / 2, h = this.scale.height / this.dpr / this.zoom / 2; return { x0: this.cx - w, y0: this.cy - h, x1: this.cx + w, y1: this.cy + h }; }
  toWorld(px: number, py: number): { X: number; Y: number } { return { X: this.cx + (px - this.cssW / 2) / this.zoom, Y: this.cy + (py - this.cssH / 2) / this.zoom }; }
  toTile(px: number, py: number): { x: number; y: number } { const q = this.toWorld(px, py); return { x: tx(q.X, q.Y), y: ty(q.X, q.Y) }; }
  look(x: number, y: number, now = false) { const X = wx(x, y), Y = wy(x, y); if (now) { this.cx = X; this.cy = Y; this.goal = null; } else this.goal = { x: X, y: Y }; this.clampCam(); }
  pan(dx: number, dy: number) { this.cx += dx; this.cy += dy; this.goal = null; this.clampCam(); }
  zoomAt(px: number, py: number, k: number) { const a = this.toWorld(px, py); this.zoom = Phaser.Math.Clamp(this.zoom * k, Math.max(0.34, Math.min(0.5, this.cssW / 2400)), 1.7); const b = this.toWorld(px, py); this.cx += a.X - b.X; this.cy += a.Y - b.Y; this.clampCam(); }
  private clampCam() { const n = this.match?.sim.n; if (!n) return; let x = tx(this.cx, this.cy), y = ty(this.cx, this.cy); x = Phaser.Math.Clamp(x, 1, n - 1); y = Phaser.Math.Clamp(y, 1, n - 1); this.cx = wx(x, y); this.cy = wy(x, y); }
  /** loudness and side of a sound at a tile */
  hearing(x: number, y: number): [number, number] { const dx = (wx(x, y) - this.cx) * this.zoom, dy = (wy(x, y) - this.cy) * this.zoom, d = Math.hypot(dx / (this.cssW * 0.6), dy / (this.cssH * 0.6)); return [Math.max(0, Math.min(1, 1.35 - d)) * Math.min(1, 0.45 + this.zoom * 0.55), dx / this.cssW]; }

  // ------------------------------------------------------------------ frame
  private errors = 0;
  /** An error that gets out of here ends the frame loop for good, so none does. True when every frame of the last seconds failed. */
  get broken() { return this.errors > 200; }
  override update(_t: number, dt: number) { try { this.draw(dt); this.errors = 0; } catch (e) { if (!this.errors++) console.error(e); } }
  private draw(dt: number) {
    const m = this.match; if (!m) { this.onFrame(dt); return; }
    m.update(dt);
    if (this.match !== m) return;
    if (m.skipping) { this.cameras.main.visible = false; this.onSkip(m.inbox.length); return; }
    if (m.unseen) { m.unseen = 0; this.cameras.main.visible = true; this.resync(); this.onSkip(0); if (this.match !== m) return; }
    const now = this.time.now, sim = m.sim;
    if (this.goal) { const k = 1 - Math.exp(-dt / 90); this.cx += (this.goal.x - this.cx) * k; this.cy += (this.goal.y - this.cy) * k; if (Math.abs(this.goal.x - this.cx) + Math.abs(this.goal.y - this.cy) < 1) this.goal = null; }
    if (now > this.fogAt) { this.fogAt = now + 160; this.refreshFog(false); }
    this.fog.blend(dt); this.ground?.drawFog();
    this.shake = Math.max(0, this.shake - dt / 260);
    const s2 = this.shake * this.shake * 9, cam = this.cameras.main;
    cam.setZoom(this.zoom * this.dpr); cam.centerOn(this.cx + (Math.random() - 0.5) * s2, this.cy + (Math.random() - 0.5) * s2);
    const v = this.view();
    this.stills(v);
    this.under.clear(); this.over.clear(); this.plan.clear();
    this.drawBuildings(sim, v, now); this.drawUnits(sim, v, now, dt); this.drawShots(sim); this.drawExtras(sim, v, now, dt); this.drawPlacing(now);
    this.heat = Math.max(0, this.heat - dt / 9000);
    this.onFrame(dt);
  }
  refreshFog(hard: boolean) { const m = this.match; if (!m) return; this.fog.update(m.sim, m.me >= 0 ? m.sim.players[m.me]!.team : -1); if (hard) this.fog.blend(1e6); }
  /** after turns were played out of sight */
  resync() { for (const i of [...this.byTile.keys()]) if (!this.match!.sim.map.resType[i]) this.fell(i); this.refreshFog(true); }

  private drawUnits(sim: Sim, v: Rect, now: number, dt: number) {
    const al = this.match!.alpha, me = this.match!.me, sel = this.play ? new Set(this.play.sel) : null, n = sim.n; let fight = 0;
    for (const u of sim.units) {
      const x = u.px + (u.x - u.px) * al, y = u.py + (u.y - u.py) * al, X = wx(x, y); let Y = wy(x, y);
      const on = X > v.x0 - 60 && X < v.x1 + 60 && Y > v.y0 - 40 && Y < v.y1 + 90 && (u.o === me || this.fog.sees(x, y));
      let q = this.uv.get(u.id);
      if (!on) { if (q) { this.give(q.b); this.give(q.m); this.give(q.sh); this.uv.delete(u.id); } continue; }
      if (!q) { q = { b: this.take(), m: this.take(), sh: this.take(), key: '', dir: -1, ph: u.id % 6, lift: 0, flash: 0, hp: u.hp, seen: 0 }; q.lift = sim.map.terrain[Math.floor(y) * n + Math.floor(x)] === T_BRIDGE ? 11 : 0; this.uv.set(u.id, q); q.m.setTint(this.col[u.o]!); }
      q.seen = now;
      const moved = Math.hypot(u.x - u.px, u.y - u.py), gait = UNITS[u.t].cls === 'cav' ? 4.2 : UNITS[u.t].cls === 'siege' ? 3 : 5.4;
      if (moved > 0.003) q.ph += (moved * gait * dt * this.match!.speed) / 100;
      const key = this.pose(u, q, now, moved, al);
      if (key !== q.key || q.dir !== u.dir) {
        const sx = MIRROR[u.dir] ? -UNIT_SCALE : UNIT_SCALE; q.key = key; this.frame(q.b, key); this.frame(q.m, `${key}+`); q.b.setScale(sx, UNIT_SCALE); q.m.setScale(sx, UNIT_SCALE);
        if (q.dir !== u.dir) { q.dir = u.dir; this.frame(q.sh, `${this.kind(u)}/shade/${u.dir}/0`); } if (q.flash < now) q.m.setTint(this.col[u.o]!);
      }
      q.lift += ((sim.map.terrain[Math.floor(y) * n + Math.floor(x)] === T_BRIDGE ? 11 : 0) - q.lift) * Math.min(1, dt / 90);
      if (u.hp < q.hp - 0.5) { q.flash = now + 90; q.b.setTint(0xff8a70); q.m.setTint(0xffffff); }
      q.hp = u.hp;
      if (q.flash && q.flash < now) { q.flash = 0; q.b.clearTint(); q.m.setTint(this.col[u.o]!); }
      const gy = Y - q.lift; q.b.setPosition(X, gy).setDepth(Y); q.m.setPosition(X, gy).setDepth(Y + 0.01); q.sh.setPosition(X, gy).setDepth(FLOOR + 2000);
      const picked = sel?.has(u.id); Y = gy;
      if (picked) { const r = UNITS[u.t].radius * 62 + 5; this.under.lineStyle(4, 0x1b140e, 0.75).strokeEllipse(X, Y, r * 2, r * 1.3); this.under.lineStyle(2, u.o === me ? 0xf6ecd2 : 0xff6a4d, 1).strokeEllipse(X, Y, r * 2, r * 1.3); }
      else if (u.au > sim.tick && u.t !== 'bearer') this.under.lineStyle(1.5, 0xf2c14e, 0.55).strokeEllipse(X, Y, 34, 22);
      if (picked || (u.hp < u.mhp && sim.tick - u.hurt < 60)) this.bar(X, Y - (UNITS[u.t].cls === 'cav' ? 76 : UNITS[u.t].cls === 'siege' ? 60 : 58), UNITS[u.t].cls === 'cav' || UNITS[u.t].cls === 'siege' ? 34 : 26, u.hp / u.mhp, u.o);
      if (u.st === S.Attack) fight++;
    }
    for (const [id, q] of this.uv) if (q.seen !== now) { this.give(q.b); this.give(q.m); this.give(q.sh); this.uv.delete(id); }
    if (fight > 5) this.heat = Math.min(1, this.heat + dt / 1500);
  }
  /** which set of drawings a unit uses: workers are men and women */
  private kind(u: Unit): string { return u.t === 'worker' ? `worker${u.id % 2}` : UNITS[u.t].people && !FRAMES.has(`${u.t}/idle/1/0`) ? PLAIN[UNITS[u.t].cls] ?? 'sword' : u.t; }
  private pose(u: Unit, q: UView, now: number, moved: number, al: number): string {
    const T = u.t, L = this.kind(u), d = FACE[u.dir];
    if (u.act === 3) {
      const r = this.match!.sim.players[u.o]!.stat[T].rate, w = UNITS[T].wind, e = Math.max(0, r - u.cd + al), a = T === 'worker' ? 'chop' : 'act';
      const f = e < w ? Math.min(2, Math.floor((e / w) * 3)) : e < w + 2 ? 3 : e < w + 5 ? 4 : -1; return f < 0 ? `${L}/idle/${d}/0` : `${L}/${a}/${d}/${f}`;
    }
    if (u.act === 2 && T === 'worker') { const a = u.st === S.Build ? 'build' : u.rt === -2 || u.rk === R_BERRY ? 'hoe' : u.rk === R_TREE ? 'chop' : 'mine', f = [0, 1, 2, 2, 3, 4][Math.floor(now / 105 + u.id * 1.7) % 6]!; return `${L}/${a}/${d}/${f}`; }
    if (u.act === 1 || moved > 0.02) { let a = 'walk'; if (T === 'worker' && u.ca >= 1 && u.st === S.Return) a = ['food', 'wood', 'gold', 'stone'][u.ck]!; return `${L}/${a}/${d}/${Math.floor(q.ph) % 6}`; }
    return `${L}/idle/${d}/0`;
  }
  private bar(X: number, Y: number, w: number, k: number, o: number) {
    const g = this.over, c = k > 0.6 ? 0x8fbf3f : k > 0.3 ? 0xe6b030 : 0xd9482f; k = Math.max(0, Math.min(1, k));
    g.fillStyle(0x1b140e, 0.92).fillRect(X - w / 2 - 1.5, Y - 1.5, w + 3, 7); g.fillStyle(0x4a3b2c, 1).fillRect(X - w / 2, Y, w, 4); g.fillStyle(c, 1).fillRect(X - w / 2, Y, w * k, 4); g.fillStyle(this.col[o] ?? 0xffffff, 1).fillRect(X - w / 2 - 1.5, Y - 4, w + 3, 2.5);
  }

  /** Which piece of wall fits its neighbours: 0 along x, 1 along y, 2 a post. */
  private wallPiece(sim: Sim, t: BuildingType, x: number, y: number, extra?: Set<number>): number {
    const n = sim.n, is = (a: number, b: number) => { if (a < 0 || b < 0 || a >= n || b >= n) return false; if (extra?.has(b * n + a)) return true; const e = sim.ent(sim.bld[b * n + a]!); return !!e && e.k === 1 && !!BUILDINGS[e.t].wall; };
    const X = is(x - 1, y) || is(x + 1, y), Y = is(x, y - 1) || is(x, y + 1), end = X ? !(is(x - 1, y) && is(x + 1, y)) : !(is(x, y - 1) && is(x, y + 1));
    if (X === Y || end) return 2; if ((X ? x : y) % 7 === 0) return 2; void t; return X ? 0 : 1;
  }
  private gateTurn(sim: Sim, x: number, y: number, extra?: Set<number>): number { const n = sim.n, is = (a: number, b: number) => { if (extra?.has(b * n + a)) return true; const e = sim.ent(sim.bld[b * n + a] ?? 0); return !!e && e.k === 1 && !!BUILDINGS[e.t].wall; }; let k = 0; for (const j of [0, 1]) { if (is(x - 1, y + j) || is(x + 2, y + j)) k--; if (is(x + j, y - 1) || is(x + j, y + 2)) k++; } return k > 0 ? 1 : 0; }
  private bKey(sim: Sim, b: { t: BuildingType; id: number; x: number; y: number; done?: boolean; prog?: number }, now: number): string {
    if (b.done === false && !BUILDINGS[b.t].wall && b.t !== 'farm') return `${b.t}/rise/${b.prog! / (BUILDINGS[b.t].time * 10) < 0.5 ? 0 : 1}`;
    switch (b.t) { case 'house': return `house/${b.id % 3}`; case 'mill': return `mill/${Math.floor(now / 130 + b.id) % 6}`; case 'farm': return `farm/${Math.floor(sim.tick / 260 + b.id) % 3}`; case 'wall': case 'fence': return `${b.t}/${this.wallPiece(sim, b.t, b.x, b.y)}`; case 'gate': return `gate/${this.gateTurn(sim, b.x, b.y)}`; default: return `${b.t}/0`; }
  }
  private drawBuildings(sim: Sim, v: Rect, now: number) {
    const me = this.match!.me, team = me >= 0 ? sim.players[me]!.team : -1, sel = this.play ? new Set(this.play.sel) : null;
    for (const b of sim.buildings) {
      let q = this.bv.get(b.id);
      const mine = b.o >= 0 && sim.players[b.o]!.team === team, vis = this.fog.off || mine || this.seesB(b.x, b.y, b.w);
      if (!q) { if (!vis) continue; q = { b: this.take(), m: this.take(), site: null, key: '', hp: b.hp, flash: 0, x: b.x, y: b.y, w: b.w, t: b.t, o: b.o, id: b.id, pop: b.done ? 0 : 1, seen: 0, smoke: 0, has: true }; this.bv.set(b.id, q); this.ground?.wear(b); }
      q.seen = now;
      const cx = b.x + b.w / 2, cy = b.y + b.w / 2, X = wx(cx, cy), Y = wy(cx, cy), R = b.w * HW, on = X > v.x0 - R - 40 && X < v.x1 + R && Y > v.y0 - R && Y < v.y1 + R + 160;
      q.b.setVisible(on); q.m.setVisible(on && q.has); q.site?.setVisible(on); if (!on) continue;
      const flat = b.t === 'farm', D = flat ? FLOOR + 40 + Y * 0.01 : Y;
      const wall = !!BUILDINGS[b.t].wall, key = this.bKey(sim, b, now);
      if (key !== q.key) { q.key = key; this.frame(q.b, key); q.has = this.frame(q.m, `${key}+`); q.b.setPosition(X, Y).setDepth(D); q.m.setPosition(X, Y).setDepth(D + 0.01).setTint(b.o >= 0 ? this.col[b.o]! : b.wk ? this.col[b.wk - 1]! : 0xb9b09c); }
      if (b.t === 'beacon') q.m.setTint(b.wk ? this.col[b.wk - 1]! : 0xb9b09c);
      if (!b.done) {
        const k = b.prog / Math.max(1, BUILDINGS[b.t].time * 10);
        if (!q.site) { q.site = this.take(); this.frame(q.site, `site${b.w}/0`); q.site.setPosition(X, Y).setDepth(D - 0.5); }
        const a = wall || flat ? 0.3 + k * 0.6 : k > 0.08 ? 1 : 0; q.b.setAlpha(a); q.m.setAlpha(a);
        if (q.pop === 1 && k >= 0.5 && !wall && !flat) { q.pop = 2; this.em.dust.explode(7, X, Y); }
        q.pop ||= 1;
      } else if (q.pop) { // finished: a small bounce
        q.pop = 0; if (q.site) { this.give(q.site); q.site = null; } q.b.setAlpha(1); q.m.setAlpha(1);
        q.b.setScale(1, 0.9); q.m.setScale(1, 0.9); this.tweens.add({ targets: [q.b, q.m], scaleY: 1, duration: 380, ease: 'Back.easeOut' });
      }
      if (b.hp < q.hp - 0.5) q.flash = now + 70; q.hp = b.hp;
      if (q.flash > now) q.b.setTint(0xffd9c0); else if (q.flash) { q.flash = 0; q.b.clearTint(); }
      // life: chimneys, then fire when hurt
      if (now > q.smoke && vis) {
        const k = b.hp / b.mhp; q.smoke = now + 240 + (b.id % 7) * 20;
        if (b.done && k < 0.55 && b.t !== 'beacon' && !wall) { const c = k < 0.28 ? 3 : 1; for (let i = 0; i < c; i++) { const a = hash2(b.id, i, 5) - 0.5, e = hash2(b.id, i, 9); const fx = X + a * R * 0.9, fy = Y - 14 - e * 44; this.em.fire.emitParticleAt(fx, fy, 1); if (Math.random() < 0.4) this.em.smoke.emitParticleAt(fx, fy - 26, 1); } }
        else if (b.done && (b.t === 'smithy' || b.t === 'hall' || b.t === 'house') && Math.random() < (b.t === 'smithy' ? 0.8 : 0.34)) { const o = b.t === 'smithy' ? [79, -121] : b.t === 'hall' ? [-55, -148] : [[2, -106], [-1, -103], null][b.id % 3]; if (o) this.em.smoke.emitParticleAt(X + o[0]!, Y + o[1]!, 1); }
        else if (b.t === 'beacon' && b.wk) this.em.fire.emitParticleAt(X + (Math.random() - 0.5) * 16, Y - 78, 1);
      }
      if (sel?.has(b.id)) { this.diamond(this.under, b.x, b.y, b.w, 0x1b140e, 5, 0.7); this.diamond(this.under, b.x, b.y, b.w, b.o === me ? 0xf6ecd2 : b.o < 0 ? 0xf2c14e : 0xff6a4d, 2.5, 1); this.range2(b); }
      if (b.o >= 0 && (sel?.has(b.id) || (b.hp < b.mhp && (sim.tick - b.hurt < 80 || (!b.done && mine))))) this.bar(X, Y - b.w * 24 - (flat ? 0 : 34), wall ? 28 : 40 + b.w * 8, b.hp / b.mhp, b.o);
      if (b.t === 'beacon') this.halo(b, X, Y);
    }
    // what burnt down while nobody was looking stays on the map until somebody looks
    for (const [id, q] of this.bv) if (q.seen !== now && (this.fog.off || (q.o >= 0 && sim.players[q.o]!.team === team) || this.seesB(q.x, q.y, q.w))) { this.dropB(q); this.bv.delete(id); }
  }
  private dropB(q: BView) { this.give(q.b); this.give(q.m); if (q.site) this.give(q.site); }
  private seesB(x: number, y: number, w: number): boolean { for (const [i, j] of [[0, 0], [w - 1, 0], [0, w - 1], [w - 1, w - 1]] as const) if (this.fog.sees(x + i, y + j)) return true; return false; }
  private diamond(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, c: number, t: number, a: number, fill = -1) {
    const p = [wx(x, y), wy(x, y), wx(x + w, y), wy(x + w, y), wx(x + w, y + w), wy(x + w, y + w), wx(x, y + w), wy(x, y + w)] as const;
    if (fill >= 0) { g.fillStyle(fill, a * 0.55); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[2], p[3]); g.lineTo(p[4], p[5]); g.lineTo(p[6], p[7]); g.closePath(); g.fillPath(); }
    if (t) { g.lineStyle(t, c, a); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[2], p[3]); g.lineTo(p[4], p[5]); g.lineTo(p[6], p[7]); g.closePath(); g.strokePath(); }
  }
  private range2(b: Building) { const d = BUILDINGS[b.t]; if (!d.range || !b.done || b.o < 0) return; const r = d.range + b.w / 2 + (this.match!.sim.players[b.o]!.mods.range ?? 0), X = wx(b.x + b.w / 2, b.y + b.w / 2), Y = wy(b.x + b.w / 2, b.y + b.w / 2); this.under.lineStyle(2, 0xf6ecd2, 0.35).strokeEllipse(X, Y, r * HW * 2 * Math.SQRT2, r * HH * 2 * Math.SQRT2); }
  private halo(b: Building, X: number, Y: number) {
    let i = this.halos.get(b.id); if (!i) { i = this.take(); i.setTexture('halo').setOrigin(0.5).setDepth(FLOOR + 5); this.halos.set(b.id, i); }
    const s = (BEACON.radius * HW * 2 * Math.SQRT2) / 256; i.setPosition(X, Y).setScale(s, (s * HH) / HW).setTint(b.wk ? this.col[b.wk - 1]! : 0xf3e6c4).setAlpha(0.42);
    if (b.cap > 0 && b.capBy >= 0) { const k = b.cap / BEACON.captureTicks, p = this.match!.sim.players.find((q) => q.team === b.capBy), g = this.over, Yb = Y - 118; g.fillStyle(0x1b140e, 0.9).fillRect(X - 32, Yb, 64, 10); g.fillStyle(p ? this.col[p.id]! : 0xffffff, 1).fillRect(X - 30, Yb + 2, 60 * k, 6); }
  }

  private drawShots(sim: Sim) {
    const live = new Set<object>(sim.shots), al = this.match!.alpha;
    for (const s of sim.shots) {
      let q = this.shotImg.get(s); if (!q) { q = { a: this.take(), s: this.take() }; q.a.setTexture(s.kind === 1 ? 'arrow' : s.by === 'firepot' ? 'flame' : 'boulder').setOrigin(0.5).setScale(s.kind === 1 ? (s.by === 'javelin' ? 1.05 : 0.62) : s.by === 'firepot' ? 0.4 : 0.72); q.s.setTexture('streak').setOrigin(1, 0.5).setTint(s.kind === 1 ? 0xfff2c8 : s.by === 'firepot' ? 0xff9a3c : 0xe8e2d6).setAlpha(s.kind === 1 ? 0.75 : 0.5); this.shotImg.set(s, q); }
      const k = Math.min(1, Math.max(0, (sim.tick - s.t0 + al - 1) / (s.t1 - s.t0))), e = sim.ent(s.tg), gx = e && e.k === 0 && s.kind === 1 ? e.x : s.tx, gy = e && e.k === 0 && s.kind === 1 ? e.y : s.ty;
      const D = Math.hypot(gx - s.x, gy - s.y), up = s.kind === 1 ? 6 + D * 6.5 : 30 + D * 15, h0 = s.from && BUILDINGS[s.by as BuildingType] ? 92 : 26;
      const at = (t: number) => { const x = s.x + (gx - s.x) * t, y = s.y + (gy - s.y) * t; return [wx(x, y), wy(x, y) - h0 * (1 - t) - 16 * t - Math.sin(Math.PI * t) * up] as const; };
      const [X, Y] = at(k), [X2, Y2] = at(Math.max(0, k - 0.05)), [X3, Y3] = at(k + 0.02), a = Math.atan2(Y3 - Y2, X3 - X2), vis = this.fog.off || this.fog.sees(s.x + (gx - s.x) * k, s.y + (gy - s.y) * k);
      q.a.setVisible(vis).setPosition(X, Y).setRotation(s.kind === 1 ? a : k * 9).setDepth(OVER - 5); q.s.setVisible(vis && k > 0.06).setPosition(X, Y).setRotation(a).setDepth(OVER - 6).setScale(s.kind === 1 ? 0.75 : 1.2, s.kind === 1 ? 0.45 : 1.8);
    }
    for (const [s, q] of this.shotImg) if (!live.has(s)) { q.a.setOrigin(0.5); q.s.setOrigin(0.5); this.give(q.a); this.give(q.s); this.shotImg.delete(s); }
  }

  private drawExtras(sim: Sim, _v: Rect, now: number, dt: number) {
    for (const c of sim.chests) { let i = this.chestImg.get(c.id); if (!i) { i = this.take(); this.frame(i, 'chest'); i.setPosition(wx(c.x, c.y), wy(c.x, c.y)).setScale(1.25).setDepth(wy(c.x, c.y)); this.chestImg.set(c.id, i); } if (this.fog.sees(c.x, c.y) && Math.random() < dt / 1400) this.em.spark.emitParticleAt(i.x + (Math.random() - 0.5) * 26, i.y - 12 - Math.random() * 14, 1); }
    if (this.chestImg.size > sim.chests.length) { const ids = new Set(sim.chests.map((c) => c.id)); for (const [id, i] of this.chestImg) if (!ids.has(id)) { this.give(i); this.chestImg.delete(id); } }
    this.marks = this.marks.filter((q) => { const k = (now - q.t) / 620; if (k >= 1) { this.give(q.img); return false; } q.img.setAlpha(1 - k * k).setScale((1.1 - k * 0.45) * 0.9, (1.1 - k * 0.45) * 0.62); return true; });
    this.corpses = this.corpses.filter((q) => { const k = (now - q.t) / 1500; if (k >= 1) { this.give(q.b); this.give(q.m); return false; } const f = Math.min(1, k * 5), a = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4; for (const i of [q.b, q.m]) i.setRotation(q.r * f * f).setAlpha(a); return true; });
    this.floats = this.floats.filter((f) => { const k = (now - f.at) / 1100; if (k >= 1) { f.t.destroy(); return false; } f.t.setY(f.y - k * 34).setAlpha(k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4); return true; });
    this.pings = this.pings.filter((p) => { const k = (now - p.t) / 2600; if (k >= 1) return false; const r = ((k * 3) % 1) * 90 + 8; this.over.lineStyle(4, p.c, 1 - ((k * 3) % 1)).strokeEllipse(wx(p.x, p.y), wy(p.x, p.y), r * 2, r * 1.3); return true; });
    // the flag where new soldiers gather
    const b = this.play?.building(); const show = b && b.o === this.match!.me && b.done && (BUILDINGS[b.t].atk || b.q.length || b.rx) && ['hall', 'barracks', 'range', 'stable', 'workshop', 'castle'].includes(b.t);
    if (show) { if (!this.flagImg) { this.flagImg = this.take(); this.flagImg.setTexture('pennant').setOrigin(0.22, 0.97).setScale(0.6); } const X = wx(b.rx, b.ry), Y = wy(b.rx, b.ry); this.flagImg.setPosition(X, Y).setDepth(Y).setTint(this.col[b.o]!); const X0 = wx(b.x + b.w / 2, b.y + b.w / 2), Y0 = wy(b.x + b.w / 2, b.y + b.w / 2), L = Math.hypot(X - X0, Y - Y0), k = Math.floor(L / 16); this.under.fillStyle(0xf6ecd2, 0.8); for (let i = 1; i < k; i++) { const t = (i + ((now / 500) % 1)) / k; this.under.fillEllipse(X0 + (X - X0) * t, Y0 + (Y - Y0) * t, 6, 4); } }
    else if (this.flagImg) { this.flagImg.setOrigin(0.5); this.give(this.flagImg); this.flagImg = null; }
    const p = this.play; if (p && p.tile >= 0) { const n = sim.n; this.diamond(this.under, p.tile % n, Math.floor(p.tile / n), 1, 0xf6ecd2, 2.5, 1); }
  }

  private drawPlacing(now: number) {
    const p = this.play?.placing; let k = 0; const sim = this.match!.sim;
    if (p) {
      const w = BUILDINGS[p.b].w, line = this.play!.isWall() ? this.play!.tiles() : [[p.x, p.y] as [number, number]], set = new Set(line.map(([x, y]) => y * sim.n + x)), rich = sim.can(this.play!.player!, sim.bCost(this.play!.player!, p.b)), ok = this.play!.canPlace() && rich, a = 0.72 + Math.sin(now / 160) * 0.1;
      if (!this.play!.isWall()) for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const x = p.x + i, y = p.y + j, free = ok || (this.free1(sim, x, y) && rich); this.diamond(this.plan, x + 0.04, y + 0.04, 0.92, 0x1b140e, 1.5, 0.9, free ? 0xa6d94a : 0xe0452c); }
      for (const [x, y] of line) {
        const good = this.play!.isWall() ? sim.canPlace(p.b, x, y) && rich : ok, key = this.play!.isWall() ? `${p.b}/${this.wallPiece(sim, p.b, x, y, set)}` : p.b === 'gate' ? `gate/${this.gateTurn(sim, x, y)}` : p.b === 'farm' ? 'farm/1' : `${p.b}/0`;
        let g = this.ghosts[k]; if (!g) { g = this.take(); this.ghosts.push(g); } k++;
        this.frame(g, key); g.setVisible(true).setPosition(wx(x + w / 2, y + w / 2), wy(x + w / 2, y + w / 2)).setDepth(OVER - 100 + k * 0.01).setAlpha(a).setTint(good ? 0xdfffc4 : 0xff8a72);
      }
      const d = BUILDINGS[p.b]; if (d.range) { const X = wx(p.x + w / 2, p.y + w / 2), Y = wy(p.x + w / 2, p.y + w / 2), r = d.range + w / 2; this.plan.lineStyle(2, 0xf6ecd2, 0.6).strokeEllipse(X, Y, r * HW * 2 * Math.SQRT2, r * HH * 2 * Math.SQRT2); }
      if (d.drop) this.dropHints(sim, d.drop);
    }
    while (this.ghosts.length > k) this.give(this.ghosts.pop()!);
  }
  private free1(sim: Sim, x: number, y: number): boolean { return this.fog.knows(x, y) && sim.canPlace('fence', x, y); }
  /** what a store or mill is good for lights up */
  private dropHints(sim: Sim, drop: readonly number[]) { for (const s of this.live) if (s.tile >= 0 && this.fog.seen[s.tile]) { const r = [0, 0, 1, 2, 3][sim.map.resType[s.tile]!]!; if (drop.includes(r) && r !== 1) this.diamond(this.under, s.tile % sim.n, Math.floor(s.tile / sim.n), 1, 0xf2c14e, 2.5, 0.9); } }

  // ------------------------------------------------------------------ events
  mark(x: number, y: number, k: Mark) { const i = this.take(); i.setTexture(k === 'attack' ? 'mk-attack' : 'mk-move').setOrigin(0.5).setPosition(wx(x, y), wy(x, y)).setDepth(OVER - 200).setTint(k === 'attack' ? 0xff7a5a : k === 'move' ? 0xcdeb8a : 0xf6d77a); this.marks.push({ x, y, k, t: this.time.now, img: i }); }
  ping(x: number, y: number, seat: number) { this.pings.push({ x, y, t: this.time.now, c: this.col[seat] ?? 0xffffff }); }
  float(x: number, y: number, s: string, c: string) { if (this.floats.length > 24) return; const t = this.add.text(wx(x, y), wy(x, y) - 52, s, { fontFamily: 'Tajawal, sans-serif', fontStyle: '800', fontSize: '17px', color: c, stroke: '#1b140e', strokeThickness: 4, resolution: 2 }).setOrigin(0.5).setDepth(OVER + 950); this.floats.push({ t, at: this.time.now, y: t.y }); }
  private snd(id: string, x: number, y: number, k = 1) { const [g, p] = this.hearing(x, y); if (g > 0.03) this.sfx.play(id, g * k, p); }
  hear(ev: SimEvent[]) {
    const m = this.match!; for (const i of m.sim.cleared) this.fell(i);
    const v = this.view();
    for (const e of ev) {
      const seen = this.fog.off || e.o === m.me || this.fog.sees(e.x, e.y); if (!seen && e.e !== 'age') continue;
      const X = wx(e.x, e.y), Y = wy(e.x, e.y), on = X > v.x0 - 80 && X < v.x1 + 80 && Y > v.y0 - 80 && Y < v.y1 + 160;
      switch (e.e) {
        case 'hit': if (on) this.em.spark.emitParticleAt(X, Y - 24, e.t === 'bld' ? 1 : 2); this.snd(e.t === 'bld' ? 'smash' : 'hit', e.x, e.y, e.t === 'bld' ? 0.6 : 1); break;
        case 'arrow': this.snd('arrow', e.x, e.y); break;
        case 'sling': this.snd('sling', e.x, e.y); if (on) this.em.dust.explode(4, X, Y); break;
        case 'thud': this.snd('thud', e.x, e.y); break;
        case 'deal': if (e.o === m.me && on) this.float(e.x, e.y, `±${e.n}`, '#ffd45a'); break;
        case 'boom': if (e.t === 'firepot') { this.snd('smash', e.x, e.y, 0.7); if (on) { this.em.fire.explode(4, X, Y - 4); this.em.spark.emitParticleAt(X, Y - 8, 4); } break; } this.snd('boom', e.x, e.y); if (on) { this.em.rock.explode(10, X, Y); this.em.dust.explode(9, X, Y); this.shake = Math.min(1, this.shake + 0.28); } break;
        case 'raze': {
          const big = (e.n ?? 1) > 1; this.snd(big ? 'raze' : 'smash', e.x, e.y);
          if (on) { this.em.dust.explode(big ? 22 : 6, X, Y - 10); this.em.rock.explode(big ? 20 : 5, X, Y - 20); this.em.chip.explode(big ? 16 : 5, X, Y - 20); if (big) { this.em.fire.explode(5, X, Y - 12); this.shake = Math.min(1, this.shake + 0.55); } }
          const i = this.take(); this.frame(i, `rubble${e.n ?? 2}/0`); i.setPosition(X, Y).setDepth(FLOOR + 30); this.tweens.add({ targets: i, alpha: 0, delay: 22000, duration: 6000, onComplete: () => this.give(i) }); break;
        }
        case 'die': {
          this.snd('die', e.x, e.y); const q = this.uv.get(e.id!); if (q && on) { this.uv.delete(e.id!); this.give(q.sh); q.b.clearTint(); q.m.setTint(this.col[e.o]!); this.corpses.push({ b: q.b, m: q.m, t: this.time.now, r: (e.id! % 2 ? 1 : -1) * 1.35 }); this.em.dust.explode(3, X, Y); } break;
        }
        case 'chop': if (on) { const s = this.byTile.get(e.n!); if (s) { this.em.chip.emitParticleAt((X + s.X) / 2, (Y + s.Y) / 2 - 18, 2); if (s.img && !this.tweens.isTweening(s.img)) this.tweens.add({ targets: s.img, rotation: 0.035, duration: 60, yoyo: true, onComplete: () => s.img?.setRotation(0) }); } } this.snd('chop', e.x, e.y); break;
        case 'mine': if (on) { const s = this.byTile.get(e.n!); if (s) this.em.spark.emitParticleAt((X + s.X) / 2, (Y + s.Y) / 2 - 16, 1); } this.snd('mine', e.x, e.y); break;
        case 'timber': this.snd('timber', e.x, e.y); break;
        case 'hammer': if (on) this.em.dust.emitParticleAt(X, Y - 8, 1); this.snd('hammer', e.x, e.y); break;
        case 'built': this.snd('built', e.x, e.y, e.o === m.me ? 1 : 0.5); if (on) this.em.dust.explode(12, X, Y); break;
        case 'place': if (on) this.em.dust.explode(6, X, Y); break;
        case 'trained': if (e.o === m.me) this.snd('trained', e.x, e.y); break;
        case 'drop': if (e.o === m.me && on && this.zoom > 0.5) this.float(e.x, e.y, `+${e.n}`, ['#f3a08a', '#d9b07a', '#ffd45a', '#d6d2ca'][+e.t!]!); break;
        case 'chest': this.snd('coin', e.x, e.y); if (on) this.em.gold.explode(18, X, Y - 10); break;
        case 'beacon': this.snd('beacon', e.x, e.y); if (on) this.em.fire.explode(8, X, Y - 70); break;
        case 'bearer': if (on) this.em.gold.explode(14, X, Y - 20); break;
        case 'age': if (on && seen) { this.em.gold.explode(30, X, Y - 80); } break;
      }
    }
  }
}
