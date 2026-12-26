# Painted scrollwork: every shape is a brush stroke with a spine and a width.
import math
def bez(p,n=28):
    out=[]
    for i in range(n+1):
        t=i/n
        q=[tuple(a) for a in p]
        while len(q)>1: q=[((1-t)*a[0]+t*b[0],(1-t)*a[1]+t*b[1]) for a,b in zip(q,q[1:])]
        out.append(q[0])
    return out
def spiral(cx,cy,r0,r1,a0,a1,n=46):
    out=[]
    for i in range(n+1):
        t=i/n; r=r0*(r1/r0)**t; a=math.radians(a0+(a1-a0)*t)
        out.append((cx+r*math.cos(a),cy+r*math.sin(a)))
    return out
def stroke(sp,w,prof):
    L=[];R=[];n=len(sp)
    for i,(x,y) in enumerate(sp):
        a=sp[max(0,i-1)];b=sp[min(n-1,i+1)]
        dx,dy=b[0]-a[0],b[1]-a[1];d=math.hypot(dx,dy) or 1
        h=w*prof(i/(n-1))/2
        L.append((x-dy/d*h,y+dx/d*h));R.append((x+dy/d*h,y-dx/d*h))
    pts=L+R[::-1]
    return 'M'+'L'.join(f'{x:.1f} {y:.1f}' for x,y in pts)+'Z'
comma=lambda t: (math.sin(math.pi*min(1,t*1.0)**0.55))**0.9 if 0<t<1 else 0   # fat head, thin tail
drop=lambda t: math.sqrt(max(0,1-((t-0.22)/0.22)**2)) if t<0.22 else (1-(t-0.22)/0.78)**0.85
swell=lambda t: 0.25+0.75*math.sin(math.pi*t)
vine=lambda t: (1-t)**0.6*0.85+0.15
def rot(p,a,o=(0,0),s=1):
    c,n=math.cos(a),math.sin(a);return [(o[0]+s*(x*c-y*n),o[1]+s*(x*n+y*c)) for x,y in p]
