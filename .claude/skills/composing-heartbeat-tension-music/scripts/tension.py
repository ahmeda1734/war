#!/usr/bin/env python3
"""Music that takes hold of the pulse, written as code. Needs numpy, scipy and ffmpeg. No recordings, no paid service.

    python tension.py demo OUT          an example piece: loops, tension.json, preview.mp3
    python tension.py measure OUT       how loud each loop is (also on a phone), and how the whole grows with the danger
    python tension.py preview OUT       one mp3 from calm to panic to silence, for somebody who can hear it
    python tension.py listen SONG.mp3   what a reference song does: pulse, loudness, low end, holes. Measure it, never copy it.

A piece is a handful of loops of whole bars that all begin together. tension.json says how much of each is heard at which
danger. A game reads the same numbers (music-player.example.ts shows how)."""
import json, os, subprocess, sys, tempfile
import numpy as np
from scipy.signal import butter, fftconvolve, lfilter, sosfilt

SR = 44100; PI2 = 2 * np.pi; PAD = 0.1; rng = np.random.default_rng(1)

# ---- small tools ---------------------------------------------------------------------------------------------------------
def count(sec): return int(round(sec * SR))
def clock(sec): return np.arange(count(sec)) / SR
def noise(sec): return rng.standard_normal(count(sec))
def hz(note): return 440 * 2 ** ((np.asarray(note, float) - 69) / 12)      # 64.5 lies between two keys, and is allowed
def filt(x, kind, f, order=2): return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x)
def top(x): return x / max(1e-9, np.abs(x).max())
def mono(x): return x.mean(0) if x.ndim > 1 else x
def faster(x, k): return np.interp(np.arange(int(len(x) / k)) * k, np.arange(len(x)), x)   # also higher, like a record
def read(path, ch=2):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(float)
    if ch == 1: return x
    one = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=channels', '-of', 'csv=p=0', path], capture_output=True, text=True).stdout.strip() == '1'
    return x.reshape(-1, ch).T * (2 ** .5 if one else 1)      # ffmpeg makes one channel quieter when it becomes two; a browser does not
def write(path, x, kbps=None):
    x = np.atleast_2d(x); mp3 = ['-codec:a', 'libmp3lame', '-b:a', f'{kbps}k'] if kbps else []
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(len(x)), '-i', '-', '-map_metadata', '-1', *mp3, path], input=x.T.astype(np.float32).tobytes(), check=True)
def saw(f):
    """A saw without the false notes a computer adds. `f`: Hz for every sample."""
    dt = f / SR; ph = np.cumsum(dt) % 1.0; y = 2 * ph - 1
    m = ph < dt; t = ph[m] / dt[m]; y[m] -= t + t - t * t - 1
    m = ph > 1 - dt; t = (ph[m] - 1) / dt[m]; y[m] -= t * t + t + t + 1; return y
def throat(x, fc, q=1.2, block=64):
    """A low-pass filter that opens and shuts: `fc` in Hz for every sample."""
    y = np.empty_like(x); z = np.zeros(2)
    for i in range(0, len(x), block):
        w = PI2 * min(max(fc[i], 20.0), SR * 0.45) / SR; c, a = np.cos(w), np.sin(w) / (2 * q); a0 = 1 + a
        y[i:i + block], z = lfilter(np.array([(1 - c) / 2, 1 - c, (1 - c) / 2]) / a0, [1.0, -2 * c / a0, (1 - a) / a0], x[i:i + block], zi=z)
    return y

# ---- instruments: every one gives back a mono sound ----------------------------------------------------------------------
def lub(f0=132, f1=49, d=0.13, hard=2.4, sec=0.5):
    """First half of a heartbeat: meat, then the hollow behind it. The part above 170 Hz is what a phone can say of it."""
    t = clock(sec); b = np.sin(PI2 * np.cumsum(f1 + (f0 - f1) * np.exp(-t * 34)) / SR) * np.exp(-t / d)
    x = np.tanh(hard * (b + 0.45 * filt(noise(sec), 'band', [90, 420]) * np.exp(-t / 0.020))) / np.tanh(hard)
    return x + 1.5 * filt(np.tanh(9 * b), 'band', [240, 950]) * np.exp(-t / 0.055)
def dub(): return lub(168, 60, 0.085, 1.9) * 0.60
def kick(sec=0.45):
    t = clock(sec); b = np.sin(PI2 * np.cumsum(46 + 175 * np.exp(-t * 42) + 900 * np.exp(-t * 420)) / SR) * np.exp(-t / 0.17)
    return 0.9 * np.tanh(3.6 * b) + 0.5 * filt(np.tanh(9 * b), 'band', [180, 900]) * np.exp(-t / 0.06) + 0.18 * filt(noise(sec), 'high', 2500) * np.exp(-t / 0.004)
def hat(d=0.016, low=6800): return top(filt(noise(0.12), 'high', low) * np.exp(-clock(0.12) / d))
# partials: times the note, loudness, seconds to die; and how much of the blow itself is heard
BODIES = {'glass': ([(1, 1, .55), (2.32, .55, .32), (4.25, .35, .18), (6.63, .20, .11), (9.38, .10, .07)], .04), 'box': ([(1, 1, .42), (2.0, .12, .2), (6.27, .35, .05), (17.5, .08, .015)], .05),
          'iron': ([(1, .8, .75), (2.756, 1, .55), (5.404, .8, .34), (8.933, .5, .2), (13.34, .3, .12)], .35), 'wood': ([(1, 1, .040), (2.572, .5, .024), (4.644, .35, .016), (6.984, .2, .012)], .5),
          'skin': ([(1, 1, .14), (1.594, .6, .08), (2.136, .5, .06), (2.653, .35, .04), (3.5, .25, .03)], .3), 'drop': ([(1, 1, .055), (1.5, .3, .03)], .02)}
def struck(body, note, sec=2.5):
    """Something of the place that is hit: glass, box (a musical box), iron, wood, skin, drop. Take what stands in the game's own room."""
    parts, blow = BODIES[body]; t = clock(sec); f = float(hz(note)); bend = 1 + (0.35 * np.exp(-t / 0.018) if body == 'drop' else 0)
    y = sum(np.sin(PI2 * np.cumsum(f * r * (1 + 0.0012 * i) * bend * np.ones(len(t))) / SR) * a * np.exp(-t / d) for i, (r, a, d) in enumerate(parts) if f * r < SR * 0.45)
    y = y + blow * 6 * filt(noise(sec), 'band', [600, 5000]) * np.exp(-t / 0.006); y[:40] *= np.linspace(0, 1, 40); y *= np.clip((sec - t) / 0.05, 0, 1); return top(y)
def breath(sec, inward=True):
    t = clock(sec); x = noise(sec); a = np.sin(np.pi * (t / sec) ** (0.75 if inward else 1.35)) ** 1.8
    return top((filt(x, 'band', [620, 1050] if inward else [380, 760]) + 0.55 * filt(x, 'band', [1500, 2500] if inward else [1000, 1700]) + 0.16 * filt(x, 'high', 4200)) * a)
def whisper(sec, speed=4.3):
    """Words that are none, right behind you."""
    q = clock(sec); v = noise(sec); syl = np.clip(np.sin(PI2 * speed * q + 1.3 * np.sin(PI2 * 1.7 * q)), 0, 1) ** 0.6
    return top((filt(v, 'band', [1500, 2600]) + 0.7 * filt(v, 'band', [3400, 6200]) * (0.5 + 0.5 * np.sin(PI2 * 2.9 * q))) * syl * np.sin(np.pi * q / sec) ** 0.5)
def old_radio(x, seed=9):
    """Out of a small horn, off a worn record that cannot hold a note still."""
    m = top(mono(x)); n = len(m); t = np.arange(n) / SR; r = np.random.default_rng(seed); w = 0.0016 * np.sin(PI2 * 0.55 * t) + 0.0005 * np.sin(PI2 * 6.3 * t)
    m = np.tanh(3.2 * np.interp(np.clip(np.arange(n) + np.cumsum(w), 0, n - 1), np.arange(n), m)); y = filt(m, 'band', [360, 3300], 3) + 0.7 * filt(m, 'band', [820, 1180], 1)
    dust = (r.random(n) > 0.99985) * r.uniform(0.3, 1, n) * np.sign(r.standard_normal(n)); return top(y) + 0.55 * filt(dust, 'band', [900, 6000]) + 0.010 * filt(r.standard_normal(n), 'band', [500, 4500])
def recorded(program, notes, sec, font=os.environ.get('SOUNDFONT', '/usr/share/sounds/sf3/MuseScore_General.sf3')):
    """Real instruments, if `fluidsynth`, `mido` and a free soundfont are there (52 choir, 42 cello, 10 musical box, 111 shanai). notes: (start in seconds, length, note, loudness 0..1)"""
    import mido
    m = mido.MidiFile(ticks_per_beat=480); tr = mido.MidiTrack(); m.tracks.append(tr); tr.append(mido.Message('program_change', program=program)); ev = []
    for a, l, p, v in notes: k = int(round(p)); ev += [(a, 0, mido.Message('pitchwheel', pitch=int(np.clip((p - k) / 2 * 8191, -8192, 8191)))), (a, 1, mido.Message('note_on', note=k, velocity=int(np.clip(v * 127, 1, 127)))), (a + l, 0, mido.Message('note_off', note=k))]
    now = 0
    for t, _, e in sorted(ev, key=lambda q: q[:2]): k = int(round(max(0, t) * 960)); tr.append(e.copy(time=k - now)); now = k
    with tempfile.TemporaryDirectory() as d:
        m.save(d + '/a.mid'); subprocess.run(['fluidsynth', '-ni', '-q', '-R', '0', '-C', '0', '-g', '0.9', '-r', str(SR), '-F', d + '/a.wav', font, d + '/a.mid'], check=True, capture_output=True); x = read(d + '/a.wav')
    y = np.zeros((2, count(sec))); n = min(x.shape[1], y.shape[1]); y[:, :n] = x[:, :n]; return top(y)

# ---- rooms ---------------------------------------------------------------------------------------------------------------
def space(sec, dark=0.8, seed=11):
    """An empty place as an echo. High notes die first."""
    r = np.random.default_rng(seed); n = count(sec); t = np.arange(n) / SR; out = []
    for c in range(2):
        w = r.standard_normal(n); y = sum(filt(w, 'band', [lo, hi], 1) * np.exp(-t * 6.9 / (sec * k)) * g for lo, hi, k, g in ((45, 300, 1.0, 1.0), (300, 1100, .82, 1.0), (1100, 3600, .52, .9 * dark), (3600, 11000, .27, .6 * dark))); y[:count(0.010)] = 0
        for d, g in ((.013, 5), (.021, 4), (.034, 3), (.047, 2)): y[count(d * (1 + .07 * c))] += g * (.6 if c else 1) * .5
        out.append(y / np.sqrt((y ** 2).sum()))
    return np.array(out)
def ringing(sec, seed=3):
    """A place made of iron: whatever is said in it goes on ringing, out of tune."""
    r = np.random.default_rng(seed); t = clock(sec); out = np.zeros((2, len(t)))
    for f in np.exp(r.uniform(np.log(80), np.log(2400), 70)): a = (r.uniform(-.9, .9) + 1) * np.pi / 4; out += np.stack([np.cos(a), np.sin(a)])[:, None] * np.sin(PI2 * f * t + r.uniform(0, 6.28)) * np.exp(-t / (sec * r.uniform(.10, .34) * (300 / max(300, f)) ** .3)) * r.uniform(.3, 1)
    return out / np.sqrt((out ** 2).sum(1)).max()

# ---- a piece -------------------------------------------------------------------------------------------------------------
class Tape:
    """One loop. What still rings at its end rings on over its beginning: no seam."""
    def __init__(self, piece, beats, tail=5.0): self.piece, self.beats, self.n = piece, beats, count(beats * piece.beat); self.x = np.zeros((2, self.n + count(tail)))
    def put(self, sound, beat, gain=1.0, pan=0.0):
        """`beat` may be broken; `pan` goes from -1 to 1."""
        a = (pan + 1) * np.pi / 4; s = sound if sound.ndim > 1 else np.stack([sound * np.cos(a), sound * np.sin(a)]); i = count(beat * self.piece.beat); m = min(s.shape[1], self.x.shape[1] - i)
        if m > 0: self.x[:, i:i + m] += s[:, :m] * gain
        return self
    def fill(self, make, over=2.0):
        """A sound without a beginning: `make(t)` gets the seconds and gives a mono sound; its end melts into its start."""
        s = make(np.arange(self.n + count(over)) / SR); k = np.linspace(0, 1, len(s) - self.n); y = s[:self.n].copy(); y[:len(k)] = y[:len(k)] * np.sqrt(k) + s[self.n:] * np.sqrt(1 - k); late = count(0.011)
        self.x[:, :self.n] += np.stack([y, np.roll(y, late)]); return self
    def done(self, room, iron):
        y = self.x; far = [np.stack([fftconvolve(c, h) for c, h in zip(x, ir)]) * g for x, ir, g in ((y, space(2.6), .62 * room), (filt(y, 'high', 140), ringing(4.5), .22 * iron)) if g]
        out = np.zeros((2, self.n))
        for x in [y, *far]:
            for i in range(0, x.shape[1], self.n): p = x[:, i:i + self.n]; out[:, :p.shape[1]] += p
        return out - out.mean(1, keepdims=True)
class Piece:
    """`bpm`: the heart when it runs. Calm is felt at half of it, so 132 is also a heart of 66. `root`: the lowest note (28 is the low E, 41 Hz)."""
    def __init__(self, bpm=132, root=28, rate=(0.94, 1.12), full=0.55): self.bpm, self.beat, self.root, self.rate, self.full, self.layers = bpm, 60 / bpm, root, rate, full, {}
    def loop(self, name, beats, loud, danger, room=0.15, iron=0.0, stereo=True, kbps=80, rest=0.0):
        """`loud`: LUFS when it is fully up. `danger`: [(danger, share heard)...]. `rest`: how often it is left out for sixteen beats."""
        t = Tape(self, beats); self.layers[name] = dict(tape=t, beats=beats, loud=loud, danger=danger, room=room, iron=iron, stereo=stereo, kbps=kbps, rest=rest); return t
    # sounds that need to know the time and the key
    def drone(self, t, rub=1, lift=(0.50, 0.75), of=None):
        """Two notes that rub so slowly that one only feels ill, and a shudder too fast to count. Between `lift` the whole floor goes up half a tone and nobody says anything."""
        whole = of or t[-1]; up = np.clip((t / whole - lift[0]) * whole / 1.2, 0, 1) - np.clip((t / whole - lift[1]) * whole / 1.6, 0, 1); f = lambda h, d=1.0: hz(self.root + h + up) * d
        x = sum(saw(f(h, d)) * g for h, d, g in ((0, 1, 1), (0, 1.0062, 1), (12, .997, .7), (12 + rub, 1.002, .30), (18, 1, .20), (24, 1.003, .2)))
        x = throat(x, 330 + 210 * np.sin(PI2 * t / whole * 3 - 1.2) + 60 * np.sin(PI2 * t / whole * 7), 1.4); x = 0.45 * filt(x, 'low', 120) + filt(x, 'high', 120)
        return x * (1 - (0.10 + 0.14 * (0.5 - 0.5 * np.cos(PI2 * t / whole))) * (0.5 + 0.5 * np.sin(PI2 * 18.5 * t)))
    def climb(self, t, turns=1, of=None, centre=4.1, wide=1.35):
        """A tone that climbs for ever and never gets anywhere."""
        y = np.zeros(len(t)); speed = turns / (of or t[-1])
        for k in range(9):
            pos = (k + t * speed) % 9; a = np.exp(-((pos - centre) / wide) ** 2); a[pos < 0.05] = 0
            for d, g in ((1, 1), (1.012, .8), (1.5, .25)): y += np.sin(PI2 * np.cumsum(27.5 * 2 ** pos * d) / SR + k) * a * g
        return np.tanh(0.6 * y)
    def bass(self, steps, beats, gate=1.15, duck=0.55):
        """steps: (beat, half tones above the low octave, how hard 0..1, length in beats). Two saws that disagree; the throat opens at every hit, and everything ducks under the pulse."""
        n = count(beats * self.beat); f = np.full(n, float(hz(self.root + 12))); a = np.zeros(n); c = np.full(n, 110.0)
        for b, h, acc, l in steps:
            i = count(b * self.beat); g = min(count(l * self.beat * gate), n - i)
            if g <= 0: continue
            q = np.arange(g) / SR; f[i:] = hz(self.root + 12 + h); a[i:i + g] = np.maximum(a[i:i + g], np.minimum(1, q / .003) * np.exp(-q / .16) * (.65 + .35 * acc) * np.minimum(1, (g / SR - q) / .006)); c[i:i + g] = 120 + (420 + 1500 * acc) * np.exp(-q / .055)
        f = lfilter([.004], [1, -.996], f - f[0]) + f[0]; x = np.tanh(1.6 * (saw(f * 1.004) + saw(f * .9955) + .9 * np.sign(np.sin(PI2 * np.cumsum(f / 2) / SR)))); y = np.tanh(2.4 * throat(x, c, 1.5) * a); y = y + .35 * filt(np.tanh(5 * y), 'band', [260, 1500])
        t = np.arange(n) / SR % self.beat; return (0.55 * filt(y, 'low', 200) + 1.5 * filt(y, 'high', 200)) * (1 - duck * np.exp(-t / .11))
    def save(self, out):
        os.makedirs(out, exist_ok=True); book = dict(bpm=self.bpm, pad=PAD, rate=list(self.rate), full=self.full, layers={})
        for name, l in self.layers.items():
            x = l['tape'].done(l['room'], l['iron']); x = x if l['stereo'] else x.mean(0, keepdims=True); x = top(x) * 0.89; p = count(PAD); write(f'{out}/{name}.mp3', np.concatenate([x[:, -p:], x, x[:, :p]], 1), l['kbps'])
            book['layers'][name] = dict(file=f'{name}.mp3', beats=l['beats'], gain=round(10 ** ((l['loud'] - loud(x)) / 20), 3), danger=[list(q) for q in l['danger']], rest=l['rest'])
        with open(f'{out}/tension.json', 'w') as f: json.dump(book, f, indent=1)
        measure(out)

# ---- listening with numbers ----------------------------------------------------------------------------------------------
def loud(x):
    """LUFS (ITU-R BS.1770). A loop shorter than three seconds is played until it is long enough."""
    x = np.atleast_2d(x); x = np.repeat(x, 2, 0) if len(x) == 1 else x; x = np.tile(x, (1, max(1, int(np.ceil(3 * SR / x.shape[1])))))
    y = lfilter([1.5308412300498355, -2.6509799951536985, 1.1690790799210682], [1.0, -1.6636551132560204, 0.7125954280732254], x); y = lfilter([1.0, -2.0, 1.0], [1.0, -1.9891696736297957, 0.9891990357870394], y)
    w, h = count(.4), count(.1); e = np.cumsum(np.concatenate([[0], (y ** 2).sum(0)])); i = np.arange(0, y.shape[1] - w + 1, h); p = (e[i + w] - e[i]) / w; l = lambda q: -0.691 + 10 * np.log10(np.maximum(q, 1e-12))
    p = p[l(p) > -70]
    if not len(p): return -99.0
    p = p[l(p) > l(p.mean()) - 10]; return float(l(p.mean()))
def phone(x): return filt(x, 'high', 380, 3)      # about what the small loudspeaker of a phone leaves
def pulse(x, slow=45, fast=200):
    """The beat a body would count: the fastest repeat that is nearly as strong as the strongest one."""
    m = mono(x); h = count(.01); on = 0
    for lo, hi, g in ((30, 130, 1.0), (130, 420, 1.0), (420, 2500, .35)):
        y = filt(m, 'band', [lo, hi]); y = y[:len(y) // h * h].reshape(-1, h); e = np.sqrt((y ** 2).mean(1)); e = np.log(e + 0.05 * e.max() + 1e-9); on = on + g * np.maximum(0, np.diff(e, prepend=e[0]))
    on = np.convolve(on, [.25, .5, .25], 'same'); on = on - on.mean(); a = np.correlate(on, on, 'full')[len(on) - 1:]; a = a / a[0] / (1 - np.arange(len(a)) / len(a)).clip(.2)
    k = np.arange(int(6000 / fast), min(int(6000 / slow), len(a) // 2 - 2)); s = np.array([a[max(0, i - 1):i + 2].max() for i in k]); peak = [j for j in range(1, len(k) - 1) if s[j] >= s[j - 1] and s[j] >= s[j + 1]] or [int(s.argmax())]
    best = max(s[j] for j in peak); j = next(j for j in peak if s[j] > .60 * best); i = k[j] + int(np.argmax(a[k[j] - 1:k[j] + 2])) - 1; p, q, r = a[i - 1:i + 2]; return 6000 / (i + .5 * (p - r) / (p - 2 * q + r + 1e-12))
def share(curve, d): return np.interp(d, [q[0] for q in curve], [q[1] for q in curve])
def opened(out):
    with open(f'{out}/tension.json') as f: book = json.load(f)
    p = count(book['pad']); return book, {n: read(f"{out}/{l['file']}")[:, p:p + count(l['beats'] * 60 / book['bpm'])] for n, l in book['layers'].items()}
def play(book, loops, danger, sec, hush=(), only=None):
    """What the player hears while `danger(t)` changes. `hush`: [(from, to)] in seconds, when everything holds its breath."""
    t = clock(sec); d = np.interp(t, *zip(*danger)) if not np.isscalar(danger) else np.full(len(t), float(danger)); lo, hi = book['rate']; pos = np.cumsum(lo + (hi - lo) * d); y = np.zeros((2, len(t)))
    for n, l in book['layers'].items():
        if only and n not in only: continue
        x = loops[n]; m = x.shape[1]; i = pos % m; y += np.stack([np.interp(i, np.arange(m + 1), np.append(c, c[0])) for c in x]) * share(l['danger'], d) * l['gain']
    g = np.ones(len(t))
    for a, b in hush: g[count(a):count(b)] = 0
    k = np.exp(-1 / (.03 * SR)); return y * lfilter([1 - k], [1, -k], g, zi=[k * g[0]])[0]
def measure(out):
    book, loops = opened(out); bad = []
    print(f"{'loop':10s} beats    LUFS   on a phone    seam   (at the level the game plays it, fully up)")
    for n, l in book['layers'].items():
        x = loops[n] * l['gain']; step = np.abs(np.diff(x, axis=1)); seam = float(np.abs(x[:, 0] - x[:, -1]).max() / (np.quantile(step, .999) + 1e-9)); a, b = loud(x), loud(phone(x)); print(f"{n:10s} {l['beats']:5d} {a:7.1f} {b:7.1f} ({b - a:+.0f})  {seam:6.2f}")
        if seam > 2: bad.append(f'{n}: one hears where the loop begins again')
        if b - a < -14: bad.append(f'{n}: a phone plays almost nothing of it; give it something between 200 and 900 Hz')
    print('\ndanger    LUFS   on a phone    peak   pulse felt'); was = -99
    for d in (0, .25, .5, .75, 1):
        x = play(book, loops, d, 30); a, b, p = loud(x), loud(phone(x)), 20 * np.log10(np.abs(x).max()); print(f'{d:6.2f} {a:7.1f} {b:7.1f} ({b - a:+.0f}) {p:7.1f}  {pulse(x):6.0f} a minute')
        if a < was - .5: bad.append(f'at danger {d} it is quieter than before')
        was = a
    print('\n'.join('LOOK: ' + b for b in bad) if bad else '\nnothing to complain about; now somebody has to hear it'); return bad
def preview(out, road=((0, .05), (9, .15), (18, .45), (27, .75), (36, 1), (39, 1), (42.2, .30), (50, .15)), hush=((39, 42),), sec=50):
    """Calm, unease, fear, panic; it stops dead, and in the silence only the heart in your own ears; then the relief."""
    book, loops = opened(out); x = play(book, loops, road, sec, hush); t = clock(sec)
    for a, b in hush:
        for k, s in enumerate(np.arange(a + .55, b - .3, 60 / 66)): y = lub() * .30; i = count(s); x[:, i:i + len(y)] += y; y = dub() * .30; i = count(s + .29); x[:, i:i + len(y)] += y
    x *= np.minimum(1, t / 1.5) * np.clip((sec - t) / 3, 0, 1); x = np.tanh(x * 1.05) / 1.05; write(f'{out}/preview.mp3', x * min(1, .80 / np.abs(x).max()), 160); print(f'{out}/preview.mp3  {sec} s')
def listen(path):
    x = read(path); m = mono(x); sec = len(m) / SR; f = np.abs(np.fft.rfft(m)) ** 2; hzs = np.fft.rfftfreq(len(m), 1 / SR); part = lambda a, b: 100 * f[(hzs >= a) & (hzs < b)].sum() / f.sum()
    print(f'{os.path.basename(path)}: {sec:.0f} s, {loud(x):.1f} LUFS, {loud(phone(x)) - loud(x):+.1f} on a phone, peak {20 * np.log10(np.abs(x).max()):.1f} dB'); print('  energy   ' + '  '.join(f'{a}-{b} Hz {part(a, b):.0f}%' for a, b in ((20, 60), (60, 120), (120, 300), (300, 2500), (2500, 16000))))
    w = 15; print('  pulse    ' + ' '.join(f'{pulse(m[count(a):count(a + w)]):.0f}' for a in np.arange(0, sec - w + .1, w))); print('  loudness ' + ' '.join(f'{loud(x[:, count(a):count(a + 8)]):.0f}' for a in np.arange(0, sec - 4, 8)) + '   (every 8 s)')
    low = filt(m, 'low', 130, 3); h = count(.5); e = 10 * np.log10((low[:len(low) // h * h].reshape(-1, h) ** 2).mean(1) + 1e-12); gone = e < np.quantile(e, .8) - 14; holes, i = [], 0
    while i < len(gone):
        j = i
        while j < len(gone) and gone[j]: j += 1
        if j - i >= 4: holes.append(f'{i / 2:.0f}-{j / 2:.0f}')
        i = max(j, i + 1)
    print('  no bass  ' + (', '.join(holes) + ' s' if holes else 'never'))

# ---- an example ----------------------------------------------------------------------------------------------------------
def demo(out):
    """A ward at night, long after everybody left: a drip, an iron bed, a musical box. Only an example: another game needs its own things, its own key and its own tune."""
    p = Piece(bpm=132, root=28)
    t = p.loop('floor', 64, -25, [(0, 1), (1, .8)], room=.3); t.fill(lambda s: p.drone(s, of=t.beats * p.beat))
    t = p.loop('heart', 8, -21, [(0, 1), (.46, 1), (.60, 0)], stereo=False, kbps=72)
    for i, g in enumerate((1, .93, .98, .90)): t.put(lub(), 2 * i, g); t.put(dub(), 2 * i + .63, .95 * g)
    t = p.loop('breath', 32, -31, [(0, .5), (.4, 1), (1, 1)], room=.1, rest=.2)
    for b in range(0, 32, 8): t.put(breath(3.2 * p.beat, True), b, 1, .15); t.put(breath(3.8 * p.beat, False), b + 3.6, .8, -.15)
    t = p.loop('drip', 32, -27, [(0, .55), (.12, .7), (.34, 1), (1, .9)], room=.5, iron=.5, rest=.12)
    for i in range(32):
        # threes over the fours: the floor seems to tilt
        if i % 3 == 0: t.put(struck('drop', 88 + (0, 1, -5)[i % 9 // 3], .4), i + rng.uniform(-.01, .02), .8 * rng.uniform(.6, 1.1), rng.uniform(-.7, .7))
        for q in range(4): t.put(hat(.008 + .018 * (q == 2), 7400), i + q / 4, (.10, .04, .20, .06)[q] * rng.uniform(.7, 1.2), .3 * (-1) ** q)
    t = p.loop('box', 64, -26, [(0, 1), (.5, .8), (1, .55)], room=.9, iron=.3, rest=.35); E = p.root + 48
    tune = [(0, 12, .8), (1.5, 11, .55), (3, 8, .7), (5, 7, .75), (8, 8, .7), (9.5, 7, .5), (11, 5, .6), (12, 1, .75), (14, 0, .8)]
    for b, h, v in tune + [(b + 16, h if b < 14 else -1, v * .9) for b, h, v in tune]: t.put(struck('box', E + h), b, v, .2)      # the second time the last note is wrong
    late = 40.0
    for i, (h, v) in enumerate(((12, .7), (11, .6), (8, .6), (7, .55), (5, .5), (1, .5))): t.put(struck('box', E + h - .12 * i), late, v, .2); late += 1.5 * 1.12 ** i      # it runs down
    t = p.loop('low', 32, -19, [(0, 0), (.20, 0), (.42, 1), (.60, 1), (1, .6)], room=0, stereo=False, rest=.12); st = []
    for bar in range(7): st += [(bar * 4 + b, h + (1 if bar == 4 else 0), a, .3) for b, h, a in ((0, 0, 1), (.75, 0, .3), (1, 0, .9), (2, 1, 1), (2.75, 0, .3), (3, 0, .9), (3.5, -1 if bar % 2 else 6, .5))]
    st += [(28 + i / 4, 0 if i % 3 else 1, .3 + .04 * i, .25) for i in range(12)]; t.put(p.bass(st, 32) * 1.0, 0)
    t = p.loop('drum', 32, -15.5, [(0, 0), (.44, 0), (.60, 1), (1, 1)], room=.1, iron=.25, stereo=False, kbps=96)
    for b in range(32):
        if b < 31: t.put(kick(), b, 1)
        t.put(dub(), b + .62, .42)
        if b % 4 == 2: t.put(struck('iron', 50, 1.6), b, .34, -.1)
        if b % 8 == 7: [t.put(filt(kick(), 'high', 120), b + q, .34) for q in (.5, .75)]
    t = p.loop('climb', 64, -26, [(0, 0), (.55, 0), (.85, 1), (1, 1)], room=.4); t.fill(lambda s: p.climb(s, 2, t.beats * p.beat))
    t = p.loop('behind', 64, -33, [(0, 0), (.5, 0), (.7, 1), (1, 1)], room=.5, rest=.3)
    for b, s, side in ((6, 1.6, -.9), (23, 1.2, .9), (41, 2.0, .95), (58, 2.2, -.95)): t.put(whisper(s), b, 1, side)
    p.save(out); preview(out)

if __name__ == '__main__':
    todo = dict(demo=demo, measure=measure, preview=preview, listen=listen)
    if len(sys.argv) < 3 or sys.argv[1] not in todo: sys.exit(__doc__)
    if sys.argv[1] == 'listen': [listen(f) for f in sys.argv[2:]]
    else: sys.exit(1 if todo[sys.argv[1]](sys.argv[2]) else 0)
