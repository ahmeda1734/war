"""The Shotgun. Two recorded shots of a real one (CC0) at the bottom; fire, iron, stone and something alive on top of them."""
from dsp import *
def crack(k=1.0): x = np.zeros(S(0.05)); x[10] = 1.6; x[10 + S(0.00022)] = -1.6; n = noise(0.05); return x * k + filt(n, 'high', 1800) * np.exp(-T(0.05) / 0.0035) * 0.8 * k
def fireball(sec, top, low, d, flutter=31):
    """A ball of burning gas: bright for an instant, then a roar that sinks and shudders."""
    t = T(sec); w = filt(noise(sec), 'low', 14, 2); w = w / np.abs(w).max(); f = low + (top - low) * np.exp(-t / (d * 0.42)); y = sweep(noise(sec), f, 0.7); y = sweep(y, f * 0.9, 0.7); return y * np.minimum(1, t / 0.0015) * np.exp(-t / d) * (1 + 0.55 * np.sin(PI2 * np.cumsum(flutter * (1 + 0.5 * w)) / SR)) / 0.4
def shot(big=False):
    near, far = load('N_26P.wav'), load('N_30P.wav'); a, b = cut(near, 0.775, 3.4, 0.5), cut(far, 1.685, 4.6, 0.6); k = 0.76 if big else 0.92; roar = load('creature_roar_02.ogg'); glass, stones, plates = load('bfh1_glass_falling_02.ogg'), load('bfh1_rock_falling_03.ogg'), load('bfh1_metal_falling_01.ogg')
    punch = np.tanh(3.2 * (thump(240, 64, 1.4, 0.19, 24) + 0.60 * thump(96, 34, 1.4, 0.40, 9))) if not big else np.tanh(3.6 * (thump(210, 54, 2.2, 0.28, 20) + 0.75 * thump(84, 29, 2.2, 0.66, 7)))
    fire = fireball(2.4 if big else 1.9, 11000, 200 if big else 280, 0.46 if big else 0.34, 24 if big else 31)
    # what makes a gun big on a small loudspeaker lies between 150 and 700: the belly of the room, driven far too hard
    m = 0.84 if big else 1.0; boom = np.tanh(4.5 * (thump(540 * m, 200 * m, 1.3, 0.20 if big else 0.15, 15) + 0.8 * thump(340 * m, 125 * m, 1.3, 0.32 if big else 0.24, 9))) + 1.1 * filt(noise(1.3), 'band', [170, 760]) * env(1.3, 0.001, 0.26 if big else 0.19)
    body = mix((crack(1.2), 0, 1.0), (rate(a, k), 0, 1.0), (rate(b, k * 0.9), 0.004, 0.75), (punch, 0, 0.80 if big else 0.70), (boom, 0.001, 0.80), (fire, 0.001, 0.80 if big else 0.66), *([(rate(a, 0.62), 0.030, 0.8), (crack(0.9), 0.030, 0.7), (rate(b, 0.55), 0.055, 0.6)] if big else [(rate(a, 0.70), 0.014, 0.42)]))
    # the ear gives up before the gun does: what the belly feels and what the ear hears are crushed apart, so neither eats the other
    low, high = filt(body, 'low', 150, 2), filt(body, 'high', 150, 2); low = np.tanh(2.2 * low / np.abs(low).max()); high = high + 0.9 * filt(high, 'band', [700, 3200], 1); high = np.tanh((11.0 if big else 9.0) * high / np.abs(high).max()); body = 0.50 * filt(low, 'high', 34, 1) + 0.95 * high
    # it comes back from the far wall, from the passage, from the street
    dull = filt(body, 'low', 1300); back = mix(*[(filt(dull, 'low', f), at, g) for at, g, f in ((0.092, 0.34, 1200), (0.171, 0.27, 900), (0.287, 0.20, 650), (0.446, 0.14, 480), (0.655, 0.09, 360))])
    beast = filt(rate(roar, 0.42 if big else 0.50), 'low', 900) # nobody will be able to say what it was
    dry = mix((body, 0, 1.0), (back, 0, 1.0), (beast / np.abs(beast).max(), 0.05, 0.17 if big else 0.11)); st = np.stack([dry, dry]); st[1] = fit(np.concatenate([np.zeros(9), dry]), len(dry))
    hall = wet(mix((body, 0, 1.0), (beast / np.abs(beast).max(), 0.05, 0.3)), space(3.6 if big else 2.8, 0.8, 7), 0.80 if big else 0.66); out = mix((st, 0, 1.0), (hall, 0, 1.0))
    fall = [(pan(rate(plates, 0.9), 0.5), 0.10, 0.10), (pan(glass, -0.5), 0.34, 0.12 if big else 0.07), (pan(rate(stones, 0.8), 0.35), 0.52, 0.16 if big else 0.09), (pan(filt(noise(2.2), 'band', [2200, 7000]) * env(2.2, 0.5, 0.5) * (R.random(S(2.2)) > 0.97) * 3, -0.1), 0.5, 0.06)]
    out = mix((out / np.abs(out).max(), 0, 1.0), *fall); out = np.tanh(3.4 * out / np.abs(out).max()); n = out.shape[-1]; t = np.arange(n) / SR; end = 4.6 if big else 3.6; out *= np.clip((end - t) / 1.2, 0, 1) ** 1.5; out = out[:, :S(end)]; return out / np.abs(out).max() * 0.985
if __name__ == '__main__':
    import sys
    for n, b in (('shot', False), ('shotbig', True)):
        x = shot(b); write(f'{sys.argv[1]}/{n}.wav', x); m = x.mean(0); p = filt(m, 'high', 300, 4); print('   on a phone', [round(float(20 * np.log10(np.sqrt((p[S(a):S(c)] ** 2).mean()) + 1e-9)), 1) for a, c in ((0, .05), (.05, .15), (.15, .4), (.4, 1), (1, 2))]); e = [round(float(20 * np.log10(np.sqrt((m[S(a):S(c)] ** 2).mean()) + 1e-9)), 1) for a, c in ((0, .05), (.05, .15), (.15, .4), (.4, 1), (1, 2), (2, 3.5))]; F = np.abs(np.fft.rfft(m[:S(0.5)])) ** 2; f = np.fft.rfftfreq(S(0.5), 1 / SR); print(n, 'rms over time', e, 'energy', {f'{a}-{c}': round(float(100 * F[(f >= a) & (f < c)].sum() / F.sum()), 1) for a, c in ((20, 60), (60, 200), (200, 800), (800, 3000), (3000, 16000))})
