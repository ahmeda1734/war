"""Adds the letters Tajawal is missing (چ گ ژ ک ی) using Tajawal's own outlines.

Iraqi Arabic needs گ and چ in almost every sentence. Without them the browser swaps in a
system font for that one letter and the word looks broken. The new letters are built from
existing parts, so weight and curves match:

  چ = ح + the three dots of پ
  گ = the arm of كـ + a second bar, and for the end-of-word form the tail of ٮ
  ک = the same without the bar, ی = ى / يـ, ژ = ر + the three dots of ڤ

Usage: python3 extend_tajawal.py <folder with tajawal-arabic-*.woff2> <output folder> [weights...]
Needs: fonttools, brotli. Tajawal is under the SIL Open Font License 1.1, and so is the result.
"""
import sys
from pathlib import Path

from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

FAMILY = "Tajawal Iraqi"


def contours(gs, name):
    pen = DecomposingRecordingPen(gs)
    gs[name].draw(pen)
    out, cur = [], []
    for op, args in pen.value:
        cur.append((op, [tuple(a) for a in args]))
        if op == "closePath":
            out.append(cur)
            cur = []
    return out


def box(c):
    pts = [p for _, a in c for p in a]
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    return min(xs), min(ys), max(xs), max(ys)


def group_box(cs):
    bs = [box(c) for c in cs]
    return min(b[0] for b in bs), min(b[1] for b in bs), max(b[2] for b in bs), max(b[3] for b in bs)


def move(cs, dx=0, dy=0, scale=1.0, about=(0, 0)):
    ax, ay = about
    f = lambda p: (round((p[0] - ax) * scale + ax + dx), round((p[1] - ay) * scale + ay + dy))
    return [[(op, [f(p) for p in a]) for op, a in c] for c in cs]


def build(cs):
    pen = TTGlyphPen(None)
    for c in cs:
        for op, a in c:
            getattr(pen, op)(*a)
    return pen.glyph()


def dots_of(gs, name):
    """The dots of a glyph: the contours that sit fully above or below its body's middle."""
    one = body_of(gs, "uni0640")[0]  # the plain joining line: a dot is about as tall as it is
    limit = 1.6 * (box(one)[3] - box(one)[1])
    small = [c for c in contours(gs, name)
             if box(c)[2] - box(c)[0] <= limit and box(c)[3] - box(c)[1] <= limit]
    return [c for c in small if box(c)[1] > 440 or box(c)[3] < 0]


def body_of(gs, name):
    cs = contours(gs, name)
    return [max(cs, key=lambda c: (box(c)[2] - box(c)[0]) * (box(c)[3] - box(c)[1]))]


def centre(cs):
    b = group_box(cs)
    return (b[0] + b[2]) / 2, (b[1] + b[3]) / 2


def arm(c):
    """The four corners of the slanted arm of the initial or medial kaf."""
    pts = [p for _, a in c for p in a]
    top = max(p[1] for p in pts)
    tl, tr = sorted([p for p in pts if p[1] == top])[:2]
    # lower corners: the points joined to the top corners by a straight line
    seq = [(op, a[-1]) for op, a in c if a]
    names = [p for _, p in seq]
    i, j = names.index(tl), names.index(tr)
    bl = names[(i - 1) % len(names)]
    br = names[(j + 1) % len(names)]
    return bl, tl, tr, br


def gaf_bar(c, gap):
    """A bar parallel to the arm, up and to the left, two thirds of its length."""
    bl, tl, tr, br = arm(c)
    dx, dy = tl[0] - bl[0], tl[1] - bl[1]
    length = (dx * dx + dy * dy) ** 0.5
    ux, uy = dx / length, dy / length
    width = tr[0] - tl[0]
    thick = width * uy
    off = thick + gap
    ox, oy = -uy * off, ux * off
    keep = 0.66 * length
    a = (tl[0] + ox, tl[1] + oy)
    b = (a[0] - ux * keep, a[1] - uy * keep)
    pts = [b, a, (a[0] + width, a[1]), (b[0] + width, b[1])]
    pts = [(round(x), round(y)) for x, y in pts]
    return [("moveTo", [pts[0]]), ("lineTo", [pts[1]]), ("lineTo", [pts[2]]), ("lineTo", [pts[3]]), ("closePath", [])]


def with_tail(kaf, beh, reach):
    """Swap the open left end of a joined kaf for the closed tail of the dotless beh."""
    left = min(p[0] for _, a in kaf for p in a)
    # tail: everything between leaving the baseline and coming back onto the top of the stroke
    ops = [(op, a) for op, a in beh if op != "closePath"]
    base_top = sorted({p[1] for _, a in kaf for p in a if p[0] == left})[-1]
    ends = [a[-1] for _, a in ops]
    beh_left = min(p[0] for p in ends)
    first = next(i for i, (op, a) in enumerate(ops)
                 if op == "lineTo" and a[-1][1] == 0 and ops[(i + 1) % len(ops)][0] == "qCurveTo"
                 and a[-1][0] < 500)
    last = next(i for i in range(first + 1, len(ops)) if ops[i][0] == "qCurveTo"
                and abs(ops[i][1][-1][1] - base_top) <= 3 and ops[i][1][-1][0] < 500)
    shift = left - reach - beh_left
    tail = [(op, [(p[0] + shift, p[1]) for p in a]) for op, a in ops[first:last + 1]]
    out = []
    skipped = 0
    for op, a in kaf:
        if a and a[-1][0] == left:
            if skipped == 0:
                out += tail
            skipped += 1
            continue
        out.append((op, a))
    assert skipped == 2, "the kaf outline is not what this script expects"
    return out


def extend(src, dst):
    t = TTFont(src)
    gs, glyf, hmtx = t.getGlyphSet(), t["glyf"], t["hmtx"]
    order = t.getGlyphOrder()
    new = {}

    def add(name, cs, adv):
        g = build(cs)
        new[name] = (g, adv)

    # چ : ح with the three dots of پ
    three = dots_of(gs, "uni067E")
    tcx, tcy = centre(three)
    for name, plain, jeem, inside in (
        ("uni0686", "uni062D", "uni062C", True), ("uni0686.fina", "uniFEA2", "uniFE9E", True),
        ("uni0686.init", "uniFEA3", "uniFE9F", False), ("uni0686.medi", "uniFEA4", "uniFEA0", False)):
        dot = dots_of(gs, jeem)
        cx, cy = centre(dot)
        if inside:
            group = move(three, cx - tcx + 14, cy - tcy + 12, 0.76, (tcx, tcy))
        else:
            group = move(three, cx - tcx, 0)
        add(name, body_of(gs, plain) + group, hmtx[jeem][0] if not inside else hmtx[plain][0])

    # گ and ک
    init, medi, beh = contours(gs, "uniFEDB")[0], contours(gs, "uniFEDC")[0], contours(gs, "uni066E.fina")[0]
    bl, tl, tr, br = arm(init)
    gap = 40
    for name, kaf, bar in (("uni06AF.init", init, True), ("uni06AF.medi", medi, True)):
        add(name, [kaf, gaf_bar(kaf, gap)], hmtx["uniFEDB" if kaf is init else "uniFEDC"][0])
    left = min(p[0] for _, a in init for p in a)
    reach = 235
    for name, kaf, base in (("uni06AF", init, "uni0643"), ("uni06AF.fina", medi, "uniFEDA"),
                            ("uni06A9", init, "uni0643"), ("uni06A9.fina", medi, "uniFEDA")):
        cs = [with_tail(kaf, beh, reach)]
        if name.startswith("uni06AF"):
            cs.append(gaf_bar(kaf, gap))
        lsb = hmtx[base][1]
        dx = lsb - (left - reach)
        cs = move(cs, dx)
        right = group_box(cs)[2]
        add(name, cs, right + lsb if kaf is init else right - 30)

    # ژ : ر with three dots above
    up = dots_of(gs, "uni06A4")
    ux, uy = centre(up)
    for name, reh, zain in (("uni0698", "uni0631", "uni0632"), ("uni0698.fina", "uniFEAE", "uniFEB0")):
        dot = dots_of(gs, zain)
        cx, cy = centre(dot)
        add(name, contours(gs, reh) + move(up, cx - ux, cy - uy + 40), hmtx[zain][0])

    # ی looks like ى at the end of a word and like يـ inside it, so it needs a glyph of its own
    add("uni06CC", contours(gs, "uni0649"), hmtx["uni0649"][0])

    names = order + list(new)
    t.setGlyphOrder(names)
    glyf.glyphOrder = names
    for name, (g, adv) in new.items():
        glyf.glyphs[name] = g
        g.recalcBounds(glyf)
        hmtx[name] = (int(adv), g.xMin)

    for table in t["cmap"].tables:
        if table.isUnicode():
            table.cmap.update({0x686: "uni0686", 0x6AF: "uni06AF", 0x6A9: "uni06A9", 0x698: "uni0698",
                               0x6CC: "uni06CC"})

    # joining forms
    forms = {
        "init": {"uni0686": "uni0686.init", "uni06AF": "uni06AF.init", "uni06A9": "uniFEDB", "uni06CC": "uniFEF3"},
        "medi": {"uni0686": "uni0686.medi", "uni06AF": "uni06AF.medi", "uni06A9": "uniFEDC", "uni06CC": "uniFEF4"},
        "fina": {"uni0686": "uni0686.fina", "uni06AF": "uni06AF.fina", "uni06A9": "uni06A9.fina",
                 "uni06CC": "uniFEF0", "uni0698": "uni0698.fina"},
    }
    gsub = t["GSUB"].table
    done = set()
    for rec in gsub.FeatureList.FeatureRecord:
        if rec.FeatureTag in forms:
            for li in rec.Feature.LookupListIndex:
                if li in done:
                    continue
                done.add(li)
                gsub.LookupList.Lookup[li].SubTable[0].mapping.update(forms[rec.FeatureTag])

    # marks sit on the new letters the way they sit on the letters they were made from
    like = {"uni0686": "uni062C", "uni0686.fina": "uniFE9E", "uni0686.init": "uniFE9F", "uni0686.medi": "uniFEA0",
            "uni06AF": "uni0643", "uni06AF.fina": "uniFEDA", "uni06AF.init": "uniFEDB", "uni06AF.medi": "uniFEDC",
            "uni06A9": "uni0643", "uni06A9.fina": "uniFEDA", "uni0698": "uni0632", "uni0698.fina": "uniFEB0",
            "uni06CC": "uni0649"}
    if "GDEF" in t and t["GDEF"].table.GlyphClassDef:
        t["GDEF"].table.GlyphClassDef.classDefs.update({n: 1 for n in like})
    gid = {n: i for i, n in enumerate(t.getGlyphOrder())}
    for lookup in t["GPOS"].table.LookupList.Lookup if "GPOS" in t else []:
        for st in lookup.SubTable:
            if getattr(st, "BaseCoverage", None) is None:
                continue
            for n in sorted(like, key=gid.get):
                if like[n] in st.BaseCoverage.glyphs and n not in st.BaseCoverage.glyphs:
                    st.BaseArray.BaseRecord.append(st.BaseArray.BaseRecord[st.BaseCoverage.glyphs.index(like[n])])
                    st.BaseCoverage.glyphs.append(n)
                    st.BaseArray.BaseCount = len(st.BaseArray.BaseRecord)

    for n in t["name"].names:
        s = n.toUnicode()
        if n.nameID in (1, 3, 4, 6, 16):
            repl = FAMILY if n.nameID in (1, 4, 16) else FAMILY.replace(" ", "")
            n.string = s.replace("Tajawal", repl)
        elif n.nameID == 0:
            n.string = s + " Letters چ گ ژ ک ی added from the font's own outlines, 2026."
    os2 = t["OS/2"]
    top = max(new[n][0].yMax for n in new)
    os2.usWinAscent = max(os2.usWinAscent, top)
    t.flavor = "woff2"
    t.save(dst)
    return top


if __name__ == "__main__":
    src, out = Path(sys.argv[1]), Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    for w in sys.argv[3:] or ["500", "700", "800"]:
        top = extend(src / f"tajawal-arabic-{w}-normal.woff2", out / f"tajawal-iraqi-{w}.woff2")
        print(w, "ok, tallest new glyph", top)
