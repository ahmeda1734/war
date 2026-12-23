// The view: the square map seen from its corner. A tile is a diamond 92 wide and 60 high.
export const HW = 46, HH = 30;
/** screen pixels per tile of height */
export const ZH = 49;
export const wx = (x: number, y: number): number => (x - y) * HW;
export const wy = (x: number, y: number): number => (x + y) * HH;
export const tx = (X: number, Y: number): number => (X / HW + Y / HH) / 2;
export const ty = (X: number, Y: number): number => (Y / HH - X / HW) / 2;
export interface Rect { x0: number; y0: number; x1: number; y1: number }
