extends GutTest
## Les a místa: počty stromů, tvar kmene, volná místa bez porostu, viditelnost nálezů, nálady oblohy.

const Forest := preload("res://scripts/world/forest_view.gd")
const Sites := preload("res://scripts/world/sites_view.gd")
const SkyView := preload("res://scripts/world/sky_view.gd")

var forest: Node3D

func before_all() -> void:
	Hra.s = null
	forest = Forest.new()
	add_child(forest)

func after_all() -> void:
	forest.free()
	Hra.s = null

func test_kmeny_odpovidaji_mape() -> void:
	assert_eq(forest.tree_count, WorldMap.trees().size())
	assert_eq(forest.trunk_instances(), WorldMap.trees().size())

func test_kmen_ma_ve_vysce_1_az_9_m_polomer_1() -> void:
	var mesh := LesMesh.trunk(19.5, StandardMaterial3D.new(), 3)
	var checked := 0
	for v: Vector3 in mesh.surface_get_arrays(0)[Mesh.ARRAY_VERTEX]:
		if v.y >= 1.0 and v.y <= 9.0:
			assert_almost_eq(Vector2(v.x, v.z).length(), 1.0, 0.001)
			checked += 1
	assert_gt(checked, 50)

func test_porost_neroste_na_mistech() -> void:
	assert_gt(forest.plants.size(), 10)
	for kind: String in forest.plants:
		var bad := 0
		for p: Vector2 in forest.plants[kind]:
			# opadané listí smí blíž, ale ne do hromad a míst víc než o půl metru
			var margin := 0.45 if kind == "listi" else 0.8
			for q: Vector2 in WorldMap.LOG_PILES:
				if p.distance_to(q) < margin:
					bad += 1
			for q: Vector2 in WorldMap.SITES.values():
				if p.distance_to(q) < margin:
					bad += 1
		assert_eq(bad, 0, "porost v zakázaném místě: " + kind)

func test_teren_je_pro_hru_rovny() -> void:
	var arrays := LesGround.mesh(StandardMaterial3D.new()).surface_get_arrays(0)
	var worst := 0.0
	for v: Vector3 in arrays[Mesh.ARRAY_VERTEX]:
		var p := Vector2(v.x, v.z)
		var near_creek := false
		for i in WorldMap.CREEK.size() - 1:
			if Geometry2D.get_closest_point_to_segment(p, WorldMap.CREEK[i], WorldMap.CREEK[i + 1]).distance_to(p) < 3.0:
				near_creek = true
		if not near_creek:
			worst = maxf(worst, absf(v.y))
	assert_lt(worst, 0.04)

func test_co_je_videt() -> void:
	var s := GameState.fresh()
	assert_true(Sites.shown(s, "kameny"))
	assert_false(Sites.shown(s, "kolo"))
	s.taken["kameny"] = s.day
	s.flags["plachta"] = true
	s.flags["kolo"] = true
	assert_false(Sites.shown(s, "kameny"))
	assert_false(Sites.shown(s, "plachta"))
	assert_true(Sites.shown(s, "kolo"))
	assert_true(Sites.shown(s, "kulna"))
	s.taken["boruvky"] = s.day
	assert_false(Sites.shown(s, "boruvky"))
	s.day += 2
	assert_true(Sites.shown(s, "boruvky"))
	assert_true(Sites.shown(null, "kameny"))

func test_hromady_ukazuji_zbytek_klad() -> void:
	Hra.s = GameState.fresh()
	Hra.s.piles[0] = 2
	var sites: Node3D = Sites.new()
	add_child_autofree(sites)
	var visible_logs := 0
	for k in sites._logs[0]:
		if k.visible:
			visible_logs += 1
	assert_eq(visible_logs, 2)

func test_nalady_oblohy() -> void:
	var s := GameState.fresh()
	s.clock = s.day_length() * 0.4
	var day: Dictionary = SkyView.mood(s)
	assert_gt(day.sun_e, 2.0)
	assert_eq(day.moon_e, 0.0)
	s.phase = "night"
	var night: Dictionary = SkyView.mood(s)
	assert_eq(night.sun_e, 0.0)
	assert_gt(night.moon_e, 0.5)
	assert_gt(SkyView.mood(null).sun_e, 0.0)
