extends Node3D
## Ukázka stavění a oken osady nad jednoduchou scénou:
## --okno=nabytek|vybrany|plosina|strecha|kabely|bourat|prace|lide|obrana|energie|stavet|obchod|obraz  [--meritko=1.3]

const Hud := preload("res://scripts/ui/hud.gd")
const Ui := preload("res://scenes/demo/ui.gd")
const TABS := {"prace": 2, "stavet": 3, "obrana": 4, "energie": 5, "lide": 1}

class FakeWork:
	static func _add(s: GameState, o: Dictionary) -> void:
		o.merge({"id": s.new_id("o"), "worker": "", "item": "", "missing": ""})
		s.orders.append(o)
		Hra.decks_changed.emit()
	static func order_item(s: GameState, type: String, deck_id: String, cell: Vector2i, rot: int) -> String:
		var why := Furniture.why_not(s, deck_id, type, cell, rot)
		if why == "":
			_add(s, {"kind": "item", "title": Balance.FURNITURE[type].name, "item": Furniture.place(s, deck_id, type, cell, rot, false), "deck": deck_id})
		return why
	static func order_deck(s: GameState, spec: Dictionary) -> String:
		var p := Decks.propose(s, spec)
		if not p.ok:
			return p.reason
		p.deck.id = s.new_id("p")
		s.decks.append(p.deck)
		_add(s, {"kind": "deck", "title": "Plošina", "deck": p.deck.id})
		return ""
	static func order_roof(s: GameState, deck_id: String) -> String:
		_add(s, {"kind": "roof", "title": "Střecha", "deck": deck_id})
		return ""
	static func cancel(s: GameState, id: String) -> void:
		for o: Dictionary in s.orders.duplicate():
			if o.id == id:
				if o.kind == "item":
					Furniture.remove(s, o.item)
				elif o.kind == "deck":
					s.decks.erase(s.deck(o.deck))
				s.orders.erase(o)
	static func move_up(s: GameState, id: String) -> void:
		for i in range(1, s.orders.size()):
			if s.orders[i].id == id:
				var o := s.orders[i]
				s.orders[i] = s.orders[i - 1]
				s.orders[i - 1] = o
				return
	static func list(s: GameState) -> Array[Dictionary]:
		var out: Array[Dictionary] = []
		for i in s.orders.size():
			var o := s.orders[i]
			out.append({"id": o.id, "title": o.title, "worker": o.worker, "missing": o.missing, "status": "čeká" if o.worker == "" else "pracuje se"})
		return out

class FakeRoles:
	static func set_role(s: GameState, id: String, role: String) -> String:
		s.person(id).role = role
		return ""
	static func strength(_s: GameState, p: Dictionary) -> int:
		return 1 if float(p.mood) < 40.0 else 3 if p.id == "jirka" else 2

class FakeStory:
	static func scene(_key: String) -> Array[String]:
		return ["Na východě třikrát bliklo světlo.", "Ráno ležel pod žebříkem vzkaz:\n\n„Viděli jsme vás. Je nás pět. — L.“"]

## Kamera ukázky; editor ji posouvá přes set_focus.
class Rig extends Camera3D:
	var home := Vector3(-3.4, 2.2, -2.2)
	func _ready() -> void:
		add_to_group("kamera")
		fov = 46.0
		current = true
		aim(home)
	func aim(at: Vector3) -> void:
		look_at_from_position(at + Vector3(2.2, 9.6, 10.6), at)
	func set_focus(p: Vector3) -> void:
		var at := home
		at.x += p.x - (Hra.s.player.pos as Vector3).x
		at.z += p.z - (Hra.s.player.pos as Vector3).z
		aim(at)
	func clear_focus() -> void:
		aim(home)

var hud: CanvasLayer
var _built: Node3D

static func demo_state() -> GameState:
	var s := Ui.fake_state()
	s.day = 6
	s.bag = {"klady": 6, "prkna": 11, "hrebiky": 8, "srot": 3, "soucastky": 1, "plachty": 1, "kabel": 22, "brambory": 5, "konzervy": 2}
	var spec := {"tree": "t1", "y": 3.2, "size": Vector2(3, 3), "anchor": "center", "from": "p1"}
	var p := Decks.propose(s, spec)
	if not p.ok:
		spec.from = "ground"
		p = Decks.propose(s, spec)
	var second := Decks.build(s, p.deck)
	var shelf: Dictionary = s.decks[0].items[0]
	shelf.cell = Vector2i(2, 0)
	shelf.data.goods = {"klady": 2, "prkna": 4, "pecene": 2}
	Furniture.place(s, "p1", "cot", Vector2i(0, 3), 0)
	Furniture.place(s, "p1", "table", Vector2i(3, 2), 0)
	s.flags["kolo"] = true
	var lamp := ""
	for e: Array in [["lamp", Vector2.INF], ["battery", Vector2.INF], ["solar", Vector2.INF], ["chair", Vector2.INF]]:
		var spot := Furniture.free_spot(s, second, e[0], e[1])
		if not spot.is_empty():
			var id := Furniture.place(s, second, e[0], spot.cell, spot.rot)
			if e[0] == "lamp":
				lamp = id
			elif e[0] == "battery":
				s.find_item(id).item.data.charge = 74.0
				s.wires.append({"a": id, "b": lamp, "len": 3})
	s.wires.append({"a": "kolo", "b": lamp, "len": 16})
	s.people.append({"id": "kaja", "name": "Kája", "pos": Vector3(0.5, 0, 3), "state": "here", "role": "zahrada", "mood": 58.0, "hungry": 0})
	s.defense = {"kuly": 2, "poplach": 2}
	return s

func _ready() -> void:
	var which := Snimek.arg("okno", "nabytek")
	UiKit.overrides = {"survival": Ui.FakeSurvival, "saves": null, "work": FakeWork, "roles": FakeRoles, "story_texts": FakeStory}
	Hra.modules.clear()
	_build_static()
	add_child(Rig.new())
	hud = Hud.new()
	hud.auto_menu = false
	add_child(hud)
	get_tree().root.content_scale_factor = float(Snimek.arg("meritko", "1"))
	Hra.decks_changed.connect(_rebuild)
	Hra.start(demo_state())
	_show.call_deferred(which)

func _screen(p: Vector3) -> Vector2:
	return get_viewport().get_camera_3d().unproject_position(p)

func _cell_pos(deck: String, type: String, cell: Vector2i) -> Vector2:
	return _screen(GameState.item_center(Hra.s.deck(deck), {"type": type, "cell": cell, "rot": 0}))

func _show(which: String) -> void:
	# okno má po startu snímku jinou velikost, polohy se počítají až potom
	for i in 12:
		await get_tree().process_frame
	var s := Hra.s
	for type: String in ["torch", "stool"]:
		var spot := Furniture.free_spot(s, "p1", type)
		if not spot.is_empty():
			FakeWork.order_item(s, type, "p1", spot.cell, spot.rot)
	if s.orders.size() > 1:
		s.orders[0].worker = "marta"
		s.orders[1].missing = "Chybí 2 prkna"
	FakeWork._add(s, {"kind": "roof", "title": "Střecha", "deck": "p1", "missing": "Chybí 1 plachta"})
	if TABS.has(which):
		var w: UiWindow = hud.open_osada()
		w.tabs.current_tab = TABS[which]
		return
	match which:
		"obchod": Hra.screen_requested.emit("obchod")
		"obraz": Hra.screen_requested.emit("obraz:svetlo")
		_:
			var ed: EditorMode = hud.open_editor("nabytek" if which == "vybrany" else which)
			await get_tree().process_frame
			match which:
				"nabytek":
					ed.tool.choose("planter")
					ed.hover(_cell_pos("p1", "planter", Vector2i(3, 5)))
				"vybrany":
					ed.click(_cell_pos("p1", "table", Vector2i(3, 2)))
				"plosina":
					ed.tool.set_size(Vector2(3, 2.5))
					var t: Vector2 = WorldMap.tree("t3").pos
					ed.click(_screen(Vector3(t.x, 2.0, t.y)))
				"strecha", "bourat":
					var d: Dictionary = s.decks[1]
					var c: Vector2 = d.rect.get_center() + Vector2(0.6, 0.6)
					ed.hover(_screen(Vector3(c.x, d.y, c.y)))
				"kabely":
					var lamp: String = s.items_of("solar")[0].item.id
					ed.tool.pick("kolo")
					ed.hover(_screen(Energy.anchor(s, lamp)))

func _build_static() -> void:
	var env := WorldEnvironment.new()
	var e := Environment.new()
	e.background_mode = Environment.BG_COLOR
	e.background_color = Color("#6F7D6A")
	e.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	e.ambient_light_color = Color("#8C8A7A")
	e.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.environment = e
	add_child(env)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-46, 35, 0)
	sun.light_color = Color("#FFD9A0")
	sun.light_energy = 1.4
	sun.shadow_enabled = true
	add_child(sun)
	_box(self, Vector3(7, -0.5, 16), Vector3(90, 1, 70), Color("#6E6A3C"))
	for t in WorldMap.trees():
		if t.build:
			var trunk := CylinderMesh.new()
			trunk.top_radius = t.r * 0.8
			trunk.bottom_radius = t.r
			trunk.height = 9.0
			_mesh(self, trunk, Vector3(t.pos.x, 4.5, t.pos.y), Color("#5C432C"))
	var wheel := Energy.wheel_pos()
	_box(self, wheel + Vector3(0, 0.55, 0), Vector3(0.4, 1.1, 1.1), Color("#7A5A36"))

func _rebuild() -> void:
	if _built:
		remove_child(_built)
		_built.queue_free()
	_built = Node3D.new()
	add_child(_built)
	var models: Script = load(EditorScene.MODELS) if ResourceLoader.exists(EditorScene.MODELS) else null
	for d in Hra.s.decks:
		if not d.built:
			continue
		var c: Vector2 = d.rect.get_center()
		_box(_built, Vector3(c.x, d.y - 0.08, c.y), Vector3(d.rect.size.x, 0.16, d.rect.size.y), Color("#A9793F"))
		for i in roundi(d.rect.size.y / 0.5):
			_box(_built, Vector3(c.x, d.y + 0.001, d.rect.position.y + i * 0.5), Vector3(d.rect.size.x, 0.004, 0.02), Color("#6C4A26"))
		var a: Vector3 = d.link.a
		var b: Vector3 = d.link.b
		var n := maxi(2, roundi(a.distance_to(b) / 0.3))
		for i in n + 1:
			_box(_built, a.lerp(b, float(i) / n), Vector3(0.44, 0.05, 0.08), Color("#8A6236"))
		for it: Dictionary in d.items:
			if not it.built:
				continue
			var at := GameState.item_center(d, it)
			if models:
				var node: Node3D = models.call("create", it.type)
				node.position = at
				node.rotation.y = -it.rot * PI * 0.5
				_built.add_child(node)
				continue
			var h: float = {"lamp": 1.6, "torch": 1.2, "shelf": 1.1, "table": 0.6, "cot": 0.35, "solar": 0.6}.get(it.type, 0.45)
			for r in Nav.item_rects(d, it.type, it.cell, it.rot):
				_box(_built, Vector3(r.get_center().x, d.y + h * 0.5, r.get_center().y), Vector3(r.size.x - 0.14, h, r.size.y - 0.14), Color("#7B5A3A") if it.type != "solar" else Color("#33445A"))

func _box(parent: Node3D, pos: Vector3, size: Vector3, color: Color) -> void:
	var m := BoxMesh.new()
	m.size = size
	_mesh(parent, m, pos, color)

func _mesh(parent: Node3D, mesh: Mesh, pos: Vector3, color: Color) -> void:
	var m := MeshInstance3D.new()
	m.mesh = mesh
	m.position = pos
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.roughness = 0.95
	m.material_override = mat
	parent.add_child(m)
