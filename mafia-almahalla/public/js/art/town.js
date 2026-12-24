// The quarter: an old alley at night, somebody at the end of it with a hat and a slipper, and his shadow.
// Everything is flat shapes in a few tones; depth comes from fog between the layers.
import { INK, K5, LAMP, at, dot, line, mix, oval, shape, uid, warp } from './kit.js';

const SKY = '#141624', FAR = '#1C1E2E', MID = '#12131D', NEAR = '#08080D';

/** Somebody with a hat, a long coat and a slipper in the hand; 40 by 120, standing on y = 0. */
const MAN = [
  'M-9 -96C-9 -108 -7 -114 -3 -114 -1 -114 0 -112.500 1 -112.500 3 -112.500 4 -114 6 -113.500 10 -112 11 -104 10 -98 15 -97 19 -95 20 -93 12 -89 -12 -89 -20 -93 -18 -95 -14 -96.500 -9 -96Z',
  'M-8 -93H9L8 -82 4 -76H-3L-7 -82Z',
  'M-3 -78H4L17 -72C21 -66 22 -52 23 -42L18 -40 14 -58 16 -6 8 -6 8 0H2L0 -22 -3 0H-9V-6H-17L-14 -58 -18 -40 -23 -42C-22 -54 -21 -66 -16 -72Z',
  'M-24 -44 -18 -42C-15 -34 -17 -28 -20 -20 -22 -14 -27 -13 -29 -17 -31 -22 -29 -26 -28 -32 -28 -36 -26 -40 -24 -44Z',
];
export const stranger = c => MAN.map(d => shape(d, c)).join('');
/** His shadow on the ground, coming towards us: longer and wider the further it gets. */
const shadow = (x0, y0, long, wide, c) => MAN.map(d => shape(warp(d, (x, y) => { const t = -y / 114; return [x0 + x * (1 + wide * t), y0 + long * t ** 1.250]; }), c)).join('');

/** One bay window of an old Baghdad house, hanging over the alley. `side` 1: on the left wall. */
const bay = (x, y, w, h, lit, dark) => {
  const pane = (a, i) => shape(`M${x + a} ${y + 8}h${w / 4 - 3}v${h - 22}h${-(w / 4 - 3)}Z`, lit && i % 3 !== 1 ? mix(LAMP, INK, 0.25 + 0.2 * (i % 2)) : mix(dark, INK, 0.4));
  return shape(`M${x - 4} ${y - 5}H${x + w + 4}L${x + w} ${y}V${y + h}L${x + w - 8} ${y + h + 9}H${x + 8}L${x} ${y + h}V${y}Z`, dark)
    + [0, 1, 2, 3].map(i => pane(2 + i * (w / 4), i)).join('')
    + `<g stroke="${dark}" stroke-width="1.600">${[0, 1, 2, 3].map(i => `<path d="M${x + 2 + i * (w / 4)} ${y + 8}l${w / 4 - 3} ${h - 22}M${x + 2 + i * (w / 4) + w / 4 - 3} ${y + 8}l${-(w / 4 - 3)} ${h - 22}"/>`).join('')}</g>`
    + shape(`M${x} ${y + h - 12}h${w}v3h${-w}Z`, mix(dark, '#ffffff', 0.08));
};
const vest = (x, y, s = 1) => at(x, y, shape('M-9 0H-4C-3 5 3 5 4 0H9L8 9 11 28H-11L-8 9Z', '#2A2C3E'), s);
const sock = (x, y, s = 1) => at(x, y, shape('M-3 0H3V12L9 17C10 21 6 22 3 21L-3 15Z', '#2A2C3E'), s);
const tank = (x, y, c) => shape(`M${x} ${y}h26v20h-26ZM${x + 3} ${y + 20}h3v8h-3ZM${x + 20} ${y + 20}h3v8h-3Z`, c);
const dish = (x, y, c) => at(x, y, `<path d="M-12 -8A15 15 0 0 0 9 12Z" fill="${c}"/><path d="M-2 2 9 -9M0 8V20M-6 20H6" stroke="${c}" stroke-width="2.500"/>`);

/** viewBox "0 0 400 800". Classes let the page move the fog, the lamp and the wires. */
export const alley = () => `
<defs>
  <linearGradient id="al-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0D0E17"/><stop offset=".55" stop-color="${SKY}"/><stop offset="1" stop-color="#3A2A2C"/></linearGradient>
  <radialGradient id="al-glow"><stop offset="0" stop-color="${LAMP}" stop-opacity=".95"/><stop offset=".25" stop-color="#E58A2C" stop-opacity=".6"/><stop offset=".6" stop-color="#A8432A" stop-opacity=".25"/><stop offset="1" stop-color="#A8432A" stop-opacity="0"/></radialGradient>
  <linearGradient id="al-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F0A03A"/><stop offset=".3" stop-color="#8C4425"/><stop offset="1" stop-color="#1A1014"/></linearGradient>
  <radialGradient id="al-fog"><stop offset="0" stop-color="#D79A66" stop-opacity=".38"/><stop offset=".6" stop-color="#C98A5A" stop-opacity=".14"/><stop offset="1" stop-color="#C98A5A" stop-opacity="0"/></radialGradient>
</defs>
<rect width="400" height="800" fill="url(#al-sky)"/>
${dot(292, 96, 30, '#D9CDB4')}${dot(304, 89, 27, '#10111B')}
<g fill="${FAR}"><path d="M120 420V300H150V270H176V292H196V250C196 236 206 226 214 222 222 226 232 236 232 250V286H252V262H290V420Z"/><path d="M213 222V208H215V222Z"/></g>
<g class="lamp"><circle cx="206" cy="418" r="190" fill="url(#al-glow)"/></g>
${shape('M144 470V392C144 352 170 328 206 328S268 352 268 392V470Z', '#F4B45C')}${shape('M152 470V394C152 360 174 337 206 337S260 360 260 394V470Z', '#FFDFA0')}
${shape('M144 468H268L420 800H-20Z', 'url(#al-floor)')}
${shape('M-20 -20H60L96 120 144 300V470L-20 800Z', MID)}${shape('M420 -20H352L318 130 268 306V470L420 800Z', '#171824')}
<g opacity=".9">${line('M-20 520 144 420M-20 640 144 452M420 520 268 420M420 640 268 452', 1.600, '#22243A')}</g>
${shape('M96 120 144 300 144 470 128 498 96 300Z', '#2A1D22')}${shape('M318 130 268 306V470L286 498 312 310Z', '#3A2424')}
${bay(8, 214, 92, 84, true, '#0D0E16')}${bay(-26, 372, 84, 92, false, '#0B0C13')}${bay(312, 236, 96, 86, true, '#11121C')}${bay(346, 398, 76, 90, false, '#0E0F17')}
${tank(14, 40, '#0A0B11')}${dish(76, 74, '#0A0B11')}${tank(360, 26, '#0F1019')}
<g class="wires"><g fill="none" stroke="#07070B" stroke-width="2.200"><path d="M60 40C140 96 260 92 352 30"/><path d="M70 74C160 150 250 140 340 70"/><path d="M58 28C170 60 270 60 356 16" stroke-width="1.300"/><path d="M84 170C160 206 260 206 326 172" stroke="#1A1B28"/></g>
${vest(150, 194)}${sock(182, 199, 0.9)}${sock(196, 200, 0.9)}${vest(232, 199, 0.92)}${sock(264, 194, 0.85)}</g>
<g class="cat">${shape('M108 208C104 190 112 180 120 180L118 170 125 175H131L138 170 137 181C146 184 150 196 148 208 156 206 160 198 158 190L162 189C166 202 158 213 146 213H100Z', '#050508')}${oval(124, 183, 2.300, 1.600, LAMP)}${oval(133, 183, 2.300, 1.600, LAMP)}</g>
<g class="far-man">${shadow(198, 473, 196, 1.500, '#0B080B')}${at(198, 474, stranger('#07070B') + line('M-24 -36 -27.500 -27M-24 -36 -20.500 -28', 1.500, '#FFDFA0'), 1.02)}</g>
<g class="fog a"><ellipse cx="150" cy="486" rx="250" ry="34" fill="url(#al-fog)"/></g><g class="fog b"><ellipse cx="270" cy="590" rx="330" ry="54" fill="url(#al-fog)" opacity=".7"/></g>
${shape('M-20 -20H18L30 200 10 420 20 640-20 800Z', NEAR)}${shape('M420 -20H388L378 180 394 400 380 620 420 800Z', NEAR)}
<g opacity=".5">${line('M20 700H120M150 742H260M286 690H372M60 772H150M250 780H340', 1.500, K5, 'opacity=".12"')}</g>`;

/** The cat with the hat: the sign of the game and the back of every card. viewBox "0 0 100 100". */
export const cat = (c = '#D42B33', body = '#050508') => shape('M14 100C14 78 20 66 30 60L24 40 40 50H60L76 40 70 60C80 66 86 78 86 100Z', body)
  + shape('M4 47C18 38 34 36 50 36S82 38 96 47C84 54 68 55 50 55S16 54 4 47Z', '#232129') + shape('M50 36C66 36 82 38 96 47 84 54 68 55 50 55 58 50 58 42 50 36Z', '#47424A')
  + shape('M26 40C24 22 28 10 38 8 44 7 47 11 50.500 11S59 6 66 8C74 11 76 24 74 40 60 43 40 43 26 40Z', '#232129') + shape('M50.500 11C55 11 59 6 66 8 74 11 76 24 74 40 67 42 61 42.500 56 42.600 63 32 61 18 50.500 11Z', '#47424A')
  + shape('M25.500 32C40 36 60 36 74.600 32L74.200 40.500C60 43.500 40 43.500 25.800 40.500Z', c) + shape('M25.500 32C33 34 40 35 47 35L46 42.600C38 42.500 31 41.500 25.800 40.500Z', mix(c, INK, 0.5))
  + shape('M31 66Q40 57 48 67 39 73 31 66ZM69 66Q60 57 52 67 61 73 69 66Z', LAMP) + shape('M39 61H41.500V70.500H39ZM58.500 61H61V70.500H58.500Z', INK)
  + line('M44 78 50 81 56 78M50 81V84M30 77 12 72M30 80 11 81M70 77 88 72M70 80 89 81', 1.500, '#81776D');

/** A little tent with a number, as the police put beside things. */
const tent = (x, y, n) => at(x, y, shape('M-9 0 -5 -17H6L11 0Z', K5) + shape('M6 -17 11 0H15L9 -16Z', '#81776D') + `<text x="1" y="-3" text-anchor="middle" font-family="Lalezar" font-size="14" fill="${INK}">${n}</text>`);
/** The morning after a night without a victim: the chalk is there, the body is not, and somebody has taken the place. viewBox "0 0 240 128". */
export function nobody() {
  const a = uid(), b = uid();
  // the chalk is what is left between a thick body and the same one a little thinner
  const body = (thin, c) => `<g fill="none" stroke="${c}" stroke-linecap="round" stroke-linejoin="round">${[['M80 60 130 68', 34], ['M84 52 97 29 124 22', 17], ['M86 72 80 95 104 108', 17], ['M130 60 168 44 207 53', 20], ['M131 76 166 88 188 112', 20], ['M206 50 211 41M187 110 199 108', 15]].map(([d, w]) => `<path d="${d}" stroke-width="${w - thin}"/>`).join('')}</g><circle cx="49" cy="53" r="${15.5 - thin / 2}" fill="${c}"/><path d="M58 55H72" stroke="${c}" stroke-width="${13 - thin}"/>`;
  return `<defs><radialGradient id="${a}" cx=".52" cy=".45" r=".62"><stop offset="0" stop-color="#A3988A"/><stop offset=".55" stop-color="#6A6157"/><stop offset="1" stop-color="#1D1A18"/></radialGradient>
<mask id="${b}">${body(0, '#fff')}${body(5.500, '#000')}</mask></defs>
<rect width="240" height="128" fill="url(#${a})"/><g opacity=".4">${line('M0 20 240 6M0 52 240 40M0 86 240 78M0 120 240 118M38 18 30 51M112 14 110 46M190 9 196 42M74 49 66 84M158 44 162 80M30 85 18 120M120 82 120 119M214 79 226 118', 1.400, '#1D1A18')}</g>
<rect width="240" height="128" fill="${K5}" mask="url(#${b})"/>
${oval(108, 85, 21, 4.500, '#1D1A18', 'opacity=".6"')}${at(105, 85, shape('M-10 -38 -11.500 -53 -4 -45.500H4L11.500 -53 10 -38C10 -32 7 -29 4.500 -27.500 13 -21 16.500 -10 15.500 0H-15.500C-16.500 -10 -13 -21 -4.500 -27.500 -7 -29 -10 -32 -10 -38Z', '#050508') + line('M12 -2C24 0 31 -7 27 -19', 4.500, '#050508') + shape('M-8.500 -39.500Q-4 -42 -0.800 -37 -5.500 -34.500 -8.500 -39.500ZM8.500 -39.500Q4 -42 0.800 -37 5.500 -34.500 8.500 -39.500Z', K5), 1.08)}
${tent(28, 104, '١')}${tent(222, 34, '٢')}`;
}
