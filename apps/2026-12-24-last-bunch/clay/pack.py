# Turns the renders into WebP pieces and the table of their sizes.
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from sheet import pam
out=sys.argv[1]; table={}
log={}
order=[]
for l in open('all.log'):
    p=l.split()
    if 'baseline' in l: log.setdefault((p[0],p[1],p[2],p[4],p[6],p[8],p[10]),0)
def find(g,w,hh):
    r=[k for k in log if k[0]==g and int(k[1])==w and int(k[2])==hh]; return r[0]
def soften(im,r=34):
    # the shadow fades out before the picture ends, so no piece shows its box
    a=np.asarray(im).astype(float).copy(); h,w=a.shape[:2]
    x=np.minimum(np.arange(w),np.arange(w)[::-1]); y=np.minimum(np.arange(h),np.arange(h)[::-1])
    ramp=lambda d:(lambda t:t*t*(3-2*t))(np.clip(d/r,0,1))
    k=ramp(x)[None,:]*ramp(y)[:,None]; al=a[...,3]; al=np.where(al>250,al,np.clip(al*k-3,0,255)*255/252); a[...,3]=al
    return Image.fromarray(a.clip(0,255).astype('uint8'),'RGBA')
def clean(im):
    # the bouquet stands high, and the far end of its shadow holds faint scratches: they go
    a=np.asarray(im).astype(float).copy(); al=a[...,3]; soft=np.asarray(Image.fromarray(al.astype('uint8')).filter(ImageFilter.GaussianBlur(7))).astype(float)
    a[...,3]=np.where(al>250,al,np.clip((np.where(al>120,al,soft)-26)*1.2,0,255)); return Image.fromarray(a.clip(0,255).astype('uint8'),'RGBA')
def save(im,key,q=82): soften(im).save(f'{out}/{key}.webp',quality=q,alpha_quality=100,method=5)
total=0
for f in sorted(os.listdir('out')):
    key=f[:-4]; im=pam('out/'+f); g={'dollar':'$','dot':'.','ask':'?'}.get(key.split('-')[-1],key.split('-')[-1][0])
    if key=='g-dot': continue
    if key[0]=='f': soften(im,14).resize((180,int(180*im.height/im.width)),Image.LANCZOS).save(f'{out}/{key}.webp',quality=84,method=6); continue
    if key=='b': soften(clean(im)).save(f'{out}/bunch.webp',quality=82,method=6); continue
    k=find(g,im.width,im.height); ppu=420 if key=='m' else 260 if key[0]=='g' or key=='c-dollar' else 380
    # the pieces are drawn at most about 260 px a unit, twice that on a sharp phone
    save(im,key); table[key]={"w":im.width,"h":im.height,"base":float(k[3]),"left":float(k[4]),"adv":float(k[5]),"tall":float(k[6]),"ppu":ppu}
json.dump(table,open(sys.argv[2],'w'),separators=(',',':'))
