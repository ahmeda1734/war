// «مجسمات»: baked studio figures. Rebuild with bake/ (figure.js, more.js, pal.js).
export const info = { id: 'clay', name: 'مجسمات', title: 'Alexandria', text: 'Alexandria', colors: { ink: '#0B2224', deep: '#143B3B', shade: '#275B57', main: '#52ABA0', light: '#7ED6CD', pale: '#97EBE4', neon: '#5CF5DF', paper: '#F1FBF9', coral: '#F2694F', gold: '#F2B33D', sweep: 'radial-gradient(120% 90% at 25% 10%, #97EBE4 0%, #65BDB5 45%, #32736D 100%)' } };
export const PARTS = [8, 8, 8, 8];
const pic = (n, alt = '') => `<img src="/styles/clay/img/${n}.webp" alt="${alt}" draggable="false" style="width:100%;display:block">`;
// The figures are whole, so the four digits together pick one of the eight. '0000' … '7000' give each of them once.
export function face(code = '0000') { const d = [...String(code)].map(c => parseInt(c, 36) || 0); return pic(`bust-${((d[0] || 0) + 3 * (d[1] || 0) + 5 * (d[2] || 0) + 7 * (d[3] || 0)) % 8}`); }
export function item(kind) { return pic(['slipper', 'knife', 'gun', 'grenade'].includes(kind) ? kind : 'slipper'); }
export function logo() { return `<div dir="rtl" style="font-family:Alexandria,sans-serif;font-weight:900;text-align:center;line-height:1.12;letter-spacing:-.01em;color:#0B2224"><span style="display:block;font-size:64px;background:linear-gradient(105deg,#275B57,#52ABA0 60%,#275B57);-webkit-background-clip:text;background-clip:text;color:transparent;padding:.08em 0">مافيا</span><span style="display:block;font-size:40px;color:#F2694F;margin-top:-.12em">المحلة</span></div>`; }
