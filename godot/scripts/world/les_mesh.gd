class_name LesMesh
## Procedurální sítě lesa: kmeny, koruny, tráva, opadané listí, borůvčí, houby.
## U korun: UV2.x = náhoda větve (propouštění stínu), UV2.y = váha větru, barva vrcholu = odstín.

class Builder:
	var v := PackedVector3Array()
	var n := PackedVector3Array()
	var uv := PackedVector2Array()
	var uv2 := PackedVector2Array()
	var c := PackedColorArray()
	var idx := PackedInt32Array()

	func add(p: Vector3, nm: Vector3, t: Vector2, col: Color, t2 := Vector2.ZERO) -> int:
		v.append(p)
		n.append(nm.normalized())
		uv.append(t)
		uv2.append(t2)
		c.append(col)
		return v.size() - 1

	func quad(a: int, b: int, cc: int, d: int) -> void: # a-b horní hrana, d-cc dolní
		idx.append_array([a, b, cc, a, cc, d])

	func tri(a: int, b: int, cc: int) -> void:
		idx.append_array([a, b, cc])

	func commit(mesh: ArrayMesh, mat: Material, tangents := false) -> ArrayMesh:
		var arr := []
		arr.resize(Mesh.ARRAY_MAX)
		arr[Mesh.ARRAY_VERTEX] = v
		arr[Mesh.ARRAY_NORMAL] = n
		arr[Mesh.ARRAY_TEX_UV] = uv
		arr[Mesh.ARRAY_TEX_UV2] = uv2
		arr[Mesh.ARRAY_COLOR] = c
		arr[Mesh.ARRAY_INDEX] = idx
		if tangents:
			var tmp := ArrayMesh.new()
			tmp.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
			var st := SurfaceTool.new()
			st.create_from(tmp, 0)
			st.generate_tangents()
			st.commit(mesh)
		else:
			mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
		mesh.surface_set_material(mesh.get_surface_count() - 1, mat)
		return mesh

## Zahnutá trubka (větev, kořen). Barva: r = mech, g = jas kůry. sx zplošťuje vodorovný poloměr.
static func tube(b: Builder, pts: Array[Vector3], radii: Array[float], sides: int, moss := 0.0, sx := 1.0, sy := 1.0) -> void:
	var start := b.v.size()
	var length := 0.0
	for i in pts.size():
		var dir := (pts[mini(i + 1, pts.size() - 1)] - pts[maxi(i - 1, 0)]).normalized()
		var side := dir.cross(Vector3.UP)
		side = Vector3.RIGHT if side.length() < 0.01 else side.normalized()
		var up := side.cross(dir).normalized()
		if i > 0:
			length += pts[i].distance_to(pts[i - 1])
		for k in sides + 1:
			var a := TAU * k / sides
			var nm := side * cos(a) + up * sin(a)
			var o := side * cos(a) * radii[i] * sx + up * sin(a) * radii[i] * sy
			b.add(pts[i] + o, nm, Vector2(float(k) / sides * 0.5, length), Color(moss, 0.9, 0))
	for i in pts.size() - 1:
		for k in sides:
			var p := start + i * (sides + 1) + k
			b.quad(p + sides + 2, p + sides + 1, p, p + 1)

## Kmen s poloměrem 1 (instance ho škáluje na r) a skutečnou výškou. Ve výšce 1–9 m je poloměr přesně 1.
static func trunk(h: float, mat: Material, seed_n: int, roots := 5) -> ArrayMesh:
	var rng := RandomNumberGenerator.new()
	rng.seed = seed_n
	var b := Builder.new()
	var sides := 20
	var full := minf(9.0, h * 0.55)
	var ys: Array[float] = [-0.35, -0.05, 0.05, 0.16, 0.3, 0.5, 0.75, 1.0, 2.2, 3.5, 5.0, 6.5, full, full + (h - full) * 0.35, full + (h - full) * 0.7, h]
	var phase := rng.randf() * TAU
	for i in ys.size():
		var y := ys[i]
		var taper := 1.0 if y <= full else lerpf(1.0, 0.12, (y - full) / (h - full))
		var flare := pow(clampf(1.0 - y, 0.0, 1.0), 2.4)
		for k in sides + 1:
			var a := TAU * (k % sides) / sides
			var lobe := pow(absf(sin(a * roots * 0.5 + phase)), 3.0)
			var r := taper * (1.0 + flare * (0.2 + 0.85 * lobe))
			var nm := Vector3(cos(a), flare * 0.9, sin(a))
			var moss := clampf(1.0 - y / 1.5, 0.0, 1.0) * (0.55 + 0.45 * sin(a * 2.0 + phase))
			b.add(Vector3(cos(a) * r, y, sin(a) * r), nm, Vector2(float(k) / sides, y), Color(moss, 1.0 if y > 0.2 else 0.75, 0))
	for i in ys.size() - 1:
		for k in sides:
			var p := i * (sides + 1) + k
			b.quad(p + sides + 2, p + sides + 1, p, p + 1)
	for i in roots:
		var a := (PI * 0.5 - phase + i * PI) * 2.0 / roots + rng.randf_range(-0.15, 0.15)
		var len := rng.randf_range(1.9, 3.1)
		var dir := Vector3(cos(a), 0, sin(a))
		var bend := dir.cross(Vector3.UP) * rng.randf_range(-0.5, 0.5)
		var pts: Array[Vector3] = [dir * 0.7 + Vector3(0, 0.3, 0), dir * 1.5 + Vector3(0, 0.1, 0) + bend * 0.3, dir * (1.0 + len * 0.6) + bend + Vector3(0, 0.03, 0), dir * (1.0 + len) + bend * 0.6 + Vector3(0, -0.07, 0)]
		var radii: Array[float] = [0.5, 0.36, 0.22, 0.05]
		tube(b, pts, radii, 7, 0.75, 1.0, 0.24)
	return b.commit(ArrayMesh.new(), mat, true)

## Jedna smrková větev: ohnutý pás do V s texturou větvičky (řapík u=0, špička u=1).
static func branch_card(b: Builder, from: Vector3, az: float, length: float, lift: float, droop: float, width: float, col: Color, rnd: float, uvr := Rect2(0, 0, 1, 1)) -> void:
	var dir := Vector3(cos(az), 0, sin(az))
	var side := Vector3(-sin(az), 0, cos(az))
	var start := b.v.size()
	var segs := 4
	for i in segs + 1:
		var t := float(i) / segs
		var p := from + dir * (length * t) + Vector3.UP * (length * (lift * t - droop * t * t + droop * 0.5 * t * t * t))
		var w := width * (0.75 + 0.25 * sin(PI * minf(t * 1.2, 1.0)))
		var nm := Vector3.UP * 0.75 + dir * (0.25 + t * 0.6)
		var shade := 0.55 + 0.6 * t
		var cc := Color(col.r * shade, col.g * shade, col.b * shade)
		var wind := t * length * 0.7
		for k in 3:
			var s := k - 1.0
			var q := p + side * (s * w) - Vector3.UP * (absf(s) * w * 0.42)
			b.add(q, nm + side * s * 0.6, uvr.position + uvr.size * Vector2(t, k * 0.5), cc, Vector2(rnd, wind))
	for i in segs:
		var p := start + i * 3
		for k in 2:
			b.quad(p + k, p + 3 + k, p + 4 + k, p + 1 + k)

## Smrk: přesleny větví od výšky base k vrcholu.
static func spruce_crown(h: float, base: float, maxlen: float, mat: Material, seed_n: int, step := 0.46, per := 5) -> ArrayMesh:
	var rng := RandomNumberGenerator.new()
	rng.seed = seed_n
	var b := Builder.new()
	var y := base
	var turn := 0.0
	while y < h - 0.5:
		var k := (y - base) / (h - base)
		var len := maxlen * pow(1.0 - k, 0.75) + 0.55
		turn += 2.4
		for i in per:
			var az := turn + TAU * i / per + rng.randf_range(-0.4, 0.4)
			var l := len * rng.randf_range(0.55, 1.2) * (0.8 if k < 0.08 else 1.0)
			var g := rng.randf_range(0.82, 1.18)
			var warm := rng.randf_range(0.9, 1.15)
			branch_card(b, Vector3(0, y + rng.randf_range(-0.22, 0.22), 0), az, l, lerpf(-0.22, 0.45, k), lerpf(0.4, 0.15, k), l * 0.3, Color(1.25 * g * warm, 1.35 * g, 1.1 * g), rng.randf())
		y += step * lerpf(1.15, 0.8, k)
	# špička: pár strmých větviček
	for i in 5:
		branch_card(b, Vector3(0, h - 1.3 + i * 0.22, 0), i * 2.4, 0.95 - i * 0.1, 1.3, 0.2, 0.28, Color(1.3, 1.45, 1.1), rng.randf())
	return b.commit(ArrayMesh.new(), mat)

## Mladý smrček: husté přesleny do kužele, svěšené spodní a zdvižené horní větve, světlé špičky.
## Nad každou větví leží kratší světlejší, takže shora nevypadá jako plochá hvězda.
static func young_spruce(h: float, maxlen: float, mat: Material, seed_n: int) -> ArrayMesh:
	var rng := RandomNumberGenerator.new()
	rng.seed = seed_n
	var b := Builder.new()
	var y := 0.14
	var turn := 0.0
	while y < h - 0.18:
		var k := y / h
		var len := maxlen * pow(1.0 - k, 0.85) + 0.11
		turn += 2.4
		var count := 5 if k < 0.7 else 4
		for i in count:
			var az := turn + TAU * i / count + rng.randf_range(-0.35, 0.35)
			var l := len * rng.randf_range(0.75, 1.15)
			var g := rng.randf_range(0.85, 1.15)
			var at := Vector3(0, y + rng.randf_range(-0.07, 0.07), 0)
			# spodní tmavší patro a nad ním světlejší přírůstek natočený nahoru
			branch_card(b, at, az, l, lerpf(-0.1, 0.65, k), lerpf(0.55, 0.15, k), l * 0.36, Color(0.9 * g, 1.0 * g, 0.9 * g), rng.randf())
			branch_card(b, at + Vector3(0, 0.07, 0), az + rng.randf_range(0.4, 0.8), l * 0.6, lerpf(0.35, 0.9, k), 0.25, l * 0.2, Color(1.6 * g, 1.75 * g, 1.15 * g), rng.randf())
		y += h * 0.085 * lerpf(1.15, 0.8, k)
	for i in 5:
		branch_card(b, Vector3(0, h - 0.42 + i * 0.08, 0), i * 2.4, 0.26 - i * 0.03, 1.5, 0.15, 0.08, Color(1.55, 1.7, 1.2), rng.randf())
	return b.commit(ArrayMesh.new(), mat)

## Borovice: holý kmen a ploché chomáče na konci větví nahoře.
static func pine_crown(h: float, base: float, mat: Material, bark: Material, seed_n: int) -> ArrayMesh:
	var rng := RandomNumberGenerator.new()
	rng.seed = seed_n
	var b := Builder.new()
	var limbs := Builder.new()
	var count := 26
	for i in count:
		var k := float(i) / count
		var y := lerpf(base, h - 0.6, k)
		var az := i * 2.4 + rng.randf_range(-0.5, 0.5)
		var len := lerpf(3.4, 1.0, k) * rng.randf_range(0.7, 1.15)
		var dir := Vector3(cos(az), 0, sin(az))
		var tip := Vector3(0, y, 0) + dir * len + Vector3.UP * len * 0.22
		var pts: Array[Vector3] = [Vector3(0, y - 0.25, 0), Vector3(0, y, 0) + dir * len * 0.55 + Vector3.UP * 0.02, tip]
		var radii: Array[float] = [0.09, 0.06, 0.02]
		tube(limbs, pts, radii, 5)
		for j in 7:
			var at := Vector3(0, y, 0).lerp(tip, rng.randf_range(0.5, 1.05)) + Vector3(rng.randf_range(-0.35, 0.35), rng.randf_range(0.0, 0.35), rng.randf_range(-0.35, 0.35))
			var g := rng.randf_range(0.85, 1.25)
			branch_card(b, at, az + rng.randf_range(-1.8, 1.8), rng.randf_range(0.8, 1.35), rng.randf_range(0.0, 0.5), 0.25, rng.randf_range(0.3, 0.5), Color(1.05 * g, 1.3 * g, 1.15 * g), rng.randf())
	b.commit(ArrayMesh.new(), mat)
	var mesh := b.commit(ArrayMesh.new(), mat)
	return limbs.commit(mesh, bark, true)

## Čtvercový trs listí natočený podle normály nm.
static func leaf_card(b: Builder, p: Vector3, nm: Vector3, size: float, roll: float, col: Color, light_n: Vector3, rnd: float, wind: float) -> void:
	var x := nm.cross(Vector3.UP)
	x = Vector3.RIGHT if x.length() < 0.05 else x.normalized()
	x = x.rotated(nm.normalized(), roll) * size * 0.5
	var y := nm.normalized().cross(x)
	var t2 := Vector2(rnd, wind)
	var a := b.add(p - x + y, light_n, Vector2(0, 0), col, t2)
	var c1 := b.add(p + x + y, light_n, Vector2(1, 0), col, t2)
	var d := b.add(p + x - y, light_n, Vector2(1, 1), col, t2)
	var e := b.add(p - x - y, light_n, Vector2(0, 1), col, t2)
	b.quad(a, c1, d, e)

## Listnáč (buk, bříza): větve a chomáče zlatého listí v několika oblacích.
static func broad_crown(h: float, base: float, spread: float, cards: int, size: float, palette: Array[Color], mat: Material, bark: Material, seed_n: int, limb_w := 1.0) -> ArrayMesh:
	var rng := RandomNumberGenerator.new()
	rng.seed = seed_n
	var b := Builder.new()
	var limbs := Builder.new()
	var clouds := 11
	for i in clouds:
		var k := float(i) / (clouds - 1)
		var az := i * 2.4 + rng.randf_range(-0.5, 0.5)
		var rad := spread * (0.25 + 0.75 * sin(PI * clampf(k * 0.85 + 0.12, 0.0, 1.0))) * (0.0 if i == clouds - 1 else 1.0)
		var center := Vector3(cos(az) * rad, lerpf(base, h - 0.9, k) + rng.randf_range(-0.4, 0.4), sin(az) * rad)
		var from := Vector3(0, center.y - 1.6, 0)
		var pts: Array[Vector3] = [from, from.lerp(center, 0.55) + Vector3.UP * 0.35, center]
		var radii: Array[float] = [0.1 * limb_w, 0.06 * limb_w, 0.015 * limb_w]
		tube(limbs, pts, radii, 5)
		var col: Color = palette[rng.randi() % palette.size()]
		var cr := lerpf(1.7, 1.0, k)
		for j in cards / clouds:
			var d := Vector3(rng.randfn(), rng.randfn() * 0.7, rng.randfn()).normalized()
			var p := center + d * cr * pow(rng.randf(), 0.4) * Vector3(1.0, 0.7, 1.0)
			var nm := (d * 0.5 + Vector3.UP + Vector3(rng.randf_range(-0.5, 0.5), 0, rng.randf_range(-0.5, 0.5))).normalized()
			var v := rng.randf_range(0.8, 1.15) * (0.85 + 0.25 * d.y)
			leaf_card(b, p, nm, size * rng.randf_range(0.75, 1.25), rng.randf() * TAU, Color(col.r * v, col.g * v, col.b * v), (d + Vector3.UP * 0.7).normalized(), rng.randf(), 1.2)
	var mesh := b.commit(ArrayMesh.new(), mat)
	return limbs.commit(mesh, bark, true)

## Trs trávy ze skutečných stébel (bez průhlednosti, nic nebliká).
static func grass_clump(mat: Material, seed_n: int, blades: int, height: float, radius: float, wide := 1.0) -> ArrayMesh:
	var rng := RandomNumberGenerator.new()
	rng.seed = seed_n
	var b := Builder.new()
	for i in blades:
		var az := rng.randf() * TAU
		var root := Vector3(cos(az), 0, sin(az)) * radius * sqrt(rng.randf())
		var lean := Vector3(cos(az), 0, sin(az)).rotated(Vector3.UP, rng.randf_range(-0.8, 0.8))
		var side := lean.cross(Vector3.UP)
		var h := height * rng.randf_range(0.55, 1.2)
		var bend := rng.randf_range(0.25, 0.75)
		var w := rng.randf_range(0.007, 0.012) * wide
		var start := b.v.size()
		var dry := rng.randf()
		for s in 4:
			var t := s / 3.0
			var p := root + Vector3.UP * (h * (t - bend * 0.35 * t * t)) + lean * (h * bend * t * t) + Vector3.DOWN * (0.02 if s == 0 else 0.0)
			var col := Color(0.16, 0.19, 0.07).lerp(Color(0.62, 0.62, 0.2), t).lerp(Color(0.78, 0.55, 0.2), dry * dry * t)
			var nm := Vector3.UP - lean * (t * 0.6)
			if s < 3:
				b.add(p - side * w * (1.0 - t * 0.6), nm, Vector2.ZERO, col)
				b.add(p + side * w * (1.0 - t * 0.6), nm, Vector2.ZERO, col)
			else:
				b.add(p, nm, Vector2.ZERO, col)
		for s in 2:
			var p := start + s * 2
			b.quad(p, p + 1, p + 3, p + 2)
		b.tri(start + 4, start + 5, start + 6)
	return b.commit(ArrayMesh.new(), mat)

## Chomáč spadaného listí: listy ležící těsně nad zemí.
static func litter_patch(mat: Material, seed_n: int, count: int, radius: float) -> ArrayMesh:
	var rng := RandomNumberGenerator.new()
	rng.seed = seed_n
	var b := Builder.new()
	var palette: Array[Color] = [Color(0.86, 0.52, 0.1), Color(0.95, 0.68, 0.16), Color(0.7, 0.3, 0.07), Color(0.52, 0.31, 0.12), Color(0.78, 0.6, 0.22), Color(0.6, 0.18, 0.06)]
	for i in count:
		var a := rng.randf() * TAU
		var p := Vector3(cos(a), 0, sin(a)) * radius * sqrt(rng.randf())
		p.y = rng.randf_range(0.012, 0.045)
		var s := rng.randf_range(0.04, 0.075)
		var ax := Vector3.RIGHT.rotated(Vector3.UP, rng.randf() * TAU) * s
		var az := ax.cross(Vector3.UP).normalized() * s
		ax.y = rng.randf_range(-0.014, 0.018)
		az.y = rng.randf_range(-0.01, 0.014)
		var col: Color = palette[rng.randi() % palette.size()]
		var v0 := b.add(p - ax - az, Vector3.UP, Vector2(0, 0), col)
		var v1 := b.add(p + ax - az, Vector3.UP, Vector2(1, 0), col)
		var v2 := b.add(p + ax + az, Vector3.UP, Vector2(1, 1), col)
		var v3 := b.add(p - ax + az, Vector3.UP, Vector2(0, 1), col)
		b.quad(v0, v1, v2, v3)
	return b.commit(ArrayMesh.new(), mat)

## Keřík borůvčí: drobné snítky v polokouli.
static func shrub(mat: Material, seed_n: int) -> ArrayMesh:
	var rng := RandomNumberGenerator.new()
	rng.seed = seed_n
	var b := Builder.new()
	for i in 34:
		var d := Vector3(rng.randfn(), absf(rng.randfn()), rng.randfn()).normalized()
		var p := d * Vector3(0.3, 0.24, 0.3) * rng.randf_range(0.55, 1.0) + Vector3(0, 0.03, 0)
		var red := rng.randf()
		var col := Color(0.5, 0.66, 0.2).lerp(Color(0.85, 0.3, 0.1), red * red * red)
		var v := rng.randf_range(0.7, 1.15)
		leaf_card(b, p, (d + Vector3.UP).normalized(), rng.randf_range(0.14, 0.22), rng.randf() * TAU, Color(col.r * v, col.g * v, col.b * v), Vector3.UP, 0.0, 0.0)
	return b.commit(ArrayMesh.new(), mat)

static func _lathe(b: Builder, center: Vector3, profile: Array[Vector2], col: Color, sides := 12) -> void:
	var start := b.v.size()
	for i in profile.size():
		var prev := profile[maxi(i - 1, 0)]
		var next := profile[mini(i + 1, profile.size() - 1)]
		var tg := (next - prev).normalized()
		for k in sides + 1:
			var a := TAU * k / sides
			var nm := Vector3(cos(a) * tg.y, -tg.x, sin(a) * tg.y)
			b.add(center + Vector3(cos(a) * profile[i].x, profile[i].y, sin(a) * profile[i].x), nm, Vector2.ZERO, col)
	for i in profile.size() - 1:
		for k in sides:
			var p := start + i * (sides + 1) + k
			b.quad(p + sides + 2, p + sides + 1, p, p + 1)

## Skupinka muchomůrek (red) nebo hnědých hřibů.
static func mushrooms(mat: Material, red: bool, seed_n: int) -> ArrayMesh:
	var rng := RandomNumberGenerator.new()
	rng.seed = seed_n
	var b := Builder.new()
	var cap := Color(0.72, 0.06, 0.03) if red else Color(0.35, 0.17, 0.06)
	for i in 3:
		var s := 1.0 if i == 0 else rng.randf_range(0.45, 0.75)
		var c := Vector3.ZERO if i == 0 else Vector3(rng.randf_range(-0.14, 0.14), 0, rng.randf_range(-0.14, 0.14))
		var stem: Array[Vector2] = [Vector2(0.03, -0.01) * s, Vector2(0.022, 0.05) * s, Vector2(0.018, 0.11) * s]
		_lathe(b, c, stem, Color(0.85, 0.8, 0.68))
		var top: Array[Vector2] = [Vector2(0.015, 0.1) * s, Vector2(0.082, 0.095) * s, Vector2(0.07, 0.128) * s, Vector2(0.04, 0.15) * s, Vector2(0.001, 0.16) * s]
		_lathe(b, c, top, cap)
		if red:
			for j in 9:
				var a := rng.randf() * TAU
				var rr := rng.randf_range(0.015, 0.068)
				var y := lerpf(0.162, 0.127, rr / 0.07)
				var dot: Array[Vector2] = [Vector2(0.008, y - 0.002) * s, Vector2(0.001, y + 0.004) * s]
				_lathe(b, c + Vector3(cos(a) * rr * s, 0, sin(a) * rr * s), dot, Color(0.95, 0.9, 0.78), 6)
	return b.commit(ArrayMesh.new(), mat)
