"""Package link/ for demo.thearlab.com: copy to deploy/site, stamp every asset URL with ?v=<key>, lock view-only.

Usage: py -3 qa/pack_demo.py r1      (bump the key on every round: a served key is spent)
"""
import re, shutil, subprocess, sys
from pathlib import Path

KEY = sys.argv[1] if len(sys.argv) > 1 else "r1"
ROOT = Path(__file__).resolve().parents[1]
SRC, OUT = ROOT / "link", ROOT / "deploy" / "site"

if OUT.exists():
    shutil.rmtree(OUT)
shutil.copytree(SRC, OUT)

idx = OUT / "index.html"
html = idx.read_text(encoding="utf-8")
html = re.sub(r'((?:src|href)="(?!download/|https?:|#)[^"?]+\.(?:css|js|svg|webp|png|woff2))"', rf'\1?v={KEY}"', html)
if 'window.__V = "";' not in html:
    sys.exit("window.__V marker missing")
html = html.replace('window.__V = "";', f'window.__V = "{KEY}";')
idx.write_text(html, encoding="utf-8")

css = OUT / "style.css"
text, n = re.subn(r'url\("(fonts/[^"?]+\.woff2)"\)', rf'url("\1?v={KEY}")', css.read_text(encoding="utf-8"))
if n != 2:
    sys.exit(f"expected 2 font urls in style.css, found {n}")
css.write_text(text, encoding="utf-8")

for f in OUT.rglob("*.md"):
    f.unlink()
print("stamped", KEY, "->", OUT)
r = subprocess.run([sys.executable, str(ROOT.parents[1] / "tools" / "view_only.py"), "lock", "--dir", str(OUT)])
sys.exit(r.returncode)
