// The rules of the river. One Run is one try at one chapter; the server runs it for a room, the phone runs it for whoever plays alone.
// Nothing here draws or makes noise: what happened is put in `events`, what is there is in `view()`.
import { STEP, RAFT, FART, POT, AIR, FALL, JUMP, ABILITY, FOOD } from './tuning.js';
import { River, clamp, dice, wayThrough } from './river.js';

const BANK = 1, LOW = 2, LOOSE = 4, RING = 8, SWIM = 16, group = (is, meets) => (is << 16) | meets;
const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
/** how far a push is tilted from straight: towards the finger, as far as the seat allows. `mem.side` remembers which way round when the finger points backwards */
export function tiltOf(angle, aim, mem) {
  const l = Math.min(1, Math.hypot(aim.x, aim.y)); if (l < 0.12) { mem.side = 0; return 0; } const out = angle + Math.PI; let d = wrap(Math.atan2(aim.y, aim.x) - out);
  if (Math.abs(d) > 2.2) { mem.side ||= Math.cos(out) >= 0 ? 1 : -1; d = mem.side * FART.aim; } else mem.side = 0; return clamp(d, -FART.aim, FART.aim) * l;
}
/** what holding for t seconds is worth */
export const powerOf = (t) => { const c = t / FART.full; return c <= 1 ? FART.tap + (1 - FART.tap) * c ** 1.15 : 1 + FART.greed * clamp((t - FART.red) / (FART.burst - FART.red)); };
/** what a push does to a free raft: the phone shows its own push at once, before the server has answered */
export function kickOf(angle, tilt, power, n) { const j = FART.push * (FART.crew[n] ?? 1) * power, a = angle + Math.PI + tilt; return { vx: (Math.cos(a) * j) / RAFT.mass, vy: (Math.sin(a) * j) / RAFT.mass, w: (-RAFT.seat * (FART.lever[n] ?? 1) * Math.sin(tilt) * j) / RAFT.inertia, now: FART.now, time: 0.14 + 0.34 * Math.min(1.4, power) }; }
export const SEATS = { 1: [-90], 2: [-135, -45], 3: [-90, 30, 150], 4: [-90, 0, 90, 180] };

export class Run {
  /** seats: [{ name, animal, tint, bot }] */
  constructor(R, { chapter, seats, seed = 7, amount = 1 }) {
    this.R = R; this.chapter = chapter; this.river = new River(chapter); this.way = chapter.pool ? null : wayThrough(this.river); this.dice = dice(seed);
    this.time = 0; this.tick = 0; this.events = []; this.over = null; this.done = null;
    this.amount = amount; this.heat = 1; this.air = 1; this.holes = []; this.z = 0; this.vz = 0; this.feast = null; this.jets = []; this.slippers = []; this.taken = new Set(); this.back = [];
    this.rested = { fall: 0, hole: 0, bump: 0, spill: 0, fish: 8, dizzy: 0 }; this.spun = 0; this.last = []; this.path = 0;
    const w = this.world = new R.World({ x: 0, y: 0 }); w.timestep = STEP;
    this.#banks(); this.#things();
    const y0 = chapter.pool ? 0 : 2, x = this.river.middle(y0), body = this.body = w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x, y0).setCanSleep(false).setCcdEnabled(true).setAdditionalMassProperties(RAFT.mass, { x: 0, y: 0 }, RAFT.inertia));
    const skin = (d) => w.createCollider(d.setDensity(0).setRestitution(RAFT.bounce).setFriction(RAFT.friction).setCollisionGroups(group(RING, BANK | LOW | LOOSE)), body);
    this.skins = [skin(R.ColliderDesc.ball(RAFT.ring))];
    const at = SEATS[seats.length] ?? SEATS[4]; this.crew = FART.crew[seats.length] ?? 1; this.lever = RAFT.seat * (FART.lever[seats.length] ?? 1); this.small = POT.crew[seats.length] ?? 1; this.hard = chapter.hard ?? 1;
    this.p = seats.map((s, i) => {
      const a = (at[i] * Math.PI) / 180, skinOf = skin(R.ColliderDesc.ball(RAFT.bottomR).setTranslation(Math.cos(a) * RAFT.bottom, Math.sin(a) * RAFT.bottom)); this.skins.push(skinOf);
      return { i, name: s.name ?? '', animal: s.animal, tint: s.tint ?? 0, a, skin: skinOf, t: -1, aim: { x: 0, y: 0 }, tilt: 0, side: 0, heat: 0, lock: 0, gap: 0, mode: 'sit', body: null, rope: 0, patch: false, pull: false, wait: 3, on: 0, wet: 0, hungry: 0, away: 0, food: null, shots: [],
        stats: { farts: 0, power: 0, mega: 0, bursts: 0, falls: 0, spilled: 0, pulls: 0, mended: 0, throws: 0, ducks: 0, kicked: 0, eaten: 0 } };
    });
    this.start = { x, y: y0 }; body.recomputeMassPropertiesFromColliders(); // otherwise it weighs nothing until the first step
  }
  free() { this.world.free(); }
  tell(k, more) { this.events.push({ k, ...more }); }
  drain() { const e = this.events; this.events = []; return e; }

  // ---- building the river -------------------------------------------------------------------------------------------
  #banks() {
    const { R, river, world } = this, wall = (points) => world.createCollider(R.ColliderDesc.polyline(new Float32Array(points)).setRestitution(0.35).setFriction(0.1).setCollisionGroups(group(BANK, RING | LOOSE | SWIM)));
    for (const side of [-1, 1]) { const line = []; for (let y = river.from; y <= river.to; y += 1) line.push(river.middle(y) + side * river.half(y), y); wall(line); }
    for (const y of this.chapter.pool ?? [-5]) wall([river.middle(y) - 20, y, river.middle(y) + 20, y]);
  }
  #things() {
    const { R, world, chapter } = this, fixed = (d, bounce) => world.createCollider(d.setRestitution(bounce).setFriction(0.1).setCollisionGroups(group(LOW, RING | LOOSE | SWIM)));
    this.solid = [];
    for (const r of chapter.rocks ?? []) { fixed(R.ColliderDesc.ball(r.r).setTranslation(r.x, r.y), 0.5); this.solid.push({ kind: 'rock', ...r }); }
    for (const r of chapter.reeds ?? []) { const wall = fixed(R.ColliderDesc.ball(r.r).setTranslation(r.x, r.y), 0.12); this.solid.push({ kind: r.weak ? 'weak' : r.dry ? 'dry' : 'reed', ...r, wall }); }
    for (const b of chapter.bridges ?? []) fixed(R.ColliderDesc.cuboid(12, 0.75).setTranslation(this.river.middle(b.y), b.y), 0.35);
    this.logs = (chapter.logs ?? []).map((l) => {
      const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(l.x, l.y).setRotation(l.a ?? 0.4).setAngularDamping(0.6).setCanSleep(false));
      world.createCollider(R.ColliderDesc.capsule((l.len ?? 2.4) / 2, 0.34).setDensity(14).setRestitution(0.35).setFriction(0.1).setCollisionGroups(group(LOOSE, BANK | LOW | LOOSE | RING | SWIM)), body);
      return { body, len: l.len ?? 2.4, awake: false };
    });
    this.beans = chapter.beans ?? []; this.food = chapter.food ?? [];
    let id = 0; this.ducks = (chapter.ducks ?? []).flatMap((g) => Array.from({ length: g.n ?? 1 }, (_, i) => ({ id: id++, home: g, x: g.x + Math.cos(i * 2.4) * (0.5 + i * 0.35), y: g.y + Math.sin(i * 2.4) * (0.5 + i * 0.35), vx: 0, vy: 0, a: this.dice() * 6, s: 'idle', t: 0, spot: 0, hits: 0 })));
  }

  // ---- what a player does -------------------------------------------------------------------------------------------
  angle(p) { return this.body.rotation() + p.a; }
  seatAt(p, r = RAFT.seat) { const a = this.angle(p), c = this.body.translation(); return { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r }; }
  press(i, x = 0, y = 0) {
    const p = this.p[i]; if (!p || this.over || this.done || p.t >= 0 || p.lock > 0 || p.gap > 0 || p.away > 0) return false;
    if (p.animal === 'cat' && p.on > 0) return false;
    p.t = 0; p.side = 0; this.aim(i, x, y); return true;
  }
  aim(i, x, y) { const p = this.p[i]; if (!p) return; const l = Math.hypot(x, y); p.aim.x = l > 1 ? x / l : x; p.aim.y = l > 1 ? y / l : y; }
  #tilt(p) { return tiltOf(this.angle(p), p.aim, p); }
  power(t) { return powerOf(t); }
  /** `held`: how long the phone itself counted; believed as long as it is near our own count */
  release(i, held = null) {
    const p = this.p[i]; if (!p || p.t < 0) return; if (held !== null) p.t = clamp(held, Math.max(0, p.t - 0.3), p.t + 0.3); const t = p.t; p.t = -1; p.gap = FART.gap; if (this.over || this.done) return;
    let power = this.power(t);
    if (p.mode === 'water') return this.#slipper(p, power);
    if (p.animal === 'dog' && p.on > 0) return;
    if (p.food?.kind === 'radish') return;
    if (this.feast) return this.#join(p, power);
    if (p.patch) return this.#pump(p, power);
    if (p.food?.kind === 'lablabi') { for (let k = 0; k < 4; k++) p.shots.push({ at: this.time + k * 0.17, power: 0.24 + power * 0.26 }); p.food.shots = (p.food.shots ?? 3) - 1; this.tell('rapid', { s: i }); if (p.food.shots <= 0) p.food = null; return; }
    if (p.animal === 'horse' && p.on > 0) { p.on = 0; p.wait = ABILITY.horse.wait; return this.#rocket(p, power); }
    this.#fart(p, power);
  }
  cancel(i) { const p = this.p[i]; if (p) p.t = -1; }

  #fart(p, power, { free = false, kind = '' } = {}) {
    const milk = p.food?.kind === 'laban', now = this.time; let gain = 1;
    const friends = this.last.filter((f) => now - f.at < FART.chorus && f.i !== p.i), n = new Set(friends.map((f) => f.i)).size;
    if (n && power > 0.35) { gain += FART.chorusGain * n; this.tell('chorus', { n: n + 1, s: p.i }); }
    this.last = [...this.last.filter((f) => now - f.at < 2), { i: p.i, at: now, power }];
    const j = FART.push * this.crew * power * gain * (milk ? 0.55 : 1) * (this.p.some((q) => q.wet > 0) ? 0.88 : 1);
    this.#shove(p, j * FART.now, p.tilt, milk); this.jets.push({ p, left: j * (1 - FART.now), tilt: p.tilt, time: 0.14 + 0.34 * Math.min(1.4, power), milk });
    p.stats.farts++; p.stats.power += power; const mega = power > 1.18; if (mega) p.stats.mega++;
    const a = this.angle(p) + p.tilt, at = this.seatAt(p, RAFT.bottom + 0.35);
    this.tell('fart', { s: p.i, p: +power.toFixed(2), a: +a.toFixed(2), kind: kind || (milk ? 'laban' : mega ? 'mega' : '') });
    this.#blow(at.x, at.y, a, power, p);
    if (!free && !milk) { p.heat += (FART.heatLeast + FART.heat * Math.min(1, power)) * (this.p.length < 4 ? 0.75 : 1); if (p.heat >= 1) this.#hot(p); }
  }
  #shove(p, j, tilt, flat) {
    const a = this.angle(p) + Math.PI + tilt, f = { x: Math.cos(a) * j, y: Math.sin(a) * j }, k = this.z > 0 ? 0.6 : 1; f.x *= k; f.y *= k;
    if (flat) this.body.applyImpulse(f, true); else this.body.applyImpulseAtPoint(f, this.seatAt(p, this.lever), true);
  }
  #hot(p) { p.heat = 1; p.lock = FART.lockHot; p.t = -1; this.tell('hot', { s: p.i }); }
  #burst(p) {
    p.t = -1; p.lock = FART.lockBurst; p.heat = 1; p.stats.bursts++;
    if (p.mode === 'water') return;
    p.tilt = (this.dice() - 0.5) * 2 * FART.aim; const j = FART.push * this.crew * 0.8; this.#shove(p, j, p.tilt); this.body.applyTorqueImpulse((this.dice() < 0.5 ? -1 : 1) * 190, true);
    this.tell('burst', { s: p.i, a: +(this.angle(p) + p.tilt).toFixed(2) });
  }
  #rocket(p, power) {
    const a = this.angle(p) + Math.PI + p.tilt, off = Math.abs(wrap(a - Math.PI / 2)); this.#fart(p, 1.1 + power * 1.3, { free: true, kind: 'rocket' });
    if (off > 0.26) { this.body.applyTorqueImpulse((wrap(a - Math.PI / 2) > 0 ? -1 : 1) * RAFT.inertia * 7.5, true); this.tell('blender', { s: p.i }); }
  }
  /** gas reaches ducks (and reeds, on the screen) */
  #blow(x, y, a, power, p) {
    const reach = 2.2 + 2.4 * power;
    for (const d of this.ducks) {
      if (d.s === 'gone') continue; if (d.s === 'ring') { if (Math.abs(wrap(this.body.rotation() + d.spot - this.angle(p))) < 0.8) this.#scare(d, Math.cos(a) * 6, Math.sin(a) * 6, p); continue; } const dx = d.x - x, dy = d.y - y, r = Math.hypot(dx, dy); if (r > reach || (r > 0.8 && Math.abs(wrap(Math.atan2(dy, dx) - a)) > 0.75)) continue;
      this.#scare(d, Math.cos(a) * (4 + 4 * power), Math.sin(a) * (4 + 4 * power), p);
    }
  }
  #scare(d, vx, vy, p) { d.vx = vx; d.vy = vy; d.hits++; d.s = d.hits > 1 ? 'flee' : 'stun'; d.t = d.hits > 1 ? 4 : 2.2; if (p) p.stats.ducks++; this.tell('duck', { d: d.id, w: 'hit' }); }

  // ---- together ----------------------------------------------------------------------------------------------------
  #join(p, power) {
    const f = this.feast; if (f.got.has(p.i)) return; f.got.set(p.i, power); if (f.close === null) f.close = JUMP.window; this.tell('ready', { s: p.i, n: f.got.size });
    if (f.got.size >= this.p.filter((q) => q.mode === 'sit' && !q.lock && !q.away).length) f.close = 0;
  }
  #leap() {
    const f = this.feast, sum = [...f.got.values()].reduce((s, v) => s + Math.min(1.15, v), 0), total = sum / this.p.length; f.got.clear(); f.close = null;
    if (total < JUMP.least) { this.vz = 1.6; this.tell('flop', { p: +total.toFixed(2) }); return; }
    const v = this.body.linvel(); this.vz = JUMP.lift + JUMP.more * Math.min(1.1, total); this.z = 0.02; this.#fly(true);
    this.body.setLinvel({ x: v.x * 0.6, y: Math.max(v.y, 0) * 0.35 + JUMP.ahead }, true); this.body.setAngvel(this.body.angvel() * 0.4, true);
    this.feast = null; for (const p of this.p) { p.stats.farts++; p.t = -1; } this.tell('leap', { p: +total.toFixed(2) });
  }
  #fly(on) { this.flying = on; for (const s of this.skins) s.setCollisionGroups(group(RING, on ? BANK : BANK | LOW | LOOSE)); }
  /** turn round and blow into the ring instead of outwards */
  patch(i, on) { const p = this.p[i]; if (!p || p.mode !== 'sit') return; if (on && !this.holes.length && this.air > 0.92) return; if (p.patch !== on) { p.patch = on; p.t = -1; this.tell('turn', { s: i, on }); } }
  #pump(p, power) {
    this.air = Math.min(1, this.air + AIR.pump * power * (this.p.length < 4 ? 1.25 : 1)); const h = this.holes[0]; this.tell('pump', { s: p.i, p: +power.toFixed(2) });
    p.heat += 0.12 * power;
    if (h) { h.open -= AIR.mend * power; if (h.open <= 0) { this.holes.shift(); p.stats.mended++; this.tell('mended', { s: p.i }); } }
    if (!this.holes.length && this.air > 0.92) for (const q of this.p) if (q.patch) { q.patch = false; this.tell('turn', { s: q.i, on: false }); }
  }
  pull(i, on) { const p = this.p[i]; if (p && p.mode === 'sit') p.pull = !!on; }
  /** the jackal is eating: somebody slaps his hand */
  stop(i) { for (const q of this.p) if (q.hungry > 0 && q.i !== i) { q.hungry = 0; this.tell('stop', { s: i, o: q.i }); return; } }

  // ---- abilities ---------------------------------------------------------------------------------------------------
  act(i) {
    const p = this.p[i]; if (!p || p.wait > 0 || p.on > 0 || p.mode !== 'sit' || p.away > 0 || this.over || this.done) return false;
    const rule = ABILITY[p.animal]; p.on = rule.last; p.wait = rule.wait; const out = this.angle(p), at = this.seatAt(p, RAFT.bottom);
    if (p.animal === 'donkey') {
      p.on = 0.5; let hit = null;
      const cone = (x, y, r = 0) => { const dx = x - at.x, dy = y - at.y, d = Math.hypot(dx, dy) - r; return d < 2.5 && (d < 0.4 || Math.abs(wrap(Math.atan2(dy, dx) - out)) < 1.1); };
      for (const s of this.solid) if (!s.gone && cone(s.x, s.y, s.r)) hit = s.kind;
      for (const l of this.logs) { const t = l.body.translation(); if (cone(t.x, t.y, 0.6)) { hit = 'log'; l.body.applyImpulse({ x: Math.cos(out) * 160, y: Math.sin(out) * 160 }, true); } }
      for (const d of this.ducks) if (d.s !== 'gone' && cone(d.x, d.y, 0.3)) { hit = 'duck'; this.#scare(d, Math.cos(out) * 11, Math.sin(out) * 11, p); d.s = 'flee'; d.t = 4; }
      const edge = this.river.half(at.y) - Math.abs(at.x - this.river.middle(at.y)); if (edge < 1.6 && Math.cos(out) * (at.x - this.river.middle(at.y)) > 0) hit ??= 'bank';
      if (hit) { if (hit !== 'duck') this.body.applyImpulse({ x: -Math.cos(out) * FART.push * 1.25, y: -Math.sin(out) * FART.push * 1.25 }, true); this.tell('kick', { s: i, w: hit }); }
      else { const near = this.p.filter((q) => q.i !== i && q.mode === 'sit'); const q = near[Math.floor(this.dice() * near.length)]; this.tell('kick', { s: i, w: q ? 'friend' : 'air', o: q?.i }); if (q) { p.stats.kicked++; this.fall(q, 'kick'); } }
    } else {
      this.tell('act', { s: i });
      if (p.animal === 'buffalo') { this.heat = Math.max(0, this.heat - 0.045); this.#spill(0.02, p, 'water'); }
    }
    return true;
  }

  // ---- mishaps -----------------------------------------------------------------------------------------------------
  shielded() { return this.p.some((p) => p.animal === 'sheep' && p.on > 0); }
  #spill(n, by, why) {
    if (n <= 0 || this.chapter.pool || this.p.some((p) => p.animal === 'cat' && p.on > 0 && p.mode === 'sit') || (why !== 'spin' && why !== 'water' && why !== 'eat' && this.shielded())) return;
    n = Math.min(n * this.hard * this.small, this.amount); this.amount -= n; if (by) by.stats.spilled += n; this.lost = (this.lost ?? 0) + n;
    if (this.rested.spill <= 0 && this.lost > 0.012) { this.tell('spill', { n: +this.lost.toFixed(3), w: why, s: by?.i }); this.lost = 0; this.rested.spill = 0.35; }
  }
  /** whoever pushed last gets the blame */
  #blame() { const f = this.last.filter((q) => this.time - q.at < 1.6).sort((a, b) => b.power - a.power)[0]; return f ? this.p[f.i] : null; }
  #hole(x, y, why) {
    if (this.rested.hole > 0 || this.holes.length >= 3 || this.chapter.pool || this.shielded()) return; const c = this.body.translation();
    this.rested.hole = 4; this.holes.push({ a: wrap(Math.atan2(y - c.y, x - c.x) - this.body.rotation()), open: 1 }); this.tell('hole', { a: +this.holes.at(-1).a.toFixed(2), w: why });
  }
  fall(p, why) {
    if (p.mode !== 'sit' || this.flying) return; const a = this.angle(p), at = this.seatAt(p, RAFT.ring + 0.9), v = this.body.linvel();
    p.mode = 'water'; p.t = -1; p.patch = false; p.pull = false; p.on = 0; p.rope = FALL.rope; p.since = 0; p.stats.falls++; this.rested.fall = FALL.rest; p.skin.setEnabled(false);
    p.body = this.world.createRigidBody(this.R.RigidBodyDesc.dynamic().setTranslation(at.x, at.y).setLinvel(v.x + Math.cos(a) * 4, v.y + Math.sin(a) * 4).setLinearDamping(0).setCanSleep(false).lockRotations());
    this.world.createCollider(this.R.ColliderDesc.ball(0.4).setMass(12).setRestitution(0.4).setCollisionGroups(group(SWIM, BANK | LOW | LOOSE | SWIM)), p.body);
    this.tell('fall', { s: p.i, w: why });
  }
  #climb(p) { this.world.removeRigidBody(p.body); p.body = null; p.mode = 'sit'; p.t = -1; p.skin.setEnabled(true); p.gap = 0.3; for (const q of this.p) q.pull = false; this.tell('back', { s: p.i }); }
  #slipper(p, power) {
    const l = Math.hypot(p.aim.x, p.aim.y), c = this.body.translation(), me = p.body.translation(); let a = l > 0.12 ? Math.atan2(p.aim.y, p.aim.x) : null;
    if (a === null) { const d = this.ducks.filter((q) => q.s !== 'gone').sort((q, r) => Math.hypot(q.x - me.x, q.y - me.y) - Math.hypot(r.x - me.x, r.y - me.y))[0]; a = d ? Math.atan2(d.y - me.y, d.x - me.x) : Math.atan2(c.y - me.y, c.x - me.x); }
    const v = 7 + 6 * Math.min(1, power); this.slippers.push({ x: me.x, y: me.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, left: 0.62, s: p.i }); p.gap = 0.45; p.stats.throws++; this.tell('throw', { s: p.i, a: +a.toFixed(2), v: +v.toFixed(1) });
  }

  // ---- one sixtieth of a second ------------------------------------------------------------------------------------
  step() {
    const dt = STEP, { body, river, p: crew } = this; this.time += dt; this.tick++; for (const k in this.rested) if (this.rested[k] > 0) this.rested[k] -= dt;
    if (this.over || this.done) { this.after = (this.after ?? 0) + dt; }
    const c = body.translation(), turn = body.rotation(), playing = !this.over && !this.done;
    for (const p of crew) {
      if (p.lock > 0) { p.lock -= dt; p.heat = Math.max(p.heat - FART.coolHot * dt, 0.02); if (p.lock <= 0) { p.lock = 0; p.heat = Math.min(p.heat, 0.25); this.tell('cool', { s: p.i }); } }
      if (p.gap > 0) p.gap -= dt; if (p.wet > 0) { p.wet -= dt; if (p.wet <= 0) { p.wet = 0; this.tell('shake', { s: p.i }); this.heat -= 0.02; } } if (p.away > 0) p.away -= dt;
      if (p.on > 0) { p.on -= dt; if (p.on <= 0) { p.on = 0; this.tell('actend', { s: p.i }); if (p.animal === 'sheep') p.wet = 7; if (p.animal === 'jackal') p.hungry = 5; } } else if (p.wait > 0) p.wait -= dt;
      if (p.hungry > 0) { p.hungry -= dt; this.#spill(0.02 * dt, p, 'eat'); p.stats.eaten += 0.02 * dt; }
      if (p.food) { p.food.left -= dt; if (p.food.kind === 'radish' && p.food.left <= p.food.at) { p.tilt = this.#tilt(p); p.food = null; this.#fart(p, 2, { free: true, kind: 'radish' }); } else if (p.food.left <= 0) p.food = null; }
      p.tilt = this.#tilt(p);
      if (p.t >= 0) { p.t += dt * (p.food?.kind === 'lablabi' ? 2 : 1); if (p.t > FART.burst) { if (this.feast) this.release(p.i); else if (p.food?.kind === 'radish' || (p.animal === 'dog' && p.on > 0)) p.t = FART.full; else this.#burst(p); } }
      else if (!p.lock && p.heat > 0) p.heat = Math.max(0, p.heat - FART.cool * dt);
      while (p.shots.length && p.shots[0].at <= this.time) this.#fart(p, p.shots.shift().power, { free: true, kind: 'rapid' });
    }
    this.jets = this.jets.filter((j) => { const part = Math.min(1, dt / j.time), f = j.left * part; this.#shove(j.p, f, j.tilt, j.milk); j.left -= f; j.time -= dt; return j.time > 0; });
    if (this.feast) { const f = this.feast; f.left -= dt; if (f.close !== null && (f.close -= dt) <= 0) this.#leap(); else if (f.left <= 0) { this.feast = null; this.tell('feastend', {}); } }

    // the water: carried along, held back, turned by whirlpools
    const v = body.linvel(), w = body.angvel(), F = { x: 0, y: 0 }, mean = { x: 0, y: 0 }; let curl = 0;
    for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2, rx = Math.cos(a) * 1.4, ry = Math.sin(a) * 1.4; river.flow(c.x + rx, c.y + ry, F); mean.x += F.x / 4; mean.y += F.y / 4; curl += (rx * F.y - ry * F.x) / (1.96 * 4); }
    const sits = crew.some((q) => q.animal === 'buffalo' && q.on > 0 && q.mode === 'sit'), dog = crew.find((q) => q.animal === 'dog' && q.on > 0 && q.mode === 'sit'), hang = this.ducks.filter((d) => d.s === 'ring').length;
    const wet = this.flying ? 0.06 : 1, still = this.done ? 3.2 : 1, sx = v.x - mean.x * (sits ? 0.2 : 1), sy = v.y - mean.y * (sits ? 0.2 : this.done ? 0 : 1), slow = (RAFT.drag * (1 + (1 - this.air) * 1.3 + hang * 0.13) * (sits ? 2.2 : 1) * still + RAFT.dragFast * Math.hypot(sx, sy)) * wet;
    body.applyImpulse({ x: -sx * slow * RAFT.mass * dt, y: -sy * slow * RAFT.mass * dt }, true);
    body.applyTorqueImpulse(-(w - curl * wet * (sits ? 0.1 : 1)) * (RAFT.spinDrag * (sits ? 6 : dog ? 3.5 : 1) * still + RAFT.spinDragFast * Math.abs(w)) * (wet < 1 ? 0.15 : 1) * RAFT.inertia * dt, true);
    if (dog && dog.t >= 0) body.applyImpulse({ x: dog.aim.x * 3.4 * RAFT.mass * dt, y: dog.aim.y * 1.4 * RAFT.mass * dt }, true);

    for (const l of this.logs) { const t = l.body.translation(); if (!l.awake && t.y - c.y > 26) continue; l.awake = true; const q = l.body.linvel(); river.flow(t.x, t.y, F); const m = l.body.mass(); l.body.applyImpulse({ x: (F.x - q.x) * 1.1 * m * dt, y: (F.y * 0.55 - q.y) * 1.1 * m * dt }, true); }
    this.#swim(dt, c, F);

    const before = body.linvel(), bx = before.x, by = before.y; this.world.step(); const now = body.linvel(), hit = Math.hypot(now.x - bx, now.y - by);
    if (hit > 0.35 && playing) this.#bump(hit / (1 + RAFT.bounce), bx, by);
    this.#height(dt); if (playing && !this.chapter.pool) { this.#pot(dt); this.#air(dt); this.#pick(); this.#fish(dt); } this.#duck(dt); this.#fly2(dt);
    if (playing && body.translation().y >= this.chapter.length) { this.done = { time: this.time }; this.feast = null; for (const p of crew) { p.t = -1; p.food = null; p.shots = []; if (p.mode === 'water') this.#climb(p); } this.tell('finish', { result: this.result() }); }
  }
  #swim(dt, c, F) {
    for (const p of this.p) {
      if (p.mode !== 'water') continue; p.since += dt; const b = p.body, t = b.translation(), v = b.linvel(), pullers = this.p.filter((q) => q.pull && q.mode === 'sit').length, m = b.mass();
      this.river.flow(t.x, t.y, F); b.applyImpulse({ x: (F.x - v.x) * 1.6 * m * dt, y: (F.y - v.y) * 1.6 * m * dt }, true);
      p.rope -= (pullers * FALL.pull + (p.since > FALL.after ? FALL.alone * (1 + (p.since - FALL.after) * 0.4) : 0)) * dt; if (pullers) for (const q of this.p) if (q.pull) q.stats.pulls += dt;
      const dx = t.x - c.x, dy = t.y - c.y, d = Math.hypot(dx, dy) || 1, r = p.rope + RAFT.ring * 0.4;
      if (d > r) { const nx = dx / d, ny = dy / d, rv = this.body.linvel(), out = (v.x - rv.x) * nx + (v.y - rv.y) * ny, j = (Math.max(0, out) + (d - r) * 5) * m; b.applyImpulse({ x: -nx * j, y: -ny * j }, true); this.body.applyImpulse({ x: nx * j * 0.35, y: ny * j * 0.35 }, true); }
      if (p.rope < FALL.climb - RAFT.ring * 0.4 + 0.25) this.#climb(p);
    }
  }
  /** something was hit: what, how hard, with whose bottom */
  #bump(speed, vx, vy) {
    const c = this.body.translation(); let best = null;
    const near = (kind, x, y, r, ref) => {
      const d = Math.hypot(x - c.x, y - c.y), gap = d - r - RAFT.ring; if (gap < 0.12 && (!best || gap < best.gap)) best = { kind, gap, seat: -1, x: c.x + ((x - c.x) / d) * RAFT.ring, y: c.y + ((y - c.y) / d) * RAFT.ring, ref };
      for (const p of this.p) { if (p.mode !== 'sit') continue; const s = this.seatAt(p, RAFT.bottom), g = Math.hypot(x - s.x, y - s.y) - r - RAFT.bottomR; if (g < 0.12 && (!best || g < best.gap)) best = { kind, gap: g, seat: p.i, x: s.x, y: s.y, ref }; }
    };
    this.solid.forEach((s, i) => { if (!s.gone && Math.abs(s.y - c.y) < 5) near(s.kind, s.x, s.y, s.r, i); });
    for (const l of this.logs) { const t = l.body.translation(), a = l.body.rotation() + Math.PI / 2; if (Math.hypot(t.x - c.x, t.y - c.y) < 6) for (const k of [-0.5, -0.17, 0.17, 0.5]) near('log', t.x + Math.cos(a) * l.len * k, t.y + Math.sin(a) * l.len * k, 0.34); }
    if (!best) {
      let side = Math.sign(c.x - this.river.middle(c.y)) || 1; const bridge = (this.chapter.bridges ?? []).find((b) => Math.abs(b.y - c.y) < 3.6);
      if (bridge && this.river.half(c.y) - Math.abs(c.x - this.river.middle(c.y)) > 2.7) best = { kind: 'bridge', seat: -1, x: c.x, y: c.y + Math.sign(bridge.y - c.y) * RAFT.ring };
      else best = { kind: 'bank', seat: -1, x: c.x + side * RAFT.ring, y: c.y };
      let far = 0.5; for (const p of this.p) { if (p.mode !== 'sit') continue; const a = this.angle(p), k = best.kind === 'bank' ? Math.cos(a) * side : Math.sin(a) * Math.sign(best.y - c.y); if (k > 0.86 && k > far) { far = k; best.seat = p.i; } }
    }
    if (best.kind === 'weak' && speed > 0.9) return this.#smash(best, speed, vx, vy);
    if (this.rested.bump > 0 && speed < 1.4) return; this.rested.bump = 0.16;
    this.tell('bump', { w: best.kind, s: best.seat, p: +speed.toFixed(2), x: +best.x.toFixed(2), y: +best.y.toFixed(2), r: best.ref });
    const by = this.#blame(), soft = this.shielded() ? 0.25 : 1;
    this.#spill((speed * soft - POT.shockSafe) * POT.shockSpill, by, 'shock');
    const cat = this.p.find((q) => q.animal === 'cat' && q.on > 0); if (cat && speed > 1.9) { cat.on = 0; this.tell('scratch', { s: cat.i }); this.rested.hole = 0; this.#hole(best.x, best.y, 'cat'); }
    if (best.kind === 'dry' && speed > 0.7) this.#hole(best.x, best.y, 'dry'); else if (best.kind === 'rock' && best.seat < 0 && speed > 2.5) this.#hole(best.x, best.y, 'rock');
    if (best.seat >= 0) { const p = this.p[best.seat]; if (p.t > 0.25 && !this.feast && speed > 1) this.release(p.i); }
    if (speed * soft > FALL.hit && this.rested.fall <= 0) { const a = Math.atan2(vy, vx), out = this.p.filter((q) => q.mode === 'sit').sort((q, r) => Math.cos(this.angle(r) - a) - Math.cos(this.angle(q) - a))[0]; if (out) this.fall(out, best.kind); }
  }
  /** thin reeds give way to a fast ring, and their neighbours with them */
  #smash(best, speed, vx, vy) {
    const list = []; this.solid.forEach((s, i) => { if (s.kind === 'weak' && !s.gone && Math.hypot(s.x - best.x, s.y - best.y) < 1.1 + speed * 0.9) { s.gone = true; this.world.removeCollider(s.wall, true); list.push(i); } });
    this.body.setLinvel({ x: vx * 0.72, y: vy * 0.72 }, true); this.tell('smash', { r: list, x: +best.x.toFixed(1), y: +best.y.toFixed(1), p: +speed.toFixed(1) });
  }
  #height(dt) {
    if (this.z <= 0 && this.vz <= 0) return; this.vz -= JUMP.gravity * dt; this.z += this.vz * dt; if (this.z > 0) return;
    const c = this.body.translation(), bridge = (this.chapter.bridges ?? []).find((b) => Math.abs(b.y - c.y) < 0.75 + RAFT.ring * 0.8), v = this.body.linvel();
    if (bridge && this.flying) { const over = c.y > bridge.y - 1.2; this.z = 0.02; this.vz = 4.4; this.body.setLinvel({ x: v.x * 0.5, y: over ? 3.2 : -3.4 }, true); this.tell('boing', { w: over ? 'over' : 'back' }); this.#spill(0.03, null, 'shock'); return; }
    const p = Math.min(1.6, -this.vz / 6); this.z = 0; this.vz = 0; if (this.flying) this.#fly(false); this.tell('land', { p: +p.toFixed(2) }); if (p > 0.6) this.#spill(0.012 * p, null, 'shock');
  }
  #pot(dt) {
    this.heat = Math.max(0, this.heat - (dt * this.small) / (this.chapter.warm ?? 185)); const w = Math.abs(this.body.angvel());
    if (w > POT.spinSafe && this.z <= 0) { this.#spill((w - POT.spinSafe) * POT.spinSpill * dt, this.#blame(), 'spin'); } if (w > POT.dizzy && this.z <= 0) { this.spun += dt; if (this.spun > 0.6 && this.rested.dizzy <= 0) { this.rested.dizzy = 7; this.tell('dizzy', {}); } } else this.spun = Math.max(0, this.spun - dt * 2);
    if (w > FALL.spin && this.spun > 0.5 && this.rested.fall <= 0) { const on = this.p.filter((q) => q.mode === 'sit'); if (on.length > 1) this.fall(on[Math.floor(this.dice() * on.length)], 'spin'); }
    if (this.amount <= 0.004) { this.amount = 0; this.#lose('empty'); }
  }
  #air(dt) { if (this.holes.length) this.air = Math.max(0, this.air - AIR.leak * this.small * this.holes.length ** 0.8 * dt); if (this.air < AIR.low && !this.warned) { this.warned = true; this.tell('sinking', {}); } if (this.air > 0.6) this.warned = false; if (this.air <= 0) this.#lose('sunk'); }
  #lose(why) { this.over = { why, time: this.time }; this.feast = null; for (const p of this.p) p.t = -1; this.tell('lose', { w: why }); }
  #pick() {
    const c = this.body.translation(); if (this.z > 0.8) return;
    this.beans.forEach((b, i) => { if (Math.abs(b.y - c.y) > 3 || this.taken.has(i) || Math.hypot(b.x - c.x, b.y - c.y) > RAFT.ring + 0.75) return; this.taken.add(i); this.amount = Math.min(1, this.amount + POT.bean); this.got = (this.got ?? 0) + 1; this.tell('bean', { i }); });
    this.food.forEach((f, k) => {
      const i = 1000 + k; if (Math.abs(f.y - c.y) > 3.5 || this.taken.has(i) || Math.hypot(f.x - c.x, f.y - c.y) > RAFT.ring + 0.8) return;
      if (f.kind === 'bagilla') { if (this.feast) return; this.taken.add(i); this.feast = { left: JUMP.time, got: new Map(), close: null }; for (const p of this.p) { p.lock = 0; p.heat = 0; p.patch = false; } this.back.push({ i, at: this.time + JUMP.time + 3.5, y: f.y }); this.tell('food', { i, w: 'bagilla', s: -1 }); return; }
      const p = this.p.filter((q) => q.mode === 'sit').sort((q, r) => { const a = this.seatAt(q), b = this.seatAt(r); return Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y); })[0]; if (!p) return;
      this.taken.add(i); const last = FOOD[f.kind]; p.food = { kind: f.kind, left: last, at: f.kind === 'radish' ? last - 1.2 - this.dice() * 3.6 : 0 }; p.lock = 0; p.heat = 0; this.tell('food', { i, w: f.kind, s: p.i });
    });
    this.back = this.back.filter((b) => { if (this.time < b.at) return true; if (c.y > b.y + 9) return false; this.taken.delete(b.i); this.tell('again', { i: b.i }); return false; });
  }
  /** a fish jumps, and no dog can bear that */
  #fish(dt) {
    if (this.rested.fish > 0) return; this.rested.fish = 11 + this.dice() * 9; const c = this.body.translation(), a = this.dice() * 6.28, x = c.x + Math.cos(a) * 3.6, y = c.y + 1 + Math.sin(a) * 3.2; if (Math.abs(x - this.river.middle(y)) > this.river.half(y) - 0.7) return;
    this.tell('fish', { x: +x.toFixed(1), y: +y.toFixed(1) });
    for (const p of this.p) if (p.animal === 'dog' && p.mode === 'sit') { p.away = 1.9; p.t = -1; p.on = 0; this.tell('hop', { s: p.i, x: +x.toFixed(1), y: +y.toFixed(1) }); }
  }
  #duck(dt) {
    const c = this.body.translation(), v = this.body.linvel(), F = { x: 0, y: 0 };
    for (const d of this.ducks) {
      if (d.s === 'gone' || Math.abs(d.y - c.y) > 30) continue; d.t -= dt; const dx = c.x - d.x, dy = c.y - d.y, r = Math.hypot(dx, dy) || 1; this.river.flow(d.x, d.y, F); let wx = F.x * 0.2, wy = F.y * 0.2, hard = 3;
      if (d.s === 'idle') { d.a += (this.dice() - 0.5) * dt * 6; wx += Math.cos(d.a) * 0.35 + (d.home.x - d.x) * 0.2; wy += Math.sin(d.a) * 0.35 + (d.home.y - d.y) * 0.2; if (r < 9.5 && !this.over && !this.done) { d.s = 'chase'; this.tell('duck', { d: d.id, w: 'chase' }); } }
      else if (d.s === 'chase') { const lead = Math.min(1.2, r / 4); wx = ((dx + v.x * lead) / r) * 3.3 + v.x * 0.25; wy = ((dy + v.y * lead) / r) * 3.3 + v.y * 0.25; if (r < RAFT.ring + 0.75 && this.z <= 0) { d.s = 'ring'; d.t = 7; d.spot = wrap(Math.atan2(-dy, -dx) - this.body.rotation()); this.tell('duck', { d: d.id, w: 'ring' }); } if (r > 22 && dy > 0) d.s = 'gone'; }
      else if (d.s === 'ring') { const a = this.body.rotation() + d.spot; d.x = c.x + Math.cos(a) * 1.55; d.y = c.y + Math.sin(a) * 1.55; d.a = a + Math.PI; d.vx = v.x; d.vy = v.y; if (!this.over && !this.done) this.#spill(0.011 * dt, null, 'eat'); if (d.t <= 0 || this.over || this.done || Math.abs(this.body.angvel()) > 3.6) { this.#scare(d, Math.cos(a) * 5, Math.sin(a) * 5, null); d.s = 'stun'; } continue; }
      else if (d.s === 'stun') { hard = 1.4; if (d.t <= 0) d.s = 'chase'; } else if (d.s === 'flee') { hard = 0.8; const s = Math.sign(d.x - this.river.middle(d.y)) || 1; wx = s * 5; wy = 2; if (d.t <= 0) { d.s = 'gone'; continue; } }
      d.vx += (wx - d.vx) * Math.min(1, hard * dt); d.vy += (wy - d.vy) * Math.min(1, hard * dt); d.x += d.vx * dt; d.y += d.vy * dt; const h = this.river.half(d.y) - 0.5, m = this.river.middle(d.y); if (d.s !== 'flee') d.x = clamp(d.x, m - h, m + h);
      if (d.s === 'stun') d.a += dt * 11; else if (Math.hypot(d.vx, d.vy) > 0.4) d.a += wrap(Math.atan2(d.vy, d.vx) - d.a) * Math.min(1, dt * 6);
    }
  }
  /** slippers in the air */
  #fly2(dt) {
    this.slippers = this.slippers.filter((s) => {
      s.x += s.vx * dt; s.y += s.vy * dt; s.left -= dt; const by = this.p[s.s];
      for (const d of this.ducks) if (d.s !== 'gone' && d.s !== 'flee' && Math.hypot(d.x - s.x, d.y - s.y) < 0.75) { this.#scare(d, s.vx * 0.7, s.vy * 0.7, by); d.s = 'flee'; d.t = 4; this.tell('slap', { s: s.s, d: d.id, x: +s.x.toFixed(1), y: +s.y.toFixed(1) }); return false; }
      for (const p of this.p) if (p.i !== s.s && p.mode === 'sit') { const q = this.seatAt(p, RAFT.bottom); if (Math.hypot(q.x - s.x, q.y - s.y) < 0.6) { this.tell('slap', { s: s.s, o: p.i, x: +s.x.toFixed(1), y: +s.y.toFixed(1) }); if (!this.over && !this.done) this.#fart(p, 0.45, { free: true, kind: 'slap' }); return false; } }
      if (s.left <= 0) { this.tell('plop', { x: +s.x.toFixed(1), y: +s.y.toFixed(1) }); return false; } return true;
    });
  }

  // ---- what there is to see ----------------------------------------------------------------------------------------
  view() {
    const c = this.body.translation(), v = this.body.linvel();
    return { t: this.time, x: c.x, y: c.y, a: this.body.rotation(), vx: v.x, vy: v.y, w: this.body.angvel(), z: this.z, air: this.air, amount: this.amount, heat: this.heat, holes: this.holes.map((h) => h.a), feast: this.feast ? { left: this.feast.left, got: this.feast.got.size } : null,
      p: this.p.map((p) => { const b = p.body?.translation(); return { m: p.mode === 'sit' ? 0 : 1, c: p.t < 0 ? -1 : p.t, k: p.tilt, h: p.heat, l: p.lock, on: p.on, w: p.wait, f: p.food?.kind ?? null, x: b?.x ?? 0, y: b?.y ?? 0, r: p.rope, b: p.patch, u: p.pull, n: p.hungry > 0, d: p.away > 0, wet: p.wet > 0 }; }),
      ducks: this.ducks.filter((d) => d.s !== 'gone' && Math.abs(d.y - c.y) < 26).map((d) => ({ id: d.id, x: d.x, y: d.y, a: d.a, s: d.s })), logs: this.logs.map((l) => { const t = l.body.translation(); return { x: t.x, y: t.y, a: l.body.rotation() }; }) };
  }
  result() {
    const all = this.beans.length || 1, stars = [this.amount >= 0.7, this.heat >= 0.4, (this.got ?? 0) / all >= 0.65].filter(Boolean).length;
    return { time: +this.time.toFixed(1), amount: +this.amount.toFixed(3), heat: +this.heat.toFixed(3), beans: this.got ?? 0, all, stars, crew: this.p.map((p) => ({ i: p.i, name: p.name, animal: p.animal, tint: p.tint, ...Object.fromEntries(Object.entries(p.stats).map(([k, v]) => [k, +v.toFixed(3)])) })) };
  }
}
