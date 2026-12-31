// Painted boards by the river: a warning, a joke, a price. All boards of a chapter share one picture, painted when the chapter opens.
import * as THREE from 'three';
import { at, noise, pole } from './shapes.js';
import { dress } from './look.js';

const COLS = 2, ROWS = 8, W = 512, H = 170;
/** [text, second line, ground, ink] */
export const BOARDS = {
  village: ['قرية أم سعد', 'أهل الجدر', '#2f8d86', '#fff4dc'], bridge: ['الجسر العتيگ', 'لا تتمشون جوّاه', '#e9dcc0', '#7a2a1e'], weir: ['انتبه! السدّة', 'نزلة متر', '#f2b233', '#2a1d14'], wheel: ['الناعور ما يشوف', 'انت شوف', '#e9dcc0', '#1f5b56'], save: ['چك بوينت', 'اللي يطگ يرجع هنا', '#f6b91d', '#231711'], grill: ['سمچ مسگوف', 'ممنوع الضراط يم النار', '#c23b2a', '#fff4dc'], mill: ['المنجرة', 'نگص اللي يمر', '#e9dcc0', '#7a2a1e'], hunt: ['كري النهر', 'الكرّاكة بلا بريك', '#c23b2a', '#fff4dc'], herd: ['الجاموس أول', 'عبرة', '#f2b233', '#2a1d14'],
  check: ['قف! سيطرة', 'ممنوع الضرط هنا', '#c23b2a', '#fff4dc'], fine: ['اللي يطب بالعمود', 'غرامة: صحن فاصوليا', '#e9dcc0', '#7a2a1e'], twist: ['الملوية', 'اللي يدوخ يرجع', '#2c5f8a', '#fff4dc'], slide: ['نزول ٧ متر', 'ماكو بريك', '#f2b233', '#2a1d14'], river: ['الشط الچبير', 'العرس منّا', '#2f8d86', '#fff4dc'],
  maze: ['متاهة الگصب', 'اللي يضيع يصيح', '#e9dcc0', '#1f5b56'], left: ['ضيّگ ويوخز', 'يسرة', '#c23b2a', '#fff4dc'], right: ['وسيع ويبلع', 'يمنة', '#2c5f8a', '#fff4dc'], wall: ['الطريق مسدود', 'اكل لبلبي وادخل بيه', '#f2b233', '#2a1d14'], nets: ['صيد سمچ', 'وصيد نجادات', '#e9dcc0', '#1f5b56'], pumps: ['ماطور سحب', 'لا تتقربون', '#c23b2a', '#fff4dc'], islet: ['چباشة للبيع', 'تفتر وحدها', '#e9dcc0', '#7a2a1e'], boats: ['شارع المشاحيف', 'الإشارة عطلانة', '#2c5f8a', '#fff4dc'], cutter: ['حصاد الگصب', 'السايق نايم', '#c23b2a', '#fff4dc'], ducks: ['احذر من البط', 'ما يمزح', '#f2b233', '#2a1d14'], hall: ['مضيف الشيخ', 'هله بالفاصوليا', '#2f8d86', '#fff4dc'],
  gorge: ['وادي الصخر', 'الراجع يحچي', '#e9dcc0', '#7a2a1e'], crane: ['شغل بالرافعة', 'الكرة ما تعتذر', '#f2b233', '#2a1d14'], flume: ['العبّارة المعلّگة', 'اللي يطلع ينزل للوادي', '#c23b2a', '#fff4dc'], tunnel: ['النفق', 'الوطنية طافية', '#2c5f8a', '#fff4dc'], flood: ['سيل!', 'اركضوا وبعدين اقروا', '#c23b2a', '#fff4dc'], pontoon: ['الجسر العايم', 'يفتح بكيفه', '#e9dcc0', '#1f5b56'], scrap: ['سكراب من فوگ', 'شوف الظل', '#c23b2a', '#fff4dc'], leap: ['الجسر مكسور', 'تصليح من سنة ٩٨', '#f2b233', '#2a1d14'], jaws: ['الكسّارة', 'مو مسؤولين', '#c23b2a', '#fff4dc'], wedding: ['عرس ابن الشيخ', 'وين الفاصوليا؟', '#2f8d86', '#ffe3a0'],
};
export class Signs {
  constructor() { this.mat = dress(new THREE.MeshLambertMaterial({ color: '#fff' }), 'sign', null, { near: true }); this.mesh = null; this.keys = []; this.list = []; }
  /** the front of a board and what it stands on; x is its middle, y the lower edge of the board */
  board(key, { w = 2.7, high = 1.25 } = {}) {
    let i = this.keys.indexOf(key); if (i < 0) i = this.keys.push(key) - 1; const h = (w * H) / W, g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv, c = i % COLS, r = Math.floor(i / COLS); for (let k = 0; k < uv.count; k++) uv.setXY(k, (c + uv.getX(k)) / COLS, 1 - (r + 1 - uv.getY(k)) / ROWS); at(g, 0, high + h / 2, 0.06);
    return { front: g, stand: [pole([-w * 0.36, -0.9, 0], [-w * 0.36, high + h + 0.12, 0], 0.055, 0.05, 'bark', '#6f5238', 6), pole([w * 0.36, -0.9, 0], [w * 0.36, high + h + 0.05, 0], 0.055, 0.05, 'bark', '#6f5238', 6)] };
  }
  add(g) { this.list.push(g.toNonIndexed()); }
  #paint() {
    const c = document.createElement('canvas'); c.width = W * COLS; c.height = H * ROWS; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
    this.keys.forEach((key, i) => { const [a, b, ground, ink] = BOARDS[key], x = (i % COLS) * W, y = Math.floor(i / COLS) * H; g.fillStyle = ground; g.fillRect(x, y, W, H); g.strokeStyle = ink; g.lineWidth = 7; g.strokeRect(x + 11, y + 11, W - 22, H - 22); g.fillStyle = ink; let size = 78; do g.font = `${(size -= 3)}px Lalezar, Tajawal, sans-serif`; while (g.measureText(a).width > W - 60); g.fillText(a, x + W / 2, y + 64); size = 46; do g.font = `700 ${(size -= 2)}px Tajawal, sans-serif`; while (g.measureText(b).width > W - 64); g.fillText(b, x + W / 2, y + 126);
      for (let k = 0; k < 46; k++) { const px = x + noise(k * 3.7, i) * W, py = y + noise(k * 5.1, i + 9) * H * (k % 3 ? 1 : 0.2), r = 3 + noise(k, 4) * 15; g.fillStyle = k % 2 ? 'rgba(74,48,28,.10)' : 'rgba(255,244,220,.10)'; g.beginPath(); g.ellipse(px, py, r, r * (k % 4 ? 0.5 : 2.2), 0, 0, 7); g.fill(); } g.fillStyle = 'rgba(60,40,25,.55)'; for (const [u, v] of [[24, 24], [W - 24, 24], [24, H - 24], [W - 24, H - 24]]) { g.beginPath(); g.arc(x + u, y + v, 5, 0, 7); g.fill(); } });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  }
  build(group) { this.clear(); if (!this.list.length) return; this.mat.map?.dispose(); this.mat.map = this.#paint(); this.mat.needsUpdate = true; this.mesh = new THREE.Mesh(join2(this.list), this.mat); this.mesh.frustumCulled = false; group.add(this.mesh); this.list = []; this.keys = []; }
  clear() { if (this.mesh) { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh = null; } }
}
/** like join, but these parts keep where they are on the picture */
function join2(list) { const all = { position: 3, normal: 3, uv: 2 }, g = new THREE.BufferGeometry(); for (const [k, n] of Object.entries(all)) { const a = new Float32Array(list.reduce((s, q) => s + q.attributes[k].array.length, 0)); let o = 0; for (const q of list) { a.set(q.attributes[k].array, o); o += q.attributes[k].array.length; } g.setAttribute(k, new THREE.BufferAttribute(a, n)); } return g; }

