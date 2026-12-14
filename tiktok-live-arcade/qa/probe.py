import sys
from playwright.sync_api import sync_playwright
url, beat, w, h, js = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
with sync_playwright() as p:
    b = p.chromium.launch(); m = w < 760
    pg = b.new_context(viewport={"width": w, "height": h}, is_mobile=m, has_touch=m).new_page()
    pg.goto(url + "#b=" + beat); pg.wait_for_timeout(2500)
    print(pg.evaluate(js)); b.close()
