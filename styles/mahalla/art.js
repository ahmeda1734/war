// «المحلة»: eight baked busts, four baked items, one baked street. All pictures are in ./img (transparent WebP).
const IMG = '/styles/mahalla/img/';
export const info = { id: 'mahalla', name: 'المحلة', title: 'Alexandria', text: 'Vazirmatn', street: IMG + 'street-day.webp',
  colors: { ink: '#0B2224', deep: '#143B3B', teal: '#275B57', turq: '#52ABA0', turqLight: '#7ED6CD', sky: '#97EBE4', neon: '#5CF5DF', paper: '#F1FBF9', coral: '#F0644F', gold: '#F0B441', brick: '#C87B55', wood: '#B26F42' } };
export const PARTS = [8, 8, 8, 10];
const d = c => { const n = parseInt(c, 36); return Number.isFinite(n) ? n : 0; };
// Eight finished characters: the code only chooses which one stands there.
export function face(code = '0000') { const [a, b, c, h] = String(code).padEnd(4, '0'); const i = (d(a) + 3 * d(b) + 5 * d(c) + 7 * d(h)) % 8; return `<img src="${IMG}f${i}.webp" alt="" draggable="false" style="width:100%">`; }
const KINDS = ['slipper', 'knife', 'gun', 'grenade'];
export function item(kind) { return `<img src="${IMG}i-${KINDS.includes(kind) ? kind : 'slipper'}.webp" alt="" draggable="false" style="width:100%">`; }
export function logo() { return `<span style="display:inline-flex;flex-direction:column;align-items:center;direction:rtl;font-family:Alexandria,Vazirmatn,sans-serif;font-weight:900;line-height:1.12;text-align:center"><span style="font-size:64px;color:#275B57">مافيا</span><span style="font-size:38px;color:#F0644F">المحلة</span></span>`; }
