"""Shoot every beat of the link at a few viewports, log console errors and layout faults.
Usage: py -3 qa/shoot.py [url] [outdir] [viewports e.g. 1440x900,390x844]
"""
import sys, json, os, re
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8765/index.html"
out = sys.argv[2] if len(sys.argv) > 2 else "qa/shots"
vps = [tuple(map(int, v.split("x"))) for v in (sys.argv[3] if len(sys.argv) > 3 else "1440x900,390x844,844x390,360x640").split(",")]
os.makedirs(out, exist_ok=True)

CHECK = r"""
() => {
  const vw = innerWidth, vh = innerHeight, faults = [];
  const beat = document.querySelector('.beat.is-on');
  const vis = (el) => { const s = getComputedStyle(el); return s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > 0.05; };
  const chrome = ['#top','#next','#likes','#rail','#segs'].map(s => document.querySelector(s)).filter(e => e && vis(e)).map(e => [e.id, e.getBoundingClientRect()]);
  // text that leaves the viewport or overflows its box
  beat.querySelectorAll('h1,h2,h3,p,.btn,.chip,.k,b,small,span.tag,li,.step,.sto').forEach(el => {
    if (!vis(el) || el.closest('.scroll') && el.closest('.scroll').scrollHeight > el.closest('.scroll').clientHeight) return;
    const r = el.getBoundingClientRect();
    if (r.width === 0) return;
    if (r.right > vw + 1 || r.left < -1 || r.bottom > vh + 1) faults.push('offscreen ' + el.tagName + '.' + el.className + ' "' + el.textContent.trim().slice(0, 30) + '" ' + [r.left|0, r.top|0, r.right|0, r.bottom|0]);
    if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflow !== 'visible') faults.push('clip ' + el.className + ' "' + el.textContent.trim().slice(0, 30) + '"');
  });
  // heading / button under chrome
  beat.querySelectorAll('h1,h2,.btn,.card,.mode').forEach(el => {
    if (!vis(el)) return;
    const sc = el.closest('.scroll'); if (sc && sc.scrollHeight > sc.clientHeight + 2) return;
    if (el.closest('.cards') && innerWidth < 760) return;
    const r = el.getBoundingClientRect();
    chrome.forEach(([id, c]) => { if (r.left < c.right && r.right > c.left && r.top < c.bottom && r.bottom > c.top) faults.push('under #' + id + ': ' + el.className + ' "' + el.textContent.trim().slice(0, 24) + '"'); });
    // bottom-left legal chip zone (180x45) and top-right download zone (150x50)
    if (r.left < 190 && r.bottom > vh - 55) faults.push('legal-corner: ' + el.className + ' "' + el.textContent.trim().slice(0, 24) + '"');
  });
  const scrollbars = [...document.querySelectorAll('*')].filter(e => { const s = getComputedStyle(e); return (s.overflowY === 'auto' || s.overflowY === 'scroll') && e.scrollHeight > e.clientHeight && s.scrollbarWidth !== 'none'; }).length;
  if (scrollbars) faults.push('visible-scrollbar candidates: ' + scrollbars);
  if (document.documentElement.scrollWidth > vw + 1) faults.push('page wider than viewport');
  return faults;
}
"""

report = {}
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu"])
    for (w, h) in vps:
        mobile = w < 760 or h < 520
        ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=1, is_mobile=mobile, has_touch=mobile)
        page = ctx.new_page()
        errs = []
        page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errs.append("PAGEERROR " + str(e)))
        page.goto(url, wait_until="load")
        page.wait_for_timeout(3600)
        ids = page.evaluate("window.__arcade.beats")
        key = f"{w}x{h}"
        report[key] = {"errors": errs, "beats": {}}
        for i, bid in enumerate(ids):
            if i:
                page.evaluate(f"window.__arcade.go('{bid}')")
                page.wait_for_timeout(2400 if bid != "cbt-how" else 4200)
            page.screenshot(path=f"{out}/{key}-{i:02d}-{bid}.jpg", type="jpeg", quality=70)
            f = page.evaluate(CHECK)
            if f: report[key]["beats"][bid] = f
        ctx.close()
    b.close()
json.dump(report, open(f"{out}/report.json", "w", encoding="utf-8"), indent=1, ensure_ascii=False)
for k, v in report.items():
    print(k, "errors:", len(v["errors"]), v["errors"][:5])
    for bid, f in v["beats"].items():
        print("  ", bid, f[:6])
