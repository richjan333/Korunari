// Modely v2 (?modely=v2): dodrží smlouvu se hrou jako v1 – plošina stejné materiály a půdorys, postavy stejné kosti.
// node --test spikes/prvni-noc/models-v2.test.cjs
const {test} = require('node:test'), a = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const glb = f => { const b = fs.readFileSync(path.join(__dirname, 'art', f)), jl = b.readUInt32LE(12); return JSON.parse(b.slice(20, 20 + jl)); };
const bbox = j => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const m of j.meshes) for (const p of m.primitives) { const A = j.accessors[p.attributes.POSITION]; for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], A.min[k]); hi[k] = Math.max(hi[k], A.max[k]); } } return {lo, hi}; };

test('platform_v2: jen materiály, které forest.js umí nahradit (plank0..5, beam, iron, rung, rope); půdorys paluby jako v1', () => {
 const v1 = glb('platform.glb'), v2 = glb('platform_v2.glb'), names = v2.materials.map(m => m.name);
 for (const n of names) a.match(n, /^(plank[0-5]|beam|iron|rung|rope)$/);
 for (const n of v1.materials.map(m => m.name)) a.ok(names.includes(n), `chybí ${n}`);
 const b1 = bbox(v1), b2 = bbox(v2); for (let k = 0; k < 3; k++) { a.ok(Math.abs(b1.lo[k] - b2.lo[k]) < .15, `min ${k}`); a.ok(Math.abs(b1.hi[k] - b2.hi[k]) < .15, `max ${k}`); }
 a.ok(fs.statSync(path.join(__dirname, 'art', 'platform_v2.glb')).size < 3e6, 'rozumná velikost');
});
for (const [v1f, v2f] of [['survivor_rig.glb', 'survivor_rig_v2.glb'], ['marta_rig.glb', 'marta_rig_v2.glb']])
 test(`${v2f}: stejná kostra jako ${v1f} (jména kostí řídí animace v survivor.js), vlasy/obočí/řasy jako maska`, () => {
  const j1 = glb(v1f), j2 = glb(v2f), joints = j => j.skins[0].joints.map(i => j.nodes[i].name).sort();
  a.equal(j2.skins.length, 1); a.deepEqual(joints(j2), joints(j1));
  for (const b of ['pelvis', 'spine_03', 'head', 'upperarm_l', 'lowerarm_r', 'thigh_l', 'calf_r', 'foot_l']) a.ok(joints(j2).includes(b), b);
  const masked = j2.materials.filter(m => /eyebrow|eyelash|short0|ponytail|braid|hair/i.test(m.name));
  a.ok(masked.length >= 3, 'vlasy + obočí + řasy'); for (const m of masked) { a.equal(m.alphaMode, 'MASK', m.name); a.equal(m.doubleSided, true, m.name); }
  for (const m of j2.materials) a.notEqual(m.alphaMode, 'BLEND', `${m.name}: BLEND rozbíjí řazení v three.js`);
 });
test('platform.js: ?modely=v2 přepne plošinu, ?modely=v1 vrátí původní postavy, výchozí jsou art/people', () => {
 const s = fs.readFileSync(path.join(__dirname, 'platform.js'), 'utf8');
 a.match(s, /v2=modely==='v2',v1=modely==='v1'/); a.match(s, /platform:v2\?'platform_v2':'platform'/); a.match(s, /survivorRig:v1\?'survivor_rig':'people\/hrdina'/); a.match(s, /marta:v1\?'marta_rig':'people\/marta'/);
 a.match(s, /spruce:'spruce',spruceB:'spruce_b'/, 'stromy se nemění');
});
