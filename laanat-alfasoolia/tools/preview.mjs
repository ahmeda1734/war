// The game as a plain folder that plays alone, for a private link or any host of files: node tools/preview.mjs OUT
// Rooms need our server (npm start), so what only they use stays out. Without `data-v` on <html> the page knows that it is on its own.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { ahead } from '../server/site.js';
const root = new URL('..', import.meta.url).pathname, out = resolve(process.argv[2] ?? ''); if (!process.argv[2] || (existsSync(out) && readdirSync(out).length)) { console.error('name a new or empty folder'); process.exit(1); }
const NOT = /(^|\/)(sw\.js|app\.webmanifest|net\.js|line\.js|share\.jpg|icon-\d+\.png|.*\.glb)$/, ABOUT = 'لعبة تعاون عراقية مضحكة للموبايل: كم حيوان على نجادة وحدة بنهر ملتوي كله شوك ونواعير، تدوس وتضل تنطلق بالضرط. لازم يوصل جدر الفاصولية للعرس وهو حار ومليان. هاي نسخة تجربة تنلعب وحدك، بثلاث فصول.';
mkdirSync(out, { recursive: true }); cpSync(join(root, 'public'), out, { recursive: true, filter: (f) => !NOT.test(f) }); cpSync(join(root, 'shared'), join(out, 'shared'), { recursive: true });
let page = readFileSync(join(out, 'index.html'), 'utf8'); const cut = (what, by = '') => { if (!what.test(page)) throw new Error(`index.html has changed: ${what}`); page = page.replace(what, by); };
cut(/<link rel="manifest"[^\n]*\n/); cut(/<!--share-->\n/); cut(/(<title>[^<]*<\/title>)/, `$1\n<meta name="claude:search" content="${ABOUT}">`); 
cut(/<html /, '<html data-models="all.json" '); const models = join(root, 'public/models'); writeFileSync(join(out, 'models/all.json'), JSON.stringify(Object.fromEntries(readdirSync(models).map((f) => [f.replace('.glb', ''), readFileSync(join(models, f)).toString('base64')])))); // such hosts do not serve .glb
const all = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? all(join(d, f)) : [join(d, f)])), list = all(out); cut(/<!--ahead-->/, ahead(list.map((f) => relative(out, f)), './')); writeFileSync(join(out, 'index.html'), page);
console.log(`${list.length} files, ${(list.reduce((n, f) => n + statSync(f).size, 0) / 1048576).toFixed(1)} MB in ${out}`);
