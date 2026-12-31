#!/usr/bin/env python3
"""public/img/matter.webp and public/img/sky1..3.webp out of free files of Poly Haven (CC0, see CREDITS.md).

    python3 tools/textures.py WORKDIR        # downloads into WORKDIR what is not there yet

matter.webp is one tall picture: a square for every kind of matter, in the order of LAYERS in public/js/view/shapes.js. Each square is
divided by its own mean colour, so the shapes decide what colour a wall has and the picture only how it is worn. The skies are the upper
halves of panoramas, calmed so that they fit a small picture; the sun is left out (the light makes its own)."""
import io, os, subprocess, sys
import numpy as np
from PIL import Image, ImageFilter

WORK = sys.argv[1]; HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'img'); SIZE, GAIN = 512, 0.42
# name, file of Poly Haven, how much of its own colours stays, contrast, quarter turns
LAYERS = [('earth', 'coast_sand_01', .45, .95, 0), ('crack', 'mud_cracked_dry_riverbed_002', .4, 1.25, 0), ('grass', 'sparse_grass', .8, .9, 0), ('cliff', 'cliff_side', .7, .95, 0), ('rock', 'rock_face_03', .6, 1, 0),
          ('block', 'sandstone_blocks_05', .6, .95, 0), ('brick', 'brown_brick_02', .75, .95, 0), ('rubble', 'rock_wall_10', .5, 1, 0), ('adobe', 'sandstone_cracks', .5, 1.25, 0), ('plank', 'weathered_brown_planks', .6, 1, 0),
          ('bark', 'palm_bark', .4, 1.1, 0), ('thatch', 'thatch_roof_angled', .35, 1, 0), ('reed', 'bamboo_wall', .6, 1.1, 0), ('mat', 'bamboo_wall_02', .6, 1.1, 0), ('rust', 'rusty_metal_sheet', .9, 1, 0),
          ('sheet', 'corrugated_iron_02', .5, 1.3, 0), ('concrete', 'concrete_layers_02', .5, 1.1, 0), ('cloth', 'hessian_230', .4, .8, 0)]
# out, panorama, what is multiplied to the colours at the horizon and overhead, brightness of the middle
SKIES = [('sky1', 'evening_road_01_puresky', (1.05, 1.0, .92), (.92, 1.02, 1.0), .52), ('sky2', 'kloofendal_48d_partly_cloudy_puresky', (1.04, 1.02, .93), (.74, 1.1, .96), .56), ('sky3', 'belfast_sunset_puresky', (1.16, .97, .82), (.93, .98, 1.06), .40)]

def fetch(url, to):
    if not os.path.exists(to): subprocess.run(['curl', '-sSf', '-m', '120', '-o', to, url], check=True)
    return to
lin = lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4); srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.clip(a, 0, None) ** (1 / 2.4) - .055)

def matter():
    strip = Image.new('RGB', (SIZE, SIZE * len(LAYERS)))
    for i, (name, src, chroma, contrast, turn) in enumerate(LAYERS):
        im = Image.open(fetch(f'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/{src}/{src}_diff_1k.jpg', f'{WORK}/{src}.jpg')).convert('RGB').resize((SIZE, SIZE), Image.LANCZOS)
        if turn: im = im.rotate(90 * turn)
        a = lin(np.asarray(im, np.float32) / 255); wide = np.asarray(im.resize((SIZE * 3 // 3, SIZE)).filter(ImageFilter.GaussianBlur(90)), np.float32) / 255; a = a / (lin(wide) * .75 + a.mean((0, 1)) * .25)  # large dark and light patches would show where the picture repeats
        a = a / a.mean((0, 1)); grey = (a @ np.array([.3, .55, .15]))[..., None]; a = grey + (a - grey) * chroma; a = np.clip(a, .02, None) ** contrast; a = a / a.mean(); strip.paste(Image.fromarray((np.clip(srgb(np.clip(a * GAIN, 0, 1)), 0, 1) * 255).astype(np.uint8)), (0, i * SIZE)); print(i, name, 'brightest', round(float(np.percentile(a, 99.5)), 2))
    strip.save(f'{HERE}/matter.webp', quality=62, method=6); print('matter.webp', os.path.getsize(f'{HERE}/matter.webp') // 1024, 'KB')

def hdr(path):
    b = open(path, 'rb').read(); i = b.index(b'\n\n') + 2; j = b.index(b'\n', i); r = b[i:j].split(); h, w = int(r[1]), int(r[3]); p = j + 1; out = np.zeros((h, w, 4), np.uint8)
    for y in range(h):
        p += 4
        for c in range(4):
            x = 0
            while x < w:
                n = b[p]; p += 1
                if n > 128: out[y, x:x + n - 128, c] = b[p]; p += 1; x += n - 128
                else: out[y, x:x + n, c] = np.frombuffer(b[p:p + n], np.uint8); p += n; x += n
    e = out[..., 3].astype(np.int32); return out[..., :3].astype(np.float32) * np.where(e > 0, np.ldexp(1., e - 136), 0.)[..., None].astype(np.float32)

def skies():
    for name, src, low, high, mid in SKIES:
        a = hdr(fetch(f'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/{src}_1k.hdr', f'{WORK}/{src}.hdr')); h, w, _ = a.shape; a = a[:h // 2]; lum = a @ np.array([.2126, .7152, .0722]); y, x = np.unravel_index(np.argmax(lum), lum.shape); a = np.roll(a, w // 2 - x, 1)  # the sun in the middle of the picture
        a = a * (mid / np.median(lum[h // 5:h // 2 - 4])); up = np.linspace(1, 0, h // 2)[:, None, None]; a = a * (np.array(low) * (1 - up ** .5) + np.array(high) * up ** .5); top = a.max(2, keepdims=True); a = a * np.where(top > .8, (.8 + .28 * np.tanh((top - .8) / .8)) / np.maximum(top, 1e-6), 1)
        im = Image.fromarray((np.clip(srgb(np.clip(a, 0, 1)), 0, 1) * 255).astype(np.uint8)); im.save(f'{HERE}/{name}.webp', quality=74, method=6); print(name, im.size, os.path.getsize(f'{HERE}/{name}.webp') // 1024, 'KB', 'sun at', 90 - 180 * y / h)

os.makedirs(WORK, exist_ok=True); matter(); skies()
