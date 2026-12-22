// Sprite lookup over all atlas pages, and team coloured icons for the interface.
import type * as Phaser from 'phaser';
import { COLORS } from '../shared/protocol.ts';

export const TILE = 72; // world pixels per tile, the scale buildings are baked at
export const UNIT_SCALE = 72 / 60;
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
  const g = c.getContext('2d')!, k = S / Math.max(r.W, r.H); g.imageSmoothingQuality = 'high';
  g.drawImage(icons, r.x, r.y, r.w, r.h, r.sx * k, r.sy * k, r.w * k, r.h * k);
  const m = iconRect.get(`${key}+`);
  if (m) {
    const t = document.createElement('canvas'); t.width = t.height = S; const q = t.getContext('2d')!;
    const put = () => q.drawImage(icons!, m.x, m.y, m.w, m.h, m.sx * k, m.sy * k, m.w * k, m.h * k);
    put(); q.globalCompositeOperation = 'multiply'; q.fillStyle = col; q.fillRect(0, 0, S, S); q.globalCompositeOperation = 'destination-in'; put(); g.drawImage(t, 0, 0);
  }
  u = c.toDataURL('image/webp', 0.92); cache.set(id, u);
  return u;
}

export function loadArt(s: Phaser.Scene, pages: string[]) { for (const p of pages) if (!p.startsWith('icons')) s.load.atlas(p, `${base()}art/${p}.webp`, `${base()}art/${p}.json`); }
export function indexArt(s: Phaser.Scene, pages: string[]) { for (const p of pages) { if (p.startsWith('icons')) continue; for (const n of s.textures.get(p).getFrameNames()) FRAMES.set(n, [p, n]); } }

/** Soft dots, sparks and rings used by effects. */
export function makeTextures(s: Phaser.Scene) {
  const mk = (key: string, w: number, h: number, f: (g: CanvasRenderingContext2D) => void) => { if (s.textures.exists(key)) return; const t = s.textures.createCanvas(key, w, h)!; f(t.getContext()); t.refresh(); };
  mk('soft', 64, 64, (g) => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.5, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });
  mk('puff', 64, 64, (g) => { for (const [x, y, r] of [[32, 34, 20], [20, 38, 13], [44, 38, 14], [28, 22, 13], [41, 24, 12]] as const) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(0.7, 'rgba(255,255,255,.7)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); } });
  mk('chip', 16, 16, (g) => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(2, 6); g.lineTo(9, 2); g.lineTo(14, 9); g.lineTo(6, 14); g.fill(); });
  mk('leaf', 16, 16, (g) => { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(8, 8, 7, 3.4, 0.6, 0, 7); g.fill(); });
  mk('ring', 128, 128, (g) => { g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.arc(64, 64, 56, 0, 7); g.stroke(); });
  mk('halo', 256, 256, (g) => { const q = g.createRadialGradient(128, 128, 60, 128, 128, 127); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(0.75, 'rgba(255,255,255,.35)'); q.addColorStop(0.96, 'rgba(255,255,255,.8)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 256); });
  mk('arrow', 48, 12, (g) => { g.fillStyle = '#2a1a1c'; g.fillRect(4, 4, 38, 4); g.fillStyle = '#c99a5f'; g.fillRect(5, 5, 34, 2); g.fillStyle = '#e8eef4'; g.beginPath(); g.moveTo(47, 6); g.lineTo(37, 1); g.lineTo(37, 11); g.fill(); g.fillStyle = '#f7f2e6'; g.fillRect(2, 2, 8, 3); g.fillRect(2, 7, 8, 3); });
  mk('boulder', 32, 32, (g) => { g.fillStyle = '#2a1a1c'; g.beginPath(); g.arc(16, 16, 14, 0, 7); g.fill(); g.fillStyle = '#9ea2ab'; g.beginPath(); g.arc(16, 16, 12, 0, 7); g.fill(); g.fillStyle = '#c9ccd4'; g.beginPath(); g.arc(12, 12, 6, 0, 7); g.fill(); });
  mk('pin', 48, 64, (g) => { g.fillStyle = '#fff'; g.strokeStyle = '#1b1420'; g.lineWidth = 4; g.beginPath(); g.moveTo(24, 60); g.bezierCurveTo(8, 38, 4, 32, 4, 23); g.arc(24, 23, 20, Math.PI, 0); g.bezierCurveTo(44, 32, 40, 38, 24, 60); g.fill(); g.stroke(); g.fillStyle = '#1b1420'; g.beginPath(); g.arc(24, 23, 7, 0, 7); g.fill(); });
}
