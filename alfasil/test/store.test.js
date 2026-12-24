// The page has to hear news that arrives while it is still drawing for the first time.
import assert from 'node:assert/strict';
import test from 'node:test';

/** Just enough of a page for Preact to draw on. */
class El {
  childNodes = []; attributes = []; style = {}; parentNode = null;
  constructor(name, data) { Object.assign(this, { nodeName: name, localName: name, nodeType: data === undefined ? 1 : 3, data }); }
  get firstChild() { return this.childNodes[0] ?? null; }
  get nextSibling() { const l = this.parentNode?.childNodes ?? []; return l[l.indexOf(this) + 1] ?? null; }
  get text() { return this.data ?? this.childNodes.map(c => c.text).join(''); }
  insertBefore(n, before) {
    n.parentNode?.removeChild(n);
    this.childNodes.splice(before ? this.childNodes.indexOf(before) : this.childNodes.length, 0, n);
    n.parentNode = this;
    return n;
  }
  appendChild(n) { return this.insertBefore(n, null); }
  removeChild(n) { this.childNodes = this.childNodes.filter(x => x !== n); n.parentNode = null; }
  setAttribute() {} removeAttribute() {} addEventListener() {}
}
globalThis.document = { createElement: n => new El(n), createElementNS: (_, n) => new El(n), createTextNode: d => new El('#text', d) };

test('the server answers before the page has settled: the page still opens', async () => {
  const { html, render } = await import('../public/vendor/preact.js');
  const { set, useStore } = await import('../public/js/store.js');
  const root = new El('div'), App = () => html`<p>${useStore().link}</p>`;
  render(html`<${App} />`, root);
  assert.equal(root.text, 'boot');
  set({ link: 'on' }); // the socket was quicker
  await new Promise(r => setTimeout(r, 30));
  assert.equal(root.text, 'on');
});
