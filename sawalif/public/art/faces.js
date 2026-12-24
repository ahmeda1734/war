// The neighbours. Everybody picks one; the grammar of every line follows the picture (g: 'm' or 'f').
// A mood changes eyes, brows and mouth. A nose grows with every lie that was caught, and stays long.
// `top` is how high hair, hat or scarf reach in the middle: that is where a slipper comes to rest.
import { C, CHEEK, E, F, G, INK, L, MOUTH, P, R, TONGUE, WHITE, id as fresh, svg } from './ink.js';

export const HEAD = {
  egg: 'M60 20C82 20 91 38 90 60C89 86 77 105 60 105C43 105 31 86 30 60C29 38 38 20 60 20Z',
  wide: 'M60 26C88 26 101 44 100 67C99 91 82 105 60 105C38 105 21 91 20 67C19 44 32 26 60 26Z',
  square: 'M60 23C82 23 91 34 92 54L94 80C95 97 79 105 60 105C41 105 25 97 26 80L28 54C29 34 38 23 60 23Z',
  pear: 'M60 24C77 24 84 36 87 51C90 63 101 70 100 85C99 100 80 106 60 106C40 106 21 100 20 85C19 70 30 63 33 51C36 36 43 24 60 24Z',
  chin: 'M60 23C86 23 97 40 95 58C93 81 76 106 60 107C44 106 27 81 25 58C23 40 34 23 60 23Z',
};
export const SKIN = {
  fair: ['#F8D3B2', '#EDB58E'], wheat: ['#EFBC90', '#DB9A69'], tan: ['#DDA071', '#C38152'], brown: ['#BE8156', '#A0663D'],
};
export const BLACK = '#3A3342', BROWN = '#6B3F2A', HENNA = '#B84E2A', GREY = '#B9B2BF', SILVER = '#E9E4EC';

export const mirror = body => `<g transform="translate(120 0) scale(-1 1)">${body}</g>`;
export const both = body => body + mirror(body);
/** Shoulders in a colour, with whatever lies on them. */
export const chest = (c, more = '', wide = 0) => P(`M${10 - wide} 126C${11 - wide} 105 30 100 47 97L73 97C90 100 ${109 + wide} 105 ${110 + wide} 126Z`, c) + more;
const neck = c => P('M47 88V100Q60 112 73 100V88Z', c);

export const FACES = [
  {
    id: 'effendi', name: 'الأفندي', g: 'm', top: 3, skin: SKIN.wheat, head: HEAD.egg, voice: 0.92,
    body: chest('#4B5C86', P('M47 97 60 116 73 97 66 93H54Z', WHITE, 3) + P('M57 106H63L66 126H54Z', '#E8304F', 3) + L('M47 97 40 108 52 126M73 97 80 108 68 126', 3)),
    front: P('M27 44C24 22 40 4 72 5C90 6 97 24 94 42C80 31 44 31 27 44Z', BLACK) + L('M34 33C48 21 74 16 92 24', 3, '#6F6579'),
    lip: P('M60 79C54 74 46 76 40 82C48 83 55 84 60 82C65 84 72 83 80 82C74 76 66 74 60 79Z', BLACK, 2),
    brow: [4.5, BLACK], mouth: [90, 9],
  },
  {
    id: 'hajji', name: 'الحجي', g: 'm', top: 6, skin: SKIN.tan, head: HEAD.square, voice: 0.72,
    body: chest('#F5EBD6', L('M60 100V126', 3) + C(60, 112, 1.6, INK, 0)),
    back: P('M22 50C10 74 10 100 6 122H114C110 100 110 74 98 50Z', '#E6DCCB'),
    beard: P('M27 72C27 100 42 114 60 114C78 114 93 100 93 72C88 82 80 80 74 78C66 74 54 74 46 78C40 80 32 82 27 72Z', SILVER, 3.2),
    front: P('M19 60C12 28 32 8 60 8C88 8 108 28 101 60L106 98C98 98 95 92 95 84L93 56C78 38 42 38 27 56L25 84C25 92 22 98 14 98Z', WHITE)
      + [[22, 48], [31, 36], [43, 27], [57, 22], [71, 24], [84, 31], [95, 42], [17, 64], [18, 78], [103, 62], [102, 76], [36, 18], [50, 14], [66, 13], [80, 18]].map(([x, y]) => F(`M${x} ${y - 3.6}L${x + 3.4} ${y}L${x} ${y + 3.6}L${x - 3.4} ${y}Z`, INK)).join('')
      + L('M20 40C36 22 84 22 100 40', 7.5) + L('M23 31C38 15 82 15 97 31', 6),
    brow: [6.5, GREY], mouth: [89, 9], eye: { r: 7.6 },
  },
  {
    id: 'baker', name: 'أبو الصمون', g: 'm', top: 4, skin: SKIN.fair, head: HEAD.wide, voice: 1.02,
    body: chest('#F3EDE2', L('M36 101 42 126M84 101 78 126', 3) + F('M42 126 40 112H80L78 126Z', '#fff')),
    front: P('M28 40C22 18 38 4 60 6C82 4 98 18 92 40Q60 28 28 40Z', '#fff') + L('M40 12 43 30M52 8 54 28M66 8 66 28M80 12 77 30', 2.4, '#D9CFE2') + L('M27 41Q60 28 93 41', 4.2),
    extra: E(86, 73, 7, 4.5, '#fff', 0, 'opacity=".9" transform="rotate(-20 86 73)"') + E(37, 82, 5, 3, '#fff', 0, 'opacity=".9"') + E(66, 48, 4, 2.4, '#fff', 0, 'opacity=".9"'),
    lip: L('M44 82Q52 75 60 80Q68 75 76 82', 5, BROWN), brow: [4.5, BROWN], mouth: [90, 10], cheeks: 1, nose: [10, 8.5],
  },
  {
    id: 'kid', name: 'الزعطوط', g: 'm', top: 6, skin: SKIN.wheat, head: HEAD.wide, voice: 1.75,
    body: chest('#14A05A', P('M46 98 60 111 74 98 66 95H54Z', '#fff', 3) + L('M20 112 36 126M100 112 84 126', 4.5, '#fff')),
    front: P('M24 56C16 36 22 28 30 26L27 13L42 19L47 6L58 16L70 4L75 18L91 12L90 26C99 32 103 42 96 56C90 44 84 42 78 44L70 36L62 45L52 36L44 45L36 40C32 42 28 48 24 56Z', BLACK),
    brow: [4, BLACK], mouth: [87, 13], gap: 1, cheeks: 1, eye: { r: 10.5 }, nose: [7, 6], extra: C(84, 80, 1.5, '#C07A4C', 0) + C(90, 77, 1.5, '#C07A4C', 0) + C(35, 80, 1.5, '#C07A4C', 0) + C(29, 77, 1.5, '#C07A4C', 0),
  },
  {
    id: 'barber', name: 'الحلاق', g: 'm', top: -1, skin: SKIN.fair, head: HEAD.egg, voice: 0.86,
    body: chest('#BFE4EE', L('M60 104V126', 3) + P('M22 108H40V126H22Z', '#fff', 3) + L('M27 104V112M31 104V112M35 104V112', 2.6, '#E8304F')),
    front: P('M27 54C20 34 26 22 36 20C34 4 62 -6 84 4C104 10 102 30 92 36C94 42 94 48 92 54C90 44 86 38 78 36C62 40 46 36 36 36C31 40 28 46 27 54Z', HENNA) + L('M44 26C54 12 70 8 86 14M42 18C48 10 58 6 66 6', 3, '#E58A55'),
    lip: P('M60 80C52 72 42 76 38 82C34 87 27 85 28 78C20 86 28 95 38 92C48 90 54 87 60 84C66 87 72 90 82 92C92 95 100 86 92 78C93 85 86 87 82 82C78 76 68 72 60 80Z', HENNA, 2.6),
    brow: [4.5, HENNA], mouth: [92, 8],
  },
  {
    id: 'driver', name: 'أبو التكسي', g: 'm', top: 8, skin: SKIN.brown, head: HEAD.square, voice: 0.68,
    body: chest('#F6B52E', L('M60 102V126', 3) + P('M44 98 52 112 60 103 68 112 76 98 66 94H54Z', '#fff', 3)),
    beard: F('M28 72C28 92 42 103 60 103C78 103 92 92 92 72C86 84 80 78 72 76H48C40 78 34 84 28 72Z', '#7A4B2D', 'opacity=".55"'),
    front: P('M24 44C22 22 40 10 62 10C86 10 98 24 96 42Q60 30 24 44Z', '#F4F0E6') + P('M22 44C14 46 6 50 6 55C20 58 44 48 64 42C50 36 34 38 22 44Z', '#D9D2C4') + [30, 44, 58, 72, 86].map((x, i) => R(x - 4, 30 - (i === 0 || i === 4 ? 0 : 5) - (i === 2 ? 1 : 0), 8, 6, 0.5, INK, 0)).join(''),
    brow: [8, BLACK, 1], mouth: [88, 12], eye: { r: 8 }, nose: [10.5, 9.5],
  },
  {
    id: 'pajama', name: 'أبو البيجامة', g: 'm', top: 7, skin: SKIN.fair, head: HEAD.pear, voice: 0.78,
    body: chest('#8FC7EA', [24, 38, 82, 96].map(x => L(`M${x} 102V126`, 3.4, '#fff')).join('') + P('M44 98 58 110 60 126 62 110 76 98 66 94H54Z', '#fff', 3)),
    front: L('M56 24C52 12 60 6 68 8M62 24C64 14 72 12 78 16M50 26C44 18 46 12 50 10', 3) + F('M40 40C44 32 52 30 56 31', 'none') + E(47, 36, 7, 3.4, '#fff', 0, 'opacity=".55" transform="rotate(-28 47 36)"'),
    lip: L('M46 83C52 79 57 80 60 82C63 80 68 79 74 83', 4.4, GREY), brow: [4.2, GREY], mouth: [91, 9], lid: 0.5, eye: { y: 55 }, nose: [10, 9],
  },
  {
    id: 'student', name: 'الطالب', g: 'm', top: 8, skin: SKIN.wheat, head: HEAD.chin, voice: 1.3,
    body: chest('#7C4FD0', L('M34 101 36 126M86 101 84 126', 6, '#F6B52E') + P('M47 97 60 112 73 97 66 93H54Z', '#fff', 3)),
    front: P('M22 62C14 28 34 10 60 10C86 10 106 28 98 62C96 52 95 46 92 42H28C25 46 24 52 22 62Z', BROWN) + L('M40 20C36 28 35 34 35 41M58 15V41M78 20C82 28 83 34 83 41', 2.6, '#8F5C40'),
    brow: [3.6, BROWN], mouth: [87, 11], glasses: 'round', braces: 1, eye: { r: 8.5, y: 58 }, nose: [6.5, 6],
  },
  {
    id: 'champ', name: 'أبو الحديد', g: 'm', top: 12, skin: SKIN.brown, head: HEAD.square, voice: 0.62,
    body: P('M-6 126C-6 102 22 94 34 78H86C98 94 126 102 126 126Z', SKIN.brown[0]) + P('M34 126C34 112 40 104 44 98M86 126C86 112 80 104 76 98', '#E8304F') + F('M36 128C36 112 41 105 45 100Q60 116 75 100C79 105 84 112 84 128Z', '#E8304F') + L('M44 98Q60 117 76 98', 3.4) + L('M18 104Q24 110 22 118M102 104Q96 110 98 118', 3),
    front: P('M27 42C28 26 40 14 60 14C80 14 92 26 93 42L92 46C76 38 44 38 28 46Z', BLACK) + P('M25 42C44 31 76 31 95 42L95 51C76 41 44 41 25 51Z', '#19B3A6'),
    brow: [7, BLACK], mouth: [89, 12], eye: { r: 6.6 }, nose: [9.5, 8],
  },
  {
    id: 'bibi', name: 'البيبي', g: 'f', top: 2, skin: SKIN.fair, head: HEAD.pear, voice: 1.12, noEars: 1,
    body: chest('#33264F', '', 4),
    back: P('M18 62C2 86 4 108 0 126H120C116 108 118 86 102 62Z', '#33264F'),
    front: P('M12 74C4 32 30 4 60 4C90 4 116 32 108 74L112 110C102 112 95 104 94 94C98 60 84 38 60 38C36 38 22 60 26 94C25 104 18 112 8 110Z', '#FFFDF7') + L('M20 60C24 34 40 22 60 22C80 22 96 34 100 60', 2.6, '#D9CFE2') + L('M14 84C16 92 15 98 13 104M106 84C104 92 105 98 107 104', 2.6, '#D9CFE2'),
    extra: C(60, 101, 1.7, '#2E7D6B', 0) + C(55, 98, 1.5, '#2E7D6B', 0) + C(65, 98, 1.5, '#2E7D6B', 0) + L('M30 66 24 63M31 72 25 73M90 66 96 63M89 72 95 73', 2, '#D59A74'),
    brow: [3.4, GREY], mouth: [89, 9], glasses: 'low', eye: { r: 7.4, y: 57 }, nose: [8, 7.5], cheeks: 1,
  },
  {
    id: 'teacher', name: 'الست', g: 'f', top: 6, skin: SKIN.wheat, head: HEAD.egg, voice: 1.4, noEars: 1, lash: 1, lips: '#D6345A',
    body: chest('#B4377E', '', 2),
    back: P('M24 44C10 70 14 100 14 126H106C106 100 110 70 96 44Z', '#128C86'),
    front: P('M18 70C10 30 32 8 60 8C88 8 110 30 102 70C104 90 98 112 60 122C22 112 16 90 18 70ZM60 34C40 34 31 48 32 66C33 88 46 104 60 104C74 104 87 88 88 66C89 48 80 34 60 34Z', '#19B3A6', 3.6) + L('M26 48C34 26 50 20 66 20M24 96C38 112 58 114 74 110', 3, '#0E7A75'),
    brow: [4.4, BLACK], mouth: [87, 9], browUp: 1,
  },
  {
    id: 'curly', name: 'أم الكشة', g: 'f', top: -5, skin: SKIN.tan, head: HEAD.chin, voice: 1.5, lash: 1, noEars: 1,
    body: chest('#FF8B3D', L('M34 108C44 118 76 118 86 108', 3.4, '#FFD05C')),
    back: P('M60 -2C74 -10 92 -4 95 9C110 8 120 24 113 37C125 44 126 62 115 69C122 82 113 97 99 96C92 104 80 104 74 98H46C40 104 28 104 21 96C7 97 -2 82 5 69C-6 62 -5 44 7 37C0 24 10 8 25 9C28 -4 46 -10 60 -2Z', BROWN),
    front: P('M24 60C16 50 20 38 30 38C28 26 42 20 49 27C54 16 70 16 74 26C84 20 96 28 92 39C101 40 104 52 96 60C94 50 88 46 82 48C76 42 68 42 64 47C58 41 48 42 44 48C36 45 27 49 24 60Z', BROWN, 3.2) + L('M14 50C10 46 12 38 18 38M104 30C110 34 108 42 104 44M22 82C16 82 14 76 18 72', 2.8, '#98644A'),
    extra: both(C(26, 88, 7.5, 'none', 3.4, '#F6B52E')),
    brow: [4.6, BLACK], mouth: [87, 11], nose: [7, 6.5],
  },
  {
    id: 'rollers', name: 'أم الروالات', g: 'f', top: -1, skin: SKIN.fair, head: HEAD.wide, voice: 1.24, lash: 1,
    body: chest('#5BC48A', P('M42 98 60 120 78 98 70 94H50Z', SKIN.fair[0], 3) + L('M42 98 60 122 78 98', 6, '#fff') + L('M42 98 60 122 78 98', 2)),
    back: P('M18 60C10 40 24 20 60 20S110 40 102 60Z', HENNA),
    front: P('M22 58C18 34 36 24 60 24S102 34 98 58C88 42 76 38 60 38S32 42 22 58Z', HENNA)
      + [[30, 24, -34], [60, 10, 0], [90, 24, 34]].map(([x, y, r]) => G(R(-15, -9, 30, 18, 8, '#FF9CC2') + L('M-7-8V8M0-8V8M7-8V8', 2.4, '#D9648F'), x, y, 1, r)).join('') + both(G(R(-11, -8, 22, 16, 7, '#8FC7EA') + L('M-4-7V7M3-7V7', 2.2, '#5B93BC'), 13, 50, 1, -70)),
    brow: [3.8, HENNA], mouth: [88, 10], cheeks: 1, nose: [8, 7],
  },
  {
    id: 'girl', name: 'البنية', g: 'f', top: 14, skin: SKIN.wheat, head: HEAD.wide, voice: 1.9, lash: 1,
    body: chest('#FF6F9F', P('M40 99C46 110 56 112 60 106C64 112 74 110 80 99 70 94 50 94 40 99Z', '#fff', 3)),
    back: both(P('M22 48C8 40 -6 50 -2 68C0 82 12 88 16 78C20 68 18 58 22 48Z', BLACK)),
    front: P('M20 62C14 34 34 16 60 16S106 34 100 62C96 46 86 38 62 34L60 30L58 34C34 38 24 46 20 62Z', BLACK) + both(G(P('M0 0C-6-8-15-8-15 0S-6 8 0 0C6-8 15-8 15 0S6 8 0 0Z', '#E8304F', 3) + C(0, 0, 3.6, '#E8304F', 2.6), 19, 47, 0.95, -36)),
    brow: [3.6, BLACK], mouth: [87, 12], gap: 1, cheeks: 1, eye: { r: 10.5 }, nose: [6.5, 5.5],
  },
  {
    id: 'doctor', name: 'الدكتورة', g: 'f', top: 8, skin: SKIN.tan, head: HEAD.egg, voice: 1.34, lash: 1, noEars: 1, lips: '#A8324A',
    body: chest('#fff', P('M47 97 60 114 73 97 66 93H54Z', '#19B3A6', 3) + L('M46 98C38 112 46 122 60 120M74 98C80 108 80 114 78 118', 3.8, '#4B5C86') + C(78, 119, 5, '#B9B2BF', 3)),
    back: P('M60 10C96 10 104 40 101 66C100 82 100 90 98 96H22C20 90 20 82 19 66C16 40 24 10 60 10Z', BLACK),
    front: P('M26 66C20 34 36 16 60 16S100 34 94 66C92 50 86 40 74 35C64 46 40 46 31 48C28 54 27 60 26 66Z', BLACK, 3.2) + L('M44 22C38 28 34 34 33 40', 2.8, '#6F6579'),
    brow: [4.2, BLACK], mouth: [87, 10], glasses: 'cat', eye: { r: 8.2, y: 57 }, nose: [7, 6.5],
  },
  {
    id: 'tailor', name: 'الخياطة', g: 'f', top: -7, skin: SKIN.brown, head: HEAD.chin, voice: 1.18, lash: 1,
    body: chest('#3C7DD9', L('M38 99C36 112 40 120 42 126M82 99C84 112 80 120 78 126', 7, '#FFD05C') + L('M35 108H40M35 116H41M85 108H80M85 116H79', 2.2)),
    back: C(60, 7, 14, BLACK) + L('M50 4Q60 14 70 5', 2.6, '#6F6579') + L('M44-6 74 18', 3.4, '#E8304F') + C(43, -7, 3.4, '#FFD05C', 2.6),
    front: P('M24 60C16 32 34 16 60 16S104 32 96 60C94 44 84 34 60 34S26 44 24 60Z', BLACK, 3.4) + L('M60 17V33M44 20 48 35M76 20 72 35', 2.4, '#6F6579'),
    extra: both(C(24, 84, 3, '#FFD05C', 2.4)),
    brow: [4.6, BLACK], mouth: [88, 11], nose: [7.5, 7],
  },
];
export const BY_ID = Object.fromEntries(FACES.map(f => [f.id, f]));
/** A neighbour by name, or a drawing that brings its own parts (the characters on the cards). */
const who = x => (typeof x === 'object' ? x : BY_ID[x] ?? FACES[0]);

/* ---------- eyes, brows, mouths ---------- */

const EX = 15.5; // how far each eye sits from the middle
const at = f => ({ y: f.eye?.y ?? 56, r: f.eye?.r ?? 9.2 });
/** Two eyes looking to (px, py); `open` below 1 lets the lids down. */
function eyes(f, px = 0, py = 0, { big = 1, pupil = 0.5, open = 1 } = {}) {
  const { y, r: r0 } = at(f), r = r0 * big, p = r * pupil;
  open = Math.min(open, f.lid ? f.lid * 1.1 : 1);
  return [-1, 1].map(k => {
    const x = 60 + k * EX;
    let s = C(x, y, r, '#fff', 3) + C(x + px * (r - p) * 0.8, y + py * (r - p) * 0.8, p, INK, 0) + C(x + px * (r - p) * 0.8 + p * 0.35, y + py * (r - p) * 0.8 - p * 0.4, p * 0.3, '#fff', 0);
    if (open < 1) {
      const h = -r + 2 * r * (1 - open), w = Math.sqrt(Math.max(0, r * r - h * h));
      s += P(`M${x - w - 0.6} ${y + h}A${r} ${r} 0 ${open < 0.5 ? 1 : 0} 1 ${x + w + 0.6} ${y + h}Z`, f.skin[1], 3);
    }
    if (f.lash) s += L(k < 0 ? `M${x - r + 1} ${y - 4}l-5-3M${x - r + 3.500} ${y - 7}l-3.500-4.500` : `M${x + r - 1} ${y - 4}l5-3M${x + r - 3.500} ${y - 7}l3.500-4.500`, 2.8);
    return s;
  }).join('');
}
/** Closed eyes: happy arcs up, or sleeping arcs down. */
const shut = (f, up) => { const { y } = at(f); return [-1, 1].map(k => L(`M${60 + k * EX - 8} ${y + (up ? 3 : -1)}Q${60 + k * EX} ${y + (up ? -9 : 9)} ${60 + k * EX + 8} ${y + (up ? 3 : -1)}`, 4.2)).join(''); };
/** `lift` raises them, `tilt` above 0 is angry, below 0 is sad. One number per side is possible. */
function brows(f, lift = 0, tilt = 0, second = lift) {
  const { y, r } = at(f), [w, c, one] = f.brow, b = y - r - 4.5 - w / 3;
  if (one && !tilt) return L(`M${60 - EX - 10} ${b - lift + 3}Q${60 - EX} ${b - lift - 4} 60 ${b - (lift + second) / 2 + 2}Q${60 + EX} ${b - second - 4} ${60 + EX + 10} ${b - second + 3}`, w, c);
  return [-1, 1].map(k => {
    const l = (k < 0 ? lift : second) + (f.browUp && k > 0 ? 2 : 0), x = 60 + k * EX;
    return L(`M${x - k * 8} ${b - l + tilt * 4}Q${x} ${b - l - (tilt ? 0 : 3.4)} ${x + k * 9} ${b - l - tilt * 4 + (tilt ? 0 : 1.5)}`, w, c);
  }).join('');
}
const teeth = (x0, x1, y, h) => `<path d="M${x0} ${y}H${x1}V${y + h * 0.4}Q60 ${y + h * 1.3} ${x0} ${y + h * 0.4}Z" fill="#fff"/>`;
/** An open, laughing mouth; k is how wide it opens. */
function open(f, k = 1) {
  const [y0, w] = f.mouth, y = y0 - 5, a = 60 - w - 3, b = 60 + w + 3, h = 15 * k;
  let s = P(`M${a} ${y}Q60 ${y + 4} ${b} ${y}Q${b - 1} ${y + h} 60 ${y + h + 1}Q${a + 1} ${y + h} ${a} ${y}Z`, MOUTH, 3.2);
  s += F(`M${a + 3} ${y + 1.6}Q60 ${y + 5} ${b - 3} ${y + 1.6}L${b - 5} ${y + 5.500}Q60 ${y + 8} ${a + 5} ${y + 5.500}Z`, '#fff');
  if (f.gap) s += R(61, y + 2, 5.500, 6, 0.8, MOUTH, 0);
  if (f.braces) s += L(`M${a + 5} ${y + 4.200}Q60 ${y + 7} ${b - 5} ${y + 4.200}`, 1.8, '#7C8BA6');
  if (k > 0.8) s += E(60, y + h - 2.500, w * 0.5, 3.6, TONGUE, 0);
  return s;
}
const smile = (f, k = 1, shift = 0) => { const [y, w] = f.mouth; return L(`M${60 - w} ${y - 2 + shift}Q60 ${y + 7 * k} ${60 + w} ${y - 2 - shift}`, 3.8, f.lips ?? INK) + (f.lips ? L(`M${60 - w} ${y - 2 + shift}Q60 ${y + 7 * k} ${60 + w} ${y - 2 - shift}`, 1.2) : ''); };
const drop = (x, y, s = 1) => G(P('M0-8C4-2 6 1 6 4A6 6 0 0 1-6 4C-6 1-4-2 0-8Z', '#7FD6F7', 2.6), x, y, s);

/** Eyes, brows, mouth, and what flies around the head. */
const MOODS = {
  calm: f => [eyes(f, 0.1, 0.15) + brows(f), smile(f)],
  look: f => [eyes(f, 0.75, -0.65) + brows(f, 3, 0, 6), smile(f, 0.35, 1.5)],
  talk: f => [eyes(f, -0.1, 0.05, { big: 1.06 }) + brows(f, 5, 0, 3), open(f, 0.85)],
  smug: f => [eyes(f, 0.55, 0.1, { open: 0.55 }) + brows(f, 0, 0, 5), smile(f, 0.9, 3)],
  sweat: f => [eyes(f, 0.8, 0.1, { big: 1.08, pupil: 0.34 }) + brows(f, 3, -1), L(`M${60 - f.mouth[1]} ${f.mouth[0]}q${f.mouth[1] / 4}-6 ${f.mouth[1] / 2} 0t${f.mouth[1] / 2} 0 ${f.mouth[1] / 2} 0 ${f.mouth[1] / 2} 0`, 3.6), drop(98, 34, 1.2) + drop(20, 46, 0.95)],
  shock: f => [eyes(f, 0, 0, { big: 1.35, pupil: 0.26 }) + brows(f, 8), E(60, f.mouth[0] + 1, 7.500, 9.500, MOUTH, 3.2) + E(60, f.mouth[0] + 6, 4.6, 3, TONGUE, 0)],
  cry: f => [eyes(f, 0, 0.7, { pupil: 0.55 }) + brows(f, 2, -1.1), L(`M${60 - f.mouth[1]} ${f.mouth[0] + 5}Q60 ${f.mouth[0] - 7} ${60 + f.mouth[1]} ${f.mouth[0] + 5}`, 3.8), drop(38, 78, 1.15) + drop(84, 82, 1)],
  laugh: f => [shut(f, true) + brows(f, 4), open(f, 1.25), drop(21, 66, 0.9) + drop(99, 66, 0.9)],
  angry: f => [eyes(f, 0, 0.1, { pupil: 0.42 }) + brows(f, -3, 1.2), R(60 - f.mouth[1], f.mouth[0] - 5, f.mouth[1] * 2, 11, 4, '#fff', 3.2) + L(`M${60 - f.mouth[1] / 2} ${f.mouth[0] - 4}v9M60 ${f.mouth[0] - 4}v9M${60 + f.mouth[1] / 2} ${f.mouth[0] - 4}v9`, 2)],
  sleep: f => [shut(f, false), E(60, f.mouth[0], 5, 5.500, MOUTH, 3), G(L('M-6-6H5L-6 6H5', 6.500, WHITE) + L('M-6-6H5L-6 6H5', 3.2), 100, 22, 1) + G(L('M-6-6H5L-6 6H5', 7, WHITE) + L('M-6-6H5L-6 6H5', 3.6), 112, 2, 0.72)],
};
export const MOOD_NAMES = Object.keys(MOODS);

const GLASSES = {
  round: f => { const { y } = at(f); return [-1, 1].map(k => C(60 + k * EX, y, 13.500, 'none', 3.8)).join('') + L(`M57.500 ${y - 1}Q60 ${y - 4} 62.500 ${y - 1}M${60 - EX - 13} ${y - 2}L26 ${y - 5}M${60 + EX + 13} ${y - 2}L94 ${y - 5}`, 3.8); },
  low: f => { const y = at(f).y + 9; return [-1, 1].map(k => `<path d="M${60 + k * 14 - 11} ${y}H${60 + k * 14 + 11}Q${60 + k * 14 + 11} ${y + 11} ${60 + k * 14} ${y + 11}T${60 + k * 14 - 11} ${y}Z" fill="#DDF3FA" fill-opacity=".6" stroke="#8A6A2C" stroke-width="3.200" stroke-linejoin="round"/>`).join('') + L(`M57 ${y + 1}H63M35 ${y}L25 ${y - 4}M85 ${y}L95 ${y - 4}`, 3, '#8A6A2C'); },
  cat: f => { const { y } = at(f); return [-1, 1].map(k => `<path d="M${60 + k * 3.500} ${y - 6}Q${60 + k * 16} ${y - 13} ${60 + k * 33} ${y - 14}Q${60 + k * 32} ${y + 10} ${60 + k * 17} ${y + 11}Q${60 + k * 4} ${y + 10} ${60 + k * 3.500} ${y - 6}Z" fill="none" stroke="#E8304F" stroke-width="3.800" stroke-linejoin="round"/>`).join('') + L(`M56.500 ${y - 4}H63.500`, 3.8, '#E8304F'); },
};

/* ---------- the nose ---------- */

export const NOSE_Y = 72;
export const NOSE_MAX = 7;
/** How far the tip reaches from the middle of the face, in units of the 120-wide box. */
export const reach = level => (level ? 20 + 17 * Math.min(level, NOSE_MAX) : 9);

const sparrow = G(P('M-15 4C-17-7-6-13 3-10C7-17 17-15 17-7L23-4 16-1C16 8 6 12-3 11L-19 14Z', '#C98B52', 2.8) + F('M-10 3C-6-4 3-4 6 3 2 8-6 9-10 3Z', '#8F5A33') + C(11, -8, 1.8, INK, 0) + L('M-1 11V17M4 11V17', 2.4), 0, 0, 0.92);
const sock = G(L('M0-12V-5', 2.6) + P('M-6-6H6V10C6 14 10 15 14 16C18 18 17 25 11 25H0C-5 25-6 21-6 16Z', '#19B3A6', 2.8) + F('M-4.600-1H4.600V4H-4.600Z', '#fff'), 0, 0, 0.9);
const lamp = G(L('M0-16V-7', 2.6) + P('M-4-7H4V-2H-4Z', '#8A6A2C', 2.4) + C(0, 6, 8.500, '#FFE27A', 2.8), 0, 0, 0.92);

/** The nose alone, so the page can lay it over the neighbour's window. It points left unless `flip`. */
export function nose(face, level = 0, flip = false) {
  const f = who(face), [w, h] = f.nose ?? [8.5, 7.5], y = NOSE_Y, [, dark] = f.skin;
  const pink = '#EE8A70';
  if (!level) return E(60, y, w, h, dark, 3.2) + E(60 - w * 0.35, y - h * 0.35, w * 0.28, h * 0.22, '#fff', 0, 'opacity=".55"');
  const n = Math.min(level, NOSE_MAX), len = reach(n), tip = 60 - len, rise = 2 + n * 1.6, ty = y - rise;
  const mid = (60 + tip) / 2, sag = n > 3 ? 3 : 0;
  let s = P(`M67 ${y - 6}Q63 ${y - 11} 56 ${y - 10}Q${mid} ${y - 9 - rise * 0.6 + sag} ${tip + 2} ${ty - 7}A9.500 9.500 0 1 0 ${tip + 3} ${ty + 9.500}Q${mid} ${y + 9 - rise * 0.4 + sag} 58 ${y + 9}Q68 ${y + 9} 67 ${y - 6}Z`, dark, 3.4);
  s += F(`M${tip + 5} ${ty - 5.500}A8 8 0 1 0 ${tip + 5} ${ty + 8}Q${tip + 9} ${ty + 1} ${tip + 5} ${ty - 5.500}Z`, pink);
  // one ring for every lie, so the shame can be counted
  for (let i = 1; i <= n; i++) {
    const k = i / (n + 0.6), x = 58 - (len - 8) * k, cy = y - rise * k + sag * 4 * k * (1 - k);
    s += L(`M${x} ${cy - 6.500}Q${x - 4} ${cy + 1} ${x} ${cy + 7.500}`, 2.4, INK, 'opacity=".55"');
  }
  if (n >= 3) s += G(sparrow, 60 - len * 0.58, y - rise * 0.6 - 24, 0.86);
  if (n >= 4) s += G(sock, 60 - len * 0.86, ty + 20, 0.86);
  if (n >= 6) s += G(lamp, 60 - len * 0.34, y + 23, 0.86);
  return flip ? mirror(s) : s;
}

/** Everything but the nose. */
export function face(x, mood = 'calm', { crown = false } = {}) {
  const f = who(x), [look, mouth, over = ''] = (MOODS[mood] ?? MOODS.calm)(f), clip = fresh();
  const [light, dark] = f.skin;
  return (f.back ?? '') + f.body
    + (f.noEars ? '' : both(P('M29 60C20 56 15 64 19 73C22 80 29 80 31 76Z', dark, 3.2)))
    + P(f.head, light)
    // the shade under the chin stays inside the head
    + `<clipPath id="${clip}"><path d="${f.head}"/></clipPath><g clip-path="url(#${clip})">${F('M14 84C36 102 84 102 106 84V112H14Z', dark, 'opacity=".55"')}</g>` + P(f.head, 'none')
    + (f.cheeks || mood === 'laugh' ? both(E(37, 80, 6.5, 4.5, CHEEK, 0, 'opacity=".45"')) : '')
    + (f.beard ?? '') + (f.extra ?? '') + mouth + (f.lip ?? '') + look
    + (f.glasses && mood !== 'laugh' ? GLASSES[f.glasses](f) : '') + (f.front ?? '') + over
    + (crown ? CROWN : '');
}
const CROWN = P('M34 14 28-14 45-2 60-20 75-2 92-14 86 14Q60 6 34 14Z', '#FFC93C') + both(C(28, -15, 3.6, '#FFE9A8', 2.6) + C(45, 5, 2.8, '#19B3A6', 2.2)) + C(60, -21, 4, '#FFE9A8', 2.6) + C(60, 1, 3.6, '#E8304F', 2.4);

/** Whoever is out only has eyes left, in a dark window. */
export const peeper = (blink = false) => (blink
  ? L('M36 62Q44 68 52 62M68 62Q76 68 84 62', 4, '#FFE9A8')
  : E(44, 60, 10, 11, WHITE, 0) + E(76, 60, 10, 11, WHITE, 0) + C(47, 63, 5, INK, 0) + C(79, 63, 5, INK, 0));

/** A whole portrait in one svg, for lists and buttons. */
export const portrait = (id, mood, level = 0, flip = false, more) => svg(face(id, mood, more) + nose(id, level, flip), '0 0 120 120');
