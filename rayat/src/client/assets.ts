// Sprite lookup over all atlas pages, and team coloured icons for the interface.
import type * as Phaser from 'phaser';
import { COLORS } from '../shared/protocol.ts';

export type FrameRef = [page: string, name: string];
export const FRAMES = new Map<string, FrameRef>();
export const base = (): string => (import.meta.env?.BASE_URL as string | undefined) ?? './';

let icons: HTMLImageElement | null = null;
const iconRect = new Map<string, { x: number; y: number; w: number; h: number; sx: number; sy: number; W: number; H: number }>();

interface AtlasJson { frames: Record<string, { frame: { x: number; y: number; w: number; h: number }; spriteSourceSize: { x: number; y: number }; sourceSize: { w: number; h: number } }> }

export async function loadIcons(): Promise<void> {
  const j = (await (await fetch(`${base()}art/icons0.json`)).json()) as AtlasJson;
  for (const k in j.frames) { const f = j.frames[k]!; iconRect.set(k, { ...f.frame, sx: f.spriteSourceSize.x, sy: f.spriteSourceSize.y, W: f.sourceSize.w, H: f.sourceSize.h }); }
  icons = new Image(); icons.src = `${base()}art/icons0.webp`; await icons.decode();
}
const cache = new Map<string, string>();
/** Data URL of an icon with its team parts in the given colour (index or css colour). */
export function icon(key: string, color: number | string = 0): string {
  const col = typeof color === 'number' ? COLORS[color] ?? '#888' : color, id = `${key}|${col}`;
  let u = cache.get(id); if (u) return u;
  const r = iconRect.get(key); if (!r || !icons) return '';
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
  // the drawing fills the square: the empty border of the sheet is cut away
  const g = c.getContext('2d')!, k = S / Math.max(r.w, r.h), ox = (S - r.w * k) / 2 - r.sx * k, oy = (S - r.h * k) / 2 - r.sy * k; g.imageSmoothingQuality = 'high';
  g.drawImage(icons, r.x, r.y, r.w, r.h, ox + r.sx * k, oy + r.sy * k, r.w * k, r.h * k);
  const m = iconRect.get(`${key}+`);
  if (m) {
    const t = document.createElement('canvas'); t.width = t.height = S; const q = t.getContext('2d')!;
    const put = () => q.drawImage(icons!, m.x, m.y, m.w, m.h, ox + m.sx * k, oy + m.sy * k, m.w * k, m.h * k);
    put(); q.globalCompositeOperation = 'multiply'; q.fillStyle = col; q.fillRect(0, 0, S, S); q.globalCompositeOperation = 'destination-in'; put(); g.drawImage(t, 0, 0);
  }
  u = c.toDataURL('image/webp', 0.92); cache.set(id, u);
  return u;
}

const later = (p: string) => p.startsWith('icons') || p.startsWith('own-');
export function loadArt(s: Phaser.Scene, pages: string[]) { for (const p of pages) if (!later(p)) s.load.atlas(p, `${base()}art/${p}.webp`, `${base()}art/${p}.json`); }
export function indexArt(s: Phaser.Scene, pages: string[]) { for (const p of pages) { if (later(p)) continue; index(s, p); } }
const index = (s: Phaser.Scene, p: string) => { for (const n of s.textures.get(p).getFrameNames()) FRAMES.set(n, [p, n]); };
/** The special soldiers of the peoples in this match, fetched while it is being played. */
export function loadOwn(s: Phaser.Scene, pages: string[], units: string[]) {
  const want = pages.filter((p) => units.some((u) => p.startsWith(`own-${u}-`)) && !s.textures.exists(p)); if (!want.length) return;
  for (const p of want) s.load.atlas(p, `${base()}art/${p}.webp`, `${base()}art/${p}.json`);
  s.load.once('complete', () => { for (const p of want) if (s.textures.exists(p)) index(s, p); }); s.load.start();
}

/** Soft dots, sparks and rings used by effects. */
export function makeTextures(s: Phaser.Scene) {
  const mk = (key: string, w: number, h: number, f: (g: CanvasRenderingContext2D) => void) => { if (s.textures.exists(key)) return; const t = s.textures.createCanvas(key, w, h)!; f(t.getContext()); t.refresh(); };
  mk('soft', 64, 64, (g) => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.5, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });
  mk('puff', 64, 64, (g) => { for (const [x, y, r] of [[32, 34, 20], [20, 38, 13], [44, 38, 14], [28, 22, 13], [41, 24, 12]] as const) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(0.7, 'rgba(255,255,255,.7)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); } });
  mk('chip', 16, 16, (g) => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(2, 6); g.lineTo(9, 2); g.lineTo(14, 9); g.lineTo(6, 14); g.fill(); });
  mk('leaf', 16, 16, (g) => { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(8, 8, 7, 3.4, 0.6, 0, 7); g.fill(); });
  mk('ring', 128, 128, (g) => { g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.arc(64, 64, 56, 0, 7); g.stroke(); });
  mk('halo', 256, 256, (g) => { const q = g.createRadialGradient(128, 128, 60, 128, 128, 127); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(0.75, 'rgba(255,255,255,.35)'); q.addColorStop(0.96, 'rgba(255,255,255,.8)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 256); });
  // missiles and fire, drawn with the same ink as everything else
  mk('arrow', 48, 12, (g) => { g.fillStyle = '#2a1d14'; g.fillRect(4, 4, 38, 4); g.fillStyle = '#b98a55'; g.fillRect(5, 5, 34, 2); g.fillStyle = '#2a1d14'; g.beginPath(); g.moveTo(48, 6); g.lineTo(36, 0); g.lineTo(36, 12); g.fill(); g.fillStyle = '#d5dbe0'; g.beginPath(); g.moveTo(45, 6); g.lineTo(38, 3); g.lineTo(38, 9); g.fill(); g.fillStyle = '#efe7d6'; g.fillRect(2, 2, 8, 3); g.fillRect(2, 7, 8, 3); });
  mk('streak', 64, 8, (g) => { const q = g.createLinearGradient(0, 0, 64, 0); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(255,255,255,.95)'); g.fillStyle = q; g.beginPath(); g.moveTo(0, 4); g.lineTo(64, 1); g.lineTo(64, 7); g.fill(); });
  mk('boulder', 32, 32, (g) => { g.fillStyle = '#241a13'; g.beginPath(); g.arc(16, 16, 14, 0, 7); g.fill(); g.fillStyle = '#857d72'; g.beginPath(); g.arc(16, 16, 12, 0, 7); g.fill(); g.fillStyle = '#b5ac9e'; g.beginPath(); g.arc(12, 12, 6, 0, 7); g.fill(); g.strokeStyle = 'rgba(36,26,19,.7)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(18, 8); g.lineTo(21, 15); g.lineTo(17, 21); g.stroke(); });
  mk('flame', 48, 64, (g) => {
    const f = (k: number, c: string) => { g.save(); g.translate(24, 60); g.scale(k, k); g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-24, -4, -20, -26, -10, -36); g.bezierCurveTo(-10, -26, -5, -26, -3, -30); g.bezierCurveTo(-5, -44, 2, -52, 6, -58); g.bezierCurveTo(4, -44, 12, -40, 13, -28); g.bezierCurveTo(16, -30, 16, -34, 16, -36); g.bezierCurveTo(24, -22, 20, -3, 0, 0); g.fill(); g.restore(); };
    f(1, '#7c2a10'); f(0.92, '#e8641b'); f(0.68, '#f9a12c'); f(0.4, '#fff0a8');
  });
  mk('spark', 32, 32, (g) => { g.translate(16, 16); g.fillStyle = '#fff'; for (let i = 0; i < 8; i++) { g.rotate(Math.PI / 4); g.beginPath(); g.moveTo(-2, 0); g.lineTo(0, i % 2 ? -9 : -15); g.lineTo(2, 0); g.fill(); } g.beginPath(); g.arc(0, 0, 4, 0, 7); g.fill(); });
  mk('drop', 16, 16, (g) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(8, 8, 6, 0, 7); g.fill(); });
  // pointers on the ground
  mk('mk-move', 64, 64, (g) => { g.lineJoin = 'round'; for (const [c, w] of [['#241a13', 9], ['#fff', 5]] as const) { g.strokeStyle = c; g.lineWidth = w; for (let i = 0; i < 4; i++) { g.save(); g.translate(32, 32); g.rotate((i * Math.PI) / 2); g.beginPath(); g.moveTo(-8, -24); g.lineTo(0, -14); g.lineTo(8, -24); g.stroke(); g.restore(); } } });
  mk('mk-attack', 64, 64, (g) => { g.lineCap = 'round'; for (const [c, w] of [['#241a13', 11], ['#fff', 6]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(14, 14); g.lineTo(50, 50); g.moveTo(50, 14); g.lineTo(14, 50); g.stroke(); } });
  mk('pennant', 48, 72, (g) => { g.fillStyle = '#241a13'; g.fillRect(8, 4, 6, 66); g.fillStyle = '#fff'; g.strokeStyle = '#241a13'; g.lineWidth = 3; g.beginPath(); g.moveTo(13, 7); g.lineTo(43, 17); g.lineTo(13, 30); g.closePath(); g.fill(); g.stroke(); });
  // small plants: a few pen strokes read better than a model at this size
  let sd = 9; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  const blade = (g: CanvasRenderingContext2D, x: number, h: number, lean: number, c: string, w: number) => { for (const [q, e] of [['#2b2a16', w + 1.6], [c, w]] as const) { g.strokeStyle = q; g.lineWidth = e; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, 44); g.quadraticCurveTo(x + lean * 0.3, 44 - h * 0.6, x + lean, 44 - h); g.stroke(); } };
  const plant = (key: string, cols: string[], n: number, hh: number, dots?: string) => { mk(key, 48, 48, (g) => { g.fillStyle = 'rgba(30,34,14,.22)'; g.beginPath(); g.ellipse(26, 44, 15, 3.6, 0, 0, 7); g.fill(); for (let i = 0; i < n; i++) { const f = i / (n - 1) - 0.5; blade(g, 24 + f * 13, hh * (0.65 + rnd() * 0.4), f * 24 + (rnd() - 0.5) * 6, cols[i % cols.length]!, 2.2); } if (dots) for (let i = 0; i < 7; i++) { const x = 24 + (rnd() - 0.5) * 30, y = 24 + rnd() * 15; g.fillStyle = '#2b1d14'; g.beginPath(); g.arc(x, y, 3.6, 0, 7); g.fill(); g.fillStyle = dots; g.beginPath(); g.arc(x, y, 2.5, 0, 7); g.fill(); } }); FRAMES.set(key, [key, '__BASE']); };
  plant('tuft0', ['#7f9c43', '#93b050', '#6b8838'], 7, 21); plant('tuft1', ['#8aa64a', '#a3bd5c', '#6f8c3b'], 9, 26); plant('straw', ['#c0a75a', '#d6c078', '#a98f48'], 7, 22);
  plant('bloomR', ['#7f9c43', '#93b050'], 6, 16, '#d2523f'); plant('bloomY', ['#7f9c43', '#93b050'], 6, 16, '#ecc646'); plant('bloomW', ['#7f9c43', '#93b050'], 6, 16, '#fbf6e6');
  mk('reed', 48, 72, (g) => { g.translate(0, 24); for (let i = 0; i < 8; i++) { const f = i / 7 - 0.5, h = 34 + rnd() * 24, x = 24 + f * 20, l = f * 12; blade(g, x, h, l, i % 2 ? '#7d9a48' : '#94ad58', 2); if (i % 2) { g.strokeStyle = '#2b1d14'; g.lineWidth = 6; g.beginPath(); g.moveTo(x + l, 44 - h); g.lineTo(x + l * 0.8, 53 - h); g.stroke(); g.strokeStyle = '#8f5f36'; g.lineWidth = 3.6; g.stroke(); } } }); FRAMES.set('reed', ['reed', '__BASE']);
}
