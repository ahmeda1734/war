// The faces, drawn in code. A face is four base-36 digits: colour, eyes, mouth, top.
// A mood swaps the expression but keeps what makes the person that person: colour, hat, moustache, glasses.

const INK = '#2D2A32', MOUTH = '#6B2737', TONGUE = '#FF7E8E', WHITE = '#FFFFFF';

export const SKINS = [
  ['#FF6B6B', '#E04B52'], ['#FFD93D', '#EDB51C'], ['#2EC4B6', '#1C9E93'], ['#A08BFF', '#7B61FF'], ['#FF8FC7', '#EA67AB'],
  ['#62BDFF', '#3A9AE4'], ['#8FD14F', '#6CB02E'], ['#FFA44F', '#EC8328'], ['#EBC29A', '#D0A074'], ['#C08A68', '#9E6A4B'],
];

const line = (d, w = 5, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const shape = (d, c) => `<path d="${d}" fill="${c}"/>`;
const dot = (x, y, r, c = INK) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const oval = (x, y, a, b, c, more = '') => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${c}" ${more}/>`;

/** An eye: white ball of radius r with a pupil pushed by (px, py). */
const eye = (x, y, r, px = 0, py = 0, pr = r * 0.52) =>
  dot(x, y, r, WHITE) + dot(x + px, y + py, pr) + dot(x + px + pr * 0.36, y + py - pr * 0.38, pr * 0.32, WHITE);
/** Upper lid down to a fraction k of the ball. */
const lid = (x, y, r, k, c) => {
  const h = -r + 2 * r * k, w = Math.sqrt(r * r - h * h);
  return shape(`M${x - w - 1} ${y + h}A${r + 1} ${r + 1} 0 ${k > 0.5 ? 1 : 0} 1 ${x + w + 1} ${y + h}Z`, c) + line(`M${x - w - 1} ${y + h}H${x + w + 1}`, 3.4);
};
const drop = (x, y, s = 1) => `<path d="M0-7C4-1 5 2 5 4A5 5 0 0 1-5 4C-5 2-4-1 0-7Z" transform="translate(${x} ${y}) scale(${s})" fill="#7FD3FF"/>`;
const star = (x, y, s, c) => `<path d="M0-6 1.6-1.9 6-1.6 2.6 1.2 3.7 5.5 0 3.1-3.7 5.5-2.6 1.2-6-1.6-1.6-1.9Z" transform="translate(${x} ${y}) scale(${s})" fill="${c}"/>`;

const GLASSES = dy => `<g transform="translate(0 ${dy})">${[41, 79].map(x => `<circle cx="${x}" cy="63" r="16.5" fill="#fff" fill-opacity=".28" stroke="${INK}" stroke-width="4.5"/>`).join('')}${line('M57.500 61Q60 58 62.500 61', 4.5)}${line('M24.500 60 16 57M95.500 60 104 57', 4.5)}</g>`;
const SHADES = dy => `<g transform="translate(0 ${dy})">${shape('M20 52H100Q102 52 101 56C99 72 94 77 82 77 71 77 66 71 64 61Q60 57 56 61C54 71 49 77 38 77 26 77 21 72 19 56Q18 52 20 52Z', INK)}${line('M31 58 27 66M39 58 33 70', 3, '#fff8')}${line('M76 58 72 66M84 58 78 70', 3, '#fff8')}</g>`;

const EYES = [
  () => eye(42, 63, 12.5) + eye(78, 63, 12.5),
  () => eye(40, 61, 17, 4, 3, 6) + eye(81, 65, 10, -2, -1, 4.6),
  () => eye(43, 63, 13.5, 6, 2) + eye(77, 63, 13.5, -6, 2),
  () => eye(42, 63, 13.5, -6, -3) + eye(78, 63, 13.5, 6, 4),
  c => eye(42, 63, 13, 0, 5) + eye(78, 63, 13, 0, 5) + lid(42, 63, 13, 0.55, c[1]) + lid(78, 63, 13, 0.55, c[1]),
  () => eye(41, 63, 9.5) + eye(79, 63, 9.5) + GLASSES(0),
  () => SHADES(0),
  c => eye(42, 65, 12, 3, 3) + lid(42, 65, 12, 0.42, c[1]) + eye(78, 63, 13, 3, 0) + line('M65 43Q80 34 92 45', 6),
  () => eye(42, 66, 12) + eye(78, 66, 12) + line('M25 50Q42 41 60 49 78 41 95 50', 8.5),
  () => eye(42, 64, 13, 0, 1) + eye(78, 64, 13, 0, 1) + line('M29 56 21 51M32 51 26 43M39 49 36 40M91 56 99 51M88 51 94 43M81 49 84 40', 3.6),
  () => dot(43, 64, 5.4) + dot(77, 64, 5.4),
  () => eye(42, 63, 13, 2, 0) + line('M66 65Q78 54 90 65', 5.5) + line('M31 43Q42 37 52 43', 5),
];

const grin = (x0, x1, y, d, extra = '') => `${shape(`M${x0} ${y}Q60 ${y + 5} ${x1} ${y}Q${x1 - 2} ${y + d} 60 ${y + d}T${x0} ${y}Z`, MOUTH)}${extra}`;
const FUZZ = {
  3: shape('M60 86C52 78 40 79 34 86 30 91 24 92 20 89 24 101 42 104 60 94 78 104 96 101 100 89 96 92 90 91 86 86 80 79 68 78 60 86Z', '#3A2C2C'),
  4: line('M60 88C50 84 40 92 30 90 22 88 23 78 30 80M60 88C70 84 80 92 90 90 98 88 97 78 90 80', 5, '#3A2C2C'),
  5: shape('M17 74C17 104 36 118 60 118S103 104 103 74C98 84 90 86 80 84 72 82 66 82 60 85 54 82 48 82 40 84 30 86 22 84 17 74Z', '#4A332C'),
};
const MOUTHS = [
  () => grin(41, 79, 90, 18, oval(60, 106, 9, 4, TONGUE, 'clip-path="inset(0 0 2px)"')),
  () => `<rect x="38" y="88" width="44" height="16" rx="8" fill="#fff" stroke="${INK}" stroke-width="3.6"/>${line('M49 89V103M60 89V103M71 89V103M39 96H81', 2.4)}`,
  () => line('M42 91Q60 102 78 91') + shape('M56 97.500Q66 98 74 93.500L74 104A9 9 0 0 1 56 105Z', TONGUE) + line('M65 98V105', 2.2, '#D85466'),
  () => FUZZ[3] + line('M52 104Q60 108 68 104', 4),
  () => FUZZ[4] + line('M50 99Q60 105 70 99', 4),
  () => FUZZ[5] + grin(45, 75, 93, 13, shape('M47 95Q60 98.500 73 95L72 99Q60 102 48 99Z', '#fff')),
  () => grin(38, 82, 89, 19, `<rect x="62" y="90" width="9" height="8" rx="2" fill="#fff"/>${oval(56, 105, 9, 3, TONGUE)}`),
  () => line('M46 97Q64 103 79 88', 5.4) + line('M80 83 83 90', 4),
  () => line('M46 97H74', 5.4),
  () => shape('M40 95Q50 86 60 91 70 86 80 95 70 107 60 107 50 107 40 95Z', '#E0344F') + line('M42 95Q60 98 78 95', 2.8, '#A61E38'),
  () => line('M42 91Q60 101 78 91') + `<rect x="51" y="95" width="18" height="12" rx="3" fill="#fff" stroke="${INK}" stroke-width="3"/>${line('M60 96V106', 2.6)}`,
  () => oval(60, 98, 6.5, 7.5, MOUTH),
];

const HAIR = '#3A2C33', BROWN = '#6E442F', HENNA = '#B4502E';
const cap = (c, d = 'M15 60C12 30 34 14 60 14S108 30 105 60C98 44 80 38 60 38S22 44 15 60Z') => shape(d, c);
/** Each top is [behind the head, in front of it]. */
const TOPS = [
  () => ['', line('M60 25C58 17 60 10 66 6M51 26C47 20 46 14 49 9M69 26C73 21 76 17 81 16', 3.8, HAIR)],
  id => [
    shape('M12 58C4 82 4 104 10 114H110C116 104 116 82 108 58Z', '#E9DCDC'),
    `<defs><pattern id="${id}" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="9" height="9" fill="#fff"/><path d="M0 0H5V5H0Z" fill="#E2414B"/></pattern></defs>${shape('M10 66C6 26 30 6 60 6S114 26 110 66L113 98C106 100 101 96 100 88L99 62C92 44 78 40 60 40S28 44 21 62L20 88C19 96 14 100 7 98Z', `url(#${id})`)}${line('M17 41C32 25 88 25 103 41', 6.5)}${line('M20 31C34 16 86 16 100 31', 6.5)}`,
  ],
  () => ['', shape('M14 42C16 16 38 0 64 2 90 4 106 20 106 42 88 30 34 30 14 42Z', '#26232B') + line('M27 27C42 13 78 11 95 25', 3.4, '#55505E')],
  () => ['', shape('M12 48C10 22 34 6 60 6S110 22 108 48C92 34 28 34 12 48Z', '#EDE3D2') + line('M16 40C40 30 70 16 82 11M27 24C44 24 76 32 104 42M46 10C62 14 90 24 105 36', 3.6, '#8A5A3C') + shape('M98 40C112 46 114 58 110 72L103 62 99 74C95 62 94 50 98 40Z', '#EDE3D2') + line('M101 52 103 64M107 54 108 66', 2.6, '#8A5A3C')],
  () => ['', line('M60 5C76 1 88 8 90 22', 3.4) + shape('M36 7Q60 0 84 7L90 34Q60 25 30 34Z', '#C62F45') + line('M90 20V30', 6.5)],
  () => [[[60, 28, 32], [30, 38, 23], [90, 38, 23], [16, 60, 17], [104, 60, 17], [44, 14, 17], [77, 14, 17]].map(([x, y, r]) => dot(x, y, r, HAIR)).join(''), shape('M20 54C20 32 38 24 60 24S100 32 100 54C94 44 86 47 80 40 72 47 66 38 58 43 50 37 44 47 36 41 32 48 24 46 20 54Z', HAIR)],
  () => [shape('M60 6C98 6 114 34 114 66 114 98 104 120 60 120S6 98 6 66C6 34 22 6 60 6Z', '#EFA7C4'), `<path fill-rule="evenodd" d="M60 6C98 6 114 34 114 66 114 98 104 120 60 120S6 98 6 66C6 34 22 6 60 6ZM60 34C36 34 23 46 23 70 23 95 38 110 60 110S97 95 97 70C97 46 84 34 60 34Z" fill="#F7BCD3"/>${line('M22 40C36 20 80 14 100 38M14 88C30 116 76 122 104 96', 3, '#E08BAE')}`],
  () => [shape('M60 8C100 8 112 36 111 70 111 92 116 108 112 118H8C4 108 9 92 9 70 8 36 20 8 60 8Z', BROWN), shape('M15 62C13 30 34 16 60 16S107 30 105 62C100 50 92 42 78 36 62 50 34 48 24 46 19 50 17 56 15 62Z', BROWN)],
  () => [dot(60, 10, 15, HENNA), cap(HENNA) + line('M52 6Q60 14 69 7', 2.8, '#8E3A1F')],
  () => ['', shape('M14 56 12 30 27 36 30 12 44 26 56 3 66 24 84 8 87 30 106 24 102 40 107 56C96 42 80 40 60 40S24 42 14 56Z', HAIR)],
  () => ['', shape('M17 48C16 22 36 8 60 8S104 22 103 48Q60 34 17 48Z', '#3A6FF7') + shape('M22 47C40 34 80 34 116 50 122 54 116 60 108 57 80 47 48 46 24 53 16 55 16 50 22 47Z', '#264FC4') + dot(60, 9, 4.5, '#264FC4')],
  () => ['', shape('M24 40C24 18 40 9 60 9S96 18 96 40Q60 27 24 40Z', '#F3EBDD') + line('M26 35Q60 21 94 35', 2.6, '#C9B795') + line('M33 24 40 18 47 24 54 17 61 23 68 17 75 24 81 18 87 25', 2.6, '#C9B795')],
  () => ['', shape('M18 42C18 16 38 4 60 4S102 16 102 42Z', '#FFC21A') + shape('M52 5H68L70 40H50Z', '#FFE07A') + `<rect x="9" y="37" width="102" height="10" rx="5" fill="#EDA600"/>`],
  () => ['', dot(38, 12, 16.5, '#DAD2E6') + dot(82, 12, 16.5, '#DAD2E6') + dot(60, 5, 18.5, '#DAD2E6') + dot(38, 12, 14.5, '#fff') + dot(82, 12, 14.5, '#fff') + dot(60, 5, 16.5, '#fff') + shape('M30 16H90L87 41Q60 32 33 41Z', '#fff') + line('M46 20 47 31M60 19V30M74 20 73 31', 2.8, '#D9D3E2') + line('M33 41Q60 32 87 41', 3, '#D9D3E2')],
  () => [[[60, 16, 20], [35, 24, 18], [85, 24, 18], [16, 44, 15], [104, 44, 15], [13, 66, 14], [107, 66, 14], [13, 88, 12], [107, 88, 12]].map(([x, y, r]) => dot(x, y, r, BROWN)).join(''), [[30, 40, 11], [46, 33, 12], [64, 32, 12], [82, 36, 11], [94, 47, 8]].map(([x, y, r]) => dot(x, y, r, BROWN)).join('') + `<g transform="translate(92 26)">${[0, 72, 144, 216, 288].map(a => `<circle r="6" cy="-7" transform="rotate(${a})" fill="#fff"/>`).join('')}<circle r="5" fill="#FFC21A"/></g>`],
  () => ['', slipper(60, 17, 1.02, -8)],
];

/** The slipper: the game's favourite argument. Drawn around (0,0), about 80 wide. */
export function slipper(x = 0, y = 0, s = 1, r = 0) {
  return `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${shape('M-42 6C-44-6-30-12-14-10 4-8 14-12 28-11 42-10 46 4 40 11 32 18-34 18-42 6Z', '#B5563C')}${shape('M-40 3C-41-7-29-10-14-8 4-6 14-10 28-9 40-8 42 2 37 6 30 11-36 11-40 3Z', '#E58A5A')}${line('M-20 7C-16-14 10-22 22 4', 9, '#2F4BB8')}${line('M-14 0C-8-12 6-14 14-3', 2.4, '#7F96F0')}</g>`;
}

const closed = (d, w = 5.6) => line(`M30 ${64 + d}Q42 ${64 - d} 54 ${64 + d}M66 ${64 + d}Q78 ${64 - d} 90 ${64 + d}`, w);
const spiral = x => line(`M${x} 63c0-3 5-3 5 1 0 6-10 6-10-1 0-10 16-10 16 1 0 9-9 12-15 10`, 3.2);
const heart = x => `<path d="M0 11C-14 2-13-10-5-10-1-10 0-6 0-6S1-10 5-10C13-10 14 2 0 11Z" transform="translate(${x} 63) scale(1.12)" fill="#E8314F"/>`;

/** Expressions: [eyes, mouth, on top of everything]. */
const MOODS = {
  laugh: () => [closed(5), grin(34, 86, 84, 28, shape('M39 87.500Q60 91.500 81 87.500L79.500 93.500Q60 97 40.500 93.500Z', '#fff') + oval(60, 107, 13, 5, TONGUE)), drop(20, 74, 1.25) + drop(100, 74, 1.25)],
  shock: () => [eye(41, 62, 16.5, 0, 0, 4.4) + eye(79, 62, 16.5, 0, 0, 4.4) + line('M28 38Q40 30 51 37M69 37Q80 30 92 38', 4.6), oval(60, 99, 9, 11.5, MOUTH) + oval(60, 107, 5.500, 3, TONGUE), ''],
  sad: () => [eye(42, 65, 12.5, 0, 4) + eye(78, 65, 12.5, 0, 4) + line('M30 51 50 42M90 51 70 42', 5), line('M45 102Q60 88 75 102', 5.4), drop(86, 86, 1.2)],
  sus: c => [eye(42, 65, 12.5, 6, 3) + eye(78, 65, 12.5, 6, 3) + lid(42, 65, 12.5, 0.48, c[1]) + lid(78, 65, 12.5, 0.36, c[1]) + line('M66 45Q80 35 93 45', 5.6), line('M47 99Q62 91 75 97', 5.4), ''],
  sweat: () => [eye(42, 63, 14, -3, 1, 4.6) + eye(78, 63, 14, -3, 1, 4.6) + line('M30 46 49 41M90 46 71 41', 4.6), line('M43 98Q48 91 53 97T64 97 76 96', 5), drop(98, 46, 1.35) + drop(23, 52, 1.05)],
  sleep: () => [line('M30 62Q42 72 54 62M66 62Q78 72 90 62', 5.4), oval(60, 98, 6, 6.5, MOUTH), ['#fff', INK].map((c, i) => `<g fill="none" stroke="${c}" stroke-linecap="round" stroke-linejoin="round"><path d="M92 20H105L92 35H105" stroke-width="${i ? 4.2 : 10}"/><path d="M108 2H117L108 12H117" stroke-width="${i ? 3.2 : 8}"/></g>`).join('')],
  dizzy: () => [spiral(41) + spiral(78), line('M42 98Q48 90 54 97T66 97 78 97', 5), star(18, 26, 1.7, '#FFC21A') + star(60, 8, 1.5, '#FFC21A') + star(102, 26, 1.7, '#FFC21A')],
  cool: () => [SHADES(0), line('M46 97Q64 103 79 88', 5.4) + line('M80 83 83 90', 4), ''],
  angry: () => [eye(42, 66, 12, 2, 1) + eye(78, 66, 12, -2, 1) + line('M27 45 53 55M93 45 67 55', 7), `<rect x="41" y="91" width="38" height="13" rx="5" fill="#fff" stroke="${INK}" stroke-width="3.6"/>${line('M50 92V103M60 92V103M70 92V103', 2.4)}`, ''],
  love: () => [heart(42) + heart(78), grin(41, 79, 89, 17), ''],
};
export const PARTS = [SKINS.length, EYES.length, MOUTHS.length, TOPS.length];

/** Costumes the game hands out: they go over cloth and long hair, and replace any other hat. */
const roll = (x, y) => dot(x, y, 10, '#CBC1DC') + dot(x, y - 1, 8.6, '#F7F3FC') + line(`M${x - 4} ${y}a4 4 0 1 1 5 3.600`, 2, '#CBC1DC');
export const CROWN = shape('M29 27 24-5 43 9 60-12 77 9 96-5 91 27Q60 16 29 27Z', '#FFC21A') + shape('M29 27Q60 16 91 27L90 18Q60 7 30 18Z', '#EDA600') + dot(24, -5, 4.500, '#FFDE7A') + dot(60, -11, 5, '#FFDE7A') + dot(96, -5, 4.500, '#FFDE7A') + dot(43, 13, 4, '#FF6B6B') + dot(60, 9, 4.500, '#2EC4B6') + dot(77, 13, 4, '#7B61FF');
const HATS = {
  crown: CROWN,
  // the lunatic wears a saucepan
  crazy: line('M92 19 121 9', 10, '#3A2C33') + shape('M27 31 32-7Q60-13 88-7L93 31Q60 20 27 31Z', '#94A0B0') + shape('M80-8.500Q85-8 88-7L93 31Q88 28.500 82 27Z', '#7C8898') + shape('M22 33Q60 18 98 33L97 41Q60 27 23 41Z', '#6E7A8A') + line('M41 2 39 17', 5, '#C8D0DA'),
  lawyer: shape('M13 60C8 24 33 5 60 5S112 24 107 60C102 45 88 38 60 38S18 45 13 60Z', '#CBC1DC') + shape('M16 55C13 25 35 8 60 8S107 25 104 55C98 42 86 35 60 35S22 42 16 55Z', '#F7F3FC') + line('M60 9V34M42 13Q38 24 40 35M78 13Q82 24 80 35', 2.600, '#CBC1DC') + [58, 74, 90].map(y => roll(11, y) + roll(109, y)).join(''),
  fox: [1, -1].map(k => `<g transform="translate(60 0) scale(${k} 1)">${shape('M12 27 40-9Q46 14 44 42Z', '#F07C22')}${shape('M22 26 37 6Q40 18 38 33Z', '#FFE6CF')}${line('M34 84 56 79M34 91 57 92', 2.800)}</g>`).join(''),
  detective: shape('M14 47C13 15 36 2 60 2S107 15 106 47C90 33 30 33 14 47Z', '#9C6A40') + line('M24 29Q60 9 96 29M42 7Q36 20 36 36M78 7Q84 20 84 36M60 2V34', 2.600, '#7A4F2C') + shape('M26 41Q60 22 94 41 60 53 26 41Z', '#7A4F2C') + shape('M60 4C48-9 40-8 42-1S52 6 60 4C68 6 76 6 78-1S72-9 60 4Z', '#7A4F2C')
    + line('M93 80 107 98', 8, '#3A2C33') + dot(79, 64, 21, '#3A2C33') + dot(79, 64, 16.500, '#EAF7FF') + dot(80, 65, 9) + dot(83.5, 61, 3, '#fff'),
  victim: `<ellipse cx="60" cy="-3" rx="28" ry="7.500" fill="none" stroke="#EDA600" stroke-width="7"/><ellipse cx="60" cy="-4.500" rx="28" ry="7.500" fill="none" stroke="#FFD93D" stroke-width="5"/>`,
};
const KEEPS_TOP = new Set([1, 5, 6, 7, 14]);

const HEAD = 'M60 24C91 24 105 42 105 69 105 98 89 114 60 114S15 98 15 69C15 42 29 24 60 24Z';
const memo = new Map();
let uid = 0;

/** Inner SVG for a 120×120 box. */
export function draw(code = '0000', mood = '', hat = '') {
  const key = `${code}${mood}|${hat}`;
  if (memo.has(key)) return memo.get(key);
  const [a, b, c, d] = [...code].map((x, i) => parseInt(x, 36) % PARTS[i] || 0);
  const skin = SKINS[a], bare = hat && hat !== 'victim' && !KEEPS_TOP.has(d), [back, front] = bare ? ['', ''] : TOPS[d](`k${uid++}`);
  const hides = d === 6 || d === 1; // cloth covers the ears
  const m = MOODS[mood]?.(skin);
  let eyes, mouth, over = '';
  if (m) {
    eyes = m[0] + (mood === 'cool' ? '' : b === 5 ? GLASSES(0) : b === 6 ? SHADES(18) : '');
    // a beard sits behind the mood's mouth, a moustache above it
    mouth = c === 5 ? FUZZ[5] + m[1] : FUZZ[c] ? m[1] + `<g transform="translate(0 -5)">${FUZZ[c]}</g>` : m[1];
    over = m[2];
  } else {
    eyes = EYES[b](skin);
    mouth = MOUTHS[c]();
  }
  const out = `${back}${hides ? '' : dot(14, 72, 9.5, skin[1]) + dot(106, 72, 9.5, skin[1])}${shape(HEAD, skin[0])}`
    + `${oval(28, 87, 7.500, 5, skin[1], 'opacity=".55"')}${oval(92, 87, 7.500, 5, skin[1], 'opacity=".55"')}`
    + `${mouth}${oval(60, 78, 7.5, 5.8, skin[1])}${eyes}${front}${HATS[hat] ?? ''}${over}`;
  memo.set(key, out);
  if (memo.size > 600) memo.delete(memo.keys().next().value);
  return out;
}

/** Faces are silly, nobody's clothes are the joke: a headscarf never comes with a moustache or a beard. */
const odd = f => f[3] === '6' && '345'.includes(f[2]);
export function randomFace() {
  let f;
  do f = PARTS.map(n => Math.floor(Math.random() * n).toString(36)).join(''); while (odd(f));
  return f;
}
export function nextPart(code, i) {
  let f = code;
  do f = [...f].map((x, k) => (k === i ? ((parseInt(x, 36) + 1) % PARTS[k]).toString(36) : x)).join(''); while (i > 1 && odd(f));
  return f;
}
export const skinOf = code => SKINS[parseInt(code?.[0] ?? '0', 36) % SKINS.length];
export const svg = (code, mood, size = 120, hat = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -14 124 136" width="${size}" height="${size * 136 / 124}">${draw(code, mood, hat)}</svg>`;
