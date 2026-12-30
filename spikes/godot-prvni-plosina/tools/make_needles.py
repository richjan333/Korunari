# Generates a transparent spruce-branch texture for the existing GLB needle cards.
# The geometry remains the spruce mesh in Godot; this is a material, not a backdrop.
import math, random
from pathlib import Path
r=random.Random(4711)
out=['<svg xmlns="http://www.w3.org/2000/svg" width="512" height="256" viewBox="0 0 512 256">']
colors=['#253b24','#304729','#3c502c','#51612f','#62703a','#314b2b']
def line(x,y,xx,yy,color,w):
 out.append(f'<path d="M{x:.1f} {y:.1f} L{xx:.1f} {yy:.1f}" stroke="{color}" stroke-width="{w:.1f}" stroke-linecap="round"/>')
def center(t): return (8+496*t,100+42*t-35*math.sin(math.pi*t))
for i in range(34):
 t=.035+i*.027; x,y=center(t)
 for side in (-1,1):
  a=side*r.uniform(.65,1.0)+.16; length=(1-t*.58)*r.uniform(63,91)
  ex=x+math.cos(a)*length;ey=y+math.sin(a)*length
  line(x,y,ex,ey,'#493b23',1.8)
  for j in range(2,int(length/2.5)):
   k=j/(length/2.5);px=x+(ex-x)*k;py=y+(ey-y)*k
   for s in (-1,1):
    na=a+s*r.uniform(.72,1.2);nl=r.uniform(5.5,10.5)*(1-k*.35)
    line(px,py,px+math.cos(na)*nl,py+math.sin(na)*nl,r.choice(colors),r.uniform(1.2,2.2))
pts=' '.join(f'{center(i/30)[0]:.1f},{center(i/30)[1]:.1f}' for i in range(31))
out.append(f'<polyline points="{pts}" fill="none" stroke="#49351f" stroke-width="3" stroke-linecap="round"/>')
out.append('</svg>')
(Path(__file__).resolve().parents[1]/'assets'/'needles.svg').write_text('\n'.join(out),encoding='utf-8')
