import sys
from PIL import Image
def pam(f):
    b=open(f,'rb').read(); i=b.index(b'ENDHDR\n')+7; h=b[:i].decode().split('\n'); W=int(h[1].split()[1]);H=int(h[2].split()[1]); return Image.frombytes('RGBA',(W,H),b[i:])
if __name__=='__main__':
    ims=[pam(f) for f in sys.argv[2:]]
    bg=Image.new('RGBA',(sum(i.width for i in ims),max(i.height for i in ims)),(150,150,214,255)); x=0
    for im in ims: bg.alpha_composite(im,(x,bg.height-im.height)); x+=im.width
    bg.convert('RGB').save(sys.argv[1])
