#!/usr/bin/env python3
"""Tests of montage.py on clips that ffmpeg makes itself: python3 test_montage.py (about 40 s)."""
import json
import math
import struct
import subprocess
import sys
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parent))
import montage as m  # noqa: E402


def ff(*args, **kw):
    subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-y', *[str(a) for a in args]], check=True, **kw)


def pixel(video, t, x, y, w=8, h=8):
    """Mean colour of a small field at a time."""
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(t), '-i', str(video), '-frames:v', '1', '-vf', f'crop={w}:{h}:{x}:{y}', '-f', 'rawvideo',
                          '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
    return [sum(raw[k::3]) / (len(raw) / 3) for k in range(3)]


def samples(video, rate=8000):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(video), '-map', '0:a:0', '-ac', '1', '-ar', str(rate), '-f', 's16le', '-'],
                         capture_output=True, check=True).stdout
    return struct.unpack(f'<{len(raw) // 2}h', raw)


def rms(x):
    return math.sqrt(sum(v * v for v in x) / max(len(x), 1))


class Montage(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.d = d = Path(cls.tmp.name) / "مونتاج it's 1"        # a folder as people name them
        d.mkdir()
        flash = "color=c=0x202020:s=640x360:r=30000/1001:d=12,drawbox=t=fill:color=white:enable='lt(mod(t,1),0.1)'"
        beep = "aevalsrc='0.5*sin(2*PI*1000*t)*lt(mod(t,1),0.1)':s=48000:d=12"
        with ThreadPoolExecutor(4) as pool:
            jobs = [pool.submit(ff, *a) for a in (
                # a clapper: white and a beep during the first tenth of every second, filmed at 29.97 frames
                ('-f', 'lavfi', '-i', flash, '-f', 'lavfi', '-i', beep, '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', 10, '-pix_fmt', 'yuv420p', '-c:a', 'aac', d / 'clap.mp4'),
                ('-f', 'lavfi', '-i', 'color=c=0x20A040:s=1920x1080:r=25:d=6,scale=out_color_matrix=bt709', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', d / 'green.mp4'),
                ('-f', 'lavfi', '-i', 'color=c=0xC03020:s=400x300', '-frames:v', 1, d / 'red.png'),
                ('-f', 'lavfi', '-i', 'color=c=0x3050C0@0.0:s=300x300,format=rgba', '-frames:v', 1, d / 'clear.png'),
                ('-f', 'lavfi', '-i', 'sine=f=220:d=3', '-c:a', 'pcm_s16le', d / 'song.wav'),
                ('-f', 'lavfi', '-i', "aevalsrc='0.4*sin(2*PI*900*t)*between(t,2,4)':s=48000:d=6", '-f', 'lavfi', '-i', 'testsrc2=s=320x568:r=30:d=6', '-c:v', 'libx264',
                 '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', d / 'talk.mp4'),
                ('-f', 'lavfi', '-i', 'color=c=gray:s=640x360:r=30:d=2,format=yuv420p10le', '-c:v', 'libx265', '-preset', 'ultrafast', '-x265-params',
                 'log-level=error:colorprim=bt2020:transfer=arib-std-b67:colormatrix=bt2020nc', '-color_primaries', 'bt2020', '-color_trc', 'arib-std-b67', '-colorspace', 'bt2020nc', d / 'hlg.mp4'),
            )]
            [j.result() for j in jobs]
        ff('-display_rotation', 90, '-i', d / 'clap.mp4', '-c', 'copy', '-t', 2, d / 'turned.mp4')

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def make(self, name, text, preview=False):
        (self.d / f'{name}.txt').write_text(text, encoding='utf-8')
        out = self.d / f'{name}.mp4'
        r = subprocess.run([sys.executable, '-B', m.__file__, 'make', str(self.d / f'{name}.txt'), str(out), *(['--preview'] if preview else [])], capture_output=True, text=True)
        return out, r

    def refuses(self, text, word):
        (self.d / 'bad.txt').write_text(text, encoding='utf-8')
        with self.assertRaises(SystemExit) as e:
            m.parse(self.d / 'bad.txt')
        self.assertIn(word, str(e.exception))

    def test_mistakes_in_the_edit_file_are_named(self):
        self.refuses('size = 1080x1921\nclap.mp4 | 0 | 1 | |', 'even')
        self.refuses('colour of the sky\nclap.mp4 | 0 | 1 | |', 'line 1')
        self.refuses('clap.mp4 | 0 | 1 | |\nnothere.mp4 | 0 | 1 | |', 'line 2: no such file')
        self.refuses('clap.mp4 | 3 | 1 | |', 'ends before')
        self.refuses('clap.mp4 | 0 | 1 | zom=2 |', 'unknown: zom')
        self.refuses('clap.mp4 | 0 | 1 | zoom=big |', 'not a number')
        self.refuses('+ red.png | 0 | 1 | |', 'needs a line above')
        self.refuses('# clap.mp4 | 0 | 1 | |', 'no piece')

    def test_picture_and_sound_stay_together_over_many_cuts(self):
        cuts = [(k * 0.93 % 9 + 0.013 * k, 0.61 + 0.037 * k) for k in range(14)]
        out, r = self.make('sync', 'size = 360x640\nfps = 30\n' + '\n'.join(f'clap.mp4 | {a:.3f} | {a + d:.3f} | |' for a, d in cuts))
        self.assertIn('360x640', r.stdout, r.stderr)
        pieces = m.parse(self.d / 'sync.txt')[1]
        frames = sum(p['frames'] for p in pieces)
        f = m.facts(out)
        self.assertAlmostEqual(f['video_seconds'], frames / 30, delta=0.002)
        self.assertAlmostEqual(f['sound_seconds'], frames / 30, delta=0.03)
        light = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(out), '-vf', 'scale=1:1:flags=area', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], capture_output=True).stdout
        self.assertEqual(len(light), frames)
        x, off = samples(out), []
        for p in pieces:                                     # every whole second of the source that lies inside a piece
            for sec in range(math.ceil(p['from'] + 0.05), math.floor(p['end'] - 0.15) + 1):
                want = p['start'] / 30 + sec - p['from']
                lit = next(k for k in range(max(int((want - 0.15) * 30), 0), len(light)) if light[k] > 140) / 30
                loud = next(k for k in range(max(int((want - 0.15) * 8000), 0), len(x)) if abs(x[k]) > 4000) / 8000
                off.append(lit - loud)
        self.assertGreater(len(off), 5)
        self.assertLess(max(map(abs, off)), 0.034, off)      # one frame, also in the last piece

    def test_a_shot_that_goes_on_has_no_hole_in_the_voice(self):
        ff('-f', 'lavfi', '-i', 'testsrc2=s=320x568:r=30:d=4', '-f', 'lavfi', '-i', 'sine=f=500:d=4', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', self.d / 'tone.mp4')
        out, r = self.make('on', 'size = 360x640\ntone.mp4 | 0.5 | 1.71 | |\ntone.mp4 | 1.71 | 2.9 | zoom=1.3 |')
        x = samples(out)
        middle = [rms(x[k:k + 80]) for k in range(int(1.0 * 8000), int(1.4 * 8000), 80)]
        self.assertGreater(min(middle), 0.8 * max(middle))
        out, r = self.make('off', 'size = 360x640\ntone.mp4 | 0.5 | 1.71 | |\ntone.mp4 | 2.4 | 3.6 | |')
        x = samples(out)
        self.assertLess(min(rms(x[k:k + 40]) for k in range(int(1.1 * 8000), int(1.3 * 8000), 40)), 0.35 * rms(x[4000:8000]))     # a real cut is faded, so it does not click

    def test_phone_files(self):
        self.assertEqual((m.facts(self.d / 'turned.mp4')['width'], m.facts(self.d / 'turned.mp4')['height']), (360, 640))
        self.assertTrue(m.facts(self.d / 'hlg.mp4')['hdr'])
        out, r = self.make('phone', 'size = 360x640\nhlg.mp4 | 0 | 1 | |\ngreen.mp4 | 0 | 1 | |')
        f = m.facts(out)
        self.assertEqual((f['pixels'], f['matrix'], f['range'], f['hdr']), ('yuv420p', 'bt709', 'tv', False), r.stderr)
        grey = pixel(out, 0.5, 100, 100)
        self.assertTrue(70 < grey[0] < 235 and max(grey) - min(grey) < 8, grey)
        for got, want in zip(pixel(out, 1.5, 100, 100), (0x20, 0xA0, 0x40)):
            self.assertLess(abs(got - want), 7)                                                     # colours stay what they were

    def test_pictures_strips_and_places(self):
        out, r = self.make('over', 'size = 360x640\ncaptions = none\ngreen.mp4 | 0 | 3 | |\n+ red.png | 0 | 1 | at=0.5 |\n+ red.png | 0 | 1 | at=1.5 box=10,50,30 |\n'
                                   '+ clear.png | 0 | 1 | at=0 |\n+ text | 0 | 0.5 | at=0 | ثلاث چايات')
        self.assertNotIn('Traceback', r.stderr)
        red, green = lambda c: c[0] > 150 and c[1] < 90, lambda c: c[1] > 130 and c[0] < 70
        self.assertTrue(green(pixel(out, 0.3, 170, 400)))                                           # under a clear picture
        self.assertTrue(red(pixel(out, 1.0, 170, 400)))                                             # filled by the still
        self.assertTrue(green(pixel(out, 2.0, 20, 300)) and red(pixel(out, 2.0, 60, 340)))          # only its place
        self.assertTrue(green(pixel(out, 2.8, 60, 340)))                                            # gone afterwards
        strip = pixel(out, 0.3, 120, 112, 120, 30)
        self.assertGreater(strip[0], 120)
        self.assertLess(strip[2], 110)

    def test_words_get_the_times_of_their_letters(self):
        letters = [[c, 1 + 0.1 * k] for k, c in enumerate('هلابيكمشباب')] + [[c, 4 + 0.1 * k] for k, c in enumerate('اليوم')]
        said = m.align('هلا بيكم شباب، اليوم', letters, 0.8, 5)
        self.assertEqual([w for w, _, _ in said], ['هلا', 'بيكم', 'شباب،', 'اليوم'])
        for (_, a, _), want in zip(said, (0.95, 1.25, 1.65, 3.95)):
            self.assertAlmostEqual(a, want, delta=0.02)
        self.assertEqual([len(g) for g in m.groups(said, 4)], [3, 1])                                # breaks at the comma
        wrong = m.align('هلا گلبي شباب، اليوم', letters, 0.8, 5)                                     # a corrected word lands between its neighbours
        self.assertTrue(wrong[0][1] < wrong[1][1] < wrong[2][1] < wrong[3][1])
        self.assertAlmostEqual(m.align('one two', [], 2, 4)[0][1], 2, delta=0.4)                     # nothing heard: by length

    def test_arabic_captions_run_from_right_to_left_and_light_up(self):
        out, r = self.make('ar', 'size = 720x1280\naccent = FF0000\ncaption_bottom = 700\ngreen.mp4 | 0 | 2 | | هلا بيكم چا')
        self.assertIn('letters in', r.stdout, r.stderr)
        raw = lambda t: subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(t), '-i', str(out), '-frames:v', '1', '-vf', 'crop=720:90:0:615', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
                                       capture_output=True).stdout
        def middles(b):
            hot = [k % 720 for k in range(720 * 90) if b[3 * k] > 180 and b[3 * k + 1] < 90 and b[3 * k + 2] < 90]
            pale = [k % 720 for k in range(720 * 90) if min(b[3 * k:3 * k + 3]) > 200]
            return sum(hot) / len(hot), sum(pale) / len(pale)
        first, rest = middles(raw(0.2))
        self.assertGreater(first, rest + 60)                                                        # the first word stands on the right
        last, rest = middles(raw(1.8))
        self.assertLess(last, rest - 60)                                                            # the last one on the left

    def test_music_goes_down_while_somebody_speaks(self):
        out, r = self.make('music', 'size = 360x640\nmusic = song.wav\nmusic_db = -10\ntalk.mp4 | 0 | 6 | |')
        low = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(out), '-map', '0:a:0', '-af', 'lowpass=f=300:p=2,lowpass=f=300:p=2,lowpass=f=300:p=2', '-ac', '1', '-ar', '8000', '-f', 's16le', '-'],
                             capture_output=True).stdout
        x = struct.unpack(f'<{len(low) // 2}h', low)
        quiet, under = rms(x[int(0.8 * 8000):int(1.8 * 8000)]), rms(x[int(2.8 * 8000):int(3.8 * 8000)])
        self.assertGreater(20 * math.log10(quiet / under), 5)                                       # at least 5 dB lower
        self.assertAlmostEqual(m.loudness(out)[0], -14, delta=1.5)

    def test_check_finds_what_is_wrong(self):
        ff('-f', 'lavfi', '-i', 'color=c=black:s=640x480:r=30:d=0.5', '-f', 'lavfi', '-i', 'color=c=gray:s=640x480:r=30:d=4', '-filter_complex', '[0][1]concat=n=2:v=1:a=0',
           '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv444p', self.d / 'bad.mp4')
        r = subprocess.run([sys.executable, '-B', m.__file__, 'check', str(self.d / 'bad.mp4')], capture_output=True, text=True)
        for word in ('yuv444p', '640x480 is not', 'black from 0.00', 'nothing moves', 'no sound track', 'faststart'):
            self.assertIn(word, r.stdout)
        self.assertEqual(r.returncode, 1)

    def test_breaths(self):
        got = m.breaths(self.d / 'talk.mp4', 6)
        self.assertEqual(len(got), 1)
        self.assertAlmostEqual(got[0][0], 2, delta=0.1)
        self.assertAlmostEqual(got[0][1], 4, delta=0.1)

    def test_a_second_run_makes_only_what_changed(self):
        text = 'size = 360x640\nclap.mp4 | 0 | 1 | |\nclap.mp4 | 3 | 4 | |'
        self.make('twice', text)
        store = self.d / '.montage'
        before = {x.name: x.stat().st_mtime_ns for x in store.glob('*.mov')}
        self.make('twice', text.replace('3 | 4 |', '3 | 4 | zoom=1.2'))
        after = {x.name: x.stat().st_mtime_ns for x in store.glob('*.mov')}
        self.assertTrue(all(after[k] == v for k, v in before.items()))
        self.assertEqual(len(after), len(before) + 1)


if __name__ == '__main__':
    unittest.main()
