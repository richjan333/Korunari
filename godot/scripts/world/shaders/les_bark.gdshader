shader_type spatial;
render_mode diffuse_burley;
#include "res://scripts/world/shaders/les_common.gdshaderinc"

uniform sampler2D bark : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D bark_n : hint_normal, filter_linear_mipmap_anisotropic;
uniform sampler2D moss : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D noise : filter_linear_mipmap;
uniform vec3 tint : source_color = vec3(1.0);
uniform float moss_amount = 1.0;
uniform float base_dark = 0.0; // tmavá borka u paty (bříza)
uniform float limb = 0.0; // 1 = větve koruny, mizí spolu s listím

varying vec3 wpos;
varying vec3 wn;

void vertex() {
	float r = length(MODEL_MATRIX[0].xyz);
	// kmen má UV.x = obvod 0..1; počet opakování podle skutečného poloměru
	UV.x *= max(1.0, round(6.283 * r / 1.1));
	UV.y /= 1.6;
	wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	wn = normalize(MODEL_NORMAL_MATRIX * NORMAL);
}

void fragment() {
	if (!IN_SHADOW_PASS && les_dither(FRAGCOORD.xy, TIME) < les_hide(wpos, CAMERA_POSITION_WORLD, limb)) {
		discard;
	}
	vec3 c = texture(bark, UV).rgb * tint * COLOR.g;
	vec2 mu = vec2(UV.x, UV.y * 1.6) * 0.9;
	float n = texture(noise, vec2(wpos.x + wpos.z, wpos.y) * 0.23).r;
	// mech dole a na severní (stinné) straně
	float m = COLOR.r + max(0.0, -wn.z) * 0.35 * (1.0 - smoothstep(1.0, 7.0, wpos.y));
	m = smoothstep(0.35, 0.75, m * moss_amount + (n - 0.5) * 0.9);
	vec3 mc = texture(moss, mu).rgb * vec3(0.95, 1.05, 0.6);
	c = mix(c, mc, m);
	// kůra je hnědá: teplé slunce ji nesmí přebarvit do oranžova
	c = mix(vec3(dot(c, vec3(0.3, 0.55, 0.15))) * vec3(1.06, 0.98, 0.9), c, 0.55);
	c *= 1.0 - base_dark * (1.0 - smoothstep(0.2, 2.2, wpos.y + (n - 0.5) * 1.5));
	ALBEDO = c * (1.0 - les_wet * 0.35);
	NORMAL_MAP = texture(bark_n, UV).rgb;
	NORMAL_MAP_DEPTH = mix(1.4, 0.6, m);
	ROUGHNESS = mix(0.92, 0.4, les_wet);
	SPECULAR = 0.25;
}
