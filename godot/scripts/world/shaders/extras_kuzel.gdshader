shader_type spatial;
// Pára ve světle reflektoru: měkký kužel, který řídne do dálky a na obrysu; v něm plynoucí chuchvalce.
render_mode unshaded, blend_add, cull_disabled, depth_draw_never, shadows_disabled, fog_disabled;

uniform sampler3D noise_tex : filter_linear, repeat_enable;
uniform sampler2D depth_tex : hint_depth_texture, filter_nearest;
uniform vec3 tint : source_color = vec3(1.0, 0.9, 0.68);
uniform float strength = 0.16;
instance uniform float half_len = 8.5;

varying float along;
varying vec3 wpos;

void vertex() {
	along = clamp(0.5 - VERTEX.y / (half_len * 2.0), 0.0, 1.0);
	wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
	float facing = abs(dot(normalize(NORMAL), VIEW));
	float depth = textureLod(depth_tex, SCREEN_UV, 0.0).r;
	vec4 view = INV_PROJECTION_MATRIX * vec4(SCREEN_UV * 2.0 - 1.0, depth, 1.0);
	float soft = clamp((VERTEX.z - view.z / view.w) / 0.9, 0.0, 1.0);
	float n = texture(noise_tex, wpos * 0.22 + vec3(TIME * 0.045, -TIME * 0.02, TIME * 0.03)).r;
	float m = texture(noise_tex, wpos * 0.7 - vec3(TIME * 0.09, TIME * 0.04, 0.0)).r;
	float steam = smoothstep(0.3, 0.75, n * 0.65 + m * 0.35) * 1.3 + 0.25;
	ALBEDO = tint;
	ALPHA = strength * pow(facing, 2.2) * pow(1.0 - along, 1.5) * smoothstep(0.0, 0.02, along) * steam * soft;
}
