// Small DOM helpers and the drawn materials of the interface: carved wood and parchment.
type Kid = Node | string | number | null | undefined | false | Kid[];
type Props = { [k: string]: unknown };
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', props: Props | null = null, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag); if (cls) e.className = cls;
  if (props) for (const k in props) { const v = props[k]; if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v as EventListener); else if (k === 'style' && v && typeof v === 'object') for (const p in v as Props) e.style.setProperty(p, String((v as Props)[p])); else if (v === true) e.setAttribute(k, ''); else if (v !== false && v != null) e.setAttribute(k, String(v)); }
  add(e, kids); return e;
}
export function add(e: Node, kids: Kid[]) { for (const k of kids) { if (k == null || k === false) continue; if (Array.isArray(k)) add(e, k); else e.appendChild(typeof k === 'object' ? k : document.createTextNode(String(k))); } }
export const $ = (id: string): HTMLElement => document.getElementById(id)!;
export const img = (src: string, cls = ''): HTMLImageElement => h('img', cls, { src, alt: '', draggable: 'false' });
export const setText = (e: Element, s: string | number) => { const t = String(s); if (e.textContent !== t) e.textContent = t; };
export const clock = (ticks: number): string => { const s = Math.floor(ticks / 10); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const isTouch = matchMedia('(pointer: coarse)').matches;

const NOTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 17.6V6.1l10-2.3v11.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="M9 9.4l10-2.3" stroke="currentColor" stroke-width="2.2"/><ellipse cx="6.6" cy="17.7" rx="3" ry="2.4" fill="currentColor"/><ellipse cx="16.6" cy="15.4" rx="3" ry="2.4" fill="currentColor"/><path class="off" d="M3.5 3.5l17 17" stroke="#e2563a" stroke-width="3" stroke-linecap="round"/></svg>';
/** The music switch: one tap, everywhere the same, always showing the truth. */
export function noteButton(cls: string, sfx: { tune: boolean; toggle(): boolean }, words = false): HTMLButtonElement {
  const t = h('span'), b = h('button', `note ${cls}`, { onclick: () => { sfx.toggle(); } }), box = document.createElement('i'); box.innerHTML = NOTE; b.append(box); if (words) b.append(t);
  const draw = () => { const on = sfx.tune; b.classList.toggle('mute', !on); b.setAttribute('aria-label', on ? 'شيل الموسيقى' : 'رجّع الموسيقى'); b.setAttribute('aria-pressed', String(!on)); b.title = on ? 'شيل الموسيقى' : 'رجّع الموسيقى'; setText(t, on ? 'شيل الموسيقى' : 'رجّع الموسيقى'); };
  const hear = () => { if (b.isConnected) draw(); else removeEventListener('rayat-music', hear); }; addEventListener('rayat-music', hear); draw(); return b;
}

/** Paints the wood and parchment once and hands them to the style sheet. */
export function materials() {
  let seed = 5; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, rr = (a: number, b: number) => a + rnd() * (b - a);
  const mk = (w: number, hh: number, f: (g: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = hh; f(c.getContext('2d')!); return `url(${c.toDataURL('image/webp', 0.86)})`; };
  const wood = (base: string, dark: string, light: string) => mk(512, 256, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, 512, 256);
    for (let p = 0; p < 4; p++) {
      const y = p * 64; g.save(); g.beginPath(); g.rect(0, y, 512, 64); g.clip(); g.globalAlpha = rr(0.04, 0.2); g.fillStyle = rnd() > 0.5 ? dark : light; g.fillRect(0, y, 512, 64); g.globalAlpha = 1;
      const kx = rr(60, 450), ky = y + rr(18, 46);
      for (let i = 0; i < 26; i++) { const gy = y + i * 2.6 + rr(-1, 1); g.strokeStyle = rnd() > 0.35 ? dark : light; g.globalAlpha = rr(0.12, 0.45); g.lineWidth = rr(0.6, 1.7); g.beginPath(); for (let x = -8; x <= 520; x += 16) { const d = Math.exp(-(((x - kx) / 34) ** 2)) * (gy > ky ? 7 : -7); const yy = gy + d + Math.sin(x / 90 + p * 2 + i * 0.1) * 2.4; if (x < 0) g.moveTo(x, yy); else g.lineTo(x, yy); } g.stroke(); }
      g.globalAlpha = 0.75; g.fillStyle = dark; g.beginPath(); g.ellipse(kx, ky, 7, 4, 0, 0, 7); g.fill(); g.restore();
      g.fillStyle = '#170e08'; g.globalAlpha = 0.85; g.fillRect(0, y - 1.5, 512, 3); g.globalAlpha = 0.25; g.fillStyle = '#e9c48c'; g.fillRect(0, y + 1.5, 512, 1.2); g.globalAlpha = 1;
    }
  });
  const parch = mk(384, 384, (g) => {
    g.fillStyle = '#dcc49b'; g.fillRect(0, 0, 384, 384);
    for (let i = 0; i < 130; i++) { const r = rr(14, 70), x = rnd() * 384, y = rnd() * 384, c = rnd() > 0.5 ? '255,244,214' : '150,108,58'; for (const ox of [0, 384, -384]) for (const oy of [0, 384, -384]) { const q = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); q.addColorStop(0, `rgba(${c},.10)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); } }
    for (let i = 0; i < 900; i++) { g.strokeStyle = `rgba(92,58,26,${rr(0.03, 0.13)})`; g.lineWidth = rr(0.5, 1.2); const x = rnd() * 384, y = rnd() * 384; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rr(-9, 9), y + rr(-3, 3)); g.stroke(); }
  });
  const st = document.documentElement.style; st.setProperty('--wood', wood('#5b3c22', '#2b1a0d', '#94683c')); st.setProperty('--wood2', wood('#40291a', '#1d110a', '#6f4b2c')); st.setProperty('--parch', parch);
}
