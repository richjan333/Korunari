"""V2 postav: stejná kostra a měřítko jako mpfb_survivor_rig.py, hezčí vzhled -> survivor_rig_v2.glb / marta_rig_v2.glb.

Oproti v1: obočí a řasy, teplejší barva vlasů (hrdina hnědá, Marta kaštanová; přebarveno v texturách), textury 1024 px místo 512,
oblečení s jemným opotřebením (skvrny a vybledlá místa místo jednolité barvy).
Přepínač ve hře: ?modely=v2.

Původní popis (v1): Skinned survivor for the game: MPFB (MakeHuman, CC0 system assets) + game_engine rig -> survivor_rig.glb.

Run: env -i HOME=$HOME PATH=/usr/bin blender -b -P spikes/prvni-noc/art/mpfb_survivor_rig_v2.py [-- marta]
Characters: hero (default) -> survivor_rig.glb, marta (carpenter, 2nd night) -> marta_rig.glb.
Requires the MPFB extension and makehuman_system_assets_cc0 installed in its user data.
The game drives the bones procedurally (walk, idle, climb, work, pick up), so no clips
are exported. Bone names are the contract: pelvis, spine_01..03, neck_01, head,
clavicle_*, upperarm_*, lowerarm_*, hand_*, thigh_*, calf_*, foot_*, ball_*.
Character faces +Z in glTF (Blender -Y).
"""
import os, json, struct
import bpy
import numpy as np
from bl_ext.user_default.mpfb.services import HumanService, AssetService, TargetService

OUT = os.path.dirname(os.path.abspath(__file__))
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
AssetService.update_all_asset_lists()
A = lambda rel, kind: AssetService.find_asset_absolute_path(rel, kind)

import sys
WHO = (sys.argv[sys.argv.index('--') + 1:] or ['hero'])[0] if '--' in sys.argv else 'hero'
CHAR = {
    'hero': dict(macro={'gender': 1.0, 'age': .62, 'muscle': .62, 'weight': .55, 'height': .55},
                 skin='middleage_caucasian_male', out='survivor_rig_v2.glb',
                 gear=[('male_worksuit01', 'clothes', 'Clothes'), ('shoes06', 'clothes', 'Clothes'), ('short02', 'hair', 'Hair'),
                       ('eyebrow001', 'eyebrows', 'Eyebrows'), ('eyelashes02', 'eyelashes', 'Eyelashes')],
                 tint={'worksuit': (.36, .34, .22), 'shoe': (.2, .13, .08), 'short02': (.27, .19, .12)}),
    'marta': dict(macro={'gender': 0.0, 'age': .58, 'muscle': .6, 'weight': .5, 'height': .45},
                  skin='middleage_caucasian_female', out='marta_rig_v2.glb',
                  gear=[('male_worksuit01', 'clothes', 'Clothes'), ('shoes06', 'clothes', 'Clothes'), ('ponytail01', 'hair', 'Hair'),
                        ('eyebrow010', 'eyebrows', 'Eyebrows'), ('eyelashes03', 'eyelashes', 'Eyelashes')],
                  tint={'worksuit': (.3, .34, .38), 'shoe': (.16, .11, .08), 'ponytail01': (.34, .19, .11)}),  # faded blue carpenter overalls
}[WHO]
macro = TargetService.get_default_macro_info_dict()
macro.update(CHAR['macro'])
# NB: feet_on_ground=True misfits the rig (bones end up ~0.5 m high) - keep the default.
body = HumanService.create_human(scale=0.1, macro_detail_dict=macro)
rig = HumanService.add_builtin_rig(body, 'game_engine', import_weights=True)
HumanService.set_character_skin(A(f"{CHAR['skin']}/{CHAR['skin']}.mhmat", 'skins'), body, skin_type='GAMEENGINE')
gear = []
for name, kind, typ in CHAR['gear'] + [('low-poly', 'eyes', 'Eyes')]:
    path = A(f'{name}/{name}.mhclo', kind)
    print('ASSET', name, bool(path))
    if path:
        gear.append(HumanService.add_mhclo_asset(path, body, asset_type=typ, subdiv_levels=0, material_type='GAMEENGINE'))
HumanService.refit(body)
bpy.context.view_layer.update()
meshes = [body] + [g for g in gear if g]

# Bake shape keys (macro targets) and hide-under-clothes masks; keep the armature modifier.
for o in meshes:
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    if o.data.shape_keys:
        bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
    for m in list(o.modifiers):
        if m.type in ('MASK', 'SUBSURF'):
            bpy.ops.object.modifier_move_to_index(modifier=m.name, index=0)
            bpy.ops.object.modifier_apply(modifier=m.name)
    print('MESH', o.name, len(o.data.polygons), [m.type for m in o.modifiers], 'groups', len(o.vertex_groups))

# Tint clothes in the texture pixels (node tints do not reach glTF).
TEX = 1024
rng = np.random.default_rng(7 if WHO == 'hero' else 11)
def blotches(w, h, cells, amp):
    # hladký šum (bilineárně zvětšená mřížka) -> skvrny a vybledlá místa; dlaždicově, bez švů uvnitř UV ostrovů
    g = rng.uniform(-1, 1, (cells + 1, cells + 1)).astype(np.float32)
    ys, xs = np.linspace(0, cells, h, dtype=np.float32), np.linspace(0, cells, w, dtype=np.float32)
    y0, x0 = np.minimum(ys.astype(int), cells - 1), np.minimum(xs.astype(int), cells - 1); ty, tx = (ys - y0)[:, None], (xs - x0)[None, :]
    a, b, c, d = g[y0][:, x0], g[y0][:, x0 + 1], g[y0 + 1][:, x0], g[y0 + 1][:, x0 + 1]
    return (a * (1 - tx) * (1 - ty) + b * tx * (1 - ty) + c * (1 - tx) * ty + d * tx * ty) * amp
def tint(img, color, wear=True):
    if img.size[0] > TEX: img.scale(TEX, TEX)
    w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(-1, 4)
    lum = (px[:, :3] @ np.array([.3, .59, .11], dtype=np.float32))[:, None]
    solid = px[:, 3] > .5
    lum = lum / max(1e-4, float(np.median(lum[solid])) if solid.any() else 1.0)
    col = lum * np.array(color, np.float32)
    if wear:  # skvrny od hlíny (tmavší, do hněda) a vybledlá místa (světlejší, do šeda); jemné, aby zůstala čitelná barva
        n1 = blotches(w, h, 9, 1).reshape(-1, 1); n2 = blotches(w, h, 23, 1).reshape(-1, 1)
        dirt = np.clip(n1 * .9 + n2 * .4 - .35, 0, 1) * .45
        fade = np.clip(-n1 - .45, 0, 1) * .35
        col = col * (1 - dirt) + np.array([.16, .12, .08], np.float32) * dirt
        col = col * (1 - fade) + lum * .55 * fade
        col *= 1 + n2 * .06
    px[:, :3] = np.clip(col, 0, 1)
    img.pixels[:] = px.ravel(); img.update(); img.pack()
done = set()
for o in meshes:
    for slot in o.material_slots:
        m = slot.material
        if not m or not m.use_nodes: continue
        n = m.name.lower()
        for node in m.node_tree.nodes:
            if node.type == 'TEX_IMAGE' and node.image and node.image.name not in done and 'normal' not in node.image.name.lower():
                for key, colr in CHAR['tint'].items():
                    if key in n: tint(node.image, colr, wear=key == 'worksuit'); done.add(node.image.name); break
for img in bpy.data.images:
    if img.size[0] > TEX: img.scale(TEX, TEX)

# Keep only deform bones' weights that exist in the rig (MPFB adds helper groups).
bones = {b.name for b in rig.data.bones}
for o in meshes:
    for g in list(o.vertex_groups):
        if g.name not in bones: o.vertex_groups.remove(g)

bpy.ops.object.select_all(action='DESELECT')
rig.select_set(True)
for o in meshes: o.select_set(True)
print('BONES', len(bones), sorted(b for b in bones if not any(f in b for f in ('index', 'middle', 'ring', 'pinky', 'thumb'))))
path = os.path.join(OUT, CHAR['out'])
bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_image_format='JPEG',
                          export_jpeg_quality=85, export_animations=False, export_skins=True, export_morph=False,
                          export_def_bones=False, export_apply=False)

# glTF exporter marks MPFB materials as BLEND -> broken sorting in three.js; make them opaque, hair masked.
b = open(path, 'rb').read()
jl = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + jl]); rest = b[20 + jl:]
for m in j['materials']:
    if any(h in m['name'].lower() for h in ('short0', 'braid', 'ponytail', 'bob', 'long01', 'hair', 'eyebrow', 'eyelash')):
        m['alphaMode'] = 'MASK'; m['alphaCutoff'] = .45; m['doubleSided'] = True
    else:
        m['alphaMode'] = 'OPAQUE'; m['doubleSided'] = 'suit' in m['name']
js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
out = b[:12] + struct.pack('<I', len(js)) + b'JSON' + js + rest
out = out[:8] + struct.pack('<I', len(out)) + out[12:]
open(path, 'wb').write(out)
print('NODES', [n.get('name') for n in j['nodes'] if 'mesh' in n or n.get('name') in ('pelvis', 'Root')])
print('EXPORTED', path, os.path.getsize(path), 'skins', len(j.get('skins', [])), 'joints', [len(s['joints']) for s in j.get('skins', [])])
