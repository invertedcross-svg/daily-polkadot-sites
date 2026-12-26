# The place a flower leaves: six petals and a cup pressed into the table, lit from the upper left like
# the rest. Drawn small in the rows, and large where a table is empty. hole.py <public/clay>
import sys, numpy as np
from PIL import Image
N=1300; R=N*.40; out=sys.argv[1]
y,x=np.mgrid[0:N,0:N].astype(float); X=(x-N/2)/R; Y=-(y-N/2)/R
rng=np.random.default_rng(7)
def smooth(n,s):
    g=rng.normal(size=(n+3,n+3)); im=Image.fromarray(((g-g.min())/(g.max()-g.min())*255).astype('uint8')).resize((N,N),Image.BICUBIC); return (np.asarray(im)/255-.5)*s
X=X+smooth(7,.06); Y=Y+smooth(7,.06)
sm=lambda a,b,t:(lambda t:t*t*(3-2*t))(np.clip((t-a)/(b-a),0,1))
D=np.zeros((N,N))
for i in range(6):
    a=1.0+i*np.pi/3+.10*np.sin(i*5.1+1); u=X*np.cos(a)+Y*np.sin(a); w=-X*np.sin(a)+Y*np.cos(a)
    half=.36*(1-.45*sm(.55,1.0,u)); d=np.sqrt(((u-.55)/.47)**2+(w/half)**2)
    # a petal goes in with its edge upright and its middle a little shallower, with the vein standing up
    p=(1-sm(.80,1.06,d))*(.070+.016*np.sin(i*2.3))*(1-.22*np.exp(-(w/.045)**2)*sm(.15,.45,u)*(1-sm(.75,.95,u)))
    D=np.maximum(D,p)
r=np.sqrt(X*X+Y*Y)
D=np.maximum(D,.085*(1-sm(.18,.30,r))); D+=.075*np.exp(-((r-.19)/.055)**2)-.02*np.exp(-(r/.08)**2)   # the cup
D+=(smooth(40,.006)+smooth(120,.004))*sm(.01,.05,D)
Z=-D*R*1.55
gy,gx=np.gradient(Z); L=np.array([-.62,-.60,.50]); L/=np.linalg.norm(L)     # image axes: y down
nz=1/np.sqrt(1+gx*gx+gy*gy); lam=(-gx*L[0]-gy*L[1]+L[2])*nz; flat=L[2]
lit=np.ones((N,N)); S=np.array([L[0],L[1]])/np.hypot(L[0],L[1]); k=L[2]/np.hypot(L[0],L[1])
for t in np.arange(4,174,4):
    dx,dy=int(round(S[0]*t)),int(round(S[1]*t)); H=np.roll(np.roll(Z,-dy,0),-dx,1); lit=np.minimum(lit,1-np.clip((H-(Z+k*t))/10,0,1))
key=np.clip(lam,0,None)*(.25+.75*lit)
amb=1-np.clip(D*2.6,0,.42)
v=(.72*key/flat+.28*amb)
from PIL import ImageFilter
v=np.asarray(Image.fromarray((np.clip(v/2,0,1)*65535).astype('uint16').astype('int32'),'I').convert('F').filter(ImageFilter.GaussianBlur(1.2)) if False else Image.fromarray((np.clip(v/2,0,1)*255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.3))).astype(float)/255*2
dark=np.clip((1-v)*.98,0,.78); light=np.clip((v-1.02)*.75,0,.55)
edge=np.minimum.reduce([x,y,N-1-x,N-1-y]); f=np.clip(edge/43,0,1); dark*=f; light*=f
ink=np.array([38,28,92.]); lite=np.array([232,230,255.])
al=dark+light; rgb=(ink*dark[...,None]+lite*light[...,None])/np.maximum(al,1e-4)[...,None]
im=Image.fromarray(np.dstack([rgb,al*255]).clip(0,255).astype('uint8'),'RGBA')
im.save(f'{out}/hole.webp',quality=82,alpha_quality=90,method=6)
im.resize((180,180),Image.LANCZOS).save(f'{out}/dent.webp',quality=86,method=6)
