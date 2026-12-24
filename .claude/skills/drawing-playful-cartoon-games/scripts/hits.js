// What the game says when something lands: one short line about what it did to this very face.
// Iraqi Arabic; [him|her] picks the form for the person who was hit. Add lines freely.
import { many } from './hurt.js';

export const bend = (s, g) => s.replace(/\[([^|\]]*)\|([^\]]*)\]/g, (_, m, f) => (g === 'f' ? f : m));

const HAT = { 2: ['ت', 'السدارة'], 4: ['', 'الطربوش'], a: ['ت', 'الشفقة'], b: ['', 'العرگچين'], c: ['ت', 'الخوذة'], d: ['ت', 'شفقة الشيف'], f: ['', 'النعال القديم'] };
/** By mark (hurt.js), for the first, the second and the third of its kind: [about somebody, to the one who was hit]. */
const HITS = {
  s: [['بقى على راس[ه|ها]!', 'بقى على راس[ك|چ]!'], ['صاروا اثنين!'], ['صارت عمارة نعل!']],
  x: [['انهارت العمارة!']],
  e: [['ازرگّت عين[ه|ها]!', 'ازرگّت عين[ك|چ]!'], ['والعين الثانية هم!']],
  n: [['صار خشم[ه|ها] شوندرة!', 'صار خشم[ك|چ] شوندرة!']],
  c: [['صار خشم[ه|ها] طماطة!', 'صار خشم[ك|چ] طماطة!']],
  d: [['وگع سن[ه|ها]!', 'وگع سن[ك|چ]!']],
  m: [['مال الشارب!'], ['طلع الشارب تركيب!']],
  g: [['انعوجت المناظر!'], ['وگعت المناظر!']],
  t: [['طماطة بالعين!'], ['والعين الثانية!'], ['صار[|ت] سلطة!', 'صرت[|ي] سلطة!'], ['صار[|ت] معجون!', 'صرت[|ي] معجون!']],
  r: [['[صار عريس|صارت عروسة]!', '[صرت عريس|صرتي عروسة]!'], ['صار[|ت] مزهرية!', 'صرت[|ي] مزهرية!']],
  o: [['دنّگ[|ت] راس[ه|ها]!', 'عبر من فوگ راس[ك|چ]!']],
  '-s': [['الوردة شالت النعال!']], '-e': [['طابت عين[ه|ها]!', 'طابت عين[ك|چ]!']], '-m': [['رجع الشارب!']], '-g': [['رجعت المناظر!']],
  '-n': [['رجع خشم[ه|ها]!', 'رجع خشم[ك|چ]!']], '-d': [['رجع سن[ه|ها]!', 'رجع سن[ك|چ]!']],
  '-t': [['انمسح وجه[ه|ها]!', 'انمسح وجه[ك|چ]!']], '-l': [['راح الورم!']], '-p': [['راحت اللزگة!']],
};
HITS['-c'] = HITS['-n'];
/** p: { face, g: 'm' | 'f' }, e: { what, did, now } as the server sent it, mine: this phone's own face was hit. */
export function hitLine(p, { what, did, now }, mine = false) {
  const [, eyes, , top] = p.face, nth = many(now, did);
  if (did === 'h' || did === '-h') return `${did === 'h' ? 'طار' : 'رجع'}${HAT[top]?.join(' ')}!`;
  if (did === 't' && nth < 3 && '56'.includes(eyes) && many(now, 'g') < 2) return nth > 1 ? 'صارت المناظر كلها حمرة!' : 'اتوصخت المناظر!';
  const list = HITS[did];
  if (!list) return what === 'rose' ? 'كافي ورد!' : 'ما بقى مكان!';
  const [them, you = them] = list[Math.min(Math.max(nth, 1), list.length) - 1];
  return bend(mine ? you : them, p.g);
}
