"""Les: předměty (kmen, pařez, balvany) a atlas jehličí ze CC0 modelů Poly Haven.

Spuštění: env -i HOME=$HOME PATH=/usr/bin DISPLAY=$DISPLAY blender -b --factory-startup -P les_assets.py -- <src> <out>
<src> = složka se staženými 1k glTF (fir_sapling, fir_sapling_medium, pine_sapling_small,
rock_moss_set_02, tree_stump_02, dead_tree_trunk_02). Do <out> zapíše les_props.glb, les_atlas.png a les_vetev.png
a vypíše rozměry pater pro forest-extra.js. Atlas je jen barva bez světla (slunce ve hře putuje).
"""
import os, sys, math
import bpy, numpy as np
from mathutils import Vector

SRC, OUT, *PART = sys.argv[sys.argv.index('--') + 1:]; PART = PART or ['atlas', 'vetev', 'props']
CELL = 512

def load(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, name, f'{name}_1k.gltf'))
    return {o.name: o for o in bpy.context.scene.objects if o.type == 'MESH'}

# ---------- atlas: pohledy shora na patra větví a z boku na celý stromek ----------
def stage(name, keep):
    obs = load(name); sc = bpy.context.scene
    for k, o in obs.items():
        o.hide_render = k != keep
    for m in bpy.data.materials:
        nt = m.node_tree; tex = [n for n in nt.nodes if n.type == 'TEX_IMAGE' and 'diff' in n.image.name.lower()]
        out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'); e = nt.nodes.new('ShaderNodeEmission')
        if tex: nt.links.new(tex[0].outputs['Color'], e.inputs['Color'])
        nt.links.new(e.outputs[0], out.inputs['Surface'])
    sc.render.engine = 'BLENDER_EEVEE'; sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'
    sc.render.resolution_x = sc.render.resolution_y = CELL
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
    o = obs[keep]; mw = np.array(o.matrix_world); v = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', v)
    v = v.reshape(-1, 3) @ mw[:3, :3].T + mw[:3, 3]
    base = v[v[:, 2] < v[:, 2].min() + .25]; axis = base[:, :2].mean(0)
    return sc, co, v, axis

def shot(sc, path):
    sc.render.filepath = path; bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(path); a = np.array(img.pixels[:]).reshape(img.size[1], img.size[0], 4)[::-1].copy(); bpy.data.images.remove(img)
    return a

def dilate(a, n=24):
    rgb, al = a[..., :3].copy(), a[..., 3]; have = al > .5
    for _ in range(n):
        s = np.zeros_like(rgb); c = np.zeros(al.shape)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            h = np.roll(have, (dy, dx), (0, 1)); s += np.roll(rgb, (dy, dx), (0, 1)) * h[..., None]; c += h
        new = ~have & (c > 0); rgb[new] = s[new] / c[new][:, None]; have = have | new
    rgb[~have] = a[..., :3][al > .5].mean(0) if (al > .5).any() else 0
    return np.dstack([rgb, al])

def save(a, path):
    img = bpy.data.images.new('o', a.shape[1], a.shape[0], alpha=True); img.alpha_mode = 'CHANNEL_PACKED'; img.pixels = a[::-1].astype(np.float32).ravel(); img.filepath_raw = path; img.file_format = 'PNG'; img.save()

if 'atlas' in PART:
    atlas = np.zeros((CELL * 4, CELL * 4, 4)); slot = 0; info = []
    def put(a):
        global slot; r, c = divmod(slot, 4); atlas[r * CELL:(r + 1) * CELL, c * CELL:(c + 1) * CELL] = dilate(a); slot += 1
    TREES = [('fir_sapling_medium', 'fir_sapling_medium_a_LOD0', 4), ('fir_sapling_medium', 'fir_sapling_medium_c_LOD0', 4), ('fir_sapling', 'fir_sapling_a', 2), ('pine_sapling_small', 'pine_sapling_small_a', 2)]
    for name, keep, layers in TREES:
        sc, co, v, ax = stage(name, keep); cam = co.data; top = v[:, 2].max(); rad = np.hypot(v[:, 0] - ax[0], v[:, 1] - ax[1]); L = []
        z0 = top * .04; edges = [z0 + (top - z0) * (1 - (1 - i / layers) ** 1.15) for i in range(layers + 1)]
        for i in range(layers):
            a, b = edges[i], edges[i + 1]; R = float(np.percentile(rad[(v[:, 2] >= a) & (v[:, 2] <= b)], 99.7)) * 1.02
            co.location = (ax[0], ax[1], 100); co.rotation_euler = (0, 0, 0); cam.ortho_scale = 2 * R; cam.clip_start = 100 - b; cam.clip_end = 100 - a
            put(shot(sc, os.path.join(OUT, 'tmp.png'))); L.append([round(R / top, 4), round(a / top, 4), round(b / top, 4)])
        half = float(np.percentile(np.abs(v[:, 0] - ax[0]), 99.9)) ; S = max(top, 2 * half) * 1.02
        co.location = (ax[0], ax[1] - 50, top / 2); co.rotation_euler = (math.pi / 2, 0, 0); cam.ortho_scale = S; cam.clip_start = .1; cam.clip_end = 100
        put(shot(sc, os.path.join(OUT, 'tmp.png'))); info.append((keep, round(float(top), 2), [[float(q) for q in l] for l in L], round(float(S / top), 4)))
    print('ATLAS', info)
    save(atlas, os.path.join(OUT, 'les_atlas.png'))

if 'vetev' in PART:
    # ---------- jedna větev shora: výseč patra velkého smrku, kořen vlevo ----------
    sc, co, v, ax = stage('fir_sapling_medium', 'fir_sapling_medium_a_LOD0'); cam = co.data; o = next(x for x in sc.objects if x.type == 'MESH' and not x.hide_render)
    v = v[::25]; dx, dy, z = v[:, 0] - ax[0], v[:, 1] - ax[1], v[:, 2]; r = np.hypot(dx, dy); an = np.degrees(np.arctan2(dy, dx)); best = None
    for zz in np.arange(1.2, 4.2, .15):
        for a0 in range(-180, 180, 6):
            d = (an - a0 + 180) % 360 - 180; m = (z > zz - .3) & (z < zz + .3) & (np.abs(d) < 24); far = m & (r > 1.5); score = far.sum() + 2 * (m & (r > .8)).sum() - 1.2 * ((z > zz - .3) & (z < zz + .3) & (np.abs(d) > 24) & (np.abs(d) < 34) & (r > 1)).sum()
            if best is None or score > best[0]: best = (score, zz, a0)
    _, zz, a0 = best; print('VETEV', best)
    R = float(np.percentile(r[(np.abs(z - zz) < .3) & (np.abs((an - a0 + 180) % 360 - 180) < 24)], 99.8)); t = math.radians(a0)
    sc.render.resolution_x, sc.render.resolution_y = 1024, 512; cam.ortho_scale = R * 1.02; cam.clip_start = 100 - zz - .3; cam.clip_end = 100 - zz + .3
    co.location = (ax[0] + math.cos(t) * R / 2, ax[1] + math.sin(t) * R / 2, 100); co.rotation_euler = (0, 0, t)
    a = shot(sc, os.path.join(OUT, 'tmp.png'))
    py, px = np.mgrid[0:512, 0:1024]; rx = (px + .5) / 1024; ry = np.abs(py - 255.5) / 1024
    a[..., 3] *= ry < rx * math.tan(math.radians(25)) + .05  # sousední větve pryč
    save(dilate(a, 32), os.path.join(OUT, 'les_vetev.png'))

if 'props' in PART:
    # ---------- předměty: zjednodušené sítě, textury 512 px ----------
    keepers = []
    def props(name, tris, size=512):
        before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, name, f'{name}_1k.gltf'))
        for o in [x for x in bpy.data.objects if x not in before and x.type == 'MESH']:
            n = sum(len(p.vertices) - 2 for p in o.data.polygons); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, tris / n); d.use_collapse_triangulate = True
            bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='d')
            bb = [o.matrix_world @ Vector(c) for c in o.bound_box]; o.location.x -= (min(p.x for p in bb) + max(p.x for p in bb)) / 2; o.location.y -= (min(p.y for p in bb) + max(p.y for p in bb)) / 2
            for p in o.data.polygons: p.use_smooth = True
            keepers.append(o)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    props('dead_tree_trunk_02', 1400); props('tree_stump_02', 1000); props('rock_moss_set_02', 420)
    for img in bpy.data.images:
        if img.size[0] > 512: img.scale(512, 512)
    bpy.ops.object.select_all(action='DESELECT')
    for o in keepers: o.select_set(True)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    p = os.path.join(OUT, 'les_props.glb')
    bpy.ops.export_scene.gltf(filepath=p, export_format='GLB', export_image_format='JPEG', export_jpeg_quality=82, export_apply=True, export_animations=False, use_selection=True)
    print('PROPS', [(o.name, len(o.data.polygons)) for o in keepers], os.path.getsize(p))
