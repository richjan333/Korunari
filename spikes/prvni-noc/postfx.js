'use strict';
// Postproces nad WebGL 2: scéna v HDR (lineárně, MSAA, hloubka) → stínění v koutech (GTAO v poloviční velikosti) → záře z opravdu jasných
// věcí → ACES, ladění barev, vinětace. Bez WebGL 2 nebo plovoucích cílů vrací makePostFx null a hra kreslí po staru.
//
// Jak jde stejný materiál kreslit po staru i do HDR bez překladu všech shaderů ručně: chunky poznají lineární výstup podle funkce
// linearToOutputTexel (konstanta, překladač větev zahodí). Do HDR se tone mapping nedělá a mlha (jinak míchaná až v sRGB) se převede
// inverzní křivkou, takže plná mlha vyjde přesně v barvě fogColor. Alfa neprůhledných PBR povrchů nese podíl nepřímého světla (0…1):
// stínění pak tlumí jen ten a v mlze samo mizí.
// Příznaky v material.defines: HDR_BOOST '4.' = násobek jasu v HDR (oheň, lampy; PostFx.glow). Ostatní doplní tagMaterial sám podle materiálu:
// KEEP_ALPHA = alfa se nesmí přepsat (průhledné, alphaToCoverage), AO_THIN = tenké listy a stébla, jen slabé stínění, NO_AO = svítí samo.
(() => {
 const EXPOSURE = 1.3; // HDR bez posterizace snese víc světla než staré vykreslení; mlha i pozadí s tím počítají
 const inv3 = m => { const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = c * h - b * i, C = b * f - c * e, D = a * A + d * B + g * C; return [A, B, C, f * g - d * i, a * i - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d].map(v => v / D); };
 // sloupcově, stejné matice jako ACESFilmicToneMapping v r128
 const ACES_IN = [.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777], ACES_OUT = [1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602];
 const glMat = m => `mat3(${m.map(v => v.toFixed(7)).join(',')})`;
 const INV_TONE = `
vec3 koInvTone(vec3 s){ // zobrazená (sRGB) barva → lineární hodnota, ze které ji ACES při expozici 1 znovu vytvoří
 vec3 y=mix(pow(max(s,0.)*.9478672986+.0521327014,vec3(2.4)),s*.0773993808,vec3(lessThanEqual(s,vec3(.04045))));
 y=clamp(${glMat(inv3(ACES_OUT))}*y,0.,.97);
 vec3 A=1.-.983729*y,B=.0245786-.432951*y,C=-.000090537-.238081*y;
 return max(${glMat(inv3(ACES_IN))}*((-B+sqrt(max(B*B-4.*A*C,0.)))/(2.*A)),0.)*.6; }`;
 function patchChunks(T) {
  const C = T.ShaderChunk; if (C.encodings_pars_fragment.includes('koInvTone')) return;
  C.encodings_pars_fragment += `\n#define KO_HDR (linearToOutputTexel(vec4(.25)).r<.3)\n${INV_TONE}\n`;
  C.tonemapping_fragment = `#if defined( TONE_MAPPING )
 if (KO_HDR) {
  #ifdef HDR_BOOST
   gl_FragColor.rgb *= float(HDR_BOOST);
  #endif
 } else gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#else
 if (KO_HDR) gl_FragColor.rgb = koInvTone(LinearTosRGB(vec4(gl_FragColor.rgb,1.)).rgb) / ${(1.1 * EXPOSURE).toFixed(3)};
#endif
#if defined( STANDARD ) && !defined( KEEP_ALPHA ) && !defined( USE_ALPHAMAP )
 if (KO_HDR && diffuseColor.a > .999) gl_FragColor.a = clamp(dot(reflectedLight.indirectDiffuse + reflectedLight.indirectSpecular, vec3(.3,.59,.11)) / max(dot(outgoingLight, vec3(.3,.59,.11)), 1e-4), 0., 1.);
 #ifdef AO_THIN
  if (KO_HDR) gl_FragColor.a *= .4;
 #endif
#elif defined( NO_AO )
 if (KO_HDR) gl_FragColor.a = 0.;
#endif`;
  const mixed = /gl_FragColor\.rgb\s*=\s*mix\(\s*gl_FragColor\.rgb\s*,\s*(\w+)\s*,\s*fogFactor\s*\)\s*;/;
  C.fog_fragment = C.fog_fragment.replace(mixed, (all, tone) => `if (KO_HDR) {
  #if defined( TONE_MAPPING )
   float koE = toneMappingExposure;
  #else
   float koE = 1.1;
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, koInvTone(mix(fogColor, ${tone}, .5)) / (koE * ${EXPOSURE.toFixed(2)}), pow(fogFactor, 1.7) ); // mocnina: míchání v lineáru by tmavé kmeny zakrylo mlhou dřív než dosavadní míchání v sRGB
  #if defined( STANDARD ) && !defined( KEEP_ALPHA ) && !defined( USE_ALPHAMAP )
   if (diffuseColor.a > .999) gl_FragColor.a *= 1. - fogFactor;
  #endif
 } else ${all}`);
  // Obloha je malovaná v zobrazovaných barvách stejně jako fogColor: v HDR se převede stejně, takže les v dálce mizí do barvy pozadí.
  if (T.ShaderLib && T.ShaderLib.background) T.ShaderLib.background.fragmentShader = T.ShaderLib.background.fragmentShader.replace('#include <tonemapping_fragment>', `#if defined( TONE_MAPPING )
 if (KO_HDR) gl_FragColor.rgb = koInvTone(LinearTosRGB(gl_FragColor).rgb) / (toneMappingExposure * ${EXPOSURE.toFixed(2)}); else gl_FragColor.rgb = toneMapping(gl_FragColor.rgb);
#endif`);
 }

 // Průhlednost a síla stínění podle vlastností materiálu; volá se těsně před kreslením, takže zachytí i materiály vyrobené během hry.
 const tags = new WeakMap(); // ne userData: to se při clone() kopíruje, defines ne
 function tagMaterial(T, m) {
  const want = m.isMeshStandardMaterial ? (m.transparent || m.alphaToCoverage ? 'KEEP_ALPHA' : m.side === T.DoubleSide ? 'AO_THIN' : '') : m.isMeshBasicMaterial && !m.transparent ? 'NO_AO' : '';
  if (tags.get(m) === want) return false; const first = !tags.has(m);
  const d = m.defines || (want ? m.defines = {} : null); if (d) for (const k of ['KEEP_ALPHA', 'AO_THIN', 'NO_AO']) delete d[k]; if (want) d[want] = '';
  tags.set(m, want); if (want || !first) m.needsUpdate = true; return true;
 }
 const glow = (m, k) => { m.defines = {...(m.defines || {}), HDR_BOOST: Number(k).toFixed(2)}; m.needsUpdate = true; return m; };

 const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
 const Z_FN = 'uniform vec2 nf; float lin(float d){ return nf.x*nf.y/(nf.y-d*(nf.y-nf.x)); }\n';
 const AO_FRAG = `uniform sampler2D tZ; uniform vec2 px; uniform vec4 proj; uniform vec3 aoP; varying vec2 vUv;
  #define PI 3.14159265
  vec3 P(vec2 u){ float z=texture2D(tZ,u).r; return vec3((u*2.-1.+proj.zw)*proj.xy*z,-z); }
  void main(){
   vec3 p=P(vUv); float z=-p.z; if(z>aoP.z){ gl_FragColor=vec4(1.,z,0.,1.); return; }
   // normála z bližšího souseda na každé ose, aby se hrany neroztahovaly
   vec3 r=P(vUv+vec2(px.x,0.))-p,l=p-P(vUv-vec2(px.x,0.)),t=P(vUv+vec2(0.,px.y))-p,b=p-P(vUv-vec2(0.,px.y));
   vec3 N=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b)),V=normalize(-p); p+=N*z*.0015;
   float R=aoP.x,rpx=min(R/(proj.y*z)*.5/px.y,140.); if(rpx<1.5){ gl_FragColor=vec4(1.,z,0.,1.); return; }
   vec2 g=floor(gl_FragCoord.xy); float n1=fract(52.9829189*fract(dot(g,vec2(.06711056,.00583715)))),n2=fract(n1*7.31+dot(mod(g,4.),vec2(.25,.0625))),vis=0.;
   for(int s=0;s<SLICES;s++){
    float phi=(float(s)+n1)*PI/float(SLICES); vec3 D=vec3(cos(phi),sin(phi),0.),O=D-dot(D,V)*V,ax=normalize(cross(D,V)),pn=N-ax*dot(N,ax);
    float len=max(length(pn),1e-4),cn=clamp(dot(pn,V)/len,-1.,1.),n=sign(dot(O,pn))*acos(cn),lo0=cos(n+PI*.5),lo1=cos(n-PI*.5),h0=lo0,h1=lo1;
    for(int k=0;k<STEPS;k++){
     float f=(float(k)+n2)/float(STEPS); vec2 o=D.xy*max(f*f*rpx,1.3+float(k))*px;
     vec3 a=P(vUv+o)-p,c=P(vUv-o)-p; float la=length(a),lc=length(c);
     // dosah R: vzdálenější popředí nestíní, takže kolem postav nevznikají aury
     h0=max(h0,mix(lo0,dot(a,V)/la,clamp(1.6-1.6*la/R,0.,1.))); h1=max(h1,mix(lo1,dot(c,V)/lc,clamp(1.6-1.6*lc/R,0.,1.)));
    }
    float a0=-acos(clamp(h1,-1.,1.)),a1=acos(clamp(h0,-1.,1.)),sn=sin(n);
    vis+=len*(cn+2.*a0*sn-cos(2.*a0-n)+cn+2.*a1*sn-cos(2.*a1-n))*.25;
   }
   vis=clamp(vis/float(SLICES),0.,1.); vis=pow(vis,aoP.y);
   gl_FragColor=vec4(mix(vis,1.,smoothstep(aoP.z*.55,aoP.z,z)),z,0.,1.);
  }`;
 const BLUR_FRAG = `uniform sampler2D tA; uniform vec2 dir; varying vec2 vUv;
  void main(){ vec2 c=texture2D(tA,vUv).rg; float s=c.r,w=1.,q=1./(.02+.012*c.g);
   for(int i=1;i<=3;i++) for(int k=-1;k<=1;k+=2){ vec2 a=texture2D(tA,vUv+dir*float(i*k)).rg; float g=max(0.,1.-abs(a.g-c.g)*q)*(1.-.2*float(i)); s+=a.r*g; w+=g; }
   gl_FragColor=vec4(s/w,c.g,0.,1.); }`;
 const BRIGHT_FRAG = `uniform sampler2D tH; uniform vec2 px; uniform float ex,th; varying vec2 vUv;
  vec4 S(vec2 o){ vec3 c=min(texture2D(tH,vUv+o*px).rgb*ex,vec3(40.)); float m=max(c.r,max(c.g,c.b)); return vec4(c*max(0.,m-th)/max(m,1e-3),1.)/(1.+m); }
  void main(){ vec4 c=S(vec2(-.5))+S(vec2(.5))+S(vec2(.5,-.5))+S(vec2(-.5,.5)); gl_FragColor=vec4(c.rgb/c.a,1.); }`;
 const DOWN_FRAG = `uniform sampler2D tH; uniform vec2 px; varying vec2 vUv; vec3 S(vec2 o){ return texture2D(tH,vUv+o*px).rgb; }
  void main(){ gl_FragColor=vec4(S(vec2(0.))*.2+(S(vec2(-1.))+S(vec2(1.))+S(vec2(1.,-1.))+S(vec2(-1.,1.)))*.125+(S(vec2(1.6,0.))+S(vec2(-1.6,0.))+S(vec2(0.,1.6))+S(vec2(0.,-1.6)))*.075,1.); }`;
 const UP_FRAG = `uniform sampler2D tH,tL; uniform vec2 px; uniform float k; varying vec2 vUv; vec3 S(vec2 o){ return texture2D(tL,vUv+o*px).rgb; }
  void main(){ vec3 c=S(vec2(0.))*.25+(S(vec2(1.,0.))+S(vec2(-1.,0.))+S(vec2(0.,1.))+S(vec2(0.,-1.)))*.125+(S(vec2(1.))+S(vec2(-1.))+S(vec2(1.,-1.))+S(vec2(-1.,1.)))*.0625; gl_FragColor=vec4(texture2D(tH,vUv).rgb+c*k,1.); }`;
 const FINAL_FRAG = `uniform sampler2D tH,tD,tA,tB; uniform vec2 apx,view; uniform vec4 look; uniform vec3 lift,gain; uniform float ex,aoK; varying vec2 vUv; ${Z_FN}
  vec3 rrt(vec3 v){ return (v*(v+.0245786)-.000090537)/(v*(.983729*v+.432951)+.238081); }
  vec3 aces(vec3 c){ return clamp(${glMat(ACES_OUT)}*rrt(${glMat(ACES_IN)}*(c/.6)),0.,1.); }
  float occ(){ float z=lin(texture2D(tD,vUv).r); vec2 q=vUv/apx-.5,f=fract(q); q=(floor(q)+.5)*apx; float s=0.,w=0.;
   for(int i=0;i<4;i++){ vec2 o=vec2(mod(float(i),2.),floor(float(i)*.5)),a=texture2D(tA,q+o*apx).rg,b=mix(1.-f,f,o); float g=(b.x*b.y+.01)/(.02+.01*z+abs(a.g-z)); s+=a.r*g; w+=g; } return s/w; }
  void main(){
   vec4 h=texture2D(tH,vUv); vec3 c=h.rgb*ex;
   if(aoK>0.){ float o=1.-occ(); // na nepřímém světle plně, na přímém jen náznak kontaktu
    c*=1.-o*aoK*clamp(h.a*1.25+.12,0.,1.)*(1.-smoothstep(1.2,3.,max(c.r,max(c.g,c.b)))); }
   c+=texture2D(tB,vUv).rgb*look.x;
   c=aces(c); float l=dot(c,vec3(.2126,.7152,.0722)); c=max(mix(vec3(l),c,look.y),0.);
   c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(.4166667))-.055,step(.0031308,c));
   c=c*gain+lift*(1.-c)*(1.-c); c=clamp(c,0.,1.); c=mix(c,c*c*(3.-2.*c),look.z); // jemná S křivka
   { float w=smoothstep(-.03,.05,c.g-c.r)*smoothstep(.08,.28,c.g-c.b)*smoothstep(.42,.8,c.g); c=mix(c,c*vec3(.76,.87,.62),w); } // osluněná tráva a listí drží zelenou, nepřepálí se do bledé žluté
   vec2 v=(vUv-.5)*vec2(min(1.35,view.x/view.y),1.); c*=1.-look.w*smoothstep(.12,.95,dot(v,v)*1.6);
   c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
   gl_FragColor=vec4(c,1.);
  }`;

 function create(T, renderer) {
  const gl = renderer.getContext(); if (!renderer.capabilities.isWebGL2 || !T.WebGLMultisampleRenderTarget || !gl.getExtension('EXT_color_buffer_float')) return null;
  const HF = T.HalfFloatType, opt = (type, filter, format = T.RGBAFormat) => ({type, format, minFilter: filter, magFilter: filter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false});
  const rt = (o) => new T.WebGLRenderTarget(4, 4, o);
  const qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; qs.add(quad);
  const mat = (fragmentShader, uniforms, defines = {}) => new T.ShaderMaterial({vertexShader: VERT, fragmentShader, defines, uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, {value}])), depthTest: false, depthWrite: false, toneMapped: false});
  const draw = renderer.renderBufferDirect; renderer.renderBufferDirect = function (cam, scene, geo, m, obj, group) { if (m.isMeshStandardMaterial || m.isMeshBasicMaterial) tagMaterial(T, m); return draw.call(this, cam, scene, geo, m, obj, group); };
  const v2 = (x = 0, y = 0) => new T.Vector2(x, y);
  let hdr = null, samples = -1, w = 0, h = 0, aw = 0, ah = 0;
  const LEVELS = 5, zRT = rt(opt(T.FloatType, T.NearestFilter, T.RedFormat)), aoA = rt(opt(HF, T.NearestFilter)), aoB = rt(opt(HF, T.NearestFilter)), down = Array.from({length: LEVELS}, () => rt(opt(HF, T.LinearFilter))), up = Array.from({length: LEVELS - 1}, () => rt(opt(HF, T.LinearFilter)));
  const ldr = rt(opt(T.UnsignedByteType, T.NearestFilter));
  const mZ = mat(`uniform sampler2D tD; varying vec2 vUv; ${Z_FN} void main(){ gl_FragColor=vec4(lin(texture2D(tD,vUv).r)); }`, {tD: null, nf: v2()});
  const mAo = mat(AO_FRAG, {tZ: zRT.texture, px: v2(), proj: new T.Vector4(), aoP: new T.Vector3(.75, 1.5, 42)}, {SLICES: 3, STEPS: 5});
  const mBlur = mat(BLUR_FRAG, {tA: null, dir: v2()}), mBright = mat(BRIGHT_FRAG, {tH: null, px: v2(), ex: 1, th: 2.2}), mDown = mat(DOWN_FRAG, {tH: null, px: v2()}), mUp = mat(UP_FRAG, {tH: null, tL: null, px: v2(), k: .8});
  const mFinal = mat(FINAL_FRAG, {tH: null, tD: null, tA: null, tB: null, apx: v2(), view: v2(), nf: v2(), ex: 1, aoK: 1, look: new T.Vector4(), lift: new T.Vector3(), gain: new T.Vector3(1, 1, 1)});
  function makeHdr(n) { if (hdr) { hdr.depthTexture.dispose(); hdr.dispose(); } samples = n; const o = {type: HF, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, stencilBuffer: false, generateMipmaps: false};
   hdr = n > 1 ? new T.WebGLMultisampleRenderTarget(4, 4, o) : new T.WebGLRenderTarget(4, 4, o); if (n > 1) hdr.samples = n; hdr.texture.encoding = T.LinearEncoding; hdr.depthTexture = new T.DepthTexture(4, 4); hdr.depthTexture.type = T.UnsignedIntType; w = 0; }
  function resize(W, H, ds) { if (w === W && h === H && aw === Math.ceil(W / ds)) return; w = W; h = H; hdr.setSize(w, h); ldr.setSize(w, h); aw = Math.ceil(w / ds); ah = Math.ceil(h / ds); for (const r of [zRT, aoA, aoB]) r.setSize(aw, ah);
   let x = w, y = h; for (let i = 0; i < LEVELS; i++) { x = Math.max(1, x >> 1); y = Math.max(1, y >> 1); down[i].setSize(x, y); if (up[i]) up[i].setSize(x, y); } }
  function pass(m, target) { quad.material = m; renderer.setRenderTarget(target); renderer.render(qs, qc); }
  const DAY = {lift: [.012, .014, .02], gain: [1.02, 1, .97]}, NIGHT = {lift: [.004, .01, .03], gain: [.98, 1, 1.05]};
  const cfg = {ao: 1, bloom: .16, sat: 1.05, curve: .22, vignette: .2, exposure: EXPOSURE};
  const size = v2();
  // out = null kreslí na obrazovku; divide zmenší celý obraz (pixelový filtr) a vrátí texturu se sRGB barvami.
  function render(scene, cam, {divide = 1, msaa = 4, quality = 2, toTexture = false} = {}) {
   if (samples !== msaa) makeHdr(msaa);
   renderer.getDrawingBufferSize(size); resize(Math.max(8, Math.round(size.x / divide)), Math.max(8, Math.round(size.y / divide)), divide > 1.4 ? 1 : 2);
   const st = quality > 1 ? 3 : 2; if (mAo.defines.SLICES !== st) { mAo.defines.SLICES = st; mAo.needsUpdate = true; }
   renderer.setRenderTarget(hdr); renderer.render(scene, cam);
   const sm = renderer.shadowMap, smRender = sm.render; sm.render = () => {}; // celoobrazovkové průchody nesmí hýbat počítadlem stínů (atmosphere.js je střídá po snímcích)
   const e = cam.projectionMatrix.elements, ex = renderer.toneMappingExposure * cfg.exposure, atm = scene.userData.atmosphere, n = atm ? atm.night : 0;
   mZ.uniforms.tD.value = mFinal.uniforms.tD.value = hdr.depthTexture; mZ.uniforms.nf.value.set(cam.near, cam.far); mFinal.uniforms.nf.value.set(cam.near, cam.far);
   if (cfg.ao) { pass(mZ, zRT); mAo.uniforms.px.value.set(1 / aw, 1 / ah); mAo.uniforms.proj.value.set(1 / e[0], 1 / e[5], e[8], e[9]); pass(mAo, aoA);
    mBlur.uniforms.tA.value = aoA.texture; mBlur.uniforms.dir.value.set(1 / aw, 0); pass(mBlur, aoB); mBlur.uniforms.tA.value = aoB.texture; mBlur.uniforms.dir.value.set(0, 1 / ah); pass(mBlur, aoA); }
   mBright.uniforms.tH.value = hdr.texture; mBright.uniforms.px.value.set(1 / w, 1 / h); mBright.uniforms.ex.value = ex; pass(mBright, down[0]);
   for (let i = 1; i < LEVELS; i++) { mDown.uniforms.tH.value = down[i - 1].texture; mDown.uniforms.px.value.set(1 / down[i - 1].width, 1 / down[i - 1].height); pass(mDown, down[i]); }
   for (let i = LEVELS - 2; i >= 0; i--) { const lo = i === LEVELS - 2 ? down[i + 1] : up[i + 1]; mUp.uniforms.tH.value = down[i].texture; mUp.uniforms.tL.value = lo.texture; mUp.uniforms.px.value.set(1 / lo.width, 1 / lo.height); pass(mUp, up[i]); }
   const U = mFinal.uniforms, L = (a, b) => a.map((v, i) => v + (b[i] - v) * n); U.tH.value = hdr.texture; U.tA.value = aoA.texture; U.tB.value = up[0].texture; U.apx.value.set(1 / aw, 1 / ah); U.view.value.set(w, h); U.ex.value = ex; U.aoK.value = cfg.ao;
   U.look.value.set(cfg.bloom, cfg.sat, cfg.curve, cfg.vignette); U.lift.value.set(...L(DAY.lift, NIGHT.lift)); U.gain.value.set(...L(DAY.gain, NIGHT.gain));
   if (toTexture) pass(mFinal, ldr);
   else { const oe = renderer.outputEncoding; renderer.outputEncoding = T.LinearEncoding; pass(mFinal, null); renderer.outputEncoding = oe; }
   renderer.setRenderTarget(null); sm.render = smRender; return toTexture ? {texture: ldr.texture, width: w, height: h} : null;
  }
  // Zkouška nanečisto: neúplný framebuffer (ovladač bez RGBA16F/R32F) → null a staré vykreslení.
  try { makeHdr(4); resize(8, 8, 2); for (const t of [hdr, zRT, aoA, ldr]) { renderer.setRenderTarget(t); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('neúplný cíl vykreslení'); } renderer.setRenderTarget(null); w = 0; }
  catch (err) { renderer.setRenderTarget(null); console.warn('Postproces není k dispozici, kreslím po staru:', err.message); return null; }
  return {render, cfg, info: () => ({w, h, aw, ah, samples})};
 }
 const api = {tagMaterial, glow, inv3, ACES_IN, ACES_OUT, patchChunks};
 if (typeof module !== 'undefined') module.exports = api;
 else { window.PostFx = api; window.makePostFx = (T, r) => { try { return create(T, r); } catch (e) { console.warn('Postproces se nespustil:', e); return null; } }; if (window.THREE) patchChunks(window.THREE); }
})();
