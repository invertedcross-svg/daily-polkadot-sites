#!/usr/bin/env python3
"""Write a 256x256 PNG icon: a coloured rounded square with a light glyph made of circles.
Usage: make-icon.py OUT.png HEXCOLOR [SEED]"""
import sys, zlib, struct, random

def png(path, w, h, px):
    raw = b"".join(b"\x00" + bytes(px[y * w * 3:(y + 1) * w * 3]) for y in range(h))
    def chunk(t, d): return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xffffffff)
    with open(path, "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0))
                + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))

out, color = sys.argv[1], sys.argv[2].lstrip("#")
rnd = random.Random(sys.argv[3] if len(sys.argv) > 3 else out)
c = tuple(int(color[i:i + 2], 16) for i in (0, 2, 4))
W = 256; px = [255] * (W * W * 3)
dots = [(rnd.randint(70, 186), rnd.randint(70, 186), rnd.randint(18, 40)) for _ in range(5)]
for y in range(W):
    for x in range(W):
        r = 48; dx = max(r - x, 0, x - (W - 1 - r)); dy = max(r - y, 0, y - (W - 1 - r))
        inside = dx * dx + dy * dy <= r * r
        col = c if inside else (255, 255, 255)
        if inside and any((x - a) ** 2 + (y - b) ** 2 <= s * s for a, b, s in dots):
            col = (255, 255, 255)
        i = (y * W + x) * 3; px[i:i + 3] = col
png(out, W, W, px)
