extends GutTest

const FOOT := Vector3(-0.73, 0, 0.28)

func _run(s: GameState, seconds: float, dt := 1.0 / 60.0) -> void:
	for i in roundi(seconds / dt):
		s.time += dt
		Threats.tick(s, dt)

func _rat(s: GameState, offset: Vector3) -> Dictionary:
	var t := Threats._new(s, "rat", s.player.pos + offset, Threats.RAT_HP, "run")
	s.threats.append(t)
	s.flags["rat_t"] = 1000.0
	return t

func test_krysy_prichazeji_po_sestupu() -> void:
	var s := GameState.fresh()
	_run(s, 8.9)
	assert_eq(s.threats.size(), 0)
	_run(s, 0.2)
	assert_eq(s.threats.size(), 1)
	var d: float = (s.threats[0].pos as Vector3).distance_to(s.player.pos)
	assert_between(d, 9.5, 13.1)
	s.player.health = 10000.0
	_run(s, 40.0)
	assert_eq(s.threats.size(), 2, "nejvýš dvě")

func test_prvni_den_a_nahore_krysy_nejsou() -> void:
	var s := GameState.fresh()
	s.day = 1
	_run(s, 20.0)
	assert_eq(s.threats.size(), 0)
	s.day = 2
	s.player.deck = "p1"
	s.player.pos = Vector3(-1.5, 3.2, -1.5)
	_run(s, 20.0)
	assert_eq(s.threats.size(), 0)

func test_kousnuti_za_10() -> void:
	var s := GameState.fresh()
	_rat(s, Vector3(0.6, 0, 0))
	_run(s, 0.3)
	assert_eq(s.player.health, 100.0)
	_run(s, 0.1)
	assert_eq(s.player.health, 90.0)
	_run(s, 1.1)
	assert_eq(s.player.health, 90.0)
	_run(s, 0.2)
	assert_eq(s.player.health, 80.0)

func test_dve_rany_krysu_zabiji() -> void:
	var s := GameState.fresh()
	var t := _rat(s, Vector3(1.0, 0, 0))
	assert_eq(Threats.actions(s)[0].label, "Ohnat se klackem")
	assert_eq(Threats.swing(s), 1)
	assert_eq(s.player.pose, "swing")
	assert_eq(t.hp, 1)
	assert_eq(t.state, "stun")
	_run(s, 0.4)
	assert_eq(s.player.pose, "")
	assert_gt((t.pos as Vector3).distance_to(s.player.pos), 1.3, "odhození")
	_run(s, 0.2)
	t.pos = s.player.pos + Vector3(1.0, 0, 0)
	assert_eq(Threats.swing(s), 1)
	assert_eq(t.hp, 0)
	assert_eq(Threats.actions(s).size(), 0)
	_run(s, 2.0)
	assert_eq(s.threats.size(), 0)

func test_nahoru_nevyleze_cenicha_a_utece() -> void:
	var s := GameState.fresh()
	s.player.pos = FOOT
	var t := _rat(s, Vector3(0, 0, 3))
	_run(s, 0.1)
	s.player.deck = "p1"
	s.player.pos = Vector3(-0.73, 3.2, -0.6)
	_run(s, 2.0)
	assert_eq(t.state, "sniff")
	assert_eq(t.pos.y, 0.0)
	_run(s, 3.0)
	assert_eq(t.state, "flee")
	_run(s, 6.0)
	assert_eq(s.threats.size(), 0)
	assert_eq(s.player.health, 100.0)

func test_spanek_a_noc() -> void:
	var s := GameState.fresh()
	s.phase = "sleep"
	_run(s, 20.0)
	assert_eq(s.threats.size(), 0)
	s.phase = "night"
	_run(s, 0.1)
	assert_eq(s.threats.size(), 4)
	assert_true(s.threats.all(func(t: Dictionary) -> bool: return t.kind == "infected"))
	s.phase = "day"
	_run(s, 0.1)
	assert_eq(s.threats.size(), 0)

func test_noc_na_zemi_je_nebezpecna_na_plosine_bezpecna() -> void:
	var s := GameState.fresh()
	s.phase = "night"
	s.player.pos = Vector3(1.0, 0, 4.0)
	watch_signals(Hra)
	_run(s, 30.0)
	assert_signal_emitted(Hra, "died", "noc na zemi zabije")
	assert_eq(s.player.deck, "p1", "probere se na dílně")
	var t := GameState.fresh()
	t.phase = "night"
	t.player.deck = "p1"
	t.player.pos = Vector3(-1.5, 3.2, -1.5)
	_run(t, 60.0)
	assert_eq(t.player.health, 100.0)
	var near := t.threats.filter(func(z: Dictionary) -> bool: return (z.pos as Vector3).distance_to(FOOT) < 2.0)
	assert_gt(near.size(), 1, "postávají pod žebříkem")
	assert_true(t.threats.all(func(z: Dictionary) -> bool: return z.pos.y == 0.0))

func test_nezavisi_na_dt() -> void:
	var results: Array = []
	for dt: float in [1.0 / 30.0, 1.0 / 120.0]:
		var s := GameState.fresh()
		s.player.health = 1000.0
		_run(s, 30.0, dt)
		results.append([s.player.health, s.threats.size(), s.threats[0].pos])
	assert_eq(results[0][0], results[1][0])
	assert_eq(results[0][1], results[1][1])
	assert_lt((results[0][2] as Vector3).distance_to(results[1][2]), 0.01)

## Útěk z 8 m k žebříku chůzí (i s 1,9 s lezení) má přežít aspoň 9 z 10.
func test_utek_k_zebriku() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 7
	var survived := 0
	var total := 60
	var dt := 1.0 / 30.0
	for n in total:
		var s := GameState.fresh()
		s.phase = "night" if n % 2 == 0 else "day"
		var from := Vector3.INF
		while from == Vector3.INF:
			var p := Vector2(FOOT.x, FOOT.z) + Vector2.from_angle(rng.randf() * TAU) * 8.0
			if Nav.can_stand(s, "", p) and not Nav.find_path(s, "", Vector3(p.x, 0, p.y), "", FOOT).is_empty():
				from = Vector3(p.x, 0, p.y)
		s.player.pos = from
		s.flags["threat_n"] = n * 100
		s.flags["rat_t"] = 0.0
		for i in (4 if s.phase == "night" else 2):
			var q := Threats._ring_point(s, rng, from, Vector2(2.0, 12.0))
			s.threats.append(Threats._new(s, "infected" if s.phase == "night" else "rat", q, 2, "run"))
		var path := Nav.find_path(s, "", from, "", FOOT)
		var climb := Balance.CLIMB_TIME
		for i in 600:
			if not path.is_empty():
				var next: Vector3 = path[0].pos
				var d := Vector2(next.x - s.player.pos.x, next.z - s.player.pos.z)
				s.player.pos = Nav.move(s, "", s.player.pos, d.limit_length(Balance.WALK_SPEED * dt)).pos
				if (s.player.pos as Vector3).distance_to(next) < 0.1:
					path.remove_at(0)
			else:
				climb -= dt
			s.time += dt
			Threats.tick(s, dt)
			if s.player.health <= 0.0 or climb <= 0.0:
				break
		if s.player.health > 0.0 and climb <= 0.0:
			survived += 1
	gut.p("útěk přežilo %d z %d" % [survived, total])
	assert_gt(survived, int(total * 0.9) - 1)
