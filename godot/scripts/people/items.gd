class_name PeopleItems
## Předměty v rukou: kláda, prkna, pytel, sekera, klacek, lucerna, vědro. Osa Y nástroje vede po násadě.

static var _mats := {}

static func _mat(key: String, tex: String, color: Color, rough := 0.85, metal := 0.0, uv := 1.0) -> StandardMaterial3D:
	if not _mats.has(key):
		var m := StandardMaterial3D.new()
		m.albedo_color = color
		m.roughness = rough
		m.metallic = metal
		if tex != "":
			m.albedo_texture = load("res://assets/tex/%s.webp" % tex)
			m.normal_enabled = true
			m.normal_texture = load("res://assets/tex/%s-n.webp" % tex)
			m.uv1_triplanar = true
			m.uv1_scale = Vector3.ONE * uv
		_mats[key] = m
	return _mats[key]

static func _add(root: Node3D, mesh: Mesh, mat: Material, pos := Vector3.ZERO, rot := Vector3.ZERO) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = mat
	mi.position = pos
	mi.rotation = rot
	root.add_child(mi)
	return mi

static func _cyl(r_top: float, r_bottom: float, h: float, sides := 12) -> CylinderMesh:
	var m := CylinderMesh.new()
	m.top_radius = r_top
	m.bottom_radius = r_bottom
	m.height = h
	m.radial_segments = sides
	return m

static func _box(size: Vector3) -> BoxMesh:
	var m := BoxMesh.new()
	m.size = size
	return m

## Pytel: dole širší, nahoře stažený, povrch zvlněný.
static func _lumpy(r: float) -> ArrayMesh:
	var noise := FastNoiseLite.new()
	noise.frequency = 11.0
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	st.set_smooth_group(0)
	var rows := 14
	var sides := 22
	for i in rows + 1:
		var t := float(i) / rows
		var a := lerpf(-PI / 2, PI / 2, t)
		var wide := cos(a) * (1.15 - 0.4 * t)
		for j in sides:
			var b := TAU * j / sides
			var p := Vector3(cos(b) * wide * r * 1.05, sin(a) * r, sin(b) * wide * r * 0.8)
			p *= 1.0 + 0.24 * noise.get_noise_3dv(p)
			# rozsedlé dno a svislé záhyby pod uzlem
			p.y = maxf(p.y, -r * 0.82)
			p *= Vector3.ONE + Vector3(1, 0, 1) * 0.07 * sin(b * 7.0) * t
			st.add_vertex(p)
	for i in rows:
		for j in sides:
			var a := i * sides + j
			var b := i * sides + (j + 1) % sides
			for v in [a, b, a + sides, b, b + sides, a + sides]:
				st.add_index(v)
	st.generate_normals()
	return st.commit()

static func make(kind: String) -> Node3D:
	var root := Node3D.new()
	root.name = "item_" + kind
	var bark := _mat("bark", "ph_bark", Color(0.9, 0.85, 0.8), 0.95, 0.0, 2.0)
	var wood := _mat("wood", "ph_timber", Color(1.0, 0.92, 0.8), 0.8, 0.0, 2.0)
	var steel := _mat("steel", "ph_rust", Color(0.75, 0.78, 0.8), 0.45, 0.6, 3.0)
	var cloth := _mat("cloth", "ph_cloth", Color(0.62, 0.52, 0.36), 0.98, 0.0, 5.0)
	match kind:
		"log":
			_add(root, _cyl(0.085, 0.095, 1.15, 14), bark, Vector3.ZERO, Vector3(PI / 2, 0, 0))
			for z in [-0.577, 0.577]:
				_add(root, _cyl(0.08, 0.08, 0.006, 14), wood, Vector3(0, 0, z), Vector3(PI / 2, 0, 0))
		"planks":
			for i in 3:
				_add(root, _box(Vector3(0.95, 0.032, 0.15)), wood, Vector3(0.015 * (i - 1), 0.036 * i, 0.012 * (i % 2)), Vector3(0, 0.025 * (i - 1), 0))
		"sack":
			_add(root, _lumpy(0.17), cloth, Vector3.ZERO)
			# zřasený límec nad uzlem
			_add(root, _cyl(0.075, 0.03, 0.08, 9), cloth, Vector3(0, 0.205, 0))
			var tie := TorusMesh.new()
			tie.inner_radius = 0.028
			tie.outer_radius = 0.046
			_add(root, tie, bark, Vector3(0, 0.172, 0))
		"axe":
			_add(root, _cyl(0.015, 0.019, 0.72), wood, Vector3(0, 0.22, 0))
			_add(root, _box(Vector3(0.028, 0.085, 0.09)), steel, Vector3(0, 0.54, 0.02))
			var blade := PrismMesh.new()
			blade.size = Vector3(0.17, 0.11, 0.022)
			_add(root, blade, steel, Vector3(0, 0.54, 0.115), Vector3(0, PI / 2, 0)).rotation = Vector3(-PI / 2, 0, -PI / 2)
		"hammer":
			_add(root, _cyl(0.014, 0.018, 0.32, 8), wood, Vector3(0, 0.08, 0))
			_add(root, _box(Vector3(0.04, 0.04, 0.12)), steel, Vector3(0, 0.235, 0.015))
		"saw": # rámová pila: list v y = 0, držadlo vzadu (−z)
			_add(root, _box(Vector3(0.005, 0.045, 0.66)), steel, Vector3(0, 0.01, 0))
			for z in [-0.33, 0.33]:
				_add(root, _cyl(0.013, 0.015, 0.25, 8), wood, Vector3(0, 0.1, z))
			_add(root, _cyl(0.013, 0.013, 0.66, 8), wood, Vector3(0, 0.15, 0), Vector3(PI / 2, 0, 0))
			_add(root, _cyl(0.005, 0.005, 0.66, 6), steel, Vector3(0, 0.215, 0), Vector3(PI / 2, 0, 0))
			_add(root, _cyl(0.019, 0.019, 0.15, 8), wood, Vector3(0, 0.05, -0.37))
		"stick":
			_add(root, _cyl(0.034, 0.018, 0.74, 9), bark, Vector3(0, 0.24, 0))
		"lantern":
			var iron := _mat("iron", "", Color(0.12, 0.12, 0.11), 0.5, 0.7)
			var ring := TorusMesh.new()
			ring.inner_radius = 0.04
			ring.outer_radius = 0.05
			_add(root, ring, iron, Vector3(0, -0.035, 0), Vector3(PI / 2, 0, 0))
			_add(root, _cyl(0.02, 0.072, 0.055), iron, Vector3(0, -0.105, 0))
			var glass := StandardMaterial3D.new()
			glass.albedo_color = Color(1.0, 0.72, 0.38, 0.75)
			glass.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
			glass.emission_enabled = true
			glass.emission = Color(1.0, 0.6, 0.22)
			glass.emission_energy_multiplier = 3.0
			_add(root, _cyl(0.052, 0.052, 0.12), glass, Vector3(0, -0.19, 0)).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			for i in 4:
				var a := i * PI / 2 + PI / 4
				_add(root, _cyl(0.005, 0.005, 0.13, 6), iron, Vector3(cos(a) * 0.056, -0.19, sin(a) * 0.056))
			_add(root, _cyl(0.07, 0.062, 0.03), iron, Vector3(0, -0.265, 0))
			var light := OmniLight3D.new()
			light.position = Vector3(0, -0.19, 0.0)
			light.light_color = Color(1.0, 0.66, 0.32)
			light.light_energy = 1.1
			light.omni_range = 4.5
			light.shadow_enabled = true
			Quality.setup_light(light)
			root.add_child(light)
			for c in root.get_children():
				if c is MeshInstance3D:
					c.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		"bucket":
			var tin := _mat("tin", "ph_rust", Color(0.7, 0.76, 0.75), 0.5, 0.55, 2.0).duplicate() as StandardMaterial3D
			tin.cull_mode = BaseMaterial3D.CULL_DISABLED
			var shell := _cyl(0.125, 0.095, 0.21, 20)
			shell.cap_top = false
			_add(root, shell, tin, Vector3(0, -0.245, 0))
			var water := _mat("water", "", Color(0.14, 0.24, 0.25), 0.08, 0.2)
			_add(root, _cyl(0.115, 0.115, 0.004, 20), water, Vector3(0, -0.175, 0))
			var handle := TorusMesh.new()
			handle.inner_radius = 0.118
			handle.outer_radius = 0.128
			var h := _add(root, handle, steel, Vector3(0, -0.14, 0), Vector3(PI / 2, 0, 0))
			h.scale = Vector3(1, 1, 1.15)
	return root
