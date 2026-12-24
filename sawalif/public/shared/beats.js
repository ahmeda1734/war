// How long everything takes, in milliseconds. The server waits by this list and the phones draw by it.

/** What the host can choose, and what a room starts with. */
export const CHOICES = { turn: [15, 30, 60, 120], doubt: [5, 8, 15, 30] };
export const DEFAULTS = { turn: 30, doubt: 5, salfa: true, swap: false, sides: false };

export const LIMITS = { players: 12, houses: 6, name: 14, word: 24, words: 100, rumour: 60, whisper: 80, sides: 4 };

/** Everything a table waits for. `set` is what the host chose. */
export const timesFor = ({ turn, doubt } = DEFAULTS) => ({
  deal: 3400, turn: turn * 1000, away: 8000,
  salfa: 10_000, doubt: doubt * 1000,
  block: doubt * 1000 + 3000,      // the one it is aimed at has something to think about
  blockAny: doubt * 1000 + 1000,   // a loan: anybody may stop it
  lose: 15_000, show: 15_000, judge: 15_000, swap: 20_000, match: 25_000,
  flip: FLIP.end, burn: 2300, done: 1700, left: 2200,
});

/** The slow turning of a card, from the shout to the end. */
export const FLIP = { shout: 0, lift: 950, turn: 1500, land: 2900, end: 5000 };

/** A press that left the phone in time still counts when it arrives this much later. */
export const GRACE = 350;
/** A button that has just appeared under a thumb does nothing for this long. */
export const GUARD = 380;
