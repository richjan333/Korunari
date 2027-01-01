extends Node3D
## Ukázka rozhraní nad jednoduchou scénou a falešným stavem: --okno=menu|hra|dialog|rano|osada|regal|jidlo|mapa|nastaveni|pauza|smrt|nacist
## Další přepínače: --meritko=1.3

const Hud := preload("res://scripts/ui/hud.gd")

## Náhradní pravidla jen pro ukázku.
class FakeSurvival:
	static func eat(s: GameState, key: String) -> void:
		s.add(key, -1)
		s.player.food = minf(100.0, float(s.player.food) + float(Balance.FOOD[key][0]))
	static func store(s: GameState, item_id: String, key: String, n: int) -> void:
		var g: Dictionary = s.find_item(item_id).item.data.goods
		s.add(key, -n)
		g[key] = int(g.get(key, 0)) + n
	static func take(s: GameState, item_id: String, key: String, n: int) -> void:
		var g: Dictionary = s.find_item(item_id).item.data.goods
		g[key] = int(g[key]) - n
		s.add(key, n)

class FakeSaves:
	static func list() -> Array:
		return [{"slot": "rucni", "day": 5, "time_unix": 1798790400, "ok": true}, {"slot": "auto 1", "day": 5, "time_unix": 1798780000, "ok": true}, {"slot": "auto 2", "day": 4, "time_unix": 1798700000, "ok": false}]
	static func load_slot(_slot: Variant) -> GameState:
		return GameState.fresh()
	static func save(_s: GameState, _slot: Variant) -> bool:
		return true

class FakeGoal:
	static var offer: Array[GameAction] = []
	static func actions(_s: GameState) -> Array[GameAction]:
		return offer
	static func goal(_s: GameState) -> Dictionary:
		return {"order": -100, "title": "Marta čeká dole", "text": "Dojdi k žebříku a promluv s Martou. Řekni jí, jestli může nahoru.", "at": Vector3(2.6, 0, 1.2)}

var hud: CanvasLayer

static func fake_state() -> GameState:
	var s := GameState.fresh()
	s.day = 3
	s.clock = s.day_length() * 0.66
	s.player.health = 82.0
	s.player.food = 24.0
	s.player.fatigue = 0.35
	s.player.pos = Vector3(0.4, 0, 2.0)
	s.bag = {"klady": 3, "prkna": 2, "hrebiky": 8, "srot": 4, "konzervy": 2, "brambory": 3, "osivo": 1, "plachty": 0}
	var deck: Dictionary = s.decks[0]
	deck.items.append({"id": "i1", "type": "shelf", "cell": Vector2i(1, 0), "rot": 0, "built": true, "data": {"goods": {"klady": 7, "prkna": 12, "pecene": 2, "korinky": 4, "soucastky": 2, "kabel": 6}}})
	s.people = [
		{"id": "marta", "name": "Marta", "pos": Vector3(2.6, 0, 1.2), "state": "here", "role": "", "mood": 74.0, "hungry": 0},
		{"id": "jirka", "name": "Jirka", "pos": Vector3(-1.8, 3.2, -1.4), "state": "here", "role": "drevo", "mood": 36.0, "hungry": 1},
		{"id": "vera", "name": "Věra", "pos": Vector3(-2.6, 3.2, -1.9), "state": "away", "role": "kuchyne", "mood": 61.0, "hungry": 0}]
	s.defense = {"kuly": 2}
	return s

func _ready() -> void:
	_build_world()
	var which := Snimek.arg("okno", "hra")
	UiKit.overrides = {"survival": FakeSurvival, "saves": FakeSaves}
	Hra.modules.assign([FakeGoal as Script])
	hud = Hud.new()
	hud.auto_menu = false
	add_child(hud)
	get_tree().root.content_scale_factor = float(Snimek.arg("meritko", "1"))
	Hra.start(fake_state())
	Hra._offers.clear()
	_show.call_deferred(which)

func _offers() -> void:
	var nothing := func(_s: GameState) -> void: pass
	FakeGoal.offer.assign([
		GameAction.make("talk", "Promluvit s Martou", Vector3.ZERO, nothing),
		GameAction.make("logs", "Sebrat kládu", Vector3.ZERO, nothing),
		GameAction.make("bed", "Vyrobit postel", Vector3.ZERO, nothing, 3.0, "Chybí prkna 2 ks"),
		GameAction.make("shelf", "Otevřít regál", Vector3.ZERO, nothing)])
	Hra._offers.assign(FakeGoal.offer)

func _show(which: String) -> void:
	# chvíli počkat, ať je kamera a rozložení hotové
	await get_tree().process_frame
	_offers()
	match which:
		"hra":
			Hra.running = false
			hud.actions.update(Hra.offers(), true)
			Hra.bag_changed.emit()
			Hra.s.add("klady", 2)
			Hra.bag_changed.emit()
			Hra.toast.emit("Přidáno do batohu: 2 klády.")
			Hra.toast.emit("Marta tě volá od žebříku.")
			Hra.bubble.emit("marta", "Viděla jsem kouř. Můžu k tobě nahoru?")
			Hra.bubble.emit("player", "Počkej, hned jsem dole.")
			Hra.bubble.emit("jirka", "Prkna došla.")
			Hra.action_started.emit(GameAction.make("x", "Sbíráš kládu", Vector3.ZERO, Callable(), 2.0))
			Hra.action_progress.emit(0.62)
			Hra.running = true
			Hra.s.clock = Hra.s.day_length() * 0.75
		"zraneni":
			Hra.hurt.emit(30.0, "Kousla tě krysa!")
			Hra.s.player.health = 28.0
			Hra.s.clock = Hra.s.day_length()
			Hra.s.phase = "night"
		"menu": hud.to_main_menu()
		"pauza": hud.open_menu("pause")
		"nacist":
			hud.to_main_menu()
			hud.open_menu("load")
		"potvrzeni":
			hud.to_main_menu()
			hud.confirm("Začít novou hru? Uložená hra se časem přepíše.", "Začít novou hru", func() -> void: pass)
		"nastaveni":
			hud.open_menu("pause")
			hud.open_settings()
		"dialog": Hra.dialog.emit({"who": "marta", "text": "Viděla jsem kouř. Jsem truhlářka, umím řezat prkna a postavit postel. Když mě pustíš nahoru, nebudu jen jíst tvoje brambory – slibuju. Můžu k tobě?", "options": [
			{"label": "Pojď nahoru.", "run": Callable()},
			{"label": "Dnes ne. Přijď zítra.", "run": Callable()},
			{"label": "Dám ti konzervu a jdi dál po cestě, tady pro dva místo opravdu není a dolů se mi za tebou v noci nechce.", "run": Callable()},
			{"label": "Ukaž, co umíš.", "reason": "Chybí prkna 4 ks", "run": Callable()}]})
		"rano": Hra.day_started.emit(["V noci pršelo. Postel nemá střechu: únava +20 %, zdraví −12.", "Marta nařezala 2 prkna a uložila je do regálu.", "Ve sběrači přibyly 3 vědra vody.", "Jirka včera nejedl. Jeho nálada klesla.", "U žebříku někdo čeká."])
		"osada":
			hud.open_osada()
			if Snimek.arg("zalozka") != "":
				hud.top().tabs.current_tab = int(Snimek.arg("zalozka"))
		"regal": hud.open_shelf("i1")
		"jidlo": hud.open_food()
		"mapa":
			for id: String in ["kameny", "potok", "hlina", "dodavka", "kulna", "taboriste", "plachta", "boruvky"]:
				hud.minimap.seen[id] = true
			hud.open_map()
		"smrt": Hra.died.emit("Zemřel jsi hlady.")

func _build_world() -> void:
	var env := WorldEnvironment.new()
	var e := Environment.new()
	e.background_mode = Environment.BG_COLOR
	e.background_color = Color("#8A9A8C")
	e.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	e.ambient_light_color = Color("#8C8A7A")
	e.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.environment = e
	add_child(env)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-38, 35, 0)
	sun.light_color = Color("#FFD9A0")
	sun.light_energy = 1.5
	sun.shadow_enabled = true
	add_child(sun)
	_mesh(BoxMesh.new(), Vector3(0, -0.5, 0), Vector3(90, 1, 90), Color("#6E6A3C"))
	for i in [0, 1, 2, 3, 5, 7]:
		var p := WorldMap.BUILD_TREES[i]
		var trunk := CylinderMesh.new()
		trunk.top_radius = 0.24
		trunk.bottom_radius = 0.38
		trunk.height = 8.0
		_mesh(trunk, Vector3(p.x, 4, p.y), Vector3.ONE, Color("#5C432C"))
	_mesh(BoxMesh.new(), Vector3(-1.98, 3.1, -1.82), Vector3(3, 0.2, 3), Color("#A9793F"))
	for p: Vector3 in [Vector3(2.6, 0.8, 1.2), Vector3(0.4, 0.8, 2.0), Vector3(-1.8, 4.0, -1.4)]:
		var body := CapsuleMesh.new()
		body.radius = 0.25
		body.height = 1.6
		_mesh(body, p, Vector3.ONE, Color("#7D4A38"))
	var cam := Camera3D.new()
	cam.fov = 45
	add_child(cam)
	cam.look_at_from_position(Vector3(1.0, 10.0, 12.5), Vector3(0.2, 1.0, 0.0))

func _mesh(mesh: Mesh, pos: Vector3, scl: Vector3, color: Color) -> void:
	var m := MeshInstance3D.new()
	m.mesh = mesh
	m.position = pos
	m.scale = scl
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.roughness = 0.95
	m.material_override = mat
	add_child(m)
