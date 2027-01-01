class_name Batch
## Slévá pevné sítě pod uzlem podle materiálu do jedné sítě (mnohem méně kreslení).
## keep = uzly, které se schovávají nebo hýbou samostatně: jejich obsah se do rodiče nemíchá.

static func merge(root: Node3D, keep: Array = []) -> void:
	var tools := {}   # [materiál, stíny] → SurfaceTool
	var done: Array[MeshInstance3D] = []
	_collect(root, Transform3D.IDENTITY, keep, tools, done)
	for mi in done:
		mi.get_parent().remove_child(mi)
		mi.free()
	for key: Array in tools:
		var node := MeshInstance3D.new()
		node.mesh = (tools[key] as SurfaceTool).commit()
		node.material_override = key[0]
		node.cast_shadow = key[1]
		root.add_child(node)

static func _collect(node: Node, xf: Transform3D, keep: Array, tools: Dictionary, done: Array[MeshInstance3D]) -> void:
	for c in node.get_children():
		if keep.has(c) or not (c is Node3D):
			continue
		var t: Transform3D = xf * (c as Node3D).transform
		_collect(c, t, keep, tools, done)
		# uzly s dětmi zůstávají, ať se jim neztratí obsah
		if not (c is MeshInstance3D) or c.get_child_count() > 0 or not (c as Node3D).visible:
			continue
		var mi := c as MeshInstance3D
		for i in mi.mesh.get_surface_count():
			var mat: Material = mi.material_override if mi.material_override else mi.mesh.surface_get_material(i)
			var key := [mat, mi.cast_shadow]
			if not tools.has(key):
				tools[key] = SurfaceTool.new()
			(tools[key] as SurfaceTool).append_from(mi.mesh, i, t)
		done.append(mi)

## Jeden stín za všechny pevné kusy: viditelné sítě pod uzlem přestanou vrhat stín a místo nich ho vrhne
## jediná sloučená síť (stíny od ohňů pak nestojí stovky kreslení). skip = jména dětí, která zůstanou svá.
static func shadow_proxy(root: Node3D, skip: Array[String] = []) -> void:
	var old := root.get_node_or_null("Stin")
	if old:
		root.remove_child(old)
		old.free()
	var verts := PackedVector3Array()
	var idx := PackedInt32Array()
	_gather(root, Transform3D.IDENTITY, skip, verts, idx)
	if idx.is_empty():
		return
	var arr := []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = verts
	arr[Mesh.ARRAY_INDEX] = idx
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	var node := MeshInstance3D.new()
	node.name = "Stin"
	node.mesh = mesh
	node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_SHADOWS_ONLY
	node.gi_mode = GeometryInstance3D.GI_MODE_DISABLED
	node.set_meta("keep", true)
	root.add_child(node)

static func _gather(node: Node, xf: Transform3D, skip: Array[String], verts: PackedVector3Array, idx: PackedInt32Array) -> void:
	for c in node.get_children():
		if not (c is Node3D) or str(c.name) in skip or not (c as Node3D).visible or str(c.name) == "Rotor":
			continue
		var t: Transform3D = xf * (c as Node3D).transform
		_gather(c, t, skip, verts, idx)
		var mi := c as MeshInstance3D
		if mi == null or mi.mesh == null:
			continue
		# dříve sloučené kusy mají stín vypnutý jen kvůli náhradě, patří do ní znovu
		if mi.cast_shadow == GeometryInstance3D.SHADOW_CASTING_SETTING_OFF and not mi.has_meta("proxy"):
			continue
		for i in mi.mesh.get_surface_count():
			var arr := mi.mesh.surface_get_arrays(i)
			var base := verts.size()
			for v: Vector3 in arr[Mesh.ARRAY_VERTEX]:
				verts.append(t * v)
			if arr[Mesh.ARRAY_INDEX] != null and not (arr[Mesh.ARRAY_INDEX] as PackedInt32Array).is_empty():
				for k: int in arr[Mesh.ARRAY_INDEX]:
					idx.append(base + k)
			else:
				for k in (arr[Mesh.ARRAY_VERTEX] as PackedVector3Array).size():
					idx.append(base + k)
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		mi.set_meta("proxy", true)
