// Every word the game says: Iraqi, short, right for him and for her, and with the digits people here read.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as lines from '../public/js/lines.js';
import { ROLES } from '../public/js/shared/roles.js';
import { bend } from '../public/js/shared/say.js';

const walk = (x, at) => (typeof x === 'string' ? [[at, x]] : x && typeof x === 'object' ? Object.entries(x).flatMap(([k, v]) => walk(v, `${at}.${k}`)) : []);
const all = [...walk({ ...lines }, 'lines'), ...walk(Object.fromEntries(Object.entries(ROLES).map(([k, r]) => [k, { name: r.name, what: r.what, more: r.more }])), 'roles')];
const FOREIGN = ['ماذا', 'لماذا', 'الآن', 'سوف', 'هذه', 'الذي', 'التي', 'ليس', 'أيضاً', 'جداً', 'يجب', 'مش', 'عايز', 'دلوقتي', 'كده', 'إزاي', 'فين', 'شو', 'بدي', 'هلق', 'كتير', 'هيك', 'وش', 'الحين'];

test('الكلام عراقي وقصير وصحيح للاثنين', () => {
  assert.ok(all.length > 90);
  for (const [at, s] of all) {
    assert.doesNotMatch(s, /[0-9]/, `${at}: Latin digits`);
    assert.doesNotMatch(s, /[\u200b-\u200f\u202a-\u202e]/, `${at}: hidden characters`);
    for (const g of ['m', 'f']) {
      const t = bend(s, g).replace(/\{\w+\}/g, 'فلان');
      assert.doesNotMatch(t, /[[\]{}|]/, `${at}: ${t}`);
      assert.ok([...t].length <= 90, `${at}: too long`);
      assert.ok(!t.split(/[^\p{L}\p{M}]+/u).some(w => FOREIGN.includes(w)), `${at}: ${t}`);
    }
  }
});

test('اللي يقراه الحكم بصوته ما يفضح منو صاحب الورقة', () => {
  for (const [at, s] of [...walk(lines.CALL, 'CALL'), ...walk(lines.PAPER.look, 'look')]) assert.doesNotMatch(s, /\[/, `${at} must be the same for him and for her`);
});
