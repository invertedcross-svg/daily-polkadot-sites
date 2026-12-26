"""Shapes for the sample's sets. Every model is built from code here: hulls, boxes, poles and cones,
flat shaded, one material per colour, so a whole set fits together."""
import math, random
import bpy

PAL = {}
def mat(name):
    """A plain paint. Names are 'red' or a hex value."""
    if name in PAL: return PAL[name]
    h = NAMED.get(name, name).lstrip("#")
    c = [((int(h[i:i+2], 16) / 255 + 0.055) / 1.055) ** 2.4 if int(h[i:i+2], 16) > 10 else int(h[i:i+2], 16) / 255 / 12.92 for i in (0, 2, 4)]
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*c, 1); b.inputs["Roughness"].default_value = 0.72
    m.diffuse_color = (*c, 1)
    PAL[name] = m
    return m
NAMED = {
    "red": "#d8432f", "navy": "#26436b", "teal": "#2f8f83", "mustard": "#e8a92c", "cream": "#f4ead2", "white": "#fbf8f0",
    "wood": "#b97a45", "darkwood": "#7a4a2b", "deck": "#d9a468", "glass": "#2c4a58", "black": "#2d2b2e", "grey": "#9aa3a5",
    "steel": "#6d787d", "orange": "#ef7c32", "green": "#4c8a4a", "pink": "#ec8f9d", "sky": "#7fc0d8", "sail": "#f7efdd", "tan": "#c8623a",
    "rope": "#d8bd86", "stone": "#a9a69c", "stone2": "#8f8d86", "stone3": "#c0bcae", "moss": "#7f9a55", "yellow": "#f3c93f",
}

class Model:
    """Collects parts, then joins them into one object standing at the origin, bow along +x."""
    def __init__(self, name): self.name, self.parts = name, []
    def mesh(self, verts, faces, colour, at=(0, 0, 0), rot=(0, 0, 0), cols=None):
        me = bpy.data.meshes.new(self.name); me.from_pydata(verts, [], faces); me.validate()
        names = [colour] + sorted(set(cols or []) - {colour})
        for n in names: me.materials.append(mat(n))
        if cols:
            for p, c in zip(me.polygons, cols): p.material_index = names.index(c)
        o = bpy.data.objects.new(self.name, me); bpy.context.scene.collection.objects.link(o)
        o.location, o.rotation_euler = at, rot
        self.parts.append(o); return o
    def box(self, x, y, z, l, w, h, colour, taper=0.0, lean=0.0, rot=(0, 0, 0)):
        """A box standing on z, centred on x and y. `taper` narrows the top, `lean` slides it back."""
        a, b, t = l / 2, w / 2, 1 - taper
        v = [(-a, -b, 0), (a, -b, 0), (a, b, 0), (-a, b, 0), (-a*t-lean, -b*t, h), (a*t-lean, -b*t, h), (a*t-lean, b*t, h), (-a*t-lean, b*t, h)]
        return self.mesh(v, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], colour, (x, y, z), rot)
    def cone(self, x, y, z, r1, r2, h, colour, n=8, rot=(0, 0, 0)):
        v = [(r1*math.cos(2*math.pi*i/n), r1*math.sin(2*math.pi*i/n), 0) for i in range(n)]
        if r2 > 1e-6:
            v += [(r2*math.cos(2*math.pi*i/n), r2*math.sin(2*math.pi*i/n), h) for i in range(n)]
            f = [(i, (i+1) % n, n+(i+1) % n, n+i) for i in range(n)] + [tuple(range(n-1, -1, -1)), tuple(range(n, 2*n))]
        else:
            v += [(0, 0, h)]; f = [(i, (i+1) % n, n) for i in range(n)] + [tuple(range(n-1, -1, -1))]
        return self.mesh(v, f, colour, (x, y, z), rot)
    def pole(self, a, b, r, colour, n=6):
        """A round bar between two points."""
        from mathutils import Vector
        a, b = Vector(a), Vector(b); d = b - a
        o = self.cone(0, 0, 0, r, r, d.length, colour, n)
        o.rotation_mode = "QUATERNION"; o.rotation_quaternion = d.to_track_quat("Z", "Y"); o.location = a
        return o
    def ring(self, x, y, z, r, t, colour, rot=(0, 0, 0), n=10, k=5):
        v, f = [], []
        for i in range(n):
            a = 2*math.pi*i/n
            for j in range(k):
                b = 2*math.pi*j/k; q = r + t*math.cos(b); v.append((q*math.cos(a), q*math.sin(a), t*math.sin(b)))
        for i in range(n):
            for j in range(k): f.append((i*k+j, ((i+1) % n)*k+j, ((i+1) % n)*k+(j+1) % k, i*k+(j+1) % k))
        return self.mesh(v, f, colour, (x, y, z), rot)
    def sheet(self, pts, colour, t=0.03):
        """A flat sheet through points, given a little thickness: sails, flags, signs."""
        from mathutils import Vector
        p = [Vector(q) for q in pts]; n = (p[1]-p[0]).cross(p[2]-p[0]).normalized()*t
        k = len(p); v = [tuple(q+n/2) for q in p] + [tuple(q-n/2) for q in p]
        f = [tuple(range(k)), tuple(range(2*k-1, k-1, -1))] + [((i+1) % k, i, k+i, k+(i+1) % k) for i in range(k)]
        return self.mesh(v, f, colour)
    def done(self):
        for o in bpy.context.selected_objects: o.select_set(False)
        for o in self.parts: o.select_set(True)
        bpy.context.view_layer.objects.active = self.parts[0]
        if len(self.parts) > 1: bpy.ops.object.join()
        o = bpy.context.view_layer.objects.active
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        o.name = o.data.name = self.name
        return o

def hull(m, L, B, H, side, band=None, deck="deck", bow=1.0, stern=0.75, sheer=0.35, depth=0.45, open_=0.0, rim="wood", y=0.0, n=9):
    """A boat's body from stations along its length. Water is at z = 0. `open_` sinks the floor below the rim."""
    st = []
    for i in range(n):
        t = i/(n-1); x = (t-0.5)*L
        full = min(1.0, (stern + (1-stern)*min(1, t/0.35))) if t < 0.35 else 1.0
        if t > 0.5: full = max(0.0, 1 - ((t-0.5)/0.5)**(1.6+bow))
        b = max(B/2*full, 0.012*B); top = H*(1 + sheer*((2*t-1)**2 if t > 0.5 else 0.45*(1-2*t)**2)); keel = -depth*H*(1 - max(0, (t-0.72)/0.28)**2*0.9)
        lean = 0.10*L*max(0, (t-0.55)/0.45)**2
        st.append((x, b, top, keel, lean))
    v, f, c = [], [], []
    rows = 6
    for x, b, top, keel, lean in st:
        mid = top*0.62
        for s in (-1, 1):
            v += [(x-lean*0.4, 0, keel), (x-lean*0.25, s*b*0.72, keel*0.45), (x+lean*0.35, s*b*0.94, mid), (x+lean*0.5, s*b, top), (x+lean*0.42, s*b*0.86, top), (x+lean*0.42, s*b*0.84, top-0.10*H-open_)]
    w = rows*2
    paint = [side, side, band or side, rim, rim if not open_ else rim, None]
    for i in range(n-1):
        for k, s in enumerate((-1, 1)):
            for r in range(rows-1):
                a, b_, c_, d = i*w+k*rows+r, (i+1)*w+k*rows+r, (i+1)*w+k*rows+r+1, i*w+k*rows+r+1
                f.append((a, b_, c_, d) if s < 0 else (d, c_, b_, a)); c.append(paint[r])
        a, b_ = i*w+rows-1, (i+1)*w+rows-1
        f.append((a, b_, b_+rows, a+rows)); c.append(deck)
    # The stern, flat, and the two rims across it.
    q = [0, 1, 2, 3, 3+rows, 2+rows, 1+rows]
    f.append(tuple(q)); c.append(side); f.append((3, 4, 4+rows, 3+rows)); c.append(rim); f.append((4, 5, 5+rows, 4+rows)); c.append(rim)
    e = (n-1)*w
    f.append(tuple(e+j for j in reversed(q))); c.append(side)
    m.mesh(v, f, side, (0, y, 0), cols=c)
    return H*0.9 - open_

def cabin(m, x, z, l, w, h, colour, roof="white", glass="glass", taper=0.06, lean=0.0, windows=2, over=0.12, front=True):
    m.box(x, 0, z, l, w, h, colour, taper, lean)
    gz, gh = z+h*0.45, h*0.36
    for i in range(windows):
        gx = x + (i-(windows-1)/2)*l/windows - lean*0.6
        for s in (-1, 1): m.box(gx, s*(w/2-taper*w*0.32), gz, l/windows*0.62, 0.05, gh, glass)
    if front: m.box(x+l/2-taper*l*0.32-lean*0.6, 0, gz, 0.05, w*0.74, gh, glass)
    m.box(x-lean, 0, z+h, l+over, w+over, 0.09, roof)
    return z+h+0.09

def tyre(m, x, y, z, r=0.17): m.ring(x, y, z, r, 0.065, "black", (math.pi/2, 0, 0), 9, 5)
def rail(m, xs, y, z, h, colour="white"):
    for x in xs: m.pole((x, y, z), (x, y, z+h), 0.022, colour, 5)
    m.pole((xs[0], y, z+h), (xs[-1], y, z+h), 0.022, colour, 5)
def flag(m, x, y, z, colour, h=0.55, s=0.34):
    m.pole((x, y, z), (x, y, z+h), 0.02, "white", 5); m.sheet([(x, y, z+h), (x-s, y, z+h-s*0.3), (x, y, z+h-s*0.6)], colour, 0.02)
