extends SceneTree
func _initialize() -> void: call_deferred("probe")
func probe() -> void:
 var scene: Node3D = load("res://scene_v2.tscn").instantiate()
 root.add_child(scene)
 await process_frame
 var sun: DirectionalLight3D = scene.get_node("Podzimni_slunce")
 var cam: Camera3D = scene.get_node("Kamera")
 var ground: MeshInstance3D = scene.get_node("Lesni_terén")
 print("LIGHT shadow=",sun.shadow_enabled," rot=",sun.rotation_degrees," direction=", -sun.global_basis.z," energy=",sun.light_energy," bias=",sun.shadow_bias," normal_bias=",sun.shadow_normal_bias," distance=",sun.directional_shadow_max_distance," mode=",sun.directional_shadow_mode)
 print("CAMERA ortho=",cam.projection," position=",cam.global_position," size=",cam.size," near=",cam.near," far=",cam.far)
 var actor := scene.get_node("Clovek_meritko") as Node3D
 var ray := -sun.global_basis.z
 var head := actor.global_position + Vector3(0, 1.65, 0)
 var on_deck := head + ray * ((head.y-2.96)/(-ray.y))
 var on_ground := head + ray * (head.y/(-ray.y))
 print("PROJECT head=",head," deck=",on_deck," pixel=",cam.unproject_position(on_deck)," ground=",on_ground," pixel=",cam.unproject_position(on_ground))
 print("GROUND pos=",ground.global_position," material=",ground.material_override," shadow mode=",ground.cast_shadow)
 for name in ["Prvni_plosina_a_zebrik","Clovek_meritko"]:
  var x: Node3D = scene.get_node(name)
  print("OBJECT ",name," position=",x.global_position)
  scan(x)
 quit()
func scan(n: Node) -> void:
 if n is MeshInstance3D:
  var m: MeshInstance3D = n
  print(" MESH ",m.name," mode=",m.cast_shadow," aabb=",m.get_aabb()," global=",m.global_position," surfaces=",m.mesh.get_surface_count())
  for i in range(m.mesh.get_surface_count()):
   var mat: Material = m.get_active_material(i)
   print("  surface ",i," material=",mat.resource_name if mat else "null"," class=",mat.get_class() if mat else "null"," transparent=",mat.transparency if mat is BaseMaterial3D else "n/a")
 for child in n.get_children(): scan(child)
