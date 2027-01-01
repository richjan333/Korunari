// Společné dítherované zprůhlednění: stejný materiál před i po, stíny se nemění.
instance uniform float fade = 0.0;

float stavby_ign(vec2 p) {
	return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

// Vzor se každý snímek posune, TAA ho pak slije do hladké průhlednosti.
bool stavby_faded(float k, vec2 coord, float time) {
	return k > 0.001 && k > stavby_ign(coord + mod(floor(time * 60.0), 16.0) * 5.588238);
}
