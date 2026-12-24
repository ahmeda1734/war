import assert from 'node:assert/strict';
import test from 'node:test';
import { PARTS, draw, nextPart, randomFace } from '../public/js/faces.js';
import { face } from '../server/text.js';

const odd = f => f[3] === '6' && '345'.includes(f[2]);

test('the dice only makes faces the server accepts, and no moustache under a headscarf', () => {
  const seen = PARTS.map(() => new Set());
  for (let i = 0; i < 6000; i++) {
    const f = randomFace();
    assert.equal(face(f), f);
    assert.ok(!odd(f), f);
    [...f].forEach((x, k) => seen[k].add(x));
  }
  assert.deepEqual(seen.map(s => s.size), PARTS, 'every part comes up');
});

test('the four buttons walk through every part and always come back around', () => {
  for (const start of ['0000', '1236', '4036']) {
    PARTS.forEach((n, i) => {
      let f = start;
      const seen = new Set();
      for (let k = 0; k < n * 2; k++) { f = nextPart(f, i); seen.add(f[i]); if (i > 1) assert.ok(!odd(f), f); }
      assert.ok(seen.size >= n - 3, `part ${i} from ${start}: ${seen.size} of ${n}`);
      assert.doesNotMatch(draw(f, '', ''), /undefined|NaN/);
    });
  }
});
