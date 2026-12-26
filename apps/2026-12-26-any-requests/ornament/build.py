# Writes src/ui/ornament.ts and icon.png from the brush strokes in orn.py and scroll.py.
# Run in this folder: python3 build.py   (the icon needs resvg_py and the font files named in FONTS)
import glob, math, os, sys
from scroll import scrollwork, stroke, swell, C, SH, flower
def smooth(pts):
    # fewer points, joined by curves through their midpoints
    m=lambda a,b:((a[0]+b[0])/2,(a[1]+b[1])/2)
    f=lambda p:f'{p[0]:.1f} {p[1]:.1f}'
    s='M'+f(m(pts[-1],pts[0]))
    for i,p in enumerate(pts): s+=f'Q{f(p)} {f(m(p,pts[(i+1)%len(pts)]))}'
    return s.replace('.0 ',' ').replace(' 0.',' .').replace('-0.','-.')+'Z'
def points(sp,w,prof,step):
    d=stroke(sp,w,prof)[1:-1].split('L'); p=[tuple(map(float,x.split())) for x in d]
    n=len(p)//2; L,R=p[:n],p[n:]
    pick=lambda a:[q for i,q in enumerate(a) if i%step==0 or i==len(a)-1]
    return pick(L)+pick(R)
shade='';out=[]
for it in scrollwork():
    if it[0]=='ball':
        _,(x,y),r,c=it
        circ=lambda r:f'M{x-r:.1f} {y:.1f}a{r:.1f} {r:.1f} 0 1 0 {2*r:.1f} 0a{r:.1f} {r:.1f} 0 1 0 {-2*r:.1f} 0Z'
        shade+=circ(r+.8); out.append((C[c][0],circ(r))); continue
    sp,w,pr,c=it; n=len(sp); step=4 if n<50 else 3
    shade+=smooth(points(sp,w+1.4,pr,step)); out.append((C[c][0],smooth(points(sp,w,pr,step))))
    sub=sp[int(n*.08):int(n*.66)]; hc={'c':'#e9b98a'}.get(c,C[c][1])
    out.append((hc,smooth(points([(x-w*.12,y-w*.17) for x,y in sub],w*.24,swell,step))))
half=''.join(f'<path fill="{c}" d="{d}"/>' for c,d in out)
fl=flower(0,0,14)
ts='// Written by ornament/build.py: painted scrollwork as brush strokes. Do not edit by hand.\n\n'
ts+='/** One half of the scroll, 0,0 at the flower, running right to about 132 by -48 to 50. */\n'
ts+=f'export const SCROLL = \'{half}\';\n/** The same half as one flat shape, for its shade. */\nexport const SCROLL_SHADE = "{shade}";\n/** The flower, 0,0 at its middle, 14 to its edge. */\nexport const FLOWER = \'{fl}\';\n'
os.makedirs('../src/ui',exist_ok=True); open('../src/ui/ornament.ts','w').write(ts); print(len(ts))
def both(cx,cy,s):
    return ''.join(f'<g transform="translate({cx+k*9*s} {cy}) scale({k*s} {s})"><path transform="translate({1.8*k} 2.4)" fill="{SH}" d="{shade}"/>{half}</g>' for k in (1,-1))+f'<g transform="translate({cx} {cy+3*s}) scale({s})">{fl}</g>'
if len(sys.argv)>1:
    import resvg_py
    fonts=glob.glob(sys.argv[1]+'/*.ttf')
    q=''
    for dx,dy,c,w in [(13,18,SH,24),(8,12,'#d63a22',21),(0,0,'#fbeecb',14)]: q+=f'<text x="{128+dx}" y="{212+dy}" font-family="TexS-900-72" font-size="250" text-anchor="middle" fill="{c}" stroke="{c}" stroke-width="{w}" stroke-linejoin="round">?</text>'
    q+='<text x="128" y="212" font-family="TexS-900-72" font-size="250" text-anchor="middle" fill="#f0a91e">?</text>'
    icon=f'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#2c3f14"/>{q}</svg>'
    open('../icon.png','wb').write(bytes(resvg_py.svg_to_bytes(svg_string=icon,font_files=fonts,skip_system_fonts=True)))
    t=f'<svg xmlns="http://www.w3.org/2000/svg" width="700" height="300"><rect width="700" height="300" fill="#2c3f14"/>{both(350,150,2)}</svg>'
    open(sys.argv[1]+'/../t3.png','wb').write(bytes(resvg_py.svg_to_bytes(svg_string=t)))
