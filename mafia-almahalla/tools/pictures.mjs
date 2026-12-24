// Draws the pictures that have to be files: the one in a shared link, and the sign on a phone's home screen.
//   node tools/pictures.mjs        (needs playwright; the results are in public/ and belong in git)
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { alley, cat } from '../public/js/art/town.js';
import { readFileSync, writeFileSync } from 'node:fs';

const { chromium } = createRequire(`${process.cwd()}/`)('playwright');
const pub = fileURLToPath(new URL('../public/', import.meta.url));
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#7A1D22"/>${cat('#E0323B')}</svg>`;
writeFileSync(`${pub}icon.svg`, `${icon}\n`);

const font = readFileSync(`${pub}fonts/lalezar-arabic.woff2`).toString('base64');
const browser = await chromium.launch();
const shot = async (file, width, height, body) => {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(`<html dir="rtl"><style>@font-face{font-family:L;src:url(data:font/woff2;base64,${font})}*{margin:0}body{background:#08080D;overflow:hidden}</style>${body}`);
  await page.evaluate(() => document.fonts.load('80px L', 'مافيا').then(() => document.fonts.ready));
  await page.screenshot({ path: pub + file });
  await page.close();
};
await shot('icon.png', 180, 180, `<div style="width:180px">${icon}</div>`);
await shot('og.png', 1200, 630, `<div dir="ltr" style="position:fixed;inset:0;overflow:hidden">
  <svg viewBox="0 292 400 210" preserveAspectRatio="xMidYMid slice" style="position:absolute;left:-290px;top:0;width:1200px;height:630px">${alley()}</svg>
  <div style="position:absolute;inset:0;background:linear-gradient(90deg,transparent 38%,#08080D 72%)"></div>
  <div dir="rtl" style="position:absolute;left:600px;width:560px;top:70px;font-family:L;text-align:center;line-height:.86;color:#F3E9D4"><div style="font-size:236px">مافيا</div><div style="font-size:150px;color:#E0323B">المحلة</div><div style="font-size:42px;line-height:1.5;margin-top:22px">نام وعينك مفتوحة</div></div></div>`);
await browser.close();
