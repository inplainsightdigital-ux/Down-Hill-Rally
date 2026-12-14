"""Capture the link's opening beat for the deck's summary slide."""
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SHOTS = ROOT / "deck/build/shots-r1"
URL = (ROOT / "link/index.html").as_uri()
GPU_FLAGS = ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist",
             "--allow-file-access-from-files"]


def ready(page, url):
    page.goto(url, wait_until="load")
    page.wait_for_function("window.__arcade", timeout=60000)
    page.evaluate("""Promise.race([
      Promise.allSettled([document.fonts.ready, ...[...document.images]
        .filter(img => img.getAttribute('src')).map(img => img.decode())]),
      new Promise(resolve => setTimeout(resolve, 8000))])""")
    page.evaluate("new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")


def shoot():
    SHOTS.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True, args=GPU_FLAGS)
        page = browser.new_page(viewport={"width": 1920, "height": 1080})
        ready(page, URL)
        page.wait_for_timeout(6500)
        page.screenshot(path=SHOTS / "intro.jpg", quality=95, type="jpeg")
        browser.close()
    print("intro shot", flush=True)


if __name__ == "__main__":
    shoot()
