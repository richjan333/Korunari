class_name PoseMod
extends SkeletonModifier3D
## Úpravy nad přehrávaným klipem: dýchání a držení těla, pohled hlavy, ruce na předmětu, sevření prstů a lezení po žebříku.
## Vše v prostoru kostry (= prostor modelu: +z vpřed, +x vlevo, y nahoru).

const LADDER_GAP := 0.33     ## vzdálenost roviny žebříku před postavou (jednotky modelu)

var rig: Dictionary
var trait_data := {"seed": 0.5, "slouch": 0.0, "arms": 0.0}
var zombie := false
var look_on := false
var look_point := Vector3.ZERO       ## prostor kostry
var item := ""
var item_node: Node3D = null
var cradle := false                  ## náruč bez předmětu (nese něco)
var climb_w := 0.0
var climb_y := 0.0                   ## výška chodidel nad patou žebříku (jednotky modelu)
var climb_slope := 0.19
var climb_rung := 0.4                ## rozteč příček (jednotky modelu)
var saw_d := 0.58                    ## osa klády před postavou a její výška (jednotky modelu)
var saw_h := 0.77
var climb_top := 10.0                ## výška horního konce (jednotky modelu)
var still_w := 1.0                   ## 0 při chůzi a zvláštních klipech
var swinging := false         ## právě běží úder
var snap := false                    ## okamžitě (snímky, testy)

var _clock := 0.0
var _hold_w := 0.0
var _look := Vector2.ZERO

func _process_modification_with_delta(delta: float) -> void:
	var sk := get_skeleton()
	if sk == null or rig.is_empty():
		return
	_clock += delta
	_body(sk)
	_head(sk, delta)
	var grip := [0.0, 0.0]
	_hands(sk, delta, grip)
	if climb_w > 0.001:
		_climb(sk, grip)
	for f: Dictionary in rig.fingers:
		var g: float = grip[0 if f.side == "l" else 1]
		if g > 0.01:
			sk.set_bone_pose_rotation(f.bone, PeopleAnim.finger_pose(f, g))
	_place_item(sk)

# --- pomocné: otočení a IK v prostoru kostry ---
func _b(n: String) -> int:
	return rig.bone[PeopleAnim.NAMES.find(n)]

func _turn(sk: Skeleton3D, bone: int, q: Quaternion) -> void:
	var g := sk.get_bone_global_pose(bone).basis.get_rotation_quaternion()
	var p := sk.get_bone_global_pose(sk.get_bone_parent(bone)).basis.get_rotation_quaternion()
	sk.set_bone_pose_rotation(bone, (p.inverse() * q * g).normalized())

func _rot(sk: Skeleton3D, n: String, euler: Vector3) -> void:
	_turn(sk, _b(n), Quaternion(Basis.from_euler(euler, EULER_ORDER_YXZ)))

func _at(sk: Skeleton3D, bone: int) -> Vector3:
	return sk.get_bone_global_pose(bone).origin

## Dvoukostové IK: kořen (paže/stehno), střed, konec; pole = kam míří loket/koleno.
func _ik(sk: Skeleton3D, a: String, b: String, c: String, target: Vector3, pole: Vector3, w: float) -> void:
	var ia := _b(a)
	var ib := _b(b)
	var ic := _b(c)
	var pa := _at(sk, ia)
	var l1 := _at(sk, ib).distance_to(pa)
	var l2 := _at(sk, ic).distance_to(_at(sk, ib))
	var goal := _at(sk, ic).lerp(target, w)
	var v := goal - pa
	var d := clampf(v.length(), absf(l1 - l2) + 0.01, (l1 + l2) * 0.985)
	v = v.normalized()
	var ca := clampf((l1 * l1 + d * d - l2 * l2) / (2.0 * l1 * d), -1.0, 1.0)
	var old := _at(sk, ib) - pa
	var bend := (old - v * old.dot(v)).normalized().lerp((pole - v * pole.dot(v)).normalized(), w).normalized()
	var elbow := v * ca * l1 + bend * sqrt(1.0 - ca * ca) * l1
	_turn(sk, ia, Quaternion((_at(sk, ib) - pa).normalized(), elbow.normalized()))
	var cur := (_at(sk, ic) - _at(sk, ib)).normalized()
	_turn(sk, ib, Quaternion(cur, (pa + v * d - _at(sk, ib)).normalized()))

## Dlaň: prsty míří aim, linie kloubů (ukazováček → malíček) míří knuckle.
func _hand(sk: Skeleton3D, s: String, aim: Vector3, knuckle: Vector3, w: float) -> void:
	var i := PeopleAnim.NAMES.find("hand_" + s)
	var bone: int = rig.bone[i]
	var m := PeopleAnim._basis(aim, knuckle) * PeopleAnim._basis(PeopleAnim.HAND_MID[s], PeopleAnim.HAND_KNUCKLE[s]).transposed()
	var want: Quaternion = m.get_rotation_quaternion() * (rig.AW[i] as Quaternion)
	var g := sk.get_bone_global_pose(bone).basis.get_rotation_quaternion()
	var p := sk.get_bone_global_pose(sk.get_bone_parent(bone)).basis.get_rotation_quaternion()
	sk.set_bone_pose_rotation(bone, (p.inverse() * g.slerp(want.normalized(), w)).normalized())

# --- vrstvy ---
func _body(sk: Skeleton3D) -> void:
	var seed_v: float = trait_data.get("seed", 0.5)
	var br := sin(_clock * 1.65 + seed_v * 9.0)
	var sl: float = trait_data.get("slouch", 0.0)
	var arms: float = trait_data.get("arms", 0.0)
	_rot(sk, "spine_01", Vector3(sl * 0.5, 0, 0))
	_rot(sk, "spine_02", Vector3(sl * 0.5, 0, 0))
	_rot(sk, "spine_03", Vector3(0.014 * br, 0, 0))
	_rot(sk, "neck_01", Vector3(sl * 0.6 - sl * 0.9 * 0.4, 0, 0))
	_rot(sk, "head", Vector3(-sl * 0.9, 0, 0))
	_rot(sk, "clavicle_l", Vector3(0, 0, 0.016 * br))
	_rot(sk, "clavicle_r", Vector3(0, 0, -0.016 * br))
	if absf(arms) > 0.001:
		_rot(sk, "upperarm_l", Vector3(0, 0, arms))
		_rot(sk, "upperarm_r", Vector3(0, 0, -arms))
	if zombie:
		var q := seed_v * 6.0
		_rot(sk, "spine_01", Vector3(0.12, 0, 0))
		_rot(sk, "spine_02", Vector3(0, 0, 0.1 * sin(_clock * 1.25 + q)))
		_rot(sk, "head", Vector3(0.18, 0, 0.28 * sin(_clock * 0.8 + q)))
		_rot(sk, "upperarm_l", Vector3(-0.35 - 0.12 * sin(_clock * 1.9 + q), 0, 0))
		_rot(sk, "upperarm_r", Vector3(-0.15, 0, 0))

func _head(sk: Skeleton3D, delta: float) -> void:
	var goal := Vector2.ZERO
	if look_on and climb_w < 0.5:
		var v := look_point - _at(sk, _b("head"))
		var yaw := atan2(v.x, v.z)
		if absf(yaw) < 2.2:
			goal = Vector2(clampf(yaw, -1.1, 1.1), clampf(-atan2(v.y, Vector2(v.x, v.z).length()), -0.45, 0.5))
	elif still_w > 0.5:
		var seed_v: float = trait_data.get("seed", 0.5)
		goal.x = 0.35 * sin(_clock * 0.37 + seed_v * 20.0) * maxf(0.0, sin(_clock * 0.23 + seed_v * 11.0))
	_look = goal if snap else _look.lerp(goal, 1.0 - exp(-delta * 4.0))
	if _look.length() > 0.001:
		_rot(sk, "neck_01", Vector3(_look.y * 0.4, _look.x * 0.4, 0))
		_rot(sk, "head", Vector3(_look.y * 0.6, _look.x * 0.6, 0))

## Výška kyčlí proti klidové póze (ruce na předmětu se houpou s tělem).
func _up(sk: Skeleton3D) -> float:
	return _at(sk, _b("pelvis")).y - (rig.head[0] as Vector3).y

func _hands(sk: Skeleton3D, delta: float, grip: Array) -> void:
	var on := (item != "" or cradle) and climb_w < 0.5
	_hold_w = (1.0 if on else 0.0) if snap else move_toward(_hold_w, 1.0 if on else 0.0, delta * 4.0)
	var w := smoothstep(0.0, 1.0, _hold_w)
	if w < 0.002:
		return
	# rozměry rukou se řídí postavou (dítě má vše menší a níž)
	var k: float = (rig.head[5] as Vector3).y / 1.6
	var up := _up(sk)
	var kind := item if item != "" else "sack"
	match kind:
		"planks", "sack":
			var y := (1.0 if kind == "sack" else 0.98) * k + up
			for s in [["l", 1.0], ["r", -1.0]]:
				var side: String = s[0]
				var sg: float = s[1]
				_ik(sk, "upperarm_" + side, "lowerarm_" + side, "hand_" + side, Vector3(sg * (0.22 if kind == "planks" else 0.18) * k, y, 0.3 * k), Vector3(sg * 0.6, -1, -0.4), w)
				_hand(sk, side, Vector3(-sg * 0.35, 0.05, 1), Vector3(-sg * 0.9, 0.1, -0.4), w * 0.85)
			grip[0] = 0.4 * w
			grip[1] = 0.4 * w
		"log":
			_ik(sk, "upperarm_r", "lowerarm_r", "hand_r", Vector3(-0.23 * k, 1.47 * k + up, 0.27 * k), Vector3(-0.9, -0.7, 0.1), w)
			_hand(sk, "r", Vector3(0.45, 0.85, 0.1), Vector3(0, -0.15, 1), w)
			grip[1] = 0.6 * w
		"saw": _saw(sk, w, grip)
		"lantern":
			_ik(sk, "upperarm_r", "lowerarm_r", "hand_r", Vector3(-0.27 * k, 1.02 * k + up, 0.27 * k), Vector3(-0.8, -0.7, -0.4), w)
			_hand(sk, "r", Vector3(0.15, -0.1, 1), Vector3(0, -1, -0.1), w)
			grip[1] = 0.9 * w
		"bucket":
			_ik(sk, "upperarm_r", "lowerarm_r", "hand_r", Vector3(-0.31 * k, 0.84 * k + up, 0.05), Vector3(-0.5, -0.2, -1), w)
			grip[1] = 0.95 * w
		_:
			grip[1] = w

## Řezání: nakročený postoj, trup nad kládou, pravá táhne pilu tam a zpět, levá kládu drží.
func _saw(sk: Skeleton3D, w: float, grip: Array) -> void:
	var c := _stroke()
	var pelvis := _b("pelvis")
	var rest: Vector3 = rig.head[0]
	var parent := sk.get_bone_global_pose(sk.get_bone_parent(pelvis))
	sk.set_bone_pose_position(pelvis, parent.affine_inverse() * _at(sk, pelvis).lerp(Vector3(0, rest.y - 0.07, rest.z - 0.08 + c * 0.35), w))
	_rot(sk, "spine_01", Vector3((0.26 + c * 0.5) * w, 0, 0))
	_rot(sk, "spine_02", Vector3((0.16 + c * 0.5) * w, 0.9 * c * w, 0))
	_rot(sk, "spine_03", Vector3(0.1 * w, 1.1 * c * w, 0))
	_rot(sk, "head", Vector3(0.12 * w, -1.6 * c * w, 0))
	for f in [["l", 0.14, 0.17], ["r", -0.16, -0.3]]:
		var side: String = f[0]
		var ankle: float = (rig.head[PeopleAnim.NAMES.find("foot_" + side)] as Vector3).y
		_ik(sk, "thigh_" + side, "calf_" + side, "foot_" + side, Vector3(f[1], ankle, f[2]), Vector3(float(f[1]) * 1.5, 0, 1), w)
		_foot_flat(sk, side, w, 0.0)
	var at := _saw_center()
	_ik(sk, "upperarm_r", "lowerarm_r", "hand_r", at + Vector3(0.0, 0.05, -SAW_HANDLE - 0.06), Vector3(-0.7, 0.1, -1), w)
	_hand(sk, "r", Vector3(0.05, -0.15, 1), Vector3(0, -1, -0.15), w)
	_ik(sk, "upperarm_l", "lowerarm_l", "hand_l", Vector3(0.21, saw_h + 0.16, saw_d - 0.07), Vector3(0.8, 0.2, -0.6), w)
	_hand(sk, "l", Vector3(-0.1, -0.3, 1), Vector3(1, 0, 0), w)
	grip[0] = 0.45 * w
	grip[1] = 0.95 * w

const SAW_HANDLE := 0.37            ## držadlo pily od jejího středu (jednotky modelu)

## Tah pily: posun vpřed a vzad, na krajích chvilku postojí.
func _stroke() -> float:
	return 0.115 * sin(_clock * 6.4 + 0.25 * sin(_clock * 12.8))

func _saw_center() -> Vector3:
	return Vector3(-0.05, saw_h + 0.075, saw_d + 0.03 + _stroke())

func _place_item(sk: Skeleton3D) -> void:
	if item_node == null:
		return
	var w := _hold_w
	item_node.visible = w > 0.5
	if not item_node.visible:
		return
	var k: float = (rig.head[5] as Vector3).y / 1.6
	var up := _up(sk)
	match item:
		"planks":
			item_node.transform = Transform3D(Basis(Vector3.BACK, 0.03), Vector3(0, 1.02 * k + up, 0.34 * k))
		"sack":
			item_node.transform = Transform3D(Basis.IDENTITY, Vector3(0, 1.1 * k + up, 0.3 * k))
		"saw":
			item_node.transform = Transform3D(Basis(Vector3.RIGHT, 0.06 + _stroke() * 0.3), _saw_center())
		"log":
			item_node.transform = Transform3D(Basis(Vector3.RIGHT, 0.06) * Basis(Vector3.UP, 0.05), Vector3(-0.21 * k, 1.55 * k + up, 0.03))
		_:
			var i := PeopleAnim.NAMES.find("hand_r")
			var pose := sk.get_bone_global_pose(rig.bone[i])
			var d: Quaternion = pose.basis.get_rotation_quaternion() * (rig.AW[i] as Quaternion).inverse()
			var mid: Vector3 = d * PeopleAnim.HAND_MID["r"]
			var knuckle: Vector3 = d * PeopleAnim.HAND_KNUCKLE["r"]
			var palm := knuckle.cross(mid).normalized()
			if palm.dot(d * Vector3.DOWN) < 0.0:
				palm = -palm
			var at := pose.origin + mid * 0.085 * k + palm * 0.028 * k
			if item in ["lantern", "bucket"]:
				item_node.transform = Transform3D(Basis.IDENTITY, at)
			else:
				# svěšená ruka drží nástroj hlavou šikmo k zemi, při práci vede hlava po kloubech
				var droop := 0.45 if still_w > 0.5 and not swinging else 0.0
				var axis := (-knuckle + Vector3(0, -droop, 0)).normalized()
				var side := axis.cross(mid).normalized()
				item_node.transform = Transform3D(Basis(side, axis, side.cross(axis)), at)

## Ruce a nohy střídavě přehmatávají po příčkách; chodidla stojí na skutečných příčkách.
func _climb(sk: Skeleton3D, grip: Array) -> void:
	var w := smoothstep(0.0, 1.0, climb_w)
	var h := climb_rung
	var Y := climb_y
	var fi := (Y + h * 0.05) / (2.0 * h)
	var slope := climb_slope
	var tilt := atan(slope) * 0.9 + 0.08
	var sway := sin(fi * TAU)
	var pelvis := _b("pelvis")
	var rest: Vector3 = rig.head[0]
	var want := Vector3(0.03 * sway, rest.y - 0.05 + 0.012 * cos(fi * TAU * 2.0), rest.z + 0.06)
	var parent := sk.get_bone_global_pose(sk.get_bone_parent(pelvis))
	sk.set_bone_pose_position(pelvis, parent.affine_inverse() * _at(sk, pelvis).lerp(want, w))
	_rot(sk, "spine_01", Vector3(tilt * w, 0, 0.05 * sway * w))
	_rot(sk, "neck_01", Vector3(-0.22 * w, 0, 0))
	_rot(sk, "head", Vector3(-0.22 * w, 0, 0))
	var reach := int(round(1.05 / h))
	var nhead: Vector3 = rig.head[5]
	var k := nhead.y / 1.6
	for s in [["l", 1.0, 0.5, 0.0, 0], ["r", -1.0, 0.0, 0.5, 1]]:
		var side: String = s[0]
		var sg: float = s[1]
		var lf := _limb(fi + float(s[2]), 0 if s[2] > 0.0 else 1, Y, h, false)
		var lh := _limb(fi + float(s[3]), (1 if s[3] > 0.0 else 0) + reach, Y, h, true)
		var ankle: float = (rig.head[PeopleAnim.NAMES.find("foot_" + side)] as Vector3).y
		_ik(sk, "thigh_" + side, "calf_" + side, "foot_" + side, Vector3(sg * 0.115, lf.y + ankle + 0.015, LADDER_GAP + slope * lf.y - 0.11 + lf.x), Vector3(sg * 0.35, 0.25, 1), w)
		_foot_flat(sk, side, w)
		var hy := minf(lh.y, climb_top - Y + 0.95)
		var hand_y := hy if k > 0.9 else hy * k
		_ik(sk, "upperarm_" + side, "lowerarm_" + side, "hand_" + side, Vector3(sg * 0.18, hand_y - 0.02, LADDER_GAP + slope * hand_y - 0.06 + lh.x), Vector3(sg * 0.8, -0.8, -0.25), w)
		_hand(sk, side, Vector3(-sg * 0.12, 0.75, 0.65), Vector3(sg, 0, 0), w)
		grip[int(s[4])] = lh.z * w

## Chodidlo vodorovně, špičkou mírně dolů.
func _foot_flat(sk: Skeleton3D, side: String, w: float, tip := 0.12) -> void:
	var i := PeopleAnim.NAMES.find("foot_" + side)
	var bone: int = rig.bone[i]
	var want: Quaternion = Quaternion(Vector3.RIGHT, tip) * (rig.AW[i] as Quaternion)
	var g := sk.get_bone_global_pose(bone).basis.get_rotation_quaternion()
	var p := sk.get_bone_global_pose(sk.get_bone_parent(bone)).basis.get_rotation_quaternion()
	sk.set_bone_pose_rotation(bone, (p.inverse() * g.slerp(want.normalized(), w)).normalized())

## Jedna končetina: 2/3 fáze stojí na příčce, potom přehmátne o dvě výš. Vrací (odsun od žebříku, výška nad patou, sevření).
func _limb(f: float, a: int, Y: float, h: float, hand: bool) -> Vector3:
	var K := floorf(f)
	var u := f - K
	var on := 0.66
	var k := 2.0 * K + a
	var y := k * h - Y
	if u < on:
		return Vector3(0, y, 1)
	var t := smoothstep(0.0, 1.0, (u - on) / (1.0 - on))
	return Vector3(-(0.07 if hand else 0.1) * sin(PI * t), y + 2.0 * h * t + (0.04 if hand else 0.06) * sin(PI * t), absf(2.0 * t - 1.0))
