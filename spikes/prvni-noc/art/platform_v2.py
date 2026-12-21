"""Platform v2 – hezčí hlavní plošina (dílna) se stejným půdorysem, otvorem pro kmen, žebříkem a jmény materiálů.

Run: blender -b --factory-startup -P spikes/prvni-noc/art/platform_v2.py   -> art/platform_v2.glb
Pomocné funkce bere z blender_assets.py (bez spuštění jeho main). Smlouva se hrou (forest.js): materiály
plank0..plank5, beam, iron, rung, rope; souřadnice hry (x, y-up, z); půdorys, výška paluby 2,96, kmen a pata žebříku beze změny.

Oproti v1:
- prkna různé šířky s mezerami, střídané spoje nad trámy (dvě prkna na sraz), lehce prohnutá a zvlněná, jedno vyměněné (světlejší, silnější);
- čelní a boční lemová prkna, obvodový rám a příčky mezi trámy;
- vzpěry s úvazy z lana kolem kmene a s opěrnými špalíky pod rámem; ocelové pásky na rozích rámu;
- hlavičky hřebíků v řadách nad trámy; žebřík s bočnicemi z kulatiny, příčle omotané lanem, žebřík přivázaný k rámu;
- všechny plochy orientované ven (kontrola na konci: žádný obrácený plášť jako u v1 kmene).
"""
import math, random, os, sys
import bpy, bmesh
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'blender_assets.py'), encoding='utf-8').read()
src = src[:src.rindex('\nmain()')]  # jen definice
exec(compile(src, 'blender_assets.py', 'exec'))
R = random.Random(2024)

def tube_out(bm, pts, radii, sides, mat, closed=False, cap=True):
    """Trubka podél bodů (Blender prostor) s plochami ven; closed = prstenec (konec napojen na začátek)."""
    n = len(pts); rings = []
    for i, p in enumerate(pts):
        if closed:
            d = (pts[(i + 1) % n] - pts[(i - 1) % n]).normalized()
        else:
            d = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
        a = Vector((0, 0, 1)) if abs(d.z) < .9 else Vector((1, 0, 0))
        u = d.cross(a).normalized(); v = d.cross(u).normalized()
        rings.append([bm.verts.new(p + (u * math.cos(s / sides * math.tau) + v * math.sin(s / sides * math.tau)) * radii[i]) for s in range(sides)])
    uv = bm.loops.layers.uv.verify(); faces = []
    segs = n if closed else n - 1
    for i in range(segs):
        A, B = rings[i], rings[(i + 1) % n]
        ca = sum((x.co for x in A), Vector()) / sides; cb = sum((x.co for x in B), Vector()) / sides
        for s in range(sides):
            q = (A[s], A[(s + 1) % sides], B[(s + 1) % sides], B[s])
            f = bm.faces.new(q); f.material_index = mat; f.smooth = True
            f.normal_update()
            if f.normal.dot(f.calc_center_median() - (ca + cb) / 2) < 0:
                f.normal_flip()
            for l, k in zip(f.loops, range(4)):
                l[uv].uv = ((s + (k in (1, 2))) / sides, (i + (k >= 2)) * .3)
            faces.append(f)
    if cap and not closed:
        for ring, end in ((rings[0], 0), (rings[-1], n - 1)):
            f = bm.faces.new(ring); f.material_index = mat; f.normal_update()
            d = (pts[min(end + 1, n - 1)] - pts[max(end - 1, 0)]).normalized() * (1 if end else -1)
            if f.normal.dot(d) < 0: f.normal_flip()

def ring_around(bm, center, radius, y, thick, mat, wraps=2, gap=.035):
    """Úvaz z lana kolem kmene: několik závitů (prstenců) nad sebou; center = (x, z) ve hře."""
    for w in range(wraps):
        pts = [G(center[0] + math.cos(t / 20 * math.tau) * radius, y + w * gap, center[1] + math.sin(t / 20 * math.tau) * radius) for t in range(20)]
        tube_out(bm, pts, [thick] * 20, 7, mat, closed=True)

def build_platform_v2(plan):
    mats = [material('plank%d' % i, c) for i, c in enumerate([(.42, .36, .29), (.38, .33, .27), (.45, .39, .31), (.34, .3, .25), (.4, .35, .28), (.47, .41, .33)])]
    beam_m = material('beam', (.3, .25, .2)); iron = material('iron', (.08, .07, .065), .55, .6)
    rung_m = material('rung', (.46, .38, .28)); rope = material('rope', (.42, .36, .25), 1)
    allm = mats + [beam_m, iron, rung_m, rope]
    BEAM, IRON, RUNG, ROPE = 6, 7, 8, 9
    rnd = random.Random(99)
    y = plan['height']; left, right, back, front = plan['left'], plan['right'], plan['back'], plan['front']
    TX, TZ, tr = plan['tx'], plan['tz'], .66
    bm = bmesh.new()
    jx = [TX - tr - .05, TX + tr + .05, (TX + tr + right) / 2 + .1, right - .3]  # trámy pod palubou (x)
    # ---- prkna: různé šířky, mezery, střídané spoje nad trámy, jedno vyměněné ----
    widths = []; z = back
    while z < front - .05:
        w = rnd.choice([.2, .22, .24, .26, .28]); widths.append(min(w, front - z)); z += widths[-1]
    scale = (front - back) / sum(widths); widths = [w * scale for w in widths]
    z = back; patched = rnd.randrange(3, len(widths) - 3)
    for i, w in enumerate(widths):
        zc = z + w / 2; z += w; bw = w - rnd.uniform(.012, .022)
        l0 = left + rnd.uniform(-.07, .03); r0 = right + rnd.uniform(-.03, .09); dy = rnd.uniform(-.004, .004)
        if abs(zc - TZ) < tr + w / 2:
            cut = math.sqrt(max(0, tr ** 2 - (zc - TZ) ** 2)) + .035
            spans = [(l0, TX - cut), (TX + cut, r0)]
        else:
            spans = [(l0, r0)]
        for a, b in spans:
            # dlouhé prkno rozdělit na sraz nad jedním z trámů (střídavě podle řady)
            joints = [x for x in jx[1:-1] if a + .7 < x < b - .7]
            if joints and b - a > 2.2:
                j = joints[i % len(joints)]; parts = [(a, j - .004), (j + .004, b)]
            else:
                parts = [(a, b)]
            for pa, pb in parts:
                mi = i % 6; th = .055; yy = y - .028 + dy
                if i == patched: mi = 5; th = .065; yy += .006  # vyměněné prkno: světlejší, o kus silnější
                board(bm, pa, pb, yy, zc, bw, th, mi, rnd)
    # ---- rám: trámy, obvod, příčky ----
    for bx in jx:
        beam_between(bm, (bx, y - .13, back + .04), (bx, y - .13, front - .04), .12, .15, BEAM)
    for zz in (front - .06, back + .06):
        beam_between(bm, (left + .02, y - .12, zz), (right - .02, y - .12, zz), .14, .08, BEAM)
    for xx in (left + .06, right - .06):
        beam_between(bm, (xx, y - .12, back + .06), (xx, y - .12, front - .06), .1, .08, BEAM)
    for a, b in zip(jx, jx[1:]):  # příčky mezi trámy uprostřed
        zm = (back + front) / 2 + (.35 if a < TX + tr + .1 else 0)
        beam_between(bm, (a + .06, y - .15, zm), (b - .06, y - .15, zm), .06, .1, BEAM)
    # lemová prkna po obvodu (čelo paluby), s mezerou v místě žebříku
    lx, lz = plan['climb']
    for zz, sgn in ((front + .015, 1), (back - .015, -1)):
        segs = [(left, lx - .35), (lx + .35, right)] if sgn > 0 else [(left, right)]
        for a, b in segs:
            board(bm, a, b, y - .1, zz, .03, .17, 3 if sgn > 0 else 4, rnd, chip=False)
    for xx in (left - .015, right + .015):
        box_mesh(bm, G(xx, y - .1, (back + front) / 2), (.03, front - back, .17), BEAM)
    # ocelové pásky na rozích rámu
    for xx in (left + .05, right - .05):
        for zz in (back + .05, front - .05):
            box_mesh(bm, G(xx, y - .12, zz), (.16, .16, .1), IRON)
    # ---- vzpěry ke kmeni: úvazy z lana, špalíky pod rámem ----
    low = y - 1.8
    for px, pz in [(right - .3, front - .25), (right - .3, back + .3), (TX - tr - .05, front - .25), (TX + tr + .05, front - .25), (left + .25, back + .3)]:
        a = math.atan2(pz - TZ, px - TX)
        foot = (TX + math.cos(a) * .5, low, TZ + math.sin(a) * .5)
        beam_between(bm, foot, (px, y - .22, pz), .1, .1, BEAM)
        box_mesh(bm, G(px, y - .2, pz), (.16, .16, .08), BEAM)  # opěrný špalík
    ring_around(bm, (TX, TZ), .5 + .045, low - .07, .03, ROPE, wraps=3)
    ring_around(bm, (TX, TZ), .58, y - .35, .028, ROPE, wraps=2)
    # ---- hlavičky hřebíků v řadách nad trámy ----
    z = back
    for w in widths:
        zc = z + w / 2; z += w
        for bx in jx:
            if abs(zc - TZ) < tr + w / 2 and abs(bx - TX) < tr + .2:
                continue
            for s in (-1, 1):
                c = G(bx + s * .025 + rnd.uniform(-.01, .01), y + .003, zc + s * w * .25)
                bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=.012, radius2=.009, depth=.008, matrix=Matrix.Translation(c))
    for f in bm.faces:
        if f.material_index == 0 and len(f.verts) in (6, 8) and f.calc_area() < .002:
            f.material_index = IRON
    # ---- žebřík: bočnice z kulatiny, příčle omotané lanem, úvaz k rámu ----
    top = (lx, y + .45, front + .06); foot = (lx, 0.0, lz - .08)
    for s in (-1, 1):
        a = G(foot[0] + s * .27, foot[1] - .05, foot[2]); b = G(top[0] + s * .25, top[1], top[2])
        pts = [a.lerp(b, t / 8) + Vector((0, 0, 0)) for t in range(9)]
        tube_out(bm, pts, [.042 - .006 * t / 8 for t in range(9)], 9, BEAM)
    n = 12
    for i in range(1, n):
        f = i / n
        c = [foot[k] + (top[k] - foot[k]) * f for k in range(3)]
        tube_out(bm, [G(c[0] - .3, c[1], c[2]), G(c[0], c[1] + .006, c[2]), G(c[0] + .3, c[1], c[2])], [.026, .03, .026], 8, RUNG)
        for s in (-1, 1):  # omotávka: dva tenké prstence kolem spoje
            for k in (-1, 1):
                cx = c[0] + s * (.26 - .01 * f) + k * .022
                pts = [G(cx, c[1] + math.cos(t / 10 * math.tau) * .05, c[2] + math.sin(t / 10 * math.tau) * .05) for t in range(10)]
                tube_out(bm, pts, [.012] * 10, 5, ROPE, closed=True)
    for s in (-1, 1):  # úvaz žebříku k lemovému prknu
        cx = lx + s * .25
        pts = [G(cx + math.cos(t / 10 * math.tau) * .07, y - .1, front + .03 + math.sin(t / 10 * math.tau) * .07) for t in range(10)]
        tube_out(bm, pts, [.014] * 10, 5, ROPE, closed=True)
    ob = obj_from_bmesh('platform', bm, allm)
    bev = ob.modifiers.new('bevel', 'BEVEL'); bev.width = .006; bev.segments = 2; bev.limit_method = 'ANGLE'; bev.angle_limit = math.radians(60)  # jen ostré hrany prken a trámů, ne oblá lana
    print('platform_v2 faces', len(ob.data.polygons))
    return [ob]

plan = dict(height=2.96, left=-3.63, right=-.37, back=-3.22, front=-.48, tx=-3.63 + .9, tz=-3.22 + .65, climb=(-1.42, 1.66))
reset(); safe_export(os.path.join(HERE, 'platform_v2.glb'), build_platform_v2(plan))
