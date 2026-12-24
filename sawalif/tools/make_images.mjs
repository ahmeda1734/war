// Draws the home-screen icons and the picture chat apps show under an invite link, from the game's own art.
// Needs Playwright with Chromium; run it again only after changing faces.js or logo.js:
//   node tools/make_images.mjs
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { startServer } from '../server/index.js';

let playwright;
try { playwright = createRequire(import.meta.url)('playwright'); } catch { playwright = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const srv = await startServer({}), browser = await playwright.chromium.launch();

async function draw(name, w, h, make, scale = 1) {
  const page = await browser.newPage({ viewport: { width: w / scale, height: h / scale }, deviceScaleFactor: scale });
  await page.goto(`http://localhost:${srv.port}/`);
  await page.waitForSelector('.home');
  await page.evaluate(make);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
  writeFileSync(new URL(`../public/img/${name}`, import.meta.url), await page.screenshot({ type: 'png' }));
  await page.close();
}

/** The liar himself. The whole nose has to fit, up to its red tip: cut off, it reads as a branch. */
async function icon() {
  const base = document.querySelector('script[type=module]').src.replace(/js\/main\.js.*/, '');
  const { head } = await import(`${base}art/logo.js`);
  document.body.innerHTML = `<div style="position:fixed;inset:0;background:#FFD93D;overflow:hidden"><div style="position:absolute;width:78%;left:30%;bottom:-5%">${head('smug', 4)}</div></div>`;
}

/** Whoever gets the link sees the sign, and what this street does to liars. */
async function share() {
  const base = document.querySelector('script[type=module]').src.replace(/js\/main\.js.*/, '');
  const { lockup } = await import(`${base}art/logo.js`), { face, nose } = await import(`${base}art/faces.js`), { hang, marks } = await import(`${base}art/hurt.js`);
  const crowd = [['kid', 'laugh', 0, '', '#FFA44F'], ['bibi', 'angry', 1, '', '#2EC4B6'], ['pajama', 'shock', 4, 'tk', '#FF8FC7'], ['curly', 'smug', 0, '', '#FFD93D'], ['driver', 'cry', 2, 'sse', '#62BDFF']];
  document.body.innerHTML = `<style>
    .share { position: fixed; inset: 0; background: #FFF8EC; color: #2D2A32; overflow: hidden; font-family: Marhey; }
    .share .lockup { position: absolute; width: 268px; height: auto; right: 22px; top: 12px; overflow: visible; }
    .share p { position: absolute; left: 24px; top: 36px; width: 270px; margin: 0; font: 700 26px/1.45 Marhey; text-align: center; }
    .share .row { position: absolute; inset: auto 14px 12px; display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; isolation: isolate; }
    .share .h { height: 104px; border-radius: 22px; background: var(--c); box-shadow: inset 0 -7px 0 rgba(45,42,50,.17); display: grid; place-items: end center; padding-bottom: 7px; }
    .share .f { position: relative; width: 88px; height: 88px; background: rgba(255,255,255,.5); border-radius: 60px 60px 8px 8px; }
    .share .f svg { position: absolute; inset: 0; overflow: visible; } .share .f svg:first-child { clip-path: inset(-60% -30% 0); } .share .f svg + svg { z-index: 2; }
  </style><div class="share">${lockup('smug')}<p>ورقتين مخفية، وخشم يفضحك. تعال اچذب ويانا!</p><div class="row">${crowd.map(([f, m, n, h, c]) => `<div class="h" style="--c:${c}"><div class="f"><svg viewBox="0 0 120 120">${face(f, m) + marks(f, h)}</svg><svg viewBox="0 0 120 120">${nose(f, n, false) + hang(f, h, n, false)}</svg></div></div>`).join('')}</div></div>`;
}

await Promise.all([
  draw('icon-512.png', 512, 512, icon), draw('icon-192.png', 192, 192, icon), draw('icon-180.png', 180, 180, icon),
  draw('share.png', 1200, 630, share, 2),
]);
await browser.close();
await srv.stop();
process.exit(0);
