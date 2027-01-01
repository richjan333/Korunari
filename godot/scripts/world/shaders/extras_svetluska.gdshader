shader_type spatial;
// Světluška: bloudí kolem svého místa a pomalu pohasíná.
render_mode unshaded, blend_add, depth_draw_never, shadows_disabled;

uniform float amount = 1.0;
varying float glow;

void vertex() {
	vec4 c = INSTANCE_CUSTOM;
	float t = TIME * (0.25 + c.x * 0.3) + c.y * 50.0;
	vec3 p = MODEL_MATRIX[3].xyz + vec3(sin(t * 1.3) + 0.4 * sin(t * 3.1), 0.35 * sin(t * 1.9 + c.z * 6.0), cos(t * 0.9) + 0.4 * cos(t * 2.7)) * vec3(0.45, 0.5, 0.45);
	p.y = max(p.y, 0.08);
	glow = pow(max(0.0, sin(TIME * (0.8 + c.z) + c.w * 30.0)), 3.0) * amount;
	MODELVIEW_MATRIX = VIEW_MATRIX * mat4(INV_VIEW_MATRIX[0], INV_VIEW_MATRIX[1], INV_VIEW_MATRIX[2], vec4(p, 1.0));
}

void fragment() {
	float d = length(UV * 2.0 - 1.0);
	ALBEDO = COLOR.rgb * (smoothstep(0.22, 0.0, d) * 5.0 + exp(-d * d * 7.0) * 0.5);
	ALPHA = glow * smoothstep(1.0, 0.6, d);
}
