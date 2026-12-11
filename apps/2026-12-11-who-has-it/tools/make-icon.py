"""Draw Who Has It's 256x256 icon: an index card with a violet date stamp across it."""
import sys
from PIL import Image, ImageDraw
S = 1024
violet, card, red, rule, ink = (91, 62, 168), (255, 253, 246), (204, 61, 61), (196, 213, 234), (29, 34, 48)
img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
ImageDraw.Draw(img).rounded_rectangle([0, 0, S - 1, S - 1], radius=224, fill=violet)
# the card, drawn flat then rotated
c = Image.new("RGBA", (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(c)
x0, y0, x1, y1 = 150, 250, 874, 780
d.rounded_rectangle([x0, y0, x1, y1], radius=28, fill=card)
d.line([(x0, 380), (x1, 380)], fill=red, width=18)
for y in (488, 592, 696):
    d.line([(x0 + 70, y), (x1 - 70, y)], fill=rule, width=14)
d.rounded_rectangle([x0 + 70, 296, x0 + 380, 332], radius=18, fill=ink)
c = c.rotate(6, resample=Image.BICUBIC, center=(S / 2, S / 2))
img.alpha_composite(c)
# the stamp
s = Image.new("RGBA", (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(s)
sx0, sy0, sx1, sy1 = 380, 500, 840, 720
d.rounded_rectangle([sx0, sy0, sx1, sy1], radius=24, outline=violet, width=28)
d.rounded_rectangle([sx0 - 30, sy0 - 30, sx1 + 30, sy1 + 30], radius=36, outline=violet, width=12)
d.rounded_rectangle([sx0 + 70, 590, sx1 - 70, 630], radius=20, fill=violet)
s = s.rotate(14, resample=Image.BICUBIC, center=(610, 610))
img.alpha_composite(s)
img.resize((256, 256), Image.LANCZOS).save(sys.argv[1])
