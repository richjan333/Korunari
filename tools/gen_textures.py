#!/usr/bin/env python3
"""Procedurální RGB násobicí mapy Korunářů; vyžaduje Python 3 a Pillow."""
from pathlib import Path
import random
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'textures'
N = 64
SEED = 714209
SPECS = {
    'wood_planks': ('Podlahy plošin', 0xc8874a),
    'wood_wall': ('Stěny z prken', 0xa8743c),
    'wood_beam': ('Trámy a sloupy', 0x6b4224),
    'bark': ('Kůra obřích smrků', 0x8a4a2a),
    'ground_grass': ('Lesní tráva a půda', 0x4caf3a),
    'ground_dirt': ('Udusaná hlína a cesta', 0x8a6a44),
    'metal_rust': ('Rezavý vlnitý plech', 0x7a8a96),
    'concrete': ('Panelový beton', 0x9a9a9a),
    'stone': ('Kámen a skála', 0x7a7f8a),
}
# Omezená paleta: většina povrchu je neutrální, tónování je lokální.
RUST = (200, 156, 120)
MOSS = (168, 200, 148)
SOOT = (152, 140, 132)

class Tile:
    def __init__(self, base=216):
        self.im = Image.new('RGB', (N, N), self.rgb(base))

    @staticmethod
    def rgb(value):
        return (value, value, value) if isinstance(value, int) else value

    def pixel(self, x, y, color):
        self.im.putpixel((x % N, y % N), self.rgb(color))

    def rect(self, x, y, w, h, color):
        for yy in range(y, y+h):
            for xx in range(x, x+w):
                self.pixel(xx, yy, color)

    def line(self, points, color, width=1):
        # Kresba přes okraj se převádí na souřadnice modulo velikosti dlaždice.
        layer = Image.new('1', (N*3, N*3))
        draw = ImageDraw.Draw(layer)
        draw.line([(x+N, y+N) for x, y in points], fill=1, width=width)
        box = layer.getbbox()
        if box:
            for y in range(box[1], box[3]):
                for x in range(box[0], box[2]):
                    if layer.getpixel((x, y)):
                        self.pixel(x-N, y-N, color)

    def finish(self):
        # Shodné krajní texely usnadňují přímou kontrolu a neporuší wrap prvků.
        for i in range(N):
            self.im.putpixel((N-1, i), self.im.getpixel((0, i)))
        for i in range(N):
            self.im.putpixel((i, N-1), self.im.getpixel((i, 0)))
        return self.im


def patch(t, r, x, y, color, w=6, h=4):
    t.rect(x+1, y, max(1, w-2), h, color)
    t.rect(x, y+1, w, max(1, h-2), color)
    for _ in range(2):
        t.pixel(x+r.randrange(w), y+r.randrange(h), 200)


def wood(r, wall=False):
    t = Tile()
    for y in range(0, N, 4):
        t.rect(0, y, N, 4, r.choice((200, 216, 216, 232)))
        t.rect(0, y, N, 1, 152 if wall else 168)
        t.rect(0, y+1, N, 1, 216 if wall else 232)
        for _ in range(r.randrange(4, 8)):
            x = r.randrange(N)
            t.rect(x, y+r.choice((2, 3)), r.randrange(2, 9), 1, r.choice((184, 200, 248)))
        for _ in range(r.randrange(2, 5)):
            x = r.randrange(N)
            t.pixel(x, y+2, 136)
        x = r.randrange(N)
        t.line([(x,y+3), (x+3,y+3), (x+4,y+2)], 152)
    if wall:
        for _ in range(7):
            x, y = r.randrange(N), r.randrange(N)
            t.rect(x, y, r.randrange(1, 3), r.randrange(5, 15), 184)
        for _ in range(4):
            x, y = r.randrange(N), r.randrange(N)
            t.rect(x, y, r.randrange(4, 8), 3, 184); t.rect(x+1, y+1, 3, 1, 232)
        for _ in range(5):
            patch(t, r, r.randrange(N), r.randrange(N), MOSS, 6, 4)
    else:
        x, y = 21, 28
        t.rect(x, y, 18, 4, 136)
        t.line([(x-2,y+1),(x,y+1),(x+2,y+3),(x+4,y+2)], 152)
        t.line([(x+18,y),(x+16,y+1),(x+19,y+3)], 152)
        t.rect(x-2, y+1, 4, 2, SOOT); t.rect(x+17, y+1, 3, 2, SOOT)
        patch(t, r, 46, 45, SOOT, 5, 3)
    return t.finish()


def beam(r):
    t = Tile()
    x = 1
    while x < N:
        x += r.randrange(4, 9)
        points = [(x+r.randrange(-2, 3), y) for y in range(-4, 70, r.randrange(7, 12))]
        t.line(points, r.choice((184, 200, 232)))
        for _ in range(r.randrange(1, 4)):
            t.rect(x+r.randrange(-2, 3), r.randrange(N), 1, r.randrange(3, 12), 248)
    for _ in range(7):
        x,y = r.randrange(N),r.randrange(N)
        t.rect(x, y, 4, 5, 184); t.rect(x+1, y+1, 2, 3, 152); t.pixel(x+1, y+2, 136)
    for _ in range(4):
        x,y=r.randrange(N),r.randrange(N)
        t.line([(x,y),(x+1,y+2),(x,y+4),(x+2,y+5)],168,2)
    patch(t,r,39,19,SOOT,7,5)
    return t.finish()


def bark(r):
    t = Tile()
    x = -3
    while x < N:
        x += r.randrange(5, 9)
        points = [(x+r.randrange(-2, 3), y) for y in range(-4, 70, 7)]
        t.line(points, 152, 2)
        t.line([(a+2,b) for a,b in points], 184)
    for _ in range(38):
        x,y=r.randrange(N),r.randrange(N)
        t.line([(x,y),(x+2,y+1),(x+2,y+3)],r.choice((200,232,248)))
    for _ in range(10):
        patch(t,r,r.randrange(N),r.randrange(N),MOSS,r.randrange(4,9),r.randrange(3,7))
    return t.finish()


def grass(r):
    t=Tile(216)
    for _ in range(18):
        x,y=r.randrange(N),r.randrange(N)
        patch(t,r,x,y,r.choice((184,200,232)),r.randrange(4,9),r.randrange(3,7))
    # Vyšlapané stopy tvoří nepravidelné skupinky, nikoli spojitou čáru.
    for x,y in ((8,8),(19,20),(31,28),(42,41),(53,53)):
        patch(t,r,x,y,184,9,6)
        t.rect(x+2,y+2,4,2,200)
    for _ in range(65):
        x,y=r.randrange(N),r.randrange(N)
        t.line([(x,y),(x+1,y+2),(x+2,y)],r.choice((168,184,200)))
        if r.random()<.25: t.pixel(x+1,y-1,248)
    for _ in range(18):
        x,y=r.randrange(N),r.randrange(N)
        t.line([(x,y+2),(x+1,y),(x+2,y+2)],232)
    for _ in range(14):
        x,y=r.randrange(N),r.randrange(N)
        t.rect(x,y,r.randrange(1,3),1,248)
    return t.finish()


def dirt(r):
    t=Tile(216)
    for x in (8,13,39,44):
        points=[(x+r.randrange(-2,3),y) for y in range(-4,70,8)]
        t.line(points,200,2)
    for _ in range(55):
        x,y=r.randrange(N),r.randrange(N)
        t.rect(x,y,r.randrange(1,5),r.randrange(1,3),r.choice((168,184,200,232,248)))
    for _ in range(6):
        x,y=r.randrange(N),r.randrange(N)
        patch(t,r,x,y,184,r.randrange(4,8),r.randrange(3,5))
        t.rect(x+1,y+1,3,1,152); t.rect(x+2,y+2,2,1,232)
    return t.finish()


def metal(r):
    t=Tile()
    for x in range(N):
        t.rect(x,0,1,N,(184,200,216,232)[x%4])
    # Záplaty se liší rozměry i polohou, nýty mají jednotlivé rezavé mapy.
    for x,y,w,h in ((9,11,13,10),(43,38,12,15)):
        t.rect(x,y,w,h,184); t.rect(x+1,y+1,w-2,h-2,216)
        for nx,ny in ((x+1,y+1),(x+w-2,y+1),(x+1,y+h-2),(x+w-2,y+h-2)):
            patch(t,r,nx-2,ny-1,RUST,5,4); t.pixel(nx,ny,136)
    for _ in range(12):
        x,y=r.randrange(N),r.randrange(N)
        patch(t,r,x-2,y-1,RUST,r.randrange(4,7),r.randrange(3,6))
        t.pixel(x,y,136)
        t.rect(x+r.randrange(-1,2),y+2,1,r.randrange(3,11),RUST)
    for _ in range(5):
        x,y=r.randrange(N),r.randrange(N)
        t.rect(x,y,3,2,136); t.pixel(x+1,y+1,120); t.pixel(x+2,y-1,248)
    return t.finish()


def concrete(r):
    t=Tile(216)
    for y in (0,32):
        t.rect(0,y,N,1,152); t.rect(0,y+1,N,1,232)
    for x in (0,32):
        t.rect(x,0,1,N,152); t.rect(x+1,0,1,N,232)
    for _ in range(14):
        x,y=r.randrange(N),r.randrange(N)
        t.rect(x,y,r.randrange(1,3),r.randrange(4,13),200)
    for _ in range(9):
        x,y=r.randrange(N),r.randrange(N)
        t.line([(x,y),(x+r.randrange(-3,4),y+3),(x+r.randrange(-4,5),y+7),(x+r.randrange(-5,6),y+10)],152)
    for x,y in ((4,1),(24,31),(33,14),(56,33),(1,48)):
        patch(t,r,x,y,184,7,4)
        t.rect(x+1,y+1,4,1,152)
        for dx in (2,4): t.pixel(x+dx,y+2,136)
        t.rect(x+4,y+3,1,r.randrange(3,8),RUST)
    return t.finish()


def stone(r):
    t=Tile(216)
    for row in range(8):
        y=row*8
        t.rect(0,y,N,1,152)
        x=-(r.randrange(5,14))
        while x<N:
            width=r.randrange(9,18)
            t.rect(x,y,1,8,152); t.rect(x+1,y+1,width-2,1,232)
            t.rect(x+1,y+2,1,4,200)
            cx=x+r.randrange(2,max(3,width-2)); cy=y+r.randrange(2,5)
            t.line([(cx,cy),(cx+2,cy+1),(cx+1,cy+2),(cx+3,cy+3)],184)
            t.pixel(x+r.randrange(2,width),y+6,248)
            x+=width
    for _ in range(7):
        patch(t,r,r.randrange(N),r.randrange(N),MOSS,r.randrange(4,8),r.randrange(3,6))
    return t.finish()


def distinct_blocks(im, r):
    # Řídké plochy dostanou drobné oděrky, pokud by se celý blok opakoval.
    seen = set()
    for y in range(0, N, 8):
        for x in range(0, N, 8):
            block = im.crop((x, y, x+8, y+8)).tobytes()
            while block in seen:
                px, py = x+r.randrange(1, 6), y+r.randrange(1, 7)
                color = r.choice((184, 200, 232, 248))
                im.putpixel((px, py), (color,)*3)
                im.putpixel((px+1, py), (color,)*3)
                block = im.crop((x, y, x+8, y+8)).tobytes()
            seen.add(block)
    return im


def preview(images):
    font=ImageFont.load_default()
    sheet=Image.new('RGB',(480,len(images)*286),'#252930')
    draw=ImageDraw.Draw(sheet)
    for row,(name,im) in enumerate(images.items()):
        y=row*286; color=SPECS[name][1]
        draw.text((8,y+4),f'{name}  #{color:06x}',fill='white',font=font)
        draw.text((8,y+18),'2 x 2, 2x',fill='white',font=font)
        draw.text((280,y+18),'3 x 3, 1x',fill='white',font=font)
        rgb=tuple((color>>shift)&255 for shift in (16,8,0))
        tinted=Image.merge('RGB',tuple(channel.point([v*c//255 for v in range(256)]) for channel,c in zip(im.split(),rgb)))
        for count,scale,x in ((2,2,8),(3,1,280)):
            tile=tinted.resize((N*scale,N*scale),Image.Resampling.NEAREST)
            for yy in range(count):
                for xx in range(count): sheet.paste(tile,(x+xx*N*scale,y+29+yy*N*scale))
    sheet.save(OUT/'preview.png')


def main():
    OUT.mkdir(parents=True,exist_ok=True)
    r=random.Random(SEED)
    builders=(lambda:wood(r),lambda:wood(r,True),lambda:beam(r),lambda:bark(r),lambda:grass(r),lambda:dirt(r),lambda:metal(r),lambda:concrete(r),lambda:stone(r))
    images={name:distinct_blocks(build(), r) for name,build in zip(SPECS,builders)}
    for name,im in images.items(): im.save(OUT/f'{name}.png')
    preview(images)

if __name__=='__main__':
    main()
