// npm run build: squeezes every file once, so that a small server starts without work
import { build } from '../server/site.js';
const { n, from, to } = build(); console.log(`${n} files, ${(from / 1024).toFixed(0)} KB -> ${(to / 1024).toFixed(0)} KB`);
