declare module '*.css';
declare module 'n8ao' { import type { Pass } from 'postprocessing'; import type { Camera, Color, Scene } from 'three'; export class N8AOPostPass extends Pass { constructor(s: Scene, c: Camera, w: number, h: number); configuration: { aoRadius: number; distanceFalloff: number; intensity: number; halfRes: boolean; transparencyAware: boolean; color: Color } } }
declare const __FILES__: string; // vite.config.ts
