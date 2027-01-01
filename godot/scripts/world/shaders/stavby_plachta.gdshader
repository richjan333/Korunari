shader_type spatial;
render_mode cull_disabled;
#include "res://scripts/world/shaders/stavby_fade.gdshaderinc"

uniform sampler2D albedo_tex : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D normal_tex : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform vec3 tint : source_color = vec3(0.28, 0.37, 0.23);
uniform vec3 through : source_color = vec3(0.26, 0.3, 0.13);

varying vec3 wpos;

void vertex() {
	wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
	if (!IN_SHADOW_PASS && stavby_faded(fade, FRAGCOORD.xy, TIME)) {
		discard;
	}
	vec3 weave = texture(albedo_tex, UV * 1.6).rgb;
	// fleky od vody a listí, ať látka není jednolitá
	float stain = texture(albedo_tex, wpos.xz * 0.13).r * 0.5 + texture(normal_tex, wpos.xz * 0.37).r * 0.5;
	vec3 col = tint * weave * 2.2 * COLOR.rgb;
	col = mix(col, col * vec3(1.15, 0.86, 0.6), smoothstep(0.42, 0.62, stain));
	ALBEDO = col;
	NORMAL_MAP = texture(normal_tex, UV * 1.6).rgb;
	NORMAL_MAP_DEPTH = 1.2;
	ROUGHNESS = 0.92;
	SPECULAR = 0.15;
	BACKLIGHT = through * weave * 1.4 * COLOR.rgb;
}
