"""Optimizes CC0 Poly Haven props (polyhaven.com) for the browser game.

Run: env -i HOME=$HOME PATH=/usr/bin blender -b --factory-startup -P spikes/prvni-noc/art/polyhaven_props.py -- <src_dir>
<src_dir> holds the downloaded 1k glTF folders (fern_02, rock_moss_set_01,
tree_stump_01, dry_branches_medium_01). Each prop is decimated, its textures are
downscaled to 512 px and it is exported as art/ph_<name>.glb with JPEG textures.
Node names are kept: the game picks variants by name.
"""
import os, sys
import bpy

OUT = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[sys.argv.index('--') + 1]
PROPS = {  # name: (triangle ratio, texture size)
    'fern_02': (0.7, 512),
    'rock_moss_set_01': (0.22, 512),
    'tree_stump_01': (0.18, 512),
    'dry_branches_medium_01': (0.35, 256),
}

for name, (ratio, size) in PROPS.items():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, name, f'{name}_1k.gltf'))
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    tris = 0
    for o in meshes:
        d = o.modifiers.new('decimate', 'DECIMATE'); d.ratio = ratio; d.use_collapse_triangulate = True
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier='decimate')
        tris += sum(len(p.vertices) - 2 for p in o.data.polygons)
    for img in bpy.data.images:
        if img.size[0] > size:
            img.scale(size, size)
    path = os.path.join(OUT, f'ph_{name}.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_image_format='JPEG',
                              export_jpeg_quality=82, export_apply=True, export_animations=False)
    print('PROP', name, 'objects', len(meshes), 'tris', tris, 'bytes', os.path.getsize(path))
