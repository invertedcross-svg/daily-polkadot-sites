"""Draw Square Off's 256x256 icon: a corner of a dots-and-boxes game on graph paper."""
import sys
from PIL import Image, ImageDraw
S = 1024
img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(img)
paper, grid, ink, jade, plum = (238, 242, 234), (206, 220, 209), (23, 35, 30), (11, 107, 93), (125, 44, 108)
d.rounded_rectangle([0, 0, S - 1, S - 1], radius=220, fill=paper)
for x in range(64, S, 64):
    d.line([(x, 0), (x, S)], fill=grid, width=3)
    d.line([(0, x), (S, x)], fill=grid, width=3)
o, c = 232, 280  # first dot, cell size: dots at 232, 512, 792
P = lambda r, k: (o + k * c, o + r * c)
def hatch(r, k, col):
    x0, y0 = P(r, k); x1, y1 = x0 + c, y0 + c
    box = Image.new("RGBA", (c, c), col + (40,))
    bd = ImageDraw.Draw(box)
    for t in range(-c, c, 34):
        bd.line([(t, c), (t + c, 0)], fill=col + (130,), width=10)
    img.alpha_composite(box, (x0, y0))
hatch(0, 0, jade)
hatch(1, 1, plum)
W = 40
def ln(a, b, col=ink):
    d.line([P(*a), P(*b)], fill=col, width=W)
    for p in (P(*a), P(*b)):
        d.ellipse([p[0] - W / 2, p[1] - W / 2, p[0] + W / 2, p[1] + W / 2], fill=col)
for a, b in [((0, 0), (0, 1)), ((0, 0), (1, 0)), ((1, 0), (1, 1)), ((0, 1), (1, 1)), ((1, 1), (1, 2)), ((1, 2), (2, 2)), ((2, 1), (2, 2)), ((1, 1), (2, 1)), ((0, 1), (0, 2))]:
    ln(a, b)
# the line being chosen, dotted in jade
x0, y0 = P(1, 0); x1, y1 = P(2, 0)
for t in range(0, 5):
    y = y0 + 60 + t * 40
    d.ellipse([x0 - 14, y - 14, x0 + 14, y + 14], fill=jade)
for r in range(3):
    for k in range(3):
        x, y = P(r, k)
        d.ellipse([x - 34, y - 34, x + 34, y + 34], fill=ink)
img.resize((256, 256), Image.LANCZOS).save(sys.argv[1])
