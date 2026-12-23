"""The noises of fear and fire: the shot, one half of a heartbeat, what hums under the floor, the trigger, candles.
   KH_SOUNDS=<folder with the unpacked recordings> python tools/sound/fx.py public/sfx [name ...]"""
import sys
from dsp import *
from score import lub, shepard
from shot import shot
def hall(x, sec, g, dark=0.8): x = np.atleast_1d(x); return mix((np.stack([x, x]) if x.ndim == 1 else x, 0, 1.0), (wet(x, space(sec, dark, 7)), 0, g))
def mono(x): return x.mean(0) if x.ndim > 1 else x
def done(x, peak, tail=0.05): x = x - x.mean(-1, keepdims=True); x = x / np.abs(x).max(); q = np.where(np.abs(np.atleast_2d(x)).max(0) > 0.0015)[0]; x = x[..., :q[-1] + 1]; n = min(x.shape[-1], S(tail)); x[..., -n:] *= np.linspace(1, 0, n); return x * peak
def beat():
    """One half of it. Most of a heart is too low for the speaker of a phone, so the knock on the ribs is made of what a phone can say."""
    x = lub(); t = np.arange(len(x)) / SR; knock = filt(np.tanh(9 * x), 'band', [260, 950]) * np.exp(-t / 0.050) + 0.5 * filt(np.tanh(9 * x), 'band', [180, 420]) * np.exp(-t / 0.09); return done(mix((x, 0, 1.0), (knock / np.abs(knock).max(), 0, 1.3)), 0.95), 72
def dread():
    """Eight seconds that close on themselves: two low notes that rub, a climb without an end, and a shudder just too fast to count."""
    L, X = 8.0, 0.8; n = S(L + X); t = np.arange(n) / SR; f = 36.7
    d = sum(saw(np.full(n, h)) * g for h, g in ((f, 1), (f * 1.0125, 1), (f * 2.12, .55), (f * 2, .6), (f * 2.83, .35), (f * 4.24, .16))); d = sweep(d, 420 + 160 * np.sin(PI2 * t / 4), 1.6); d = np.tanh(1.4 * (0.45 * filt(d, 'low', 110) + filt(d, 'high', 110)))
    c = shepard(L + X, 1.0 / L * 1.0, 4.4, 1.15); d = d * 0.62 + c * 0.42; d *= 1 - 0.34 * (0.5 + 0.5 * np.sin(PI2 * 18.5 * t)); w = filt(noise(L + X), 'band', [250, 900]) * (0.5 + 0.5 * np.sin(PI2 * t / 2)) * 0.10; d = d + w; st = np.stack([d, np.roll(d, S(0.011))]); a = S(L); k = np.linspace(0, 1, n - a); st[:, :n - a] = st[:, :n - a] * np.sqrt(k) + st[:, a:] * np.sqrt(1 - k); st = st[:, :a]; return st / np.abs(st).max() * 0.80, 96
def creak():
    """A finger on iron, very close: the spring gives, a little at a time."""
    lock = filt(load('lock_01.ogg'), 'band', [700, 6500]); x = mix(*[(cut(rate(lock, p), 0.0, l, 0.02), at, g) for at, l, p, g in ((0.00, 0.07, 0.62, .5), (0.085, 0.05, 0.75, .7), (0.150, 0.09, 0.55, 1.0))]); t = T(0.26); f = 420 + 260 * t / 0.26 + 40 * filt(noise(0.26), 'low', 30); g = (np.sin(PI2 * np.cumsum(np.full(len(t), 46.0) + 50 * t / 0.26) / SR) > 0.55) * 1.0; x = mix((x, 0, 1.0), (filt(saw(f) * g, 'band', [600, 3000]) * np.sin(np.pi * t / 0.26) ** 0.7, 0, 0.30)); return done(mono(hall(x, 0.5, 0.10)), 0.55), 72
def flame():
    """Air that catches."""
    n = 0.9; t = T(n); w = filt(noise(n), 'low', 900) * env(n, 0.05, 0.13); fl = 1 + 0.6 * np.sin(PI2 * np.cumsum(15 + 6 * np.sin(PI2 * 2.1 * t)) / SR); return done(mono(hall(mix((w * fl, 0, 1.0), (filt(noise(0.2), 'band', [2500, 7000]) * env(0.2, 0.004, 0.03), 0.01, 0.16), (thump(110, 62, 0.3, 0.07), 0.02, 0.35)), 0.6, 0.2)), 0.55), 72
def snuff():
    """A wick that drowns in its own wax."""
    n = 0.8; t = T(n); hiss = filt(noise(n), 'band', [2600, 7800]) * env(n, 0.006, 0.12) * (1 + 0.7 * (R.random(len(t)) > 0.995)); puff = filt(noise(0.3), 'low', 700) * env(0.3, 0.004, 0.045); return done(mono(hall(mix((hiss, 0.02, 0.35), (puff, 0, 1.0), (thump(150, 58, 0.4, 0.08), 0, 0.5)), 0.9, 0.25)), 0.6), 72
def flick():
    """The lid, the wheel, the flint."""
    lid = rate(load('lock_02.ogg'), 1.9); wheel = filt(noise(0.09), 'band', [2500, 9000]) * (np.sin(PI2 * 210 * T(0.09)) > 0) * env(0.09, 0.004, 0.05); return done(mono(hall(mix((cut(lid, 0, 0.12, 0.05), 0, 0.8), (wheel, 0.095, 0.9), (filt(noise(0.35), 'low', 1100) * env(0.35, 0.03, 0.10), 0.15, 0.55)), 0.4, 0.14)), 0.6), 72
ALL = dict(shot=lambda: (shot(), 128), shotbig=lambda: (shot(True), 128), beat=beat, dread=dread, creak=creak, flame=flame, snuff=snuff, flick=flick)
if __name__ == '__main__':
    for name in sys.argv[2:] or ALL:
        x, kb = ALL[name](); write(f'{sys.argv[1]}/{name}.mp3', x, kb); m = mono(x); print(f'{name:8s} {len(m) / SR:4.2f}s  peak {np.abs(x).max():.2f}  rms {20 * np.log10(np.sqrt((m ** 2).mean())):6.1f}  above 300 Hz {20 * np.log10(np.sqrt((filt(m, "high", 300, 4) ** 2).mean())):6.1f} dB')
