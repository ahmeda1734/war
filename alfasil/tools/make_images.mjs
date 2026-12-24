// Draws the home-screen icons and the picture chat apps show under an invite link, from the game's
// own art. Needs Playwright with Chromium; run it again only after changing faces.js or brand.js:
//   node tools/make_images.mjs
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { startServer } from '../server/index.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const out = name => new URL(`../public/img/${name}`, import.meta.url);
const srv = await startServer({});
const browser = await chromium.launch();

async function draw(name, w, h, make, scale = 1) {
  const page = await browser.newPage({ viewport: { width: w / scale, height: h / scale }, deviceScaleFactor: scale });
  await page.goto(`http://localhost:${srv.port}/`);
  await page.waitForSelector('.home');
  await page.evaluate(make, page.url());
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
  writeFileSync(out(name), await page.screenshot({ type: 'png' }));
  await page.close();
}

/** Three bars stare at the pink one, which has lost its line. */
function icon() {
  const INK = '#2D2A32';
  const eye = (x, y, px, py, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x + px}" cy="${y + py}" r="${r * 0.52}" fill="${INK}"/>`;
  const bar = (x, h, c, d, i) => {
    const y = 400 - h, m = x + 38, e = y + 40;
    return `<rect x="${x}" y="${y + 9}" width="76" height="${h}" rx="25" fill="${d}"/><rect x="${x}" y="${y}" width="76" height="${h}" rx="25" fill="${c}"/>
      ${eye(m - 15, e, 5, 0, 13)}${eye(m + 15, e, 5, 0, 13)}
      <path d="M${m - 8} ${e + 27}h${16 + i * 2}" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`;
  };
  document.body.innerHTML = `<svg viewBox="0 0 512 512" style="position:fixed;inset:0;width:100vw;height:100vh;background:#7B61FF">
    ${bar(76, 112, '#FF6B6B', '#E04B52', 0)}${bar(164, 168, '#FFD93D', '#EDB51C', 1)}${bar(252, 224, '#2EC4B6', '#1C9E93', 2)}
    <g transform="rotate(11 392 300)"><rect x="350" y="137" width="86" height="262" rx="28" fill="#EA67AB"/><rect x="350" y="128" width="86" height="262" rx="28" fill="#FF8FC7"/>
      ${eye(376, 178, -5, 3, 16)}${eye(410, 178, -5, 3, 16)}
      <path d="M362 153l14-6M424 153l-14-6" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
      <path d="M376 214q5-9 11 0t11 0 11-1" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M437 120c9 14 12 18 12 25a12 12 0 0 1-24 0c0-7 3-11 12-25Z" fill="#7FD3FF"/></g>
  </svg>`;
}

/** Everybody has already thrown something at somebody, and the one with the sunglasses says nothing. */
async function share() {
  const base = document.querySelector('script[type=module]').src.replace(/main\.js.*/, '');
  const { svg } = await import(`${base}faces.js`);
  const { lockup } = await import(`${base}brand.js`);
  const crowd = [['4906', '', 'e'], ['1531', 'shock', 't'], ['0060', 'cool', ''], ['7208', 'dizzy', 's'], ['2542', 'angry', 'hss']];
  document.body.innerHTML = `<style>
    .share { position: fixed; inset: 0; background: #FFF8EC; color: #2D2A32; display: flex; flex-direction: column; align-items: center; justify-content: space-between; padding-top: 7px; overflow: hidden; }
    .share .lockup { zoom: 2.05; }
    .share p { margin: 0; font: 400 29px/1.3 Lalezar; }
    .share .row { display: flex; align-items: end; justify-content: center; height: 104px; gap: 8px; width: 100%; background: #41347A; }
    .share .row svg { flex: none; width: 98px; height: 98px; margin-bottom: 5px; }
    .share .row svg:nth-child(3) { width: 128px; height: 128px; margin-bottom: 0; }
  </style><div class="share">${lockup('out')}<p>واحد بيكم ما يدري شنو السالفة. اكمشوه!</p><div class="row">${crowd.map(([c, m, x]) => svg(c, m, 116, '', x)).join('')}</div></div>`;
}

await Promise.all([
  draw('icon-512.png', 512, 512, icon), draw('icon-192.png', 192, 192, icon), draw('icon-180.png', 180, 180, icon),
  draw('share.png', 1200, 630, share, 2),
]);
await browser.close();
await srv.stop();
process.exit(0);
