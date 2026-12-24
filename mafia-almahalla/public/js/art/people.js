// The pictures on the cards: scenes from a crime film, with one thing from the house in the wrong place.
// scene(role) gives the inside of an SVG with viewBox "0 0 200 230"; glyph(role) a small sign, "0 0 24 24".
import { BLOOD, INK, K1, K2, K3, K4, K5, LAMP, at, cut, dot, line, mix, oval, shape, uid } from './kit.js';
import { head } from './mug.js';

export const TEAM = { mafia: '#E0323B', town: '#2EC4B6', solo: '#7B61FF' };

/* ---------- things and hands ---------- */

/** A house slipper, standing on its heel, 34 by 88. */
export const slipper = (c, sole = K1) => {
  const s = 'M0 -44C12 -44 18 -34 17 -20 16 -6 12 4 13 18 14 34 9 44 0 44-9 44-13 34-12 18-11 4-17 -6-17 -20-18 -34-12 -44 0 -44Z';
  return at(3.5, 3, shape(s, INK)) + shape(s, sole) + `<g transform="scale(.82 .87)">${shape(s, mix(c, INK, 0.45))}</g>` + `<g transform="scale(.82 .87)">${shape('M0 -44C12 -44 18 -34 17 -20 16 -6 12 4 13 18 14 34 9 44 0 44 6 20 8 -20 0 -44Z', mix(c, INK, 0.25))}</g>`
    + line('M0 -24C-4 -14 -12 -6 -14.500 5M0 -24C4 -14 12 -6 14.500 5', 7.500, INK) + line('M0 -24C-4 -14 -12 -6 -14.500 5M0 -24C4 -14 12 -6 14.500 5', 5, c) + line('M1 -23C5 -14 12 -6 14 3', 1.500, mix(c, '#ffffff', 0.45)) + dot(0, -25, 3.800, INK) + dot(0, -25.500, 2, c);
};
/** Four fingers around something that stands upright. */
const fist = (x, y, s = 1, flip = false) => at(x, y, `<g transform="scale(${flip ? -s : s} ${s})">`
  + shape('M-16 -17 15 -18 18 -6 17 13 9 19-13 18-18 6Z', INK)
  + [-13, -5, 3, 11].map((v, i) => shape(`M${-14 + i} ${v - 3.600}H${11 - i * 0.6}Q${16 - i * 0.6} ${v} ${11 - i * 0.6} ${v + 3.600}H${-14 + i}Q${-17 + i} ${v} ${-14 + i} ${v - 3.600}Z`, K4) + shape(`M${-14 + i} ${v - 3.600}H${-3}L${-6} ${v + 3.600}H${-14 + i}Q${-17 + i} ${v} ${-14 + i} ${v - 3.600}Z`, K2)).join('')
  + shape('M13 -17 20 -11 20 3 14 8 11 -2Z', K3) + '</g>');
const smoke = (d, w = 3, o = 0.5) => line(d, w, K5, `opacity="${o}"`);

/* ---------- light ---------- */

/** The wall with light through the blinds on it. */
const blinds = (c, slant = -14) => {
  const id = uid();
  return `<rect width="200" height="230" fill="${mix(c, INK, 0.8)}"/><defs><clipPath id="${id}"><path d="M70 -10H230V240H20Z"/></clipPath></defs><g clip-path="url(#${id})">${Array.from({ length: 13 }, (_, i) => shape(`M-20 ${i * 21 + 10 - slant} 220 ${i * 21 + 10 + slant} 220 ${i * 21 + 21 + slant}-20 ${i * 21 + 21 - slant}Z`, mix(c, INK, 0.42))).join('')}</g>`;
};
/** A lamp straight above. */
const cone = (c, x = 100) => `<rect width="200" height="230" fill="${mix(c, INK, 0.86)}"/>${shape(`M${x - 14} -6H${x + 14}L${x + 104} 236H${x - 104}Z`, mix(c, INK, 0.62))}${shape(`M${x - 7} -6H${x + 7}L${x + 58} 236H${x - 58}Z`, mix(c, INK, 0.42))}`;

/* ---------- the five of the first stage ---------- */

const SCENES = {
  /** Coat over a dishdasha, and the weapon still smokes. */
  mafia(c) {
    const [back, front] = head('0000');
    return blinds(c)
      + at(26, 24, back, 1.12)
      + shape('M-4 236C0 186 24 168 60 158L94 178 128 158C162 168 184 190 190 236Z', INK)
      + shape('M128 158C162 168 184 190 190 236H112L98 182Z', K1)
      + shape('M72 152 94 176 116 152 126 172 120 236H68L62 172Z', K4) + shape('M72 152 94 176 92 236H68L62 172Z', K3) + line('M94 178V236', 1.800, K1) + dot(99, 192, 1.800, K1) + dot(99, 208, 1.800, K1) + dot(99, 224, 1.800, K1)
      + shape('M62 158 44 176 70 236H80L66 178Z', K1) + shape('M124 158 144 178 118 236H108L120 178Z', K2)
      + at(26, 24, front, 1.12)
      + shape('M150 236 138 188 141 156 175 154 186 190 200 236Z', INK) + shape('M160 236 158 190 162 156 175 154 186 190 200 236Z', K2) + shape('M139 160 176 158 177 170 140 172Z', K4) + shape('M139 160 154 159.200 154 171.300 140 172Z', K3)
      + at(156, 96, slipper(c), 1.120, 6) + fist(158, 144, 1.080)
      + smoke('M162 44C172 34 156 26 166 14S160 -2 168 -10', 4, 0.55) + smoke('M158 42C150 32 160 22 152 10', 2.200, 0.4);
  },
  /** An angel, says the wire. */
  boss(c) {
    const [back, front] = head('0161');
    return `<rect width="200" height="230" fill="${mix(c, INK, 0.84)}"/>`
      + shape('M100 -10 210 -10V236H100Z', mix(c, INK, 0.62))
      + shape('M20 236V84C16 44 40 24 100 24S184 44 180 84V236Z', INK) + shape('M100 24C160 24 184 44 180 84V236H100Z', mix(c, INK, 0.5)) + shape('M34 236V90C32 58 52 40 100 40S168 58 166 90V236Z', mix(c, INK, 0.78)) + shape('M100 40C148 40 168 58 166 90V236H100Z', mix(c, INK, 0.34))
      + [[62, 66], [138, 66], [50, 100], [150, 100], [100, 52]].map(([x, y]) => dot(x, y, 2.600, INK)).join('')
      + at(40, 30, back, 1)
      + line('M150 150C176 120 172 60 128 26', 2, K3) + `<ellipse cx="101" cy="24" rx="34" ry="8.500" fill="none" stroke="${INK}" stroke-width="7"/><ellipse cx="101" cy="24" rx="34" ry="8.500" fill="none" stroke="${LAMP}" stroke-width="4"/>` + line('M75 19.500C84 16 100 15 112 16', 1.500, '#FFF3CF')
      + shape('M18 236C22 184 44 164 78 150L100 172 122 150C156 164 180 184 184 236Z', INK) + shape('M122 150C156 164 180 184 184 236H100V172Z', K1)
      + shape('M82 146 100 168 118 146 124 158 106 236H94L76 158Z', K5) + shape('M82 146 100 168 99 236H94L76 158Z', K3)
      + shape('M100 166 90 159 90 173ZM100 166 111 159 111 173Z', c) + shape('M100 166 90 159 90 173Z', mix(c, INK, 0.4)) + dot(100, 166, 3, mix(c, INK, 0.2))
      + at(40, 30, front, 1)
      // the cat has seen everything
      + shape('M40 236C36 214 44 198 60 194L56 176 70 186H84L98 176 96 196C122 196 142 208 150 236Z', '#050508') + shape('M84 186 98 176 96 196C122 196 142 208 150 236H118C116 216 104 204 90 200Z', K1)
      + shape('M61 197Q68 190 75 197 68 202 61 197ZM80 197Q87 190 94 197 87 202 80 197Z', LAMP) + shape('M67.300 192.500H69V201H67.300ZM86.300 192.500H88V201H86.300Z', INK) + line('M72 205 77.500 207.500 83 205M60 206 46 203M60 209 47 211M95 206 108 203M95 209 108 211', 1.300, K3)
      // the hand that signs
      + shape('M200 236 190 206 150 206 128 214 128 224 150 226 160 236Z', INK) + shape('M128 215C118 212 112 216 113 220S122 226 130 225Z', K4) + shape('M130 212C118 206 110 209 110 214S122 219 132 219Z', K4) + shape('M130 212C118 206 110 209 110 214L122 214Z', K5) + shape('M150 206 128 211 130 226 152 226Z', K3) + shape('M119 207 125 209.500 123.500 219 117.500 217Z', LAMP) + dot(121, 208.500, 3.400, c);
  },
  /** One eye is enough, if it is this big. */
  detective(c) {
    const [back, front] = head('2000');
    return cone(c, 128)
      + shape('M0 0H34V230H0Z', mix(c, INK, 0.92)) + cut('M8 24H28V74H8ZM8 92H28V142H8Z', 1.500, mix(c, INK, 0.7))
      + at(14, 30, back, 1.1)
      + shape('M-10 236C-6 188 18 170 48 160L80 184 112 160C146 170 168 192 172 236Z', K1) + shape('M112 160C146 170 168 192 172 236H92L82 188Z', K2)
      + shape('M56 154 80 178 104 154 100 206 80 236 62 206Z', K4) + shape('M56 154 80 178 80 236 62 206Z', K3) + shape('M75 176H85L88 200 80 228 72 200Z', mix(c, INK, 0.3)) + shape('M80 176H85L88 200 80 228Z', c)
      + shape('M50 146 30 164 44 206 70 236 60 180Z', INK) + shape('M110 146 134 162 120 206 92 236 100 180Z', K1) + shape('M110 146 134 162 126 184 104 170Z', K3)
      + at(14, 30, front, 1.1)
      + shape('M148 236 138 204 142 184 172 182 184 204 196 236Z', INK) + shape('M164 236 160 204 162 183 172 182 184 204 196 236Z', K2)
      + line('M126 122 156 172', 13, INK) + line('M127 124 156 172', 8.500, mix(LAMP, INK, 0.45)) + line('M130 125 156 168', 2.200, LAMP, 'opacity=".8"') + fist(155, 172, 0.95)
      + dot(103, 97, 41, INK) + dot(103, 97, 36, K4) + shape('M103 61A36 36 0 0 0 78 123L128 71A36 36 0 0 0 103 61Z', K5)
      + shape('M68 98Q103 60 138 98 103 134 68 98Z', '#fff') + dot(103, 97, 19, mix(c, INK, 0.25)) + dot(103, 97, 19, 'none', `stroke="${INK}" stroke-width="2.500"`) + dot(103, 97, 9, INK) + dot(110, 89, 5, '#fff') + shape('M68 98Q103 58 138 98L134 88Q103 52 71 88Z', INK) + line('M72 108Q103 138 134 108', 2.500)
      + `<circle cx="103" cy="97" r="38.500" fill="none" stroke="${K3}" stroke-width="5"/><path d="M76 70A38.500 38.500 0 0 1 130 70" fill="none" stroke="${K5}" stroke-width="3.500" stroke-linecap="round"/>` + shape('M77 112 100 66 108 66 84 118Z', '#fff', 'opacity=".28"');
  },
  /** The medicine is tea. */
  doctor(c) {
    const [, front] = head('2707');
    return cone(c, 96)
      + shape('M6 236C10 186 34 170 66 158L96 180 126 158C158 170 182 188 186 236Z', K3) + shape('M126 158C158 170 182 188 186 236H98L96 182Z', K5)
      + shape('M72 154 96 176 120 154 112 210 98 236H92L82 210Z', mix(c, INK, 0.45)) + shape('M96 176 120 154 112 210 98 236H96Z', mix(c, INK, 0.15)) + shape('M66 158 52 180 82 236H92L78 184Z', '#5F574F') + shape('M126 158 142 180 112 236H100L114 184Z', K4)
      + `<g fill="${BLOOD}"><path d="M46 198C53 191 61 195 61 202 69 201 72 209 66 213 68 221 59 224 55 219 48 224 41 218 44 211 37 208 38 199 46 198Z"/><path d="M53 216 56 236H50Z"/><circle cx="74" cy="194" r="3"/><circle cx="34" cy="188" r="2"/><circle cx="78" cy="220" r="2"/><circle cx="82" cy="203" r="1.500"/></g>`
      + at(30, 28, front, 1.1)
      // no hat: a cap, a lamp mirror and the mask
      + shape('M61 86C58 52 72 40 96 40S134 52 131 86C120 76 72 76 61 86Z', mix(c, INK, 0.5)) + shape('M96 40C120 40 134 52 131 86 124 79 110 77 98 77 108 62 108 48 96 40Z', mix(c, INK, 0.18)) + shape('M60 74C80 66 112 66 132 74V84C112 75 80 75 60 84Z', INK)
      + dot(98, 62, 16, INK) + dot(98, 62, 13, K4) + shape('M89 71 107 52A13 13 0 0 1 98 75 13 13 0 0 1 89 71Z', K2) + shape('M88 60 100 49 104 51 87 67Z', '#fff') + dot(98, 62, 3, INK)
      + shape('M62 112 82 104 96 101 112 104 130 112 126 130 114 146 96 152 78 146 66 130Z', mix(c, '#ffffff', 0.2)) + shape('M62 112 82 104 96 101 98 126 96 152 78 146 66 130Z', mix(c, INK, 0.4)) + line('M72 120Q96 112 122 120M74 130Q96 124 120 130', 1.800, mix(c, INK, 0.55)) + line('M62 112 60 98M130 112 131 98', 1.800, mix(c, '#ffffff', 0.2))
      + shape('M136 62C140 70 141 74 137 77S130 73 136 62ZM50 92C54 100 55 104 51 107S44 103 50 92ZM144 88C147 94 148 97 145 99S139 96 144 88Z', '#BFEFEA')
      // the syringe
      + shape('M136 236 130 204 136 186 168 184 180 206 194 236Z', K4) + shape('M136 236 130 204 136 186 150 185 148 208 154 236Z', K3)
      + line('M154 38V10', 3.400, INK) + line('M154 38V8', 1.800, K5) + shape('M154 2C157 7 158 9 154 11S151 7 154 2Z', LAMP)
      + shape('M146 38H162V50H146Z', K3) + shape('M136 48H172V150H136Z', INK) + shape('M140 52H168V146H140Z', '#E7EDEA') + shape('M140 70H168V146H140Z', '#B4511B') + shape('M156 70H168V146H156Z', '#E58A2C') + shape('M140 70H168V75H140Z', '#F4B45C') + cut('M140 84H150M140 96H147M140 108H150M140 120H147M140 132H150', 1.800, INK) + shape('M162 54H165.500V142H162Z', '#fff', 'opacity=".55"') + dot(147, 101, 2, '#F4B45C') + dot(152, 90, 1.500, '#F4B45C')
      + fist(154, 164, 1.05) + shape('M130 183H178V190H130Z', INK) + shape('M151 190H158V214H151Z', K2) + shape('M138 213H171V220H138Z', INK);
  },
  /** Knows nothing, saw everything, and it was you. */
  citizen(c) {
    const man = head('2b9e');
    return `<rect width="200" height="230" fill="${mix(c, INK, 0.84)}"/>` + shape('M40 -10H230V240H110Z', mix(c, INK, 0.56))
      // the others
      + `<g fill="${mix(c, INK, 0.9)}"><path d="M-6 236V150C-4 134 8 130 14 126 6 116 10 100 22 100S38 116 31 126C40 130 48 136 50 150V236Z"/><path d="M150 236V146C152 128 162 126 168 121 160 111 164 95 176 95S192 111 185 121C194 125 204 130 206 146V236Z"/><path d="M12 128 2 70 10 40 14 70 22 126Z"/></g>` + at(8, 40, slipper(mix(c, INK, 0.72), mix(c, INK, 0.9)), 0.62, -14) + line('M186 118 192 30', 5, mix(c, INK, 0.9)) + shape('M182 30 200 32 204 4 184 2Z', mix(c, INK, 0.9))
      + at(36, 12, man[0], 1.12)
      + shape('M22 236C24 186 40 172 72 158L100 172 130 158C160 172 176 190 180 236Z', K3) + shape('M130 158C160 172 176 190 180 236H104L100 176Z', K4) + shape('M22 236C24 186 40 172 72 158L80 170C60 184 56 206 56 236Z', K2)
      + shape('M66 236C66 206 72 186 78 164L88 160Q100 186 116 160L126 164C132 186 140 206 142 236Z', '#fff') + shape('M66 236C66 206 72 186 78 164L88 160Q92 174 99 177L98 236Z', '#B9B2A6') + line('M78 206C84 210 90 208 94 212M112 200C118 206 124 204 132 208', 1.500, K3)
      + at(36, 12, man[1], 1.12)
      // the mouth takes over the face
      + shape('M84 106Q104 98 122 104 128 120 118 134 104 140 92 136 82 124 84 106Z', INK) + shape('M87 108Q104 101 119.500 106L119 112Q104 107 88 114Z', K5) + shape('M94 132Q104 120 116 128 112 136 102 136 96 135 94 132Z', BLOOD) + line('M80 100 76 108 79 118M126 98 130 106 128 116', 1.800, K2)
      // bread, ready to be used
      + shape('M28 236 34 196 30 172 60 168 66 196 62 236Z', K2) + shape('M46 236 50 196 48 170 60 168 66 196 62 236Z', K4)
      + at(42, 112, shape('M0 -46C12 -34 20 -14 20 0S12 34 0 46C-12 34 -20 14 -20 0S-12 -34 0 -46Z', INK) + shape('M0 -42C10 -31 17 -13 17 0S10 31 0 42C-10 31 -17 13 -17 0S-10 -31 0 -42Z', '#B8702A') + shape('M0 -42C10 -31 17 -13 17 0S10 31 0 42C6 16 6 -16 0 -42Z', '#E7A44C') + line('M-1 -28C3 -10 3 10 -1 28', 2.500, '#7A4417'), 1, -10) + fist(46, 160, 1.02, true)
      // the finger, straight at you
      + shape('M202 236 200 180 184 150 146 148 132 176 140 236Z', INK) + shape('M198 236 196 182 182 156 160 154 166 236Z', K3)
      + shape('M138 158C142 144 158 140 172 142 188 142 198 154 197 172 196 192 188 206 168 208 148 208 138 194 136 180Z', INK)
      + shape('M160 142C158 130 162 122 170 122S180 130 178 144L186 160 164 160Z', INK) + shape('M164 144C162 133 165 126 170 126S176 134 174.500 146L180 158 166 156Z', K4) // thumb
      + shape('M168 148C184 146 194 156 193 172 192 188 184 200 170 203L162 176Z', K4) + shape('M168 184Q180 178 190 184 188 196 176 202L166 200Z', K3) + line('M170 183Q180 177 190 183M172 166Q184 160 193 166', 2.200)
      + shape('M150 146 176 164 158 208 126 222C108 220 96 206 98 190S116 160 150 146Z', INK) + shape('M148 151 170 166 152 204 128 214C112 214 100 204 102 190S118 164 148 151Z', K3) + shape('M148 151 170 166 160 186 138 172 120 168C128 160 138 155 148 151Z', K4)
      + dot(124, 192, 24.500, INK) + dot(124, 192, 21, K5) + shape('M124 171A21 21 0 0 0 109 206.500C104 194 110 178 124 171Z', K3)
      + `<g fill="none" stroke="${K2}" stroke-width="1.700" stroke-linecap="round"><path d="M124 190V198M118 200V190A6 6 0 0 1 130 190V201M112.500 199V190A11.500 11.500 0 0 1 135.500 190V200M113 182A15 15 0 0 1 137 184M120 206 119.500 204M128 207 129 204"/></g>`
      + line('M92 176 80 170M94 212 83 220M112 224 107 236M104 160 98 149', 3.600, c);
  },
};

/** Small signs for lists and buttons, in one colour. */
const GLYPHS = {
  mafia: '<path d="M12 1.500C15 1.500 16.800 3.800 16.600 7.200 16.400 10 15.200 12 15.400 15 15.600 19 14.800 22.500 12 22.500S8.400 19 8.600 15C8.800 12 7.600 10 7.400 7.200 7.200 3.800 9 1.500 12 1.500ZM12 5.400C11.300 8 9.800 9.700 9.300 12.600L10.900 12.900C11.100 11.300 11.600 10.300 12 9.300 12.400 10.300 12.900 11.300 13.100 12.900L14.700 12.600C14.200 9.700 12.700 8 12 5.400Z"/>',
  boss: '<path fill-rule="evenodd" d="M12 1C16.500 1 20 2.200 20 4S16.500 7 12 7 4 5.800 4 4 7.500 1 12 1ZM12 2.700C8.700 2.700 6.200 3.300 6.200 4S8.700 5.300 12 5.300 17.800 4.700 17.800 4 15.300 2.700 12 2.700Z"/><path d="M2 14.500C4 13.600 5.600 13.200 7 13L7.800 9.200C8 8.400 9 8.200 9.800 8.500 11.200 9 12.800 9 14.200 8.500 15 8.200 16 8.400 16.200 9.200L17 13C18.400 13.200 20 13.600 22 14.500 19 16.200 15.600 16.800 12 16.800S5 16.200 2 14.500ZM7.500 18C10.400 18.600 13.600 18.600 16.500 18 16.200 21 14.500 23 12 23S7.800 21 7.500 18Z"/>',
  detective: '<path fill-rule="evenodd" d="M10 2A8 8 0 0 1 16.400 14.800L22 20.400 20.400 22 14.800 16.400A8 8 0 1 1 10 2ZM10 4.200A5.800 5.800 0 1 0 10 15.800 5.800 5.800 0 0 0 10 4.200Z"/><path d="M5.600 10Q10 5.400 14.400 10 10 14.600 5.600 10ZM10 8.200A1.800 1.800 0 1 0 10 11.800 1.800 1.800 0 0 0 10 8.200Z" fill-rule="evenodd"/>',
  doctor: '<path d="M15.600 2 17 .600 23.400 7 22 8.400 20.600 7 18.600 9 20 10.400 18.600 11.800 17.400 10.600 9.200 18.800 7 18.600 2.800 22.800 1.200 21.200 5.400 17 5.200 14.800 13.400 6.600 12.200 5.400 13.600 4 15 5.400 17 3.400ZM11.600 11.200 13.600 13.200 14.800 12 12.800 10ZM8.800 14 10.800 16 12 14.800 10 12.800Z" fill-rule="evenodd"/>',
  citizen: '<path d="M2 9.500 6.500 9 15.500 3V21L6.500 15 2 14.500ZM7 16.500 9.800 18.300 9.600 22.500H6.200ZM17.600 8.200 21.800 5.400 22.900 7 18.700 9.800ZM18.500 11H23V13H18.500ZM18.700 14.200 22.900 17 21.800 18.600 17.600 15.800Z"/>',
};
export const glyph = role => GLYPHS[role] ?? GLYPHS.citizen;

const memo = new Map();
export function scene(role, team = 'town') {
  const key = `${role}/${team}`;
  // the same picture may stand on a page many times, and its ids with it: they always point at an equal thing
  if (!memo.has(key)) memo.set(key, (SCENES[role] ?? SCENES.citizen)(TEAM[team]));
  return memo.get(key);
}
