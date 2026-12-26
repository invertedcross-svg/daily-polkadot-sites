import re
exec(open('phone.py').read().split("s=f'<svg")[0])
def ribbon(cx,y,w,h,notch=14,fold=True):
    x0,x1=cx-w/2,cx+w/2
    tail=22
    o=''
    # folded tails behind, then the face
    for sx in(-1,1):
        a=x0 if sx<0 else x1
        p=f'M{a-sx*26} {y+10} L{a+sx*tail} {y+10} L{a+sx*(tail-12)} {y+10+h/2} L{a+sx*tail} {y+10+h} L{a-sx*26} {y+10+h}Z'
        o+=f'<path d="{p}" fill="{SH}" transform="translate(2 3)"/><path d="{p}" fill="#e2b77c"/>'
        o+=f'<path d="M{a} {y+h} L{a-sx*26} {y+h+10} L{a-sx*26} {y+h}Z" fill="#8f5a2b"/>'
    o+=f'<rect x="{x0}" y="{y}" width="{w}" height="{h}" fill="{CR}"/>'
    return o
def ghost(x,y,r=12): return f'<circle cx="{x+2}" cy="{y+3}" r="{r+1}" fill="{SH}"/><circle cx="{x}" cy="{y}" r="{r}" fill="{Y}"/><circle cx="{x}" cy="{y}" r="{r*.42:.1f}" fill="{SH}"/>'
def scene(W,H,body): return f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}"><rect width="{W}" height="{H}" fill="{G}"/>{body}</svg>'
def phone():
    s=''
    it=scrollwork(); L=48;X=80
    s+=draw(it,'translate(205 106) scale(.98)')+draw(it,'translate(185 106) scale(-.98 .98)')
    s+=paint(195,54,'Any requests?',42,a='middle',d=1.1)
    s+=line(f'M195 190 V218 L{L+36} 218 L{L} 254 V844')
    s+=line(f'M{L} 672 L{L+44} 716 H400')
    s+=ribbon(195,134,250,58)
    s+=T(195,157,'Nina is playing',17,'SG-400',SH,'middle')+T(195,182,'La Vie en Rose',22,'SG-700',SH,'middle')
    s+=flower(195,112,14)
    s+=T(366,240,'Sample night',17,a='end')
    def row(y,t,m): return stop(L,y)+T(X,y+7,t,22,'SG-600')+T(366,y+7,m,22,'SG-700',a='end')
    s+=row(292,'Moon River','$14')+row(408,'Dancing Queen','$8')+row(458,'Piano Man','$7')
    gy=350;yy=530
    s+=f'<path d="M{L-8} {yy-12} C 14 {yy-50} 14 {gy+46} {L-15} {gy+13}" fill="none" stroke="{Y}" stroke-width="4" stroke-linecap="round"/><path d="M{L-26} {gy+22} L{L-14} {gy+11} L{L-9} {gy+27}" fill="none" stroke="{Y}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'
    s+=f'<rect x="{X-10}" y="{gy-22}" width="320" height="44" fill="{Y}"/>'+ghost(L,gy)+T(X,gy+8,'At Last',22,'SG-700',SH)+T(366,gy+8,'$9',22,'SG-700',SH,a='end')
    s+=stop(L,yy,16,Y,SH)
    s+=T(X,yy+6,'At Last',32,'SG-700')+T(X,yy+32,'$6 so far',17)
    s+=paint(360,yy+30,'$3',104,a='end')
    by=yy+58
    def key(x,g): 
        c=(f'<path d="M{x+16} {by+30} H{x+38}" stroke="{CR}" stroke-width="4" stroke-linecap="round"/>')+(f'<path d="M{x+27} {by+19} V{by+41}" stroke="{CR}" stroke-width="4" stroke-linecap="round"/>' if g=='+' else '')
        return f'<rect x="{x+1.5}" y="{by+1.5}" width="51" height="57" fill="none" stroke="{CR}" stroke-width="3"/>'+c
    s+=key(X,'-')+key(312,'+')
    s+=f'<rect x="{X+62}" y="{by}" width="162" height="60" fill="{Y}"/>'+T(X+143,by+38,'Put $3 on it',22,'SG-700',SH,'middle')
    s+=T(X+22,706,'Not played by 11? Money back.',17)
    s+=T(X,780,'Another song',17,ex='text-decoration="underline"')+T(366,780,'How it works',17,a='end',ex='text-decoration="underline"')
    return scene(390,844,s)
def desk():
    s=''; it=scrollwork(); LY=330
    s+=paint(64,120,'Any requests?',92,d=.9)
    cx=236
    xs=dict(m=548,g=714,d=876,p=1036,a=1184)
    s+=line(f'M400 {LY} H1290')
    s+=line(f'M1184 {LY} L1240 {LY+56} V652 L1194 696 H-10')
    s+=draw(it,f'translate({cx+15} 236) scale(1.7)')+draw(it,f'translate({cx-15} 236) scale(-1.7 1.7)')
    s+=ribbon(cx,LY-42,344,84)+T(cx,LY-10,'Nina is playing',17,'SG-400',SH,'middle')+T(cx,LY+24,'La Vie en Rose',32,'SG-700',SH,'middle')+flower(cx,LY-84,24)
    def st(x,t,m): return stop(x,LY,12)+T(x,LY-62,t,22,'SG-600',a='middle')+T(x,LY-32,m,22,'SG-700',a='middle')
    s+=st(xs['m'],'Moon River','$14')+st(xs['d'],'Dancing Queen','$8')+st(xs['p'],'Piano Man','$7')
    s+=f'<path d="M{xs["a"]-14} {LY+18} C {xs["a"]-90} {LY+66} {xs["g"]+90} {LY+66} {xs["g"]+18} {LY+20}" fill="none" stroke="{Y}" stroke-width="5" stroke-linecap="round"/><path d="M{xs["g"]+20} {LY+38} L{xs["g"]+16} {LY+18} L{xs["g"]+36} {LY+18}" fill="none" stroke="{Y}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'
    s+=f'<rect x="{xs["g"]-56}" y="{LY-88}" width="112" height="66" fill="{Y}"/>'+T(xs['g'],LY-62,'At Last',22,'SG-700',SH,'middle')+T(xs['g'],LY-32,'$9',22,'SG-700',SH,'middle')+ghost(xs['g'],LY,15)
    s+=stop(xs['a'],LY,20,Y,SH)+T(xs['a'],LY-62,'At Last',22,'SG-600',a='middle')+T(xs['a'],LY-32,'$6',22,'SG-700',a='middle')
    s+=T(62,508,'At Last',88,'SG-700')
    by=550
    def key(x,g):
        c=(f'<path d="M{x+22} {by+36} H{x+50}" stroke="{CR}" stroke-width="5" stroke-linecap="round"/>')+(f'<path d="M{x+36} {by+22} V{by+50}" stroke="{CR}" stroke-width="5" stroke-linecap="round"/>' if g=='+' else '')
        return f'<rect x="{x+1.5}" y="{by+1.5}" width="69" height="69" fill="none" stroke="{CR}" stroke-width="3"/>'+c
    s+=key(64,'-')+key(692,'+')+f'<rect x="148" y="{by}" width="532" height="72" fill="{Y}"/>'+T(414,by+45,'Put $3 on it',22,'SG-700',SH,'middle')
    s+=paint(1130,622,'$3',290,a='end',d=.7)
    s+=T(64,672,'Not played by 11? Money back.',17)+T(64,748,'Another song',17,ex='text-decoration="underline"')+T(200,748,'How it works',17,ex='text-decoration="underline"')+T(1216,60,'Sample night',17,a='end')
    return scene(1280,800,s)
open('p2.svg','w').write(phone()); open('d2.svg','w').write(desk())
