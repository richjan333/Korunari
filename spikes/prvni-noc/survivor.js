'use strict';
// Procedural animation for the skinned MakeHuman survivor (game_engine rig, art/survivor_rig.glb).
// Poses are model-space rotations (x = side axis, y = up, z = forward; the character faces +z),
// applied after the parent bone's motion and converted to local bone rotations, so the clips do
// not depend on how the exporter oriented each bone. Rotation about +x by a negative angle swings
// a hanging limb forwards; a positive angle leans the spine forwards and bends knees back.
// Základ pohybu teď dávají klipy (people-motion.js); tahle procedurální verze hraje, dokud se klipy nenačtou, a bez nich.
// trait (volitelné): {seed, slouch, arms} – osobní držení těla.
window.makeSurvivorAnimator = function (T, root, trait) {
 root.updateMatrixWorld(true);
 const inv = new T.Matrix4().copy(root.matrixWorld).invert(), bones = [], B = {};
 root.traverse(o => { if (o.isBone) { bones.push(o); B[o.name] = o; } });
 if (!B.pelvis || !B.upperarm_l || !B.thigh_l) return null;
 const m = new T.Matrix4(), tp = new T.Vector3(), ts = new T.Vector3();
 for (const b of bones) { const q = new T.Quaternion(); m.multiplyMatrices(inv, b.matrixWorld).decompose(tp, q, ts);
  b.userData.rest = {L: b.quaternion.clone(), W: q, Wi: q.clone().invert(), head: tp.clone(), pos: b.position.clone()}; }
 const head = n => B[n].userData.rest.head;
 // Rest is an A-pose: rotate each upper arm so it hangs beside the body, slightly forward.
 // The rest forearm is bent forwards, so straighten it along the hanging upper arm too.
 const down = {}, fore = {}, curl = {};
 for (const s of ['l', 'r']) { const dir = head('lowerarm_' + s).clone().sub(head('upperarm_' + s)).normalize();
  const hang = new T.Vector3(Math.sign(dir.x) * .14, -1, .05).normalize();
  down[s] = new T.Quaternion().setFromUnitVectors(dir, hang);
  const fd = head('hand_' + s).clone().sub(head('lowerarm_' + s)).normalize().applyQuaternion(down[s]);
  fore[s] = new T.Quaternion().setFromUnitVectors(fd, new T.Vector3(Math.sign(dir.x) * .08, -1, .02).normalize());
  // fingers: curl about the knuckle line (index -> pinky), in the hand's rest frame
  if (B['index_01_' + s] && B['pinky_01_' + s]) curl[s] = head('pinky_01_' + s).clone().sub(head('index_01_' + s)).normalize(); }
 const FING = /^(index|middle|ring|pinky)_0([123])_([lr])$/, THUMB = /^thumb_0([23])_([lr])$/;

 const KEYS = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'clavicle_l', 'clavicle_r', 'upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r', 'hand_l', 'hand_r', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r', 'foot_l', 'foot_r', 'ball_l', 'ball_r'];
 const zero = () => { const o = {lift: 0}; for (const k of KEYS) o[k] = [0, 0, 0]; return o; };
 const P = {idle: zero(), run: zero(), climb: zero(), pick: zero(), work: zero(), look: zero()};
 const S = Math.sin, C = Math.cos, pos = v => Math.max(0, v);

 function idle(t) { const o = P.idle, br = S(t * 1.7), sway = S(t * .45);
  o.spine_02[0] = .015 * br; o.spine_03[0] = .02 * br; o.neck_01[0] = .04;
  o.head[1] = .22 * S(t * .31) * pos(S(t * .13 + 1)); o.head[0] = .05 * S(t * .23);
  o.pelvis[2] = .025 * sway; o.spine_01[2] = -.02 * sway;
  for (const [s, k] of [['l', 1], ['r', -1]]) { o['upperarm_' + s][0] = .03 * br; o['upperarm_' + s][2] = k * .02 * br; o['lowerarm_' + s][0] = -.28; o['hand_' + s][0] = -.1; }
  o.thigh_l[0] = -.04 * sway; o.calf_l[0] = .08 + .06 * pos(sway); o.thigh_r[0] = .02; o.calf_r[0] = .06 + .06 * pos(-sway);
  o.lift = -.006 * pos(sway); return o; }

 function run(p, k) { // k = 0 walk .. 1 jog
  const o = P.run, lean = .1 + .08 * k;
  o.spine_01[0] = lean * .6; o.spine_02[0] = lean * .4; o.neck_01[0] = -lean * .55; o.head[0] = -lean * .3;
  o.pelvis[1] = .12 * S(p) * (.6 + .4 * k); o.spine_02[1] = -.16 * S(p); o.spine_03[1] = -.06 * S(p); o.head[1] = .1 * S(p);
  o.pelvis[2] = .04 * C(p);
  for (const [s, ph] of [['l', 0], ['r', Math.PI]]) { const q = p + ph, sw = S(q), fwd = C(q);
   o['thigh_' + s][0] = -(.42 + .22 * k) * sw - .08;
   o['calf_' + s][0] = .12 + (.9 + .55 * k) * Math.pow(pos(fwd * .9 + sw * .45), 1.4) + .12 * pos(-sw);
   o['foot_' + s][0] = -.25 * pos(fwd) + .3 * pos(-sw) * pos(-fwd) - .1;
   o['ball_' + s][0] = -.25 * pos(-sw) * pos(-fwd);
   o['upperarm_' + s][0] = (.34 + .22 * k) * sw + .06; o['upperarm_' + s][2] = (s === 'l' ? -1 : 1) * .06;
   o['lowerarm_' + s][0] = -(.55 + .65 * k) - .25 * pos(-sw); o['hand_' + s][0] = -.15; }
  // two bounces per stride, low point when a foot lands
  o.lift = (.012 + .03 * k) * (Math.abs(S(p)) - .55) - .015 * k; return o; }

 function climb(c) { // c: rung phase; hands on the rails in front, knees alternate
  const o = P.climb;
  o.spine_01[0] = .1; o.spine_02[0] = .05; o.neck_01[0] = -.3; o.head[0] = -.25;
  for (const [s, ph] of [['l', 0], ['r', Math.PI]]) { const v = S(c + ph), k = s === 'l' ? 1 : -1;
   o['clavicle_' + s][0] = -.12;
   o['upperarm_' + s][0] = -1.95 - .38 * v; o['upperarm_' + s][2] = -k * .05;
   o['lowerarm_' + s][0] = -.45 + .4 * v; o['hand_' + s][0] = -.25;
   o['thigh_' + s][0] = -.7 - .5 * v; o['calf_' + s][0] = 1.0 + .5 * v; o['foot_' + s][0] = -.15 - .2 * v; }
  o.lift = 0; return o; }

 function pick(t) { // reaching down to the plank pile
  const o = P.pick, b = .5 + .5 * S(t * 4.6);
  o.spine_01[0] = .42 + .08 * b; o.spine_02[0] = .32; o.spine_03[0] = .12; o.neck_01[0] = -.2; o.head[0] = -.15;
  for (const s of ['l', 'r']) { o['thigh_' + s][0] = -.75; o['calf_' + s][0] = 1.25; o['foot_' + s][0] = -.48;
   o['upperarm_' + s][0] = -.85 - .25 * b; o['upperarm_' + s][2] = (s === 'l' ? 1 : -1) * .08; o['lowerarm_' + s][0] = -.35; o['hand_' + s][0] = -.3; }
  o.lift = -.2; return o; }

 function work(t) { // kneeling, hammering a board in front of the knees
  const o = P.work, c = t * 6.5, up = .5 + .5 * S(c), hit = Math.pow(up, 1.6);
  o.spine_01[0] = .38; o.spine_02[0] = .22; o.spine_03[0] = .08; o.spine_02[1] = -.12; o.neck_01[0] = .05; o.head[0] = .18;
  o.upperarm_r[0] = -.55 - 1.25 * hit; o.upperarm_r[2] = .18; o.lowerarm_r[0] = -.35 - .9 * hit; o.hand_r[0] = .25 - .5 * hit;
  o.upperarm_l[0] = -.75; o.upperarm_l[2] = -.12; o.lowerarm_l[0] = -.55; o.hand_l[0] = -.2;
  o.thigh_l[0] = -1.35; o.calf_l[0] = 1.45; o.foot_l[0] = .05;   // left foot planted forward
  o.thigh_r[0] = -.12; o.calf_r[0] = 1.6; o.foot_r[0] = .6;     // right knee on the ground
  o.lift = -.45; return o; }

 const w = {run: 0, climb: 0, pick: 0, work: 0}, acc = zero();
 // Doplňkové vrstvy s plynulým náběhem/doběhem (dřív se zapínaly skokem): řezání pilou, drobné činnosti (chore), rozhovor, nesení.
 const layer = {saw: 0, chore: 0, talk: 0, carry: 0, eat: 0, sit: 0, floorSit: 0}; let lastChore = null, lastChorePhase = .5;
 let CURL_SIGN = 1;
 const e = new T.Euler(), qa = new T.Quaternion(), D = new Map(), I = new T.Quaternion(), tq = new T.Quaternion(), tq2 = new T.Quaternion();
 let phase = 0, lastX = null, lastZ = null, speedS = 0, clock = 0;
 const approach = (v, t, r) => v + (t - v) * Math.min(1, r);

 // drobné činnosti a gesta: přídavek k póze, společný pro klipy i procedurální animaci
 function smallActs(acc, st, wc, wi) {
  if(wc>.002&&lastChore){
   const t=Math.max(0,Math.min(1,st.chore?st.chorePhase:lastChorePhase)),a=Math.min(1,t*5,(1-t)*5)*wi*wc,q=Math.sin(t*Math.PI*4)*a;
   const arms=(l,r,el,er)=>{acc.upperarm_l[0]+=l*a;acc.upperarm_r[0]+=r*a;acc.lowerarm_l[0]+=el*a;acc.lowerarm_r[0]+=er*a;};
   switch(lastChore){
    case 'rail':arms(-.54,-.54,-.32,-.32);acc.spine_01[0]+=.34*a;acc.head[0]+=.2*a;break;
    case 'measure':arms(-.78,-.78,-.45,-.45);acc.upperarm_l[2]-=.62*a;acc.upperarm_r[2]+=.62*a;acc.head[0]+=.25*a;break;
    case 'sweep':arms(-.15,-.58,-.12,-.36);acc.upperarm_r[2]+=.67*q;acc.spine_02[0]+=.49*a;acc.spine_02[1]+=.34*q;break;
    case 'belt':arms(-.25,-.25,-1,-1);acc.upperarm_l[2]-=.42*a;acc.upperarm_r[2]+=.42*a;acc.head[0]+=.35*a;break;
    case 'stretch':arms(-2.2,-2.2,-.34,-.34);acc.upperarm_l[2]-=.32*a;acc.upperarm_r[2]+=.32*a;acc.head[0]-=.23*a;break;
    case 'watch':arms(0,-1.3,0,-1.1);acc.upperarm_r[2]+=.46*a;acc.head[1]+=.55*q;break;
    case 'hands':arms(-.62,-.62,-1.05,-1.05);acc.upperarm_l[2]+=.19*a;acc.upperarm_r[2]-=.19*a;acc.lowerarm_r[0]+=.2*q;acc.head[0]+=.24*a;break;
    case 'mark':arms(-.75,-.56,-.56,-.38);acc.spine_01[0]+=.44*a;acc.head[0]+=.47*a;acc.hand_r[2]+=.52*q;break;
    case 'listen':arms(0,-.8,0,-1.72);acc.upperarm_r[2]+=.86*a;acc.head[2]+=.26*a;break;
    case 'rest':acc.spine_01[0]+=.35*a;acc.thigh_l[0]-=.86*a;acc.thigh_r[0]-=.86*a;acc.calf_l[0]+=1.62*a;acc.calf_r[0]+=1.62*a;acc.lift-=.34*a;arms(-.32,-.32,-.56,-.56);break;
   }
  }
  if(st.gestureTime>0&&!st.climbing&&!st.moving&&!st.working){
   const t=Math.max(0,Math.min(1,1-st.gestureTime/2.1)),a=Math.sin(Math.PI*t)**2;
   if(st.gesture==='point'){acc.upperarm_r[0]-=a*.86;acc.upperarm_r[2]+=a*.48;acc.lowerarm_r[0]-=a*.26;acc.head[1]+=a*.28;}
   else if(st.gesture==='uneasy'){acc.upperarm_l[0]-=a*.35;acc.lowerarm_l[0]-=a*.65;acc.head[0]+=a*.28;acc.spine_02[0]+=a*.19;}
   else acc.head[0]+=a*.24*Math.sin(t*4*Math.PI);
  }
 }
 // st: {x, y, z, moving, climbing (0..1), climbPhase, harvesting, working, dt}
 function update(st) {
  const dt = st.dt; clock += dt;
  let d = 0; if (lastX !== null && !st.climbing) d = Math.hypot(st.x - lastX, st.z - lastZ); lastX = st.x; lastZ = st.z;
  speedS = approach(speedS, d / Math.max(dt, 1e-3), dt * 8);
  if (d > 2) d = 0; // teleports (restart, climb end)
  phase += d / 2.15 * Math.PI * 2;
  const tw = {run: st.moving && !st.climbing ? 1 : 0, climb: st.climbing ? 1 : 0, pick: st.harvesting ? 1 : 0, work: st.working ? 1 : 0};
  for (const k in w) w[k] = approach(w[k], tw[k], dt * (k === 'run' ? 9 : 6));
  const k = Math.min(1, speedS / 3.2);
  idle(clock); run(phase, k); climb(st.climbPhase || 0); pick(clock); work(clock);
  const wi = Math.max(0, 1 - w.run - w.climb - w.pick - w.work), sum = wi + w.run + w.climb + w.pick + w.work;
  for (const key of KEYS) for (let i = 0; i < 3; i++) acc[key][i] = (P.idle[key][i] * wi + P.run[key][i] * w.run + P.climb[key][i] * w.climb + P.pick[key][i] * w.pick + P.work[key][i] * w.work) / sum;
  acc.lift = (P.idle.lift * wi + P.run.lift * w.run + P.climb.lift * w.climb + P.pick.lift * w.pick + P.work.lift * w.work) / sum;
  if (st.pose) st.pose(acc, clock); // volitelná úprava pózy (např. zombie s rukama před sebou)
  const still = !st.moving && !st.climbing, ease = (k, on, rate) => { layer[k] = approach(layer[k], on ? 1 : 0, dt * rate); return layer[k]; };
  if (st.chore && still) { lastChore = st.chore; lastChorePhase = st.chorePhase; }
  const ws = ease('saw', st.sawing && !st.climbing, 5), wc = ease('chore', !!st.chore && still, 4), wt = ease('talk', !!st.talking && still && !st.working, 5), wy = ease('carry', !!(st.carrying || (st.meal && st.meal.carrying)) && !st.climbing, 6);
  const eating = st.meal && st.meal.phase === 'eat' && still;
  const we = ease('eat', eating, 5), seat = ease('sit', eating && !st.meal.standing, 5);
  if (seat > .002) { for (const s of ['l','r']) { acc['thigh_'+s][0] += (-1.45 - acc['thigh_'+s][0]) * seat; acc['calf_'+s][0] += (1.5 - acc['calf_'+s][0]) * seat; acc['foot_'+s][0] -= .1 * seat; } acc.lift -= .43 * seat; }
  // Posez na podlaze, ne jídlo na stoličce: pánev nízko, kolena před tělem, podrážky u podlahy.
  // Rozběh ani leh si zbytkovou polohu pánve nesmějí přičíst ke své animaci.
  if (!still || st.pose) layer.floorSit = 0;
  const floor = ease('floorSit', st.floorSit && still && !st.pose, 9);
  if (floor > .002) {
   const aim = (bone, axis, angle) => { const a = acc[bone]; a[axis] += (angle - a[axis]) * floor; };
   acc.lift += (-.85 - acc.lift) * floor;
   aim('pelvis', 2, 0); aim('spine_01', 0, -.06); aim('spine_01', 2, 0);
   for (const [s, sign] of [['l', 1], ['r', -1]]) {
    aim('thigh_'+s, 0, -1.98); aim('calf_'+s, 0, .94); aim('foot_'+s, 0, .98);
    aim('upperarm_'+s, 0, -.30); aim('upperarm_'+s, 2, sign * .10); aim('lowerarm_'+s, 0, -.37);
   }
  }
  if (we > .002) { const bite = .5 + .5 * Math.sin(clock * 4); acc.upperarm_r[0] -= (.65 + .45 * bite) * we; acc.lowerarm_r[0] -= (1 + .6 * bite) * we; acc.head[0] += .15 * we; }
  if(ws>.002){const a=Math.sin(clock*8);acc.spine_02[0]+=.32*ws;acc.spine_02[1]+=.14*a*ws;acc.upperarm_r[0]-=(.8+.42*a)*ws;acc.lowerarm_r[0]-=(.53-.29*a)*ws;acc.upperarm_l[0]-=.58*ws;acc.lowerarm_l[0]-=.42*ws;}
  // nesení (Marta nese postel, …): obě paže před tělem, lokty pokrčené, trup se mírně zaklání proti váze
  if(wy>.002){acc.upperarm_l[0]-=.95*wy;acc.upperarm_r[0]-=.95*wy;acc.lowerarm_l[0]-=.85*wy;acc.lowerarm_r[0]-=.85*wy;acc.upperarm_l[2]+=.12*wy;acc.upperarm_r[2]-=.12*wy;acc.spine_02[0]-=.12*wy;acc.head[0]+=.06*wy;}
  // rozhovor: střídavá gesta rukou a kývání hlavou, jen když postava stojí a opravdu mluví (otevřený dialog)
  if(wt>.002){const g=Math.sin(clock*2.3),h=Math.sin(clock*3.1+1.2),nod=Math.sin(clock*4.2)*.5+.5;acc.upperarm_r[0]-=(.38+.22*Math.max(0,g))*wt;acc.lowerarm_r[0]-=(.62+.3*Math.max(0,g))*wt;acc.upperarm_r[2]+=.16*wt;
   acc.upperarm_l[0]-=(.18+.16*Math.max(0,h))*wt;acc.lowerarm_l[0]-=(.35+.25*Math.max(0,h))*wt;acc.head[0]+=.08*nod*wt;acc.head[1]+=.1*g*wt;acc.spine_02[1]+=.05*h*wt;}
  smallActs(acc, st, wc, wi);
  D.clear();
  for (const b of bones) {
   const r = b.userData.rest, parentD = D.get(b.parent) || I, a = acc[b.name];
   let add = null;
   if (a) { e.set(a[0], a[1], a[2], 'YXZ'); qa.setFromEuler(e); add = qa; }
   if (b.name === 'upperarm_l' || b.name === 'upperarm_r') { tq2.copy(add || I).multiply(down[b.name.slice(-1)]); add = tq2; }
   else if (b.name === 'lowerarm_l' || b.name === 'lowerarm_r') { tq2.copy(add || I).multiply(fore[b.name.slice(-1)]); add = tq2; }
   const fm = !add && (FING.exec(b.name) || THUMB.exec(b.name));
   if (fm) { // relaxed fingers, a bit more closed when gripping (climb, pick, work)
    const side = fm[fm.length - 1], ax = curl[side]; if (!ax) { b.quaternion.copy(r.L); D.set(b, parentD); continue; }
    const grip = Math.min(1, w.climb + w.pick + w.work), seg = fm.length === 4 ? +fm[2] : 2;
    const ang = (fm.length === 4 ? (.32 + .5 * grip) * (seg === 1 ? .8 : 1.1) : .25 + .3 * grip) * (side === 'l' ? 1 : -1) * CURL_SIGN;
    qa.setFromAxisAngle(ax, ang); // rest-frame rotation: D_b = D_parent * qa
    b.quaternion.copy(r.L).multiply(r.Wi.clone().multiply(qa).multiply(r.W)); D.set(b, parentD.clone().multiply(qa)); continue; }
   if (!add) { b.quaternion.copy(r.L); D.set(b, parentD); continue; }
   const Db = add.clone().multiply(parentD);
   // C = Dp^-1 * add * Dp, then local = L_rest * (W^-1 C W)
   tq.copy(parentD).invert().multiply(add).multiply(parentD);
   b.quaternion.copy(r.L).multiply(r.Wi.clone().multiply(tq).multiply(r.W));
   D.set(b, Db);
  }
  return acc.lift;
 }
 // ---- nástroje v pravé ruce: násada leží podél kloubů, hlava nástroje na straně palce ----
 const motion = window.PeopleMotion ? window.PeopleMotion.create(T, root, B, trait) : null, tools = {}, toolG = new T.Group();
 const std = (c, r, m = 0) => { const x = new T.MeshStandardMaterial({color: c, roughness: r, metalness: m}); x.color.convertSRGBToLinear(); return x; };
 const wood = std(0x8a6238, .8), steel = std(0x74787a, .42, .65), dull = std(0x4a4d4e, .6, .5), tin = std(0x6f8272, .5, .45);
 if (B.hand_r) { const h = B.hand_r.userData.rest, s0 = new T.Vector3().setFromMatrixScale(root.matrixWorld).x / Math.max(1e-6, new T.Vector3().setFromMatrixScale(B.hand_r.matrixWorld).x);
  if (curl.r && B.middle_01_r) { const d = head('middle_01_r').clone().sub(h.head).normalize(), y = curl.r.clone().negate(), palm = curl.r.clone().cross(d).negate().normalize(); y.addScaledVector(palm, -y.dot(palm)).normalize();
   const z = palm.clone(), x = y.clone().cross(z), m3 = new T.Matrix4().makeBasis(x, y, z), at = d.multiplyScalar(.088).addScaledVector(palm, .034);
   toolG.quaternion.copy(h.Wi).multiply(new T.Quaternion().setFromRotationMatrix(m3)); toolG.position.copy(at.applyQuaternion(h.Wi)).multiplyScalar(s0); }
  toolG.scale.setScalar(s0); B.hand_r.add(toolG); }
 function tool(name) { if (tools[name]) return tools[name]; const g = tools[name] = new T.Group(), put = (geo, m, x, y, z, rx = 0, rz = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = true; g.add(o); return o; }; g.name = 'tool-' + name; toolG.add(g);
  if (name === 'hammer') { put(new T.CylinderGeometry(.013, .017, .32, 8), wood, 0, .08, 0); put(new T.BoxGeometry(.036, .036, .085), steel, 0, .235, .016); put(new T.CylinderGeometry(.021, .021, .03, 10), steel, 0, .235, .066, Math.PI / 2); put(new T.ConeGeometry(.02, .06, 4), dull, 0, .235, -.05, -Math.PI / 2); }
  else if (name === 'axe') { put(new T.CylinderGeometry(.014, .018, .8, 8), wood, 0, .21, 0); const sh = new T.Shape(); sh.moveTo(-.035, -.035); sh.lineTo(.05, -.04); sh.quadraticCurveTo(.1, -.055, .135, -.095); sh.quadraticCurveTo(.155, 0, .135, .075); sh.quadraticCurveTo(.08, .04, -.035, .035); const b = put(new T.ExtrudeGeometry(sh, {depth: .024, bevelEnabled: true, bevelSize: .004, bevelThickness: .004, bevelSegments: 1}), steel, .012, .55, 0); b.rotation.y = -Math.PI / 2; }
  else if (name === 'club') { put(new T.CylinderGeometry(.036, .017, .74, 9), wood, 0, .25, 0); for (let k = 0; k < 3; k++) put(new T.TorusGeometry(.031 + k * .002, .006, 5, 12), dull, 0, .42 + k * .06, 0, Math.PI / 2); put(new T.CylinderGeometry(.021, .021, .13, 8), dull, 0, 0, 0); }
  else if (name === 'spoon') { put(new T.CylinderGeometry(.009, .011, .34, 7), wood, 0, -.12, 0); put(new T.SphereGeometry(.034, 10, 8), wood, 0, -.3, 0).scale.set(1, 1.3, .5); }
  else if (name === 'can') { put(new T.TorusGeometry(.075, .008, 6, 16, Math.PI), dull, 0, 0, .0).rotation.set(0, Math.PI / 2, Math.PI / 2); put(new T.CylinderGeometry(.085, .1, .2, 14), tin, 0, 0, .16, Math.PI / 2); put(new T.CylinderGeometry(.012, .02, .26, 8), tin, 0, .17, .2, .5); put(new T.CylinderGeometry(.036, .016, .05, 10), tin, 0, .3, .265, .5); }
  if (name !== 'club') g.rotation.y = -Math.PI / 2; // úder míří ve směru prstů
  return g; }
 function showTool(name) { if (name) tool(name); for (const k in tools) tools[k].visible = k === name; toolG.visible = !!name; }
 const sway = {l: 0, r: 0};
 const shown = {l: -1, r: -1, still: false}; function fingers() { const settled = !['l', 'r'].some((k, i) => Math.abs(motion.grip[i] - shown[k]) > .004 || Math.abs(motion.grip[i] - sway[k]) > .004); if (settled && shown.still) return; shown.still = settled; shown.l = motion.grip[0]; shown.r = motion.grip[1]; // prsty se počítají, jen když se sevření mění
  for (const b of bones) { const fm = FING.exec(b.name) || THUMB.exec(b.name); if (!fm) continue; const side = fm[fm.length - 1], ax = curl[side], r = b.userData.rest; if (!ax) continue;
   const want = motion.grip[side === 'l' ? 0 : 1], seg = fm.length === 4 ? +fm[2] : 2, g = sway[side], loose = fm.length === 4 ? {index: .2, middle: .28, ring: .36, pinky: .42}[fm[1]] : 0; if (b.name.startsWith('index_01')) sway[side] += (want - g) * .2;
   qa.setFromAxisAngle(ax, (fm.length === 4 ? (loose + (1.12 - loose) * g) * (seg === 1 ? .85 : 1.15) : .2 + .45 * g) * (side === 'l' ? 1 : -1)); b.quaternion.copy(r.L).multiply(tq.copy(r.Wi).multiply(qa).multiply(r.W)); } }
 // A small wooden bowl, kept in front of the torso while the meal is carried.
 const bowl = new T.Group(); bowl.name = 'meal-bowl';
 const bowlMesh = new T.Mesh(new T.CylinderGeometry(.13, .075, .085, 16, 1, true), new T.MeshStandardMaterial({color: 0x8b6038, roughness: .9, side: T.DoubleSide}));
 const food = new T.Mesh(new T.CircleGeometry(.115, 16), new T.MeshStandardMaterial({color: 0xb29a64, roughness: 1})); food.rotation.x = -Math.PI / 2; food.position.y = .035; bowl.add(bowlMesh, food); bowl.position.set(0, 1.03, .32); bowl.visible = false; root.add(bowl);
 let mode = 'legacy', extra = null; const passed = {}, clean = {}; for (const k of ['pose', 'act', 'swing', 'hold', 'shoulder', 'ladder', 'heading', 'near', 'zombie', 'asleep', 'nopack', 'meal', 'sawing', 'chore', 'talking', 'carrying', 'armed', 'gesture', 'gestureTime', 'y', 'working', 'harvesting']) clean[k] = undefined;
 const additive = a => smallActs(a, extra, layer.chore, 1);
 function step(st) {
  if (motion && window.PeopleMotion.ready) { const still = !st.moving && !st.climbing, act = !!st.chore && still && !(st.chore === 'rest' || st.chore === 'rail') && !st.act; if (act) { lastChore = st.chore; lastChorePhase = st.chorePhase; }
   layer.chore = approach(layer.chore, act ? 1 : 0, st.dt * 5); extra = st; st = Object.assign(passed, clean, st, {busyHands: !!st.chore, additive}); }
  const l = motion ? motion.update(st) : null; bowl.visible = !!(st.meal && st.meal.carrying);
  if (l === null) { const v = update(st); showTool(w.work > .5 ? 'hammer' : null); return v; }
  mode = 'clips'; if (root.userData.pack) root.userData.pack.visible = !(st.asleep || st.nopack); fingers(); const W = motion.weight; { const e = st.meal && st.meal.phase === 'eat', k = Math.min(1, st.dt * 7); bowl.position.x += ((e ? -.07 : 0) - bowl.position.x) * k; bowl.position.y += ((e ? 1.04 : 1.03) - bowl.position.y) * k; bowl.position.z += ((e ? .27 : .32) - bowl.position.z) * k; }
  showTool(motion.swing || st.armed ? 'club' : W('hammer') > .5 ? 'hammer' : W('chop') > .5 ? 'axe' : W('cook') > .5 ? 'spoon' : W('water') > .5 ? 'can' : null); return l; }
 return {update: step, tool, setCurlSign(v) { CURL_SIGN = v; }, get offset() { return mode === 'clips' ? motion.offset : 0; }, get motion() { return mode === 'clips' ? motion : null; }, get weights() { return mode === 'clips' ? motion.weights : {...w, ...layer, chore: layer.chore, choreName: lastChore}; }};
};
