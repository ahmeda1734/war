// The players: police photographs, taken against the wall with the lines on it.
// draw(face) gives the inside of an SVG with viewBox "0 0 120 150".
import { INK, K1, K2, K3, K4, K5, cut, dot, line, mix, oval, shape, uid } from './kit.js';

/** The one colour in the picture. */
export const COLORS = ['#D42B33', '#E8A32B', '#2EB8AA', '#7B61FF', '#E0457B', '#4F8FE0', '#7FA83A', '#E06A2C', '#B8A88C', '#9C4A8E'];

/* ---------- the parts of a face; c is the colour ---------- */

const HEAD = 'M60 27C77 27 86 38 87 54L86 72 81 91 71 104 60 108 49 104 39 91 34 72 33 54C34 38 43 27 60 27Z';
/** The dark half: it runs down along the nose. */
const DARK = 'M60 27C43 27 34 38 33 54L34 72 39 91 49 104 60 108 63 101 58 94 61 87 53 82 58 64 55 53 60 43Z';

const socket = (x, k = 1) => shape(`M${x - 12 * k} 58L${x - 4 * k} 53 ${x + 10 * k} 56 ${x + 9 * k} 65 ${x - 2 * k} 69 ${x - 11 * k} 66Z`, k > 0 ? K3 : INK, k > 0 ? 'opacity=".75"' : 'opacity=".5"');
/** An open eye: a narrow sliver with a hard point of light. */
const eye = (x, y = 62, h = 3.4, w = 8.5, white = K5, look = 0) => shape(`M${x - w} ${y + 1}Q${x} ${y - h * 1.5} ${x + w} ${y}Q${x} ${y + h * 1.3} ${x - w} ${y + 1}Z`, white)
  + dot(x + look, y - 0.3, h * 0.86) + dot(x + look + 1.2, y - 1.4, 0.9, '#fff');
const lids = (x, y = 62, w = 9.5, h = 3.4) => line(`M${x - w} ${y + 1.4}Q${x} ${y - h * 1.75} ${x + w} ${y - 0.4}`, 2.2);
const brows = (a, b, w = 4.6) => cut(a, w) + cut(b, w);

const EYES = [
  // sharp
  () => socket(76) + socket(45, -1) + eye(75) + eye(45, 62, 3, 8, K4) + lids(75) + lids(45) + brows('M65 57 88 50', 'M55 57 33 51'),
  // tired
  () => socket(76) + socket(45, -1) + eye(75, 63, 2.6) + eye(45, 63, 2.4, 8, K4) + shape('M65 62Q75 55 86 62L85 60Q76 54 65 59Z', K3) + line('M66 61.500H85M36 61.500H54', 2.4) + line('M67 69Q75 73 84 68M69 72.500Q76 76 82 72', 1.4, K3) + line('M37 69Q45 73 53 69', 1.4) + brows('M65 54 86 53', 'M55 54 35 54', 3.6),
  // dark glasses
  c => shape('M30 54H90L89 60C88 71 83 74 76 74 68 74 64 70 63 61L60 59 57 61C56 70 52 74 44 74 37 74 32 71 31 60Z', INK) + shape('M68 58 83 58 74 71 66 65Z', mix(c, '#ffffff', 0.15), 'opacity=".9"') + shape('M85 58 88 58 87 65 80 72 78 72Z', mix(c, '#ffffff', 0.15), 'opacity=".5"') + shape('M37 58 47 58 40 69 35 64Z', c, 'opacity=".45"') + cut('M28 55H92', 3.4),
  // a scar through the eye
  () => socket(76) + socket(45, -1) + eye(45, 62, 3.2, 8, K4) + lids(45) + shape('M67 63Q76 57 85 62 76 68 67 63Z', '#E9E4DC') + dot(76, 62.4, 1.9, '#B9B0A6') + lids(76) + cut('M55 57 33 50', 4.8) + cut('M66 56 74 53M80 51.500 88 50', 4.8) + cut('M83 40 77 53 74 71 70 84', 2.6, '#9C3A3C') + cut('M83 40 77 53 74 71 70 84', 0.9, '#E9B7A8') + line('M79 45 84 47M76 73 71 72M74 79 69 77', 1.3, '#9C3A3C'),
  // a patch
  () => socket(45, -1) + eye(45, 62, 3.4, 8.5, K4) + lids(45) + cut('M55 57 33 51', 4.6) + cut('M31 40 90 71', 2.6) + shape('M64 55 88 54 88 66 78 76 67 70Z', INK) + shape('M67 57 85 56 84 60 68 61Z', K1),
  // round glasses with the lamp in them
  () => dot(75, 62, 11.500, K5) + dot(45, 62, 11.500, mix(K3, K4, 0.4)) + shape('M66 69 82 54 86 58 70 72Z', '#fff') + shape('M37 68 51 54 54 57 41 71Z', K4) + `<g fill="none" stroke="${INK}" stroke-width="2.6"><circle cx="75" cy="62" r="11.500"/><circle cx="45" cy="62" r="11.500"/><path d="M56.500 60Q60 57 63.500 60M33.500 60 32 58M86.500 60 88 58"/></g>` + brows('M66 48 85 46', 'M54 48 36 47', 3.2),
  // kohl
  () => socket(76) + socket(45, -1) + eye(75, 62, 4.2, 9) + eye(45, 62, 4, 8.500, K4) + shape('M64 63Q75 53 88 58L92 54Q89 63 85 63 75 56 64 63Z', INK) + shape('M56 63Q45 53 33 58L28 54Q32 63 36 63 45 56 56 63Z', INK) + line('M66 64Q75 69 85 64M54 64Q45 69 36 64', 1.3) + line('M66 50Q76 44 88 49M54 50Q44 44 33 49', 2.4),
  // he has seen it
  () => socket(76) + socket(45, -1) + oval(75, 62, 8.500, 7, K5) + oval(45, 62, 8, 6.600, K4) + dot(75, 62, 2.1) + dot(45, 62, 2.1) + `<g fill="none" stroke="${INK}" stroke-width="1.800"><ellipse cx="75" cy="62" rx="8.500" ry="7"/><ellipse cx="45" cy="62" rx="8" ry="6.600"/></g>` + line('M67 72Q75 75 83 71', 1.3, K3) + brows('M66 48 85 44', 'M54 48 36 45', 3.8),
  // one eye half shut
  () => socket(76) + socket(45, -1) + shape('M66 63Q75 59 85 62 76 66 66 63Z', K5) + dot(76, 62.600, 1.900) + line('M65 63Q75 58.500 86 62', 2.600) + line('M67 67Q76 69 85 65', 1.300) + eye(45, 61, 3.900, 8.500, K4) + lids(45, 61) + cut('M64 60 88 55', 4.800) + cut('M55 51 34 46', 4.200),
  // one long eyebrow
  () => socket(76) + socket(45, -1) + eye(75, 63) + eye(45, 63, 3, 8, K4) + lids(75, 63) + lids(45, 63) + shape('M31 52 45 50 60 57 75 50 90 52 88 57 75 56 60 63 45 56 33 57Z', INK),
  // nothing but two sparks
  c => shape('M31 48H90L88 70 74 74 62 66 57 67 44 74 33 70Z', INK, 'opacity=".93"') + shape('M67 63 83 58 80 64 70 66Z', mix(c, '#ffffff', 0.35)) + shape('M53 63 38 58 41 64 50 66Z', mix(c, '#ffffff', 0.1)),
];

const lips = (d, w = 2.600) => line(d, w);
const FUZZ = '#1A171C';
const MOUTHS = [
  () => lips('M50 93 72 92') + shape('M54 97 69 96 62 99Z', K3),
  () => lips('M50 94Q62 95 74 87') + line('M75 84 77 89', 1.800) + shape('M56 98 69 95 62 99.500Z', K3),
  () => shape('M60 85C53 82 45 85 42 95 46 97 54 96 60 92 66 96 75 97 79 94 76 84 67 82 60 85Z', FUZZ) + shape('M63 86C69 84 74 87 76 93 71 93 66 91 63 86Z', K2) + lips('M54 98 68 97.500', 2),
  () => shape('M59 88 44 91 45 88.500 59 85.500ZM62 88 77 90 76 87.500 62 85.500Z', FUZZ) + lips('M51 95Q62 97 71 94') + shape('M55 99 68 98 62 100.500Z', K3),
  () => shape('M34 68 40 78 50 86 60 85 70 86 80 77 86 67 84 92 74 108 60 116 46 108 36 92Z', FUZZ) + shape('M66 88 77 82 84 74 82 91 73 105 63 112 68 99Z', K2, 'opacity=".55"') + shape('M52 93Q61 90 70 93 61 98 52 93Z', K3) + line('M51 93.500H71', 1.800),
  () => lips('M51 94Q62 96 72 91') + line('M70 91 93 81', 2, K4) + line('M70 91 93 81', 0.700, K5),
  c => shape('M46 90Q61 92 76 87 74 101 60 102 48 101 46 90Z', INK) + shape('M48.500 91.500Q61 93.500 74 89.500L73 95Q61 98 50 96Z', K5) + line('M55 92.500V97M61 93V97.500M67 92.300V97', 1, K3) + shape('M61.500 93.200 66.500 92.600V97L61.500 97.400Z', '#F2B632'),
  c => shape('M49 92Q55 87 60.500 90 66 87 73 91 66 99 60 99 54 99 49 92Z', c) + line('M49 92Q61 94 73 91', 1.500, mix(c, INK, 0.7)) + shape('M63 95 69 93.500 65 97.500Z', mix(c, '#ffffff', 0.5)),
  c => shape('M33 72 46 77 60 75 76 77 87 71 85 92 73 110 60 122 47 110 36 92Z', mix(c, INK, 0.45)) + shape('M60 75 76 77 87 71 85 92 73 110 60 122 65 98Z', c) + line('M36 79Q52 86 60 84M84 78Q72 85 62 84M47 104 58 90M75 100 66 88', 1.300, mix(c, INK, 0.75)),
  () => shape('M36 78 47 83 60 82 74 83 84 77 81 91 71 104 60 108 49 104 39 91Z', FUZZ, 'opacity=".5"') + lips('M50 96Q61 90 72 95', 2.800),
  () => `<path d="M47 88 75 86 74 98 49 99Z" fill="${K5}" stroke="${INK}" stroke-width="2.600" stroke-linejoin="round"/>` + line('M54 88V98.500M61 87.500V98.500M68 87V98M48 93.500 74 92', 1.300),
  () => lips('M50 94 62 92 72 95') + shape('M66 93 69 99 64 97Z', '#9C3A3C') + `<g transform="rotate(-24 77 80)"><rect x="67" y="75.500" width="20" height="9" rx="4.500" fill="${K4}"/><rect x="73.500" y="76.500" width="7" height="7" fill="${K3}"/></g>`,
];

/** What is on the head: [behind it, in front of it, where the shadow of a brim falls]. */
const HAIR = '#17151B', SHEEN = '#4E4852';
const HEADS = [
  // the hat
  c => ['', shape('M8 47C22 39 38 37 60 37S100 38 114 45C104 52 84 53 60 53S18 54 8 47Z', K1) + shape('M60 37C82 37 100 38 114 45 104 52 84 53 60 53 70 48 72 42 60 37Z', K2) + shape('M32 40C30 22 34 9 45 6 52 5 56 9 61 9S72 4 79 6C88 10 90 24 88 40 70 44 48 44 32 40Z', K1) + shape('M61 9C66 9 72 4 79 6 88 10 90 24 88 40 80 42 72 42.500 66 43 74 30 72 16 61 9Z', K2) + shape('M31.500 32C48 37 72 37 88.500 32L88.300 41C70 45 48 45 31.700 41Z', c) + shape('M31.500 32C40 34.600 48 35.500 56 35.700L55 43.400C46 43.200 38 42.500 31.700 41Z', mix(c, INK, 0.5)), 'M33 50H88L86 60 60 57 34 61Z'],
  // combed back with oil
  () => ['', shape('M33 58C28 32 40 16 62 16 82 16 93 32 87 58L83 46C80 38 72 34 60 36 46 35 39 40 37 48Z', HAIR) + line('M50 33C54 24 64 20 76 24M60 33C66 27 74 27 82 34M44 36C44 28 50 21 58 19', 1.700, SHEEN), ''],
  // shmagh and iqal
  () => {
    const id = uid();
    return [shape('M27 50C18 80 14 112 12 152H108C106 112 102 80 93 50Z', '#8F867A'), `<defs><pattern id="${id}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(42)"><rect width="7" height="7" fill="${K4}"/><path d="M0 0H4V4H0Z" fill="${K1}"/></pattern></defs>`
      + shape('M29 62C24 28 40 12 60 12S96 28 91 62L96 104 104 152H84L82 108 88 74 86 52C76 42 44 42 34 52L32 74 38 108 36 152H16L24 104Z', `url(#${id})`)
      + shape('M29 62C24 28 40 12 60 12 46 22 40 40 34 52L32 74 38 108 36 152H16L24 104Z', INK, 'opacity=".55"')
      + line('M30 40C44 28 76 28 90 40', 5) + line('M29 47C44 35 76 35 91 47', 5) + line('M62 30.500C74 31 84 35 89 39M64 37.500C76 39 85 43 90 46', 1.200, SHEEN), ''];
  },
  // headscarf
  c => [shape('M60 14C90 14 98 40 96 68 97 98 104 124 116 152H4C16 124 23 98 24 68 22 40 30 14 60 14Z', mix(c, INK, 0.72)),
    `<path fill-rule="evenodd" d="M60 14C90 14 98 40 96 68 96 94 86 118 60 126 34 118 24 94 24 68 22 40 30 14 60 14ZM60 34C43 34 37 46 36 62 36 82 45 101 60 107 75 101 84 82 84 62 83 46 77 34 60 34Z" fill="${mix(c, INK, 0.38)}"/>`
      + shape('M60 14C90 14 98 40 96 68 96 94 86 118 60 126 78 104 86 84 84 62 83 46 77 34 60 34 54 28 54 20 60 14Z', c)
      + line('M70 18C86 26 92 46 90 66M80 104C70 116 62 122 52 138M88 88C84 104 76 116 70 146', 1.500, mix(c, INK, 0.5)) + line('M34 26C28 40 27 56 28 72', 1.500, INK), ''],
  // long hair over one eye
  () => [shape('M60 12C92 12 100 40 97 70 96 96 106 116 100 138 90 146 84 132 82 116L38 116C36 132 30 146 20 138 14 116 24 96 23 70 20 40 28 12 60 12Z', HAIR), shape('M66 20C48 24 40 44 45 66 47 82 38 98 30 104 22 84 22 50 32 32 40 18 54 12 66 14 88 14 96 36 91 60 88 46 82 34 66 20Z', HAIR) + line('M62 17C44 26 34 48 36 78M70 18C84 24 91 38 91 54M27 62C26 82 28 96 24 116M96 76C96 96 101 112 97 128', 1.700, SHEEN), ''],
  // cut at the chin
  () => [shape('M60 14C92 14 99 42 97 74L96 101 80 105 40 105 24 101 23 74C21 42 28 14 60 14Z', HAIR), shape('M31 56C27 28 42 18 60 18S93 28 89 56L88 49 74 46 60 48 46 46 32 49Z', HAIR) + shape('M24 60 34 52 36 76 40 103 26 100ZM96 60 86 52 84 76 80 103 94 100Z', HAIR) + line('M38 30C46 22 66 20 80 28M40 38C50 32 70 31 84 39M91 62 90 96', 1.700, SHEEN), ''],
  // flat cap
  c => ['', shape('M27 45C24 28 38 15 62 15 84 14 98 26 95 41 82 48 44 48 27 45Z', K1) + shape('M62 15C84 14 98 26 95 41 86 46 74 47 64 47 78 36 78 24 62 15Z', K2) + shape('M27 44C44 38 78 38 96 41 103 45 104 51 99 53 80 46 46 46 30 52 25 51 24 47 27 44Z', INK) + shape('M60 40C76 39 88 40 96 41 103 45 104 51 99 53 88 49 76 47 64 46.500Z', K1) + dot(62, 15.500, 2.600, c) + line('M62 16C56 22 50 30 48 41M62 16C72 22 80 30 82 40', 1.200, INK), 'M32 49H90L88 57 60 54 34 58Z'],
  // bald, with the lamp on it
  () => ['', shape('M68 31C78 33 84 41 84.500 50L76 46C74 40 72 36 68 31Z', '#FFFDF4') + line('M44 46Q60 42 76 45M47 51Q60 47.500 72 50', 1, K2), ''],
  // curls
  () => [[[31, 40, 13], [89, 40, 13], [26, 58, 11], [94, 58, 11], [28, 76, 9], [92, 76, 9], [43, 24, 13], [77, 24, 13], [60, 18, 14]].map(([x, y, r]) => dot(x, y, r, HAIR)).join(''), [[38, 38, 9], [50, 33, 9], [62, 31, 9], [74, 34, 9], [84, 40, 8]].map(([x, y, r]) => dot(x, y, r, HAIR)).join('') + line('M54 14a6 6 0 0 1 9 2M72 18a6 6 0 0 1 9 3M85 34a6 6 0 0 1 7 6M40 20a6 6 0 0 1 7-1M89 54a5 5 0 0 1 5 5M68 29a5 5 0 0 1 7 2', 1.700, SHEEN), ''],
  // tied up
  () => [dot(61, 12, 12, HAIR), shape('M33 60C28 32 42 20 60 20S92 32 87 60C84 46 76 40 62 41 48 40 38 46 33 60Z', HAIR) + line('M60 21C50 26 42 36 38 48M62 21C74 26 82 36 85 47M54 8a9 9 0 0 1 14 1', 1.700, SHEEN) + cut('M51 21Q61 25 71 21', 3, K3), ''],
  // woollen cap
  c => ['', shape('M32 46C29 24 42 11 60 11S91 24 88 46Z', mix(c, INK, 0.55)) + shape('M60 11C78 11 91 24 88 46H66C78 34 76 20 60 11Z', mix(c, INK, 0.25)) + shape('M29 40C48 35 72 35 91 40L90 52C72 47 48 47 30 52Z', mix(c, INK, 0.45)) + shape('M62 36.300C74 36.600 84 38 91 40L90 52C82 50 74 48.800 64 48.400Z', c) + line('M38 38.500V49.500M46 37V48.500M54 36.500V48M62 36.500V48M70 37V48.500M78 37.800V49.500M85 39V50.500', 1.300, mix(c, INK, 0.7)), 'M34 50H88L86 57 60 54 35 58Z'],
  // sidara, the hat of old Baghdad
  () => ['', shape('M34 50C36 34 52 14 80 4 86 16 90 32 88 47 70 40 50 42 34 50Z', INK) + shape('M80 4C86 16 90 32 88 47 82 44.500 76 43.500 70 43 78 32 82 18 80 4Z', K1) + line('M39 47C46 32 60 18 77 9', 1.500, SHEEN) + line('M36 49.500C52 41.500 70 40.500 87 46.500', 1.700, K2), 'M34 52 60 45 88 49 86 55 60 51 35 58Z'],
  // jarawiya, the turban of the quarter
  () => ['', shape('M27 49C20 30 34 12 60 11S100 30 93 49C78 38 42 38 27 49Z', K3) + shape('M60 11C86 12 100 30 93 49 86 44 78 42 70 41 82 32 78 18 60 11Z', K4) + line('M30 40C48 38 74 24 86 17M40 21C56 22 80 34 94 43M58 12C74 18 88 30 95 40M28 46C42 42 56 34 68 26', 2, K1) + shape('M89 38C100 44 102 60 97 76L91 66 86 76C84 62 84 48 89 38Z', K4) + line('M92 50 92 64M96 52 95 66', 1.500, K1), 'M33 50 60 43 88 48 86 54 60 49 34 57Z'],
  // hood
  c => [shape('M60 6C98 6 108 44 104 84 104 112 116 130 120 152H0C4 130 16 112 16 84 12 44 22 6 60 6Z', mix(c, INK, 0.72)), `<path fill-rule="evenodd" d="M60 6C98 6 108 44 104 84 103 108 92 124 60 134 28 124 17 108 16 84 12 44 22 6 60 6ZM60 26C38 26 31 46 32 70 33 92 44 110 60 116 76 110 87 92 88 70 89 46 82 26 60 26Z" fill="${mix(c, INK, 0.6)}"/>` + shape('M60 6C98 6 108 44 104 84 103 108 92 124 60 134 82 112 90 92 88 70 89 46 82 26 60 26 52 18 52 10 60 6Z', mix(c, INK, 0.25)) + line('M50 122 48 146M70 122 73 144', 2.200, K4), 'M33 44 60 34 88 44 86 62 60 56 34 63Z'],
  // slept badly
  () => ['', shape('M32 60 27 42 35 40 29 24 43 27 44 11 56 21 66 7 72 21 88 13 84 29 96 32 87 42 92 56 86 58C84 48 78 44 70 47L64 41 56 48 48 42 42 49C37 49 34 54 32 60Z', HAIR) + line('M46 16 50 30M67 13 66 28M85 18 77 31M34 29 42 37', 1.600, SHEEN), ''],
  // parted at the side, properly
  () => ['', shape('M32 60C27 34 38 17 60 16 84 14 94 32 88 58L84 44C76 46 60 44 48 35 42 41 38 46 37 52Z', HAIR) + line('M48 34C56 25 72 22 86 32M50 35C62 32 76 32 87 41M46 33C42 26 46 21 52 19', 1.700, SHEEN), ''],
];

/* ---------- the photograph ---------- */

const wall = c => {
  const dark = mix(c, INK, 0.76), mid = mix(c, INK, 0.58);
  return `<rect width="120" height="150" fill="${dark}"/>${shape('M44 0H120V150H78Z', mid)}` + cut('M0 22H120M0 47H120M0 72H120M0 97H120M0 122H120', 1.100, mix(c, INK, 0.36)) + cut('M108 34.500H120M108 59.500H120M108 84.500H120M108 109.500H120', 1.100, mix(c, INK, 0.36));
};
const body = c => shape('M-2 152C0 130 18 122 44 114L60 126 76 114C102 122 120 130 122 152Z', INK) + shape('M76 114C102 122 120 130 122 152H66L62 126Z', K1)
  + shape('M46 111 60 131 74 111 80 122 66 152H54L40 122Z', K4) + shape('M46 111 60 131 56 152H54L40 122Z', K3) + shape('M55 129 65 129 63 136 67 152H53L57 136Z', c) + shape('M55 129 60 129 59 136 60 152H53L57 136Z', mix(c, INK, 0.5))
  + shape('M40 118 30 128 50 152H57Z', K1) + shape('M80 118 90 128 71 152H63Z', K2);
const neck = shape('M46 90V113L60 131 74 113V90Z', K3) + shape('M46 90V113L60 131 65 116 74 106V96L60 108Z', K1);
const ears = shape('M34 60 29 61 30 74 35 80Z', K2) + shape('M86 60 91 61 90 74 85 80Z', K4) + shape('M87.500 64 89 66 88 73 86.500 74Z', K3);
const face = shape(HEAD, K4) + shape('M87 54 86 72 81 91 71 104 60 108 66 98 76 88 79 72Z', K3, 'opacity=".55"') + shape(DARK, K2) + shape('M33 54 34 72 39 91 49 104 60 108 52 98 44 86 40 70Z', K1);
const nose = shape('M60 56 63 58 69 79 62 84 56 81Z', K5) + shape('M56 81 62 84 69 79 67 85 61 87.500 54 84Z', K2) + shape('M66 82.500 69 80 68 84Z', INK);

const memo = new Map();
const digits = code => [...code].map((x, i) => parseInt(x, 36) || 0);

/** Only the head: [what is behind the shoulders, what is in front of them]. For pictures that bring their own body. */
export function head(code) {
  const [a, b, m, h] = digits(code), c = COLORS[a % COLORS.length];
  const [back, front, shade] = HEADS[h % HEADS.length](c);
  return [back, (h === 3 || h === 2 ? '' : neck) + ears + face + nose + MOUTHS[m % MOUTHS.length](c) + (shade ? shape(shade, INK, 'opacity=".62"') : '') + EYES[b % EYES.length](c) + front];
}

/** Inside of <svg viewBox="0 0 120 150">. */
export function draw(code = '0000') {
  if (!memo.has(code)) {
    const [a, , , h] = digits(code), c = COLORS[a % COLORS.length], [back, front] = head(code);
    memo.set(code, wall(c) + back + (h === 2 ? '' : body(c)) + front);
  }
  return memo.get(code);
}
export const LIST = [COLORS.length, EYES.length, MOUTHS.length, HEADS.length];
