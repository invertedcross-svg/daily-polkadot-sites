"""Builds every model in sets.py, writes each as a GLB file, and takes one picture of each set.

    python make.py <set> <folder for the GLB files> <picture.png> [samples] [tile]

With "tile" the picture shows two or three of the models, for the small square on the board.

Needs Blender's Python module (pip install bpy). seal.mjs then packs the files as the site's parcels."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
import numpy as np
from sets import SETS

name, out, picture = sys.argv[1:4]
samples = int(sys.argv[4]) if len(sys.argv) > 4 else 64
os.makedirs(out, exist_ok=True)
SCALE = {"harbor-boats": 1.0, "pines": 1.0, "night-market": 1.0, "road-signs": 1.0, "stone-walls": 1.0}
# How each set stands for its picture: rows of model numbers from the back, the gap, and the turn.
STAND = {
    "harbor-boats": ([[8, 3, 17, 18], [6, 7, 9, 16, 10], [2, 1, 0, 12, 14], [20, 11, 4, 15, 19], [21, 5, 13, 23, 22]], 4.35, 2.75, -32),
    "pines": ([[6, 0, 8, 2, 14, 20, 12], [1, 7, 3, 9, 4, 10, 5, 13], [15, 16, 17, 18, 19, 21, 22], [23, 24, 25, 26, 27, 28, 29, 11]], 1.7, 1.3, 0),
    "night-market": ([[0, 1, 2, 3, 4], [5, 6, 7, 8, 13], [17, 12, 11, 14, 10, 9, 15, 16]], 2.6, 2.5, -28),
    "road-signs": ([[0, 1, 2, 3, 4, 5], [6, 7, 8, 9, 10, 11]], 1.35, 1.3, -14),
    "stone-walls": ([[6, 10, 2, 14], [5, 9, 7, 11], [1, 3, 13, 15], [0, 4, 8, 12]], 2.6, 1.35, -24),
}
TILE = {
    "harbor-boats": ([[11, 2]], 3.7, 2.75, -32), "pines": ([[6, 8, 2]], 2.0, 1.3, 0), "night-market": ([[3, 5]], 3.3, 2.5, -28),
    "road-signs": ([[0, 3, 4]], 1.25, 1.3, -14), "stone-walls": ([[10, 9]], 3.0, 1.35, -24),
}
tile = len(sys.argv) > 5
rows, gap, deep, turn = (TILE if tile else STAND)[name]
objs = []
for f, make in SETS[name]:
    o = make(f.replace(".glb", "")).done()
    for x in bpy.context.selected_objects: x.select_set(False)
    o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(out, f), use_selection=True, export_format="GLB", export_yup=True, export_texcoords=False)
    objs.append(o)
if tile:
    for k, o in enumerate(objs): o.hide_render = not any(k in row for row in rows)
for j, row in enumerate(rows):
    for i, k in enumerate(row):
        o = objs[k]
        wide = gap if len(row) < 8 or name == "pines" else gap*0.64  # small things stand closer
        o.location = ((i-(len(row)-1)/2)*wide + (0.35 if j % 2 else -0.35), -j*deep, 0)
        o.rotation_euler = (0, 0, math.radians(turn + ((k*37) % 17) - 8))

s = bpy.context.scene
s.render.engine = "CYCLES"; s.cycles.samples = samples; s.cycles.use_denoising = True
s.render.resolution_x, s.render.resolution_y = (480, 300) if tile else (1560, 860); s.render.film_transparent = True
s.view_settings.view_transform = "Standard"
w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True
b = w.node_tree.nodes["Background"]; b.inputs[0].default_value = (1, .98, .95, 1); b.inputs[1].default_value = .75
sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN")); sun.data.energy = 3.0; sun.data.angle = .12
sun.rotation_euler = (math.radians(46), math.radians(10), math.radians(38)); s.collection.objects.link(sun)
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); cam.data.type = "ORTHO"; s.collection.objects.link(cam); s.camera = cam
cam.rotation_euler = (math.radians(58), 0, 0)
bpy.context.view_layer.update()
P = np.array([tuple(o.matrix_world @ v.co) for o in objs if not o.hide_render for v in o.data.vertices]); R = np.array(cam.rotation_euler.to_matrix()); Q = P @ R
lo, hi = Q.min(0), Q.max(0); c = (lo+hi)/2; c[2] = hi[2]+20
cam.location = tuple(R @ c); cam.data.ortho_scale = max(hi[0]-lo[0], (hi[1]-lo[1])*s.render.resolution_x/s.render.resolution_y)*1.02; cam.data.clip_end = 200
s.render.filepath = picture
bpy.ops.render.render(write_still=True)
