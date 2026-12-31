'use strict';
// Vzhled postav: kdo má jaký model (art/people/*.glb, skript art/mpfb_people.py), barvy, doplňky a materiál.
// Materiál: normálová mapa a vypečené spáry jsou v modelu, tady přibývá jemné obrysové světlo z oblohy a teplé prosvítání kůže.
window.PeopleLook = (() => {
 // head = výška hlavové kosti před look.scale (m), tint násobí barvu oblečení, hair barvu vlasů; hide = doplňky, které tenhle člověk nenosí; trait = držení těla pro people-motion.js
 const WHO = {
  jirka: {head: 1.6, model: 'drevorubec', tint: [.86, .92, .8], trait: {seed: .13, slouch: .02, arms: .05}},
  bohous: {head: 1.6, model: 'drevorubec', tint: [1.18, .98, .72], hair: [.62, .5, .42], hide: ['beanie'], trait: {seed: .42, slouch: .07, arms: .06}},
  hruby: {head: 1.55, model: 'starsi', tint: [1.12, 1.05, .92], hide: ['scarf'], trait: {seed: .58, slouch: .03, arms: -.01}},
  obchodnik: {head: 1.55, model: 'starsi', tint: [1.05, .72, .52], trait: {seed: .77, slouch: .06, arms: .02}},
  ota: {head: 1.6, model: 'hrdina', tint: [.72, .84, 1.05], hair: [.5, .5, .55], hide: ['scarf'], trait: {seed: .91, slouch: .05, arms: .03}},
  tomas: {head: 1.55, model: 'mladik', trait: {seed: .29, slouch: .08, arms: -.02}},
  vera: {model: 'babicka', tint: [1.02, .86, .8], trait: {seed: .36, slouch: .15, arms: .02}},
  ruzena: {model: 'babicka', tint: [.86, .92, .74], hair: [.8, .72, .62], hide: ['scarf'], trait: {seed: .64, slouch: .09, arms: .03}},
  lenka: {head: 1.5, model: 'stoparka', trait: {seed: .83, slouch: -.01, arms: -.01}},
  kaja: {model: 'dite', trait: {seed: .05, slouch: -.02, arms: .0}},
 };
 const VER = 1, cache = new Map();
 // jeden přidaný úsek shaderu pro všechny postavy: obrys proti obloze roste s okolním světlem, v noci tedy nesvítí
 // nulová normála na zavřeném konci sítě by dala NaN a záře z postprocessu by z něj udělala skvrnu; tam se použije směr ke kameře
 const SAFE = n => `if (!(dot(${n}, ${n}) > .25 && dot(${n}, ${n}) < 4.)) ${n} = normalize(vViewPosition);`;
 const patch = (skin, k) => s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>\n ${SAFE('normal')} ${SAFE('geometryNormal')}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n ${SAFE('normal')}`).replace('#include <tonemapping_fragment>', `if (!(dot(gl_FragColor.rgb, vec3(1.)) >= 0. && dot(gl_FragColor.rgb, vec3(1.)) < 1e4)) gl_FragColor.rgb = diffuseColor.rgb * .2;\n #include <tonemapping_fragment>`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
   { float nv = saturate(dot(normal, normalize(vViewPosition))), up = .55 + .45 * normal.y, rim = pow(1. - nv, 3.2) * up;
     reflectedLight.indirectDiffuse += irradiance * rim * ${k.toFixed(2)} * (diffuseColor.rgb * .8 + .07);
     ${skin ? 'reflectedLight.indirectDiffuse += irradiance * diffuseColor.rgb * vec3(.10, .035, .02) * (1. - nv * .5);' : ''} }`); };
 const patches = {skin: patch(true, .75), cloth: patch(false, 1.05), hair: patch(false, .9)};
 function kindOf(m) { const n = m.name || ''; return /\.(skin|cloth|hair|shoe|extra|brow|lash|eye)\./.test(n) ? RegExp.$1 : /body/i.test(n) ? 'skin' : /suit/i.test(n) ? 'cloth' : /shoe/i.test(n) ? 'shoe' : /hair|short0|ponytail/i.test(n) ? 'hair' : 'other'; }
 function dress(T, root, look = {}) {
  const w = look.who ? WHO[look.who] || {} : look, done = new Map(); shareSkeleton(root);
  root.traverse(o => { if (!o.isMesh || !o.material) return; const src = o.material, kind = kindOf(src);
   if (w.hide && w.hide.some(h => src.name.includes('.' + h) || (h === 'scarf' && /scarf/.test(src.name)))) { o.visible = false; o.userData.hidden = true; return; }
   if (/\.extra\.pack/.test(src.name)) root.userData.pack = o;
   if (kind === 'other') return; if (!done.has(src)) { const m = src.clone(), p = kind === 'skin' ? 'skin' : kind === 'hair' || kind === 'brow' ? 'hair' : 'cloth'; done.set(src, m);
    if (kind === 'cloth' && w.tint) m.color.setRGB(...w.tint); if ((kind === 'hair' || kind === 'brow') && w.hair) m.color.setRGB(...w.hair); if (w.zombie) zombify(m, kind, w.zombie);
    if (m.normalScale && m.normalMap) m.normalScale.setScalar(kind === 'cloth' ? 1.25 : 1); if (m.map) m.map.anisotropy = 4;
    m.onBeforeCompile = patches[p]; m.customProgramCacheKey = () => 'lide-' + p; }
   o.material = done.get(src); o.castShadow = !/\.(brow|lash|eye)\./.test(src.name);
   if (src.alphaTest && src.map && o.castShadow) { const d = new T.MeshDepthMaterial({depthPacking: T.RGBADepthPacking, map: src.map, alphaTest: src.alphaTest}); d.skinning = !!o.isSkinnedMesh; d.side = T.DoubleSide; o.customDepthMaterial = d; } }); // stín pramenů, ne celých karet
  if (api.shadowProxy) mergeCaster(T, root); root.traverse(o => { if (o.isMesh && !o.userData.hidden && /\.(brow|lash|eye)\./.test(o.material.name) && !fine.includes(o)) fine.push(o); });
  return root; }
 function zombify(m, kind, c) { if (kind === 'skin') m.color.setRGB(.5 * c[0], .58 * c[1], .44 * c[2]); else if (kind === 'cloth') m.color.setRGB(.62 * c[0], .6 * c[1], .52 * c[2]); m.roughness = Math.min(1, m.roughness + .1); }
 // GLTFLoader dá každé síti vlastní kostru; tady ji oblečení, vlasy i doplňky sdílejí, takže se kosti jednoho člověka počítají jen jednou
 // Jediná neviditelná síť na člověka pro stínové mapy (vrstva 0 vypnutá = v obraze se nekreslí, vrstvy 1 až 3 přidělí atmosphere.js).
 // Batoh se ve spánku sundává a vlasy mají stín podle průhlednosti, ty vrhají stín samy.
 const casters = new Map(), fine = [];
 function mergeCaster(T, root) { const list = []; root.traverse(o => { if (o.isSkinnedMesh && o.visible && o.castShadow && !o.customDepthMaterial && o !== root.userData.pack && !o.userData.caster) list.push(o); });
  const a = list[0], same = a ? list.filter(o => o.skeleton === a.skeleton && o.parent === a.parent && o.bindMatrix.equals(a.bindMatrix) && o.matrix.equals(a.matrix)) : []; if (same.length < 2) return;
  const key = same.map(o => o.geometry.uuid).join(); let g = casters.get(key);
  if (!g) { let n = 0, m = 0; for (const o of same) { n += o.geometry.attributes.position.count; m += o.geometry.index.count; } const P = new Float32Array(n * 3), I = new Uint16Array(n * 4), W = new Float32Array(n * 4), X = new Uint32Array(m); let v = 0, k = 0;
   for (const o of same) { const {position: p, skinIndex: i, skinWeight: w} = o.geometry.attributes, x = o.geometry.index, q = w.normalized ? 1 / (w.array instanceof Uint8Array ? 255 : 65535) : 1;
    for (let j = 0; j < p.count; j++) { P.set([p.getX(j), p.getY(j), p.getZ(j)], (v + j) * 3); I.set([i.getX(j), i.getY(j), i.getZ(j), i.getW(j)], (v + j) * 4); W.set([w.getX(j) * q, w.getY(j) * q, w.getZ(j) * q, w.getW(j) * q], (v + j) * 4); }
    for (let j = 0; j < x.count; j++) X[k++] = x.getX(j) + v; v += p.count; }
   g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('skinIndex', new T.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(W, 4)); g.setIndex(new T.BufferAttribute(X, 1)); casters.set(key, g); }
  const c = new T.SkinnedMesh(g, new T.MeshBasicMaterial({skinning: true})); c.name = c.material.name = 'stin-postavy'; c.userData.caster = true; c.position.copy(a.position); c.quaternion.copy(a.quaternion); c.scale.copy(a.scale); c.bind(a.skeleton, a.bindMatrix); c.castShadow = true; c.frustumCulled = false; c.layers.disable(0); a.parent.add(c); for (const o of same) o.castShadow = false; }
 // oči a obočí mají z herní kamery méně než bod: kreslí se jen zblízka
 let eyeAt = null; function detail(cam) { if (!eyeAt) eyeAt = cam.position.clone(); for (const o of fine) o.visible = eyeAt.setFromMatrixPosition(o.parent.matrixWorld).distanceTo(cam.position) * cam.fov < 420; }
 function shareSkeleton(root) { const seen = []; root.traverse(o => { if (!o.isSkinnedMesh) return; const k = o.skeleton, same = seen.find(x => x.bones.length === k.bones.length && x.bones.every((b, i) => b === k.bones[i] && x.boneInverses[i].elements.every((v, e) => Math.abs(v - k.boneInverses[i].elements[e]) < 1e-5))); if (same) o.bind(same, o.bindMatrix); else seen.push(k); }); return seen.length; }
 const load = (T, model) => { if (!cache.has(model)) cache.set(model, new Promise((ok, no) => new T.GLTFLoader().load(`art/people/${model}.glb?v=${VER}`, g => { const s = g.scene; s.updateMatrixWorld(true); shareSkeleton(s); s.traverse(o => { if (o.isBone && o.name === 'head') s.userData.headY = new T.Vector3().setFromMatrixPosition(o.matrixWorld).y; }); ok(s); }, undefined, no))); return cache.get(model); };
 function cloneSkinned(T, src) { const dst = src.clone(true), sb = {}, db = {}, sm = [], dm = [];
  src.traverse(o => { if (o.isBone) sb[o.name] = o; if (o.isSkinnedMesh) sm.push(o); }); dst.traverse(o => { if (o.isBone) db[o.name] = o; if (o.isSkinnedMesh) dm.push(o); });
  const map = new Map(); dm.forEach((m, i) => { const sk = sm[i].skeleton; let ns = map.get(sk); if (!ns) { ns = new T.Skeleton(sk.bones.map(b => db[b.name] || b), sk.boneInverses); map.set(sk, ns); } m.skeleton = ns; m.bind(ns, sm[i].bindMatrix); }); return dst; }
 const rim = m => { m.onBeforeCompile = patches.cloth; m.customProgramCacheKey = () => 'lide-cloth'; return m; };
 const api = {shadowProxy: true, detail, WHO, rim, shareSkeleton, dress, load, cloneSkinned, kindOf}; return api;
})();
