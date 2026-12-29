// One canvas over the page's panels, under its words: small worlds of people and things, seen from one
// fixed corner. Things that arrive drop in and settle; nothing is drawn while nothing moves.
//
// Without WebGL2 the same faces are painted back to front on a 2D canvas. ?t=2.5 in the address shows
// everything settled, as reduced motion does.

import { calm } from "./el.ts";
import { COLORS, SOLIDS, THINGS, rgb, triangles, type Face, type RGB, type Solid } from "./solid.ts";

/** One thing or person. `key` is who it is: the same key in a new place walks there. */
export interface Actor {
  key: string;
  what: "person" | "table" | number;
  x: number;
  y: number;
  z?: number;
  size?: number | readonly [number, number, number];
  color: string;
  /** Seconds before it sets off for a new place. */
  after?: number;
  /** What a person holds: a shape and its color. */
  holds?: { shape: number; color: number };
}
/** A small world inside an element: where its ground's origin is, in px, and how many px one step is. */
export interface Spot { el: Element; x: number; y: number; scale: number; actors: Actor[]; /** Cut off at this element's edge instead. */ within?: Element }

const C30 = Math.cos(Math.PI / 6), S30 = 0.5;
const VERTEX = `#version 300 es
layout(location=0) in vec3 p;layout(location=1) in float tone;layout(location=2) in vec4 own;
layout(location=3) in vec3 at;layout(location=4) in vec3 size;layout(location=5) in vec3 tint;
uniform vec2 view,o;uniform float k;out vec3 c;
void main(){vec3 w=at+p*size;c=min(vec3(1),mix(tint,own.rgb,own.a)*tone);
 vec2 s=o+vec2((w.x-w.y)*${C30.toFixed(6)},(w.x+w.y)*.5-w.z)*k;
 gl_Position=vec4(s.x/view.x*2.-1.,1.-s.y/view.y*2.,-(w.x+w.y+w.z)/200.,1);}`;
const FRAGMENT = `#version 300 es
precision mediump float;in vec3 c;uniform float a;out vec4 color;void main(){color=vec4(c*a,a);}`;
const DISC: Solid = { shadow: 0, faces: [{ at: Array.from({ length: 24 }, (_, i) => { const t = (2 * Math.PI * i) / 24; return [Math.cos(t), Math.sin(t), 0] as const; }), tone: 1, own: [0, 0, 0] }] };

const PLATE: Solid = { shadow: 0, faces: [{ at: [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]], tone: 1, own: [0, 0, 0] }] };

interface Body { a: Actor; z: number; v: number; x: number; y: number; vx: number; vy: number; wait: number }
type Drawn = { solid: Solid; at: readonly [number, number, number]; size: readonly [number, number, number]; tint: RGB };
const tints = new Map<string, RGB>();
const tintOf = (hex: string): RGB => { const t = tints.get(hex) ?? rgb(hex); tints.set(hex, t); return t; };
const solidOf = (w: Actor["what"]): Solid => (typeof w === "number" ? (THINGS[w] ?? THINGS[3]!).solid : SOLIDS[w]);

export class Stage {
  readonly canvas = document.createElement("canvas");
  private gl: WebGL2RenderingContext | null = null;
  private flat: CanvasRenderingContext2D | null = null;
  private program: WebGLProgram | null = null;
  private meshes = new Map<Solid, { vao: WebGLVertexArrayObject; n: number }>();
  private each: WebGLBuffer | null = null;
  private spots: Spot[] = [];
  private bodies = new Map<string, Body>();
  private last = 0;
  private going = false;
  private still = new URLSearchParams(location.search).has("t");

  constructor() {
    this.canvas.className = "stage";
    this.canvas.setAttribute("aria-hidden", "true");
    this.setUp();
    this.canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
    this.canvas.addEventListener("webglcontextrestored", () => { this.meshes.clear(); this.setUp(); this.draw(); });
  }
  private setUp(): void {
    const gl = this.canvas.getContext("webgl2", { antialias: true, preserveDrawingBuffer: true, powerPreference: "low-power" });
    if (!gl) { this.flat = this.canvas.getContext("2d"); return; }
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(program, s); }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.warn("stage:", gl.getProgramInfoLog(program)); return; }
    gl.useProgram(program);
    [this.gl, this.program, this.each] = [gl, program, gl.createBuffer()];
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  /** Shows these worlds. Whoever is new drops in, whoever moved walks. `fresh` starts over with no drop. */
  show(spots: Spot[], fresh = false): void {
    const next = new Map<string, Body>();
    const jump = fresh || this.still || calm();
    let late = 0;
    spots.forEach((s, i) => {
      for (const a of s.actors) {
        const key = `${i} ${a.key}`, b = this.bodies.get(key), z = a.z ?? 0;
        if (b) { if (a.after && !jump && (b.a.x !== a.x || b.a.y !== a.y || b.a.z !== a.z)) b.wait = a.after; b.a = a; if (jump) [b.x, b.y, b.z, b.v, b.vx, b.vy] = [a.x, a.y, z, 0, 0, 0]; next.set(key, b); }
        else next.set(key, { a, x: a.x, y: a.y, z: jump ? z : z + 2.4, v: 0, vx: 0, vy: 0, wait: jump ? 0 : late++ * 0.022 });
      }
    });
    [this.spots, this.bodies] = [spots, next];
    this.draw();
    this.run();
  }

  private moving(): boolean { for (const b of this.bodies.values()) if (Math.abs(b.z - (b.a.z ?? 0)) + Math.abs(b.x - b.a.x) + Math.abs(b.y - b.a.y) > 0.002 || Math.abs(b.v) + Math.abs(b.vx) + Math.abs(b.vy) > 0.01) return true; return false; }
  private run(): void {
    if (this.going || document.hidden || !this.moving()) return;
    this.going = true;
    this.last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.033, (now - this.last) / 1000);
      this.last = now;
      // A spring that passes its mark by a twentieth and settles in 400 ms.
      const pull = (x: number, v: number, to: number): [number, number] => { const w = v + ((to - x) * 320 - v * 25) * dt; return [x + w * dt, w]; };
      for (const b of this.bodies.values()) {
        if (b.wait > 0) { b.wait -= dt; continue; }
        [b.z, b.v] = pull(b.z, b.v, b.a.z ?? 0);
        if (b.z < (b.a.z ?? 0)) [b.z, b.v] = [b.a.z ?? 0, -b.v * 0.3];
        [b.x, b.vx] = pull(b.x, b.vx, b.a.x);
        [b.y, b.vy] = pull(b.y, b.vy, b.a.y);
      }
      const more = this.moving() && !document.hidden;
      if (!more) for (const b of this.bodies.values()) [b.x, b.y, b.z, b.v, b.vx, b.vy] = [b.a.x, b.a.y, b.a.z ?? 0, 0, 0, 0];
      this.draw();
      if (more) requestAnimationFrame(step); else this.going = false;
    };
    requestAnimationFrame(step);
  }

  /** What each world holds right now, things in hands included. */
  private *drawn(i: number, s: Spot): Generator<Drawn & { shadow: number }> {
    for (const a of s.actors) {
      const b = this.bodies.get(`${i} ${a.key}`)!;
      if (b.wait > 0 && !b.a.after) continue;
      const k = a.size ?? 1, size = typeof k === "number" ? ([k, k, k] as const) : k, solid = solidOf(a.what);
      yield { solid, at: [b.x, b.y, b.z], size, tint: tintOf(a.color), shadow: (a.z ?? 0) > 1 ? 0 : solid.shadow * size[0] };
      if (a.holds) yield { solid: (THINGS[a.holds.shape] ?? THINGS[3]!).solid, at: [b.x + 0.19 * size[0], b.y + 0.19 * size[1], b.z + 0.42 * size[2]], size, tint: tintOf(COLORS[a.holds.color] ?? COLORS[0]!), shadow: 0 };
    }
  }

  draw(): void {
    const root = this.canvas.parentElement;
    if (!root) return;
    const W = root.clientWidth, H = root.clientHeight, ratio = Math.min(devicePixelRatio || 1, 2);
    const [w, h] = [Math.round(W * ratio), Math.round(H * ratio)];
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; this.canvas.style.width = `${W}px`; this.canvas.style.height = `${H}px`; }
    const base = root.getBoundingClientRect();
    const { gl, flat } = this;
    if (gl) { gl.disable(gl.SCISSOR_TEST); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST); }
    else if (flat) { flat.setTransform(1, 0, 0, 1, 0, 0); flat.clearRect(0, 0, w, h); }
    this.spots.forEach((s, i) => {
      const r = s.el.getBoundingClientRect(), c = (s.within ?? s.el).getBoundingClientRect();
      if (r.width === 0) return;
      const o = [r.left - base.left + s.x, r.top - base.top + s.y] as const;
      const clip = [Math.round((c.left - base.left) * ratio), Math.round((c.top - base.top) * ratio), Math.round(c.width * ratio), Math.round(c.height * ratio)] as const;
      const all = [...this.drawn(i, s)];
      const shadows: Drawn[] = all.filter((d) => d.shadow > 0).map((d) => ({ solid: DISC, at: [d.at[0] + 0.2 * d.size[0], d.at[1] - 0.02, (d.at[2] > 0.5 ? 0 : d.at[2]) + 0.002], size: [d.shadow * 1.15, d.shadow * 1.15, 1], tint: [0, 0, 0] }));
      for (const d of all) if (d.solid === SOLIDS.table && d.size[2] > 0.1) shadows.push({ solid: PLATE, at: [d.at[0] + 0.22, d.at[1] - 0.06, d.at[2] - 0.004], size: [d.size[0] + 0.06, d.size[1] + 0.14, 1], tint: [0, 0, 0] });
      if (gl) {
        gl.scissor(clip[0], h - clip[1] - clip[3], clip[2], clip[3]);
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(true);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.uniform2f(gl.getUniformLocation(this.program!, "view"), W, H);
        gl.uniform2f(gl.getUniformLocation(this.program!, "o"), o[0], o[1]);
        gl.uniform1f(gl.getUniformLocation(this.program!, "k"), s.scale);
        this.batch(gl, all, 1);
        gl.depthMask(false);
        this.batch(gl, shadows, 0.2);
      } else if (flat) {
        flat.save();
        flat.beginPath();
        flat.rect(...clip);
        flat.clip();
        flat.setTransform(ratio, 0, 0, ratio, 0, 0);
        for (const d of shadows) this.paint(flat, d, o, s.scale, 0.2);
        for (const d of all.sort((a, b) => a.at[0] + a.at[1] - b.at[0] - b.at[1])) this.paint(flat, d, o, s.scale, 1);
        flat.restore();
      }
    });
  }

  private mesh(gl: WebGL2RenderingContext, s: Solid): { vao: WebGLVertexArrayObject; n: number } {
    const kept = this.meshes.get(s);
    if (kept) return kept;
    const data = triangles(s.faces), vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    for (const [at, size, from] of [[0, 3, 0], [1, 1, 3], [2, 4, 4]] as const) { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, gl.FLOAT, false, 32, from * 4); }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.each);
    for (const [at, from] of [[3, 0], [4, 3], [5, 6]] as const) { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 3, gl.FLOAT, false, 36, from * 4); gl.vertexAttribDivisor(at, 1); }
    const made = { vao, n: data.length / 8 };
    this.meshes.set(s, made);
    return made;
  }
  private batch(gl: WebGL2RenderingContext, list: readonly Drawn[], alpha: number): void {
    gl.uniform1f(gl.getUniformLocation(this.program!, "a"), alpha);
    const by = new Map<Solid, Drawn[]>();
    for (const d of list) by.set(d.solid, [...(by.get(d.solid) ?? []), d]);
    for (const [solid, same] of by) {
      const m = this.mesh(gl, solid);
      gl.bindVertexArray(m.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.each);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(same.flatMap((d) => [...d.at, ...d.size, ...d.tint])), gl.DYNAMIC_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, m.n, same.length);
    }
  }
  private paint(c: CanvasRenderingContext2D, d: Drawn, o: readonly [number, number], k: number, alpha: number): void {
    const depth = (f: Face) => f.at.reduce((n, p) => n + p[0] + p[1] + p[2], 0) / f.at.length;
    c.globalAlpha = alpha;
    for (const f of [...d.solid.faces].sort((a, b) => depth(a) - depth(b))) {
      const col = `rgb(${(f.own ?? d.tint).map((v) => Math.min(255, Math.round(v * f.tone * 255))).join()})`;
      c.fillStyle = c.strokeStyle = col;
      c.lineWidth = 0.5;
      c.beginPath();
      for (const p of f.at) { const [x, y, z] = [d.at[0] + p[0] * d.size[0], d.at[1] + p[1] * d.size[1], d.at[2] + p[2] * d.size[2]]; c.lineTo(o[0] + (x - y) * C30 * k, o[1] + (x + y) * S30 * k - z * k); }
      c.closePath();
      c.fill();
      if (alpha === 1) c.stroke();
    }
    c.globalAlpha = 1;
  }
}
