"""Shoot, compose, verify and package the LIVE Arcade supporting deck."""
import argparse
from contextlib import contextmanager
import ctypes
import json
import os
import re
import subprocess
import sys
from pathlib import Path
from zipfile import ZipFile
import xml.etree.ElementTree as ET

import fitz

from shoot_deck import ROOT, SHOTS, shoot
from prepare_deck import prepare

TOOLS=ROOT.parents[1]/'tools'
DECK=ROOT/'deck'
EDITABLE=DECK/'DECK (EDITABLE).pptx'


def display_face():
    return json.loads((ROOT / 'brand.json').read_text(encoding='utf-8'))['faces']['display']


@contextmanager
def powerpoint_display_font():
    # Office can substitute a local fallback during COM export even with a regular cut embedded.
    fonts = sorted((DECK / "assets/fonts").glob("*.ttf"))
    gdi, user = ctypes.windll.gdi32, ctypes.windll.user32
    registered = []
    try:
        for path in fonts:
            if not gdi.AddFontResourceW(str(path)):
                raise SystemExit(f"Could not register {path}")
            registered.append(path)
        user.SendMessageTimeoutW(0xffff, 0x001d, 0, 0, 2, 100, None)
        yield
    finally:
        for path in registered:
            gdi.RemoveFontResourceW(str(path))
        user.SendNotifyMessageW(0xffff, 0x001d, 0, 0)


def verify_pdf():
    from fontTools.ttLib import TTFont

    face = display_face()
    family = face['family']
    with TTFont(DECK / face['file']) as font:
        postscript_name = font['name'].getDebugName(6)
    spec = json.loads((DECK / 'deck.spec.json').read_text(encoding='utf-8'))
    with fitz.open(DECK/'DECK.pdf') as pdf:
        assert len(pdf) == 15
        for page, slide in zip(pdf, spec['slides'], strict=True):
            visible = page.get_text()
            assert chr(0x2014) not in visible and f' {chr(0x2013)} ' not in visible, page.number
            assert not re.search(r'^\s*(?:REC|(?:[1-9]|1[0-5])(?:[ \t]*/[ \t]*15)?)\s*$', visible, re.M), page.number
            fonts = {font[3].replace(' ', '') for font in page.get_fonts()}
            assert any('TikTokSans' in font for font in fonts), (page.number, fonts)
            if any(element.get('f') == 'd' for element in slide['data']['els']):
                assert any(font.split('+')[-1] in (postscript_name, family.replace(' ', '')) for font in fonts), (page.number, fonts)
    print(f'15 PDF pages verified with {family}, no prohibited dashes, numbers or REC stamps', flush=True)


def run(name,*cmd,cwd=ROOT):
    print(f'[{name}]',flush=True)
    env={**os.environ,'PYTHONIOENCODING':'utf-8','ARLAB_PYTHON':sys.executable}
    try:
        subprocess.run([str(x) for x in cmd],cwd=cwd,env=env,check=True)
    except subprocess.CalledProcessError as error:
        raise SystemExit(f'{name} failed ({error.returncode})') from error


def python(name,file,*args):
    run(name,sys.executable,'-X','utf8',file,*args)


def verify_package():
    pack = json.loads((DECK / 'build/google-motion/pack.json').read_text(encoding='utf-8'))
    manifest = json.loads((DECK / 'build/build-manifest.json').read_text(encoding='utf-8'))
    assert pack['hash'] == manifest['hash']
    assert pack['parts'] and all(0 < part['bytes'] < 88_000_000 for part in pack['parts'])
    for filename in ('deck.html', 'DECK (EDITABLE).pptx', 'DECK (GOOGLE SLIDES).zip', 'DECK.pdf'):
        assert (DECK / filename).stat().st_size > 0, filename


def verify_display(path, require_embed=False):
    a = '{http://schemas.openxmlformats.org/drawingml/2006/main}'
    p = '{http://schemas.openxmlformats.org/presentationml/2006/main}'
    family = display_face()['family']
    count = 0
    with ZipFile(path) as pptx:
        for name in pptx.namelist():
            if not re.fullmatch(r'ppt/slides/slide[0-9]+[.]xml', name):
                continue
            root = ET.fromstring(pptx.read(name))
            for run in root.iter(a+'r'):
                properties = run.find(a+'rPr')
                font = properties.find(a+'latin') if properties is not None else None
                if font is None or font.get('typeface') != family:
                    continue
                count += 1
                value = run.findtext(a+'t', '')
                assert properties.get('b') in (None, '0', 'false'), (path, name, value)
        if require_embed:
            presentation = ET.fromstring(pptx.read('ppt/presentation.xml'))
            cuts = [entry for entry in presentation.iter(p+'embeddedFont')
                    if entry.find(p+'font').get('typeface') == family]
            assert len(cuts) == 1 and cuts[0].find(p+'regular') is not None
            assert cuts[0].find(p+'bold') is None
    assert count, path
    print(f'{path.name}: {count} {family} display runs at regular weight', flush=True)


def render():
    from PIL import Image

    out = DECK / "build/pptx-render"
    python("Render real PowerPoint", TOOLS / "render_pptx.py", EDITABLE, "--out", out)
    native = sorted(out.glob("slide-*.png"), key=lambda path: int(path.stem.split("-")[-1]))
    assert len(native) == 15
    contact = Image.new("RGB", (1600, 567), "#c7c4be")
    for index, path in enumerate(native):
        row, col = divmod(index, 5)
        with Image.open(path) as slide:
            image = slide.convert("RGB")
            image.thumbnail((304, 171), Image.Resampling.LANCZOS)
            contact.paste(image, (8 + 320 * col, 10 + 186 * row))
    contact.save(ROOT / "qa/02-deck.jpg", quality=94)
    print("15 native PowerPoint slides rendered", flush=True)


def verify_html_motion():
    from playwright.sync_api import sync_playwright
    from shoot_deck import GPU_FLAGS

    spec = json.loads((DECK / 'deck.spec.json').read_text(encoding='utf-8'))
    url = (DECK / 'deck.html').as_uri()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True, args=GPU_FLAGS)
        page = browser.new_page(viewport={'width': 1600, 'height': 900})
        count = 0
        for index, slide in enumerate(spec['slides'], start=1):
            films = [el['img'][:-4] + '.mp4' for el in slide['data']['els']
                     if el.get('img', '').endswith('.gif')]
            if not films:
                continue
            page.goto(f'{url}?s={index}', wait_until='domcontentloaded')
            players = page.locator('video:visible')
            assert players.evaluate_all("videos => videos.map(v => v.getAttribute('src'))") == films
            page.wait_for_function("""films => films.every(src => {
                const video = [...document.querySelectorAll('video')].find(v => v.getAttribute('src') === src);
                return video?.readyState >= 2 && !video.paused && video.currentTime > .15;
            })""", arg=films, timeout=10000)
            count += len(films)
        browser.close()
    assert count == 1
    print(f'{count} HTML films play in Chromium', flush=True)


def build_deck():
    spec, html = DECK / 'deck.spec.json', DECK / 'deck.html'
    builder = DECK / 'make_pptx_editable.py'
    run('Compile and validate specification', 'node', TOOLS / 'deckspec-compile.mjs', '--deck', DECK)
    python('G10 Chromium render', TOOLS / 'render_check.py', html, 15, DECK / 'build/slides')
    python('Native editable PowerPoint', builder, spec, '--out', EDITABLE)
    python('Embed fonts', DECK / 'embed_fonts.py', EDITABLE)
    if EDITABLE.stat().st_size >= 240_000_000:
        python('Slim editable PowerPoint', ROOT / 'qa/slim_deck_pptx.py', EDITABLE)
    assert EDITABLE.stat().st_size < 240_000_000
    python('G11 PowerPoint structure', TOOLS / 'verify_pptx.py', EDITABLE, '--spec', spec, '--html', html)
    python('G12 PowerPoint layout', TOOLS / 'verify_layout.py', EDITABLE, '--builder', builder)
    python('G13 PowerPoint assets', TOOLS / 'verify_assets.py', EDITABLE, '--spec', spec, '--html', html,
           '--builder', builder)
    google = DECK / 'DECK (GOOGLE SLIDES).pptx'
    python('Google Slides still companion', builder, spec, '--out', google, '--google-safe')
    python('Google Slides line spacing', TOOLS / 'gslides_text.py', google, '--rewrite')
    python('Google Slides still layout', TOOLS / 'verify_layout.py', google, '--builder', builder, '--google')
    python('Google Slides package', TOOLS / 'gslides_pack.py', '--deck', DECK)
    python('PowerPoint PDF', TOOLS / 'export_pptx_pdf.py', EDITABLE, DECK / 'DECK.pdf')



def verify_link():
    import hashlib
    from urllib.parse import unquote, urlsplit
    from playwright.sync_api import sync_playwright
    from shoot_deck import GPU_FLAGS, ready, URL

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True, args=GPU_FLAGS)
        page = browser.new_page(viewport={"width": 1920, "height": 1080},
                                accept_downloads=True)
        ready(page, URL)
        page.locator("#dlbar .dlbtn").click()
        links = page.locator("#dlbar a:visible")
        assert links.count() == 3
        assert links.locator("b").all_text_contents() == ["Google Slides Recommended", "PowerPoint", "PDF"]
        for link in links.all():
            href = link.evaluate("node => node.href")
            local = Path(unquote(urlsplit(href).path).lstrip("/"))
            assert local.is_file(), href
            assert link.get_attribute("data-bytes") == str(local.stat().st_size)
            with local.open("rb") as stream:
                assert link.get_attribute("data-sha256") == hashlib.file_digest(stream, "sha256").hexdigest()
            with page.expect_download() as downloaded:
                link.click()
            assert downloaded.value.failure() is None
            assert downloaded.value.suggested_filename == local.name
        browser.close()
    print("Three download anchors and files verified from file://", flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("tag", choices=["r1", "r2"])
    args = parser.parse_args()
    prepare()
    python("Compose specification", DECK / "make_spec.py")
    run("Stage deck Download button", "node", ROOT / "qa/deck_menu.mjs", args.tag, "--bootstrap")
    with powerpoint_display_font():
        build_deck()
        verify_display(EDITABLE, require_embed=True)
        google = DECK / "build/google-motion/parts"
        for part in sorted(google.glob("*.pptx")):
            verify_display(part)
            python("Google import part layout", TOOLS / "verify_layout.py", part,
                   "--builder", DECK / "make_pptx_editable.py", "--google")
        python("Google Slides motion", TOOLS / "verify_google_motion.py",
               DECK / "DECK (GOOGLE SLIDES).zip", DECK / "deck.spec.json")
        verify_pdf()
        verify_package()
        render()
    run("Copy deliveries and stamp Download buttons", "node", ROOT / "qa/deck_menu.mjs", args.tag)
    verify_html_motion()
    verify_link()


if __name__ == "__main__":
    main()
