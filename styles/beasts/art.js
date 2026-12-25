import { Pen, P, L, O, G } from './kit.js';
import { BEASTS } from './beasts.js';
export const info = { id: 'beasts', name: 'وحوش', title: 'Rubik', text: 'Alexandria', colors: { bg: '#F1FBF9', ink: '#0B2224', deep: '#143B3B', main: '#52ABA0', light: '#97EBE4', neon: '#5CF5DF', hot: '#F0573F', gold: '#F2B33D', panel: '#DDF3EF', paper: '#FFFFFF' } };
export const PARTS = [10, 10, 10, 16];
const INK = '#0B2224';
const SUITS = [['#7FE6DB', '#35A79A', '#14534F', '#F2B33D'], ['#FF8F78', '#DE4634', '#7A1A20', '#FFD98A'], ['#FFD878', '#E89A22', '#8A4B0E', '#143B3B'], ['#7E9BFF', '#3B53C4', '#1A2360', '#FF7A62'], ['#4E7B7C', '#1D4244', '#0A1E20', '#F0573F'], ['#FFFFFF', '#D8ECE7', '#83ACA6', '#DE4634'], ['#C79BFF', '#7B45C2', '#371A66', '#FFD06A'], ['#A9E27A', '#4E9A45', '#1C4A2C', '#FFF1C9'], ['#FFA9C4', '#D9527F', '#761F45', '#7FE6DB'], ['#E0AF7C', '#94592F', '#452313', '#7FE6DB']];
const num = (c, i, n) => ((parseInt(String(c)[i], 36) || 0) % n + n) % n;
function suit(g, S, b) {
  const [a, m, d, t] = S, w = b.w, x = 98;
  return P('M-6 204C-4 172 18 160 56 148L142 148C182 160 204 172 206 204Z', g.lin(20, 146, 190, 204, a, m, d)) +
    P(`M${x - w * .8} 146L${x + 4} 204L${x + w * .9} 146Z`, g.lin(70, 146, 130, 200, '#FFFFFF', '#D5E8E4')) +
    P(`M${x - 6} 164L${x + 10} 164L${x + 7} 173L${x + 15} 204L${x - 8} 204L${x - 1} 173Z`, t) + P(`M${x + 10} 164L${x + 7} 173L${x + 15} 204L${x + 5} 204L${x + 4} 164Z`, INK, 'opacity=".22"') +
    P(`M${x - w * .8 - 4} 145L${x - w - 16} 164L${x - w - 4} 170L${x - w - 10} 177L${x + 4} 206L${x - 4} 190Z`, g.lin(40, 150, 100, 200, a, m)) +
    P(`M${x + w * .9 + 4} 145L${x + w + 20} 164L${x + w + 8} 170L${x + w + 14} 177L${x + 4} 206L${x + 12} 190Z`, g.lin(110, 150, 170, 200, m, d)) + P('M158 178L166 170L170 176L177 171L178 182L159 185Z', t);
}
const collar = (b, x = 98) => P(`M${x - b.w * .8} 144L${x + 2} 164L${x - 18} 176L${x - b.w * .8 - 8} 154Z`, '#FFFFFF') + P(`M${x + b.w * .9} 144L${x + 2} 164L${x + 24} 176L${x + b.w * .9 + 8} 154Z`, '#CFE4DF');
function eye1(g, b, [x, y, s, t], k, mood, far) {
  const R = 11, ln = b.line, lid = g.lin(-R, -R, R, R, ...b.lid);
  let o = '';
  if (mood === 'dead') return G(x, y, 0, s, O(0, 0, 11, 11, b.ball[0]) + L('M-6 -6L6 6M6 -6L-6 6', ln, 4.4));
  if (mood === 'ouch') return G(x, y, 0, s, O(0, 0, 12, 10, b.lid[0]) + L(far ? 'M-7 -7L6 0L-7 7' : 'M7 -7L-6 0L7 7', ln, 4.6));
  if (k === 9 && far) return G(x, y, t, s, O(0, 0, 12, 10, b.lid[0]) + L('M-10 1Q0 8 10 1', ln, 4.4));
  const wide = k === 4 ? 1.28 : 1, px = k === 6 ? 5 : k === 4 ? 0 : -3.4, py = k === 4 ? 0 : 1, pr = k === 4 ? 3.2 : 5;
  const c = g.clip(`M${-R} 0A${R} ${R} 0 1 0 ${R} 0A${R} ${R} 0 1 0 ${-R} 0Z`);
  const pup = b.pupil === 'slit' ? O(px, py, pr * .55, pr * 1.5, INK) : b.pupil === 'bar' ? `<rect x="${px - pr * 1.4}" y="${py - pr * .55}" width="${pr * 2.8}" height="${pr * 1.1}" rx="2" fill="${INK}"/>` : O(px, py, pr * (b.pupil === 'big' ? 1.3 : 1.05), pr * (b.pupil === 'big' ? 1.3 : 1.05), INK);
  o += O(0, 0, R + 1.6, R + 1.6, ln) + `<g clip-path="${c}">` + O(0, 0, R, R, g.rad(-3, -4, 16, ...b.ball)) + pup + O(px - 1.8, py - 2.6, 1.7, 1.7, '#fff');
  const h = mood === 'smug' ? 1 : k === 4 ? -99 : k === 7 ? -1 : k === 3 ? (far ? 0 : -8) : k === 0 ? 0 : -4;
  if (h > -50) { const tilt = k === 7 ? (far ? 16 : -16) : 0; o += `<g transform="rotate(${tilt})"><rect x="-16" y="-20" width="32" height="${20 + h}" fill="${lid}"/><rect x="-16" y="${h - 1.4}" width="32" height="3" fill="${ln}"/></g>`; }
  o += '</g>';
  if (k === 3 && !far) o += L('M-12 -19Q2 -30 14 -18', b.brow, 5.4);
  if (k === 7) o += L(far ? 'M-12 -16L11 -9' : 'M-11 -9L12 -16', b.brow, 5.4);
  return G(x, y, t, s * wide, o);
}
function eyes(g, b, k, mood) {
  const F = b.F, N = b.N, hide = mood === 'ouch' || mood === 'dead';
  let o = eye1(g, b, F, k, mood, 1) + eye1(g, b, N, k, mood, 0);
  const lens = ([x, y, s], f, more = '') => G(x, y, 0, s, `<path d="M-17 -10H17C19 6 11 14 0 14S-19 6 -17 -10Z" fill="${f}" ${more}/>`);
  const arm = L(`M${N[0] + 14 * N[2]} ${N[1] - 5}L${b.arm[0]} ${b.arm[1]}`, INK, 4), bridge = L(`M${F[0] + 13 * F[2]} ${F[1] - 6}L${N[0] - 15 * N[2]} ${N[1] - 6}`, INK, 4.6);
  if (k === 1) { const f = g.lin(50, 60, 130, 100, '#24595A', '#0B2224'), rim = b.light ? 'stroke="#75CCC3" stroke-width="2"' : ''; o = (hide ? o : '') + G(0, hide ? 12 : 0, 0, 1, arm + bridge + lens(F, f, rim) + lens(N, f, rim) + L(`M${F[0] - 8} ${F[1] - 5}l-4 9M${N[0] - 8} ${N[1] - 5}l-5 11`, '#97EBE4', 3)); }
  if (k === 2) o = eye1(g, b, N, 0, mood, 0) + L(`M${F[0] - 12} ${F[1] - 10}L${b.arm[0] - 11} ${b.arm[1] - 19}`, INK, 3.6) + lens(F, INK);
  if (k === 5) o += O(N[0], N[1], 17 * N[2], 17 * N[2], '#E8FFFB', 'fill-opacity=".22" stroke="#F2B33D" stroke-width="4"') + L(`M${N[0] + 14 * N[2]} ${N[1] + 9}Q${N[0] + 34} ${N[1] + 40} ${N[0] + 22} 156`, '#F2B33D', 2.4);
  if (k === 8) o += arm + bridge + [F, N].map(e => O(e[0], e[1], 16 * e[2], 16 * e[2], '#E8FFFB', `fill-opacity=".2" stroke="${INK}" stroke-width="4"`)).join('');
  return o;
}
function mouth(g, b, k, mood) {
  const [x0, y0, cx, cy, x1, y1] = b.m, c = b.light && !b.bird ? '#061012' : b.line, md = [(x0 + 2 * cx + x1) / 4, (y0 + 2 * cy + y1) / 4];
  const up = mood === 'smug' || k === 9 ? 7 : 0, dn = mood === 'dead' ? -9 : 0;
  let o = L(`M${x0} ${y0}Q${cx} ${cy + dn} ${x1} ${y1 - up}`, c, 3.8);
  if (mood === 'ouch' && !b.bird) o = O(md[0], md[1] + 2, 9, 8, '#3A1016') + O(md[0], md[1] + 6, 6, 3, '#E8705F');
  const st = body => G(b.st[0], b.st[1], b.st[3], b.st[2], body);
  if (k === 1) o += st(P('M0 -4C8 -12 24 -10 32 -1C36 3 41 2 43 -2C43 10 30 15 17 12C9 10 3 7 0 3C-3 7 -8 10 -15 11C-26 13 -36 8 -36 -3C-33 1 -30 1 -27 -2C-20 -10 -7 -11 0 -4Z', b.light ? '#E9DFCB' : '#2B1714'));
  if (k === 2) o += L(`M${md[0] - 4} ${md[1]}L${md[0] - 30} ${md[1] + 13}`, '#F7DDA2', 4);
  if (k === 3) o += G(md[0] + 5, md[1], 0, 1, P('M-5 -2H6V7Q0 11 -5 7Z', '#F2B33D') + P('M-3 0H0V6H-3Z', '#FFF0B8'));
  if (k === 4) o += G(md[0], md[1], b.st[3], 1, P('M-17 0C-10 -8 -4 -8 0 -4C4 -8 11 -8 18 -1C10 10 -9 10 -17 0Z', g.lin(-10, -8, 12, 9, '#FF6A6A', '#A8142E')) + L('M-15 0Q0 4 16 -1', '#6E0B20', 2.2));
  if (k === 5) o += G(b.ck[0], b.ck[1] - 6, -20, b.ck[2], L('M0 -14L0 14M-6 -8L6 -8M-6 0L6 0M-6 8L6 8', b.light ? '#E8B9A6' : '#8E2F2A', 3.2));
  if (k === 6) o += st(L('M-3 0C-12 -6 -22 2 -32 -5M3 0C13 -6 24 2 35 -6', b.light ? '#F4EBD8' : '#24120F', 4.6));
  if (k === 7) o += G(44, 172, 0, 1, O(0, 18, 22, 5, '#FFFFFF') + P('M-10 -14H10C6 -4 7 4 10 14Q0 19 -10 14C-7 4 -6 -4 -10 -14Z', g.lin(-10, -10, 10, 14, '#E98A3C', '#8E2F12')) + P('M-10 -14H10L9 -9H-9Z', '#FFF3E0', 'opacity=".8"') + L('M-4 -22q-4 -5 0 -10M5 -22q-4 -5 0 -10', '#BDE9E2', 2.6));
  if (k === 8) o += G(b.ck[0], b.ck[1] - 2, -24, b.ck[2], `<rect x="-14" y="-6" width="28" height="12" rx="6" fill="#F6D2A8"/><rect x="-5" y="-6" width="10" height="12" fill="#E2AF7C"/>`);
  return o;
}
const I = {
  slipper: g => G(60, 62, -28, 1, P('M-20 -46C-4 -54 18 -48 22 -28C25 -10 18 4 20 22C22 42 12 54 -2 54C-18 54 -25 42 -23 22C-21 4 -32 -34 -20 -46Z', '#1F6E68') + P('M-17 -44C-2 -51 14 -45 18 -28C20 -10 14 4 15 20C17 38 9 48 -3 48C-15 48 -21 38 -19 20C-17 4 -28 -34 -17 -44Z', g.lin(-20, -46, 20, 48, '#A6FFF3', '#52ABA0')) + P('M-28 -8C-24 -28 -6 -36 0 -34C12 -34 24 -22 26 -4L15 2C10 -10 4 -16 -2 -18C-8 -14 -14 -6 -17 4Z', g.lin(-26, -34, 24, 2, '#FF9A80', '#C2352B'))),
  knife: g => G(60, 60, 42, 1, P('M-9 8L-9 -34C-9 -48 0 -56 10 -58L10 8Z', g.lin(-9, -30, 10, -30, '#FFFFFF', '#A9CFCB')) + P('M2 8L2 -50L10 -58L10 8Z', '#6FA39F') + `<rect x="-14" y="6" width="29" height="8" rx="3" fill="#F2B33D"/>` + P('M-8 14H9L11 46Q1 56 -9 46Z', g.lin(-8, 14, 10, 50, '#8E4A2C', '#3A1A12')) + O(0, 26, 2.4, 2.4, '#F7DDA2') + O(1, 39, 2.4, 2.4, '#F7DDA2')),
  gun: g => P('M8 34H104Q110 34 110 40V56H74C73 64 68 70 58 70H54L48 104Q47 108 42 108H22Q16 108 18 102L28 64Q12 62 8 52Z', g.lin(10, 34, 100, 100, '#7FAFAD', '#2A5557', '#0B2224')) + P('M8 34H104Q110 34 110 40V44H8Z', '#B7DAD6') + P('M31 66L54 70L48 104Q47 108 42 108H22Q16 108 18 102Z', g.lin(20, 66, 50, 106, '#B8683C', '#5B2A1A')) + L('M56 70Q70 71 70 57', '#0B2224', 4) + P('M20 28H30V34H20ZM98 28H105V34H98Z', '#2A5557'),
  grenade: g => P('M42 34L36 14L50 23L60 8L70 23L84 14L78 34Z', g.lin(40, 10, 80, 34, '#FF9A80', '#A8232A')) + O(60, 72, 38, 38, g.rad(46, 56, 62, '#FF9A80', '#DE4634', '#7A1A20')) + L('M60 35V109M25 60Q60 74 95 60M25 88Q60 100 95 88', '#6E1520', 3.4, 'opacity=".55"') + P('M56 26H88Q98 27 99 38L103 62L95 64L89 40H56Z', g.lin(56, 26, 100, 60, '#A6FFF3', '#2F7C75')) + O(34, 30, 11, 11, 'none', 'stroke="#F2B33D" stroke-width="5"'),
  tomato: g => O(60, 68, 44, 39, g.rad(44, 52, 66, '#FF9A80', '#E8432F', '#8A1A1E')) + P('M60 38L38 28L52 26L56 12L66 25L84 24L70 36L76 50L60 42L46 50Z', '#3E9A5A'),
  rose: g => L('M60 60Q66 90 56 112', '#2F8A5A', 6) + P('M62 88Q82 74 92 84Q82 98 62 94Z', '#3E9A5A') + O(60, 40, 29, 28, g.rad(50, 28, 46, '#FF9AA0', '#D92D45', '#7A1226')) + L('M46 40Q60 22 74 38Q72 54 58 50Q50 44 62 38', '#7A1226', 4),
};
const raw = (g, k) => (I[k] || I.slipper)(g);
function marked(g, b, marks) {
  let o = '';
  if (marks.includes('splat')) { const [x, y, s] = b.sp; o += G(x + 15, y + 10, 0, s * .8, P('M-34 -14C-30 -34 -10 -26 0 -40C8 -26 28 -36 32 -16C48 -8 34 6 36 18C38 34 20 24 14 38C10 52 2 40 -6 28C-18 38 -36 30 -30 14C-46 6 -40 -8 -34 -14Z', g.rad(-8, -12, 52, '#FF8A70', '#E0402F', '#A8202A'), 'opacity=".93"') + O(-12, -14, 6, 4, '#FFC9B8') + [[8, 4], [16, -12], [-14, 10]].map(([a, c]) => O(a, c, 3, 2, '#FFE3A0')).join('')); }
  if (marks.includes('shot')) o += b.ho.map(([x, y, r], i) => O(x, y, r + 2.6, r + 2.6, '#E9D9BE') + O(x, y, r, r, '#050F11') + (i < 2 ? L(`M${x} ${y - 9}q-7 -8 0 -15q6 -7 0 -14`, '#9FC4C0', 4.4, 'opacity=".75"') : '')).join('');
  if (marks.includes('slipper')) { const [x, y, r] = b.hg; o += G(Math.min(158, Math.max(40, x)), Math.max(30, y), r, .62, G(-60, -60, 0, 1, raw(g, 'slipper'))); }
  if (marks.includes('knife')) { const [x, y, r] = b.kn; o += G(x, Math.max(43, y + 14), r + 180, .62, P('M-9 0L-9 -34L10 -34L10 0Z', g.lin(-9, 0, 10, 0, '#FFFFFF', '#8FBAB6')), '') + G(x, Math.max(43, y + 14), r, .62, `<rect x="-9" y="-30" width="18" height="32" fill="${g.lin(-9, 0, 9, 0, '#FFFFFF', '#8FBAB6')}"/><rect x="-15" y="-37" width="30" height="8" rx="3" fill="#F2B33D"/>` + P('M-9 -37H9L11 -66Q0 -76 -11 -66Z', g.lin(-9, -70, 10, -37, '#9A5232', '#3A1A12')) + O(0, -47, 2.4, 2.4, '#F7DDA2') + O(0, -59, 2.4, 2.4, '#F7DDA2') + O(0, 2, 13, 3.6, '#0B2224', 'opacity=".6"')); }
  return o;
}
export function face(code = '0000', { mood = 'calm', marks = [] } = {}) {
  const g = new Pen(), S = SUITS[num(code, 0, 10)], e = num(code, 1, 10), m = num(code, 2, 10), hi = num(code, 3, 16), b = BEASTS[hi];
  const d = b.draw(g, { open: mood === 'ouch' ? 12 : 0, smile: mood === 'smug' }), soot = marks.includes('soot');
  const chain = hi === 8 || hi === 14 || hi === 4;
  let o = (d.back || '') + suit(g, S, b) + (chain ? collar(b) : '') + (d.neck || '') + d.head + (chain ? '' : collar(b));
  if (soot) { const f = g.lin(40, 20, 150, 150, '#3A4A4A', '#1A2626', '#0A1314'); o += b.sil.map(x => P(x, f, 'opacity=".95"')).join('') + L('M70 26q-8 -10 0 -20M100 20q-8 -9 0 -18M130 26q-8 -10 0 -20', '#8FAEAA', 5, 'opacity=".7"'); }
  o += mouth(g, soot ? { ...b, line: '#7FA39F', light: 0 } : b, m, mood) + eyes(g, soot ? { ...b, lid: ['#3A4A4A', '#1A2626'] } : b, soot && (e === 1 || e === 2) ? 4 : e, mood) + marked(g, b, marks);
  return g.svg(200, 200, o);
}
export function item(kind) { const g = new Pen(); return g.svg(120, 120, raw(g, kind)); }
export function logo() {
  const g = new Pen(), f = g.lin(0, 20, 0, 170, '#2F8A80', '#143B3B'), t = 'text-anchor="middle" direction="rtl" font-family="Rubik, Alexandria, sans-serif" font-weight="900"';
  return g.svg(320, 180, `<text x="160" y="84" font-size="92" ${t} fill="${f}">مافيا</text><text x="160" y="158" font-size="74" ${t} fill="#F0573F">المحلة</text>`);
}
export function role(id) {
  const g = new Pen(), c = { boss: ['1000', 1], mafia: ['4032', 1], doctor: ['5504', 0], detective: ['283c', 0], citizen: ['077e', 0] }[id] || ['077e', 0];
  return g.svg(300, 340, `<rect width="300" height="340" rx="28" fill="${c[1] ? g.lin(0, 0, 300, 340, '#FF8F78', '#A8232A') : g.lin(0, 0, 300, 340, '#97EBE4', '#32736D')}"/>` + face(c[0], { mood: c[1] ? 'smug' : 'calm' }).replace('<svg ', '<svg x="0" y="40" width="300" height="300" '));
}
