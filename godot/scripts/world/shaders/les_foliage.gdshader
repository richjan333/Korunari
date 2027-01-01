shader_type spatial;
render_mode cull_disabled, diffuse_burley;
#include "res://scripts/world/shaders/les_common.gdshaderinc"

uniform sampler2D tex : source_color, filter_linear_mipmap_anisotropic, repeat_disable;
uniform vec3 tint : source_color = vec3(1.0);
uniform float backlight = 0.5;
uniform float shadow_keep = 0.5;
uniform float cutoff = 0.42;

varying vec3 wpos;
varying vec3 wn;

void vertex() {
	vec3 w = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	// poryvy: pomalé kývání celé větve a drobné chvění špiček
	float a = UV2.y;
	float ph = w.x * 0.21 + w.z * 0.17;
	vec3 sway = vec3(sin(TIME * 0.9 + ph), 0.0, cos(TIME * 0.73 + ph * 1.3)) * 0.035 * a;
	sway.y = sin(TIME * 2.3 + ph * 5.0 + UV2.x * 6.28) * 0.018 * a;
	VERTEX += (inverse(MODEL_MATRIX) * vec4(sway, 0.0)).xyz;
	wpos = w + sway;
	wn = normalize(MODEL_NORMAL_MATRIX * NORMAL);
}

void fragment() {
	vec4 c = texture(tex, UV);
	float mip = textureQueryLod(tex, UV).y;
	if (c.a * (1.0 + max(mip, 0.0) * 0.28) < cutoff) {
		discard;
	}
	if (PROJECTION_MATRIX[3][3] > 0.5) { // stíny (slunce, měsíc): část větví propustí světlo
		if (UV2.x > shadow_keep) {
			discard;
		}
	} else if (les_dither(FRAGCOORD.xy, TIME) < les_hide(wpos, CAMERA_POSITION_WORLD, 1.0)) {
		discard;
	}
	ALBEDO = c.rgb * COLOR.rgb * tint * (1.0 - les_wet * 0.18);
	BACKLIGHT = ALBEDO * backlight;
	ROUGHNESS = mix(0.82, 0.45, les_wet);
	SPECULAR = 0.25;
	NORMAL = normalize((VIEW_MATRIX * vec4(wn, 0.0)).xyz);
}
