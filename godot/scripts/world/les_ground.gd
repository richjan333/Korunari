class_name LesGround
## Terén lesa: rovný pro hru (nerovnosti do 4 cm), jen koryto potoka je zahloubené. Maska řídí materiál.

const AREA := Rect2(-76.0, -58.0, 166.0, 146.0)
const CELL := 0.5
const MASK_RES := 0.4            ## m na bod masky
const BUMP := 0.018
const BED_DEPTH := 0.24
const WATER_Y := -0.075
const WATER_HALF := 1.05
const CLEARING := Vector2(1.0, 3.5)

## Osa potoka zhuštěná Catmull-Rom po zhruba 0,5 m.
static func creek_points() -> PackedVector2Array:
	var c := WorldMap.CREEK
	var out := PackedVector2Array()
	var pts: Array[Vector2] = [c[0] * 2.0 - c[1]]
	pts.append_array(c)
	pts.append(c[-1] * 2.0 - c[-2])
	for i in range(1, pts.size() - 2):
		var n := ceili(pts[i].distance_to(pts[i + 1]) / 0.5)
		for k in n:
			out.append(pts[i].cubic_interpolate(pts[i + 1], pts[i - 1], pts[i + 2], float(k) / n))
	out.append(c[-1])
	return out

## Šířka hladiny (poloviční) v metrech po proudu: břehy nejsou rovnoběžné.
static func half_width(along: float) -> float:
	return WATER_HALF * (1.0 + 0.2 * sin(along * 0.9) + 0.14 * sin(along * 2.3 + 1.0) + 0.08 * sin(along * 5.1))

## Vyšlapané cesty: trasa útěku a pěšinky z mýtiny k nejčastějším místům.
static func paths() -> Array:
	var out: Array = [PackedVector2Array(WorldMap.ESCAPE)]
	var hub := Vector2(-0.2, 2.6)
	for p: Vector2 in [Vector2(-0.73, 0.4), WorldMap.LOG_PILES[0], WorldMap.LOG_PILES[1], WorldMap.LOG_PILES[2], WorldMap.SITES["potok"], WorldMap.SITES["dynamo"], Vector2(11.5, -1.6)]:
		var mid := hub.lerp(p, 0.5) + (p - hub).orthogonal().normalized() * 0.5
		out.append(PackedVector2Array([hub, mid, p]))
	return out

static func path_distance(p: Vector2, list: Array) -> float:
	var best := 1e9
	for line: PackedVector2Array in list:
		for i in line.size() - 1:
			best = minf(best, Geometry2D.get_closest_point_to_segment(p, line[i], line[i + 1]).distance_to(p))
	return best

## Maska na procesoru i pro shader: R cesta, G kmen, B potok, A louka.
static func mask_image() -> Image:
	var w := int(AREA.size.x / MASK_RES)
	var h := int(AREA.size.y / MASK_RES)
	var data := PackedByteArray()
	data.resize(w * h * 4)
	var blobs: Array[Vector3] = [Vector3(CLEARING.x, CLEARING.y, 7.5), Vector3(-6, 9, 5), Vector3(-14, 15, 5), Vector3(-23, 36, 7), Vector3(13, 16, 5), Vector3(29, 11, 5), Vector3(27, 33, 6), Vector3(16, 3, 4), Vector3(36, -1, 5), Vector3(-2, 24, 8)]
	for b in blobs:
		_stamp(data, w, h, Vector2(b.x, b.y), b.z, 3, b.z * 0.25)
	for t in WorldMap.trees():
		_stamp(data, w, h, t.pos, t.r * 2.0 + 1.5, 1, t.r + 0.2)
	for line: PackedVector2Array in paths():
		for i in line.size() - 1:
			var n := ceili(line[i].distance_to(line[i + 1]) / 0.3)
			for k in n + 1:
				_stamp(data, w, h, line[i].lerp(line[i + 1], float(k) / n), 0.95, 0, 0.2)
	for p in creek_points():
		_stamp(data, w, h, p, 2.0, 2, 0.6)
	for p: Vector2 in WorldMap.LOG_PILES:
		_stamp(data, w, h, p, 1.5, 0, 0.3)
	return Image.create_from_data(w, h, false, Image.FORMAT_RGBA8, data)

static func _stamp(data: PackedByteArray, w: int, h: int, c: Vector2, radius: float, channel: int, inner: float) -> void:
	var lo := (c - Vector2(radius, radius) - AREA.position) / MASK_RES
	var hi := (c + Vector2(radius, radius) - AREA.position) / MASK_RES
	for j in range(maxi(int(lo.y), 0), mini(int(hi.y) + 1, h)):
		var dz := AREA.position.y + (j + 0.5) * MASK_RES - c.y
		for i in range(maxi(int(lo.x), 0), mini(int(hi.x) + 1, w)):
			var dx := AREA.position.x + (i + 0.5) * MASK_RES - c.x
			var d := sqrt(dx * dx + dz * dz)
			if d >= radius:
				continue
			var v := int(255.0 * clampf((radius - d) / (radius - inner), 0.0, 1.0))
			var at := (j * w + i) * 4 + channel
			if v > data[at]:
				data[at] = v

static func mesh(mat: Material) -> ArrayMesh:
	var nx := int(AREA.size.x / CELL) + 1
	var nz := int(AREA.size.y / CELL) + 1
	var noise := FastNoiseLite.new()
	noise.seed = 5
	noise.frequency = 0.35
	# vzdálenost od osy potoka jen pro vrcholy v okolí
	var creek := {}
	for p in creek_points():
		var ci := int((p.x - AREA.position.x) / CELL)
		var cj := int((p.y - AREA.position.y) / CELL)
		for j in range(cj - 4, cj + 5):
			for i in range(ci - 4, ci + 5):
				if i < 0 or j < 0 or i >= nx or j >= nz:
					continue
				var d := p.distance_to(AREA.position + Vector2(i, j) * CELL)
				var key := j * nx + i
				if d < creek.get(key, 9.0):
					creek[key] = d
	var verts := PackedVector3Array()
	var normals := PackedVector3Array()
	var idx := PackedInt32Array()
	verts.resize(nx * nz)
	normals.resize(nx * nz)
	for j in nz:
		for i in nx:
			var x := AREA.position.x + i * CELL
			var z := AREA.position.y + j * CELL
			var y := noise.get_noise_2d(x, z) * BUMP
			var d: float = creek.get(j * nx + i, 9.0)
			var wob := noise.get_noise_2d(x * 4.0 + 31.0, z * 4.0)
			y -= BED_DEPTH * smoothstep(1.35 + wob * 0.5, 0.35, d)
			verts[j * nx + i] = Vector3(x, y, z)
	for j in nz:
		for i in nx:
			var a := verts[j * nx + maxi(i - 1, 0)]
			var b := verts[j * nx + mini(i + 1, nx - 1)]
			var c := verts[maxi(j - 1, 0) * nx + i]
			var d := verts[mini(j + 1, nz - 1) * nx + i]
			normals[j * nx + i] = (d - c).cross(b - a).normalized()
	for j in nz - 1:
		for i in nx - 1:
			var p := j * nx + i
			idx.append_array([p, p + 1, p + nx + 1, p, p + nx + 1, p + nx])
	var arr := []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = verts
	arr[Mesh.ARRAY_NORMAL] = normals
	arr[Mesh.ARRAY_INDEX] = idx
	var m := ArrayMesh.new()
	m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	m.surface_set_material(0, mat)
	return m

## Pás vody podél osy; UV.x napříč, UV.y metry po proudu.
static func water_mesh(mat: Material) -> ArrayMesh:
	var pts := creek_points()
	var b := LesMesh.Builder.new()
	var length := 0.0
	var across := 6
	for i in pts.size():
		var dir := (pts[mini(i + 1, pts.size() - 1)] - pts[maxi(i - 1, 0)]).normalized()
		var side := Vector2(-dir.y, dir.x)
		if i > 0:
			length += pts[i].distance_to(pts[i - 1])
		var half := half_width(length) * 1.1
		for k in across + 1:
			var p := pts[i] + side * (float(k) / across * 2.0 - 1.0) * half
			b.add(Vector3(p.x, WATER_Y, p.y), Vector3.UP, Vector2(float(k) / across, length), Color.WHITE)
	for i in pts.size() - 1:
		for k in across:
			var p := i * (across + 1) + k
			b.quad(p + 1, p, p + across + 1, p + across + 2)
	return b.commit(ArrayMesh.new(), mat, true)
