class_name CharacterView
extends Node3D
## Živá postava: model z assets/people, sdílené klipy (PeopleAnim), prolínání AnimationTree a úpravy PoseMod.
## Poloha = pata postavy, yaw = rotation.y (0 = čelem k +z).

const SCALE := 0.86
const APPROACH := 0.13         ## podíl lezení na dojití k žebříku (a stejně na odstoupení)
const LAYER := 1 << 2          ## postavy: kontaktní stín na ně nepromítá
const HOLDS: Array[String] = ["", "log", "planks", "sack", "axe", "stick", "lantern", "bucket", "saw"]
## nástroj, který se při práci objeví v ruce sám (když postava nic nenese)
const TOOLS := {"hammer": "hammer", "chop": "axe"}
const SWING_BONES: Array[String] = ["spine_01", "spine_02", "spine_03", "neck_01", "head", "clavicle_l", "upperarm_l", "lowerarm_l", "hand_l", "clavicle_r", "upperarm_r", "lowerarm_r", "hand_r"]
## model, tint a barva vlasů (lineární), skryté doplňky, držení těla
const WHO := {
	"player": {"model": "hrdina", "seed": 0.5, "slouch": 0.0, "arms": 0.0},
	"marta": {"model": "marta", "seed": 0.2, "slouch": 0.01, "arms": -0.01},
	"jirka": {"model": "drevorubec", "tint": [0.86, 0.92, 0.8], "seed": 0.13, "slouch": 0.02, "arms": 0.05},
	"bohous": {"model": "drevorubec", "tint": [1.18, 0.98, 0.72], "hair": [0.62, 0.5, 0.42], "hide": ["beanie"], "seed": 0.42, "slouch": 0.07, "arms": 0.06},
	"hruby": {"model": "starsi", "tint": [1.12, 1.05, 0.92], "hide": ["scarf"], "seed": 0.58, "slouch": 0.03, "arms": -0.01},
	"obchodnik": {"model": "starsi", "tint": [1.05, 0.72, 0.52], "seed": 0.77, "slouch": 0.06, "arms": 0.02},
	"ota": {"model": "hrdina", "tint": [0.72, 0.84, 1.05], "hair": [0.5, 0.5, 0.55], "hide": ["scarf"], "seed": 0.91, "slouch": 0.05, "arms": 0.03},
	"tomas": {"model": "mladik", "seed": 0.29, "slouch": 0.08, "arms": -0.02},
	"vera": {"model": "babicka", "tint": [1.02, 0.86, 0.8], "seed": 0.36, "slouch": 0.13, "arms": 0.02},
	"ruzena": {"model": "babicka", "tint": [0.86, 0.92, 0.74], "hair": [0.8, 0.72, 0.62], "hide": ["scarf"], "seed": 0.64, "slouch": 0.09, "arms": 0.03},
	"lenka": {"model": "stoparka", "seed": 0.83, "slouch": -0.01, "arms": -0.01},
	"kaja": {"model": "dite", "seed": 0.05, "slouch": -0.02, "arms": 0.0},
	"infected": {"model": "nakazeny", "seed": 0.5, "slouch": 0.08, "arms": 0.02, "zombie": true},
}
## délka dvojkroku (násobky výšky kyčlí) → podíl klusu; sekund na cyklus podle rychlosti
const STRIDE_MIX := [[1.5, 0.0], [1.69, 0.1], [1.92, 0.2], [2.3, 0.3], [2.81, 0.4], [3.46, 0.5], [4.26, 0.6], [5.5, 0.8], [6.2, 1.0]]
const CYCLE := [[0.4, 1.5], [1.05, 1.22], [1.9, 0.92], [3.0, 0.78], [4.0, 0.7], [5.5, 0.62]]

static var _materials := {}
static var _shadows := {}     ## model a skryté doplňky → sloučená síť pro stín

var who := ""
var info: Dictionary
var skeleton: Skeleton3D
var tree: AnimationTree
var mod: PoseMod
var state := ""              ## právě hrající stav stromu
var manual := false          ## čas posouvá jen advance() (snímky a testy)

var _pivot: Node3D
var _model: Node3D
var _library: AnimationLibrary
var _clip := "idle"
var _speed := 0.0
var _carrying := false
var _held := ""
var _shown := ""             ## co je právě v rukou (i samočinný nástroj)
var _sleeping := false
var _climbing := false
var _climb_yaw := 0.0          ## natočení, ze kterého se postava k žebříku otočila
var _sawing := false
var _pack: Node3D = null
var _screen: VisibleOnScreenNotifier3D
var _owed := 0.0              ## čas nepřehraný, dokud postava není v záběru
var _contact: Decal
static var _blob: GradientTexture2D

static func create(p_who: String) -> CharacterView:
	var v := CharacterView.new()
	v._setup(p_who)
	return v

func _setup(p_who: String) -> void:
	who = p_who
	var key := who.get_slice(":", 0)
	info = WHO.get(key, WHO["player"]).duplicate()
	if key == "infected":
		info.seed = fmod(0.13 + 0.61803 * float(who.get_slice(":", 1).to_int()), 1.0)
	name = who.replace(":", "_")
	_pivot = Node3D.new()
	add_child(_pivot)
	_model = (load("res://assets/people/%s.glb" % info.model) as PackedScene).instantiate()
	_model.scale = Vector3.ONE * SCALE
	_pivot.add_child(_model)
	skeleton = _model.find_children("*", "Skeleton3D", true, false)[0]
	_dress()
	_library = PeopleAnim.library(info.model, skeleton, String(_model.get_path_to(skeleton)))
	var player := AnimationPlayer.new()
	player.name = "Anim"
	_model.add_child(player)
	player.add_animation_library("", _library)
	tree = AnimationTree.new()
	tree.name = "Tree"
	_model.add_child(tree)
	tree.anim_player = NodePath("../Anim")
	tree.tree_root = _build_tree()
	# čas posouváme sami po malých krocích: při velkém skoku (záseknutí) AnimationTree sečte prolínané pózy
	tree.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	tree.active = true
	mod = PoseMod.new()
	mod.rig = PeopleAnim.rig(info.model, skeleton)
	mod.trait_data = info
	mod.zombie = info.get("zombie", false)
	skeleton.add_child(mod)
	_screen = VisibleOnScreenNotifier3D.new()
	_screen.aabb = AABB(Vector3(-1.2, -0.2, -1.2), Vector3(2.4, 2.4, 2.4))
	add_child(_screen)
	_build_contact()

func _ready() -> void:
	_apply_state(true)
	_step(float(info.seed) * 2.5)

func _process(dt: float) -> void:
	if manual:
		return
	_owed += dt
	# mimo záběr se póza obnovuje jen občas (hrubě i kvůli stínu)
	if _screen.is_on_screen() or _owed >= 0.25:
		_step(minf(_owed, 0.3))
		_owed = 0.0

func _step(dt: float) -> void:
	while dt > 0.033:
		tree.advance(0.033)
		dt -= 0.033
	tree.advance(dt)
	mod.swinging = tree.get("parameters/swing/active")

func _node(anim: String) -> AnimationNodeAnimation:
	var n := AnimationNodeAnimation.new()
	n.animation = anim
	return n

func _build_tree() -> AnimationNodeBlendTree:
	var bt := AnimationNodeBlendTree.new()
	var zombie: bool = info.get("zombie", false)
	bt.add_node("walk", _node("zwalk" if zombie else "walk"))
	bt.add_node("jog", _node("jog"))
	bt.add_node("gait", AnimationNodeBlend2.new())
	bt.connect_node("gait", 0, "walk")
	bt.connect_node("gait", 1, "jog")
	bt.add_node("gait_ts", AnimationNodeTimeScale.new())
	bt.connect_node("gait_ts", 0, "gait")
	var tr := AnimationNodeTransition.new()
	tr.xfade_time = 0.25
	var names: Array[String] = ["gait"]
	names.append_array(PeopleAnim.CLIPS)
	names.append_array(PeopleAnim.EXTRA)
	bt.add_node("state", tr)
	for i in names.size():
		var n := names[i]
		tr.add_input(n)
		tr.set_input_reset(i, n in PeopleAnim.ONCE)
		if n == "gait":
			bt.connect_node("state", i, "gait_ts")
		else:
			bt.add_node("c_" + n, _node(n))
			bt.connect_node("state", i, "c_" + n)
	var shot := AnimationNodeOneShot.new()
	shot.fadein_time = 0.08
	shot.fadeout_time = 0.25
	shot.filter_enabled = true
	var path := String(_model.get_path_to(skeleton))
	for b in SWING_BONES:
		shot.set_filter_path(NodePath("%s:%s" % [path, b]), true)
	bt.add_node("swing", shot)
	bt.add_node("swing_anim", _node("swing"))
	bt.add_node("swing_ts", AnimationNodeTimeScale.new())
	bt.connect_node("swing_ts", 0, "swing_anim")
	bt.connect_node("swing", 0, "state")
	bt.connect_node("swing", 1, "swing_ts")
	bt.connect_node("output", 0, "swing")
	return bt

# --- vzhled ---
func _dress() -> void:
	for mi: MeshInstance3D in skeleton.find_children("*", "MeshInstance3D", true, false):
		var src := mi.mesh.surface_get_material(0) as BaseMaterial3D
		if src == null:
			continue
		var n := src.resource_name
		var hidden := false
		for h: String in info.get("hide", []):
			if n.contains("." + h) or (h == "scarf" and n.contains("scarf")):
				hidden = true
		if hidden:
			mi.visible = false
			continue
		if n.contains(".extra.pack"):
			_pack = mi
		var key := "%s|%s" % [info.model, who.get_slice(":", 0)] + "|" + n
		if not _materials.has(key):
			_materials[key] = _material(src, n)
		mi.set_surface_override_material(0, _materials[key])
		if n.contains(".brow.") or n.contains(".eye."):
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		mi.extra_cull_margin = 0.6
	_shadow_proxy()
	for mi: MeshInstance3D in skeleton.find_children("*", "MeshInstance3D", true, false):
		mi.layers = LAYER

## Měkký tmavý stín pod chodidly, ať postava stojí na zemi i tam, kam slunce ani oheň nedosáhnou.
func _build_contact() -> void:
	if _blob == null:
		var g := Gradient.new()
		g.offsets = PackedFloat32Array([0.0, 0.45, 1.0])
		g.colors = PackedColorArray([Color(0, 0, 0, 0.62), Color(0, 0, 0, 0.34), Color(0, 0, 0, 0.0)])
		_blob = GradientTexture2D.new()
		_blob.width = 64
		_blob.height = 64
		_blob.fill = GradientTexture2D.FILL_RADIAL
		_blob.fill_from = Vector2(0.5, 0.5)
		_blob.fill_to = Vector2(0.5, 0.0)
		_blob.gradient = g
	_contact = Decal.new()
	_contact.name = "Kontakt"
	_contact.size = Vector3(0.78, 0.5, 0.78)
	_contact.texture_albedo = _blob
	_contact.cull_mask = 0xFFFFF & ~LAYER
	_contact.upper_fade = 0.6
	_contact.lower_fade = 0.6
	_contact.distance_fade_enabled = true
	_contact.distance_fade_begin = 30.0
	add_child(_contact)

## Celá postava vrhá jeden stín z jedné sítě (jinak by každý oheň kreslil každý kus oděvu zvlášť).
func _shadow_proxy() -> void:
	var parts: Array[MeshInstance3D] = []
	for mi: MeshInstance3D in skeleton.find_children("*", "MeshInstance3D", true, false):
		if mi.visible and mi.cast_shadow != GeometryInstance3D.SHADOW_CASTING_SETTING_OFF:
			parts.append(mi)
	if parts.is_empty():
		return
	var key := "%s|%s" % [info.model, info.get("hide", [])]
	if not _shadows.has(key):
		var verts := PackedVector3Array()
		var bones := PackedInt32Array()
		var weights := PackedFloat32Array()
		var idx := PackedInt32Array()
		for mi in parts:
			var arr := mi.mesh.surface_get_arrays(0)
			var base := verts.size()
			verts.append_array(arr[Mesh.ARRAY_VERTEX])
			bones.append_array(arr[Mesh.ARRAY_BONES])
			weights.append_array(arr[Mesh.ARRAY_WEIGHTS])
			for i: int in arr[Mesh.ARRAY_INDEX]:
				idx.append(base + i)
		var out := []
		out.resize(Mesh.ARRAY_MAX)
		out[Mesh.ARRAY_VERTEX] = verts
		out[Mesh.ARRAY_BONES] = bones
		out[Mesh.ARRAY_WEIGHTS] = weights
		out[Mesh.ARRAY_INDEX] = idx
		var mesh := ArrayMesh.new()
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, out)
		_shadows[key] = mesh
	var proxy := MeshInstance3D.new()
	proxy.name = "Stin"
	proxy.mesh = _shadows[key]
	proxy.skin = parts[0].skin
	proxy.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_SHADOWS_ONLY
	proxy.extra_cull_margin = 0.6
	parts[0].get_parent().add_child(proxy)
	proxy.skeleton = parts[0].skeleton
	for mi in parts:
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
func _material(src: BaseMaterial3D, n: String) -> BaseMaterial3D:
	var m := src.duplicate() as BaseMaterial3D
	var hair := n.contains(".hair.") or n.contains(".brow.")
	var zombie: bool = info.get("zombie", false)
	if n.contains(".skin."):
		m.subsurf_scatter_enabled = true
		m.subsurf_scatter_strength = 0.22
		m.subsurf_scatter_skin_mode = true
		m.roughness = 0.62
		m.metallic_specular = 0.35
		m.rim_enabled = true
		m.rim = 0.12
		m.rim_tint = 0.7
		if zombie:
			# sinalá šedozelená pleť se skvrnami a podlitinami
			m.albedo_color = Color(0.52, 0.55, 0.5)
			m.detail_enabled = true
			m.detail_blend_mode = BaseMaterial3D.BLEND_MODE_MUL
			m.detail_albedo = _blotches()
			m.uv2_scale = Vector3(1, 1, 1)
			m.detail_uv_layer = BaseMaterial3D.DETAIL_UV_1
			m.roughness = 0.5
			m.subsurf_scatter_strength = 0.05
			m.rim = 0.05
	elif n.contains(".cloth.") or n.contains(".extra."):
		if info.has("tint") and n.contains(".cloth."):
			var t: Array = info.tint
			m.albedo_color = Color(t[0], t[1], t[2]).linear_to_srgb()
		if zombie:
			m.albedo_color = Color(0.62, 0.6, 0.52).linear_to_srgb()
		m.rim_enabled = true
		m.rim = 0.22
		m.rim_tint = 0.6
		if m.normal_enabled:
			m.normal_scale = 1.25
		m.cull_mode = BaseMaterial3D.CULL_DISABLED
	elif hair:
		if info.has("hair"):
			var t: Array = info.hair
			m.albedo_color = Color(t[0], t[1], t[2]).linear_to_srgb()
		# pevný ořez alfy: prameny neblikají a vrhají správný stín
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
		m.alpha_scissor_threshold = 0.4
		m.cull_mode = BaseMaterial3D.CULL_DISABLED
		m.roughness = 0.75
		m.metallic_specular = 0.25
	return m

static var _sick: NoiseTexture2D

## Skvrny nemocné kůže: většinou čistá, místy fialové a hnědé fleky.
static func _blotches() -> NoiseTexture2D:
	if _sick == null:
		var n := FastNoiseLite.new()
		n.seed = 41
		n.frequency = 0.035
		n.fractal_octaves = 4
		var g := Gradient.new()
		g.offsets = PackedFloat32Array([0.0, 0.36, 0.52, 1.0])
		g.colors = PackedColorArray([Color(0.42, 0.28, 0.4), Color(0.6, 0.5, 0.52), Color(0.95, 0.97, 0.9), Color(1.0, 1.0, 0.95)])
		_sick = NoiseTexture2D.new()
		_sick.width = 256
		_sick.height = 256
		_sick.noise = n
		_sick.color_ramp = g
	return _sick

# --- API ---
## Klip, který hraje, když postava nejde.
func play(clip: String) -> void:
	_sawing = clip == "saw"
	var c := clip if _library.has_animation(clip) else "idle"
	if c == "idle" and mod.zombie:
		c = "zidle"
	if c == "swing":
		swing()
		return
	_clip = c
	_apply_state()
	_update_item()

## Kde je kláda na kozlíku: vodorovná vzdálenost před postavou a výška její osy (m).
func saw_at(distance: float, height: float) -> void:
	mod.saw_d = distance / SCALE
	mod.saw_h = height / SCALE

func sawing() -> bool:
	return _sawing and state == "idle"

## Jednorázový úder horní půlkou těla (dá se i za chůze).
func swing() -> void:
	tree.set("parameters/swing_ts/scale", 1.8)
	tree.set("parameters/swing/request", AnimationNodeOneShot.ONE_SHOT_REQUEST_FIRE)

## speed = skutečná vodorovná rychlost (m/s); podle ní se volí délka kroku a tempo, nohy nekloužou.
func set_motion(speed: float, carrying: bool) -> void:
	_speed = speed
	_carrying = carrying
	_gait()
	_apply_state()
	_update_item()

func _gait() -> void:
	var speed := _speed
	if speed > 0.08:
		var hip: float = mod.rig.hip * SCALE
		var v := speed / hip                      # výšek kyčlí za sekundu
		var cycle := _ramp(v * 0.93, CYCLE)
		var k := _ramp(v * cycle, STRIDE_MIX)
		var stride: float
		if mod.zombie:
			k = 0.0
			stride = PeopleAnim.STRIDE.zwalk
		else:
			var walk: float = PeopleAnim.STRIDE.walk
			stride = maxf(v * cycle, walk * 0.55)
		tree.set("parameters/gait/blend_amount", k)
		tree.set("parameters/gait_ts/scale", v / stride)

static func _ramp(x: float, pts: Array) -> float:
	if x <= pts[0][0]:
		return pts[0][1]
	for i in range(1, pts.size()):
		if x <= pts[i][0]:
			return lerpf(pts[i - 1][1], pts[i][1], (x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]))
	return pts[pts.size() - 1][1]

func _apply_state(force := false) -> void:
	var want := _clip
	if _sleeping:
		want = "lie"
	elif _climbing and _speed <= 0.08:
		want = "idle"
	elif _speed > 0.08:
		want = "gait"
	elif want == "idle" and mod.zombie:
		want = "zidle"
	mod.still_w = 1.0 if want in ["idle", "sit", "sit_ground", "fold"] else 0.0
	if want == state and not force:
		return
	state = want
	tree.set("parameters/state/transition_request", want)
	_update_item()

func place(pos: Vector3, yaw: float) -> void:
	position = pos
	rotation.y = yaw
	if _climbing:
		_climbing = false
		_contact.visible = not _sleeping
		mod.climb_w = 0.0
		_apply_state()

## Výstup nebo sestup po žebříku, k = 0..1 celé doby time. start a end = kde postava stála a kde bude stát,
## from a to = paty na koncích žebříku. Nejdřív dojde k žebříku, pak leze po skutečných příčkách a nakonec odstoupí.
func climb(k: float, start: Vector3, from: Vector3, to: Vector3, end: Vector3, time: float) -> void:
	var up := to.y > from.y
	var low := from if up else to
	var high := to if up else from
	var H := high.y - low.y
	if H < 0.01:
		return
	var flat := Vector2(high.x - low.x, high.z - low.z)
	var dir := Vector3(flat.x, 0, flat.y).normalized() if flat.length() > 0.05 else Vector3(0, 0, 1).rotated(Vector3.UP, rotation.y)
	var slope := flat.length() / H
	var gap := dir * PoseMod.LADDER_GAP * SCALE
	if not _climbing:
		_climb_yaw = rotation.y
	_climbing = true
	_contact.visible = false
	var walk := 0.0
	var v := clampf((k - APPROACH) / (1.0 - 2.0 * APPROACH), 0.0, 1.0)
	if k < APPROACH or k > 1.0 - APPROACH:
		# chůze k žebříku a od něj: chodidla na zemi nebo na palubě
		var foot := (from if k < APPROACH else to) - gap
		var a := start if k < APPROACH else foot
		var b := foot if k < APPROACH else end
		var t := k / APPROACH if k < APPROACH else (k - 1.0 + APPROACH) / APPROACH
		position = a.lerp(b, t)
		walk = clampf(Vector2(b.x - a.x, b.z - a.z).length() / (APPROACH * time), 0.0, 2.2)
	else:
		var Y := H * lerpf(v, smoothstep(0.0, 1.0, v), 0.3)
		if not up:
			Y = H - Y
		position = low - gap + dir * slope * Y + Vector3(0, Y, 0)
		mod.climb_y = Y / SCALE
	rotation.y = lerp_angle(_climb_yaw, atan2(dir.x, dir.z), smoothstep(0.0, APPROACH, k))
	mod.climb_w = smoothstep(0.0, 0.09, v) * (1.0 - smoothstep(0.91, 1.0, v))
	mod.climb_slope = slope
	mod.climb_top = H / SCALE
	mod.climb_rung = H / Balance.rungs(H) / SCALE
	_speed = walk
	_gait()
	_apply_state()

func hold(item: String) -> void:
	if item == _held or not HOLDS.has(item):
		return
	_held = item
	_update_item()

func _update_item() -> void:
	mod.cradle = _carrying and _held == ""
	var item: String = "saw" if _sawing and state == "idle" else _held if _held != "" else TOOLS.get(state, "")
	if item == _shown:
		return
	_shown = item
	if mod.item_node:
		mod.item_node.queue_free()
		mod.item_node = null
	mod.item = item
	if item != "":
		mod.item_node = PeopleItems.make(item)
		mod.item_node.visible = false
		skeleton.add_child(mod.item_node)

func held() -> String:
	return _held

## Leh na zádech; pos z place() je střed lůžka, hlava míří proti směru yaw.
func sleep(on: bool) -> void:
	if on == _sleeping:
		return
	_sleeping = on
	_contact.visible = not on
	var h := head_height()
	_pivot.rotation.x = -PI / 2 if on else 0.0
	_pivot.position = Vector3(0, 0.12, h * 0.5) if on else Vector3.ZERO
	if _pack:
		_pack.visible = not on
	_apply_state()

func sit(kind: String) -> void:
	play("sit_ground" if kind == "zem" else "sit")

## Natočí hlavu k místu ve světě; look_at_point(Vector3.INF) pohled uvolní.
func look_at_point(point: Vector3) -> void:
	mod.look_on = point.is_finite()
	if mod.look_on and is_inside_tree():
		mod.look_point = skeleton.global_transform.affine_inverse() * point

## Výška temene nad zemí (m), pro popisky a bubliny.
func head_height() -> float:
	return ((mod.rig.head[5] as Vector3).y + 0.17) * SCALE

## Ruční posun času (snímky a testy).
func advance(dt: float) -> void:
	manual = true
	mod.snap = true
	_step(dt)
