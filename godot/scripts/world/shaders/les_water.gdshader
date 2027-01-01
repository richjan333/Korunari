shader_type spatial;
render_mode blend_mix, depth_draw_never, cull_back, diffuse_burley, specular_schlick_ggx;
#include "res://scripts/world/shaders/les_common.gdshaderinc"

uniform sampler2D screen : hint_screen_texture, filter_linear_mipmap;
uniform sampler2D depth : hint_depth_texture;
uniform sampler2D normals : hint_normal, filter_linear_mipmap;
uniform sampler2D noise : filter_linear_mipmap;
uniform vec3 deep : source_color = vec3(0.035, 0.085, 0.085);
global uniform vec3 les_sky; // barva oblohy v odrazu (lineárně), nastavuje sky_view

void fragment() {
	// UV.x = napříč koryta (0..1), UV.y = délka po proudu v metrech
	vec2 f = vec2(UV.x * 1.6, UV.y * 0.55);
	vec3 n1 = texture(normals, f + vec2(0.03, -TIME * 0.16)).rgb;
	vec3 n2 = texture(normals, f * 1.9 + vec2(-0.05, -TIME * 0.37)).rgb;
	vec3 nm = normalize(n1 + n2 - 1.0);
	NORMAL_MAP = nm * 0.5 + 0.5;
	NORMAL_MAP_DEPTH = 0.55;

	float scene = textureLod(depth, SCREEN_UV, 0.0).r;
	vec4 v = INV_PROJECTION_MATRIX * vec4(SCREEN_UV * 2.0 - 1.0, scene, 1.0);
	float thick = clamp(VERTEX.z - v.z / v.w, 0.0, 2.0);
	vec2 off = (nm.xy - 0.5) * 0.035 * clamp(thick * 4.0, 0.0, 1.0);
	vec3 below = textureLod(screen, SCREEN_UV + off, 0.0).rgb;
	vec3 col = mix(below * vec3(0.95, 1.05, 0.85), deep * clamp(les_sky.g * 5.0, 0.05, 1.0), clamp(thick * 1.0, 0.0, 0.3));

	float fres = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 3.0);
	float edge = abs(UV.x - 0.5) * 2.0;
	// hlubší tmavý střed, u břehů je vidět až na dno
	float mid = 1.0 - smoothstep(0.15, 0.8, edge + (texture(noise, f * vec2(0.7, 0.3)).r - 0.5) * 0.5);
	col = mix(col, deep * clamp(les_sky.g * 5.0, 0.05, 1.0), mid * 0.32);
	// odraz: tmavé kmeny a mezi nimi světlé kusy oblohy
	float mirror = smoothstep(0.5, 0.72, texture(noise, vec2(UV.x * 0.45, UV.y * 0.07) + (nm.xy - 0.5) * 0.6).r);
	vec3 refl = mix(les_sky * 0.08, les_sky * 2.3, mirror);
	float a = clamp(thick * 16.0, 0.0, 1.0);
	EMISSION = mix(col, refl, clamp(0.08 + mirror * 0.42 + fres * 1.4, 0.0, 0.7)) * a + below * (1.0 - a);
	// drobné jiskření na vlnkách a tenká pěna u břehu
	float glint = smoothstep(0.74, 0.86, texture(noise, f * vec2(2.6, 1.6) - vec2(0.0, TIME * 0.4) + (nm.xy - 0.5) * 0.7).r) * mid;
	float foam = smoothstep(0.03, 0.012, thick) * smoothstep(0.004, 0.012, thick) * smoothstep(0.52, 0.7, texture(noise, f * vec2(2.2, 1.7) - vec2(0.0, TIME * 0.25)).r);
	EMISSION += les_sky * (glint * 0.5 + foam * 0.45);
	ALBEDO = vec3(0.0);
	ROUGHNESS = 0.07;
	SPECULAR = 0.1;
	ALPHA = 1.0;
}
