extends Node3D
## Hráč: ovládání klávesnicí a myší, poloha v Hra.s.player (posun jen přes Nav.move), vzhled a kamera.

const ACCEL := 14.0          ## m/s²
const BRAKE := 20.0
const TURN := 12.0
const KEYS := {"move_up": [KEY_W, KEY_UP], "move_down": [KEY_S, KEY_DOWN], "move_left": [KEY_A, KEY_LEFT], "move_right": [KEY_D, KEY_RIGHT],
	"cam_left": [KEY_Q], "cam_right": [KEY_R], "swing": [KEY_SPACE]}

var view: CharacterView
var rig: CameraRig
var velocity := Vector2.ZERO
var _drag := false
var _swing_cd := 0.0
var _item_t := 0.0

func _ready() -> void:
	register_input()
	view = CharacterView.create("player")
	add_child(view)
	rig = CameraRig.new()
	add_child(rig)
	Hra.state_loaded.connect(_reset)
	Hra.action_started.connect(_on_action)
	Hra.action_ended.connect(_on_action_end)
	Hra.hurt.connect(_on_hurt)
	if Hra.s:
		_reset()

static func register_input() -> void:
	for action: String in KEYS:
		if InputMap.has_action(action):
			continue
		InputMap.add_action(action)
		for key: Key in KEYS[action]:
			var e := InputEventKey.new()
			e.physical_keycode = key
			InputMap.action_add_event(action, e)

func _reset() -> void:
	velocity = Vector2.ZERO
	_drag = false
	view.sleep(false)
	if Hra.s.player.deck == "" and not Nav.can_stand(Hra.s, "", Vector2(Hra.s.player.pos.x, Hra.s.player.pos.z)): # stará hra uložená uvnitř vraku
		Hra.s.player.pos = Nav._v3(Hra.s, "", Nav._free_point(Hra.s, "", Vector2(Hra.s.player.pos.x, Hra.s.player.pos.z)))
	view.hold("")
	view.play("idle")
	view.place(Hra.s.player.pos, Hra.s.player.yaw)
	rig.target_node = view
	rig.snap()

func _on_action(a: GameAction) -> void:
	velocity = Vector2.ZERO
	var d: Vector3 = a.at - (Hra.s.player.pos as Vector3)
	if Vector2(d.x, d.z).length() > 0.05:
		Hra.s.player.yaw = atan2(d.x, d.z)
	view.play(a.anim)

func _on_action_end(_done: bool) -> void:
	view.play("idle")

func _on_hurt(amount: float, _why: String) -> void:
	rig.shake(clampf(amount / 20.0, 0.3, 1.0))
	view.play("hit")
	get_tree().create_timer(0.35).timeout.connect(func() -> void: view.play("idle"))

func _unhandled_input(e: InputEvent) -> void:
	if e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT:
		_drag = e.pressed

## Směr pohybu ve světě (x, z) z kláves nebo drženého levého tlačítka.
func input_dir() -> Vector2:
	var cam := get_viewport().get_camera_3d()
	if cam == null:
		return Vector2.ZERO
	var v := Input.get_vector("move_left", "move_right", "move_up", "move_down")
	if v != Vector2.ZERO:
		var right := Vector2(cam.global_basis.x.x, cam.global_basis.x.z).normalized()
		var back := Vector2(cam.global_basis.z.x, cam.global_basis.z.z).normalized()
		return (right * v.x + back * v.y).limit_length(1.0)
	if _drag and Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT):
		var m := get_viewport().get_mouse_position()
		var pos: Vector3 = Hra.s.player.pos
		var hit: Variant = Plane(Vector3.UP, pos.y).intersects_ray(cam.project_ray_origin(m), cam.project_ray_normal(m))
		if hit != null:
			var d := Vector2(hit.x - pos.x, hit.z - pos.z)
			if d.length() > 0.35:
				return d.normalized() * clampf(d.length() / 1.5, 0.4, 1.0)
	return Vector2.ZERO

func speed() -> float:
	var path := "res://scripts/rules/survival.gd"
	if ResourceLoader.exists(path):
		return load(path).speed(Hra.s)
	return Balance.WALK_SPEED

func _process(dt: float) -> void:
	var s := Hra.s
	visible = s != null
	if s == null:
		return
	if not Hra.running:
		velocity = Vector2.ZERO
		view.set_motion(0.0, false)
		return
	step(minf(dt, 0.1), input_dir())
	_swing_cd -= dt
	if Input.is_action_just_pressed("swing"):
		_swing()

func _swing() -> void:
	if _swing_cd > 0.0 or Hra.s.player.pose != "" or Hra.s.phase == "sleep" or Escape.active(Hra.s):
		return
	_swing_cd = 0.8
	view.hold("stick")
	view.swing()
	_item_t = 1.1
	for a in Hra.offers():
		if a.id.begins_with("swing") and a.ok():
			Hra.begin(a)
			return

## Jeden krok pohybu a vzhledu; dir = požadovaný směr ve světě (délka 0..1). Testy ho volají přímo.
func step(dt: float, dir: Vector2) -> void:
	var s := Hra.s
	var p: Dictionary = s.player
	if _item_t > 0.0:
		_item_t -= dt
		if _item_t <= 0.0:
			view.hold("")
	if s.phase == "sleep":
		velocity = Vector2.ZERO
		_lie(s)
		return
	view.sleep(false)
	if p.pose == "climb":
		velocity = Vector2.ZERO
		var c: Dictionary = p.climb
		var from: Vector3 = c.from
		var to: Vector3 = c.end
		var start: Vector3 = c.get("start", from)
		var end: Vector3 = c.to
		var k := Climb.advance(s, dt)
		view.climb(k, start, from, to, end, float(c.get("time", Balance.CLIMB_TIME)))
		var high := from if from.y > to.y else to
		var low := to if from.y > to.y else from
		p.yaw = atan2(high.x - low.x, high.z - low.z)
		if k >= 1.0:
			view.place(p.pos, p.yaw)
		return
	if Hra.current:
		if dir.length() > 0.1:
			Hra.cancel_action()
		else:
			velocity = Vector2.ZERO
	var goal := dir.limit_length(1.0) * speed()
	var rate := ACCEL if goal.length() > velocity.length() else BRAKE
	var old := velocity
	velocity = velocity.move_toward(goal, rate * dt)
	var delta := (old + velocity) * 0.5 * dt
	var real := 0.0
	if delta.length() > 0.00001:
		var from: Vector3 = p.pos
		# dlouhé snímky po částech, ať nic neproskočí
		var parts := maxi(1, ceili(delta.length() / 0.12))
		for i in parts:
			var r := Nav.move(s, p.deck, p.pos, delta / parts)
			p.pos = r.pos
			p.deck = r.deck
		real = Vector2(p.pos.x - from.x, p.pos.z - from.z).length() / dt
	if velocity.length() > 0.15:
		p.yaw = lerp_angle(p.yaw, atan2(velocity.x, velocity.y), 1.0 - exp(-TURN * dt))
	view.place(p.pos, lerp_angle(view.rotation.y, p.yaw, 1.0 - exp(-TURN * dt)))
	view.set_motion(real, false)

## Ve spánku leží na své posteli (jinak na místě).
func _lie(s: GameState) -> void:
	var pos: Vector3 = s.player.pos
	var yaw: float = s.player.yaw
	for f in s.items_of("cot"):
		if f.item.data.get("owner", "") in ["player", ""]:
			pos = GameState.item_center(f.deck, f.item) + Vector3(0, 0.34, 0)
			yaw = f.item.rot * -PI / 2
			break
	view.place(pos, yaw)
	view.set_motion(0.0, false)
	view.sleep(true)
