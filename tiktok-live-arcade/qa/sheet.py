import sys, glob, os
from PIL import Image, ImageDraw
files = sorted(glob.glob(sys.argv[1])); out = sys.argv[2]; cell = int(sys.argv[3]) if len(sys.argv)>3 else 200
cols = int(sys.argv[4]) if len(sys.argv)>4 else 8; rows = (len(files)+cols-1)//cols
S = Image.new('RGB', (cols*cell, rows*(cell+16)), (40,20,60)); d = ImageDraw.Draw(S)
for i,f in enumerate(files):
    im = Image.open(f).convert('RGBA'); im.thumbnail((cell-8, cell-8))
    x = (i%cols)*cell; y = (i//cols)*(cell+16)
    S.paste(im, (x+(cell-im.width)//2, y+(cell-im.height)//2), im)
    d.text((x+4, y+cell), os.path.basename(f)[:28], fill=(255,255,0))
S.save(out, quality=80)
