// Every number that decides how the game feels. Metres, seconds, kilograms, radians. x = right on the screen, y = down the river (up the screen).
export const STEP = 1 / 60;
export const RAFT = {
  ring: 1.98,          // outer edge of the rubber ring
  seat: 1.6,           // where they sit
  bottom: 2.06,        // centre of the bottom that sticks out
  bottomR: 0.42,       // its radius: rocks do hit bottoms
  mass: 100, inertia: 185,
  drag: 0.52, dragFast: 0.05,       // water against the ring
  spinDrag: 0.72, spinDragFast: 0.1,
  bounce: 0.5, friction: 0.12,
};
export const FART = {
  full: 0.95,          // seconds of holding to a full belly
  red: 1.2,            // from here it smokes ...
  burst: 1.85,         // ... and here it bursts
  tap: 0.17,           // the least a tap gives, of a full push
  push: 335,           // a full one: this over the mass is the gain of speed (3.35 m/s)
  greed: 0.35,         // what the red zone adds
  now: 0.62,           // this part at once, the rest while the gas flows
  aim: 1.0,            // how far it can be tilted (57 degrees)
  heat: 0.29, heatLeast: 0.06, cool: 0.25, coolHot: 0.36,
  lockBurst: 3.4, lockHot: 2.4,
  gap: 0.16,           // seconds between two
  chorus: 0.34, chorusGain: 0.16,   // together within this time: so much more for each friend
  crew: { 1: 2.1, 2: 1.7, 3: 1.2, 4: 1 }, lever: { 1: 0.5, 2: 0.62, 3: 0.85, 4: 1 }, // fewer bottoms, stronger bottoms, but they turn the raft no faster
};
export const POT = { spinSafe: 1.5, spinSpill: 0.06, dizzy: 1.9, shockSafe: 1.3, shockSpill: 0.052, bean: 0.007, crew: { 1: 0.5, 2: 0.5, 3: 0.9, 4: 1 } }; // `crew`: a small crew takes longer, so its pot loses, cools and sinks more slowly
export const AIR = { leak: 0.028, pump: 0.3, mend: 0.55, low: 0.35 };
export const FALL = { hit: 3.7, spin: 4.4, rest: 5, rope: 3.6, climb: 2.35, pull: 1.25, alone: 0.35, after: 7 };
export const JUMP = { gravity: 9, least: 0.5, lift: 4.6, more: 4.4, ahead: 4.4, window: 0.55, time: 9 };
export const ABILITY = {
  buffalo: { last: 3, wait: 15 }, donkey: { last: 0.5, wait: 12 }, sheep: { last: 6, wait: 17 }, dog: { last: 5, wait: 15 },
  cat: { last: 6, wait: 17 }, jackal: { last: 6, wait: 18 }, horse: { last: 6, wait: 20 }, duck: { last: 5, wait: 18 },
};
export const FOOD = { lablabi: 7, radish: 6, laban: 8 };
