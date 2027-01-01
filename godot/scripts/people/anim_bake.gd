class_name PeopleAnim
## Přenos klipů z people_anim.glb na kostry postav (stejný postup jako bind() v webové people-motion.js).
## Prostor S: rotace kosti v prostoru modelu vůči kanonické póze T. Výsledkem je jedna AnimationLibrary na model.

const NAMES: Array[String] = ["pelvis", "spine_01", "spine_02", "spine_03", "neck_01", "head", "clavicle_l", "upperarm_l", "lowerarm_l", "hand_l", "clavicle_r", "upperarm_r", "lowerarm_r", "hand_r", "thigh_l", "calf_l", "foot_l", "ball_l", "thigh_r", "calf_r", "foot_r", "ball_r"]
const PARENT: Array[int] = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 3, 10, 11, 12, 0, 14, 15, 16, 0, 18, 19, 20]
const CLIPS: Array[String] = ["idle", "talk", "walk", "jog", "crouch", "hammer", "interact", "table", "sit", "sitTalk", "swing", "hit", "fold", "rail", "no", "yes", "lantern", "carry", "harvest", "plant", "water", "chop", "eat", "rise", "zidle", "zwalk", "zscratch"]
## Klipy navíc složené z kanonických póz.
const EXTRA: Array[String] = ["sit_ground", "lie"]
## Chůzové klipy: délka 1 s = jeden dvojkrok; hodnota = délka dvojkroku v násobcích výšky kyčlí.
const STRIDE := {"walk": 1.5045, "jog": 5.9067, "zwalk": 1.4594, "carry": 1.4367}
const ONCE: Array[String] = ["swing", "hit", "interact", "rise", "table"]
const FPS := 30.0
const SOURCE := "res://assets/people/people_anim.glb"

## Klidové hlavy kanonické kostry (m) a směry dlaní.
const HEADS := {"pelvis": Vector3(0, 0.9167, -0.0501), "spine_01": Vector3(0, 1.0505, -0.0156), "spine_02": Vector3(0, 1.1736, -0.0004), "spine_03": Vector3(0, 1.3148, -0.0049), "neck_01": Vector3(0, 1.4876, -0.0105), "head": Vector3(0, 1.5687, 0.0051), "clavicle_l": Vector3(0.0188, 1.4579, 0.0714), "upperarm_l": Vector3(0.1919, 1.4408, -0.0654), "lowerarm_l": Vector3(0.4663, 1.4408, -0.0701), "hand_l": Vector3(0.7389, 1.4408, -0.0654), "clavicle_r": Vector3(-0.0188, 1.4579, 0.0714), "upperarm_r": Vector3(-0.1919, 1.4408, -0.0654), "lowerarm_r": Vector3(-0.4663, 1.4408, -0.0701), "hand_r": Vector3(-0.7389, 1.4408, -0.0654), "thigh_l": Vector3(0.089, 0.9321, 0.0014), "calf_l": Vector3(0.089, 0.5318, -0.0014), "foot_l": Vector3(0.089, 0.1037, -0.0358), "ball_l": Vector3(0.089, 0.0152, 0.1132), "thigh_r": Vector3(-0.089, 0.9321, 0.0014), "calf_r": Vector3(-0.089, 0.5318, -0.0014), "foot_r": Vector3(-0.089, 0.1037, -0.0358), "ball_r": Vector3(-0.089, 0.0152, 0.1132)}
const HAND_MID := {"l": Vector3(0.99908, 0.00329, 0.04272), "r": Vector3(-0.99908, 0.00329, 0.04272)}
const HAND_KNUCKLE := {"l": Vector3(-0.16774, 0.0055, -0.98582), "r": Vector3(0.16774, 0.0055, -0.98582)}

static var _libs := {}
static var _rigs := {}
static var _clips := {}

## Data jedné kostry: indexy kostí, narovnání A, posuny kostí atd.
static func rig(model: String, sk: Skeleton3D) -> Dictionary:
	if not _rigs.has(model):
		_rigs[model] = _bind(sk)
	return _rigs[model]

static func library(model: String, sk: Skeleton3D, path: String) -> AnimationLibrary:
	if _libs.has(model):
		return _libs[model]
	var r := rig(model, sk)
	var lib := AnimationLibrary.new()
	var clips := _source()
	for name in CLIPS + EXTRA:
		lib.add_animation(name, _bake(name, r, clips, path))
	_libs[model] = lib
	return lib

## Vzorky klipů: jméno → {len, rot: [22 polí Quaternion], pos: pole Vector3}.
static func _source() -> Dictionary:
	if not _clips.is_empty():
		return _clips
	var scene: Node = (load(SOURCE) as PackedScene).instantiate()
	var player: AnimationPlayer = scene.find_children("*", "AnimationPlayer", true, false)[0]
	for name in CLIPS:
		var a := player.get_animation(name)
		var n := maxi(2, int(round(a.length * FPS)) + 1)
		var rot: Array = []
		for b in NAMES.size():
			var q: Array[Quaternion] = []
			q.resize(n)
			q.fill(Quaternion.IDENTITY)
			rot.append(q)
		var pos: Array[Vector3] = []
		pos.resize(n)
		pos.fill(Vector3.ZERO)
		for t in a.get_track_count():
			var p := a.track_get_path(t)
			var bone := NAMES.find(String(p.get_name(p.get_name_count() - 1)))
			if p.get_subname_count() > 0:
				bone = NAMES.find(String(p.get_subname(0)))
			if bone < 0:
				continue
			for f in n:
				var time := a.length * f / (n - 1)
				if a.track_get_type(t) == Animation.TYPE_ROTATION_3D:
					rot[bone][f] = a.rotation_track_interpolate(t, time).normalized()
				elif a.track_get_type(t) == Animation.TYPE_POSITION_3D and bone == 0:
					pos[f] = a.position_track_interpolate(t, time)
		# posun pánve v souboru je přímo v násobcích výšky kyčlí
		_clips[name] = {"len": a.length, "rot": rot, "pos": pos}
	scene.free()
	return _clips

static func _bind(sk: Skeleton3D) -> Dictionary:
	var bone: Array[int] = []
	var head: Array[Vector3] = []
	var world: Array[Quaternion] = []
	for n in NAMES:
		var i := sk.find_bone(n)
		assert(i >= 0, "chybí kost " + n)
		bone.append(i)
		var g := sk.get_bone_global_rest(i)
		head.append(g.origin)
		world.append(g.basis.get_rotation_quaternion())
	var A: Array[Quaternion] = []
	A.resize(NAMES.size())
	A.fill(Quaternion.IDENTITY)
	var ix := func(n: String) -> int: return NAMES.find(n)
	var canon := func(a: String, b: String) -> Vector3: return (HEADS[b] - HEADS[a]).normalized()
	var own := func(a: String, b: String) -> Vector3: return (head[ix.call(b)] - head[ix.call(a)]).normalized()
	for s in ["l", "r"]:
		var acc := Quaternion.IDENTITY
		for pair in [["upperarm_", "lowerarm_"], ["lowerarm_", "hand_"]]:
			var a: String = pair[0] + s
			var b: String = pair[1] + s
			var d: Vector3 = acc * (own.call(a, b) as Vector3)
			acc = Quaternion(d, canon.call(a, b)) * acc
			A[ix.call(a)] = acc
		var mid := _rest_pos(sk, "middle_01_" + s)
		var idx := _rest_pos(sk, "index_01_" + s)
		var pinky := _rest_pos(sk, "pinky_01_" + s)
		var hand: Vector3 = head[ix.call("hand_" + s)]
		var m0 := _basis(mid - hand, pinky - idx)
		var m1 := _basis(HAND_MID[s], HAND_KNUCKLE[s])
		var hq := (m1 * m0.transposed()).get_rotation_quaternion()
		A[ix.call("hand_" + s)] = hq
		# polovinu zkrutu dlaně převezme předloktí, jinak se kůže na zápěstí zaškrtí
		var fa: Vector3 = canon.call("lowerarm_" + s, "hand_" + s)
		var rel: Quaternion = hq * A[ix.call("lowerarm_" + s)].inverse()
		var pr := Vector3(rel.x, rel.y, rel.z).dot(fa)
		var tw := Quaternion(fa.x * pr, fa.y * pr, fa.z * pr, rel.w).normalized()
		A[ix.call("lowerarm_" + s)] = Quaternion.IDENTITY.slerp(tw, 0.5) * A[ix.call("lowerarm_" + s)]
		acc = Quaternion.IDENTITY
		for pair in [["thigh_", "calf_"], ["calf_", "foot_"]]:
			var a: String = pair[0] + s
			var b: String = pair[1] + s
			var d: Vector3 = acc * (own.call(a, b) as Vector3)
			acc = Quaternion(d, canon.call(a, b)) * acc
			A[ix.call(a)] = acc
	var off: Array[Vector3] = []
	var AW: Array[Quaternion] = []
	for i in NAMES.size():
		off.append(head[i] if PARENT[i] < 0 else head[i] - head[PARENT[i]])
		A[i] = A[i].normalized()
		AW.append((A[i] * world[i]).normalized())
	var root := sk.get_bone_parent(bone[0])
	var root_xf := sk.get_bone_global_rest(root) if root >= 0 else Transform3D.IDENTITY
	# prsty: osa ohybu je linie kloubů
	var fingers: Array[Dictionary] = []
	for s in ["l", "r"]:
		var axis := (_rest_pos(sk, "pinky_01_" + s) - _rest_pos(sk, "index_01_" + s)).normalized()
		for f in ["index", "middle", "ring", "pinky", "thumb"]:
			for seg in [1, 2, 3]:
				var i := sk.find_bone("%s_0%d_%s" % [f, seg, s])
				if i < 0 or (f == "thumb" and seg == 1):
					continue
				fingers.append({"bone": i, "name": f, "seg": seg, "side": s, "axis": axis, "rest": sk.get_bone_rest(i).basis.get_rotation_quaternion(), "world": sk.get_bone_global_rest(i).basis.get_rotation_quaternion()})
	return {"bone": bone, "head": head, "A": A, "AW": AW, "off": off, "hip": head[14].y, "root": root_xf, "fingers": fingers}

static func _rest_pos(sk: Skeleton3D, n: String) -> Vector3:
	return sk.get_bone_global_rest(sk.find_bone(n)).origin

static func _basis(d: Vector3, k: Vector3) -> Basis:
	var x := d.normalized()
	var z := (k - x * k.dot(x)).normalized()
	return Basis(x, z.cross(x), z)

## Lokální rotace prstu při sevření g (0 volné, 1 pěst).
static func finger_pose(f: Dictionary, g: float) -> Quaternion:
	var ang: float
	if f.name == "thumb":
		ang = 0.2 + 0.45 * g
	else:
		var loose: float = {"index": 0.2, "middle": 0.28, "ring": 0.36, "pinky": 0.42}[f.name]
		ang = (loose + (1.12 - loose) * g) * (0.85 if f.seg == 1 else 1.15)
	var q := Quaternion(f.axis, ang * (1.0 if f.side == "l" else -1.0))
	var w: Quaternion = f.world
	return (f.rest as Quaternion) * (w.inverse() * q * w)

## Drobné narovnání klipů (obyčejní lidé nestojí rozkročení jako stráž): {index kosti: Euler YXZ v osách modelu}.
static func _calm(name: String) -> Dictionary:
	var add := {}
	var put := func(bone: String, v: Vector3) -> void: add[NAMES.find(bone)] = add.get(NAMES.find(bone), Vector3.ZERO) + v
	var still := 1.0 if name in ["idle", "fold", "lantern", "yes", "no"] else 0.6 if name in ["talk", "lie", "eat", "interact"] else 0.0
	if still > 0.0:
		put.call("upperarm_l", Vector3(0.1 * still, 0, -0.11 * still))
		put.call("upperarm_r", Vector3(0.1 * still, 0, 0.11 * still))
		put.call("lowerarm_l", Vector3(0, 0, 0.05 * still))
		put.call("lowerarm_r", Vector3(0, 0, -0.05 * still))
		if name != "lie":
			put.call("thigh_l", Vector3(0, 0, -0.02 * still))
			put.call("thigh_r", Vector3(0, 0, 0.02 * still))
			put.call("foot_l", Vector3(0, 0, 0.02 * still))
			put.call("foot_r", Vector3(0, 0, -0.02 * still))
			put.call("neck_01", Vector3(-0.07, 0, 0))
			put.call("head", Vector3(-0.07, 0, 0))
	if name == "walk":
		put.call("upperarm_l", Vector3(0.13, 0, -0.08))
		put.call("upperarm_r", Vector3(0.13, 0, 0.08))
		put.call("spine_01", Vector3(-0.05, 0, 0))
		put.call("spine_02", Vector3(-0.03, 0, 0))
		put.call("head", Vector3(-0.05, 0, 0))
	return add

## Kanonické lokální rotace a posun pánve pro snímek f klipu (u složených klipů upravené).
static func _frame(name: String, clips: Dictionary, f: int, n: int) -> Dictionary:
	var src: Dictionary = clips["idle" if name in EXTRA else name]
	var count: int = (src.pos as Array).size()
	var i := f % count
	if name not in EXTRA and n == count:
		i = f
	var C: Array[Quaternion] = []
	for b in NAMES.size():
		C.append(src.rot[b][i])
	var P: Vector3 = src.pos[i]
	# stoj: klipy stojí rozkročené a v podřepu jako strážce; nohy z většiny narovnat, trup beze změny
	var relax: float = {"idle": 0.85, "fold": 0.8, "lantern": 0.8, "yes": 0.8, "no": 0.8, "talk": 0.7, "eat": 0.7, "interact": 0.35}.get(name, 0.0)
	if relax > 0.0:
		var pelvis := C[0].slerp(Quaternion.IDENTITY, relax)
		C[1] = (pelvis.inverse() * C[0] * C[1]).normalized()
		C[0] = pelvis
		for b in range(14, NAMES.size()):
			C[b] = C[b].slerp(Quaternion.IDENTITY, relax)
		P *= 1.0 - relax
	if name == "lie":
		for b in range(14, NAMES.size()):
			C[b] = Quaternion.IDENTITY
		C[0] = Quaternion.IDENTITY
		P = Vector3.ZERO
	elif name == "sit_ground":
		C[0] = Quaternion.IDENTITY
		var x := func(a: float) -> Quaternion: return Quaternion(Vector3.RIGHT, a)
		C[1] = x.call(0.04)
		C[2] = x.call(0.06)
		C[4] = x.call(-0.08)
		C[5] = x.call(-0.12)
		for s in [[14, 1.0], [18, -1.0]]:
			var t: int = s[0]
			# kolena před tělem, mírně od sebe, chodidla na zemi
			C[t] = Quaternion(Vector3.UP, 0.16 * float(s[1])) * x.call(-2.3)
			C[t + 1] = x.call(1.6)
			C[t + 2] = x.call(0.7)
			C[t + 3] = Quaternion.IDENTITY
		for s in [[7, 1.0], [11, -1.0]]:
			var u: int = s[0]
			# ruce volně na kolenou
			C[u] = x.call(-1.05) * Quaternion(Vector3.BACK, -1.38 * float(s[1]))
			C[u + 1] = Quaternion(Vector3.UP, -0.95 * float(s[1]))
			C[u + 2] = Quaternion.IDENTITY
		P = Vector3(0, -0.86, -0.05)
	return {"C": C, "P": P}

static func _bake(name: String, r: Dictionary, clips: Dictionary, path: String) -> Animation:
	var src: Dictionary = clips["idle" if name in EXTRA else name]
	var n: int = (src.pos as Array).size()
	var length: float = src.len
	var gait := STRIDE.has(name)
	var anim := Animation.new()
	anim.length = 1.0 if gait else length
	anim.loop_mode = Animation.LOOP_NONE if name in ONCE else Animation.LOOP_LINEAR
	var tracks: Array[int] = []
	for b in NAMES.size():
		var t := anim.add_track(Animation.TYPE_ROTATION_3D)
		anim.track_set_path(t, "%s:%s" % [path, NAMES[b]])
		tracks.append(t)
	var tp := anim.add_track(Animation.TYPE_POSITION_3D)
	anim.track_set_path(tp, "%s:pelvis" % path)
	var add := _calm(name)
	var root: Transform3D = r.root
	var inv := root.affine_inverse()
	var root_q := root.basis.get_rotation_quaternion()
	var prev: Array[Quaternion] = []
	for f in n:
		var time := anim.length * f / (n - 1)
		var fr := _frame(name, clips, f, n)
		var S: Array[Quaternion] = []
		var pos: Array[Vector3] = []
		for b in NAMES.size():
			var p := PARENT[b]
			var q: Quaternion = fr.C[b] if p < 0 else S[p] * (fr.C[b] as Quaternion)
			if add.has(b):
				q = Quaternion(Basis.from_euler(add[b], EULER_ORDER_YXZ)) * q
			S.append(q.normalized())
			if p < 0:
				pos.append((r.off[0] as Vector3) + (fr.P as Vector3) * float(r.hip))
			else:
				pos.append(pos[p] + (S[p] * (r.A[p] as Quaternion)) * (r.off[b] as Vector3))
		# nejnižší podrážka leží na zemi
		var low := minf(_sole(r, S, pos, 16), _sole(r, S, pos, 20))
		if name == "sit_ground":
			low = minf(low, pos[0].y - 0.13)
		var lift := -low
		if name == "jog":
			lift += clampf(low, 0.0, 0.07)
		if name == "lie":
			lift = 0.0
		var W: Array[Quaternion] = []
		for b in NAMES.size():
			W.append((S[b] * (r.AW[b] as Quaternion)).normalized())
			var pq := root_q if PARENT[b] < 0 else W[PARENT[b]]
			var local := (pq.inverse() * W[b]).normalized()
			if f > 0 and prev[b].dot(local) < 0.0:
				local = -local
			if f == 0:
				prev.append(local)
			else:
				prev[b] = local
			anim.rotation_track_insert_key(tracks[b], time, local)
		anim.position_track_insert_key(tp, time, inv * (pos[0] + Vector3(0, lift, 0)))
	for fg: Dictionary in r.fingers:
		var t := anim.add_track(Animation.TYPE_ROTATION_3D)
		anim.track_set_path(t, "%s:%s_0%d_%s" % [path, fg.name, fg.seg, fg.side])
		anim.rotation_track_insert_key(t, 0.0, finger_pose(fg, 0.0))
	return anim

## Nejnižší bod chodidla (pata a špička); f = index kosti foot.
static func _sole(r: Dictionary, S: Array[Quaternion], pos: Array[Vector3], f: int) -> float:
	var heel: Vector3 = (S[f] * (r.A[f] as Quaternion)) * Vector3(0, -r.head[f].y, -0.055) + pos[f]
	var toe: Vector3 = (S[f + 1] * (r.A[f + 1] as Quaternion)) * Vector3(0, -r.head[f + 1].y, 0.03) + pos[f + 1]
	return minf(heel.y, toe.y)
