global uniform float les_wet;
uniform sampler2D albedo_tex : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D normal_tex : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D rough_tex : hint_default_white, filter_linear_mipmap, repeat_enable;
uniform vec3 base = vec3(1.0);
uniform float tex_mix = 1.0;
uniform float uv_scale = 1.0;
uniform float metallic = 0.0;
uniform float roughness = 0.85;
uniform float normal_depth = 1.0;
uniform float grime = 0.35;

varying vec3 wpos;

void vertex() {
	wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

float h3(vec3 p) {
	p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
	p *= 17.0;
	return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float vnoise(vec3 p) {
	vec3 i = floor(p);
	vec3 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
		mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}

void fragment() {
	if (!IN_SHADOW_PASS && stavby_faded(fade, FRAGCOORD.xy, TIME)) {
		discard;
	}
	vec2 uv = UV * uv_scale;
	vec3 tex = mix(vec3(0.5), texture(albedo_tex, uv).rgb, tex_mix);
	float n = vnoise(wpos * 3.1) * 0.65 + vnoise(wpos * 11.0) * 0.35;
	ALBEDO = tex * base * COLOR.rgb * mix(1.0, 0.55 + n * 0.9, grime);
	NORMAL_MAP = texture(normal_tex, uv).rgb;
	NORMAL_MAP_DEPTH = normal_depth;
	ROUGHNESS = clamp(roughness * mix(0.75, 1.25, texture(rough_tex, uv).r), 0.05, 1.0);
	METALLIC = metallic;
	SPECULAR = 0.3;
	// déšť: ztmavne a leskne se, na vodorovných plochách nejvíc
	float wet = les_wet * mix(0.6, 1.0, clamp((INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).y, 0.0, 1.0));
	ALBEDO *= 1.0 - wet * 0.4;
	ROUGHNESS = mix(ROUGHNESS, 0.16 + n * 0.22, wet);
	SPECULAR = 0.3 + wet * 0.3;
}
