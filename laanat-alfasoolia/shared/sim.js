// The rules of the river. One Run is one try at one chapter; the server runs it for a room, the phone runs it for whoever plays alone.
// Nothing here draws or makes noise: what happened is put in `events`, what is there is in `view()`.
// Places: x, y on the map for the bodies; s, d on the river (metres down, metres right of the middle) for everything that knows the course.
import { STEP, RAFT, SEATS, WALK, FART, POT, AIR, FALL, JUMP, WRECK, BOOM, ABILITY, FOOD, SOLO, SHARP, FIRE, CHASE } from './tuning.js';
import { River, clamp, dice, wrap } from './river.js';
import { isle } from './chapters.js';
import { DEADLY, MOVES, LOW as LOWEST, FALL_TIME, dropAt, gust, netLow, onMap, parts } from './movers.js';

const BANK = 1, LOW = 2, RING = 8, SWIM = 16, group = (is, meets) => (is << 16) | meets, RAD = Math.PI / 180;
/** where on the ring somebody may go: their own part of it, and not into the neighbour. `was` keeps the side when the wish is right opposite */
export function reachOf(seat, wish, was = 0) {
  if (seat.wide >= 179 * RAD) return { a: wish, over: 0 }; let q = wrap(wish - seat.mid); if (Math.abs(q) > Math.PI - 0.6 && was) q = Math.sign(was) * Math.abs(q);
  const most = seat.wide - WALK.margin, over = Math.abs(q) - most; return over > 0 ? { a: seat.mid + Math.sign(q) * most, over: Math.sign(q) * Math.min(1, over / WALK.over) } : { a: seat.mid + q, over: 0 };
}
/** how fast somebody goes along the ring: the longer the own part, the faster */
export const paceOf = (seat) => WALK.speed + WALK.wide * clamp(seat.wide / Math.PI);
/** how much of the push is left while still far from where the finger is */
export const onWay = (gap) => 1 - WALK.weak * clamp((Math.abs(gap) - WALK.far) / 1.1);
/** one step of walking along the ring towards a place in the own part */
export function walk(seat, a, to, dt) { const gap = seat.wide >= 179 * RAD ? wrap(to - a) : wrap(to - seat.mid) - wrap(a - seat.mid), most = paceOf(seat), v = clamp(gap * WALK.snap, -most, most); return a + (Math.abs(v * dt) > Math.abs(gap) ? gap : v * dt); }
/** seconds of holding until the bang, for a crew of so many */
export const holdTime = (n) => FART.burst * (FART.last[n] ?? 1);
/** how hard a bottom pushes: `heat` 0..1 */
export const thrust = (n, heat) => FART.push * (FART.crew[n] ?? 0.5) * (1 + FART.greed * clamp((heat - FART.red) / (1 - FART.red)));
export const seatsFor = (n) => (SEATS[n] ?? SEATS[4]).map(([mid, wide, start]) => ({ mid: mid * RAD, wide: wide * RAD, start: start * RAD }));

export class Run {
  /** seats: [{ name, animal, tint, bot }]; `from`: a station of an earlier try, see `again()`; `leader`: the seat of somebody who plays alone among friends made of code */
  constructor(R, { chapter, seats, seed = 7, from = null, leader = -1 }) {
    this.leader = leader; this.R = R; this.chapter = chapter; this.river = new River(chapter); this.way = chapter.way ?? null; this.dice = dice(seed); this.tick = 0; this.events = []; this.over = this.done = this.wreck = null;
    this.saved = from ?? { n: 0, s: chapter.pool ? 1 : 2, amount: 1, heat: 1, time: 0, taken: [] }; this.time = this.saved.time; this.amount = this.saved.amount; this.heat = this.saved.heat; this.taken = new Set(this.saved.taken); this.got = this.saved.taken.length;
    this.air = 1; this.holes = []; this.z = 0; this.vz = 0; this.turbo = 0; this.feast = null; this.chorus = { gain: 1, till: 0 }; this.slippers = []; this.back = []; this.last = []; this.wrecks = this.saved.wrecks ?? 0;
    this.rested = { fall: 0, hole: 0, bump: 0, spill: 0, fish: 8, dizzy: 0, net: 0, crush: 0, shock: 0, close: 4 }; this.spun = 0; this.grace = 0; this.tense = 9; this.hunt = null;
    const w = this.world = new R.World({ x: 0, y: 0 }); w.timestep = STEP; this.#banks(); this.#things();
    const at = this.river.put(this.saved.s, 0), body = this.body = w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(at.x, at.y).setRotation(this.river.dir(this.saved.s) - Math.PI / 2).setCanSleep(false).setCcdEnabled(true).setAdditionalMassProperties(RAFT.mass, { x: 0, y: 0 }, RAFT.inertia));
    const skin = (d) => w.createCollider(d.setDensity(0).setRestitution(RAFT.bounce).setFriction(RAFT.friction).setCollisionGroups(group(RING, BANK | LOW)), body); this.skins = [skin(R.ColliderDesc.ball(RAFT.ring))];
    const place = seatsFor(seats.length); this.p = seats.map((s, i) => {
      const { mid, wide, start: a } = place[i], own = skin(R.ColliderDesc.ball(RAFT.bottomR).setTranslation(Math.cos(a) * RAFT.bottom, Math.sin(a) * RAFT.bottom)); this.skins.push(own);
      return { i, name: s.name ?? '', animal: s.animal, tint: s.tint ?? 0, mid, wide, a, start: a, skin: own, t: -1, want: null, lean: 0, side: 0, heat: 0, lock: 0, gap: 0, idle: 9, strong: s.strong ?? (i === leader ? SOLO.strong : 1), mode: 'sit', body: null, rope: 0, pump: false, pull: false, wait: 3, on: 0, rocket: 0, wet: 0, hungry: 0, away: 0, food: null,
        stats: { farts: 0, power: 0, mega: 0, bursts: 0, falls: 0, spilled: 0, pulls: 0, mended: 0, throws: 0, ducks: 0, kicked: 0, eaten: 0, ...this.saved.stats?.[i] } };
    });
    body.recomputeMassPropertiesFromColliders(); // otherwise it weighs nothing until the first step
    this.s = this.saved.s; this.d = 0; this.dir = this.river.dir(this.s); this.here = { s: this.s, d: 0 }; this.passed = this.river.falls.map((f) => f.s < this.s);
  }
  free() { this.world.free(); }
  tell(k, more) { this.events.push({ k, ...more }); }
  drain() { const e = this.events; this.events = []; return e; }
  /** what the next try begins with, after the pot was empty; `going`: nothing was lost, only the crew changes */
  again(going = false) { const more = { wrecks: this.wrecks, stats: this.p.map((p) => p.stats) }; return going ? { ...this.saved, ...more, amount: this.amount, heat: this.heat, time: this.time, taken: [...this.taken].filter((i) => i < 1000) } : { ...this.saved, ...more, amount: Math.max(POT.again, this.saved.amount), heat: Math.max(0.5, this.saved.heat) }; }

  // ---- building the river -------------------------------------------------------------------------------------------
  open(s, side) { return this.chapter.gaps?.some((g) => g.side === side && s >= g.from && s <= g.to); }
  #banks() {
    const { R, river, world } = this, wall = (points) => points.length > 3 && world.createCollider(R.ColliderDesc.polyline(new Float32Array(points)).setRestitution(0.34).setFriction(0.1).setCollisionGroups(group(BANK, RING | SWIM)));
    for (const side of [-1, 1]) { let line = []; for (let s = river.from; s <= river.to; s += 1) { if (this.open(s, side)) { wall(line); line = []; continue; } const p = river.put(s, side * river.half(s)); line.push(p.x, p.y); } wall(line); }
    for (const s of this.chapter.pool ?? [-6, this.chapter.length + 15]) { const h = river.half(s) + 2, a = river.put(s, -h), b = river.put(s, h); wall([a.x, a.y, b.x, b.y]); }
  }
  #things() {
    const { R, world, chapter } = this, fixed = (d, bounce) => world.createCollider(d.setRestitution(bounce).setFriction(0.1).setCollisionGroups(group(LOW, RING | SWIM)));
    this.solid = []; this.movers = []; this.nets = []; this.drops = []; this.booms = []; this.winds = []; this.bridges = []; this.food = []; this.sharp = []; this.fires = []; const ducks = [];
    const stand = (kind, q, x, y, r, { l = 0, a = 0, bounce = 0.4, more = {} } = {}) => { const wall = fixed((l ? R.ColliderDesc.capsule(l, r).setRotation(a - Math.PI / 2) : R.ColliderDesc.ball(r)).setTranslation(x, y), bounce); const o = { kind, id: q.id, x, y, r, l, a, s: q.s, wall, ...more }; this.solid.push(o); return o; };
    for (const q of chapter.things ?? []) {
      if (q.k === 'pier' || q.k === 'rock') stand(q.k, q, q.x, q.y, q.r);
      else if (q.k === 'stake' || q.k === 'burr') this.sharp.push(q); else if (q.k === 'fire') this.fires.push({ q, k: 0 });
      else if (q.k === 'reed') stand(q.weak ? 'weak' : q.dry ? 'dry' : 'reed', q, q.x, q.y, q.r, { bounce: 0.1 });
      else if (q.k === 'isle') for (const b of isle(this.river, q)) stand('isle', q, b.x, b.y, b.r, { bounce: 0.2 });
      else if (q.k === 'wall') stand('wall', q, q.x, q.y, 0.42, { l: q.w - 0.42, a: q.a - Math.PI / 2, bounce: 0.3 });
      else if (q.k === 'boom') this.booms.push(stand('boom', q, q.mx, q.my, 0.2, { l: q.half + 0.5, a: q.a - Math.PI / 2, bounce: 0.1, more: { state: 0, k: 0, still: 0 } }));
      else if (q.k === 'bridge') { stand('bridge', q, q.mx, q.my, 0.75, { l: q.half + 0.6, a: q.a - Math.PI / 2, bounce: 0.3 }); this.bridges.push(q); }
      else if (q.k === 'net') this.nets.push(q); else if (q.k === 'drop') this.drops.push({ q, n: null }); else if (q.k === 'wind') this.winds.push(q); else if (q.k === 'food') this.food.push(q); else if (q.k === 'duck') ducks.push(q);
      else if (MOVES.has(q.k)) {
        const p0 = parts(q, 0)[0]; if (DEADLY.has(q.k)) { this.movers.push({ q, deadly: true, on: parts(q, 0).map(() => ({ live: false, part: null, at: { x: 0, y: 0, a: 0 } })) }); continue; }
        const many = q.k === 'herd' ? q.row.length : q.k === 'boat' ? Math.ceil((2 * q.half + 7) / q.v / q.every) + 1 : q.k === 'rotor' ? 1 : 2;
        this.movers.push({ q, on: Array.from({ length: many }, () => { const body = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(q.mx, q.my)), c = world.createCollider((p0.l ? R.ColliderDesc.capsule(p0.l, p0.r).setRotation(-Math.PI / 2) : R.ColliderDesc.ball(p0.r)).setRestitution(0.35).setFriction(0.1).setCollisionGroups(group(LOW, RING | SWIM)), body); c.setEnabled(false); return { body, c, live: false, off: 0, part: null, at: { x: 0, y: 0, a: 0 } }; }) });
      }
    }
    this.beans = chapter.beans ?? []; this.#flock(ducks); this.flocks = ducks;
  }
  #flock(list) { let id = 0; this.ducks = list.flatMap((g) => Array.from({ length: g.n ?? 1 }, (_, i) => ({ id: id++, home: g, x: g.x + Math.cos(i * 2.4) * (0.5 + i * 0.35), y: g.y + Math.sin(i * 2.4) * (0.5 + i * 0.35), near: g.s, vx: 0, vy: 0, a: this.dice() * 6, s: 'idle', t: 0, spot: 0, hits: 0, gas: 0 }))); }

  // ---- what a player does -------------------------------------------------------------------------------------------
  angle(p) { return this.body.rotation() + p.a; }
  seatAt(p, r = RAFT.seat) { const a = this.angle(p), c = this.body.translation(); return { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r }; }
  /** the glass stands upright along the river: a place on the ring as seen there (0 right, 90 degrees up), and back */
  seen(a) { return wrap(a + this.body.rotation() - this.river.look(this.s) + Math.PI / 2); }
  onRing(seen) { return wrap(seen + this.river.look(this.s) - Math.PI / 2 - this.body.rotation()); }
  get playing() { return !this.over && !this.done && !this.wreck; }
  /** a finger comes down: gas, at once, for as long as it stays. `want`: where on the ring, as seen on the glass; null = where I am */
  press(i, want = null) {
    const p = this.p[i]; if (!p || !this.playing || p.t >= 0 || p.lock > 0 || p.gap > 0 || p.away > 0) return false; if (p.animal === 'cat' && p.on > 0) return false;
    if (p.mode === 'water') { this.#slipper(p); return true; }
    p.t = 0; p.want = want ?? this.seen(p.a); p.pump = false; const now = this.time, fresh = p.idle > FART.rest; p.heat += FART.start; p.stats.farts++;
    const n = new Set(this.last.filter((f) => now - f.at < FART.chorus && f.i !== p.i && this.p[f.i].t >= 0).map((f) => f.i)).size; if (n) { this.chorus = { gain: 1 + FART.chorusGain * n, till: now + FART.chorusLast }; this.tell('chorus', { n: n + 1, s: i }); }
    this.last = [...this.last.filter((f) => now - f.at < 3 && f.i !== i), { i, at: now }]; if (this.#hole(p)) p.pump = true; else if (fresh) this.#shove(p, FART.kick * (FART.crew[this.p.length] ?? 0.5) * p.strong * (p.food?.kind === 'laban' ? 0.5 : 1));
    if (p.rocket > 0) this.#rocket(p); else this.tell('fart', { s: i, kind: p.food?.kind === 'laban' ? 'laban' : this.turbo > 0 ? 'rapid' : '', p: fresh ? 0.6 : 0.35 }); return true;
  }
  /** the finger slides: the animal walks along the ring to where it is wanted, but never out of its own part */
  aim(i, want) { const p = this.p[i]; if (p && p.t >= 0 && Number.isFinite(want)) p.want = wrap(want); }
  release(i) { const p = this.p[i]; if (!p || p.t < 0) return; p.stats.power += p.t; p.t = -1; p.idle = 0; p.want = null; p.lean = 0; p.pump = false; }
  cancel(i) { this.release(i); }
  pull(i, on) { const p = this.p[i]; if (p && p.mode === 'sit') p.pull = !!on; }
  /** the jackal is eating: somebody slaps his hand */
  stop(i) { for (const q of this.p) if (q.hungry > 0 && q.i !== i) { q.hungry = 0; this.tell('stop', { s: i, o: q.i }); return; } }

  /** speed for the raft, away from this bottom; whoever leans turns it too */
  #shove(p, v) {
    const tilt = -p.lean * WALK.lean, a = this.angle(p) + Math.PI + tilt, k = this.flying ? 0.15 : 1, j = v * RAFT.mass * k; this.body.applyImpulseAtPoint({ x: Math.cos(a) * j, y: Math.sin(a) * j }, this.seatAt(p), true);
  }
  #put(p, a) { p.a = a; p.skin.setTranslationWrtParent({ x: Math.cos(a) * RAFT.bottom, y: Math.sin(a) * RAFT.bottom }); }
  #hole(p) { return this.holes.find((h) => Math.abs(wrap(h.a - p.a)) < AIR.reach); }
  #burst(p) {
    p.stats.bursts++; p.stats.power += p.t; p.t = -1; p.want = null; p.lean = 0; p.pump = false; p.lock = FART.lock; p.heat = 1; p.idle = 0;
    this.#shove(p, FART.bang * (FART.crew[this.p.length] ?? 0.5)); this.body.applyTorqueImpulse((this.dice() < 0.5 ? -1 : 1) * (110 + 120 * this.dice()), true); this.tell('burst', { s: p.i, a: +this.angle(p).toFixed(2) });
  }
  #rocket(p) {
    p.rocket = 0; p.on = 0; const a = this.angle(p) + Math.PI, off = Math.abs(wrap(a - this.dir)); this.#shove(p, 5.2); this.tell('fart', { s: p.i, kind: 'rocket', p: 2 });
    if (off > 0.3) { this.body.applyTorqueImpulse((wrap(a - this.dir) > 0 ? -1 : 1) * RAFT.inertia * 6.4, true); this.tell('blender', { s: p.i }); }
  }

  // ---- abilities ---------------------------------------------------------------------------------------------------
  act(i) {
    const p = this.p[i]; if (!p || p.wait > 0 || p.on > 0 || p.mode !== 'sit' || p.away > 0 || !this.playing) return false;
    const rule = ABILITY[p.animal]; p.on = rule.last; p.wait = rule.wait; const out = this.angle(p), at = this.seatAt(p, RAFT.bottom);
    if (p.animal === 'donkey') {
      let hit = null; const cone = (x, y, r = 0) => { const dx = x - at.x, dy = y - at.y, d = Math.hypot(dx, dy) - r; return d < 2.6 && (d < 0.5 || Math.abs(wrap(Math.atan2(dy, dx) - out)) < 1.1); };
      for (const o of this.solid) if (!o.gone && Math.abs(o.s - this.s) < 16) { const q = nearest(o, at.x, at.y); if (cone(q.x, q.y, o.r)) hit = o.kind; }
      for (const o of this.sharp) if (Math.abs(o.s - this.s) < 16 && cone(o.x, o.y, o.r)) hit = o.k;
      for (const m of this.movers) for (const o of m.on) if ((o.live || m.deadly) && o.part && o.part.h < LOWEST) { const q = nearest({ ...o.at, l: o.part.l }, at.x, at.y); if (cone(q.x, q.y, o.part.r)) hit = m.q.k; }
      for (const d of this.ducks) if (d.s !== 'gone' && cone(d.x, d.y, 0.3)) { hit = 'duck'; this.#scare(d, Math.cos(out) * 11, Math.sin(out) * 11, p); d.s = 'flee'; d.t = 4; }
      const e = this.river.find(at.x, at.y, this.s, { s: 0, d: 0 }); if (this.river.half(e.s) - Math.abs(e.d) < 1.7 && !this.open(e.s, Math.sign(e.d))) hit ??= 'bank';
      if (hit) { if (hit !== 'duck') this.body.applyImpulse({ x: -Math.cos(out) * RAFT.mass * 4.4, y: -Math.sin(out) * RAFT.mass * 4.4 }, true); this.tell('kick', { s: i, w: hit }); }
      else { const near = this.p.filter((q) => q.i !== i && q.mode === 'sit'), q = near[Math.floor(this.dice() * near.length)]; this.tell('kick', { s: i, w: q ? 'friend' : 'air', o: q?.i }); if (q) { p.stats.kicked++; this.fall(q, 'kick'); } }
    } else { this.tell('act', { s: i }); if (p.animal === 'buffalo') { this.heat = Math.max(0, this.heat - 0.04); this.#spill(0.02, p, 'water'); } if (p.animal === 'horse') p.rocket = 1; if (p.animal === 'cat') this.release(i); }
    return true;
  }

  // ---- mishaps -----------------------------------------------------------------------------------------------------
  shielded() { return this.p.some((p) => p.animal === 'sheep' && p.on > 0); }
  #spill(n, by, why) {
    if (n <= 0 || this.chapter.pool || this.p.some((p) => p.animal === 'cat' && p.on > 0 && p.mode === 'sit') || (this.shielded() && !['spin', 'water', 'eat', 'fine', 'wreck'].includes(why))) return;
    if (why === 'shock' || why === 'spin') n *= (this.chapter.rough ?? 1) * (this.leader >= 0 ? POT.led : POT.crew[this.p.length] ?? 1); n = Math.min(n, this.amount); this.amount -= n; if (by) by.stats.spilled += n; this.lost = (this.lost ?? 0) + n;
    if (this.rested.spill <= 0 && this.lost > 0.012) { this.tell('spill', { n: +this.lost.toFixed(3), w: why, s: by?.i }); this.lost = 0; this.rested.spill = 0.35; }
  }
  /** a knock spills; many small ones right after it (squeezed against a bank) count as one */
  #shock(speed, by) { const was = this.rested.shock > 0 ? this.jolt : POT.shockSafe; if (speed <= was) return; this.#spill((Math.min(speed, 6.5) - Math.min(was, 6.5)) * POT.shockSpill, by, 'shock'); this.jolt = speed; this.rested.shock = 0.8; }
  /** whoever pushed last gets the blame */
  #blame() { const f = this.p.filter((q) => q.t >= 0 || q.idle < 1.2).sort((a, b) => b.t - a.t)[0]; return f ?? null; }
  #prick(x, y, why) {
    if (this.rested.hole > 0 || this.holes.length >= 3 || this.chapter.pool || this.shielded()) return; const c = this.body.translation(); let a = wrap(Math.atan2(y - c.y, x - c.x) - this.body.rotation());
    const own = this.p.map((p) => ({ p, q: wrap(a - p.mid) })).sort((m, n) => Math.abs(m.q) / m.p.wide - Math.abs(n.q) / n.p.wide)[0]; if (own.p.wide < 3) a = wrap(own.p.mid + clamp(own.q, -(own.p.wide - WALK.margin - 0.1), own.p.wide - WALK.margin - 0.1)); // always where somebody can get to
    this.rested.hole = 4; this.holes.push({ a, open: 1 }); this.tell('hole', { a: +a.toFixed(2), w: why, s: own.p.i });
  }
  fall(p, why) {
    if (p.mode !== 'sit' || this.flying || this.p.length < 2 || !this.playing) return; const a = this.angle(p), at = this.seatAt(p, RAFT.ring + 0.9), v = this.body.linvel(); this.release(p.i);
    p.mode = 'water'; p.pull = false; p.on = 0; p.rope = FALL.rope; p.since = 0; p.gap = 0.5; p.near = this.s; p.stats.falls++; this.rested.fall = FALL.rest; p.skin.setEnabled(false);
    p.body = this.world.createRigidBody(this.R.RigidBodyDesc.dynamic().setTranslation(at.x, at.y).setLinvel(v.x + Math.cos(a) * 4, v.y + Math.sin(a) * 4).setLinearDamping(0).setCanSleep(false).lockRotations());
    this.world.createCollider(this.R.ColliderDesc.ball(0.4).setMass(12).setRestitution(0.4).setCollisionGroups(group(SWIM, BANK | LOW | SWIM)), p.body); this.tell('fall', { s: p.i, w: why });
  }
  #climb(p, quiet = false) { this.world.removeRigidBody(p.body); p.body = null; p.mode = 'sit'; p.thin = true; p.gap = 0.3; for (const q of this.p) q.pull = false; if (!quiet) this.tell('back', { s: p.i }); }
  /** who swims throws what he has: at the nearest duck, or else at a friend */
  #slipper(p) {
    const c = this.body.translation(), me = p.body.translation(), d = this.ducks.filter((q) => q.s !== 'gone' && q.s !== 'flee' && Math.hypot(q.x - me.x, q.y - me.y) < 9).sort((q, r) => Math.hypot(q.x - me.x, q.y - me.y) - Math.hypot(r.x - me.x, r.y - me.y))[0];
    let to = d; if (!to) { const f = this.p.filter((q) => q !== p && q.mode === 'sit'), q = f[Math.floor(this.dice() * f.length)]; to = q ? this.seatAt(q, RAFT.bottom) : c; } const a = Math.atan2(to.y - me.y, to.x - me.x) + (this.dice() - 0.5) * 0.16, v = 11.5;
    this.slippers.push({ x: me.x, y: me.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, left: 0.62, s: p.i }); p.gap = 0.45; p.stats.throws++; this.tell('throw', { s: p.i, a: +a.toFixed(2), v: +v.toFixed(1) });
  }
  #scare(d, vx, vy, p) { d.vx = vx; d.vy = vy; d.hits++; d.s = d.hits > 1 ? 'flee' : 'stun'; d.t = d.hits > 1 ? 4 : 2.2; if (p) p.stats.ducks++; this.tell('duck', { d: d.id, w: 'hit' }); }
  /** gas reaches ducks */
  #blow(p, dt) {
    const a = this.angle(p), at = this.seatAt(p, RAFT.bottom + 0.35), reach = 3.4;
    for (const d of this.ducks) {
      if (d.s === 'gone' || d.s === 'flee') continue; const dx = d.x - at.x, dy = d.y - at.y, r = Math.hypot(dx, dy), in_ = d.s === 'ring' ? Math.abs(wrap(this.body.rotation() + d.spot - a)) < 0.7 : r < reach && (r < 0.8 || Math.abs(wrap(Math.atan2(dy, dx) - a)) < 0.6);
      if (!in_) continue; d.gas += dt * 2; if (d.gas > 0.36) { d.gas = 0; this.#scare(d, Math.cos(a) * 7, Math.sin(a) * 7, p); }
    }
  }
  #wreck(why, more = {}) {
    if (!this.playing) return; for (const p of this.p) { this.release(p.i); p.gap = 0; } this.wrecks++; this.wreck = { why, t: 0 }; this.feast = null; this.turbo = 0; const c = this.body.translation(); this.tell('wreck', { w: why, x: +c.x.toFixed(1), y: +c.y.toFixed(1), ...more });
  }
  /** something sharp touched the ring or a bottom. Wool takes one such touch, once; nothing else helps */
  #pop(by, seat, x, y) {
    const wool = this.p.find((p) => p.animal === 'sheep' && p.on > 0); if (!wool) return this.#wreck('pop', { by, s: seat, x: +x.toFixed(1), y: +y.toFixed(1) });
    const c = this.body.translation(), dx = c.x - x, dy = c.y - y, l = Math.hypot(dx, dy) || 1; wool.on = 0; wool.wet = 7; this.grace = 0.9; this.body.setLinvel({ x: (dx / l) * SHARP.bounce, y: (dy / l) * SHARP.bounce }, true); this.tell('wool', { s: wool.i, x: +x.toFixed(1), y: +y.toFixed(1) });
  }
  /** the ring and every bottom against spikes on the banks, stakes, wheels, saws: the first touch bursts it, a hair's breadth is told as well */
  #sharps(dt) {
    if (this.grace > 0) { this.grace -= dt; return; } if (this.z > 1.1) return; const { river } = this, c = this.body.translation(), E = { s: 0, d: 0 }; let best = 9;
    const try_ = (x, y, r, seat, e) => {
      const side = e.d < 0 ? -1 : 1, t = river.thorn(e.s, side); if (t) { const gap = river.half(e.s) - t - Math.abs(e.d) - r; best = Math.min(best, gap); if (gap < -SHARP.mercy) { const q = river.put(e.s, side * (river.half(e.s) - t)); this.#pop('thorn', seat, q.x, q.y); return true; } }
      const meet = (o, l, a, or, k) => { const q = l ? nearest({ x: o.x, y: o.y, a, l }, x, y) : o, gap = Math.hypot(q.x - x, q.y - y) - or - r; best = Math.min(best, gap); if (gap >= -SHARP.mercy) return false; this.#pop(k, seat, q.x, q.y); return true; };
      for (const o of this.sharp) if (Math.abs(o.s - this.s) < 7 && meet(o, 0, 0, o.r, o.k)) return true;
      for (const m of this.movers) if (m.deadly && Math.abs(m.q.s - this.s) < 11) for (const o of m.on) if (o.part && o.part.h < LOWEST && meet(o.at, o.part.l, o.at.a, o.part.r, m.q.k)) return true;
      return false;
    };
    if (try_(c.x, c.y, RAFT.ring, -1, this.here)) return; for (const p of this.p) if (p.mode === 'sit' && !p.thin) { const q = this.seatAt(p, RAFT.bottom); if (try_(q.x, q.y, RAFT.bottomR, p.i, river.find(q.x, q.y, this.s, E))) return; }
    if (best < SHARP.near) this.tense = Math.min(this.tense, best); else if (best > 1.1 && this.tense < SHARP.near) { this.tense = 9; if (this.rested.close <= 0) { this.rested.close = 7; this.tell('close', {}); } }
  }
  /** gas and open fire: a short puff only hisses, a longer one sets the river alight */
  #flames(dt) {
    for (const f of this.fires) {
      const { q } = f; if (Math.abs(q.s - this.s) > q.r + 6) { f.k = 0; continue; } const p = this.p.find((w) => { if (w.mode !== 'sit' || w.t < 0) return false; const a = this.seatAt(w, RAFT.bottom + 0.5); return Math.hypot(a.x - q.x, a.y - q.y) < q.r; });
      if (!p) { f.k = Math.max(0, f.k - dt * FIRE.calm); continue; } if (f.k === 0) this.tell('hiss', { i: q.id, s: p.i }); f.k += dt; if (f.k > FIRE.fuse && this.grace <= 0) { f.k = 0; const a = this.seatAt(p, RAFT.bottom); this.#wreck('boom', { by: 'fire', s: p.i, i: q.id, x: +a.x.toFixed(1), y: +a.y.toFixed(1) }); return; }
    }
  }
  /** what comes from behind and does not stop; at the end of its stretch it gets stuck */
  #chase(dt) {
    const h = this.chapter.hunt, w = this.hunt; if (!h) return; if (!w) { if (this.s > h.from && this.s < h.to - 12) { this.hunt = { s: h.from - h.gap, stuck: false }; this.tell('hunt', { w: h.kind }); } return; }
    if (w.stuck) return; const gap = this.s - RAFT.ring - w.s; w.s += (h.v * (gap < CHASE.breath ? CHASE.spare : 1) + Math.min(CHASE.more, Math.max(0, gap - CHASE.far) * CHASE.eager)) * dt; if (w.s + CHASE.body > this.s - RAFT.ring) return this.#wreck('caught', { by: h.kind }); if (w.s >= h.to) { w.s = h.to; w.stuck = true; this.tell('stuck', { w: h.kind }); }
  }
  /** back to the last station: a dry crew, a whole ring, and a little less in the pot */
  #return() {
    const { body, river } = this, s = this.saved.s, at = river.put(s, 0); this.wreck = null; for (const p of this.p) { if (p.mode === 'water') this.#climb(p, true); Object.assign(p, { heat: 0, lock: 0, away: 0, hungry: 0, food: null, rocket: 0 }); this.#put(p, p.start); }
    body.setTranslation(at, true); body.setRotation(river.dir(s) - Math.PI / 2, true); body.setLinvel({ x: 0, y: 0 }, true); body.setAngvel(0, true); this.s = s; this.d = 0; this.dir = river.dir(s); this.z = this.vz = 0; this.#fly(false); this.holes = []; this.air = 1; this.spun = 0;
    this.passed = river.falls.map((f) => f.s < s); for (const i of [...this.taken]) if (i >= 1000) this.taken.delete(i); this.back = []; this.#flock(this.flocks); for (const b of this.booms) if (b.s > s) { b.state = b.k = b.still = 0; b.gone = false; b.wall.setEnabled(true); } for (const k in this.rested) this.rested[k] = 0; this.rested.fish = 7; this.rested.fall = 2; this.grace = SHARP.grace; this.tense = 9; this.hunt = null; for (const f of this.fires) f.k = 0;
    this.amount = Math.max(0, this.amount - POT.wreck * (POT.few[this.p.length] ?? 1) * (this.chapter.toll ?? 1)); this.tell('return', { n: this.saved.n, food: true }); if (this.amount <= 0.004) { this.amount = 0; this.#lose('empty'); }
  }
  #lose(why) { this.over = { why, time: this.time }; this.feast = null; for (const p of this.p) this.release(p.i); this.tell('lose', { w: why }); }

  // ---- one sixtieth of a second ------------------------------------------------------------------------------------
  step() {
    const dt = STEP, { body, river, p: crew } = this; this.time += dt; this.tick++; for (const k in this.rested) if (this.rested[k] > 0) this.rested[k] -= dt;
    if (this.over || this.done) this.after = (this.after ?? 0) + dt; if (this.wreck && (this.wreck.t += dt) > WRECK) this.#return();
    const c = body.translation(), playing = this.playing; this.dir = river.dir(this.s); if (this.turbo > 0 && (this.turbo -= dt) <= 0) this.turbo = 0;
    for (const p of crew) this.#player(p, dt);
    if (this.feast) this.#together(dt);
    this.#water(dt, c); this.#swim(dt, c); this.#move(dt, c);

    const v0 = body.linvel(), bx = v0.x, by = v0.y; this.world.step(); const v1 = body.linvel(), hit = Math.hypot(v1.x - bx, v1.y - by), fast = Math.hypot(v1.x, v1.y);
    if (hit > 0.35 && playing) this.#bump(hit / (1 + RAFT.bounce), bx, by); if (fast > RAFT.fastest) { const v = body.linvel(), k = RAFT.fastest / fast; body.setLinvel({ x: v.x * k, y: v.y * k }, true); }
    const was = this.s, q = body.translation(), at = river.find(q.x, q.y, this.s, this.here); if (!this.wreck) { this.s = at.s; this.d = at.d; }
    this.#height(dt, was); if (playing && !this.chapter.pool) { this.#pot(dt); this.#air(dt); this.#pick(); this.#gates(dt); this.#fish(); this.#sharps(dt); if (this.playing) this.#flames(dt); if (this.playing) this.#chase(dt); } this.#duck(dt); this.#shoes(dt);
    if (this.playing && !this.chapter.pool && this.s >= this.chapter.length) { this.done = { time: this.time }; this.feast = null; for (const p of crew) { this.release(p.i); p.food = null; if (p.mode === 'water') this.#climb(p); } this.tell('finish', { result: this.result() }); }
  }
  #player(p, dt) {
    if (p.thin && p.mode === 'sit') { // back on the ring beside a bank: the bottom only counts again when there is room for it, or it would hook behind the bank
      const at = this.seatAt(p, RAFT.bottom), e = this.river.find(at.x, at.y, this.s, { s: 0, d: 0 }); if ((this.river.half(e.s) - Math.abs(e.d) > RAFT.bottomR + 0.1 || this.open(e.s, Math.sign(e.d))) && !this.world.intersectionWithShape(at, 0, new this.R.Ball(RAFT.bottomR + 0.05), undefined, group(RING, BANK | LOW))) { p.thin = false; p.skin.setEnabled(true); }
    }
    if (p.lock > 0) { p.lock -= dt; p.heat = Math.max(0, p.heat - dt / FART.lock); if (p.lock <= 0) { p.lock = 0; p.heat = 0; this.tell('cool', { s: p.i }); } }
    if (p.gap > 0) p.gap -= dt; if (p.wet > 0) { p.wet -= dt; if (p.wet <= 0) { p.wet = 0; this.tell('shake', { s: p.i }); this.heat = Math.max(0, this.heat - 0.02); } } if (p.away > 0) p.away -= dt;
    if (p.on > 0) { p.on -= dt; if (p.on <= 0) { p.on = 0; p.rocket = 0; this.tell('actend', { s: p.i }); if (p.animal === 'sheep') p.wet = 7; if (p.animal === 'jackal') p.hungry = 5; } } else if (p.wait > 0) p.wait -= dt;
    if (p.hungry > 0) { p.hungry -= dt; this.#spill(0.02 * dt, p, 'eat'); p.stats.eaten += 0.02 * dt; }
    if (p.food) { p.food.left -= dt; if (p.food.kind === 'radish' && p.food.left <= p.food.at) { p.food = null; if (p.mode === 'sit') { this.#shove(p, 5.5); this.tell('fart', { s: p.i, kind: 'radish', p: 2 }); p.stats.mega++; } } else if (p.food.left <= 0) p.food = null; }
    if (p.t < 0) { p.idle += dt; if (!p.lock) p.heat = Math.max(0, p.heat - dt / FART.cool); return; }
    // walking: the finger says where on the glass, the raft turns under the feet, the own part has two ends
    const { a, over } = reachOf(p, this.onRing(p.want), wrap(p.a - p.mid)); this.#put(p, wrap(walk(p, p.a, a, dt))); p.lean += (over - p.lean) * Math.min(1, dt * 12);
    p.t += dt; const milk = p.food?.kind === 'laban', h = this.#hole(p), n = this.p.length, was = p.heat;
    if (h) { if (!p.pump) { p.pump = true; this.tell('pump', { s: p.i }); } h.open -= dt * AIR.mend * (n < 3 ? 1.3 : 1); this.air = Math.min(1, this.air + AIR.pump * dt); p.heat += (dt / holdTime(n)) * 0.4; if (h.open <= 0) { this.holes.splice(this.holes.indexOf(h), 1); p.stats.mended++; p.pump = false; this.tell('mended', { s: p.i }); } }
    else {
      p.pump = false; if (this.turbo <= 0 && !milk) p.heat += dt / holdTime(n); const gain = (this.time < this.chorus.till ? this.chorus.gain : 1) * (this.turbo > 0 ? 1.35 : 1) * (milk ? 0.62 : 1) * (this.p.some((q) => q.wet > 0) ? 0.88 : 1) * p.strong * onWay(wrap(a - p.a));
      this.#shove(p, thrust(n, p.heat) * gain * dt); this.#blow(p, dt);
    }
    if (was < FART.red && p.heat >= FART.red) this.tell('red', { s: p.i }); if (p.heat >= 1) this.#burst(p);
  }
  /** everybody ate the broad beans: near the bridge, all at once, and the raft flies */
  #together(dt) {
    const f = this.feast, b = this.bridges.find((q) => q.s > this.s - 1), far = b ? b.s - this.s : 99, all = this.p.filter((q) => q.mode === 'sit' && q.away <= 0), n = all.filter((q) => q.t >= 0).length; f.left -= dt; f.near = far < JUMP.far && far > JUMP.near - 1.4;
    if (f.near && n > (f.n ?? 0)) this.tell('ready', { n, of: all.length }); f.n = f.near ? n : 0; if (f.near && all.length && n >= all.length) f.hold += dt; else f.hold = Math.max(0, f.hold - dt * 2);
    if (f.hold >= JUMP.together) this.#leap(); else if (f.left <= 0) { this.feast = null; this.tell('feastend', {}); }
  }
  #leap() {
    const v = this.body.linvel(), c = Math.cos(this.dir), s = Math.sin(this.dir), side = v.x * s - v.y * c; this.vz = JUMP.lift; this.z = 0.02; this.#fly(true); this.body.setLinvel({ x: c * JUMP.ahead + s * side * 0.3, y: s * JUMP.ahead - c * side * 0.3 }, true); this.body.setAngvel(this.body.angvel() * 0.4, true);
    this.feast = null; for (const p of this.p) { p.stats.farts++; p.stats.mega++; this.release(p.i); p.heat = 0.3; } this.tell('leap', {});
  }
  #fly(on) { this.flying = on; for (const s of this.skins) s.setCollisionGroups(group(RING, on ? BANK : BANK | LOW)); }
  /** the water: carried along, held back, turned by whirlpools, blown aside by the wind */
  #water(dt, c) {
    const { body, river, p: crew } = this, v = body.linvel(), w = body.angvel(), F = { x: 0, y: 0 }, mean = { x: 0, y: 0 }; let curl = 0; if (this.wreck) { if (this.wreck.why !== 'gorge') body.applyImpulse({ x: -v.x * RAFT.mass * dt * 5, y: -v.y * RAFT.mass * dt * 5 }, true); return; }
    for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2, rx = Math.cos(a) * 1.4, ry = Math.sin(a) * 1.4; river.flow(c.x + rx, c.y + ry, this.time, this.s, F); mean.x += F.x / 4; mean.y += F.y / 4; curl += (rx * F.y - ry * F.x) / (1.96 * 4); }
    const on = (n) => crew.some((q) => q.animal === n && q.on > 0 && q.mode === 'sit'), sits = on('buffalo'), dog = on('dog'), hang = this.ducks.filter((d) => d.s === 'ring').length;
    const wet = this.flying ? 0.05 : 1, still = this.done ? 3 : 1, dx = Math.cos(this.dir), dy = Math.sin(this.dir), sx = v.x - mean.x * (sits ? 0.2 : this.done ? 0 : 1), sy = v.y - mean.y * (sits ? 0.2 : this.done ? 0 : 1), slow = (RAFT.drag * (1 + (1 - this.air) * 1.3 + hang * 0.13) * (sits ? 2.4 : 1) * still + RAFT.dragFast * Math.hypot(sx, sy)) * wet;
    let ax = -sx * slow, ay = -sy * slow; if (dog) { const side = sx * dy - sy * dx; ax -= dy * side * 1.7; ay += dx * side * 1.7; } // the tail is a rudder: no slipping sideways
    const slope = clamp((river.high(this.s - 1) - river.high(this.s + 1)) / 2, 0, 0.2); ax += dx * slope * 4.5 * wet; ay += dy * slope * 4.5 * wet;
    const blow = this.wind(this.s); if (blow) { ax += dy * blow; ay -= dx * blow; } for (const f of river.falls) if (this.s >= f.s && this.s < f.s + 5 && !this.flying) { const k = 1 - (this.s - f.s) / 5; ax += dx * 5 * k; ay += dy * 5 * k; } // the water that comes down pushes on
    body.applyImpulse({ x: ax * RAFT.mass * dt, y: ay * RAFT.mass * dt }, true); body.applyTorqueImpulse(-(w - curl * wet * (sits ? 0.1 : 1)) * (RAFT.spinDrag * (sits ? 6 : dog ? 3.5 : 1) * still + RAFT.spinDragFast * Math.abs(w)) * (wet < 1 ? 0.15 : 1) * RAFT.inertia * dt, true);
    if (this.leader >= 0 && !this.done) { const off = wrap(this.dir + Math.PI - this.angle({ a: crew[this.leader].mid })); body.applyTorqueImpulse(clamp(off * SOLO.keep - (w - curl) * SOLO.calm, -SOLO.most, SOLO.most) * RAFT.inertia * wet * dt, true); } // the friends turn it back
  }
  /** wind over the hanging channel: always towards the side that is open */
  wind(s) { let a = 0; for (const q of this.winds) if (s > q.s - 3 && s < q.s + q.len + 3) { const g = (this.chapter.gaps ?? []).map((o) => ({ side: o.side, far: Math.max(o.from - s, s - o.to, 0) })).sort((m, n) => m.far - n.far)[0]; a += (g?.side ?? 1) * gust(q, this.time) * q.push * clamp(1 - (g?.far ?? 0) / 4); } return a; }
  /** puts everything that moves by itself where it will be at the end of this step */
  #move(dt, c) {
    for (const m of this.movers) {
      if (Math.abs(m.q.s - this.s) > 34) { for (const o of m.on) if (o.live) { o.live = false; o.c.setEnabled(false); } continue; } const list = parts(m.q, this.time);
      m.on.forEach((o, i) => { const p = list[i], on = !m.deadly && !!p && p.h < LOWEST && (o.off -= dt) <= 0; o.part = p ?? null; if (p) onMap(m.q, p, o.at); if (on !== o.live) { o.live = on; o.c.setEnabled(on); if (on) { o.body.setTranslation(o.at, true); o.body.setRotation(o.at.a, true); } } if (on) { o.body.setNextKinematicTranslation(o.at); o.body.setNextKinematicRotation(o.at.a); } });
    } void c;
  }
  #swim(dt, c) {
    const F = { x: 0, y: 0 }; for (const p of this.p) {
      if (p.mode !== 'water') continue; p.since += dt; const b = p.body, t = b.translation(), v = b.linvel(), pullers = this.p.filter((q) => q.pull && q.mode === 'sit').length, m = b.mass(); this.river.flow(t.x, t.y, this.time, this.s, F); b.applyImpulse({ x: (F.x - v.x) * 1.6 * m * dt, y: (F.y - v.y) * 1.6 * m * dt }, true);
      p.rope -= (pullers * FALL.pull + (p.since > FALL.after ? FALL.alone * (1 + (p.since - FALL.after) * 0.9) : 0)) * dt; if (pullers) for (const q of this.p) if (q.pull) q.stats.pulls += dt;
      const dx = t.x - c.x, dy = t.y - c.y, d = Math.hypot(dx, dy) || 1, r = p.rope + RAFT.ring * 0.4;
      if (d > r) { const nx = dx / d, ny = dy / d, rv = this.body.linvel(), out = (v.x - rv.x) * nx + (v.y - rv.y) * ny, j = (Math.max(0, out) + (d - r) * 5) * m; b.applyImpulse({ x: -nx * j, y: -ny * j }, true); this.body.applyImpulse({ x: nx * j * 0.35, y: ny * j * 0.35 }, true); }
      if (p.rope < FALL.climb - RAFT.ring * 0.4 + 0.25) this.#climb(p); else if (d > 14) { b.setTranslation({ x: c.x + (dx / d) * 3, y: c.y + (dy / d) * 3 }, true); }
    }
  }
  /** something was hit: what, how hard, with whose bottom */
  #bump(speed, vx, vy) {
    const c = this.body.translation(); let best = null;
    const near = (kind, o, ref) => {
      const q = nearest(o, c.x, c.y), d = Math.hypot(q.x - c.x, q.y - c.y) || 0.01, gap = d - o.r - RAFT.ring; if (gap < 0.14 && (!best || gap < best.gap)) best = { kind, gap, seat: -1, x: c.x + ((q.x - c.x) / d) * RAFT.ring, y: c.y + ((q.y - c.y) / d) * RAFT.ring, ref };
      for (const p of this.p) { if (p.mode !== 'sit') continue; const s = this.seatAt(p, RAFT.bottom), e = nearest(o, s.x, s.y), g = Math.hypot(e.x - s.x, e.y - s.y) - o.r - RAFT.bottomR; if (g < 0.14 && (!best || g < best.gap)) best = { kind, gap: g, seat: p.i, x: s.x, y: s.y, ref }; }
    };
    this.solid.forEach((o, i) => { if (!o.gone && Math.hypot(o.x - c.x, o.y - c.y) < o.l + o.r + 4) near(o.kind, o, i); }); for (const m of this.movers) for (const o of m.on) if (o.live) near(m.q.k, { x: o.at.x, y: o.at.y, a: o.at.a, l: o.part.l, r: o.part.r }, -1);
    if (!best) {
      const side = Math.sign(this.d) || 1, a = this.dir - (side * Math.PI) / 2; best = { kind: 'bank', seat: -1, x: c.x + Math.cos(a) * RAFT.ring, y: c.y + Math.sin(a) * RAFT.ring };
      let far = 0.86; for (const p of this.p) if (p.mode === 'sit') { const k = Math.cos(this.angle(p) - a); if (k > far) { far = k; best.seat = p.i; } }
    }
    if (best.kind === 'weak' && speed > 3.4) return this.#smash(best, speed, vx, vy);
    if (best.kind === 'boom') { const b = this.solid[best.ref]; if (b.state === 0 && speed > BOOM.ram) return this.#ram(b, vx, vy); }
    if (this.rested.bump > 0 && speed < 2) return; this.rested.bump = 0.16; const moves = MOVES.has(best.kind);
    this.tell('bump', { w: best.kind, s: best.seat, p: +Math.min(9, speed).toFixed(2), x: +best.x.toFixed(2), y: +best.y.toFixed(2), r: best.ref });
    const by = this.#blame(), soft = this.shielded() ? 0.25 : 1; this.#shock(speed * soft * (moves ? 1.25 : 1), by);
    if (moves) { const v = this.body.linvel(), l = Math.hypot(v.x, v.y); if (l > 7.5) this.body.setLinvel({ x: (v.x * 7.5) / l, y: (v.y * 7.5) / l }, true); }
    const cat = this.p.find((q) => q.animal === 'cat' && q.on > 0); if (cat && speed > 2.6) { cat.on = 0; this.tell('scratch', { s: cat.i }); this.rested.hole = 0; this.#prick(best.x, best.y, 'cat'); }
    if (best.kind === 'dry' && speed > 0.9) this.#prick(best.x, best.y, 'dry'); else if (best.kind === 'rock' && best.seat < 0 && speed > 3.2) this.#prick(best.x, best.y, 'rock');
    if (best.seat >= 0 && speed > 1.6 && this.p[best.seat].t < 0 && !this.p[best.seat].lock) { const p = this.p[best.seat]; this.#shove(p, 0.7); this.tell('fart', { s: p.i, kind: 'slap', p: 0.45 }); } // whoever is hit on the bottom lets one go
    if (speed * soft > FALL.hit && this.rested.fall <= 0) { const a = Math.atan2(vy, vx), out = this.p.filter((q) => q.mode === 'sit').sort((q, r) => Math.cos(this.angle(r) - a) - Math.cos(this.angle(q) - a))[0]; if (out) this.fall(out, best.kind); }
  }
  /** thin reeds give way to a fast ring, and their neighbours with them */
  #smash(best, speed, vx, vy) {
    const list = []; for (const o of this.solid) if (o.kind === 'weak' && !o.gone && Math.hypot(o.x - best.x, o.y - best.y) < 1.4 + speed * 0.55) { o.gone = true; o.wall.setEnabled(false); list.push(o.id); }
    this.body.setLinvel({ x: vx * 0.74, y: vy * 0.74 }, true); this.tell('smash', { r: list, x: +best.x.toFixed(1), y: +best.y.toFixed(1), p: +speed.toFixed(1) });
  }
  #ram(b, vx, vy) { b.state = 2; b.gone = true; b.wall.setEnabled(false); this.body.setLinvel({ x: vx * 0.6, y: vy * 0.6 }, true); this.#spill(POT.fine, this.#blame(), 'fine'); this.tell('ram', { s: this.#blame()?.i ?? -1, x: +b.x.toFixed(1), y: +b.y.toFixed(1) }); }
  /** falls of the river, jumps, the valley under an open edge */
  #height(dt, was) {
    const { river, body } = this; river.falls.forEach((f, i) => {
      if (this.wreck) return; const v = body.linvel(), c = Math.cos(river.dir(f.s)), s = Math.sin(river.dir(f.s));
      if (!this.passed[i] && this.s >= f.s && was < f.s + 2) { this.passed[i] = true; this.z += f.h; if (this.vz <= 0) this.vz = 0; this.#fly(true); const on = v.x * c + v.y * s; if (on < 4) body.setLinvel({ x: v.x + c * (4 - on), y: v.y + s * (4 - on) }, true); this.tell('drop', { h: f.h }); }
      else if (this.passed[i] && this.s < f.s + 0.4 && this.s > f.s - 6) { const at = river.put(f.s + 0.5, this.d), on = v.x * c + v.y * s; body.setTranslation(at, true); this.s = f.s + 0.5; if (on < 1) body.setLinvel({ x: v.x + c * (1 - on), y: v.y + s * (1 - on) }, true); }
    });
    if (this.wreck?.why === 'gorge') { this.vz -= JUMP.gravity * 1.2 * dt; this.z += this.vz * dt; return; }
    const side = Math.sign(this.d) || 1, out = Math.abs(this.d) - river.half(this.s); if (out > 0.35 && this.playing && this.open(this.s, side)) { this.#fly(true); this.vz = Math.max(this.vz, 0.6); return this.#wreck('gorge'); }
    if (this.z <= 0 && this.vz <= 0) return; this.vz -= JUMP.gravity * dt; this.z += this.vz * dt; if (this.z > 0) return;
    const b = this.bridges.find((q) => Math.abs(q.s - this.s) < 0.75 + RAFT.ring * 0.8), v = body.linvel(); if (b && this.flying) { const over = this.s > b.s - 1.2, k = over ? 3.4 : -3.6; this.z = 0.02; this.vz = 4.4; body.setLinvel({ x: v.x * 0.4 + Math.cos(this.dir) * k, y: v.y * 0.4 + Math.sin(this.dir) * k }, true); this.tell('boing', { w: over ? 'over' : 'back' }); this.#spill(0.03, null, 'shock'); return; }
    const p = Math.min(1.7, -this.vz / 5.5); this.z = 0; this.vz = 0; if (this.flying) this.#fly(false); this.tell('land', { p: +p.toFixed(2) }); if (p > 0.6) this.#spill(0.012 * p, null, 'shock');
  }
  #pot(dt) {
    this.heat = Math.max(0, this.heat - dt / (this.chapter.warm ?? 300)); const w = Math.abs(this.body.angvel());
    if (w > POT.spinSafe && this.z <= 0) this.#spill((w - POT.spinSafe) * POT.spinSpill * dt, this.#blame(), 'spin'); if (w > POT.dizzy && this.z <= 0) { this.spun += dt; if (this.spun > 0.6 && this.rested.dizzy <= 0) { this.rested.dizzy = 7; this.tell('dizzy', {}); } } else this.spun = Math.max(0, this.spun - dt * 2);
    if (w > FALL.spin && this.spun > 0.5 && this.rested.fall <= 0) { const on = this.p.filter((q) => q.mode === 'sit'); if (on.length > 1) this.fall(on[Math.floor(this.dice() * on.length)], 'spin'); }
    if (this.amount <= 0.004) { this.amount = 0; this.#lose('empty'); } else if (this.heat <= 0) this.#lose('cold');
  }
  #air(dt) {
    if (this.holes.length) { this.air = Math.max(0, this.air - AIR.leak * this.holes.length ** 0.8 * dt); for (const h of this.holes) { const a = this.body.rotation() + h.a; this.body.applyImpulse({ x: -Math.cos(a) * RAFT.mass * 0.35 * dt, y: -Math.sin(a) * RAFT.mass * 0.35 * dt }, true); } } else this.air = Math.min(1, this.air + AIR.back * dt);
    if (this.air < AIR.low && !this.warned) { this.warned = true; this.tell('sinking', {}); } if (this.air > 0.6) this.warned = false; if (this.air <= 0) this.#wreck('sunk');
  }
  #pick() {
    const c = this.body.translation(); if (this.z > 1.4) return;
    this.beans.forEach((b, i) => { if (Math.abs(b.s - this.s) > 4 || this.taken.has(i) || Math.hypot(b.x - c.x, b.y - c.y) > RAFT.ring + 0.75) return; this.taken.add(i); this.amount = Math.min(1, this.amount + POT.bean); this.got++; this.tell('bean', { i }); });
    this.food.forEach((f, k) => {
      const i = 1000 + k; if (Math.abs(f.s - this.s) > 4 || this.taken.has(i) || Math.hypot(f.x - c.x, f.y - c.y) > RAFT.ring + 0.8) return;
      if (f.kind === 'bagilla') { if (this.feast) return; this.taken.add(i); this.feast = { left: JUMP.time, hold: 0, n: 0, near: false }; for (const p of this.p) { p.lock = 0; p.heat = 0; } this.back.push({ i, at: this.time + 9, s: f.s }); this.tell('food', { i, w: 'bagilla', s: -1 }); return; }
      if (f.kind === 'lablabi') { this.taken.add(i); this.turbo = FOOD.lablabi; for (const p of this.p) { p.lock = 0; p.heat = 0; } this.back.push({ i, at: this.time + FOOD.lablabi + 3, s: f.s }); this.tell('food', { i, w: 'lablabi', s: -1 }); return; }
      const p = this.p.filter((q) => q.mode === 'sit').sort((q, r) => { const a = this.seatAt(q), b = this.seatAt(r); return Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y); })[0]; if (!p) return;
      this.taken.add(i); const last = FOOD[f.kind]; p.food = { kind: f.kind, left: last, at: f.kind === 'radish' ? last - 1.4 - this.dice() * 3.4 : 0 }; p.lock = 0; p.heat = 0; this.tell('food', { i, w: f.kind, s: p.i });
    });
    this.back = this.back.filter((b) => { if (this.time < b.at) return true; if (this.s > b.s + 26) return false; if (this.feast) return true; this.taken.delete(b.i); this.tell('again', { i: b.i }); return false; });
  }
  /** nets, booms, things that fall, the crusher, stations: what looks at the raft's place on the river */
  #gates(dt) {
    const { body, river, chapter } = this, v = body.linvel(), c = Math.cos(this.dir), s = Math.sin(this.dir), on = v.x * c + v.y * s, shove = (k) => { const w = body.linvel(), now = w.x * c + w.y * s; body.setLinvel({ x: w.x + c * (k - now), y: w.y + s * (k - now) }, true); };
    for (const q of this.nets) { const far = q.s - this.s; if (Math.abs(far) > RAFT.ring + 0.35 || this.flying || netLow(q, this.time).low < 0.55) continue; const fresh = this.rested.net <= 0; if (far > -0.9) { if (on > -3) { shove(-Math.max(3.4, Math.abs(on) * 0.5)); if (fresh) { this.rested.net = 1.2; this.tell('net', { x: +q.mx.toFixed(1), y: +q.my.toFixed(1), w: 'back' }); this.#spill(0.035, this.#blame(), 'shock'); } } } else if (on < 3) shove(3); }
    for (const b of this.booms) {
      const far = b.s - this.s; if (b.state === 0 && far < BOOM.zone && far > 0) { const slow = Math.hypot(v.x, v.y) < BOOM.still; b.still = slow ? b.still + dt : Math.max(0, b.still - dt * 0.7); if (b.still > 0.15 && !b.seen) { b.seen = true; this.tell('halt', {}); } if (b.still > BOOM.wait) { b.state = 1; this.tell('lift', { s: -1 }); } }
      if (b.state === 1) { b.k = Math.min(1, b.k + dt * 1.6); if (b.k > 0.6 && !b.gone) { b.gone = true; b.wall.setEnabled(false); } }
    }
    for (const o of this.drops) {
      const { q } = o; if (Math.abs(q.s - this.s) > 40) { o.n = null; continue; } const f = dropAt(q, this.time), was = o.n; o.n = f.p >= FALL_TIME ? f.n : f.n - 1; if (was === null || o.n === was) continue;
      const p = body.translation(), dx = p.x - q.x, dy = p.y - q.y, r = Math.hypot(dx, dy) || 0.01, hit = r < RAFT.ring + 0.75 && this.z < 1; this.tell('crash', { i: q.id, hit, r: Math.round(r) }); if (!hit) { if (r < 5.5) body.applyImpulse({ x: (dx / r) * RAFT.mass * (5.5 - r) * 0.4, y: (dy / r) * RAFT.mass * (5.5 - r) * 0.4 }, true); continue; }
      if (this.grace <= 0) { this.#pop('crash', -1, q.x, q.y); return; }
    }
    const p = body.translation(); for (const m of this.movers) for (const o of m.on) {
      if (!o.live) continue; const q = nearest({ x: o.at.x, y: o.at.y, a: o.at.a, l: o.part.l }, p.x, p.y), deep = RAFT.ring + o.part.r - Math.hypot(q.x - p.x, q.y - p.y); if (deep < 0.4) continue; // squeezed between it and the bank: it goes over them
      for (const e of m.on) { e.off = 0.9; } if (this.rested.crush > 0) continue; this.rested.crush = 1.4;
      this.#spill(0.06, null, 'shock'); this.tell('squash', { x: +q.x.toFixed(1), y: +q.y.toFixed(1), w: m.q.k });
    }
    for (const g of chapter.saves ?? []) if (this.s >= g.s && this.saved.n < g.n) { this.holes = []; this.air = 1; this.heat = Math.min(1, this.heat + 0.08); this.saved = { n: g.n, s: g.s, amount: this.amount, heat: this.heat, time: this.time, taken: [...this.taken].filter((i) => i < 1000) }; this.tell('save', { n: g.n }); }
    void river;
  }
  /** a fish jumps, and no dog can bear that */
  #fish() {
    if (this.rested.fish > 0) return; this.rested.fish = 24 + this.dice() * 22; const c = this.body.translation(), a = this.dice() * 6.28, x = c.x + Math.cos(a) * 3.6 + Math.cos(this.dir), y = c.y + Math.sin(a) * 3.6 + Math.sin(this.dir), at = this.river.find(x, y, this.s, { s: 0, d: 0 }); if (Math.abs(at.d) > this.river.half(at.s) - 0.7 || this.z > 0.5) return;
    this.tell('fish', { x: +x.toFixed(1), y: +y.toFixed(1) }); for (const p of this.p) if (p.animal === 'dog' && p.mode === 'sit') { this.release(p.i); p.away = 1.6; p.on = 0; this.tell('hop', { s: p.i, x: +x.toFixed(1), y: +y.toFixed(1) }); }
  }
  #duck(dt) {
    const c = this.body.translation(), v = this.body.linvel(), F = { x: 0, y: 0 }, at = { s: 0, d: 0 }, quiet = !this.playing;
    for (const d of this.ducks) {
      if (d.s === 'gone' || Math.abs(d.near - this.s) > 34) continue; d.t -= dt; if (d.gas > 0) d.gas -= dt; const dx = c.x - d.x, dy = c.y - d.y, r = Math.hypot(dx, dy) || 1; this.river.flow(d.x, d.y, this.time, d.near, F); this.river.find(d.x, d.y, d.near, at); d.near = at.s; let wx = F.x * 0.2, wy = F.y * 0.2, hard = 3;
      if (d.s === 'idle') { d.a += (this.dice() - 0.5) * dt * 6; wx += Math.cos(d.a) * 0.35 + (d.home.x - d.x) * 0.2; wy += Math.sin(d.a) * 0.35 + (d.home.y - d.y) * 0.2; if (r < 11 && !quiet) { d.s = 'chase'; this.tell('duck', { d: d.id, w: 'chase' }); } }
      else if (d.s === 'chase') { const lead = Math.min(1.2, r / 4), k = 3.4 + Math.min(3, Math.hypot(v.x, v.y) * 0.55); wx = ((dx + v.x * lead) / r) * k + v.x * 0.2; wy = ((dy + v.y * lead) / r) * k + v.y * 0.2; if (r < RAFT.ring + 0.75 && this.z <= 0 && !quiet) { d.s = 'ring'; d.t = 7; d.spot = wrap(Math.atan2(-dy, -dx) - this.body.rotation()); this.tell('duck', { d: d.id, w: 'ring' }); } if (r > 24 && this.s > d.near) d.s = 'gone'; }
      else if (d.s === 'ring') { const a = this.body.rotation() + d.spot; d.x = c.x + Math.cos(a) * 1.55; d.y = c.y + Math.sin(a) * 1.55; d.a = a + Math.PI; d.vx = v.x; d.vy = v.y; if (!quiet) this.#spill(0.013 * dt, null, 'eat'); if (d.t <= 0 || quiet || Math.abs(this.body.angvel()) > 3.6) { this.#scare(d, Math.cos(a) * 5, Math.sin(a) * 5, null); d.s = 'stun'; } continue; }
      else if (d.s === 'stun') { hard = 1.4; if (d.t <= 0) d.s = 'chase'; } else if (d.s === 'flee') { hard = 0.8; const a = this.river.dir(at.s) - (Math.sign(at.d) || 1) * 1.2; wx = Math.cos(a) * 6; wy = Math.sin(a) * 6; if (d.t <= 0) { d.s = 'gone'; continue; } }
      d.vx += (wx - d.vx) * Math.min(1, hard * dt); d.vy += (wy - d.vy) * Math.min(1, hard * dt); d.x += d.vx * dt; d.y += d.vy * dt; const h = this.river.half(at.s) - 0.5; if (d.s !== 'flee' && Math.abs(at.d) > h) { const q = this.river.put(at.s, clamp(at.d, -h, h)); d.x = q.x; d.y = q.y; }
      if (d.s === 'stun') d.a += dt * 11; else if (Math.hypot(d.vx, d.vy) > 0.4) d.a += wrap(Math.atan2(d.vy, d.vx) - d.a) * Math.min(1, dt * 6);
    }
  }
  /** slippers in the air */
  #shoes(dt) {
    this.slippers = this.slippers.filter((s) => {
      s.x += s.vx * dt; s.y += s.vy * dt; s.left -= dt; const by = this.p[s.s], at = { x: +s.x.toFixed(1), y: +s.y.toFixed(1) };
      for (const d of this.ducks) if (d.s !== 'gone' && d.s !== 'flee' && Math.hypot(d.x - s.x, d.y - s.y) < 0.75) { this.#scare(d, s.vx * 0.7, s.vy * 0.7, by); d.s = 'flee'; d.t = 4; this.tell('slap', { s: s.s, d: d.id, ...at }); return false; }
      for (const p of this.p) if (p.i !== s.s && p.mode === 'sit') { const q = this.seatAt(p, RAFT.bottom); if (Math.hypot(q.x - s.x, q.y - s.y) < 0.6) { this.tell('slap', { s: s.s, o: p.i, ...at }); if (this.playing) { this.#shove(p, 1.1); this.tell('fart', { s: p.i, kind: 'slap', p: 0.6 }); } return false; } }
      if (s.left <= 0) { this.tell('plop', at); return false; } return true;
    });
  }

  // ---- what there is to see ----------------------------------------------------------------------------------------
  view() {
    const c = this.body.translation(), v = this.body.linvel();
    return { t: this.time, s: this.s, x: c.x, y: c.y, a: this.body.rotation(), vx: v.x, vy: v.y, w: this.body.angvel(), z: this.z, air: this.air, amount: this.amount, heat: this.heat, turbo: this.turbo, holes: this.holes.map((h) => h.a), feast: this.feast ? { left: this.feast.left, got: this.feast.n, near: !!this.feast.near } : null, wreck: this.wreck ? this.wreck.why : null, chase: this.hunt ? this.hunt.s : null, booms: this.booms.map((b) => (b.state === 2 ? 2 : b.k)),
      p: this.p.map((p) => { const b = p.body?.translation(); return { m: p.mode === 'sit' ? 0 : 1, c: p.t < 0 ? -1 : p.t, a: p.a, k: p.lean, h: p.heat, l: p.lock, on: p.on, w: p.wait, f: p.food?.kind ?? null, x: b?.x ?? 0, y: b?.y ?? 0, r: p.rope, b: p.pump, u: p.pull, n: p.hungry > 0, d: p.away > 0, wet: p.wet > 0 }; }),
      ducks: this.ducks.filter((d) => d.s !== 'gone' && Math.abs(d.near - this.s) < 40).map((d) => ({ id: d.id, x: d.x, y: d.y, a: d.a, s: d.s })) };
  }
  result() {
    const all = this.beans.length || 1, stars = [this.amount >= 0.75, this.heat >= 0.55, this.got / all >= 0.85].filter(Boolean).length;
    return { time: +this.time.toFixed(1), amount: +this.amount.toFixed(3), heat: +this.heat.toFixed(3), beans: this.got, all, stars, wrecks: this.wrecks, crew: this.p.map((p) => ({ i: p.i, name: p.name, animal: p.animal, tint: p.tint, ...Object.fromEntries(Object.entries(p.stats).map(([k, v]) => [k, +v.toFixed(3)])) })) };
  }
}
/** the point of a thing's middle line that is nearest to a place; `a` is the way it lies */
function nearest(o, x, y) { if (!o.l) return o; const c = Math.cos(o.a), s = Math.sin(o.a), u = clamp((x - o.x) * c + (y - o.y) * s, -o.l, o.l); return { x: o.x + c * u, y: o.y + s * u }; }
