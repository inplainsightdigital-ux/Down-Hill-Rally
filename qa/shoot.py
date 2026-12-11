"""QA for CHAT BUILT THIS: loads dist/ from file:// and from http, checks console errors, the boot curtain, the em dash,
the free bottom-left corner, and saves one contact sheet. Usage: py -3 qa/shoot.py [--http http://localhost:5173/] [--headed]"""
import sys, pathlib, json
from playwright.sync_api import sync_playwright
from PIL import Image

root = pathlib.Path(__file__).resolve().parent.parent
out = root / 'qa' / 'out'; out.mkdir(parents=True, exist_ok=True)
http = sys.argv[sys.argv.index('--http') + 1] if '--http' in sys.argv else None
base = http or (root / 'dist' / 'index.html').as_uri()
shots, problems = [], []
views = [('desktop', 1440, 900), ('phone', 390, 844)]
plan = [('picker', ''), ('streamer', 'mode=streamer'), ('chat', 'mode=chat'), ('run', 'mode=demo&fast=1'), ('results', 'mode=demo')]
with sync_playwright() as p:
    browser = p.chromium.launch(headless='--headed' not in sys.argv, args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] if False else ['--use-angle=d3d11', '--ignore-gpu-blocklist'])
    for vname, w, h in views:
        for name, query in plan:
            page = browser.new_page(viewport={'width': w, 'height': h}, device_scale_factor=1, is_mobile=vname == 'phone', has_touch=vname == 'phone')
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
            page.goto(base + ('?' + query if query else ''))
            page.wait_for_function('window.__game && document.getElementById("boot") === null', timeout=60000)
            page.evaluate('window.__game.ready()')
            if name == 'run': page.evaluate("window.__game.jump('run')"); page.wait_for_timeout(2500)
            elif name == 'results': page.evaluate("window.__game.jump('results')"); page.wait_for_timeout(1200)
            else: page.wait_for_timeout(1500)
            text = page.evaluate('document.body.innerText')
            if '\u2014' in text or ' \u2013 ' in text: problems.append(f'{vname}/{name}: dash in visible text')
            corner = page.evaluate('''() => [...document.querySelectorAll('body *')].filter(e => {const r = e.getBoundingClientRect(), s = getComputedStyle(e);
              return r.width && r.height && s.visibility !== 'hidden' && s.display !== 'none' && r.left < 180 && r.bottom > innerHeight - 45 && e.children.length === 0 && (e.innerText || '').trim();}).map(e => e.className || e.tagName)''')
            if corner: problems.append(f'{vname}/{name}: text in the bottom-left 180x45 corner: {corner[:4]}')
            for e in errors: problems.append(f'{vname}/{name}: console: {e[:160]}')
            path = out / f'{vname}-{name}.png'; page.screenshot(path=str(path)); shots.append(path)
            page.close()
    browser.close()
# contact sheet: desktop row scaled to 640 wide, phone row to 180 wide
tiles = [Image.open(s) for s in shots]
d = [t.resize((480, 300)) for t in tiles[:5]]; m = [t.resize((180, 390)) for t in tiles[5:]]
sheet = Image.new('RGB', (480 * 5, 300 + 390), (20, 20, 24))
for i, t in enumerate(d): sheet.paste(t, (i * 480, 0))
for i, t in enumerate(m): sheet.paste(t, (i * 480 + 150, 300))
sheet.save(out / ('sheet-http.jpg' if http else 'sheet-file.jpg'), quality=82)
print(json.dumps({'base': base, 'problems': problems}, indent=1))
