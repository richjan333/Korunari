extends GutTest
## Úrovně grafiky (scripts/world/quality.gd).

func after_each() -> void:
	Quality.apply(0)

func test_nejvyssi_je_vychozi_a_nizsi_jen_ubiraji() -> void:
	assert_eq(Quality.LEVELS.size(), Settings.QUALITY_NAMES.size())
	for i in range(1, Quality.LEVELS.size()):
		var hi: Dictionary = Quality.LEVELS[i - 1]
		var lo: Dictionary = Quality.LEVELS[i]
		for key: String in ["reach", "near", "density", "dir_size", "sun_dist", "moon_dist", "atlas", "omni_shadow_to", "scale", "particles", "fog_size"]:
			assert_lte(float(lo[key]), float(hi[key]), "%s na úrovni %d" % [key, i])
		assert_gte(float(lo.mesh_lod), float(hi.mesh_lod))

func test_apply_meni_zobrazeni_a_orezava_rozsah() -> void:
	Quality.apply(3)
	assert_eq(get_tree().root.use_taa, false)
	assert_almost_eq(get_tree().root.scaling_3d_scale, 0.67, 0.001)
	Quality.apply(99)
	assert_eq(Quality.level, 3)
	Quality.apply(-1)
	assert_eq(Quality.level, 0)
	assert_eq(get_tree().root.use_taa, true)

## Ohně hoří a svítí na všech úrovních stejně, mění se jen dosah jejich stínů.
func test_ohne_sviti_na_vsech_urovnich_stejne() -> void:
	var fire := FireView.create("pit")
	fire.dark_override = 1.0
	add_child_autofree(fire)
	var reference := [fire.energy_base, fire.light.omni_range, fire.light.light_color]
	for level in Quality.LEVELS.size():
		Quality.apply(level)
		fire.set_power(1.0)
		assert_eq([fire.energy_base, fire.light.omni_range, fire.light.light_color], reference)
		assert_true(fire.light.visible and fire.light.shadow_enabled)
		assert_eq(fire.light.distance_fade_shadow, float(Quality.cfg().omni_shadow_to))
	# porost na vlastní vrstvě stíny od ohňů nevrhá
	assert_eq(fire.light.shadow_caster_mask & (1 << (Quality.NO_OMNI_LAYER - 1)), 0)

func test_postava_ma_jeden_stin() -> void:
	var v := CharacterView.create("marta")
	add_child_autofree(v)
	var casting := 0
	for mi: MeshInstance3D in v.skeleton.find_children("*", "MeshInstance3D", true, false):
		if mi.visible and mi.cast_shadow != GeometryInstance3D.SHADOW_CASTING_SETTING_OFF:
			casting += 1
	assert_eq(casting, 1)
