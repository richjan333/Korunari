'use strict';
// Golden-hour spruce forest for the first-night platform. Same API as makeNightScene.
window.makeForestScene = function (mount, plan, assets = null) {
 const T = THREE;
 const mobile = Math.min(innerWidth, innerHeight) < 700;
 let editorClipY = null; // dočasný řez korunami stromů v editoru lávek (nic se nemění trvale)
 const renderer = new T.WebGLRenderer({antialias: true, powerPreference: 'high-performance'});
 renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.5 : 1.75));
 renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
 renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
 mount.append(renderer.domElement);
 const scene = new T.Scene(), cam = new T.PerspectiveCamera(34, 1, .3, 150);
 let seed = 7741; const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296), rr = (a, b) => a + (b - a) * rand();
 const col = hex => new T.Color(hex).convertSRGBToLinear();
 const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
 function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = aniso; return t; }
 const loader = new T.TextureLoader();
 function art(name, srgb, rx = 1, ry = 1) { const t = loader.load(`art/${name}.webp`); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); t.encoding = srgb ? T.sRGBEncoding : T.LinearEncoding; t.anisotropy = aniso; return t; }

 // ---------- screen-space sky with a low sun behind the forest (top right) ----------
 const skyCanvas = document.createElement('canvas'); skyCanvas.width = 256; skyCanvas.height = 256;
 const sky = new T.CanvasTexture(skyCanvas); sky.encoding = T.sRGBEncoding; scene.background = sky;
 let skyK = -1, skyN = -1;
 // n = hloubka noci (0 den a soumrak … 1 hluboká noc): obloha, mlha, světla i filtr tmavnou k modré; k (soumrak) zůstává jako dřív.
 function paintSky(k, n = 0) {
  const g = skyCanvas.getContext('2d'), lerp = (a, b) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
  // warm sky high up, cool teal haze behind the trunks (the concept's depth cue)
  const nl = (c, d) => c.map((v, i) => Math.round(v + (d[i] - v) * n)), top = nl(lerp([52, 48, 36], [30, 32, 40]), [5, 8, 18]), mid = nl(lerp([70, 84, 76], [46, 54, 58]), [9, 14, 26]), low = nl(lerp([44, 56, 52], [26, 32, 36]), [4, 7, 12]);
  const v = g.createLinearGradient(0, 0, 0, 256); v.addColorStop(0, `rgb(${top})`); v.addColorStop(.55, `rgb(${mid})`); v.addColorStop(1, `rgb(${low})`);
  g.fillStyle = v; g.fillRect(0, 0, 256, 256);
  const glow = lerp([255, 200, 118], [255, 128, 70]), r = g.createRadialGradient(222, 36, 2, 222, 36, 210);
  r.addColorStop(0, `rgba(${glow},${(.95 - .35 * k) * (1 - .9 * n)})`); r.addColorStop(.22, `rgba(${glow},${(.55 - .25 * k) * (1 - .9 * n)})`); r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, 256, 256); sky.needsUpdate = true;
 }
 const fogColor = new T.Color(); scene.fog = new T.Fog(fogColor, 18, 60);

 // ---------- lights: warm low backlight, dim earthy fill ----------
 const sun = new T.DirectionalLight(col(0xffb468), 3.4), hemi = new T.HemisphereLight(col(0xb9b89a), col(0x5a4128), 1.55);
 // Noc: slabý studený „měsíční“ náhled a drobné světlo u postavy, ať je čitelná i mimo oheň (jinak je les skoro černý).
 const selfLight = new T.PointLight(col(0xffb27a), 0, 6.5, 1.8); selfLight.castShadow = false; scene.add(selfLight);
 const NIGHT = {sun: col(0x5f78b8), hemiSky: col(0x41537f), hemiGround: col(0x1a1f2c), fill: col(0x4a5f96)}, DAYGROUND = col(0x5a4128), nTmp = new T.Color();
 // Soft bounce from the camera side so trunks facing us keep their bark detail.
 const fill = new T.DirectionalLight(col(0xc9b08a), .75); fill.userData.role = 'fill'; sun.userData.role = 'sun';
 // Pomocná světla slunce (daleký les a pohyblivé postavy) sama nesvítí, nesou jen stínovou mapu; pořadí ve scéně je smlouva s atmosphere.js.
 const sunFar = new T.DirectionalLight(0, 1), sunMove = new T.DirectionalLight(0, 1);
 for (const l of [sun, sunFar, sunMove]) { l.castShadow = true; scene.add(l, l.target); }
 scene.add(fill, fill.target, hemi);

 // ---------- procedural alpha cards ----------
 const pick = a => a[Math.floor(rand() * a.length)];
 const needleTex = canvasTex(512, 256, (g, w, h) => {
  const P = t => { const a = 1 - t; return [a * a * 8 + 2 * a * t * w * .5 + t * t * (w - 8), a * a * h * .34 + 2 * a * t * h * .2 + t * t * h * .62]; };
  const dark = ['#1c2a1d', '#1f2e1f', '#233321', '#283723'], lit = ['#3f4d28', '#48552b', '#525a2e', '#384626'];
  function twig(x, y, a, len) {
   const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len; g.lineCap = 'round'; g.strokeStyle = '#23331f'; g.lineWidth = 8; g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.stroke(); // plné jádro větvičky: přes pixelový filtr neblikají osamocené tečky
   g.strokeStyle = '#3a2c1e'; g.lineWidth = 1.6; g.stroke();
   const n = Math.floor(len / 2);
   for (let i = 1; i < n; i++) { const t = i / n, px = x + (ex - x) * t, py = y + (ey - y) * t;
    for (const s of [-1, 1]) { const na = a + s * rr(.75, 1.05) + .2, nl = rr(6, 10) * (1 - t * .35);
     g.strokeStyle = (s < 0 && rand() < .55) || rand() < .12 ? pick(lit) : pick(dark); g.lineWidth = 3.2;
     g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(na) * nl, py + Math.sin(na) * nl); g.stroke(); } }
  }
  for (let t = .03; t < .97; t += .028) { const [x, y] = P(t), [x2, y2] = P(t + .01), a = Math.atan2(y2 - y, x2 - x);
   for (const s of [-1, 1]) twig(x, y, a + s * rr(.7, 1.1) + .28, (1 - t * .6) * h * rr(.24, .4)); }
  g.strokeStyle = '#3b2b1c'; g.lineWidth = 4; g.beginPath(); for (let t = 0; t <= 1; t += .02) { const [x, y] = P(t); t ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
 });
 const fernTex = canvasTex(256, 512, (g, w, h) => {
  const P = t => [w * .5 + Math.sin(t * 2.2) * w * .16 * t, h - t * h * .96];
  g.lineCap = 'round';
  for (let t = .04; t < .98; t += .022) { const [x, y] = P(t), len = (1 - t) * w * .42 + 6;
   for (const s of [-1, 1]) { const a = -Math.PI / 2 + s * (1.25 - t * .4), ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len * .6 + len * .25;
    g.strokeStyle = t > .6 || rand() < .3 ? '#56632c' : '#33461f'; g.lineWidth = Math.max(2, (1 - t) * 9);
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + ex) / 2, Math.min(y, ey) - 4, ex, ey); g.stroke(); } }
  g.strokeStyle = '#3d4a22'; g.lineWidth = 3; g.beginPath(); for (let t = 0; t <= 1; t += .02) { const [x, y] = P(t); t ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
 });
 const grassTex = canvasTex(256, 256, (g, w, h) => {
  g.lineCap = 'round';
  for (let i = 0; i < 46; i++) { const x = w * .5 + rr(-70, 70), lean = rr(-60, 60), top = rr(40, 150);
   g.strokeStyle = pick(['#6b6436', '#7d7140', '#4a5528', '#58602e', '#8a7a45']); g.lineWidth = rr(2, 4);
   g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + lean * .3, h - (h - top) * .6, x + lean, top); g.stroke(); }
 });
 const lichenTex = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#7d7b72'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1600; i++) { g.fillStyle = pick(['#66645c', '#8f8c82', '#55534c', '#87857a', '#6e7062']); g.fillRect(rand() * w, rand() * h, rr(1, 4), rr(1, 3)); }
 });
 [lichenTex].forEach(t => { t.wrapS = t.wrapT = T.RepeatWrapping; });
 const shadeTex = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 1, 32, 32, 32); r.addColorStop(0, 'rgba(14,10,6,.85)'); r.addColorStop(.5, 'rgba(14,10,6,.4)'); r.addColorStop(1, 'rgba(14,10,6,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
 const shaftTex = canvasTex(64, 256, (g, w, h) => { const x = g.createLinearGradient(0, 0, w, 0); x.addColorStop(0, 'rgba(255,255,255,0)'); x.addColorStop(.5, 'rgba(255,255,255,1)'); x.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = x; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'destination-in'; const y = g.createLinearGradient(0, 0, 0, h); y.addColorStop(0, 'rgba(0,0,0,1)'); y.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = y; g.fillRect(0, 0, w, h); });

 const cardMat = (map, color = 0xffffff, cut = .45) => { const m = new T.MeshStandardMaterial({map, color: col(color), alphaTest: cut, side: T.DoubleSide, roughness: .95}); if ('alphaToCoverage' in m) m.alphaToCoverage = true; return m; };
 const depthFor = (map, cut = .45) => new T.MeshDepthMaterial({depthPacking: T.RGBADepthPacking, map, alphaTest: cut});

 // ---------- materials ----------
 // povrchy s reliéfem, opotřebením, mechem a vlhkostí (materials.js)
 const surf = window.makeSurfaces({T, col, art});
 const BARK_REP = [2, 13], bark = (tint, o = {}, extra = {}) => surf.bark(tint, {rep: BARK_REP, ...o}, extra);
 const barkMat = bark(0xc2b6a6, {}, {vertexColors: true}), barkMap = barkMat.map;
 const bgBark = () => { const m = bark(0xb4aa9c); m.normalScale.setScalar(.8); return m; };
 // šestice prken s různým odstínem; další drobný rozptyl po kusech přidává shader
 const boards = [0xc9b89c, 0xb7a68c, 0xd3c4aa, 0xa99a84, 0xc0ad92, 0xd9ccb4].map(t => surf.wood(t, {moss: .25})), beam = surf.wood(0x9a8870, {moss: .45}), rung = surf.wood(0xd8c6a4, {rep: [.35, 1]});
 const iron = surf.metal(0x4a4640, {paint: .7}, {metalness: .6});

 // ---------- geometry helpers ----------
 function box(g, x, y, z, w, h, d, m, shadow = true) { const mesh = new T.Mesh(surf.cube(), m); mesh.position.set(x, y, z); mesh.scale.set(w, h, d); mesh.castShadow = shadow; mesh.receiveShadow = true; g.add(mesh); return mesh; }
 function beamBetween(g, p, q, w, h, m) { const a = new T.Vector3(...p), b = new T.Vector3(...q), d = b.clone().sub(a), mesh = box(g, 0, 0, 0, w, d.length(), h, m); mesh.position.copy(a.addScaledVector(d, .5)); mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); return mesh; }
 function decal(x, z, w, d, o = .8) { const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({map: shadeTex, transparent: true, opacity: o, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2})); m.rotation.x = -Math.PI / 2; m.position.set(x, -.005, z); scene.add(m); }

 // Lateral/depth placement in camera space: R = screen right, F = towards camera.
 const C = [(plan.left + plan.right) / 2, (plan.back + plan.front) / 2], R = [.786, -.618], F = [.618, .786];
 const at = (lat, depth) => [C[0] + R[0] * lat + F[0] * depth, C[1] + R[1] * lat + F[1] * depth];

 // ---------- ground ----------
 const ph = assets && assets.ph;
 // vyšlapaná stezka: úvodní útěk lesem (start → run1 → run2 → mýtina) a dál k prknům a žebříku
const pp = plan.points, pathPts = [[pp.start[0], pp.start[2]], [pp.run1[0], pp.run1[2]], [pp.run2[0], pp.run2[2]], [2, 6], [-4.2, 3.8], [pp.build[0], pp.build[2]], [pp.climb[0], pp.climb[2]]];
 const soil = art('earth', true), mossT = art('moss', true);
 // Meadow in the sunny foreground around the start, a smaller grassy clearing at the plank pile.
 const meadowBlobs = [[4.6, 7.2, 4.6], [-1.5, 10.5, 5.5], [8.5, 3.5, 3.2], [-4.6, 4.2, 1.7],
  // rozšířená mapa: paseky podél útěku, u plachty a u konzerv
  [11, 30, 3.6], [14, 22, 2.6], [8.5, 15.5, 3], [13.2, 16.6, 3.2], [-13.4, 13.2, 3], [-8, 17, 4], [2, 18, 3.5], [-12, 0, 3], [11, -3, 2.8], ...(window.ForestLayout ? [[29, 11, 4.6], [38, 23.5, 2.6], [22, 9, 2.4], [40.5, 3, 2.6], [21, 26, 2.2], [36, 40, 2.8]] : [])];
 let groundMask = null;
 let groundMat;
 if (ph && window.makeGroundMask) {
  // CC0 Poly Haven scans: forest_leaves_02 (litter + moss) in the forest, leafy_grass on meadows,
  // forest_ground_04 (bare soil) on the trodden path. Blend weights come from the baked ground mask.
  const REP = 44, sREP = 1.15, mREP = .9;
  const lit = art('ph_litter', true, REP, REP), litN = art('ph_litter-n', false), litR = art('ph_litter-r', false);
  const soi = art('ph_soil', true), soiN = art('ph_soil-n', false), soiR = art('ph_soil-r', false);
  const mea = art('ph_meadow', true), meaN = art('ph_meadow-n', false), meaR = art('ph_meadow-r', false);
  groundMat = new T.MeshStandardMaterial({map: lit, normalMap: litN, roughnessMap: litR, roughness: 1, color: col(0xbdb5a6)});
  groundMat.normalScale.set(1.3, 1.3);
  groundMat.onBeforeCompile = sh => {
   Object.assign(sh.uniforms, {soilMap: {value: soi}, soilN: {value: soiN}, soilR: {value: soiR}, meaMap: {value: mea}, meaN: {value: meaN}, meaR: {value: meaR}, maskMap: {value: groundMask.tex}, maskO: {value: new T.Vector3(groundMask.origin[0], groundMask.origin[1], groundMask.size)}, rep: {value: REP}});
   // declared after uv_pars_fragment so vUv exists
   const fns = `uniform sampler2D soilMap; uniform sampler2D soilN; uniform sampler2D soilR; uniform sampler2D meaMap; uniform sampler2D meaN; uniform sampler2D meaR; uniform sampler2D maskMap; uniform vec3 maskO; uniform float rep;
vec2 groundW(){vec2 q=(vUv/rep-.5)*110.;return vec2(q.x,-q.y);}
vec3 groundMask(){vec2 w=groundW();return texture2D(maskMap,(w-maskO.xy)/maskO.z).rgb;}
`;
   sh.fragmentShader = sh.fragmentShader
    .replace('#include <uv_pars_fragment>', '#include <uv_pars_fragment>\n' + fns)
    .replace('#include <map_fragment>', `vec3 gk=groundMask();vec2 gw=groundW();float gm=gk.g;float mm=smoothstep(.05,.75,gk.r)*(1.-gm);
     vec4 litC=mapTexelToLinear(texture2D(map,vUv));vec4 soiC=mapTexelToLinear(texture2D(soilMap,vUv*${sREP}));vec4 meaC=mapTexelToLinear(texture2D(meaMap,vUv*${mREP}));
     float macro=.8+.2*sin(gw.x*.21+sin(gw.y*.17)*2.)*sin(gw.y*.19+1.);
     float litL=dot(litC.rgb,vec3(.3,.59,.11));vec4 forest=vec4(mix(vec3(litL),litC.rgb,.62)*vec3(.6,.64,.5),1.);
     forest=mix(forest,meaC*vec4(.38,.48,.26,1.),gk.b*.4);
     vec4 g=mix(forest,meaC*vec4(.62,.74,.42,1.),mm);
     diffuseColor*=mix(g,soiC*vec4(.8,.72,.6,1.),gm);diffuseColor.rgb*=macro;`)
    .replace('#include <roughnessmap_fragment>', `float roughnessFactor=roughness*mix(mix(texture2D(roughnessMap,vUv).g,texture2D(meaR,vUv*${mREP}).g,mm),texture2D(soilR,vUv*${sREP}).g,gm);`)
    .replace('texture2D( normalMap, vUv ).xyz * 2.0 - 1.0;', `mix(mix(texture2D(normalMap,vUv).xyz,texture2D(meaN,vUv*${mREP}).xyz,mm),texture2D(soilN,vUv*${sREP}).xyz,gm)*2.0-1.0;`);
  };
 } else if (ph) {
  // CC0 Poly Haven scans: forest_leaves_02 (litter + moss) everywhere, forest_ground_04 (bare soil) on the trodden path.
  const REP = 44, sREP = 1.15;
  const lit = art('ph_litter', true, REP, REP), litN = art('ph_litter-n', false), litR = art('ph_litter-r', false);
  const soi = art('ph_soil', true), soiN = art('ph_soil-n', false), soiR = art('ph_soil-r', false);
  groundMat = new T.MeshStandardMaterial({map: lit, normalMap: litN, roughnessMap: litR, roughness: 1, color: col(0xbdb5a6)});
  groundMat.normalScale.set(1.3, 1.3);
  groundMat.onBeforeCompile = sh => {
   Object.assign(sh.uniforms, {soilMap: {value: soi}, soilN: {value: soiN}, soilR: {value: soiR}, rep: {value: REP}, pathPts: {value: pathPts.map(p => new T.Vector2(p[0], p[1]))}});
   // declared after uv_pars_fragment so vUv exists
   const fns = `uniform sampler2D soilMap; uniform sampler2D soilN; uniform sampler2D soilR; uniform vec2 pathPts[4]; uniform float rep;
float segD(vec2 p,vec2 a,vec2 b){vec2 d=b-a;float t=clamp(dot(p-a,d)/dot(d,d),0.,1.);return length(p-a-d*t);}
vec2 groundW(){vec2 q=(vUv/rep-.5)*110.;return vec2(q.x,-q.y);}
float groundMask(){vec2 w=groundW();float d=1e3;for(int i=1;i<4;i++)d=min(d,segD(w,pathPts[i-1],pathPts[i]));
 d=min(d,length(w-pathPts[1])-.9);float n=sin(w.x*1.3+sin(w.y*.9)*2.)*.35+sin(w.y*1.7+w.x*.6)*.25+sin(w.x*4.1+w.y*3.3)*.12;
 return 1.-smoothstep(.3,1.25,d+n*.55);}
`;
   sh.fragmentShader = sh.fragmentShader
    .replace('#include <uv_pars_fragment>', '#include <uv_pars_fragment>\n' + fns)
    .replace('#include <map_fragment>', `float gm=groundMask();vec2 gw=groundW();
     vec4 litC=mapTexelToLinear(texture2D(map,vUv));vec4 soiC=mapTexelToLinear(texture2D(soilMap,vUv*${sREP}));
     float macro=.8+.2*sin(gw.x*.21+sin(gw.y*.17)*2.)*sin(gw.y*.19+1.);
     diffuseColor*=mix(litC*vec4(.8,.84,.66,1.),soiC*vec4(.82,.76,.66,1.),gm);diffuseColor.rgb*=macro;`)
    .replace('#include <roughnessmap_fragment>', `float roughnessFactor=roughness*mix(texture2D(roughnessMap,vUv).g,texture2D(soilR,vUv*${sREP}).g,gm);`)
    .replace('texture2D( normalMap, vUv ).xyz * 2.0 - 1.0;', `mix(texture2D(normalMap,vUv).xyz,texture2D(soilN,vUv*${sREP}).xyz,gm)*2.0-1.0;`);
  };
 } else {
 groundMat = new T.MeshStandardMaterial({map: soil, color: col(0x9a8466), roughness: 1});
 groundMat.onBeforeCompile = sh => { sh.uniforms.mossMap = {value: mossT};
  sh.fragmentShader = 'uniform sampler2D mossMap;\n' + sh.fragmentShader.replace('#include <map_fragment>', `vec2 w=(vUv-.5)*110.;
   float n=sin(w.x*.31+sin(w.y*.23)*1.9)*.5+sin(w.y*.47+w.x*.17)*.5+.35*sin(w.x*1.7+1.3)*sin(w.y*1.5);
   float m=smoothstep(-.35,.55,n);
   vec3 a=mapTexelToLinear(texture2D(map,w*.38)).rgb*vec3(.5,.5,.44), b=mapTexelToLinear(texture2D(mossMap,w*.33+.4)).rgb*vec3(.55,.78,.42);
   float speck=texture2D(map,w*2.1).r;
   diffuseColor.rgb*=mix(a,b,m*.85)*(.74+.34*speck);`); };
 }
 surf.dress(groundMat, {ground: 1, wet: .5});
 const floorMesh = new T.Mesh(new T.PlaneGeometry(110, 110), groundMat); floorMesh.rotation.x = -Math.PI / 2; floorMesh.position.y = -.02; floorMesh.receiveShadow = true; scene.add(floorMesh);

 // ---------- trees ----------
 const occluders = [], obstacles = [], bough = [], boughM = new T.Object3D();
 const trunks = []; // jen pro testy: středy kmenů ve scéně {x,z,r ≈ poloměr kmene ve výšce plošin, kind}
 function addBough(x, y, z, yaw, droop, len) { boughM.position.set(x, y, z); boughM.rotation.set(0, yaw, 0); boughM.rotateZ(-droop); boughM.scale.set(len, len * .52, len * .52); boughM.updateMatrix(); bough.push(boughM.matrix.clone()); }
 function trunkGeo(h, r0, r1, ph) {
  const g = new T.CylinderGeometry(r1, r0, h, 28, 42, false); g.translate(0, h / 2, 0);
  const p = g.attributes.position, colors = [], moss = col(0x6f8a3c), base = new T.Color(1, 1, 1), c = new T.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x);
   const flare = 1 + 1.25 * Math.exp(-y * 2.1) * (.45 + .55 * Math.max(0, Math.cos(5 * a + ph))) + .3 * Math.exp(-y * 1.1);
   const ridge = 1 + .04 * Math.sin(a * 21 + y * 1.4 + Math.sin(y * .7) * 2) + .02 * Math.sin(a * 47 - y * 3);
   const k = flare * ridge, bend = Math.sin(y * .23 + ph) * .05 * y / h;
   p.setXYZ(i, x * k + bend, y - (y < .01 ? .25 : 0), z * k);
   const m = Math.min(1, Math.exp(-y * .75) * (.55 + .45 * Math.cos(a - ph)) * 1.4 + (y > 1 ? .18 * Math.max(0, Math.sin(a * 3 + y * .5 + ph)) * Math.exp(-y * .12) : 0));
   c.copy(base).lerp(moss, m * .85).multiplyScalar(.82 + .18 * Math.sin(y * 1.9 + a * 3)); colors.push(c.r, c.g, c.b); }
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3)); g.computeVertexNormals(); return g;
 }
 function tree(x, z, {h = 24, r0 = .42, r1 = .2, crown = 4.2, step = .85, len = 2.6, ph = rand() * 6, roots = 4} = {}) {
  const t = new T.Mesh(trunkGeo(h, r0, r1, ph), barkMat); t.position.set(x, 0, z); t.castShadow = t.receiveShadow = true; scene.add(t); occluders.push(t);
  obstacles.push({x, z, r: r0 * 1.55, lv: 0}); trunks.push({x, z, r: r0, kind: 'tree'});
  for (let i = 0; i < roots; i++) { const a = ph + i * 6.283 / roots + rr(-.3, .3), l = rr(.9, 1.9) * r0 * 2.6, pts = [];
   for (let k = 0; k <= 6; k++) { const f = k / 6; pts.push(new T.Vector3(x + Math.cos(a) * (r0 * .9 + l * f), .22 * (1 - f) ** 1.6 - .04, z + Math.sin(a) * (r0 * .9 + l * f))); }
   const tube = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 12, r0 * .34, 7), tp = tube.attributes.position;
   for (let v = 0; v < tp.count; v++) { const ring = Math.floor(v / 8), f = ring / 12, cp = new T.CatmullRomCurve3(pts).getPointAt(f);
    tp.setXYZ(v, cp.x + (tp.getX(v) - cp.x) * (1 - f * .82), cp.y + (tp.getY(v) - cp.y) * (1 - f * .82) * .7, cp.z + (tp.getZ(v) - cp.z) * (1 - f * .82)); }
   const cs = []; for (let v = 0; v < tp.count; v++) { const mo = col(0x7a8f42); cs.push(mo.r * .9 + .1, mo.g * .9 + .1, mo.b * .9 + .1); }
   tube.setAttribute('color', new T.Float32BufferAttribute(cs, 3)); tube.computeVertexNormals();
   const root = new T.Mesh(tube, barkMat); root.castShadow = root.receiveShadow = true; scene.add(root); }
  for (let y = 1.4; y < crown; y += rr(.45, .9)) { const a = rand() * 6.28, l = rr(.25, .7); beamBetween(scene, [x + Math.cos(a) * r1 * 1.6, y, z + Math.sin(a) * r1 * 1.6], [x + Math.cos(a) * (l + .3), y - l * .5, z + Math.sin(a) * (l + .3)], .045, .045, beam); }
  for (let y = crown; y < h - 1; y += step) { const k = (y - crown) / (h - crown), n = 4 + Math.floor(rand() * 2);
   for (let i = 0; i < n; i++) { const a = rand() * 6.28; addBough(x + Math.cos(a) * r1 * .8, y + rr(-.2, .2), z - Math.sin(a) * r1 * .8, a, rr(.22, .45), len * (1 - k * .75) * rr(.75, 1.15)); } }
  decal(x, z, r0 * 6.5, r0 * 6.5, .75);
  return t;
 }
 const TX = plan.left + .9, TZ = plan.back + .65; // hero spruce goes through the back of the deck
 // Blender GLB spruces (spikes/prvni-noc/art/blender_assets.py); material names are the contract.
 const barkPlain = bark(0xc2b6a6, {rep: [1, 1]});
 const twigMat = bark(0x8a7864, {rep: [1, 2], trunk: 0});
// kmeny GLB smrků mají vlastní klon kůry (barkMat sdílí procedurální stromy a day2 scéna – ty zůstávají beze změny); klon i větve se jen vykreslením rozpouštějí v pruhu kamera→hráč
const barkGlb = bark(0xcabdac, {rep: [1, 1]}, {vertexColors: true}); barkGlb.name = 'barkGlbFade';
 const glbNeedles = surf.leaf(cardMat(needleTex, 0xffffff, .34)), glbNeedleDepth = depthFor(needleTex, .34);
 // Vyvětvení pásu kolem horní plošiny a v jejím záběru; kmen i vyšší koruna zůstanou.
 // Prořez i pro plošiny na sousedních smrcích a koridory visutých lávek (krabice x0,z0,x1,z1,y0,y1).
const bDecks = []; // pevné paluby starého světa už nejsou; prořez kolem plošin nového světa řeší world-scene.js
const pruneBoxes = bDecks.flatMap(w => { const [a, b] = w.ladder, [l, bk, r, f] = w.rect;
  return [[l - .35, bk - .35, r + .35, f + .35, w.y - .7, w.y + 2.6], [Math.min(a[0], b[0]) - .6, Math.min(a[2], b[2]) - .6, Math.max(a[0], b[0]) + .6, Math.max(a[2], b[2]) + .6, Math.min(a[1], b[1]) - .7, Math.max(a[1], b[1]) + 2.4]]; });
// Pěstební plošina stojí za okrajem mýtiny: v průhledu kamery na ni stojí smrky mids[1] a mids[12]. Jejich větve a jehličí
// (ne kmen) se v širším pásu prořežou – bok ±3,2 m, od 4,5 m pod paprskem kamery po 2,4 m nad ním, hloubka −.6..12 m.
const GD = null, gC = GD && [(GD.rect[0] + GD.rect[2]) / 2, (GD.rect[1] + GD.rect[3]) / 2], tan33 = Math.tan(Math.PI * 33 / 180);
const gardenView = v => { if (!GD) return false; const ex = v.x - gC[0], ez = v.z - gC[1], dp = .618 * ex + .786 * ez, sd = .786 * ex - .618 * ez, ht = v.y - GD.y - dp * tan33;
 return dp > -.6 && dp < 12 && Math.abs(sd) < 3.2 && ht > -4.5 && ht < 2.4; };
// Jediný zatím podporovaný podlahový díl vede mezi těmito dvěma pevnými kotvami.
// Vyvětvíme průchod i jeho pohledový koridor; kmeny se nikdy neořezávají.
const floorAnchors = [];
const floorA = floorAnchors.find(a=>a.id==='beam:west-up')?.pos, floorB = floorAnchors.find(a=>a.id==='beam:far-up')?.pos;
const floorView = v => {
 if(!floorA||!floorB)return false;
 for(let i=0;i<=12;i++){
  const t=i/12,x=floorA[0]+(floorB[0]-floorA[0])*t,z=floorA[2]+(floorB[2]-floorA[2])*t,y=floorA[1]+.1;
  const ex=v.x-x,ez=v.z-z,dp=.618*ex+.786*ez,sd=.786*ex-.618*ez,ht=v.y-y-dp*tan33;
  if(dp>-.7&&dp<10&&Math.abs(sd)<1.2&&ht>-.8&&ht<2.5)return true;
 }
 return false;
};
function pruneDeckBoughs(mesh) {
  const [l,b,r,f]=plan.day2.deck2.rect,h=plan.day2.deck2.y,g=mesh.geometry,p=g.attributes.position;
  const v=new T.Vector3(),inside=new Uint8Array(p.count),ind=g.index,count=ind?ind.count:p.count;
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);
   const dx=v.x-(l+r)*.5,dz=v.z-(b+f)*.5,depth=.618*dx+.786*dz;
   const side=.786*dx-.618*dz,height=v.y-h-depth*Math.tan(Math.PI*33/180);
   inside[i]=(v.x>l-.45&&v.x<r+2.6&&v.z>b-.45&&v.z<f+3.1&&v.y>h-.5&&v.y<h+3.2)||
    (depth>-.8&&depth<10&&Math.abs(side)<1.32&&height>-.78&&height<2.32)||
    pruneBoxes.some(([x0,z0,x1,z1,y0,y1])=>v.x>x0&&v.x<x1&&v.z>z0&&v.z<z1&&v.y>y0&&v.y<y1)||gardenView(v)||floorView(v)||
    bDecks.some(w=>{const [wl,wb,wr,wf]=w.rect,ex=v.x-(wl+wr)*.5,ez=v.z-(wb+wf)*.5,dp=.618*ex+.786*ez,sd=.786*ex-.618*ez,ht=v.y-w.y-dp*Math.tan(Math.PI*33/180);
     return dp>-.6&&dp<10&&Math.abs(sd)<1.5&&ht>-.7&&ht<2.4;});
  }
  const keep=[];
  for(let i=0;i<count;i+=3){const a=ind?ind.getX(i):i,b=ind?ind.getX(i+1):i+1,c=ind?ind.getX(i+2):i+2;if(!(inside[a]||inside[b]||inside[c]))keep.push(a,b,c);}
  if(keep.length<count){mesh.geometry=g.clone();mesh.geometry.setIndex(keep);}
 }
 const bridgeSightTrees=[];
 // Ořez větví kolem postavených plošin světa (při stavbě se větve v cestě uřežou): přepočet při změně postavených plošin.
 // Uvnitř = deska plošiny s okrajem 35 cm, od 70 cm pod ní do 2,6 m nad ní, a pohledový koridor od kamery (výchozí směr pohledu).
 const prunable=[];let pruneSig='';
 const inPlatform=(v,list)=>list.some(({rect:[l,b,r,f],y})=>(v.x>l-.35&&v.x<r+.35&&v.z>b-.35&&v.z<f+.35&&v.y>y-.7&&v.y<y+2.6)||
  (()=>{const ex=v.x-(l+r)*.5,ez=v.z-(b+f)*.5,dp=.618*ex+.786*ez,sd=.786*ex-.618*ez,ht=v.y-y-dp*tan33;return dp>-.6&&dp<9&&Math.abs(sd)<Math.max(1.5,(r-l+f-b)*.3)&&ht>-.7&&ht<2.4;})());
 function prunePlatforms(list){const near=e=>list.some(({rect:[l,b,r,f]})=>Math.hypot(e.x-(l+r)/2,e.z-(b+f)/2)<9);let tris=0,boughs=0;
  for(const e of prunable){if(e.cut){e.cut.dispose();e.cut=null;e.mesh.geometry=e.base;}if(!list.length||!near(e))continue;
   const g=e.base,p=g.attributes.position,ind=g.index,count=ind?ind.count:p.count,v=new T.Vector3(),cut=new Uint8Array(p.count);
   for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(e.mesh.matrixWorld);cut[i]=inPlatform(v,list)?1:0;}
   const keep=[];for(let i=0;i<count;i+=3){const a=ind?ind.getX(i):i,b=ind?ind.getX(i+1):i+1,c=ind?ind.getX(i+2):i+2;if(!(cut[a]||cut[b]||cut[c]))keep.push(a,b,c);}
   if(keep.length<count){e.cut=g.clone();e.cut.setIndex(keep);e.mesh.geometry=e.cut;tris+=(count-keep.length)/3;}}
  if(boughMeshRef){const m=new T.Matrix4(),zero=new T.Matrix4().makeScale(0,0,0),q=new T.Vector3(),tip=new T.Vector3();
   bough.forEach((mx,i)=>{q.setFromMatrixPosition(mx);tip.set(.5,0,0).applyMatrix4(mx);const out=list.length&&(inPlatform(q,list)||inPlatform(tip,list));if(out)boughs++;boughMeshRef.setMatrixAt(i,out?zero:mx);});
   boughMeshRef.instanceMatrix.needsUpdate=true;}
  return {tris,boughs};}
 let boughMeshRef=null,pruneStats=null,lastS=null;const s0=()=>lastS;
function glbTree(src, x, z, s, yaw) {
  const t = src.clone(true); t.position.set(x, 0, z); t.scale.setScalar(s); t.rotation.y = yaw;t.updateMatrixWorld(true);
  t.traverse(m => { if (!m.isMesh) return; const n = m.material.name; m.castShadow = m.receiveShadow = true;
   if (window.TreeCaps && /_trunk$/.test(m.name)) window.TreeCaps.fixInverted(T, m.geometry); // plášť GLB kmene je naruby (normály dovnitř) → otočit dřív, než se přidají víčka
   if (window.TreeCaps && /_trunk$|_roots$/.test(m.name)) window.TreeCaps.closeOpenEnds(T, m.geometry); // GLB kmeny a kořeny mají otevřené prstence (sdílená geometrie, uzavře se jednou)
   if (n === 'bark') { m.material = /trunk/.test(m.name) ? barkGlb : barkPlain; occluders.push(m); }
   else if (n === 'needles') { m.material = glbNeedles; m.customDepthMaterial = glbNeedleDepth; }
   else m.material = twigMat;
   if(n!=='bark'||!/trunk/.test(m.name)){pruneDeckBoughs(m);prunable.push({mesh:m,base:m.geometry,x,z,cut:null});} });
  scene.add(t);bridgeSightTrees.push({object:t,x,z}); obstacles.push({x, z, r: .6 * s * 1.5, lv: 0}); trunks.push({x, z, r: .4 * s, kind: 'glb'}); decal(x, z, 4 * s, 4 * s, .75); return t;
 }
 if (assets && assets.spruce) glbTree(assets.spruce, TX, TZ, 1, .4);
 else tree(TX, TZ, {h: 26, r0: .6, r1: .3, crown: plan.day2.deck2.y + 3.5, step: .75, len: 3.2, ph: 1.7, roots: 6});
 obstacles.push({x: TX, z: TZ, r: .62, lv: 1});
 const mids = window.TreeRegistry.fixed().map(t=>[t.l,t.d]);
 for (const [l, d] of mids) { const [x, z] = at(l, d);
  if (assets && assets.spruceB) glbTree(rand() < .5 ? assets.spruceB : assets.spruce, x, z, rr(.72, .95), rand() * 6.28);
  else tree(x, z, {r0: rr(.34, .5), r1: rr(.16, .24), crown: rr(3.6, 5.5), len: rr(2.3, 3.2)}); }
 // distant trunks fade into the warm haze
 const far = [], farT = [], youngT = [], farBough0 = bough.length, FL = ph && window.makeForestExtra && window.ForestLayout; // farT/youngT: totéž pro forest-extra.js
  // Místa, kde nesmí růst strom: stezka útěku, úkoly, potok, stromy pro lávky, jádro mýtiny.
  const W = FL ? FL.HOME : plan.world || [-7.1, -.3, 7.1, 8], CS = (window.Campaign && window.Campaign.sites) || {};
  const keySpots = [...['tarp', 'cans', 'brook', 'shed', 'soil', 'stones'].map(k => CS[k]).filter(Boolean).map(p => [p[0], p[2]]), ...plan.day2.logs.map(p => [p[0], p[2]]), ...bDecks.map(w => w.tree)];
  const inWorld = (x, z, m = 0) => x > W[0] - m && x < W[2] + m && z > W[1] - m && z < W[3] + m;
  // Plošiny na stromech a jejich lávky: žádný další kmen v obdélníku plošiny (+1 m) ani v pruhu 1,4 m od osy lávky
  // (polovina šířky lávky ~.45 m + poloměr kmene ≤ .5 m + rezerva). Platí i mimo pochozí svět – vzdálené plošiny leží za ním.
  const nearDeck = (x, z) => bDecks.some(w => { const [l, b, r, f] = w.rect, [p, q] = w.ladder, dx = q[0] - p[0], dz = q[2] - p[2], dd = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[2]) * dz) / dd));
   return (x > l - 1 && x < r + 1 && z > b - 1 && z < f + 1) || Math.hypot(x - p[0] - dx * t, z - p[2] - dz * t) < 1.4; });
  // koridor výpravy ke kůlně: žádný strom blíž než 2,3 m od trasy (Campaign.routes.shed)
  const SHED_ROUTE = (CS && window.Campaign && window.Campaign.routes && window.Campaign.routes.shed) || [];
  const nearRoute = (x, z) => { for (let i = 1; i < SHED_ROUTE.length; i++) { const a = SHED_ROUTE[i - 1], b = SHED_ROUTE[i], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < 2.3) return true; } return false; };
  const blockedTree = (x, z) => { if (nearDeck(x, z) || nearRoute(x, z)) return true; for (let i = 1; i < pathPts.length; i++) { const a = pathPts[i - 1], b = pathPts[i], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); if (Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < 2.6) return true; }
   if (keySpots.some(p => Math.hypot(x - p[0], z - p[1]) < 3)) return true;
   if (CS.brook && Math.abs(x - (CS.brook[0] + .55)) < 2 && z > -7 && z < 25) return true;
   return x > -9.5 && x < 10.5 && z > -6.5 && z < 11.5; };
 for (let i = 0; i < 190; i++) { let l, d; if (i < 130) { l = rr(-36, 36); d = rr(-46, -12); } else { l = rr(10, 32) * (rand() < .5 ? -1 : 1); d = rr(-12, 5); }
   const [x, z] = at(l, d), s = rr(.7, 1.25); if ((inWorld(x, z, 1) && blockedTree(x, z)) || nearDeck(x, z)) continue;
   const o = new T.Object3D(); o.position.set(x, 13, z); o.scale.set(s, 1, s); o.rotation.y = rand() * 6; o.updateMatrix(); far.push(o.matrix.clone()); trunks.push({x, z, r: .4 * s, kind: 'far'}); farT.push({x, z, s});
   if (inWorld(x, z, 1)) obstacles.push(farT[farT.length - 1].o = {x, z, r: .42 * s + .08, lv: 0});
   for (let k = 0; k < 5; k++) { const a = rand() * 6.28; addBough(x, rr(4.5, 12), z, a, rr(.25, .5), rr(2, 3.4)); } }
  // Okolní les rozšířené mapy: řidší uvnitř pochozí plochy, hustá stěna za jejím okrajem.
  for (let gx = W[0] - 12; gx <= W[2] + 12; gx += 3.1) for (let gz = W[1] - 8; gz <= Math.max(44, W[3] + 10); gz += 3.1) {
   const x = gx + rr(-1.2, 1.2), z = gz + rr(-1.2, 1.2), inside = inWorld(x, z, -.5);
   if (.618 * (x - C[0]) + .786 * (z - C[1]) < -11) continue; // za mýtinou už stojí vzdálený les
   if (blockedTree(x, z) || rand() > (inside ? .42 : .82)) continue;
   const s = rr(.75, 1.2), o = new T.Object3D(); o.position.set(x, 13, z); o.scale.set(s, 1, s); o.rotation.y = rand() * 6; o.updateMatrix(); far.push(o.matrix.clone()); trunks.push({x, z, r: .4 * s, kind: 'far'}); farT.push({x, z, s});
   if (inWorld(x, z, 1)) obstacles.push(farT[farT.length - 1].o = {x, z, r: .42 * s + .08, lv: 0});
   for (let k = 0; k < 6; k++) { const a = rand() * 6.28; addBough(x, rr(5.2, 13), z, a, rr(.25, .5), rr(2, 3.3)); }
   if (inside && rand() < .3) { const h = rr(.8, 1.7), yx = x + rr(-1.6, 1.6), yz = z + rr(-1.6, 1.6); if (!blockedTree(yx, yz)) youngT.push({x: yx, z: yz, h}); if (!blockedTree(yx, yz)) for (let k = 0; k < 5; k++) for (let n = 0; n < 5; n++) addBough(yx, h * (.12 + k * .17), yz, n * 1.256 + k * .6, .18, h * (.62 - k * .1)); }
  }
 // Vzdálené kmeny vrhají stín; vysoko položené části stíní jen skvrnitě (atmosphere.js), takže mýtinu nerozřežou tvrdé pruhy.
 // Kmeny a větve mezi kamerou a hráčem (a těsně u kamery) se rozpustí ditherem, aby les nezakryl postavu.
 const fadeU = {uPV: {value: new T.Vector3(0, 0, -10)}, uTurn: {value: 0}}; // uTurn 0 = výchozí pohled (původní dither beze změny), 1 = ručně otočená kamera (čistý lokální průhled)
 const nearFade = (m, r0 = 3.5, r1 = 7.5) => { m.userData.nearFade = true; const prev = m.onBeforeCompile, key0 = m.customProgramCacheKey(); m.onBeforeCompile = (sh, r) => { prev && prev.call(m, sh, r); sh.uniforms.uPV = fadeU.uPV; sh.uniforms.uTurn = fadeU.uTurn;
  sh.fragmentShader = 'uniform vec3 uPV; uniform float uTurn;\nfloat nfB(vec2 a){a=floor(a);return fract(a.x*.5+a.y*a.y*.75);}\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
 { float nfH=nfB(gl_FragCoord.xy*.5)*.25+nfB(gl_FragCoord.xy)+.03125; float nfD=length(vViewPosition); float keep=clamp((nfD-${r0.toFixed(1)})/${(r1 - r0).toFixed(1)},0.,1.);
   vec3 Q=-vViewPosition; float t=dot(Q,uPV)/max(dot(uPV,uPV),1e-3); if(t>0.&&t<.97){ float off=length(Q-t*uPV); keep=min(keep,clamp((off-(.55+.55*t))/.7,.12,1.)); }
   if(uTurn>.001){ // otočená kamera: plný průhled v kuželu kamera→hráč s úzkým měkkým okrajem, těsně u kamery plný průhled; mimo kužel se nic nerozpouští
    float L=length(uPV), tt=clamp(t,0.,1.), rIn=max(.5,.15*L*tt), off2=(t>0.&&t<.97)?length(Q-t*uPV):1e3;
    float k2=min(smoothstep(rIn,rIn+.4,off2), smoothstep(1.8,3.2,nfD)); keep=mix(keep,k2,uTurn); if(keep<.02) discard; }
   if(nfH>keep) discard; }`); };
  m.customProgramCacheKey = () => 'nearFade3' + r0 + r1 + key0; return m; };
 nearFade(barkPlain); nearFade(glbNeedles); nearFade(barkGlb); nearFade(twigMat);
 // ---------- rozšířený les: druhy stromů, mladé stromky, kulisa za okrajem a východní les s místy (forest-layout.js, forest-extra.js) ----------
 const cPlanes = [], les = FL ? window.makeForestExtra({T, surf, scene, col, art, cardMat, depthFor, nearFade, clipPlanes: cPlanes, assets, boards, beam, iron}) : null;
 let eastForest = null, homeTrees = [];
 if (les) {
  far.length = 0; bough.length = farBough0; floorMesh.geometry = les.floorGeometry();
  // Původní kmeny stojí přesně na svých místech, jen dostanou druh a tvar; za hranicí nového světa je nahradí nové rozmístění.
  const R = FL.rng(5150), gone = t => t.x > FL.EAST && t.z > W[1] - 1.5 && t.z < W[3] + 1.5; // na východě je nahradilo nové rozmístění
  for (let i = trunks.length - 1; i >= 0; i--) if (trunks[i].kind === 'far' && gone(trunks[i])) trunks.splice(i, 1);
  homeTrees = farT.filter(t => !gone(t)).map(t => { const n = FL.makeTree(t.x, t.z, R), base = Math.hypot(t.x + 2, t.z + 2) < 17; if (base) { n.sp = 'smrk'; n.lean = 0; } // kolem plošin zůstávají rovné smrky
   n.base = base; n.r = (n.sp === 'briza' ? .24 : n.sp === 'smrk' ? .4 : .36) * t.s; if (t.o && n.sp === 'briza') t.o.r = n.r + .12; n.edge = FL.outDist(FL.WORLD, t.x, t.z); return n; });
  // Stromy, na které jde založit plošinu: rovné smrky na svých místech (číslo stromu je součástí savu a na pořadí ostatních nezávisí).
  // Kolem kmenů pro plošiny musí zůstat místo na palubu 4 × 4 m; ostatní stromy se tím neposunou.
  {const hubs = [{x: -2, z: -1.85}, ...window.TreeRegistry.fixed().filter(t => Math.hypot(t.x + 2, t.z + 2) < 11)]; homeTrees = homeTrees.filter(t => hubs.every(h => Math.hypot(t.x - h.x, t.z - h.z) > 3.4));}
  window.TreeRegistry.setGenerated(homeTrees.filter(t => t.sp === 'smrk' && Math.abs(t.lean || 0) < .02).map(t => ({id: `forest:${Math.round(t.x * 100)}_${Math.round(t.z * 100)}`, x: t.x, z: t.z, r: t.r, inside: inWorld(t.x, t.z, 1)})));
  eastForest = FL.east(); obstacles.push(...eastForest.solids.map(o => ({x: o.x, z: o.z, r: o.r, lv: 0}))); for (const t of eastForest.trees) trunks.push({x: t.x, z: t.z, r: t.r, kind: 'les'});
  const out = FL.outer([...homeTrees, ...eastForest.trees, ...trunks]);
  les.forest([...homeTrees, ...eastForest.trees, ...out.trees]);
  les.young([...youngT.filter(t => !gone(t)).map((t, i) => ({...t, h: t.h * 1.15, yaw: i * 2.1, v: i, pine: FL.wave(t.x, t.z, 1.7) > .5})), ...[[4.6, .6, 1.6], [5.4, 3.2, 1.1], [-6.8, 2, 1.7], [-3.6, -3.2, 1.3], [6.8, -2.6, 1.9], [2.6, 6.6, .9], [-7.5, 6, 1.2], [3.4, -3.6, 1.2], [-2.6, 7.8, .8]].map(([l, d, h], i) => { const [x, z] = at(l, d); return {x, z, h, yaw: i * 1.7, v: i}; }), ...eastForest.saplings, ...out.saplings]);
  les.ground(eastForest); les.places();
 }
 const farMesh = new T.InstancedMesh(new T.CylinderGeometry(.24, .42, 26, 9, 1, false), nearFade(bgBark()), Math.max(1, far.length)); farMesh.count = far.length;
 const barkTones = [[1, 1, 1], [1.18, .98, .84], [.82, .86, .9], [1.02, 1.1, .92], [.86, .76, .68]].map(t => new T.Color(...t));
 far.forEach((m, i) => { farMesh.setMatrixAt(i, m); farMesh.setColorAt(i, barkTones[(i * 7 + (i >> 2)) % barkTones.length]); }); farMesh.castShadow = true; scene.add(farMesh); occluders.push(farMesh);
 // young spruces
 if (!les) for (const [l, d, h] of [[4.6, .6, 1.6], [5.4, 3.2, 1.1], [-6.8, 2, 1.7], [-3.6, -3.2, 1.3], [6.8, -2.6, 1.9], [2.6, 6.6, .9], [-7.5, 6, 1.2], [3.4, -3.6, 1.2], [-2.6, 7.8, .8]]) {
  const [x, z] = at(l, d); for (let k = 0; k < 6; k++) { const y = h * (.12 + k * .16), n = 5, len = h * (.62 - k * .09);
   for (let i = 0; i < n; i++) addBough(x, y, z, i * 1.256 + k * .6, .18, len); } }
 const cardGeo = (() => { const g = new T.BufferGeometry(), v = [0, -.25, 0, 1, -.25, 0, 1, .25, 0, 0, .25, 0, 0, 0, -.25, 1, 0, -.25, 1, 0, .25, 0, 0, .25], uv = [0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1];
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); g.computeVertexNormals(); return g; })();
 const boughMesh = new T.InstancedMesh(cardGeo, nearFade(surf.leaf(cardMat(needleTex, 0xffffff, .34))), Math.max(1, bough.length)); boughMesh.count = bough.length; bough.forEach((m, i) => boughMesh.setMatrixAt(i, m));boughMeshRef=boughMesh;
 // designér plošiny: jehličí a větve nad rovinou clipPlane se skryjí (výchozí rovina je v nekonečnu)
const clipPlane = new T.Plane(new T.Vector3(0, -1, 0), 1e4); renderer.localClippingEnabled = true; cPlanes.push(clipPlane);
for (const m of [glbNeedles, boughMesh.material, twigMat]) m.clippingPlanes = [clipPlane];
boughMesh.castShadow = true; boughMesh.receiveShadow = true; boughMesh.customDepthMaterial = depthFor(needleTex, .34); scene.add(boughMesh);

 // ---------- undergrowth ----------
 const path = pathPts;
 let grass = null;
 if (ph && window.makeGroundMask) {
  groundMask = window.makeGroundMask(T, {blobs: meadowBlobs, path: window.EscapeRun ? [...window.EscapeRun.polyline(pp), ...pathPts.slice(4)] : pathPts, trees: obstacles.filter(o => o.r > .5), ...(les ? {lines: [...FL.TRAILS.map(t => t[0]), [[37, -1.4], [35.4, 1.4]]], origin: [-44, -30], size: 104, res: 416} : {origin: [-40, -24], size: 80, res: 320})});
 }
 const segDist = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
 const clear = (x, z, r) => path.every((p, i) => Math.hypot(x - p[0], z - p[1]) > r + .6 && (i === 0 || segDist(x, z, path[i - 1], p) > r)) && Math.hypot(x - TX, z - TZ) > 1.3;
 const plant = (geoW, h, tex, count, radius, rClear, tint, tilt) => {
  const m = [], o = new T.Object3D();
  for (let i = 0; i < count * 3 && m.length < count; i++) { const l = rr(-radius, radius), d = rr(-radius * .8, radius * .75), [x, z] = at(l, d); if (!clear(x, z, rClear)) continue;
   const n = tilt ? 5 : 1; for (let k = 0; k < n; k++) { o.position.set(x + rr(-.1, .1), 0, z + rr(-.1, .1)); o.rotation.set(0, rand() * 6.28 + k * 1.25, 0); if (tilt) o.rotateX(-rr(.75, 1.05)); const s = rr(.7, 1.25); o.scale.set(geoW * s, h * s, geoW * s); o.updateMatrix(); m.push(o.matrix.clone()); } }
  const g = new T.PlaneGeometry(1, 1); g.translate(0, .5, 0); const crossed = new T.BufferGeometry(); const a = g.clone(), b = g.clone().rotateY(Math.PI / 2);
  const pos = [...a.attributes.position.array, ...b.attributes.position.array], uv = [...a.attributes.uv.array, ...b.attributes.uv.array], idx = [...a.index.array, ...b.index.array.map(v => v + 4)];
  crossed.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); crossed.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); crossed.setIndex(idx); crossed.computeVertexNormals();
  const mesh = new T.InstancedMesh(tilt ? g : crossed, cardMat(tex, tint), m.length); m.forEach((x, i) => mesh.setMatrixAt(i, x)); mesh.receiveShadow = true; mesh.castShadow = true; mesh.customDepthMaterial = depthFor(tex); scene.add(mesh);
 };
 if (!ph) plant(.85, 1.25, fernTex, 150, 13, 1.0, 0xe6f0c8, true);
 if (!groundMask) plant(.6, .5, grassTex, ph ? 140 : 260, 12, .6, 0xe8dfba, false);
 // Místa s věcmi a úkoly na zemi: kolem nich je podrost nízký.
 const goals = Object.values((window.Campaign && window.Campaign.sites) || {}).filter(p => Array.isArray(p) && p[1] === 0);
 const nearGoal = (x, z) => goals.some(p => Math.hypot(x - p[0], z - p[2]) < 1.8);
 // Poly Haven props: each variant node becomes one InstancedMesh.
 function scatter(src, names, places, {shadow = true, sink = 0, obstacle = 0} = {}) {
  const byVar = new Map(); const o = new T.Object3D();
  for (const p of places) { const name = names[p.v % names.length]; let node = src.getObjectByName(name), mesh = null;
   node && node.traverse(m => { if (!mesh && m.isMesh) mesh = m; }); if (!mesh) continue;
   mesh.geometry.computeBoundingBox(); const bb = mesh.geometry.boundingBox;
   if (nearGoal && /^fern/.test(name) && nearGoal(p.x, p.z)) p.s *= .55; // kapradí nezakrývá věci k sebrání
   o.position.set(p.x, (-bb.min.y - (bb.max.y - bb.min.y) * sink) * p.s, p.z); o.rotation.set(0, p.yaw, 0); o.scale.setScalar(p.s); o.updateMatrix();
   if (!byVar.has(mesh)) byVar.set(mesh, []); byVar.get(mesh).push(o.matrix.clone());
   if (obstacle) obstacles.push({x: p.x, z: p.z, r: Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) * .5 * p.s * obstacle, lv: 0}); }
  const out = [];
  if (les) return [...byVar].map(([mesh, list]) => les.instances(mesh.geometry, mesh.material, list, {cast: shadow, depth: mesh.material.alphaTest ? new T.MeshDepthMaterial({depthPacking: T.RGBADepthPacking, map: mesh.material.map, alphaTest: mesh.material.alphaTest}) : null}));
  for (const [mesh, list] of byVar) { const im = new T.InstancedMesh(mesh.geometry, mesh.material, list.length); list.forEach((m, i) => im.setMatrixAt(i, m));
   im.castShadow = shadow; im.receiveShadow = true; if (mesh.material.alphaTest) im.customDepthMaterial = new T.MeshDepthMaterial({depthPacking: T.RGBADepthPacking, map: mesh.material.map, alphaTest: mesh.material.alphaTest}); im.userData.full = list.length; scene.add(im); out.push(im); }
  return out;
 }
 const lodProps = [];
 if (ph) {
  const forestOnly = (x, z) => !groundMask || groundMask.meadow(x, z) < .3;
  const pts = (n, radius, rClear, s0, s1, ok = () => true) => { const out = []; for (let i = 0; i < n * 6 && out.length < n; i++) { const [x, z] = at(rr(-radius, radius), rr(-radius * .8, radius * .75)); if (clear(x, z, rClear) && ok(x, z)) out.push({x, z, s: rr(s0, s1), yaw: rand() * 6.28, v: Math.floor(rand() * 8)}); } return out; };
  const fernNames = ['fern_02_a', 'fern_02_b', 'fern_02_c', 'fern_02_d'];
  ph.fern.traverse(m => { if (m.isMesh && m.material.alphaTest && !m.material.userData.leaf) { m.material.alphaTest = .3; m.material.userData.leaf = true; surf.leaf(m.material, .7); } });
  lodProps.push(...scatter(ph.fern, fernNames, pts(90, 13, 1.0, 1.25, 2.1, forestOnly)));
  // ferns hugging the trunk base like in the concept
  scatter(ph.fern, fernNames, Array.from({length: 6}, (_, i) => { const a = i * .9 + 2.2; return {x: TX + Math.cos(a) * rr(1.3, 1.9), z: TZ + Math.sin(a) * rr(1.3, 1.9), s: rr(1.5, 2.1), yaw: rand() * 6.28, v: i}; }).filter(p => clear(p.x, p.z, .9) || Math.hypot(p.x - TX, p.z - TZ) > 1.25));
  lodProps.push(...scatter(ph.branches, ['dry_branches_medium_01_a', 'dry_branches_medium_01_b', 'dry_branches_medium_01_c'], pts(34, 12, .5, .9, 1.5, forestOnly), {shadow: false, sink: .35}));
  scatter(ph.stump, ['tree_stump_01'], [[-5.6, 2.6, 1.25], [6.9, 1.4, 1.05]].map(([l, d, s]) => { const [x, z] = at(l, d); return {x, z, s, yaw: rand() * 6.28, v: 0}; }), {sink: .12, obstacle: .7});
 // podrost a balvany v rozšířené mapě (mimo jádro mýtiny a mimo stezku)
 const wpts = (n, rClear, s0, s1, ok = () => true) => { const out = []; for (let i = 0; i < n * 8 && out.length < n; i++) { const x = rr(W[0] - 4, W[2] + 4), z = rr(W[1] - 3, 36);
   if (x > -9.5 && x < 10.5 && z > -6.5 && z < 11.5) continue; if (clear(x, z, rClear) && ok(x, z)) out.push({x, z, s: rr(s0, s1), yaw: rand() * 6.28, v: Math.floor(rand() * 8)}); } return out; };
 lodProps.push(...scatter(ph.fern, fernNames, wpts(170, 1.0, 1.2, 2.1, forestOnly)));
 lodProps.push(...scatter(ph.branches, ['dry_branches_medium_01_a', 'dry_branches_medium_01_b', 'dry_branches_medium_01_c'], wpts(60, .5, .9, 1.5, forestOnly), {shadow: false, sink: .35}));
 scatter(ph.rocks, ['rock_moss_set_01_rock01', 'rock_moss_set_01_rock02', 'rock_moss_set_01_rock03', 'rock_moss_set_01_rock04', 'rock_moss_set_01_rock05', 'rock_moss_set_01_rock06'],
  [[15.2, 27, .7], [9.6, 19.5, .55], [4.5, 25, .6], [-10.5, 8.5, .65], [12, 8, .5], [-12, -3.5, .7], [-6, 20.5, .6], [14.5, -5, .55], [-15, 18, .6]].map(([x, z, r], i) => { decal(x, z, r * 3.6, r * 3.2, .6); return {x, z, s: r * .62, yaw: rand() * 6.28, v: i}; }), {sink: .3, obstacle: .8});
 }
 // twigs and dry branches on the needle litter
 { const o = new T.Object3D(), list = []; for (let i = 0; i < 320; i++) { const [x, z] = i < 120 ? at(rr(-13, 13), rr(-10, 9)) : [rr(W[0] - 3, W[2] + 3), rr(W[1] - 2, 36)]; o.position.set(x, .015, z); o.rotation.set(rr(-.08, .08), rand() * 6.3, Math.PI / 2); const l = rr(.15, .7); o.scale.set(rr(.012, .025), l, rr(.012, .025)); o.updateMatrix(); list.push(o.matrix.clone()); }
  const tw = new T.InstancedMesh(new T.CylinderGeometry(1, 1, 1, 5), new T.MeshStandardMaterial({color: col(0x3a2e22), roughness: 1}), list.length); list.forEach((m, i) => tw.setMatrixAt(i, m)); tw.receiveShadow = true; scene.add(tw); }
 // mossy boulders
 const rockGeo = (k) => { const g = new T.SphereGeometry(1, 30, 20), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const v = new T.Vector3(p.getX(i), p.getY(i), p.getZ(i)); const n = 1 + .16 * Math.sin(v.x * 3.1 + k) * Math.sin(v.z * 2.7 - k) + .1 * Math.sin(v.y * 5 + v.x * 4 + k) + .05 * Math.sin(v.z * 11 + k); v.multiplyScalar(n); v.y = Math.max(v.y * .62, -.15); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); const nn = g.attributes.normal, cs = [], stone = col(0xb0aea8), moss = col(0x4f5f2c), c = new T.Color();
  for (let i = 0; i < p.count; i++) { const m = Math.max(0, Math.min(1, (nn.getY(i) - .55) * 2.4 + .3 * Math.sin(p.getX(i) * 6 + k))); c.copy(stone).lerp(moss, m * .75); cs.push(c.r, c.g, c.b); }
  g.setAttribute('color', new T.Float32BufferAttribute(cs, 3)); return g; };
 const rockMat = surf.dress(new T.MeshStandardMaterial({map: lichenTex, vertexColors: true, roughness: .95}), {moss: .8});
 const rockSpots = [[3.6, 2.2, .75], [4.3, 4.8, .6], [-4.6, 7.6, .45], [5.5, -1, .5], [-6.2, -.5, .7], [1.8, -4.5, .6], [6.2, 6.4, .5], [-8, 3.5, .55]];
 if (ph) {
  scatter(ph.rocks, ['rock_moss_set_01_rock01', 'rock_moss_set_01_rock02', 'rock_moss_set_01_rock03', 'rock_moss_set_01_rock04', 'rock_moss_set_01_rock05', 'rock_moss_set_01_rock06'],
   rockSpots.map(([l, d, r], i) => { const [x, z] = at(l, d); decal(x, z, r * 3.6, r * 3.2, .6); return {x, z, s: r * .62, yaw: rand() * 6.28, v: i}; }), {sink: .3, obstacle: .8});
 } else
 for (const [l, d, r] of rockSpots) {
  const [x, z] = at(l, d), m = new T.Mesh(rockGeo(rand() * 9), rockMat); m.position.set(x, 0, z); m.scale.set(r * rr(1, 1.4), r, r * rr(.9, 1.2)); m.rotation.y = rand() * 6; m.castShadow = m.receiveShadow = true; scene.add(m); obstacles.push({x, z, r: r * 1.1, lv: 0}); decal(x, z, r * 3.6, r * 3.2, .6); }

 // Day-two set pieces share the scene's materials, placement plan and collision obstacles.
 const day2 = window.makeDay2Scene ? window.makeDay2Scene({T, surf, scene, trunks, box, beamBetween, boards, beam, rung, iron, col, barkMat, decal, shadeTex, plan, TX, TZ, obstacles, occluders, assets, rand}) : null;
 const runProps = window.EscapeRun ? window.EscapeRun.props({T, scene, col, barkMat, decal}) : null; // závora a batoh na trase prvního útěku, jen první den
 const zones = day2 ? day2.zones : [];
 const inDay2Zone = (x, z) => zones.some(([x0, z0, x1, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1);

 if (groundMask && window.makeGrass) {
  // mřížka překážek (2 m), ať je test trávy rychlý i se stovkami kmenů rozšířené mapy
  const cell = new Map(), key = (i, j) => i * 4096 + j;
  for (const o of obstacles) if (!o.lv) { const i0 = Math.floor((o.x - o.r) / 2), i1 = Math.floor((o.x + o.r) / 2), j0 = Math.floor((o.z - o.r) / 2), j1 = Math.floor((o.z + o.r) / 2);
   for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = key(i, j); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(o); } }
  const blocked = (x, z) => inDay2Zone(x, z) || (cell.get(key(Math.floor(x / 2), Math.floor(z / 2))) || []).some(o => Math.hypot(x - o.x, z - o.z) < o.r * .85);
  grass = window.makeGrass(T, scene, {mask: groundMask, rand, blocked, bounds: [-22, -12, 22, 38], maxClumps: 26000, col: hex => col(hex), low: nearGoal});
  if (les) { const R = FL.rng(808), g1 = grass, g2 = window.makeGrass(T, scene, {mask: groundMask, rand: R, blocked: (x, z) => x < 22 || blocked(x, z) || FL.lineD(x, z, FL.ROAD) < 2.2 || FL.lineD(x, z, FL.BED) < 2.2, bounds: [22, -9, 47, 46], maxClumps: 9000, col: hex => col(hex)});
   grass = {setLod: v => { g1.setLod(v); g2.setLod(v); }, update: (t, p, n) => { g1.update(t, p, n); g2.update(t, p, n); }};
   // podrost: borůvčí, houby, listí a mechové polštáře; jen tam, kde nepřekáží (mimo pěšiny, úkoly, plošiny a potok)
   const line = (x, z, l, d) => FL.lineD(x, z, l) < d, runLine = window.EscapeRun ? window.EscapeRun.polyline(pp) : [], shedLine = SHED_ROUTE;
   const okHome = (x, z) => !blocked(x, z) && !nearGoal(x, z) && clear(x, z, .8) && !line(x, z, runLine, 1) && (!shedLine.length || !line(x, z, shedLine, .8)) && groundMask.meadow(x, z) < .35 && !(x > left0 - .6 && x < plan.right + .6 && z > plan.back - .6 && z < plan.front + 2.4), left0 = plan.left;
   les.under([W[0] - 6, W[1] - 6, FL.EAST, W[3] + 6], okHome, homeTrees.filter(t => t.edge < 8), 420);
   const okEast = (x, z) => !blocked(x, z) && FL.TRAILS.every(t => !line(x, z, t[0], .8)) && !line(x, z, FL.ROAD, 2.6) && !line(x, z, FL.BED, 2.4) && !(CS.depotRoad && Math.hypot(x - CS.depotRoad[0], z - CS.depotRoad[2]) < 1.8);
   les.under([FL.EAST, W[1] - 5, FL.WORLD[2] + 7, W[3] + 6], okEast, eastForest.trees, 330, add => { const [bx, , bz, br] = FL.PLACES.boruvky; for (let i = 0; i < 230; i++) { const a = R() * 6.283, d = 1.1 + Math.sqrt(R()) * (br - .6), x = bx + Math.cos(a) * d, z = bz + Math.sin(a) * d; if (okEast(x, z) && FL.wave(x * 2.4, z * 2.4, 1) > -.45) add(0, x, z, .8 + R() * .8); } });
   const okOut = (x, z) => FL.outDist(FL.WORLD, x, z) > 5 && !line(x, z, FL.ROAD, 2.8) && !line(x, z, FL.BED, 2.6) && Math.hypot(x + 2, z + 2) > 19;
   les.under([W[0] - 24, W[1] - 24, FL.WORLD[2] + 24, W[3] + 24], okOut, [], 520);
   if (ph.fern) { const l = []; for (let i = 0; i < 2600 && l.length < 230; i++) { const x = FL.EAST + R() * (FL.WORLD[2] + 5 - FL.EAST), z = W[1] - 4 + R() * (W[3] - W[1] + 9), k = Math.min(FL.lineD(x, z, FL.BED), 9); if (okEast(x, z) && (FL.wave(x * 1.6, z * 1.6, 9) > .2 || k < 4.2 && R() < .5) && groundMask.meadow(x, z) < .4) l.push({x, z, s: 1.1 + R() * 1.1, yaw: R() * 6.28, v: Math.floor(R() * 8)}); } lodProps.push(...scatter(ph.fern, ['fern_02_a', 'fern_02_b', 'fern_02_c', 'fern_02_d'], l)); }
  }
 }

 // ---------- the platform: boards around the trunk, beams, braces, ladder ----------
 const deck = new T.Group(); scene.add(deck);
 const y = plan.height, {left, right, back, front} = plan, rows = 12, rowW = (front - back) / rows, trunkR = .62;
 const [lx, , lz] = plan.points.climb;
 if (assets && assets.platform) {
  // Blender planks with chipped ends, joists, braces, nails and a lashed ladder.
  const p = assets.platform.clone(true), ropeMat = surf.cloth(0xb59c6e, {rep: [1, 1], fold: 0});
  p.traverse(m => { if (!m.isMesh) return; const n = m.material.name; m.castShadow = m.receiveShadow = true;
   m.material = /^plank\d$/.test(n) ? boards[+n.slice(5)] : n === 'beam' ? beam : n === 'rung' ? rung : n === 'iron' ? iron : n === 'rope' ? ropeMat : m.material;
   occluders.push(m); });
  deck.add(p);
 } else {
 for (let i = 0; i < rows; i++) { const z0 = back + i * rowW, z = z0 + rowW / 2, w = rowW - .022, l0 = left + rr(-.06, .03), r0 = right + rr(-.03, .07), m = boards[i % boards.length], dy = rr(-.008, .008);
  const segs = Math.abs(z - TZ) < trunkR + rowW / 2 ? [[l0, TX - trunkR], [TX + trunkR, r0]] : [[l0, r0]];
  for (const [a, b] of segs) { const p = box(deck, (a + b) / 2, y - .03 + dy, z, b - a, .06, w, m); p.rotation.y = rr(-.006, .006); occluders.push(p); } }
 const beamXs = [TX - trunkR - .07, TX + trunkR + .07, right - .32];
 for (const bx of beamXs) box(deck, bx, y - .14, (back + front) / 2, .14, .17, front - back - .08, beam);
 for (const z of [front - .05, back + .05]) box(deck, (left + right) / 2, y - .13, z, right - left - .04, .15, .05, beam);
 const lowY = y - 1.75;
 for (const [px, pz] of [[right - .32, front - .25], [right - .32, back + .3], [TX - trunkR - .07, front - .25], [TX + trunkR + .07, front - .25]]) {
  const a = Math.atan2(pz - TZ, px - TX); beamBetween(deck, [TX + Math.cos(a) * .48, lowY, TZ + Math.sin(a) * .48], [px, y - .2, pz], .1, .1, beam); }
 { const o = new T.Object3D(), list = []; for (let i = 0; i < rows; i++) { const z = back + (i + .5) * rowW; for (const bx of beamXs) for (const s of [-1, 1]) { if (Math.abs(z - TZ) < trunkR + rowW / 2 && bx < right - 1) continue; o.position.set(bx + s * .035, y + .002, z + s * .05); o.scale.set(.012, .006, .012); o.updateMatrix(); list.push(o.matrix.clone()); } }
  const nails = new T.InstancedMesh(new T.CylinderGeometry(1, 1, 1, 6), iron, list.length); list.forEach((m, i) => nails.setMatrixAt(i, m)); deck.add(nails); }
  const top = [lx, y + .45, front + .06], foot = [lx, .0, lz - .08];
 for (const s of [-1, 1]) beamBetween(deck, [foot[0] + s * .27, foot[1], foot[2]], [top[0] + s * .25, top[1], top[2]], .075, .055, beam);
 { const n = 12; for (let i = 1; i < n; i++) { const f = i / n, r = new T.Mesh(new T.CylinderGeometry(.028, .028, .56, 8), rung); r.rotation.z = Math.PI / 2; r.position.set(foot[0] + (top[0] - foot[0]) * f, foot[1] + (top[1] - foot[1]) * f, foot[2] + (top[2] - foot[2]) * f); r.castShadow = r.receiveShadow = true; deck.add(r); } }
 }
 decal(lx, lz - .1, 1.2, .6, .5);
 // Přestavba plošin: nový svět (s.world) kreslí každou plošinu včetně dílny jedním kódem (world-scene.js); stará dílna se pak skryje.
 const world = window.makeWorldScene ? window.makeWorldScene({T, scene, box, beamBetween, boards, beam, col, occluders, furnModel: day2 && day2.furnModel, shelfLoad: day2 && day2.shelfLoad, showLoad: day2 && day2.showLoad, surf, firePos: plan.day2.fire, sawPos: plan.day2.saw}) : null;
 // salvaged planks waiting on the clearing
 const pile = new T.Group(); pile.position.set(...plan.points.wood); scene.add(pile); const salvage = [];
 for (let i = 0; i < plan.cost; i++) { const p = box(pile, (i % 3 - 1) * .3, .05 + Math.floor(i / 3) * .065, (i % 3 - .8) * .1, .26, .055, 1.5, boards[i]); p.rotation.y = .4 + (i - 3) * .09 + (Math.floor(i / 3) ? 1.45 : 0); salvage.push(p); }
 decal(plan.points.wood[0], plan.points.wood[2], 2.2, 2.2, .55);

 // ---------- light shafts and dust in the warm haze ----------
 const shafts = [];
 for (let i = 0; i < 7; i++) { const [x, z] = at(rr(-5, 8), rr(-14, -5)), m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({map: shaftTex, color: col(0xffc27a), transparent: true, opacity: rr(.05, .12), blending: T.AdditiveBlending, depthWrite: false, fog: false}));
  m.position.set(x, rr(3, 6), z); m.scale.set(rr(.8, 2.4), 18, 1); m.userData.o = m.material.opacity; scene.add(m); shafts.push(m); }
 const dust = (() => { const g = new T.BufferGeometry(), v = []; for (let i = 0; i < 260; i++) { const [x, z] = at(rr(-5, 6), rr(-4, 3)); v.push(x, rr(.3, 6), z); } g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  const p = new T.Points(g, new T.PointsMaterial({color: col(0xffd59a), size: .035, transparent: true, opacity: .55, blending: T.AdditiveBlending, depthWrite: false})); if (window.PostFx) window.PostFx.glow(p.material, .5); scene.add(p); return p; })();
 // Low sun glowing through the trunks behind the platform.
 const glowTex = canvasTex(128, 128, g => { const r = g.createRadialGradient(64, 64, 2, 64, 64, 64); r.addColorStop(0, 'rgba(255,236,190,1)'); r.addColorStop(.18, 'rgba(255,196,120,.75)'); r.addColorStop(.5, 'rgba(240,150,70,.22)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
 const sunRig = window.Atmosphere.createSun({T, scene, renderer, sun, far: sunFar, move: sunMove, glowTex, shafts, col}); // stíny, záře a paprsky: atmosphere.js

 // ---------- survivor ----------
 const mat = (c, r = .9) => new T.MeshStandardMaterial({color: col(c), roughness: r});
 const sp = new T.SphereGeometry(1, 16, 12), cyl = new T.CylinderGeometry(1, 1, 1, 14);
 const part = (g, geo, m, x, y, z, sx, sy, sz) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
 const player = new T.Group(), body = new T.Group(); player.add(body); scene.add(player);
 const coat = mat(0x5a4a36), pants = mat(0x4f4a3a), skin = mat(0xc1906c), boot = mat(0x2a221b), pack = mat(0x4a3c2a), hair = mat(0x2e2219);
 const arms = [], legs = [];
 let anim = null;
 if (assets && assets.survivorRig && window.makeSurvivorAnimator) {
  // Skinned MakeHuman survivor (game_engine rig), bones driven by survivor.js. 1.8 m model -> game scale.
  const g = assets.survivorRig; g.scale.setScalar(.86); body.add(g);
  g.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; } });
  anim = window.makeSurvivorAnimator(T, g, {seed: .52, arms: .02});
  if (!anim) body.remove(g);
  if (window.PeopleLook) window.PeopleLook.dress(T, g, {}); // barvy, batoh, opasek a šátek jsou v modelu
 }
 if (anim) {} else if (assets && assets.survivor) {
  // MakeHuman (MPFB, CC0) survivor; limbs are nodes with shoulder/hip pivots. 1.8 m model -> game scale.
  const g = assets.survivor.clone(true); g.scale.setScalar(.86); body.add(g);
  g.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
  const node = n => g.getObjectByName(n);
  arms.push(node('armR'), node('armL')); legs.push(node('legR'), node('legL'));
 } else {
 // Hooded work jacket, beard, belt and cargo pockets like the concept survivor.
 part(body, sp, coat, 0, 1.0, 0, .24, .33, .155); part(body, cyl, coat, 0, .74, 0, .2, .1, .13);
 part(body, sp, skin, 0, 1.39, .026, .118, .15, .108); part(body, sp, hair, 0, 1.45, -.006, .125, .1, .118); part(body, sp, hair, 0, 1.32, .072, .095, .075, .07);
 part(body, sp, coat, 0, 1.25, -.085, .16, .1, .1); part(body, cyl, mat(0x2a241c), 0, .79, 0, .215, .035, .14);
 part(body, sp, pack, 0, 1.02, -.19, .19, .25, .1);
 for (const s of [-1, 1]) { const a = new T.Group(), l = new T.Group(); a.position.set(s * .21, 1.15, 0); l.position.set(s * .1, .76, 0); body.add(a, l); a.rotation.z = s * .17; arms.push(a); legs.push(l);
  part(a, sp, coat, 0, -.18, 0, .078, .2, .08); part(a, sp, skin, 0, -.36, .012, .05, .065, .05); part(l, sp, pants, 0, -.29, 0, .098, .31, .1); part(l, sp, pants, s * .06, -.27, .02, .04, .07, .07); part(l, cyl, boot, 0, -.6, .02, .085, .14, .09); part(l, sp, boot, 0, -.67, .05, .09, .07, .15); }
 }
 const hiddenMat = new T.MeshBasicMaterial({color: 0x93744e, depthFunc: T.GreaterDepth, depthWrite: false, toneMapped: false, fog: false}); hiddenMat.color.convertSRGBToLinear();
 { const pieces = []; player.traverse(m => { if (m.isMesh && m.visible && !m.userData.caster && !/shoes|eye|low-poly|tool/.test(m.name) && !/\.(brow|eye|shoe)\./.test(m.material.name)) pieces.push(m); }); /* boots touch planks/soil: no x-ray there */ for (const p of pieces) { let h;
  if (p.isSkinnedMesh) { const hm = hiddenMat.clone(); hm.skinning = true; h = new T.SkinnedMesh(p.geometry, hm); h.bind(p.skeleton, p.bindMatrix); h.frustumCulled = false; p.parent.add(h); h.position.copy(p.position); h.quaternion.copy(p.quaternion); h.scale.copy(p.scale); }
  else { h = new T.Mesh(p.geometry, hiddenMat); p.add(h); }
  h.renderOrder = 1; p.renderOrder = 2; } }
 // soft contact shadow (ambient occlusion) under the feet: grounds him even in the canopy shade
 const contact = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({map: shadeTex, transparent: true, opacity: .72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, fog: false}));
 contact.rotation.x = -Math.PI / 2; contact.scale.set(.95, .8, 1); contact.renderOrder = 4; scene.add(contact);
 let shownHeading = null, turnV = 0;
 // Žebřík, po kterém hráč právě leze: sklon, příčky a vzdálenost jeho roviny před postavou (pro IK v people-motion.js).
 // Hlavní žebřík má vlastní geometrii (platform.glb), ostatní vedou přesně po dráze pohybu.
 const mainLadder = (() => { const z0 = lz - .08, z1 = front + .06, h = y + .45; return {slope: (z0 - z1) / h, at: v => z0 + (z1 - z0) * v / h}; })();
 function playerLadder(s) {
  if (s.climbing) return {y: s.y, slope: mainLadder.slope, rung: (y + .45) / 12, base: (y + .45) / 12, ahead: s.z - mainLadder.at(s.y)};
  const c = s.upperClimb; if (s.ladderWalk) return {y: s.y, slope: .08, rung: .3, base: .15, ahead: .34}; if (!c) return null;
  const w = window.BaseLayout && window.BaseLayout.byLevel[c.wing] || (window.TreeDecks && window.TreeDecks.isLevel(c.wing) ? window.TreeDecks.byLevel(s, c.wing) : null); if (!w || !w.ladder || w.kind === 'bridge' || w.span) return null;
  const [a, b] = w.ladder, dh = b[1] - a[1]; if (Math.abs(dh) < .5) return null; const face = w.level === 2 ? -Math.PI / 2 : Math.atan2((b[0] - a[0]) * Math.sign(dh), (b[2] - a[2]) * Math.sign(dh)), run = ((b[0] - a[0]) * Math.sin(face) + (b[2] - a[2]) * Math.cos(face)) / dh; // čelem k žebříku i při sestupu
  return {y: s.y - a[1], face, slope: Math.max(0, Math.min(.8, run)), rung: .3, base: .15, ahead: .02};
 }
 const mark = new T.Mesh(new T.RingGeometry(.42, .46, 48), new T.MeshBasicMaterial({color: col(0xffd890), transparent: true, opacity: .85, depthWrite: false, fog: false})); mark.rotation.x = -Math.PI / 2; scene.add(mark);

 // ---------- camera ----------
 const elev = 33 * Math.PI / 180, dir = new T.Vector3(.618 * Math.cos(elev), Math.sin(elev), .786 * Math.cos(elev)), focus = new T.Vector3(-2, 1, 2), want = new T.Vector3(), tmp = new T.Vector3();
 let aspect = 1, dist = 14, first = true;
 const cameraTurn = window.CameraTurn.create();
 // designér plošiny: dDeck = vybraná plošina (nebo null), dK = míra přechodu 0..1
 const rf = new T.Vector3(), rdir = new T.Vector3(), dFocus = new T.Vector3(), dFocusT = new T.Vector3(), dSubj = new T.Vector3();
 let rd = 14, dDeck = null, dK = 0, dDist = 14, dDistT = 14, dElev = 1, dElevT = 1, dSeen = false, viewOff = false, dZoom = 1, dPan = null, bridgeCam = 0;
 const D_ELEV = 60 * Math.PI / 180;
 function resize() { const w = mount.clientWidth, h = mount.clientHeight; aspect = w / h; cam.aspect = aspect; cam.updateProjectionMatrix(); renderer.setSize(w, h, false); }
 resize(); addEventListener('resize', resize);
 const fit = (vert, horiz) => Math.max(vert / (2 * Math.tan(cam.fov * Math.PI / 360)), horiz / (2 * Math.tan(cam.fov * Math.PI / 360) * aspect));
 function dFit(deck) { const [l, bk, r, f] = deck.rect, w = r - l, d = f - bk;
  dFocusT.set((l + r) / 2, deck.y + .3, (bk + f) / 2); if (dPan && dZoom < 1) { const k = Math.min(.85, (1 - dZoom) * 1.2); dFocusT.x += (dPan[0] - dFocusT.x) * k; dFocusT.z += (dPan[1] - dFocusT.z) * k; } dSubj.set((l + r) / 2, deck.y + .9, (bk + f) / 2); dElevT = D_ELEV;
  dDistT = fit(((w * .618 + d * .786) * Math.sin(D_ELEV) + 1.3) / .72, (w * .786 + d * .618 + .9) * 1.04) * dZoom; }
 // mřížka plošiny (buňky Platforms.CELL) a zelený/červený náhled
 const grid = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({color: col(0xf3e2b4), transparent: true, opacity: .6, depthWrite: false, fog: false})); grid.visible = false; grid.renderOrder = 5; scene.add(grid);
 const preview = new T.Group(); preview.visible = false; scene.add(preview);
 const pvMat = {ok: new T.MeshBasicMaterial({color: col(0x58d05a), transparent: true, opacity: .5, depthWrite: false, fog: false, side: T.DoubleSide}), bad: new T.MeshBasicMaterial({color: col(0xe0463a), transparent: true, opacity: .52, depthWrite: false, fog: false, side: T.DoubleSide})};
 const pvGeo = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
 function buildGrid(deck) { const [l, bk, r, f] = deck.rect, c = (window.Platforms && Platforms.CELL) || .5, cols = Math.floor((r - l) / c), rows = Math.floor((f - bk) / c), y = deck.y + .018, v = [];
  for (let i = 0; i <= cols; i++) v.push(l + i * c, y, bk, l + i * c, y, bk + rows * c);
  for (let j = 0; j <= rows; j++) v.push(l, y, bk + j * c, l + cols * c, y, bk + j * c);
  grid.geometry.dispose(); grid.geometry = new T.BufferGeometry(); grid.geometry.setAttribute('position', new T.Float32BufferAttribute(v, 3)); }
 const ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0), vec = new T.Vector2(), hit = new T.Vector3(), project3 = new T.Vector3();
 let last = {};
 // Look of the game: variant A ('Zlatý podzim') pixel filter is the default; ?filtr=0 or the settings switch turns it off.
 const filtrParam = new URLSearchParams(location.search).get('filtr');
 const pixelFx = window.makePixelFilter ? window.makePixelFilter(T, renderer, /^[abc]$/.test(filtrParam || '') ? filtrParam : 'a') : null;
 let pixel = filtrParam === '0' ? null : pixelFx;
 // Stínění v koutech, záře a ladění v HDR (postfx.js); null = WebGL 1 nebo chybí plovoucí cíle, kreslí se po staru.
 const postFx = window.makePostFx ? window.makePostFx(T, renderer) : null; let post = null;
 function render(s, dt) {
  // The first night stays at late golden hour / dusk, so the scene never goes black.
  // Druhá noc je opravdu noc (zombie dole): strop tmy roste až k .92, oheň v koši pak svítí.
  last = s; const k = Math.min(1, s.dark / .88) * (s.day >= 2 ? .55 + .37 * Math.max(0, Math.min(1, (s.dark - .6) / .32)) : .55);
  const n = Math.max(0, Math.min(1, (s.dark - .6) / .28)), nn = n * n * (3 - 2 * n) * (s.day >= 2 ? 1 : .7); // první noc zůstane o něco světlejší (útěk a hledání úkrytu musí být čitelné) // hluboká noc 0…1 (první noc dark .88 = ~1, den ≤ .56 = 0)
  if (Math.abs(k - skyK) > .03 || Math.abs(nn - skyN) > .02) { skyK = k; skyN = nn; paintSky(k, nn); fogColor.setRGB((.27 - .08 * k) * (1 - .84 * nn), (.32 - .1 * k) * (1 - .8 * nn), (.3 - .08 * k) * (1 - .62 * nn)).convertSRGBToLinear(); }
  sun.intensity = (3.2 - 2 * k) * (1 - .9 * nn) + .16 * nn; sun.color.copy(col(0xffc48a)).lerp(col(0xff8a50), k).lerp(NIGHT.sun, nn);
  hemi.intensity = (1.55 - .6 * k) * (1 - .8 * nn) + .12 * nn; hemi.color.copy(col(0xb9b89a)).lerp(col(0x7d84a0), k).lerp(NIGHT.hemiSky, nn); hemi.groundColor.copy(DAYGROUND).lerp(NIGHT.hemiGround, nn);
  fill.intensity = (.75 - .3 * k) * (1 - .55 * nn); fill.color.copy(col(0xc9b08a)).lerp(NIGHT.fill, nn);
  renderer.toneMappingExposure = (1.05 - .1 * k) * (1 - .08 * nn);
  if (pixelFx && pixelFx.night) pixelFx.night(nn);
  // `stage` zůstává po první noci 'done'; od dne 2 rozhoduje skutečná poloha.
  const onDeck = s.level || s.climbing || s.upperClimb || (s.day === 1 && s.stage === 'done');
  deck.visible = s.built; pile.visible = s.cache; salvage.forEach((p, i) => { p.visible = i < plan.cost - s.wood; });
  if (runProps) runProps.visible = s.day === 1;
  let cameraDist;
  if(onDeck&&s.day>=2){
   // Na žebříku používáme skutečnou výšku místo patra před výstupem/sestupem.
   const upper=Math.max(0,Math.min(1,(s.y-plan.height)/(plan.day2.deck2.y-plan.height)));
   const height=Math.max(0,Math.min(1,s.y/plan.height));
   // nad Martinou plošinou (hráčova plošina y 6.35) se zaměřovač zvedá s hráčem a záběr se o něco zvětší
   const high=Math.max(0,Math.min(1,(s.y-plan.day2.deck2.y)/1.8));
   want.set(s.x+.28,s.y*(.82+.06*high)+.42,s.z+.3);
   cameraDist=fit(9.5-2.4*height-.4*upper-.6*high,8.5-2.4*height-1.1*upper-.4*high);
  }else if(onDeck){want.set(C[0]+.15,y*.55,C[1]+.35);cameraDist=fit(y+4.6,6.4);}
  else{const tg=s.target||[s.x,0,s.z],dx=tg[0]-s.x,dz=tg[2]-s.z,bias=Math.min(.35,1.1/(Math.hypot(dx,dz)||1));want.set(s.x+dx*bias,1.4,s.z+dz*bias);cameraDist=fit(9.5,8.5);}
  if(first){focus.copy(want);dist=cameraDist;first=false;}else{focus.lerp(want,Math.min(1,dt*3.2));dist+=(cameraDist-dist)*Math.min(1,dt*2.5);}
  // designér plošiny: plynulý přechod k pohledu shora na vybranou plošinu (dK 0 = sledování hráče, 1 = designér)
  if(dDeck)dFit(dDeck);
  dK+=((dDeck?1:0)-dK)*Math.min(1,dt*4); if(dK<.002&&!dDeck)dK=0; else if(dK>.998&&dDeck)dK=1;
  if(dDeck){dFocus.lerp(dFocusT,dSeen?Math.min(1,dt*5):1);dDist+=(dDistT-dDist)*(dSeen?Math.min(1,dt*5):1);dElev+=(dElevT-dElev)*(dSeen?Math.min(1,dt*5):1);dSeen=true;}
  rf.copy(focus).lerp(dFocus,dK); rd=dist+(dDist-dist)*dK; const re=elev+(dElev-elev)*dK;
  cameraTurn.update(dt);
  const ca=cameraTurn.angle()*(1-dK),cs=Math.cos(ca),sn=Math.sin(ca);fadeU.uTurn.value=Math.min(1,Math.abs(ca)/(Math.PI/2));
  rdir.set((.618*cs-.786*sn)*Math.cos(re),Math.sin(re),(.618*sn+.786*cs)*Math.cos(re));
  // U nového přechodu kamera plynule obchází hlavní kmen, který jinak zakrývá celý vstup.
  const nearLong=false;

  // Původní bezpečný náhled lávky platí jen pro výchozí pohled; u otočené kamery
  // by míchání protilehlých směrů mohlo kameru překlopit přes svislici.
  bridgeCam+=((nearLong&&!dDeck&&cameraTurn.step()===0?1:0)-bridgeCam)*Math.min(1,dt*3);
  const alt=new T.Vector3(-.786*Math.cos(re),Math.sin(re),.618*Math.cos(re));rdir.lerp(alt,bridgeCam).normalize();
  if (window.__survivorDebug && window.__survivorDebug.zoom) { rf.set(s.x, s.y + .85, s.z); cam.position.copy(rf).addScaledVector(dir, window.__survivorDebug.zoom); }
  else cam.position.copy(rf).addScaledVector(rdir, rd); cam.lookAt(rf);
  // Neschovávej celé skupiny stromů; průhled pro hráče nadále řeší lokální nearFade shader.
  // posun obrazu nahoru, aby plošina ležela ve volné ploše nad spodním panelem (~40 % výšky)
  { const vo=.2*dK; if(vo>.0005){cam.setViewOffset(mount.clientWidth,mount.clientHeight,0,Math.round(vo*mount.clientHeight),mount.clientWidth,mount.clientHeight);viewOff=true;}else if(viewOff){cam.clearViewOffset();viewOff=false;} }
  cam.updateMatrixWorld(); { const sy=s.y+.9, sub=dDeck||dK>0?tmp.set(s.x,sy,s.z).lerp(dSubj,dK):tmp.set(s.x,sy,s.z); fadeU.uPV.value.copy(sub).applyMatrix4(cam.matrixWorldInverse); }
  if (les) les.update(cam, rf);
  clipPlane.constant=dDeck&&!dDeck.noClip?dDeck.y+2.4:1e4;
  grid.visible=!!dDeck&&!dDeck.noGrid&&dK>.5; if(!dDeck)preview.visible=false;
  scene.fog.near = rd + 3; scene.fog.far = rd + 42;
  fill.target.position.copy(rf); fill.position.copy(rf).addScaledVector(rdir, 30).add(new T.Vector3(-6, 4, 0));
  dust.rotation.y = Math.sin(s.time * .05) * .02; dust.position.y = Math.sin(s.time * .3) * .05;
  player.position.set(s.x, s.y, s.z); selfLight.position.set(s.x + .55, s.y + 1.5, s.z + .7); selfLight.intensity = 2.2 * nn;
  const up = anim ? playerLadder(s) : null;
  if (up && up.face != null) shownHeading = up.face;
  else if (shownHeading === null || Math.abs(s.heading - shownHeading) > 6.3 || s.climbing) shownHeading = s.heading;
  else { let dh = s.heading - shownHeading; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); const h = Math.min(dt, .05); turnV += (dh * 170 - turnV * 24) * h; shownHeading += turnV * h; } // otočení se rozjede a dozní, neskočí
  player.rotation.y = shownHeading;
  contact.position.set(s.x, s.y + (s.level ? .01 : .004), s.z); contact.visible = !s.climbing || s.y < .3;
  if (grass) { const A = scene.userData.atmosphere, sm = T.MathUtils.smoothstep; grass.update(s.time, player.position, A && !A.moonlit && A.part !== undefined ? sm(A.part, .12, .36) * (1 - sm(A.part, .62, .86)) * A.light * (1 - .5 * A.clouds) : 0); } if (day2) day2.update(s, dt, cam.position); if (scene.userData.atmosphere) sunRig.place(scene.userData.atmosphere, dt, s.time, rf, rdir, rd, cam); surf.update(s.d2 ? s.d2.rain : 0, dt, hemi); 
  if (world) { world.update(s, dt); deck.visible = !s.world; }
  lastS = s; if (s.world && window.Platforms) { const built = Platforms.all(s).filter(v => v.state === 'built'), sig = built.map(v => v.id + ':' + v.rect.join(',') + ':' + v.y).join('|'); if (sig !== pruneSig) { pruneSig = sig; pruneStats = prunePlatforms(built.map(v => ({rect: v.rect, y: v.y}))); } } const stride = s.moving ? Math.sin(s.time * 14) : 0;
  const dbg = window.__survivorDebug || null; // QA only: {zoom, pose: 'run'|'pick'|'work'|'climb'}
  // Nejdřív se posadí s pokrčenými koleny, potom se opře a položí.
  const sit = T.MathUtils.smoothstep(s.sleepTime || 0, 0, .75);
  const lie = T.MathUtils.smoothstep(s.sleepTime || 0, .75, 1.9);
  const bend = sit * (1 - lie);
  const sleepPose = sit ? a => {
   for (const side of ['l', 'r']) {
    a['thigh_' + side][0] = -.12 * sit - 1.15 * bend;
    a['calf_' + side][0] = .24 * sit + 1.04 * bend;
    a['foot_' + side][0] = -.3 * bend;
    a['upperarm_' + side][0] = -.65 * bend;
    a['lowerarm_' + side][0] = -.55 * sit;
   }
   a.spine_01[0] = .28 * bend; a.head[0] = .15 * sit;
  } : null;
  if (anim) { const f = dbg && dbg.pose;
   const day1 = s.day === 1 && window.EscapeRun, logs = s.day >= 2 && s.harvesting && !s.level;
   if (window.PeopleLook) window.PeopleLook.detail(cam);
   body.position.y = anim.update({x: s.x + (f === 'run' ? s.time * 3.2 : 0), y: up ? up.y : s.y, z: s.z, dt, heading: shownHeading, moving: s.moving || f === 'run', climbing: up || f === 'climb' ? .5 : 0, ladder: up, climbPhase: f === 'climb' ? s.time * 4.2 : (s.climbing || 0) * 1.94 * 2 * Math.PI * 1.6,
    harvesting: s.harvesting || f === 'pick', act: logs ? 'chop' : null, working: s.working || f === 'work', swing: s.day >= 2 && s.working === s.swing ? s.swing : 0, asleep: lie > .02, floorSit: s.floorSit, nopack: sit > 0, armed: !!day1 && s.stage === 'escape' ? false : undefined, pose: sleepPose || (day1 ? window.EscapeRun.pose(s.intro) : null)}) * .86 + .016 - (day1 ? window.EscapeRun.drop(s.intro) : 0); } // soles sit 1.5 cm under the model origin
  else { body.position.y = Math.abs(stride) * .045; } if (!anim) legs.forEach((l, i) => l.rotation.x = (i ? 1 : -1) * stride * .54); arms.forEach((a, i) => a.rotation.x = (i ? -1 : 1) * stride * .45 - (s.climbing ? 1.06 : 0));
  body.rotation.x = -Math.PI / 2 * lie;
  if (sit) { body.position.y += -.5 * bend + (s.day>=2&&s.d2.beds?.37:.145) * lie; body.position.z = .68 * lie; }
  else body.position.z = anim ? anim.offset || 0 : 0;
  mark.visible = !!s.target && !s.busy; if (s.target) mark.position.set(s.target[0], s.target[1] + .03, s.target[2]);
  const po = {msaa: quality.lod >= 3 ? 4 : 1, quality: quality.lod >= 3 ? 2 : 1};
  if (boxes) boxes.begin(cam);
  try { if (pixel) pixel.render(scene, cam, post, po); else if (post) post.render(scene, cam, po); else renderer.render(scene, cam); }
  finally { if (boxes) boxes.end(); }
 }
 function project(p) { project3.set(...p).project(cam); return [(project3.x * .5 + .5) * mount.clientWidth, (-project3.y * .5 + .5) * mount.clientHeight]; }
 function projectDialogue(p) { project3.set(...p).project(cam); return {x:(project3.x*.5+.5)*mount.clientWidth,y:(-project3.y*.5+.5)*mount.clientHeight,depth:project3.z}; }
 function ground(x, yy, level) { vec.set(x / mount.clientWidth * 2 - 1, -yy / mount.clientHeight * 2 + 1); ray.setFromCamera(vec, cam); plane.constant = -level; return ray.ray.intersectPlane(plane, hit) ? [hit.x, hit.z] : null; }
 // True when solid scenery sits between the camera and the survivor's chest.
 // ?kvadry=0 vypne skupinové kreslení prken a trámů (srovnání obrazu)
 const boxes = window.makeBoxBatch && new URLSearchParams(location.search).get('kvadry') !== '0' ? window.makeBoxBatch({T, scene, isBox: surf.isCube}) : null;
 function occluded() { tmp.set(last.x, (last.y || 0) + 1, last.z); const d = tmp.distanceTo(cam.position); ray.set(cam.position, tmp.clone().sub(cam.position).normalize()); ray.far = d - .35; const r = ray.intersectObjects(occluders, false).length > 0; ray.far = Infinity; return r; }
 // ---------- quality: LOD (grass, undergrowth, pixel ratio) and shadow levels ----------
 let quality = {lod: 3, shadows: 2, filtr: 1, efekty: 1};
 function setQuality(q) {
  const prev = quality, init = !!q.__init; quality = {lod: q.lod ?? quality.lod, shadows: q.shadows ?? quality.shadows, filtr: q.filtr ?? quality.filtr, efekty: q.efekty ?? quality.efekty};
  pixel = quality.filtr ? pixelFx : null; // ?filtr= z adresy řeší platform.js jako výchozí hodnotu přepínače
  post = quality.efekty && quality.lod > 1 ? postFx : null; // na nejnižším detailu vždy vypnuto
  const lk = [0, .3, .6, .85, 1][quality.lod];
  if (grass) grass.setLod(quality.lod); if (les) les.setLod(quality.lod);
  for (const m of lodProps) m.count = Math.max(0, Math.round(m.userData.full * lk));
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, [0, 1, mobile ? 1.25 : 1.35, mobile ? 1.5 : 1.75, 2][quality.lod])); resize();
  if (init || prev.shadows !== quality.shadows) {
   const lvl = quality.shadows;
   renderer.shadowMap.enabled = lvl > 0; sunRig.quality(lvl);
   renderer.shadowMap.type = lvl >= 2 ? T.PCFSoftShadowMap : T.PCFShadowMap;
   scene.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.needsUpdate = true); });
   contact.visible = true;
  }
 }
 // ---------- designér plošiny (smlouva v DESIGNER.md) ----------
 // setDesignerView({deck}|null): deck = plošina s rect a y (WorldGame.deck); null = zpět ke sledování hráče.
 function setDesignerView(o) { const d = o && o.deck ? (typeof o.deck === 'string' ? null : o.deck) : null;
  if (d && !d.rect) return; preview.visible = false;
  if (d) { if (dDeck !== d) { dZoom = 1; dPan = null; } if (!dDeck && dK === 0) { dSeen = false; dFocus.copy(focus); dDist = dist; dElev = elev; } else if (dDeck !== d) dSeen = true; if (!d.noGrid) buildGrid(d); dFit(d); }
  if (!d) { dZoom = 1; dPan = null; }
  dDeck = d || null; if (day2 && day2.setDesigner) day2.setDesigner(dDeck); if (world) world.setFocus(dDeck); }
 // setDesignerPreview({cells:[[l,b,r,f]…],ok}|null): zelené (ok) / červené buňky nad plošinou; null = bez náhledu (mřížka zůstává).
 function setDesignerPreview(o) { preview.visible = false; if (!o || !dDeck || !o.cells || !o.cells.length) return;
  { const q = o.center || o.cells[0]; dPan = [(q[0] + q[2]) / 2, (q[1] + q[3]) / 2]; }
  while (preview.children.length > o.cells.length) preview.remove(preview.children[preview.children.length - 1]);
  o.cells.forEach((q, i) => { let m = preview.children[i]; if (!m) { m = new T.Mesh(pvGeo, pvMat.ok); m.renderOrder = 6; preview.add(m); }
   m.material = o.ok ? pvMat.ok : pvMat.bad; m.position.set((q[0] + q[2]) / 2, dDeck.y + .03, (q[1] + q[3]) / 2); m.scale.set(q[2] - q[0] - .03, 1, q[3] - q[1] - .03); });
  preview.visible = true; }
 // setDesignerZones({blocked,busy,free}|null): jemné barevné plošky na plošině – červená pevné/kmen/průchod, žlutá nábytek, zelená místa, kam vybraný kus jde.
 const dZones = new T.Group(); dZones.visible = false; scene.add(dZones);
 const zMat = {blocked: new T.MeshBasicMaterial({color: col(0xe0463a), transparent: true, opacity: .3, depthWrite: false, fog: false, side: T.DoubleSide}), busy: new T.MeshBasicMaterial({color: col(0xe0b03a), transparent: true, opacity: .3, depthWrite: false, fog: false, side: T.DoubleSide}), free: new T.MeshBasicMaterial({color: col(0x58d05a), transparent: true, opacity: .34, depthWrite: false, fog: false, side: T.DoubleSide})};
 function setDesignerZones(o) { while (dZones.children.length) dZones.remove(dZones.children[0]); dZones.visible = false; if (!o || !dDeck) return;
  for (const k of ['free', 'busy', 'blocked']) for (const q of o[k] || []) { const m = new T.Mesh(pvGeo, zMat[k]); m.renderOrder = 4 + (k === 'blocked' ? .2 : k === 'busy' ? .1 : 0); m.position.set((q[0] + q[2]) / 2, dDeck.y + .022, (q[1] + q[3]) / 2); m.scale.set(q[2] - q[0] - .02, 1, q[3] - q[1] - .02); dZones.add(m); }
  dZones.visible = dZones.children.length > 0; }
 // designerZoom('in'|'out'|'reset') → úroveň přiblížení (1 = celá plošina; menší = blíž). Posouvá i focus k náhledu, ať jde dosáhnout na okraje.
 function designerZoom(dir) { if (dir === 'reset') { dZoom = 1; dPan = null; } else dZoom = Math.min(1.25, Math.max(.3, dZoom * (dir === 'in' ? .78 : 1.28))); if (Math.abs(dZoom - 1) < .02) dZoom = 1; if (dDeck) dFit(dDeck); return dZoom; }
 addEventListener('korunari-designer-zoom', e => { if (dDeck && e.detail) designerZoom(e.detail.dir); });
 // designerPick(clientX, clientY) → [x, z] průsečík paprsku s rovinou plošiny, nebo null (mimo plátno / paprsek míjí).
 function designerPick(cx, cy) { if (!dDeck) return null; const r = renderer.domElement.getBoundingClientRect(); if (!r.width || !r.height) return null;
  vec.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); cam.updateMatrixWorld(); ray.setFromCamera(vec, cam); const pl = new T.Plane(new T.Vector3(0, 1, 0), -dDeck.y), h = new T.Vector3();
  return ray.ray.intersectPlane(pl, h) ? [h.x, h.z] : null; }
 return {projectDialogue, lesStats: () => les ? les.stats() : null, pruneLeft: id => { const v = window.Platforms && Platforms.get(s0(), id); if (!v) return null; const [l, b, r, f] = v.rect, q = new T.Vector3(); let n = 0;
   for (const e of prunable) { const g = e.mesh.geometry, p = g.attributes.position, ind = g.index, cnt = ind ? ind.count : p.count;
    for (let i = 0; i < cnt; i++) { q.fromBufferAttribute(p, ind ? ind.getX(i) : i).applyMatrix4(e.mesh.matrixWorld); if (q.x > l + .05 && q.x < r - .05 && q.z > b + .05 && q.z < f - .05 && q.y > v.y + .1 && q.y < v.y + 2.4) n++; } } return n; },
  pruneDebug: () => ({sig: pruneSig, ...(pruneStats || {}), prunable: prunable.length}), worldDebug: () => world ? {parts: world.debug(), faded: world.fadedDebug()} : null, setDesignerZones, designerZones: () => dZones.children.length, sceneStats: () => { const f = focus, st = {meshes: 0, instanced: 0, shadowCasters: 0, skinned: 0, lights: 0, near25: 0, far25: 0, far50: 0, byKind: {}}, v = new T.Vector3();
  scene.traverse(o => { if (o.isLight) st.lights++; if (!o.isMesh || !o.visible) return; let up = o.parent, vis = true; while (up) { if (!up.visible) { vis = false; break; } up = up.parent; } if (!vis) return;
   st.meshes++; if (o.isInstancedMesh) st.instanced++; if (o.castShadow) st.shadowCasters++; if (o.isSkinnedMesh) st.skinned++;
   o.getWorldPosition(v); const d = Math.hypot(v.x - f.x, v.z - f.z); if (d < 25) st.near25++; else st.far25++; if (d > 50) st.far50++;
   const k = (o.isInstancedMesh ? 'inst:' : '') + (o.geometry && o.geometry.type) + ':' + (o.material && o.material.name || ''); st.byKind[k] = (st.byKind[k] || 0) + 1; });
  st.byKind = Object.fromEntries(Object.entries(st.byKind).sort((a, b) => b[1] - a[1]).slice(0, 12)); return st; }, perfCollect: on => { renderer.info.autoReset = !on; renderer.info.reset(); }, perfInfo: () => ({calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures}), shelfDebug: () => day2 && day2.shelfDebug ? day2.shelfDebug() : null, setPeople: l => { if (day2 && day2.setPeople) day2.setPeople(l); }, animDebug: () => day2 && day2.animDebug ? day2.animDebug() : null, setWires: e => { if (day2 && day2.setWires) day2.setWires(e); }, setEditorClip: y => { renderer.clippingPlanes = Number.isFinite(y) ? [new T.Plane(new T.Vector3(0, -1, 0), y)] : []; editorClipY = Number.isFinite(y) ? y : null; }, editorClip: () => editorClipY, setFloorPreview: p => { if (day2 && day2.setFloorPreview) day2.setFloorPreview(p); }, setTreeDeckPreview: p => { if (day2 && day2.setTreeDeckPreview) day2.setTreeDeckPreview(p); }, treeDeckDebug: () => day2 && day2.treeDeckDebug ? day2.treeDeckDebug() : null, setFloorRoofPreview: on => { if (day2 && day2.setFloorRoofPreview) day2.setFloorRoofPreview(on); }, wiresDebug: () => day2 && day2.wiresDebug ? day2.wiresDebug() : null, peopleDebug: () => day2 && day2.peopleDebug ? day2.peopleDebug() : [], canvas: renderer.domElement, effects: () => ({dostupne: !!postFx, zapnute: !!post, filtr: !!pixel, ...(postFx ? postFx.info() : {})}), trees: () => trunks.map(t => ({...t})), render, project, ground, occluded, obstacles, setQuality, setDesignerView, setDesignerPreview, designerPick, designerZoom, designerCamera:()=>({zoom:dZoom,dist:dDist,distT:dDistT,deck:dDeck?dDeck.id:null}), turnCamera:dir=>cameraTurn.turn(dir), cameraMovement:(dx,dz)=>window.CameraTurn.movement(dx,dz,cameraTurn.angle()), resetCamera:()=>{first=true;}, occlusionProbe:()=>{tmp.set(last.x,(last.y||0)+1,last.z);const d=tmp.distanceTo(cam.position);ray.set(cam.position,tmp.clone().sub(cam.position).normalize());ray.far=d-.35;ray.camera=cam;const hits=ray.intersectObjects(scene.children,true).filter(h=>h.object.isMesh&&h.object.visible).map(h=>({name:h.object.name||h.object.parent?.name||'',mat:h.object.material&&(h.object.material.name||h.object.material.type),inst:!!h.object.isInstancedMesh,which:h.object.material===barkMat?'barkMat':h.object.material===barkGlb?'barkGlb':h.object.material===barkPlain?'barkPlain':h.object.material===twigMat?'twigMat':h.object.material===glbNeedles?'glbNeedles':'other',pos:h.object.getWorldPosition(new T.Vector3()).toArray().map(v=>+v.toFixed(1)),fade:!!(h.object.material&&h.object.material.userData&&h.object.material.userData.nearFade),dist:+h.distance.toFixed(2),occ:occluders.includes(h.object)}));ray.far=Infinity;return {total:d,hits};},fadeAudit:()=>({hiddenTrees:bridgeSightTrees.filter(x=>!x.object.visible).length,trees:bridgeSightTrees.length,mats:Object.fromEntries([['barkMat',barkMat],['barkGlb',barkGlb],['barkPlain',barkPlain],['glbNeedles',glbNeedles],['twigMat',twigMat]].map(([n,m])=>[n,{transparent:m.transparent,opacity:m.opacity,visible:m.visible,fade:!!m.userData.nearFade}])),uPV:fadeU.uPV.value.toArray(),uTurn:fadeU.uTurn.value}),cameraState:()=>({focus:focus.toArray(),distance:dist,angle:cameraTurn.angle(),step:cameraTurn.step()}), get quality() { return {...quality}; }};
};
