/* Tests of film.cjs: node --test film.test.cjs (about 20 s; needs Playwright with Chromium, and ffmpeg). */
const { test, before, after } = require('node:test'), assert = require('node:assert');
const { spawnSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');

let dir;
const film = (...a) => { const r = spawnSync('node', [path.join(__dirname, 'film.cjs'), ...a], { cwd: dir, encoding: 'utf8' }); return { code: r.status, text: r.stdout + r.stderr }; };
const probe = f => JSON.parse(spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-show_streams', '-of', 'json', path.join(dir, f)], { encoding: 'utf8' }).stdout).streams;
const pixels = (f, t, how) => spawnSync('ffmpeg', ['-v', 'error', ...(f.endsWith('.webm') ? ['-c:v', 'libvpx-vp9'] : []), '-ss', t, '-i', path.join(dir, f), '-frames:v', 1, '-vf', 'scale=9:16:flags=area', '-f', 'rawvideo', '-pix_fmt', how, '-'].map(String)).stdout;
const page = (name, style, body, script) => fs.writeFileSync(path.join(dir, name), `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><style>*{margin:0}body{width:540px;height:960px;overflow:hidden;font:700 60px 'DejaVu Sans'}p,div{position:absolute}${style}</style>${body}<script>${script}</script></html>`);

before(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'film-'));
  fs.copyFileSync(path.join(__dirname, '../assets/start.html'), path.join(dir, 'start.html'));
  page('good.html', 'body{background:#0a6}#b{width:100px;height:100px;top:400px;background:#fff}', '<div id="b"></div><p style="top:100px;right:40px">هلا بيكم</p>',
    'window.film={width:540,height:960,seconds:2,fps:10,loop:true};window.seek=t=>{b.style.left=200+150*Math.sin(Math.PI*t)+"px"}');
  page('clear.html', '#b{width:540px;height:480px;top:0;background:#f00}', '<div id="b"></div>', 'window.film={width:540,height:960,seconds:1,fps:10};window.seek=t=>{}');
  page('bad.html', 'body{background:#123;color:#fff}@keyframes s{to{transform:rotate(360deg)}}#r{top:600px;left:200px;width:200px;height:60px;background:#f80;animation:s 1s linear infinite}',
    '<p id="a" style="top:100px;right:40px;font-size:9px">كتابة صغيرة</p><p id="q" style="top:200px;right:40px;font-size:30px">هاي جملة طويلة تروح بسرعة كلش</p><p id="c" style="top:300px;right:-60px">طالعة من الشاشة</p>' +
    '<p id="d" style="top:450px;right:40px"><span>م</span><span>ر</span><span>ح</span></p><div id="r"></div>',
    'window.film={width:540,height:960,seconds:5,fps:10,loop:true};window.seek=t=>{for(const e of [a,c,d,r])e.style.opacity=t>.4&&t<4?1:0;q.style.opacity=t>1&&t<1.5?1:0;document.body.style.background=t>3?"#532":"#123"}');
  page('still.html', 'body{background:#0a6}', '<p style="top:100px;right:40px">هلا بيكم</p>', 'window.film={width:540,height:960,seconds:5,fps:10};window.seek=t=>{}');
});
after(() => fs.rmSync(dir, { recursive: true, force: true }));

test('the starter page passes its own check', () => { const r = film('check', 'start.html'); assert.equal(r.code, 0, r.text); assert.match(r.text, /nothing found/); });

test('every planted mistake is named, and nothing else', () => {
  const r = film('check', 'bad.html');
  assert.equal(r.code, 1);
  for (const x of ['first picture is empty', 'nothing to see from 4', 'looks different the second time', 'does not meet the beginning', '«كتابة صغيرة» is 9 px', 'تروح بسرعة كلش» can be read for', '«طالعة من الشاشة» is cut off', 'single letters', '8 thing(s) found'])
    assert.ok(r.text.includes(x), x + '\n' + r.text);
  assert.match(film('check', 'still.html').text, /nothing moves from 0\.\d to 5\.0 s/);
  assert.match(film('check', 'good.html').text, /nothing found/);
});

test('a film has every frame, the right colours and a sound track', () => {
  const r = film('render', 'good.html', 'o.mp4');
  assert.equal(r.code, 0, r.text);
  const [v, a] = probe('o.mp4');
  assert.deepEqual([v.width, v.height, v.pix_fmt, v.color_space, +v.nb_read_frames, a.codec_name], [540, 960, 'yuv420p', 'bt709', 20, 'aac']);
  const p = pixels('o.mp4', 0, 'rgb24');
  [0x00, 0xaa, 0x66].forEach((want, i) => assert.ok(Math.abs(p[i] - want) < 6, `${[...p.subarray(0, 3)]}`));
  const white = t => { const b = pixels('o.mp4', t, 'gray'); let best = 0; for (let x = 0; x < 9; x++) if (b[7 * 9 + x] > b[7 * 9 + best]) best = x; return best; };
  assert.ok(white(0.5) > white(0) && white(1.5) < white(0), 'the frames are in their order');
});

test('a clear background stays clear', () => {
  for (const f of ['c.webm', 'c.mov']) {
    assert.equal(film('render', 'clear.html', f).code, 0);
    const b = pixels(f, 0, 'rgba');
    assert.ok(b[3] > 250 && b[0] > 230 && b[4 * 9 * 15 + 3] < 5, f);
  }
});

test('a GIF loops, and stills are written', () => {
  assert.equal(film('render', 'good.html', 'o.gif', '--width', '270').code, 0);
  assert.equal(+probe('o.gif')[0].nb_read_frames, 20);
  assert.ok(fs.readFileSync(path.join(dir, 'o.gif')).includes('NETSCAPE2.0'));
  assert.match(film('stills', 'good.html', '0,0.5,1').text, /0, 0\.5, 1 s of 2 s/);
  film('stills', 'good.html', '1');
  assert.equal(probe('stills.png')[0].width, 540);
});

test('a page that cannot be filmed says why', () => {
  fs.writeFileSync(path.join(dir, 'none.html'), '<script>let x = ;</script>');
  const r = film('stills', 'none.html');
  assert.equal(r.code, 2);
  assert.match(r.text, /needs window\.film/);
  assert.match(film('render', 'good.html', 'o.avi').text, /ends in \.mp4/);
});
