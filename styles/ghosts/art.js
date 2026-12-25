// «أشباح»: invisible gangsters, baked 3D. Eight finished pictures; the code picks one.
const BASE = '/styles/ghosts/img/';
export const info = { id: 'ghosts', name: 'أشباح', title: 'Alexandria', text: 'Alexandria', colors: { ink: '#0B2224', pine: '#143B3B', deep: '#275B57', mid: '#418F86', main: '#65BDB5', light: '#97EBE4', neon: '#5CF5DF', paper: '#F1FBF9', mafia: '#FF5A46', gold: '#E9B04A', people: ['#2F9C90', '#E0992B', '#6D5BD6', '#D2453A', '#3B4F58', '#2C5FA8', '#D65C93', '#8FA63A'] } };
export const PARTS = [8, 8, 8, 10];
export function face(code = '0000') { const c = String(code), one = c.length === 1; const n = one ? parseInt(c, 36) || 0 : [...c].reduce((a, d, i) => a + (parseInt(d, 36) || 0) * [1, 3, 5, 7][i % 4], 0); return `<img src="${BASE}g${n % 8}.webp" alt="" draggable="false" style="width:100%">`; }
export function item(kind) { const k = ['slipper', 'knife', 'gun', 'grenade'].includes(kind) ? kind : 'slipper'; return `<img src="${BASE}${k}.webp" alt="" draggable="false" style="width:100%">`; }
export function logo() { return `<span dir="rtl" style="display:inline-block;text-align:center;font-family:Alexandria,sans-serif;line-height:1.02;letter-spacing:0;color:#0B2224"><b style="display:block;font-weight:900;font-size:64px">مافيا</b><b style="display:block;font-weight:800;font-size:40px;color:#275B57">المحلة</b></span>`; }
