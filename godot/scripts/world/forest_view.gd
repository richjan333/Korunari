extends Node3D
## Les: terén, stromy z WorldMap.trees(), podrost, potok, padající listí. Vše se postaví jednou v _ready()
## (je pevné, nezávisí na stavu); za běhu se jen sleduje poloha hráče pro zprůhlednění.

## Hustoty a dosahy (nejvyšší nastavení).
const GRASS_CLUMPS := 26000
const TALL_GRASS := 3200
const FERNS := 3600
const SAPLINGS := 440
const BUSHES := 420
const BLUEBERRIES := 2600
const LITTER_PATCHES := 13000
const MUSHROOMS := 260
const TWIGS := 420
const STONES := 520
const LOGS := 60
const STUMPS := 110
const BACKDROP_TREES := 900
const FALLING_LEAVES := 220
const DUST := 260
const TREE_CHUNK := 32.0
const PLANT_CHUNK := 18.0
const GRASS_RANGE := 48.0
const LITTER_RANGE := 42.0
const FERN_RANGE := 60.0
const SMALL_RANGE := 36.0
const CLEAR_MARGIN := 0.8
## Půdorysný poloměr velkých objektů na místech (viz sites_view).
const FOOTPRINT := {"kulna": 2.4, "autobus": 3.4, "dodavka": 2.5, "pristresek": 1.8, "taboriste": 1.8, "posed": 1.5, "koryto": 1.4, "vozik": 1.3, "plot": 2.0, "plachta": 1.1, "kolo": 1.2}

var tree_count := 0
var plants := {}                 ## druh → PackedVector2Array poloh (pro testy)
var build_msec := 0
var _rng := RandomNumberGenerator.new()
var _mask: Image
var _paths: Array
var _creek: PackedVector2Array
var _trunk_grid := {}
var _creek_cache := {}
var _noise := FastNoiseLite.new()
var _leaves: GPUParticles3D
var _dust: GPUParticles3D
var _lod: Array[Dictionary] = []   ## bloky porostu pro on_quality()
var _crowns: Array = []            ## [blok korun, plná síť, řidší síť]

static var _keepout := PackedVector3Array()   ## (x, z, poloměr) volných míst

## Smí na p růst porost nebo ležet drobnost? Drží volno kolem hromad klád a míst.
static func free_spot(p: Vector2, extra := 0.0) -> bool:
	if _keepout.is_empty():
		for q: Vector2 in WorldMap.LOG_PILES:
			_keepout.append(Vector3(q.x, q.y, CLEAR_MARGIN))
		for k: String in WorldMap.SITES:
			var q: Vector2 = WorldMap.SITES[k]
			_keepout.append(Vector3(q.x, q.y, maxf(CLEAR_MARGIN, FOOTPRINT.get(k, 0.0))))
	for c in _keepout:
		var r := c.z + extra
		var dx := p.x - c.x
		var dz := p.y - c.y
		if dx * dx + dz * dz < r * r:
			return false
	return true

func _ready() -> void:
	var t0 := Time.get_ticks_msec()
	LesGlobals.ensure()
	_rng.seed = 74
	_noise.seed = 31
	_noise.frequency = 0.11
	_mask = LesGround.mask_image()
	_paths = LesGround.paths()
	_creek = LesGround.creek_points()
	for t in WorldMap.trees():
		var c := Vector2i((t.pos / 2.0).floor())
		for j in range(-1, 2):
			for i in range(-1, 2):
				var key := c + Vector2i(i, j)
				if not _trunk_grid.has(key):
					_trunk_grid[key] = []
				_trunk_grid[key].append(Vector3(t.pos.x, t.pos.y, t.r))
	_build_ground()
	_build_trees()
	_build_backdrop()
	_build_grass()
	_build_litter()
	_build_ferns()
	_build_small()
	_build_saplings()
	_build_debris()
	_build_creek_banks()
	_build_particles()
	add_to_group(Quality.GROUP)
	on_quality()
	build_msec = Time.get_ticks_msec() - t0
	print("INFO les postaven za ", build_msec, " ms, stromů ", tree_count)

func _process(_dt: float) -> void:
	var p := Vector3(0.6, 0, 2.2)
	if Hra.s != null:
		p = Hra.s.player.pos
	RenderingServer.global_shader_parameter_set("les_player", p)
	if _leaves:
		_leaves.position = Vector3(p.x, 9.0, p.z)
		_dust.position = Vector3(p.x, 3.0, p.z)

func _build_ground() -> void:
	var m := LesGlobals.shader("les_ground")
	for pair: Array in [["litter", "ph_litter"], ["soil", "ph_soil"], ["meadow", "ph_meadow"], ["moss", "moss"]]:
		m.set_shader_parameter(pair[0], LesGlobals.tex(pair[1] + ".webp"))
		m.set_shader_parameter(pair[0] + "_n", LesGlobals.tex(pair[1] + "-n.webp"))
	m.set_shader_parameter("noise", LesGlobals.noise())
	var img: Image = _mask.duplicate()
	m.set_shader_parameter("mask", ImageTexture.create_from_image(img))
	m.set_shader_parameter("mask_rect", Vector4(LesGround.AREA.position.x, LesGround.AREA.position.y, LesGround.AREA.size.x, LesGround.AREA.size.y))
	var ground := MeshInstance3D.new()
	ground.name = "Teren"
	ground.mesh = LesGround.mesh(m)
	add_child(ground)
	var wm := LesGlobals.shader("les_water")
	wm.set_shader_parameter("normals", LesGlobals.normals())
	wm.set_shader_parameter("noise", LesGlobals.noise())
	var water := MeshInstance3D.new()
	water.name = "Potok"
	water.mesh = LesGround.water_mesh(wm)
	water.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(water)

# --- MultiMesh po blocích -------------------------------------------------------------------

## items: [[Transform3D, Color], …] → MultiMeshInstance3D na blok. Transformy jsou relativní ke středu bloku,
## ať visibility_range měří od bloku, ne od počátku světa.
## far: jednodušší síť pro dálku; bloky blíž než Quality "near" kreslí mesh, vzdálenější far.
## omni: vrhá stíny i od ohňů a lamp (jinak jen od slunce a měsíce).
func _chunks(parent: Node3D, mesh: Mesh, items: Array, chunk: float, shadows: bool, reach := 0.0, gi := false, far: Mesh = null, omni := false, thin := true) -> Array[MultiMeshInstance3D]:
	var out: Array[MultiMeshInstance3D] = []
	var cells := {}
	for it: Array in items:
		var o: Vector3 = (it[0] as Transform3D).origin
		var key := Vector2i(floori(o.x / chunk), floori(o.z / chunk))
		if not cells.has(key):
			cells[key] = []
		cells[key].append(it)
	for key: Vector2i in cells:
		var list: Array = cells[key]
		var center := Vector3((key.x + 0.5) * chunk, 0, (key.y + 0.5) * chunk)
		var mm := _multimesh(mesh, list, center)
		var node := MultiMeshInstance3D.new()
		node.multimesh = mm
		node.position = center
		node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if shadows else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		node.gi_mode = GeometryInstance3D.GI_MODE_STATIC if gi else GeometryInstance3D.GI_MODE_DISABLED
		if not omni:
			node.layers = 1 << (Quality.NO_OMNI_LAYER - 1)
		parent.add_child(node)
		out.append(node)
		var end := reach + chunk * 0.7 if reach > 0.0 else 0.0
		_lod.append({"node": node, "end": end, "band": 0 if far == null else 1, "thin": thin and reach > 0.0})
		if far != null:
			var mm2 := _multimesh(far, list, center)
			var node2 := node.duplicate() as MultiMeshInstance3D
			node2.multimesh = mm2
			node2.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			parent.add_child(node2)
			out.append(node2)
			_lod.append({"node": node2, "end": end, "band": 2, "thin": thin and reach > 0.0})
	return out

static func _multimesh(mesh: Mesh, list: Array, center: Vector3) -> MultiMesh:
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.use_colors = true
	mm.mesh = mesh
	mm.instance_count = list.size()
	for i in list.size():
		var t: Transform3D = list[i][0]
		t.origin -= center
		mm.set_instance_transform(i, t)
		mm.set_instance_color(i, list[i][1])
	return mm

## Dosahy a hustota podle úrovně grafiky; kmeny a koruny se neředí.
func on_quality() -> void:
	var c := Quality.cfg()
	for e: Dictionary in _lod:
		var node: MultiMeshInstance3D = e.node
		var end: float = e.end * c.reach
		var near: float = c.near
		node.visibility_range_begin = near if e.band == 2 else 0.0
		node.visibility_range_end = near if e.band == 1 else end
		# instance jsou v náhodném pořadí, takže oříznutím se porost jen rovnoměrně prořídne
		if e.thin:
			node.multimesh.visible_instance_count = int(node.multimesh.instance_count * float(c.density))
	for e: Array in _crowns:
		(e[0] as MultiMeshInstance3D).multimesh.mesh = e[2] if c.low_crowns else e[1]
	if _leaves:
		_leaves.amount = int(FALLING_LEAVES * c.particles)
		_dust.amount = int(DUST * c.particles)

## Síť s automaticky dopočítanými úrovněmi detailu (přepíná je Godot podle velikosti na obrazovce).
static func _lodded(mesh: ArrayMesh) -> ArrayMesh:
	var im := ImporterMesh.new()
	for i in mesh.get_surface_count():
		im.add_surface(Mesh.PRIMITIVE_TRIANGLES, mesh.surface_get_arrays(i), [], {}, mesh.surface_get_material(i))
	im.generate_lods(25.0, 60.0, [])
	return im.get_mesh()

static func _xf(p: Vector2, y: float, yaw: float, sc: Vector3, tilt := Vector2.ZERO) -> Transform3D:
	var b := Basis(Vector3.UP, yaw)
	if tilt != Vector2.ZERO:
		b = Basis.from_euler(Vector3(tilt.x, 0, tilt.y)) * b
	return Transform3D(b.scaled_local(sc), Vector3(p.x, y, p.y))

# --- stromy ---------------------------------------------------------------------------------

func _bark(name: String, tint: Color, moss: float) -> ShaderMaterial:
	var m := LesGlobals.shader("les_bark")
	var ext := ".png" if name == "les_briza" else ".webp"
	m.set_shader_parameter("bark", LesGlobals.tex(name + ext))
	m.set_shader_parameter("bark_n", LesGlobals.tex(name + "-n" + ext))
	m.set_shader_parameter("moss", LesGlobals.tex("moss.webp"))
	m.set_shader_parameter("noise", LesGlobals.noise())
	m.set_shader_parameter("tint", tint)
	m.set_shader_parameter("moss_amount", moss)
	return m

func _leafmat(tex: String, back: float, keep: float, cutoff := 0.42) -> ShaderMaterial:
	var m := LesGlobals.shader("les_foliage")
	m.set_shader_parameter("tex", LesGlobals.tex(tex))
	m.set_shader_parameter("backlight", back)
	m.set_shader_parameter("shadow_keep", keep)
	m.set_shader_parameter("cutoff", cutoff)
	return m

## Varianty druhu: [{trunk:Mesh, crown:Mesh, h:float}]. low = řidší koruny pro pozadí.
func _variants(low := false) -> Dictionary:
	var spruce_bark := _bark("les_bark_brown_02", Color(1.14, 1.12, 1.08), 1.15)
	var pine_bark := _bark("les_pine_bark", Color(1.22, 1.15, 1.06), 0.75)
	var birch_bark := _bark("les_briza", Color(0.74, 0.72, 0.68), 1.0)
	birch_bark.set_shader_parameter("base_dark", 0.72)
	var birch_limb := _bark("les_briza", Color(0.6, 0.55, 0.48), 0.0)
	birch_limb.set_shader_parameter("limb", 1.0)
	var beech_bark := _bark("les_bark_platanus", Color(1.15, 1.1, 1.0), 1.15)
	var needles := _leafmat("les_vetev.webp", 0.75, 0.46, 0.36)
	var pine := _leafmat("les_vetev.webp", 0.65, 0.5, 0.36)
	var gold := _leafmat("les_listi.png", 0.8, 0.4)
	var limb := _bark("les_bark_brown_02", Color(0.8, 0.72, 0.62), 0.0)
	limb.set_shader_parameter("limb", 1.0)
	var birch_cols: Array[Color] = [Color(1.0, 0.76, 0.12), Color(0.95, 0.66, 0.08), Color(0.85, 0.74, 0.18), Color(1.0, 0.84, 0.22)]
	var beech_cols: Array[Color] = [Color(0.88, 0.42, 0.06), Color(0.74, 0.25, 0.04), Color(0.96, 0.58, 0.09), Color(0.64, 0.38, 0.08)]
	var step := 0.8 if low else 0.46
	var per := 4 if low else 5
	var out := {}
	out["smrk"] = []
	out["smrk_b"] = []
	out["borovice"] = []
	out["briza"] = []
	out["buk"] = []
	out["mlady"] = []
	# stavební stromy: koruna začíná nad nejvyšší plošinou
	out["stavebni"] = []
	for i in 2:
		out["stavebni"].append({"trunk": LesMesh.trunk(21.0, spruce_bark, 40 + i), "crown": LesMesh.spruce_crown(21.0, 11.2, 3.3, needles, 50 + i, step, per), "h": 21.0})
	var hs := [16.5, 19.5, 22.0]
	for i in 3:
		var h: float = hs[i]
		out["smrk"].append({"trunk": LesMesh.trunk(h, spruce_bark, 1 + i), "crown": LesMesh.spruce_crown(h, [4.2, 6.5, 8.5][i], 3.5, needles, 11 + i, step, per), "h": h})
		var h2: float = h - 2.0
		out["smrk_b"].append({"trunk": LesMesh.trunk(h2, spruce_bark, 4 + i, 4), "crown": LesMesh.spruce_crown(h2, [3.2, 5.0, 7.0][i], 2.9, needles, 21 + i, step * 1.05, per), "h": h2})
	for i in 2:
		var h := 18.0 + i * 3.0
		out["borovice"].append({"trunk": LesMesh.trunk(h, pine_bark, 60 + i, 4), "crown": LesMesh.pine_crown(h, h * 0.55, pine, limb, 61 + i), "h": h})
		var hb := 14.5 + i * 2.5
		out["briza"].append({"trunk": LesMesh.trunk(hb, birch_bark, 70 + i, 3), "crown": LesMesh.broad_crown(hb, 5.5 + i, 2.3, 210 if low else 480, 0.85 if low else 0.6, birch_cols, gold, birch_limb, 71 + i), "h": hb})
		var hk := 14.0 + i * 2.0
		out["buk"].append({"trunk": LesMesh.trunk(hk, beech_bark, 80 + i, 6), "crown": LesMesh.broad_crown(hk, 4.6 + i, 3.2, 260 if low else 620, 1.0 if low else 0.72, beech_cols, gold, limb, 81 + i), "h": hk})
	# mladé stromky: smrček a zlatý buček
	out["mlady"].append({"trunk": LesMesh.trunk(4.2, spruce_bark, 90, 3), "crown": LesMesh.spruce_crown(4.4, 0.7, 1.15, needles, 91, 0.3, 5), "h": 4.2})
	out["mlady"].append({"trunk": LesMesh.trunk(3.8, beech_bark, 92, 3), "crown": LesMesh.broad_crown(4.3, 1.5, 0.8, 170, 0.34, beech_cols, gold, limb, 93), "h": 3.8})
	return out

func _add_tree(groups: Dictionary, variant: Dictionary, p: Vector2, r: float, scale_w: float, yaw: float, tint: Color) -> void:
	for part in ["trunk", "crown"]:
		var mesh: Mesh = variant[part]
		if not groups.has(mesh):
			groups[mesh] = []
		var sc := Vector3(r, 1, r) if part == "trunk" else Vector3(scale_w, 1, scale_w)
		groups[mesh].append([_xf(p, 0.0, yaw, sc), Color.WHITE if part == "trunk" else tint])

func _build_trees() -> void:
	var vars := _variants()
	# stíny korun vrhá řidší náhrada: ve stínu rozdíl vidět není a stojí polovinu
	var light_vars := _variants(true)
	var shadow_of := {}
	for kind: String in vars:
		for i in vars[kind].size():
			shadow_of[vars[kind][i].crown] = light_vars[kind][i].crown
	var groups := {}
	var trunks := {}
	var root := Node3D.new()
	root.name = "Stromy"
	add_child(root)
	tree_count = 0
	for t in WorldMap.trees():
		var list: Array = vars["stavebni" if t.build else t.kind]
		# jeden tvar druhu na blok: rozmanitost dělá natočení a velikost, kreslení je o řád méně
		var h := hash(Vector2i((t.pos as Vector2 / TREE_CHUNK).floor()))
		var v: Dictionary = list[h % list.size()]
		var tint := Color(1, 1, 1).lerp(Color(1.12, 1.02, 0.85), _rng.randf()) * _rng.randf_range(0.85, 1.1)
		tint.a = 1.0
		_add_tree(groups, v, t.pos, t.r, clampf(t.scale, 0.8, 1.1), t.yaw, tint)
		trunks[v.trunk] = true
		tree_count += 1
	for mesh: Mesh in groups:
		var holder := Node3D.new()
		holder.name = "Kmeny" if trunks.has(mesh) else "Koruny"
		root.add_child(holder, true)
		if trunks.has(mesh):
			holder.add_to_group("les_kmeny")
		if trunks.has(mesh):
			_chunks(holder, _lodded(mesh), groups[mesh], TREE_CHUNK, true, 0.0, true, null, true)
		else:
			for n in _chunks(holder, mesh, groups[mesh], TREE_CHUNK, false):
				_crowns.append([n, mesh, shadow_of[mesh]])
			for n in _chunks(holder, shadow_of[mesh], groups[mesh], TREE_CHUNK, true):
				n.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_SHADOWS_ONLY

## Počet nainstancovaných kmenů (má sedět s WorldMap.trees()).
func trunk_instances() -> int:
	var n := 0
	for holder in get_node("Stromy").get_children():
		if holder.is_in_group("les_kmeny"):
			for m: MultiMeshInstance3D in holder.get_children():
				n += m.multimesh.instance_count
	return n

## Věnec lesa za okrajem mapy, ať nikde není vidět konec světa.
func _build_backdrop() -> void:
	var vars := _variants(true)
	var groups := {}
	var inner := Rect2(-52, -34, 118, 98)
	var placed: Array[Vector2] = []
	var tries := 0
	while placed.size() < BACKDROP_TREES and tries < BACKDROP_TREES * 8:
		tries += 1
		var p := Vector2(_rng.randf_range(-74, 88), _rng.randf_range(-56, 86))
		if inner.has_point(p) or _creek_distance(p) < 2.5:
			continue
		var ok := true
		for q in placed:
			if p.distance_squared_to(q) < 8.0:
				ok = false
				break
		if not ok:
			continue
		placed.append(p)
		var kind: String = ["smrk", "smrk", "smrk_b", "smrk_b", "borovice", "buk", "briza"][_rng.randi() % 7]
		var list: Array = vars[kind]
		_add_tree(groups, list[_rng.randi() % mini(2, list.size())], p, _rng.randf_range(0.22, 0.4), _rng.randf_range(0.9, 1.25), _rng.randf() * TAU, Color.WHITE * _rng.randf_range(0.8, 1.1))
	var root := Node3D.new()
	root.name = "Pozadi"
	add_child(root)
	for mesh: Mesh in groups:
		_chunks(root, mesh, groups[mesh], 36.0, false)

# --- podrost --------------------------------------------------------------------------------

func _mask_at(p: Vector2) -> Color:
	var q := Vector2i((p - LesGround.AREA.position) / LesGround.MASK_RES)
	if q.x < 0 or q.y < 0 or q.x >= _mask.get_width() or q.y >= _mask.get_height():
		return Color(0, 0, 0, 0)
	return _mask.get_pixelv(q)

func _creek_distance(p: Vector2) -> float:
	var key := Vector2i(p.floor())
	if not _creek_cache.has(key):
		_creek_cache[key] = _creek_exact(Vector2(key) + Vector2(0.5, 0.5))
	var d: float = _creek_cache[key]
	return d if d > 6.0 else _creek_exact(p)

func _creek_exact(p: Vector2) -> float:
	var best := 1e9
	for i in WorldMap.CREEK.size() - 1:
		best = minf(best, Geometry2D.get_closest_point_to_segment(p, WorldMap.CREEK[i], WorldMap.CREEK[i + 1]).distance_squared_to(p))
	return sqrt(best)

func _trunk_distance(p: Vector2) -> float:
	var best := 9.0
	for t: Vector3 in _trunk_grid.get(Vector2i(floori(p.x / 2.0), floori(p.y / 2.0)), []):
		best = minf(best, Vector2(p.x - t.x, p.y - t.y).length() - t.z)
	return best

## Mýtina a stavební háj mají řidší porost.
func _openness(p: Vector2) -> float:
	return 1.0 - smoothstep(5.0, 9.0, p.distance_to(LesGround.CLEARING))

## Náhodná místa pro porost; hustěji kolem hratelné oblasti. keep(p, maska) vrací pravděpodobnost 0..1.
## cluster > 0: rostliny rostou ve skupinách kolem středů.
func _spots(kind: String, count: int, keep: Callable, cluster := 0, spread := 1.2, extra := 0.0) -> PackedVector2Array:
	var out := PackedVector2Array()
	var tries := 0
	var center := Vector2.ZERO
	var left := 0
	var wide := Rect2(-52, -36, 120, 102)
	var near := Rect2(-34, -24, 80, 72)
	while out.size() < count and tries < count * 6:
		tries += 1
		var p: Vector2
		if left > 0:
			left -= 1
			p = center + Vector2(_rng.randfn(), _rng.randfn()) * spread * 0.6
		else:
			var area := near if _rng.randf() < 0.72 else wide
			p = Vector2(area.position.x + _rng.randf() * area.size.x, area.position.y + _rng.randf() * area.size.y)
			center = p
			left = _rng.randi_range(0, cluster)
		if _rng.randf() > keep.call(p, _mask_at(p)) or not free_spot(p, extra):
			continue
		out.append(p)
	plants[kind] = out
	return out

func _plant_mat(tex: Texture2D, back: float, sway: float, up := 0.6, tint := Color.WHITE) -> ShaderMaterial:
	var m := LesGlobals.shader("les_plant")
	if tex:
		m.set_shader_parameter("tex", tex)
	m.set_shader_parameter("backlight", back)
	m.set_shader_parameter("sway", sway)
	m.set_shader_parameter("up_normal", up)
	m.set_shader_parameter("tint", tint)
	return m

func _place(root_name: String, meshes: Array, spots: PackedVector2Array, sc: Vector2, reach: float, tint: Callable, shadows := false, y := 0.0, far: Array = [], mixed := 1) -> void:
	var lists: Array = []
	for m in meshes.size():
		lists.append([])
	for p in spots:
		var s := _rng.randf_range(sc.x, sc.y)
		var first := absi(hash(Vector2i(floori(p.x / PLANT_CHUNK), floori(p.y / PLANT_CHUNK))))
		lists[(first + _rng.randi() % mixed) % meshes.size()].append([_xf(p, y, _rng.randf() * TAU, Vector3(s, s, s)), tint.call(p)])
	var root := Node3D.new()
	root.name = root_name
	add_child(root)
	for m in meshes.size():
		_chunks(root, meshes[m], lists[m], PLANT_CHUNK, shadows, reach, false, null if far.is_empty() else far[m])

func _vary(a: Color, b: Color) -> Color:
	var c := a.lerp(b, _rng.randf()) * _rng.randf_range(0.8, 1.15)
	c.a = 1.0
	return c

func _build_grass() -> void:
	var mat := _plant_mat(null, 0.55, 0.16, 0.75)
	var short: Array = []
	var tall: Array = []
	var short_far: Array = []
	var tall_far: Array = []
	for i in 4:
		short.append(LesMesh.grass_clump(mat, 100 + i, 26, 0.2, 0.17))
		short_far.append(LesMesh.grass_clump(mat, 100 + i, 10, 0.2, 0.17, 2.1))
	for i in 3:
		tall.append(LesMesh.grass_clump(mat, 110 + i, 40, 0.42, 0.2))
		tall_far.append(LesMesh.grass_clump(mat, 110 + i, 14, 0.42, 0.2, 2.4))
	var keep := func(p: Vector2, m: Color) -> float:
		if m.r > 0.35 or m.b > 0.75 or _trunk_distance(p) < 0.25:
			return 0.0
		var patch := smoothstep(-0.25, 0.35, _noise.get_noise_2dv(p))
		var k := maxf(m.a * 0.95, patch * 0.65)
		return k * (1.0 - _openness(p) * 0.55) * (1.0 - m.g * 0.6)
	var color := func(p: Vector2) -> Color:
		var n := clampf(_noise.get_noise_2dv(p * 2.3) * 1.6 + 0.5, 0.0, 1.0)
		return _vary(Color(0.7, 1.08, 0.6), Color(1.15, 1.0, 0.6).lerp(Color(0.85, 1.05, 0.72), n))
	_place("Trava", short, _spots("trava", GRASS_CLUMPS, keep, 5, 0.6), Vector2(0.65, 1.25), GRASS_RANGE, color, false, 0.0, short_far)
	var keep_tall := func(p: Vector2, m: Color) -> float:
		if m.r > 0.15 or m.b > 0.9 or _openness(p) > 0.25:
			return 0.0
		var wet := smoothstep(3.0, 1.2, _creek_distance(p))
		return maxf(wet, maxf(m.a * 0.35, smoothstep(0.1, 0.5, _noise.get_noise_2dv(p * 1.7 + Vector2(40, 9))) * 0.5))
	_place("VysokaTrava", tall, _spots("vysoka_trava", TALL_GRASS, keep_tall, 6, 0.8), Vector2(0.7, 1.25), GRASS_RANGE, color, false, 0.0, tall_far)

func _build_litter() -> void:
	var mat := _plant_mat(LesGlobals.tex("les_list.png"), 0.25, 0.0, 0.85)
	mat.set_shader_parameter("rough", 0.75)
	var meshes: Array = []
	for i in 5:
		meshes.append(LesMesh.litter_patch(mat, 120 + i, 16, 0.5))
	var keep := func(p: Vector2, m: Color) -> float:
		if m.b > 0.85:
			return 0.0
		return clampf(0.45 + m.g * 0.5 - m.r * 0.35 - m.a * 0.15 + _noise.get_noise_2dv(p * 3.0) * 0.5, 0.05, 1.0)
	_place("Listi", meshes, _spots("listi", LITTER_PATCHES, keep, 3, 0.8, -0.3) , Vector2(0.75, 1.2), LITTER_RANGE, func(_p: Vector2) -> Color: return _vary(Color(0.85, 0.8, 0.75), Color(1.1, 1.05, 0.9)), false, 0.006)

func _model(path: String, node_name: String) -> Mesh:
	var scene: Node = (load(path) as PackedScene).instantiate()
	var node: MeshInstance3D = scene.find_child(node_name, true, false)
	var mesh: Mesh = node.mesh
	scene.free()
	return mesh

func _build_ferns() -> void:
	var path := "res://assets/props/ph_fern_02.glb"
	var source: StandardMaterial3D = _model(path, "fern_02_a").surface_get_material(0)
	var mat := _plant_mat(source.albedo_texture, 0.7, 0.14, 0.45)
	var meshes: Array = []
	for n in ["fern_02_a", "fern_02_d", "fern_02_a", "fern_02_d", "fern_02_b", "fern_02_c"]:
		var mesh: Mesh = _model(path, n).duplicate()
		mesh.surface_set_material(0, mat)
		meshes.append(_lodded(mesh))
	var keep := func(p: Vector2, m: Color) -> float:
		if m.r > 0.1 or _openness(p) > 0.45 or _trunk_distance(p) < 0.35 or _creek_distance(p) < 1.15:
			return 0.0
		var damp := smoothstep(4.0, 1.5, _creek_distance(p))
		var k := maxf(damp * 0.8, smoothstep(-0.25, 0.3, _noise.get_noise_2dv(p * 1.3 + Vector2(-17, 51))))
		return k * (1.0 - m.a * 0.6) * (1.0 - _openness(p))
	# zelené, žloutnoucí a rezavé kapradí ve skupinách
	var color := func(p: Vector2) -> Color:
		var n := _noise.get_noise_2dv(p * 2.0 + Vector2(77, 3))
		if n > 0.22:
			return _vary(Color(2.2, 1.35, 0.5), Color(1.9, 1.1, 0.45))
		if n > 0.02:
			return _vary(Color(1.9, 1.7, 0.55), Color(1.5, 1.6, 0.6))
		return _vary(Color(0.85, 1.4, 0.75), Color(1.2, 1.65, 0.75))
	_place("Kapradi", meshes, _spots("kapradi", FERNS, keep, 5, 1.1, 0.25), Vector2(1.0, 1.9), FERN_RANGE, color, false, 0.0, [], 2)

func _build_small() -> void:
	var leaf := _plant_mat(LesGlobals.tex("les_boruvci.png"), 0.6, 0.06, 0.55)
	var shrubs: Array = []
	for i in 3:
		shrubs.append(LesMesh.shrub(leaf, 130 + i))
	var keep := func(p: Vector2, m: Color) -> float:
		if m.r > 0.1 or m.b > 0.5 or _openness(p) > 0.4 or _trunk_distance(p) < 0.15:
			return 0.0
		return smoothstep(0.05, 0.45, _noise.get_noise_2dv(p * 1.1 + Vector2(90, -40)))
	_place("Boruvci", shrubs, _spots("boruvci", BLUEBERRIES, keep, 7, 0.9), Vector2(0.65, 1.3), FERN_RANGE, func(_p: Vector2) -> Color: return _vary(Color(0.55, 0.72, 0.5), Color(0.9, 0.72, 0.4)))
	var cap := StandardMaterial3D.new()
	cap.vertex_color_use_as_albedo = true
	cap.roughness = 0.45
	cap.cull_mode = BaseMaterial3D.CULL_DISABLED
	var shrooms: Array = [LesMesh.mushrooms(cap, true, 1), LesMesh.mushrooms(cap, true, 2), LesMesh.mushrooms(cap, false, 3)]
	var near_tree := func(p: Vector2, m: Color) -> float:
		var d := _trunk_distance(p)
		return 0.0 if d < 0.25 or m.r > 0.1 or m.b > 0.4 else (1.0 if d < 1.4 else 0.08)
	_place("Houby", shrooms, _spots("houby", MUSHROOMS, near_tree, 3, 0.35), Vector2(0.55, 1.15), SMALL_RANGE, func(_p: Vector2) -> Color: return Color.WHITE)

## Malé smrčky a zlaté keře: plní spodní patro lesa (nejsou překážkou, drží se stranou od cest).
func _build_saplings() -> void:
	var needles := _leafmat("les_vetev.webp", 0.9, 0.8, 0.36)
	var gold := _leafmat("les_listi.png", 0.8, 0.7)
	var bark := _bark("les_bark_brown_02", Color(0.9, 0.8, 0.7), 0.0)
	var spruces: Array = []
	for i in 3:
		spruces.append(LesMesh.young_spruce(1.5 + i * 0.35, 0.5 + i * 0.09, needles, 150 + i))
	var cols: Array[Color] = [Color(0.92, 0.52, 0.07), Color(0.8, 0.3, 0.04), Color(0.96, 0.74, 0.12), Color(0.5, 0.55, 0.1)]
	var bushes: Array = []
	for i in 3:
		bushes.append(LesMesh.broad_crown(1.5, 0.5, 0.5, 160, 0.27, cols, gold, bark, 160 + i, 0.18))
	var keep := func(p: Vector2, m: Color) -> float:
		if m.r > 0.05 or m.b > 0.4 or _openness(p) > 0.05 or _trunk_distance(p) < 0.5 or LesGround.path_distance(p, _paths) < 1.6:
			return 0.0
		var k := smoothstep(-0.1, 0.35, _noise.get_noise_2dv(p * 0.9 + Vector2(-60, -8)))
		return k * (0.25 if WorldMap.BOUNDS.has_point(p) else 1.0)
	# každý smrček trochu jiný: žlutozelené, sytě zelené i namodralé
	var green := func(p: Vector2) -> Color:
		var pick := _noise.get_noise_2dv(p * 5.0 + Vector2(13, 71))
		if pick > 0.18:
			return _vary(Color(2.1, 2.05, 0.95), Color(1.8, 2.0, 1.1))
		if pick < -0.18:
			return _vary(Color(1.05, 1.55, 1.45), Color(1.3, 1.75, 1.6))
		return _vary(Color(1.25, 1.75, 1.05), Color(1.75, 2.0, 1.2))
	_place("Smrcky", spruces, _spots("smrcky", SAPLINGS, keep, 3, 1.2, 0.5), Vector2(0.7, 1.35), FERN_RANGE, green, true, 0.0, [], 2)
	_place("Kere", bushes, _spots("kere", BUSHES, keep, 2, 1.1, 0.5), Vector2(0.65, 1.2), FERN_RANGE, func(_p: Vector2) -> Color: return Color.WHITE, true)

func _prop(path: String, node_name: String) -> Mesh:
	return _model("res://assets/props/" + path, node_name)

## Kameny, pařezy, padlé kmeny a větvičky. Velké kusy jen tam, kde se nechodí.
func _build_debris() -> void:
	var white := func(_p: Vector2) -> Color: return _vary(Color(0.9, 0.9, 0.85), Color(1.1, 1.08, 1.0))
	var twigs: Array = []
	for n in ["dry_branches_medium_01_a", "dry_branches_medium_01_b", "dry_branches_medium_01_c"]:
		twigs.append(_prop("ph_dry_branches_medium_01.glb", n))
	var anywhere := func(p: Vector2, m: Color) -> float:
		return 0.0 if m.b > 0.6 else 0.9 - m.r * 0.6 - _openness(p) * 0.5
	_place("Vetvicky", twigs, _spots("vetvicky", TWIGS, anywhere, 2, 1.0), Vector2(0.45, 0.85), SMALL_RANGE, white, false, 0.015)
	var stones: Array = []
	for i in [8, 9, 10, 12]:
		stones.append(_prop("les_props.glb", "rock_moss_set_02_rock%02d" % i))
	var stone_keep := func(p: Vector2, m: Color) -> float:
		return 0.0 if m.r > 0.2 or _openness(p) > 0.3 or _trunk_distance(p) < 0.4 else 0.6
	_place("Kaminky", stones, _spots("kaminky", STONES, stone_keep, 4, 0.7), Vector2(0.07, 0.24), FERN_RANGE, white)
	# velké: balvany, pařezy a padlé kmeny mimo hratelnou oblast, mýtinu a cesty
	var far := func(p: Vector2, m: Color) -> float:
		var outside := not WorldMap.BOUNDS.grow(1.5).has_point(p)
		if m.r > 0.05 or m.b > 0.3 or _trunk_distance(p) < 1.0 or LesGround.path_distance(p, _paths) < 2.5:
			return 0.0
		return 1.0 if outside else 0.0
	_place("Balvany", stones, _spots("balvany", 110, far, 3, 1.4, 1.2), Vector2(0.45, 1.3), 0.0, white, true)
	_place("Parezy", [_prop("les_props.glb", "tree_stump_02")], _spots("parezy", STUMPS, far, 0, 1.0, 0.9), Vector2(0.65, 1.15), 0.0, white, true)
	_place("Klady", [_prop("les_props.glb", "dead_tree_trunk_02")], _spots("padle_kmeny", LOGS, far, 0, 1.0, 2.0), Vector2(0.8, 1.25), 0.0, white, true, 0.05)

## Kameny na březích i na dně a porost, který břeh rozbíjí.
func _build_creek_banks() -> void:
	var meshes: Array = []
	for i in [7, 8, 9, 10, 11, 12]:
		meshes.append(_prop("les_props.glb", "rock_moss_set_02_rock%02d" % i))
	var lists: Array = [[], [], [], [], [], []]
	var spots := PackedVector2Array()
	var tufts := PackedVector2Array()
	var ferns := PackedVector2Array()
	var along := 0.0
	for i in range(0, _creek.size() - 1):
		var dir := (_creek[i + 1] - _creek[i]).normalized()
		var side := Vector2(-dir.y, dir.x)
		along += _creek[i].distance_to(_creek[i + 1])
		var half := LesGround.half_width(along)
		for k in 16:
			var s := -1.0 if k % 2 else 1.0
			var bed := k >= 6
			var d := _rng.randf_range(-0.75, 0.75) * half if bed else half + _rng.randf_range(-0.2, 0.5)
			var p := _creek[i] + side * (d if bed else s * d) + dir * _rng.randf_range(-0.3, 0.3)
			if not free_spot(p) or (not bed and _rng.randf() > 0.75):
				continue
			var sc := _rng.randf_range(0.09, 0.22) if bed else _rng.randf_range(0.07, 0.22)
			if not bed and _rng.randf() < 0.06:
				sc = _rng.randf_range(0.3, 0.45)
			var g := _rng.randf_range(0.7, 1.2)
			var tint := Color(g * 1.7, g * 1.45, g * 1.05) if bed else Color(g, g, g * 0.95)
			lists[_rng.randi() % 6].append([_xf(p, -0.2 if bed else -0.07, _rng.randf() * TAU, Vector3(sc, sc * (0.75 if bed else 1.0), sc)), tint])
			spots.append(p)
		for s: float in [-1.0, 1.0]:
			if _noise.get_noise_2dv(_creek[i] * 3.0 + Vector2(s * 20.0, 0)) < -0.05:
				continue
			for k in 2:
				var p := _creek[i] + side * s * (half + _rng.randf_range(0.05, 0.7)) + dir * _rng.randf_range(-0.3, 0.3)
				if free_spot(p):
					(ferns if k == 1 and _rng.randf() < 0.35 else tufts).append(p)
	plants["breh"] = spots
	plants["breh_trava"] = tufts
	plants["breh_kapradi"] = ferns
	var root := Node3D.new()
	root.name = "Brehy"
	add_child(root)
	for m in 6:
		_chunks(root, meshes[m], lists[m], TREE_CHUNK, true, FERN_RANGE, false, null, false, false)
	var grass_mat := _plant_mat(null, 0.55, 0.16, 0.75)
	var clumps: Array = [LesMesh.grass_clump(grass_mat, 170, 34, 0.32, 0.15), LesMesh.grass_clump(grass_mat, 171, 34, 0.45, 0.15)]
	_place("BrehyTrava", clumps, tufts, Vector2(0.6, 1.15), GRASS_RANGE, func(_p: Vector2) -> Color: return _vary(Color(0.65, 1.05, 0.55), Color(1.05, 1.0, 0.6)))
	var path := "res://assets/props/ph_fern_02.glb"
	var source: StandardMaterial3D = _model(path, "fern_02_a").surface_get_material(0)
	var fern: Mesh = _model(path, "fern_02_a").duplicate()
	fern.surface_set_material(0, _plant_mat(source.albedo_texture, 0.7, 0.14, 0.45))
	_place("BrehyKapradi", [fern], ferns, Vector2(0.8, 1.35), FERN_RANGE, func(_p: Vector2) -> Color: return _vary(Color(0.9, 1.35, 0.7), Color(1.6, 1.5, 0.6)))

# --- částice --------------------------------------------------------------------------------

func _particles(amount: int, life: float, box: Vector3, quad: Vector2, mat: Material) -> GPUParticles3D:
	var p := GPUParticles3D.new()
	p.amount = amount
	p.lifetime = life
	p.preprocess = life
	p.local_coords = false
	p.visibility_aabb = AABB(Vector3(-30, -14, -30), Vector3(60, 28, 60))
	var pm := ParticleProcessMaterial.new()
	pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	pm.emission_box_extents = box
	pm.turbulence_enabled = true
	pm.turbulence_noise_strength = 0.6
	pm.turbulence_noise_scale = 4.0
	pm.turbulence_influence_min = 0.03
	pm.turbulence_influence_max = 0.09
	p.process_material = pm
	var mesh := QuadMesh.new()
	mesh.size = quad
	mesh.material = mat
	p.draw_pass_1 = mesh
	p.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(p)
	return p

func _build_particles() -> void:
	var leaf := StandardMaterial3D.new()
	leaf.albedo_texture = LesGlobals.tex("les_list.png")
	leaf.vertex_color_use_as_albedo = true
	leaf.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
	leaf.alpha_scissor_threshold = 0.4
	leaf.cull_mode = BaseMaterial3D.CULL_DISABLED
	leaf.backlight_enabled = true
	leaf.backlight = Color(0.6, 0.4, 0.1)
	_leaves = _particles(FALLING_LEAVES, 12.0, Vector3(17, 2, 17), Vector2(0.085, 0.085), leaf)
	var lp: ParticleProcessMaterial = _leaves.process_material
	lp.gravity = Vector3(0.12, -0.55, 0.05)
	lp.damping_min = 0.6
	lp.damping_max = 0.9
	lp.particle_flag_rotate_y = true
	lp.angle_min = -180.0
	lp.angle_max = 180.0
	lp.angular_velocity_min = -160.0
	lp.angular_velocity_max = 160.0
	lp.scale_min = 0.7
	lp.scale_max = 1.3
	var g := Gradient.new()
	g.offsets = PackedFloat32Array([0.0, 0.5, 1.0])
	g.colors = PackedColorArray([Color(0.9, 0.55, 0.1), Color(0.95, 0.7, 0.18), Color(0.7, 0.28, 0.06)])
	var ramp := GradientTexture1D.new()
	ramp.gradient = g
	lp.color_initial_ramp = ramp
	# částice se mají otáčet i v prostoru, ne jen jako billboard
	lp.particle_flag_disable_z = false
	var mote := StandardMaterial3D.new()
	mote.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	mote.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mote.vertex_color_use_as_albedo = true
	mote.albedo_color = Color(1.0, 0.86, 0.55, 0.3)
	var dot := GradientTexture2D.new()
	dot.fill = GradientTexture2D.FILL_RADIAL
	dot.fill_from = Vector2(0.5, 0.5)
	dot.fill_to = Vector2(0.5, 0.0)
	var dg := Gradient.new()
	dg.set_color(0, Color.WHITE)
	dg.set_color(1, Color(1, 1, 1, 0))
	dot.gradient = dg
	mote.albedo_texture = dot
	_dust = _particles(DUST, 9.0, Vector3(13, 3, 13), Vector2(0.035, 0.035), mote)
	var dp: ParticleProcessMaterial = _dust.process_material
	dp.gravity = Vector3(0, -0.015, 0)
	var fade := Gradient.new()
	fade.offsets = PackedFloat32Array([0.0, 0.2, 0.8, 1.0])
	fade.colors = PackedColorArray([Color(1, 1, 1, 0), Color.WHITE, Color.WHITE, Color(1, 1, 1, 0)])
	var fr := GradientTexture1D.new()
	fr.gradient = fade
	dp.color_ramp = fr
