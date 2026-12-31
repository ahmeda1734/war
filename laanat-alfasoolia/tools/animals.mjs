// The cast of «لعنة الفاصولية», carved here from soft shapes: node tools/animals.mjs [name ...]
// Every animal: seat at 0, nose towards +Z (the pot), bottom towards -Z (the water), 1 unit = 1 metre.
import { sculpt, E, C, T, lumps, noise, smooth, clamp } from './sculpt.mjs';

const OUT = new URL('../public/models/', import.meta.url).pathname;
const M = { mirror: true };
const BONES = {
  root: [null, 0, 0, 0], belly: ['root', 0, 0.4, -0.02], butt: ['root', 0, 0.36, -0.34], chest: ['root', 0, 0.46, 0.3], neck: ['chest', 0, 0.66, 0.4], head: ['neck', 0, 0.94, 0.48],
  tail1: ['butt', 0, 0.62, -0.72], tail2: ['tail1', 0, 0.82, -0.86], earL: ['head', 0.2, 1.2, 0.46], earR: ['head', -0.2, 1.2, 0.46],
  armL: ['chest', 0.25, 0.42, 0.44], armR: ['chest', -0.25, 0.42, 0.44], legL: ['root', 0.4, 0.3, -0.16], legR: ['root', -0.4, 0.3, -0.16],
};
/** the body all of them share: a big soft bottom, a round belly, short legs that hold on to the ring */
const body = ({ coat, foot, under = coat, w = 1, cheek = 1, paint = 1, arm = 1 }) => [
  E([0, 0.43, -0.04], [0.47 * w, 0.42, 0.5], { bone: 'belly', color: coat, coat: paint, k: 0.2 }),
  E([0.235 * cheek, 0.4, -0.45], [0.375 * cheek, 0.43 * cheek, 0.42 * cheek], { ...M, bone: 'butt', color: coat, coat: paint, k: 0.055, soft: 0.05 }),
  E([0, 0.5, 0.3], [0.36 * w, 0.37, 0.33], { bone: 'chest', color: under, coat: under === coat ? paint : 0, k: 0.2 }),
  C([0.4, 0.3, -0.16], [0.63, 0.08, 0.06], 0.19, 0.125, { ...M, bone: 'legL', color: coat, coat: paint, k: 0.1 }),
  E([0.68, 0.01, 0.17], [0.125, 0.105, 0.18], { ...M, bone: 'legL', color: foot, k: 0.05 }),
  C([0.25, 0.42, 0.44], [0.29, 0.1, 0.62], 0.13 * arm, 0.1 * arm, { ...M, bone: 'armL', color: coat, coat: paint, k: 0.08 }),
  E([0.29, 0.03, 0.67], [0.115, 0.1, 0.145], { ...M, bone: 'armL', color: foot, k: 0.04 }),
];
/** the head and all on it, larger: points move away from the neck */
const HEAD = [0, 0.92, 0.46], far = (p, f) => p.map((v, i) => HEAD[i] + (v - HEAD[i]) * f);
function bigHead(a, f, eye = f) {
  const on = (b) => /^(head|ear)/.test(b ?? '');
  return { ...a,
    parts: a.parts.map((s) => (!on(s.bone) ? s : { ...s, ...(s.c && { c: far(s.c, f), r: s.r.map((v) => v * f) }), ...(s.a && { a: far(s.a, f), b: far(s.b, f), r1: s.r1 * f, r2: s.r2 * f }), ...(s.points && { points: s.points.map((q) => far(q, f)), radii: s.radii.map((v) => v * f) }) })),
    bones: Object.fromEntries(Object.entries(a.bones).map(([n, [q, ...at]]) => [n, [q, ...(on(n) && n !== 'head' ? far(at, f) : at)]])),
    marks: Object.fromEntries(Object.entries(a.marks).map(([n, [q, x, y, z, r]]) => [n, on(q) ? [q, ...far([x, y, z], f), r * eye] : [q, x, y, z, r]])) };
}
const hot = (x, y, z) => smooth(-0.3, -0.66, z) * smooth(0.02, 0.2, y);
const VENT = { vent: ['butt', 0, 0.4, -0.86] };

export const CAST = {
  sheep: () => { // الطلي: an Awassi, white wool, brown head, and the famous fat tail
    const wool = '#f6efe0', face = '#a8623a', dark = '#6d3d27', W = { wool: 1 };
    const b = body({ coat: wool, foot: '#4a3029' }).map((s) => (s.color === wool && s.kind === 'E' ? { ...s, ...W } : s.color === wool ? { ...s, color: face, coat: 0 } : s));
    return {
      parts: [...b,
        E([0, 0.5, -0.86], [0.27, 0.23, 0.17], { bone: 'tail1', color: wool, coat: 1, k: 0.06, wool: 1 }), // لية
        C([0, 0.62, 0.38], [0, 0.94, 0.5], 0.26, 0.24, { bone: 'neck', color: wool, coat: 1, k: 0.12, wool: 1 }),
        E([0, 1.04, 0.58], [0.225, 0.235, 0.27], { bone: 'head', color: face, k: 0.06 }),
        E([0, 0.98, 0.83], [0.165, 0.145, 0.17], { bone: 'head', color: '#c98a5c', k: 0.09 }),
        E([0, 1.26, 0.44], [0.24, 0.16, 0.22], { bone: 'head', color: wool, coat: 1, k: 0.05, wool: 1 }),
        C([0.19, 1.09, 0.5], [0.47, 1.0, 0.44], 0.055, 0.095, { ...M, bone: 'earL', color: dark, k: 0.03, flat: 0.5, normal: [0, 0.5, 0.86] }),
        E([0.06, 1.0, 0.985], [0.028, 0.022, 0.02], { ...M, bone: 'head', color: '#3b211a', k: 0.01 })],
      bones: { ...BONES, tail1: ['butt', 0, 0.5, -0.72], tail2: ['tail1', 0, 0.42, -0.9] },
      marks: { ...VENT, eyeL: ['head', 0.125, 1.13, 0.76, 0.105], eyeR: ['head', -0.125, 1.13, 0.76, 0.105] },
      bump: (x, y, z, d, s) => (s?.wool ? (lumps(x * 4.6 + 9, y * 4.6, z * 4.6) - 0.52) * 0.24 : 0), triangles: 4200,
    };
  },
  buffalo: () => { // الجاموس: marsh water buffalo, slate coat, horns swept back
    const coat = '#4b5263', dark = '#2c303b', muzzle = '#a7a4ab', horn = '#cbb89a';
    return {
      parts: [...body({ coat, foot: dark, w: 1.12, cheek: 1.1, arm: 1.15 }),
        T([[0, 0.62, -0.78], [0, 0.6, -0.97], [0, 0.4, -1.06]], [0.05, 0.04, 0.04], { bone: 'tail1', color: coat, coat: 1, k: 0.05 }),
        E([0, 0.33, -1.07], [0.075, 0.12, 0.075], { bone: 'tail2', color: dark, k: 0.03 }),
        C([0, 0.6, 0.36], [0, 0.9, 0.5], 0.33, 0.27, { bone: 'neck', color: coat, coat: 1, k: 0.18 }),
        E([0, 1.02, 0.56], [0.3, 0.25, 0.27], { bone: 'head', color: coat, coat: 1, k: 0.1 }),
        E([0, 0.93, 0.84], [0.235, 0.165, 0.19], { bone: 'head', color: muzzle, k: 0.07 }),
        E([0.09, 0.98, 1.0], [0.04, 0.032, 0.03], { ...M, bone: 'head', color: '#53505a', k: 0.012 }),
        T([[0.17, 1.2, 0.46], [0.42, 1.24, 0.36], [0.62, 1.2, 0.16], [0.6, 1.24, -0.06], [0.46, 1.32, -0.18]], [0.095, 0.095, 0.08, 0.055, 0.018], { ...M, bone: 'head', color: horn, k: 0.03 }),
        E([0, 1.24, 0.5], [0.13, 0.085, 0.13], { bone: 'head', color: dark, k: 0.05 }),
        C([0.27, 1.07, 0.5], [0.52, 1.0, 0.5], 0.055, 0.08, { ...M, bone: 'earL', color: coat, coat: 1, k: 0.03, flat: 0.5, normal: [0, 0.4, 0.92] })],
      bones: { ...BONES, tail1: ['butt', 0, 0.62, -0.78], tail2: ['tail1', 0, 0.5, -1.03], earL: ['head', 0.27, 1.07, 0.5], earR: ['head', -0.27, 1.07, 0.5] },
      marks: { ...VENT, vent: ['butt', 0, 0.36, -0.9], eyeL: ['head', 0.155, 1.12, 0.745, 0.108], eyeR: ['head', -0.155, 1.12, 0.745, 0.108] }, triangles: 3600,
    };
  },
  donkey: () => { // المطي: long ears, pale nose, an offended look
    const coat = '#9aa0ad', pale = '#efe9df', dark = '#4d4a55';
    return {
      parts: [...body({ coat, foot: dark, under: coat, w: 0.96 }),
        T([[0, 0.66, -0.74], [0, 0.66, -0.92], [0, 0.46, -1.0]], [0.045, 0.035, 0.035], { bone: 'tail1', color: coat, coat: 1, k: 0.05 }),
        E([0, 0.36, -1.0], [0.07, 0.13, 0.07], { bone: 'tail2', color: dark, k: 0.03 }),
        C([0, 0.62, 0.36], [0, 0.98, 0.46], 0.25, 0.21, { bone: 'neck', color: coat, coat: 1, k: 0.14 }),
        E([0, 1.1, 0.52], [0.23, 0.235, 0.25], { bone: 'head', color: coat, coat: 1, k: 0.08 }),
        C([0, 1.02, 0.66], [0, 0.9, 0.92], 0.17, 0.165, { bone: 'head', color: coat, coat: 1, k: 0.08 }),
        E([0, 0.885, 0.97], [0.185, 0.15, 0.14], { bone: 'head', color: pale, k: 0.05 }),
        E([0.07, 0.925, 1.09], [0.033, 0.028, 0.02], { ...M, bone: 'head', color: '#5d5660', k: 0.01 }),
        T([[0.11, 1.28, 0.44], [0.2, 1.56, 0.38], [0.27, 1.84, 0.36]], [0.07, 0.125, 0.03], { ...M, bone: 'earL', color: coat, coat: 1, k: 0.03, flat: 0.45, normal: [-0.3, 0.1, 0.95] }),
        T([[0.125, 1.36, 0.475], [0.2, 1.56, 0.43], [0.255, 1.76, 0.4]], [0.03, 0.075, 0.012], { ...M, bone: 'earL', color: '#e7a9a0', k: 0.01, flat: 0.45, normal: [-0.3, 0.1, 0.95] }),
        T([[0, 1.36, 0.42], [0, 1.18, 0.24], [0, 0.9, 0.16], [0, 0.78, 0.02]], [0.07, 0.08, 0.075, 0.04], { bone: 'neck', color: dark, k: 0.03, flat: 0.55, normal: [1, 0, 0] })],
      bones: { ...BONES, tail1: ['butt', 0, 0.66, -0.74], tail2: ['tail1', 0, 0.56, -0.97], earL: ['head', 0.11, 1.28, 0.44], earR: ['head', -0.11, 1.28, 0.44] },
      marks: { ...VENT, eyeL: ['head', 0.135, 1.17, 0.68, 0.112], eyeR: ['head', -0.135, 1.17, 0.68, 0.112] }, triangles: 3800,
    };
  },
  dog: () => { // الچلب: sandy street dog, white snout, a rudder of a tail
    const coat = '#e0924a', pale = '#fff3df', dark = '#6b4028';
    return {
      parts: [...body({ coat, foot: pale, under: pale }),
        T([[0, 0.66, -0.72], [0, 0.92, -0.86], [0.03, 1.14, -0.8], [0.05, 1.2, -0.62]], [0.075, 0.085, 0.08, 0.035], { bone: 'tail1', color: coat, coat: 1, k: 0.05 }),
        C([0, 0.62, 0.36], [0, 0.94, 0.48], 0.26, 0.23, { bone: 'neck', color: coat, coat: 1, k: 0.14 }),
        E([0, 1.08, 0.52], [0.29, 0.265, 0.27], { bone: 'head', color: coat, coat: 1, k: 0.08 }),
        E([0, 0.985, 0.81], [0.165, 0.135, 0.19], { bone: 'head', color: pale, k: 0.07 }),
        E([0, 1.06, 0.985], [0.075, 0.055, 0.05], { bone: 'head', color: '#2b2025', k: 0.015 }),
        T([[0.22, 1.27, 0.46], [0.38, 1.24, 0.5], [0.44, 1.02, 0.56]], [0.075, 0.105, 0.075], { ...M, bone: 'earL', color: dark, k: 0.03, flat: 0.5, normal: [0.75, 0.2, 0.62] })],
      bones: { ...BONES, tail1: ['butt', 0, 0.66, -0.72], tail2: ['tail1', 0.01, 0.98, -0.86], earL: ['head', 0.24, 1.27, 0.46], earR: ['head', -0.24, 1.27, 0.46] },
      marks: { ...VENT, eyeL: ['head', 0.13, 1.145, 0.745, 0.11], eyeR: ['head', -0.13, 1.145, 0.745, 0.11] }, triangles: 3600,
    };
  },
  cat: () => { // البزونة: orange tabby, round cheeks, a tail like a question mark
    const coat = '#f09a3e', pale = '#fff1dc', stripe = '#c2661f';
    return {
      parts: [...body({ coat, foot: pale, under: pale, w: 0.94, cheek: 0.98, arm: 0.9 }),
        T([[0, 0.66, -0.7], [0, 0.98, -0.92], [0.04, 1.28, -0.86], [0.1, 1.42, -0.62], [0.16, 1.32, -0.46]], [0.075, 0.075, 0.075, 0.07, 0.05], { bone: 'tail1', color: coat, coat: 1, k: 0.05 }),
        C([0, 0.62, 0.36], [0, 0.94, 0.48], 0.24, 0.22, { bone: 'neck', color: coat, coat: 1, k: 0.14 }),
        E([0, 1.08, 0.52], [0.315, 0.265, 0.265], { bone: 'head', color: coat, coat: 1, k: 0.08 }),
        E([0.08, 0.985, 0.75], [0.105, 0.085, 0.085], { ...M, bone: 'head', color: pale, k: 0.035 }),
        E([0, 1.035, 0.835], [0.04, 0.03, 0.03], { bone: 'head', color: '#e2707a', k: 0.01 }),
        T([[0.2, 1.24, 0.5], [0.25, 1.38, 0.49], [0.29, 1.5, 0.48]], [0.12, 0.08, 0.016], { ...M, bone: 'earL', color: coat, coat: 1, k: 0.03, flat: 0.5, normal: [-0.2, 0.1, 0.97] }),
        T([[0.205, 1.28, 0.54], [0.25, 1.38, 0.525], [0.28, 1.46, 0.51]], [0.07, 0.045, 0.01], { ...M, bone: 'earL', color: '#f2a7a0', k: 0.01, flat: 0.5, normal: [-0.2, 0.1, 0.97] })],
      bones: { ...BONES, tail1: ['butt', 0, 0.66, -0.7], tail2: ['tail1', 0.03, 1.16, -0.9], earL: ['head', 0.2, 1.24, 0.5], earR: ['head', -0.2, 1.24, 0.5] },
      marks: { ...VENT, eyeL: ['head', 0.135, 1.13, 0.715, 0.112], eyeR: ['head', -0.135, 1.13, 0.715, 0.112] }, triangles: 3800,
      paint: (x, y, z, n, s, c, coat) => { // tabby stripes on the back, the head and the tail
        if (coat < 0.6) return null; const back = smooth(0.1, 0.6, n[1]) + (s.bone === 'tail1' ? 1 : 0);
        const w = s.bone === 'head' || s.bone === 'earL' ? Math.sin(x * 34) * smooth(1.18, 1.26, y) * smooth(0.62, 0.5, z) : s.bone === 'tail1' ? Math.sin((y + z) * 26) : Math.sin(z * 24 + Math.abs(x) * 5);
        return { color: stripe, amount: 0.75 * clamp(back) * smooth(0.35, 0.75, w), coat };
      },
    };
  },
  jackal: () => { // الواوي: thin nose, tall ears, black saddle, a sly look
    const coat = '#cf9a55', pale = '#f4e4c4', dark = '#40352f';
    return {
      parts: [...body({ coat, foot: dark, under: pale, w: 0.92, cheek: 0.96, arm: 0.9 }),
        T([[0, 0.6, -0.72], [0, 0.72, -0.98], [0, 0.62, -1.26], [0, 0.42, -1.4]], [0.07, 0.15, 0.16, 0.05], { bone: 'tail1', color: coat, coat: 1, k: 0.05 }),
        E([0, 0.46, -1.385], [0.1, 0.12, 0.1], { bone: 'tail2', color: dark, k: 0.05 }),
        C([0, 0.62, 0.36], [0, 0.94, 0.47], 0.24, 0.21, { bone: 'neck', color: coat, coat: 1, k: 0.14 }),
        E([0, 1.07, 0.5], [0.27, 0.235, 0.25], { bone: 'head', color: coat, coat: 1, k: 0.08 }),
        E([0.14, 1.0, 0.62], [0.13, 0.12, 0.13], { ...M, bone: 'head', color: pale, k: 0.05 }),
        C([0, 1.02, 0.7], [0, 0.965, 0.99], 0.125, 0.06, { bone: 'head', color: coat, coat: 1, k: 0.07 }),
        E([0, 0.985, 1.045], [0.052, 0.045, 0.045], { bone: 'head', color: '#201a1c', k: 0.015 }),
        T([[0.16, 1.22, 0.46], [0.23, 1.44, 0.44], [0.285, 1.66, 0.44]], [0.105, 0.105, 0.018], { ...M, bone: 'earL', color: coat, coat: 1, k: 0.03, flat: 0.45, normal: [-0.25, 0.1, 0.96] }),
        T([[0.17, 1.28, 0.5], [0.23, 1.44, 0.485], [0.27, 1.58, 0.475]], [0.055, 0.062, 0.012], { ...M, bone: 'earL', color: dark, k: 0.01, flat: 0.45, normal: [-0.25, 0.1, 0.96] })],
      bones: { ...BONES, tail1: ['butt', 0, 0.6, -0.72], tail2: ['tail1', 0, 0.7, -1.1], earL: ['head', 0.16, 1.22, 0.46], earR: ['head', -0.16, 1.22, 0.46] },
      marks: { ...VENT, eyeL: ['head', 0.125, 1.125, 0.68, 0.1], eyeR: ['head', -0.125, 1.125, 0.68, 0.1] }, triangles: 3800,
      paint: (x, y, z, n, s, c, coat) => (coat > 0.6 && /butt|belly|neck/.test(s.bone) ? { color: dark, amount: 0.85 * smooth(0.45, 0.85, n[1] + 0.12 * noise(x * 9, y * 9, z * 9)), coat: coat * 0.5 } : null),
    };
  },
  horse: () => { // الحصان: chestnut, white blaze, black mane, a big proud tail
    const coat = '#a4582f', dark = '#2e2226', pale = '#fbf0e2';
    return {
      parts: [...body({ coat, foot: dark, w: 1, cheek: 1.04 }),
        T([[0, 0.68, -0.74], [0, 0.86, -0.96], [0, 0.7, -1.2], [0, 0.36, -1.28]], [0.07, 0.115, 0.14, 0.05], { bone: 'tail1', color: dark, k: 0.05 }),
        C([0, 0.62, 0.34], [0, 1.02, 0.46], 0.27, 0.215, { bone: 'neck', color: coat, coat: 1, k: 0.15 }),
        E([0, 1.12, 0.52], [0.225, 0.235, 0.24], { bone: 'head', color: coat, coat: 1, k: 0.08 }),
        C([0, 1.05, 0.66], [0, 0.9, 0.95], 0.165, 0.14, { bone: 'head', color: coat, coat: 1, k: 0.08 }),
        E([0, 0.875, 1.0], [0.155, 0.13, 0.115], { bone: 'head', color: '#5b3527', k: 0.05 }),
        E([0.07, 0.91, 1.085], [0.032, 0.028, 0.022], { ...M, bone: 'head', color: '#2a1a18', k: 0.01 }),
        T([[0.12, 1.29, 0.45], [0.15, 1.4, 0.44], [0.17, 1.5, 0.44]], [0.06, 0.06, 0.014], { ...M, bone: 'earL', color: coat, coat: 1, k: 0.03, flat: 0.55, normal: [-0.2, 0.1, 0.97] }),
        T([[0, 1.24, 0.66], [0, 1.36, 0.46], [0, 1.22, 0.24], [0, 0.98, 0.14], [0, 0.8, 0.02]], [0.07, 0.115, 0.12, 0.11, 0.05], { bone: 'neck', color: dark, k: 0.03, flat: 0.75, normal: [1, 0, 0] })],
      bones: { ...BONES, tail1: ['butt', 0, 0.68, -0.74], tail2: ['tail1', 0, 0.8, -1.08], earL: ['head', 0.12, 1.29, 0.45], earR: ['head', -0.12, 1.29, 0.45] },
      marks: { ...VENT, eyeL: ['head', 0.14, 1.165, 0.68, 0.106], eyeR: ['head', -0.14, 1.165, 0.68, 0.106] }, triangles: 3800,
      paint: (x, y, z, n, s) => (s.bone === 'head' && Math.abs(x) < 0.07 && z > 0.62 && z < 0.98 ? { color: pale, amount: smooth(0.065, 0.035, Math.abs(x)) * smooth(0.4, 0.7, n[1] + n[2] * 0.6), coat: 0 } : null),
    };
  },
  duck: () => { // البطة: the aunties, and later «أم خالاتها» herself
    const coat = '#fff3d2', bill = '#f58a2c', wing = '#f1d9a0';
    return {
      parts: [
        E([0, 0.36, -0.05], [0.4, 0.34, 0.52], { bone: 'belly', color: coat, coat: 1, k: 0.16 }),
        E([0.17, 0.4, -0.42], [0.27, 0.31, 0.32], { ...M, bone: 'butt', color: coat, coat: 1, k: 0.05, soft: 0.05 }),
        E([0, 0.42, 0.3], [0.31, 0.32, 0.3], { bone: 'chest', color: coat, coat: 1, k: 0.18 }),
        T([[0, 0.62, -0.62], [0, 0.78, -0.8], [0, 0.92, -0.84]], [0.13, 0.085, 0.02], { bone: 'tail1', color: coat, coat: 1, k: 0.07 }),
        E([0.41, 0.42, -0.08], [0.085, 0.2, 0.36], { ...M, bone: 'armL', color: wing, coat: 0.7, k: 0.03, turn: [14, 8, 0] }),
        C([0, 0.56, 0.34], [0, 0.92, 0.42], 0.19, 0.165, { bone: 'neck', color: coat, coat: 1, k: 0.12 }),
        E([0, 1.06, 0.46], [0.235, 0.225, 0.235], { bone: 'head', color: coat, coat: 1, k: 0.07 }),
        E([0, 1.0, 0.76], [0.15, 0.052, 0.17], { bone: 'head', color: bill, k: 0.03, turn: [6, 0, 0] }),
        E([0, 0.95, 0.72], [0.12, 0.04, 0.12], { bone: 'head', color: '#d96b1c', k: 0.01 }),
        T([[0, 1.27, 0.46], [0, 1.4, 0.4], [0.02, 1.44, 0.28]], [0.045, 0.035, 0.012], { bone: 'head', color: coat, coat: 1, k: 0.03 }),
        E([0.2, 0.0, 0.18], [0.12, 0.05, 0.17], { ...M, bone: 'legL', color: bill, k: 0.02 })],
      bones: { ...BONES, belly: ['root', 0, 0.34, 0], tail1: ['butt', 0, 0.62, -0.6], tail2: ['tail1', 0, 0.78, -0.8], armL: ['chest', 0.34, 0.5, 0.18], armR: ['chest', -0.34, 0.5, 0.18], earL: ['head', 0, 1.3, 0.44], earR: ['head', 0, 1.3, 0.44], legL: ['root', 0.2, 0.05, 0.1], legR: ['root', -0.2, 0.05, 0.1] },
      marks: { vent: ['butt', 0, 0.42, -0.74], eyeL: ['head', 0.125, 1.12, 0.62, 0.092], eyeR: ['head', -0.125, 1.12, 0.62, 0.092] }, triangles: 2600,
    };
  },
};
const HEADS = { sheep: [1.22, 1.3], buffalo: [1.06, 1.28], donkey: [1.1, 1.26], dog: [1.12, 1.24], cat: [1.12, 1.24], jackal: [1.12, 1.26], horse: [1.12, 1.26], duck: [1.1, 1.2] };

const wanted = process.argv.slice(2);
for (const [name, make] of Object.entries(CAST)) if (!wanted.length || wanted.includes(name)) await sculpt(`${OUT}${name}.glb`, { hot, ...bigHead(make(), ...HEADS[name]) });
