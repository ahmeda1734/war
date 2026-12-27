"""Makes Taleemat.html (one file, pictures inside) and the ZIP for the owner.
Run: python3 tools/pack.py path/to/NaqlMalafati.exe path/to/output-folder"""
import base64, os, re, sys, zipfile, hashlib

here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
exe, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)

def picture(m):
    name, text = m.group(1), m.group(2)
    with open(os.path.join(here, "docs", "shots", name + ".png"), "rb") as f:
        data = base64.b64encode(f.read()).decode()
    return f'<figure><img alt="{text}" src="data:image/png;base64,{data}"><figcaption>{text}</figcaption></figure>'

page = open(os.path.join(here, "docs", "taleemat.html"), encoding="utf-8").read()
page = re.sub(r"\{\{([\w-]+)\|([^}]+)\}\}", picture, page)
assert "{{" not in page
html = os.path.join(out, "Taleemat.html")
with open(html, "w", encoding="utf-8-sig", newline="\r\n") as f:
    f.write(page)
target = os.path.join(out, "NaqlMalafati.zip")
with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as z:
    z.write(exe, "NaqlMalafati.exe")
    z.write(html, "Taleemat.html")
for p in (exe, html, target):
    print(hashlib.sha256(open(p, "rb").read()).hexdigest(), os.path.getsize(p), os.path.basename(p))
