"""The music. The heart is the drum: 140 beats a minute felt at half speed is somebody calm (70), every beat of it is somebody afraid (140), and then it runs.
Nothing in here is taken from another game's music. The instruments are things from the table: tea glasses, beads, a tray, a saw; and an old radio."""
from dsp import *
Q = 60 / 140
D = 26 # the lowest D (36.7 Hz)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
# ---- things -----------------------------------------------------------------------------------------
def lub(f0=132, f1=49, d=0.13, hard=2.4, sec=0.5):
    """One half of a heartbeat: meat first, then the hollow behind it. The band above 180 Hz is there so that a phone can say it too."""
    t = T(sec); b = np.sin(PI2 * np.cumsum(f1 + (f0 - f1) * np.exp(-t * 34)) / SR) * np.exp(-t / d); x = np.tanh(hard * (b + 0.45 * filt(noise(sec), 'band', [90, 420]) * np.exp(-t / 0.020))) / np.tanh(hard); return x + 0.42 * filt(np.tanh(7 * b), 'band', [170, 620]) * np.exp(-t / 0.075)
def dub(): return lub(168, 60, 0.085, 1.9) * 0.60
def kick(): t = T(0.45); b = np.sin(PI2 * np.cumsum(46 + 175 * np.exp(-t * 42) + 900 * np.exp(-t * 420)) / SR) * np.exp(-t / 0.17); x = np.tanh(3.6 * b); return x * 0.9 + 0.5 * filt(np.tanh(9 * b), 'band', [180, 900]) * np.exp(-t / 0.06) + 0.18 * filt(noise(0.45), 'high', 2500) * np.exp(-t / 0.004)
def hat(d=0.016, lo=6800): return filt(noise(0.12), 'high', lo) * np.exp(-T(0.12) / d)
def breath(sec, up): t = T(sec); x = noise(sec); a = np.sin(np.pi * (t / sec) ** (0.75 if up else 1.35)) ** 1.8; return (filt(x, 'band', [620, 1050] if up else [380, 760]) + 0.55 * filt(x, 'band', [1500, 2500] if up else [1000, 1700]) + 0.16 * filt(x, 'high', 4200)) * a
def shepard(sec, speed, centre=4.1, wide=1.35):
    """A tone that climbs for ever and never gets anywhere."""
    t = T(sec); y = np.zeros(len(t))
    for k in range(9):
        pos = (k + np.cumsum(speed if np.ndim(speed) else np.full(len(t), speed)) / SR) % 9; f = 27.5 * 2 ** pos; a = np.exp(-((pos - centre) / wide) ** 2); a[pos < 0.05] = 0
        for det, g in ((1, 1), (1.012, 0.8), (1.5, 0.25)): y += np.sin(PI2 * np.cumsum(f * det) / SR + k) * a * g
    return np.tanh(0.6 * y)
def bass(steps, at, gate):
    """steps: (when, pitch or None, accent). Two saws that disagree, a square under them, a throat that opens at every hit."""
    n = S(at); f = np.full(n, hz(D + 12.0)); a = np.zeros(n); c = np.full(n, 110.0); last = None
    for t0, p, acc, l in steps:
        i = S(t0); g = min(S(l * gate), n - i)
        if g <= 0: continue
        f[i:] = hz(p); q = np.arange(g) / SR; a[i:i + g] = np.maximum(a[i:i + g], np.minimum(1, q / 0.003) * np.exp(-q / 0.16) * (0.65 + 0.35 * acc) * np.minimum(1, (g / SR - q) / 0.006)); c[i:i + g] = 120 + (420 + 1500 * acc) * np.exp(-q / 0.055)
    f = lfilter([0.004], [1, -0.996], f - f[0]) + f[0]; x = saw(f * 1.004) + saw(f * 0.9955) + 0.9 * np.sign(np.sin(PI2 * np.cumsum(f / 2) / SR)); x = np.tanh(1.6 * x); y = sweep(x, c, 1.5) * a; y = np.tanh(2.4 * y); return y + 0.35 * filt(np.tanh(5 * y), 'band', [260, 1500])
def tune(x, want):
    """How much faster a recording of something struck must run to sound that note."""
    x = x[S(0.01):S(0.4)]; F = np.abs(np.fft.rfft(x * np.hanning(len(x)), 1 << 17)); f = np.fft.rfftfreq(1 << 17, 1 / SR); F[(f < 500) | (f > 6000)] = 0; return hz(want) / f[F.argmax()]
def radio(x, seed=9):
    """Out of a small horn, off a worn record: it cannot hold a note still."""
    n = x.shape[-1]; m = x.mean(0) if x.ndim > 1 else x; t = np.arange(n) / SR; w = 0.0016 * np.sin(PI2 * 0.55 * t) + 0.0005 * np.sin(PI2 * 6.3 * t) + 0.0009 * filt(np.random.default_rng(seed).standard_normal(n), 'low', 1.5) / 0.008; m = np.interp(np.clip(np.arange(n) + np.cumsum(w), 0, n - 1), np.arange(n), m)
    m = np.tanh(3.2 * m / (np.abs(m).max() + 1e-9)); y = filt(filt(m, 'band', [360, 3300], 3), 'band', [250, 5200], 1); y += 0.7 * filt(m, 'band', [820, 1180], 1) + 0.45 * filt(m, 'band', [2050, 2600], 1); r = np.random.default_rng(seed + 1); dirt = (r.random(n) > 0.99985) * r.uniform(0.3, 1, n) * np.sign(r.standard_normal(n)); return y / np.abs(y).max() + 0.55 * filt(dirt, 'band', [900, 6000]) + 0.010 * filt(r.standard_normal(n), 'band', [500, 4500])
def stop(x, at, sec):
    """Somebody puts a finger on the record."""
    i, n = S(at), S(sec); k = np.arange(n) / n; pos = i + np.cumsum((1 - k) ** 1.4); y = np.stack([np.interp(pos, np.arange(x.shape[-1]), c) for c in x]); y = np.stack([sweep(c, 9000 * (1 - k) ** 2 + 160) for c in y]) * (1 - k ** 6); return np.concatenate([x[:, :i], y, np.zeros((2, x.shape[-1] - i - n))], 1)
# ---- the layers -------------------------------------------------------------------------------------
# Every layer is a loop of whole bars at 140, all of them begin together, and the game decides how much of each is heard (src/client/music.ts).
BAR = 4
def at(beat): return beat * Q
def wrap(x, beats):
    """What still rings at the end rings on over the beginning: a loop without a seam."""
    n = S(at(beats)); x = np.atleast_2d(x); y = np.zeros((len(x), n))
    for i in range(0, x.shape[-1], n): p = x[:, i:i + n]; y[:, :p.shape[-1]] += p
    return y
class Tape:
    def __init__(t, beats, tail=5.0): t.beats = beats; t.x = np.zeros((2, S(at(beats) + tail)))
    def put(t, x, when, g=1.0, p=0.0):
        x = pan(x, p) if x.ndim == 1 else x; i = S(when); m = min(x.shape[-1], t.x.shape[1] - i)
        if m > 0: t.x[:, i:i + m] += x[:, :m] * g
    def loop(t, room=0.0, iron=0.0):
        y = t.x
        if room or iron: far = wet(y, space(2.6, 0.7, 11), 0.62 * room); y = fit(y, far.shape[1]) + far; m = wet(filt(t.x, 'high', 140), metal(4.5), 0.22 * iron); y = fit(y, max(y.shape[1], m.shape[1])); y[:, :m.shape[1]] += m
        return wrap(y, t.beats)
def pump(n, beats, deep, d):
    """Everything low ducks under a kick, also under the one that is not played: the body fills it in."""
    p = np.ones(n); t = np.arange(n) / SR
    for b in range(beats): q = t - at(b); m = q >= 0; p[m] = np.minimum(p[m], 1 - deep * np.exp(-q[m] / d))
    return p
def heart():
    t = Tape(8, 1.0); L = lub()
    for i, g in enumerate((1.0, 0.93, 0.98, 0.90)): t.put(L, at(2 * i), g); t.put(dub(), at(2 * i) + 0.285, 0.95 * g)
    return t.loop(0.16)
def drum():
    t = Tape(32, 3.0); K = kick(); tray = rate(load('bfh1_metal_hit_03.ogg'), 0.62); skin = filt(noise(0.16), 'band', [900, 4200]) * np.exp(-T(0.16) / 0.045); r = np.random.default_rng(4)
    for b in range(32):
        last = b == 31
        if not last: t.put(K, at(b), 1.0)
        t.put(dub(), at(b + 0.62), 0.42)
        if b % 4 == 2: t.put(tray, at(b), 0.62, -0.12); t.put(skin, at(b), 0.30)
        if b % 8 == 7: [t.put(filt(K, 'high', 120), at(b + h), 0.34) for h in (0.5, 0.75)]
        if last: [t.put(filt(K, 'high', 150), at(b + h / 6), 0.26 + 0.09 * h) for h in range(6)]; t.put(tray, at(31.5), 0.45, 0.4)
    return t.loop(0.10, 0.25)
def ticks():
    """Beads, teeth, a clock: thin, quick, and never quite where they should be. Threes over the fours, so that the floor seems to tilt."""
    t = Tape(32, 3.0); r = np.random.default_rng(21); bead = rate(load('item_stone_02.ogg'), 2.1); bead = bead / np.abs(bead).max(); tooth = cut(rate(filt(load('lock_01.ogg'), 'band', [1400, 9000]), 1.7), 0, 0.05, 0.02); tooth = tooth / np.abs(tooth).max()
    for i in range(128):
        w = max(0, at(i / 4) + r.uniform(-0.005, 0.010)); three = i % 32 in (0, 3, 6, 9, 12, 14, 16, 19, 22, 25, 28, 30); t.put(hat(0.009 + 0.020 * (i % 8 == 6), 7200), w, (0.30, 0.13, 0.42, 0.17)[i % 4] * r.uniform(0.7, 1.15), 0.3 * (-1) ** i)
        if three: t.put(rate(bead, r.uniform(0.92, 1.22)), w, 0.55 * r.uniform(0.7, 1.1), r.uniform(-0.75, 0.75))
        if i % 16 == 11 or i % 64 in (45, 47, 61, 62, 63): t.put(rate(tooth, r.uniform(0.9, 1.15)), w, 0.5, 0.55 if i % 32 < 16 else -0.55)
    return t.loop(0.30, 0.5)
PAT = [(0, 0, 1), (2, 0, .2), (3, 0, .5), (5, 0, .3), (7, 0, .6), (8, 1, 1), (10, 0, .3), (11, 0, .4), (14, -1, .9), (16, 0, 1), (18, 0, .2), (19, 0, .5), (21, 0, .3), (23, 6, .8), (24, 1, 1), (27, 0, .5), (29, -1, .6), (30, 0, .4), (31, 13, .9)]
def low():
    """The bass: D, and the two half tones that want to push it off its place. It falls silent for two bars near the end, and climbs back."""
    st = []
    def add(b, h, acc, l=0.25): st.append((at(b), D + 12 + h, acc, at(l)))
    for k, root in ((0, 0), (1, 0), (2, 0), (3, 0), (4, 1), (5, 0), (7, 0)):
        for s16, h, acc in PAT:
            if k == 3 and s16 >= 24: continue
            if k == 5 and s16 >= 28: continue
            if k == 7: continue
            add(k * 8 + s16 / 4, h + root, acc)
    for i, h in enumerate((6, 6, 1, 6, 8, 6, 1, 0)): add(3 * 8 + 6 + i / 4, h, 0.6 + 0.05 * i)
    for i in range(24): add(56 + i / 4, 0 if i % 3 else (1 if i % 2 else -1), 0.30 + 0.022 * i) # a run on one spot, then up the stairs
    for i, h in enumerate((0, 1, 3, 4, 7, 8, 10, 11)): add(62 + i / 4, h, 0.9)
    n = at(64) + 0.6; x = bass(st, n, 1.15); x = 0.55 * filt(x, 'low', 200) + 1.5 * filt(x, 'high', 200); p = pump(len(x), 64, 0.55, 0.11); x = x * p; return wrap(np.stack([x, fit(np.concatenate([np.zeros(13), x]), len(x))]), 64)
def floor():
    """Two notes that rub against each other so slowly that one only feels ill. In the third quarter the whole floor goes up by half a tone and nobody says anything."""
    n = S(at(64) + 2.0); t = np.arange(n) / SR; whole = at(64); up = np.zeros(n)
    for a, b, h in ((32, 48, 1.0),): up += h * (np.clip((t - at(a)) / 1.2, 0, 1) - np.clip((t - at(b)) / 1.6, 0, 1))
    f = lambda h, d=1.0: hz(D + h + up) * d; x = sum(saw(f(h, d)) * g for h, d, g in ((0, 1, 1), (0, 1.0062, 1), (12, .997, .7), (13, 1.002, .30), (18, 1, .20), (24, 1.003, .2))); x = sweep(x, 330 + 210 * np.sin(PI2 * t / whole * 3 - 1.2) + 60 * np.sin(PI2 * t / whole * 7), 1.4); x = 0.45 * filt(x, 'low', 120) + filt(x, 'high', 120)
    x *= 1 - (0.10 + 0.14 * (0.5 - 0.5 * np.cos(PI2 * t / whole))) * (0.5 + 0.5 * np.sin(PI2 * 18.5 * t)); a = filt(noise(n / SR), 'band', [180, 520])[:n] * (0.5 + 0.5 * np.sin(PI2 * t / whole * 5)) ** 2 * 0.35; x = x + a; st = np.stack([x, np.roll(x, S(0.011))]); m = S(whole); k = np.linspace(0, 1, n - m); out = st[:, :m].copy(); out[:, :n - m] = out[:, :n - m] * np.sqrt(k) + st[:, m:] * np.sqrt(1 - k); return out
def glass():
    """What children sing at somebody who has lost, on tea glasses and on a musical box that should not be wound up again."""
    t = Tape(64, 6.0); r = np.random.default_rng(8); A, F, Bb, Gb, Eb, Dd = 7, 3, 8, 4, 1, 0; tune1 = [(0, A), (2, F), (4, Bb), (5, A), (6, F), (8, A), (10, F), (12, Gb), (13, Eb), (14, Dd)]
    notes = [(b, h, .8) for b, h in tune1] + [(16 + b, h if (b, h) != (14, Dd) else -1, .72) for b, h in tune1] # the second time the last note is wrong
    notes += [(32, 12, .6), (36, 13, .5), (40, 12, .6), (43, 18, .35), (44, 11, .5)]
    b, late = 48.0, 1.0
    for l, h in ((2, A), (2, F), (1, Bb), (1, A), (2, F), (2, Eb)): notes.append((b, h - 0.10 * (b - 48), .75 - 0.035 * (b - 48))); b += l * late; late *= 1.10 # it runs down
    box = play(10, [(at(b) + r.uniform(0, 0.014), 1.6, 74 + h + r.uniform(-0.10, 0.10), v) for b, h, v in notes], at(64) + 4.0, gain=1.0); wob = 0.0011 * np.sin(PI2 * 4 * np.arange(box.shape[1]) / SR / at(64) * 4); pos = np.clip(np.arange(box.shape[1]) + np.cumsum(wob), 0, box.shape[1] - 1); box = np.stack([np.interp(pos, np.arange(box.shape[1]), c) for c in box]); t.put(box / np.abs(box).max(), 0, 0.8)
    g = load('bfh1_glass_hit_01.ogg'); tn = tune(g, 86); [t.put(rate(g, tn * 2 ** (h / 12)), at(b), 0.42 * v, r.uniform(-0.5, 0.5)) for b, h, v in notes]; return t.loop(1.0, 0.8)
def choir():
    """Many mouths, each a little off the note, and somebody who whispers behind you."""
    m = [(0, 30, 0, .50, .25), (4, 26, 1, .44, -.3), (12, 20, -6, .52, .3), (30, 20, 1, .58, .2), (32, 18, 2, .50, -.3), (34, 14, 7, .55, .3), (46, 18, 0, .66, -.2), (47, 17, 6, .62, .35), (48, 15, 12, .60, -.3), (52, 11, 13, .55, .3)]; L = at(64) + 3.0; x = sum(play(52, [(at(b), at(l), 62 + h, v, [(0, o), (.3, -o * .6), (.6, o * .8), (1, 0)])], L, gain=0.8) for b, l, h, v, o in m)
    n = x.shape[1]; t = np.arange(n) / SR; x = np.stack([sweep(c, 1500 + 900 * np.sin(PI2 * t / at(64) * 2 - 1), 0.8) for c in x]); T0 = Tape(64, 6.0); T0.put(x / np.abs(x).max(), 0, 0.8)
    def whisper(sec): q = T(sec); v = noise(sec); syl = np.clip(np.sin(PI2 * 4.3 * q + 1.3 * np.sin(PI2 * 1.7 * q)), 0, 1) ** 0.6; return (filt(v, 'band', [1500, 2600]) + 0.7 * filt(v, 'band', [3400, 6200]) * (0.5 + 0.5 * np.sin(PI2 * 2.9 * q))) * syl * np.sin(np.pi * q / sec) ** 0.5
    for b, s, p, g in ((9, 1.7, -.9, .10), (21, 1.2, .9, .08), (39, 2.1, .95, .11), (57, 2.4, -.95, .13)): T0.put(whisper(s), at(b), g, p)
    return T0.loop(0.7, 0.3)
def old_radio():
    """It plays when there is no electricity. Saba: D, E half flat, F, G flat."""
    Eh = 1.5; F, Gb, A, Bb = 3, 4, 7, 8; b0 = 62
    ph = [(1, 3.6, F, .62, [(0, -.6), (.06, 0), (.40, 0), (.46, 1), (.53, 0), (1, 0)]), (4.6, 1.3, Eh, .55, [(0, 1.2), (.2, 0), (1, 0)]), (6, 1.8, 0, .62, [(0, 1.5), (.14, 0), (1, 0)]), (8, 2.6, Gb, .74, [(0, -2.4), (.13, 0), (.5, .15), (.6, -.15), (1, 0)]), (10.6, .9, F, .6, [(0, 1), (.25, 0), (1, 0)]), (11.5, .9, Eh, .56, [(0, 1.4), (.25, 0), (1, 0)]), (12.4, 5.4, 0, .66, [(0, 1.5), (.08, 0), (.55, 0), (.62, 1.5), (.70, 0), (1, 0)]),
        (24, 3.5, A, .80, [(0, -3), (.10, 0), (.45, 0), (.52, 1), (.60, 0), (1, 0)]), (27.5, 1.4, Bb, .78, [(0, -1), (.18, 0), (1, -.2)]), (29, 2.4, Gb, .78, [(0, 3), (.2, 0), (1, 0)]), (31.4, 1, F, .70, [(0, 1), (.2, 0), (1, 0)]), (32.4, 1, Eh, .70, [(0, 1.5), (.2, 0), (1, 0)]), (33.4, 6.5, 0, .80, [(0, 1.5), (.08, 0), (.5, 0), (.6, 1.5), (.68, 0), (1, 0)]),
        (46, 2.6, Gb, .74, [(0, -2.4), (.13, 0), (.5, .15), (.6, -.15), (1, 0)]), (48.6, .9, F, .6, [(0, 1), (.25, 0), (1, 0)]), (49.5, .9, Eh, .56, [(0, 1.4), (.25, 0), (1, 0)]), (50.4, 7.4, 0, .66, [(0, 1.5), (.08, 0), (.45, 0), (.55, 1.5), (.64, 0), (.8, 0), (1, -2.2)])]
    x = play(110, [(at(b), at(l), b0 + h, v, g) for b, l, h, v, g in ph], at(64) + 0.5); x = radio(x); t = Tape(64, 5.0); t.put(x[:t.x.shape[1]], 0, 1.0, -0.4); return t.loop(0.9, 0.2)
LAYERS = dict(floor=(floor, 64, 72), heart=(heart, 8, 72), ticks=(ticks, 32, 96), low=(low, 64, 80), drum=(drum, 32, 96), glass=(glass, 64, 88), choir=(choir, 64, 88), radio=(old_radio, 64, 56)); MONO = {'heart', 'radio', 'drum', 'low'}; PAD = 0.15
if __name__ == '__main__':
    import sys
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for name in sys.argv[2:] or LAYERS:
        make, beats, kb = LAYERS[name]; x = np.atleast_2d(make()); x = x.mean(0, keepdims=True) if name in MONO else x; x = x - x.mean(1, keepdims=True); x = x / np.abs(x).max() * 0.89; n = x.shape[1]; assert n == S(at(beats)), (name, n); p = S(PAD); loop = np.concatenate([x[:, -p:], x, x[:, :p]], 1); write(f'{out}/{name}.mp3', loop, kb)
        m = x.mean(0); ph = filt(m, 'high', 300, 4); e = lambda y: round(float(20 * np.log10(np.sqrt((y ** 2).mean()) + 1e-9)), 1); print(f'{name:6s} beats {beats:2d}  lufs {lufs(np.tile(x, (1, 4 if beats < 16 else 1))):6.1f}  rms {e(m)}  on a phone {e(ph)}  by quarter {[e(q) for q in np.array_split(m, 4)]}  file {os.path.getsize(f"{out}/{name}.mp3") // 1024} KB')
