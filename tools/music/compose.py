"""The score of Rayat. All of it original, all of it grown from one tune (the banner theme).

  python3 tools/music/compose.py            render everything into public/music
  python3 tools/music/compose.py title war  only these
  python3 tools/music/compose.py --check    only look for wrong notes
"""
import sys, os, itertools, subprocess, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from orchestra import *
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/music')
PC = {'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'A': 9, 'Bb': 10, 'B': 11, 'C': 0, 'C#': 1}
def pcs(c):
    root = c[:2] if c[1:2] in ('b', '#') else c[:1]; q = c[len(root):]; r = PC[root]
    return r, [(r + i) % 12 for i in {'': (0, 4, 7), 'm': (0, 3, 7), 'sus': (0, 5, 7), 'm7': (0, 3, 7, 10), 'add9': (0, 2, 4, 7)}[q]]
def prog(text): return [(w.split(':')[0], float(w.split(':')[1])) for w in text.replace('|', ' ').split()]
def spread(chords, lo, hi, n):
    """n voices that move as little as they can from chord to chord"""
    prev, out = None, []
    for c, d in chords:
        _, ps = pcs(c); pool = [p for p in range(lo, hi + 1) if p % 12 in ps]; best = None
        for v in itertools.combinations(pool, n):
            if len({p % 12 for p in v}) < min(n, len(ps), 3) or any(b - a < 2 for a, b in zip(v, v[1:])) or v[-1] - v[0] > 12 * (n - 1): continue
            cost = sum(abs(a - b) for a, b in zip(v, prev)) if prev else abs(sum(v) / n - (lo + hi) / 2) * n
            cost += 0.35 * abs(sum(v) / n - (lo + hi) / 2)
            if best is None or cost < best[0]: best = (cost, v)
        prev = best[1]; out.append((prev, d))
    return out
def hold(s, who, at, chords, lo, hi, v=70, voices=None):
    """a chord bed. who: one section playing every voice, or a list, low voice first. Common tones are held over."""
    lst = who if isinstance(who, list) else [who] * (voices or 3); sp = spread(chords, lo, hi, len(lst))
    for i, w in enumerate(lst):
        t, cur = at, None
        for ps, d in sp:
            if cur and cur[1] == ps[i]: cur[2] += d
            else:
                if cur: s.note(w, cur[0], cur[2] * 1.02, cur[1], v)
                cur = [t, ps[i], d]
            t += d
        s.note(w, cur[0], cur[2], cur[1], v)
def bass(s, who, at, chords, octave=2, v=74, every=None):
    for c, d in chords:
        r = pcs(c)[0] + 12 * (octave + 1); r -= 12 if r % 12 > 9 and octave > 1 else 0
        if every:
            k = 0
            while k < d - 1e-6: s.note(who, at + k, every * 0.9, r, v); k += every
        else: s.note(who, at, d * 1.01, r, v)
        at += d
def arp(s, who, at, chords, lo, shape, step=0.5, v=62, ring=2.5):
    """shape: which chord tone to touch, counted upward from lo"""
    k = 0
    for c, d in chords:
        ps = pcs(c)[1]; root = pcs(c)[0]; pool = [p for p in range(lo, lo + 60) if p % 12 in ps]; pool = pool[next(i for i, p in enumerate(pool) if p % 12 == root):]
        for j in range(int(round(d / step))):
            q = shape[k % len(shape)]; k += 1
            if q is not None: s.note(who, at + j * step, ring, pool[q], v + (9 if j == 0 else 0) - (4 if j % 2 else 0))
        at += d; k = 0 if d * 1.0 % 1 == 0 and (k % len(shape)) * 2 < len(shape) else k
def sing(s, who, at, text, lo=60, hi=104, v=84, up=0, legato=1.04):
    """a line with breath: every phrase of four bars rises and falls, long notes open up"""
    end = s.line(who, at, text, v, legato, up); L = end - at; pts = []; b = at
    for w in text.replace('|', ' ').split():
        d = float(w.strip('!~').split(':')[1]); x = (b - at) / L; base = lo + (hi - lo) * np.sin(np.pi * min(1, 0.12 + x * 0.86)) ** 0.8
        pts += [(b, base - (7 if d >= 1.5 else 2)), (b + d * 0.45, base + (5 if d >= 1.5 else 1)), (b + d * 0.93, base - (8 if d >= 2 else 2))]; b += d
    s.swell(who, pts); return end
def beat(s, who, at, bars, pattern, notes, v=90, step=0.25, meter=4):
    n = int(meter / step)
    for b in range(bars):
        p = pattern[b % len(pattern)] if isinstance(pattern, list) else pattern
        for i in range(n):
            ch = p[i % len(p)]
            if ch in notes: q, k = notes[ch]; s.note(who, at + b * meter + i * step, 0.6, q, v * k)
def roll(s, who, at, beats, p, v0, v1, step=0.125):
    n = int(beats / step)
    for i in range(n): s.note(who, at + i * step, 0.3, p, v0 + (v1 - v0) * (i / n) ** 1.6)

# ------------------------------------------------------------------ the banner theme
A = "D4:3 E4:.5 F4:.5 | A4:3 G4:1 | F4:1.5 D4:.5 E4:1.5 C4:.5 | D4:3 A3:1 | D4:3 E4:.5 F4:.5 | C5:3 Bb4:1 | A4:1.5 F4:.5 G4:1 Bb4:1 | E4:2 A4:2"
AC = prog("Dm:4 F:4 Bb:2 C:2 Dm:4 Dm:4 F:3 Gm:1 Dm:2 Gm:2 Asus:2 A:2")
B = "D5:3 C5:.5 Bb4:.5 | A4:3 F4:1 | G4:1.5 A4:.5 Bb4:1 D5:1 | A4:4 | Bb4:1.5 C5:.5 D5:1 F5:1 | E5:3 C5:1 | D5:1.5 C5:.5 Bb4:1 A4:1 | D5:4"
BC = prog("Bb:4 F:4 Gm:4 Asus:2 A:2 Bb:4 C:4 Gm:3 A:1 Dm:4")
OVER = "A5:3 F5:1 | F5:2 A5:2 | D6:2 C6:2 | A5:4 | F5:2 A5:2 | C6:3 D6:1 | A5:2 Bb5:2 | A5:2 C#6:2"  # what the violins sing above it

def title():
    s = Score(72, 34, seed=3, tail=6)
    # dawn: one low note, harp, a far horn
    for w, p, v in (('cb', 'D2', 70), ('vc', 'D3', 66), ('vc', 'A3', 60)): s.note(w, 0, 16.2, p, v)
    s.swell('cb', [(0, 20), (8, 62), (16, 70)]); s.swell('vc', [(0, 16), (8, 56), (16, 66)])
    arp(s, 'harp', 2, prog("Dm:6 Bb:4 F:2 C:2"), 50, [0, 2, 3, 5, 6, 5, 3, 2], 0.5, 52, 3.5)
    sing(s, 'horn', 6, "A3:1 D4:2.5 E4:.25 F4:.25 A4:4.5 r:1.5", 44, 76, 74)
    roll(s, 'timp', 14, 2, 'D2', 18, 46)
    # the tale is told: cor anglais and cello
    c = 16; sing(s, 'cor', c, A, 66, 100, 80); s.swell('ooh', [(c + 14, 20), (c + 24, 62), (c + 31, 66)])
    hold(s, ['vla', 'vln2', 'vln1'], c, AC, 57, 74, 64); bass(s, 'vc', c, AC, 3, 64); bass(s, 'cb', c, AC, 2, 60)
    for w, a, b in (('vla', 40, 62), ('vln2', 38, 60), ('vln1', 36, 62), ('vc', 52, 66), ('cb', 48, 62)): s.swell(w, [(c, a), (c + 16, b), (c + 24, b + 6), (c + 31, a + 12)])
    arp(s, 'harp', c, AC, 50, [0, 2, 3, 4, 5, 4, 3, 2], 0.5, 50, 2.2); hold(s, 'ooh', c + 16, AC[5:], 62, 76, 60, 2)
    # the host gathers: horns, violins above, first drums
    c = 48; sing(s, 'horn', c, A, 84, 116, 92); sing(s, 'cello', c, A, 60, 88, 78, -12); sing(s, 'vln1', c, OVER, 70, 108, 82)
    hold(s, ['vla', 'vln2'], c, AC, 57, 72, 74); bass(s, 'vc', c, AC, 2, 76); bass(s, 'cb', c, AC, 1, 76); bass(s, 'bsn', c, AC, 2, 70)
    for w, a, b in (('vla', 62, 96), ('vln2', 62, 96), ('vc', 70, 100), ('cb', 72, 104), ('bsn', 60, 90), ('choir', 30, 92), ('tbn', 20, 84)): s.swell(w, [(c, a), (c + 20, (a + b) / 2), (c + 32, b)])
    hold(s, 'choir', c + 16, AC[5:], 57, 74, 66, 3); hold(s, 'tbn', c + 16, AC[5:], 48, 62, 66, 2)
    arp(s, 'harp', c, AC, 50, [0, 3, 5, 6, 7, 6, 5, 3], 0.5, 58, 1.6)
    beat(s, 'taiko', c, 8, ['D.......d.....d.', 'D.......d...d.d.'], {'D': ('D3', 1), 'd': ('G3', 0.62)}, 70); beat(s, 'timp', c, 7, ['D.......A.......', 'D...........D.D.'], {'D': ('D2', 1), 'A': ('A2', 0.8)}, 62)
    roll(s, 'timp', c + 28, 4, 'A2', 34, 108); s.note('kit', c + 31, 1, 49, 40)
    # banners in the wind: everyone
    c = 80; sing(s, 'vln1', c, B, 104, 124, 100, 12); sing(s, 'vln2', c, B, 100, 120, 96); sing(s, 'tpt', c, B, 74, 104, 88); sing(s, 'horn', c, B, 96, 118, 96, -12)
    hold(s, 'choir', c, BC, 57, 77, 84, 4); hold(s, ['tbn', 'tbn', 'tbn'], c, BC, 46, 62, 80); bass(s, 'tuba', c, BC, 1, 84); bass(s, 'cb', c, BC, 1, 92); bass(s, 'vc', c, BC, 2, 92); hold(s, ['vla', 'vla'], c, BC, 55, 69, 88)
    for w, v in (('choir', 112), ('tbn', 92), ('tuba', 90), ('cb', 112), ('vc', 110), ('vla', 104)): s.swell(w, [(c, v), (c + 14, v - 8), (c + 22, v + 4), (c + 30, v), (c + 32, v - 14)])
    beat(s, 'taiko', c, 8, ['D..d..d.D.d.d...', 'D..d..d.D.d.dddd'], {'D': ('D3', 1), 'd': ('G3', 0.68)}, 96); beat(s, 'gran', c, 8, 'G.......g.......', {'G': ('D2', 1), 'g': ('D2', 0.6)}, 92)
    beat(s, 'timp', c, 6, ['D.....D.D.......', 'A.....A.A.......'], {'D': ('D2', 1), 'A': ('A2', 1)}, 84); roll(s, 'timp', c + 26, 2, 'A2', 50, 104); s.note('timp', c + 28, 2, 'D2', 112)
    for b, v in ((0, 92), (16, 84), (28, 96)): s.note('kit', c + b, 4, 49, v)
    arp(s, 'harp', c, BC, 50, [0, 2, 3, 5, 6, 8, 6, 5], 0.5, 70, 1.4); s.note('bell', c, 6, 'D4', 66); s.note('bell', c + 28, 6, 'D4', 70)
    # home again
    c = 112; E = prog("Bb:4 F:4 Gm:4 Dm:4 Bb:4 Asus:2 A:2")
    hold(s, ['vla', 'vln2', 'vln1'], c, E, 57, 74, 66); bass(s, 'vc', c, E, 3, 66); bass(s, 'cb', c, E, 2, 64); arp(s, 'harp', c, E, 50, [0, 2, 3, 5, 6, 5, 3, 2], 0.5, 52, 3)
    for w, a, b in (('vla', 74, 26), ('vln2', 74, 26), ('vln1', 76, 24), ('vc', 78, 34), ('cb', 78, 36), ('ooh', 60, 20)): s.swell(w, [(c, a), (c + 12, (a + b) / 2 + 6), (c + 24, b)])
    hold(s, 'ooh', c, E, 62, 77, 60, 2); sing(s, 'flute', c, "D5:3 C5:.5 Bb4:.5 | A4:3 F4:1 | G4:1.5 A4:.5 Bb4:1 G4:1 | A4:4", 62, 88, 76); sing(s, 'cor', c + 16, "D4:3 E4:.5 F4:.5 | E4:4", 50, 74, 72)
    return s, dict(lufs=-17.5)

def morning():
    """relative major, in three: the theme smiling, people at work"""
    s = Score(98, 42, 3, seed=5, tail=5)
    M1 = "F5:2 G5:.5 A5:.5 | C6:2 Bb5:1 | A5:1 G5:1 E5:1 | F5:3 | F5:2 G5:.5 A5:.5 | D6:2 C6:1 | Bb5:1 A5:1 G5:1 | C6:3"; C1 = prog("F:3 F:2 Gm:1 F:1 C:2 Dm:3 F:3 Bb:3 Gm:3 C:3")
    M2 = "D5:2 C5:.5 D5:.5 | F5:2 E5:1 | D5:1 C5:1 A4:1 | C5:3 | Bb4:2 A4:.5 Bb4:.5 | D5:2 C5:1 | A4:1 G4:1 E4:1 | F4:3"; C2 = prog("Bb:3 F:2 C:1 Dm:1 F:2 Am:3 Gm:3 Bb:3 F:1 C:2 F:3")
    I = prog("F:3 Bb:3"); at = 0
    arp(s, 'lute', 0, I, 45, [0, 2, 3, 4, 3, 2], 0.5, 60, 1.6); arp(s, 'harp', 0, I, 53, [0, None, None, 4, None, None], 0.5, 52, 3)
    for k, (mel, ch) in enumerate(((M1, C1), (M2, C2), (M1, C1), (M2, C2), (M1, C1))):
        c = 6 + k * 24; full = k == 3
        arp(s, 'lute', c, ch, 45, [0, 2, 3, 4, 3, 2] if k % 2 == 0 else [0, 3, 2, 4, 2, 3], 0.5, 56 if k < 4 else 50, 1.5)
        arp(s, 'harp', c, ch, 53, [0, None, 2, None, 3, None] if k != 2 else [None, 5, None, 4, None, 3], 0.5, 50, 2.5)
        hold(s, ['vla', 'vln2'], c, ch, 55, 70, 56 if not full else 66); bass(s, 'vc', c, ch, 2, 58)
        a, b = [(26, 40), (38, 56), (44, 60), (60, 82), (48, 20)][k]
        for w in ('vla', 'vln2', 'vc'): s.swell(w, [(c, a), (c + 14, b), (c + 23, (a + b) / 2)])
        if k == 0: sing(s, 'flute', c, mel, 62, 90, 78)
        if k == 1: sing(s, 'oboe', c, mel, 56, 84, 76); bass(s, 'pizz', c, ch, 2, 58, 1.5)
        if k == 2: sing(s, 'clar', c, mel, 62, 90, 78, -12); s.line('flute', c + 9, "A5:1.5 C6:1.5 r:9 E5:.5 G5:.5 C6:2", 62); s.swell('flute', [(c, 62), (c + 23, 60)]); bass(s, 'pizz', c, ch, 2, 60, 1.5)
        if k == 3: sing(s, 'vln1', c, mel, 80, 106, 86, 12); sing(s, 'cello', c, mel, 60, 86, 78, -12); hold(s, 'horn', c, ch, 53, 65, 62, 2); s.swell('horn', [(c, 40), (c + 14, 70), (c + 23, 44)]); bass(s, 'cb', c, ch, 1, 66); s.swell('cb', [(c, 60), (c + 14, 84), (c + 23, 60)])
        if k == 4: sing(s, 'flute', c, "F5:2 G5:.5 A5:.5 | C6:2 Bb5:1 | A5:1 G5:1 E5:1 | F5:3 | r:3 | D5:2 C5:1 | Bb4:1 A4:1 G4:1 | C5:3", 56, 78, 72)
        if k in (1, 3): beat(s, 'taiko', c, 8, 'd...', {'d': ('G3', 0.5)}, 60, 0.75, 3)
    return s, dict(lufs=-20)

def caravan():
    """a walk between palms: lute and hand drum, reed flute, then warm strings"""
    s = Score(88, 30, seed=9, tail=5)
    P = "A4:1.5 Bb4:.5 A4:1 F4:1 | G4:3 F4:.5 E4:.5 | F4:1.5 G4:.5 E4:1 C#4:1 | D4:3 r:1 | A4:1.5 Bb4:.5 C5:1 A4:1 | D5:3 C5:.5 Bb4:.5 | Bb4:1 A4:.5 G4:.5 E4:1 C#4:1 | D4:3 r:1"; PCc = prog("Dm:4 Gm:4 Dm:2 A:2 Dm:4 F:4 Bb:4 Gm:2 A:2 Dm:4")
    Q = "F4:1.5 G4:.5 A4:1 C5:1 | Bb4:3 A4:1 | G4:1.5 A4:.5 Bb4:1 D5:1 | C5:3 r:1 | D5:1.5 C5:.5 Bb4:1 G4:1 | A4:2 F4:2 | E4:1.5 F4:.5 G4:1 E4:1 | A4:4"; QC = prog("F:4 Bb:4 Gm:4 Am:4 Gm:4 Dm:4 C:4 Asus:2 A:2")
    I = prog("Dm:4 Dm:4"); sh = [0, 2, 3, 2, 4, 2, 3, 2]
    arp(s, 'lute', 0, I, 38, sh, 0.5, 62, 1.3); s.note('cb', 0, 8, 'D2', 60)
    drum = {'D': ('A2', 1), 'd': ('D3', 0.7), 't': ('C4', 0.5)}
    beat(s, 'taiko', 4, 1, 'D.....t.D...t.t.', drum, 50)
    for k, (mel, ch) in enumerate(((P, PCc), (Q, QC), (P, PCc))):
        c = 8 + k * 32; arp(s, 'lute', c, ch, 38, sh, 0.5, 60 if k != 1 else 54, 1.3); bass(s, 'cb', c, ch, 2, 58); bass(s, 'vc', c, ch, 3, 56) if k != 1 else None
        hold(s, ['vla', 'vln2', 'vln1'], c, ch, 57, 74, 58); a, b = [(24, 42), (54, 76), (46, 66)][k]
        for w in ('vla', 'vln2', 'vln1', 'cb', 'vc'): s.swell(w, [(c, a + (12 if w in ('cb', 'vc') else 0)), (c + 20, b), (c + 31, a + 4)])
        beat(s, 'taiko', c, 8, ['D.....t.D...t...', 'D.....t.D..tt.t.'], drum, 48 if k == 0 else 56)
        if k == 0: sing(s, 'ney', c, mel, 66, 94, 78, 12)
        if k == 1: sing(s, 'cello', c, mel, 76, 104, 84); arp(s, 'harp', c, ch, 62, [None, None, 2, 3, None, None, 4, 3], 0.5, 48, 2)
        if k == 2: sing(s, 'cor', c, mel, 66, 92, 78); sing(s, 'flute', c + 16, "A5:2 C6:2 | D6:3 C6:.5 Bb5:.5 | G5:2 E5:2 | D5:3 r:1", 52, 76, 70); arp(s, 'harp', c, ch, 62, [None, 2, None, 3, None, 4, None, 3], 0.5, 46, 2)
    c = 104; T = prog("Dm:4 Bb:4 Gm:4 A:4"); arp(s, 'lute', c, T, 38, sh, 0.5, 56, 1.5); bass(s, 'cb', c, T, 2, 56); s.swell('cb', [(c, 60), (c + 15, 40)]); hold(s, 'ooh', c, T, 62, 77, 56, 2); s.swell('ooh', [(c, 24), (c + 8, 52), (c + 15, 22)]); beat(s, 'taiko', c, 3, 'D.....t.D...t...', drum, 46)
    s.bars = 30; return s, dict(lufs=-20)

def night():
    """slow and wide: harp, voices, the theme half remembered"""
    s = Score(63, 24, seed=11, tail=7); ch = prog("Dm:4 Bb:4") + AC + BC + prog("Bb:4 F:4 Gm:4 Asus:2 A:2 Bb:4 Dm:4")
    hold(s, ['vla', 'vln2', 'vln1'], 0, ch, 57, 74, 60); bass(s, 'vc', 0, ch, 3, 60); bass(s, 'cb', 0, ch, 2, 58)
    for w, d in (('vla', 0), ('vln2', -2), ('vln1', -4), ('vc', 8), ('cb', 6)): s.swell(w, [(0, 20 + d), (8, 40 + d), (24, 52 + d), (40, 44 + d), (56, 70 + d), (70, 60 + d), (84, 44 + d), (96, 20 + d)])
    arp(s, 'harp', 0, ch, 50, [0, 2, 3, 5, 6, 5, 3, 2], 0.5, 52, 3.2)
    sing(s, 'cor', 8, A, 60, 88, 76); sing(s, 'violin', 40, B, 58, 92, 78); sing(s, 'horn', 40, "D4:4 | C4:4 | D4:4 | D4:2 C#4:2 | D4:4 | E4:4 | D4:3 C#4:1 | D4:4", 34, 58, 60)
    hold(s, 'ooh', 24, AC[5:] + BC, 60, 76, 60, 2); s.swell('ooh', [(24, 16), (36, 48), (56, 70), (70, 46), (72, 20)])
    sing(s, 'flute', 72, "D5:3 C5:.5 Bb4:.5 | A4:3 r:1 | G4:1.5 A4:.5 Bb4:1 G4:1 | A4:4 | F5:4 | A4:4", 50, 74, 70)
    for b, p in ((8, 'D6'), (12, 'A5'), (24, 'D6'), (28, 'C6'), (40, 'F6'), (56, 'D6'), (60, 'E6'), (68, 'A5'), (72, 'D6'), (88, 'F6')): s.note('glock', b + 0.02, 3, p, 46)
    s.note('bell', 40, 6, 'D4', 40); return s, dict(lufs=-20.5)

def war():
    s = Score(140, 48, seed=13, tail=4)
    def drive(c, ch, v, hi=True):
        t = c
        for q, d in ch:
            r = pcs(q)[0]; lo = 36 + r if r < 10 else 24 + r; third = [p for p in pcs(q)[1]][1]
            for j in range(int(d * 2)):
                n = [0, 0, 12, 0, 0, 7, 12, 7][int((t - c) * 2 + j) % 8]; s.note('vcf', t + j * .5, .34, lo + 12 + n if lo < 40 else lo + n, v + (18 if j % 8 == 0 else 8 if j % 4 == 0 else 0)); s.note('cbf', t + j * .5, .34, lo, v + (14 if j % 4 == 0 else -4))
                if hi:
                    u = [p for p in range(62, 90) if p % 12 in pcs(q)[1]]; k = [0, 1, 2, 1, 3, 2, 1, 2][int((t - c) * 2 + j) % 8]; s.note('vlaf', t + j * .5, .32, u[k] - 12, v - 2); s.note('vln2f', t + j * .5, .32, u[k], v - 4)
                    if j % 4 == 3: s.note('vlaf', t + j * .5 + .25, .2, u[k] - 12, v - 12)
            t += d
    dr = {'D': ('D3', 1), 'd': ('G3', .66), 'x': ('C4', .52), 'L': ('A2', 1.05)}
    G1 = ['L..d..d.D..d..d.', 'L..d..d.D..dd.dd']; G2 = ['L.xd.xd.D.xd.xdx', 'L.xd.xd.D.xdddDD']
    I = prog("Dm:4 Dm:4 Bb:4 A:4")
    drive(0, I, 72, False); beat(s, 'taiko', 0, 4, G1, dr, 88); beat(s, 'gran', 0, 4, 'G...............', {'G': ('D2', 1)}, 92); s.line('tbn', 8, "Bb2+F3:3 r:1 A2+E3:3 r:1", 84); s.swell('tbn', [(8, 50), (10, 96), (12, 60), (14, 104), (16, 70)]); roll(s, 'kit', 14, 2, 38, 20, 78, .25)
    c = 16; drive(c, AC, 78); sing(s, 'horn', c, A, 98, 118, 98); hold(s, 'tbn', c, AC, 46, 60, 74, 2); s.swell('tbn', [(c, 66), (c + 31, 88)]); beat(s, 'taiko', c, 8, G1, dr, 94); beat(s, 'gran', c, 8, 'G.......g.......', {'G': ('D2', 1), 'g': ('D2', .6)}, 92); s.note('kit', c, 4, 49, 84)
    beat(s, 'timp', c, 8, ['D.....D.........', 'D.....D.....D.D.'], {'D': ('D2', 1)}, 70); roll(s, 'kit', c + 30, 2, 38, 20, 86, .25)
    c = 48; drive(c, AC, 84); sing(s, 'tpt', c, A, 84, 110, 94, 12); sing(s, 'horn', c, A, 100, 120, 100); sing(s, 'vln1', c, OVER, 92, 116, 94); hold(s, 'choir', c, AC, 57, 76, 84, 4); s.swell('choir', [(c, 90), (c + 16, 104), (c + 31, 114)]); hold(s, 'tbn', c, AC, 46, 60, 80, 2); bass(s, 'tuba', c, AC, 1, 84); s.swell('tbn', [(c, 80), (c + 31, 98)]); s.swell('tuba', [(c, 80), (c + 31, 96)])
    beat(s, 'taiko', c, 8, G2, dr, 98); beat(s, 'gran', c, 8, 'G.......g.......', {'G': ('D2', 1), 'g': ('D2', .7)}, 96); s.note('kit', c, 4, 49, 92); s.note('kit', c + 16, 4, 49, 80); roll(s, 'timp', c + 28, 4, 'A2', 40, 108)
    c = 80; drive(c, BC, 88); sing(s, 'vln1', c, B, 108, 124, 102, 12); sing(s, 'tpt', c, B, 88, 112, 96); sing(s, 'horn', c, B, 100, 118, 98, -12); hold(s, 'choir', c, BC, 57, 77, 90, 4); s.swell('choir', [(c, 114), (c + 14, 104), (c + 31, 116)]); hold(s, 'tbn', c, BC, 46, 60, 84, 3); bass(s, 'tuba', c, BC, 1, 88); s.swell('tbn', [(c, 96), (c + 31, 92)]); s.swell('tuba', [(c, 94), (c + 31, 92)])
    beat(s, 'taiko', c, 8, G2, dr, 100); beat(s, 'gran', c, 8, 'G.......g.......', {'G': ('D2', 1), 'g': ('D2', .7)}, 98); beat(s, 'timp', c, 8, ['D.....D.D.......', 'A.....A.A.......', 'D.....D.D.......', 'A.....A.A...A.A.'], {'D': ('D2', 1), 'A': ('A2', 1)}, 82)
    for b in (0, 16, 28): s.note('kit', c + b, 4, 49, 92)
    # shields down: drums, low brass, the dark second step
    c = 112; X = prog("Dm:4 Eb:4 Dm:4 Eb:4 Gm:4 Eb:4 Asus:4 A:4"); drive(c, X, 76, False); beat(s, 'taiko', c, 8, ['L.d.L.d.D.dd.d.d', 'L.d.L.d.D.ddDDdd'], dr, 98); beat(s, 'gran', c, 8, 'G.....G.........', {'G': ('D2', 1)}, 96)
    hold(s, 'choir', c, X, 50, 69, 84, 3); s.swell('choir', [(c, 60), (c + 7, 96), (c + 8, 66), (c + 15, 102), (c + 24, 84), (c + 32, 116)]); s.line('horn', c + 8, "D4:1.5 D4:.5 F4:2 | Eb4:1 G4:3 | G4:1.5 G4:.5 Bb4:2 | Bb4:4 | D5:4 | C#5:4", 96); s.swell('horn', [(c + 8, 84), (c + 15, 100), (c + 24, 98), (c + 32, 120)]); s.note('kit', c, 4, 49, 84)
    hold(s, 'tbn', c, X, 44, 58, 84, 2); s.swell('tbn', [(c, 88), (c + 16, 86), (c + 32, 112)]); hold(s, 'trem', c + 16, X[4:], 69, 84, 80, 2); s.swell('trem', [(c + 16, 40), (c + 32, 116)]); roll(s, 'timp', c + 24, 8, 'A2', 30, 116); roll(s, 'kit', c + 28, 4, 38, 20, 90, .25)
    c = 144; drive(c, AC, 88); sing(s, 'tpt', c, A, 92, 114, 98, 12); sing(s, 'horn', c, A, 104, 122, 102); sing(s, 'vln1', c, OVER, 100, 120, 98); hold(s, 'choir', c, AC, 57, 77, 88, 4); s.swell('choir', [(c, 110), (c + 24, 114), (c + 31, 96)]); hold(s, 'tbn', c, AC, 46, 60, 84, 3); bass(s, 'tuba', c, AC, 1, 88); s.swell('tbn', [(c, 94), (c + 31, 92)]); s.swell('tuba', [(c, 92), (c + 31, 88)])
    beat(s, 'taiko', c, 8, G2, dr, 100); beat(s, 'gran', c, 8, 'G.......g.......', {'G': ('D2', 1), 'g': ('D2', .7)}, 98); s.note('kit', c, 4, 49, 96); s.note('kit', c + 16, 4, 49, 84); beat(s, 'timp', c, 8, ['D.....D.D.......', 'D.....D.....D.D.'], {'D': ('D2', 1)}, 82)
    s.bars = 44; return s, dict(lufs=-17.5)

def win():
    s = Score(104, 4, seed=17, tail=5); W = prog("D:2 D:2 Bb:2 C:2 D:7"); T = "D4:.75 D4:.25 D4:.5 F#4:.5 A4:1.5 A4:.5 | Bb4:1 D5:1 C5:.75 D5:.25 E5:1 | F#5:7"
    for w, u, v in (('tpt', 0, 100), ('horn', 0, 100), ('vln1', 12, 98), ('vln2', 0, 94)): s.line(w, 0, T, v, .98, u); s.swell(w, [(0, 100), (6, 116), (8, 124), (11, 108), (15, 30)])
    hold(s, 'choir', 4, W[2:], 57, 78, 92, 4); hold(s, 'tbn', 0, W, 46, 62, 92, 3); bass(s, 'tuba', 0, W, 1, 92); bass(s, 'cb', 0, W, 1, 96); bass(s, 'vc', 0, W, 2, 96)
    for w in ('choir', 'tbn', 'tuba', 'cb', 'vc'): s.swell(w, [(0, 92), (6, 108), (8, 116), (11, 100), (15, 26)])
    for b, v in ((0, 90), (.75, 60), (1, 80), (1.5, 74), (2, 96), (4, 98), (5, 86), (6, 100), (7, 90)): s.note('taiko', b, 1, 'D3', v); s.note('timp', b, 1, 'D2', v * .9)
    roll(s, 'timp', 8, 3.5, 'D2', 108, 40); s.note('gran', 8, 2, 'D2', 110); s.note('kit', 0, 4, 49, 84); s.note('kit', 8, 4, 49, 110); arp(s, 'harp', 8, prog("D:4"), 50, [0, 2, 3, 5, 6, 8, 9, 11], .25, 78, 3); s.note('bell', 8, 5, 'D4', 78); return s, dict(lufs=-16, fade=1.5)

def lose():
    s = Score(66, 4, seed=19, tail=5); T = "A4:1.5 G4:.5 F4:1 D4:1 | D4:1.5 D4:.5 C#4:2 | D4:4"; W = prog("Dm:2 Bb:2 Gm:2 A:2 Dm:5")
    sing(s, 'cello', 0, T, 80, 104, 86, -12); sing(s, 'horn', 0, T, 58, 80, 78); hold(s, ['vla', 'vln2', 'vln1'], 0, W, 55, 72, 70); bass(s, 'cb', 0, W, 1, 76); hold(s, 'choir', 0, W, 53, 69, 66, 3)
    for w in ('vla', 'vln2', 'vln1', 'cb', 'choir'): s.swell(w, [(0, 60), (4, 84), (8, 74), (13, 18)])
    for b, v in ((0, 84), (4, 74), (8, 92)): s.note('gran', b, 2, 'D2', v); s.note('timp', b, 2, 'D2', v * .8)
    s.note('bell', 8, 6, 'D4', 56); return s, dict(lufs=-18, fade=1.5)

def age():
    s = Score(100, 3, seed=23, tail=4); T = "D4:1.5 E4:.25 F#4:.25 A4:2 | G4:.5 A4:.5 B4:.5 C#5:.5 D5:4"; W = prog("D:4 G:1 A:1 D:4")
    for w, u, v in (('horn', 0, 98), ('tpt', 0, 88), ('vln1', 12, 92)): s.line(w, 0, T, v, 1.0, u); s.swell(w, [(0, 86), (4, 104), (6, 118), (10, 26)])
    hold(s, 'choir', 0, W, 57, 78, 84, 3); hold(s, 'tbn', 0, W, 46, 62, 84, 3); bass(s, 'cb', 0, W, 1, 92); bass(s, 'vc', 0, W, 2, 90)
    for w in ('choir', 'tbn', 'cb', 'vc'): s.swell(w, [(0, 70), (4, 92), (6, 112), (10, 22)])
    roll(s, 'timp', 4, 2, 'A2', 44, 104); s.note('timp', 6, 2, 'D2', 110); s.note('taiko', 0, 1, 'D3', 88); s.note('taiko', 6, 1, 'D3', 104); s.note('gran', 6, 2, 'D2', 104); s.note('kit', 6, 4, 49, 100); arp(s, 'harp', 4, prog("A:2"), 50, [0, 1, 2, 3, 4, 5, 6, 7], .25, 74, 2); s.note('glock', 6, 3, 'D6', 70); return s, dict(lufs=-17, fade=1.2)

ALL = dict(title=title, morning=morning, caravan=caravan, night=night, war=war, win=win, lose=lose, age=age)
DRUMS = ('taiko', 'gran', 'kit')
def wrong(s, name):
    """semitone rubs that last half a beat or more: the sound of a wrong note"""
    ev = [(a, a + d, p, w) for w, l in s.parts.items() if w[0] != '~' and w not in DRUMS and w not in ('harp', 'lute', 'glock', 'bell') for a, d, p, _ in l]; bad = {}
    for t in np.arange(0, s.bars * s.meter, .25):
        on = [e for e in ev if e[0] <= t + .01 and e[1] > t + .2]
        for x, y in itertools.combinations(on, 2):
            if abs(x[2] - y[2]) in (1, 13): bad.setdefault((round(max(x[0], y[0]), 2), *sorted((x[3], y[3]))), []).append((x[2], y[2]))
    return {k: (len(v) / 4, v[0]) for k, v in bad.items() if len(v) >= 3}

if __name__ == '__main__':
    want = [a for a in sys.argv[1:] if a[0] != '-'] or list(ALL); os.makedirs(OUT, exist_ok=True); 
    done = {n: f()[0] for n, f in ALL.items()}
    for n in want:
        s, o = ALL[n](); bad = wrong(s, n); print(n, 'rubs:', bad or 'none')
        if '--check' in sys.argv: continue
        x = master(s.mix(), **o); wav = f'/tmp/rayat-{n}.wav'; sf.write(wav, x, SR); body = s.sec(s.bars * s.meter)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-codec:a', 'libmp3lame', '-b:a', '112k', '-ar', '44100', '-joint_stereo', '1', os.path.join(OUT, n + '.mp3')], check=True)
        print(f'  {body:.1f} s')
        for k, v in s.table.items(): print(f'    {k:6s}', ' '.join('   .' if q < -70 else f'{q:4.0f}' for q in v))
    import hashlib
    v = lambda n: hashlib.md5(open(os.path.join(OUT, n + '.mp3'), 'rb').read()).hexdigest()[:8] if os.path.exists(os.path.join(OUT, n + '.mp3')) else ''
    json.dump({n: dict(len=round(s.sec(s.bars * s.meter), 4), bar=round(60 / s.bpm * s.meter, 5), v=v(n)) for n, s in done.items()}, open(os.path.join(OUT, '../../src/client/music.json'), 'w'), indent=1)
