"""Deterministic tileable material maps. Requires NumPy and Pillow."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

OUT = Path(__file__).parent
N = 512
rng = np.random.default_rng(1168)
y, x = np.mgrid[:N, :N] / N

def noise(w, h):
    a = rng.uniform(-1, 1, (h, w))
    X, Y = x*w, y*h
    i, j = X.astype(int), Y.astype(int)
    t, u = X-i, Y-j
    t, u = t*t*(3-2*t), u*u*(3-2*u)
    return (a[j,i]*(1-t)+a[j,(i+1)%w]*t)*(1-u)+(a[(j+1)%h,i]*(1-t)+a[(j+1)%h,(i+1)%w]*t)*u

def mix(a,b,f):
    return np.array(a)*(1-f[...,None])+np.array(b)*f[...,None]

def save(name, c, height, rough):
    albedo = Image.fromarray(np.uint8(np.clip(c, 0, 255)))
    albedo.save(OUT/f'{name}.webp', quality=89)
    dx = (np.roll(height,-1,1)-np.roll(height,1,1))*5
    dy = (np.roll(height,-1,0)-np.roll(height,1,0))*5
    z = np.sqrt(1+dx*dx+dy*dy)
    normal = np.stack((-dx/z,dy/z,1/z),-1)
    Image.fromarray(np.uint8((normal*.5+.5)*255)).save(OUT/f'{name}-n.webp',quality=92)
    Image.fromarray(np.uint8(np.clip(rough,0,1)*255)).convert('RGB').save(OUT/f'{name}-r.webp',quality=78)
    return albedo

cloud = noise(10,9)*.54+noise(24,22)*.30+noise(70,63)*.16
fine = noise(180,160)
r = rng.uniform(-1,1,(N,N))
warp = x + noise(5,4)*.025 + noise(13,7)*.006
knot = np.zeros_like(x)
for px,py in ((.21,.26),(.69,.75),(.88,.16),(.38,.60)):
    xx=(x-px+.5)%1-.5; yy=(y-py+.5)%1-.5
    blob=np.exp(-((xx/.037)**2+(yy/.098)**2))
    warp+=np.sign(xx)*blob*.022
    knot+=np.exp(-((xx/.016)**2+(yy/.047)**2))
fiber = np.sin(2*np.pi*(44*warp+.34*np.sin(y*np.pi*2)+noise(33,8)*.45))
fissure = np.maximum(0,-fiber-.36)**2 * (noise(28,9)*.5+.54)
wear = np.clip(cloud*.75+.30,0,1)
wood = mix((140,87,51),(215,174,124),wear) + (fiber*8-fissure*29-knot*70+fine*8+r*2)[...,None]
a=save('cedar',wood,.5+fiber*.072-fissure*.18-knot*.125+fine*.06,.84+cloud*.085)

ridge = np.abs(np.sin(2*np.pi*(16*warp+noise(38,19)*.40)))
crack = np.maximum(0, .35-ridge)*.95
moss = np.clip((cloud+.12)*.76,0,.54)
bark = mix((96,63,45),(104,117,64),moss)+(ridge*20-crack*97+fine*19+r*4)[...,None]
b=save('bark',bark,ridge*.27-crack*.22+cloud*.25+fine*.076,.95+fine*.032)

oxide = np.clip((cloud+noise(31,25)*.28-.14)*2.5,0,.88)
drips = np.maximum(0,noise(42,5)-.38)*.33
metal=mix((153,157,150),(125,62,34),np.minimum(1,oxide+drips))+(fine*16+r*4)[...,None]
c=save('zinc',metal,oxide*.13+fine*.048,.61+oxide*.31+fine*.06)

pebbles=noise(77,82); grit=noise(136,150)
earth=mix((94,76,51),(164,135,94),np.clip(.46+cloud*.71,0,1))+(pebbles*11+r*5+grit*11)[...,None]
d=save('earth',earth,cloud*.23+pebbles*.20+grit*.075,.94+fine*.042)
moss_pattern=np.clip(cloud*.97+.39,0,1)
cover=mix((69,57,38),(91,115,53),moss_pattern)+(pebbles*13+grit*9+r*4)[...,None]
e=save('moss',cover,cloud*.18+pebbles*.29+grit*.084,.95+fine*.04)

sheet=Image.new('RGB',(1260,322),'#20241c'); draw=ImageDraw.Draw(sheet)
for i,(img,label) in enumerate(zip((a,b,c,d,e),('CEDAR / RECLAIMED','SPRUCE / MOSS','ZINC / OXIDIZED','EARTH / GRIT','FOREST / COVER'))):
    bx=20+i*247
    sheet.paste(img.resize((232,232)),(bx,19)); draw.text((bx,267),label,fill='#e8d0a6')
draw.text((20,298),'KORUNARI / SURFACE STUDIES - ALBEDO SWATCHES',fill='#aeb79f')
sheet.save(OUT/'materials.jpg',quality=90)
