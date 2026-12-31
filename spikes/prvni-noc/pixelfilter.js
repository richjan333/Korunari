'use strict';
// Light pixel-art post filter: render at reduced resolution, grade colours, snap to a palette with
// ordered dithering, darken edges, upscale with nearest filtering. Presets are picked with ?filtr=.
window.makePixelFilter = function (T, renderer, preset) {
 const P = {
  // A: golden autumn – gentle 2× pixels, warm grade, soft posterisation
  a: {px: 2, levels: 16, mix: .42, dither: .55, edge: .25, sat: 1.12, contrast: 1.05, lift: [.022, .016, 0], gain: [1.04, 1.015, .92],
      pal: ['1b1a14', '2f2b1c', '4a3f24', '6d5a2e', '96793a', 'b8985a', 'd9c582', 'f6ecc4', '22301c', '35502a', '557a34', '86a644', 'b9cf6a', '6a4a32', '9a6a44', 'cf9a62', '2c3a3c', '4f6a6a', '8fa6a0', 'd3e09a']},
  // B: moss & mist – 2.5× pixels, cool shadows, muted green palette
  b: {px: 2.5, levels: 14, mix: .65, dither: .7, edge: .3, sat: .92, contrast: 1.02, lift: [.03, .06, .08], gain: [1.0, 1.1, 1.08],
      pal: ['0e1412', '17221e', '22332a', '2f4733', '3e5d3a', '557545', '718f52', '93a865', 'b6c283', 'dad8a8', '2a2a26', '4a463a', '6e6550', '978a6a', 'c0b48c', '1d2a32', '34505a', '5a7c80', '8fb0a8']},
  // C: retro dusk – chunky 3× pixels, strong palette, purple shadows, orange light, crisp outlines
  c: {px: 3, levels: 10, mix: .9, dither: 1, edge: .45, sat: 1.3, contrast: 1.12, lift: [.04, -.01, .06], gain: [1.08, 1.0, .92],
      pal: ['13111c', '2a1f3a', '45305a', '6a3f6e', '9a4f6a', 'c8665a', 'e8904e', 'f6c06a', 'fff0b8', '1e3a3a', '2f5a44', '3f7a3c', '5e9c3a', '8cc043', 'c2d85a', '5a3a2a', '8a5a36', '24453c', '6e8a4a', 'b0c0a0']},
 }[preset];
 if (!P) return null;
 const hex = h => new T.Vector3(parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255);
 const pal = P.pal.map(hex); while (pal.length < 20) pal.push(pal[pal.length - 1]);
 const rt = new T.WebGLRenderTarget(4, 4, {minFilter: T.NearestFilter, magFilter: T.NearestFilter, format: T.RGBAFormat});
 rt.texture.encoding = T.sRGBEncoding;
 // hloubka pro levné kontaktní zastínění (jen WebGL 2); s poloviční velikostí obrazu stojí zlomek ms
 const ao = !!renderer.capabilities.isWebGL2; if (ao) { rt.depthTexture = new T.DepthTexture(4, 4); rt.depthTexture.type = T.UnsignedIntType; }
 const mat = new T.ShaderMaterial({
  defines: ao ? {AO: 1} : {},
  uniforms: {tDepth: {value: rt.depthTexture || null}, cam: {value: new T.Vector3(.3, 150, 1)}, night: {value: 0}, aoOn: {value: 1}, tSrc: {value: rt.texture}, res: {value: new T.Vector2(4, 4)}, pal: {value: pal}, U: {value: new T.Vector4(P.levels, P.mix, P.dither, P.edge)}, sat: {value: P.sat}, con: {value: P.contrast}, lift: {value: new T.Vector3(...P.lift)}, gain: {value: new T.Vector3(...P.gain)}},
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `uniform sampler2D tSrc; uniform vec2 res; uniform vec3 pal[20]; uniform vec4 U; uniform float sat, con; uniform vec3 lift, gain; varying vec2 vUv;
   float bayer(vec2 p){ vec2 q = mod(floor(p), 4.); int i = int(q.x + q.y * 4.);
    float m[16]; m[0]=0.;m[1]=8.;m[2]=2.;m[3]=10.;m[4]=12.;m[5]=4.;m[6]=14.;m[7]=6.;m[8]=3.;m[9]=11.;m[10]=1.;m[11]=9.;m[12]=15.;m[13]=7.;m[14]=13.;m[15]=5.;
    for (int k = 0; k < 16; k++) if (k == i) return m[k] / 16. - .5; return 0.; }
   #ifdef AO
   uniform sampler2D tDepth; uniform vec3 cam; uniform float night,aoOn;
   float Z(vec2 o){ float d = texture2D(tDepth, (floor(vUv * res) + .5 + o) / res).x; return cam.x * cam.y / (cam.y - d * (cam.y - cam.x)); }
   // protilehlé dvojice vzorků: rovná (i šikmá) plocha se vyruší, tmavnou jen kouty a místa pod hranami
   float occ(){ float z = Z(vec2(0.)); if (z > 45.) return 0.; float sum = 0.;
    for (int k = 0; k < 6; k++) { float t = float(k) * .5236 + .2, R = k == 0 || k == 2 || k == 4 ? .5 : .22; vec2 o = vec2(cos(t), sin(t)) * max(1.5, R * cam.z * res.y / z);
     float a = clamp(z - Z(o), -.6, .6), b = clamp(z - Z(-o), -.6, .6); sum += smoothstep(.03, .32, (a + b) * .5); }
    return sum / 6. * (1. - smoothstep(22., 45., z)); }
   #endif
   vec3 S(vec2 o){ return texture2D(tSrc, (floor(vUv * res) + .5 + o) / res).rgb; }
   void main(){
    vec3 c = S(vec2(0.));
    #ifdef AO
    if (aoOn > 0.) { float lum = dot(c, vec3(.3, .59, .11)); c *= 1. - occ() * (.6 - .2 * night) * (1. - smoothstep(.45, .85, lum)); }
    #endif
    // grade (sRGB space): contrast around mid grey, saturation, lift/gain
    c = (c - .5) * con + .5; float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, sat); c = c * gain + lift * (1. - c);
    // edges from luminance differences (cheap outline)
    float e = 0.; for (int k = 0; k < 4; k++) { vec2 o = k == 0 ? vec2(1., 0.) : k == 1 ? vec2(-1., 0.) : k == 2 ? vec2(0., 1.) : vec2(0., -1.);
     e = max(e, l - dot(S(o), vec3(.3, .59, .11))); }
    c *= 1. - U.w * smoothstep(.05, .2, e);
    // ordered dither + posterise
    float d = bayer(gl_FragCoord.xy / 1.) * U.z / U.x; vec3 q = floor(clamp(c + d, 0., 1.) * U.x + .5) / U.x;
    // nearest palette colour, blended in
    float best = 1e3; vec3 pc = q; for (int k = 0; k < 20; k++) { vec3 df = (q - pal[k]) * vec3(.9, 1.2, .7); float dd = dot(df, df); if (dd < best) { best = dd; pc = pal[k]; } }
    gl_FragColor = vec4(mix(q, pc, U.y), 1.);
   }`,
  depthTest: false, depthWrite: false,
 });
 const quad = new T.Mesh(new T.PlaneGeometry(2, 2), mat), qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);
 const size = new T.Vector2();
 // Noc (n 0…1): teplý zlatý nádech a vyzdvižené černé se mění na chladnou tmu; jas řeší hlavně osvětlení scény.
 const lift0 = mat.uniforms.lift.value.clone(), gain0 = mat.uniforms.gain.value.clone(), con0 = P.contrast;
 // stíny palety se v noci přelijí do modré, teplé tóny (oheň, dřevo ve světle) zůstanou
 const NIGHT_PAL = {'1b1a14': '0b1122', '2f2b1c': '182338', '4a3f24': '33364a', '22301c': '142436', '35502a': '26435a', '557a34': '40667a', '2c3a3c': '263a5e', '4f6a6a': '4a6894', '8fa6a0': '88a6d0'};
 const palDay = pal.map(v => v.clone()), palNight = pal.map((v, i) => preset === 'a' && NIGHT_PAL[P.pal[i]] ? hex(NIGHT_PAL[P.pal[i]]) : v.clone());
 function night(n) { const U = mat.uniforms; U.night.value = n; U.lift.value.set(lift0.x * (1 - n), lift0.y * (1 - n) + .012 * n, lift0.z * (1 - n) + .04 * n); U.gain.value.set(gain0.x * (1 - n) + 1.07 * n, gain0.y * (1 - n) + 1.08 * n, gain0.z * (1 - n) + 1.1 * n); U.con.value = con0 * (1 - n) + 1.01 * n;
  pal.forEach((v, i) => v.copy(palDay[i]).lerp(palNight[i], n)); }
 // vlastní průchod bez stínů: jinak by dvojí volání za snímek rozhodilo střídání stínů v atmosphere.js (slunce by se nepřekreslovalo)
 const blit = () => { const oe = renderer.outputEncoding, sm = renderer.shadowMap, sr = sm.render; sm.render = () => {}; renderer.outputEncoding = T.LinearEncoding; renderer.render(qs, qc); renderer.outputEncoding = oe; sm.render = sr; };
 return {preset: P, night,
  // post = postfx.js: filtr pak jen přebarví hotový obraz (stínění, záře i tóny už v něm jsou); bez něj si scénu vykreslí sám.
  render(scene, cam, post = null, o = {}) {
  const atm = scene.userData.atmosphere; if (atm) night(atm.night); // plynulejší soumrak z atmosphere.js
  mat.uniforms.aoOn.value = post ? 0 : 1;
  if (post) { const im = post.render(scene, cam, {...o, divide: P.px, toTexture: true}); mat.uniforms.tSrc.value = im.texture; mat.uniforms.res.value.set(im.width, im.height);
   blit(); return; }
  mat.uniforms.tSrc.value = rt.texture;
  mat.uniforms.cam.value.set(cam.near, cam.far, cam.projectionMatrix.elements[5] * .5);
  renderer.getDrawingBufferSize(size); const w = Math.max(1, Math.round(size.x / P.px)), h = Math.max(1, Math.round(size.y / P.px));
  if (rt.width !== w || rt.height !== h) rt.setSize(w, h); mat.uniforms.res.value.set(w, h);
  // grading happens on the sRGB-encoded target, output already display-ready
  renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(null);
  blit();
 }};
};
