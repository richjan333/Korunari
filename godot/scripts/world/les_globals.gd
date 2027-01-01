class_name LesGlobals
## Globální parametry shaderů lesa (přidávají se za běhu, project.godot se nemění) a sdílený šum.

static var _done := false
static var _noise: ImageTexture
static var _normals: ImageTexture

## Musí proběhnout dřív, než se načte první shader lesa.
static func ensure() -> void:
	if _done:
		return
	_done = true
	RenderingServer.global_shader_parameter_add("les_wet", RenderingServer.GLOBAL_VAR_TYPE_FLOAT, 0.0)
	RenderingServer.global_shader_parameter_add("les_sky", RenderingServer.GLOBAL_VAR_TYPE_VEC3, Vector3(0.34, 0.47, 0.56))
	RenderingServer.global_shader_parameter_add("les_player", RenderingServer.GLOBAL_VAR_TYPE_VEC3, Vector3(0.6, 0, 2.2))

static func _fnl(freq: float, octaves: int) -> FastNoiseLite:
	var f := FastNoiseLite.new()
	f.seed = 1912
	f.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	f.frequency = freq
	f.fractal_octaves = octaves
	return f

## Bezešvý šum 256×256, roztažený na celé 0..1.
static func noise() -> ImageTexture:
	if _noise == null:
		var img := _fnl(0.025, 4).get_seamless_image(256, 256)
		img.generate_mipmaps()
		_noise = ImageTexture.create_from_image(img)
	return _noise

## Normálová mapa vlnek pro vodu a louže.
static func normals() -> ImageTexture:
	if _normals == null:
		var img := _fnl(0.04, 3).get_seamless_image(256, 256)
		img.convert(Image.FORMAT_RGBA8)
		img.bump_map_to_normal_map(5.0)
		img.generate_mipmaps()
		_normals = ImageTexture.create_from_image(img)
	return _normals

static func shader(name: String) -> ShaderMaterial:
	ensure()
	var m := ShaderMaterial.new()
	m.shader = load("res://scripts/world/shaders/%s.gdshader" % name)
	return m

static func tex(name: String) -> Texture2D:
	return load("res://assets/tex/" + name)
