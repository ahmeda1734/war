// The drawings: every part of every face, in every mood and with everything that can hit it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { face, item, knifeAt, logo, role, wears } from '../public/js/art/look.js';
import { PARTS, fits, isFace, randomFace, turn } from '../public/js/shared/face.js';
import { MARKS } from '../public/js/shared/marks.js';
import { ROLES } from '../public/js/shared/roles.js';
import { ARMS } from '../public/js/lines.js';
import { isArm } from '../server/throws.js';
import { table } from './table.js';

const TAG = /<(\/?)([a-zA-Z]+)([^<>]*?)(\/?)>/g;
/** Is it a picture a phone can paint? One slip in a path and there is a hole in somebody's face. */
function sound(svg, what) {
  assert.match(svg, /^<svg[^>]* viewBox="/, what);
  assert.doesNotMatch(svg, /undefined|NaN|null|\[object|\$\{/, what);
  const open = [], ids = [];
  assert.equal(svg.replace(TAG, (_, end, name, attrs, self) => {
    if (end) assert.equal(open.pop(), name, `${what}: </${name}>`); else if (!self) open.push(name);
    assert.equal(attrs.replace(/ ?[\w:-]+="[^"]*"/g, '').trim(), '', `${what}: <${name}${attrs}>`);
    const id = attrs.match(/ id="([^"]*)"/)?.[1];
    if (id) ids.push(id);
    return '';
  }).trim(), '', `${what}: words between the shapes`);
  assert.deepEqual(open, [], what);
  assert.equal(new Set(ids).size, ids.length, `${what}: two things with one name`);
  for (const [, id] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(id), `${what}: nothing is called ${id}`);
}
const every = PARTS.flatMap((n, i) => Array.from({ length: n }, (_, k) => [...'0000'].map((x, j) => (j === i ? k.toString(36) : x)).join('')));

test('كل وجه ينرسم، بكل حال وبكل أثر', () => {
  const marks = [[], ...Object.values(MARKS).map(m => [m]), Object.values(MARKS)];
  for (const code of every) for (const mood of ['calm', 'ouch', 'smug', 'dead']) for (const m of marks) sound(face(code, { mood, marks: m }), `${code} ${mood} ${m}`);
  // and any four digits together, with and without the arch behind
  for (let i = 0; i < 300; i++) { const code = randomFace(i % 2 ? 'f' : 'm'); sound(face(code, { mood: 'ouch', marks: marks.at(-1), bare: i % 3 === 0 }), code); }
});

test('كل أثر يبيّن، والميت يبقى نفس الوجه بلون واحد', () => {
  for (const code of every.slice(-PARTS[3])) {
    const seen = Object.values(MARKS).map(m => face(code, { marks: [m] }));
    assert.equal(new Set([face(code), ...seen]).size, seen.length + 1, code);
    assert.notEqual(face(code, { mood: 'dead' }), face(code));
    const k = knifeAt(code);
    assert.ok(k.x > 0 && k.x < 1 && k.y > 0 && k.y < 1 && k.size > 0.2 && k.size < 0.7);
    assert.ok(['', 'hat', 'glasses'].includes(wears(code)));
  }
});

test('الشخصيات والأسلحة والاسم، كلهن مرسومات', () => {
  const behind = [];
  for (const id of Object.keys(ROLES)) {
    for (const way of [undefined, 'card', 'small']) sound(role(id, way), `${id} ${way}`);
    const card = role(id, 'card'), paper = card.match(/<path d="M0 0H300V340H0Z" fill="url\(#([^)]+)\)/)[1];
    behind.push(card.match(new RegExp(`id="${paper}"(.*?)</linearGradient>`))[1]);
  }
  assert.equal(new Set(behind).size, 1, 'red behind the mafia would be seen from the other end of the room');
  for (const what of Object.keys(ARMS)) { assert.ok(isArm(what)); sound(item(what), what); }
  assert.equal(Object.keys(ARMS).length, 4);
  sound(logo(), 'the name');
});

test('النرد يختار وجه يناسب، والوهمي مثل غيره', () => {
  for (let i = 0; i < 400; i++) for (const g of ['m', 'f']) { const f = randomFace(g); assert.ok(isFace(f)); assert.ok(fits(f, g), `${f} ${g}`); }
  for (const code of every) for (const i of [0, 1, 2, 3]) { assert.ok(isFace(turn(code, i))); assert.equal(turn(turn(code, i), i, -1), code); }
  const t = table(0);
  t.act('r', 'bots', { to: 12 });
  const bots = t.game.list.filter(s => s.bot);
  assert.equal(bots.length, 12);
  for (const s of bots) assert.ok(isFace(s.face) && fits(s.face, s.g), `${s.name}: ${s.face} ${s.g}`);
  assert.equal(new Set(bots.map(s => s.name)).size, 12);
  // somebody whose phone sends nonsense gets a face as well
  t.act('r', 'bots', { to: 0 });
  t.game.join({ id: 'x', name: 'زهراء', face: 'zzzz', g: 'f' });
  const x = t.game.who('x');
  assert.ok(isFace(x.face) && fits(x.face, 'f'));
});
