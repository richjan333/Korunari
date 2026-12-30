extends SceneTree

func _initialize() -> void: call_deferred("test_scene")

func test_scene() -> void:
 var scene: Node3D = load("res://scene_v2.tscn").instantiate()
 root.add_child(scene)
 await process_frame
 var failures: Array[String] = []
 var sun := scene.get_node_or_null("Podzimni_slunce") as DirectionalLight3D
 var ground := scene.get_node_or_null("Lesni_terén") as MeshInstance3D
 var platform := scene.get_node_or_null("Prvni_plosina_a_zebrik") as Node3D
 var person := scene.get_node_or_null("Clovek_meritko") as Node3D
 var tree := scene.get_node_or_null("Hlavni_smrk") as Node3D
 var camera := scene.get_node_or_null("Kamera") as Camera3D
 if not sun or not sun.shadow_enabled: failures.append("Slunce nevrhá stíny")
 elif absf(sun.shadow_normal_bias-0.08)>0.001 or absf(sun.shadow_bias-0.012)>0.001: failures.append("Neodpovídají parametry stínu")
 if not ground or ground.mesh.surface_get_arrays(0)[Mesh.ARRAY_NORMAL][0].y < 0.9: failures.append("Chybí terén s normálami vzhůru")
 if not camera or not camera.current or camera.far > 80.1: failures.append("Nesprávná kamera")
 if not person or person.position.distance_to(Vector3(0.55,2.96,1.20)) > 0.01: failures.append("Nesprávná poloha postavy")
 if not platform or _mesh_count(platform)==0 or not person or _mesh_count(person)<3: failures.append("Chybí skutečná geometrie")
 var pruned := 0
 if tree:
  var meshes: Array[MeshInstance3D] = []
  _meshes(tree,meshes)
  for mesh in meshes:
   if "needle" in str(mesh.name).to_lower() and mesh.mesh is ArrayMesh:
    var ar := mesh.mesh.surface_get_arrays(0)
    var v: PackedVector3Array = ar[Mesh.ARRAY_VERTEX]
    var ix: PackedInt32Array = ar[Mesh.ARRAY_INDEX]
    if ix.is_empty(): failures.append("Prořezaný smrk nemá indexy")
    else:
     for i in range(0,ix.size(),3):
      if (v[ix[i]].y+v[ix[i+1]].y+v[ix[i+2]].y)/3.0 < 9.999: failures.append("Spodní větev nebyla prořezána"); break
     pruned = ix.size()/3
 if pruned==0: failures.append("Chybí prořezaná geometrie")
 if failures.is_empty():
  print("PASS nový runtime: reálná geometrie, poloha postavy, kamera, slunce a bias; ponecháno ",pruned," trojúhelníků jehličí nad řezem.")
  quit(0)
 else:
  for failure in failures: push_error(failure)
  quit(1)

func _meshes(n: Node, out: Array[MeshInstance3D]) -> void:
 if n is MeshInstance3D: out.append(n)
 for child in n.get_children(): _meshes(child,out)
func _mesh_count(n: Node) -> int:
 var arr: Array[MeshInstance3D] = []
 _meshes(n,arr)
 return arr.size()
