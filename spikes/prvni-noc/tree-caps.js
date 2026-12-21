'use strict';
// Uzavření otevřených konců kmenů a kořenů. Skutečné stromy ve hře jsou GLB (hero_trunk, b_trunk, *_roots) a jejich trubky mají
// otevřené prstence (kmen: y=-0,35 a y=26; kořeny: špičky). Víčko = vějíř trojúhelníků s vlastními vrcholy (správná normála, UV a barvy zkopírované z prstence).
(() => {
 // Hranové smyčky = hrany, které patří jen jednomu trojúhelníku (vrcholy sloučené podle polohy).
 function loops(g) {
  const pos = g.attributes.position, idx = g.index, n = idx ? idx.count : pos.count, canon = new Map(), rep = [];
  const id = i => { const k = Math.round(pos.getX(i) * 1000) + ',' + Math.round(pos.getY(i) * 1000) + ',' + Math.round(pos.getZ(i) * 1000); if (!canon.has(k)) { canon.set(k, rep.length); rep.push(i); } return canon.get(k); };
  const edges = new Map();
  for (let t = 0; t < n; t += 3) { const v = [0, 1, 2].map(k => id(idx ? idx.getX(t + k) : t + k)); for (let k = 0; k < 3; k++) { const a = v[k], b = v[(k + 1) % 3], key = a < b ? a + '_' + b : b + '_' + a, e = edges.get(key); if (e) e.c++; else edges.set(key, {a, b, c: 1}); } }
  const next = new Map(), adj = new Map();
  for (const e of edges.values()) if (e.c === 1) { (adj.get(e.a) || adj.set(e.a, []).get(e.a)).push(e.b); (adj.get(e.b) || adj.set(e.b, []).get(e.b)).push(e.a); }
  const seen = new Set(), out = [];
  for (const s of adj.keys()) { if (seen.has(s)) continue; const loop = [s]; seen.add(s); let cur = s, prev = -1;
   for (;;) { const nb = adj.get(cur).filter(x => x !== prev && !seen.has(x)); if (!nb.length) break; prev = cur; cur = nb[0]; seen.add(cur); loop.push(cur); }
   if (loop.length >= 3) out.push(loop.map(c => rep[c])); }
  return out;
 }
 // Přidá víčka; vrací počet uzavřených smyček. Idempotentní (userData.capped).
 function closeOpenEnds(T, g, maxLoop = 400) {
  if (g.userData.capped) return 0; g.userData.capped = true;
  const ls = loops(g).filter(l => l.length <= maxLoop); if (!ls.length) return 0;
  g.computeBoundingBox(); const mid = g.boundingBox.getCenter(new T.Vector3()), pos = g.attributes.position, names = Object.keys(g.attributes);
  const extra = {}; for (const k of names) extra[k] = []; const index = g.index ? Array.from(g.index.array) : Array.from({length: pos.count}, (_, i) => i);
  let base = pos.count; const P = i => new T.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i));
  for (const loop of ls) {
   const pts = loop.map(P), c = pts.reduce((a, p) => a.add(p), new T.Vector3()).multiplyScalar(1 / pts.length), nrm = new T.Vector3();
   for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; nrm.x += (a.y - b.y) * (a.z + b.z); nrm.y += (a.z - b.z) * (a.x + b.x); nrm.z += (a.x - b.x) * (a.y + b.y); }
   nrm.normalize(); const flip = nrm.dot(c.clone().sub(mid)) < 0; if (flip) nrm.negate(); // ven z tělesa
   const push = (src, p, normal) => { for (const k of names) { const at = g.attributes[k], s = at.itemSize;
     if (k === 'position') extra[k].push(p.x, p.y, p.z); else if (k === 'normal') extra[k].push(normal.x, normal.y, normal.z); else for (let j = 0; j < s; j++) extra[k].push(src >= 0 ? at.getComponent ? at.array[src * s + j] : 0 : 0); } };
   const cs = loop[0]; push(cs, c, nrm); const ci = base++; const ring = []; for (const v of loop) { push(v, P(v), nrm); ring.push(base++); }
   // orientace: plocha (c, r_i, r_i+1) musí mít normálu ve směru nrm; Newell orientace smyčky dává nrm před případným flipem
   for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; if (flip) index.push(ci, b, a); else index.push(ci, a, b); }
  }
  for (const k of names) { const at = g.attributes[k], Arr = at.array.constructor, arr = new Arr(at.array.length + extra[k].length); arr.set(at.array); arr.set(extra[k], at.array.length); g.setAttribute(k, new T.BufferAttribute(arr, at.itemSize, at.normalized)); }
  g.setIndex(index); return ls.length;
 }
 // Plášť naruby: GLB kmeny (hero_trunk, b_trunk) mají všechny trojúhelníky i normály otočené dovnitř. V původním materiálu
 // (doubleSided) to nebylo vidět; jednostranný barkGlb ale kreslí jen vnitřek zadní stěny → kmen vypadá dutě.
 // Osa = těžiště vrcholů v pásech výšky (kmen může být prohnutý). Když míří dovnitř aspoň `share` trojúhelníků, otočí se vinutí
 // i normály (poloha se nemění). Vrací true, když otočil. Idempotentní (userData.orientChecked); volat PŘED closeOpenEnds.
 function fixInverted(T, g, share = .9) {
  if (g.userData.orientChecked) return false; g.userData.orientChecked = true;
  const pos = g.attributes.position, idx = g.index, n = idx ? idx.count : pos.count; if (n < 3) return false;
  g.computeBoundingBox(); const y0 = g.boundingBox.min.y, y1 = g.boundingBox.max.y, B = 32, sx = new Float64Array(B), sz = new Float64Array(B), cnt = new Float64Array(B);
  const band = y => Math.min(B - 1, Math.max(0, Math.floor((y - y0) / ((y1 - y0) || 1) * B)));
  for (let i = 0; i < pos.count; i++) { const k = band(pos.getY(i)); sx[k] += pos.getX(i); sz[k] += pos.getZ(i); cnt[k]++; }
  const ax = k => { for (let d = 0; d < B; d++) for (const q of [k - d, k + d]) if (q >= 0 && q < B && cnt[q]) return [sx[q] / cnt[q], sz[q] / cnt[q]]; return [0, 0]; };
  const I = t => idx ? idx.getX(t) : t; let out = 0, inn = 0;
  for (let t = 0; t < n; t += 3) { const a = I(t), b = I(t + 1), c = I(t + 2);
   const ax0 = pos.getX(a), ay0 = pos.getY(a), az0 = pos.getZ(a), e1 = [pos.getX(b) - ax0, pos.getY(b) - ay0, pos.getZ(b) - az0], e2 = [pos.getX(c) - ax0, pos.getY(c) - ay0, pos.getZ(c) - az0];
   const fx = e1[1] * e2[2] - e1[2] * e2[1], fz = e1[0] * e2[1] - e1[1] * e2[0], my = (ay0 + pos.getY(b) + pos.getY(c)) / 3, [cx, cz] = ax(band(my));
   const rx = (ax0 + pos.getX(b) + pos.getX(c)) / 3 - cx, rz = (az0 + pos.getZ(b) + pos.getZ(c)) / 3 - cz, d = fx * rx + fz * rz;
   if (d > 1e-12) out++; else if (d < -1e-12) inn++; }
  if (!(inn >= share * (out + inn) && inn > 0)) return false;
  if (idx) { const arr = idx.array; for (let t = 0; t < arr.length; t += 3) { const v = arr[t + 1]; arr[t + 1] = arr[t + 2]; arr[t + 2] = v; } idx.needsUpdate = true; }
  else for (const k of Object.keys(g.attributes)) { const at = g.attributes[k], s = at.itemSize, a = at.array; for (let t = 0; t < at.count; t += 3) for (let j = 0; j < s; j++) { const i1 = (t + 1) * s + j, i2 = (t + 2) * s + j, v = a[i1]; a[i1] = a[i2]; a[i2] = v; } at.needsUpdate = true; }
  const nr = g.attributes.normal; if (nr) { for (let i = 0; i < nr.array.length; i++) nr.array[i] = -nr.array[i]; nr.needsUpdate = true; }
  return true;
 }
 const api = {loops, closeOpenEnds, fixInverted}; if (typeof module !== 'undefined') module.exports = api; else window.TreeCaps = api;
})();
