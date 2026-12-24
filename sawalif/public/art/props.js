// Things people hold and things that fly around.
import { C, E, F, G, INK, L, P, R } from './ink.js';

/** A closed hand; `up` bends the thumb the other way. */
export const fist = ([light, dark], x, y, s = 1, r = 0) => G(
  P('M-13-6C-14-14-4-17 3-15C12-14 16-8 15 1C14 10 7 14-1 13C-10 13-14 6-13-6Z', light, 3.4)
  + L('M-5-14C-7-9-7-5-5-2M3-15C1-10 1-6 3-3M10-12C8-8 8-4 10-2', 2.6) + F('M-11 4C-6 10 8 11 13 4 11 12 5 13-1 13-7 13-11 10-11 4Z', dark, 'opacity=".5"'), x, y, s, r);

export const coin = G(C(0, 0, 13, '#E39A1C', 3.4) + C(-1, -1.6, 9.6, '#FFC93C', 0) + L('M-5 2C-5 5 5 5 5 1M-1-5V1M-6-3 -4-5', 2.6, '#B06E0C'), 0, 0);

/** The slipper: every mother's last word. */
export const slipper = (x = 0, y = 0, s = 1, r = 0) => G(
  P('M-34 5C-36-6-24-11-10-9C6-7 13-11 25-9C37-7 39 5 33 11C26 17-29 17-34 5Z', '#A63D2F', 3.4)
  + F('M-31 2C-31-6-22-8-10-6 5-4 13-8 25-6 34-4 35 3 31 6 25 10-28 10-31 2Z', '#EE8A5A')
  + L('M-14 6C-11-15 10-22 18 3', 9.5) + L('M-14 6C-11-15 10-22 18 3', 5, '#2E63C9'), x, y, s, r);

export const pigeon = (x = 0, y = 0, s = 1, r = 0, c = '#E9E4EC') => G(
  P('M-20 8L-34 4 -30 12 -20 14C-12 22 6 22 14 12C20 6 20-2 20-8C24-9 27-7 30-5L25-12C22-20 10-20 8-11C6-4-4-6-12-2C-17 0-20 4-20 8Z', c, 3.2)
  + F('M-14 6C-8-1 4-1 9 5 5 13-8 14-14 6Z', '#B9B2BF') + F('M9-9C10-3 16-1 20-4L20-9Z', '#19B3A6') + C(17, -13, 1.9, INK, 0) + F('M25-12L31-9 25-8Z', '#F6B52E')
  + L('M-3 19V26M6 18V25M-6 26H0M3 25H9', 2.6, '#E8304F'), x, y, s, r);

export const bolt = (x = 0, y = 0, s = 1, r = 0) => G(P('M2-14L-9 2H-1L-4 14 9-3H1Z', '#FFE27A', 3), x, y, s, r);

/** Banknotes held like a fan. */
export const notes = (x = 0, y = 0, s = 1, r = 0) => G([-34, -12, 10, 32].map((a, i) => G(R(-9, -36, 18, 34, 2.5, i % 2 ? '#7BC08A' : '#5CAB72', 3) + C(0, -20, 4.6, '#CFEBD2', 0) + L('M-4-31H4', 2, '#CFEBD2'), 0, 0, 1, a)).join(''), x, y, s, r);

export const phone = (x = 0, y = 0, s = 1, r = 0) => G(R(-8, -17, 16, 34, 4, INK, 3) + R(-5, -12, 10, 20, 1.5, '#7FD6F7', 0) + C(0, 12.5, 1.6, '#fff', 0), x, y, s, r);

export const cat = (x = 0, y = 0, s = 1) => G(
  P('M-16 24C-20 6-16-4-12-8L-14-22-4-15H5L14-22 13-8C18-2 20 8 17 24Z', '#3A3342', 3.2)
  + E(-5, -5, 3.4, 4, '#FFE27A', 0) + E(6, -5, 3.4, 4, '#FFE27A', 0) + E(-5, -4, 1.2, 3, INK, 0) + E(6, -4, 1.2, 3, INK, 0) + F('M-1.500 1H2.500L.5 3Z', '#FF9CC2')
  + L('M16 22C28 20 30 8 25 2', 5.5, '#3A3342'), x, y, s);
