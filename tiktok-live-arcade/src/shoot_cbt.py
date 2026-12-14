# Sharp 3x phone stills of CHAT BUILT THIS from its own dist build, for the arcade's cards.
import sys, pathlib
from playwright.sync_api import sync_playwright
dist = pathlib.Path(sys.argv[1]); out = pathlib.Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
base = (dist / 'index.html').as_uri()
plan = [('vote', 'mode=chat', None, 3500), ('vote2', 'mode=streamer', None, 9000), ('run', 'mode=demo&fast=1', 'run', 3200), ('run2', 'mode=demo&fast=1', 'run', 6500), ('results', 'mode=demo', 'results', 1600)]
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--ignore-gpu-blocklist'])
    for name, q, jump, wait in plan:
        pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=3, is_mobile=True, has_touch=True)
        pg.goto(base + '?' + q)
        pg.wait_for_function('window.__game && document.getElementById("boot") === null', timeout=90000)
        pg.evaluate('window.__game.ready()')
        if jump: pg.evaluate(f"window.__game.jump('{jump}')")
        pg.wait_for_timeout(wait)
        pg.screenshot(path=str(out / f'cbt-{name}.png')); pg.close(); print(name)
    b.close()
