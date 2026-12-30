extends SceneTree

func _initialize() -> void:
 call_deferred("_test")

func _test() -> void:
 var scene: Node3D = load("res://scene.tscn").instantiate()
 root.add_child(scene)
 await process_frame
 var failures: Array[String] = []
 var terrain := scene.get_node_or_null("Lesni_terén") as MeshInstance3D
 if not terrain or not terrain.mesh:
  failures.append("Chybí terén s 3D meshem")
 else:
  var normals: PackedVector3Array = terrain.mesh.surface_get_arrays(0)[Mesh.ARRAY_NORMAL]
  if normals.is_empty() or normals[0].y < 0.9:
   failures.append("Normála terénu nesměřuje vzhůru")
 var platform := scene.get_node_or_null("Prvni_plosina_a_zebrik") as Node3D
 var tree := scene.get_node_or_null("Hlavni_smrk") as Node3D
 var person := scene.get_node_or_null("Clovek_meritko") as Node3D
 var camera := scene.get_node_or_null("Kamera") as Camera3D
 var light := scene.get_node_or_null("Podzimni_slunce") as DirectionalLight3D
 if not platform or _mesh_count(platform) < 1: failures.append("Plošina nemá skutečný mesh")
 if not tree or _mesh_count(tree) < 3: failures.append("Smrk nemá kmen a další části")
 if not person or _mesh_count(person) < 3: failures.append("Postava nemá 3D geometrii")
 if person and absf(person.position.y - 2.96) > .01: failures.append("Postava není ve výšce podlahy")
 if not camera or not camera.current: failures.append("Není aktivní kamera")
 if not light or not light.shadow_enabled: failures.append("Slunce nevrhá stín")
 var count := _mesh_count(scene)
 if count < 100: failures.append("Málo 3D objektů lesa: %d" % count)
 if not scene.get_node_or_null("Trsy_trav"): failures.append("Chybí tráva")
 if not failures.is_empty():
  for problem in failures: push_error(problem)
  quit(1)
 else:
  print("PASS terén: normály vzhůru; skutečné 3D meshe: ",count,"; plošina, žebřík, člověk, smrky, kamera, stíny")
  quit(0)

func _mesh_count(n: Node) -> int:
 var result := 1 if n is MeshInstance3D else 0
 for child in n.get_children(): result += _mesh_count(child)
 return result
