class_name ExtrasDefense
## Obrana u paty žebříku (kap. 15). Místní osy: +z ven od osady, +x podél. Vzhled podle zbývajících bodů:
## každý ztracený bod = polámaný díl; body -1 = jen vytyčené kolíky s provázkem.

const KULY := 9              ## kůlů v řadě
const CANS := 10

## Natočení ven od žebříku dílny.
static func facing(s: GameState) -> float:
	var link: Dictionary = s.deck(GameState.workshop().id).get("link", GameState.workshop().link)
	var out := Vector2(link.a.x - link.b.x, link.a.z - link.b.z)
	return atan2(out.x, out.y) if out.length() > 0.001 else 0.0

static func build(key: String, points: int, at: Vector3, yaw: float) -> Node3D:
	var node := Node3D.new()
	node.position = at
	node.rotation.y = yaw
	var b := StavbyMesh.new(hash(key))
	if points < 0:
		_plan(b, 1.5 if key != "zabrana" else 1.35)
	else:
		var lost: int = int(Defense.PARTS[key].points) - points
		match key:
			"kuly": _kuly(b, lost)
			"poplach": _poplach(b, lost)
			"zabrana": _zabrana(b, lost)
	b.commit(node)
	node.set_meta("points", points)
	return node

static func _plan(b: StavbyMesh, w: float) -> void:
	var corners := [Vector3(-w / 2, 0, -0.28), Vector3(w / 2, 0, -0.28), Vector3(w / 2, 0, 0.28), Vector3(-w / 2, 0, 0.28)]
	for i in 4:
		var c: Vector3 = corners[i]
		var n: Vector3 = corners[(i + 1) % 4]
		b.rod("wood", c + Vector3(0, -0.02, 0), c + Vector3(b.rand(-0.02, 0.02), 0.24, b.rand(-0.02, 0.02)), 0.018, b.tint(0.15), 6, 0.022, "endgrain")
		var pts := PackedVector3Array()
		for k in 9:
			var t := k / 8.0
			pts.append(c.lerp(n, t) + Vector3(0, 0.2 - 0.045 * sin(PI * t), 0))
		b.tube("rope", pts, 0.006, -1.0, 4, Color(1.0, 0.85, 0.5), false)
		b.rod("cloth", (c + n) * 0.5 + Vector3(0, 0.155, 0), (c + n) * 0.5 + Vector3(0.01, 0.08, 0.01), 0.012, Color(0.7, 0.2, 0.12), 4, 0.002)

## Naostřený kůl: kůra dole, ostrouhaná světlá špice.
static func _stake(b: StavbyMesh, from: Vector3, to: Vector3, r: float) -> void:
	var neck := from.lerp(to, 0.74)
	b.tube("bark", PackedVector3Array([from, from.lerp(neck, 0.5), neck]), r * 1.08, r, 9, b.tint(0.25), true, "endgrain")
	b.rod("wood", neck, to, r * 0.96, b.tint(0.12), 7, 0.004)

static func _kuly(b: StavbyMesh, lost: int) -> void:
	# ležící trám na kozlících, v něm šikmé kůly ven
	b.tube("bark", PackedVector3Array([Vector3(-0.86, 0.3, 0.0), Vector3(0, 0.31, 0.01), Vector3(0.86, 0.29, -0.01)]), 0.085, 0.078, 12, b.tint(0.15), true, "endgrain")
	for x: float in [-0.7, 0.7]:
		for z: float in [-1.0, 1.0]:
			b.rod("wood_dark", Vector3(x + z * 0.05, -0.02, z * 0.24), Vector3(x - z * 0.03, 0.4, -z * 0.05), 0.038, b.tint(0.2), 8, 0.032, "endgrain")
		DeckBuilder._lashing(b, Vector2(x, 0.0), 0.05, 0.31, 3)
	# který kůl se zlomil: po třech za bod, rozprostřeně
	var order := [4, 1, 7, 6, 2, 8, 0, 5, 3]
	for i in KULY:
		var x := -0.78 + i * 0.195 + b.rand(-0.02, 0.02)
		var base := Vector3(x, 0.03, -0.22)
		var tip := Vector3(x + b.rand(-0.06, 0.06), 0.86 + b.rand(-0.07, 0.05), 0.56 + b.rand(-0.05, 0.05))
		if order.find(i) >= lost * 3:
			_stake(b, base, tip, 0.042)
		else:
			var cut := base.lerp(tip, b.rand(0.42, 0.55))
			b.tube("bark", PackedVector3Array([base, cut]), 0.045, 0.04, 9, b.tint(0.3), true, "endgrain")
			for k in 4: # roztřepený zlom
				var off := Vector3(b.rand(-0.02, 0.02), 0, b.rand(-0.02, 0.02))
				b.rod("wood", cut + off, cut + off * 1.6 + (tip - base).normalized() * b.rand(0.05, 0.13), 0.014, b.tint(0.15), 4, 0.002)
			var fallen := Vector3(x + b.rand(-0.25, 0.25), 0.05, b.rand(0.45, 0.85))
			_stake(b, fallen, fallen + Vector3(b.rand(-0.3, 0.3), 0.0, 0.28), 0.038)
	# druhý, krátký věnec dozadu
	for i in 5:
		var x := -0.66 + i * 0.33
		_stake(b, Vector3(x, 0.06, 0.16), Vector3(x + 0.05, 0.52, -0.3), 0.028)

## Plechovka visící za dno: xf = místo úvazu, tělo dolů.
static func _can(b: StavbyMesh, xf: Transform3D) -> void:
	var r := 0.036
	b.rod("metal" if b.rand(0, 1) > 0.45 else "rust", xf * Vector3(0, -0.1, 0), xf * Vector3(0, -0.012, 0), r, b.tint(0.25), 12)
	for y: float in [-0.095, -0.017]:
		b.rod("iron", xf * Vector3(0, y - 0.004, 0), xf * Vector3(0, y + 0.004, 0), r + 0.004, Color.WHITE, 12)
	var label: Color = [Color(0.5, 0.12, 0.08), Color(0.2, 0.3, 0.22), Color(0.72, 0.55, 0.2)][int(b.rand(0, 2.99))]
	b.rod("paint", xf * Vector3(0, -0.075, 0), xf * Vector3(0, -0.035, 0), r + 0.002, b.tint(0.2, label), 12)

static func _poplach(b: StavbyMesh, lost: int) -> void:
	var l := Vector3(-0.85, 0, 0)
	var r := Vector3(0.85, 0, 0)
	for p: Vector3 in [l, r]:
		b.tube("bark", PackedVector3Array([p + Vector3(0, -0.05, 0), p + Vector3(b.rand(-0.02, 0.02), 0.5, 0), p + Vector3(0, 0.95, 0)]), 0.05, 0.038, 9, b.tint(0.2), true, "endgrain")
		for i in 3:
			var a := TAU * i / 3.0
			b.lathe("moss", p + Vector3(cos(a) * 0.07, 0, sin(a) * 0.07), PackedVector2Array([Vector2(0.05, 0.0), Vector2(0.035, 0.03), Vector2(0.0, 0.04)]), 8)
		DeckBuilder._lashing(b, Vector2(p.x, p.z), 0.025, 0.68, 3)
	# zvonek na ramínku
	var bell := r + Vector3(-0.14, 0.86, 0)
	b.beam("wood_dark", r + Vector3(0, 0.93, 0), bell + Vector3(-0.03, 0.08, 0), 0.028, 0.028)
	b.rod("iron", bell + Vector3(0, 0.08, 0), bell + Vector3(0, 0.035, 0), 0.005)
	b.lathe("brass", bell + Vector3(0, -0.07, 0), PackedVector2Array([Vector2(0.066, 0.0), Vector2(0.056, 0.012), Vector2(0.042, 0.05), Vector2(0.036, 0.085), Vector2(0.018, 0.105), Vector2(0.0, 0.11)]), 16)
	b.rod("iron", bell + Vector3(0, -0.01, 0), bell + Vector3(0, -0.085, 0), 0.01)
	# drát: při poškození povolený, při zničení přetržený
	var sag := 0.07 + 0.17 * lost
	var at := func(t: float) -> Vector3: return l.lerp(r, t) + Vector3(0, 0.68 - sag * 4.0 * t * (1.0 - t), 0)
	var spans: Array = [[0.0, 1.0]] if lost < 2 else [[0.0, 0.34], [0.62, 1.0]]
	for span: Array in spans:
		var pts := PackedVector3Array()
		for k in 17:
			var t := lerpf(span[0], span[1], k / 16.0)
			var p: Vector3 = at.call(t)
			if lost >= 2:
				p.y = lerpf(p.y, 0.03, pow(1.0 - absf(t - (span[1] if span[0] == 0.0 else span[0])) / 0.34, 2.0))
			pts.append(p)
		b.tube("iron", pts, 0.004, -1.0, 4, Color.WHITE, false)
	for i in CANS:
		var t := (i + 0.7) / (CANS + 0.4)
		var p: Vector3 = at.call(t)
		var hangs := lost == 0 or (lost == 1 and i % 2 == 0) or (lost >= 2 and (i == 1 or i == CANS - 1))
		if hangs:
			var len := b.rand(0.03, 0.09)
			var bottom := p + Vector3(b.rand(-0.012, 0.012), -len, b.rand(-0.012, 0.012))
			b.rod("rope", p, bottom, 0.004, Color(0.8, 0.7, 0.5), 4)
			_can(b, Transform3D(Basis(Vector3.FORWARD, b.rand(-0.22, 0.22)) * Basis(Vector3.RIGHT, b.rand(-0.22, 0.22)), bottom + Vector3(0, 0.012, 0)))
		else:
			_can(b, Transform3D(Basis(Vector3.UP, b.rand(-PI, PI)) * Basis(Vector3.RIGHT, PI / 2.0), Vector3(p.x + b.rand(-0.08, 0.08), 0.036, b.rand(-0.22, 0.25))))

static func _sack(b: StavbyMesh, pos: Vector3, yaw: float, burst := false) -> void:
	var xf := Transform3D(Basis(Vector3.UP, yaw), pos)
	var col := b.tint(0.3, Color(0.86, 0.74, 0.5)) # juta (hrubá tkanina lan)
	var wrinkle := b.rand(0.0, TAU)
	# pytel: prstence s hranatějším, dole rozsednutým průřezem a zvrásněnou látkou
	var xs := [-0.215, -0.2, -0.17, -0.11, -0.04, 0.04, 0.11, 0.16, 0.2]
	var radii := [0.05, 0.1, 0.125, 0.13, 0.118, 0.127, 0.115, 0.085, 0.028]
	var sides := 22
	var ring := func(i: int, k: int) -> Vector3:
		var a := TAU * k / sides
		var c := cos(a)
		var s := sin(a)
		# záhyby ve dvou velikostech a prošlápnutá místa
		var r: float = radii[i] * (1.0 + 0.11 * sin(a * 3.0 + i * 1.9 + wrinkle) + 0.06 * sin(a * 7.0 - i * 2.7 + wrinkle * 2.0) + 0.05 * sin(a * 2.0 + i * 4.1))
		var up: float = signf(s) * pow(absf(s), 0.55) * r * (0.66 if s > 0.0 else 0.56)
		return Vector3(xs[i], up, signf(c) * pow(absf(c), 0.6) * r * 1.08)
	for i in xs.size() - 1:
		for k in sides:
			var p := [ring.call(i, k), ring.call(i + 1, k), ring.call(i + 1, k + 1), ring.call(i, k + 1)]
			var n := []
			var uv := []
			for q: Vector3 in p:
				n.append((xf.basis * Vector3(q.x * 0.6, q.y * 2.2, q.z)).normalized())
				uv.append(Vector2(q.x, q.z + q.y))
			for j in 4:
				p[j] = xf * (p[j] as Vector3)
			b.quad("burlap", p, n, uv, col * (0.86 + 0.28 * fposmod(sin(i * 12.9 + k * 4.7 + wrinkle) * 43.7, 1.0)))
	# záplata
	b.box("cloth", xf * Transform3D(Basis(Vector3.RIGHT, -0.5), Vector3(b.rand(-0.08, 0.08), 0.066, 0.075)), Vector3(0.09, 0.012, 0.075), b.tint(0.35, Color(0.42, 0.34, 0.24)), 0.005)
	# šev po boku a přes vršek, zavázané hrdlo
	for side: float in [-1.0, 1.0]:
		var seam := PackedVector3Array()
		for i in xs.size():
			seam.append(xf * Vector3(xs[i], 0.006, side * (radii[i] * 1.12)))
		b.tube("rope", seam, 0.006, -1.0, 4, Color(0.42, 0.33, 0.2), false)
	b.rod("rope", xf * Vector3(0.19, 0, 0), xf * Vector3(0.225, 0.004, 0), 0.034, Color(0.75, 0.6, 0.38), 8)
	for z: float in [-0.022, 0.022]:
		b.rod("rope", xf * Vector3(0.222, 0.004, z * 0.3), xf * Vector3(0.275, 0.015, z * 1.8), 0.016, col, 6, 0.032)
	if burst:
		b.lathe("soil", xf * Vector3(0, -pos.y, 0.17), PackedVector2Array([Vector2(0.2, 0.0), Vector2(0.11, 0.035), Vector2(0.0, 0.07)]), 14, Color(1.0, 0.9, 0.7))

static func _zabrana(b: StavbyMesh, lost: int) -> void:
	# dvě řady pytlů na vazbu; s poškozením mizí horní a trhají se
	var spots := [[-0.48, 0.09, 0], [0.0, 0.09, 0], [0.48, 0.09, 0], [-0.25, 0.245, 1], [0.23, 0.245, 2], [0.0, 0.39, 3]]
	for sp: Array in spots:
		var yaw := b.rand(-0.09, 0.09)
		if sp[2] != 0 and lost >= 4 - int(sp[2]):
			_sack(b, Vector3(sp[0] + b.rand(-0.15, 0.15), 0.08, 0.42 + b.rand(-0.05, 0.12)), b.rand(-1.2, 1.2), true)
		else:
			_sack(b, Vector3(sp[0], sp[1], 0.14), yaw, sp[2] == 0 and lost >= 3 and sp[0] == 0.0)
	# kůly a prkna za pytli
	for x: float in [-0.68, 0.02, 0.68]:
		b.rod("bark", Vector3(x, -0.05, -0.06), Vector3(x + b.rand(-0.03, 0.03), 0.84, -0.08), 0.048, b.tint(0.2), 10, 0.042, "endgrain")
	var planks := [[0.27, 0], [0.48, 3], [0.69, 1]]
	for i in planks.size():
		var y: float = planks[i][0]
		var broken: bool = lost >= 4 - int(planks[i][1]) and int(planks[i][1]) > 0
		if not broken:
			b.box("wood", Transform3D(Basis(Vector3.FORWARD, b.rand(-0.03, 0.03)), Vector3(b.rand(-0.04, 0.04), y, -0.012)), Vector3(1.55, 0.16, 0.038), b.tint(0.35), 0.01)
			for x: float in [-0.68, 0.02, 0.68]:
				b.rod("iron", Vector3(x, y, 0.005), Vector3(x, y, 0.016), 0.012, Color.WHITE, 6)
		else:
			for side: float in [-1.0, 1.0]:
				var end := Vector3(side * 0.68, y, -0.012)
				var tip := Vector3(side * b.rand(0.12, 0.3), y - b.rand(0.12, 0.3), 0.01)
				b.beam("wood", end, tip, 0.038, 0.15, b.tint(0.35))
				b.rod("wood", tip, tip + (tip - end).normalized() * 0.1, 0.02, b.tint(0.1), 4, 0.002)
	# šikmá kláda jako opěra
	b.rod("bark", Vector3(-0.8, 0.06, 0.34), Vector3(-0.66, 0.62, -0.02), 0.055, b.tint(0.2), 10, 0.048, "endgrain")
	if lost < 2:
		b.rod("bark", Vector3(0.8, 0.06, 0.34), Vector3(0.66, 0.62, -0.02), 0.055, b.tint(0.2), 10, 0.048, "endgrain")
	else:
		b.rod("bark", Vector3(0.5, 0.055, 0.5), Vector3(1.05, 0.055, 0.3), 0.055, b.tint(0.2), 10, 0.048, "endgrain")
