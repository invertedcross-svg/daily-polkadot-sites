// The sea and the sand, one fragment shader behind the page. The water's edge is a real value: how far
// a deposit is through its time. Without WebGL2 the sections' own colors stay, a flat sea and a shore.
//
// ?t=2.5 in the address holds the water at that second, for looking at one frame.

import { calm } from "./el.ts";

const VERTEX = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;

const FRAGMENT = `#version 300 es
precision highp float;precision highp int;
uniform vec2 size;uniform float px,edge,t,side,scale;out vec4 color;
float hash(vec2 p,int s){uvec3 q=uvec3(ivec3(ivec2(p),s))*uvec3(1597334673u,0xe35e67b1u,0xa6ca9d49u);uint n=(q.x^q.y^q.z)*1597334673u;n^=n>>15;n*=0x85ebca6bu;n^=n>>13;return float(n)/4294967295.;}
float noise(vec2 p,int s){vec2 i=floor(p),f=p-i,u=f*f*(3.-2.*f);return mix(mix(hash(i,s),hash(i+vec2(1,0),s),u.x),mix(hash(i+vec2(0,1),s),hash(i+vec2(1,1),s),u.x),u.y);}
float folds(vec2 p,int s,int n){float v=0.,a=.5;for(int i=0;i<n;i++){v+=a*noise(p,s+i);p=vec2(1.6*p.x+1.2*p.y+3.1,-1.2*p.x+1.6*p.y+1.7);a*=.5;}return v;}
float glints(vec2 p){vec2 w=vec2(folds(p*.7+t*.05,9,3),folds(p*.7+vec2(5,2)-t*.04,13,3))*1.6;float n=noise(p+w,2),m=noise(p*1.9+vec2(-w.y,w.x),5);float r=1.-abs(2.*n-1.),q=1.-abs(2.*m-1.);return clamp(pow(r,9.)*.8+pow(q,11.)*.55,0.,1.);}
float web(vec2 p,int s){vec2 i=floor(p);float a=9.,b=9.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){vec2 c=i+vec2(x,y);float d=length(c+vec2(hash(c,s),hash(c,s+1))*.95-p);if(d<a){b=a;a=d;}else b=min(b,d);}return b-a;}
float near(float a,float b,float x){return smoothstep(a,b,x);}
float lace(float d,float at,float wide,float thin,float most,float w1,float w2,float where){float q=exp(-pow((d-at)/wide,2.))*near(.38,.56,where);float a=1.-smoothstep(thin*q*.45,thin*q+1e-4,w1),b=1.-smoothstep(.05*q,.2*q+1e-4,w2);return most*clamp(a*step(.02,q)+b*step(.3,q)*.7,0.,1.)*sqrt(q);}
void main(){
 vec2 c=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)/px;
 vec2 g=side>.5?c.yx:c;                       // x along the shore, y toward it
 vec2 p=g/scale;
 float line=edge+52.*(folds(vec2(p.x*.9+.3,.4+t*.03),1,3)-.45)+10.*sin(p.x*1.9+1.1)+5.*(2.*folds(vec2(p.x*5.,p.y*2.),4,2)-.8);
 float d=line-g.y;vec3 col;
 if(d<1.5){                                    // sand, darker where the water has just been
  vec3 dry=vec3(.861,.565,.371),wet=vec3(.482,.275,.188);
  float ripple=folds(vec2(p.x*1.2,p.y*7.+folds(p*2.,8,3)*1.5),6,4);
  col=mix(dry,wet,near(-70.,-4.,d));col*=.93+.1*ripple+.05*(hash(floor(c*2.),5)-.5);
  col*=1.-.35*exp(-pow((d+5.)/5.,2.));
 }
 if(d>-1.5){
  vec3 deep=vec3(.0021,.0545,.0704),mid=vec3(.0033,.1444,.162),shoal=vec3(.0497,.4564,.3813);
  vec3 sea=mix(deep,mid,1.-near(120.,520.,d));sea=mix(sea,shoal,pow(1.-near(0.,110.,d),1.3));
  float still=.35+.65*(1.-near(96.,124.,d));    // quiet under the words
  sea+=glints(p*vec2(1.5,1.9))*(.05+.34*(1.-near(10.,170.,d)))*still*vec3(.2,.95,.85);
  sea*=.9+.2*folds(vec2(p.x*.8,p.y*2.2),7,3);
  if(d<230.){
   vec2 w=vec2(folds(p*3.+t*.06,21,3),folds(p*3.+vec2(4,1)-t*.05,23,3))-.5;
   float w1=web(p*vec2(5,6.5)+w*2.4,11),w2=web(p*vec2(12,15)+w*4.,15),where=folds(vec2(p.x*1.6+2.,p.y*3.),25,3);
   float a=1.-near(3.,7.,d),b=(1.-near(6.,30.,d))*max(1.-near(.1,.3,w1),1.-near(.06,.22,w2));
   float foam=max(a,b)+(lace(d,mix(36.+12.*sin(p.x*2.1+1.5+t*.2),58.+22.*sin(p.x*2.1+1.5+t*.2),side),mix(18.,26.,side),.26,.95,w1,w2,where)+lace(d,128.+26.*sin(p.x*1.6+4.+t*.15),24.,.18,.6,w1,w2,where))*clamp((still-.35)/.65,0.,1.);
   sea=mix(sea,vec3(.89,.955,.92),clamp(foam,0.,1.));
  }
  col=mix(col,sea,near(-1.2,1.2,d));
 }
 color=vec4(pow(clamp(col,0.,1.),vec3(1./2.2)),1);
}`;

/** How far past the page the water goes when the money is home. */
const OVER = 340;
/** The money going home: long enough to see the water reach the line and pass it. */
const SURGE = 1900;

export class Sea {
  readonly canvas = document.createElement("canvas");
  private gl: WebGL2RenderingContext | null = null;
  private at: Record<string, WebGLUniformLocation | null> = {};
  private edge = 0;
  private want = 0;
  private from = 0;
  private began = -1;
  private ms = 0;
  private slow = false;
  private side = false;
  private long = 0;
  private looping = false;
  private last = 0;
  private frozen: number | null;
  private settled: (() => void)[] = [];

  constructor() {
    const t = new URLSearchParams(location.search).get("t");
    this.frozen = t !== null && Number.isFinite(Number(t)) ? Number(t) : null;
    this.canvas.className = "water";
    this.canvas.setAttribute("aria-hidden", "true");
    this.setUp();
    this.canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.gl = null; this.canvas.hidden = true; });
    this.canvas.addEventListener("webglcontextrestored", () => { this.setUp(); this.draw(performance.now()); });
    document.addEventListener("visibilitychange", () => this.run());
    matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", () => { this.run(); this.draw(performance.now()); });
  }

  private setUp(): void {
    const gl = this.canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "low-power" });
    this.canvas.hidden = true;
    if (!gl) return;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const s = gl.createShader(type);
      if (!s) return;
      gl.shaderSource(s, source);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn("sea:", gl.getShaderInfoLog(s)); return; }
      gl.attachShader(program, s);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    for (const n of ["size", "px", "edge", "t", "side", "scale"]) this.at[n] = gl.getUniformLocation(program, n);
    this.gl = gl;
    this.canvas.hidden = false;
  }

  /** Fits the water to the page: `edge` px from the top, or from the left when the shore stands upright. */
  place(o: { width: number; height: number; edge: number; side: boolean; surge?: boolean }): Promise<void> {
    const ratio = Math.min(devicePixelRatio || 1, 1.5) * 0.75;
    const [w, h] = [Math.max(1, Math.round(o.width * ratio)), Math.max(1, Math.round(o.height * ratio))];
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; this.canvas.style.width = `${o.width}px`; this.canvas.style.height = `${o.height}px`; }
    const turned = o.side !== this.side;
    this.side = o.side;
    this.long = o.side ? o.width : o.height;
    const to = Math.min(o.edge, this.long + OVER);
    if (to !== this.want) {
      this.from = this.edge;
      this.want = to;
      this.slow = o.surge === true;
      this.ms = this.edge === 0 || turned || calm() || this.frozen !== null ? 0 : o.surge ? SURGE : 500;
      this.began = performance.now();
      if (this.ms === 0) { this.edge = to; this.began = -1; }
    }
    this.draw(performance.now());
    this.run();
    return this.began < 0 ? Promise.resolve() : new Promise((r) => { this.settled.push(r); setTimeout(r, this.ms + 400); });
  }
  /** Where the water stands when it covers the page. */
  over(): number { return this.long + OVER; }

  private run(): void {
    if (this.looping || document.hidden || !this.gl || ((calm() || this.frozen !== null) && this.began < 0)) return;
    this.looping = true;
    const step = (now: number) => {
      if (document.hidden || !this.gl || ((calm() || this.frozen !== null) && this.began < 0)) { this.looping = false; return; }
      if (now - this.last > (this.began < 0 ? 31 : 15)) { this.last = now; this.draw(now); }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  private draw(now: number): void {
    if (this.began >= 0) {
      const k = this.ms ? Math.min(1, (now - this.began) / this.ms) : 1;
      this.edge = this.from + (this.want - this.from) * (this.slow ? k * k * (3 - 2 * k) : 1 - (1 - k) ** 3);
      if (k === 1) { this.began = -1; for (const f of this.settled.splice(0)) f(); }
    }
    const { gl, at } = this;
    if (!gl) return;
    const t = this.frozen ?? (calm() ? 2.5 : 2.5 + now / 1000);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.uniform2f(at.size!, this.canvas.width, this.canvas.height);
    gl.uniform1f(at.px!, this.canvas.width / (parseFloat(this.canvas.style.width) || 1));
    gl.uniform1f(at.edge!, this.edge + (calm() || this.frozen !== null ? 0 : 6 * Math.sin((now / 9000) * 2 * Math.PI)));
    gl.uniform1f(at.t!, t);
    gl.uniform1f(at.side!, this.side ? 1 : 0);
    gl.uniform1f(at.scale!, this.side ? 150 : 120);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
