extends Node3D
## Vzhled prvního dne: značená stezka, padlý strom, označený kmen, hromádka prken a úvodní obrazy.
## Postavy pronásledovatelů kreslí people_view, dílnu a žebřík decks_view.

const RIBBON_EVERY := 3.4      ## m mezi kůly se stuhou
const RIBBON_SIDE := 1.25      ## m od osy stezky
const AMBER := Color(1.0, 0.72, 0.25)

var _run: Node3D               ## všechno, co je jen v útěku
var _planks: Array[Node3D] = []
var _ring: MeshInstance3D
var _intro: CanvasLayer
var _text: Label
var _page := 0

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	Hra.state_loaded.connect(rebuild)
	if Hra.s:
		rebuild()

func rebuild() -> void:
	if _run:
		remove_child(_run)
		_run.queue_free()
	_run = null
	_ring = null
	_planks.clear()
	_page = 0
	_show_intro(false)
	if Hra.s == null or not Escape.active(Hra.s):
		return
	_run = Node3D.new()
	_run.name = "Utek"
	add_child(_run)
	_trail()
	_log()
	_marked_tree()
	_plank_pile()
	if Hra.s.flags.utek.intro:
		_show_intro(true)
		Hra.running = false

func _process(_dt: float) -> void:
	var s := Hra.s
	if s == null or not Escape.active(s):
		if _run:
			rebuild()
		return
	if _run == null:
		rebuild()
		return
	var u: Dictionary = s.flags.utek
	var shown: bool = u.intro and _in_game()
	if _intro:
		if _intro.visible and not shown:
			_intro.visible = false
		elif shown and not _intro.visible:
			_intro.visible = true
		if shown:
			Hra.running = false
	for i in _planks.size():
		_planks[i].visible = (u.planks as Array).has(i)
	if _ring:
		var on: bool = u.patrol == "go"
		_ring.visible = on
		_ring.scale = Vector3.ONE * (1.0 + 0.06 * sin(Time.get_ticks_msec() / 140.0))

## V hlavní nabídce se obrazy neukazují.
func _in_game() -> bool:
	var hud := get_parent().get_node_or_null("Hud")
	return hud == null or bool(hud.get("in_game"))

# ---------------------------------------------------------------- scéna

## Nízké kůly s jantarovou stuhou střídavě po stranách stezky, šipky z větví na zemi.
func _trail() -> void:
	var b := StavbyMesh.new(11)
	var total := Escape.path_length()
	var along := 2.0
	var side := 1.0
	var marks: Array[Vector3] = []
	while along < total - 1.0:
		var p := Escape.point_at(along)
		var dir := p.direction_to(Escape.point_at(along + 0.5))
		var q := p + dir.orthogonal() * RIBBON_SIDE * side
		var foot := Vector3(q.x, 0, q.y)
		b.rod("bark", foot, foot + Vector3(0.03 * side, 1.05, 0.02), 0.055, b.tint(0.2), 7, 0.03)
		marks.append(foot + Vector3(0.03 * side, 0.94, 0.02))
		var yaw := atan2(dir.x, dir.y)
		for wing: float in [-0.5, 0.5]:
			var tip := Vector3(p.x, 0.035, p.y)
			var tail := tip - Vector3(sin(yaw + wing), 0, cos(yaw + wing)) * 0.55
			b.rod("wood", tail, tip, 0.025, b.tint(0.2, Color(1.15, 1.05, 0.85)), 6, 0.018)
		side = -side
		along += RIBBON_EVERY
	b.commit(_run)
	var cloth := _glow(AMBER, 1.3)
	for m in marks:
		var flag := _mesh(_run, BoxMesh.new(), cloth, m + Vector3(0.18, -0.03, 0))
		(flag.mesh as BoxMesh).size = Vector3(0.36, 0.17, 0.015)
		flag.rotation = Vector3(0, 0.4, -0.25)

func _log() -> void:
	var b := StavbyMesh.new(23)
	var a := Vector3(Escape.LOG_A.x, 0.34, Escape.LOG_A.y)
	var c := Vector3(Escape.LOG_B.x, 0.26, Escape.LOG_B.y)
	var pts := PackedVector3Array()
	for i in 9:
		var k := i / 8.0
		pts.append(a.lerp(c, k) + Vector3(b.rand(-0.04, 0.04), sin(k * PI) * 0.04, b.rand(-0.04, 0.04)))
	b.tube("bark", pts, 0.34, 0.24, 14, Color.WHITE, true, "endgrain")
	for i in 7: # ulámané větve
		var k := b.rand(0.08, 0.92)
		var from := a.lerp(c, k)
		var out := Vector3(b.rand(-0.6, 0.6), b.rand(0.25, 0.75), b.rand(-0.25, 0.25))
		b.rod("bark", from, from + out, b.rand(0.045, 0.08), b.tint(0.2), 7, 0.012)
	for i in 10: # mech na hřbetě
		var k := b.rand(0.05, 0.95)
		b.lathe("moss", a.lerp(c, k) + Vector3(b.rand(-0.08, 0.08), 0.2, 0), PackedVector2Array([Vector2(0.16, 0.0), Vector2(0.1, 0.1), Vector2(0.0, 0.13)]), 9, b.tint(0.2))
	b.commit(_run)

## Kmen, za který se schovat: stuha kolem a během hlídky svítící kruh na zemi.
func _marked_tree() -> void:
	var p := Escape.hide_tree()
	var r := 0.34
	for t in WorldMap.trees():
		if (t.pos as Vector2).is_equal_approx(p):
			r = float(t.r)
	var band := CylinderMesh.new()
	band.top_radius = r + 0.035
	band.bottom_radius = r + 0.045
	band.height = 0.14
	band.cap_top = false
	band.cap_bottom = false
	_mesh(_run, band, _glow(AMBER, 0.7), Vector3(p.x, 1.15, p.y))
	var torus := TorusMesh.new()
	torus.inner_radius = Escape.HIDE_REACH - 0.07
	torus.outer_radius = Escape.HIDE_REACH
	_ring = _mesh(_run, torus, _glow(AMBER, 1.2), Vector3(p.x, 0.04, p.y))
	_ring.visible = false

func _plank_pile() -> void:
	for i in Escape.PLANKS:
		var at := Escape.PLANKS_AT + Escape.PLANK_SPOTS[i]
		var node := Node3D.new()
		node.position = Vector3(at.x, 0, at.y)
		_run.add_child(node)
		var b := StavbyMesh.new(40 + i)
		b.block("wood", Vector3(0, 0.05, 0), Vector3(0.72, 0.055, 0.17), b.tint(0.25), b.rand(-1.3, 1.3))
		b.commit(node)
		_planks.append(node)

func _mesh(parent: Node3D, mesh: Mesh, mat: Material, pos: Vector3) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = mat
	mi.position = pos
	parent.add_child(mi)
	return mi

func _glow(color: Color, energy: float) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = color.darkened(0.25)
	m.roughness = 0.85
	m.albedo_texture = load("res://assets/tex/ph_cloth.webp")
	m.emission_enabled = true
	m.emission = color
	m.emission_energy_multiplier = energy * 0.35
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	return m

# ---------------------------------------------------------------- úvodní obrazy

func _show_intro(on: bool) -> void:
	if _intro:
		remove_child(_intro)
		_intro.queue_free()
		_intro = null
	if not on:
		return
	_intro = CanvasLayer.new()
	_intro.layer = 20
	add_child(_intro)
	var black := ColorRect.new()
	black.color = Color(0.03, 0.04, 0.03)
	black.theme = UiTheme.get_theme()
	black.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_intro.add_child(black)
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	black.add_child(center)
	var col := UiKit.vbox(34)
	center.add_child(col)
	_text = UiKit.label("", "", true)
	_text.custom_minimum_size = Vector2(900, 150)
	_text.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_text.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_text.add_theme_font_size_override("font_size", 32)
	col.add_child(_text)
	var row := UiKit.hbox(16)
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	for e: Array in [["Dál  ·  mezerník", next_page, "PrimaryButton"], ["Přeskočit  ·  Esc", finish_intro, ""]]:
		var btn := UiKit.button(e[0], e[1], e[2])
		btn.focus_mode = Control.FOCUS_NONE
		row.add_child(btn)
	col.add_child(row)
	black.gui_input.connect(func(ev: InputEvent) -> void:
		if ev is InputEventMouseButton and ev.pressed and ev.button_index == MOUSE_BUTTON_LEFT:
			next_page())
	_page_text()

func _page_text() -> void:
	_text.text = Escape.INTRO[_page]
	_text.modulate.a = 0.0
	create_tween().tween_property(_text, "modulate:a", 1.0, 0.6)

func next_page() -> void:
	if _page >= Escape.INTRO.size() - 1:
		finish_intro()
		return
	_page += 1
	_page_text()

func finish_intro() -> void:
	_show_intro(false)
	if Hra.s:
		Escape.end_intro(Hra.s)
		Hra.running = true

func _input(event: InputEvent) -> void:
	var k := event as InputEventKey
	if k == null or _intro == null or not _intro.visible:
		return
	get_viewport().set_input_as_handled() # dokud běží obrazy, hra klávesy nedostane
	if not k.pressed or k.echo:
		return
	if k.keycode == KEY_ESCAPE:
		finish_intro()
	elif k.keycode in [KEY_SPACE, KEY_ENTER, KEY_KP_ENTER, KEY_E]:
		next_page()
