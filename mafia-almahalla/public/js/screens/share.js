// The way in for the others: one code to point a camera at, the link behind it, and the four digits.
import { html, useMemo } from '../../vendor/preact.js';
import { correction, generate } from '../../vendor/qr.js';
import { inviteUrl } from '../net.js';
import { num } from '../shared/say.js';
import { S, set, toast } from '../store.js';
import { Btn, Icon, Sheet } from '../ui.js';

export const invite = () => set({ sheet: { is: 'share' } });

/** Dark on white with four empty squares around, as cameras want it: this one does not follow the look of the game. */
export function Qr({ text }) {
  const [n, d] = useMemo(() => {
    const q = generate(text, { minCorrectionLevel: correction.M });
    let d = '';
    for (let y = 0; y < q.size; y++) for (let x = 0, w; x < q.size; x += w + 1) {
      for (w = 0; q.get(x + w, y);) w++;
      if (w) d += `M${x + 4} ${y + 4}h${w}v1h-${w}z`;
    }
    return [q.size + 8, d];
  }, [text]);
  return html`<svg class="qr" viewBox=${`0 0 ${n} ${n}`} shape-rendering="crispEdges" role="img" aria-label="باركود الغرفة"><path fill="#fff" d=${`M0 0h${n}v${n}H0z`} /><path fill="#0B2224" d=${d} /></svg>`;
}

async function copy() {
  try {
    await navigator.clipboard.writeText(inviteUrl());
    toast('الرابط انّسخ. دزّه للربع.');
  } catch { toast(`گوللهم الرمز: ${num(S.v.code)}`); }
}
async function send() {
  if (!navigator.share) return copy();
  try {
    await navigator.share({ title: 'مافيا المحلة', text: `مافيا المحلة. رمز الغرفة ${num(S.v.code)}`, url: inviteUrl() });
  } catch (e) { if (e?.name !== 'AbortError') copy(); }
}

export const ShareSheet = () => html`<${Sheet} title="صوّر وادخل رأساً"><div class="share">
  <${Qr} text=${inviteUrl()} />
  <p>خلوا الكاميرا عليه وتطبون للغرفة رأساً.</p>
  <p class="or">أو اكتبوا الرمز <b>${num(S.v.code)}</b></p>
  <${Btn} big on=${send}><${Icon} is="share" />دز الرابط<//>
  ${navigator.share && html`<${Btn} kind="plain" on=${copy}><${Icon} is="copy" />انسخه<//>`}
</div><//>`;
