# Builds link/media and link/fonts from src/. Run from the project root: py -3 src/build_media.py <cbt project> <old hub>
import sys, os, glob, shutil
from PIL import Image
from rembg import remove, new_session
CBT, HUB = sys.argv[1], sys.argv[2]
M = 'link/media'; F = 'link/fonts'; os.makedirs(M, exist_ok=True); os.makedirs(F, exist_ok=True)
def webp(im, out, w=None, q=82):
    if w and im.width > w: im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    im.save(os.path.join(M, out + '.webp'), 'WEBP', quality=q, method=6); return im
# Area 51: stills and stickers made by cut_a51.py / sticker.py
for f in glob.glob('src/a51/a51-*.webp'): shutil.copy(f, M)
for f in glob.glob('src/a51/s-*.webp'):
    im = Image.open(f); im.thumbnail((560, 560), Image.LANCZOS); im.save(os.path.join(M, os.path.basename(f)), 'WEBP', quality=86, method=6)
webp(Image.open('src/a51/intro-poster.png').convert('RGB'), 'a51-poster', 1600)
# Chat Built This: 3x phone stills, card art, gift cutouts, the cart cut out of a ride still
for n in ['run', 'run2', 'vote', 'vote2']: webp(Image.open(f'src/cbt/cbt-{n}.png').convert('RGB'), f'cbt-{n}', 900)
shutil.copy(os.path.join(HUB, 'links/tiktok-live-games/art/c_chat_built_this.webp'), os.path.join(M, 'cbt-card.webp'))
for g in ['rose', 'doughnut', 'galaxy', 'cow', 'gulls']:
    im = Image.open(os.path.join(CBT, f'assets/media/g_{g}-cut.png')).convert('RGBA'); im = im.crop(im.getbbox())
    im.thumbnail((420, 420), Image.LANCZOS); im.save(os.path.join(M, f'g-{g}.webp'), 'WEBP', quality=86, method=6)
s = new_session('isnet-general-use')
run = Image.open('src/cbt/cbt-run.png').convert('RGB').crop((150, 640, 1100, 1700))
cart = remove(run, session=s); cart = cart.crop(cart.getbbox()); cart.thumbnail((700, 700), Image.LANCZOS)
cart.save(os.path.join(M, 's-cart.webp'), 'WEBP', quality=86, method=6)
im = Image.open(os.path.join(CBT, 'assets/media/cam_laugh.png')).convert('RGB'); webp(im, 'cam-laugh', 360)
for f in ['tiktok-note.svg', 'arlab-logo-white.png']: shutil.copy(os.path.join(CBT, 'assets/media', f), M)
# the feed wall behind the intro: small portrait tiles
os.makedirs(os.path.join(M, 'wall'), exist_ok=True)
wall = [('src/cbt/cbt-run.png', 'w1'), ('src/cbt/cbt-vote.png', 'w2'), ('src/cbt/cbt-run2.png', 'w3'), ('src/cbt/cbt-vote2.png', 'w4')]
for i in range(1, 5): wall.append((f'src/a51/a51-comic{i}.webp', f'w{4 + i}'))
for i in range(1, 7): wall.append((f'src/a51/a51-panel{i}.webp', f'w{8 + i}'))
wall += [('src/a51/a51-play-1.webp', 'w15'), ('src/a51/a51-play-2.webp', 'w16'), ('src/a51/intro-poster.png', 'w17'), (os.path.join(HUB, 'links/tiktok-live-games/art/c_chat_built_this.webp'), 'w18')]
for src, name in wall:
    im = Image.open(src).convert('RGB'); W, H = im.size
    if W > H * 0.75:  # landscape: centre-crop to 3:4
        nw = int(H * 0.75); im = im.crop(((W - nw) // 2, 0, (W - nw) // 2 + nw, H))
    im.thumbnail((360, 640), Image.LANCZOS); im.save(os.path.join(M, 'wall', name + '.webp'), 'WEBP', quality=72, method=6)
for f in ['TikTokSans-VF.woff2', 'Bungee-Regular.woff2']: shutil.copy(os.path.join(CBT, 'assets/fonts', f), F)
shutil.copy(os.path.join(CBT, 'assets/fonts', 'TikTokSans-OFL.txt'), F)
print('media ok')
