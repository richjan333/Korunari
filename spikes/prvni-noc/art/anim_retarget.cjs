// Klipy pohybu postav: Universal Animation Library 1 a 2 (Quaternius, CC0) -> art/people_anim.glb.
// Použití: node anim_retarget.cjs <AnimationLibrary_Godot_Standard.glb> <UAL2_Standard.glb> [výstup.glb]
// Vstupní GLB se jen čtou. Výstup nemá síť: kanonická kostra (jména jako game_engine rig, klidová póza T, všechny klidové
// rotace = identita) a pro každý klip lokální rotace vůči ní (int16). survivor.js je převádí na konkrétní postavu podle její
// vlastní klidové pózy, takže jeden soubor platí pro všechny modely. Posun pánve je v násobcích výšky kyčlí.
const fs = require('fs'), path = require('path'), T = require('../../../vendor/three.min.js');
const [, , f1, f2, out = path.join(__dirname, 'people_anim.glb')] = process.argv, FPS = 30;
// výstupní jméno: [zdroj, klip, od–do v podílu délky]
const CLIPS = {
 idle: [1, 'Idle_Loop'], talk: [1, 'Idle_Talking_Loop'], walk: [1, 'Walk_Loop'], jog: [1, 'Jog_Fwd_Loop'], crouch: [1, 'Crouch_Idle_Loop'],
 hammer: [1, 'Fixing_Kneeling'], interact: [1, 'Interact'], table: [1, 'PickUp_Table'], sit: [1, 'Sitting_Idle_Loop'], sitTalk: [1, 'Sitting_Talking_Loop'], swing: [1, 'Sword_Attack'], hit: [1, 'Hit_Chest'],
 fold: [2, 'Idle_FoldArms_Loop'], rail: [2, 'Idle_Rail_Loop'], no: [2, 'Idle_No_Loop'], yes: [2, 'Yes'], lantern: [2, 'Idle_Lantern_Loop'], carry: [2, 'Walk_Carry_Loop'], harvest: [2, 'Farm_Harvest'], plant: [2, 'Farm_PlantSeed'], water: [2, 'Farm_Watering'],
 chop: [2, 'TreeChopping_Loop'], eat: [2, 'Consume'], rise: [2, 'LayToIdle'], zidle: [2, 'Zombie_Idle_Loop'], zwalk: [2, 'Zombie_Walk_Fwd_Loop'], zscratch: [2, 'Zombie_Scratch'],
};
const GAIT = new Set(['walk', 'jog', 'carry', 'zwalk']);
const B = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r', 'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r'];
const PAR = {spine_01: 'pelvis', spine_02: 'spine_01', spine_03: 'spine_02', neck_01: 'spine_03', head: 'neck_01'};
for (const s of ['l', 'r']) Object.assign(PAR, {['clavicle_' + s]: 'spine_03', ['upperarm_' + s]: 'clavicle_' + s, ['lowerarm_' + s]: 'upperarm_' + s, ['hand_' + s]: 'lowerarm_' + s, ['thigh_' + s]: 'pelvis', ['calf_' + s]: 'thigh_' + s, ['foot_' + s]: 'calf_' + s, ['ball_' + s]: 'foot_' + s});
const RIGIFY = {pelvis: 'hips', spine_01: 'spine.001', spine_02: 'spine.002', spine_03: 'spine.003', neck_01: 'neck', head: 'head', clavicle: 'shoulder', upperarm: 'upper_arm', lowerarm: 'forearm', hand: 'hand', thigh: 'thigh', calf: 'shin', foot: 'foot', ball: 'toe'};
const srcName = (lib, b) => { if (lib === 2) return b === 'head' ? 'Head' : b; const m = /^(.*)_([lr])$/.exec(b); return 'DEF-' + (m && RIGIFY[m[1]] ? RIGIFY[m[1]] + '.' + m[2].toUpperCase() : RIGIFY[b]); };

function load(file) {
 const b = fs.readFileSync(file), jl = b.readUInt32LE(12), j = JSON.parse(b.slice(20, 20 + jl)), bin = b.slice(28 + jl);
 const acc = i => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], n = {SCALAR: 1, VEC3: 3, VEC4: 4}[a.type], o = (v.byteOffset || 0) + (a.byteOffset || 0), st = v.byteStride || n * 4, r = new Float32Array(a.count * n);
  if (a.componentType !== 5126) throw Error('čekám float'); for (let k = 0; k < a.count; k++) for (let q = 0; q < n; q++) r[k * n + q] = bin.readFloatLE(o + k * st + q * 4); return r; };
 const nodes = j.nodes.map(n => { const o = new T.Object3D(); o.name = n.name; if (n.translation) o.position.fromArray(n.translation); if (n.rotation) o.quaternion.fromArray(n.rotation); if (n.scale) o.scale.fromArray(n.scale); return o; });
 j.nodes.forEach((n, i) => (n.children || []).forEach(c => nodes[i].add(nodes[c]))); const root = new T.Object3D(); j.scenes[0].nodes.forEach(i => root.add(nodes[i]));
 const rest = nodes.map(o => [o.position.clone(), o.quaternion.clone(), o.scale.clone()]);
 return {j, acc, nodes, root, by: n => nodes.find(o => o.name === n), reset: () => nodes.forEach((o, i) => { o.position.copy(rest[i][0]); o.quaternion.copy(rest[i][1]); o.scale.copy(rest[i][2]); })};
}
const libs = {1: load(f1), 2: load(f2)}, wq = (o, q) => o.getWorldQuaternion(q || new T.Quaternion()), wp = o => o.getWorldPosition(new T.Vector3());
for (const k of [1, 2]) { const L = libs[k]; L.root.updateMatrixWorld(true); L.b = Object.fromEntries(B.map(b => { const o = L.by(srcName(k, b)); if (!o) throw Error(`${k}: chybí ${b} (${srcName(k, b)})`); return [b, o]; }));
 L.Wi = Object.fromEntries(B.map(b => [b, wq(L.b[b]).invert()])); L.head = Object.fromEntries(B.map(b => [b, wp(L.b[b])])); L.hip = L.head.thigh_l.y; }
const HEAD = libs[2].head, HIP = libs[2].hip; console.log('kyčle', libs[1].hip, HIP, 'l je +x:', HEAD.thigh_l.x > 0);
const hands = Object.fromEntries(['l', 'r'].map(s => { const g = n => wp(libs[2].by(n + '_' + s)); return [s, {mid: g('middle_01').sub(g('hand')).normalize().toArray(), knuckle: g('pinky_01').sub(g('index_01')).normalize().toArray()}]; }));

const chunks = []; let size = 0; const views = [], accessors = [];
const push = (arr, type, ct, extra = {}) => { const buf = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), pad = (4 - buf.length % 4) % 4; views.push({buffer: 0, byteOffset: size, byteLength: buf.length}); chunks.push(buf, Buffer.alloc(pad)); size += buf.length + pad;
 accessors.push({bufferView: views.length - 1, componentType: ct, count: arr.length / {SCALAR: 1, VEC3: 3, VEC4: 4}[type], type, ...extra}); return accessors.length - 1; };
const animations = [], meta = {};
for (const [name, [lib, src]] of Object.entries(CLIPS)) {
 const L = libs[lib], A = L.j.animations.find(a => a.name === src); if (!A) throw Error('chybí klip ' + src); L.reset();
 const tr = A.channels.map(c => { const s = A.samplers[c.sampler], times = L.acc(s.input), vals = L.acc(s.output), size = c.target.path === 'rotation' ? 4 : 3, C = size === 4 ? T.QuaternionLinearInterpolant : T.LinearInterpolant; return {o: L.nodes[c.target.node], p: c.target.path, i: new C(times, vals, size), end: times[times.length - 1]}; });
 const dur = Math.max(...tr.map(t => t.end)), n = Math.max(2, Math.round(dur * FPS) + 1), frames = [];
 for (let f = 0; f < n; f++) { const t = dur * f / (n - 1);
  for (const c of tr) { const v = c.i.evaluate(t); if (c.p === 'rotation') c.o.quaternion.set(v[0], v[1], v[2], v[3]); else if (c.p === 'translation') c.o.position.set(v[0], v[1], v[2]); else c.o.scale.set(v[0], v[1], v[2]); }
  L.root.updateMatrixWorld(true); const W = Object.fromEntries(B.map(b => [b, wq(L.b[b]).multiply(L.Wi[b])])), P = {};
  for (const s of ['l', 'r']) for (const b of ['foot_', 'ball_']) P[b + s] = wp(L.b[b + s]);
  frames.push({q: Object.fromEntries(B.map(b => [b, PAR[b] ? W[PAR[b]].clone().invert().multiply(W[b]) : W[b]])), p: wp(L.b.pelvis).sub(L.head.pelvis).divideScalar(L.hip), P}); }
 let first = 0; const m = meta[name] = {dur: +dur.toFixed(4)};
 if (GAIT.has(name)) { // rychlost = zpětný pohyb stojné nohy; začátek cyklu = dopad levé nohy (společná fáze pro prolínání chůze a klusu)
  const N = n - 1, sp = [];
  for (let f = 0; f < N; f++) for (const s of ['l', 'r']) { const a = frames[f].P['ball_' + s], b = frames[f + 1].P['ball_' + s], o = s === 'l' ? 'r' : 'l'; if (a.y < frames[f].P['ball_' + o].y && a.y < L.head['ball_' + s].y + .03) sp.push(-(b.z - a.z) * N / dur); }
  sp.sort((a, b) => a - b); const med = sp[sp.length >> 1]; m.stride = +(med * dur / L.hip).toFixed(4); // délka dvojkroku v násobcích výšky kyčlí
  let best = -1e9; for (let f = 0; f < N; f++) { const z = frames[f].P.foot_l.z - frames[f].P.foot_r.z; if (z > best) { best = z; first = f; } }
  const loop = frames.slice(0, N); frames.length = 0; for (let f = 0; f <= N; f++) frames.push(loop[(first + f) % N]);
  console.log(name, 'rychlost m/s', med.toFixed(2), 'fáze', first, '/', N, 'vzorků', sp.length); }
 const min = Math.min(...frames.flatMap(f => ['ball_l', 'ball_r'].map(b => f.P[b].y - L.head[b].y))); console.log(name, dur.toFixed(2), 's', n, 'snímků; nejnižší špička', min.toFixed(3), 'pánev y', Math.min(...frames.map(f => f.p.y)).toFixed(2), Math.max(...frames.map(f => f.p.y)).toFixed(2));
 const times = new Float32Array(n).map((_, i) => i * dur / (n - 1)), input = push(times, 'SCALAR', 5126, {min: [0], max: [times[n - 1]]}), samplers = [], channels = [];
 B.forEach((b, i) => { const v = new Int16Array(n * 4); let prev = null, moving = false; frames.forEach((f, k) => { let q = f.q[b].clone().normalize(); if (prev && prev.dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w); prev = q; q.toArray().forEach((x, c) => { v[k * 4 + c] = Math.round(x * 32767); if (Math.abs(v[k * 4 + c] - v[c]) > 25) moving = true; }); });
  // nehybná kost: stačí dva klíče
  if (moving) { samplers.push({input, output: push(v, 'VEC4', 5122, {normalized: true})}); }
  else samplers.push({input: push(new Float32Array([0, times[n - 1]]), 'SCALAR', 5126, {min: [0], max: [times[n - 1]]}), output: push(new Int16Array([...v.slice(0, 4), ...v.slice(0, 4)]), 'VEC4', 5122, {normalized: true})});
  channels.push({sampler: samplers.length - 1, target: {node: i, path: 'rotation'}}); });
 samplers.push({input, output: push(new Float32Array(frames.flatMap(f => f.p.toArray())), 'VEC3', 5126)}); channels.push({sampler: samplers.length - 1, target: {node: 0, path: 'translation'}});
 animations.push({name, samplers, channels});
}
const nodes = B.map(b => ({name: b, translation: (PAR[b] ? HEAD[b].clone().sub(HEAD[PAR[b]]) : HEAD[b]).toArray(), children: B.map((c, i) => PAR[c] === b ? i : -1).filter(i => i >= 0)})); nodes.forEach(n => { if (!n.children.length) delete n.children; });
const j = {asset: {version: '2.0', generator: 'anim_retarget.cjs', copyright: 'CC0 1.0 – Universal Animation Library 1+2, Quaternius'}, scene: 0, scenes: [{nodes: [0], extras: {clips: meta, hands, heads: Object.fromEntries(B.map(b => [b, HEAD[b].toArray().map(v => +v.toFixed(5))]))}}], nodes, animations, accessors, bufferViews: views, buffers: [{byteLength: size}]};
let js = Buffer.from(JSON.stringify(j)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]); const bin = Buffer.concat(chunks), h = Buffer.alloc(20), h2 = Buffer.alloc(8);
h.write('glTF', 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + bin.length, 8); h.writeUInt32LE(js.length, 12); h.write('JSON', 16); h2.writeUInt32LE(bin.length, 0); h2.write('BIN\0', 4);
fs.writeFileSync(out, Buffer.concat([h, js, h2, bin])); console.log('zapsáno', out, fs.statSync(out).size, 'B');
