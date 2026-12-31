'use strict';
// Pohyb postav z klipů (art/people_anim.glb, skript art/anim_retarget.cjs, zdroj CC0) na kostře game_engine.
// survivor.js sem předá stav; vrací se svislý posun těla. Dokud se klipy nenačtou, hraje procedurální animace v survivor.js.
// Prostor S: rotace kosti v prostoru modelu vůči klidové póze T (kanonická). Míchání běží na lokálních kanonických rotacích,
// na konkrétní postavu se převádí až nakonec (A = narovnání její klidové pózy A do pózy T). Osy: +z vpřed, +x vlevo, y nahoru.
(() => {
 const NAMES = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r', 'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r'];
 const PARENT = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 3, 10, 11, 12, 0, 14, 15, 16, 0, 18, 19, 20], N = 22, IX = Object.fromEntries(NAMES.map((n, i) => [n, i]));
 const UPPER = NAMES.map((n, i) => i >= 1 && i <= 13 ? (i === 1 ? .35 : i === 2 ? .7 : 1) : 0), ARMS = NAMES.map((n, i) => i >= 6 && i <= 13 ? 1 : 0);
 // délka dvojkroku (násobky výšky kyčlí) -> podíl klusu ve směsi chůze + klus; změřeno na stojné noze kanonické kostry
 const STRIDE = [[1.5, 0], [1.69, .1], [1.92, .2], [2.3, .3], [2.81, .4], [3.46, .5], [4.26, .6], [5.5, .8], [6.2, 1]];
 let lib = null; const waiting = [];
 function setClips(gltf) {
  const meta = gltf.scene.userData || {}, clips = {};
  for (const a of gltf.animations) { const c = {name: a.name, dur: meta.clips[a.name].dur, stride: meta.clips[a.name].stride || 0, q: new Array(N), p: null, n: 0};
   for (const t of a.tracks) { const d = t.name.lastIndexOf('.'), b = IX[t.name.slice(0, d)]; if (t.name.slice(d + 1) === 'position') { c.p = t.values; c.n = t.values.length / 3; } else c.q[b] = t.values; }
   clips[a.name] = c; }
  lib = {clips, hands: meta.hands, heads: meta.heads}; waiting.splice(0).forEach(f => f());
 }
 if (typeof window !== 'undefined' && window.THREE && window.THREE.GLTFLoader) new window.THREE.GLTFLoader().load('art/people_anim.glb?v=1', setClips, undefined, e => console.warn('Klipy pohybu se nenačetly, používám procedurální animaci', e));

 // vzorek klipu v čase t (0..dur) do pole kvaternionů
 function sample(T, c, t, out, P) {
  const f = Math.max(0, Math.min(c.n - 1, t / c.dur * (c.n - 1))), i = Math.min(c.n - 2, Math.floor(f)), k = f - i;
  for (let b = 0; b < N; b++) { const v = c.q[b], o = out[b]; if (v.length === 8) { o.set(v[0], v[1], v[2], v[3]); continue; }
   const a = i * 4, e = a + 4, x = 1 - k; o.set(v[a] * x + v[e] * k, v[a + 1] * x + v[e + 1] * k, v[a + 2] * x + v[e + 2] * k, v[a + 3] * x + v[e + 3] * k).normalize(); }
  const a = i * 3; P.set(c.p[a] + (c.p[a + 3] - c.p[a]) * k, c.p[a + 1] + (c.p[a + 4] - c.p[a + 1]) * k, c.p[a + 2] + (c.p[a + 5] - c.p[a + 2]) * k);
 }
 const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = x => x * x * (3 - 2 * x), frac = x => x - Math.floor(x);
 const ramp = (x, pts) => { if (x <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const a = pts[i - 1], b = pts[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return pts[pts.length - 1][1]; };

 // root = scéna modelu, bones = {jméno: kost s userData.rest z survivor.js}
 function create(T, root, B, trait = {}) {
  if (NAMES.some(n => !B[n])) return null;
  const V = () => new T.Vector3(), Q = () => new T.Quaternion(), qs = () => NAMES.map(Q), rest = NAMES.map(n => B[n].userData.rest);
  let A = null, off = null, hip = 1;
  function bind() { // narovnání klidové pózy této postavy do kanonické pózy T
   const H = lib.heads, dir = (a, b) => rest[IX[b]].head.clone().sub(rest[IX[a]].head).normalize(), cd = (a, b) => V().fromArray(H[b]).sub(V().fromArray(H[a])).normalize();
   A = qs(); hip = rest[IX.thigh_l].head.y;
   for (const s of ['l', 'r']) {
    const chain = [['upperarm_', 'lowerarm_'], ['lowerarm_', 'hand_']]; let acc = Q();
    for (const [a, b] of chain) { const d = dir(a + s, b + s).applyQuaternion(acc); acc = Q().setFromUnitVectors(d, cd(a + s, b + s)).multiply(acc); A[IX[a + s]].copy(acc); }
    if (B['middle_01_' + s] && B['index_01_' + s] && B['pinky_01_' + s]) { // dlaň: směr prstů i linie kloubů
     const h = n => B[n + '_' + s].userData.rest.head, basis = (d, k) => { const x = d.clone().normalize(), z = k.clone().addScaledVector(x, -k.dot(x)).normalize(), y = z.clone().cross(x); return new T.Matrix4().makeBasis(x, y, z); };
     const m0 = basis(h('middle_01').clone().sub(h('hand')), h('pinky_01').clone().sub(h('index_01'))), m1 = basis(V().fromArray(lib.hands[s].mid), V().fromArray(lib.hands[s].knuckle));
     A[IX['hand_' + s]].setFromRotationMatrix(m1.multiply(m0.transpose()));
     // polovinu zkrutu dlaně převezme předloktí, jinak se kůže na zápěstí zaškrtí
     const fa = cd('lowerarm_' + s, 'hand_' + s), rel = A[IX['hand_' + s]].clone().multiply(A[IX['lowerarm_' + s]].clone().invert()), pr = rel.x * fa.x + rel.y * fa.y + rel.z * fa.z, tw = new T.Quaternion(fa.x * pr, fa.y * pr, fa.z * pr, rel.w).normalize();
     A[IX['lowerarm_' + s]].premultiply(Q().slerp(tw, .5));
    } else A[IX['hand_' + s]].copy(A[IX['lowerarm_' + s]]);
    acc = Q(); for (const [a, b] of [['thigh_', 'calf_'], ['calf_', 'foot_']]) { const d = dir(a + s, b + s).applyQuaternion(acc); acc = Q().setFromUnitVectors(d, cd(a + s, b + s)).multiply(acc); A[IX[a + s]].copy(acc); }
   }
   off = NAMES.map((n, i) => PARENT[i] < 0 ? rest[i].head.clone() : rest[i].head.clone().sub(rest[PARENT[i]].head));
   for (let i = 0; i < N; i++) { A[i].normalize(); Ai[i].copy(A[i]).invert(); AW[i].copy(A[i]).multiply(rest[i].W); }
   const pp = B.pelvis.parent; root.updateMatrixWorld(true); pInv.multiplyMatrices(new T.Matrix4().copy(root.matrixWorld).invert(), pp.matrixWorld).invert(); pQ.setFromRotationMatrix(pInv);
  }
  const pInv = new T.Matrix4(), pQ = Q(), Ai = qs(), AW = qs();
  const C = qs(), S = qs(), D = qs(), pos = NAMES.map(V), P = V(), tmpC = qs(), tmpC2 = qs(), tP = V(), tP2 = V(), sum = NAMES.map(() => [0, 0, 0, 0]), sumP = V();
  const q1 = Q(), q2 = Q(), q3 = Q(), v1 = V(), v2 = V(), v3 = V(), v4 = V(), v5 = V(), e1 = new T.Euler();
  const add = NAMES.map(() => [0, 0, 0]), ACC = Object.fromEntries(NAMES.map((n, i) => [n, add[i]])); ACC.lift = 0;
  const seed = trait.seed ?? Math.random(), r = k => frac(Math.sin((seed + 1) * 127.1 * k) * 43758.5) * 2 - 1; // osobní odchylky −1..1
  const own = {tempo: 1 + .07 * r(1), slouch: (trait.slouch || 0) + .035 * r(2), arms: (trait.arms || 0) + .04 * r(3), sway: 1 + .35 * r(4), turn: .05 * r(5), cadence: 1 + .05 * r(6)};
  let layers = [], over = [], clock = 5 + 10 * Math.abs(r(7)), phase = Math.abs(r(8)), lastX = null, lastZ = null, vS = 0, fidget = 6 + 5 * Math.abs(r(9)), fidgetClip = null, lift = 0, shot = null, headY = 0, headGoal = 0, headT = 0, yawS = 0, lastH = null, leanF = 0, leanV = 0, vPrev = 0, grip = [0, 0], climbW = 0, ladW = 0, bodyZ = 0, lieW = 0, evenW = 0, still = 0, flying = 0;
  const L = (key, o) => ({key, w: 0, t: 0, ...o});

  // ---- lokomoce: chůze a klus ve společné fázi, délka kroku podle skutečné rychlosti ----
  function gait(v, st, out, oP) { // v = rychlost v násobcích výšky kyčlí za s
   const K = lib.clips, z = st.zombie, a = z ? K.zwalk : K.walk, b = K.jog, ms = v * .93;
   if (z) { sample(T, a, phase * a.dur, out, oP); return a.stride; }
   const cyc = ramp(ms, [[.4, 1.5], [1.05, 1.22], [1.9, .92], [3, .78], [4, .7], [5.5, .62]]) / own.cadence, want = v * cyc, k = ramp(want, STRIDE);
   sample(T, a, phase * a.dur, out, oP); if (k > .001) { sample(T, b, phase * b.dur, tmpC2, tP2); for (let i = 0; i < N; i++) { if (out[i].dot(tmpC2[i]) < 0) { const q = tmpC2[i]; q.set(-q.x, -q.y, -q.z, -q.w); } nl(out[i], tmpC2[i], k); } oP.lerp(tP2, k); }
   flying = k; return Math.max(want, a.stride * .55); }
  const nl = (a, b, k) => { const x = 1 - k; a.set(a.x * x + b.x * k, a.y * x + b.y * k, a.z * x + b.z * k, a.w * x + b.w * k).normalize(); };

  // ---- základní stav těla ----
  function pick(st, v) {
   if (st.climbing) return 'climb';
   if (st.pose && st.asleep) return 'lie';
   if (st.meal && st.meal.phase === 'eat' && !st.moving) return st.meal.standing ? 'idle' : 'sit';
   if (st.moving || v > .35) return 'gait';
   if (st.sawing) return 'saw';
   if (st.act) return st.act;
   if (st.working) return st.swing > 0 ? 'ready' : 'hammer';
   if (st.harvesting) return 'harvest';
   if (st.chore === 'rest') return 'crouch';
   if (st.zombie) return st.near ? 'zscratch' : 'zidle';
   if (st.talking) return 'talk';
   if (st.chore === 'rail') return 'rail';
   return fidgetClip || 'idle'; }
  const LOOPS = {idle: 'idle', sit: 'sit', talk: 'talk', hammer: 'hammer', harvest: 'harvest', chop: 'chop', water: 'water', plant: 'plant', rail: 'rail', fold: 'fold', crouch: 'crouch', cook: 'idle', saw: 'idle', lie: 'idle', ready: 'idle', zidle: 'zidle', zscratch: 'zscratch', climb: 'idle'};
  const RATE = {hammer: 1, chop: .82, water: .9, harvest: .95, sit: .8};
  const FADE = {gait: .22, climb: .2, sit: .5, lie: .35, ready: .1, hammer: .4, crouch: .45, fold: .6, idle: .28, harvest: .3};
  function blend(list, dt, cur, out, oP) { // plynulé prolnutí: aktuální vrstva dorůstá, ostatní dožívají v poměru
   let top = list.find(l => l.key === cur); if (!top) { top = L(cur); list.push(top); if (cur !== 'gait') top.t = list.length > 1 ? 0 : Math.random() * 2; }
   if (list.length === 1) top.w = 1; else { const w0 = top.w, w = Math.min(1, w0 + dt / (FADE[cur] || .3)); const k = w0 < 1 ? (1 - w) / (1 - w0) : 0; for (const l of list) if (l !== top) l.w *= k; top.w = w; }
   for (let i = list.length - 1; i >= 0; i--) if (list[i] !== top && list[i].w < .004) list.splice(i, 1);
   return top; }

  // ---- IK dvou kostí v prostoru modelu; pole = směr, kam míří koleno/loket ----
  function setD(i) { D[i].copy(S[i]).multiply(A[i]); }
  function ik(i0, target, pole, w = 1) { // i0 stehno/paže, i0+1 lýtko/předloktí, i0+2 chodidlo/dlaň
   const a = pos[i0], l1 = off[i0 + 1].length(), l2 = off[i0 + 2].length(); v1.copy(target).sub(pos[i0 + 2]).multiplyScalar(w).add(pos[i0 + 2]).sub(a); let d = v1.length(); const mx = l1 + l2; if (d > mx * .955) { const n = mx * (.955 + .04 * (1 - Math.exp(-(d / mx - .955) / .04))); v1.multiplyScalar(n / d); d = n; } // měkký doraz, koleno v natažení necukne
   v1.divideScalar(d || 1); const ca = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), sa = Math.sqrt(1 - ca * ca);
   v2.copy(pos[i0 + 1]).sub(a); if (w < 1) v3.copy(v2).addScaledVector(v1, -v2.dot(v1)).normalize().multiplyScalar(1 - w).addScaledVector(pole, w); else v3.copy(pole); v3.addScaledVector(v1, -v3.dot(v1)).normalize();
   v4.copy(v1).multiplyScalar(ca * l1).addScaledVector(v3, sa * l1); // nový loket/koleno vůči kořenu
   v2.normalize(); v5.copy(v4).normalize(); q1.setFromUnitVectors(v2, v5); S[i0].premultiply(q1); setD(i0);
   v2.copy(off[i0 + 2]).applyQuaternion(q2.copy(D[i0 + 1]).premultiply(q1)).normalize(); v5.copy(v1).multiplyScalar(d).sub(v4).normalize(); q3.setFromUnitVectors(v2, v5).multiply(q1); S[i0 + 1].premultiply(q3); setD(i0 + 1);
   pos[i0 + 1].copy(a).add(v4); pos[i0 + 2].copy(a).addScaledVector(v1, d); }
  function fk() { for (let i = 0; i < N; i++) { const p = PARENT[i]; setD(i); if (p < 0) pos[0].copy(off[0]).addScaledVector(P, hip); else pos[i].copy(off[i]).applyQuaternion(D[p]).add(pos[p]); } }
  const keepEnd = (i, q) => { S[i].copy(q); setD(i); };
  // nejnižší bod podrážky vůči rovině (pata a špička), y v modelu bez lift
  const HEEL = V(), TOE = V();
  function sole(s) { const f = s === 'l' ? 16 : 20; HEEL.set(0, -rest[f].head.y, -.055).applyQuaternion(D[f]).add(pos[f]); TOE.set(0, -rest[f + 1].head.y, .03).applyQuaternion(D[f + 1]).add(pos[f + 1]); return Math.min(HEEL.y, TOE.y); }

  const mod = {
   setSeed() {}, own, grip,
   update(st) {
    if (!lib) return null; if (!A) bind();
    const dt = clamp(st.dt, 0, .1), sc = root.scale.x || 1, K = lib.clips; clock += dt * own.tempo;
    // rychlost a směr
    let d = 0; if (lastX !== null) d = Math.hypot(st.x - lastX, st.z - lastZ); lastX = st.x; lastZ = st.z; if (d > 1.2 || st.climbing) d = 0;
    const v = dt > 0 ? d / dt / sc / hip : 0; vS += (v - vS) * Math.min(1, dt * (v < vS ? 14 : 9)); if (!st.moving && vS < .05) vS = 0;
    const acc = dt > 0 ? (vS - vPrev) / dt : 0; vPrev = vS; leanV += ((clamp(acc * .022, -.13, .13) - leanF) * 90 - leanV * 13) * dt; leanF += leanV * dt; // předklon při rozjezdu, záklon při brzdění, s dozníváním
    let yaw = 0; if (st.heading != null) { if (lastH !== null && dt > 0) { yaw = Math.atan2(Math.sin(st.heading - lastH), Math.cos(st.heading - lastH)) / dt; if (Math.abs(yaw) > 25) yaw = 0; } lastH = st.heading; } yawS += (yaw - yawS) * Math.min(1, dt * 9);
    // drobné střídání postojů v klidu
    const base = pick(st, vS), quiet = base === 'idle' || base === 'fold'; still = quiet ? still + dt : 0;
    if (quiet) { fidget -= dt; if (fidget < 0) { fidgetClip = fidgetClip || st.busyHands ? null : 'fold'; fidget = fidgetClip ? 5 + 4 * Math.random() : 9 + 11 * Math.random(); } } else fidgetClip = null;
    const top = blend(layers, dt, base, C, P); flying = 0; let gw = 0;
    for (let i = 0; i < N; i++) sum[i][0] = sum[i][1] = sum[i][2] = sum[i][3] = 0; sumP.set(0, 0, 0);
    let stride = 0;
    for (const l of layers) { const w = smoothW(l.w);
     if (l.key === 'gait') { if (l === top && vS < .3 && Math.abs(yawS) < .6 && !st.moving) l.dead = true; stride = gait(Math.max(vS, .3), st, tmpC, tP); gw = w; }
     else { const c = K[LOOPS[l.key] || l.key]; l.t += dt * (RATE[l.key] || 1) * own.tempo; sample(T, c, c.dur * frac(l.t / c.dur), tmpC, tP); }
     l.sw = w; for (let i = 0; i < N; i++) { const o = sum[i], q = tmpC[i], s = o[0] * q.x + o[1] * q.y + o[2] * q.z + o[3] * q.w < 0 ? -w : w; o[0] += q.x * s; o[1] += q.y * s; o[2] += q.z * s; o[3] += q.w * s; } sumP.addScaledVector(tP, w); }
    let tw = 0; for (const l of layers) tw += l.sw; for (let i = 0; i < N; i++) C[i].set(...sum[i]).normalize(); P.copy(sumP).multiplyScalar(1 / tw);
    if (stride) phase = frac(phase + d / sc / hip / stride);
    // překryv horní půlky těla: rána klackem, nesení, jídlo vestoje
    if (st.swing > 0 && !shot) shot = {t: .32, c: K.swing}; // náraz je krátce po začátku, proto přeskočit nápřah
    const carrying = !!(st.carrying || (st.meal && st.meal.carrying && st.meal.phase !== 'eat')), eating = !!(st.meal && st.meal.phase === 'eat');
    const oKey = shot ? 'swing' : eating ? 'eat' : carrying ? 'carry' : st.shoulder ? 'shoulder' : null; let o = oKey && over.find(x => x.key === oKey); if (oKey && !o) over.push(o = L(oKey));
    for (let k = over.length - 1; k >= 0; k--) { const l = over[k]; l.w = clamp(l.w + (l === o ? dt : -dt) / (l.key === 'swing' ? .09 : .25), 0, 1); if (!l.w) { over.splice(k, 1); continue; }
     const w = smooth(l.w), mask = l.key === 'swing' ? (gw > .5 ? UPPER : null) : UPPER; let c, t; if (l.key === 'swing') { c = K.swing; if (shot) { shot.t += dt * 1.9; l.t = shot.t; if (shot.t > 1.15) shot = null; } t = l.t; } else { c = K[l.key === 'eat' ? 'eat' : 'carry']; l.t += dt * (l.key === 'eat' ? .7 : 1); t = l.key === 'carry' || l.key === 'shoulder' ? phase * c.dur * (gw > .2 ? 1 : 0) : c.dur * frac(l.t / c.dur); }
     sample(T, c, t, tmpC, tP); const only = l.key === 'shoulder' ? ARMS : mask; if (l.key === 'shoulder') continue; for (let i = 0; i < N; i++) { const m = only ? only[i] * w : w; if (m) { if (C[i].dot(tmpC[i]) < 0) { const q = tmpC[i]; q.set(-q.x, -q.y, -q.z, -q.w); } nl(C[i], tmpC[i], m); } } if (!only) P.lerp(tP, w); }
    lieW = clamp(lieW + (st.asleep ? dt : -dt) / .5, 0, 1); if (lieW > 0) { q2.set(0, 0, 0, 1); for (let i = 14; i < N; i++) C[i].slerp(q2, smooth(lieW)); } // vleže nohy volně natažené
    // ---- doplňkové rotace (osy modelu) ----
    for (const a of add) a[0] = a[1] = a[2] = 0; ACC.lift = 0; const a = ACC, id = weight('idle') + weight('fold') + weight('talk') * .5, br = Math.sin(clock * 1.65), sl = own.slouch;
    a.spine_01[0] += sl * .5; a.spine_02[0] += sl * .5; a.neck_01[0] += sl * .6; a.head[0] -= sl * .9 + .07; a.neck_01[0] -= .07; a.spine_03[0] += .012 * br; a.clavicle_l[2] += .015 * br; a.clavicle_r[2] -= .015 * br; a.pelvis[1] += own.turn * id;
    { const calm = id + gw * (1 - flying), k = own.arms - .11 * calm; a.upperarm_l[2] += k; a.upperarm_r[2] -= k; a.lowerarm_l[2] += .05 * calm; a.lowerarm_r[2] -= .05 * calm; a.thigh_l[2] -= .055 * id; a.thigh_r[2] += .055 * id; a.foot_l[2] += .055 * id; a.foot_r[2] -= .055 * id; } // klip stojí široce jako strážce; tady stojí obyčejní lidé
    { const s = Math.sin(clock * .42) * own.sway * id; a.pelvis[2] += .028 * s; a.spine_01[2] -= .034 * s; P.x += .022 * s; a.thigh_l[2] -= .028 * s - .024 * s; a.thigh_r[2] -= .028 * s - .024 * s; a.head[2] += .012 * s; }
    a.spine_01[0] -= .05 * gw * (1 - flying); a.spine_02[0] -= .03 * gw; a.pelvis[0] += leanF * .35; a.spine_01[0] += leanF * .4; a.spine_02[0] += leanF * .4; a.head[0] -= leanF * .7;
    const bank = clamp(yawS * vS * .009, -.12, .12) * gw; a.pelvis[2] -= bank; a.spine_02[1] += clamp(yawS * .03, -.14, .14); a.head[1] += clamp(yawS * .05, -.3, .3);
    // rozhlížení
    headT -= dt; if (headT < 0) { headGoal = Math.random() < .45 ? 0 : (Math.random() * 2 - 1) * .55; headT = 1.4 + Math.random() * 3.6; } headY += ((quiet ? headGoal : 0) - headY) * Math.min(1, dt * 3.2); a.neck_01[1] += headY * .4; a.head[1] += headY * .6; a.head[0] += Math.abs(headY) * .05;
    if (lieW > 0) { const w = smooth(lieW); a.thigh_l[0] -= .26 * w; a.calf_l[0] += .5 * w; a.foot_l[0] += .2 * w; a.foot_r[0] += .35 * w; a.thigh_r[2] += .03 * w; a.head[1] += (.3 + own.turn * 3) * w; a.head[0] += .12 * w; a.spine_02[0] += .02 * br * w; }
    if (st.zombie) { const q = seed * 6; a.head[2] += .28 * Math.sin(clock * .8 + q); a.head[0] += .18; a.spine_02[2] += .1 * Math.sin(clock * 1.25 + q); a.spine_01[0] += .1; a.upperarm_l[0] -= .35 + .12 * Math.sin(clock * 1.9 + q); a.upperarm_r[0] -= .15; a.clavicle_r[2] += .16; }
    if (st.additive) st.additive(a, clock); if (st.pose) st.pose(a, clock);
    // dopředná kinematika s doplňky
    const lw = weight('climb'); climbW = lw;
    for (let i = 0; i < N; i++) { const p = PARENT[i]; if (p < 0) S[i].copy(C[i]); else S[i].copy(S[p]).multiply(C[i]); const x = add[i]; if (x[0] || x[1] || x[2]) { e1.set(x[0], x[1], x[2], 'YXZ'); S[i].premultiply(q1.setFromEuler(e1)); } }
    // chodidla neklopit doplňky trupu
    fk(); let want = P.y * hip, G = [0, 0];
    // ---- země: nejnižší podrážka leží na rovině, zbytek nohy dorovná IK ----
    if (!st.asleep) { const a0 = sole('l'), b0 = sole('r'), low = Math.min(a0, b0), air = flying > .2 && gw > .5 ? clamp(low, 0, .09) * flying : 0; lift = -low + air; evenW = clamp(evenW + (base !== 'gait' && gw < .4 && !lw ? dt : -dt) / .25, 0, 1); const gapF = Math.abs(a0 - b0), ev = smooth(evenW) * clamp((.13 - gapF) / .08, 0, 1); if (ev > .001 && gapF > .001) { const hi = a0 > b0 ? 'l' : 'r', f = hi === 'l' ? 14 : 18; q2h.copy(S[f + 2]); v6.copy(pos[f + 2]); v6.y -= gapF * ev; ik(f, v6, POLE_K.copy(pos[f + 1]).sub(pos[f]).setY(0).add(v5.set(0, 0, .3))); keepEnd(f + 2, q2h); keepEnd(f + 3, q2b.copy(S[f + 3])); } }
    else lift = 0;
    plant(st, sc, yaw * dt, lw, dt);
    grip[0] = grip[1] = 0;
    if (lw > .01) climb(st, lw, dt); else { bodyZ += (0 - bodyZ) * Math.min(1, dt * 10); }
    hands(st, dt);
    write(); return lift + P.y * hip; }, // P.y nese návratová hodnota (posouvá celé tělo), kosti pánve jen x a z
   get weights() { const w = k => +weight(k).toFixed(3); return {run: w('gait'), climb: w('climb'), pick: Math.max(w('harvest'), w('chop'), w('plant'), w('water')), work: Math.max(w('hammer'), w('ready')), saw: w('saw'), talk: w('talk'), sit: w('sit'), chore: w('rail') || w('crouch'), layers: layers.map(l => l.key), over: over.map(l => l.key)}; },
   get offset() { return bodyZ; }, weight, get swing() { return !!shot; }, get phase() { return phase; }, pos, S, lead: () => shot ? shot.t : 0,
  };
  const smoothW = w => w <= 0 ? 0 : w >= 1 ? 1 : smooth(w), q2h = Q(), q2b = Q(), v6 = V(), POLE_K = V(), POLE_A = V();
  function weight(k) { let s = 0, t = 0; for (const l of layers) { const w = smoothW(l.w); t += w; if (l.key === k) s = w; } return t ? s / t : 0; }

  // ---- stojná noha drží na místě: skluz bodu dotyku se sčítá do opravy, kterou dorovná IK; ve švihu oprava dozní ----
  const FT = [{f: 14, e: V(), h: V(), t: V(), ok: false}, {f: 18, e: V(), h: V(), t: V(), ok: false}], mv = V(); let px = null, pz = null;
  function plant(st, sc, dy, lw, dt) {
   const wx = px === null ? 0 : st.x - px, wz = px === null ? 0 : st.z - pz; px = st.x; pz = st.z; const jump = Math.hypot(wx, wz) > .5 || lw > .02 || st.asleep, hd = st.heading != null ? st.heading : wx || wz ? Math.atan2(wx, wz) : 0, c = Math.cos(hd), n = Math.sin(hd);
   mv.set((wx * c - wz * n) / sc, 0, (wx * n + wz * c) / sc); // posun těla v jeho vlastních osách
   for (const F of FT) { const f = F.f; HEEL.set(0, -rest[f + 2].head.y, -.055).applyQuaternion(D[f + 2]).add(pos[f + 2]); TOE.set(0, -rest[f + 3].head.y, .03).applyQuaternion(D[f + 3]).add(pos[f + 3]);
    const toe = TOE.y < HEEL.y, now = toe ? TOE : HEEL, was = toe ? F.t : F.h, clear = now.y + lift;
    if (jump || !F.ok) F.e.set(0, 0, 0); else if (clear < .022) { // kde by měl být bod, kdyby stál na zemi
     const cx = was.x - mv.x, cz = was.z - mv.z, ca = Math.cos(-dy), sa = Math.sin(-dy); v1.set(cx * ca + cz * sa, 0, -cx * sa + cz * ca); F.e.x += v1.x - now.x; F.e.z += v1.z - now.z; const leak = st.moving ? 0 : 2.5; F.e.multiplyScalar(Math.max(0, 1 - leak * dt)); const m = Math.hypot(F.e.x, F.e.z); if (m > .16) F.e.multiplyScalar(.16 / m); }
    else F.e.multiplyScalar(Math.exp(-dt * 11));
    F.h.copy(HEEL); F.t.copy(TOE); F.ok = !jump;
    if (F.e.lengthSq() > 1e-6) { v6.copy(pos[f + 2]).add(F.e); ik(f, v6, POLE_K.copy(pos[f + 1]).sub(pos[f]).setY(0).add(v5.set(0, 0, .6))); } } }

  // ---- žebřík: ruce a nohy střídavě přehmatávají po skutečných příčkách ----
  // st.ladder: {slope: vodorovně na 1 m výšky, rung: rozteč, base: výška první příčky, ahead: vzdálenost roviny žebříku před postavou v úrovni chodidel} – vše v metrech scény
  function climb(st, w, dt) {
   const sc = root.scale.x || 1, ld = st.ladder || {}, slope = ld.slope ?? .3, y = (st.y ?? (st.climbPhase || 0) * 2.96) - (ld.y0 || 0); let h = (ld.rung || .28) / sc; const skip = h < .24 ? 2 : 1; h *= skip;
   const base = ((ld.base ?? .28) + .0) / sc, Y = y / sc, gap = .4, fi = (Y - base + h * .05) / (2 * h), tilt = Math.atan(slope) * .92;
   bodyZ += (((ld.ahead ?? gap * sc) - gap * sc) - bodyZ) * Math.min(1, dt * 14);
   // trup podél žebříku, pánev se houpe nad stojnou nohu
   const sw = Math.sin(fi * 2 * Math.PI); q1.setFromAxisAngle(AX, tilt * w); for (let i = 0; i < 14; i++) S[i].premultiply(q1); q1.setFromAxisAngle(AZ, .06 * sw * w); for (let i = 0; i < 14; i++) S[i].premultiply(q1); q1.setFromAxisAngle(AX, -.35 * w); S[4].premultiply(q1); S[5].premultiply(q1);
   P.x += .035 * sw * w; P.y += (-.05 + .012 * Math.cos(fi * 4 * Math.PI) - P.y) * w; P.z += (slope * .86 + .02 - P.z) * w; lift = lift * (1 - w); fk();
   const limb = (f, a, side, hand) => { const K = Math.floor(f), u = f - K, on = .66; let k = 2 * K + a, y0, z0 = 0, g = 1; const rel = m => base + m * h - Y; if (u < on) y0 = rel(k); else { const t = smooth((u - on) / (1 - on)); y0 = rel(k) + 2 * h * t + (hand ? .04 : .07) * Math.sin(Math.PI * t); z0 = -(hand ? .09 : .13) * Math.sin(Math.PI * t); g = hand ? Math.abs(2 * t - 1) : 1; } return [side, y0, gap + slope * y0 + z0, g]; };
   const n = Math.round(1.32 / h);
   for (const [s, sg, f0, f1] of [['l', 1, .5, 0], ['r', -1, 0, .5]]) { const f = s === 'l' ? 14 : 18, h0 = s === 'l' ? 7 : 11, lf = limb(fi + f0, f0 ? 0 : 1, sg * .115, false), lh = limb(fi + f1, (f1 ? 0 : 1) + n, sg * .17, true);
    v6.set(lf[0], lf[1] + rest[f + 2].head.y + .015, lf[2] - .12); POLE_K.set(sg * .35, .25, 1); q2h.setFromAxisAngle(AX, .12); ik(f, v6, POLE_K, w); S[f + 2].slerp(q2h, w); setD(f + 2); S[f + 3].slerp(q2h, w); setD(f + 3);
    v6.set(lh[0], lh[1] - .03, lh[2] - .085); POLE_A.set(sg * .75, -.8, -.25); ik(h0, v6, POLE_A, w);
    handTo(h0 + 2, AIM.set(-sg * .12, .75, .65), KN.set(sg, 0, 0), w); grip[sg > 0 ? 0 : 1] = lh[3] * w; } }
  const AX = new T.Vector3(1, 0, 0), AZ = new T.Vector3(0, 0, 1), AIM = V(), KN = V(), mB = new T.Matrix4(), mC = new T.Matrix4(), bx = V(), by = V(), bz = V();
  // natočení dlaně: prsty míří aim, linie kloubů ukazováček→malíček míří knuckle
  function handTo(i, aim, knuckle, w) { const s = i === 9 ? 'l' : 'r'; const mk = (m, d, k) => { bx.copy(d).normalize(); bz.copy(k).addScaledVector(bx, -k.dot(bx)).normalize(); by.copy(bz).cross(bx); return m.makeBasis(bx, by, bz); };
   mk(mB, aim, knuckle); mk(mC, v1.fromArray(lib.hands[s].mid), v2.fromArray(lib.hands[s].knuckle)); q1.setFromRotationMatrix(mB.multiply(mC.transpose())); S[i].slerp(q1, w); setD(i); }

  // ---- ruce na předmětu: miska, náruč, kláda na rameni, pila, vařečka ----
  let hW = {hold: 0, bowl: 0, log: 0, saw: 0, stir: 0};
  function hands(st, dt) {
   const up = P.y * hip, go = (k, on) => { hW[k] = clamp(hW[k] + (on ? dt : -dt) / .28, 0, 1); return smooth(hW[k]); };
   const mealB = !!(st.meal && st.meal.carrying), eat = mealB && st.meal.phase === 'eat', hold = go('hold', st.hold || (mealB && !eat)); { const g = st.hold || (mealB && !eat ? BOWL : null); if (g) { const k = hW.hold < .05 ? 1 : Math.min(1, dt * 8); for (let i = 0; i < 3; i++) lastHold[i] += (g[i] - lastHold[i]) * k; lastHold[3] = g[3]; } }
   if (hold > .002) { const [hx, hy, hz, under] = lastHold; for (const [i, sg] of [[7, 1], [11, -1]]) { v6.set(sg * hx, hy + up, hz); POLE_A.set(sg * .5, -1, -.35); ik(i, v6, POLE_A, hold); handTo(i + 2, AIM.set(-sg * .45, under ? .1 : 0, 1), KN.set(under ? -sg * .9 : sg * .15, under ? .1 : -1, under ? -.4 : 0), hold * .85); grip[sg > 0 ? 0 : 1] = Math.max(grip[sg > 0 ? 0 : 1], hold * .45); } }
   const bw = go('bowl', eat); if (bw > .002) { v6.set(-.13, .97 + up, .2); POLE_A.set(-1, -.8, -.4); ik(11, v6, POLE_A, bw); handTo(13, AIM.set(.55, .1, .8), KN.set(.8, .1, -.55), bw); grip[1] = Math.max(grip[1], bw * .4); grip[0] = Math.max(grip[0], bw * .7); }
   if (lieW > .002) { const w = smooth(lieW); v6.set(.07, 1.1, .17); POLE_A.set(1, -.7, .05); ik(7, v6, POLE_A, w); handTo(9, AIM.set(-1, -.12, -.1), KN.set(-.1, -1, .1), w); }
   const log = go('log', !!st.shoulder && !st.climbing); if (log > .002) { v6.set(-.2, 1.47 + up, .31); POLE_A.set(-.9, -.6, .1); ik(11, v6, POLE_A, log); handTo(13, AIM.set(.5, .8, .1), KN.set(0, -.15, 1), log); grip[1] = Math.max(grip[1], log * .7); }
   const saw = weight('saw'); go('saw', saw > .5); if (saw > .002) { const k = Math.sin((st.sawT ?? clock) * 11) * .16; q1.setFromAxisAngle(AX, .42 * saw); q2.setFromAxisAngle(AY, (-.18 - .5 * k) * saw); for (let i = 1; i < 14; i++) S[i].premultiply(q1).premultiply(q2); q1.setFromAxisAngle(AX, -.2 * saw); S[5].premultiply(q1); fk();
    v6.set(-.12, .86 - lift, .47 + k); POLE_A.set(-.55, .1, -1); ik(11, v6, POLE_A, saw); handTo(13, AIM.set(.1, -.35, 1), KN.set(.1, -1, -.3), saw); v6.set(.2, .83 - lift, .5); POLE_A.set(1, -.3, -.4); ik(7, v6, POLE_A, saw); handTo(9, AIM.set(-.35, -.3, 1), KN.set(1, 0, .3), saw); grip[1] = Math.max(grip[1], saw); grip[0] = Math.max(grip[0], saw * .4); }
   const stir = weight('cook'); if (stir > .002) { const c = clock * 3.1; q1.setFromAxisAngle(AX, .3 * stir); for (let i = 1; i < 14; i++) S[i].premultiply(q1); q1.setFromAxisAngle(AX, .1 * stir); S[5].premultiply(q1); fk(); v6.set(-.08 + .07 * Math.cos(c), .98 - lift, .5 + .07 * Math.sin(c)); POLE_A.set(-.8, -.6, -.3); ik(11, v6, POLE_A, stir); handTo(13, AIM.set(.35, -.45, .8), KN.set(.2, -1, -.4), stir);
    v6.set(.17, .98 - lift, .16); POLE_A.set(1, -.2, -.6); ik(7, v6, POLE_A, stir * .8); grip[1] = Math.max(grip[1], stir); }
   const chop = weight('chop'); if (chop > .002) { v5.fromArray(lib.hands.r.knuckle).applyQuaternion(S[13]); v6.copy(pos[13]).addScaledVector(v5, .2).add(v4.fromArray(lib.hands.r.mid).applyQuaternion(S[13]).multiplyScalar(.02)); q2h.copy(S[13]); POLE_A.set(.8, -.9, -.2); ik(7, v6, POLE_A, chop); v1.copy(v5); handTo(9, AIM.set(-.7, -.1, .7), KN.copy(v1), chop); }
   const tool = Math.max(weight('hammer'), weight('chop'), weight('water'), weight('plant') * .6, over.some(l => l.key === 'swing') ? 1 : 0); grip[1] = Math.max(grip[1], tool); if (weight('chop') > 0) grip[0] = Math.max(grip[0], weight('chop')); grip[0] = Math.max(grip[0], weight('hammer') * .5); }
  const AY = new T.Vector3(0, 1, 0), BOWL = [.13, 1.0, .3, true]; let lastHold = [.25, .95, .34, false];

  function write() { for (let i = 0; i < N; i++) { const p = PARENT[i]; q1.copy(S[i]).multiply(AW[i]); W[i].copy(q1); if (p < 0) q2.copy(pQ); else q2.copy(W[p]).invert(); B[NAMES[i]].quaternion.copy(q2.multiply(q1)); }
   v1.copy(off[0]).addScaledVector(v2.set(P.x, 0, P.z), hip); B.pelvis.position.copy(v1.applyMatrix4(pInv)); }
  const W = qs();
  return mod; }
 const api = {create, setClips, get ready() { return !!lib; }, NAMES}; if (typeof window !== 'undefined') window.PeopleMotion = api; if (typeof module !== 'undefined') module.exports = api;
})();
