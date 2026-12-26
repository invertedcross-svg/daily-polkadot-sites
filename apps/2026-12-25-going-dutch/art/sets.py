"""The five sets in the sample. Each entry is (file name, a function that builds the model)."""
import math, random
from kit import Model, cabin, flag, hull, rail, tyre

def model(name):
    def wrap(f): f.file = name; return f
    return wrap
pi = math.pi

# ------------------------------------------------------------------ Harbor boats, 24
def rowboat(name, side, rim="wood"):
    m = Model(name); f = hull(m, 2.5, 1.05, 0.48, side, "white", "deck", 0.6, 0.62, 0.35, 0.3, 0.26, rim)
    for x in (-0.7, 0.0, 0.62): m.box(x, 0, f+0.1, 0.24, 0.86 if x < 0.5 else 0.66, 0.06, "wood")
    for s in (-1, 1): m.pole((0.55, s*0.12, 0.42), (-0.95, s*0.36, 0.47), 0.03, "rope"); m.box(-1.05, s*0.38, 0.45, 0.42, 0.15, 0.03, "wood", rot=(0, 0, -s*0.16))
    return m
def dinghy(name):
    m = Model(name); f = hull(m, 2.3, 1.15, 0.5, "orange", "white", "grey", 1.0, 0.92, 0.25, 0.25, 0.2, "white")
    m.box(0.15, 0, f, 0.3, 0.85, 0.2, "white"); m.box(-1.28, 0, 0.3, 0.26, 0.26, 0.5, "black", 0.15); m.box(-1.28, 0, -0.35, 0.1, 0.1, 0.7, "steel"); m.pole((-1.15, 0, 0.68), (-0.75, 0.1, 0.7), 0.025, "black")
    return m
def canoe(name):
    m = Model(name); f = hull(m, 3.0, 0.72, 0.4, "green", "green", "wood", 0.2, 0.05, 0.7, 0.3, 0.2, "deck")
    for x in (-0.75, 0.75): m.box(x, 0, f+0.12, 0.2, 0.55, 0.04, "deck")
    m.pole((-0.5, 0.1, f+0.2), (0.7, -0.1, f+0.22), 0.025, "deck"); m.box(0.85, -0.12, f+0.2, 0.36, 0.14, 0.03, "red")
    return m
def trawler(name, side, house, L=3.9):
    m = Model(name); z = hull(m, L, 1.5, 0.85, side, "white", "deck", 1.2, 0.8, 0.55, 0.45)
    t = cabin(m, 0.35, z, 1.05, 0.98, 0.95, house, side if house != side else "white")
    m.pole((-0.35, 0, z), (-0.35, 0, z+2.0), 0.045, "wood"); m.pole((-0.35, 0, z+0.75), (-1.75, 0, z+1.55), 0.035, "wood"); m.pole((-0.35, 0, z+1.95), (-1.72, 0, z+1.52), 0.012, "black", 4); m.pole((-0.35, 0, z+1.95), (1.85, 0, z+0.45), 0.012, "black", 4)
    m.box(-1.2, 0.3, z, 0.55, 0.42, 0.24, "mustard"); m.cone(-1.25, -0.36, z, 0.22, 0.22, 0.2, "steel", 8); m.pole((0.5, 0.2, t), (0.5, 0.2, t+0.4), 0.05, "black")
    m.ring(0.35, -0.5, z+0.3, 0.13, 0.04, "orange", (pi/2, 0, 0))
    return m
def tug(name, side, funnel, old=False):
    m = Model(name); z = hull(m, 3.1, 1.6, 0.9, side, "black", "deck", 1.8, 0.85, 0.5, 0.45)
    t = cabin(m, 0.3, z, 1.35, 1.05, 0.62, "cream", "white", windows=3)
    if old:
        m.box(0.62, 0, t, 0.5, 0.72, 0.6, "wood", 0.05); m.box(0.88, 0, t+0.25, 0.04, 0.5, 0.24, "glass"); m.box(0.62, 0, t+0.6, 0.62, 0.84, 0.08, "white")
        m.cone(-0.1, 0, t, 0.21, 0.19, 1.0, funnel, 9); m.cone(-0.1, 0, t+1.0, 0.23, 0.23, 0.16, "black", 9); m.cone(-0.1, 0, t+0.62, 0.215, 0.215, 0.14, "white", 9)
    else:
        t2 = cabin(m, 0.42, t, 0.75, 0.82, 0.55, "white", side, windows=1)
        for s in (-1, 1): m.cone(-0.3, s*0.3, t, 0.12, 0.11, 0.62, funnel, 8); m.cone(-0.3, s*0.3, t+0.62, 0.13, 0.13, 0.1, "black", 8)
        m.pole((0.4, 0, t2), (0.4, 0, t2+0.6), 0.03, "white")
    for x in (-0.95, -0.35, 0.25, 0.85):
        for s in (-1, 1): tyre(m, x, s*(0.83 if x < 0.6 else 0.78), 0.5)
    m.cone(1.72, 0, 0.75, 0.2, 0.2, 0.34, "black", 8); m.cone(-1.05, 0, z, 0.1, 0.14, 0.3, "steel", 8)
    return m
def lobster(name, side):
    m = Model(name); z = hull(m, 3.4, 1.35, 0.7, side, "white", "grey", 1.1, 0.88, 0.6, 0.4, 0.12)
    cabin(m, 0.75, z, 0.75, 0.95, 0.7, "white", "white", windows=1); m.box(0.05, 0, z+0.79, 1.1, 1.05, 0.07, side)
    for s in (-1, 1): m.pole((-0.42, s*0.45, z), (-0.42, s*0.45, z+0.8), 0.03, "white")
    for i, (x, y, h) in enumerate([(-1.15, 0.25, 0), (-1.15, -0.25, 0), (-1.15, 0, 0.28)]): pot(m, x, y, z+h)
    flag(m, -0.35, 0, z+0.84, "red")
    return m
def pot(m, x, y, z, s=1.0):
    m.box(x, y, z, 0.5*s, 0.4*s, 0.25*s, "mustard"); 
    for k in (-1, 0, 1): m.box(x+k*0.17*s, y, z-0.005, 0.05*s, 0.43*s, 0.275*s, "darkwood")
def sloop(name, side, sail, gaff=False):
    m = Model(name); z = hull(m, 3.1, 1.05, 0.55, side, "white", "deck", 0.7, 0.62, 0.35, 0.8)
    m.box(0.05, 0, z, 0.95, 0.62, 0.24, "white", 0.12); m.box(0.05, 0, z+0.07, 0.6, 0.6, 0.1, "glass")
    top = 3.0 if not gaff else 2.35
    m.pole((0.35, 0, z), (0.35, 0, z+top), 0.045, "wood"); m.pole((0.35, 0, z+0.45), (-1.35, 0, z+0.42), 0.035, "wood")
    if gaff: m.sheet([(0.29, 0, z+0.5), (0.29, 0.0, z+1.75), (-0.75, 0.1, z+2.45), (-1.3, 0.06, z+0.5)], sail); m.pole((0.33, 0, z+1.75), (-0.8, 0.1, z+2.52), 0.03, "wood")
    else: m.sheet([(0.29, 0, z+0.5), (0.29, 0, z+2.9), (-0.55, 0.12, z+1.55), (-1.3, 0.06, z+0.5)], sail)
    m.sheet([(0.42, 0, z+(2.5 if not gaff else 2.1)), (0.5, 0.12, z+0.4), (1.6, 0, z+0.25)], "white" if sail != "white" else sail)
    m.box(-1.62, 0, -0.2, 0.12, 0.05, 0.7, "wood")
    return m
def catboat(name):
    m = Model(name); z = hull(m, 2.2, 1.1, 0.5, "pink", "white", "deck", 1.1, 0.8, 0.3, 0.4, 0.15)
    m.pole((0.7, 0, z), (0.7, 0, z+2.1), 0.04, "wood"); m.pole((0.7, 0, z+0.45), (-1.0, 0, z+0.45), 0.03, "wood")
    m.sheet([(0.64, 0, z+0.5), (0.64, 0, z+2.05), (-0.95, 0.08, z+0.5)], "sail"); m.sheet([(0.64, 0.03, z+1.15), (0.64, 0.03, z+1.45), (-0.33, 0.08, z+1.12), (-0.62, 0.09, z+0.82)], "red", 0.045)
    return m
def ferry(name):
    m = Model(name); z = hull(m, 4.6, 1.95, 0.85, "teal", "white", "grey", 2.2, 0.95, 0.12, 0.35)
    t = cabin(m, -0.1, z, 3.2, 1.6, 0.68, "white", "cream", windows=6, front=False); t = cabin(m, -0.1, t, 2.5, 1.3, 0.55, "white", "teal", windows=5, front=False)
    cabin(m, 0.7, t, 0.6, 0.9, 0.42, "white", "white", windows=1); m.cone(-0.7, 0, t, 0.24, 0.21, 0.62, "mustard", 9); m.cone(-0.7, 0, t+0.62, 0.23, 0.23, 0.1, "black", 9)
    for s in (-1, 1): m.box(-0.35, s*0.72, 1.55, 0.5, 0.2, 0.18, "orange", 0.2)
    return m
def barge(name, load):
    m = Model(name); m.box(0, 0, -0.2, 4.4, 1.7, 0.72, "navy", -0.03); m.box(0, 0, 0.52, 4.55, 1.78, 0.09, "steel"); m.box(0.35, 0, 0.61, 3.3, 1.4, 0.1, "black")
    if load == "boxes":
        for i, c in enumerate(["red", "mustard", "teal", "orange", "sky", "cream"]): m.box(-0.75+(i % 3)*1.05, 0.36*(1 if i < 3 else -1), 0.68, 0.98, 0.64, 0.6, c)
        m.box(-0.75, 0.36, 1.28, 0.98, 0.64, 0.6, "navy"); m.box(0.3, -0.36, 1.28, 0.98, 0.64, 0.6, "red")
    else:
        for x, r, h in ((-0.5, 0.75, 0.75), (0.55, 0.85, 0.95), (1.4, 0.55, 0.55)): m.cone(x, 0, 0.68, r, 0.08, h, "rope", 9)
    cabin(m, -1.75, 0.61, 0.6, 0.9, 0.7, "white", "red", windows=1); return m
def houseboat(name):
    m = Model(name); m.box(0, 0, -0.18, 3.6, 1.55, 0.55, "darkwood"); m.box(0, 0, 0.37, 3.75, 1.7, 0.08, "deck")
    m.box(-0.2, 0, 0.45, 2.5, 1.25, 0.85, "sky"); 
    m.mesh([(-1.32, -0.75, 0), (1.32, -0.75, 0), (1.32, 0.75, 0), (-1.32, 0.75, 0), (-1.32, 0, 0.55), (1.32, 0, 0.55)], [(0, 1, 5, 4), (2, 3, 4, 5), (0, 4, 3), (1, 2, 5), (0, 3, 2, 1)], "red", (-0.2, 0, 1.3))
    for x in (-0.95, 0.4):
        for s in (-1, 1): m.box(x, s*0.625, 0.75, 0.42, 0.05, 0.36, "white"); m.box(x, s*0.64, 0.79, 0.32, 0.05, 0.28, "glass")
    for s in (-1, 1): m.box(-0.28, s*0.63, 0.45, 0.36, 0.05, 0.66, "mustard")
    m.box(-0.95, 0.2, 1.5, 0.22, 0.22, 0.6, "tan"); 
    for x in (1.3, 1.62): m.cone(x, 0.45, 0.45, 0.13, 0.17, 0.2, "tan", 8); m.cone(x, 0.45, 0.6, 0.2, 0, 0.42, "green", 7)
    return m
def speedboat(name, side, stripe):
    m = Model(name); z = hull(m, 3.0, 1.1, 0.5, side, stripe, "white", 1.0, 0.9, 0.12, 0.3, 0.05, "white")
    m.box(0.35, 0, z, 0.1, 0.85, 0.3, "glass", 0.1, 0.14); m.box(-0.35, 0, z, 0.35, 0.8, 0.22, "tan"); m.box(-0.5, 0, z, 0.1, 0.8, 0.4, "tan"); m.box(-1.55, 0, 0.25, 0.3, 0.32, 0.5, "black", 0.2); m.box(-1.55, 0, -0.3, 0.1, 0.1, 0.6, "steel")
    return m
def pilot(name, side, word, blue):
    m = Model(name); z = hull(m, 3.6, 1.3, 0.75, side, word, "grey", 1.3, 0.88, 0.4, 0.4)
    t = cabin(m, 0.1, z, 1.35, 0.95, 0.68, "white", word, windows=2, lean=0.12); m.box(-0.05, 0, t, 0.12, 0.7, 0.1, "steel"); m.box(0, 0.22, t+0.1, 0.14, 0.18, 0.12, blue); m.box(0, -0.22, t+0.1, 0.14, 0.18, 0.12, blue)
    m.pole((-0.35, 0, t), (-0.45, 0, t+0.75), 0.025, "white"); rail(m, [0.95, 1.3, 1.6], 0.28, z+0.1, 0.34); rail(m, [0.95, 1.3, 1.6], -0.28, z+0.1, 0.34); m.ring(-0.95, 0.0, z+0.05, 0.2, 0.07, "orange")
    return m
def fireboat(name):
    m = Model(name); z = hull(m, 3.8, 1.5, 0.85, "red", "white", "grey", 1.4, 0.85, 0.4, 0.4)
    t = cabin(m, 0.1, z, 1.3, 1.05, 0.7, "white", "red", windows=2); cabin(m, 0.25, t, 0.7, 0.8, 0.45, "white", "white", windows=1)
    for x in (1.25, -1.2): m.cone(x, 0, z, 0.16, 0.12, 0.3, "steel", 8); m.pole((x, 0, z+0.3), (x+0.42, 0, z+0.62), 0.06, "mustard")
    m.pole((-0.75, 0, z), (-0.75, 0, z+1.7), 0.06, "steel"); m.pole((-0.75, 0, z+1.7), (-0.3, 0, z+1.85), 0.05, "mustard")
    return m
def crabber(name):
    m = Model(name); z = hull(m, 4.2, 1.6, 0.95, "mustard", "navy", "grey", 1.3, 0.85, 0.6, 0.45)
    t = cabin(m, 1.0, z, 0.9, 1.15, 0.6, "white", "white", windows=1); cabin(m, 1.05, t, 0.65, 0.95, 0.5, "white", "navy", windows=1)
    for i in range(3):
        for j in (-1, 1): pot(m, -0.05-i*0.62, j*0.3, z, 1.15)
    for i in range(2): pot(m, -0.35-i*0.62, 0.05, z+0.29, 1.15)
    m.pole((0.4, 0, z), (0.4, 0, z+1.9), 0.05, "steel"); m.pole((0.4, 0, z+1.2), (-0.9, 0.3, z+1.85), 0.04, "steel"); return m
def catamaran(name):
    m = Model(name)
    for s in (-1, 1): z = hull(m, 3.2, 0.42, 0.55, "white", "sky", "white", 0.6, 0.6, 0.25, 0.4, y=s*0.62, rim="white")
    m.box(-0.15, 0, z, 1.7, 1.3, 0.09, "sky"); m.box(0.72, 0, z+0.02, 0.8, 1.0, 0.03, "rope"); m.box(-0.3, 0, z+0.09, 0.85, 0.85, 0.3, "white", 0.15)
    m.pole((0.55, 0, z), (0.55, 0, z+2.8), 0.045, "steel"); m.pole((0.55, 0, z+0.6), (-1.15, 0, z+0.6), 0.03, "steel"); m.sheet([(0.49, 0, z+0.66), (0.49, 0, z+2.75), (-0.35, 0.12, z+1.7), (-1.1, 0.06, z+0.66)], "mustard"); return m
def raft(name):
    m = Model(name)
    for i in range(6): m.pole((-1.0-0.08*(i % 2), -0.65+i*0.26, 0.05), (1.0+0.1*((i+1) % 2), -0.65+i*0.26, 0.05), 0.135, "wood" if i % 2 else "deck", 7)
    for x in (-0.65, 0.65): m.box(x, 0, 0.17, 0.12, 1.55, 0.07, "darkwood")
    m.pole((0, 0, 0.1), (0, 0, 1.9), 0.04, "darkwood"); m.pole((0, -0.6, 1.7), (0, 0.6, 1.7), 0.03, "darkwood"); m.sheet([(0.03, -0.55, 1.68), (0.03, 0.55, 1.68), (0.16, 0.5, 0.75), (0.16, -0.5, 0.75)], "sail"); m.box(-0.6, 0.3, 0.24, 0.3, 0.3, 0.26, "mustard"); return m
def shrimper(name):
    m = trawler(name, "teal", "white", 4.2); z = 0.77
    for s in (-1, 1): m.pole((-0.35, s*0.1, z+0.7), (-0.5, s*1.35, z+1.9), 0.035, "wood"); m.sheet([(-0.5, s*1.3, z+1.82), (-0.42, s*0.55, z+1.15), (-0.5, s*0.95, z+0.35)], "rope", 0.03)
    return m
def paddler(name):
    m = Model(name); z = hull(m, 3.9, 1.35, 0.55, "red", "white", "deck", 1.4, 0.95, 0.15, 0.35)
    t = cabin(m, 0.15, z, 2.3, 1.0, 0.55, "cream", "white", windows=5, front=False); t = cabin(m, 0.3, t, 1.5, 0.8, 0.45, "cream", "red", windows=3, front=False)
    for s in (-1, 1): m.cone(0.85, s*0.22, t, 0.09, 0.08, 0.75, "black", 8)
    for k in range(4): m.box(-2.12, 0, 0.42, 0.95, 0.95, 0.06, "mustard", rot=(0, k*pi/4, 0))
    for s in (-1, 1): m.ring(-2.12, s*0.5, 0.42, 0.45, 0.04, "red", (pi/2, 0, 0), 12, 4)
    return m
BOATS = [
    ("tug-red.glb", lambda n: tug(n, "red", "mustard")), ("trawler-blue.glb", lambda n: trawler(n, "navy", "white")), ("sloop-white.glb", lambda n: sloop(n, "navy", "white")),
    ("ferry.glb", ferry), ("lobster-boat.glb", lambda n: lobster(n, "green")), ("rowboat-teal.glb", lambda n: rowboat(n, "teal")),
    ("gaff-sail.glb", lambda n: sloop(n, "darkwood", "tan", True)), ("crab-boat.glb", crabber), ("barge-boxes.glb", lambda n: barge(n, "boxes")), ("houseboat.glb", houseboat),
    ("tug-old.glb", lambda n: tug(n, "green", "red", True)), ("trawler-red.glb", lambda n: trawler(n, "red", "cream", 3.6)), ("fire-boat.glb", fireboat), ("speedboat.glb", lambda n: speedboat(n, "navy", "red")),
    ("catamaran.glb", catamaran), ("pilot-boat.glb", lambda n: pilot(n, "navy", "orange", "mustard")), ("shrimp-boat.glb", shrimper), ("paddle-boat.glb", paddler),
    ("barge-sand.glb", lambda n: barge(n, "sand")), ("patrol-boat.glb", lambda n: pilot(n, "steel", "navy", "sky")), ("catboat.glb", catboat), ("raft.glb", raft),
    ("canoe.glb", canoe), ("dinghy.glb", dinghy),
]

# ------------------------------------------------------------------ Pines, 30
def pine(name, seed):
    r = random.Random(seed); m = Model(name); k = seed % 6; h = r.uniform(1.4, 3.4); greens = ["#2f6b4f", "#3f7f55", "#5a9560", "#27574a", "#7aa765"]
    if k == 5:  # a bare or broken one
        m.cone(0, 0, 0, 0.13, 0.05, h, "darkwood", 7)
        for i in range(6): a = r.uniform(0, 2*pi); z = h*(0.35+i*0.1); m.pole((0, 0, z), (math.cos(a)*0.5, math.sin(a)*0.5, z+0.25), 0.03, "darkwood")
        return m
    t = h*r.uniform(0.12, 0.25); m.cone(0, 0, 0, 0.12, 0.09, t+0.2, "darkwood", 7); n = 3+k % 3; w = h*r.uniform(0.2, 0.34); z = t; g = r.randrange(5)
    for i in range(n):
        q = (h-t)/(n-0.9*(n-1)/2)*(1-i*0.12); o = m.cone(r.uniform(-.03, .03), r.uniform(-.03, .03), z, w*(1-i/(n+0.6)), 0, q, greens[(g+i) % 5] if k == 3 else greens[g], 8, (r.uniform(-.05, .05), r.uniform(-.05, .05), r.uniform(0, 1))); z += q*0.52
        if k == 4: m.cone(0, 0, z+q*0.18, w*(1-i/(n+0.6))*0.36, 0, q*0.32, "white", 8)
    return m
PINES = [(f"pine-{i+1:02d}.glb", (lambda s: lambda n: pine(n, s))(i)) for i in range(30)]

# ------------------------------------------------------------------ Night market, 18
def stall(name, a, b, goods):
    m = Model(name); m.box(0, 0, 0, 1.9, 0.7, 0.75, "wood"); m.box(0, 0, 0.75, 2.05, 0.85, 0.07, "darkwood")
    for x in (-0.95, 0.95):
        for y in (-0.35, 0.75): m.pole((x, y, 0), (x, y, 1.95 if y < 0 else 2.3), 0.04, "darkwood")
    for i in range(8):
        x = -1.05+i*0.3; m.mesh([(x, -0.85, 1.72), (x+0.3, -0.85, 1.72), (x+0.3, 0.85, 2.42), (x, 0.85, 2.42), (x, -0.85, 1.5), (x+0.15, -0.85, 1.42), (x+0.3, -0.85, 1.5)], [(0, 1, 2, 3), (3, 2, 1, 0), (0, 4, 5, 6, 1), (1, 6, 5, 4, 0)], a if i % 2 else b)
    for i in range(5):
        x = -0.75+i*0.375
        if goods == "fruit": m.box(x, 0, 0.82, 0.33, 0.6, 0.1, "deck"); [m.cone(x-0.08+0.16*(j % 2), -0.18+0.17*(j//2), 0.9, 0.085, 0.05, 0.12, ["red", "orange", "green", "mustard", "pink"][i], 7) for j in range(6)]
        elif goods == "pots": m.cone(x, 0, 0.82, 0.12, 0.15, 0.24, ["steel", "tan", "steel", "tan", "steel"][i], 9)
        else: m.box(x, 0, 0.82, 0.24, 0.4, 0.12+0.06*(i % 3), ["sky", "pink", "mustard", "teal", "red"][i])
    for x in (-0.6, 0, 0.6): m.pole((x, -0.75, 1.5), (x, -0.75, 1.75), 0.012, "black", 4); m.cone(x, -0.75, 1.3, 0.09, 0.09, 0.2, "yellow", 8)
    return m
def small(name, k):
    m = Model(name)
    if k == 0: [m.cone(0, 0, 0.1+i*0.12, r, r2, 0.12, "red", 10) for i, (r, r2) in enumerate([(0.12, 0.26), (0.26, 0.3), (0.3, 0.26), (0.26, 0.12)])]; m.cone(0, 0, 0.58, 0.1, 0.1, 0.06, "black", 8); m.cone(0, 0, 0.04, 0.1, 0.1, 0.06, "black", 8)
    if k == 1: m.cone(0, 0, 0, 0.3, 0.3, 0.05, "wood", 10); [m.pole((0.2*math.cos(a), 0.2*math.sin(a), 0), (0.12*math.cos(a), 0.12*math.sin(a), 0.5), 0.03, "darkwood") for a in (0.5, 2.6, 4.7)]; m.cone(0, 0, 0.5, 0.24, 0.24, 0.06, "red", 10)
    if k == 2: m.box(0, 0, 0.6, 1.2, 0.7, 0.06, "wood"); [m.pole((x, y, 0), (x, y, 0.6), 0.04, "darkwood") for x in (-.5, .5) for y in (-.27, .27)]; m.cone(-0.2, 0, 0.66, 0.16, 0.2, 0.12, "white", 10); m.cone(0.25, 0.1, 0.66, 0.06, 0.05, 0.2, "teal", 8)
    if k == 3: m.pole((0, 0, 0), (0, 0, 2.4), 0.05, "darkwood"); m.pole((0, 0, 2.3), (0.6, 0, 2.3), 0.03, "darkwood"); m.cone(0.55, 0, 1.9, 0.14, 0.14, 0.3, "yellow", 8)
    if k == 4: m.box(0, 0, 0.35, 1.3, 0.75, 0.5, "teal"); [m.ring(x, 0.42, 0.28, 0.26, 0.04, "black", (pi/2, 0, 0), 12, 4) for x in (-0.35, 0.4)]; m.pole((0.65, 0.3, 0.7), (1.15, 0.3, 0.85), 0.03, "darkwood"); m.pole((0, 0, 0.8), (0, 0, 1.6), 0.03, "darkwood"); m.cone(0, 0, 1.45, 0.95, 0, 0.35, "mustard", 9)
    if k == 5: m.box(0, 0, 0, 0.6, 0.45, 0.4, "deck"); m.box(0.1, 0.05, 0.4, 0.5, 0.4, 0.3, "wood")
    if k == 6: m.cone(0, 0, 0, 0.2, 0.26, 0.4, "wood", 9); m.cone(0, 0, 0.12, 0.245, 0.25, 0.06, "steel", 9); m.cone(0, 0, 0.4, 0.23, 0.23, 0.02, "sky", 9)
    if k == 7: m.box(0, 0, 0, 0.08, 0.6, 0.9, "darkwood", rot=(0, 0.2, 0)); m.box(0.05, 0, 0.12, 0.05, 0.5, 0.65, "black", rot=(0, 0.2, 0))
    if k == 8: [m.pole((i*0.35-1.4, 0, 1.8-0.35*math.sin(pi*i/8)), ((i+1)*0.35-1.4, 0, 1.8-0.35*math.sin(pi*(i+1)/8)), 0.015, "black", 4) for i in range(8)]; [m.cone(i*0.35-1.4, 0, 1.66-0.35*math.sin(pi*i/8), 0.06, 0.06, 0.12, ["yellow", "red", "sky"][i % 3], 7) for i in range(1, 8)]; [m.pole((x, 0, 0), (x, 0, 1.85), 0.04, "darkwood") for x in (-1.4, 1.4)]
    return m
MARKET = [(f"stall-{g}-{i+1}.glb", (lambda a, b, g: lambda n: stall(n, a, b, g))(a, b, g)) for i, (a, b, g) in enumerate([("red", "white", "fruit"), ("navy", "cream", "pots"), ("mustard", "white", "cloth"), ("teal", "cream", "fruit"), ("orange", "white", "pots"), ("pink", "white", "cloth"), ("green", "cream", "fruit"), ("sky", "white", "pots"), ("red", "mustard", "cloth")])]
MARKET += [(f, (lambda k: lambda n: small(n, k))(k)) for k, f in enumerate(["lantern.glb", "stool.glb", "table.glb", "lamp-post.glb", "cart.glb", "crates.glb", "bucket.glb", "board.glb", "string-lights.glb"])]

# ------------------------------------------------------------------ Road signs, 12
def sign(name, k):
    m = Model(name); m.pole((0, 0, 0), (0, 0, 2.0), 0.05, "steel"); y = -0.07
    c = lambda n, r, a=0: [(r*math.cos(2*pi*i/n+a), y, 1.75+r*math.sin(2*pi*i/n+a)) for i in range(n)]
    shape, edge, face = [("tri", "red", "white"), ("round", "red", "white"), ("oct", "red", "red"), ("round", "navy", "navy"), ("dia", "black", "yellow"), ("sq", "navy", "navy")][k % 6]
    n, r, a = {"tri": (3, 0.55, pi/2), "round": (14, 0.42, 0), "oct": (8, 0.45, pi/8), "dia": (4, 0.52, 0), "sq": (4, 0.55, pi/4)}[shape]
    m.sheet(c(n, r, a), edge, 0.05); y = -0.105; m.sheet(c(n, r*(0.76 if edge != face else 0.93), a), face, 0.03); y = -0.13
    q = lambda x1, z1, x2, z2, col: m.sheet([(x1, y, z1), (x2, y, z1), (x2, y, z2), (x1, y, z2)], col, 0.02)
    ink = "white" if face in ("red", "navy") else "black"
    if k in (0, 2): q(-0.04, 1.68, 0.04, 1.92, ink) if k == 0 else q(-0.26, 1.69, 0.26, 1.81, ink)
    elif k in (1, 7): q(-0.2, 1.7, 0.2, 1.8, "black")
    elif k in (3, 5, 9, 11): q(-0.045, 1.52, 0.045, 1.775, ink); m.sheet([(-0.15, y, 1.78), (0.15, y, 1.78), (0, y, 1.98)], ink, 0.02)
    elif k in (4, 10): m.sheet([(-0.1, y, 1.55), (0, y, 1.55), (0.16, y, 1.92), (0.06, y, 1.92)], ink, 0.02)
    elif k == 6: q(-0.12, 1.62, -0.04, 1.86, ink); q(0.04, 1.62, 0.12, 1.86, ink)
    else: q(-0.05, 1.5, 0.05, 2.0, ink); q(-0.22, 1.7, -0.052, 1.8, ink); q(0.052, 1.7, 0.22, 1.8, ink)
    return m
SIGNS = [(f"sign-{i+1:02d}.glb", (lambda s: lambda n: sign(n, s))(i)) for i in range(12)]

# ------------------------------------------------------------------ Stone walls, 16
def wall(name, k):
    r = random.Random(40+k); m = Model(name); L = [1.2, 2.0, 2.8, 2.0][k % 4]; rows = [2, 3, 4, 3][(k//4) % 4]; kind = k//4
    for j in range(rows):
        x = -L/2+(0 if j % 2 else -0.05)
        while x < L/2-0.08:
            w = min(r.uniform(0.28, 0.52), L/2-x)
            if L/2-x-w < 0.14: w = L/2-x
            if kind == 3 and x+w > L/2-(j+1)*L/5: break
            if not (kind == 2 and abs(x+w/2) < 0.42 and j < rows-1): m.box(x+w/2, r.uniform(-.02, .02), j*0.3, w-0.03, 0.42-j*0.02, 0.28, r.choice(["stone", "stone", "stone2", "stone3"]), 0.07)
            x += w
    if kind != 3:
        for i in range(int(L/0.4)): m.box(-L/2+0.2+i*0.4, 0, rows*0.3, 0.36, 0.46, 0.13, "stone3" if i % 3 else "moss", 0.12)
    return m
WALLS = [(f"wall-{i+1:02d}.glb", (lambda s: lambda n: wall(n, s))(i)) for i in range(16)]

SETS = {"harbor-boats": BOATS, "pines": PINES, "night-market": MARKET, "road-signs": SIGNS, "stone-walls": WALLS}
