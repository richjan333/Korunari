extends SceneTree

func _initialize() -> void:
 call_deferred("verify")

func verify() -> void:
 var scene: Node = load("res://scene_v3.tscn").instantiate()
 root.add_child(scene)
 await process_frame
 var leaves := scene.get_node_or_null("Podzimni_listi") as MultiMeshInstance3D
 var sun := scene.get_node_or_null("Podzimni_slunce") as DirectionalLight3D
 var person := scene.get_node_or_null("Clovek_meritko") as Node3D
 var platform := scene.get_node_or_null("Prvni_plosina_a_zebrik") as Node3D
 if leaves == null or leaves.multimesh.instance_count < 2000 or sun == null or not sun.shadow_enabled or person == null or platform == null:
  printerr("FAIL: chybí podrost, postava, plošina nebo světlo se stíny")
  quit(1)
  return
 print("PASS: V3 plosina, postava, slunce se stiny, listi instanci=", leaves.multimesh.instance_count)
 quit(0)
