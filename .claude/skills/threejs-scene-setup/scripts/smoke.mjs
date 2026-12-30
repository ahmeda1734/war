// Usage, from the project's folder: node <this folder>/smoke.mjs <url>   (needs: npm i -D playwright)
// Expects a page that animates with WebGLRenderer and puts `renderer` on window.
// Takes smoke.png, loses and restores the WebGL context, takes smoke-restored.png, prints errors.
import { createRequire } from 'node:module';

// Playwright comes from the project this is run in, not from the skill's folder.
const { chromium } = createRequire(process.cwd() + '/')('playwright');

const browser = await chromium.launch({ channel: process.env.PLAYTEST_CHANNEL });
const errors = [];
try {
  const page = await browser.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(process.argv[2]);
  async function checkFrame(path) {
    await page.waitForFunction(() => {
      const r = window.renderer;
      return r?.info.render.calls > 0 && r.domElement.width && r.domElement.height;
    }, null, { timeout: 15000 });
    const first = await page.evaluate(() => window.renderer.info.render.frame);
    await page.waitForFunction(frame => {
      const stats = window.renderer.info.render;
      return stats.frame > frame && stats.calls > 0;
    }, first, { timeout: 5000 });
    await page.screenshot({ path });
  }
  await checkFrame('smoke.png');
  await page.evaluate(async () => {
    const r = window.renderer;
    const ext = r.getContext().getExtension('WEBGL_lose_context');
    if (!ext) throw new Error('Cannot test restore on this backend');
    function once(name) {
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Missing ' + name)), 5000);
        r.domElement.addEventListener(name, () => {
          clearTimeout(timer);
          resolve();
        }, { once: true });
      });
    }
    const lost = once('webglcontextlost');
    ext.loseContext();
    await lost;
    const restored = once('webglcontextrestored');
    // Leave the loss handler before asking the browser to restore.
    setTimeout(() => ext.restoreContext(), 0);
    await restored;
  });
  await checkFrame('smoke-restored.png');
  console.log(JSON.stringify({ errors }, null, 2));
  if (errors.length) process.exitCode = 1;
} catch (error) {
  console.error(errors); // include the original page error even on a wait timeout
  throw error;
} finally {
  await browser.close();
}
