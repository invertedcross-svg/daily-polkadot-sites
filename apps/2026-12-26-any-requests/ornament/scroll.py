from orn import *
C={'y':('#f0a91e','#ffe08a'),'r':('#d63a22','#ff9a7a'),'b':('#4fa9c4','#c4ecf5'),'c':('#fbeecb','#ffffff')}
SH='#16210a'
def curlleaf(at,ang,L,W,curl):
    # a brush stroke that starts fat and curls over at the tip
    a=math.radians(ang)
    p=bez([(0,0),(L*.45,-L*.04*curl),(L*.98,-L*.12*curl),(L*1.02,-L*.62*curl),(L*.70,-L*.60*curl)],34)
    return rot(p,a,at)
teardrop=lambda t: math.sqrt(max(0,1-((t-0.30)/0.30)**2)) if t<0.30 else max(0,(1-(t-0.30)/0.70))**0.7
tap=lambda t: min(1,(t/0.06)**.5 if t<.06 else 1)*((1-t)**0.75*0.8+0.2)
def vineitems(main,sp,w,leaves,ball=2.9):
    items=[]
    for idx,ang,L,W,c,col in leaves: items.append((curlleaf(main[idx],ang,L,W,c),W,teardrop,col))
    items.append((main+sp[1:],w,tap,'y')); x,y=sp[-1]
    items.append(('ball',(x,y),ball,'y'))
    return items
def scrollwork():
    main=bez([(0,2),(30,-26),(72,-34),(104,-10)]); sp=spiral(101,19,29,6,-84,400)
    lv=[(3,-70,27,10,-1,'r'),(8,-52,31,11,-1,'c'),(14,-38,32,11,-1,'r'),(20,-22,30,10.5,-1,'c'),(26,4,27,10,-1,'r'),
        (5,40,22,8.5,1,'b'),(11,48,22,8.5,1,'b'),(17,62,20,8,1,'b')]
    return vineitems(main,sp,8.5,lv)
def draw(items,tx,sh=(1.8,2.4)):
    s=f'<g transform="{tx}">'; fl=-1 if 'scale(-1' in tx else 1
    dx=sh[0]*fl
    for it in items:
        if it[0]=='ball': _,(x,y),r,c=it; s+=f'<circle cx="{x+dx:.1f}" cy="{y+sh[1]:.1f}" r="{r+.8:.1f}" fill="{SH}"/>'
        else: sp,w,pr,c=it; s+=f'<path d="{stroke([(x+dx,y+sh[1]) for x,y in sp],w+1.4,pr)}" fill="{SH}"/>'
    for it in items:
        if it[0]=='ball': _,(x,y),r,c=it; s+=f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.1f}" fill="{C[c][0]}"/>'
        else:
            sp,w,pr,c=it; n=len(sp)
            s+=f'<path d="{stroke(sp,w,pr)}" fill="{C[c][0]}"/>'
            sub=sp[int(n*.08):int(n*.66)]; hc={'c':'#e9b98a'}.get(c,C[c][1])
            s+=f'<path d="{stroke([(x-w*.12*fl,y-w*.17) for x,y in sub],w*.24,swell)}" fill="{hc}"/>'
    return s+'</g>'
def flower(x,y,r,tx=''):
    s=f'<g transform="translate({x} {y})">'
    for (dx,dy,g,cl) in [(1.8,2.4,1.2,SH),(0,0,0,'#d63a22')]:
        for k in range(5):
            a=math.radians(-90+72*k); px,py=r*.62*math.cos(a)+dx,r*.62*math.sin(a)+dy
            s+=f'<circle cx="{px:.1f}" cy="{py:.1f}" r="{r*.46+g:.1f}" fill="{cl}"/>'
    for k in range(5):
        a=math.radians(-90+72*k)
        sp=[(r*(.35+.6*t)*math.cos(a-.28+.1*t),r*(.35+.6*t)*math.sin(a-.28+.1*t)) for t in [i/8 for i in range(9)]]
        s+=f'<path d="{stroke(sp,r*.2,swell)}" fill="#ff9a7a"/>'
    return s+f'<circle r="{r*.36:.1f}" fill="{SH}"/><circle r="{r*.29:.1f}" fill="#f0a91e"/><circle cx="{-r*.07:.1f}" cy="{-r*.08:.1f}" r="{r*.12:.1f}" fill="#ffe08a"/></g>'
if __name__=='__main__':
    it=scrollwork()
    svg='<svg xmlns="http://www.w3.org/2000/svg" width="700" height="360" viewBox="0 0 350 180"><rect width="350" height="180" fill="#2c3f14"/>'+draw(it,'translate(186 90)')+draw(it,'translate(164 90) scale(-1 1)')+flower(175,86,17)+'</svg>'
    open('t2.svg','w').write(svg)
