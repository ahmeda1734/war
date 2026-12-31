// Every number that decides how the game feels. Metres, seconds, kilograms, radians.
export const STEP = 1 / 60;
export const RAFT = {
  ring: 1.98,          // outer edge of the rubber ring
  seat: 1.6,           // where they sit
  bottom: 2.06,        // centre of the bottom that sticks out
  bottomR: 0.42,       // its radius: rocks do hit bottoms
  mass: 100, inertia: 185,
  drag: 0.5, dragFast: 0.055,       // water against the ring
  spinDrag: 0.8, spinDragFast: 0.12,
  bounce: 0.42, friction: 0.12,
  fastest: 13,
};
/** whose part of the ring: its middle and half its width in degrees, and where they sit at the start. The parts turn with the raft */
export const SEATS = { 1: [[-90, 180, -90]], 2: [[180, 90, -135], [0, 90, -45]], 3: [[-90, 60, -90], [30, 60, 30], [150, 60, 150]], 4: [[-90, 45, -90], [0, 45, 0], [90, 45, 90], [180, 45, 180]] };
export const WALK = {
  speed: 2.7, wide: 2.6, // how fast an animal goes along the ring, in radians a second: whoever has the whole ring to themselves runs (half of it in 0.6 s)
  far: 0.5, weak: 0.75, // on the way to a place far from here it pushes less (up to so much less), or it would push the wrong way
  snap: 13,            // how eagerly it follows the finger
  margin: 0.2,         // this far from the neighbour's part it stops ...
  lean: 0.15, over: 0.5, // ... and whoever wants further leans, which turns the raft
};
export const FART = {
  push: 7,             // metres a second gained every second, by one alone on the ring
  crew: { 1: 1, 2: 0.72, 3: 0.58, 4: 0.5 },
  kick: 0.75, rest: 0.22, // the first moment of a push: this much speed at once, if the finger was away for so long
  burst: 3.1, last: { 1: 1.45, 2: 1.2, 3: 1.08, 4: 1 }, // seconds of holding from a cool bottom to the bang; with fewer friends each has more to do, and lasts longer
  red: 0.52,           // from this share of it the bottom glows, trembles ...
  greed: 0.32,         // ... and pushes so much more
  start: 0.045,        // what every new press costs of it
  cool: 1.7,           // seconds from the bang's edge back to a cool bottom
  lock: 2.8,           // after the bang nothing goes for so long
  bang: 3.2,           // and the bang itself throws the raft (m/s by one alone)
  chorus: 0.3, chorusGain: 0.16, chorusLast: 1.3, // pressed together within this time: so much more for each friend, so long
};
/** somebody who plays alone with three friends made of code: pushes harder, and the friends keep that seat behind (they turn the raft back: this eagerly, this calmly) */
export const SOLO = { strong: 1.45, keep: 3, calm: 1.7, most: 3.2 };
export const POT = { spinSafe: 1.7, spinSpill: 0.055, dizzy: 2.2, shockSafe: 2, shockSpill: 0.034, bean: 0.0045, wreck: 0.125, few: { 1: 0.64, 2: 0.8, 3: 0.9, 4: 1 }, again: 0.5, fine: 0.12, // a ring that burst costs one of eight plates
  crew: { 1: 0.28, 2: 0.54, 3: 0.75, 4: 1 }, led: 0.55 }; // fewer people, or one person with friends made of code: every knock costs less. A chapter's `rough` is the same for all

export const AIR = { leak: 0.034, back: 0.14, pump: 0.3, mend: 1.15, reach: 0.34, low: 0.35 };
export const FALL = { hit: 4.7, spin: 4.6, rest: 6, rope: 3.6, climb: 2.35, pull: 1.6, alone: 0.45, after: 3.4 };
export const JUMP = { gravity: 9, lift: 9.3, ahead: 6.6, together: 0.42, time: 22, near: 2.4, far: 9 };
export const WRECK = 1.45;   // seconds from a wreck to the last checkpoint
/** what is red and has pale spikes bursts the ring at the first touch: how far spikes stick out of a bank, and how much of their tips is forgiven */
export const SHARP = { reach: 1.05, mercy: 0.13, near: 0.42, grace: 1.3, bounce: 4.2 };
/** open fire: whoever lets gas go inside its circle, for so many seconds, sets the river alight */
export const FIRE = { fuse: 0.32, calm: 0.5 };
/** what comes from behind: faster when it has been left more than `far` metres behind, so that it is always in the picture; within `breath`
 *  metres it slows down to `spare` of its speed, so that a near thing happens more often than a catch */
export const CHASE = { far: 4.2, eager: 0.5, more: 3.2, body: 0.7, breath: 2.4, spare: 0.72 };
export const BOOM = { zone: 9, still: 1.15, wait: 0.9, ram: 2.6 };
export const ABILITY = {
  buffalo: { last: 3, wait: 15 }, donkey: { last: 0.5, wait: 12 }, sheep: { last: 6, wait: 17 }, dog: { last: 5, wait: 15 },
  cat: { last: 6, wait: 17 }, jackal: { last: 6, wait: 18 }, horse: { last: 6, wait: 20 }, duck: { last: 5, wait: 18 },
};
export const FOOD = { lablabi: 8, radish: 6, laban: 9 };
