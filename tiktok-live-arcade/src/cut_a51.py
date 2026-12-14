# Cuts the Area 51 Jailbreak art out of the GDD's 4K pages (thumb coords x4.8) and the comic pages.
import sys, glob, os
from PIL import Image
RAW = sys.argv[1]; DL = sys.argv[2]; OUT = sys.argv[3]
os.makedirs(OUT, exist_ok=True)
K = 4.8
def page(n): return Image.open(glob.glob(os.path.join(RAW, f'p{n:02d}_*'))[0]).convert('RGB')
def crop(n, box): x0,y0,x1,y1 = box; return page(n).crop((int(x0*K),int(y0*K),int(x1*K),int(y1*K)))
def save(im, name, w=None, q=82):
    if w and im.width > w: im = im.resize((w, round(im.height*w/im.width)), Image.LANCZOS)
    im.save(os.path.join(OUT, name+'.webp'), 'WEBP', quality=q, method=6)
save(crop(1,(0,0,800,405)), 'a51-cover', 2400)
panels = [(85,68,288,238),(295,68,505,238),(512,68,715,238),(85,245,288,413),(295,245,505,413),(512,245,715,413)]
for i,b in enumerate(panels): save(crop(3,b), f'a51-panel{i+1}', 1000)
save(crop(9,(160,110,640,377)), 'a51-escapees', 2000)
esc = [(190,115,262,209),(265,115,337,209),(343,115,427,209),(430,115,507,209),(513,115,612,209),
       (173,212,247,372),(247,212,322,372),(325,212,397,372),(397,212,452,372),(445,212,547,372),(540,212,642,372)]
names = ['tourist','intern','saucer','squirrel','chupacabra','agent','bigfoot','cow','inflatable','truck','mothman']
for b,nm in zip(esc,names): crop(9,b).save(os.path.join(OUT,'_esc-'+nm+'.png'))
tw = {12:'laser',13:'gun',14:'mortar'}
cols = {12:[(205,115,325,331),(345,115,470,331),(478,115,625,331)],
        13:[(195,110,330,306),(335,110,470,306),(472,110,620,306)],
        14:[(182,100,325,316),(328,100,472,316),(475,100,618,316)]}
for n,nm in tw.items():
    for i,b in enumerate(cols[n]): crop(n,b).save(os.path.join(OUT,f'_tw-{nm}{i+1}.png'))
for i,b in enumerate([(185,115,335,319),(335,115,480,319),(480,115,620,319)]): crop(15,b).save(os.path.join(OUT,f'_shop{i+1}.png'))
save(crop(16,(320,105,747,345)), 'a51-play-1', 2000)
save(crop(17,(53,132,390,327)), 'a51-play-2', 1600)
save(crop(17,(410,132,747,327)), 'a51-play-3', 1600)
for i in range(1,5):
    im = Image.open(os.path.join(DL, f'Page0{i}.png')).convert('RGB'); save(im, f'a51-comic{i}', 1200, 80)
print('ok')
