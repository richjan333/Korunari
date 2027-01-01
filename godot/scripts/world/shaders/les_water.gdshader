shader_type spatial;
render_mode blend_mix, depth_draw_never, cull_back, diffuse_burley, specular_schlick_ggx;
#include "res://scripts/world/shaders/les_common.gdshaderinc"

uniform sampler2D screen : hint_screen_texture, filter_linear_mipmap;
uniform sampler2D depth : hint_depth_texture;
uniform sampler2D normals : hint_normal, filter_linear_mipmap;
uniform sampler2D noise : filter_linear_mipmap;
uniform vec3 deep : source_color = vec3(0.012, 0.075, 0.072);
global uniform vec3 les_sky; // barva oblohy v odrazu (lineárně), nastavuje sky_view

void fragment() {
	// UV.x = napříč koryta (0..1), UV.y = délka po proudu v metrech
	vec2 f = vec2(UV.x * 1.6, UV.y * 0.55);
	vec3 n1 = texture(normals, f + vec2(0.03, -TIME * 0.16)).rgb;
	vec3 n2 = texture(normals, f * 2.3 + vec2(-0.05, -TIME * 0.43)).rgb;
	vec3 nm = normalize(n1 + n2 - 1.0);
	NORMAL_MAP = nm * 0.5 + 0.5;
	NORMAL_MAP_DEPTH = 0.9;

	float scene = textureLod(depth, SCREEN_UV, 0.0).r;
	vec4 v = INV_PROJECTION_MATRIX * vec4(SCREEN_UV * 2.0 - 1.0, scene, 1.0);
	float thick = clamp(VERTEX.z - v.z / v.w, 0.0, 2.0);
	vec2 off = (nm.xy - 0.5) * 0.07 * clamp(thick * 5.0, 0.0, 1.0);
	vec3 below = textureLod(screen, SCREEN_UV + off, 0.0).rgb;
	float light = clamp(les_sky.g * 5.0, 0.05, 1.0);
	float edge = abs(UV.x - 0.5) * 2.0;
	float wob = (texture(noise, f * vec2(0.7, 0.3)).r - 0.5) * 0.45;
	// u břehů průzračná (je vidět na kameny na dně), uprostřed tmavě zelenomodrá hloubka
	float mid = 1.0 - smoothstep(0.1, 0.85, edge + wob);
	vec3 clear = below * mix(vec3(1.0), vec3(0.55, 0.92, 0.86), smoothstep(0.0, 0.12, thick));
	vec3 col = mix(clear, deep * light, mid * 0.86);
	float fres = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 3.0);
	// odraz: tmavé koruny a mezi nimi protáhlé kusy oblohy, které plují s proudem
	float mirror = smoothstep(0.6, 0.78, texture(noise, vec2(UV.x * 0.7, UV.y * 0.09 - TIME * 0.015) + (nm.xy - 0.5) * 0.9).r);
	vec3 refl = mix(les_sky * 0.05, les_sky * 2.6, mirror);
	col = mix(col, refl, clamp(mirror * 0.5 + fres * 1.1, 0.0, 0.62));
	// proudnice: tenké světlé šmouhy po proudu
	float flow = texture(noise, vec2(UV.x * 3.4 + (nm.x - 0.5) * 0.5, UV.y * 0.11 - TIME * 0.09)).r;
	col += les_sky * smoothstep(0.62, 0.7, flow) * (1.0 - smoothstep(0.7, 0.78, flow)) * 0.55;
	// jiskření na vlnkách a pěna u břehu
	float spark = texture(noise, f * vec2(4.2, 2.6) - vec2(0.0, TIME * 0.5) + (nm.xy - 0.5) * 1.2).r;
	float glint = smoothstep(0.78, 0.88, spark);
	float foam = smoothstep(0.045, 0.012, thick) * smoothstep(0.003, 0.012, thick) * smoothstep(0.45, 0.68, texture(noise, f * vec2(2.2, 1.7) - vec2(0.0, TIME * 0.25)).r);
	float a = clamp(thick * 20.0, 0.0, 1.0);
	EMISSION = col * a + below * (1.0 - a) + les_sky * (glint * 2.6 * (0.35 + 0.65 * mid) + foam * 0.8);
	ALBEDO = vec3(0.0);
	ROUGHNESS = 0.05;
	SPECULAR = 0.35;
	ALPHA = 1.0;
}
