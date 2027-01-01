extends GutTest
## Postavy, přenos klipů, ovládání hráče a lezení.

const PEOPLE: Array[String] = ["player", "marta", "jirka", "vera", "hruby", "bohous", "ruzena", "ota", "lenka", "tomas", "kaja", "obchodnik", "infected:1"]
const PlayerScript := preload("res://scripts/people/player.gd")

func after_each() -> void:
	Hra.cancel_action()
	Hra.running = false
	Hra.s = null

func _make(who: String) -> CharacterView:
	var v := CharacterView.create(who)
	add_child_autofree(v)
	v.advance(0.0)
	return v

## Nejnižší bod podrážky (m) v póze, jaká je na kostře.
func _sole(v: CharacterView, side: String) -> float:
	var sk := v.skeleton
	var low := INF
	for part in [["foot_", -0.055], ["ball_", 0.03]]:
		var b := sk.find_bone(part[0] + side)
		var rest := sk.get_bone_global_rest(b)
		var pose := sk.get_bone_global_pose(b)
		var d := pose.basis.get_rotation_quaternion() * rest.basis.get_rotation_quaternion().inverse()
		# přesný přepočet přes narovnání A: klidová póza postavy není kanonická
		var i := PeopleAnim.NAMES.find(part[0] + side)
		var A: Quaternion = v.mod.rig.A[i]
		var point: Vector3 = (d * A) * Vector3(0, -rest.origin.y, part[1]) + pose.origin
		low = minf(low, point.y * CharacterView.SCALE)
	return low

func test_vsechny_postavy_maji_vsechny_klipy_bez_nan() -> void:
	for who in PEOPLE:
		var v := _make(who)
		var lib := v._library
		for clip in PeopleAnim.CLIPS + PeopleAnim.EXTRA:
			assert_true(lib.has_animation(clip), "%s nemá %s" % [who, clip])
			var a := lib.get_animation(clip)
			var bad := 0
			for t in a.get_track_count():
				for k in a.track_get_key_count(t):
					var value: Variant = a.track_get_key_value(t, k)
					if not value.is_finite():
						bad += 1
			assert_eq(bad, 0, "%s/%s má neplatné klíče" % [who, clip])

func test_kosti_po_prehrani_jsou_platne() -> void:
	for who in ["player", "kaja", "vera"]:
		var v := _make(who)
		for clip in PeopleAnim.CLIPS + PeopleAnim.EXTRA:
			v.play(clip)
			v.advance(0.4)
			await wait_process_frames(1)
			for b in v.skeleton.get_bone_count():
				if not v.skeleton.get_bone_global_pose(b).is_finite():
					fail_test("%s %s kost %d" % [who, clip, b])
					return
	pass_test("všechny kosti platné")

func test_chodidla_v_idle_stoji_na_zemi() -> void:
	for who in PEOPLE.slice(0, 12):
		var v := _make(who)
		v.play("idle")
		for i in 4:
			v.advance(0.6)
			await wait_process_frames(2)
			for side in ["l", "r"]:
				assert_almost_eq(_sole(v, side), 0.0, 0.04, "%s %s t%d" % [who, side, i])

func test_vyska_dospeleho() -> void:
	assert_almost_eq(_make("player").head_height(), 1.52, 0.08)
	assert_lt(_make("kaja").head_height(), 1.3)

func test_kazdy_predmet_jde_vzit() -> void:
	var v := _make("player")
	for item in CharacterView.HOLDS:
		v.hold(item)
		v.advance(0.1)
		await wait_process_frames(1)
		assert_eq(v.held(), item)
		if item != "":
			assert_true(v.mod.item_node.visible, item)

func test_lezeni_drzi_ruce_a_nohy_na_zebriku() -> void:
	var v := _make("player")
	var from := Vector3.ZERO
	var to := Vector3(0, 3.2, 0.6)
	for k in [0.25, 0.4, 0.55, 0.7]:
		v.climb(k, from, from, to, to, Balance.CLIMB_TIME)
		v.advance(0.1)
		var found := {}
		# upravená póza je na kostře jen během úprav
		var read := func() -> void:
			for n in ["hand_l", "hand_r", "foot_l", "foot_r"]:
				found[n] = v.skeleton.global_transform * v.skeleton.get_bone_global_pose(v.skeleton.find_bone(n)).origin
		v.mod.modification_processed.connect(read)
		await wait_process_frames(2)
		v.mod.modification_processed.disconnect(read)
		assert_eq(found.size(), 4)
		for n: String in found:
			var p: Vector3 = found[n]
			var ladder_z := to.z * p.y / to.y
			assert_between(ladder_z - p.z, -0.03, 0.22, "%s při k=%s" % [n, k])

func _player() -> Node3D:
	var s := GameState.fresh()
	Hra.start(s)
	Hra.running = false
	var p: Node3D = PlayerScript.new()
	add_child_autofree(p)
	return p

func _walk(p: Node3D, dir: Vector2, seconds: float, dt: float) -> void:
	for i in int(round(seconds / dt)):
		p.step(dt, dir)

func test_hrac_dojde_a_zastavi_se_o_kmen() -> void:
	var p := _player()
	Hra.s.player.pos = Vector3(-2.73, 0, 0.5)
	var edge := 0.6 + Balance.BODY_RADIUS
	var near := INF
	for i in 150:
		_walk(p, Vector2(0, -1), 1.0 / 60, 1.0 / 60)
		near = minf(near, Vector2(Hra.s.player.pos.x, Hra.s.player.pos.z).distance_to(WorldMap.MAIN_TREE))
	assert_between(near, edge - 0.003, edge + 0.08, "do kmene nevejde, obejde ho")
	_walk(p, Vector2.ZERO, 0.5, 1.0 / 60)
	assert_eq(p.view.state, "idle", "po puštění kláves stojí")

func test_rychlost_nezavisi_na_dt() -> void:
	var far := []
	for dt in [1.0 / 30, 1.0 / 144]:
		var p := _player()
		Hra.s.player.pos = Vector3(8, 0, 20)
		_walk(p, Vector2(1, 0), 2.0, dt)
		far.append(Hra.s.player.pos.x - 8.0)
		p.free()
	assert_almost_eq(far[0], far[1], 0.08)
	assert_between(far[0], Balance.WALK_SPEED * 2.0 - 0.6, Balance.WALK_SPEED * 2.0)

func test_vystup_na_dilnu_a_zpet() -> void:
	var p := _player()
	var link: Dictionary = Hra.s.decks[0].link
	Hra.s.player.pos = link.a
	var up := Climb.actions(Hra.s)
	assert_eq(up.size(), 1)
	assert_eq(up[0].label, "Vylézt nahoru")
	Hra.begin(up[0])
	assert_eq(Hra.s.player.pose, "climb")
	assert_eq(Climb.actions(Hra.s).size(), 0, "během lezení se nenabízí")
	_walk(p, Vector2(1, 0), Balance.CLIMB_TIME * 0.5, 1.0 / 60)
	assert_between(p.view.position.y, 0.4, 2.8)
	_walk(p, Vector2.ZERO, Balance.CLIMB_TIME * 0.6, 1.0 / 60)
	assert_eq(Hra.s.player.deck, "p1")
	assert_eq(Hra.s.player.pos, Nav.mouth_point(Hra.s, "p1", link.b))
	assert_eq(Hra.s.player.pose, "")
	var down := Climb.actions(Hra.s)
	assert_eq(down[0].label, "Slézt dolů")
	Hra.begin(down[0])
	_walk(p, Vector2.ZERO, Balance.CLIMB_TIME + 0.1, 1.0 / 60)
	assert_eq(Hra.s.player.deck, "")
	assert_eq(Hra.s.player.pos, Nav.mouth_point(Hra.s, "", link.a))

func test_ve_spanku_lezi_a_nehybe_se() -> void:
	var p := _player()
	Hra.s.phase = "sleep"
	var before: Vector3 = Hra.s.player.pos
	_walk(p, Vector2(1, 0), 0.5, 1.0 / 60)
	assert_eq(Hra.s.player.pos, before)
	assert_eq(p.view.state, "lie")

func test_klavesy_hybou_hracem_vzhledem_ke_kamere() -> void:
	var p := _player()
	Hra.s.player.pos = Vector3(8, 0, 20)
	p.rig.yaw = PI / 2
	p.rig.snap()
	Input.action_press("move_up")
	var dir: Vector2 = p.input_dir()
	Input.action_release("move_up")
	assert_almost_eq(dir.x, -1.0, 0.01, "kamera na východě: nahoru = na západ")
	assert_almost_eq(dir.y, 0.0, 0.01)

func test_kamera_nikdy_pod_zemi_a_priblizeni_v_mezich() -> void:
	var p := _player()
	for d in [CameraRig.DIST_MIN, CameraRig.DIST_MAX]:
		p.rig.distance = d
		p.rig.shake(1.0)
		for i in 60:
			p.rig.update(1.0 / 60)
		assert_gt(p.rig.camera.global_position.y, 2.0)

func test_pohyb_zrusi_akci() -> void:
	var p := _player()
	var a := GameAction.make("zkouska", "Zkouška", Vector3(1, 0, 1), func(_s: GameState) -> void: pass, 5.0, "", 0, "hammer")
	Hra.begin(a)
	assert_eq(p.view.state, "hammer")
	p.step(0.016, Vector2.ZERO)
	assert_not_null(Hra.current)
	p.step(0.016, Vector2(1, 0))
	assert_null(Hra.current)

func test_obyvatele_a_hrozby_se_objevi_a_zmizi() -> void:
	var s := GameState.fresh()
	Hra.start(s)
	Hra.running = false
	var pv: Node3D = load("res://scripts/people/people_view.gd").new()
	add_child_autofree(pv)
	s.people.append({"id": "jirka", "pos": Vector3(1, 0, 1), "yaw": 0.0, "pose": "", "carry": "log", "state": "here", "deck": ""})
	s.threats.append({"id": "a", "kind": "rat", "pos": Vector3(3, 0, 3), "yaw": 0.0, "state": "chase"})
	s.threats.append({"id": "b", "kind": "infected", "pos": Vector3(4, 0, 3), "yaw": 0.0, "state": "roam"})
	pv.sync(0.016)
	assert_eq(pv.views.size(), 1)
	assert_eq(pv.foes.size(), 2)
	for i in 30:
		s.people[0].pos += Vector3(0.02, 0, 0)
		pv.sync(1.0 / 60)
	assert_eq(pv.views.jirka.state, "gait")
	assert_eq(pv.views.jirka.held(), "log")
	s.people.clear()
	s.threats.clear()
	pv.sync(0.016)
	assert_eq(pv.views.size() + pv.foes.size(), 0)

func test_zaseknuty_snimek_nerozbije_pozu() -> void:
	var v := _make("player")
	for clip in ["walk", "idle", "sit", "idle"]:
		v.play(clip)
		v.advance(1.0)
		v.advance(1.0)
	await wait_process_frames(2)
	for side in ["l", "r"]:
		assert_almost_eq(_sole(v, side), 0.0, 0.04, side)
