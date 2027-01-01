shader_type spatial;
render_mode cull_disabled, diffuse_burley;
#include "res://scripts/world/shaders/les_common.gdshaderinc"

uniform sampler2D tex : source_color, hint_default_white, filter_linear_mipmap_anisotropic, repeat_disable;
uniform vec3 tint : source_color = vec3(1.0);
uniform float backlight = 0.45;
uniform float sway = 0.12;
uniform float up_normal = 0.6;
uniform float cutoff = 0.4;
uniform float rough = 0.85;

void vertex() {
	vec3 w = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	float k = clamp(VERTEX.y, 0.0, 1.0) * sway;
	float ph = w.x * 0.7 + w.z * 0.5;
	vec3 o = vec3(sin(TIME * 1.6 + ph) + 0.4 * sin(TIME * 3.7 + ph * 2.3), 0.0, cos(TIME * 1.2 + ph * 0.8)) * k;
	VERTEX += inverse(mat3(MODEL_MATRIX)) * o;
	vec3 n = normalize(MODEL_NORMAL_MATRIX * NORMAL);
	if (n.y < 0.0) {
		n = -n;
	}
	n = normalize(mix(n, vec3(0.0, 1.0, 0.0), up_normal));
	NORMAL = normalize(inverse(MODEL_NORMAL_MATRIX) * n);
}

void fragment() {
	vec4 c = texture(tex, UV);
	float mip = textureQueryLod(tex, UV).y;
	if (c.a * (1.0 + max(mip, 0.0) * 0.28) < cutoff) {
		discard;
	}
	if (!FRONT_FACING) {
		NORMAL = -NORMAL;
	}
	ALBEDO = c.rgb * COLOR.rgb * tint * (1.0 - les_wet * 0.25);
	BACKLIGHT = ALBEDO * backlight;
	ROUGHNESS = mix(rough, 0.35, les_wet);
	SPECULAR = 0.2;
}
