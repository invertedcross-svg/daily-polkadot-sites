"""Draw Same Page's 256x256 icon: an open ivory book on green bookcloth, with gilt rules and three silk ribbons."""
import sys
from PIL import Image, ImageDraw
S = 1024
cloth, gilt, ivory, ink, rule = (30, 74, 58), (212, 178, 106), (250, 245, 232), (34, 30, 24), (205, 191, 165)
ribbons = [(162, 39, 31), (39, 64, 107), (212, 178, 106)]
img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
mask = Image.new("L", (S, S), 0)
ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=224, fill=255)
base = Image.new("RGBA", (S, S), cloth)
d = ImageDraw.Draw(base)
# faint cloth weave
for i in range(-S, S, 14):
    d.line([(i, 0), (i + S, S)], fill=(36, 82, 65), width=3)
d.rounded_rectangle([64, 64, S - 65, S - 65], radius=170, outline=gilt, width=10)
# open book: two pages curving to a spine
L = [(150, 330), (300, 280), (430, 290), (512, 345), (512, 790), (430, 735), (300, 725), (150, 775)]
R = [(S - x, y) for x, y in L]
d.polygon(L, fill=ivory)
d.polygon(R, fill=ivory)
d.line(L + [L[0]], fill=ink, width=14, joint="curve")
d.line(R + [R[0]], fill=ink, width=14, joint="curve")
d.line([(512, 345), (512, 790)], fill=ink, width=14)
# text lines
for k in range(5):
    y = 410 + k * 62
    d.line([(210, y - 10), (450, y + 6)], fill=rule, width=18)
    d.line([(574, y + 6), (814 - (60 if k == 4 else 0), y - 10)], fill=rule, width=18)
# ribbons hanging from the top of the right page
for (x, h), c in zip(((600, 560), (676, 500), (752, 610)), ribbons):
    top = 250
    d.polygon([(x, top), (x + 56, top), (x + 56, top + h), (x + 28, top + h - 40), (x, top + h)], fill=c)
img.paste(base, (0, 0), mask)
img.resize((256, 256), Image.LANCZOS).save(sys.argv[1])
