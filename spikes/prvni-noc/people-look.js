'use strict';
// Vzhled postav: kdo má jaký model (art/people/*.glb, skript art/mpfb_people.py), barvy, doplňky a materiál.
// Materiál: normálová mapa a vypečené spáry jsou v modelu, tady přibývá jemné obrysové světlo z oblohy a teplé prosvítání kůže.
window.PeopleLook = (() => {
 // head = výška hlavové kosti před look.scale (m), tint násobí barvu oblečení, hair barvu vlasů; hide = doplňky, které tenhle člověk nenosí; trait = držení těla pro people-motion.js
 const WHO = {
  jirka: {head: 1.6, model: 'drevorubec', tint: [.86, .92, .8], trait: {seed: .13, slouch: .02, arms: .05}},
  bohous: {head: 1.6, model: 'drevorubec', tint: [1.18, .98, .72], hair: [1.5, 1.35, 1.2], hide: ['beanie'], trait: {seed: .42, slouch: .07, arms: .06}},
  hruby: {head: 1.55, model: 'starsi', tint: [1.35, 1.36, 1.36], hide: ['scarf'], trait: {seed: .58, slouch: .03, arms: -.01}},
  obchodnik: {head: 1.55, model: 'starsi', tint: [1.05, .72, .52], trait: {seed: .77, slouch: .06, arms: .02}},
  ota: {head: 1.6, model: 'hrdina', tint: [.72, .84, 1.05], hair: [.5, .5, .55], hide: ['scarf'], trait: {seed: .91, slouch: .05, arms: .03}},
  tomas: {head: 1.55, model: 'mladik', trait: {seed: .29, slouch: .08, arms: -.02}},
  vera: {model: 'babicka', tint: [1.02, .86, .8], trait: {seed: .36, slouch: .15, arms: .02}},
  ruzena: {model: 'babicka', tint: [.75, 1.0, .7], hair: [.8, .72, .62], hide: ['scarf'], trait: {seed: .64, slouch: .09, arms: .03}},
  lenka: {head: 1.5, model: 'stoparka', trait: {seed: .83, slouch: -.01, arms: -.01}},
  kaja: {model: 'dite', trait: {seed: .05, slouch: -.02, arms: .0}},
 };
 const VER = 1, cache = new Map();
 // jeden přidaný úsek shaderu pro všechny postavy: obrys proti obloze roste s okolním světlem, v noci tedy nesvítí
 const patch = (skin, k) => s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
   { float nv = saturate(dot(normal, normalize(vViewPosition))), up = .55 + .45 * normal.y, rim = pow(1. - nv, 3.2) * up;
     reflectedLight.indirectDiffuse += irradiance * rim * ${k.toFixed(2)} * (diffuseColor.rgb * .8 + .07);
     ${skin ? 'reflectedLight.indirectDiffuse += irradiance * diffuseColor.rgb * vec3(.10, .035, .02) * (1. - nv * .5);' : ''} }`); };
 const patches = {skin: patch(true, .75), cloth: patch(false, 1.05), hair: patch(false, .9)};
 function kindOf(m) { const n = m.name || ''; return /\.(skin|cloth|hair|shoe|extra|brow|lash|eye)\./.test(n) ? RegExp.$1 : /body/i.test(n) ? 'skin' : /suit/i.test(n) ? 'cloth' : /shoe/i.test(n) ? 'shoe' : /hair|short0|ponytail/i.test(n) ? 'hair' : 'other'; }
 function dress(T, root, look = {}) {
  const w = look.who ? WHO[look.who] || {} : look, done = new Map();
  root.traverse(o => { if (!o.isMesh || !o.material) return; const src = o.material, kind = kindOf(src);
   if (w.hide && w.hide.some(h => src.name.includes('.' + h) || (h === 'scarf' && /scarf/.test(src.name)))) { o.visible = false; o.userData.hidden = true; return; }
   if (/\.extra\.pack/.test(src.name)) root.userData.pack = o;
   if (kind === 'other') return; if (!done.has(src)) { const m = src.clone(), p = kind === 'skin' ? 'skin' : kind === 'hair' || kind === 'brow' ? 'hair' : 'cloth'; done.set(src, m);
    if (kind === 'cloth' && w.tint) m.color.setRGB(...w.tint); if ((kind === 'hair' || kind === 'brow') && w.hair) m.color.setRGB(...w.hair); if (w.zombie) zombify(m, kind, w.zombie);
    if (m.normalScale && m.normalMap) m.normalScale.setScalar(kind === 'cloth' ? 1.25 : 1); if (m.map) m.map.anisotropy = 4;
    m.onBeforeCompile = patches[p]; m.customProgramCacheKey = () => 'lide-' + p; }
   o.material = done.get(src); o.castShadow = !/\.(brow|lash|eye)\./.test(src.name);
   if (src.alphaTest && src.map && o.castShadow) { const d = new T.MeshDepthMaterial({depthPacking: T.RGBADepthPacking, map: src.map, alphaTest: src.alphaTest}); d.skinning = !!o.isSkinnedMesh; d.side = T.DoubleSide; o.customDepthMaterial = d; } }); // stín pramenů, ne celých karet
  return root; }
 function zombify(m, kind, c) { if (kind === 'skin') m.color.setRGB(.5 * c[0], .58 * c[1], .44 * c[2]); else if (kind === 'cloth') m.color.setRGB(.62 * c[0], .6 * c[1], .52 * c[2]); m.roughness = Math.min(1, m.roughness + .1); }
 const load = (T, model) => { if (!cache.has(model)) cache.set(model, new Promise((ok, no) => new T.GLTFLoader().load(`art/people/${model}.glb?v=${VER}`, g => { const s = g.scene; s.updateMatrixWorld(true); s.traverse(o => { if (o.isBone && o.name === 'head') s.userData.headY = new T.Vector3().setFromMatrixPosition(o.matrixWorld).y; }); ok(s); }, undefined, no))); return cache.get(model); };
 function cloneSkinned(T, src) { const dst = src.clone(true), sb = {}, db = {}, sm = [], dm = [];
  src.traverse(o => { if (o.isBone) sb[o.name] = o; if (o.isSkinnedMesh) sm.push(o); }); dst.traverse(o => { if (o.isBone) db[o.name] = o; if (o.isSkinnedMesh) dm.push(o); });
  const map = new Map(); dm.forEach((m, i) => { const sk = sm[i].skeleton; let ns = map.get(sk); if (!ns) { ns = new T.Skeleton(sk.bones.map(b => db[b.name] || b), sk.boneInverses); map.set(sk, ns); } m.skeleton = ns; m.bind(ns, sm[i].bindMatrix); }); return dst; }
 const rim = m => { m.onBeforeCompile = patches.cloth; m.customProgramCacheKey = () => 'lide-cloth'; return m; };
 return {WHO, rim, dress, load, cloneSkinned, kindOf};
})();
