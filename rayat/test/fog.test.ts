import { expect, it } from 'vitest';
import { Fog } from '../src/client/fog.ts';
import { Sim } from '../src/sim/sim.ts';

const sim = () => new Sim({ seed: 3, seats: [{ name: 'A', team: 0, faction: 'palm', ai: 0, color: 0 }, { name: 'B', team: 1, faction: 'storm', ai: 1, color: 1 }] });

it('what was explored is known again after the page was loaded anew', () => {
  const s = sim(), a = new Fog(s), b = new Fog(s); for (let i = 0; i < a.seen.length; i++) a.seen[i] = i % 7 === 0 || i > 9000 ? 1 : 0;
  b.recall(JSON.parse(JSON.stringify(a.memory()))); expect([...b.seen]).toEqual([...a.seen]);
});
it('what is damaged or of another map is ignored, and nothing seen meanwhile is forgotten', () => {
  const f = new Fog(sim()); f.seen[5] = 1; const was = [...f.seen]; for (const bad of ['', 'AAAA', '%%%', undefined, 7 as never]) f.recall(bad); expect([...f.seen]).toEqual(was);
  const g = new Fog(sim()); g.seen[8] = 1; f.recall(g.memory()); expect(f.seen[5]).toBe(1); expect(f.seen[8]).toBe(1);
});
