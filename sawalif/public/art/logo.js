// The name of the game, underlined by its own nose. The same fellow is the icon and the waking screen.
import { BLACK, HEAD, SKIN, chest, face, nose } from './faces.js';
import { F, G, INK, L, P, svg } from './ink.js';

/** Nobody plays him; he plays everybody. */
export const LIAR = {
  g: 'm', top: 6, skin: SKIN.wheat, head: HEAD.chin, voice: 1, nose: [9.5, 8.5], brow: [5, BLACK, 0], mouth: [90, 11], eye: { r: 10 },
  body: chest('#7B61FF', P('M46 97 60 112 74 97 66 93H54Z', '#fff', 3) + P('M60 106 47 99V114ZM60 106 73 99V114Z', '#FF6B6B', 3)),
  front: P('M24 56C16 26 36 8 62 9C92 8 106 30 95 57C93 47 90 41 84 38C66 41 48 36 40 29C38 38 28 44 24 56Z', BLACK) + L('M46 21C56 15 70 14 82 20M42 28C40 24 41 20 43 18', 3, '#6F6579'),
  lip: P('M60 81C54 75 44 78 35 75C38 85 50 87 60 84C70 87 82 85 85 75C76 78 66 75 60 81Z', BLACK, 2.4),
};

const sparrow = G(P('M-15 4C-17-7-6-13 3-10C7-17 17-15 17-7L23-4 16-1C16 8 6 12-3 11L-19 14Z', '#C98B52', 2.8) + F('M-10 3C-6-4 3-4 6 3 2 8-6 9-10 3Z', '#8F5A33') + F('M9.200-8a1.800 1.800 0 1 0 3.600 0a1.800 1.800 0 1 0-3.600 0Z', INK) + L('M-1 11V17M4 11V17', 2.4));

/** From the middle of his face to the left edge, one ring for every lie. */
function longNose(x0, y0, x1, y1) {
  const dark = SKIN.wheat[1], sag = 15, at = k => [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k + sag * Math.sin(k * Math.PI)], [mx, my] = at(0.5);
  let s = P(`M${x0 + 11} ${y0 - 7}Q${x0 + 5} ${y0 - 18} ${x0 - 8} ${y0 - 16}Q${mx} ${my + sag - 16} ${x1 + 4} ${y1 - 11}A15 15 0 1 0 ${x1 + 5} ${y1 + 16}Q${mx} ${my + sag + 18} ${x0 - 6} ${y0 + 15}Q${x0 + 14} ${y0 + 13} ${x0 + 11} ${y0 - 7}Z`, dark, 5);
  s += F(`M${x1 + 8} ${y1 - 9}A12.500 12.500 0 1 0 ${x1 + 8} ${y1 + 13}Q${x1 + 15} ${y1 + 2} ${x1 + 8} ${y1 - 9}Z`, '#EE8A70');
  for (let i = 1; i <= 6; i++) { const [x, y] = at(i / 7 + 0.02); s += L(`M${x} ${y - 10}Q${x - 6} ${y + 2} ${x} ${y + 13}`, 3.4, INK, 'opacity=".5"'); }
  return s;
}

/** The whole sign. `mood` may be 'sleep' while the server is getting up. */
export const lockup = (mood = 'smug') => svg(
  `<g transform="rotate(-2.500 200 80)"><rect x="8" y="8" width="380" height="172" rx="44" fill="#FF6B6B"/>
    <path d="M8 126V136A44 44 0 0 0 52 180H344A44 44 0 0 0 388 136V126A44 44 0 0 1 344 170H52A44 44 0 0 1 8 126Z" fill="#2D2A32" opacity=".17"/>
    <text x="196" y="77" text-anchor="middle" direction="rtl" font-family="Marhey" font-weight="700" font-size="74" fill="#FFF8EC">سوالف</text>
    <text x="190" y="148" text-anchor="middle" direction="rtl" font-family="Marhey" font-weight="700" font-size="74" fill="#FFD93D">الچذابين</text></g>
  <g transform="translate(270 146) scale(1.12)">${face(LIAR, mood)}</g>
  <g class="lk-nose">${longNose(337, 227, 48, 222)}${G(sparrow, 46, 188, 1.3)}</g>`, '0 0 400 278', 'class="lockup" role="img" aria-label="سوالف الچذابين"');

/** His head alone, for the icon and small places. */
export const head = (mood = 'smug', level = 3, flip = false) => svg(face(LIAR, mood) + nose(LIAR, level, flip), '0 0 120 120', 'style="overflow:visible"');
