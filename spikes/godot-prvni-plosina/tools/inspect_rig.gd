extends SceneTree
func _initialize() -> void:
 var root: Node = load("res://assets/survivor_rig.glb").instantiate()
 get_root().add_child(root)
 inspect_node(root)
 quit()
func inspect_node(n: Node) -> void:
 if n is Skeleton3D:
  print("SKELETON ",n.name)
  for i in range(n.get_bone_count()):
   print(i, " ", n.get_bone_name(i), " parent=",n.get_bone_parent(i)," rest=",n.get_bone_rest(i).origin)
 for c in n.get_children(): inspect_node(c)
