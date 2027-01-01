class_name Quality
## Úrovně grafiky: 0 Nejvyšší (výchozí), 1 Vysoká, 2 Střední, 3 Nízká. Nejvyšší je základ, nižší jen ubírají.
## Ohně hoří a svítí na všech úrovních stejně; mění se jen ostrost jejich stínů.
## Díly vzhledu čtou Quality.cfg() a ve skupině GROUP mají on_quality().

const GROUP := "kvalita"
## Vrstva pro porost, který nevrhá stíny od ohňů, lamp a lucern (jen od slunce a měsíce).
const NO_OMNI_LAYER := 2

const LEVELS: Array[Dictionary] = [
	{"reach": 1.0, "near": 24.0, "density": 1.0, "mesh_lod": 1.0, "dir_size": 4096, "dir_soft": 2, "splits": 4, "low_crowns": false, "sun_dist": 50.0, "moon_dist": 40.0,
		"atlas": 4096, "pos_soft": 3, "omni_shadow_to": 30.0, "sdfgi": true, "cascades": 4, "gi_half": true, "gi_rays": 1,
		"ssao": true, "ssao_q": 2, "ssil": true, "ssil_q": 0, "fog": true, "fog_size": 64, "taa": true, "scale": 1.0, "particles": 1.0},
	{"reach": 0.85, "near": 20.0, "density": 0.85, "mesh_lod": 2.0, "dir_size": 3072, "dir_soft": 2, "splits": 4, "low_crowns": false, "sun_dist": 48.0, "moon_dist": 36.0,
		"atlas": 4096, "pos_soft": 2, "omni_shadow_to": 26.0, "sdfgi": true, "cascades": 3, "gi_half": true, "gi_rays": 1,
		"ssao": true, "ssao_q": 1, "ssil": true, "ssil_q": 0, "fog": true, "fog_size": 64, "taa": true, "scale": 0.85, "particles": 0.8},
	{"reach": 0.7, "near": 16.0, "density": 0.65, "mesh_lod": 4.0, "dir_size": 2048, "dir_soft": 1, "splits": 2, "low_crowns": true, "sun_dist": 40.0, "moon_dist": 30.0,
		"atlas": 2048, "pos_soft": 1, "omni_shadow_to": 18.0, "sdfgi": false, "cascades": 3, "gi_half": true, "gi_rays": 0,
		"ssao": true, "ssao_q": 1, "ssil": false, "ssil_q": 0, "fog": true, "fog_size": 64, "taa": true, "scale": 0.77, "particles": 0.6},
	{"reach": 0.55, "near": 12.0, "density": 0.4, "mesh_lod": 8.0, "dir_size": 2048, "dir_soft": 0, "splits": 2, "low_crowns": true, "sun_dist": 32.0, "moon_dist": 26.0,
		"atlas": 2048, "pos_soft": 0, "omni_shadow_to": 14.0, "sdfgi": false, "cascades": 3, "gi_half": true, "gi_rays": 0,
		"ssao": false, "ssao_q": 0, "ssil": false, "ssil_q": 0, "fog": false, "fog_size": 48, "taa": false, "scale": 0.67, "particles": 0.4},
]

static var level := 0

static func cfg() -> Dictionary:
	return LEVELS[level]

static func apply(new_level: int) -> void:
	level = clampi(new_level, 0, LEVELS.size() - 1)
	var c := cfg()
	RenderingServer.directional_shadow_atlas_set_size(c.dir_size, true)
	RenderingServer.directional_soft_shadow_filter_set_quality(c.dir_soft)
	RenderingServer.positional_soft_shadow_filter_set_quality(c.pos_soft)
	RenderingServer.environment_set_ssao_quality(c.ssao_q, true, 0.5, 2, 50.0, 300.0)
	RenderingServer.environment_set_ssil_quality(c.ssil_q, true, 0.5, 4, 50.0, 300.0)
	RenderingServer.gi_set_use_half_resolution(c.gi_half)
	RenderingServer.environment_set_sdfgi_ray_count(c.gi_rays)
	RenderingServer.environment_set_volumetric_fog_volume_size(c.fog_size, c.fog_size)
	var tree := Engine.get_main_loop() as SceneTree
	if tree == null:
		return
	var view := tree.root
	view.positional_shadow_atlas_size = c.atlas
	view.mesh_lod_threshold = c.mesh_lod
	view.use_taa = c.taa
	view.screen_space_aa = Viewport.SCREEN_SPACE_AA_DISABLED if c.taa else Viewport.SCREEN_SPACE_AA_FXAA
	view.scaling_3d_mode = Viewport.SCALING_3D_MODE_FSR if c.scale < 1.0 else Viewport.SCALING_3D_MODE_BILINEAR
	view.scaling_3d_scale = c.scale
	tree.call_group(GROUP, "on_quality")
	refresh_lights(tree)

## Jedno nastavení pro stínové světlo ohně, lampy i lucerny: co vrhá stíny a odkdy se v dálce nepočítají.
## Světlo samo svítí dál (begin je za dohledem), slábnou jen jeho stíny mimo záběr.
static func setup_light(l: Light3D) -> void:
	l.shadow_caster_mask = 0xFFFFFFFF & ~(1 << (NO_OMNI_LAYER - 1))
	l.distance_fade_enabled = true
	l.distance_fade_begin = 70.0
	l.distance_fade_length = 10.0
	l.distance_fade_shadow = cfg().omni_shadow_to
	l.add_to_group(GROUP + "_svetlo")

## Vzdálenost stínů se po změně úrovně přenese i na už stojící světla.
static func refresh_lights(tree: SceneTree) -> void:
	for l: Node in tree.get_nodes_in_group(GROUP + "_svetlo"):
		(l as Light3D).distance_fade_shadow = cfg().omni_shadow_to
