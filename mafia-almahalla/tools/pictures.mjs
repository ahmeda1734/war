// Draws the pictures that have to be files: the one in a shared link, and the sign on a phone's home screen.
//   node tools/pictures.mjs [folder]     (needs playwright; the results are in public/ and belong in git)
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { readFileSync, writeFileSync } from 'node:fs';
import { face, item, logo } from '../public/js/art/look.js';

const { chromium } = createRequire(`${process.cwd()}/`)('playwright');
const pub = fileURLToPath(new URL('../public/', import.meta.url)), out = process.argv[2] ? `${process.argv[2]}/` : pub;

/** One of the faces as a piece of a larger picture. The names of its colours are made its own. */
let n = 0;
const part = (svg, x, y, size) => {
  const id = `p${n++}`, box = svg.match(/viewBox="([^"]+)"/)[1];
  return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="${box}" overflow="visible">${svg.replace(/^<svg[^>]*>|<\/svg>$/g, '').replace(/id="/g, `id="${id}`).replace(/url\(#/g, `url(#${id}`).replace(/href="#/g, `href="#${id}`)}</svg>`;
};
/** The sign of the game on a phone: the man with the hat before the ring of the first page. It fills the square to its corners, because every phone cuts its own shape out of it.
 *  `size` of the man in a hundred: smaller where a phone may cut away a fifth on every side. */
const sign = size => {
  const stops = list => list.map(([at, c, a = 1]) => `<stop offset="${at}" stop-color="${c}" stop-opacity="${a}"/>`).join(''), k = size / 113, r = 41.5 * k;
  const half = (id, c, left) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${50 - 13 * k}" x2="${50 + 13 * k}" y1="0" y2="0">${stops(left ? [[0, c], [.5, c], [1, c, 0]] : [[0, c, 0], [.5, c], [1, c]])}</linearGradient>`;
  const blur = (id, by) => `<filter id="${id}" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="${by * k}"/></filter>`;
  const ring = (colours, width, glow) => colours.map(c => `<circle cx="50" cy="49" r="${r}" stroke="url(#${c})" stroke-width="${width * k}"${glow ? ` filter="url(#${glow})"` : ''}/>`).join(''), tube = ['neon', 'fire'];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="sky" gradientUnits="userSpaceOnUse" cx="50" cy="42" r="78">${stops([[0, '#6FD6CB'], [.4, '#2F7A74'], [1, '#0B2224']])}</radialGradient>${half('fire', '#FF3D1C', 1)}${half('neon', '#5CF5DF')}${half('hot', '#FFD3BF', 1)}${half('cold', '#F1FFFC')}${blur('wide', 4.6)}${blur('near', 1.6)}<filter id="under" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="1.2" stdDeviation="2.2" flood-color="#0B2224" flood-opacity=".55"/></filter></defs>
<rect width="100" height="100" fill="url(#sky)"/><g fill="none"><g opacity=".62">${ring(tube, 11.4, 'wide')}</g>${ring(tube, 5.7, 'near')}${ring(tube, 4.4)}<g opacity=".85">${ring(['cold', 'hot'], 1.3)}</g></g><g filter="url(#under)">${part(face('1000', { bare: true }), 50 - size / 2, 61.5 - size / 2, size)}</g></svg>`;
};
writeFileSync(`${out}icon.svg`, `${sign(113)}\n`);

const font = readFileSync(`${pub}fonts/alexandria-arabic-700.woff2`).toString('base64');
const browser = await chromium.launch();
const shot = async (file, width, height, body, how = {}) => {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(`<html dir="rtl"><style>@font-face{font-family:A;font-weight:700;src:url(data:font/woff2;base64,${font})}*{margin:0}body{overflow:hidden;background:#143B3B}svg{display:block}i{position:absolute}i>svg{width:100%;height:auto;overflow:visible}</style>${body}`);
  await page.evaluate(() => document.fonts.load('700 40px A', 'مافيا').then(() => document.fonts.ready));
  await page.screenshot({ path: out + file, ...how });
  await page.close();
};
// iPhone, Android, and the one Android cuts into a circle
for (const [file, px, size] of [['icon.png', 180, 113], ['icon-192.png', 192, 113], ['icon-512.png', 512, 113], ['icon-mask.png', 512, 88]]) await shot(file, px, px, `<div style="width:${px}px">${sign(size)}</div>`);
const at = (svg, left, top, width, turn = 0) => `<i style="left:${left}px;top:${top}px;width:${width}px;transform:rotate(${turn}deg)">${svg}</i>`;
await shot('og.jpg', 1200, 630, `<div dir="ltr" style="position:fixed;inset:0;overflow:hidden;background:radial-gradient(circle at 30% 52%,#fff,#CFF5F0 24%,#86DAD1 56%,#3C8A82)">
  <b style="position:absolute;left:102px;top:62px;width:540px;height:540px;box-sizing:border-box;border-radius:50%;border:9px solid #5CF5DF;box-shadow:0 0 14px #5CF5DF,0 0 60px rgba(92,245,223,.75),inset 0 0 50px rgba(92,245,223,.5);background:linear-gradient(160deg,rgba(255,255,255,.7),rgba(82,171,160,.55))"></b>
  <b style="position:absolute;left:42px;top:2px;width:660px;height:660px;background:radial-gradient(circle closest-side,transparent calc(100% - 112px),rgba(255,74,36,.55) calc(100% - 70px),#FF3D1C calc(100% - 69px) calc(100% - 60px),rgba(255,74,36,.6) calc(100% - 59px),transparent calc(100% - 20px));-webkit-mask:linear-gradient(100deg,#000 43%,transparent 57%);mask:linear-gradient(100deg,#000 43%,transparent 57%)"></b>
  ${at(face('3474', { bare: true }), 14, 306, 336)}${at(face('7906', { bare: true, marks: ['slipper'] }), 398, 306, 336)}${at(face('1000', { bare: true }), 152, 206, 440)}
  ${at(item('knife'), 34, 60, 120, 38)}${at(item('slipper'), 590, 70, 130, -20)}
  ${at(logo(), 700, 96, 450)}
  <p dir="rtl" style="position:absolute;left:700px;width:450px;top:470px;font:700 38px/1.3 A;text-align:center;color:#0B2224">نام وعينك مفتوحة</p></div>`, { type: 'jpeg', quality: 86 });
await browser.close();
