// LIVE=https://…: the tools that play use the page and the server that are already on the internet, as slowly as people play.
export const LIVE = process.env.LIVE?.replace(/\/$/, '') ?? '';
/** The page stays the real one and only the drawing is left out, or four of them would not fit into one computer without a graphics card. `window.see = true` draws again. */
export const blind = (page) => page.addInitScript(() => {
  window.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 60); window.cancelAnimationFrame = clearTimeout;
  const g = WebGL2RenderingContext.prototype; for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'clear', 'blitFramebuffer']) { const f = g[k]; g[k] = function (...a) { if (window.see) f.apply(this, a); }; }
});
