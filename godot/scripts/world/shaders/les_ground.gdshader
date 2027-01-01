shader_type spatial;
render_mode diffuse_burley;
#include "res://scripts/world/shaders/les_common.gdshaderinc"

uniform sampler2D litter : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D litter_n : hint_normal, filter_linear_mipmap_anisotropic;
uniform sampler2D soil : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D soil_n : hint_normal, filter_linear_mipmap_anisotropic;
uniform sampler2D meadow : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D meadow_n : hint_normal, filter_linear_mipmap_anisotropic;
uniform sampler2D moss : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D moss_n : hint_normal, filter_linear_mipmap_anisotropic;
uniform sampler2D noise : filter_linear_mipmap;
// R = vyšlapaná cesta, G = stín a jehličí u kmene, B = mokro u potoka, A = louka
uniform sampler2D mask : filter_linear, repeat_disable;
uniform vec4 mask_rect; // x0, z0, šířka, hloubka
global uniform vec3 les_sky;

varying vec3 wpos;

void vertex() {
	wpos = VERTEX;
	TANGENT = normalize(vec3(1.0, 0.0, 0.0) - NORMAL * NORMAL.x);
	BINORMAL = cross(NORMAL, TANGENT) * -1.0;
}

void fragment() {
	vec2 p = wpos.xz;
	float n1 = texture(noise, p * 0.043).r;
	float n2 = texture(noise, p * 0.13 + 0.37).r;
	float n3 = texture(noise, p * 0.47 + 0.11).r;
	vec4 mk = texture(mask, (p - mask_rect.xy) / mask_rect.zw + (vec2(n3, n2) - 0.5) * 0.008);
	// hrabanka ve dvou měřítkách, ať se neopakuje
	vec2 uv1 = p * 0.42;
	vec2 uv2 = mat2(vec2(0.8, 0.6), vec2(-0.6, 0.8)) * p * 0.27;
	float two = smoothstep(0.38, 0.62, n2);
	vec3 c = mix(texture(litter, uv1).rgb, texture(litter, uv2).rgb * vec3(1.08, 0.94, 0.8), two);
	vec3 nm = mix(texture(litter_n, uv1).rgb, texture(litter_n, uv2).rgb, two);

	float w_meadow = smoothstep(0.25, 0.75, mk.a + (n3 - 0.5) * 0.7);
	c = mix(c, texture(meadow, p * 0.3).rgb * vec3(1.0, 1.02, 0.75), w_meadow);
	nm = mix(nm, texture(meadow_n, p * 0.3).rgb, w_meadow);

	float w_moss = smoothstep(0.52, 0.72, n1 * 0.65 + n3 * 0.35 + mk.b * 0.18) * (1.0 - w_meadow * 0.6);
	c = mix(c, texture(moss, p * 0.55).rgb * mix(vec3(0.8, 0.95, 0.45), vec3(1.25, 1.15, 0.5), n2), w_moss);
	nm = mix(nm, texture(moss_n, p * 0.55).rgb, w_moss);

	// holá hlína: cesty, koryto a občasné fleky
	float w_soil = max(smoothstep(0.2, 0.8, mk.r + (n3 - 0.5) * 0.55), smoothstep(0.66, 0.8, 1.0 - n1) * 0.6);
	w_soil = max(w_soil, smoothstep(0.35, 0.8, mk.b));
	c = mix(c, texture(soil, p * 0.38).rgb * vec3(1.12, 0.98, 0.82), w_soil);
	nm = mix(nm, texture(soil_n, p * 0.38).rgb, w_soil);

	// u kmenů tmavší rezavé jehličí
	c *= mix(vec3(1.0), vec3(0.55, 0.44, 0.34), smoothstep(0.0, 0.9, mk.g + (n3 - 0.5) * 0.4) * (1.0 - w_soil * 0.5));
	// velké světlé a tmavé skvrny
	c *= 0.78 + texture(noise, p * 0.019 + 0.6).r * 0.5;
	c *= mix(vec3(1.0), vec3(1.12, 0.98, 0.82), smoothstep(0.45, 0.7, n2));

	float wet = max(les_wet, smoothstep(0.55, 0.95, mk.b));
	float puddle = les_wet * smoothstep(0.52, 0.6, texture(noise, p * 0.21 + 0.8).r);
	ALBEDO = c * (1.0 - wet * 0.38) * (1.0 - puddle * 0.45);
	NORMAL_MAP = mix(nm, vec3(0.5, 0.5, 1.0), puddle);
	NORMAL_MAP_DEPTH = 1.1;
	ROUGHNESS = mix(mix(0.95, 0.36 + n3 * 0.25, wet), 0.05, puddle);
	SPECULAR = 0.2 + wet * 0.35;
	// v louži se zrcadlí obloha a dopadají do ní kapky
	if (puddle > 0.01) {
		vec2 cell = floor(p * 5.0);
		float seed = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
		float life = fract(TIME * 1.4 + seed);
		float ring = smoothstep(0.06, 0.0, abs(length(fract(p * 5.0) - 0.5) - life * 0.45)) * (1.0 - life);
		EMISSION = les_sky * puddle * (0.5 + ring * 5.0);
	}
}
