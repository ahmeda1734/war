// The plan of every chapter as a picture, drawn from the same numbers the game runs on: node tools/plan.mjs OUTDIR [chapter…]
import { createRequire } from 'node:module';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { CHAPTERS, isle, isleHalf } from '../shared/chapters.js';
import { River, dice } from '../shared/river.js';

const HERE = path.dirname(fileURLToPath(import.meta.url)), PUBLIC = path.join(HERE, '../public'), url = (f) => pathToFileURL(path.join(PUBLIC, f)).href;
const OUT = process.argv[2] ?? '.', ONLY = process.argv.slice(3).map(Number), W = 1080, SC = 5.1, TOP = 262, num = (n) => String(n).replace(/\d/g, (c) => '٠١٢٣٤٥٦٧٨٩'[c]);
const INK = '#163f3c', RIVER = '#75CCC3', DEEP = '#275B57', GOLD = '#F2B233', RED = '#E4442C', SAND = '#F4EBD9';

// What is said about each place: the piece, its name, how it hinders, how hard (1..3). The words look for their own free spot beside the river
const SAY = {
  1: {
    sub: 'من قرية أم سعد للشط الچبير', places: [
      ['bend', 'أول فرّة', 'النهر يلف والشوك عالصفحة: لفّوا وياه، وإلا... طگ', 1],
      ['piers', 'دعامات الجسر العتيگ', 'زگزاگ: يمنة، يسرة، يمنة', 1],
      ['round', 'لفة الشوك', 'المي يذبكم لبرّا، وبرّا كله شوك', 2],
      ['weir', 'السدّة', 'نزلة متر: النجادة تطير وتطب والجدر يهتز', 1],
      ['wheel', 'الناعور العملاق', 'خشباته كلها مسامير. اعبروا بين خشبة وخشبة، أو يطگكم', 2],
      ['grill', 'نار المسگوف', 'دائرة ممنوع بيها الضراط! ادفعوا گبلها واعبروها ساكتين', 2],
      ['herd', 'عبرة الجاموس', 'گطيع يعبر وما يستعجل لأحد، والشوك مقابيله', 2],
      ['mill', 'المنجرة', 'منشارين يمشون من جرف لجرف. اختاروا الفتحة', 2],
      ['check', 'السيطرة', 'توگفون يم الشرطي حتى يرفع العمود، لو تدفعون غرامة... من الجدر', 2],
      ['twist', 'الملوية', 'نهر ضيگ يلف مرتين، والشوك ينتظركم بكل لفة', 2],
      ['hunt', 'الكرّاكة', 'تلحگكم من ورا وتاكل كلشي. لا توگفون!', 3],
      ['wheels', 'ناعورين عكس بعض', 'واحد يكنس يمنة والثاني يسرة، والمي أسرع', 3],
      ['slide', 'المزلگة', 'نزول ٧ متر بين الصخر والشوك. ماكو بريك', 3],
    ], end: 'الشط الچبير',
  },
  2: {
    sub: 'أعلى گصب، أضيگ دروب، والكل يريد يعبر', places: [
      ['lane3', 'دربونة الگصب', 'لفتين حادّات، والشوك مخبّى يم الگصب', 1],
      ['fork', 'مفرگ الطريجين', 'يسرة ضيگ وبيه أوتاد، يمنة عريض وبيه دوّامة. اتفقوا بسرعة!', 2],
      ['burst', 'حايط الگصب', 'مسدود! اكلوا اللبلبي وادخلوا بيه بكل حيلكم', 2],
      ['nets', 'شباچ الصيادين', 'شبچة تنزل وتصعد، وبين شبچة وشبچة شوك', 2],
      ['pumps', 'ماطورات السحب', 'تسحبكم عالشوك. واحد ما يكفي، ادفعوا سوه', 2],
      ['rotor', 'الچباشة الفرّارة', 'جزيرة تفتر وتدفعكم عالجرف، والجرف كله شوك', 3],
      ['boats', 'شارع المشاحيف', 'ثلث خطوط رايحة وجاية، ومحد يوگف إلكم', 3],
      ['hunt', 'حاصودة الگصب', 'مكينة وراكم تحصد كلشي، وجذوع بمسامير گدامكم', 3],
      ['maze', 'المتاهة', 'أربع حيطان گصب، الفتحة كل مرة بصفحة', 3],
      ['ducks', 'هجمة البط', 'مي سريع وأوتاد، والبط يتعلگ وياكل من الجدر', 3],
    ], end: 'المضيف',
  },
  3: {
    sub: 'مي سريع، وادي، والجسر دا يتهدم فوگكم', places: [
      ['rapids', 'الشلالات', 'نزول سريع بين الصخور والشوك، وتاليها طبّة مترين', 2],
      ['crane', 'كرات الرافعة', 'ثلث كرات حديد بمسامير تتمرجح، كل وحدة بوكت', 3],
      ['flume', 'العبّارة المعلّگة', 'مجرى بالهوا، حيطانه واگعة. اللي يطلع برّا ينزل للوادي', 3],
      ['tunnel', 'نفق بلا وطنية', 'ظلمة، وسيل يلحگكم من ورا. ماكو ضوه غير الموخرات الحامية', 3],
      ['pontoon', 'الجسر العايم', 'نصين ينفتحون وينسدون: ادخلوا بالوكت لو يردّوكم', 2],
      ['rain', 'مطر السكراب', 'الجسر يذب حديد. وين ما تشوفون ظل، انهزموا', 3],
      ['leap', 'الطفرة', 'الجسر واگع وساد النهر. باگلة للكل، وكلكم سوه... تطيرون', 2],
      ['jaws', 'الشلال والكسّارة', 'نزول ٩ متر، وصبّتين بأسنان تنطبق وتنفتح', 3],
    ], end: 'أضوية العرس',
  },
};

const TONE = { 1: { land: ['#F6EEDD', '#EFE0C0'], tree: '#5E9A62', bank: '#D9BF8B' }, 2: { land: ['#EEF3DE', '#DDE6BE'], tree: '#6E9E4C', bank: '#B9C07C' }, 3: { land: ['#F3E6DA', '#E6CDB6'], tree: '#8C7A5E', bank: '#BFA58C' } };

function draw(c) {
  const r = new River(c), text = SAY[c.id], tone = TONE[c.id], total = r.starts.at(-1), roll = dice(c.id * 31 + 5); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let s = -14; s <= total + 14; s += 2) { const p = r.put(s); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
  const X = (x) => W / 2 + (x - (x0 + x1) / 2) * SC, Y = (y) => TOP + 40 + (y1 - y) * SC, H = Math.round(Y(y0) + 30), at = (s, d) => { const p = r.put(s, d); return [X(p.x), Y(p.y)]; }, f = (n) => n.toFixed(1), svg = [], pts = (l) => l.map((p) => `${f(p[0])},${f(p[1])}`).join(' ');
  const band = (a, b, out, step = 1) => { const l = [], q = []; for (let s = a; s <= b; s += step) { l.push(at(s, -r.half(s) - out)); q.unshift(at(s, r.half(s) + out)); } return [...l, ...q]; }, strip = (a, b, d0, d1) => { const l = [], q = []; for (let s = a; s <= b; s += 0.8) { l.push(at(s, d0(s))); q.unshift(at(s, d1(s))); } return [...l, ...q]; };
  const poly = (l, fill, more = '') => svg.push(`<polygon points="${pts(l)}" fill="${fill}" ${more}/>`), here = (s, d, body, turn = 0) => { const [x, y] = at(s, d), a = 90 - (r.dir(s) * 180) / Math.PI + turn; svg.push(`<g transform="translate(${f(x)} ${f(y)}) rotate(${f(a)}) scale(${SC})">${body}</g>`); }, upright = (s, d, body) => { const [x, y] = at(s, d); svg.push(`<g transform="translate(${f(x)} ${f(y)}) scale(${SC})">${body}</g>`); };
  const from = -14, to = total + 14, free = (x, y, room) => { const q = r.find(x, y); return Math.abs(q.d) > r.half(q.s) + room; };

  // the land: soft steps like on a map, trees, houses
  for (const [o, k] of [[26, 0.1], [17, 0.16], [9, 0.26]]) poly(band(from, to, o, 2), tone.bank, `opacity="${k}" stroke="${tone.bank}" stroke-width="${o * 0.9}" stroke-linejoin="round"`);
  const spots = spread();
  /** a free place for every card: near its piece, off the river, off the other cards */
  function spread() {
    const wet = []; for (let s = from; s <= to; s += 2) for (const k of [-1, -0.5, 0, 0.5, 1]) wet.push(at(s, k * (r.half(s) + 2))); const flags = [...c.saves.map((q) => at(q.s, 0)), at(4, 0), at(total - 4, 0)], cards = text.places.map(([name, , why]) => { const m = middle(c, r, name); return { m: at(m, 0), h: 62 + 32 * Math.ceil((why.length + 3) / 25), p: null }; });
    const cost = (a, x, y) => { const w = 156, h = a.h / 2 + 6; let v = Math.hypot(x - a.m[0], y - a.m[1]) * 0.35; for (const [u, z] of wet) { const dx = w + 8 - Math.abs(u - x), dy = h + 8 - Math.abs(z - y); if (dx > 0 && dy > 0) v += 60; } for (const [u, z] of flags) { const dx = w + 118 - Math.abs(u - x), dy = h + 30 - Math.abs(z - y); if (dx > 0 && dy > 0) v += 900; } for (const b of cards) if (b !== a && b.p) { const dx = w * 2 + 14 - Math.abs(b.p[0] - x), dy = h + b.h / 2 + 12 - Math.abs(b.p[1] - y); if (dx > 0 && dy > 0) v += 4000 + dx * dy * 0.05; } return v; };
    for (let turn = 0; turn < 6; turn++) for (const a of cards) { let best = 1e12, p = null; for (let x = 172; x <= W - 172; x += 12) for (let y = Math.max(TOP + 20 + a.h / 2, a.m[1] - 460); y <= Math.min(H - a.h / 2 - 14, a.m[1] + 460); y += 12) { const v = cost(a, x, y); if (v < best) { best = v; p = [x, y]; } } a.p = p; } return cards.map((a) => a.p);
  }
  const palm = () => `<g><circle cx=".7" cy="1" r="2.1" fill="${INK}" opacity=".13"/>${Array.from({ length: 8 }, (_, i) => `<path d="M0 0Q1 -.75 2.5 0Q1 .5 0 0" transform="rotate(${i * 45 + 9})" fill="${i % 2 ? tone.tree : '#7DB277'}"/>`).join('')}<circle r=".4" fill="#8a6237"/></g>`;
  const reed = () => `<g>${Array.from({ length: 7 }, (_, i) => `<path d="M${(i - 3) * 0.42} 1Q${(i - 3) * 0.5} -.6 ${(i - 3) * 0.8} -${1.6 + (i % 3) * 0.6}" stroke="${i % 3 ? tone.tree : '#93B863'}" stroke-width=".34" fill="none" stroke-linecap="round"/>`).join('')}</g>`;
  const house = () => `<g><rect x="-2.2" y="-1.7" width="5.2" height="4.2" fill="${INK}" opacity=".12"/><rect x="-2.6" y="-2.1" width="5.2" height="4.2" fill="#E7CFA0" stroke="#B99258" stroke-width=".25"/><rect x="-1.9" y="-1.4" width="2" height="1.6" fill="#D6B67F"/></g>`, crag = () => `<g><path d="M-2.6 1.6L-1.4 -1.6L.6 -2.4L2.5 -.6L2.2 1.7Z" fill="#B79A83"/><path d="M-1.4 -1.6L.6 -2.4L.9 1.7L-2.6 1.6Z" fill="#CDB29A"/></g>`;
  for (let i = 0; i < 520; i++) { const x = x0 - 45 + roll() * (x1 - x0 + 90), y = y0 - 5 + roll() * (y1 - y0 + 20); if (!free(x, y, 3.2) || X(x) < -10 || X(x) > W + 10 || spots.some((p) => Math.abs(p[0] - X(x)) < 176 && Math.abs(p[1] - Y(y)) < 92)) continue; const q = r.find(x, y), near = Math.abs(q.d) - r.half(q.s); if (near > 34 || roll() < near / 44) continue; const what = c.id === 1 ? (roll() < 0.16 && near > 5 ? house() : palm()) : c.id === 2 ? (roll() < 0.12 ? palm() : reed()) : roll() < 0.3 ? palm() : crag(); svg.push(`<g transform="translate(${f(X(x))} ${f(Y(y))}) scale(${f(SC * (0.75 + roll() * 0.5))}) rotate(${c.id === 2 ? 0 : f(roll() * 40 - 20)})">${what}</g>`); }

  // the river
  poly(band(from, to, 1.4), tone.bank); poly(band(from, to, 0.45), '#FFF9EA'); poly(band(from, to, 0), 'url(#water)', `stroke="${DEEP}" stroke-width="2" stroke-opacity=".35"`);
  let base = 0; c.course.forEach((p) => { if (p.drop) for (let s = base + 1; s < base + p.len; s += 3.2) { const [a, b, e] = [at(s, -r.half(s) * 0.86), at(s + 2.2, 0), at(s, r.half(s) * 0.86)]; svg.push(`<path d="M${f(a[0])} ${f(a[1])}Q${f(b[0])} ${f(b[1])} ${f(e[0])} ${f(e[1])}" fill="none" stroke="#fff" stroke-width="3.4" opacity=".62" stroke-linecap="round"/>`); } base += p.len; });
  for (let s = 6; s < total - 6; s += 9.5) if (!r.piece(s).drop) here(s, 0, `<path d="M-1 .7L0 -.5L1 .7" fill="none" stroke="#fff" stroke-width=".45" opacity=".7" stroke-linecap="round" stroke-linejoin="round"/>`);
  for (const w of r.falls) { poly(strip(w.s - 0.6, w.s + 2.4, (s) => -r.half(s), (s) => r.half(s)), '#fff', 'opacity=".9"'); poly(strip(w.s - 0.9, w.s - 0.2, (s) => -r.half(s), (s) => r.half(s)), DEEP, 'opacity=".7"'); }
  for (const g of c.gaps) { poly(strip(g.from, g.to, (s) => g.side * (r.half(s) + 0.2), (s) => g.side * (r.half(s) + 8)), '#4B3A33', 'opacity=".5"'); const l = []; for (let s = g.from; s <= g.to; s += 1) l.push(at(s, g.side * r.half(s))); svg.push(`<polyline points="${pts(l)}" fill="none" stroke="${RED}" stroke-width="6" stroke-dasharray="11 8"/>`); }

  // what is sharp along the banks
  for (const w of c.thorns) { const l = []; for (let s = w.from; s <= w.to; s += 1) l.push(at(s, w.side * (r.half(s) - 0.1))); svg.push(`<polyline points="${pts(l)}" fill="none" stroke="${RED}" stroke-width="7" stroke-linecap="round"/>`); for (let s = w.from; s <= w.to; s += 1.7) here(s, w.side * r.half(s), `<path d="M0 -.75L${-w.side * 2.1} 0L0 .75Z" fill="#22282C"/>`); }
  const beam = (a, b, w, fill, more = '') => `<rect x="${a}" y="${-w / 2}" width="${b - a}" height="${w}" rx="${Math.min(w / 2, 0.4)}" fill="${fill}" ${more}/>`, turnArrow = (R, dir) => `<path d="M${-R} 0A${R} ${R} 0 0 1 ${R * 0.7} ${-R * 0.7}" fill="none" stroke="${RED}" stroke-width=".75" stroke-linecap="round" transform="scale(${dir} 1)"/><path d="M${R * 0.7 + 1.1} ${-R * 0.7 - 1.3}L${R * 0.7 + 1} ${-R * 0.7 + 1.3}L${R * 0.7 - 1.5} ${-R * 0.7 + 0.5}Z" fill="${RED}" transform="scale(${dir} 1)"/>`;
  const push = (x, y, dir, l = 4) => `<path d="M${x} ${y}h${dir * l}" stroke="${RED}" stroke-width=".8" stroke-linecap="round"/><path d="M${x + dir * (l + 1.7)} ${y}l${-dir * 2} -1.2v2.4Z" fill="${RED}"/>`;
  const cow = (x, dir) => `<g transform="translate(${x} 0) scale(${dir} 1)"><ellipse rx="1.35" ry=".85" fill="#2C2B33"/><circle cx="1.45" r=".55" fill="#3B3A44"/><path d="M1.5 -.45Q2.3 -1.2 1.4 -1.5M1.5 .45Q2.3 1.2 1.4 1.5" stroke="#E9DEC4" stroke-width=".3" fill="none" stroke-linecap="round"/></g>`;
  const spiked = (R, n = 12) => `<g>${Array.from({ length: n }, (_, i) => `<path d="M-.38 ${-R}L0 ${-R - 1}L.38 ${-R}Z" fill="#22282C" transform="rotate(${(i * 360) / n})"/>`).join('')}</g>`;
  const DRAW = {
    burr: (q) => here(q.s, q.d, `${spiked(q.r * 1.1, 10)}<circle r="${q.r * 1.15}" fill="#9a7650" stroke="${RED}" stroke-width=".5"/>`),
    saw: (q) => { const h = r.half(q.s); here(q.s, 0, `${beam(-h - 1, h + 1, 0.5, '#5b4431')}<g transform="translate(${q.A * 0.55} -.2)">${spiked(1.5, 14)}<circle r="1.65" fill="#fff" stroke="#8b979c" stroke-width=".2"/><circle r=".8" fill="${RED}"/></g>${push(q.A * 0.55 - 3.4, -2.6, -1, 1.4)}${push(q.A * 0.55 + 2.2, -2.6, 1, 0.8)}`); },
    fire: (q) => { here(q.s, q.d, `<circle r="${q.r}" fill="#FF7A1A" opacity=".2"/><circle r="${q.r}" fill="none" stroke="#FF6A00" stroke-width=".7" stroke-dasharray="2.2 1.5"/>`); upright(q.s, q.d + Math.sign(q.d) * 1.4, `<path d="M-2 1.6Q-2.6 -.8 -.8 -2.2Q-.6 -1 .1 -1.2Q.2 -3 1.2 -3.8Q1.1 -2 2.1 -.9Q2.7 .8 1.9 1.6Z" fill="${RED}"/><path d="M-1 1.6Q-1.2 .2 0 -.8Q1.3 .2 1 1.6Z" fill="${GOLD}"/>`); },
    pier: (q) => here(q.s, q.d, `<circle cx=".5" cy=".6" r="${q.r}" fill="${INK}" opacity=".25"/><circle r="${q.r}" fill="${q.look === 'brick' ? '#C98A5B' : '#B8A78C'}" stroke="#7d6b52" stroke-width=".25"/><circle r="${q.r * 0.55}" fill="none" stroke="#7d6b52" stroke-width=".18"/>`),
    rock: (q) => here(q.s, q.d, `<path d="M${-q.r} .3L${-q.r * 0.5} ${-q.r * 0.9}L${q.r * 0.5} ${-q.r}L${q.r * 1.05} -.1L${q.r * 0.5} ${q.r * 0.9}L${-q.r * 0.6} ${q.r * 0.8}Z" fill="#8F8072" stroke="#fff" stroke-width=".5" stroke-linejoin="round"/><path d="M${-q.r * 0.5} ${-q.r * 0.9}L${q.r * 0.5} ${-q.r}L.2 .1Z" fill="#B3A291"/>`),
    stake: (q) => here(q.s, q.d, `<path d="M-.75 .8L0 -1.1L.75 .8Z" fill="${RED}" stroke="#fff" stroke-width=".25" stroke-linejoin="round"/>`),
    reed: (q) => here(q.s, q.d, `<circle r="${q.r * 1.08}" fill="${q.weak ? '#C9C77A' : q.dry ? '#E08A2E' : '#5E9443'}"/><circle r="${q.r * 0.55}" fill="${q.weak ? '#DEDC97' : q.dry ? '#F2B45C' : '#7FB35B'}"/>`),
    isle: (q) => { poly(strip(q.s, q.s + q.len, (s) => { const u = (s - q.s) / q.len; return q.d0 + (q.d1 - q.d0) * u - isleHalf(q, u) - 0.3; }, (s) => { const u = (s - q.s) / q.len; return q.d0 + (q.d1 - q.d0) * u + isleHalf(q, u) + 0.3; }), '#5E9443', 'stroke="#fff" stroke-width="3"'); for (const b of isle(r, q)) if (b.r > 1) svg.push(`<g transform="translate(${f(X(b.x))} ${f(Y(b.y))}) scale(${SC * 0.62})">${reed()}</g>`); },
    whirl: (q) => here(q.s, q.d, `<circle r="${q.r}" fill="${DEEP}" opacity=".28"/>${[0, 120, 240].map((a) => `<path d="M0 0Q${q.r * 0.5} ${-q.r * 0.15} ${q.r * 0.55} ${q.r * 0.4}T${-q.r * 0.1} ${q.r * 0.92}" fill="none" stroke="#fff" stroke-width=".5" stroke-linecap="round" transform="rotate(${a}) scale(${Math.sign(q.v)} 1)"/>`).join('')}`),
    wheel: (q) => { here(q.s, 0, `${beam(-r.half(q.s) - 3, -r.half(q.s) + 0.3, 3, '#A98455')}${beam(r.half(q.s) - 0.3, r.half(q.s) + 3, 3, '#A98455')}`); upright(q.s, 0, `<g transform="translate(0 -4.6)"><circle cx=".8" cy="1" r="${q.R * 0.86}" fill="none" stroke="${INK}" stroke-width="1.3" opacity=".16"/><circle r="${q.R * 0.86}" fill="none" stroke="#8A5B2E" stroke-width="1"/><circle r="${q.R * 0.62}" fill="none" stroke="#A9743F" stroke-width=".5"/>${Array.from({ length: q.n * 2 }, (_, i) => `<path d="M0 0V-${q.R * 0.86}" stroke="#8A5B2E" stroke-width=".5" transform="rotate(${(i * 180) / q.n})"/>`).join('')}${Array.from({ length: q.n }, (_, i) => `<rect x="-1.4" y="${-q.R * 0.86 - 1.1}" width="2.8" height="1.8" rx=".3" fill="${GOLD}" stroke="#8A5B2E" stroke-width=".3" transform="rotate(${(i * 360) / q.n + 180})"/>`).join('')}<circle r="1.1" fill="#5D3B1B"/>${turnArrow(q.R * 1.12, q.v > 0 ? -1 : 1)}</g>`); },
    herd: (q) => here(q.s, 0, q.row.map((o) => cow(q.dir * (r.half(q.s) - 1.2 - o), q.dir)).join('') + push(q.dir * (r.half(q.s) + 0.6), 0, q.dir, 2.6)),
    wall: (q) => here(q.s, q.d, `<rect x="${-q.w}" y="-.55" width="${q.w * 2}" height="1.1" fill="#A7ABAC" stroke="#6F7475" stroke-width=".25"/>${[-1, 0, 1].map((i) => `<path d="M${i * q.w * 0.5} -.55v1.1" stroke="#6F7475" stroke-width=".16"/>`).join('')}`),
    boom: (q) => { const h = r.half(q.s); here(q.s, 0, `<rect x="${-h}" y="0" width="${h * 2}" height="${q.zone}" fill="${GOLD}" opacity=".32"/>${Array.from({ length: 10 }, (_, i) => beam(-h + (i * h) / 5, -h + ((i + 1) * h) / 5, 0.9, i % 2 ? '#fff' : RED)).join('')}<rect x="${h + 0.4}" y="-2" width="3.8" height="4" fill="#3E6E8C" stroke="#fff" stroke-width=".3"/><circle cx="${h - 0.2}" cy="2.8" r=".75" fill="#2F4F6B"/>`); },
    food: (q) => upright(q.s, q.d, `<circle r="2.3" fill="#fff" stroke="${GOLD}" stroke-width=".6"/>${q.kind === 'lablabi' ? `<path d="M-1.4 -.3h2.8a1.4 1.4 0 0 1 -2.8 0Z" fill="${RED}"/><circle cx="-.6" cy="-.5" r=".42" fill="${GOLD}"/><circle cx=".2" cy="-.7" r=".42" fill="${GOLD}"/><circle cx=".8" cy="-.4" r=".42" fill="${GOLD}"/>` : `<path d="M-1.5 .5Q0 -1.5 1.5 .5Q0 -.2 -1.5 .5Z" fill="#5FA045" stroke="#3E7A2C" stroke-width=".2"/>`}`),
    net: (q) => { const h = r.half(q.s); here(q.s, 0, `<rect x="${-h}" y="-.9" width="${h * 2}" height="1.8" fill="#fff" opacity=".35"/>${Array.from({ length: 13 }, (_, i) => `<path d="M${-h + (i * h) / 6.5} -.9l${h / 6.5} 1.8M${-h + ((i + 1) * h) / 6.5} -.9l${-h / 6.5} 1.8" stroke="#6B4A2B" stroke-width=".16"/>`).join('')}<circle cx="${-h - 0.6}" r=".9" fill="#6B4A2B"/><circle cx="${h + 0.6}" r=".9" fill="#6B4A2B"/>${push(-1.1, -3.6, 1, 0.01)}`.replace(/<path d="M-1\.1.*$/, '')); },
    pump: (q) => { const side = Math.sign(q.d); here(q.s, q.d, `${[3, 5.4, 7.8].map((R, i) => `<path d="M${-side * R * 0.5} ${-R * 0.87}A${R} ${R} 0 0 ${side > 0 ? 0 : 1} ${-side * R * 0.5} ${R * 0.87}" fill="none" stroke="${RED}" stroke-width=".55" opacity="${0.95 - i * 0.26}" stroke-dasharray="1.4 1"/>`).join('')}<rect x="${side > 0 ? 0 : -4.6}" y="-1.3" width="4.6" height="2.6" rx=".5" fill="#4C6A7A" stroke="#fff" stroke-width=".3"/><circle r="1.35" fill="#20343D" stroke="#fff" stroke-width=".35"/>${push(-side * 5.4, 0, side, 1.6)}`); },
    rotor: (q) => here(q.s, q.d, `<g transform="rotate(35)"><rect x="${-q.len / 2 - 0.8}" y="${-q.w}" width="${q.len + 1.6}" height="${q.w * 2}" rx="${q.w}" fill="#5E9443" stroke="#fff" stroke-width=".5"/>${[-3, 0, 3].map((x) => `<g transform="translate(${x} .4) scale(.7) rotate(-35)">${reed()}</g>`).join('')}</g>${turnArrow(q.len / 2 + 2.6, q.v > 0 ? -1 : 1)}`),
    boat: (q) => here(q.s, 0, [-4.6, 3.6].map((x) => `<g transform="translate(${x * q.dir} 0) scale(${q.dir} 1)"><path d="M-2.6 0Q0 -1.5 3.1 0Q0 1.5 -2.6 0Z" fill="#6B4526" stroke="#fff" stroke-width=".25"/><circle cx="-.9" r=".55" fill="#F0E2C8"/></g>`).join('') + push(q.dir * (r.half(q.s) + 0.3), 0, q.dir, 1.4)),
    duck: (q) => here(q.s, q.d, Array.from({ length: q.n }, (_, i) => `<g transform="translate(${i * 2.2 - 1} ${i})"><ellipse rx="1" ry=".7" fill="#fff" stroke="${INK}" stroke-width=".15"/><circle cx=".9" cy="-.3" r=".45" fill="#2F7A57"/><path d="M1.3 -.35l.7 .1l-.7 .2Z" fill="${GOLD}"/></g>`).join('')),
    swing: (q) => { const h = r.half(q.s); here(q.s, 0, `<path d="M${-q.A} 0Q0 -4 ${q.A} 0" fill="none" stroke="${RED}" stroke-width=".55" stroke-dasharray="1.3 .9"/>${beam(-h - 4.6, 0.4, 0.75, '#E0A11F', 'stroke="#8a6111" stroke-width=".15"')}<rect x="${-h - 6}" y="-1.5" width="3" height="3" fill="#C98B14"/><circle cx="${q.A * (q.at0 ? -0.5 : 0.55)}" cy="${-1.2}" r="${q.r * 1.15}" fill="#33373B" stroke="#fff" stroke-width=".3"/>`); },
    wind: (q) => { for (const k of [0.16, 0.5, 0.84]) here(q.s + q.len * k, -r.half(q.s) - 5.5, `<path d="M-3 -.8Q-1 -2 1 -.8T5 -.8M-3 .9Q-1 -.3 1 .9T5 .9" fill="none" stroke="#fff" stroke-width=".6" stroke-linecap="round"/><path d="M5.2 -2l2 1.2l-2 1.2Z" fill="#fff"/>`); },
    dark: (q) => { poly(strip(q.s, q.s + q.len, (s) => -r.half(s) - 1.6, (s) => r.half(s) + 1.6), '#1B2433', 'opacity=".86"'); for (let s = q.s + 6; s < q.s + q.len; s += 13) here(s, -r.half(s) + 0.3, `<circle r="2.6" fill="${GOLD}" opacity=".18"/><circle r=".7" fill="${GOLD}"/>`); },
    doors: (q) => { const h = r.half(q.s); here(q.s, 0, [-1, 1].map((e) => `<g transform="translate(${e * h} 0) rotate(${e * 28})">${Array.from({ length: 3 }, (_, i) => `<rect x="${e > 0 ? -((i + 1) * h) / 3 + 0.15 : (i * h) / 3 + 0.15}" y="-1" width="${h / 3 - 0.3}" height="2" rx=".5" fill="#8C5B36" stroke="#fff" stroke-width=".22"/>`).join('')}</g>`).join('') + `<path d="M-2.4 -3.4A3 3 0 0 0 -4.6 -5.4M2.4 -3.4A3 3 0 0 1 4.6 -5.4" stroke="${RED}" stroke-width=".6" fill="none" stroke-linecap="round"/>`); },
    drop: (q) => here(q.s, q.d, `<circle r="2.1" fill="${INK}" opacity=".34"/><circle r="2.1" fill="none" stroke="${RED}" stroke-width=".4" stroke-dasharray=".9 .7"/><rect x="-.9" y="-.9" width="1.8" height="1.8" fill="#8D959B" stroke="#fff" stroke-width=".25" transform="rotate(24)"/>`),
    bridge: (q) => { const h = r.half(q.s); here(q.s, 0, `<g opacity=".97">${beam(-h - 8, -1.2, 3.4, '#5C656B')}${beam(1.6, h + 8, 3.4, '#5C656B')}${[-3, -2, -1, 1, 2, 3].map((i) => `<path d="M${i * 3 - (i > 0 ? 1.2 : 0)} -1.7l1.3 3.4" stroke="#8D979D" stroke-width=".35"/>`).join('')}<path d="M-1.6 -2.2l1.4 1.2l-1 1.4l1.6 1.8M1.4 -2l.9 1.6l-1 1.2l1 1.4" stroke="#fff" stroke-width=".35" fill="none"/></g><path d="M0 9Q-5.5 0 0 -8.5" fill="none" stroke="${RED}" stroke-width=".8" stroke-dasharray="1.8 1.1" stroke-linecap="round"/><path d="M1.2 -11l-.1 3.4l-2.8 -1.5Z" fill="${RED}"/>`); },
    jaws: (q) => { const h = r.half(q.s); here(q.s, 0, [-1, 1].map((e) => `<rect x="${e > 0 ? h - 2.9 : -h - 1.6}" y="-1.7" width="4.5" height="3.4" rx=".6" fill="#9AA0A3" stroke="#fff" stroke-width=".3"/>${push(e * (h - 3.2), 0, -e, 0.3)}`).join('')); },
  };
  const order = ['fire', 'wind', 'isle', 'whirl', 'dark', 'reed', 'rock', 'pier', 'stake', 'burr', 'saw', 'wall', 'boom', 'herd', 'net', 'pump', 'rotor', 'boat', 'duck', 'swing', 'doors', 'drop', 'jaws', 'bridge', 'food', 'wheel']; for (const k of order) for (const q of c.things) if (q.k === k) DRAW[k](q);

  // whoever comes from behind: its first and its last metre, and the way between
  if (c.hunt) { const { from: a, to: b, kind } = c.hunt; for (const e of [-1, 1]) { const l = []; for (let s = a; s <= b; s += 1) l.push(at(s, e * (r.half(s) - 1.1))); svg.push(`<polyline points="${pts(l)}" fill="none" stroke="${RED}" stroke-width="5" stroke-dasharray="4 11" stroke-linecap="round" opacity=".9"/>`); } for (let s = a + 6; s < b - 3; s += 11) here(s, 0, `<path d="M-2 1.5L0 -.7L2 1.5" fill="none" stroke="${RED}" stroke-width=".9" stroke-linecap="round" stroke-linejoin="round"/>`); const h = r.half(a) - 0.8; here(a - 4, 0, kind === 'flood' ? `<path d="M${-h} 1Q${-h * 0.5} -3 0 -.6T${h} -.6V3H${-h}Z" fill="#fff" stroke="${DEEP}" stroke-width=".4"/>` : `<rect x="${-h}" y="-1.1" width="${h * 2}" height="2.2" rx="1" fill="${RED}"/>${Array.from({ length: 9 }, (_, i) => `<path d="M${-h + 0.4 + (i * (h * 2 - 0.8)) / 8.6} -1l.35 -1.5l.35 1.5Z" fill="#22282C"/>`).join('')}<rect x="-2.6" y="1.1" width="5.2" height="5.4" rx=".6" fill="${kind === 'cutter' ? '#4f8a4b' : GOLD}" stroke="#fff" stroke-width=".3"/>`); }
  // where it begins, where it is kept, where it ends
  here(4, 0, `<circle r="3.6" fill="${INK}" opacity=".18" cx=".5" cy=".6"/><circle r="2.9" fill="none" stroke="#F08A1C" stroke-width="1.5"/><circle r="2.9" fill="none" stroke="#FFF0CF" stroke-width="1.5" stroke-dasharray="2.28 2.28"/><circle r="1.3" fill="#C9D2D6" stroke="#8b979c" stroke-width=".25"/><circle r=".95" fill="${RED}"/>${['#F2B233', '#E4442C', '#8C5BD6', '#2F9A94'].map((q, i) => `<circle cx="${Math.sin((i * Math.PI) / 2) * 3.4}" cy="${Math.cos((i * Math.PI) / 2) * 3.4}" r="1.05" fill="${q}" stroke="#fff" stroke-width=".3"/>`).join('')}`);
  const html = [], tag = (x, y, body, cls, more = '') => html.push(`<div class="${cls}" style="left:${f(x)}px;top:${f(y)}px;${more}">${body}</div>`);
  for (const q of c.saves) { const [x, y] = at(q.s, 0); tag(x, y, `<b>⚑</b>چك بوينت ${num(q.n)}`, 'save'); }
  { const [x, y] = at(4, 0); tag(x + (c.id === 1 ? 92 : -92), y + 6, 'البداية', 'end'); const [u, v] = at(total - 4, 0); tag(u, v, text.end, 'end finish'); }
  text.places.forEach(([name, title, why, hard], i) => {
    const [x, y] = spots[i], [mx, my] = at(middle(c, r, name), 0); svg.push(`<path d="M${f(mx)} ${f(my)}L${f(x)} ${f(y)}" stroke="${INK}" stroke-width="2.5" stroke-dasharray="2 7" stroke-linecap="round" opacity=".55"/>`);
    html.push(`<div class="place h${hard}" style="left:${f(x)}px;top:${f(y)}px"><h3><i>${num(i + 1)}</i>${title}</h3><p>${why}</p></div>`);
  });
  const head = `<header><div><small>الفصل ${['', 'الأول', 'الثاني', 'الثالث'][c.id]}</small><h1>${c.name}</h1><p>${text.sub}</p></div><ul><li><b>${num(Math.round(total / 10) * 10)}</b> متر</li><li><b>${num(text.places.length)}</b> عوائق</li><li><b>${num(c.saves.length)}</b> چك بوينت</li></ul><div class="key"><span class="h1">خفيف</span><span class="h2">وسط</span><span class="h3">صعب</span><span class="kill">أحمر بشوك = طگة</span></div></header>`;
  return { H, html: `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><link rel="stylesheet" href="${url('fonts/fonts.css')}"><style>
  *{box-sizing:border-box;margin:0}body{width:${W}px;height:${H}px;position:relative;font-family:Tajawal,sans-serif;color:${INK};background:linear-gradient(${tone.land[0]},${tone.land[1]});overflow:hidden}
  svg.map{position:absolute;inset:0}header{position:absolute;inset:0 0 auto 0;height:${TOP}px;padding:34px 44px 0;background:linear-gradient(#1d4f4b,#275B57);color:#fff;border-radius:0 0 44px 44px;z-index:5}
  header small{display:block;font-size:27px;font-weight:700;color:#97EBE4;margin-bottom:8px}h1{font-size:66px;font-weight:800;line-height:1.05}header p{font-size:28px;font-weight:500;color:#d9f3ef;margin-top:6px}
  header ul{position:absolute;left:44px;top:36px;list-style:none;padding:0;text-align:left;font-size:27px;line-height:1.45}header ul b{font-size:38px;font-weight:800;color:${GOLD}}header em{font-style:normal;font-size:21px;color:#97EBE4}
  .key{position:absolute;left:44px;bottom:22px;display:flex;gap:12px}.key span{font-size:23px;font-weight:700;padding:3px 18px 0;border-radius:30px;color:#fff}.key .h1{background:#2F9A94}.key .h2{background:#D9921B}.key .h3{background:${RED}}.key .kill{background:#22282C;border-bottom:5px solid ${RED};border-radius:8px}
  .place{position:absolute;width:308px;transform:translate(-50%,-50%);background:rgba(255,253,247,.94);border-radius:20px;padding:11px 16px 12px;box-shadow:0 5px 18px rgba(22,63,60,.17);border-right:9px solid #2F9A94}.place.h2{border-color:#D9921B}.place.h3{border-color:${RED}}
  h3{font-size:31px;font-weight:800;line-height:1.15;display:flex;align-items:center;gap:9px}h3 i{font-style:normal;min-width:40px;height:40px;border-radius:50%;background:${INK};color:#fff;font-size:26px;display:grid;place-items:center;padding-top:4px;flex:none}.place p{font-size:24.5px;font-weight:500;line-height:1.3;margin-top:4px}
  .save{position:absolute;transform:translate(-50%,-50%);background:${GOLD};color:${INK};font-weight:800;font-size:29px;padding:7px 20px 4px;border-radius:40px;border:4px solid #fff;box-shadow:0 5px 14px rgba(22,63,60,.25);white-space:nowrap}.save b{margin-left:8px}
  .end{position:absolute;transform:translate(-50%,-50%);background:${INK};color:#fff;font-weight:800;font-size:29px;padding:7px 22px 4px;border-radius:40px;white-space:nowrap}.finish{background:${RED};font-size:33px;border:4px solid #fff}
  </style><body><svg class="map" width="${W}" height="${H}"><defs><linearGradient id="water" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8FE0D8"/><stop offset=".5" stop-color="${RIVER}"/><stop offset="1" stop-color="#5DB9B0"/></linearGradient></defs>${svg.join('')}</svg>${html.join('')}${head}</body></html>` };
}
function middle(c, r, name) { const i = c.course.findIndex((p) => p.name === name); return r.starts[i] + c.course[i].len / 2; }

const load = createRequire(import.meta.url), { chromium } = (() => { try { return load('playwright'); } catch { return createRequire('/opt/node22/lib/node_modules/')('playwright'); } })();
const b = await chromium.launch(); fs.mkdirSync(OUT, { recursive: true });
for (const c of CHAPTERS) { if (ONLY.length && !ONLY.includes(c.id)) continue; const { H, html } = draw(c), file = path.join(OUT, `plan${c.id}.html`); fs.writeFileSync(file, html); const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 }); await p.goto(pathToFileURL(path.resolve(file)).href); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: path.join(OUT, `plan${c.id}.png`) }); console.log(`plan${c.id}.png`, W, H); }
await b.close();
