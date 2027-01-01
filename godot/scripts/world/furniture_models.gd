class_name FurnitureModels
## Modely veškerého nábytku (kap. 12). create(type) → uzel s počátkem ve středu půdorysu na palubě,
## šířka v x a hloubka v z podle Balance.FURNITURE (rot 0). refresh(node, item) promítne stav kusu.

const SHELF_LEVELS: Array[float] = [0.1, 0.52, 0.94]   ## horní líc polic
const SAW_LOG_Y := 0.66        ## osa klády na kozlíku
const TORCH_H := 1.4
const WATER_MAX := 6.0
const LAMP_ENERGY := 2.2
const LAMP_RANGE := 5.5
const BLANKETS := {"player": Color(0.62, 0.2, 0.13), "marta": Color(0.2, 0.36, 0.48), "": Color(0.42, 0.4, 0.2)}

static func create(type: String) -> Node3D:
	var n := Node3D.new()
	n.name = type
	n.set_meta("type", type)
	var b := StavbyMesh.new(hash(type))
	match type:
		"fire": n.add_child(FireView.create("pit"))
		"cauldron": _cauldron(b, n)
		"saw": _saw(b, n)
		"cot": _cot(b, n)
		"bunk": _bunk(b)
		"shelf": _shelf(b)
		"table": _table(b)
		"chair": _chair(b)
		"arcbench": _arcbench(b)
		"planter": _planter(b)
		"collector": _collector(b, n)
		"torch": _torch(b, n)
		"lamp": _lamp(b, n)
		"solar": _solar(b)
		"turbine": _turbine(b, n)
		"battery": _battery(b, n)
		"crate": _crate(b)
		"stool": _stool(b)
		"rack": _rack(b)
		"birdbox": _birdbox(b)
		"chest": _chest(b)
		"footrest": _footrest(b)
		"frame": _frame(b)
	b.commit(n)
	return n

static func refresh(node: Node3D, item: Dictionary) -> void:
	var data: Dictionary = item.get("data", {})
	match str(node.get_meta("type", "")):
		"fire", "cauldron":
			var f := node.get_node_or_null("Fire") as FireView
			if f:
				f.set_power(float(data.get("fuel", 0.0)))
		"torch":
			var f := node.get_node_or_null("Fire") as FireView
			if f:
				f.set_power(float(data.get("fuel", 1.0)))
		"shelf": _goods(node, data.get("goods", {}))
		"planter": _plants(node, data)
		"collector":
			var w := node.get_node_or_null("Water") as Node3D
			if w:
				var k := clampf(float(data.get("water", 0)) / WATER_MAX, 0.0, 1.0)
				w.visible = k > 0.0
				w.position.y = 0.1 + 0.46 * k
		"battery":
			var lit := ceili(clampf(float(data.get("charge", 0.0)), 0.0, 1.0) * 4.0 - 0.01)
			for i in 4:
				var seg := node.get_node_or_null("Gauge%d" % i) as MeshInstance3D
				if seg:
					_emit(seg, Color(0.35, 1.0, 0.25) if lit > 1 else Color(1.0, 0.45, 0.1), 2.5 if i < lit else 0.0)
		"lamp": set_lamp(node, float(data.get("level", 0.0)))
		"turbine":
			var r := node.get_node_or_null("Rotor")
			if r:
				r.set("speed", float(data.get("spin", 1.0)))
		"cot": _blanket(node, str(data.get("owner", "")))

static func set_lamp(node: Node3D, level: float) -> void:
	var l := node.get_node_or_null("Light") as OmniLight3D
	if l:
		l.visible = level > 0.01
		l.light_energy = LAMP_ENERGY * clampf(level, 0.0, 1.0)
	var bulb := node.get_node_or_null("Bulb") as MeshInstance3D
	if bulb:
		_emit(bulb, Color(1.0, 0.78, 0.42), 6.0 * clampf(level, 0.0, 1.0))

## Objednaný kus: celý průsvitný, bez ohně a světel.
static func make_ghost(node: Node3D) -> void:
	for c in node.get_children():
		if c is FireView or c is Light3D or c is GPUParticles3D:
			node.remove_child(c)
			c.free()
		elif c is Node3D:
			make_ghost(c)
	if node is MeshInstance3D:
		(node as MeshInstance3D).material_override = StavbyMat.ghost()
		(node as MeshInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF

# ---------------- pomocné ----------------

static func _emit(mi: MeshInstance3D, color: Color, energy: float) -> void:
	var m := mi.material_override as StandardMaterial3D
	if m == null:
		return # objednaný kus
	m.emission_enabled = energy > 0.0
	m.emission = color
	m.emission_energy_multiplier = energy

static func _mesh_node(parent: Node3D, name: String, mesh: Mesh, pos: Vector3, color: Color, rough := 0.3) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.name = name
	mi.mesh = mesh
	var m := StandardMaterial3D.new()
	m.albedo_color = color
	m.roughness = rough
	mi.material_override = m
	mi.position = pos
	parent.add_child(mi)
	return mi

static func _sub(parent: Node3D, name: String) -> Node3D:
	var old := parent.get_node_or_null(name)
	if old:
		parent.remove_child(old)
		old.free()
	var n := Node3D.new()
	n.name = name
	parent.add_child(n)
	return n

## Měkký polštář / matrace: hranol s velkým sražením.
static func _soft(b: StavbyMesh, pos: Vector3, size: Vector3, col: Color, yaw := 0.0) -> void:
	b.block("cloth", pos, size, col, yaw, minf(size.y, minf(size.x, size.z)) * 0.42)

## Zvlněná látka (deka): mřížka s okraji spadajícími dolů.
static func _drape(b: StavbyMesh, center: Vector3, w: float, d: float, drop: float, col: Color, mat := "cloth") -> void:
	var nx := 12
	var nz := 14
	var pt := func(i: int, j: int) -> Vector3:
		var u := float(i) / nx * 2.0 - 1.0
		var v := float(j) / nz * 2.0 - 1.0
		var fall := smoothstep(0.72, 1.0, absf(u))
		var x := u * w * 0.5
		var z := v * d * 0.5
		var y := -drop * fall + sin(u * 7.0 + v * 3.0) * 0.006 + sin(v * 13.0 - u * 2.0) * 0.005 + (0.012 if v < -0.78 else 0.0)
		return center + Vector3(x, y, z)
	var nrm := func(i: int, j: int) -> Vector3:
		var dx: Vector3 = pt.call(mini(i + 1, nx), j) - pt.call(maxi(i - 1, 0), j)
		var dz: Vector3 = pt.call(i, mini(j + 1, nz)) - pt.call(i, maxi(j - 1, 0))
		return dz.cross(dx).normalized()
	for j in nz:
		for i in nx:
			var idx := [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]
			var p := []
			var n := []
			var uv := []
			for q: Array in idx:
				var v: Vector3 = pt.call(q[0], q[1])
				p.append(v)
				n.append(nrm.call(q[0], q[1]))
				uv.append(Vector2(v.x, v.z))
			# pruh u přeloženého okraje
			var c := col.lightened(0.35) if j == 1 else col.darkened(0.25) if j == nz - 2 else col
			b.quad(mat, p, n, uv, c)

static func _legs(b: StavbyMesh, hx: float, hz: float, h: float, r: float, col := Color.WHITE, splay := 0.0) -> void:
	for sx: float in [-1.0, 1.0]:
		for sz: float in [-1.0, 1.0]:
			b.rod("wood_dark", Vector3(sx * (hx + splay), 0, sz * (hz + splay)), Vector3(sx * hx, h, sz * hz), r, col, 8, r * 0.85, "endgrain")

## Deska z několika prken podél x.
static func _planks(b: StavbyMesh, pos: Vector3, w: float, d: float, th: float, count: int, col := Color.WHITE) -> void:
	var dz := d / count
	for i in count:
		var shade := b.tint(0.28, col)
		b.block("wood", pos + Vector3(b.rand(-0.006, 0.006), b.rand(-0.002, 0.002), -d * 0.5 + (i + 0.5) * dz), Vector3(w, th, dz - 0.006), shade, 0.0, 0.008)

static func _log(b: StavbyMesh, a: Vector3, e: Vector3, r: float) -> void:
	b.tube("bark", PackedVector3Array([a, e]), r, r * 0.93, 12, b.tint(0.2), true, "endgrain")

static func _ring(b: StavbyMesh, mat: String, pos: Vector3, rx: float, rz: float, thick: float, col := Color.WHITE) -> void:
	var pts := PackedVector3Array()
	for i in 25:
		var a := TAU * i / 24.0
		pts.append(pos + Vector3(cos(a) * rx, 0, sin(a) * rz))
	b.tube(mat, pts, thick, -1.0, 6, col, false)

# ---------------- kusy ----------------

static func _cauldron(b: StavbyMesh, n: Node3D) -> void:
	b.lathe("rust", Vector3.ZERO, PackedVector2Array([Vector2(0.23, 0.0), Vector2(0.23, 0.015), Vector2(0.0, 0.015)]), 22, Color(0.55, 0.5, 0.48))
	for i in 3:
		var a := TAU * i / 3.0 + 0.5
		var d := Vector3(cos(a), 0, sin(a))
		b.rod("iron", d * 0.232, Vector3(0, 0.86, 0) + d * 0.012, 0.013, Color.WHITE, 7)
	b.lathe("iron", Vector3(0, 0.85, 0), PackedVector2Array([Vector2(0.03, 0), Vector2(0.032, 0.035), Vector2(0, 0.045)]), 10)
	for i in 7:
		var y := 0.83 - i * 0.045
		var pts := PackedVector3Array()
		for k in 11:
			var a := TAU * k / 10.0
			pts.append(Vector3(cos(a) * 0.018 if i % 2 == 0 else 0.0, y + sin(a) * 0.028, cos(a) * 0.018 if i % 2 else 0.0))
		b.tube("iron", pts, 0.005, -1.0, 5, Color.WHITE, false)
	var handle := PackedVector3Array()
	for k in 13:
		var a := PI * k / 12.0
		handle.append(Vector3(cos(a) * 0.145, 0.37 + sin(a) * 0.18, 0))
	b.tube("iron", handle, 0.008, -1.0, 6)
	b.lathe("iron", Vector3(0, 0.15, 0), PackedVector2Array([Vector2(0.0, 0.0), Vector2(0.09, 0.012), Vector2(0.14, 0.06), Vector2(0.158, 0.12), Vector2(0.14, 0.2), Vector2(0.132, 0.225), Vector2(0.152, 0.245), Vector2(0.14, 0.252), Vector2(0.125, 0.235), Vector2(0.12, 0.2)]), 24)
	b.lathe("soil", Vector3(0, 0.35, 0), PackedVector2Array([Vector2(0.125, 0.0), Vector2(0.06, 0.01), Vector2(0.0, 0.012)]), 20, Color(1.0, 0.75, 0.45))
	b.rod("wood", Vector3(0.05, 0.33, 0.02), Vector3(0.2, 0.55, 0.08), 0.012, Color.WHITE, 7)
	n.add_child(FireView.create("cauldron"))

static func _saw(b: StavbyMesh, n: Node3D) -> void:
	for x: float in [-0.32, 0.32]:
		for s: float in [-1.0, 1.0]:
			b.beam("wood", Vector3(x, 0.0, s * 0.2), Vector3(x, 0.74, -s * 0.13), 0.065, 0.055, b.tint(0.25), 0.012)
		b.rod("iron", Vector3(x - 0.045, 0.46, 0), Vector3(x + 0.045, 0.46, 0), 0.018)
	b.beam("wood_dark", Vector3(-0.38, 0.22, 0), Vector3(0.38, 0.22, 0), 0.05, 0.07, b.tint(0.1))
	_log(b, Vector3(-0.46, 0.66, 0), Vector3(0.44, 0.66, 0), 0.095)
	# rámová pila v řezu: vlastní uzel, protože ji Marta bere do ruky
	var x := 0.18
	var whole := b
	b = StavbyMesh.new(7)
	b.box("metal", Transform3D(Basis(Vector3.RIGHT, -0.25), Vector3(x, 0.75, 0.03)), Vector3(0.006, 0.05, 0.4), Color.WHITE, 0.001)
	for i in 20:
		var z := -0.16 + i * 0.019
		b.box("metal", Transform3D(Basis(Vector3.RIGHT, PI / 4.0 - 0.25), Vector3(x, 0.722 + (z) * -0.25, 0.03 + z * 0.97)), Vector3(0.005, 0.012, 0.012), Color.WHITE, 0.0)
	var bow := PackedVector3Array([Vector3(x, 0.8, -0.16), Vector3(x, 0.93, -0.12), Vector3(x, 0.95, 0.12), Vector3(x, 0.72, 0.22)])
	b.tube("wood_dark", bow, 0.016, -1.0, 8)
	b.rod("wood", Vector3(x, 0.72, 0.21), Vector3(x, 0.65, 0.24), 0.025, Color.WHITE, 8)
	var tool := _sub(n, "Pila")
	tool.add_to_group("pila")
	b.commit(tool)
	b = whole
	# uříznutá kolečka a piliny
	b.rod("bark", Vector3(0.38, 0.0, 0.14), Vector3(0.38, 0.06, 0.14), 0.085, Color.WHITE, 12, -1.0, "endgrain")
	b.rod("bark", Vector3(-0.4, 0.03, -0.17), Vector3(-0.18, 0.03, -0.19), 0.03, Color.WHITE, 8, -1.0, "endgrain")
	for i in 60:
		var a := b.rand(0, TAU)
		var r := b.rand(0, 1)
		b.block("endgrain", Vector3(x + cos(a) * r * 0.2, 0.004, sin(a) * r * 0.2), Vector3(0.018, 0.005, 0.012), b.tint(0.2), a, 0.0)

static func _cot(b: StavbyMesh, n: Node3D) -> void:
	for x: float in [-0.215, 0.215]:
		for z: float in [-0.465, 0.465]:
			var h := 0.52 if z < 0 else 0.36
			b.rod("wood_dark", Vector3(x, 0, z), Vector3(x, h, z), 0.032, b.tint(0.2), 10, 0.028, "endgrain")
		b.beam("wood", Vector3(x, 0.2, -0.46), Vector3(x, 0.2, 0.46), 0.04, 0.1, b.tint(0.2))
	for z: float in [-0.465, 0.465]:
		b.beam("wood", Vector3(-0.21, 0.22, z), Vector3(0.21, 0.22, z), 0.035, 0.09, b.tint(0.2))
	b.beam("wood", Vector3(-0.21, 0.43, -0.465), Vector3(0.21, 0.43, -0.465), 0.03, 0.09, b.tint(0.2))
	_soft(b, Vector3(0, 0.285, 0), Vector3(0.42, 0.1, 0.9), Color(0.72, 0.67, 0.52))
	_soft(b, Vector3(0.0, 0.365, -0.32), Vector3(0.31, 0.085, 0.19), Color(0.85, 0.82, 0.7), 0.06)
	_blanket(n, "")

static func _blanket(n: Node3D, owner: String) -> void:
	if n.has_meta("owner") and n.get_meta("owner") == owner:
		return
	n.set_meta("owner", owner)
	var g := _sub(n, "Blanket")
	var b := StavbyMesh.new(3)
	_drape(b, Vector3(0, 0.348, 0.12), 0.47, 0.64, 0.09, BLANKETS.get(owner, BLANKETS[""]))
	b.commit(g)

static func _bunk(b: StavbyMesh) -> void:
	for x: float in [-0.225, 0.225]:
		for z: float in [-0.72, 0.72]:
			b.block("wood_dark", Vector3(x, 0.78, z), Vector3(0.055, 1.56, 0.055), b.tint(0.2), 0.0, 0.012)
		for y: float in [0.28, 1.05]:
			b.beam("wood", Vector3(x, y, -0.72), Vector3(x, y, 0.72), 0.035, 0.11, b.tint(0.2))
		b.beam("wood", Vector3(x, 1.28, -0.72), Vector3(x, 1.28, 0.3 if x > 0 else 0.72), 0.03, 0.06, b.tint(0.2))
	for y: float in [0.28, 1.05]:
		for z: float in [-0.72, 0.72]:
			b.beam("wood", Vector3(-0.22, y + 0.04, z), Vector3(0.22, y + 0.04, z), 0.03, 0.14, b.tint(0.2))
		_soft(b, Vector3(0, y + 0.07, 0), Vector3(0.4, 0.09, 1.38), Color(0.7, 0.65, 0.5))
		_soft(b, Vector3(0, y + 0.145, -0.53), Vector3(0.3, 0.075, 0.2), Color(0.86, 0.83, 0.72))
		_drape(b, Vector3(0, y + 0.128, 0.22), 0.43, 0.9, 0.08, Color(0.55, 0.22, 0.14) if y < 0.5 else Color(0.22, 0.34, 0.42))
	# žebřík na boku
	for z: float in [0.38, 0.62]:
		b.rod("wood", Vector3(0.24, 0, z), Vector3(0.23, 1.32, z), 0.018, b.tint(0.15))
	for i in range(1, 5):
		b.rod("wood", Vector3(0.237, i * 0.24, 0.38), Vector3(0.237, i * 0.24, 0.62), 0.014, b.tint(0.15))

static func _shelf(b: StavbyMesh) -> void:
	for x: float in [-0.47, 0.47]:
		for z: float in [-0.21, 0.21]:
			b.block("wood_dark", Vector3(x, 0.72, z), Vector3(0.05, 1.44, 0.05), b.tint(0.2), 0.0, 0.01)
		b.beam("wood_dark", Vector3(x, 0.12, -0.2), Vector3(x, 1.38, 0.2), 0.012, 0.03, b.tint(0.2), 0.003)
	for y: float in SHELF_LEVELS:
		_planks(b, Vector3(0, y - 0.017, 0), 0.97, 0.45, 0.032, 3)
	_planks(b, Vector3(0, 1.42, 0), 1.0, 0.48, 0.035, 3)
	for i in 3:
		b.block("wood", Vector3(0, 0.34 + i * 0.42, -0.23), Vector3(0.95, 0.09, 0.015), b.tint(0.3), 0.0, 0.004)

## Obsah regálu: do devíti míst (3 police × 3) po pár kusech podle množství.
static func _goods(n: Node3D, goods: Dictionary) -> void:
	var sig := str(goods)
	if n.get_meta("goods", "") == sig:
		return
	n.set_meta("goods", sig)
	var g := _sub(n, "Goods")
	var b := StavbyMesh.new(17)
	var slot := 0
	for key: String in goods:
		var count := int(goods[key])
		if count <= 0 or slot >= 9:
			continue
		var p := Vector3(-0.3 + (slot % 3) * 0.3, SHELF_LEVELS[slot / 3], 0.0)
		slot += 1
		_good(b, key, clampi(count, 1, 6), p)
	b.commit(g)

static func _good(b: StavbyMesh, key: String, n: int, p: Vector3) -> void:
	match key:
		"klady":
			var at := [Vector2(-0.08, 0.052), Vector2(0.03, 0.052), Vector2(0.105, 0.04), Vector2(-0.025, 0.14), Vector2(0.075, 0.13), Vector2(0.02, 0.21)]
			for i in mini(n, 6):
				var q: Vector2 = at[i]
				_log(b, p + Vector3(q.x * 0.95, q.y, -0.19), p + Vector3(q.x * 0.95, q.y, 0.19), 0.05 if i < 2 else 0.038)
		"prkna":
			for i in n:
				b.block("wood", p + Vector3(b.rand(-0.01, 0.01), 0.013 + i * 0.027, b.rand(-0.02, 0.02)), Vector3(0.24, 0.025, 0.38), b.tint(0.25), b.rand(-0.05, 0.05), 0.004)
		"konzervy":
			for i in n:
				var q := p + Vector3(-0.075 + (i % 3) * 0.075, 0.0 if i < 3 else 0.11, 0.05 if i < 3 else 0.0)
				b.lathe("metal", q, PackedVector2Array([Vector2(0.0, 0), Vector2(0.035, 0), Vector2(0.035, 0.105), Vector2(0.028, 0.108), Vector2(0.0, 0.105)]), 14)
				b.lathe("paint", q, PackedVector2Array([Vector2(0.0362, 0.022), Vector2(0.0362, 0.085)]), 14, [Color(0.65, 0.12, 0.08), Color(0.2, 0.4, 0.2), Color(0.8, 0.6, 0.15)][i % 3])
		"brambory", "pecene", "korinky":
			var col := Color(0.75, 0.55, 0.3) if key == "brambory" else Color(0.5, 0.3, 0.14) if key == "pecene" else Color(0.85, 0.8, 0.6)
			b.lathe("wood_dark", p, PackedVector2Array([Vector2(0.0, 0.0), Vector2(0.09, 0.0), Vector2(0.125, 0.085), Vector2(0.11, 0.085), Vector2(0.085, 0.02), Vector2(0.0, 0.02)]), 14)
			for i in n + 2:
				var a := i * 2.4
				var q := p + Vector3(cos(a) * 0.055 * (i % 3), 0.055 + 0.012 * (i / 3), sin(a) * 0.055 * (i % 3))
				var d := Vector3(cos(a * 1.7), 0, sin(a * 1.7)) * (0.03 if key != "korinky" else 0.06)
				var r := 0.032 if key != "korinky" else 0.012
				b.tube("cloth", PackedVector3Array([q - d, q - d * 0.4, q + d * 0.4, q + d]), r * 0.7, r * 0.7, 8, b.tint(0.2, col))
		"maso":
			for i in mini(n, 4):
				_soft(b, p + Vector3(-0.07 + (i % 2) * 0.14, 0.04 + (i / 2) * 0.06, b.rand(-0.04, 0.04)), Vector3(0.12, 0.06, 0.15), Color(0.5, 0.14, 0.1), b.rand(-0.4, 0.4))
		"plachty":
			for i in mini(n, 3):
				var q := p + Vector3(-0.06 + i * 0.09 if i < 2 else -0.015, 0.055 if i < 2 else 0.14, 0)
				b.tube("cloth", PackedVector3Array([q + Vector3(0, 0, -0.18), q + Vector3(0, 0, 0.18)]), 0.055, -1.0, 14, b.tint(0.2, Color(0.4, 0.44, 0.26)))
				for z: float in [-0.09, 0.09]:
					b.tube("rope", PackedVector3Array([q + Vector3(0, 0, z - 0.012), q + Vector3(0, 0, z + 0.012)]), 0.059, -1.0, 14, Color.WHITE, false)
		"kabel":
			for i in mini(n, 4):
				_ring(b, "paint", p + Vector3(0, 0.015 + i * 0.024, 0), 0.1, 0.1, 0.012, Color(0.55, 0.1, 0.07) if i % 2 == 0 else Color(0.09, 0.09, 0.08))
		"voda", "vedro":
			b.lathe("metal", p, PackedVector2Array([Vector2(0.0, 0.0), Vector2(0.075, 0.0), Vector2(0.1, 0.18), Vector2(0.09, 0.18), Vector2(0.085, 0.15), Vector2(0.0, 0.15)]), 18, Color(0.8, 0.82, 0.85))
			_ring(b, "iron", p + Vector3(0, 0.18, 0), 0.102, 0.102, 0.006)
		"sud":
			_barrel(b, p, 0.1, 0.24)
		"kameny", "hlina":
			var mat := "moss" if key == "kameny" else "soil"
			for i in n + 1:
				_soft_rock(b, mat, p + Vector3(b.rand(-0.08, 0.08), 0.035 + (0.04 if i > 3 else 0.0), b.rand(-0.1, 0.1)), b.rand(0.05, 0.085), Color(0.75, 0.72, 0.7) if key == "kameny" else Color.WHITE)
		"srot", "soucastky", "dynamo", "hrebiky":
			b.block("wood_dark", p + Vector3(0, 0.035, 0), Vector3(0.23, 0.07, 0.3), b.tint(0.2), 0.0, 0.008)
			for i in n * 5:
				var q := p + Vector3(b.rand(-0.08, 0.08), 0.075 + b.rand(0.0, 0.02), b.rand(-0.11, 0.11))
				if key == "hrebiky":
					b.rod("metal", q, q + Vector3(b.rand(-0.05, 0.05), b.rand(0.0, 0.015), b.rand(-0.05, 0.05)), 0.004, Color.WHITE, 5)
				elif key == "soucastky" and i % 2 == 0:
					_ring(b, "brass", q, 0.022, 0.022, 0.007)
				else:
					b.box("rust" if i % 3 else "metal", Transform3D(Basis.from_euler(Vector3(b.rand(-1, 1), b.rand(-3, 3), b.rand(-1, 1))), q), Vector3(b.rand(0.02, 0.07), 0.012, b.rand(0.02, 0.05)), Color.WHITE, 0.003)
		"leky":
			for i in n:
				var q := p + Vector3(-0.08 + (i % 3) * 0.08, 0.045 + (i / 3) * 0.09, 0)
				b.block("paint", q, Vector3(0.07, 0.085, 0.1), Color(0.86, 0.84, 0.78))
				b.block("paint", q + Vector3(0, 0, 0.052), Vector3(0.035, 0.011, 0.002), Color(0.7, 0.08, 0.06), 0.0, 0.0)
				b.block("paint", q + Vector3(0, 0, 0.052), Vector3(0.011, 0.035, 0.002), Color(0.7, 0.08, 0.06), 0.0, 0.0)
		_:
			# pytel (osivo a ostatní)
			for i in mini(n, 3):
				var q := p + Vector3(-0.075 + i * 0.075, 0, b.rand(-0.04, 0.04))
				b.lathe("cloth", q, PackedVector2Array([Vector2(0.0, 0.0), Vector2(0.042, 0.004), Vector2(0.05, 0.06), Vector2(0.032, 0.11), Vector2(0.016, 0.128), Vector2(0.03, 0.158), Vector2(0.0, 0.15)]), 12, b.tint(0.2, Color(0.7, 0.58, 0.36)))
				_ring(b, "rope", q + Vector3(0, 0.128, 0), 0.018, 0.018, 0.006, Color(0.6, 0.4, 0.3))

static func _soft_rock(b: StavbyMesh, mat: String, p: Vector3, s: float, col: Color) -> void:
	var basis := Basis.from_euler(Vector3(b.rand(-0.5, 0.5), b.rand(-3, 3), b.rand(-0.5, 0.5)))
	b.box(mat, Transform3D(basis, p), Vector3(s, s * 0.7, s * 0.85), b.tint(0.3, col), s * 0.3)

static func _table(b: StavbyMesh) -> void:
	_planks(b, Vector3(0, 0.735, 0), 0.96, 0.94, 0.05, 5)
	for x: float in [-0.36, 0.36]:
		b.beam("wood_dark", Vector3(x, 0.69, -0.42), Vector3(x, 0.69, 0.42), 0.07, 0.04)
	_legs(b, 0.38, 0.38, 0.71, 0.04, b.tint(0.2), 0.02)
	b.beam("wood_dark", Vector3(-0.39, 0.22, 0), Vector3(0.39, 0.22, 0), 0.04, 0.06)
	for x: float in [-0.39, 0.39]:
		b.beam("wood_dark", Vector3(x, 0.22, -0.39), Vector3(x, 0.22, 0.39), 0.04, 0.06)
	# hrnec s poklicí, dva hrnky, talíř s chlebem, lžíce
	var top := 0.762
	b.lathe("iron", Vector3(0.05, top, -0.08), PackedVector2Array([Vector2(0.0, 0), Vector2(0.09, 0), Vector2(0.11, 0.09), Vector2(0.1, 0.105), Vector2(0.05, 0.128), Vector2(0.0, 0.132)]), 20)
	b.lathe("wood", Vector3(0.05, top + 0.132, -0.08), PackedVector2Array([Vector2(0.018, 0), Vector2(0.022, 0.02), Vector2(0.0, 0.026)]), 10)
	for q: Vector3 in [Vector3(-0.28, top, 0.17), Vector3(0.27, top, 0.28)]:
		b.lathe("paint", q, PackedVector2Array([Vector2(0.0, 0), Vector2(0.036, 0), Vector2(0.04, 0.085), Vector2(0.032, 0.085), Vector2(0.03, 0.012), Vector2(0.0, 0.012)]), 16, Color(0.78, 0.76, 0.68))
		_ring(b, "iron", q + Vector3(0, 0.085, 0), 0.04, 0.04, 0.004, Color(0.6, 0.7, 1.0))
		var h := PackedVector3Array()
		for k in 7:
			var a := -PI / 2.0 + PI * k / 6.0
			h.append(q + Vector3(0.038 + cos(a) * 0.025, 0.045 + sin(a) * 0.028, 0))
		b.tube("paint", h, 0.007, -1.0, 6, Color(0.78, 0.76, 0.68))
	b.lathe("wood", Vector3(-0.2, top, -0.24), PackedVector2Array([Vector2(0.0, 0), Vector2(0.09, 0), Vector2(0.12, 0.018), Vector2(0.105, 0.02), Vector2(0.085, 0.008), Vector2(0.0, 0.008)]), 20)
	_soft(b, Vector3(-0.2, top + 0.045, -0.24), Vector3(0.13, 0.075, 0.09), Color(0.62, 0.38, 0.16), 0.5)
	b.rod("wood", Vector3(-0.08, top + 0.008, 0.22), Vector3(0.08, top + 0.008, 0.28), 0.008)

static func _chair(b: StavbyMesh) -> void:
	_legs(b, 0.16, 0.16, 0.43, 0.026, b.tint(0.2), 0.015)
	_planks(b, Vector3(0, 0.45, 0), 0.4, 0.39, 0.036, 3)
	for x: float in [-0.17, 0.17]:
		b.beam("wood_dark", Vector3(x, 0.44, -0.165), Vector3(x, 0.93, -0.22), 0.042, 0.042)
		b.rod("wood_dark", Vector3(x, 0.17, -0.17), Vector3(x, 0.17, 0.17), 0.013)
	for y: Array in [[0.68, -0.193], [0.83, -0.21]]:
		b.block("wood", Vector3(0, y[0], y[1]), Vector3(0.38, 0.09, 0.022), b.tint(0.2), 0.0, 0.008)
	_soft(b, Vector3(0, 0.49, 0.01), Vector3(0.33, 0.05, 0.31), Color(0.55, 0.3, 0.16), 0.04)

static func _arcbench(b: StavbyMesh) -> void:
	# tvar L: východní sloupec buněk (x = +0.5) a jižní řada (z = +0.5)
	for i in 3:
		var x := 0.34 + i * 0.16
		var end := x + 0.072
		b.block("wood", Vector3(x, 0.43, (end - 0.72) * 0.5), Vector3(0.145, 0.045, end + 0.72), b.tint(0.25), 0.0, 0.01)
		var stop := x - 0.076
		b.block("wood", Vector3((stop - 0.72) * 0.5, 0.43, x), Vector3(stop + 0.72, 0.045, 0.145), b.tint(0.25), 0.0, 0.01)
	for q: Array in [[0.36, -0.68], [0.66, -0.68], [0.36, 0.36], [0.66, 0.66], [-0.68, 0.36], [-0.68, 0.66], [0.0, 0.36], [0.0, 0.66]]:
		b.rod("wood_dark", Vector3(q[0], 0, q[1]), Vector3(q[0], 0.41, q[1]), 0.035, b.tint(0.2), 10, -1.0, "endgrain")
	for z: float in [-0.68, -0.05, 0.62]:
		b.beam("wood_dark", Vector3(0.68, 0.4, z), Vector3(0.735, 0.88, z), 0.04, 0.05)
	for x: float in [-0.68, -0.02]:
		b.beam("wood_dark", Vector3(x, 0.4, 0.68), Vector3(x, 0.88, 0.735), 0.05, 0.04)
	for y: Array in [[0.66, 0.70], [0.82, 0.718]]:
		b.block("wood", Vector3(y[1], y[0], -0.015), Vector3(0.024, 0.1, 1.46), b.tint(0.2), 0.0, 0.008)
		b.block("wood", Vector3(-0.015, y[0], y[1]), Vector3(1.46, 0.1, 0.024), b.tint(0.2), 0.0, 0.008)
	_soft(b, Vector3(0.48, 0.49, -0.3), Vector3(0.34, 0.07, 0.46), Color(0.58, 0.24, 0.14))
	_soft(b, Vector3(-0.28, 0.49, 0.49), Vector3(0.46, 0.07, 0.34), Color(0.46, 0.42, 0.18))

static func _planter(b: StavbyMesh) -> void:
	for y: float in [0.065, 0.185]:
		for z: float in [-0.215, 0.215]:
			b.block("wood", Vector3(0, y, z), Vector3(0.96, 0.11, 0.028), b.tint(0.3), 0.0, 0.008)
		for x: float in [-0.465, 0.465]:
			b.block("wood", Vector3(x, y, 0), Vector3(0.028, 0.11, 0.4), b.tint(0.3), 0.0, 0.008)
	for x: float in [-0.47, 0.47]:
		for z: float in [-0.22, 0.22]:
			b.block("wood_dark", Vector3(x, 0.135, z), Vector3(0.05, 0.27, 0.05), b.tint(0.2), 0.0, 0.01)
	b.block("soil", Vector3(0, 0.185, 0), Vector3(0.9, 0.08, 0.4), Color.WHITE, 0.0, 0.02)
	for i in 40:
		_soft_rock(b, "soil", Vector3(b.rand(-0.42, 0.42), 0.228, b.rand(-0.17, 0.17)), b.rand(0.018, 0.04), Color.WHITE)

static func _plants(n: Node3D, data: Dictionary) -> void:
	var stage := -1
	if data.get("planted", false):
		stage = clampi(int(float(data.get("grow", 0.0)) * 3.999), 0, 3)
	var watered: bool = data.get("watered", false)
	var sig := "%d %s" % [stage, watered]
	if n.get_meta("plants", "") == sig:
		return
	n.set_meta("plants", sig)
	var g := _sub(n, "Plants")
	var b := StavbyMesh.new(23)
	if watered:
		b.block("soil", Vector3(0, 0.23, 0), Vector3(0.89, 0.004, 0.39), Color(0.35, 0.3, 0.28), 0.0, 0.0)
	if stage >= 0:
		for i in 4:
			for k in 2:
				var p := Vector3(-0.33 + i * 0.22 + b.rand(-0.02, 0.02), 0.22, -0.09 + k * 0.18 + b.rand(-0.02, 0.02))
				var h: float = [0.035, 0.09, 0.17, 0.24][stage]
				var leaves: int = [2, 5, 8, 11][stage]
				b.rod("leaf", p, p + Vector3(0, h * 0.8, 0), 0.006, Color(0.75, 0.9, 0.6), 5)
				for l in leaves:
					var a := l * 2.4 + i + k
					var size: float = [0.028, 0.045, 0.06, 0.068][stage] * b.rand(0.8, 1.15)
					_leaf(b, p + Vector3(0, h * (0.25 + 0.75 * float(l) / leaves), 0), a, size, b.tint(0.25, Color(0.85, 1.0, 0.65)))
				if stage == 3:
					for f in 3:
						var q := p + Vector3(b.rand(-0.04, 0.04), h + 0.015, b.rand(-0.04, 0.04))
						b.lathe("paint", q, PackedVector2Array([Vector2(0.018, 0), Vector2(0.008, 0.008), Vector2(0.0, 0.009)]), 7, Color(0.92, 0.9, 0.96))
						b.lathe("brass", q + Vector3(0, 0.008, 0), PackedVector2Array([Vector2(0.006, 0), Vector2(0.0, 0.006)]), 6)
		if stage == 3:
			for i in 5:
				_soft_rock(b, "cloth", Vector3(b.rand(-0.4, 0.4), 0.235, b.rand(-0.15, 0.15)), 0.06, Color(0.75, 0.55, 0.3))
	b.commit(g)

static func _leaf(b: StavbyMesh, p: Vector3, a: float, size: float, col: Color) -> void:
	var d := Vector3(cos(a), 0.35, sin(a)).normalized()
	var side := d.cross(Vector3.UP).normalized() * size * 0.42
	var up := Vector3.UP
	var mid := p + d * size * 0.65
	var tip := p + d * size * 1.4 - up * size * 0.25
	b.quad("leaf", [p, mid - side, tip, mid + side], [up, up, up, up], [Vector2.ZERO, Vector2(0.3, 0.5), Vector2(0.5, 1), Vector2(0.7, 0.5)], col)

## Dřevěný sud z dužin se dvěma páry obručí, otevřený nahoře.
static func _barrel(b: StavbyMesh, p: Vector3, r: float, h: float) -> void:
	var prof := [Vector2(0.86, 0.0), Vector2(0.97, 0.22), Vector2(1.0, 0.5), Vector2(0.97, 0.78), Vector2(0.88, 1.0)]
	var staves := 16
	for s in staves:
		var col := b.tint(0.32)
		for i in prof.size() - 1:
			var q := []
			var n := []
			var uv := []
			for c: Array in [[s, i], [s + 1, i], [s + 1, i + 1], [s, i + 1]]:
				var a: float = TAU * (c[0] + (0.04 if c[0] == s else -0.04)) / staves
				var pr: Vector2 = prof[c[1]]
				q.append(p + Vector3(cos(a) * pr.x * r, pr.y * h, sin(a) * pr.x * r))
				n.append(Vector3(cos(a), 0, sin(a)))
				uv.append(Vector2(c[0] * 0.07, pr.y * h))
			b.quad("wood", q, n, uv, col)
	b.lathe("wood_dark", p, PackedVector2Array([Vector2(0.0, 0.012), Vector2(r * 0.86, 0.012)]), 24)
	b.lathe("wood_dark", p, PackedVector2Array([Vector2(r * 0.88, h), Vector2(r * 0.8, h), Vector2(r * 0.8, h * 0.08)]), 24)
	for y: float in [0.08, 0.3, 0.72, 0.94]:
		var k := 0.9 if y < 0.1 or y > 0.9 else 0.99
		_ring(b, "iron", p + Vector3(0, y * h, 0), r * k, r * k, 0.008)

static func _collector(b: StavbyMesh, n: Node3D) -> void:
	_barrel(b, Vector3.ZERO, 0.2, 0.62)
	# plachtový trychtýř na čtyřech tyčkách
	var corners: Array[Vector3] = [Vector3(-0.24, 1.02, -0.24), Vector3(0.24, 1.02, -0.24), Vector3(0.24, 0.94, 0.24), Vector3(-0.24, 0.94, 0.24)]
	for c in corners:
		b.rod("wood_dark", Vector3(c.x * 0.94, 0, c.z * 0.94), c, 0.018, b.tint(0.2), 8, 0.015, "endgrain")
	for i in 4:
		var a := corners[i]
		var e := corners[(i + 1) % 4]
		var mid := (a + e) * 0.5 - Vector3(0, 0.05, 0)
		var low := Vector3(0, 0.7, 0)
		var nn := (mid - low).cross(e - a).normalized()
		if nn.y < 0:
			nn = -nn
		var col := Color(0.38, 0.45, 0.3)
		for t: Array in [[a, mid, low], [mid, e, low]]:
			b.tri("leaf" if false else "cloth", t, [nn, nn, nn], [Vector2(t[0].x, t[0].z), Vector2(t[1].x, t[1].z), Vector2(t[2].x, t[2].z)], col)
			b.tri("cloth", t, [-nn, -nn, -nn], [Vector2(t[0].x, t[0].z), Vector2(t[1].x, t[1].z), Vector2(t[2].x, t[2].z)], col)
		b.tube("rope", PackedVector3Array([a, mid, e]), 0.01, -1.0, 6)
	b.rod("rust", Vector3(0, 0.71, 0), Vector3(0, 0.62, 0), 0.028)
	b.rod("brass", Vector3(0, 0.13, 0.18), Vector3(0, 0.12, 0.24), 0.016)
	var disc := CylinderMesh.new()
	disc.top_radius = 0.162
	disc.bottom_radius = 0.162
	disc.height = 0.006
	var w := _mesh_node(n, "Water", disc, Vector3(0, 0.1, 0), Color(0.08, 0.14, 0.15), 0.04)
	(w.material_override as StandardMaterial3D).metallic = 0.4
	w.visible = false

static func _torch(b: StavbyMesh, n: Node3D) -> void:
	for a: float in [0.0, PI / 2.0]:
		b.box("wood_dark", Transform3D(Basis(Vector3.UP, a + PI / 4.0), Vector3(0, 0.032 + a * 0.002, 0)), Vector3(0.5, 0.055, 0.075), b.tint(0.2), 0.012)
	for i in 4:
		var a := i * PI / 2.0 + PI / 4.0
		var d := Vector3(cos(a), 0, -sin(a))
		b.beam("wood_dark", d * 0.16 + Vector3(0, 0.05, 0), d * 0.025 + Vector3(0, 0.33, 0), 0.04, 0.035)
	b.tube("wood", PackedVector3Array([Vector3(0, 0.03, 0), Vector3(0.006, 0.7, -0.004), Vector3(0, TORCH_H - 0.15, 0)]), 0.037, 0.03, 10, b.tint(0.2), true, "endgrain")
	for y: float in [0.34, 1.1]:
		for i in 4:
			_ring(b, "rope", Vector3(0, y + i * 0.018, 0), 0.043, 0.043, 0.01, b.tint(0.15))
	var f := FireView.create("torch")
	f.position.y = TORCH_H
	n.add_child(f)

static func _lamp(b: StavbyMesh, n: Node3D) -> void:
	b.lathe("iron", Vector3.ZERO, PackedVector2Array([Vector2(0.0, 0), Vector2(0.17, 0), Vector2(0.16, 0.025), Vector2(0.06, 0.05), Vector2(0.03, 0.07)]), 20)
	b.tube("wood_dark", PackedVector3Array([Vector3(0, 0.05, -0.06), Vector3(0, 1.3, -0.06)]), 0.033, 0.028, 10, b.tint(0.15), true, "endgrain")
	var arm := PackedVector3Array()
	for k in 9:
		var a := PI - PI * k / 8.0
		arm.append(Vector3(0, 1.28 + sin(a) * 0.12, 0.02 + cos(a) * 0.08))
	b.tube("iron", arm, 0.011, -1.0, 7)
	var c := Vector3(0, 1.15, 0.1)
	b.rod("iron", c + Vector3(0, 0.13, 0), c + Vector3(0, 0.07, 0), 0.007)
	b.lathe("iron", c, PackedVector2Array([Vector2(0.03, 0.045), Vector2(0.075, 0.062), Vector2(0.03, 0.09), Vector2(0.0, 0.095)]), 16)
	for i in 4:
		var a := i * PI / 2.0 + 0.3
		var d := Vector3(cos(a), 0, sin(a))
		b.tube("iron", PackedVector3Array([c + d * 0.04 + Vector3(0, 0.05, 0), c + d * 0.062 + Vector3(0, -0.01, 0), c + d * 0.045 + Vector3(0, -0.07, 0), c + Vector3(0, -0.085, 0)]), 0.004, -1.0, 5)
	_ring(b, "iron", c + Vector3(0, -0.015, 0), 0.062, 0.062, 0.004)
	b.tube("paint", PackedVector3Array([Vector3(0, 0.06, -0.095), Vector3(0.02, 0.7, -0.1), Vector3(0, 1.3, -0.085)]), 0.006, -1.0, 5, Color(0.5, 0.08, 0.05))
	var s := SphereMesh.new()
	s.radius = 0.042
	s.height = 0.1
	var bulb := _mesh_node(n, "Bulb", s, c + Vector3(0, -0.015, 0), Color(0.75, 0.72, 0.6), 0.15)
	bulb.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var l := OmniLight3D.new()
	l.name = "Light"
	l.position = c + Vector3(0, -0.03, 0)
	l.light_color = Color(1.0, 0.76, 0.46)
	l.omni_range = LAMP_RANGE
	l.omni_attenuation = 1.4
	l.light_volumetric_fog_energy = 0.8
	l.shadow_enabled = true
	l.shadow_bias = 0.03
	l.omni_shadow_mode = OmniLight3D.SHADOW_DUAL_PARABOLOID
	Quality.setup_light(l)
	l.visible = false
	n.add_child(l)

static func _solar(b: StavbyMesh) -> void:
	var tilt := Basis(Vector3.RIGHT, 0.62)
	var c := Vector3(0, 0.36, 0)
	for x: float in [-0.4, 0.4]:
		b.beam("wood_dark", Vector3(x, 0.0, 0.17), c + tilt * Vector3(x, -0.04, 0.16), 0.045, 0.045)
		b.beam("wood_dark", Vector3(x, 0.0, -0.18), c + tilt * Vector3(x, -0.04, -0.17), 0.045, 0.045)
		b.beam("wood_dark", Vector3(x, 0.04, -0.2), Vector3(x, 0.04, 0.2), 0.05, 0.045)
	b.box("metal", Transform3D(tilt, c), Vector3(0.94, 0.035, 0.5), Color(0.8, 0.8, 0.8), 0.006)
	for i in 6:
		for j in 3:
			b.box("metal", Transform3D(tilt, c + tilt * Vector3(-0.375 + i * 0.15, 0.02, -0.15 + j * 0.15)), Vector3(0.14, 0.006, 0.14), b.tint(0.2, Color(0.08, 0.16, 0.42)), 0.002)
		b.box("brass", Transform3D(tilt, c + tilt * Vector3(-0.375 + i * 0.15, 0.024, 0)), Vector3(0.004, 0.002, 0.45), Color.WHITE, 0.0)
	b.tube("paint", PackedVector3Array([c + Vector3(0.2, -0.06, -0.05), Vector3(0.3, 0.02, -0.05), Vector3(0.44, 0.015, 0.1)]), 0.008, -1.0, 6, Color(0.5, 0.08, 0.05))

static func _turbine(b: StavbyMesh, n: Node3D) -> void:
	b.block("wood_dark", Vector3(0, 0.035, 0), Vector3(0.4, 0.07, 0.4), b.tint(0.2), 0.0, 0.015)
	for i in 4:
		var a := i * PI / 2.0 + PI / 4.0
		var d := Vector3(cos(a), 0, sin(a))
		b.rod("wood_dark", d * 0.22 + Vector3(0, 0.06, 0), Vector3(0, 0.75, 0) + d * 0.025, 0.018, b.tint(0.2))
	b.tube("wood", PackedVector3Array([Vector3(0, 0.07, 0), Vector3(0, 1.75, 0)]), 0.042, 0.028, 10, b.tint(0.2), true, "endgrain")
	b.block("rust", Vector3(0, 1.79, 0.0), Vector3(0.1, 0.1, 0.2), Color.WHITE, 0.0, 0.03)
	b.rod("iron", Vector3(0, 1.79, -0.1), Vector3(0, 1.79, -0.26), 0.008)
	b.box("rust", Transform3D(Basis.IDENTITY, Vector3(0, 1.8, -0.26)), Vector3(0.008, 0.15, 0.09), Color(0.9, 0.4, 0.3), 0.002)
	b.tube("paint", PackedVector3Array([Vector3(0.05, 1.75, 0), Vector3(0.05, 0.9, 0.02), Vector3(0.05, 0.08, 0.05)]), 0.006, -1.0, 5, Color(0.5, 0.08, 0.05))
	var rotor := Node3D.new()
	rotor.name = "Rotor"
	rotor.set_script(load("res://scripts/world/stavby_rotor.gd"))
	rotor.position = Vector3(0, 1.79, 0.13)
	n.add_child(rotor)
	var r := StavbyMesh.new(5)
	r.rod("brass", Vector3(0, 0, -0.03), Vector3(0, 0, 0.035), 0.035, Color.WHITE, 12, 0.018)
	for i in 3:
		var rot := Basis(Vector3.BACK, TAU * i / 3.0)
		r.box("paint", Transform3D(rot * Basis(Vector3.UP, 0.35), rot * Vector3(0, 0.165, 0)), Vector3(0.075, 0.24, 0.01), Color(0.75, 0.72, 0.62), 0.003)
		r.box("paint", Transform3D(rot * Basis(Vector3.UP, 0.35), rot * Vector3(0, 0.275, 0)), Vector3(0.06, 0.035, 0.012), Color(0.7, 0.15, 0.08), 0.003)
		r.rod("iron", Vector3.ZERO, rot * Vector3(0, 0.1, 0), 0.009)
	r.commit(rotor)

static func _battery(b: StavbyMesh, n: Node3D) -> void:
	_planks(b, Vector3(0, 0.03, 0), 0.44, 0.34, 0.05, 2, Color(0.7, 0.7, 0.7))
	for x: float in [-0.105, 0.105]:
		b.block("paint", Vector3(x, 0.17, 0), Vector3(0.19, 0.23, 0.28), Color(0.09, 0.1, 0.11), 0.0, 0.015)
		b.block("paint", Vector3(x, 0.295, 0), Vector3(0.2, 0.03, 0.29), Color(0.16, 0.18, 0.19), 0.0, 0.008)
		for z: float in [-0.08, 0.08]:
			b.rod("brass", Vector3(x, 0.31, z), Vector3(x, 0.345, z), 0.018, Color.WHITE, 10, 0.014)
	b.tube("paint", PackedVector3Array([Vector3(-0.105, 0.345, -0.08), Vector3(0, 0.4, -0.08), Vector3(0.105, 0.345, -0.08)]), 0.011, -1.0, 7, Color(0.6, 0.08, 0.05))
	b.tube("paint", PackedVector3Array([Vector3(-0.105, 0.345, 0.08), Vector3(-0.2, 0.36, 0.12), Vector3(-0.23, 0.15, 0.17), Vector3(-0.2, 0.06, 0.2)]), 0.011, -1.0, 7, Color(0.08, 0.08, 0.07))
	b.block("wood_dark", Vector3(0, 0.15, 0.158), Vector3(0.3, 0.09, 0.025), Color.WHITE, 0.0, 0.008)
	for i in 4:
		var m := BoxMesh.new()
		m.size = Vector3(0.05, 0.045, 0.008)
		_mesh_node(n, "Gauge%d" % i, m, Vector3(-0.096 + i * 0.064, 0.15, 0.173), Color(0.12, 0.14, 0.1), 0.2)

static func _crate(b: StavbyMesh) -> void:
	for x: float in [-0.19, 0.19]:
		for z: float in [-0.17, 0.17]:
			b.block("wood_dark", Vector3(x, 0.18, z), Vector3(0.045, 0.36, 0.045), b.tint(0.2))
	for y: float in [0.06, 0.18, 0.3]:
		for z: float in [-0.195, 0.195]:
			b.block("wood", Vector3(0, y, z), Vector3(0.43, 0.095, 0.022), b.tint(0.3), 0.0, 0.006)
		for x: float in [-0.215, 0.215]:
			b.block("wood", Vector3(x, y, 0), Vector3(0.022, 0.095, 0.38), b.tint(0.3), 0.0, 0.006)
	b.block("wood_dark", Vector3(0, 0.03, 0), Vector3(0.41, 0.02, 0.37))
	for i in 7:
		_soft_rock(b, "cloth", Vector3(b.rand(-0.13, 0.13), 0.31, b.rand(-0.11, 0.11)), b.rand(0.07, 0.1), Color(0.55, 0.62, 0.24))
	_drape(b, Vector3(-0.07, 0.372, 0.02), 0.22, 0.4, 0.06, Color(0.68, 0.55, 0.34))

static func _stool(b: StavbyMesh) -> void:
	for i in 3:
		var a := TAU * i / 3.0
		var d := Vector3(cos(a), 0, sin(a))
		b.rod("wood_dark", d * 0.19, d * 0.11 + Vector3(0, 0.38, 0), 0.028, b.tint(0.2), 9, 0.022, "endgrain")
	_ring(b, "wood", Vector3(0, 0.14, 0), 0.157, 0.157, 0.012)
	b.rod("bark", Vector3(0, 0.37, 0), Vector3(0, 0.44, 0), 0.19, Color.WHITE, 20, 0.185, "endgrain")

static func _rack(b: StavbyMesh) -> void:
	for a: float in [0.0, PI / 2.0]:
		b.box("wood_dark", Transform3D(Basis(Vector3.UP, a), Vector3(0, 0.03 + a * 0.003, 0)), Vector3(0.42, 0.055, 0.065), b.tint(0.2), 0.012)
	b.tube("wood", PackedVector3Array([Vector3(0, 0.03, 0), Vector3(0, 1.45, 0)]), 0.033, 0.027, 10, b.tint(0.2), true, "endgrain")
	for i in 4:
		var a := i * PI / 2.0 + 0.4
		var y := 1.25 + (i % 2) * 0.1
		var d := Vector3(cos(a), 0, sin(a))
		b.tube("wood_dark", PackedVector3Array([Vector3(0, y, 0), d * 0.09 + Vector3(0, y + 0.03, 0), d * 0.13 + Vector3(0, y + 0.08, 0)]), 0.014, 0.011, 7)
	# kabát pověšený za poutko na jednom háčku: zplihlý, se záhyby, žádné rozpažené ruce
	var coat := Color(0.26, 0.31, 0.23)
	var hook := Vector3(0.12, 1.28, 0.08)
	var folds := PackedFloat32Array([0.02, 0.06, 0.085, 0.09, 0.105, 0.12])
	for k in 3:
		var off := Vector3(-0.045 + k * 0.045, -0.015 * absf(k - 1.0), 0.012 * (k % 2))
		var pts := PackedVector3Array([hook])
		for i in range(1, folds.size()):
			var t := float(i) / (folds.size() - 1)
			pts.append(hook + off * (0.4 + t * 1.6) + Vector3(sin(i * 2.1 + k) * 0.012, -t * (0.66 - k * 0.04), 0.02 * sin(i * 1.3 + k * 2.0)))
		b.tube("cloth", pts, 0.022, 0.06 - k * 0.006, 10, coat.darkened(0.12 * k), true)
	# brašna na druhém háčku a klobouk na špici
	b.tube("rope", PackedVector3Array([Vector3(-0.12, 1.34, -0.04), Vector3(-0.17, 1.05, -0.06), Vector3(-0.13, 0.86, -0.05)]), 0.008, -1.0, 5)
	b.block("cloth", Vector3(-0.15, 0.79, -0.06), Vector3(0.1, 0.17, 0.2), Color(0.42, 0.3, 0.17), 0.2, 0.045)
	b.lathe("cloth", Vector3(0, 1.43, 0), PackedVector2Array([Vector2(0.14, 0.0), Vector2(0.135, 0.012), Vector2(0.07, 0.022), Vector2(0.065, 0.09), Vector2(0.0, 0.11)]), 18, Color(0.33, 0.22, 0.13))

static func _birdbox(b: StavbyMesh) -> void:
	b.block("wood_dark", Vector3(0, 0.03, 0), Vector3(0.34, 0.06, 0.34), b.tint(0.2), 0.0, 0.012)
	b.tube("bark", PackedVector3Array([Vector3(0, 0.05, 0), Vector3(0.01, 0.9, 0)]), 0.035, 0.028, 10, Color.WHITE, true, "endgrain")
	var y := 1.08
	for i in 4:
		b.block("wood", Vector3(-0.105 + i * 0.07, y, 0), Vector3(0.067, 0.3, 0.21), b.tint(0.3), 0.0, 0.006)
	for s: float in [-1.0, 1.0]:
		var basis := Basis(Vector3.BACK, -s * 0.7)
		b.box("wood_dark", Transform3D(basis, Vector3(s * 0.085, y + 0.21, 0)), Vector3(0.23, 0.028, 0.29), b.tint(0.2), 0.006)
	b.tri("wood", [Vector3(-0.14, y + 0.15, 0.105), Vector3(0.14, y + 0.15, 0.105), Vector3(0, y + 0.27, 0.105)], [Vector3.BACK, Vector3.BACK, Vector3.BACK], [Vector2(0, 0), Vector2(0.28, 0), Vector2(0.14, 0.12)], Color.WHITE)
	b.rod("iron", Vector3(0, y + 0.02, 0.1), Vector3(0, y + 0.02, 0.109), 0.048, Color(0.1, 0.08, 0.06), 16)
	b.rod("wood_dark", Vector3(0, y - 0.07, 0.1), Vector3(0, y - 0.07, 0.17), 0.009)
	# sýkorka na bidýlku
	var q := Vector3(0, y - 0.035, 0.155)
	b.tube("paint", PackedVector3Array([q + Vector3(-0.035, -0.005, 0), q + Vector3(-0.01, 0, 0), q + Vector3(0.025, 0.01, 0)]), 0.012, 0.027, 10, Color(0.9, 0.7, 0.12))
	b.lathe("paint", q + Vector3(0.033, 0.01, 0), PackedVector2Array([Vector2(0.0, 0), Vector2(0.019, 0.012), Vector2(0.018, 0.028), Vector2(0.0, 0.038)]), 10, Color(0.12, 0.2, 0.35))
	b.rod("brass", q + Vector3(0.048, 0.028, 0), q + Vector3(0.068, 0.024, 0), 0.006, Color.WHITE, 6, 0.001)

static func _chest(b: StavbyMesh) -> void:
	for y: float in [0.085, 0.2, 0.315]:
		for z: float in [-0.195, 0.195]:
			b.block("wood", Vector3(0, y, z), Vector3(0.9, 0.11, 0.03), b.tint(0.28), 0.0, 0.008)
		for x: float in [-0.435, 0.435]:
			b.block("wood", Vector3(x, y, 0), Vector3(0.03, 0.11, 0.36), b.tint(0.28), 0.0, 0.008)
	# klenuté víko z lišt
	for i in 7:
		var a := PI * (i + 0.5) / 7.0
		var basis := Basis(Vector3.RIGHT, a - PI / 2.0)
		b.box("wood", Transform3D(basis, Vector3(0, 0.37 + sin(a) * 0.14, -cos(a) * 0.19)), Vector3(0.93, 0.028, 0.093), b.tint(0.28), 0.007)
	for x: float in [-0.43, 0.43]:
		for i in 7:
			var a := PI * i / 7.0
			var a2 := PI * (i + 1) / 7.0
			var n := Vector3(signf(x), 0, 0)
			b.tri("wood_dark", [Vector3(x, 0.37, 0), Vector3(x, 0.37 + sin(a) * 0.14, -cos(a) * 0.19), Vector3(x, 0.37 + sin(a2) * 0.14, -cos(a2) * 0.19)], [n, n, n], [Vector2.ZERO, Vector2(0.1, 0.1), Vector2(0.2, 0.1)], Color.WHITE)
	for x: float in [-0.3, 0.3]:
		var band := PackedVector3Array([Vector3(x, 0.03, 0.212)])
		for i in 13:
			var a := PI - PI * i / 12.0
			band.append(Vector3(x, 0.37 + sin(a) * 0.162, -cos(a) * 0.212))
		band.reverse()
		band.append(Vector3(x, 0.03, -0.212))
		b.tube("iron", band, 0.014, -1.0, 6)
	b.block("brass", Vector3(0, 0.34, 0.217), Vector3(0.07, 0.085, 0.018), Color.WHITE, 0.0, 0.006)
	_ring(b, "iron", Vector3(0, 0.29, 0.23), 0.025, 0.006, 0.006)

static func _footrest(b: StavbyMesh) -> void:
	_legs(b, 0.14, 0.12, 0.19, 0.025, b.tint(0.2), 0.02)
	b.block("wood", Vector3(0, 0.2, 0), Vector3(0.38, 0.05, 0.33), b.tint(0.2), 0.0, 0.012)
	_soft(b, Vector3(0, 0.255, 0), Vector3(0.36, 0.085, 0.31), Color(0.52, 0.2, 0.15))
	for x: float in [-0.08, 0.08]:
		b.lathe("brass", Vector3(x, 0.296, 0), PackedVector2Array([Vector2(0.012, 0), Vector2(0.0, 0.007)]), 8)

static func _frame(b: StavbyMesh) -> void:
	# malý stojánek s obrázkem
	for x: float in [-0.15, 0.15]:
		b.beam("wood_dark", Vector3(x, 0.0, 0.08), Vector3(x * 0.4, 0.72, -0.03), 0.028, 0.028, b.tint(0.2), 0.006)
	b.beam("wood_dark", Vector3(0, 0.0, -0.17), Vector3(0, 0.7, -0.04), 0.028, 0.028, b.tint(0.2), 0.006)
	b.block("wood_dark", Vector3(0, 0.28, 0.065), Vector3(0.36, 0.025, 0.06))
	var t := Basis(Vector3.RIGHT, -0.15)
	var c := Vector3(0, 0.46, 0.045)
	b.box("wood", Transform3D(t, c), Vector3(0.38, 0.32, 0.025), b.tint(0.15, Color(1.0, 0.8, 0.6)), 0.008)
	b.box("paint", Transform3D(t, c + t * Vector3(0, 0, 0.01)), Vector3(0.3, 0.24, 0.01), Color(0.55, 0.7, 0.82), 0.001)
	b.box("paint", Transform3D(t, c + t * Vector3(0, -0.07, 0.014)), Vector3(0.3, 0.1, 0.006), Color(0.34, 0.42, 0.14), 0.001)
	for i in 5:
		var x := -0.11 + i * 0.052 + b.rand(-0.01, 0.01)
		var h := b.rand(0.07, 0.13)
		var base := c + t * Vector3(x, -0.04, 0.019)
		var nn := t * Vector3.BACK
		b.tri("paint", [base + t * Vector3(-0.027, 0, 0), base + t * Vector3(0.027, 0, 0), base + t * Vector3(0, h, 0)], [nn, nn, nn], [Vector2.ZERO, Vector2(0.05, 0), Vector2(0.02, 0.1)], Color(0.14, 0.26, 0.14))
	b.lathe("brass", c + t * Vector3(0.09, 0.06, 0.017), PackedVector2Array([Vector2(0.022, 0.0), Vector2(0.0, 0.0)]), 12)
