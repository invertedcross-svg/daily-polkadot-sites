// Renders one clay glyph: a rolled snake of clay lying on a table, seen from just off straight above.
// usage: clay <glyph> <squash 0..1> <colour r g b> <out.pam> <pxPerUnit> [seed]
// The model is a signed distance field. Light comes from the upper left.
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
typedef struct {float x,y,z;} V;
static V v(float x,float y,float z){V a={x,y,z};return a;}
static V add(V a,V b){return v(a.x+b.x,a.y+b.y,a.z+b.z);} static V mul(V a,float s){return v(a.x*s,a.y*s,a.z*s);}
static float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;} static V norm(V a){return mul(a,1/sqrtf(dot(a,a)+1e-12f));}
static float cl(float x,float a,float b){return x<a?a:x>b?b:x;} static float mixf(float a,float b,float t){return a+(b-a)*t;}
static float sm(float a,float b,float x){x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);}
static unsigned H(int x,int y,int z){unsigned h=x*374761393u+y*668265263u+z*2147483647u*3u+(unsigned)z*1274126177u;h=(h^(h>>13))*1274126177u;return h^(h>>16);}
static float hf(int x,int y,int z){return (H(x,y,z)&0xffffff)/(float)0xffffff;}
static float noise(V p){int i=floorf(p.x),j=floorf(p.y),k=floorf(p.z);float a=p.x-i,b=p.y-j,c=p.z-k;a=a*a*(3-2*a);b=b*b*(3-2*b);c=c*c*(3-2*c);
 #define L(u,w,t) ((u)+((w)-(u))*(t))
 return L(L(L(hf(i,j,k),hf(i+1,j,k),a),L(hf(i,j+1,k),hf(i+1,j+1,k),a),b),L(L(hf(i,j,k+1),hf(i+1,j,k+1),a),L(hf(i,j+1,k+1),hf(i+1,j+1,k+1),a),b),c)*2-1;}
#define MS 900
static float SX[MS],SY[MS]; static int SL[MS],n=0,nl=0; static float PW=1,PH=1.6; 
static void pt(float x,float y){SX[n]=x;SY[n]=y;SL[n]=nl;n++;}
static void curve(const float*p,int k,int closed){int seg=closed?k:k-1;for(int i=0;i<seg;i++){for(int s=0;s<14;s++){float t=s/14.f;
  int a=i-1,b=i,c=i+1,d=i+2; if(closed){a=(a+k)%k;c%=k;d%=k;}else{if(a<0)a=0;if(d>k-1)d=k-1;}
  float t2=t*t,t3=t2*t; float w0=-.5f*t3+t2-.5f*t,w1=1.5f*t3-2.5f*t2+1,w2=-1.5f*t3+2*t2+.5f*t,w3=.5f*t3-.5f*t2;
  pt(w0*p[2*a]+w1*p[2*b]+w2*p[2*c]+w3*p[2*d],w0*p[2*a+1]+w1*p[2*b+1]+w2*p[2*c+1]+w3*p[2*d+1]);}}
  if(closed)pt(p[0],p[1]);else pt(p[2*(k-1)],p[2*(k-1)+1]); nl++;}
static void line(const float*p,int k){for(int i=0;i<k;i++)pt(p[2*i],p[2*i+1]);nl++;}
static void ell(float cx,float cy,float rx,float ry){float p[24];for(int i=0;i<12;i++){float a=i*6.2831853f/12;p[2*i]=cx+rx*sinf(a)*(1+.02f*sinf(a*3));p[2*i+1]=cy+ry*cosf(a);}curve(p,12,1);}
static void glyph(char g){
 #define C(...) {float q[]={__VA_ARGS__};curve(q,sizeof q/8,0);}
 #define P(...) {float q[]={__VA_ARGS__};line(q,sizeof q/8);}
 switch(g){
 case '0':ell(.5,.8,.4,.76);break;
 case '1':PW=.62;P(.06,1.24, .4,1.56) P(.41,1.56, .40,.0)break;
 case '2':C(.08,1.2,.2,1.47,.5,1.58,.8,1.42,.84,1.1,.62,.74,.34,.4,.08,.04) P(.08,.03,.92,.03)break;
 case '3':C(.1,1.42,.45,1.58,.8,1.38,.76,1.04,.38,.87) C(.38,.87,.82,.74,.9,.36,.62,.04,.26,.02,.04,.24)break;
 case '4':P(.64,1.58,.04,.5,.98,.5) P(.7,1.0,.7,.0)break;
 case '5':P(.86,1.55,.22,1.55,.15,.9) C(.15,.9,.5,1.02,.84,.86,.92,.46,.68,.08,.34,.0,.05,.18)break;
 case '6':C(.78,1.54,.42,1.24,.14,.76,.09,.4,.28,.07,.6,.0,.88,.24,.88,.62,.62,.86,.3,.78,.12,.5)break;
 case '7':P(.05,1.53,.93,1.53) C(.93,1.53,.66,.98,.44,.46,.34,.0)break;
 case '8':ell(.5,1.2,.3,.35);ell(.5,.42,.4,.42);break;
 case '9':C(.22,.0,.58,.3,.86,.78,.91,1.14,.72,1.49,.4,1.56,.12,1.32,.12,.94,.38,.7,.7,.78,.88,1.06)break;
 case '$':PW=1;C(.9,1.26,.68,1.5,.3,1.48,.1,1.2,.28,.92,.72,.7,.9,.4,.68,.1,.3,.08,.08,.34) P(.5,1.86,.5,1.52) P(.5,.06,.5,-.28)break;
 case 'm':PW=.5;P(.25,.25,.251,.25)break;
 case '?':C(.08,1.2,.3,1.52,.72,1.46,.82,1.12,.56,.82,.48,.5) P(.48,.04,.481,.04)break;
 case '.':PW=.24;P(.12,.02,.121,.02)break;
 }}
static float RW,RZ,SQ; static int seed=1; static float TX[12],TY[12],TR[12],TA[12];static int nt=0;
static float d2(float x,float y,int*lay){float best=1e9;*lay=0;for(int i=0;i+1<n;i++){if(SL[i]!=SL[i+1])continue;float ax=SX[i],ay=SY[i],bx=SX[i+1]-ax,by=SY[i+1]-ay,px=x-ax,py=y-ay;float t=cl((px*bx+py*by)/(bx*bx+by*by+1e-9f),0,1);px-=bx*t;py-=by*t;float d=px*px+py*py;if(d<best){best=d;*lay=SL[i];}}return sqrtf(best);}
static float dlay(float x,float y,int l){float best=1e9;for(int i=0;i+1<n;i++){if(SL[i]!=l||SL[i+1]!=l)continue;float ax=SX[i],ay=SY[i],bx=SX[i+1]-ax,by=SY[i+1]-ay,px=x-ax,py=y-ay;float t=cl((px*bx+py*by)/(bx*bx+by*by+1e-9f),0,1);px-=bx*t;py-=by*t;float d=px*px+py*py;if(d<best)best=d;}return sqrtf(best);}
#define GR 260
static float *DG[4];static float gx0,gy0,gs; 
static void grids(float x0,float y0,float x1,float y1){gx0=x0-.1f;gy0=y0-.1f;float w=fmaxf(x1-x0,y1-y0)+.2f;gs=w/(GR-1);for(int l=0;l<nl;l++){DG[l]=malloc(GR*GR*sizeof(float));for(int j=0;j<GR;j++)for(int i=0;i<GR;i++)DG[l][j*GR+i]=dlay(gx0+i*gs,gy0+j*gs,l);}}
static float dg(float x,float y,int l){float a=cl((x-gx0)/gs,0,GR-1.001f),b=cl((y-gy0)/gs,0,GR-1.001f);int i=a,j=b;a-=i;b-=j;float*D=DG[l]+j*GR+i;return mixf(mixf(D[0],D[1],a),mixf(D[GR],D[GR+1],a),b);}
static float smin(float a,float b,float k){float h=cl(.5f+.5f*(b-a)/k,0,1);return mixf(b,a,h)-k*h*(1-h);}
static int OWN=0; /* your own thumb is pressed clear, the maker's are faint */ static int MAT=0; static char MODE=0;
static float ellip(V p,V c,V r){V q=v((p.x-c.x)/r.x,(p.y-c.y)/r.y,(p.z-c.z)/r.z);float k=sqrtf(dot(q,q));return (k-1)*fminf(r.x,fminf(r.y,r.z));}
static float caps(V p,V a,V b,float r0,float r1){V pa=v(p.x-a.x,p.y-a.y,p.z-a.z),ba=v(b.x-a.x,b.y-a.y,b.z-a.z);float h=cl(dot(pa,ba)/dot(ba,ba),0,1);V q=v(pa.x-ba.x*h,pa.y-ba.y*h,pa.z-ba.z*h);return sqrtf(dot(q,q))-mixf(r0,r1,h);}
static float D1;static void mat(float d,int m){if(d<D1){D1=d;MAT=m;}}
static void flower(V p,float cx,float cy,float cz,float R,float rot,int sd){float x=p.x-cx,y=p.y-cy,z=p.z-cz;if(x*x+y*y>R*R*2.1f){mat(sqrtf(x*x+y*y)-R*1.2f,1);return;}float d=1e9;for(int i=0;i<6;i++){float a=rot+i*1.0472f+.10f*sinf(i*5.1f+sd);float ca=cosf(a),sa=sinf(a);float u=x*ca+y*sa,w=-x*sa+y*ca;float lift=.10f*R*sinf(i*2.3f+sd)+.16f*u;V c=v(.58f*R,0,.12f*R+ (i&1)*.07f*R);float e=ellip(v(u,w,z-lift),c,v(.45f*R,mixf(.33f,.20f,sm(.55f,1.0f,u/R))*R,.10f*R));e+=.012f*R*expf(-(w*w)/(R*R*.003f))*sm(.15f,.5f,u/R)*(1-sm(.7f,.9f,u/R));d=smin(d,e,.012f*R);}mat(d,1);
 float rr=sqrtf(x*x+y*y);float cup=sqrtf((rr-.20f*R)*(rr-.20f*R)+(z-.32f*R)*(z-.32f*R))-.075f*R;cup=smin(cup,ellip(v(x,y,z),v(0,0,.2f*R),v(.2f*R,.2f*R,.11f*R)),.04f*R);mat(cup,2);}
static float scene(V p){D1=1e9;float big=MODE=='b';float nz=(big?.0105f:.0055f)*noise(v(p.x*(big?8:11),p.y*(big?8:11),p.z*(big?8:11)))+(big?.0032f:.0020f)*noise(v(p.x*(big?27:36),p.y*(big?27:36),p.z*(big?27:36)));p.x+=.012f*noise(v(p.x*3,p.y*3,seed));p.y+=.012f*noise(v(p.x*3+7,p.y*3,seed));
 if(MODE=='f')flower(p,.5f,.5f,0,.5f,.3f+seed*.7f,seed);
 if(MODE=='b'){ // a bunch: stems, a tie, round leaves, seven flowers
  for(int i=0;i<6;i++){float t=(i-2.5f)/2.5f;V a=v(.62f+.29f*t+.02f*sinf(i*4.f),.04f+.07f*fabsf(t)+.03f*sinf(i*2.7f),.08f+.04f*(i%2)),m=v(.62f+.09f*t,.52f,.13f+.05f*(i%2)),b=v(.62f+.46f*t,1.12f-.12f*t*t,.12f);mat(caps(p,a,m,.056f,.046f),3);mat(caps(p,m,b,.046f,.042f),3);}
  float tie=sqrtf((p.y-.5f)*(p.y-.5f)*1.1f+0);{float x=(p.x-.62f)/.17f,z=(p.z-.12f)/.15f;float r=(sqrtf(x*x+z*z)-1)*.15f;float band=fmaxf(r-.03f,fabsf(p.y-.5f+.03f*x)-.055f);mat(band-.018f,4);}
  static const float LF[][3]={{.06,.92,.5},{.0,1.30,.1},{1.24,1.30,3.0},{1.18,.92,2.6},{.18,1.72,2.3},{1.06,1.72,.85},{.62,1.74,1.57}};
  for(int i=0;i<7;i++){float ca=cosf(LF[i][2]),sa=sinf(LF[i][2]);float x=p.x-LF[i][0],y=p.y-LF[i][1];float u=x*ca+y*sa,w=-x*sa+y*ca;float e=ellip(v(u,w,p.z),v(0,0,.09f+.02f*(i%2)),v(.20f,.105f,.045f));e+=.016f*expf(-w*w/.0010f);mat(e,3);}
  static const float FL[][4]={{.27,1.10,.15,.27},{.97,1.08,.15,.27},{.62,.90,.19,.24},{.33,1.55,.17,.27},{.92,1.55,.17,.27},{.62,1.28,.27,.31}};
  for(int i=0;i<6;i++)flower(p,FL[i][0],FL[i][1],FL[i][2],FL[i][3],i*1.3f+.3f,i+3);
 }
 return D1+nz;}
static float map(V p){ if(MODE)return scene(p);
 float w=.018f; V q=v(p.x*2.1f+seed*7.3f,p.y*2.1f,p.z*2.1f);
 float x=p.x+w*noise(q),y=p.y+w*noise(v(q.x+9,q.y+4,q.z));
 float r=RW*(1+.10f*noise(v(x*2.7f+seed,y*2.7f,3)));
 float d=1e9; for(int l=0;l<nl;l++){float a=dg(x,y,l);float zz=(p.z-RZ*.62f-.012f*l)/RZ;float e=(sqrtf((a/r)*(a/r)+zz*zz)-1)*fminf(RW,RZ)*.86f;d=l?smin(d,e,.028f):e;}
 // thumb marks: shallow scoops with ridges
 for(int i=0;i<nt;i++){float dx=x-TX[i],dy=y-TY[i];float ca=cosf(TA[i]),sa=sinf(TA[i]);float u=(dx*ca+dy*sa)/TR[i],w2=(-dx*sa+dy*ca)/(TR[i]*1.3f);float rr=sqrtf(u*u+w2*w2);if(rr<1.7f){float in=1-sm(.0f,1.12f,rr);float q2=sqrtf(u*u*1.5f+(w2-.3f)*(w2-.3f)*.55f);float ridge=(OWN?.0011f*sinf(62*q2+3.2f*noise(v(dx*14+i,dy*14,i))+1.2f*noise(v(dx*40,dy*40,i))):.0007f*sinf(46*q2+5.5f*noise(v(dx*9+i,dy*9,i))+1.6f*noise(v(dx*34,dy*34,i))))*(1-sm(.45f,.95f,rr))*sm(OWN?-1.f:-.6f,OWN?.4f:.7f,noise(v(dx*16,dy*16,i+5))+.5f);float rim=(OWN?.007f:.0032f)*expf(-(rr-1.05f)*(rr-1.05f)*40);d+=(OWN?.27f:.2f)*RZ*in+ridge-rim;}}
 d+=.0045f*noise(v(x*11,y*11,p.z*11))+.0017f*noise(v(x*34,y*34,p.z*34));
 return d;}
static V nrm(V p){float e=.0022f;return norm(v(map(v(p.x+e,p.y,p.z))-map(v(p.x-e,p.y,p.z)),map(v(p.x,p.y+e,p.z))-map(v(p.x,p.y-e,p.z)),map(v(p.x,p.y,p.z+e))-map(v(p.x,p.y,p.z-e))));}
static float shadow(V o,V l){float r=1,t=.012f;for(int i=0;i<70&&t<1.1f;i++){float h=map(add(o,mul(l,t)));r=fminf(r,.5f+.5f*h/(.085f*t+.003f));if(r<0)return 0;t+=cl(h*.55f,.008f,.04f);}r=cl(r,0,1);return r*r*(3-2*r);}
static float ao(V p,V nn){float o=0,s=1;float st=MODE?.022f:.028f;for(int i=1;i<=5;i++){float h=st*i;float d=map(add(p,mul(nn,h)));o+=(h-d)*s;s*=.72f;}return cl(1-3.0f*o,0,1);}
static float lin(float c){return powf(c,2.2f);} static float srgb(float c){return powf(cl(c,0,1),1/2.2f);}
int main(int ac,char**av){char g=av[1][0];SQ=atof(av[2]);float cr=lin(atof(av[3])),cg=lin(atof(av[4])),cb=lin(atof(av[5]));float ppu=atof(av[7]);if(ac>8)seed=atoi(av[8]);
 if(g=='f'||g=='b'){MODE=g;PW=g=='f'?1:1.24f;PH=g=='f'?1:1.9f;}else glyph(g);
 // squash: 1 is tall and round, 0 is pressed short, fat and flat
 float hy=mixf(.80f,1.25f,SQ),wx=mixf(1.20f,.90f,SQ);RW=mixf(.208f,.172f,SQ);RZ=mixf(.095f,.155f,SQ);
 if(g=='.'){hy=1;wx=1;RW*=1.12f;} if(g=='$'){hy=1.05f;wx=1;RW=.165f;RZ=.13f;} if(g=='m'){OWN=1;hy=wx=1;PH=.5f;RW=.25f;RZ=.085f;}
 if(MODE)hy=wx=1; for(int i=0;i<n;i++){SX[i]*=wx;SY[i]*=hy;}PW*=wx;PH*=hy;
 srand(seed*31+g); int want=g=='.'||g=='m'?1:(int)mixf(3.6f,1.6f,SQ); if(!MODE)for(int i=0;i<want;i++){int k=(int)((i+.35f+.3f*(rand()/(float)RAND_MAX))*n/want);k=k%n;TX[nt]=SX[k];TY[nt]=SY[k];TR[nt]=RW*(.78f+.14f*(rand()/(float)RAND_MAX));TA[nt]=3.14f*(rand()/(float)RAND_MAX);nt++;}
 float pad=RW+.13f; float x0=-pad,x1=PW+pad+.06f,y0=-pad-.14f,y1=PH+pad; if(g=='b'){x1+=.16f;y0-=.12f;} if(g=='$'){y0-=.24f;y1+=.32f;}
 int W=(int)((x1-x0)*ppu),Hh=(int)((y1-y0)*ppu);unsigned char*im=calloc(W*Hh,4);
 grids(x0,y0,x1,y1); V L=norm(v(-.74f,.70f,.62f)); float tilt=.26f; V dir=norm(v(0,tilt,-1)); 
 for(int j=0;j<Hh;j++)for(int i=0;i<W;i++){float R=0,G=0,B=0,A=0;for(int s=0;s<4;s++){float px=x0+(i+.25f+.5f*(s&1))/ppu,py=y1-(j+.25f+.5f*(s>>1))/ppu;
   V o=v(px,py-tilt*.5f,.5f);float t=0;int hit=0;V p=o;for(int k=0;k<70;k++){p=add(o,mul(dir,t));if(p.z<0)break;float d=map(p);if(d<.0012f){hit=1;break;}t+=d*.85f;}
   if(hit){map(p);int mt=MODE?MAT:0;float ar=cr,ag=cg,ab=cb;static const float M[5][3]={{0,0,0},{.965,.95,.90},{.97,.71,.16},{.33,.56,.30},{.95,.36,.24}};if(mt){ar=lin(M[mt][0]);ag=lin(M[mt][1]);ab=lin(M[mt][2]);}V nn=nrm(p);float sh=shadow(add(p,mul(nn,.006f)),L),a=ao(p,nn);float df=dot(nn,L);float wrap=cl((df+.18f)/1.18f,0,1);float key=wrap*mixf(.30f,1,sh);
     float sky=.5f+.5f*nn.z;float bounce=cl(-nn.y*.5f+.35f,0,1);float mott=1+.05f*noise(v(p.x*5,p.y*5,p.z*5))+.025f*noise(v(p.x*25,p.y*25,9));
     float k2=powf(key,1.25f)*1.22f;float lr=1.04f*k2+.27f*sky*a+.05f*bounce, lg=1.0f*k2+.27f*sky*a+.04f*bounce, lb=.93f*k2+.33f*sky*a+.10f*bounce;
     // light that has gone into the clay comes back warmer and more saturated in the shade
     float deep=1-key; R+=ar*lr*mott*(1+.10f*deep);G+=ag*lg*mott*(1-.06f*deep);B+=ab*lb*mott;A+=1;}
   else {float tt=-o.z/dir.z;p=add(o,mul(dir,tt));p.z=.001f;float sh=shadow(p,L);float a=ao(p,v(0,0,1));float dk=1-(.56f+.44f*sh)*mixf(.45f,1,a);dk=cl(dk,0,.72f);A+=dk;R+=.045f*dk;G+=.022f*dk;B+=.12f*dk;}}
   if(A>0){R/=A;G/=A;B/=A;}A/=4;unsigned char*q=im+4*(j*W+i);q[0]=255*srgb(R);q[1]=255*srgb(G);q[2]=255*srgb(B);q[3]=255*cl(A,0,1);}
 FILE*f=fopen(av[6],"wb");fprintf(f,"P7\nWIDTH %d\nHEIGHT %d\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n",W,Hh);fwrite(im,4,W*Hh,f);fclose(f);
 printf("%c %d %d baseline %.1f left %.1f adv %.3f h %.3f\n",g,W,Hh,(y1-0)*ppu,(0-x0)*ppu,PW,PH);}
