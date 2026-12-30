extends Node3D
## Statická, deterministická scéna. Všechny viditelné objekty jsou 3D v Godotu.
## -- --capture /absolutni/cesta.png uloží snímek skutečného viewportu a skončí.

const SPRUCE = preload("res://assets/spruce.glb")
const SPRUCE_B = preload("res://assets/spruce_b.glb")
const PLATFORM = preload("res://assets/platform.glb")
const PERSON = preload("res://assets/survivor_rig.glb")
const FERN = preload("res://assets/ph_fern_02.glb")
const ROCK = preload("res://assets/ph_rock_moss_set_01.glb")
const STUMP = preload("res://assets/ph_tree_stump_01.glb")
const TWIGS = preload("res://assets/ph_dry_branches_medium_01.glb")
const NEEDLES = preload("res://assets/needles.svg")
const BARK = preload("res://assets/bark.webp")
const BARK_N = preload("res://assets/bark-n.webp")
const CEDAR = preload("res://assets/cedar.webp")
const CEDAR_N = preload("res://assets/cedar-n.webp")
const LITTER = preload("res://assets/ph_litter.webp")
const LITTER_N = preload("res://assets/ph_litter-n.webp")

var rng := RandomNumberGenerator.new()
var bark_mat: StandardMaterial3D
var branch_mat: StandardMaterial3D
var needles_mat: StandardMaterial3D
var wood_mats: Array[StandardMaterial3D] = []

func _ready() -> void:
 rng.seed = 17832
 _materials()
 _environment()
 _terrain()
 _build_scene()
 _camera()
 print("SCENE_READY 3D: plošina, žebřík, člověk, smrky, terén, kapradí a kameny")
 var args := OS.get_cmdline_user_args()
 var i := args.find("--capture")
 if i >= 0 and i + 1 < args.size():
  _capture(args[i + 1])

func _materials() -> void:
 bark_mat = StandardMaterial3D.new()
 bark_mat.albedo_texture = BARK
 bark_mat.albedo_color = Color(0.82, 0.76, 0.66)
 bark_mat.normal_enabled = true
 bark_mat.normal_texture = BARK_N
 bark_mat.normal_scale = 1.15
 bark_mat.roughness = 1.0
 bark_mat.vertex_color_use_as_albedo = true
 branch_mat = StandardMaterial3D.new()
 branch_mat.albedo_color = Color(0.25, 0.19, 0.13)
 branch_mat.roughness = 1.0
 needles_mat = StandardMaterial3D.new()
 needles_mat.albedo_texture = NEEDLES
 needles_mat.albedo_color = Color(0.9, 0.94, 0.78)
 needles_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
 needles_mat.alpha_scissor_threshold = 0.35
 needles_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
 needles_mat.roughness = 1.0
 for tint in [Color(0.86, 0.77, 0.66), Color(0.78, 0.69, 0.60), Color(0.91, 0.81, 0.68), Color(0.72, 0.63, 0.53), Color(0.84, 0.74, 0.63), Color(0.95, 0.84, 0.70), Color(0.62, 0.53, 0.43), Color(0.9, 0.8, 0.65)]:
  var m := StandardMaterial3D.new()
  m.albedo_texture = CEDAR
  m.albedo_color = tint
  m.normal_enabled = true
  m.normal_texture = CEDAR_N
  m.normal_scale = 0.7
  m.roughness = 0.95
  wood_mats.append(m)

func _environment() -> void:
 var env := Environment.new()
 env.background_mode = Environment.BG_COLOR
 env.background_color = Color(0.34, 0.37, 0.30)
 env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
 env.ambient_light_color = Color(0.72, 0.76, 0.62)
 env.ambient_light_energy = 0.7
 env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
 env.adjustment_enabled = true
 env.adjustment_brightness = 1.04
 env.adjustment_contrast = 1.04
 env.adjustment_saturation = 1.05
 env.fog_enabled = true
 env.fog_light_color = Color(0.67, 0.67, 0.54)
 env.fog_light_energy = 0.5
 env.fog_density = 0.004
 var world := WorldEnvironment.new()
 world.environment = env
 add_child(world)
 var sun := DirectionalLight3D.new()
 sun.name = "Podzimni_slunce"
 sun.rotation_degrees = Vector3(-48, -32, 0)
 sun.light_color = Color(1.0, 0.78, 0.54)
 sun.light_energy = 1.05
 sun.shadow_enabled = true
 sun.directional_shadow_max_distance = 55.0
 sun.shadow_bias = 0.06
 sun.shadow_normal_bias = 1.0
 add_child(sun)

func _ground_height(x: float, z: float) -> float:
 var d := minf(1.0, sqrt(x*x + z*z) / 5.0)
 return (sin(x*0.39)*cos(z*0.34)*0.13 + sin(x*0.93+z*0.61)*0.055) * d

func _terrain() -> void:
 var st := SurfaceTool.new()
 st.begin(Mesh.PRIMITIVE_TRIANGLES)
 var n := 76
 var size := 54.0
 for z in range(n):
  for x in range(n):
   var x0 := -size/2.0 + size*x/n
   var x1 := -size/2.0 + size*(x+1)/n
   var z0 := -size/2.0 + size*z/n
   var z1 := -size/2.0 + size*(z+1)/n
   for p in [Vector2(x0,z0), Vector2(x1,z0), Vector2(x0,z1), Vector2(x1,z0), Vector2(x1,z1), Vector2(x0,z1)]:
    st.set_uv(p * 0.36)
    st.add_vertex(Vector3(p.x, _ground_height(p.x,p.y)-0.02, p.y))
 st.generate_normals()
 var ground := MeshInstance3D.new()
 ground.name = "Lesni_terén"
 ground.mesh = st.commit()

 var mat := StandardMaterial3D.new()
 mat.albedo_texture = LITTER
 mat.albedo_color = Color(0.68, 0.64, 0.52)
 mat.normal_enabled = true
 mat.normal_texture = LITTER_N
 mat.normal_scale = 0.5
 mat.roughness = 1.0
 ground.material_override = mat
 add_child(ground)

func _all_meshes(n: Node, out: Array[MeshInstance3D]) -> void:
 if n is MeshInstance3D:
  out.append(n)
 for child in n.get_children():
  _all_meshes(child, out)

func _pose_character(n: Node) -> void:
 if n is Skeleton3D:
  var skeleton := n as Skeleton3D
  for pair in [["upperarm_l", "lowerarm_l"], ["upperarm_r", "lowerarm_r"]]:
   var upper := skeleton.find_bone(pair[0])
   var lower := skeleton.find_bone(pair[1])
   if upper < 0 or lower < 0: continue
   var global_bone := skeleton.get_bone_global_pose(upper)
   var direction := (skeleton.get_bone_global_pose(lower).origin - global_bone.origin).normalized()
   var down := (skeleton.global_basis.inverse() * Vector3.DOWN).normalized()
   var aim := Quaternion(direction,down)
   var parent := skeleton.get_bone_parent(upper)
   var local_basis := skeleton.get_bone_global_pose(parent).basis.inverse() * Basis(aim) * global_bone.basis
   skeleton.set_bone_pose_rotation(upper,local_basis.get_rotation_quaternion())
 for child in n.get_children(): _pose_character(child)

func _tree(which: PackedScene, pos: Vector3, factor: float, angle: float, hero := false) -> void:
 var tree := which.instantiate() as Node3D
 tree.name = "Hlavni_smrk" if hero else "Smrk"
 add_child(tree)
 tree.position = pos
 tree.scale = Vector3.ONE * factor
 tree.rotation.y = angle
 var meshes: Array[MeshInstance3D] = []
 _all_meshes(tree, meshes)
 for m in meshes:
  var label := str(m.name).to_lower()
  if "needle" in label:
   m.material_override = needles_mat
  elif "branch" in label:
   m.material_override = branch_mat
  else:
   m.material_override = bark_mat
  m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON

func _platform() -> void:
 var obj := PLATFORM.instantiate() as Node3D
 obj.name = "Prvni_plosina_a_zebrik"
 add_child(obj)
 # Zdrojový model byl vytvořen kolem stromu v bodě (-2.73, -2.57).
 obj.position = Vector3(2.73, 0, 2.57)
 var meshes: Array[MeshInstance3D] = []
 _all_meshes(obj, meshes)
 for m in meshes:
  for j in range(m.mesh.get_surface_count()):
   var original := m.mesh.surface_get_material(j)
   var label := original.resource_name.to_lower() if original else ""
   if label.begins_with("plank"):
    m.set_surface_override_material(j, wood_mats[int(label.trim_prefix("plank")) % 6])
   elif label == "beam":
    m.set_surface_override_material(j, wood_mats[6])
   elif label == "rung":
    m.set_surface_override_material(j, wood_mats[7])

func _variant(scene: PackedScene, position3: Vector3, factor: float, rot: float, prefix: String, chosen: int) -> void:
 var instance := scene.instantiate() as Node3D
 add_child(instance)
 instance.position = position3
 instance.scale = Vector3.ONE * factor
 instance.rotation.y = rot
 var meshes: Array[MeshInstance3D] = []
 _all_meshes(instance, meshes)
 var selected := 0
 for m in meshes:
  if prefix.is_empty() or str(m.name).to_lower().contains(prefix):
   m.visible = (selected == chosen % meshes.size())
   if m.visible:
    m.position = Vector3.ZERO
   selected += 1
  else:
   m.visible = false

func _build_scene() -> void:
 _tree(SPRUCE, Vector3.ZERO, 1.0, 0.0, true)
 _platform()
 # Postava na podlaze dává scéně lidské měřítko. Bez animace a bez gameplaye.
 var human := PERSON.instantiate() as Node3D
 human.name = "Clovek_meritko"
 add_child(human)
 human.position = Vector3(1.12, 2.96, 0.45)
 human.rotation_degrees.y = -24
 _pose_character(human)
 # Siluety kmenů rámují scénu; střed a přístup k žebříku zůstávají volné.
 var grove := [Vector4(-5.4,-3.3,0.93,0.3), Vector4(5.5,-4.0,0.85,2.2), Vector4(-9.0,2.3,1.05,1.0), Vector4(13.5,-1.0,1.05,2.4), Vector4(-3.2,-9.6,1.05,3.8), Vector4(3.0,-11.0,0.95,1.4), Vector4(-11.0,-8.0,1.10,0.9), Vector4(11.0,-9.0,1.12,2.9), Vector4(-14.0,7.0,0.9,1.7), Vector4(16.0,6.0,1.1,0.2), Vector4(-15.0,-15.0,1.15,0.5), Vector4(1.0,-17.0,1.10,2.2), Vector4(15.0,-17.0,1.08,1.6)]
 for i in range(grove.size()):
  var a: Vector4 = grove[i]
  _tree(SPRUCE if i%2==0 else SPRUCE_B, Vector3(a.x,_ground_height(a.x,a.y),a.y), a.z, a.w)
 # Autentické Poly Haven kapradí a mechem porostlé kameny, jednotlivé varianty.
 for i in range(180):
  var x := rng.randf_range(-12.0,12.0)
  var z := rng.randf_range(-11.0,10.0)
  if Vector2(x,z).length() < 2.0 or (absf(x-1.3)<1.0 and z>1.3 and z<5.4):
   continue
  _variant(FERN, Vector3(x,_ground_height(x,z),z), rng.randf_range(0.8,1.85),rng.randf_range(0,TAU),"fern",i)
 for i in range(23):
  var angle := rng.randf_range(0,TAU)
  var d := rng.randf_range(3.1,14.0)
  var x := cos(angle)*d
  var z := sin(angle)*d
  if absf(x-1.3)<1.2 and z>1.4 and z<5.7:
   continue
  _variant(ROCK, Vector3(x,_ground_height(x,z)-0.12,z),rng.randf_range(0.25,0.57),rng.randf_range(0,TAU),"rock",i)
 _variant(STUMP, Vector3(-3.3,_ground_height(-3.3,3.2),3.2),0.65,1.1,"",0)
 _variant(TWIGS, Vector3(-2.2,_ground_height(-2.2,4.2),4.2),0.7,0.1,"",0)
 _grass()

func _grass() -> void:
 var mat := StandardMaterial3D.new()
 mat.albedo_color = Color(0.29,0.34,0.16)
 mat.roughness = 1.0
 mat.cull_mode = BaseMaterial3D.CULL_DISABLED
 var st := SurfaceTool.new()
 st.begin(Mesh.PRIMITIVE_TRIANGLES)
 for side in range(5):
  var a := TAU*side/5.0
  var root := Vector3(cos(a)*0.035,0,sin(a)*0.035)
  var width := Vector3(-sin(a),0,cos(a))*0.014
  st.add_vertex(root-width); st.add_vertex(root+width); st.add_vertex(root+Vector3(cos(a)*0.10,0.27,sin(a)*0.10))
 st.generate_normals()
 var mesh := st.commit()
 mesh.surface_set_material(0, mat)
 var multi := MultiMesh.new()
 multi.transform_format = MultiMesh.TRANSFORM_3D
 multi.mesh = mesh
 var transforms: Array[Transform3D] = []
 for i in range(1200):
  var x := rng.randf_range(-18,18)
  var z := rng.randf_range(-15,14)
  if Vector2(x,z).length() < 1.45:
   continue
  var a := rng.randf_range(0,TAU)
  var scale := rng.randf_range(0.35,1.15)
  transforms.append(Transform3D(Basis(Vector3.UP,a).scaled(Vector3.ONE*scale),Vector3(x,_ground_height(x,z),z)))
 multi.instance_count = transforms.size()
 for i in range(transforms.size()): multi.set_instance_transform(i,transforms[i])
 var grass := MultiMeshInstance3D.new()
 grass.name = "Trsy_trav"
 grass.multimesh = multi
 grass.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 add_child(grass)

func _camera() -> void:
 var camera := Camera3D.new()
 camera.name = "Kamera"
 camera.projection = Camera3D.PROJECTION_ORTHOGONAL
 camera.size = 8.3 if OS.get_cmdline_user_args().has("--detail") else 9.4
 camera.position = Vector3(12.5, 9.7, 16.0)
 add_child(camera)
 camera.look_at(Vector3(0.0, 2.4, 0.0), Vector3.UP)
 camera.current = true

func _capture(path: String) -> void:
 if DisplayServer.get_name() == "headless":
  push_error("Snímek vyžaduje skutečný grafický renderer, ne --headless.")
  get_tree().quit(2)
  return
 for i in range(80):
  await get_tree().process_frame
 await RenderingServer.frame_post_draw
 var image := get_viewport().get_texture().get_image()
 var err := image.save_png(path)
 print("SCREENSHOT ",path," ",image.get_size()," status=",err)
 get_tree().quit(0 if err == OK else 3)
