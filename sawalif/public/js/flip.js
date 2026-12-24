// The great moment: somebody shouted, and now a card turns over, as slowly as people can bear.
// The server waits by the same list of beats (FLIP in shared/beats.js), so all phones land together.
import { LIAR } from '../art/logo.js';
import { face, nose } from '../art/faces.js';
import { svg } from '../art/ink.js';
import { FLIP } from '../shared/beats.js';
import { claimOf, LIES, TRUTH, joke, line } from './lines.js';
import { buzz, drum, hush, play } from './sfx.js';
import { S, house, meId, who } from './store.js';
import { burst } from './fx.js';
import { Back, Card, Mug, html, raw, useEffect, useMemo, useMoments } from './ui.js';

const BEATS = [FLIP.lift, FLIP.turn, FLIP.land, FLIP.land + 420];

/** What turns up when it was a lie: nobody in particular, with a very long nose. */
function LiarCard() {
  const s = useMemo(() => svg(face(LIAR, 'shock') + nose(LIAR, 3, false), '0 0 120 120'), []);
  return html`<span class="card liar-card"><b>چذبة!</b><span class="bust" dangerouslySetInnerHTML=${raw(s)} /></span>`;
}

export function Flip() {
  const P = S.t.phase, c = P.claim, lie = !P.truth, [n, live] = useMoments(BEATS), me = meId();
  useEffect(() => {
    if (n === 0 && live2(0)) play('liar', who(P.person).face);
    if (n === 2 && live(1)) drum(FLIP.land - FLIP.turn, 0, 'roll');
    if (n === 3 && live(2)) {
      hush();
      play('stamp');
      if (c.person === me || P.person === me) buzz((c.person === me) === lie ? [120, 60, 200] : 60);
      burst(innerWidth / 2, innerHeight * 0.45, lie ? ['#FFD93D', '#FFF8EC', '#7B61FF'] : ['#FFD93D', '#FFF8EC', '#FF8FC7'], 14, 2.4);
    }
    if (n === 4 && live(3)) { play(lie ? 'grow' : 'right'); setTimeout(() => play(lie ? 'laugh' : 'boo'), lie ? 700 : 500); }
  }, [n]);
  useEffect(() => hush, []);
  const landed = n >= 3, [i] = claimOf(c, P.act), old = who(c.person).nose, now = lie && n >= 4 ? old + 1 : old;
  const loser = lie ? c.seat : P.by;
  return html`<main class=${`screen stage flip b${n} ${landed ? (lie ? 'tone-coral' : 'tone-teal') : ''}`}>
    <div class="shouter"><${Mug} id=${P.person} mood=${landed ? (lie ? 'laugh' : 'cry') : 'angry'} flip bare />
      <b class="bubble">چذّاب!</b></div>
    <div class="turner" aria-live="polite"><div class="in">
      <${Back} />
      <span class="front">${lie ? html`<${LiarCard} />` : c.not ? html`<span class="both">${P.hand.map(h => html`<${Card} c=${h} />`)}</span>` : html`<${Card} c=${c.char} />`}</span></div>
      ${landed && html`<b class="stamp">${lie ? 'چذّاب!' : 'صدگ!'}</b>`}</div>
    <div class="accused"><${Mug} id=${c.person} mood=${landed ? (lie ? 'shock' : 'smug') : 'sweat'} level=${now} grow=${n >= 4 && lie ? 1 : 0} />
      <p>${landed ? html`<b>${joke(lie ? LIES : TRUTH, S.t.turns)}</b><span>${line('ورقة من {s} راح تنحرگ.', { s: house(loser) })}</span>`
        : html`<span><bdi>${who(c.person).name}</bdi> ${who(c.person).g === 'f' ? 'گالت' : 'گال'}:</span><b>${i}</b>`}</p></div>
  </main>`;
}
/** Only the ones who were here when it was shouted hear it. */
const live2 = () => performance.now() - S.at < 500;
