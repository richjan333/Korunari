"""Builds First Night hero assets in Blender and exports GLB files.

Run: blender -b --factory-startup -P spikes/prvni-noc/art/blender_assets.py
Game coordinates (x, y-up, z) map to Blender as (x, -z, y); the glTF exporter
converts back to Y-up, so the GLB uses game coordinates directly.
Material names are contracts read by forest.js.
"""
import math, random, os
import bpy, bmesh
from mathutils import Vector, Matrix, noise

OUT = os.path.dirname(os.path.abspath(__file__))
R = random.Random(4711)

def G(x, y, z):
    return Vector((x, -z, y))

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def material(name, rgb=(0.6, 0.6, 0.6), rough=0.9, metal=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*rgb, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    return m

def obj_from_bmesh(name, bm, mats):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    for m in mats:
        me.materials.append(m)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob

def export(path, objects):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True,
                              export_apply=True, export_yup=True, export_normals=True,
                              export_texcoords=True, export_vertex_color='ACTIVE' if hasattr(bpy.types, 'Mesh') else None,
                              export_materials='EXPORT', export_animations=False)

def safe_export(path, objects):
    try:
        export(path, objects)
    except TypeError:
        bpy.ops.object.select_all(action='DESELECT')
        for o in objects:
            o.select_set(True)
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True)
    print('EXPORTED', path, os.path.getsize(path))

# --------------------------------------------------------------------------
# Spruce: displaced trunk with flared roots, whorled branches with needle cards
# --------------------------------------------------------------------------
def tube(bm, pts, radii, sides, uvl, mat_index=0, cap=False):
    """Tapered tube along points (Blender space). Returns nothing."""
    rings = []
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        a = Vector((0, 0, 1)) if abs(d.z) < .9 else Vector((1, 0, 0))
        u = d.cross(a).normalized(); v = d.cross(u).normalized()
        ring = []
        for s in range(sides + 1):
            t = s / sides * math.tau
            ring.append(bm.verts.new(p + (u * math.cos(t) + v * math.sin(t)) * radii[i]))
        rings.append(ring)
    uv = bm.loops.layers.uv.verify()
    length = 0
    for i in range(len(rings) - 1):
        seg = (pts[i + 1] - pts[i]).length
        for s in range(sides):
            f = bm.faces.new((rings[i][s], rings[i][s + 1], rings[i + 1][s + 1], rings[i + 1][s]))
            f.material_index = mat_index; f.smooth = True
            co = [(s / sides, length), ((s + 1) / sides, length), ((s + 1) / sides, length + seg), (s / sides, length + seg)]
            for l, c in zip(f.loops, co):
                l[uv].uv = (c[0] * uvl[0], c[1] * uvl[1])
        length += seg

def card(bm, origin, along, side, length, width, mat_index):
    uv = bm.loops.layers.uv.verify()
    a = origin + side * (width / 2); b = origin - side * (width / 2)
    v = [bm.verts.new(a), bm.verts.new(a + along * length), bm.verts.new(b + along * length), bm.verts.new(b)]
    f = bm.faces.new(v); f.material_index = mat_index; f.smooth = True
    for l, c in zip(f.loops, [(0, 1), (1, 1), (1, 0), (0, 0)]):
        l[uv].uv = c

def build_spruce(name, height=26.0, r0=.62, r1=.07, crown=6.4, seed=0):
    rnd = random.Random(seed)
    bark = material('bark', (.35, .27, .2)); needles = material('needles', (.15, .22, .12))
    wood = material('branchwood', (.25, .19, .14))
    # trunk mesh with vertex colors (moss near roots, on the shaded side)
    bm = bmesh.new(); uv = bm.loops.layers.uv.verify(); col = bm.loops.layers.color.verify()
    sides, rows = 56, 150
    ys = [-.35 + (height + .35) * (i / rows) ** 1.35 for i in range(rows + 1)]
    ph = rnd.random() * 6
    grid = []
    for y in ys:
        k = max(0, y) / height
        base = r0 + (r1 - r0) * k ** .85
        ring = []
        for s in range(sides + 1):
            a = s / sides * math.tau
            flare = 1 + 1.45 * math.exp(-max(y, 0) * 1.7) * max(0, math.cos(7 * a + ph)) ** 1.6 + .35 * math.exp(-max(y, 0) * 1.2)
            ridge = noise.noise(Vector((math.cos(a) * 3.2, math.sin(a) * 3.2, y * .18 + seed))) * .07
            plate = noise.noise(Vector((math.cos(a) * 9, math.sin(a) * 9, y * 1.1 + seed * 3))) * .03
            r = base * flare * (1 + ridge + plate)
            bend = math.sin(y * .21 + ph) * .06 * (y / height)
            ring.append(bm.verts.new(G(math.cos(a) * r + bend, y, math.sin(a) * r)))
        grid.append(ring)
    circ = math.tau * r0
    for i in range(rows):
        for s in range(sides):
            f = bm.faces.new((grid[i][s], grid[i][s + 1], grid[i + 1][s + 1], grid[i + 1][s])); f.smooth = True
            for l, (ss, ii) in zip(f.loops, [(s, i), (s + 1, i), (s + 1, i + 1), (s, i + 1)]):
                l[uv].uv = (ss / sides * 3, ys[ii] / (circ / 3))
                a = ss / sides * math.tau; y = ys[ii]
                moss = min(1, math.exp(-max(y, 0) * .8) * (.5 + .5 * math.cos(a - ph)) * 1.5)
                moss += max(0, noise.noise(Vector((math.cos(a) * 2, math.sin(a) * 2, y * .6)))) * .5 * math.exp(-y * .15)
                moss = min(1, moss)
                c = (1 - moss) * Vector((1, 1, 1)) + moss * Vector((.48, .62, .28))
                l[col] = (c.x, c.y, c.z, 1)
    trunk = obj_from_bmesh(name + '_trunk', bm, [bark])

    # surface roots
    bm = bmesh.new()
    for i in range(7):
        a = ph + i * math.tau / 7 + rnd.uniform(-.25, .25); L = rnd.uniform(.7, 1.3)
        pts, rad = [], []
        for j in range(9):
            f = j / 8
            d = r0 * .75 + L * f
            pts.append(G(math.cos(a) * d + math.sin(f * 4 + i) * .06, .2 * (1 - f) ** 1.8 - .1, math.sin(a) * d))
            rad.append(r0 * .3 * (1 - f * .9))
        tube(bm, pts, rad, 10, (1, .8))
    roots = obj_from_bmesh(name + '_roots', bm, [bark])

    # branches: dead stubs low, living whorls above the crown line
    bm = bmesh.new(); cards = bmesh.new()
    y = 1.6
    while y < crown:
        a = rnd.random() * math.tau; L = rnd.uniform(.12, .35)
        base = G(math.cos(a) * r0 * .6, y, math.sin(a) * r0 * .6)
        tip = base + G(math.cos(a) * L, -L * .5, math.sin(a) * L)
        tube(bm, [base, (base + tip) / 2, tip], [.04, .028, .01], 6, (1, 1))
        y += rnd.uniform(.7, 1.4)
    y = crown; level = 0
    while y < height - .6:
        k = (y - crown) / (height - crown)
        n = rnd.randint(5, 7)
        for b in range(n):
            a = b / n * math.tau + level * .7 + rnd.uniform(-.25, .25)
            L = (3.4 * (1 - k) ** .95 + .45) * rnd.uniform(.82, 1.12)
            trunk_r = (r0 + (r1 - r0) * (y / height) ** .85) * .7
            pts, rad = [], []
            steps = 6
            dirv = Vector((math.cos(a), math.sin(a)))
            for j in range(steps + 1):
                f = j / steps
                droop = -L * (.28 * f * f) + L * .12 * f ** 3   # sag, then tip turns up
                d = trunk_r + L * f
                pts.append(G(dirv.x * d, y + droop + .05 * math.sin(f * 7 + b), dirv.y * d))
                rad.append(max(.012, .075 * (1 - k * .6) * (1 - f * .85)))
            tube(bm, pts, rad, 5, (1, 2))
            # needle sprays: flat card + tilted card per segment, overlapping
            for j in range(steps):
                f = j / steps
                p0, p1 = pts[j], pts[j + 1]
                along = (p1 - p0).normalized()
                side = along.cross(Vector((0, 0, 1))).normalized()
                seg = (p1 - p0).length
                w = (1.15 - f * .6) * (.5 + .6 * (1 - k))
                start = p0 - along * seg * .25
                card(cards, start, along, side, seg * 1.6, w, 0)
                tilt = (side * math.cos(.9) + Vector((0, 0, 1)) * math.sin(.9)).normalized()
                card(cards, start + Vector((0, 0, -.04)), along, tilt, seg * 1.5, w * .85, 0)
                if j % 2 == 0:
                    tilt2 = (side * math.cos(-.8) + Vector((0, 0, 1)) * math.sin(-.8)).normalized()
                    card(cards, start, along, tilt2, seg * 1.4, w * .7, 0)
                # secondary twigs: short side shoots that fill the crown between whorls
                if 0 < j < steps - 1:
                    for sgn in (-1, 1):
                        sd = (along * .55 + side * sgn * .85 + Vector((0, 0, rnd.uniform(-.25, .1)))).normalized()
                        tl = seg * rnd.uniform(1.1, 1.7) * (1 - f * .4)
                        o = p0 + along * seg * rnd.uniform(.2, .8)
                        sside = sd.cross(Vector((0, 0, 1))).normalized()
                        card(cards, o, sd, sside, tl, w * .62, 0)
                        card(cards, o, sd, (sside * .6 + Vector((0, 0, .8))).normalized(), tl * .9, w * .5, 0)
        y += rnd.uniform(.34, .5) * (1 - k * .35); level += 1
    # leader
    top = height
    for i in range(10):
        f = i / 9; yy = height - 2.4 + f * 2.6
        side = Vector((math.cos(i * 2.4), math.sin(i * 2.4), 0))
        card(cards, G(0, yy, 0), Vector((0, 0, 1)) * .1 + side.normalized() * .9, Vector((0, 0, 1)).cross(side).normalized(), 1.1 * (1 - f) + .3, .4, 0)
    branches = obj_from_bmesh(name + '_branches', bm, [wood])
    foliage = obj_from_bmesh(name + '_needles', cards, [needles])
    print('spruce', name, 'trunk verts', len(trunk.data.vertices), 'cards', len(foliage.data.polygons))
    return [trunk, roots, branches, foliage]

# --------------------------------------------------------------------------
# Platform: planks around the trunk, joists, braces, nails, lashed ladder
# --------------------------------------------------------------------------
def board(bm, x0, x1, y, z, width, thick, mat, rnd, chip=True):
    """Plank whose long axis runs along game X, with chipped ends and twist."""
    uv = bm.loops.layers.uv.verify()
    L = x1 - x0
    nx = max(2, int(L / .25))
    ends = [rnd.uniform(-.04, .04), rnd.uniform(-.04, .04)]  # angled saw cuts
    twist = rnd.uniform(-.012, .012); sag = rnd.uniform(.0, .012)
    verts = {}
    for i in range(nx + 1):
        f = i / nx
        for side in (0, 1):
            for top in (0, 1):
                zz = z + (side - .5) * width
                xx = x0 + L * f + (ends[0] if f == 0 else ends[1] if f == 1 else 0) * (side - .5) * 2
                yy = y + (top - .5) * thick - sag * math.sin(f * math.pi) + twist * (side - .5) * math.sin(f * math.pi)
                if chip and top and (f in (0, 1)) and rnd.random() < .5:
                    yy -= rnd.uniform(.004, .014)
                verts[i, side, top] = bm.verts.new(G(xx, yy, zz))
    def quad(a, b, c, d, uvs):
        f = bm.faces.new((a, b, c, d)); f.material_index = mat; f.smooth = False
        for l, u in zip(f.loops, uvs):
            l[uv].uv = (u[1], u[0])  # grain of the cedar texture runs along V
    sc = .7
    for i in range(nx):
        u0, u1 = (x0 + L * i / nx) * sc, (x0 + L * (i + 1) / nx) * sc
        quad(verts[i, 0, 1], verts[i, 1, 1], verts[i + 1, 1, 1], verts[i + 1, 0, 1], [(u0, z * 3), (u0, z * 3 + width * 3), (u1, z * 3 + width * 3), (u1, z * 3)])
        quad(verts[i, 0, 0], verts[i + 1, 0, 0], verts[i + 1, 1, 0], verts[i, 1, 0], [(u0, 0), (u1, 0), (u1, .2), (u0, .2)])
        quad(verts[i, 0, 0], verts[i, 0, 1], verts[i + 1, 0, 1], verts[i + 1, 0, 0], [(u0, .1), (u0, .14), (u1, .14), (u1, .1)])
        quad(verts[i, 1, 0], verts[i + 1, 1, 0], verts[i + 1, 1, 1], verts[i, 1, 1], [(u0, .3), (u1, .3), (u1, .34), (u0, .34)])
    for i, s in ((0, 1), (nx, -1)):
        a, b, c, d = verts[i, 0, 0], verts[i, 1, 0], verts[i, 1, 1], verts[i, 0, 1]
        if s < 0:
            a, b, c, d = b, a, d, c
        quad(a, b, c, d, [(.5, .5), (.52, .5), (.52, .52), (.5, .52)])

def box_mesh(bm, center, size, mat, rot=None):
    uv = bm.loops.layers.uv.verify()
    res = bmesh.ops.create_cube(bm, size=1.0)
    vs = res['verts']
    S = Matrix.Diagonal((*size, 1))
    M = Matrix.Translation(center) @ (rot.to_4x4() if rot else Matrix()) @ S
    bmesh.ops.transform(bm, matrix=M, verts=vs)
    faces = {f for v in vs for f in v.link_faces}
    for f in faces:
        f.material_index = mat
        for l in f.loops:
            co = l.vert.co
            l[uv].uv = (co.x * .7 + co.y * .7, co.z * 2.5)

def beam_between(bm, p, q, w, h, mat):
    p, q = G(*p), G(*q)
    d = q - p
    rot = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix()
    box_mesh(bm, (p + q) / 2, (w, h, d.length), mat, rot)

def build_platform(plan):
    mats = [material('plank%d' % i, c) for i, c in enumerate([(.42, .36, .29), (.38, .33, .27), (.45, .39, .31), (.34, .3, .25), (.4, .35, .28), (.47, .41, .33)])]
    beam_m = material('beam', (.3, .25, .2)); iron = material('iron', (.08, .07, .065), .55, .6)
    rung_m = material('rung', (.46, .38, .28)); rope = material('rope', (.42, .36, .25), 1)
    allm = mats + [beam_m, iron, rung_m, rope]
    BEAM, IRON, RUNG, ROPE = 6, 7, 8, 9
    rnd = random.Random(99)
    y = plan['height']; left, right, back, front = plan['left'], plan['right'], plan['back'], plan['front']
    TX, TZ, tr = plan['tx'], plan['tz'], .66
    bm = bmesh.new()
    rows = 12; rw = (front - back) / rows
    for i in range(rows):
        z = back + (i + .5) * rw
        w = rw - rnd.uniform(.015, .03)
        l0 = left + rnd.uniform(-.08, .04); r0 = right + rnd.uniform(-.04, .1)
        dy = rnd.uniform(-.006, .006)
        if abs(z - TZ) < tr + rw / 2:
            cut = math.sqrt(max(0, tr ** 2 - (z - TZ) ** 2)) + .04
            segs = [(l0, TX - cut), (TX + cut, r0)]
        else:
            segs = [(l0, r0)]
        for a, b in segs:
            if b - a > .15:
                board(bm, a, b, y - .028 + dy, z, w, .055, i % 6, rnd)
    jx = [TX - tr - .05, TX + tr + .05, right - .3]
    for bx in jx:
        beam_between(bm, (bx, y - .13, back + .04), (bx, y - .13, front - .04), .12, .15, BEAM)
    for z in (front - .06, back + .06):
        beam_between(bm, (left + .05, y - .12, z), (right - .05, y - .12, z), .13, .06, BEAM)
    low = y - 1.8
    for px, pz in [(right - .3, front - .25), (right - .3, back + .3), (TX - tr - .05, front - .25), (TX + tr + .05, front - .25)]:
        a = math.atan2(pz - TZ, px - TX)
        beam_between(bm, (TX + math.cos(a) * .5, low, TZ + math.sin(a) * .5), (px, y - .2, pz), .1, .1, BEAM)
    # nails
    for i in range(rows):
        z = back + (i + .5) * rw
        for bx in jx:
            if abs(z - TZ) < tr + rw / 2 and bx < right - 1:
                continue
            for s in (-1, 1):
                c = G(bx + s * .03, y + .002, z + s * .045)
                bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=.011, radius2=.011, depth=.008, matrix=Matrix.Translation(c))
    for f in bm.faces:
        if f.material_index == 0 and len(f.verts) in (6, 8) and f.calc_area() < .002:
            f.material_index = IRON
    # ladder
    lx, lz = plan['climb']
    top = (lx, y + .45, front + .06); foot = (lx, 0.0, lz - .08)
    for s in (-1, 1):
        beam_between(bm, (foot[0] + s * .27, foot[1] - .05, foot[2]), (top[0] + s * .25, top[1], top[2]), .07, .055, BEAM)
    n = 12
    for i in range(1, n):
        f = i / n
        c = [foot[k] + (top[k] - foot[k]) * f for k in range(3)]
        tube(bm, [G(c[0] - .3, c[1], c[2]), G(c[0], c[1] + .005, c[2]), G(c[0] + .3, c[1], c[2])], [.026, .029, .026], 8, (1, 1), RUNG)
        for s in (-1, 1):
            rc = G(c[0] + s * (.26 - .01 * f), c[1], c[2])
            bmesh.ops.create_cone(bm, cap_ends=False, segments=10, radius1=.05, radius2=.05, depth=.05,
                                  matrix=Matrix.Translation(rc) @ Matrix.Rotation(math.pi / 2, 4, 'Y'))
    for f in bm.faces:
        pass
    ob = obj_from_bmesh('platform', bm, allm)
    # rope rings created by create_cone default to material 0: retag by size
    me = ob.data
    for p in me.polygons:
        c = p.center
        if p.material_index == 0 and p.area < .004 and c.z < y - .1:
            p.material_index = ROPE
    bev = ob.modifiers.new('bevel', 'BEVEL'); bev.width = .006; bev.segments = 2; bev.limit_method = 'ANGLE'
    print('platform faces', len(me.polygons))
    return [ob]

# --------------------------------------------------------------------------
# Survivor: skin-modifier body parts with pivots for walk animation
# --------------------------------------------------------------------------
def skin_part(name, chain, radii, mat, origin, smooth=2):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    vs = [bm.verts.new(G(*p)) for p in chain]
    for a, b in zip(vs, vs[1:]):
        bm.edges.new((a, b))
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    ob.modifiers.new('skin', 'SKIN')
    for v, r in zip(me.skin_vertices[0].data, radii):
        v.radius = r
    me.skin_vertices[0].data[0].use_root = True
    sub = ob.modifiers.new('sub', 'SUBSURF'); sub.levels = smooth; sub.render_levels = smooth
    me.materials.append(mat)
    bpy.context.view_layer.objects.active = ob
    for m in list(ob.modifiers):
        bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True)
        bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.ops.object.shade_smooth()
    # set origin at the pivot so the game can rotate the limb
    o = G(*origin)
    me.transform(Matrix.Translation(-o)); ob.location = o
    return ob

def blob(name, center, scale, mat, parent=None, seg=24):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, location=G(*center))
    ob = bpy.context.active_object; ob.name = name
    ob.scale = (scale[0], scale[2], scale[1])
    bpy.ops.object.transform_apply(scale=True)
    bpy.ops.object.shade_smooth()
    ob.data.materials.append(mat)
    return ob

def rbox(name, center, size, mat, bevel=.02):
    bpy.ops.mesh.primitive_cube_add(location=G(*center))
    ob = bpy.context.active_object; ob.name = name
    ob.scale = (size[0] / 2, size[2] / 2, size[1] / 2)
    bpy.ops.object.transform_apply(scale=True)
    b = ob.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 3
    bpy.ops.object.modifier_apply(modifier='b')
    bpy.ops.object.shade_smooth()
    ob.data.materials.append(mat)
    return ob

def join(name, obs, origin):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.join()
    ob = bpy.context.active_object; ob.name = name; ob.data.name = name
    o = G(*origin)
    bpy.context.scene.cursor.location = o
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    return ob

def build_survivor():
    coat = material('coat', (.13, .1, .065), .85); pants = material('pants', (.1, .095, .07), .9)
    skin = material('skin', (.5, .3, .2), .6); boot = material('boot', (.035, .028, .022), .55)
    pack = material('pack', (.12, .09, .05), .9); hair = material('hair', (.05, .035, .025), .9)
    strap = material('strap', (.03, .025, .02), .7); roll = material('bedroll', (.16, .17, .1), .95)
    torso = skin_part('t_core', [(0, .78, 0), (0, .95, 0), (0, 1.15, .01), (0, 1.27, 0)], [(.17, .12), (.16, .11), (.2, .13), (.13, .09)], coat, (0, 0, 0))
    hood = blob('t_hood', (0, 1.3, -.06), (.17, .1, .12), coat)
    head = blob('t_head', (0, 1.42, .02), (.105, .125, .11), skin)
    hairc = blob('t_hair', (0, 1.47, -.005), (.112, .085, .115), hair)
    beard = blob('t_beard', (0, 1.36, .07), (.085, .07, .06), hair)
    nose = blob('t_nose', (0, 1.42, .118), (.018, .026, .02), skin, seg=12)
    belt = rbox('t_belt', (0, .8, 0), (.36, .05, .26), strap, .01)
    pocket = [rbox('t_pk%d' % s, (s * .09, 1.05, .12), (.1, .1, .03), coat, .01) for s in (-1, 1)]
    bag = rbox('t_pack', (0, 1.05, -.19), (.3, .4, .17), pack, .04)
    bedroll = bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=.075, depth=.36, location=G(0, 1.29, -.2), rotation=(0, math.pi / 2, 0))
    br = bpy.context.active_object; br.name = 't_roll'; br.data.materials.append(roll); bpy.ops.object.shade_smooth()
    straps = [rbox('t_st%d' % s, (s * .08, 1.12, .085), (.035, .32, .02), strap, .005) for s in (-1, 1)]
    body = join('body', [torso, hood, head, hairc, beard, nose, belt, bag, br] + pocket + straps, (0, 0, 0))
    parts = [body]
    for s, nm in ((-1, 'armR'), (1, 'armL')):
        arm = skin_part(nm + '_s', [(s * .21, 1.2, 0), (s * .24, .98, .02), (s * .25, .78, .05)], [(.075, .075), (.062, .062), (.05, .05)], coat, (s * .21, 1.15, 0))
        hand = blob(nm + '_h', (s * .25, .72, .06), (.045, .06, .05), skin)
        cuff = blob(nm + '_c', (s * .25, .79, .05), (.058, .03, .058), coat)
        parts.append(join(nm, [arm, hand, cuff], (s * .21, 1.15, 0)))
    for s, nm in ((-1, 'legR'), (1, 'legL')):
        leg = skin_part(nm + '_s', [(s * .1, .82, 0), (s * .105, .46, .01), (s * .1, .16, 0)], [(.1, .1), (.08, .08), (.065, .065)], pants, (s * .1, .76, 0))
        knee = rbox(nm + '_pk', (s * .15, .5, .02), (.03, .1, .09), pants, .01)
        bt = rbox(nm + '_b', (s * .1, .07, .04), (.12, .15, .24), boot, .035)
        shaft = blob(nm + '_bs', (s * .1, .17, 0), (.075, .09, .08), boot)
        parts.append(join(nm, [leg, knee, bt, shaft], (s * .1, .76, 0)))
    return parts

def main():
    plan = dict(height=2.96, left=-3.63, right=-.37, back=-3.22, front=-.48, tx=-3.63 + .9, tz=-3.22 + .65, climb=(-1.42, 1.66))
    reset(); safe_export(os.path.join(OUT, 'spruce.glb'), build_spruce('hero', seed=3))
    reset(); safe_export(os.path.join(OUT, 'spruce_b.glb'), build_spruce('b', height=24, r0=.5, crown=4.6, seed=11))
    reset(); safe_export(os.path.join(OUT, 'platform.glb'), build_platform(plan))
    reset(); safe_export(os.path.join(OUT, 'survivor.glb'), build_survivor())

main()
