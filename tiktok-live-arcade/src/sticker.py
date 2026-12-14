import sys, glob, os
from PIL import Image
from rembg import remove, new_session
D = sys.argv[1]; s = new_session('isnet-general-use')
for f in sorted(glob.glob(os.path.join(D, '_*.png'))):
    im = Image.open(f).convert('RGB'); im = im.resize((im.width*2, im.height*2), Image.LANCZOS) if im.width < 300 else im
    out = remove(im, session=s, alpha_matting=False)
    bb = out.getbbox(); out = out.crop(bb) if bb else out
    name = os.path.basename(f)[1:-4]
    out.save(os.path.join(D, 's-'+name+'.webp'), 'WEBP', quality=85, method=6)
    print(name, out.size)
