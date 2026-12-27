"""Takes the pictures for the instructions out of a window-test result.
Run: python3 tools/crop_shots.py folder-with-shots"""
import glob, os, sys
from PIL import Image

out = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "docs", "shots")
os.makedirs(out, exist_ok=True)
for name in ("old-ask", "new-choose", "new-copy", "new-done"):
    found = glob.glob(os.path.join(sys.argv[1], "[0-9][0-9]-" + name + ".png"))
    if not found:
        print("missing", name)
        continue
    im = Image.open(found[0]).convert("RGB")
    w, h = im.size
    # Windows 11 draws an invisible frame of 8 points around a window.
    im = im.crop((8, 0, w - 8, h - 8)).quantize(128, dither=Image.Dither.NONE)
    im.save(os.path.join(out, name + ".png"), optimize=True)
    print(name, im.size, os.path.getsize(os.path.join(out, name + ".png")))
