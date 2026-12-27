"""Draws the program's icon: an old screen, an arrow and a new screen on blue. Run: python3 tools/make_icon.py"""
from PIL import Image, ImageDraw

N = 1024
def draw():
    im = Image.new("RGBA", (N, N), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((40, 40, N - 40, N - 40), 190, fill=(18, 84, 122, 255))
    # folder
    d.rounded_rectangle((190, 300, 520, 420), 40, fill=(247, 201, 92, 255))
    d.rounded_rectangle((190, 350, 834, 780), 46, fill=(247, 201, 92, 255))
    # arrow pointing left, the way Arabic reads
    w = (18, 84, 122, 255)
    d.rectangle((440, 527, 690, 607), fill=w)
    d.polygon([(330, 567), (480, 437), (480, 697)], fill=w)
    return im

big = draw()
big.save("src/app.ico", sizes=[(s, s) for s in (16, 20, 24, 32, 40, 48, 64, 128, 256)])
big.resize((256, 256), Image.LANCZOS).save("/tmp/claude-0/s/631737512775/scratchpad/icon.png")
