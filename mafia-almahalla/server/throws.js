// What becomes of a throw. The server rolls the dice, so every phone shows the same knife in the same hat.
//
//   did   hit   it lands, and leaves its mark until the night washes it off
//         duck  the head was quicker
//         next  the neighbour got it
//         back  it comes home: the thrower has the mark now
//         dud   the pistol was empty
//
// `mark` is one letter (shared/marks.js); a grenade may turn out to be a real pomegranate. Nothing here knows about cards.

/** Throws a day for everybody, the dead and the referee too. */
export const EACH = 3;
/** In the lobby and at the end nobody counts; there is only this pause between two throws. */
export const PAUSE = 600;

const ARMS = {
  slipper: { mark: 's', hit: 74, duck: 14, next: 12 },
  knife: { mark: 'k', hit: 76, duck: 14, next: 10 },
  gun: { mark: 'h', hit: 66, next: 11, back: 11, dud: 12 },
  grenade: { mark: 'b', hit: 76, back: 14, duck: 10 },
};

export const isArm = what => typeof what === 'string' && Object.hasOwn(ARMS, what);
export const anyArm = rng => Object.keys(ARMS)[Math.floor(rng() * 4)];

/** { did, mark }: how it ends and what it leaves. `near`: whether there is a neighbour to hit. */
export function roll(what, near, rng) {
  const { mark, ...ways } = ARMS[what];
  if (!near) { ways.hit += ways.next ?? 0; delete ways.next; }
  let x = rng() * 100;
  const did = Object.keys(ways).find(k => (x -= ways[k]) < 0) ?? 'hit';
  // one grenade in three is only fruit, wherever it lands
  return { did, mark: did === 'duck' || did === 'dud' ? '' : what === 'grenade' && rng() < 0.34 ? 'p' : mark };
}
