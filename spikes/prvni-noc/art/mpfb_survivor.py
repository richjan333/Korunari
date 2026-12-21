"""Builds the survivor with MPFB (MakeHuman, CC0 system assets) and exports survivor_mh.glb.

Run: env -i HOME=$HOME PATH=/usr/bin blender -b -P spikes/prvni-noc/art/mpfb_survivor.py
Requires the MPFB extension and makehuman_system_assets_cc0 installed in its user data.
The game animates limbs by node: body, armL, armR, legL, legR. Meshes are split by
the default rig's bone weights, then each limb origin is set to its shoulder/hip pivot.
Game coordinates: x right, y up, z towards camera; character faces +z.
"""
import os, math
import bpy, bmesh
from mathutils import Vector
from bl_ext.user_default.mpfb.services import HumanService, AssetService, TargetService

OUT = os.path.dirname(os.path.abspath(__file__))
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
AssetService.update_all_asset_lists()
A = lambda rel, kind: AssetService.find_asset_absolute_path(rel, kind)

macro = TargetService.get_default_macro_info_dict()
macro.update({'gender': 1.0, 'age': .62, 'muscle': .62, 'weight': .55, 'height': .55})
body = HumanService.create_human(scale=0.1, macro_detail_dict=macro)
rig = HumanService.add_builtin_rig(body, 'default', import_weights=True)
HumanService.set_character_skin(A('middleage_caucasian_male/middleage_caucasian_male.mhmat', 'skins'), body, skin_type='GAMEENGINE')
gear = []
for rel, kind, typ in [('male_worksuit01/male_worksuit01.mhclo', 'clothes', 'Clothes'),
                       ('shoes06/shoes06.mhclo', 'clothes', 'Clothes'),
                       ('short02/short02.mhclo', 'hair', 'Hair'),
                       ('low-poly/low-poly.mhclo', 'eyes', 'Eyes')]:
    path = A(rel, kind)
    print('ASSET', rel, bool(path))
    if path:
        gear.append(HumanService.add_mhclo_asset(path, body, asset_type=typ, subdiv_levels=0, material_type='GAMEENGINE'))

# Fit rig + clothes to the modified body (macro sliders) before posing.
HumanService.refit(body)
bpy.context.view_layer.update()
print('RIGMW', [list(map(lambda x: round(x,3), r)) for r in rig.matrix_world], 'local', tuple(round(c,3) for c in rig.data.bones['upperarm01.L'].head_local), 'bodymw', [round(x,3) for x in body.matrix_world.to_scale()], 'parent', rig.parent, body.parent.name if body.parent else None, 'rigscale', tuple(rig.scale))
print('FIT', tuple(round(c, 3) for c in rig.matrix_world @ rig.data.bones['upperarm01.L'].head_local))

# Pose: swing each upper arm from the rest pose to hang down along the body
# (rotation computed in armature space, then converted to the bone's local space).
bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='POSE')
for side, sgn in (('L', 1), ('R', -1)):
    b = rig.pose.bones.get(f'upperarm01.{side}')
    if not b: continue
    rest = b.bone.matrix_local.to_quaternion()
    cur = (b.bone.tail_local - b.bone.head_local).normalized()
    want = Vector((sgn * .2, -.05, -1)).normalized()   # down, slightly out and forward (Blender: -Y is front)
    qw = cur.rotation_difference(want)
    b.rotation_mode = 'QUATERNION'; b.rotation_quaternion = rest.inverted() @ qw @ rest
bpy.context.view_layer.update()
bpy.ops.object.mode_set(mode='OBJECT')
for o in [body] + [g for g in gear if g]:
    print('GROUPS', o.name, len(o.vertex_groups), [g.name for g in o.vertex_groups][:12])

meshes = [body] + [g for g in gear if g]
# Pivots from the posed bones (world space), taken before the rig is removed.
def pose_head(bone):
    return rig.matrix_world @ rig.pose.bones[bone].head
PIVOTS = {'body': Vector((0, 0, 0)), 'armL': pose_head('upperarm01.L'), 'armR': pose_head('upperarm01.R'),
          'legL': pose_head('upperleg01.L'), 'legR': pose_head('upperleg01.R')}
PIVOT_BONES = [b.name for b in rig.data.bones]
print('PIVOTS', {k: tuple(round(c, 3) for c in v) for k, v in PIVOTS.items()})
# Bake the evaluated result (shape keys + masks + armature pose) into plain meshes,
# keeping vertex groups for the limb split.
dg = bpy.context.evaluated_depsgraph_get()
for o in meshes:
    ev = o.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
    names = [g.name for g in o.vertex_groups]
    mw = o.matrix_world.copy()
    o.modifiers.clear()
    if o.data.shape_keys:
        o.shape_key_clear()
    o.parent = None; o.matrix_world = mw
    o.data = me
    if len(o.vertex_groups) != len(names):
        print('VGWARN', o.name, len(o.vertex_groups), len(names))

# Recolor: olive-brown work clothes, dark leather boots. Done on the image pixels
# because node-level tints are not exported to glTF.
import numpy as np
def ramp(img, dark, light, keep=0.0):
    """Tint keeping the original texture detail: grey it, then multiply by the target colour."""
    if img.size[0] > 512: img.scale(512, 512)
    px = np.array(img.pixels[:], dtype=np.float32).reshape(-1, 4)
    lum = (px[:, :3] @ np.array([.3, .59, .11], dtype=np.float32))[:, None]
    lum = lum / max(1e-4, float(np.median(lum[px[:, 3] > .5])) if (px[:, 3] > .5).any() else 1.0)
    px[:, :3] = np.clip(lum * np.array(light, np.float32), 0, 1) * (1 - keep) + px[:, :3] * keep
    img.pixels[:] = px.ravel(); img.update(); img.pack()
done = set()
for o in [body] + [g for g in gear if g]:
    for slot in o.material_slots:
        m = slot.material
        if not m or not m.use_nodes: continue
        n = m.name.lower()
        for node in m.node_tree.nodes:
            if node.type == 'TEX_IMAGE' and node.image and node.image.name not in done and 'normal' not in node.image.name.lower():
                if 'worksuit' in n:
                    ramp(node.image, None, (.36, .34, .22)); done.add(node.image.name)
                elif 'shoe' in n:
                    ramp(node.image, None, (.2, .13, .08)); done.add(node.image.name)
            if node.type == 'BSDF_PRINCIPLED' and 'shoe' in n:
                node.inputs['Roughness'].default_value = .6

def head_of(bone):
    b = rig.data.bones[bone]; return rig.matrix_world @ b.head_local

# Split body and clothes into limbs by dominant bone weight group.
LIMB = {'armL': ['upperarm', 'lowerarm', 'wrist', 'finger', 'metacarpal', 'hand', 'thumb', 'index', 'middle', 'ring', 'pinky'], 'legL': ['upperleg', 'lowerleg', 'foot', 'toe'], }
def limb_of(name):
    side = 'L' if name.lower().endswith('.l') else 'R' if name.lower().endswith('.r') else None
    if side is None: return 'body'
    if any(name.lower().startswith(p) for p in LIMB['armL']): return 'arm' + side
    if any(name.lower().startswith(p) for p in LIMB['legL']): return 'leg' + side
    return 'body'

parts = {k: [] for k in ('body', 'armL', 'armR', 'legL', 'legR')}
for o in meshes:
    bones = set(PIVOT_BONES)
    groups = {g.index: limb_of(g.name) for g in o.vertex_groups if g.name in bones}
    bm = bmesh.new(); bm.from_mesh(o.data); dl = bm.verts.layers.deform.verify()
    lab = {}
    for v in bm.verts:
        w = {}
        for gi, val in v[dl].items():
            k = groups.get(gi)
            if k: w[k] = w.get(k, 0) + val
        lab[v.index] = max(w.items(), key=lambda kv: kv[1])[0] if w else 'body'
    bm.free()
    for key in parts:
        dup = o.copy(); dup.data = o.data.copy(); bpy.context.scene.collection.objects.link(dup)
        bm = bmesh.new(); bm.from_mesh(dup.data); bm.verts.ensure_lookup_table()
        kill = [f for f in bm.faces if sum(lab[v.index] == key for v in f.verts) * 2 < len(f.verts)]
        bmesh.ops.delete(bm, geom=kill, context='FACES')
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
        bm.to_mesh(dup.data); bm.free()
        dup.vertex_groups.clear(); dup.modifiers.clear(); dup.parent = None
        dup.matrix_world = o.matrix_world.copy()
        print('SPLIT', o.name, key, len(dup.data.polygons))
        if len(dup.data.polygons): parts[key].append(dup)
        else: bpy.data.objects.remove(dup)

for o in meshes: bpy.data.objects.remove(o)
pivots = PIVOTS
bpy.data.objects.remove(rig)
final = []
for key, obs in parts.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.join(); ob = bpy.context.active_object; ob.name = key; ob.data.name = key
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.context.scene.cursor.location = pivots[key]; bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    final.append(ob)
    print('PART', key, len(ob.data.polygons), tuple(round(c, 3) for c in pivots[key]))

for img in bpy.data.images:
    if img.size[0] > 512: img.scale(512, 512)
bpy.ops.object.select_all(action='DESELECT')
for o in final: o.select_set(True)
path = os.path.join(OUT, 'survivor_mh.glb')
bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_image_format='JPEG', export_jpeg_quality=85, export_apply=True, export_animations=False)
print('EXPORTED', path, os.path.getsize(path))

# glTF exporter marks every MPFB material as BLEND (alpha socket is linked), which
# breaks depth sorting in three.js. Rewrite: opaque single-sided, hair as alpha mask.
import json, struct
def fix_alpha(path):
    b = open(path, 'rb').read()
    jl = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + jl]); rest = b[20 + jl:]
    for m in j['materials']:
        if 'short02' in m['name'] or 'hair' in m['name']:
            m['alphaMode'] = 'MASK'; m['alphaCutoff'] = .45; m['doubleSided'] = True
        else:
            m['alphaMode'] = 'OPAQUE'; m['doubleSided'] = 'worksuit' in m['name']
    js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    out = b[:12] + struct.pack('<I', len(js)) + b'JSON' + js + rest
    out = out[:8] + struct.pack('<I', len(out)) + out[12:]
    open(path, 'wb').write(out)
    print('ALPHAFIX', [(m['name'], m['alphaMode']) for m in j['materials']])
fix_alpha(path)
