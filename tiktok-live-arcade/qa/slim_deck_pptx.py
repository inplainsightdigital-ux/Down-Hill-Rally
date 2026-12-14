"""Slim a built PowerPoint under the demo host's 250 MB pptx limit (round 8, 26 Nov 2026).

Opaque PNG stills (photographs) become JPEG at quality 92 inside the file: the media is renamed, every
.rels target follows it, and [Content_Types].xml already maps jpg. PNGs with real transparency, every GIF
loop and everything else are copied byte for byte. The original is kept beside it as *.full.pptx.
py -3 -I qa/slim_pptx.py "deck/DECK (EDITABLE).pptx" [...more]
"""
import io, re, sys, shutil, zipfile
from pathlib import Path
from PIL import Image

sys.stdout.reconfigure(encoding='utf-8')
LIMIT = 240_000_000


def opaque(im):
    if im.mode in ('RGBA', 'LA') or (im.mode == 'P' and 'transparency' in im.info):
        a = im.convert('RGBA').getchannel('A')
        return a.getextrema()[0] >= 250
    return True


def slim(path):
    path = Path(path)
    full = path.with_suffix('.full.pptx')
    shutil.copy2(path, full)
    src = zipfile.ZipFile(full)
    renames = {}
    media = {}
    for i in src.infolist():
        n = i.filename
        if n.startswith('ppt/media/') and n.lower().endswith('.png'):
            data = src.read(n)
            im = Image.open(io.BytesIO(data))
            if opaque(im):
                buf = io.BytesIO()
                im.convert('RGB').save(buf, 'JPEG', quality=92, subsampling=0, optimize=True)
                if buf.tell() < len(data) * 0.8:
                    new = n[:-4] + '.jpg'
                    renames[n.rsplit('/', 1)[1]] = new.rsplit('/', 1)[1]
                    media[new] = buf.getvalue()
    tmp = path.with_suffix('.tmp.pptx')
    with zipfile.ZipFile(tmp, 'w', zipfile.ZIP_DEFLATED) as out:
        for i in src.infolist():
            n = i.filename
            base = n.rsplit('/', 1)[-1]
            if n.startswith('ppt/media/') and base in renames:
                new = n.rsplit('/', 1)[0] + '/' + renames[base]
                out.writestr(new, media[new], compress_type=zipfile.ZIP_STORED)
                continue
            data = src.read(n)
            if n.endswith('.rels') and renames:
                t = data.decode('utf-8')
                t = re.sub(r'media/(image\d+)\.png"', lambda m: f'media/{renames.get(m.group(1) + ".png", m.group(1) + ".png")}"', t)
                data = t.encode('utf-8')
            if n == '[Content_Types].xml':
                t = data.decode('utf-8')
                if 'Extension="jpg"' not in t:
                    t = t.replace('<Default ', '<Default Extension="jpg" ContentType="image/jpeg"/><Default ', 1)
                data = t.encode('utf-8')
            ct = zipfile.ZIP_STORED if n.startswith('ppt/media/') else zipfile.ZIP_DEFLATED
            zi = zipfile.ZipInfo(n, date_time=i.date_time)
            zi.compress_type = ct
            out.writestr(zi, data)
    src.close()
    size = tmp.stat().st_size
    tmp.replace(path)
    print(f'{path}: {full.stat().st_size / 1e6:.1f} MB to {size / 1e6:.1f} MB, {len(renames)} stills to JPEG')
    if size > LIMIT:
        sys.exit(f'still over {LIMIT / 1e6:.0f} MB')


for p in sys.argv[1:]:
    slim(p)
