class_name CameraRig
extends Node3D
## Nízká kamera za hráčem (uživatel ji chtěl níž než kap. 3): plynulé sledování s předbíháním, Q/R po 45°, kolečko 6–22 m, tažení prostředním tlačítkem otáčí a sklání.

const FOV := 46.0
const DIST_MIN := 6.0
const DIST_MAX := 22.0
const PITCH_NEAR := 22.0     ## stupně
const PITCH_FAR := 34.0
const TILT_MIN := -10.0      ## ruční sklon tažením prostředním tlačítkem
const TILT_MAX := 24.0
const FOLLOW := 7.0
const LOOKAHEAD := 0.35      ## s chůze
const SPIN := 1.9            ## rad/s při držení

var target_node: Node3D = null
var camera: Camera3D
var yaw := 0.0               ## 0 = kamera na jihu (+z), dívá se k severu
var distance := 12.5
var tilt := 0.0              ## stupně navíc k základnímu sklonu

var _yaw_now := 0.0
var _dist_now := 12.5
var _tilt_now := 0.0
var _focus := Vector3.ZERO
var _free: Variant = null     ## Vector3 = editor si pohled vede sám
var _lead := Vector3.ZERO
var _last := Vector3.INF
var _held := 0.0
var _drag := false
var _shake := 0.0
var _t := 0.0

func _ready() -> void:
	add_to_group("kamera")
	camera = Camera3D.new()
	camera.fov = FOV
	camera.near = 0.2
	camera.far = 220.0
	add_child(camera)
	camera.make_current()
	_apply()

func snap() -> void:
	if target_node:
		_focus = target_node.global_position
		_last = _focus
	_lead = Vector3.ZERO
	_yaw_now = yaw
	_dist_now = distance
	_apply()

## Dočasně sleduje daný bod místo hráče (editor stavění).
func set_focus(pos: Vector3) -> void:
	_free = pos

func clear_focus() -> void:
	_free = null

func shake(k: float) -> void:
	_shake = maxf(_shake, clampf(k, 0.0, 1.0))

func _unhandled_input(e: InputEvent) -> void:
	if e is InputEventMouseButton:
		if e.button_index == MOUSE_BUTTON_MIDDLE:
			_drag = e.pressed
		elif e.pressed and e.button_index == MOUSE_BUTTON_WHEEL_UP:
			distance = clampf(distance - 1.2, DIST_MIN, DIST_MAX)
		elif e.pressed and e.button_index == MOUSE_BUTTON_WHEEL_DOWN:
			distance = clampf(distance + 1.2, DIST_MIN, DIST_MAX)
	elif e is InputEventMouseMotion and _drag:
		yaw -= e.relative.x * 0.006
		tilt = clampf(tilt + e.relative.y * 0.12, TILT_MIN, TILT_MAX)

func _process(dt: float) -> void:
	for s in [["cam_left", -1.0], ["cam_right", 1.0]]:
		if not InputMap.has_action(s[0]):
			continue
		if Input.is_action_just_pressed(s[0]):
			yaw += float(s[1]) * PI / 4
			_held = 0.0
		elif Input.is_action_pressed(s[0]):
			_held += dt
			if _held > 0.3:
				yaw += float(s[1]) * SPIN * dt
	update(dt)

func update(dt: float) -> void:
	_t += dt
	_yaw_now = lerp_angle(_yaw_now, yaw, 1.0 - exp(-9.0 * dt))
	_tilt_now = lerpf(_tilt_now, tilt, 1.0 - exp(-10.0 * dt))
	_dist_now = lerpf(_dist_now, distance, 1.0 - exp(-8.0 * dt))
	if _free != null:
		_focus = _focus.lerp(_free, 1.0 - exp(-FOLLOW * dt))
		_last = Vector3.INF
	elif target_node and dt > 0.0:
		var p := target_node.global_position
		var vel := Vector3.ZERO
		if _last.is_finite() and p.distance_to(_last) < 2.0:
			vel = (p - _last) / dt
		_last = p
		vel.y = 0.0
		_lead = _lead.lerp(vel.limit_length(5.0) * LOOKAHEAD, 1.0 - exp(-2.5 * dt))
		var goal := p + _lead
		var flat := 1.0 - exp(-FOLLOW * dt)
		_focus.x = lerpf(_focus.x, goal.x, flat)
		_focus.z = lerpf(_focus.z, goal.z, flat)
		_focus.y = lerpf(_focus.y, goal.y, 1.0 - exp(-3.5 * dt)) # výška plošiny se mění pozvolna
	_shake = maxf(0.0, _shake - dt * 2.2)
	_apply()

func _apply() -> void:
	if camera == null:
		return
	var pitch := deg_to_rad(lerpf(PITCH_NEAR, PITCH_FAR, inverse_lerp(DIST_MIN, DIST_MAX, _dist_now)) + _tilt_now)
	var back := Vector3(sin(_yaw_now) * cos(pitch), sin(pitch), cos(_yaw_now) * cos(pitch))
	var look := _focus + Vector3(0, 1.3, 0)
	var pos := look + back * _dist_now
	pos.y = maxf(pos.y, 0.6)
	camera.global_position = pos
	camera.look_at(look, Vector3.UP)
	if _shake > 0.0:
		var a := _shake * _shake * 0.12
		camera.global_position += camera.global_basis.x * sin(_t * 47.0) * a + camera.global_basis.y * sin(_t * 61.0 + 1.7) * a
