extends Node3D
## Obyvatelé a nepřátelé podle Hra.s: drží postavy podle id, plynule dohání polohu a natočení, z rychlosti pozná chůzi.

const CHASE := 10.0          ## jak rychle vzhled dohání stav
const SHOWN: Array[String] = ["coming", "waiting", "here"]

var views := {}              ## id člověka → CharacterView
var foes := {}               ## id hrozby → CharacterView | RatView
var _speed := {}
var _talk := {}             ## id → kolik sekund ještě gestikuluje (bublina)

func _ready() -> void:
	Hra.state_loaded.connect(clear)
	Hra.bubble.connect(_on_bubble)

func clear() -> void:
	for d: Dictionary in [views, foes]:
		for v: Node in d.values():
			v.queue_free()
		d.clear()
	_speed.clear()
	_talk.clear()

func _on_bubble(who: String, _text: String) -> void:
	_talk[who] = 3.0

func _process(dt: float) -> void:
	if Hra.s:
		sync(minf(dt, 0.1))

## Dorovná vzhled se stavem. Testy volají přímo.
func sync(dt: float) -> void:
	var s := Hra.s
	var seen := {}
	for p: Dictionary in s.people:
		if not SHOWN.has(p.get("state", "here")):
			continue
		var id: String = p.id
		seen[id] = true
		var fresh := not views.has(id)
		if fresh:
			views[id] = CharacterView.create(id)
			add_child(views[id])
		_person(s, views[id], p, dt, fresh)
	_drop(views, seen)
	if is_inside_tree():
		_saws()
	seen = {}
	for t: Dictionary in s.threats:
		var id: String = str(t.id)
		seen[id] = true
		var fresh := not foes.has(id)
		if fresh:
			foes[id] = RatView.new() if t.kind == "rat" else CharacterView.create("infected:%d" % (foes.size() + 1))
			add_child(foes[id])
		_threat(foes[id], t, dt, fresh, id)
	_drop(foes, seen)

func _drop(d: Dictionary, seen: Dictionary) -> void:
	for id: String in d.keys():
		if not seen.has(id):
			d[id].queue_free()
			d.erase(id)
			_speed.erase(id)

## Nová poloha vzhledu a rychlost z ní (m/s, vyhlazená).
func _chase(v: Node3D, pos: Vector3, yaw: float, dt: float, fresh: bool, id: String) -> Array:
	var old := v.position
	var next := pos if fresh or old.distance_to(pos) > 2.5 else old.lerp(pos, 1.0 - exp(-CHASE * dt))
	var speed := 0.0
	if not fresh and dt > 0.0 and old.distance_to(pos) <= 2.5:
		speed = Vector2(next.x - old.x, next.z - old.z).length() / dt
	var smooth: float = lerpf(_speed.get(id, 0.0), speed, 1.0 - exp(-12.0 * dt))
	_speed[id] = smooth
	return [next, yaw if fresh else lerp_angle(v.rotation.y, yaw, 1.0 - exp(-CHASE * dt)), smooth]

func _person(s: GameState, v: CharacterView, p: Dictionary, dt: float, fresh: bool) -> void:
	var c := _chase(v, p.get("pos", Vector3.ZERO), p.get("yaw", 0.0), dt, fresh, p.id)
	var pose: String = p.get("pose", "")
	var carry: String = p.get("carry", "")
	var c_: Dictionary = p.get("climb", {})
	if c_.has("a"):
		var time := float(c_.time)
		v.sleep(false)
		v.hold(carry if CharacterView.HOLDS.has(carry) else "")
		v.climb(float(c_.t) / time, c_.from, c_.a, c_.b, c_.to, time)
		_speed[p.id] = 0.0
		return
	v.sleep(pose == "sleep")
	v.place(c[0], c[1])
	v.hold(carry if CharacterView.HOLDS.has(carry) else "sack")
	match pose:
		"", "sleep", "carry", "walk":
			_talk[p.id] = maxf(0.0, _talk.get(p.id, 0.0) - dt)
			v.play("talk" if _talk[p.id] > 0.0 else "idle")
		"sit", "sitTalk":
			if _chair_near(s, p):
				v.play(pose)
			else:
				v.sit("zem")
		"saw":
			_at_saw(s, v, p)
			v.play(pose)
		"climb": # žebřík bez známých konců (stará uložená hra)
			v.play("idle")
		_:
			v.play(pose)
	v.set_motion(c[2], pose == "carry")

## Vzdálenost a výška klády na nejbližším kozlíku.
func _at_saw(s: GameState, v: CharacterView, p: Dictionary) -> void:
	var d := s.deck(p.get("deck", ""))
	for it: Dictionary in d.get("items", []):
		if it.type == "saw" and it.built:
			var to := GameState.item_center(d, it) - (p.pos as Vector3)
			if to.length() < 1.1:
				v.saw_at(Vector2(to.x, to.z).dot(Vector2(sin(p.yaw), cos(p.yaw))), FurnitureModels.SAW_LOG_Y)

## Pila položená na kozlíku zmizí, když ji má někdo v ruce.
func _saws() -> void:
	for n: Node3D in get_tree().get_nodes_in_group("pila"):
		var used := false
		for v: CharacterView in views.values():
			used = used or (v.sawing() and v.position.distance_to(n.global_position) < 1.2)
		n.visible = not used

func _chair_near(s: GameState, p: Dictionary) -> bool:
	var d := s.deck(p.get("deck", ""))
	if d.is_empty():
		return false
	for it: Dictionary in d.items:
		if it.type in ["chair", "stool"] and GameState.item_center(d, it).distance_to(p.pos) < 0.7:
			return true
	return false

func _threat(v: Node3D, t: Dictionary, dt: float, fresh: bool, id: String) -> void:
	var c := _chase(v, t.pos, t.get("yaw", 0.0), dt, fresh, "foe" + id)
	if v is RatView:
		v.position = c[0]
		v.rotation.y = c[1]
		v.speed = c[2]
	else:
		var z := v as CharacterView
		z.place(c[0], c[1])
		z.play("zscratch" if t.get("state", "") in ["scratch", "attack", "bite", "wait"] else "idle")
		z.set_motion(c[2], false)
