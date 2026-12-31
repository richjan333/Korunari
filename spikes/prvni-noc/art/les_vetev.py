"""Složí hustou smrkovou větev (kořen vlevo) z jedné fotogrammetrické větvičky z les_vetev.png a uloží textury lesa.
python3 -I les_vetev.py <složka s les_vetev.png a les_atlas.png> <art>"""
import sys, math, random
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
src, art = sys.argv[1:3]; random.seed(5)
im = Image.open(src + '/les_vetev.png').convert('RGBA')
tw = im.crop((398, 10, 492, 186)); px = tw.load()  # jedna větvička, pata dole
for y in range(tw.height):
    for x in range(tw.width):
        axis = 14 + (170 - y) * .36
        if abs(x - axis) > 34 or (y > 150 and x > 34): px[x, y] = (*px[x, y][:3], 0)
tw = tw.rotate(20, Image.BICUBIC, expand=True); tw = tw.crop(tw.getbbox())
W, H = 1024, 512; out = Image.new('RGBA', (W, H)); 
def stem(t): return 6 + t * (W - 40), H * .5 + math.sin(t * 2.2) * 16
def paste(x, y, ang, ln, shade):
    k = ln / tw.height; t = tw.resize((max(4, int(tw.width * k * 1.25)), max(8, int(ln))), Image.LANCZOS)
    a = np.array(t).astype(float); a[..., :3] *= shade; t = Image.fromarray(a.clip(0, 255).astype('uint8'), 'RGBA')
    S = 2 * max(t.size); q = Image.new('RGBA', (S, S)); q.paste(t, (S // 2 - t.width // 2, S // 2 - t.height), t)  # pata ve středu
    q = q.rotate(ang - 90, Image.BICUBIC)
    ox, oy = int(x - S / 2), int(y - S / 2); layer = Image.new('RGBA', (W, H)); layer.paste(q, (ox, oy)); out.alpha_composite(layer)
def side(x, y, ang, ln, lev, shade):
    n = max(3, int(ln / 34))
    for i in range(n):
        f = (i + .6) / n; sx, sy = x + math.cos(math.radians(ang)) * ln * f, y - math.sin(math.radians(ang)) * ln * f
        for s in (-1, 1): paste(sx, sy, ang + s * random.uniform(38, 58), ln * .3 * (1.1 - .6 * f) + 24, shade * random.uniform(.8, 1.1))
    paste(x, y, ang, ln * 1.04, shade)
d = ImageDraw.Draw(out)
for layer, sh in ((0, .62), (1, 1.0)):
    N = 13
    for i in range(N):
        t = .07 + .9 * i / N; x, y = stem(t); L = (H * .5) * math.sin(math.pi * min(1, t * .8 + .28)) ** .8 * random.uniform(.78, 1)
        for s in (-1, 1): side(x + random.uniform(-14, 14), y, s * random.uniform(44, 60) + layer * 4, L * (1 if layer else .92), 0, sh * random.uniform(.88, 1.08))
    pts = [stem(i / 40) for i in range(41)]
    for i in range(40): d.line([pts[i], pts[i + 1]], fill=(58, 44, 34, 255), width=max(3, int(11 * (1 - i / 44))))
side(*stem(.93), 0, 90, 0, 1.05)
a = np.array(out).astype(float); al = a[..., 3] / 255
rgb, have = a[..., :3].copy(), al > .5
for _ in range(20):
    s = np.zeros_like(rgb); c = np.zeros(al.shape)
    for ax in (0, 1):
        for k in (1, -1): h = np.roll(have, k, ax); s += np.roll(rgb, k, ax) * h[..., None]; c += h
    new = ~have & (c > 0); rgb[new] = s[new] / c[new][:, None]; have |= new
rgb[~have] = a[..., :3][al > .5].mean(0)
print('pokrytí', round(float((al > .4).mean()), 3))
Image.fromarray(np.dstack([rgb, a[..., 3]]).clip(0, 255).astype('uint8'), 'RGBA').save(art + '/les_vetev.webp', quality=80, exact=True, method=6)
Image.open(src + '/les_atlas.png').save(art + '/les_atlas.webp', quality=78, exact=True, method=6)
