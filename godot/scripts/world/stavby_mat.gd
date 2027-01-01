class_name StavbyMat
## Sdílené materiály staveb. Jeden shader pro všechny povrchy, aby zprůhlednění neměnilo vzhled.
## Zásoba je statická; barevné odstíny kusů nese barva vrcholů.

const SHADERS := "res://scripts/world/shaders/"
const TEX := "res://assets/tex/"

static var _cache := {}
static var _noise: ImageTexture3D = null

## jméno → [textura, base (násobič, může přes 1), metallic, roughness, normal, uv_scale, grime, tex_mix]
const KINDS := {
	"wood": ["ph_timber", Vector3(1.85, 1.36, 0.88), 0.0, 0.82, 1.3, 1.0, 0.45, 1.0],
	"wood_dark": ["ph_timber", Vector3(0.95, 0.66, 0.42), 0.0, 0.85, 1.3, 1.0, 0.5, 1.0],
	"endgrain": ["ph_timber", Vector3(1.9, 1.4, 0.88), 0.0, 0.9, 0.6, 2.6, 0.3, 1.0],
	"iron": ["ph_rust", Vector3(0.3, 0.28, 0.3), 0.7, 0.5, 0.7, 1.4, 0.4, 1.0],
	"rust": ["ph_rust", Vector3(0.85, 0.72, 0.62), 0.45, 0.65, 1.0, 1.2, 0.35, 1.0],
	"metal": ["ph_rust", Vector3(0.9, 1.0, 1.15), 0.75, 0.35, 0.4, 0.7, 0.2, 0.35],
	"brass": ["ph_rust", Vector3(1.9, 1.35, 0.55), 0.85, 0.35, 0.3, 1.0, 0.2, 0.2],
	"cloth": ["ph_cloth", Vector3(1.9, 1.9, 1.9), 0.0, 0.95, 1.4, 2.0, 0.25, 1.0],
	"rope": ["ph_cloth", Vector3(0.6, 0.45, 0.27), 0.0, 0.95, 2.0, 5.0, 0.5, 1.0],
	"burlap": ["ph_cloth", Vector3(0.95, 0.8, 0.52), 0.0, 0.98, 3.0, 3.2, 0.8, 1.0],
	"bark": ["ph_bark", Vector3(1.35, 1.15, 0.95), 0.0, 0.92, 1.4, 2.0, 0.3, 1.0],
	"soil": ["ph_soil", Vector3(0.75, 0.65, 0.55), 0.0, 0.97, 1.5, 1.6, 0.4, 1.0],
	"moss": ["moss", Vector3(1.5, 1.5, 1.1), 0.0, 0.95, 1.2, 2.0, 0.4, 1.0],
	"paint": ["ph_cloth", Vector3(1.6, 1.6, 1.6), 0.0, 0.55, 0.3, 1.0, 0.25, 0.25],
	"glass": ["ph_rust", Vector3(0.1, 0.17, 0.2), 0.55, 0.1, 0.1, 0.5, 0.25, 0.3],
	"rubber": ["ph_cloth", Vector3(0.14, 0.14, 0.15), 0.0, 0.8, 1.2, 3.0, 0.3, 1.0],
	"leaf": ["moss", Vector3(1.7, 1.9, 1.1), 0.0, 0.75, 0.5, 2.0, 0.3, 0.6],
}
const DOUBLE_SIDED := ["leaf"]

static func surface(kind: String) -> ShaderMaterial:
	if _cache.has(kind):
		return _cache[kind]
	LesGlobals.ensure()
	var k: Array = KINDS[kind]
	var m := ShaderMaterial.new()
	m.shader = load(SHADERS + ("stavby_povrch_oboustranny.gdshader" if DOUBLE_SIDED.has(kind) else "stavby_povrch.gdshader"))
	m.set_shader_parameter("albedo_tex", load(TEX + k[0] + ".webp"))
	m.set_shader_parameter("normal_tex", load(TEX + k[0] + "-n.webp"))
	if ResourceLoader.exists(TEX + k[0] + "-r.webp"):
		m.set_shader_parameter("rough_tex", load(TEX + k[0] + "-r.webp"))
	m.set_shader_parameter("base", k[1])
	m.set_shader_parameter("metallic", k[2])
	m.set_shader_parameter("roughness", k[3])
	m.set_shader_parameter("normal_depth", k[4])
	m.set_shader_parameter("uv_scale", k[5])
	m.set_shader_parameter("grime", k[6])
	m.set_shader_parameter("tex_mix", k[7])
	_cache[kind] = m
	return m

static func tarp() -> ShaderMaterial:
	if not _cache.has("tarp"):
		LesGlobals.ensure()
		var m := ShaderMaterial.new()
		m.shader = load(SHADERS + "stavby_plachta.gdshader")
		m.set_shader_parameter("albedo_tex", load(TEX + "ph_cloth.webp"))
		m.set_shader_parameter("normal_tex", load(TEX + "ph_cloth-n.webp"))
		_cache["tarp"] = m
	return _cache["tarp"]

## Objednaný (ještě nepostavený) kus: průsvitný jantar.
static func ghost() -> StandardMaterial3D:
	if not _cache.has("ghost"):
		var m := StandardMaterial3D.new()
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		m.albedo_color = Color(1.0, 0.72, 0.28, 0.3)
		m.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
		_cache["ghost"] = m
	return _cache["ghost"]

## Bezešvý 3D šum 48³, počítaný v kódu (hned a vždy stejný).
static func noise3d() -> ImageTexture3D:
	if _noise:
		return _noise
	var fn := FastNoiseLite.new()
	fn.seed = 7
	fn.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	fn.frequency = 0.11
	fn.fractal_octaves = 3
	const N := 48
	var imgs: Array[Image] = []
	for z in N:
		var data := PackedByteArray()
		data.resize(N * N)
		for y in N:
			for x in N:
				# bezešvost: míchání posunutých kopií přes celý okraj
				var v := 0.0
				var wx := float(x) / N
				var wy := float(y) / N
				var wz := float(z) / N
				for i in 8:
					var ox := i & 1
					var oy := (i >> 1) & 1
					var oz := (i >> 2) & 1
					var w := (wx if ox else 1.0 - wx) * (wy if oy else 1.0 - wy) * (wz if oz else 1.0 - wz)
					if w > 0.0:
						v += w * fn.get_noise_3d(x - ox * N, y - oy * N, z - oz * N)
				data[y * N + x] = int(clampf(0.5 + v * 1.25, 0.0, 1.0) * 255.0)
		imgs.append(Image.create_from_data(N, N, false, Image.FORMAT_R8, data))
	_noise = ImageTexture3D.new()
	_noise.create(Image.FORMAT_R8, N, N, N, false, imgs)
	return _noise

## Nastaví zprůhlednění všem kusům pod uzlem (jen povrchy se shaderem ho čtou).
static func set_fade(root: Node, k: float) -> void:
	if root is GeometryInstance3D:
		(root as GeometryInstance3D).set_instance_shader_parameter("fade", k)
	for c in root.get_children():
		set_fade(c, k)
