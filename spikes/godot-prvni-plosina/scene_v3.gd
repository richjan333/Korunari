extends "res://scene_v2.gd"
## Samostatná výtvarná varianta; původní scény a screenshoty nemění.

func _materials() -> void:
 super._materials()
 bark_mat.albedo_color = Color(0.94, 0.79, 0.63)
 needles_mat.albedo_color = Color(0.94, 0.98, 0.82)
 for mat in wood_mats:
  mat.albedo_color = mat.albedo_color * Color(1.05, 0.98, 0.88)

func _environment() -> void:
 super._environment()
 for n in get_children():
  if n is WorldEnvironment:
   var env: Environment = n.environment
   env.fog_light_color = Color(0.78, 0.75, 0.59)
   env.fog_density = 0.009
   env.adjustment_saturation = 1.10

func _build_scene() -> void:
 super._build_scene()
 _fallen_leaves()

## Drobné skutečné 3D lístky v podrostu, nikoli obrázek překrytý přes obraz.
func _fallen_leaves() -> void:
 var surface := SurfaceTool.new()
 surface.begin(Mesh.PRIMITIVE_TRIANGLES)
 surface.set_uv(Vector2(0.0, 0.5)); surface.add_vertex(Vector3(-0.06, 0.002, 0.0))
 surface.set_uv(Vector2(0.5, 0.0)); surface.add_vertex(Vector3(0.0, 0.01, -0.035))
 surface.set_uv(Vector2(1.0, 0.5)); surface.add_vertex(Vector3(0.08, 0.002, 0.0))
 surface.set_uv(Vector2(0.0, 0.5)); surface.add_vertex(Vector3(-0.06, 0.002, 0.0))
 surface.set_uv(Vector2(1.0, 0.5)); surface.add_vertex(Vector3(0.08, 0.002, 0.0))
 surface.set_uv(Vector2(0.5, 1.0)); surface.add_vertex(Vector3(0.0, 0.01, 0.035))
 surface.generate_normals()
 var mesh := surface.commit()
 var material := StandardMaterial3D.new()
 material.albedo_color = Color(1,1,1)
 material.vertex_color_use_as_albedo = true
 material.cull_mode = BaseMaterial3D.CULL_DISABLED
 material.roughness = 1.0
 mesh.surface_set_material(0, material)
 var scatter := MultiMesh.new()
 scatter.transform_format = MultiMesh.TRANSFORM_3D
 scatter.use_colors = true
 scatter.mesh = mesh
 var r := RandomNumberGenerator.new()
 r.seed = 20261220
 var transforms: Array[Transform3D] = []
 var colors: Array[Color] = []
 var palette := [Color(0.68,0.31,0.10), Color(0.83,0.53,0.16), Color(0.52,0.28,0.12), Color(0.73,0.62,0.28), Color(0.38,0.42,0.17)]
 for i in range(2500):
  var x := r.randf_range(-10.0, 10.0)
  var z := r.randf_range(-8.0, 9.0)
  if Vector2(x,z).length() < 1.3: continue
  var scale := r.randf_range(0.45, 1.55)
  var basis := Basis(Vector3.UP, r.randf_range(0, TAU)).scaled(Vector3.ONE * scale)
  transforms.append(Transform3D(basis, Vector3(x, _ground_height(x,z)+0.006, z)))
  colors.append(palette[r.randi_range(0,palette.size()-1)])
 scatter.instance_count = transforms.size()
 for i in range(transforms.size()):
  scatter.set_instance_transform(i, transforms[i])
  scatter.set_instance_color(i, colors[i])
 var leaves := MultiMeshInstance3D.new()
 leaves.name = "Podzimni_listi"
 leaves.multimesh = scatter
 leaves.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 add_child(leaves)
