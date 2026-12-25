// «كوميك»: ink line of living width, flat colour, one hard shadow plane, one highlight.
import { INK, uid, path, ring, ink, fill, dot, oval, at, form } from './src/ink.js';
import { COLORS, skull, ear, nose, WEAR, NEON, GLOW, PAPER, WHITE, CORAL, GOLD, RED } from './src/body.js';
import { HEADS, hoop } from './src/heads.js';
import { EYES, MOUTHS, sootEyes, spark } from './src/feat.js';

export const info = { id: 'comic', name: 'كوميك', title: 'Rubik', text: 'Vazirmatn', colors: { ink: INK, deep: '#143B3B', dark: '#275B57', mid: '#418F86', main: '#52ABA0', light: '#75CCC3', pale: '#97EBE4', neon: NEON, glow: GLOW, paper: PAPER, white: WHITE, coral: CORAL, red: RED, gold: GOLD, mafia: CORAL, town: '#1FA698', bg: 'linear-gradient(165deg,#A6FFF3 0%,#8CE8DF 30%,#75CCC3 62%,#418F86 100%)', shadow: '6px 7px 0 #418F86' } };
export const PARTS = [COLORS.length, EYES.length, MOUTHS.length, HEADS.length];

const CHIN = [[84, 166], [90, 176], [88, 170], [94, 169], [78, 174], [94, 158], [90, 164], [90, 169]];
const SHAVEN = { 0: 6, 1: 13, 5: 4, 8: 7, 9: 12, 10: 3 }; // under a headscarf there is never a beard or a moustache
const stuck = (x, y, rot) => at(oval(0, 0, 9, 3.4, INK) + form('-6,1! 6,1! 7,-24! -8,-24! z', '#F1FBF9', fill('1,4! 12,4! 12,-28! 1,-28! z', '#A9CFCB'), { w: 3.6 }) + form('-9,-23! 9,-23! 9,-29! -9,-29! z', GOLD, '', { w: 3.2 }) + form('-7,-29! 7,-29! 9,-48 6,-56 -6,-56 -9,-48 z', '#275B57', fill('1,-26! 14,-26! 14,-60! 1,-60! z', INK), { w: 3.6 }) + dot(-2, -37, 1.8, GLOW) + dot(-2, -47, 1.8, GLOW), x, y, 1, rot)
  + at(ink('-19,-40 -22,-49 -19,-58', 3.4) + ink('-27,-42 -31,-50 -28,-59', 2.8) + ink('19,-40 22,-49 19,-58', 3.4), x, y, 1, rot);
const hole = ([x, y]) => at(form('-7,-1 -3,-7 4,-6 7,0 4,6 -3,7 z', INK, '', { w: 1.4, line: GOLD }) + ink('0,-7 6,-17 -4,-27 5,-39 0,-50', 6.4, 0.25, 0.6, WHITE) + ink('3,-9 9,-18 0,-28 8,-38', 1.8, 0.3, 0.6, '#75CCC3'), x, y);
const SOLE = '0,-27 11,-22 13,-8 8,4 10,16 5,26 -5,26 -10,16 -8,4 -13,-8 -11,-22 z';
const print = at(`<g opacity=".88">${fill(SOLE, RED)}</g>` + ink('0,-15 -7,-4 -10,2', 4, 0.2, 0.2, '#FFD0AC', 0.7) + ink('0,-15 7,-4 10,2', 4, 0.2, 0.2, '#FFD0AC', 0.7) + [10, 16, 22].map(y => ink(`-6,${y} 0,${y - 1} 6,${y}`, 2, 0.2, 0.2, '#FFD0AC')).join(''), 117, 124, 0.92, 24);
const star = (x, y, r, c = GOLD) => { let p = ''; for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - 1.2, q = i % 2 ? r * 0.46 : r; p += `${(x + Math.cos(a) * q).toFixed(1)},${(y + Math.sin(a) * q).toFixed(1)}! `; } return form(`${p}z`, c, '', { w: 3 }); };
const splat = () => at(form('-4,-30 4,-22 18,-28 16,-16 30,-12 21,-2 30,10 17,11 16,34 9,36 7,17 -4,20 -8,30 -14,28 -13,14 -28,14 -21,2 -31,-8 -17,-11 -16,-25 -7,-19 z', '#F2432F', fill('4,40! 40,40! 40,-34! 16,-34! 20,-8 14,10 z', '#C5242B') + fill('-16,-12 -4,-17 2,-13 -8,-8 -13,-3 z', '#FF9A86'), { w: 4 }) + [[-6, 3], [5, -6], [9, 6], [-13, 5]].map(([x, y]) => oval(x, y, 2.6, 1.6, '#FFDB86', 30)).join(''), 114, 58, 1.15, -8);
const SOOT = '50,62! 58,70 66,58! 74,68 86,56! 96,66 110,52! 118,66 132,60! 133,76 142,86! 132,96 138,110! 124,114 122,128! 110,124 102,138! 92,130 82,142! 74,130 62,136! 60,124 46,120! z';
const spikes = o => form('60,50! 34,44! 52,34! 30,14! 58,20! 50,-8! 76,8! 82,-20! 98,4! 116,-22! 122,6! 146,-12! 144,14! 172,4! 160,28! 186,34! 164,48! 184,66! 160,70! z', o.k, fill('130,-30! 130,20 150,80! 200,80! 200,-30! z', '#0B222455') + fill('60,30! 72,12! 78,24! 88,6! 94,26! 74,40! z', o.c), { w: 4.6 });

/** code: four base-36 digits, colour eyes mouth head. */
export function face(code, { mood = 'calm', marks = [] } = {}) {
  const dg = [...String(code).padEnd(4, '0')].map((x, i) => (parseInt(x, 36) || 0) % PARTS[i]), [c, e, m0, h] = dg, H = HEADS[h], o = COLORS[c];
  const m = H.noBeard && m0 in SHAVEN ? SHAVEN[m0] : m0, M = MOUTHS[m], has = k => marks.includes(k), soot = has('soot'), md = soot && mood === 'calm' ? 'ouch' : mood;
  const jaw = H.noEar ? H.jaw : (H.jaw + c * 3) % 8, sk = soot ? { ...o, s: '#4A6063', t: '#2C4043' } : o, sc = H.sc || 0.95;
  const on = H.under(o) + (M.on?.(o, jaw) || '') + (soot ? fill(SOOT, '#3B5154') + fill('120,50! 146,84! 126,112! 112,130! 122,128! 126,114! 140,110! 134,96! 144,86! 134,76! 134,58! z', '#2C4043') : '');
  const head = (soot && !H.noEar ? spikes(o) : '') + (H.back?.(o) || '') + skull(jaw, o, on) + (H.noEar ? '' : ear(o) + (H.hoop ? hoop(GOLD) : ''))
    + (soot ? sootEyes(sk) : EYES[e](o, md)) + (has('slipper') ? print : '') + M.draw(o, md, CHIN[jaw]) + nose((e + m0 * 3 + h) % 8, sk) + (M.over?.(o, md) || '') + H.front(o)
    + (has('splat') ? splat() : '') + (has('slipper') ? star(142, 100, 9) + star(134, 84, 5.5, WHITE) : '')
    + (has('shot') && H.hat ? H.holes.map(hole).join('') : '') + (has('knife') && H.hat ? stuck(H.knife[0] + 18, H.knife[1] + 14, 60) : '');
  const cut = uid('v'), low = (has('shot') && !H.hat ? hole([34, 180]) + hole([54, 176]) : '') + (has('knife') && !H.hat ? stuck(160, 176, 32) : '');
  return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" style="overflow:visible" role="img"><clipPath id="${cut}"><path d="M-60-90H260V199.600H-60Z"/></clipPath><g clip-path="url(#${cut})">${WEAR[H.wear](o)}<g transform="translate(${4 + 100 * (0.95 - sc)} ${12 + (H.dy || 0)}) scale(${sc})">${head}</g>${low}</g></svg>`;
}

const steel = '#DDEEEC', steelD = '#8FB3B1';
const ITEMS = {
  slipper: () => at(form('0,-44 15,-38 20,-20 14,-2 15,20 11,38 0,44 -11,38 -15,20 -14,-2 -20,-20 -15,-38 z', GOLD, fill('4,-50! 30,-50! 30,50! 2,50! 8,20 6,-4 12,-24 z', '#D97F1A') + fill('-14,-26 -9,-36 -4,-38 -8,-28 -11,-18 z', '#FFE9B8'), { w: 5, rim: GLOW, dx: -2.5 }) + form('0,-26 7,-20 17,-4 21,8! 12,10! 6,-4 0,-13 -6,-4 -12,10! -21,8! -17,-4 -7,-20 z', CORAL, fill('2,-30! 30,-20! 30,14! 10,12! 6,-4 0,-13 z', '#C52C3C'), { w: 4 }) + dot(0, -23, 3.4, INK), 50, 50, 0.98, 34),
  knife: () => at(form('-10,8! -10,-22 -6,-40 6,-52! 11,-36 12,-14 12,8! z', '#F1FBF9', fill('2,12! 2,-22 6,-54! 24,-54! 24,12! z', '#A9CFCB') + fill('-7,-16! -4,-34! -1,-34! -4,-16! z', WHITE), { w: 4.8 }) + form('-13,7! 14,7! 14,14! -13,14! z', GOLD, '', { w: 4 }) + form('-9,14! 11,14! 12,30 10,46 1,50 -8,46 -10,30 z', '#1FA698', fill('3,10! 24,10! 24,56! 1,56! z', '#136F6C'), { w: 4.8 }) + dot(0, 24, 2.6, INK) + dot(0, 36, 2.6, INK), 50, 50, 0.94, 38),
  gun: () => at(form('58,44! 84,40! 90,54 95,74 94,88! 74,91! 70,74 64,62 z', '#A95F4C', fill('80,38! 100,38! 100,94! 84,94! 88,70 z', '#6E3530') + fill('70,52 76,50 80,66 76,70 z', '#E0A272'), { w: 4.8 }) + form('44,54! 66,56! 66,70 56,76 46,70 z', INK, '', { w: 0 }) + form('48,56! 62,58! 61,67 55,70 49,66 z', GLOW, '', { w: 0 }) + ink('56,55 53,61 56,67', 4, 0.1, 0.4) + form('6,24! 56,22! 82,22 92,32! 86,46! 60,54! 42,52! 40,42! 6,40! z', steel, fill('4,34! 60,33 96,34! 96,60! 4,60! z', steelD), { w: 5 }) + form('8,17! 15,17! 17,24! 8,24! z', steelD, '', { w: 3.4 }) + form('42,26 54,23 66,26 68,38 64,49 52,51 42,47 40,36 z', '#418F86', fill('42,40 56,39 70,40! 70,56! 40,56! z', '#275B57') + fill('44,30! 64,29! 64,33! 44,34! z', GLOW), { w: 4 }) + form('80,20! 90,10! 96,15! 90,28! z', steelD, '', { w: 4 }), 0, 4, 1, -7, 50, 50),
  grenade: () => form('50,30 70,34 84,50 83,72 68,88 50,92 32,88 17,72 16,50 30,34 z', '#E8323C', fill('62,24 74,46 72,72 54,96 100,96 100,24 z', '#A81C36') + fill('24,48 32,40 40,38 34,48 28,58 z', '#FF9A86') + ink('16,54 50,60 86,54', 3.4, 0.1, 0.1) + ink('20,74 50,80 82,74', 3.4, 0.1, 0.1) + ink('36,32 30,60 38,92', 3.4, 0.1, 0.1) + ink('64,32 70,60 62,92', 3.4, 0.1, 0.1), { w: 5, rim: GLOW, dx: -2.5 }) + form('36,34! 32,20! 41,25! 45,15! 50,23! 56,15! 60,25! 68,20! 64,34! 50,38 z', GOLD, fill('52,10! 72,10! 72,40! 54,40! z', '#D97F1A'), { w: 4.4 }) + form('48,14! 62,8! 84,16 94,34 95,54! 88,54! 84,38 76,24 62,18! 50,22! z', steel, fill('70,8 90,24 100,56! 84,56! 82,36 70,20 z', steelD), { w: 4 }) + `<circle cx="26" cy="15" r="9.500" fill="none" stroke="${INK}" stroke-width="8.500"/><circle cx="26" cy="15" r="9.500" fill="none" stroke="${NEON}" stroke-width="3.600"/>` + ink('34,18 42,20 49,19', 5, 0, 0, INK, 1),
  tomato: () => form('50,24 76,28 90,50 82,76 50,88 18,76 10,50 24,28 z', '#F2432F', fill('66,14 80,44 70,74 44,96 100,96 100,14 z', '#C5242B') + fill('20,46 28,36 38,34 32,44 24,54 z', '#FF9A86'), { w: 5, rim: GLOW, dx: -2.5 }) + form('50,30! 34,38! 36,27! 20,24! 38,19! 44,8! 52,18! 68,12! 64,23! 80,30! 62,30! 58,40! z', '#6F9122', '', { w: 4 }),
  rose: () => ink('52,48 48,70 54,96', 8, 0, 0, INK, 1) + ink('52,48 48,70 54,96', 3.6, 0, 0, '#6F9122', 1) + form('52,78! 66,64 86,66! 76,80 z', '#A9C93A', '', { w: 4 }) + form('50,6 70,10 80,26 74,46 50,56 28,46 20,26 32,10 z', CORAL, fill('62,0 70,24 58,44 40,60 90,60 90,0 z', '#C52C3C'), { w: 5 }) + ink('34,22 48,14 64,20 62,34 48,38 42,28 52,24', 4, 0.2, 0.4) + ink('24,32 40,48 66,46 76,30', 3.6, 0.2, 0.3),
};
export const item = kind => `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" style="overflow:visible" role="img">${(ITEMS[kind] || ITEMS.slipper)()}</svg>`;

/** The wordmark: needs the font Rubik 900 on the page. */
export function logo() {
  const t = (s, x, y, size, c, sh) => ['stroke-width="20" transform="translate(6 8)" stroke="' + sh + '" fill="' + sh + '"', `stroke-width="15" stroke="${INK}" fill="${INK}"`, `fill="${c}"`].map(a => `<text x="${x}" y="${y}" font-size="${size}" ${a}>${s}</text>`).join('');
  return `<svg viewBox="0 0 340 244" xmlns="http://www.w3.org/2000/svg" style="overflow:visible" role="img" aria-label="مافيا المحلة"><g font-family="Rubik" font-weight="900" text-anchor="middle" direction="rtl" stroke-linejoin="round" transform="rotate(-3 170 118)">${t('مافيا', 176, 132, 112, WHITE, '#418F86')}${t('المحلة', 160, 220, 74, CORAL, '#418F86')}</g>${at(HEADS[0].front(COLORS[1]), 6, 14, 0.52, -10)}</svg>`;
}

// The big picture on the card: a low, close portrait in front of one large light.
const ROLES = { citizen: ['2461', 0, 'slipper'], mafia: ['1226', 1, 'gun'], boss: ['7000', 1, 'rose'], doctor: ['564a', 0, ''], detective: ['3660', 0, ''] };
export function role(id) {
  const [code, bad, thing] = ROLES[id] || ROLES.citizen, g = uid('r'), c = uid('q'), [a, b, d] = bad ? ['#FF9A86', '#FF5A47', '#C52C3C'] : ['#A6FFF3', '#75CCC3', '#418F86'];
  return `<svg viewBox="0 0 300 340" xmlns="http://www.w3.org/2000/svg" role="img"><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${d}"/></linearGradient><clipPath id="${c}"><path d="M0 0H300V340H0Z"/></clipPath><g clip-path="url(#${c})"><path d="M0 0H300V340H0Z" fill="url(#${g})"/><circle cx="128" cy="150" r="118" fill="${bad ? '#FFDB86' : '#F1FBF9'}" opacity=".55"/>${face(code, { mood: id === 'boss' ? 'calm' : id === 'mafia' ? 'smug' : 'calm' }).replace('<svg ', '<svg x="-8" y="24" width="318" height="318" ')}${thing ? item(thing).replace('<svg ', '<svg x="196" y="222" width="104" height="104" ') : ''}</g></svg>`;
}
