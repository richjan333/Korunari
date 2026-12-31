'use strict';
// Kvádry z box() (prkna, trámy, nábytek) se pro hlavní kameru kreslí po skupinách se stejným materiálem (InstancedMesh).
// Předměty ve scéně zůstávají samostatné: logika, zásahy paprskem i stíny s nimi pracují dál. Jen na dobu hlavního
// průchodu opustí vrstvu 0 a místo nich se nakreslí hromada, jejíž matice se skládají v každém snímku znovu.
window.makeBoxBatch = function ({T, scene, isBox, min = 3}) {
 const pools = new Map(), frustum = new T.Frustum(), pm = new T.Matrix4(), ball = new T.Sphere(), hidden = [], stats = {boxes: 0, pools: 0};
 let list = [], tick = 0; const root = new T.Group(); root.name = 'kvadry'; root.matrixAutoUpdate = false; scene.add(root);
 function pool(m) { let p = pools.get(m); if (p) return p; const g = new T.BoxGeometry(1, 1, 1); p = {g, im: null, cap: 0, n: 0, items: []}; pools.set(m, p); return p; }
 function grow(p, m, n) { if (p.cap >= n) return; if (p.im) { root.remove(p.im); p.im.dispose(); p.g.dispose(); p.g = new T.BoxGeometry(1, 1, 1); } p.cap = Math.ceil(n * 1.5) + 8;
  p.g.setAttribute('aBox', new T.InstancedBufferAttribute(new Float32Array(p.cap), 1).setUsage(T.DynamicDrawUsage)); p.im = new T.InstancedMesh(p.g, m, p.cap); p.im.instanceMatrix.setUsage(T.DynamicDrawUsage);
  p.im.name = 'kvadry'; p.im.frustumCulled = false; p.im.receiveShadow = true; p.im.castShadow = false; p.im.matrixAutoUpdate = false; p.im.raycast = () => {}; root.add(p.im); }
 const ok = o => { const m = o.material; return !Array.isArray(m) && !m.transparent && m.visible && o.receiveShadow && !o.renderOrder && o.layers.mask & 1; };
 function begin(cam) {
  if (tick++ % 20 === 0) { list = []; scene.traverse(o => { if (o.isMesh && isBox(o.geometry)) list.push(o); }); }
  scene.updateMatrixWorld(); cam.updateMatrixWorld(); frustum.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  for (const p of pools.values()) p.items.length = 0;
  for (const o of list) { if (!ok(o)) continue; let x = o, top = null; while (x && x.visible) { top = x; x = x.parent; } if (x || top !== scene) continue;
   const e = o.matrixWorld.elements; ball.center.set(e[12], e[13], e[14]); ball.radius = .5 * Math.hypot(e[0], e[1], e[2], e[4], e[5], e[6], e[8], e[9], e[10]) + .02; pool(o.material).items.push(o); o.userData.inView = frustum.intersectsSphere(ball); }
  stats.boxes = stats.pools = 0;
  for (const [m, p] of pools) { const n = p.items.length; if (n < min) { if (p.im) p.im.visible = false; continue; }
   grow(p, m, n); let k = 0; const a = p.im.instanceMatrix.array, b = p.g.attributes.aBox.array;
   for (const o of p.items) { o.layers.disable(0); hidden.push(o); if (!o.userData.inView) continue; a.set(o.matrixWorld.elements, k * 16); b[k++] = o.geometry.attributes.aBox.array[0]; }
   p.im.count = k; p.im.visible = k > 0; p.im.instanceMatrix.needsUpdate = p.g.attributes.aBox.needsUpdate = true; if (k) { stats.boxes += k; stats.pools++; } }
  scene.autoUpdate = false; // matice už jsou spočítané
 }
 function end() { for (const o of hidden) o.layers.enable(0); hidden.length = 0; scene.autoUpdate = true; for (const p of pools.values()) if (p.im) p.im.visible = false; }
 return {begin, end, stats};
};
