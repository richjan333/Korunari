#!/usr/bin/env python3
"""Vygeneruje vlastní textury lesa do assets/tex: snítka listí, borůvčí, opadaný list a kůra břízy."""
import math, os, random
from PIL import Image, ImageDraw, ImageFilter
import numpy as np

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "assets", "tex")
S = 4  # převzorkování kvůli hladkým hranám


def leaf(d, x, y, a, l, w, col, vein=True):
    pts = []
    for side in (1, -1):
        for i in range(0, 13):
            t = i / 12 if side > 0 else 1 - i / 12
            ww = math.sin(math.pi * t ** 0.8) * w * (1 - 0.25 * t) * side * (1 + 0.06 * math.sin(t * 40))
            pts.append((x + math.cos(a) * l * t - math.sin(a) * ww, y + math.sin(a) * l * t + math.cos(a) * ww))
    d.polygon(pts, fill=col)
    if vein:
        dark = tuple(int(c * 0.72) for c in col[:3]) + (255,)
        end = (x + math.cos(a) * l * 0.9, y + math.sin(a) * l * 0.9)
        d.line([(x, y), end], fill=dark, width=S)
        for k in (0.3, 0.5, 0.68):
            bx, by = x + math.cos(a) * l * k, y + math.sin(a) * l * k
            for s in (1, -1):
                d.line([(bx, by), (bx + math.cos(a + 0.8 * s) * w * 0.8, by + math.sin(a + 0.8 * s) * w * 0.8)], fill=dark, width=S // 2)


def finish(im, size):
    im = im.resize(size, Image.LANCZOS)
    a = np.array(im).astype(np.float32)
    # barva pod průhlednými místy = průměr listů, ať mipmapy nemají tmavé lemy
    m = a[..., 3] > 128
    mean = a[m][:, :3].mean(axis=0)
    a[~(a[..., 3] > 8)] = [*mean, 0]
    return Image.fromarray(a.astype(np.uint8))


def grey(v, warm=0.0):
    return (int(min(255, v * (1 + warm))), int(v), int(v * (1 - warm)), 255)


def spray(name, seed, count, ll, lw, rad):
    """Snítka listů kolem větvičky, světlá a neutrální (barvu dává hra)."""
    r = random.Random(seed)
    n = 512 * S
    im = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for i in range(7):
        a = i / 7 * math.tau + r.uniform(-0.3, 0.3)
        e = (n / 2 + math.cos(a) * n * rad * 0.8, n / 2 + math.sin(a) * n * rad * 0.8)
        d.line([(n / 2, n / 2), e], fill=(110, 88, 66, 255), width=3 * S)
    for i in range(count):
        a = r.uniform(0, math.tau)
        k = math.sqrt(r.random()) * rad
        x, y = n / 2 + math.cos(a) * n * k, n / 2 + math.sin(a) * n * k
        leaf(d, x, y, a + r.uniform(-1.1, 1.1), ll * S * r.uniform(0.75, 1.25), lw * S * r.uniform(0.8, 1.2), grey(r.uniform(165, 248), r.uniform(-0.04, 0.08)))
    finish(im, (512, 512)).save(os.path.join(OUT, name))


def birch():
    r = random.Random(7)
    rng = np.random.default_rng(7)

    def noise(w, h):
        return np.array(Image.fromarray((rng.random((h, w)) * 255).astype(np.uint8)).resize((512, 512), Image.BICUBIC)).astype(np.float32) / 255

    base = 196 + noise(8, 8) * 34 + noise(6, 90) * 22 - 18 + noise(128, 128) * 14
    col = np.stack([base, base * 0.985, base * 0.94], axis=-1)
    hgt = noise(12, 60) * 0.35 + noise(64, 64) * 0.15
    mask = Image.new("L", (512, 512), 0)
    d = ImageDraw.Draw(mask)
    for _ in range(190):  # vodorovné lenticely
        x, y, w = r.uniform(0, 512), r.uniform(0, 512), r.uniform(6, 34)
        for ox in (-512, 0, 512):
            d.ellipse([x + ox, y, x + ox + w, y + r.uniform(1.5, 4.5)], fill=r.randint(120, 230))
    for _ in range(11):  # černé jizvy po větvích
        x, y, w, h = r.uniform(0, 512), r.uniform(20, 470), r.uniform(28, 80), r.uniform(12, 34)
        for ox in (-512, 0, 512):
            d.polygon([(x + ox - w / 2, y), (x + ox, y - h * 0.4), (x + ox + w / 2, y), (x + ox + w * 0.15, y + h * 0.5), (x + ox - w * 0.2, y + h * 0.35)], fill=250)
    m = np.array(mask.filter(ImageFilter.GaussianBlur(0.8))).astype(np.float32)[..., None] / 255
    dark = np.stack([noise(64, 160) * 34 + 30] * 3, axis=-1) * [1.0, 0.93, 0.85]
    col = col * (1 - m) + dark * m
    Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)).save(os.path.join(OUT, "les_briza.png"))
    hgt = hgt - m[..., 0] * 0.9
    gx = (np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)) * 2.2
    gy = (np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)) * 2.2
    nrm = np.stack([-gx, gy, np.ones_like(gx)], axis=-1)
    nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)
    Image.fromarray(((nrm * 0.5 + 0.5) * 255).astype(np.uint8)).save(os.path.join(OUT, "les_briza-n.png"))


def single():
    n = 128 * S
    im = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.line([(4 * S, 64 * S), (30 * S, 64 * S)], fill=(120, 96, 70, 255), width=3 * S)
    leaf(d, 22 * S, 64 * S, 0, 102 * S, 40 * S, (232, 224, 210, 255))
    finish(im, (128, 128)).save(os.path.join(OUT, "les_list.png"))


spray("les_listi.png", 3, 150, 46, 17, 0.40)
spray("les_boruvci.png", 11, 210, 34, 13, 0.43)
single()
birch()
print("hotovo")
