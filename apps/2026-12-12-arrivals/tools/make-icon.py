"""Draw Arrivals' 256x256 icon: a yellow arrivals sign over two split-flap digits pairs."""
import sys
from PIL import Image, ImageDraw
S = 1024
board, sign, ink, flap, split, white = (23, 25, 29), (255, 204, 0), (18, 20, 23), (44, 48, 55), (13, 14, 16), (243, 239, 228)
img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
mask = Image.new("L", (S, S), 0)
ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=224, fill=255)
base = Image.new("RGBA", (S, S), board)
d = ImageDraw.Draw(base)
d.rectangle([0, 0, S, 430], fill=sign)
# landing plane (the site's arrive pictogram), 24-unit grid scaled up
k, ox, oy = 19, 284, 18
pts = [(4.5, 9.5), (6.7, 8.9), (9.3, 11.2), (12.4, 10.4), (9.4, 4.2), (11.7, 3.6), (17, 9.2), (20.4, 8.3), (21.6, 9.1), (21.6, 10.8), (20.9, 11.4), (7.4, 15)]
d.polygon([(ox + x * k, oy + y * k) for x, y in pts], fill=ink)
d.line([(ox + 3 * k, oy + 20 * k), (ox + 21 * k, oy + 20 * k)], fill=ink, width=34)
# four flaps reading 12:35
for x0, w in ((140, 170), (330, 170), (560, 170), (750, 134)):
    d.rounded_rectangle([x0, 530, x0 + w, 780], radius=22, fill=flap)
R = lambda a, b, c, e: d.rounded_rectangle([a, b, c, e], radius=10, fill=white)
R(200, 572, 250, 740)
R(370, 572, 460, 606); R(426, 572, 460, 658); R(370, 614, 460, 646); R(370, 614, 404, 740); R(370, 706, 460, 740)
R(600, 572, 690, 606); R(656, 572, 690, 740); R(600, 614, 690, 646); R(600, 706, 690, 740)
R(780, 572, 854, 606); R(780, 572, 814, 646); R(780, 614, 854, 646); R(820, 614, 854, 740); R(780, 706, 854, 740)
d.rectangle([140, 652, 884, 660], fill=split)
R(512, 600, 540, 628); R(512, 684, 540, 712)
img.paste(base, (0, 0), mask)
img.resize((256, 256), Image.LANCZOS).save(sys.argv[1])
