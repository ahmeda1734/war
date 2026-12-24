// The characters as busts, and the back every hidden card shows.
import { CHAR } from '../characters/index.js';
import { face, nose } from './faces.js';
import { C, F, G, INK, L, P, R, svg } from './ink.js';

/** The upper body of a character in a 120-wide box. */
export const bust = (id, mood) => { const { look } = CHAR[id]; return svg(face(look, mood ?? look.mood) + nose(look, 0) + (look.prop ?? '')); };

/** The back: a shutter that keeps its secret, with a nose that does not. */
export const back = svg(
  `<rect width="100" height="140" fill="#7B61FF"/>`
  + R(7, 7, 86, 126, 9, 'none', 0, 'stroke="#FFF8EC" stroke-width="2.600"')
  + P('M24 112V58C24 38 36 28 50 28S76 38 76 58V112Z', '#2EC4B6', 3.4)
  + L('M50 28V112', 3) + [56, 66, 76, 86, 96].map(y => L(`M30 ${y}H44M56 ${y}H70`, 3, '#1C9C90')).join('')
  + R(19, 110, 62, 9, 3, '#FFD93D', 3.2)
  + P('M52 76C46 70 32 72 14 68C5 66 4 80 14 80C32 80 46 86 52 82Z', '#EFBC90', 3.2) + F('M15 69.500C7 69 7 78.500 15 78.500 18 75 18 72 15 69.500Z', '#EE8A70')
  + [[16, 18], [84, 18], [16, 126], [84, 126]].map(([x, y]) => F(`M${x} ${y - 5}L${x + 5} ${y}L${x} ${y + 5}L${x - 5} ${y}Z`, '#FFD93D')).join(''), '0 0 100 140');
