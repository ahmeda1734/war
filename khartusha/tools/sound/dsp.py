"""What every noise and every tune of the game is made with. 44.1 kHz; mono is (n,), stereo is (2, n)."""
import glob, os, subprocess, tempfile
import numpy as np
from scipy.signal import butter, fftconvolve, lfilter, sosfilt
SR = 44100; R = np.random.default_rng(5); FONT = os.environ.get('KH_FONT', '/usr/share/sounds/sf3/MuseScore_General.sf3'); SRC = os.environ.get('KH_SOUNDS', '')
S = lambda sec: int(round(sec * SR))
T = lambda sec: np.arange(S(sec)) / SR
PI2 = 2 * np.pi
def read(path, ch=1):
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float); return x if ch == 1 else x.reshape(-1, ch).T
def load(pat):
    """A recording, by its file name, loudest point 1."""
    x = read(sorted(glob.glob(os.path.join(SRC, '**', pat), recursive=True))[0]); return x / max(1e-6, np.abs(x).max())
def write(path, x, kbps=None):
    x = np.atleast_2d(x); p = ['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(len(x)), '-i', '-', '-map_metadata', '-1'] + (['-codec:a', 'libmp3lame', '-b:a', f'{kbps}k'] if kbps else []) + [path]; subprocess.run(p, input=x.T.astype(np.float32).tobytes(), check=True)
noise = lambda sec: R.standard_normal(S(sec))
def filt(x, kind, f, order=2): return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x)
def cut(x, a, b, fade=0.02): y = x[S(a):S(b)].copy(); n = min(len(y), S(fade)); y[-n:] *= np.linspace(1, 0, n); m = min(len(y), 60); y[:m] *= np.linspace(0, 1, m); return y
def rate(x, r): n = int(len(x) / r); return np.interp(np.arange(n) * r, np.arange(len(x)), x)
def env(sec, a, d): t = T(sec); return np.minimum(1, t / max(1e-4, a)) * np.exp(-np.maximum(0, t - a) / d)
def fit(x, n): return x[..., :n] if x.shape[-1] >= n else np.concatenate([x, np.zeros(x.shape[:-1] + (n - x.shape[-1],))], -1)
def mix(*parts):
    n = max(S(at) + x.shape[-1] for x, at, _ in parts); two = any(x.ndim > 1 for x, _, _ in parts); y = np.zeros((2, n) if two else n)
    for x, at, g in parts: y[..., S(at):S(at) + x.shape[-1]] += x * g
    return y
def thump(f0, f1, sec, d, fall=22): t = T(sec); f = f1 + (f0 - f1) * np.exp(-t * fall); return np.sin(PI2 * np.cumsum(f) / SR) * np.exp(-t / d)
def saw(f):
    dt = f / SR; ph = np.cumsum(dt) % 1.0; y = 2 * ph - 1; m = ph < dt; t = ph[m] / dt[m]; y[m] -= t + t - t * t - 1; m = ph > 1 - dt; t = (ph[m] - 1) / dt[m]; y[m] -= t * t + t + t + 1; return y
def sweep(x, fc, q=0.8, kind='low', block=64):
    """A filter whose corner moves: `fc` has one value for each sample."""
    y = np.empty_like(x); z = np.zeros(2)
    for i in range(0, len(x), block):
        w = PI2 * min(max(fc[i], 20.0), SR * 0.45) / SR; c, a = np.cos(w), np.sin(w) / (2 * q); a0 = 1 + a
        b = [(1 - c) / 2, 1 - c, (1 - c) / 2] if kind == 'low' else [(1 + c) / 2, -(1 + c), (1 + c) / 2] if kind == 'high' else [a, 0.0, -a]
        y[i:i + block], z = lfilter(np.array(b) / a0, [1.0, -2 * c / a0, (1 - a) / a0], x[i:i + block], zi=z)
    return y
def pan(x, p): a = (p + 1) * np.pi / 4; return np.stack([x * np.cos(a), x * np.sin(a)]) * 1.0
def space(sec, dark=1.0, seed=1, first=((0.013, 5), (0.021, 4), (0.034, 3), (0.047, 2))):
    """The coffeehouse as an echo: brick, a wooden ceiling, nobody in the chairs. High notes die first."""
    r = np.random.default_rng(seed); n = S(sec); t = np.arange(n) / SR; out = []
    for c in range(2):
        w = r.standard_normal(n); y = sum(filt(w, 'band', [lo, hi], 1) * np.exp(-t * 6.9 / (sec * k)) * g for lo, hi, k, g in ((45, 300, 1.0, 1.0), (300, 1100, 0.82, 1.0), (1100, 3600, 0.52, 0.9 * dark), (3600, 11000, 0.27, 0.6 * dark))); y[:S(0.010)] = 0
        for d, g in first: y[S(d * (1 + 0.07 * c))] += g * (0.6 if c else 1) * 0.5
        out.append(y / np.sqrt((y ** 2).sum()))
    return np.array(out)
def metal(sec, lo=80, hi=2400, n=70, seed=3):
    """A place made of iron: everything said in it goes on ringing, out of tune."""
    r = np.random.default_rng(seed); t = T(sec); out = np.zeros((2, len(t)))
    for f in np.exp(r.uniform(np.log(lo), np.log(hi), n)): d = sec * r.uniform(0.10, 0.34) * (300 / max(300, f)) ** 0.3; a = r.uniform(0.3, 1); out += pan(np.sin(PI2 * f * t + r.uniform(0, 6.28)) * np.exp(-t / d) * a, r.uniform(-0.9, 0.9))
    return out / np.sqrt((out ** 2).sum(1)).max()
def wet(x, ir, g=1.0): x = np.atleast_2d(x); x = np.repeat(x, 2, 0) if len(x) == 1 else x; return np.stack([fftconvolve(x[c], ir[c]) for c in (0, 1)]) * g
def play(program, notes, sec, bank=0, bend=12, gain=0.9):
    """Recorded instruments. notes: (start, length, pitch in half tones (may be broken), loudness 0..1, [(share of the note, half tones away)...])"""
    import mido
    m = mido.MidiFile(ticks_per_beat=480); tr = mido.MidiTrack(); m.tracks.append(tr); tr.append(mido.MetaMessage('set_tempo', tempo=500000)); ev = [(0, mido.Message('control_change', control=c, value=v)) for c, v in ((0, bank), (101, 0), (100, 0), (6, bend), (38, 0))] + [(0, mido.Message('program_change', program=program))]
    for a, l, p, v, *g in notes:
        base = int(round(p)); path = g[0] if g else [(0, 0)]; pts = np.linspace(0, 1, max(2, int(l / 0.012))); off = np.interp(pts, [q for q, _ in path], [h for _, h in path]) + (p - base)
        for q, o in zip(pts, off): ev.append((a + q * l - (0.002 if q == 0 else 0), mido.Message('pitchwheel', pitch=int(np.clip(o / bend * 8191, -8192, 8191)))))
        ev += [(a, mido.Message('note_on', note=base, velocity=int(np.clip(v * 127, 1, 127)))), (a + l, mido.Message('note_off', note=base))]
    now = 0
    for t, e in sorted(ev, key=lambda q: q[0]): k = int(round(max(0, t) * 960)); tr.append(e.copy(time=max(0, k - now))); now = max(now, k)
    d = tempfile.mkdtemp(); m.save(d + '/a.mid'); subprocess.run(['fluidsynth', '-ni', '-q', '-R', '0', '-C', '0', '-g', str(gain), '-r', str(SR), '-F', d + '/a.wav', FONT, d + '/a.mid'], check=True, capture_output=True); return fit(read(d + '/a.wav', 2), S(sec))
def lufs(x):
    import pyloudnorm; return pyloudnorm.Meter(SR).integrated_loudness(np.atleast_2d(x).T)
