shader_type spatial;
// Cizí světlo na obzoru: drobné jádro a rozpité halo v mlze, občas zakolísá.
render_mode unshaded, blend_add, depth_draw_never, shadows_disabled, fog_disabled;

void vertex() {
	MODELVIEW_MATRIX = VIEW_MATRIX * mat4(INV_VIEW_MATRIX[0], INV_VIEW_MATRIX[1], INV_VIEW_MATRIX[2], MODEL_MATRIX[3]);
}

void fragment() {
	float d = length(UV * 2.0 - 1.0);
	float flicker = 0.8 + 0.2 * sin(TIME * 2.3) * sin(TIME * 0.71 + 1.0);
	float mist = 0.75 + 0.25 * sin(TIME * 0.23);
	ALBEDO = vec3(1.0, 0.7, 0.34) * (smoothstep(0.09, 0.0, d) * 5.0 + exp(-d * d * 14.0) * 0.5 * mist + exp(-d * 3.5) * 0.12) * flicker;
	ALPHA = smoothstep(1.0, 0.6, d);
}
