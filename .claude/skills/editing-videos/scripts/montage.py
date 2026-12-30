#!/usr/bin/env python3
"""Edits filmed video from one text file. Needs Python 3.10 and ffmpeg; `words` also needs sherpa-onnx.

  montage.py look  VIDEO [--from S] [--to S]          one picture of the whole video, its facts, its silences
  montage.py words VIDEO... -o edit.txt --model DIR   what is said, one line for each breath: the cut list
  montage.py make  edit.txt OUT.mp4 [--preview]       the film that the text file describes
  montage.py check OUT.mp4                            measures a finished file

The edit file, one line for each piece, in the order of the film:

  size = 1080x1920                                    settings first, see SETTINGS below
  talk.mp4 | 0.00 | 5.42 | zoom=1.3 focus=50,35 | the words that are said
  + shop.mp4 | 2.0 | 4.5 | at=1.2 |                   a picture over the line above, 1.2 s into it
  + logo.png | 0 | 3 | at=0 box=6,16,20 |             the same, small: left, top and width in percent
  + pop.wav | 0 | 0.5 | at=0.3 db=-12 |               a sound
  + text | 0 | 2.5 | at=0 | three mistakes            words on a coloured strip near the top
  # a line that begins with # is left out
"""
import argparse
import hashlib
import json
import os
import re
import shutil
import struct
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from difflib import SequenceMatcher
from pathlib import Path

SETTINGS = {
    'size': '1080x1920',      # the finished picture
    'fps': '30',              # 24, 25, 30, 50 or 60
    'captions': 'words',      # words (the word being said is lit), lines, none
    'caption_words': '4',     # at most so many on screen at once
    'caption_size': '',       # letters in pixels, as in any design program; empty: 3.6 % of the height
    'caption_bottom': '',     # lower edge, measured from the top; empty: 1248 of 1920, 990 of 1080
    'font': '',               # a font file beside this one, or an installed name; empty: the first installed one with every letter
    'colour': 'FFFFFF',
    'accent': 'FFD23F',
    'music': '',              # a file; it goes down by itself while somebody speaks
    'music_db': '-16',
    'clean': 'no',            # yes: takes rumble and steady noise out of the voice
    'lufs': '-14',
}
FONTS = ('Noto Kufi Arabic', 'Noto Sans Arabic', 'Cairo', 'Tajawal', 'Noto Naskh Arabic', 'Noto Sans', 'DejaVu Sans')
HDR = ('arib-std-b67', 'smpte2084')
SOUND, STILL = ('.wav', '.mp3', '.m4a', '.aac', '.ogg', '.flac', '.opus'), ('.png', '.jpg', '.jpeg', '.webp')
RATE = 48000


def die(text):
    sys.exit('montage: ' + text)


def run(cmd, what='ffmpeg', cwd=None):
    r = subprocess.run([str(c) for c in cmd], capture_output=True, text=True, encoding='utf-8', errors='replace', cwd=cwd)
    if r.returncode:
        die(f'{what} failed:\n' + '\n'.join(r.stderr.strip().splitlines()[-8:]))
    return r


def ff(*args, cwd=None):
    return run(['ffmpeg', '-hide_banner', '-nostdin', '-y', *args], cwd=cwd)


def facts(path):
    """What a file is: size as it is shown, frame rate, length, colours, sound."""
    d = json.loads(run(['ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', path], 'ffprobe').stdout)
    f = {'seconds': float(d['format'].get('duration') or 0), 'width': 0, 'height': 0, 'fps': 0, 'rate': 0}
    for s in d['streams']:
        if s['codec_type'] == 'video' and not f['width'] and not s.get('disposition', {}).get('attached_pic'):
            turn = next((abs(int(x['rotation'])) for x in s.get('side_data_list', []) if 'rotation' in x), 0)
            w, h = s['width'], s['height']
            a, b = (s.get('avg_frame_rate') or '0/1').split('/')
            c, e = (s.get('r_frame_rate') or '0/1').split('/')
            fps, top = (int(a) / int(b) if int(b) else 0), (int(c) / int(e) if int(e) else 0)
            f.update(width=h if turn % 180 else w, height=w if turn % 180 else h, fps=fps, uneven=bool(fps) and abs(top - fps) / fps > 0.02,
                     codec=s['codec_name'], pixels=s.get('pix_fmt', ''), hdr=s.get('color_transfer') in HDR, matrix=s.get('color_space', ''),
                     range=s.get('color_range', ''), video_seconds=float(s.get('duration') or 0), profile=s.get('profile', ''))
        elif s['codec_type'] == 'audio' and not f['rate']:
            f.update(rate=int(s['sample_rate']), channels=s['channels'], sound=s['codec_name'], sound_seconds=float(s.get('duration') or 0))
    return f


def loudness(path):
    err = ff('-nostats', '-i', path, '-map', '0:a:0', '-af', 'ebur128=peak=true', '-f', 'null', '-').stderr
    end = err[err.rfind('Integrated loudness'):]
    level, peak = re.search(r'I:\s*(-?[\d.]+|-inf) LUFS', end), re.search(r'Peak:\s*(-?[\d.]+|-inf) dBFS', end)
    num = lambda m: -99.0 if not m or 'inf' in m[1] else float(m[1])
    return num(level), num(peak)


def silences(path, level, shortest):
    """Stretches quieter than the voice by 16 dB or more."""
    err = ff('-nostats', '-i', path, '-map', '0:a:0', '-af', f'silencedetect=noise={level - 16:.1f}dB:d={shortest}', '-f', 'null', '-').stderr
    starts = [float(x) for x in re.findall(r'silence_start: (-?[\d.]+)', err)]
    ends = [float(x) for x in re.findall(r'silence_end: (-?[\d.]+)', err)]
    return [(max(a, 0), b) for a, b in zip(starts, ends + [float('inf')])]


def breaths(path, seconds, shortest=0.35):
    """The stretches in between: what is said in one breath."""
    level, _ = loudness(path)
    at, out = 0.0, []
    for a, b in silences(path, level, shortest) + [(seconds, seconds)]:
        if a - at > 0.12:
            out.append((at, min(a, seconds)))
        at = min(b, seconds)
    return out


def clock(t):
    return f'{int(t // 60)}:{t % 60:04.1f}'


# ---------------------------------------------------------------- look

def look(video, start, end, out):
    f = facts(video)
    end = min(end or f['seconds'], f['seconds'])
    print(f"{video}: {f['width']}x{f['height']}, {f['fps']:.2f} frames a second{' (uneven, as phones film)' if f.get('uneven') else ''}, "
          f"{clock(f['seconds'])} ({f['seconds']:.1f} s){', HDR' if f.get('hdr') else ''}")
    if f['rate']:
        level, peak = loudness(video)
        print(f"sound: {f['sound']}, {f['channels']} channel(s), {level:.1f} LUFS, highest peak {peak:.1f} dB")
        gaps = [(a, min(b, f['seconds'])) for a, b in silences(video, level, 0.7) if a < f['seconds'] - 0.05] if level > -70 else []
        print(f"quiet for 0.7 s or more: {len(gaps)} times, {sum(b - a for a, b in gaps):.1f} s together"
              + (': ' + ', '.join(f'{a:.1f}-{b:.1f}' for a, b in gaps[:12]) + (' …' if len(gaps) > 12 else '') if gaps else ''))
    else:
        print('sound: none')
    if not f['width']:
        return
    cols, rows = (6, 3) if f['height'] > f['width'] else (5, 4)
    n = cols * rows
    with tempfile.TemporaryDirectory() as tmp:
        def tile(i):
            t = start + (i + 0.5) * (end - start) / n
            label = clock(t).replace(':', r'\:')
            ff('-ss', f'{t:.3f}', '-i', video, '-frames:v', 1, '-vf',
               f"scale=300:-2,drawtext=font=Sans:text='{label}':x=6:y=6:fontsize=26:fontcolor=white:box=1:boxcolor=black@0.7:boxborderw=5",
               f'{tmp}/{i:03d}.jpg')
        with ThreadPoolExecutor(4) as pool:
            list(pool.map(tile, range(n)))
        ff('-framerate', 1, '-i', f'{tmp}/%03d.jpg', '-vf', f'tile={cols}x{rows}:padding=4', '-frames:v', 1, '-q:v', 3, out)
    print(f'picture: {out} ({n} moments)')


# ---------------------------------------------------------------- words

def plain(text):
    """Letters only, with the spellings of one sound brought together, to compare what was heard with what is written."""
    text = re.sub(r'[\u064b-\u065f\u0670\u0640]', '', text.lower())
    text = text.translate(str.maketrans('أإآٱىةگكچپڤژؤئ', 'اااايهككجبفجوي'))
    return re.sub(r'[\W_]', '', text)


def notes_of(video):
    return Path(str(video) + '.letters.json')


def words(videos, model, second, out, language):
    try:
        import numpy as np
        import sherpa_onnx as so
    except ImportError:
        die('`words` needs two free packages: pip install sherpa-onnx numpy')
    one = lambda folder, pattern: next((str(x) for x in sorted(Path(folder).glob(pattern))), None) or die(f'no {pattern} in {folder}')
    hear = so.OfflineRecognizer.from_omnilingual_asr_ctc(model=one(model, '*.onnx'), tokens=one(model, '*tokens.txt'), num_threads=4)
    other = second and so.OfflineRecognizer.from_whisper(encoder=one(second, '*encoder*.onnx'), decoder=one(second, '*decoder*.onnx'),
                                                         tokens=one(second, '*tokens.txt'), language=language, num_threads=4)
    lines = ['# One line for each breath. Correct the words, move lines, put # before what stays out.', 'size = 1080x1920', '']
    for video in videos:
        f = facts(video)
        f['rate'] or die(f'{video} has no sound')
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-i', str(video), '-map', '0:a:0', '-ac', '1', '-ar', '16000', '-f', 's16le', '-'],
                             capture_output=True, check=True).stdout
        sound = np.frombuffer(raw, dtype='<i2').astype(np.float32) / 32768
        letters, said = [], []
        spans = [(a + k * 28, min(a + (k + 1) * 28, b)) for a, b in breaths(video, f['seconds']) for k in range(int((b - a) // 28) + 1)]

        def read(engine, a, b):
            s = engine.create_stream()
            s.accept_waveform(16000, np.concatenate([sound[int(max(a - 0.1, 0) * 16000):int((b + 0.1) * 16000)], np.zeros(8000, np.float32)]))
            engine.decode_stream(s)
            return s.result

        for i, (a, b) in enumerate(spans):
            r = read(hear, a, b)
            if not r.text.strip():
                continue
            letters += [[c, round(max(a - 0.1, 0) + t, 2)] for c, t in zip(r.tokens, r.timestamps) if c.strip()]
            before = spans[i - 1][1] if i else 0.0
            after = spans[i + 1][0] if i + 1 < len(spans) else f['seconds']
            said.append([max(a - 0.08, (a + before) / 2 if i else 0), min(b + 0.16, (b + after) / 2 if i + 1 < len(spans) else f['seconds']),
                         r.text.strip(), read(other, a, b).text.strip() if other else ''])
        notes_of(video).write_text(json.dumps(letters, ensure_ascii=False), encoding='utf-8')
        for i, (a, b, text, more) in enumerate(said):
            me, again = plain(text), False
            for _, _, later, _ in said[i + 1:i + 4]:
                again |= len(me) > 5 and SequenceMatcher(None, me, plain(later)[:len(me) + 4], autojunk=False).ratio() > 0.8
            lines.append(f"{'# said again below: ' if again else ''}{Path(video).name} | {a:.2f} | {b:.2f} | | {text}")
            if more and plain(more) != me:
                lines.append(f'#    or: {more}')
        lines.append('')
    Path(out).write_text('\n'.join(lines), encoding='utf-8')
    print(f'{out}: {sum(" | " in x for x in lines)} lines. Read them against the sound before cutting.')


# ---------------------------------------------------------------- the edit file

def parse(path):
    path, settings, pieces = Path(path), dict(SETTINGS), []
    known = {'piece': {'zoom', 'focus', 'speed', 'db', 'mute', 'fit'}, 'over': {'at', 'db', 'card', 'box', 'top', 'size'}}
    for n, raw in enumerate(path.read_text(encoding='utf-8').splitlines(), 1):
        line = raw.strip().lstrip('\u200e\u200f')
        if not line or line.startswith('#'):
            continue
        if '|' not in line:
            m = re.fullmatch(r'(\w+)\s*=\s*(.*)', line)
            if not m or m[1] not in SETTINGS:
                die(f'line {n}: not a setting and not a piece: {line}\nsettings: {", ".join(SETTINGS)}')
            settings[m[1]] = m[2].strip()
            continue
        over = line.startswith('+')
        name, a, b, options, text = [x.strip() for x in (line.lstrip('+').split('|', 4) + [''] * 4)[:5]]
        file = path.resolve().parent / name
        words_only = over and name == 'text'
        words_only or file.is_file() or die(f'line {n}: no such file: {name}')
        try:
            a, b = float(a), float(b)
        except ValueError:
            die(f'line {n}: from and to must be seconds')
        a < b or die(f'line {n}: it ends before it begins')
        opts = dict((x.split('=', 1) + ['yes'])[:2] for x in options.split())
        wrong = set(opts) - known['over' if over else 'piece']
        wrong and die(f'line {n}: unknown: {", ".join(sorted(wrong))}')
        for k in ('zoom', 'speed', 'db', 'at', 'top', 'size', 'focus', 'box'):
            if k in opts and not re.fullmatch(r'-?[\d.]+' + (r'(,-?[\d.]+){%d}' % {'focus': 1, 'box': 2}[k] if k in ('focus', 'box') else ''), opts[k]):
                die(f'line {n}: {k}={opts[k]} is not a number')
        opts.get('fit', 'fill') in ('fill', 'blur', 'bars') or die(f'line {n}: fit is fill, blur or bars')
        item = {'line': n, 'file': None if words_only else file, 'from': a, 'to': b, 'text': text, 'over': [], **opts}
        words_only and not text and die(f'line {n}: text without words')
        if over:
            pieces or die(f'line {n}: + needs a line above it')
            pieces[-1]['over'].append(item)
        else:
            pieces.append(item)
    pieces or die('there is no piece in this file')
    if settings['fps'] not in ('24', '25', '30', '50', '60'):
        die('fps must be 24, 25, 30, 50 or 60')
    m = re.fullmatch(r'(\d+)x(\d+)', settings['size']) or die('size must look like 1080x1920')
    settings['w'], settings['h'], settings['fps'] = int(m[1]), int(m[2]), int(settings['fps'])
    (settings['w'] % 2 or settings['h'] % 2) and die('width and height must be even')
    settings['music'] and not (path.resolve().parent / settings['music']).is_file() and die('no such music file: ' + settings['music'])
    at, last = 0, None
    for p in pieces:                       # everything sits on whole frames, so sound and picture never drift apart
        speed = float(p.get('speed', 1))
        p['before'] = p['after'] = False
        if last and last['file'] == p['file'] and abs(last['end'] - p['from']) < 1.5 / settings['fps'] and speed == float(last.get('speed', 1)):
            p['from'], p['before'], last['after'] = last['end'], True, True      # the same shot goes on, only closer: no gap in the voice
        p['frames'] = max(1, round((p['to'] - p['from']) / speed * settings['fps']))
        p['end'] = p['from'] + p['frames'] / settings['fps'] * speed
        p['start'] = at
        at += p['frames']
        last = p
    settings['frames'] = at
    return settings, pieces


def fill(w, h, fit='fill', zoom=1.0, focus='50,50'):
    """The source on the whole frame: cropped, over a blurred copy, or with bars."""
    if fit == 'blur':
        return (f'split[a][b];[a]scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},boxblur=30:2,eq=brightness=-0.12[c];'
                f'[b]scale={w}:{h}:force_original_aspect_ratio=decrease:force_divisible_by=2[d];[c][d]overlay=(W-w)/2:(H-h)/2')
    if fit == 'bars':
        return f'scale={w}:{h}:force_original_aspect_ratio=decrease:force_divisible_by=2,pad={w}:{h}:(ow-iw)/2:(oh-ih)/2'
    x, y = (float(v) / 100 for v in focus.split(','))
    W, H = round(w * zoom / 2) * 2, round(h * zoom / 2) * 2
    return (f"scale={W}:{H}:force_original_aspect_ratio=increase:force_divisible_by=2:flags=lanczos,"
            f"crop={w}:{h}:'clip(iw*{x:.4f}-ow/2,0,iw-ow)':'clip(ih*{y:.4f}-oh/2,0,ih-oh)'")


TO_SDR = 'zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,'
TAGS = 'setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv,setsar=1'


def to_709(f, see_through=False):
    """One kind of colour for everything. A file from HD upwards that does not name its colours is taken as bt709, as players do."""
    unknown = 'in_color_matrix=bt709:' if f.get('matrix', '') in ('', 'unknown') and f['height'] >= 720 and f.get('pixels', '').startswith('yuv') else ''
    return f"scale={unknown}out_color_matrix=bt709:out_range=tv,format={'yuva420p' if see_through else 'yuv420p'},{TAGS}"


def render_piece(p, s, folder):
    """One piece as a file of exactly so many frames and samples."""
    f, fps, speed = facts(p['file']), s['fps'], float(p.get('speed', 1))
    if p['to'] > f['seconds'] + 0.1 and p['file'].suffix.lower() not in STILL:
        die(f"line {p['line']}: {p['file'].name} is only {f['seconds']:.2f} s long")
    stat = p['file'].stat()
    key = json.dumps([str(p['file']), stat.st_mtime, stat.st_size, p['from'], p['frames'], s['size'], fps, p['before'], p['after'], s['clean'],
                      [p.get(k) for k in ('zoom', 'focus', 'speed', 'db', 'mute', 'fit')], 5])
    out = folder / (hashlib.sha1(key.encode()).hexdigest()[:16] + '.mov')
    if out.exists():
        return out
    n, samples = p['frames'], p['frames'] * RATE // fps
    source = ['-loop', 1, '-framerate', fps, '-i', p['file']] if p['file'].suffix.lower() in STILL else ['-ss', f"{p['from']:.6f}", '-i', p['file']]
    video = (f"[0:v:0]setpts=PTS/{speed},fps={fps}:start_time=0,{TO_SDR if f.get('hdr') else ''}"
             f"{fill(s['w'], s['h'], p.get('fit', 'fill'), float(p.get('zoom', 1)), p.get('focus', '50,50'))},"
             f"{'format=yuv420p,' + TAGS if f.get('hdr') else to_709(f)},tpad=stop_mode=clone:stop_duration={n / fps:.3f},trim=end_frame={n}[v]")
    if f['rate'] and 'mute' not in p:
        clean = 'highpass=f=80,afftdn=nr=12:nf=-40:tn=1,' if s['clean'] == 'yes' else ''
        tempo = f'atempo={speed},' if speed != 1 else ''
        edges = ('' if p['before'] else ',afade=t=in:d=0.02') + ('' if p['after'] else f',afade=t=out:st={max(samples / RATE - 0.02, 0):.4f}:d=0.02')
        audio = (f"[0:a:0]aresample={RATE}:async=1:first_pts=0,aformat=channel_layouts=stereo,{tempo}{clean}volume={p.get('db', 0)}dB,"
                 f"apad,atrim=end_sample={samples}{edges}[a]")
    else:
        source += ['-f', 'lavfi', '-i', f'anullsrc=r={RATE}:cl=stereo']
        audio = f'[1:a]atrim=end_sample={samples}[a]'
    part = out.with_suffix('.part.mov')
    ff(*source, '-filter_complex', video + ';' + audio, '-map', '[v]', '-map', '[a]', '-frames:v', n,
       '-c:v', 'libx264', '-preset', 'veryfast', '-crf', 12, '-video_track_timescale', fps * 1000, '-c:a', 'pcm_s16le', part)
    part.rename(out)
    return out


# ---------------------------------------------------------------- captions

def align(text, letters, start, end):
    """Gives every written word the time at which its letters were heard. Without heard letters: by length."""
    want = [(c, i) for i, w in enumerate(text.split()) for c in plain(w)]
    words_ = [[w, None, None] for w in text.split()]
    if not want:
        return []
    heard = [(plain(c), t) for c, t in letters if start <= t <= end and plain(c)]
    times = [None] * len(want)
    if heard:
        for m in SequenceMatcher(None, [c for c, _ in heard], [c for c, _ in want], autojunk=False).get_matching_blocks():
            for k in range(m.size):
                times[m.b + k] = heard[m.a + k][1]
    fixed = [(-1, heard[0][1] - 0.05 if heard else start)] + [(i, t) for i, t in enumerate(times) if t is not None] \
        + [(len(want), min(heard[-1][1] + 0.15, end) if heard else end)]
    for (i, a), (j, b) in zip(fixed, fixed[1:]):
        for k in range(i + 1, j):
            times[k] = a + (b - a) * (k - i) / (j - i)
    for t, (_, i) in zip(times, want):
        w = words_[i]
        w[1], w[2] = (t if w[1] is None else w[1]), t
    words_ = [w for w in words_ if w[1] is not None]
    for w, nxt in zip(words_, words_[1:] + [None]):
        w[1] = max(start, w[1] - 0.05)
        w[2] = min(end, w[2] + 0.18, nxt[1] - 0.05 if nxt else end)
        w[2] = max(w[2], w[1] + 0.04)
    return words_


def groups(said, most):
    out = []
    for w in said:
        last = out[-1] if out else None
        if last and len(last) < most and w[1] - last[-1][2] < 0.3 and not re.search(r'[.!?؟،؛:…,;]$', last[-1][0]):
            last.append(w)
        else:
            out.append([w])
    return out


def font_facts(file):
    """The name libass knows a font file by, and its line box: libass takes a size as the whole line, 1.1 to 2.2 times the letters."""
    d = Path(file).read_bytes()
    two, four = (lambda k: struct.unpack('>H', d[k:k + 2])[0]), (lambda k: struct.unpack('>I', d[k:k + 4])[0])
    at = four(12) if d[:4] == b'ttcf' else 0
    t = {d[k:k + 4]: four(k + 8) for k in range(at + 12, at + 12 + 16 * two(at + 4), 16)}
    box = (two(t[b'OS/2'] + 74) + two(t[b'OS/2'] + 76)) / two(t[b'head'] + 18)
    n, names = t[b'name'], {}
    for k in range(n + 6, n + 6 + 12 * two(n + 2), 12):
        if two(k) == 3 and two(k + 6) in (1, 4):
            start = n + two(n + 4) + two(k + 10)
            names.setdefault(two(k + 6), d[start:start + two(k + 8)].decode('utf-16-be'))
    return names.get(4) or names.get(1) or Path(file).stem, box


def pick_font(wanted, text, home):
    """Name of the font to use and its line box, after a look whether it has every letter: گ چ پ ڤ are missing in many."""
    file, own = home / wanted, home / '.montage' / 'fonts'
    own.mkdir(exist_ok=True)
    need = {ord(c) for c in text if ord(c) > 32 and not c.isspace()}
    if wanted and file.is_file():
        shutil.copy(file, own)
        if not shutil.which('fc-scan'):
            die('nobody can look inside a font here: install it and write its name instead of the file')
        letters = run(['fc-scan', '--format', '%{charset}\\n', file], 'fc-scan').stdout.splitlines()[0].split()
        have = [[int(x, 16) for x in (r.split('-') * 2)[:2]] for r in letters]
        lost = ' '.join(chr(c) for c in sorted(need) if not any(a <= c <= b for a, b in have))
        return font_facts(file) if not lost else die(f'{wanted} has no letter for: {lost}')
    if not shutil.which('fc-list'):        # Windows and most Macs: libass asks the system by itself
        return wanted or 'Arial', 1.15
    have = {n.strip() for x in run(['fc-list', ':charset=' + ' '.join(f'{c:x}' for c in need), 'family'], 'fc-list').stdout.splitlines()
            for n in x.split(',')}
    name = wanted if wanted in have else None if wanted else next((x for x in FONTS if x in have), None)
    name or die(f'the font {wanted} is not installed or lacks a letter' if wanted else 'no installed font has every letter; put a font file beside the edit and name it with font =')
    return name, font_facts(run(['fc-match', '-f', '%{file}', name + ':bold'], 'fc-match').stdout)[1]


def captions(s, pieces, out):
    """Writes what is said and the text strips as one subtitle file; libass joins and orders Arabic."""
    fps, h, w, said_, strips, all_text = s['fps'], s['h'], s['w'], [], [], ''
    safe = lambda t: re.sub(r'[{}\\]', '', t)
    for p in pieces:
        for o in p['over']:
            if not o['file']:
                a = p['start'] / fps + float(o.get('at', 0))
                strips.append((a, min(a + o['to'] - o['from'], s['frames'] / fps), o))
                all_text += o['text']
        if not p['text'] or s['captions'] == 'none':
            continue
        note, speed = notes_of(p['file']), float(p.get('speed', 1))
        letters = json.loads(note.read_text(encoding='utf-8')) if note.exists() else []
        said = align(p['text'], letters, p['from'], p['end'])
        for x in said:
            x[1], x[2] = ((t - p['from']) / speed + p['start'] / fps for t in x[1:])
        stop = (p['start'] + p['frames']) / fps
        shown = groups(said, int(s['caption_words']))
        for g, after in zip(shown, shown[1:] + [None]):
            gone = after[0][1] if after and after[0][1] - g[-1][2] < 0.6 else min(g[-1][2] + 0.25, stop)
            row = [safe(x[0]) for x in g]
            row[-1] = row[-1].rstrip('،,.؛;:') or row[-1]
            all_text += ' '.join(row)
            if s['captions'] == 'lines':
                said_.append((g[0][1], gone, ' '.join(row)))
                continue
            for i, x in enumerate(g):
                lit = ' '.join(r'{\c&HACCENT&}' + t + r'{\c&HCOLOUR&}' if k == i else t for k, t in enumerate(row))
                said_.append((x[1], g[i + 1][1] if i + 1 < len(g) else gone, lit))
    if not said_ and not strips:
        return None
    bgr = lambda c: c[4:6] + c[2:4] + c[0:2]
    dark = '101010' if sum(int(s['accent'][i:i + 2], 16) * k for i, k in ((0, 0.3), (2, 0.59), (4, 0.11))) > 110 else 'FFFFFF'
    size = int(s['caption_size'] or round(h * (0.036 if h > w else 0.055)))
    bottom = int(s['caption_bottom'] or round(h * (0.65 if h > w else 0.917)))
    side = round(w * (0.178 if h > w else 0.12))
    stamp = lambda t: f'{int(t // 3600)}:{int(t // 60) % 60:02d}:{t % 60:05.2f}'
    snap = lambda t: round(t * fps) / fps
    font, line = pick_font(s['font'], all_text, Path(out).parent.parent)
    rows = [f"Dialogue: 0,{stamp(snap(a))},{stamp(snap(b))},say,,0,0,0,,{t.replace('ACCENT', bgr(s['accent'])).replace('COLOUR', bgr(s['colour']))}"
            for a, b, t in said_ if snap(b) > snap(a)]
    for a, b, o in strips:
        big = int(o.get('size', round(size * 1.15)))
        rows.append(f"Dialogue: 1,{stamp(snap(a))},{stamp(snap(b))},strip,,0,0,{round(h * float(o.get('top', 17 if h > w else 8)) / 100)},,{{\\fs{big * line:.0f}}}{safe(o['text'])}")
    style = lambda name, colour, back, border, outline, shadow, place, margin: (
        f"Style: {name},{font},{size * line:.0f},&H00{bgr(colour)},&H00{bgr(colour)},&H00{bgr(back)},&H90000000,-1,0,0,0,100,100,0,0,{border},"
        f"{outline:.1f},{shadow:.1f},{place},{side},{side},{margin},-1")
    Path(out).write_text(f"""[Script Info]
ScriptType: v4.00+
PlayResX: {w}
PlayResY: {h}
WrapStyle: 0
ScaledBorderAndShadow: yes
YCbCr Matrix: TV.709

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
{style('say', s['colour'], '101010', 1, size * 0.07, size * 0.03, 2, h - bottom)}
{style('strip', dark, s['accent'], 3, size * 0.22, 0, 8, 0)}

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
""" + '\n'.join(rows) + '\n', encoding='utf-8')
    return font


# ---------------------------------------------------------------- make

def push_in(w, h, frames, by=0.05):
    """A still that comes closer so slowly that whole pixels would show as steps: `perspective` moves by fractions."""
    x, y = f'W*(1-1/(1+{by}*on/{frames}))/2', f'H*(1-1/(1+{by}*on/{frames}))/2'
    return f"perspective=x0='{x}':y0='{y}':x1='W-{x}':y1='{y}':x2='{x}':y2='H-{y}':x3='W-{x}':y3='H-{y}':interpolation=cubic:sense=source:eval=frame,"


def round_mask(w, h, folder):
    """White with round corners, made once for each size."""
    out, r = folder / f'corners-{w}x{h}.png', round(min(w, h) * 0.06)
    if not out.exists():
        d = f'hypot(max(max({r}-X,X-{w - 1 - r}),0),max(max({r}-Y,Y-{h - 1 - r}),0))'
        ff('-f', 'lavfi', '-i', f'color=white:s={w}x{h}', '-vf', f"format=gray,geq=lum='255*clip({r}+0.5-{d},0,1)'", '-frames:v', 1, out)
    return out


def make(edit, out, preview):
    s, pieces = parse(edit)
    home, out = Path(edit).resolve().parent, Path(out).resolve()
    folder = home / '.montage'             # finished pieces stay here: a second run makes only what has changed
    folder.mkdir(exist_ok=True)
    w, h, fps, length = s['w'], s['h'], s['fps'], s['frames'] / s['fps']
    with ThreadPoolExecutor(3) as pool:
        files = list(pool.map(lambda p: render_piece(p, s, folder), pieces))
    (folder / 'roll.txt').write_text(''.join(f"file '{x.name}'\n" for x in files))
    inputs, video, sounds, extra, now = ['-f', 'concat', '-safe', 0, '-i', 'roll.txt'], [], ['[0:a]anull[voice]'], [], '[0:v]'
    count = 1
    for o, p in ((o, p) for p in pieces for o in p['over'] if o['file']):
        at = p['start'] / fps + float(o.get('at', 0))
        d = min(o['to'] - o['from'], length - at)
        d > 0 or die(f"line {o['line']}: it begins after the end of the film")
        still, f = o['file'].suffix.lower() in STILL, facts(o['file'])
        clear = f.get('pixels', '').startswith(('yuva', 'rgba', 'argb', 'abgr', 'pal8', 'bgra', 'gbrap', 'ya')) or f.get('codec') == 'vp9'
        if still:
            inputs += ['-loop', 1, '-framerate', fps, '-t', f'{d:.3f}', '-i', o['file']]
        else:
            inputs += (['-c:v', 'libvpx-vp9'] if f.get('codec') == 'vp9' else []) + ['-ss', o['from'], '-t', f'{d:.3f}', '-i', o['file']]
        me = count
        count += 1
        if o['file'].suffix.lower() not in SOUND:
            x = y = 0
            cw, ch, corners = w, h, ''
            if 'box' in o:
                x, y, cw = (float(v) / 100 for v in o['box'].split(','))
                x, y, cw = round(w * x), round(h * y), round(w * cw / 2) * 2
                ch = round(cw * f['height'] / f['width'] / 2) * 2
            elif 'card' in o:
                cw = round(w * (0.86 if h > w else 0.5) / 2) * 2
                ch = round(cw * 0.5625 / 2) * 2
                x, y = (w - cw) // 2, round(h * 0.17)
            shape = f'scale={cw}:{ch}:flags=lanczos' if 'box' in o else fill(cw, ch)
            move = push_in(cw, ch, max(round(d * fps), 1)) if still and 'box' not in o and not clear else ''
            tone = TO_SDR + 'format=yuv420p,' + TAGS if f.get('hdr') else to_709(f, clear)
            if 'card' in o:
                inputs += ['-loop', 1, '-framerate', fps, '-t', f'{d:.3f}', '-i', round_mask(cw, ch, folder).name]
                video.append(f'[{count}:v:0]fps={fps},format=gray[m{me}]')
                corners = f'[q{me}];[q{me}][m{me}]alphamerge'
                count += 1
            video.append(f"[{me}:v:0]fps={fps}:start_time=0,{shape},{move}{tone}{corners},setpts=PTS-STARTPTS+{at:.6f}/TB[p{me}];"
                         f"{now}[p{me}]overlay={x}:{y}:eof_action=pass:enable='between(t,{at - 0.4 / fps:.6f},{at + d - 0.6 / fps:.6f})'[o{me}]")
            now = f'[o{me}]'
        if f['rate'] and (o['file'].suffix.lower() in SOUND or 'db' in o):
            sounds.append(f"[{me}:a:0]aresample={RATE}:async=1:first_pts=0,aformat=channel_layouts=stereo,volume={o.get('db', 0)}dB,"
                          f"afade=t=out:st={max(d - 0.05, 0):.3f}:d=0.05,adelay={round(at * 1000)}:all=1[s{me}]")
            extra.append(f'[s{me}]')
    if s['music']:
        inputs += ['-stream_loop', -1, '-i', home / s['music']]
        sounds[0] = '[0:a]asplit[voice][key]'
        sounds.append(f"[{count}:a:0]aresample={RATE},aformat=channel_layouts=stereo,atrim=end={length:.4f},volume={s['music_db']}dB,"
                      f"afade=t=out:st={max(length - 1.2, 0):.3f}:d=1.2[bed];[bed][key]sidechaincompress=threshold=0.02:ratio=5:attack=60:release=500[duck]")
        extra.append('[duck]')
    sounds.append(f"[voice]{''.join(extra)}amix=inputs={len(extra) + 1}:normalize=0:duration=first,atrim=end={length:.4f},asplit[mix][m];"
                  f"[m]loudnorm=I={s['lufs']}:TP=-1.5:LRA=11:print_format=json[n]")
    err = ff(*inputs, '-filter_complex', ';'.join(sounds), '-map', '[mix]', '-c:a', 'pcm_f32le', 'mix.wav', '-map', '[n]', '-f', 'null', '-', cwd=folder).stderr
    got = json.loads(err[err.rfind('{'):err.rfind('}') + 1])
    quiet = got['input_i'] in ('-inf', 'inf') or float(got['input_i']) < -60
    level = 'anull' if quiet else (f"loudnorm=I={s['lufs']}:TP=-1.5:LRA=11:linear=true:measured_I={got['input_i']}:measured_TP={got['input_tp']}:"
                                   f"measured_LRA={got['input_lra']}:measured_thresh={got['input_thresh']}:offset={got['target_offset']}")
    font = captions(s, pieces, folder / 'captions.ass')
    if font:
        video.append(f'{now}ass=captions.ass:fontsdir=fonts[t]')
        now = '[t]'
    small = f'scale={round(w / 4) * 2}:-2,' if preview else ''
    video.append(f'{now}{small}format=yuv420p,{TAGS}[v]')
    said = ff(*inputs, '-i', 'mix.wav', '-filter_complex', ';'.join(video) + f";[{count + bool(s['music'])}:a]{level},aresample={RATE}[a]",
       '-map', '[v]', '-map', '[a]', '-frames:v', s['frames'],
       '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'veryfast' if preview else 'medium', '-crf', 27 if preview else 18,
       '-maxrate', '16M', '-bufsize', '32M', '-g', fps, '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709',
       '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '128k' if preview else '192k', '-t', f'{length:.4f}', '-movflags', '+faststart', out, cwd=folder).stderr
    'selecting one more font' in said and print(f'  look at this: {font} lacks a letter, it came from another font')
    print(f"{os.path.relpath(out)}: {length:.1f} s, {len(pieces)} pieces{', letters in ' + font if font else ''}")
    return check(out, None if quiet else float(s['lufs']))


# ---------------------------------------------------------------- check

def check(path, lufs=-14.0):
    """What an app refuses or a viewer notices. Returns the number of problems."""
    f, problems = facts(path), []
    err = ff('-nostats', '-i', path, '-vf', 'blackdetect=d=0.15:pix_th=0.08,freezedetect=n=0.0005:d=3', '-an', '-f', 'null', '-').stderr
    black = [(float(a), float(b)) for a, b in re.findall(r'black_start:([\d.]+) black_end:([\d.]+)', err)]
    ends = [float(x) for x in re.findall(r'freeze_end: ([\d.]+)', err)] + [f['seconds']]
    frozen = [(float(a), b - float(a)) for a, b in zip(re.findall(r'freeze_start: ([\d.]+)', err), ends)]
    say = problems.append
    f.get('codec') == 'h264' or say(f"the picture is {f.get('codec')}, apps want h264")
    f.get('pixels') == 'yuv420p' or say(f"the pixels are {f.get('pixels')}, phones want yuv420p")
    f.get('range') == 'pc' and say('full colour range: apps wash it out')
    f.get('hdr') and say('HDR: many apps wash it out')
    if f['width'] / max(f['height'], 1) not in (9 / 16, 16 / 9, 1, 4 / 5):
        say(f"{f['width']}x{f['height']} is not 9:16, 4:5, 1:1 or 16:9")
    for a, b in black:
        if a < 0.05 or b > f['seconds'] - 0.1 or b - a > 0.5:
            say(f'black from {a:.2f} to {b:.2f} s')
    for a, d in frozen:
        say(f'nothing moves from {a:.1f} s for {d:.1f} s')
    if not f['rate']:
        say('there is no sound track; some apps refuse the file')
    else:
        level, peak = loudness(path)
        if level < -69:
            say('the sound track is silent')
        elif lufs is not None:
            abs(level - lufs) > 1.5 and say(f'loudness {level:.1f} LUFS, wanted {lufs:.0f}')
            peak > -0.9 and say(f'peaks up to {peak:.1f} dB, they may crackle')
        gap = abs(f['video_seconds'] - f['sound_seconds'])
        f['video_seconds'] and f['sound_seconds'] and gap > 0.08 and say(f'picture and sound differ by {gap:.2f} s in length')
        for a, b in silences(path, level, 2) if level > -70 else []:
            say(f"no sound from {a:.1f} to {min(b, f['seconds']):.1f} s")
    head = Path(path).read_bytes()[:4096] if Path(path).stat().st_size < 1 << 31 else b'moov'
    b'moov' in head or say('it starts only after it has loaded completely (-movflags +faststart)')
    print(f"check: {f['width']}x{f['height']}, {f['fps']:.2f} fps, {f['seconds']:.2f} s, {Path(path).stat().st_size / 1e6:.1f} MB"
          + (f', {level:.1f} LUFS, peak {peak:.1f} dB' if f['rate'] else ''))
    for x in problems:
        print('  look at this: ' + x)
    print('  nothing found' if not problems else f'  {len(problems)} thing(s) found')
    return len(problems)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest='do', required=True)
    a = sub.add_parser('look')
    a.add_argument('video'), a.add_argument('--from', dest='start', type=float, default=0), a.add_argument('--to', type=float)
    a.add_argument('-o', '--out', default='look.jpg')
    a = sub.add_parser('words')
    a.add_argument('videos', nargs='+'), a.add_argument('-o', '--out', default='edit.txt'), a.add_argument('--model', required=True)
    a.add_argument('--second'), a.add_argument('--language', default='ar')
    a = sub.add_parser('make')
    a.add_argument('edit'), a.add_argument('out'), a.add_argument('--preview', action='store_true')
    a = sub.add_parser('check')
    a.add_argument('video')
    o = p.parse_args()
    shutil.which('ffmpeg') or die('ffmpeg is not installed')
    if o.do == 'look':
        look(o.video, o.start, o.to, o.out)
    elif o.do == 'words':
        words(o.videos, o.model, o.second, o.out, o.language)
    elif o.do == 'make':
        sys.exit(1 if make(o.edit, o.out, o.preview) else 0)
    else:
        sys.exit(1 if check(o.video) else 0)


if __name__ == '__main__':
    main()
