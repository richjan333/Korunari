'use strict';
// Meadow / forest-floor mask and instanced grass for the first-night forest.
// One mask (DataTexture) drives both the ground shader and where grass and flowers grow:
//   R = meadow (open grassy ground), G = trodden path (bare soil), B = sunlit grass tufts in the forest.
window.makeGroundMask = function (T, {blobs, path, trees, lines = [], origin = [-32, -32], size = 64, res = 256}) {
 const data = new Uint8Array(res * res * 4), meadowA = new Float32Array(res * res), pathA = new Float32Array(res * res), tuftA = new Float32Array(res * res);
 const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
 const noise = (x, z) => Math.sin(x * 1.3 + Math.sin(z * .9) * 2) * .35 + Math.sin(z * 1.7 + x * .6) * .25 + Math.sin(x * 4.1 + z * 3.3) * .12;
 const big = (x, z) => Math.sin(x * .37 + Math.sin(z * .29) * 2.1) * .5 + Math.sin(z * .41 - x * .23 + 1.3) * .5;
 // stromy ubírají louku jen ve svém okolí: předem do mřížky po 4 m (stovky kmenů × statisíce bodů by zdržely start)
 const near = new Map(); for (const t of trees) { const R = t.r * 3.2; for (let i = Math.floor((t.x - R) / 4); i <= Math.floor((t.x + R) / 4); i++) for (let j = Math.floor((t.z - R) / 4); j <= Math.floor((t.z + R) / 4); j++) { const k = i * 4096 + j; if (!near.has(k)) near.set(k, []); near.get(k).push(t); } }
 // totéž pěšiny a světliny: dál než pár metrů už masku neovlivní
 const segs = new Map(), glades = new Map(), into = (m, x0, z0, x1, z1, v) => { for (let i = Math.floor(x0 / 4); i <= Math.floor(x1 / 4); i++) for (let j = Math.floor(z0 / 4); j <= Math.floor(z1 / 4); j++) { const k = i * 4096 + j; if (!m.has(k)) m.set(k, []); m.get(k).push(v); } }, none = [];
 const line = (l, add) => { for (let k = 1; k < l.length; k++) { const [a, b] = [l[k - 1], l[k]]; into(segs, Math.min(a[0], b[0]) - 3, Math.min(a[1], b[1]) - 3, Math.max(a[0], b[0]) + 3, Math.max(a[1], b[1]) + 3, [a, b, add]); } };
 line(path, 0); for (const l of lines) line(l, .25); for (const b of blobs) into(glades, b[0] - b[2] - 3.5, b[1] - b[2] - 3.5, b[0] + b[2] + 3.5, b[1] + b[2] + 3.5, b);
 for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) {
  const x = origin[0] + (i + .5) / res * size, z = origin[1] + (j + .5) / res * size, n = noise(x, z);
  const cell = Math.floor(x / 4) * 4096 + Math.floor(z / 4); let m = 0; for (const [bx, bz, r] of glades.get(cell) || none) m = Math.max(m, (r - Math.hypot(x - bx, z - bz)) / 2.4 + n * .45 + big(x, z) * .25);
  for (const t of m > 0 && near.get(cell) || none) { const d = Math.hypot(x - t.x, z - t.z); m -= Math.max(0, 1 - d / (t.r * 3.2)) * .9; }
  m = Math.max(0, Math.min(1, m));
  let d = 1e3; for (const [a, b, add] of segs.get(cell) || none) d = Math.min(d, segD(x, z, a, b) + add); // nové pěšiny jsou o něco užší
  d = Math.min(d, Math.hypot(x - path[1][0], z - path[1][1]) - .9);
  { const e = Math.min(1, Math.min(i, j, res - 1 - i, res - 1 - j) / 12); m *= e; d += (1 - e) * 9; } // maska se za okrajem opakuje, proto tam louka i pěšiny mizí
  const p = 1 - Math.min(1, Math.max(0, (d + n * .55 - .3) / .95));
  const tf = Math.max(0, Math.min(1, (big(x * 1.7 + 3, z * 1.7) + noise(z, x) * .6 - .35) * 2.2));
  const k = j * res + i; meadowA[k] = m; pathA[k] = p * p * (3 - 2 * p); tuftA[k] = tf * Math.min(1, Math.min(i, j, res - 1 - i, res - 1 - j) / 12);
  data[k * 4] = m * 255; data[k * 4 + 1] = pathA[k] * 255; data[k * 4 + 2] = tuftA[k] * 255; data[k * 4 + 3] = 255;
 }
 const tex = new T.DataTexture(data, res, res, T.RGBAFormat); tex.magFilter = tex.minFilter = T.LinearFilter; tex.needsUpdate = true;
 const sample = (a, x, z) => { const i = Math.floor((x - origin[0]) / size * res), j = Math.floor((z - origin[1]) / size * res); return i < 0 || j < 0 || i >= res || j >= res ? 0 : a[j * res + i]; };
 return {tex, origin, size, meadow: (x, z) => sample(meadowA, x, z), path: (x, z) => sample(pathA, x, z), tuft: (x, z) => sample(tuftA, x, z)};
};

// Instanced grass clumps + meadow flowers with wind and the survivor pushing blades aside.
// LOD (1..4) only changes how many of the pre-shuffled instances are drawn.
window.makeGrass = function (T, scene, {mask, rand, blocked, bounds, maxClumps = 14000, col, low = null}) {
 const rr = (a, b) => a + (b - a) * rand();
 const uni = {uTime: {value: 0}, uPlayer: {value: new T.Vector3(0, -99, 0)}, uWind: {value: 1}, uNoon: {value: 0}};
 // Displacement in world space, converted back to instance space (instances are yaw + uniform scale).
 const VERT = `
  vec3 root = instanceMatrix[3].xyz;
  float h = aH * aH;
  float ph = root.x * .33 + root.z * .27;
  vec2 wind = vec2(sin(uTime * 1.1 + ph) + .15 * sin(uTime * 1.9 + ph * 1.7), .5 * cos(uTime * .9 + ph * 1.2)) * .055 * uWind; // klidné vlnění bez blikání
  vec2 dp = root.xz - uPlayer.xz; float dl = length(dp);
  vec2 push = dl > .001 ? dp / dl * smoothstep(.85, .1, dl) * .32 * step(abs(root.y - uPlayer.y), .6) : vec2(0.);
  vec3 off = vec3(wind + push, 0.) .xzy * h; off.y = -length(push) * h * .45;
  mat3 im = mat3(instanceMatrix); float s2 = dot(im[0], im[0]);
  transformed += (transpose(im) * off) / s2;`;
 const decl = 'attribute float aH;\nuniform float uTime; uniform vec3 uPlayer; uniform float uWind;\n';
 const hook = sh => { Object.assign(sh.uniforms, uni);
  sh.vertexShader = decl + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT); };
 // Grass lighting: keep up-ish normals on both faces (no dark back faces), add a warm translucent rim.
 const grassMat = new T.MeshStandardMaterial({vertexColors: true, side: T.DoubleSide, roughness: .85});
 grassMat.onBeforeCompile = sh => { hook(sh);
  // polední slunce shora přepaluje stébla s normálou vzhůru: v poledne tmavší a méně syté, ráno, večer a v noci beze změny (uNoon = 0)
  sh.fragmentShader = 'uniform float uNoon;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.3, .59, .11))) * vec3(1.1, 1., .6), .2) * vec3(.44, .46, .34), uNoon);').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor *= 1. - .85 * uNoon;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize( vNormal ); vec3 geometryNormal = normal;'); };
 const depthMat = new T.MeshDepthMaterial({depthPacking: T.RGBADepthPacking}); depthMat.onBeforeCompile = hook;

 // ---- clump geometry: 11 curved, tapered blades ----
 function clumpGeo(blades, hMin, hMax, spread, dry) {
  const pos = [], nor = [], colr = [], aH = [], idx = []; const SEG = 4;
  for (let b = 0; b < blades; b++) {
   const a = rand() * 6.283, r = Math.sqrt(rand()) * spread, bx = Math.cos(a) * r, bz = Math.sin(a) * r;
   const h = rr(hMin, hMax), w = rr(.028, .046), lean = rr(.15, .5) * h, la = rand() * 6.283, face = rand() * 6.283;
   const cx = Math.cos(face), cz = Math.sin(face), lx = Math.cos(la), lz = Math.sin(la);
   const isDry = rand() < dry, base = isDry ? [.17, .15, .065] : [.045, .085, .025], tip = isDry ? [.4, .35, .17] : [.19, .31, .08];
   const v0 = pos.length / 3;
   for (let s = 0; s <= SEG; s++) { const t = s / SEG, ww = w * (1 - t * .92), bend = lean * t * t;
    const px = bx + lx * bend, py = h * t * (1 - .12 * t * t), pz = bz + lz * bend;
    for (const side of [-1, 1]) { pos.push(px + cx * ww * side, py, pz + cz * ww * side);
     const nx = -cz * .25 + lx * .2, nz = cx * .25 + lz * .2, l = Math.hypot(nx, 1, nz); nor.push(nx / l, 1 / l, nz / l);
     const k = Math.pow(t, .8); colr.push(base[0] + (tip[0] - base[0]) * k, base[1] + (tip[1] - base[1]) * k, base[2] + (tip[2] - base[2]) * k); aH.push(t); } }
   for (let s = 0; s < SEG; s++) { const q = v0 + s * 2; idx.push(q, q + 1, q + 3, q, q + 3, q + 2); }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colr, 3)); g.setAttribute('aH', new T.Float32BufferAttribute(aH, 1)); g.setIndex(idx);
  g.computeBoundingSphere(); g.boundingSphere.radius += .6; return g;
 }
 // ---- flower geometry: stem + six-petal head (petals white, center yellow; instance colour tints petals) ----
 function flowerGeo() {
  const pos = [], nor = [], colr = [], aH = [], idx = []; const H = .34, w = .006;
  const add = (x, y, z, c, h) => { pos.push(x, y, z); nor.push(0, 1, 0); colr.push(...c); aH.push(h); return pos.length / 3 - 1; };
  const stem = [.2, .36, .12];
  for (const [cx, cz] of [[1, 0], [0, 1]]) { const a = add(-cx * w, 0, -cz * w, stem, 0), b = add(cx * w, 0, cz * w, stem, 0), c = add(cx * w * .6, H, cz * w * .6, stem, 1), d = add(-cx * w * .6, H, -cz * w * .6, stem, 1); idx.push(a, b, c, a, c, d); }
  const ctr = add(0, H + .012, 0, [1, .78, .15].map(v => v * 1.1), 1);
  const P = 6, R = .038;
  for (let i = 0; i < P; i++) { const a0 = i / P * 6.283, a1 = (i + .5) / P * 6.283, a2 = (i + 1) / P * 6.283;
   const p1 = add(Math.cos(a1) * R, H + .004, Math.sin(a1) * R, [1, 1, 1], 1), p0 = add(Math.cos(a0) * R * .35, H + .009, Math.sin(a0) * R * .35, [1, 1, 1], 1), p2 = add(Math.cos(a2) * R * .35, H + .009, Math.sin(a2) * R * .35, [1, 1, 1], 1);
   idx.push(ctr, p0, p1, ctr, p1, p2); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colr, 3)); g.setAttribute('aH', new T.Float32BufferAttribute(aH, 1)); g.setIndex(idx); g.computeBoundingSphere(); return g;
 }

 const o = new T.Object3D(), c = new T.Color(), meshes = [];
 function build(geos, count, accept, scaleFn, tintFn) {
  const per = geos.map(() => []);
  for (let tries = 0; tries < count * 8 && per.reduce((a, l) => a + l.length, 0) < count; tries++) {
   const x = rr(bounds[0], bounds[2]), z = rr(bounds[1], bounds[3]); if (blocked(x, z)) continue;
   const p = accept(x, z); if (rand() > p) continue;
   const s = scaleFn(x, z, p); o.position.set(x, 0, z); o.rotation.set(0, rand() * 6.283, 0); o.scale.set(s, s * rr(.85, 1.2), s); o.updateMatrix();
   per[Math.floor(rand() * geos.length)].push([o.matrix.clone(), tintFn(x, z, p)]);
  }
  // Dlaždice po TILE metrech: kreslí se jen ty, které jsou v záběru (celá louka naráz stála přes 2 miliony trojúhelníků na snímek).
  const out = [], TILE = 26;
  geos.forEach((g, i) => { const tiles = new Map();
   for (const q of per[i]) { const e = q[0].elements, k = Math.floor(e[12] / TILE) * 4096 + Math.floor(e[14] / TILE); if (!tiles.has(k)) tiles.set(k, []); tiles.get(k).push(q); }
   for (const list of tiles.values()) {
    for (let k = list.length - 1; k > 0; k--) { const j = Math.floor(rand() * (k + 1)); [list[k], list[j]] = [list[j], list[k]]; }
    const box = new T.Box3(), v = new T.Vector3(), tg = new T.BufferGeometry(); for (const n in g.attributes) tg.setAttribute(n, g.attributes[n]); tg.setIndex(g.index);
    const im = new T.InstancedMesh(tg, g.userData.mat || grassMat, list.length);
    list.forEach(([m, t], k) => { im.setMatrixAt(k, m); im.setColorAt(k, t); box.expandByPoint(v.setFromMatrixPosition(m)); });
    tg.boundingSphere = box.getBoundingSphere(new T.Sphere()); tg.boundingSphere.radius += 1.2;
    im.receiveShadow = true; im.customDepthMaterial = depthMat; im.frustumCulled = true; im.renderOrder = 3; // after the survivor's x-ray pass, so grass never triggers it
    im.userData.full = list.length; scene.add(im); meshes.push(im); out.push(im); } });
  return out;
 }
 const meadowP = (x, z) => { const m = mask.meadow(x, z), p = mask.path(x, z); return Math.min(1, (m * 1.05 + mask.tuft(x, z) * .32 * (1 - m) + .03)) * (1 - p * .97) * (1 - .35 * Math.min(1, mask.path(x, z) * 4)); };
 const grass = build([clumpGeo(11, .16, .36, .13, .14), clumpGeo(9, .22, .46, .16, .22), clumpGeo(13, .1, .24, .11, .08)], maxClumps, meadowP,
  (x, z, p) => (.55 + .55 * mask.meadow(x, z)) * (1 - .65 * Math.min(1, mask.path(x, z) * 3)) * (low && low(x, z) ? .45 : 1) * rr(.7, 1.2),
  (x, z) => { const m = mask.meadow(x, z), v = .9 + .14 * Math.sin(x * .7 + Math.sin(z * .5) * 2) * Math.sin(z * .6); const hue = .5 + .5 * Math.sin(x * .23 - z * .31 + Math.sin(x * .11) * 3); return c.setRGB(v * (.9 + .25 * hue + .15 * (1 - m)), v * (1.0 - .05 * hue), v * (.8 - .15 * hue)).clone(); });
 const flowerMat = new T.MeshStandardMaterial({vertexColors: true, side: T.DoubleSide, roughness: .7}); flowerMat.onBeforeCompile = grassMat.onBeforeCompile;
 const fg = flowerGeo(); fg.userData.mat = flowerMat;
 const palette = [[.8, .76, .6], [.85, .68, .2], [.85, .68, .2], [.6, .45, .68], [.8, .76, .6]].map(([r, g, b]) => col ? col(new T.Color(r, g, b).getHex()) : new T.Color(r, g, b));
 const flowers = build([fg], Math.round(maxClumps * .09), (x, z) => Math.pow(mask.meadow(x, z), 2) * (1 - mask.path(x, z)), () => rr(.8, 1.35), () => palette[Math.floor(rand() * palette.length)].clone());
 for (const f of flowers) f.castShadow = false;
 let lod = 3;
 function setLod(v) { lod = v; const k = [0, .12, .35, .65, 1][v];
  for (const m of meshes) { m.count = Math.round(m.userData.full * k); m.castShadow = v >= 3 && !flowers.includes(m); } }
 setLod(lod);
 return {setLod, update(t, player, noon = 0) { uni.uTime.value = t; uni.uNoon.value = noon; uni.uPlayer.value.copy(player); }, meshes, get lod() { return lod; }};
};
