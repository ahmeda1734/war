"""Bakes public/sfx from the CC0 recordings listed in CREDITS.md, plus noises made here from nothing.
   python tools/sfx.py <folder with the unpacked recordings>      (needs numpy, scipy and ffmpeg)
Effects only: there is no music in this file, and none may be added before the owner asks for it."""
import glob, os, subprocess, sys
import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt
SR = 44100; SRC = sys.argv[1]; OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'sfx'); os.makedirs(OUT, exist_ok=True); R = np.random.default_rng(5)
def load(pat):
    f = sorted(glob.glob(os.path.join(SRC, '**', pat), recursive=True))[0]
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float); return x / max(1e-6, np.abs(x).max())
rp = lambda n: load(n + '.ogg')
S = lambda sec: int(sec * SR); T = lambda sec: np.arange(S(sec)) / SR
def cut(x, a, b, fade=0.02): y = x[S(a):S(b)].copy(); n = min(len(y), S(fade)); y[-n:] *= np.linspace(1, 0, n); m = min(len(y), 60); y[:m] *= np.linspace(0, 1, m); return y
def rate(x, r): n = int(len(x) / r); return np.interp(np.arange(n) * r, np.arange(len(x)), x)
def filt(x, kind, f, order=2): return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x)
def mix(*parts):
    n = max(S(at) + len(x) for x, at, _ in parts); y = np.zeros(n)
    for x, at, g in parts: y[S(at):S(at) + len(x)] += x * g
    return y
def noise(sec): return R.standard_normal(S(sec))
def env(sec, a, d): t = T(sec); return np.minimum(1, t / max(1e-4, a)) * np.exp(-np.maximum(0, t - a) / d)
def hall(x, sec, wet, dark=2600):
    """Brick walls, a wooden ceiling, nobody in the chairs."""
    ir = noise(sec) * np.exp(-T(sec) / (sec / 5.5)); ir = filt(ir, 'low', dark) + 0.25 * filt(ir, 'low', 700); ir[:S(0.012)] = 0
    for d, g in ((0.013, 5), (0.021, 4), (0.034, 3), (0.047, 2)): ir[S(d)] += g
    ir /= np.sqrt((ir ** 2).sum()); w = fftconvolve(x, ir); y = np.zeros(len(w)); y[:len(x)] = x; return y + w * wet
def thump(f0, f1, sec, d): t = T(sec); f = f1 + (f0 - f1) * np.exp(-t * 22); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / d)
def hits(x, times, gains, pitches): return mix(*[(rate(x, p), t, g) for t, g, p in zip(times, gains, pitches)])
def save(name, x, peak=0.9, drive=0.0, kb=72):
    x = x - x.mean(); x = x / np.abs(x).max()
    if drive: x = np.tanh(x * drive) / np.tanh(drive)
    n = min(len(x), S(0.05)); x[-n:] *= np.linspace(1, 0, n)
    q = np.where(np.abs(x) > 0.002)[0]; x = x[:q[-1] + 1] * peak
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-codec:a', 'libmp3lame', '-b:a', f'{kb}k', os.path.join(OUT, name + '.mp3')], input=x.astype(np.float32).tobytes(), check=True)
    print(f'{name:9s} {len(x) / SR:4.2f}s  rms {20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9):6.1f} dB')

# ---- the gun ----------------------------------------------------------------------------------------
near, far = load('N_26P.wav'), load('N_30P.wav'); bang = cut(near, 0.775, 3.4, 0.5); bang2 = cut(far, 1.685, 4.6, 0.6)
save('shot', hall(mix((bang, 0, 1.0), (rate(bang2, 0.95), 0, 0.45), (thump(120, 46, 0.6, 0.13), 0.002, 0.75)), 1.5, 0.45), 0.86, 2.2, 96)
# sawn off: lower, longer, and everything in the room answers it
glassy = rp('bfh1_glass_falling_02')
save('shotbig', hall(mix((rate(bang, 0.78), 0, 1.0), (rate(bang2, 0.62), 0.006, 0.8), (bang, 0.0, 0.5), (thump(95, 30, 1.3, 0.34), 0.0, 1.35), (filt(noise(0.5), 'low', 900) * env(0.5, 0.002, 0.09), 0, 0.35), (glassy, 0.42, 0.10), (rp('bfh1_rock_falling_03'), 0.6, 0.12)), 3.0, 0.75, 1900), 0.99, 4.6, 112)
rack = load('Rack.mp3'); save('pump', hall(cut(rack, 0.60, 1.13), 0.7, 0.18), 0.85); shells = load('Subsequent Shells.mp3'); save('insert', hall(cut(shells, 0.62, 1.22, 0.1), 0.6, 0.15), 0.7)
cock = load('shotguncock_0.wav'); save('click', hall(mix((cut(cock, 0.03, 0.12, 0.05), 0, 0.9), (rate(rp('lock_01'), 1.15), 0.012, 0.35)), 0.9, 0.32), 0.72)
save('lift', hall(mix((cut(load('First Shell.mp3'), 0.34, 0.75, 0.1), 0.05, 0.7), (rp('item_wood_01'), 0, 0.5)), 0.6, 0.18), 0.6); save('put', hall(mix((rate(rp('bfh1_wood_hit_03'), 0.8), 0, 0.9), (rate(rp('metal_01'), 0.8), 0.02, 0.35)), 0.7, 0.2), 0.62)
case = rate(rp('bfh1_metal_hit_01'), 1.7); save('shell', hall(hits(case, [0, 0.13, 0.22, 0.28, 0.32], [1, 0.55, 0.34, 0.2, 0.12], [1, 1.06, 0.97, 1.1, 1.03]), 0.6, 0.2), 0.5)
# ---- glass, tin, wood -------------------------------------------------------------------------------
save('glass', hall(mix((load('glass_breaking.wav'), 0, 0.9), (rp('bfh1_glass_breaking_03'), 0.02, 0.7), (rp('bfh1_glass_falling_04'), 0.35, 0.4)), 0.9, 0.22), 0.85)
clink = rate(rp('bfh1_glass_hit_01'), 1.25); save('clink', hall(clink, 0.6, 0.2), 0.42); save('cup', hall(mix((rate(rp('bfh1_glass_hit_02'), 0.8), 0, 0.8), (rp('bfh1_wood_hit_01'), 0.01, 0.4)), 0.5, 0.18), 0.5)
save('stir', hall(hits(clink, np.cumsum([0.03, 0.09, 0.08, 0.10, 0.08, 0.08, 0.09, 0.07, 0.08]), [0.6, 0.8, 0.5, 0.9, 0.6, 0.8, 0.5, 0.7, 0.4], [1.1, 1.0, 1.15, 0.97, 1.08, 1.02, 1.12, 0.95, 1.05]), 0.5, 0.2), 0.42)
wood = rp('wood_02'); save('drop', hall(mix((rp('bfh1_wood_hit_02'), 0, 0.9), (wood, 0.05, 0.3)), 0.6, 0.2), 0.6); save('pick', hall(rp('item_misc_02'), 0.5, 0.15), 0.35)
save('slap', hall(mix((rate(rp('bfh1_wood_hit_03'), 0.72), 0, 1), (rp('bfh1_hit_09'), 0, 0.6), (thump(130, 60, 0.25, 0.06), 0, 0.5)), 0.9, 0.3), 0.85, 1.6)
save('dice', hall(hits(wood, [0, 0.10, 0.17, 0.25, 0.34, 0.40, 0.44, 0.47], [0.4, 0.6, 0.5, 1, 0.7, 0.5, 0.3, 0.2], [1.5, 1.7, 1.4, 1.3, 1.6, 1.5, 1.7, 1.6]), 0.5, 0.2), 0.55); save('rattle', hall(hits(cut(cock, 0.04, 0.10, 0.04), np.linspace(0, 0.55, 9), [0.5, 0.8, 0.6, 1, 0.7, 0.9, 0.5, 0.6, 0.3], 0.9 + R.random(9) * 0.5), 0.6, 0.2), 0.6)
bead = rate(rp('item_stone_02'), 2.1); save('beads', hall(hits(bead, np.cumsum(0.035 + R.random(12) * 0.045), 0.4 + R.random(12) * 0.6, 0.9 + R.random(12) * 0.35), 0.5, 0.18), 0.5)
save('coin', hall(rate(rp('item_coins_01'), 0.9), 0.7, 0.3), 0.5); save('clang', hall(mix((rate(rp('bfh1_metal_hit_03'), 0.85), 0, 1), (thump(140, 70, 0.3, 0.07), 0, 0.5)), 1.1, 0.35), 0.75, 1.3)
save('hook', hall(mix((rp('chain_01'), 0, 0.8), (rp('blade_02'), 0.02, 0.6)), 0.6, 0.2), 0.62); save('crush', hall(mix((rate(rp('bfh1_metal_hit_06'), 1.1), 0, 0.8), (rp('bfh1_metal_falling_05'), 0.08, 0.7), (rate(rp('bfh1_breaking_02'), 1.3), 0.03, 0.4)), 0.5, 0.15), 0.6); save('can', hall(rate(rp('bfh1_metal_falling_03'), 1.15), 1.2, 0.45), 0.4)
plate = rp('bfh1_metal_hit_02'); tm, gap = [0.0, 0.19], 0.16
while gap > 0.022: tm.append(tm[-1] + gap); gap *= 0.90
k = np.linspace(1, 0.10, len(tm)); save('tray', hall(mix((rp('bfh1_metal_falling_01'), 0, 0.8), (hits(filt(plate, 'high', 300), tm, k, 1.0 + 0.25 * (1 - k)), 0.06, 0.8)), 1.1, 0.32), 0.78)
save('body', hall(mix((rate(rp('bfh1_hit_02'), 0.62), 0, 1), (thump(80, 34, 0.7, 0.16), 0, 1.1), (rate(rp('bfh1_wood_falling_01'), 0.7), 0.10, 0.5)), 1.4, 0.4, 1500), 0.9, 1.8)
# ---- made from nothing ------------------------------------------------------------------------------
def saw():
    y = np.zeros(S(1.32)); L = 1.25 / 9; ring = noise(1.32); teeth = 0.55 + 0.45 * np.sign(np.sin(2 * np.pi * 185 * T(1.32) + 3 * np.sin(2 * np.pi * 7.2 * T(1.32))))
    for i in range(9): a = S(i * L); w = np.sin(np.linspace(0, np.pi, S(L))) ** 0.7 * (1 if i % 2 else 0.72); y[a:a + len(w)] += w
    b = sum(filt(ring, 'band', [f * 0.96, f * 1.04]) * g for f, g in ((640, 1.0), (1530, 1.3), (2870, 1.5), (4400, 1.2))); return y * teeth * (b * 1.6 + 0.35 * filt(ring, 'high', 1800))
save('saw', hall(saw(), 0.6, 0.18), 0.72, 1.6)
def swoosh(sec, lo, hi): t = T(sec); x = noise(sec); m = np.sin(np.pi * t / sec) ** 2; return filt(x, 'band', [lo, hi]) * m
save('whoosh', swoosh(0.42, 350, 2400), 0.5); save('slide', hall(mix((swoosh(0.55, 120, 900), 0, 1), (rp('bfh1_wood_hit_01'), 0.44, 0.10)), 0.6, 0.2), 0.45); save('smoke', hall(mix((swoosh(0.7, 500, 3000), 0, 0.35), (filt(noise(1.7), 'low', 1300) * env(1.7, 0.25, 0.45), 0.55, 0.9)), 0.8, 0.2), 0.45)
def sip(): return mix(*[(filt(noise(0.20), 'band', [900 + 250 * i, 3200 + 300 * i]) * np.sin(np.linspace(0, np.pi, S(0.20))) * (0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 34 * T(0.20)))), 0.21 * i, 1) for i in range(2)], (gulp1(150), 0.52, 0.9))
def gulp1(f): t = T(0.11); return np.sin(2 * np.pi * np.cumsum(f + 160 * np.sin(np.pi * t / 0.11) ** 2) / SR) * np.sin(np.pi * t / 0.11) ** 1.4
save('sip', hall(sip(), 0.4, 0.12), 0.45); save('gulp', hall(mix((gulp1(130), 0, 1), (gulp1(145), 0.27, 0.9), (gulp1(120), 0.55, 1)), 0.4, 0.15), 0.6)
def cough(f, sec): t = T(sec); v = np.sign(np.sin(2 * np.pi * f * t * (1 - 0.25 * t / sec))) * 0.4 + noise(sec) * 0.7; return (filt(v, 'band', [420, 900]) + 0.6 * filt(v, 'band', [1200, 2300])) * env(sec, 0.008, sec * 0.28)
save('choke', hall(mix((cough(95, 0.26), 0, 1), (cough(105, 0.22), 0.30, 0.8), (cough(84, 0.42), 0.56, 1), (rate(rp('creature_hurt_02'), 0.62), 0.50, 0.25)), 0.6, 0.2), 0.7)
def whisper(sec): t = T(sec); v = noise(sec); syl = np.clip(np.sin(2 * np.pi * 4.3 * t + 1.3 * np.sin(2 * np.pi * 1.7 * t)), 0, 1) ** 0.6; return (filt(v, 'band', [1500, 2600]) + 0.7 * filt(v, 'band', [3400, 6200]) * (0.5 + 0.5 * np.sin(2 * np.pi * 2.9 * t))) * syl * np.sin(np.pi * t / sec) ** 0.5
save('oath', hall(mix((whisper(1.1), 0, 0.8), (thump(58, 44, 1.2, 0.4), 0, 0.7)), 1.6, 0.5), 0.55); save('eye', hall(mix((filt(noise(0.9), 'band', [700, 1500]) * np.linspace(0, 1, S(0.9)) ** 2, 0, 0.6), (whisper(0.5), 0.35, 0.4), (thump(62, 50, 0.5, 0.15), 0.88, 0.9)), 1.2, 0.4), 0.5)
save('lie', hall(mix((rate(rp('bfh1_hit_05'), 0.6), 0, 0.8), (thump(90, 41, 1.0, 0.28), 0, 1.1), (rate(rp('creature_misc_04'), 0.7), 0.16, 0.22)), 1.6, 0.45, 1500), 0.8, 1.5)
def dying(): t = T(1.1); f = 100 * np.exp(-t * 1.1); s = np.sin(2 * np.pi * np.cumsum(f) / SR); return np.tanh(3 * s) * np.exp(-t / 0.35) * 0.4
save('power', hall(mix((rate(rp('lock_02'), 0.55), 0, 1), (rate(rp('bfh1_metal_hit_04'), 0.5), 0.02, 0.6), (filt(noise(0.35), 'high', 2500) * (R.random(S(0.35)) > 0.985) * 6, 0.03, 0.5), (dying(), 0.12, 0.8)), 1.5, 0.4), 0.75); save('round', hall(mix((rate(rp('bfh1_wood_hit_03'), 0.42), 0, 1), (thump(70, 32, 1.6, 0.45), 0, 1.2)), 2.4, 0.6, 1100), 0.72, 1.4)
def clap(): x = noise(0.09) * env(0.09, 0.001, 0.014); return filt(x, 'band', [700, 2300]) + 0.4 * filt(x, 'band', [2300, 5000])
save('win', hall(hits(clap(), [0.25, 0.98, 1.68, 2.42, 3.02], [1, 0.95, 1, 0.9, 1], [1, 0.95, 1.04, 0.97, 0.9]), 1.8, 0.7), 0.6)
def breath(sec, a, b, up): t = T(sec); x = noise(sec); return (filt(x, 'band', [a, b]) + 0.35 * filt(x, 'band', [b, b * 2.2])) * np.sin(np.pi * (t / sec) ** (0.8 if up else 1.25)) ** 1.6
save('breath', mix((breath(0.95, 700, 1500, True), 0.05, 0.75), (breath(1.25, 380, 1000, False), 1.15, 1.0), (np.zeros(S(0.5)), 2.3, 0)), 0.30)
beat = load('heartbeat_fast_0.wav'); save('heart', mix((filt(rate(beat, 0.9), 'low', 240), 0, 1), (thump(64, 40, 0.3, 0.07), 0.20, 0.5), (thump(60, 38, 0.3, 0.07), 0.62, 0.42)), 0.9, 1.5)
