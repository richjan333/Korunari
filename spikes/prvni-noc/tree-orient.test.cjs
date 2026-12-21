// RED/GREEN: plášť GLB kmenů (spruce.glb hero_trunk, spruce_b.glb b_trunk) je naruby – vinutí i normály míří dovnitř, takže
// s jednostranným materiálem vypadá kmen dutě. TreeCaps.fixInverted ho otočí ven; poloha vrcholů se nemění, kořeny ani správný válec ne.
// node --test spikes/prvni-noc/tree-orient.test.cjs
const {test} = require('node:test'), a = require('node:assert/strict'), fs = require('node:fs');
const T = require('../../vendor/three.min.js'), TC = require('./tree-caps.js');
function glbGeo(file, meshName) { const b = fs.readFileSync(require.resolve('./art/' + file)), jl = b.readUInt32LE(12), j = JSON.parse(b.slice(20, 20 + jl).toString()), bin = b.slice(20 + jl + 8);
 const mi = j.meshes.findIndex(m => m.name === meshName); a.ok(mi >= 0, meshName); const pr = j.meshes[mi].primitives[0];
 const acc = i => { const A = j.accessors[i], V = j.bufferViews[A.bufferView], o = (V.byteOffset || 0) + (A.byteOffset || 0), sz = {SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4}[A.type], C = {5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array, 5121: Uint8Array}[A.componentType];
  return {arr: new C(new Uint8Array(bin.buffer, bin.byteOffset + o, A.count * sz * C.BYTES_PER_ELEMENT).slice().buffer), sz}; };
 const g = new T.BufferGeometry(); for (const [k, i] of Object.entries(pr.attributes)) { const {arr, sz} = acc(i); g.setAttribute(k === 'POSITION' ? 'position' : k === 'NORMAL' ? 'normal' : k === 'TEXCOORD_0' ? 'uv' : k.toLowerCase(), new T.BufferAttribute(arr, sz)); }
 g.setIndex(new T.BufferAttribute(acc(pr.indices).arr, 1)); return g; }
// Kolik trojúhelníků a vrcholových normál míří ven od osy kmene (osa = těžiště celé geometrie v x,z; kmeny jsou skoro rovné).
function facing(g, upto) { const p = g.attributes.position, n = g.attributes.normal, ix = g.index.array, N = upto ?? ix.length; let cx = 0, cz = 0;
 for (let i = 0; i < p.count; i++) { cx += p.getX(i); cz += p.getZ(i); } cx /= p.count; cz /= p.count; let tOut = 0, tIn = 0, nOut = 0, nIn = 0;
 for (let t = 0; t < N; t += 3) { const v = [0, 1, 2].map(k => new T.Vector3(p.getX(ix[t + k]), p.getY(ix[t + k]), p.getZ(ix[t + k]))), f = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0]));
  const c = v[0].clone().add(v[1]).add(v[2]).multiplyScalar(1 / 3), rx = c.x - cx, rz = c.z - cz; (f.x * rx + f.z * rz > 0 ? tOut++ : tIn++);
  (n.getX(ix[t]) * rx + n.getZ(ix[t]) * rz > 0 ? nOut++ : nIn++); }
 return {tOut, tIn, nOut, nIn}; }
for (const [file, name] of [['spruce.glb', 'hero_trunk'], ['spruce_b.glb', 'b_trunk']])
 test(`${file}: ${name} je naruby (RED), fixInverted ho otočí ven (GREEN), poloha beze změny, idempotentní, víčka dál správně`, () => {
  const g = glbGeo(file, name), before = facing(g); a.equal(before.tOut, 0, 'RED: žádný trojúhelník ven'); a.equal(before.nOut, 0, 'RED: žádná normála ven');
  const pos0 = Array.from(g.attributes.position.array), tris = g.index.count;
  a.equal(TC.fixInverted(T, g), true); const after = facing(g); a.equal(after.tIn, 0, 'všechny trojúhelníky ven'); a.equal(after.nIn, 0, 'všechny normály ven');
  a.deepEqual(Array.from(g.attributes.position.array), pos0, 'poloha vrcholů beze změny'); a.equal(g.index.count, tris);
  a.equal(TC.fixInverted(T, g), false, 'podruhé nic'); a.deepEqual(facing(g), after);
  // víčka po otočení: vinutí souhlasí s normálou vrcholu a plášť zůstane ven
  a.equal(TC.closeOpenEnds(T, g), 2); a.deepEqual(facing(g, tris), after, 'plášť po víčkách beze změny');
  const p = g.attributes.position, n = g.attributes.normal, ix = g.index.array; let bad = 0;
  for (let t = tris; t < ix.length; t += 3) { const A = [0, 1, 2].map(k => new T.Vector3(p.getX(ix[t + k]), p.getY(ix[t + k]), p.getZ(ix[t + k])));
   if (A[1].clone().sub(A[0]).cross(A[2].clone().sub(A[0])).dot(new T.Vector3(n.getX(ix[t]), n.getY(ix[t]), n.getZ(ix[t]))) < 0) bad++; }
  a.equal(bad, 0, 'víčka správně');
 });
test('Správně otočený válec a kořeny (smíšená orientace) se neotočí', () => {
 const cyl = new T.CylinderGeometry(.3, .4, 6, 16, 4, true), arr = Array.from(cyl.index.array); a.equal(TC.fixInverted(T, cyl), false); a.deepEqual(Array.from(cyl.index.array), arr);
 const roots = glbGeo('spruce.glb', 'hero_roots'), r0 = Array.from(roots.index.array); a.equal(TC.fixInverted(T, roots), false); a.deepEqual(Array.from(roots.index.array), r0);
});
test('forest.js otáčí jen GLB kmen a dřív, než přidá víčka', () => {
 const s = fs.readFileSync(require.resolve('./forest.js'), 'utf8'), f = s.indexOf('TreeCaps.fixInverted'), c = s.indexOf('TreeCaps.closeOpenEnds(T, m.geometry)');
 a.ok(f > 0 && c > f, 'fixInverted před closeOpenEnds'); a.match(s, /\/_trunk\$\/\.test\(m\.name\)\) window\.TreeCaps\.fixInverted/);
});
