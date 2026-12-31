"""Postavy osady: MPFB (MakeHuman, assety CC0) + kostra game_engine -> art/people/<jméno>.glb.

Spuštění: env -i HOME=$HOME PATH=/usr/bin blender -b -P mpfb_people.py -- <jméno> [výstupní složka]
Potřebuje rozšíření MPFB a balík makehuman_system_assets_cc0. Kostra (53 kostí) je smlouva s people-motion.js a survivor.js.
Navíc proti mpfb_survivor_rig_v2.py: každý má jinou stavbu těla a oblečení; záhyby látky a zastínění spár se vypečou z 3D
do normálové mapy a do barvy (Cycles, CPU); doplňky (opasek, šátek, čepice, kapuce) se obtáčejí podle skutečného obvodu těla.
"""
import os, sys, json, struct, math
import bpy
import numpy as np
from mathutils import Vector
from bl_ext.user_default.mpfb.services import HumanService, AssetService, TargetService

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['hero']
WHO, OUT = ARGS[0], (ARGS[1] if len(ARGS) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), 'people'))
TEX = 1024
# macro: MakeHuman (gender 1 = muž, age .5 = 25 let, 1 = 90 let); cloth: soubor, barva (sRGB), zachovat vzor
MAN = lambda **k: {'gender': 1.0, 'age': .6, 'muscle': .6, 'weight': .5, 'height': .5, **k}
WOMAN = lambda **k: {'gender': 0.0, 'age': .6, 'muscle': .5, 'weight': .5, 'height': .45, **k}
C = {
 'hrdina': dict(macro=MAN(age=.6, muscle=.68, weight=.52, height=.56), skin='middleage_caucasian_male', hair=('short02', (.27, .19, .12)), brow='eyebrow001',
   cloth=[('male_worksuit01', (.37, .34, .24))], shoes=('shoes06', (.2, .13, .08)), shirt=(.36, .165, .125), extra=[('scarf', (.42, .2, .13)), ('belt', (.23, .15, .09)), ('pack', (.42, .35, .23))]),
 'marta': dict(macro=WOMAN(age=.58, muscle=.62, weight=.5, height=.46), skin='middleage_caucasian_female', hair=('ponytail01', (.36, .19, .11)), brow='eyebrow010',
   cloth=[('male_worksuit01', (.27, .33, .39))], shoes=('shoes06', (.17, .12, .08)), shirt=(.62, .57, .46), extra=[('belt', (.3, .19, .11)), ('kerchief', (.5, .22, .16), (.66, .30, -.1))]),
 'drevorubec': dict(macro=MAN(age=.6, muscle=.82, weight=.72, height=.6), skin='middleage_caucasian_male', hair=('short04', (.24, .16, .1)), brow='eyebrow006',
   cloth=[('male_casualsuit04', (.42, .4, .3))], shoes=('shoes06', (.16, .11, .08)), extra=[('beanie', (.45, .25, .14)), ('belt', (.2, .13, .08))]),
 'starsi': dict(macro=MAN(age=.8, muscle=.42, weight=.46, height=.54), skin='old_caucasian_male', hair=('short01', (.42, .40, .37)), brow='eyebrow009',
   cloth=[('male_casualsuit02', (.5, .47, .4))], shoes=('shoes04', (.2, .15, .11)), extra=[('scarf', (.3, .34, .3))]),
 'mladik': dict(macro=MAN(age=.44, muscle=.45, weight=.36, height=.58), skin='young_caucasian_male', hair=('short03', (.22, .16, .12)), brow='eyebrow002',
   cloth=[('male_casualsuit06', (.36, .4, .43))], shoes=('shoes02', (.3, .27, .22)), extra=[('hood', (.36, .37, .3))]),
 'babicka': dict(macro=WOMAN(age=.82, muscle=.4, weight=.68, height=.34), skin='old_caucasian_female', hair=('ponytail01', (.5, .48, .45)), brow='eyebrow010',
   cloth=[('male_casualsuit03', (.38, .33, .28))], shoes=('shoes04', (.22, .16, .12)), extra=[('kerchief', (.52, .3, .22), (.86, .1, -.5)), ('scarf', (.4, .36, .26))]),
 'stoparka': dict(macro=WOMAN(age=.5, muscle=.58, weight=.4, height=.56), skin='young_caucasian_female', hair=('braid01', (.38, .2, .12)), brow='eyebrow010',
   cloth=[('female_casualsuit01', (.38, .33, .22))], shoes=('shoes06', (.2, .14, .09)), extra=[('hood', (.34, .37, .22)), ('belt', (.22, .14, .08)), ('pack', (.33, .3, .24))]),
 'dite': dict(macro=WOMAN(age=.27, muscle=.45, weight=.45, height=.5), skin='young_caucasian_female', hair=('short04', (.4, .26, .15)), brow='eyebrow010',
   cloth=[('male_casualsuit02', (.52, .36, .22))], shoes=('shoes02', (.3, .24, .18)), extra=[('scarf', (.33, .42, .4))]),
 'nakazeny': dict(macro=MAN(age=.72, muscle=.3, weight=.2, height=.62), skin='old_caucasian_male', hair=('short01', (.2, .19, .16)), brow='eyebrow009',
   cloth=[('male_casualsuit03', (.3, .29, .24))], shoes=('shoes04', (.15, .12, .1)), ragged=True, extra=[('hood', (.17, .155, .125))]),
}[WHO]
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
AssetService.update_all_asset_lists()
A = lambda rel, kind: AssetService.find_asset_absolute_path(rel, kind)
macro = TargetService.get_default_macro_info_dict(); macro.update(C['macro'])
body = HumanService.create_human(scale=0.1, macro_detail_dict=macro)
rig = HumanService.add_builtin_rig(body, 'game_engine', import_weights=True)
HumanService.set_character_skin(A(f"{C['skin']}/{C['skin']}.mhmat", 'skins'), body, skin_type='GAMEENGINE')
def wear(name, kind, typ):
    p = A(f'{name}/{name}.mhclo', kind); print('ASSET', name, bool(p))
    return HumanService.add_mhclo_asset(p, body, asset_type=typ, subdiv_levels=0, material_type='GAMEENGINE') if p else None
gear = [(wear(n, 'clothes', 'Clothes'), 'cloth', c) for n, c in C['cloth']]
gear += [(wear(C['shoes'][0], 'clothes', 'Clothes'), 'shoe', C['shoes'][1]), (wear(C['hair'][0], 'hair', 'Hair'), 'hair', C['hair'][1]),
         (wear(C['brow'], 'eyebrows', 'Eyebrows'), 'brow', C['hair'][1]), (wear('low-poly', 'eyes', 'Eyes'), 'eye', None)]
gear = [g for g in gear if g[0]]
HumanService.refit(body); bpy.context.view_layer.update()
parts = [(body, 'skin', None)] + gear; meshes = [p[0] for p in parts]
def only(*obs):
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = obs[0]
    for o in obs: o.select_set(True)
for o in meshes:
    only(o)
    if o.data.shape_keys: bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
    for m in list(o.modifiers):
        if m.type in ('MASK', 'SUBSURF'):
            bpy.ops.object.modifier_move_to_index(modifier=m.name, index=0); bpy.ops.object.modifier_apply(modifier=m.name)
bones = {b.name for b in rig.data.bones}
for o in meshes:
    for g in list(o.vertex_groups):
        if g.name not in bones: o.vertex_groups.remove(g)
bpy.context.view_layer.update()

# ---------- doplňky obtočené podle těla ----------
def world(o): return np.array([o.matrix_world @ v.co for v in o.data.vertices], dtype=np.float32)
def weight_mask(o, names):
    ids = {g.index for g in o.vertex_groups if g.name in names}; return np.array([sum(g.weight for g in v.groups if g.group in ids) > .35 for v in o.data.vertices])
TORSO = {'pelvis', 'spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r', 'neck_01'}; HEAD = {'head', 'neck_01'}
solid = [p for p in parts if p[1] in ('skin', 'cloth')]
tors = np.concatenate([world(o)[weight_mask(o, TORSO)] for o, _, _ in solid]); headv = np.concatenate([world(o)[weight_mask(o, {'head'})] for o, k, _ in parts if k in ('skin', 'hair')])
bone = lambda n: np.array(rig.matrix_world @ rig.data.bones[n].head_local); bone_t = lambda n: np.array(rig.matrix_world @ rig.data.bones[n].tail_local)
def ring(z, tol, n=40, pts=None, center=None):  # obvod trupu ve výšce z: nejvzdálenější bod v každém směru, vyhlazený
    p = tors if pts is None else pts; p = p[np.abs(p[:, 2] - z) < tol]; c = p[:, :2].mean(0) if center is None else center; d = p[:, :2] - c; a = np.arctan2(d[:, 1], d[:, 0]); r = np.hypot(d[:, 0], d[:, 1]); out = np.zeros(n)
    for i in range(n):
        t = i / n * 2 * np.pi; k = np.abs(np.angle(np.exp(1j * (a - t)))) < .28; out[i] = r[k].max() if k.any() else np.nan
    out = np.where(np.isnan(out), np.nanmean(out), out)
    for _ in range(2): out = np.maximum(out, (np.roll(out, 1) + out * 2 + np.roll(out, -1)) / 4)
    return c, out
def mesh_from(name, rings, color, close=True, cap=False, rough=.9, bonew=None, src=None):
    n = len(rings[0]); v = [tuple(p) for r in rings for p in r]; f = [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(len(rings) - 1) for k in range(n if close else n - 1)]
    if cap: v.append(tuple(np.mean(rings[-1], 0))); f += [((len(rings) - 1) * n + k, (len(rings) - 1) * n + (k + 1) % n, len(v) - 1) for k in range(n)]
    return finish(name, v, f, color, rough, bonew, src)
def finish(name, v, f, color, rough, bonew, src):
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.validate(); me.update(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); only(o)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.02); bpy.ops.object.mode_set(mode='OBJECT'); bpy.ops.object.shade_smooth()
    m = bpy.data.materials.new('x.' + name); m.use_nodes = True; o.data.materials.append(m)
    if bonew: g = o.vertex_groups.new(name=bonew); g.add(list(range(len(v))), 1, 'REPLACE')
    else:  # váhy z oblečení pod doplňkem
        for g in src.vertex_groups: o.vertex_groups.new(name=g.name)
        t = o.modifiers.new('w', 'DATA_TRANSFER'); t.object = src; t.use_vert_data = True; t.data_types_verts = {'VGROUP_WEIGHTS'}; t.vert_mapping = 'POLYINTERP_NEAREST'; bpy.ops.object.modifier_apply(modifier='w')
    ca = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.tile(np.array([*color, 1], np.float32), len(me.vertices)))
    extras.append((o, rough)); return o
extras = []
cloth = gear[0][0]; circ = lambda n: [i / n * 2 * np.pi for i in range(n)]
rng = np.random.default_rng(sum(map(ord, WHO)))
for kind, color, *arg in C['extra']:
    if kind == 'belt':
        z = bone('spine_01')[2] + .012; c, r = ring(z, .035); n = len(r); prof = [(-.026, .002), (-.024, .012), (.024, .012), (.026, .002)]
        mesh_from('belt', [[(c[0] + math.cos(t) * (r[i] + o), c[1] + math.sin(t) * (r[i] + o), z + h) for i, t in enumerate(circ(n))] for h, o in prof], color, src=cloth, rough=.62)
        def pouch(t, w, h, d, name, dz=-.045):  # brašna na opasku
            i = int(round(t / (2 * np.pi) * n)) % n; R = r[i] + .012 + d / 2; m = np.array([c[0] + math.cos(t) * R, c[1] + math.sin(t) * R, z + dz]); u = np.array([-math.sin(t), math.cos(t), 0]); q = np.array([math.cos(t), math.sin(t), 0]); k = np.array([0, 0, 1.]); rr = []
            for hh, s in ((-h / 2, .8), (-h / 2 + .012, 1), (h * .22, 1.02), (h * .25, 1.12), (h / 2 - .01, 1.1), (h / 2, .8)):
                rr.append([tuple(m + u * w / 2 * s * a + q * d / 2 * s * b + k * hh) for a, b in ((-1, -.6), (-.8, -1), (.8, -1), (1, -.6), (1, .6), (.8, 1), (-.8, 1), (-1, .6))])
            ob = mesh_from(name, rr, color, cap=True, src=cloth, rough=.7)
        pouch(math.pi * 1.5 + .95, .1, .11, .045, 'pouch_a'); pouch(math.pi * 1.5 - 1.05, .085, .09, .04, 'pouch_b')
    if kind == 'scarf':
        z0 = bone('neck_01')[2]; c = np.array([bone('neck_01')[0], bone('neck_01')[1]]); n = 36; rr = []
        for j in range(17):  # prstenec s nepravidelnými záhyby, vpředu nižší
            a = j / 16 * 2 * np.pi; row = []
            for i, t in enumerate(circ(n)):
                front = .5 - .5 * math.sin(t); fold = .006 * math.sin(3 * a + 5 * t) + .004 * math.sin(7 * t + 2 * a); R = .083 + .016 * front; th = .026 + fold
                row.append((c[0] + math.cos(t) * (R + math.cos(a) * th), c[1] + math.sin(t) * (R * 1.02 + math.cos(a) * th) - .004, z0 + .028 - .034 * front + math.sin(a) * th * 1.35))
            rr.append(row)
        mesh_from('scarf', rr, color, bonew='spine_03'); yb = c[1] - .118  # volný cíp na hrudi
        rows = []
        for j in range(8):
            f = j / 7; w = .036 + .02 * f; zz = z0 - .012 - .17 * f; p = tors[(np.abs(tors[:, 2] - zz) < .03) & (np.abs(tors[:, 0] - .035) < .05)]; y = (p[:, 1].min() if len(p) else yb) - .012 - .003 * math.sin(f * 9)
            rows.append([(.035 + .01 * f + x * w, y - .008 * (1 - x * x) - (.004 * math.sin(6 * x + 4 * f)), zz) for x in (-1, -.5, 0, .5, 1)] + [(.035 + .01 * f + x * w, y + .004, zz) for x in (1, 0, -1)])
        mesh_from('scarf_tail', rows, color, cap=True, bonew='spine_03')
    if kind == 'hood':  # shozená kapuce za krkem
        z0 = bone('neck_01')[2]; c = bone('neck_01'); n = 40; rr = []
        for j in range(15):
            a = j / 14 * 2 * np.pi; row = []
            for i, t in enumerate(circ(n)):
                back = max(0, .5 + .5 * math.sin(t)) ** 1.4; th = .022 + .034 * back; fold = .006 * math.sin(4 * t + 2 * a) * (.4 + back); R = .088 + .03 * back
                row.append((c[0] + math.cos(t) * (R + math.cos(a) * th * .8 + fold), c[1] + .006 + math.sin(t) * (R + math.cos(a) * th + fold), z0 + .012 - .03 * (1 - back) - .012 * back + math.sin(a) * th * 1.15))
            rr.append(row)
        mesh_from('hood', rr, color, bonew='spine_03')
    if kind == 'pack':  # batoh: měkký vak, víko, kapsa, srolovaná deka a popruhy vedené po povrchu trupu
        zc = bone('spine_03')[2] - .02; back = tors[(np.abs(tors[:, 2] - zc) < .12) & (np.abs(tors[:, 0]) < .09)][:, 1].max(); leather = tuple(np.array((.3, .2, .12)))
        solids = []
        def sack(name, cx, cy, cz, w, h, d, col, pw=3.2, puff=.0, ru=.92, wr=1.):
            solids.append((cx, cy, cz, w / 2, d / 2, h / 2, pw))
            n = 40; rows = []
            for j in range(19):
                e = -math.pi / 2 + (j + .5) / 19 * math.pi; ce, se = math.cos(e), math.sin(e); s1 = abs(ce) ** (2 / pw); sz = math.copysign(abs(se) ** (2 / pw), se); row = []
                for t in circ(n):
                    ct, st = math.cos(t), math.sin(t); x = math.copysign(abs(ct) ** (2 / pw), ct) * s1; y = math.copysign(abs(st) ** (2 / pw), st) * s1; sag = 1 + puff * (.5 - .5 * sz) + wr * (.03 * math.sin(5 * t + 3 * sz) + .022 * math.sin(11 * sz + 2 * math.sin(2 * t)) + .035 * math.sin(13 * t) * max(0, sz) ** 2)
                    row.append((cx + x * w / 2 * sag, cy + y * d / 2 * (sag if y > 0 else 1), cz + sz * h / 2))
                rows.append(row)
            o = mesh_from(name, [[tuple(np.mean(rows[0], 0) * .98 + np.array(q) * .02) for q in rows[0]]] + rows, col, cap=True, bonew='spine_03', rough=ru); return o
        sack('pack', 0, back + .075, zc - .03, .29, .36, .16, color, puff=.12); sack('pack_lid', 0, back + .078, zc + .135, .3, .085, .18, tuple(np.array(color) * .72), pw=2.8); sack('pack_pocket', 0, back + .165, zc - .085, .19, .15, .06, tuple(np.array(color) * 1.12), puff=.1)
        rr = []
        for i in range(17):
            x = -.19 + .38 * i / 16; rr.append([(x, back + .08 + math.cos(t) * (.056 + .004 * math.sin(3 * t + i)), zc + .225 + math.sin(t) * (.056 + .003 * math.sin(4 * t + i * 2))) for t in circ(18)])
        shade = lambda k: tuple(np.array(color) * k)
        for sg in (1, -1): sack('pack_side' + 'ab'[sg > 0], sg * .152, back + .08, zc - .09, .075, .17, .11, shade(.88), pw=2.6, puff=.15); sack('pack_sideflap' + 'ab'[sg > 0], sg * .156, back + .08, zc - .015, .08, .035, .118, shade(.6), wr=.4)
        sack('pack_pocketflap', 0, back + .172, zc - .028, .2, .05, .062, shade(.66), wr=.4); sack('pack_seam', 0, back + .075, zc + .088, .305, .02, .19, shade(.5), wr=.2)
        def out(x, z): return max([cy + b * max(0, 1 - abs((x - cx) / a) ** pw - abs((z - cz) / c) ** pw) ** (1 / pw) for cx, cy, cz, a, b, c, pw in solids if abs(x - cx) < a and abs(z - cz) < c] or [back + .06])
        for sg, nm in ((1, 'a'), (-1, 'b')):  # řemeny přes víko s přezkami
            zs = np.linspace(zc + .172, zc - .15, 22); ys = np.array([out(sg * .062, z) for z in zs])
            for _ in range(2): ys[1:-1] = np.maximum(ys[1:-1], (ys[:-2] + ys[2:]) / 2)
            mesh_from('pack_belt' + nm, [[(sg * .062 + a, y + o, z) for a, o in ((-.013, .002), (-.012, .012), (.012, .012), (.013, .002))] for y, z in zip(ys, zs)], leather, bonew='spine_03', rough=.6)
            zb = zc + .062; yb = out(sg * .062, zb) + .014; mesh_from('pack_buckle' + nm, [[(sg * .062 + a, yb + o, zb + dz) for a, o in ((-.019, 0), (-.018, .007), (.018, .007), (.019, 0))] for dz in (-.016, -.015, .015, .016)], (.5, .43, .3), cap=True, bonew='spine_03', rough=.4)
            mesh_from('pack_tie' + nm, [[(sg * .105 + dx, back + .08 + math.cos(t) * R, zc + .225 + math.sin(t) * R) for t in circ(18)] for dx, R in ((-.011, .056), (-.01, .066), (.01, .066), (.011, .056))], leather, bonew='spine_03', rough=.6)
        c0 = lambda r, k: [tuple(np.mean(r, 0) * (1 - k) + np.array(q) * k) for q in r]
        mesh_from('pack_roll', [c0(rr[0], .05), c0(rr[0], .6)] + rr + [c0(rr[-1], .6), c0(rr[-1], .05)], (.34, .37, .26), bonew='spine_03')
        for sg, nm in ((1, 'pack_strap_l'), (-1, 'pack_strap_r')):
            sl = tors[np.abs(np.abs(tors[:, 0]) - .085) < .022]; sl = sl[(sl[:, 0] * sg) > 0]; hc = np.array([sl[:, 1].mean(), zc]); dd = sl[:, 1:] - hc; an = np.arctan2(dd[:, 1], -dd[:, 0]); rad = np.hypot(dd[:, 0], dd[:, 1]); ts = np.linspace(-.75, 2.75, 30); R = np.array([rad[np.abs(an - t) < .16].max() if (np.abs(an - t) < .16).any() else np.nan for t in ts]); R = np.where(np.isnan(R), np.nanmean(R), R)
            for _ in range(2): R[1:-1] = np.maximum(R[1:-1], (R[:-2] + 2 * R[1:-1] + R[2:]) / 4)
            rows = [[(sg * .085 + a, hc[0] - math.cos(t) * (r + o), hc[1] + math.sin(t) * (r + o)) for a, o in ((-.021, .002), (-.019, .011), (.019, .011), (.021, .002))] for t, r in zip(ts, R)]
            mesh_from(nm, rows, leather, src=cloth, rough=.65)
    if kind == 'kerchief':  # šátek přes vlasy; arg = výška okraje nad středem hlavy vpředu, po stranách, vzadu (rad)
        sk = np.concatenate([world(o)[weight_mask(o, {'head'})] for o, k, _ in parts if k == 'skin']); top = headv[:, 2].max(); hc = np.array([sk[:, 0].mean(), np.median(sk[:, 1]), top - .115]); n = 40; ef, es, eb = arg[0]
        def hull(pts, q, w=.965): d = pts - hc; L = np.linalg.norm(d, axis=1); k = (d / L[:, None]) @ q > w; return np.percentile(L[k], 96) if k.any() else .1
        def rim(t): f = max(0, -math.sin(t)) ** 1.6; b = max(0, math.sin(t)) ** 1.6; return es * (1 - f - b) + ef * f + eb * b if f + b < 1 else ef * f + eb * b
        rr = []
        for j, off in ((0, .001), (0, .007), (.06, .009), (.16, .010), (.3, .010), (.45, .010), (.6, .010), (.75, .010), (.88, .009), (.96, .008)):
            row = []
            for t in circ(n):
                e = rim(t) + (1.5 - rim(t)) * j; q = np.array([math.cos(t) * math.cos(e), math.sin(t) * math.cos(e), math.sin(e)]); row.append((q, min(hull(headv, q), hull(sk, q) + .03) + off + .0025 * math.sin(9 * t + 7 * j) * (1 - j)))
            r1 = np.array([x[1] for x in row])
            for _ in range(2): r1 = (np.roll(r1, 1) + 2 * r1 + np.roll(r1, -1)) / 4
            rr.append([tuple(hc + q * R1) for (q, _), R1 in zip(row, r1)])
        mesh_from('kerchief', rr, color, cap=True, bonew='head')
    if kind in ('beanie', 'bandana'):
        top = headv[:, 2].max(); hc = np.array([headv[:, 0].mean(), np.median(headv[:, 1]), top - .115]); d = headv - hc; L = np.linalg.norm(d, axis=1); U = d / L[:, None]; n = 36; rows = 10; rr = []
        low = -.02 if kind == 'beanie' else .12
        def R(t, e):
            q = np.array([math.cos(t) * math.cos(e), math.sin(t) * math.cos(e), math.sin(e)]); k = U @ q > .965; return (np.percentile(L[k], 92) if k.any() else .1), q
        def row(e0, off, dip=0):
            r0 = np.array([R(t, e0 - (.30 * max(0, math.sin(t)) if dip else 0))[0] for t in circ(n)])
            for _ in range(3): r0 = (np.roll(r0, 1) + 2 * r0 + np.roll(r0, -1)) / 4
            return [tuple(hc + R(t, e0 - (.30 * max(0, math.sin(t)) if dip else 0))[1] * (r0[i] + off + (.0018 * math.cos(18 * t) if kind == 'beanie' else 0))) for i, t in enumerate(circ(n))]
        if kind == 'beanie': rr = [row(.10, .004, 1), row(.09, .011, 1), row(.20, .013, 1), row(.31, .011, 1), row(.34, .007, 1)] + [row(e, .007 + .009 * s, 0) for e, s in ((.55, 0), (.75, .3), (.95, .7), (1.15, 1), (1.32, 1), (1.45, .8))]
        else: rr = [row(.20, .002, 1), row(.20, .007, 1), row(.30, .010, 1), row(.42, .012, 1), row(.56, .012, 1), row(.72, .010, 1), row(.74, .002, 1)]
        mesh_from(kind, rr, color, cap=kind == 'beanie', bonew='head')

# kusy jednoho doplňku (batoh s popruhy, opasek s brašnami, šátek s cípem) do jedné sítě a jedné textury
extras = [(o.name.split('_')[0].replace('pouch', 'belt'), o, ru) for o, ru in extras]
for grp in sorted({g for g, _, _ in extras}):
    obs = [(o, ru) for g, o, ru in extras if g == grp]; obs.sort(key=lambda q: q[0].name != grp); main = obs[0][0]; only(main, *[o for o, _ in obs[1:]])
    if len(obs) > 1: bpy.ops.object.join()
    main.name = grp; only(main); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.1, island_margin=.012); bpy.ops.object.mode_set(mode='OBJECT')
    while len(main.material_slots) > 1: main.active_material_index = 1; bpy.ops.object.material_slot_remove()
    main.parent = rig; a = main.modifiers.new('Armature', 'ARMATURE'); a.object = rig; parts.append((main, 'extra:' + str(np.mean([q[1] for q in obs]).round(2)), 'attr')); meshes.append(main)

# ---------- textury: přebarvení, opotřebení, vypečené záhyby a spáry ----------
def px(img): a = np.empty(img.size[0] * img.size[1] * 4, np.float32); img.pixels.foreach_get(a); return a.reshape(img.size[1], img.size[0], 4)
def setpx(img, a): img.pixels.foreach_set(np.clip(a, 0, 1).astype(np.float32).ravel()); img.update(); img.pack()
def blotch(s, cells, seed):
    g = np.random.default_rng(seed).uniform(-1, 1, (cells + 1, cells + 1)).astype(np.float32); x = np.linspace(0, cells, s, dtype=np.float32); i = np.minimum(x.astype(int), cells - 1); t = x - i; t = t * t * (3 - 2 * t)
    a, b, c, d = g[i][:, i], g[i][:, i + 1], g[i + 1][:, i], g[i + 1][:, i + 1]; ty, tx = t[:, None], t[None]; return a * (1 - tx) * (1 - ty) + b * tx * (1 - ty) + c * (1 - tx) * ty + d * tx * ty
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 24; sc.render.bake.margin = 8; sc.cycles.use_denoising = False
if not sc.world: sc.world = bpy.data.worlds.new('w')
sc.world.light_settings.distance = .22
def bake(o, kind, size, setup):
    img = bpy.data.images.new('bake', size, size, alpha=False, float_buffer=True); img.colorspace_settings.name = 'Non-Color'; keep = [s.material for s in o.material_slots]; m = bpy.data.materials.new('b'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    setup(nt); t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; nt.nodes.active = t
    for s in o.material_slots: s.material = m
    only(o); bpy.ops.object.bake(type=kind, margin=8)
    for s, k in zip(o.material_slots, keep): s.material = k
    a = px(img).copy(); bpy.data.images.remove(img); bpy.data.materials.remove(m); return a
def height(nt, amount):  # záhyby: táhlé hřebeny napříč končetinou + drobné zmačkání; souřadnice jsou v metrech modelu
    N = nt.nodes.new; tc = N('ShaderNodeTexCoord'); mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (5, 5, 13); nt.links.new(tc.outputs['Object'], mp.inputs[0])
    a = N('ShaderNodeTexNoise'); a.noise_type = 'RIDGED_MULTIFRACTAL'; a.inputs['Scale'].default_value = 1.15; a.inputs['Detail'].default_value = 2.5; a.inputs['Distortion'].default_value = .7; nt.links.new(mp.outputs[0], a.inputs['Vector'])
    b = N('ShaderNodeTexNoise'); b.inputs['Scale'].default_value = 26; b.inputs['Detail'].default_value = 3; nt.links.new(tc.outputs['Object'], b.inputs['Vector'])
    r = N('ShaderNodeMapRange'); r.inputs['From Min'].default_value = .2; r.inputs['From Max'].default_value = 1.6; nt.links.new(a.outputs[0], r.inputs['Value'])
    s = N('ShaderNodeMath'); s.operation = 'MULTIPLY_ADD'; s.inputs[1].default_value = .28; nt.links.new(b.outputs[0], s.inputs[0]); nt.links.new(r.outputs[0], s.inputs[2]); return s.outputs[0]
def emit(nt, sock): e = nt.nodes.new('ShaderNodeEmission'); o = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(sock, e.inputs[0]); nt.links.new(e.outputs[0], o.inputs[0])
def attr(nt): v = nt.nodes.new('ShaderNodeAttribute'); v.attribute_name = 'col'; emit(nt, v.outputs['Color'])
fabric_extra = lambda k: k.startswith('extra')
def unprint(rgb):  # potisk a barevné pruhy (sytě oranžová loga MakeHuman) zamalovat okolní látkou
    m = ((rgb[..., 0] - rgb[..., 2]) > .2) & (rgb[..., 0] > .35); g = m.copy()
    for _ in range(7): g = g | np.roll(g, 1, 0) | np.roll(g, -1, 0) | np.roll(g, 1, 1) | np.roll(g, -1, 1)
    if not m.any() or m.mean() > .3: return rgb
    w = (~g).astype(np.float32)[..., None]; a, b = rgb * w, w.copy()
    for r in (1, 2, 4, 8, 12, 12):
        for ax in (0, 1): a = (a + np.roll(a, r, ax) + np.roll(a, -r, ax)) / 3; b = (b + np.roll(b, r, ax) + np.roll(b, -r, ax)) / 3
    return np.where(g[..., None] & (b > 1e-4), a / np.maximum(b, 1e-4), rgb)
rig.data.pose_position = 'REST'
for idx, (o, kind, color) in enumerate(parts):
    mat = o.material_slots[0].material; tex = next((n.image for n in mat.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image and 'normal' not in n.image.name.lower()), None); nrm = next((n.image for n in mat.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image and 'normal' in n.image.name.lower()), None)
    fabric = kind == 'cloth' or kind.startswith('extra'); size = 1024 if kind in ('cloth', 'skin') else (512 if o.name == 'pack' else 256) if kind.startswith('extra') or kind in ('brow', 'lash', 'eye') else 512
    if tex: tex = tex.copy(); tex.scale(size, size); a = px(tex).copy()
    else: a = np.ones((size, size, 4), np.float32); a[..., :3] = .55
    rgb, al = a[..., :3], a[..., 3:]
    if kind == 'cloth' and 'casualsuit' in o.name and 'suit03' not in o.name: rgb = unprint(rgb)
    lum = (rgb @ np.array([.3, .59, .11], np.float32))[..., None]; ok = al[..., 0] > .5; med = float(np.median(lum[ok])) if ok.any() else .5
    if kind in ('cloth', 'shoe', 'hair', 'brow') or kind.startswith('extra'):
        if isinstance(color, str): color = bake(o, 'EMIT', size, lambda nt: attr(nt))[..., :3]
        ref = {'cloth': .5, 'shoe': .3, 'hair': .35, 'brow': .3}.get(kind, .5); g = np.clip(lum / max(.04, med), .15, 1.45 if kind in ('hair', 'brow') else 2.2) ** (.85 if kind == 'cloth' else 1); base = np.array(color, np.float32)
        if kind == 'cloth':  # původní rozlišení dílů (košile/kalhoty) zůstává jako posun jasu i odstínu
            hue = rgb - lum; suit = 'worksuit' in o.name; rgb = g * base * .93 + hue * (.1 if suit else .45)
            if suit and C.get('shirt'):  # díl košile v atlasu kombinézy (řádky obrázku jdou odspodu)
                y0, y1, x0, x1 = int(size * .68), int(size * .95), int(size * .32), int(size * .68); rgb[y0:y1, x0:x1] = (g * np.array(C['shirt'], np.float32) * .93)[y0:y1, x0:x1]
        else: rgb = g * base
    if kind == 'skin': rgb = rgb * np.array([.95, .9, .86], np.float32); b = blotch(size, 34, 3)[..., None]; rgb = rgb * (1 + .035 * b)
    if fabric:
        n1, n2 = blotch(size, 8, 11)[..., None], blotch(size, 23, 12)[..., None]; k = 2.6 if C.get('ragged') else 1; dirt = np.clip(n1 * .9 + n2 * .45 - .3, 0, 1) * .5 * k; fade = np.clip(-n1 - .4, 0, 1) * .35
        rgb = rgb * (1 - np.clip(dirt, 0, .85)) + np.array([.15, .115, .08], np.float32) * np.clip(dirt, 0, .85); rgb = rgb * (1 - fade) + (lum * .4 + .28) * fade * .9; rgb = rgb * (1 + .05 * n2)
        weave = np.indices((size, size)).sum(0) % 2; rgb = rgb * (1 + .025 * (weave[..., None] - .5))
    if kind in ('skin', 'cloth', 'shoe', 'hair') or fabric:
        for q, k2, _ in parts: q.hide_render = k2.startswith('extra') and not fabric_extra(kind)  # doplněk se dá ve hře skrýt, stín po něm by na oblečení zůstal
        ao = bake(o, 'AO', min(size, 512), lambda nt: nt.links.new(nt.nodes.new('ShaderNodeBsdfDiffuse').outputs[0], nt.nodes.new('ShaderNodeOutputMaterial').inputs[0]))[..., :1]
        for q, _, _ in parts: q.hide_render = False
        f = size // ao.shape[0]; ao = np.repeat(np.repeat(ao, f, 0), f, 1)
        if f > 1: ao = (ao + np.roll(ao, 1, 0) + np.roll(ao, 1, 1) + np.roll(ao, (1, 1), (0, 1))) / 4
        s = {'skin': .55, 'hair': .5}.get(kind, .8); rgb = rgb * (1 - s + s * np.clip(ao * 1.12, 0, 1) ** 1.15)
    normal = None
    if fabric:
        h = bake(o, 'EMIT', size, lambda nt: emit(nt, height(nt, 1)))[..., :1]; rgb = rgb * np.clip(.80 + .34 * h, .72, 1.14)  # údolí záhybů tmavší, hřbety vyšisované
        def bump(nt):
            b = nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = .75; b.inputs['Distance'].default_value = .012 if kind == 'cloth' or o.name == 'pack' else .007; nt.links.new(height(nt, 1), b.inputs['Height'])
            if nrm: t = nt.nodes.new('ShaderNodeTexImage'); t.image = nrm; nrm.colorspace_settings.name = 'Non-Color'; nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(t.outputs[0], nm.inputs['Color']); nt.links.new(nm.outputs[0], b.inputs['Normal'])
            d = nt.nodes.new('ShaderNodeBsdfDiffuse'); nt.links.new(b.outputs[0], d.inputs['Normal']); nt.links.new(d.outputs[0], nt.nodes.new('ShaderNodeOutputMaterial').inputs[0])
        normal = bake(o, 'NORMAL', size, bump)
    a = np.concatenate([np.clip(rgb, 0, 1), al], -1); im = bpy.data.images.new(f'{o.name.split(".")[-1]}_c', size, size, alpha=kind in ('hair', 'brow', 'lash')); setpx(im, a)
    m = bpy.data.materials.new('Human.' + kind.split(':')[0] + '.' + o.name.split('.')[-1]); m.use_nodes = True; nt = m.node_tree; p = nt.nodes['Principled BSDF']; t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; nt.links.new(t.outputs[0], p.inputs['Base Color'])
    if kind in ('hair', 'brow', 'lash'): nt.links.new(t.outputs[1], p.inputs['Alpha'])
    p.inputs['Metallic'].default_value = 0; p.inputs['Roughness'].default_value = float(kind.split(':')[1]) if ':' in kind else {'skin': .56, 'cloth': .88, 'shoe': .5, 'hair': .5, 'eye': .22}.get(kind, .8)
    if normal is not None:
        ni = bpy.data.images.new(f'{o.name.split(".")[-1]}_normal', size, size, alpha=False); ni.colorspace_settings.name = 'Non-Color'; setpx(ni, np.concatenate([normal[..., :3], np.ones((size, size, 1), np.float32)], -1)); tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = ni; nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(tn.outputs[0], nm.inputs['Color']); nt.links.new(nm.outputs[0], p.inputs['Normal'])
    o.material_slots[0].material = m; print('PART', o.name, kind, size, len(o.data.polygons))
os.makedirs(OUT, exist_ok=True); path = os.path.join(OUT, WHO + '.glb'); bpy.ops.object.select_all(action='DESELECT'); rig.select_set(True)
for o in meshes: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_image_format='JPEG', export_jpeg_quality=82, export_animations=False, export_skins=True, export_morph=False, export_def_bones=False, export_apply=False)
b = open(path, 'rb').read(); jl = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + jl]); rest = b[20 + jl:]
for m in j['materials']:
    if m['name'].split('.')[1] in ('hair', 'brow', 'lash'): m['alphaMode'] = 'MASK'; m['alphaCutoff'] = .42; m['doubleSided'] = True
    else: m['alphaMode'] = 'OPAQUE'; m['doubleSided'] = m['name'].split('.')[1] in ('cloth', 'extra'); m.pop('alphaCutoff', None)
js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); out = b[:12] + struct.pack('<I', len(js)) + b'JSON' + js + rest; out = out[:8] + struct.pack('<I', len(out)) + out[12:]; open(path, 'wb').write(out)
print('EXPORTED', path, len(out), 'materiálů', len(j['materials']), [(i.get('name'), i['mimeType'], j['bufferViews'][i['bufferView']]['byteLength']) for i in j['images']])
