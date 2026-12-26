from scroll import *
W,H=390,844
G='#2c3f14';CR='#fbeecb';Y='#f0a91e';R='#d63a22';B='#4fa9c4'
def T(x,y,s,sz=17,f='SG-400',fill=CR,a='start',ex=''): return f'<text x="{x}" y="{y}" font-family="{f}" font-size="{sz}" fill="{fill}" text-anchor="{a}" {ex}>{s}</text>'
def paint(x,y,s,sz,face=Y,inl=CR,shade=R,a='start',d=1.0):
    o='';k=sz/96*d
    for dx,dy,c,w in [(5.5,8,SH,9),(3.2,5,shade,8),(0,0,inl,5)]:
        o+=f'<text x="{x+dx*k}" y="{y+dy*k}" font-family="TexS-900-72" font-size="{sz}" text-anchor="{a}" fill="{c}" stroke="{c}" stroke-width="{w*k}" stroke-linejoin="round">{s}</text>'
    return o+f'<text x="{x}" y="{y}" font-family="TexS-900-72" font-size="{sz}" text-anchor="{a}" fill="{face}">{s}</text>'
def line(d,w=14):
    return ''.join(f'<path d="{d}" fill="none" stroke="{c}" stroke-width="{ww}" stroke-linejoin="round" stroke-linecap="{cap}" {ex}/>' for c,ww,cap,ex in
     [(SH,w+4,'butt','transform="translate(2.5 3)"'),(CR,w,'butt',''),(R,w-5,'butt',''),('#ff9a7a',2.4,'round','stroke-dasharray="16 22" transform="translate(-1.4 0)"')])
def stop(x,y,r=9,fill=CR,mid=R): return f'<circle cx="{x+2}" cy="{y+3}" r="{r+1}" fill="{SH}"/><circle cx="{x}" cy="{y}" r="{r}" fill="{fill}"/><circle cx="{x}" cy="{y}" r="{r*.45:.1f}" fill="{mid}"/>'
s=f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}"><rect width="{W}" height="{H}" fill="{G}"/>'
s+=paint(195,50,'Any requests?',40,a='middle',d=1.15)
# terminus
it=scrollwork()
s+=draw(it,'translate(206 112) scale(1.18)')+draw(it,'translate(184 112) scale(-1.18 1.18)')
L=48
s+=line(f'M195 196 V226 L{L+40} 226 L{L} 266 V640 V760')
s+=line(f'M{L} 660 L{L+44} 704 H390')
# ribbon
s+=f'<path d="M64 146 H326 L312 170 L326 194 H64 L78 170 Z" fill="{SH}" transform="translate(3 4)"/><path d="M64 146 H326 L312 170 L326 194 H64 L78 170 Z" fill="{CR}"/>'
s+=T(195,177,'La Vie en Rose',22,'SG-700',SH,'middle')
s+=flower(195,120,17)
s+=T(195,216,'',14)
X=80
def row(y,t,m,n=''):
    return stop(L,y)+T(X,y+7,t,20,'SG-600')+T(366,y+7,m,20,'SG-700',a='end')
s+=row(290,'Moon River','$14')
s+=row(376,'Dancing Queen','$8')+row(428,'Piano Man','$7')
# yours
yy=500
s+=stop(L,yy,15,Y,SH)
s+=T(X,yy+7,'At Last',30,'SG-700')
s+=paint(366,yy+34,'$3',96,a='end')
s+=T(X,yy+34,'$6 so far',17)
s+=f'<rect x="{X+3}" y="{yy+62}" width="286" height="58" fill="{SH}"/><rect x="{X}" y="{yy+58}" width="286" height="58" fill="{Y}"/>'+T(X+143,yy+94,'Put $3 on it',20,'SG-700',SH,'middle')
# ghost place
s+=f'<circle cx="{L}" cy="352" r="11" fill="{G}" stroke="{Y}" stroke-width="3" stroke-dasharray="5 4"/>'
s+=T(X+20,692,'Not played by 11? Money back.',17)
s+=T(X,752,'Another song',17,ex='text-decoration="underline"')+T(366,752,'How it works',17,a='end',ex='text-decoration="underline"')
open('p1.svg','w').write(s+'</svg>')
