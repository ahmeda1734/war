"""A small orchestra: notes in, a finished stereo recording out.

Each section is played by FluidSynth on real recorded instruments, then seated on a stage
(left/right, near/far), given the same concert hall, and mastered.
Instruments: MuseScore General (MIT, strings from VSCO 2 CE, CC0). See LICENSES.md.
"""
import os, subprocess, tempfile, re
import numpy as np, soundfile as sf, mido, pyloudnorm
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.ndimage import maximum_filter1d, uniform_filter1d

SR = 44100
FONT = os.environ.get('RAYAT_FONT', '/usr/share/sounds/sf2/MuseScore_General_Full.sf2')
PPQ = 480
N = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}

def pitch(s):
    m = re.fullmatch(r'([A-G])([#b]*)(-?\d)', s)
    if not m: raise ValueError(s)
    return N[m[1]] + m[2].count('#') - m[2].count('b') + 12 * (int(m[3]) + 1)

# name: (bank, program, pan -1..1, distance 0..1, gain dB, expressive)
SEAT = {
    'vln1': (21, 49, -0.55, 0.35, 4, 1), 'vln2': (26, 49, -0.25, 0.45, 1, 1), 'vla': (31, 49, 0.2, 0.45, 0, 1), 'vc': (41, 49, 0.45, 0.35, 2, 1), 'cb': (51, 49, 0.6, 0.45, 4, 1),
    'vln1f': (20, 48, -0.5, 0.3, 5, 0), 'vln2f': (25, 48, -0.25, 0.35, 6, 0), 'vlaf': (30, 48, 0.2, 0.35, 6, 0), 'vcf': (40, 48, 0.42, 0.28, 6, 0), 'cbf': (50, 48, 0.55, 0.35, 7, 0),
    'pizz': (0, 45, 0.1, 0.35, 0, 0), 'trem': (21, 44, -0.4, 0.5, -2, 1), 'cello': (17, 42, 0.18, 0.15, 4, 1), 'violin': (17, 40, -0.15, 0.15, 2, 1),
    'horn': (17, 60, -0.3, 0.6, 0, 1), 'tpt': (17, 56, 0.25, 0.65, 2, 1), 'tbn': (17, 57, 0.4, 0.65, -10, 1), 'tuba': (17, 58, 0.5, 0.65, 1, 1),
    'choir': (17, 52, 0.0, 0.8, -2, 1), 'ooh': (17, 53, 0.0, 0.7, 3, 1),
    'flute': (17, 73, -0.12, 0.35, 3, 1), 'oboe': (17, 68, 0.1, 0.35, 1, 1), 'cor': (17, 69, 0.12, 0.3, 6, 1), 'clar': (17, 71, 0.15, 0.4, 3, 1), 'bsn': (17, 70, 0.25, 0.45, -1, 1), 'ney': (17, 77, -0.08, 0.3, 3, 1),
    'harp': (0, 46, -0.45, 0.35, 4, 0), 'lute': (0, 24, 0.22, 0.15, 0, 0), 'dulc': (0, 15, -0.3, 0.3, -4, 0),
    'timp': (0, 47, 0.1, 0.7, 7, 0), 'taiko': (0, 116, -0.05, 0.6, 9, 0), 'gran': (8, 116, 0.0, 0.7, 8, 0), 'bell': (0, 14, 0.3, 0.8, -6, 0), 'glock': (0, 9, -0.3, 0.6, -9, 0), 'kit': (128, 48, 0.15, 0.65, 6, 0),
}

class Score:
    def __init__(self, bpm, bars, meter=4, seed=1, tail=5.0):
        self.bpm, self.bars, self.meter, self.tail = bpm, bars, meter, tail
        self.parts, self.r = {}, np.random.default_rng(seed); self.tempo = [(0.0, bpm)]
    def ritard(self, beat, bpm): self.tempo.append((beat, bpm))
    def sec(self, beat):
        t, last, b = 0.0, 0.0, self.tempo[0][1]
        for at, q in sorted(self.tempo[1:]):
            if at >= beat: break
            t += (at - last) * 60 / b; last, b = at, q
        return t + (beat - last) * 60 / b
    def note(self, who, at, dur, p, v=80):
        """beats from the start, beats long, pitch, strength"""
        self.parts.setdefault(who, []).append((at, dur, pitch(p) if isinstance(p, str) else int(p), v))
    def line(self, who, at, text, v=80, legato=1.03, up=0):
        """'D4:2 E4:1 r:1 F4:.5' one after another. ! accents, ~ softer. Returns the next beat."""
        for w in text.split():
            if w == '|': continue
            acc = w.count('!') * 14 - w.count('~') * 14; w = w.strip('!~'); n, d = w.split(':'); d = float(d)
            if n != 'r':
                for q in n.split('+'): self.note(who, at, d * legato, pitch(q) + up, v + acc)
            at += d
        return at
    def chord(self, who, at, dur, ps, v=70):
        for p in ps.split() if isinstance(ps, str) else ps: self.note(who, at, dur, p, v)
    def swell(self, who, points):
        """how loud a section breathes over time: [(beat, 0..127), ...]"""
        self.parts.setdefault('~' + who, []).extend(points)

    def _midi(self, who, path):
        bank, prog, *_ , expr = SEAT[who]; mid = mido.MidiFile(ticks_per_beat=PPQ); tr = mido.MidiTrack(); mid.tracks.append(tr)
        ev = [(0, 0, mido.Message('control_change', channel=0, control=0, value=bank if bank < 128 else 0))]
        ch = 9 if bank == 128 else 0; ev = [] if ch == 9 else ev
        ev.append((0, 1, mido.Message('program_change', channel=ch, program=prog)))
        ev += [(0, 2, mido.Message('control_change', channel=ch, control=c, value=v)) for c, v in ((7, 110), (10, 64), (91, 0), (93, 0), (11, 127))]
        tick = lambda b: int(max(0, self.sec(b)) * 1000)  # one tick is a millisecond
        pts = sorted(self.parts.get('~' + who, [])) or [(0, 92)]
        if expr:
            end = self.bars * self.meter + 4; xs, ys = zip(*pts)
            for b in np.arange(0, end, 0.125):
                v = np.interp(b, xs, ys) + 2.2 * np.sin(b * 1.7 + len(who)); ev.append((tick(b), 2, mido.Message('control_change', channel=ch, control=2, value=int(np.clip(v, 1, 127)))))
        loose = 0.004 if who in ('taiko', 'timp', 'gran', 'kit') else 0.011
        for at, dur, p, v in self.parts[who]:
            j = self.r.normal(0, loose); a = max(0, self.sec(at) + j + 0.02); z = self.sec(at + dur) + self.r.normal(0, loose)
            vel = int(np.clip(v + self.r.normal(0, 3.5), 8, 127))
            ev.append((int(a * 1000), 4, mido.Message('note_on', channel=ch, note=p, velocity=vel))); ev.append((int(max(z, a + 0.05) * 1000), 3, mido.Message('note_off', channel=ch, note=p, velocity=40)))
        ev.sort(key=lambda e: (e[0], e[1])); tr.append(mido.MetaMessage('set_tempo', tempo=PPQ * 1000)); last = 0
        for t, _, m in ev: tr.append(m.copy(time=t - last)); last = t
        mid.save(path)

    def play(self, who):
        with tempfile.TemporaryDirectory() as d:
            m, w = f'{d}/a.mid', f'{d}/a.wav'; self._midi(who, m)
            subprocess.run(['fluidsynth', '-ni', '-q', '-g', '0.5', '-r', str(SR), '-R', '0', '-C', '0', '-o', 'synth.midi-bank-select=mma' if False else 'synth.midi-bank-select=gs', '-o', 'synth.polyphony=512', '-T', 'wav', '-O', 'float', '-F', w, FONT, m], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            x, _ = sf.read(w, dtype='float32', always_2d=True)
        return x if x.shape[1] == 2 else np.repeat(x, 2, 1)

    def length(self): return int((self.sec(self.bars * self.meter) + self.tail) * SR)
    def mix(self, only=None, gains=None):
        from concurrent.futures import ThreadPoolExecutor
        who = [k for k in self.parts if k[0] != '~' and (not only or k in only)]; L = self.length(); dry = np.zeros((L, 2), np.float32); wet = np.zeros((L, 2), np.float32); self.levels = {}
        with ThreadPoolExecutor(4) as ex: got = dict(zip(who, ex.map(self.play, who)))
        for k in who:
            x = got[k][:L]; x = np.pad(x, ((0, L - len(x)), (0, 0))); _, _, pan, far, db, _ = SEAT[k]; db += (gains or {}).get(k, 0)
            m = x.mean(1); s = (x[:, 0] - x[:, 1]) / 2 * 0.6; a = (pan + 1) * np.pi / 4
            y = np.stack([m * np.cos(a) * 1.414 + s, m * np.sin(a) * 1.414 - s], 1) * 10 ** (db / 20)
            if k not in ('timp', 'taiko', 'gran', 'cb', 'cbf', 'tuba', 'vc', 'vcf', 'kit', 'bsn', 'tbn'): y = hp(y, 110)
            if far > 0.5: y = lp(y, 11000 - 5000 * (far - 0.5) * 2)
            self.levels[k] = 20 * np.log10(np.sqrt((y ** 2).mean()) + 1e-9); z = hp(y, 250); self.table = getattr(self, 'table', {}); self.table[k] = [20 * np.log10(np.sqrt((z[int(self.sec(b) * SR):int(self.sec(b + self.meter * 4) * SR)] ** 2).mean()) + 1e-9) for b in range(0, self.bars * self.meter, self.meter * 4)]
            dry += y * (1 - far * 0.55); wet += y * (0.28 + far * 0.62)
        return dry + hall(wet)

def hp(x, f): return sosfilt(butter(2, f, 'high', fs=SR, output='sos'), x, axis=0).astype(np.float32)
def lp(x, f): return sosfilt(butter(1, f, 'low', fs=SR, output='sos'), x, axis=0).astype(np.float32)

_ir = None
def hall(x, rt=2.3):
    """a stone hall: a few early echoes, then a long tail that loses its highs first"""
    global _ir
    if _ir is None:
        r = np.random.default_rng(7); n = int(SR * rt * 1.25); t = np.arange(n) / SR; ir = np.zeros((n, 2), np.float32)
        for lo, hi, k in ((60, 400, 1.12), (400, 2000, 1.0), (2000, 5500, 0.66), (5500, 12000, 0.36)):
            b = sosfilt(butter(2, (lo, hi), 'band', fs=SR, output='sos'), r.normal(size=(n, 2)), axis=0); ir += (b * np.exp(-6.9 * t / (rt * k))[:, None]).astype(np.float32)
        ir *= np.minimum(1, t / 0.035)[:, None] ** 1.5; ir /= np.sqrt((ir ** 2).sum(0)).mean(); ir *= 0.62
        for ms, g in ((17, .22), (23, .2), (31, .17), (41, .13), (53, .1), (67, .08)):
            c = r.random() * 0.6 + 0.2; i = int(ms / 1000 * SR); ir[i, 0] += g * c * 1.4; ir[i + int(r.random() * 200), 1] += g * (1 - c) * 1.4
        _ir = ir
    return np.stack([fftconvolve(x[:, c], _ir[:, c])[:len(x)] for c in (0, 1)], 1).astype(np.float32)

def master(x, lufs=-17.0, peak=-1.5, fade=0.0):
    """tidy lows, a touch of air, glue, target loudness, peaks held"""
    x = hp(x, 38); x = x - lp(x, 75) * 0.3; air = x - lp(x, 3800); x = x + air * 0.9
    # slow glue: loud passages come down a little
    e = np.sqrt(uniform_filter1d((x ** 2).mean(1), int(SR * 0.25)) + 1e-9); th = np.percentile(e, 70); g = np.minimum(1, (th / np.maximum(e, 1e-6)) ** 0.3); x = x * g[:, None]
    # phone speakers in a noisy room: lift the quiet pages a little, slowly
    e = np.sqrt(uniform_filter1d((x ** 2).mean(1), int(SR * 5)) + 1e-9); th = np.percentile(e, 80); g = np.clip((th / np.maximum(e, 1e-6)) ** 0.42, 1, 2.6); n = int(SR * 5); g[-n:] = np.minimum(g[-n:], g[-n]); x = x * uniform_filter1d(g, int(SR * 2), mode='nearest')[:, None]
    for _ in range(2): x = x * 10 ** ((lufs - pyloudnorm.Meter(SR).integrated_loudness(x)) / 20); x = limit(x, 10 ** (peak / 20))
    if fade: n = int(fade * SR); x[-n:] *= (np.cos(np.linspace(0, np.pi, n)) * .5 + .5)[:, None]
    return x.astype(np.float32)
def limit(x, c):
    w = int(SR * 0.006); p = maximum_filter1d(np.abs(x).max(1), w * 2 + 1); g = np.minimum(1, c / np.maximum(p, 1e-9)); g = uniform_filter1d(np.minimum(g, uniform_filter1d(g, int(SR * 0.05))), w); return np.clip(x * g[:, None], -c, c)
