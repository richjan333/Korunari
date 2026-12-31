'use strict';
// Second day/night set pieces: deadwood logs, fire pit, sawhorse with a log stock, potato bed,
// Marta (second survivor, skinned MPFB rig) and her small higher platform with bed and roof, rain.
// Everything is driven by the game state from platform.js (s.d2 = day-two state).
window.makeDay2Scene = function (ctx) {
 const {T, scene, box, beamBetween, boards, beam, rung, iron, col, barkMat, decal, shadeTex, plan, TX, TZ, obstacles, occluders, assets, rand} = ctx;
 const P = plan.day2, rr = (a, b) => a + (b - a) * rand();
 const root = new T.Group(); root.visible = false; scene.add(root);
 const logMat = barkMat.clone(); logMat.vertexColors = false; logMat.color = col(0x8a7a66);
 const cutMat = new T.MeshStandardMaterial({color: col(0xc9a77a), roughness: .9});
 const logGeo = new T.CylinderGeometry(.13, .15, 1.6, 12); logGeo.rotateZ(Math.PI / 2);
 function logMesh(g, x, y, z, yaw, len = 1, r = 1) { const m = new T.Mesh(logGeo, [logMat, cutMat, cutMat]); m.position.set(x, y, z); m.rotation.y = yaw; m.scale.set(len, r, r); m.castShadow = m.receiveShadow = true; g.add(m); return m; }
 // CylinderGeometry groups: 0 side, 1 top cap, 2 bottom cap
 // ---------- deadwood: fallen trunks cut into logs ----------
 const deadwood = P.logs.map(([x, , z], i) => { const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = rr(0, 3.1); root.add(g);
  const logs = []; for (let k = 0; k < P.perPile; k++) logs.push(logMesh(g, (k % 2 - .5) * .3, .14 + Math.floor(k / 2) * .24, (k % 2) * .04, rr(-.12, .12), rr(.85, 1.05)));
  // the rotten stump end they were cut from
  logMesh(g, 0, .2, -.6, .05, 1.9, 1.35).material = [logMat, new T.MeshStandardMaterial({color: col(0x6e5a44), roughness: 1}), logMat];
  decal(x, z, 2.4, 1.8, .45); obstacles.push({x: x - .6 * Math.sin(g.rotation.y), z: z - .6 * Math.cos(g.rotation.y), r: .35, lv: 0, d2: true}); /* pařez: lokální (0, -.6) otočený o yaw */ return logs; });
 // ---------- fire pit: stone ring, logs, flames, light ----------
 // oheň je nahoře na plošině – v železném koši na nožkách, aby nechytla prkna
 const basket = new T.Group(); basket.position.set(...P.fire); root.add(basket);
 { const bowl = new T.Mesh(new T.CylinderGeometry(.36, .22, .26, 18, 1, true), new T.MeshStandardMaterial({color: col(0x3a332e), metalness: .6, roughness: .55, side: T.DoubleSide})); bowl.position.y = .34; bowl.castShadow = true; basket.add(bowl);
  const bot = new T.Mesh(new T.CircleGeometry(.22, 16), bowl.material); bot.rotation.x = -Math.PI / 2; bot.position.y = .215; basket.add(bot);
  for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283; beamBetween(basket, [Math.cos(a) * .2, .22, Math.sin(a) * .2], [Math.cos(a) * .3, 0, Math.sin(a) * .3], .03, .03, iron); }
  const plate = new T.Mesh(new T.CircleGeometry(.48, 20), new T.MeshStandardMaterial({color: col(0x55504a), roughness: .9})); plate.rotation.x = -Math.PI / 2; plate.position.y = .012; plate.receiveShadow = true; basket.add(plate); }
 const fire = new T.Group(); fire.position.set(P.fire[0], P.fire[1] + .24, P.fire[2]); root.add(fire);
 const fireLogs = [0, 1, 2, 3].map(i => { const m = logMesh(fire, 0, .1, 0, i * .8, .2, .4); m.rotation.z = .35; m.position.set(Math.cos(i * .8 + 1) * .12, .1, Math.sin(i * .8 + 1) * .12); return m; });
 const ash = new T.Mesh(new T.CircleGeometry(.24, 20), new T.MeshStandardMaterial({color: col(0x2a2622), roughness: 1})); ash.rotation.x = -Math.PI / 2; ash.position.y = .012; fire.add(ash);
 const flameTex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'); const r = g.createRadialGradient(32, 92, 2, 32, 80, 60); r.addColorStop(0, 'rgba(255,250,210,1)'); r.addColorStop(.25, 'rgba(255,190,80,.9)'); r.addColorStop(.6, 'rgba(230,90,30,.45)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.beginPath(); g.ellipse(32, 80, 26, 48, 0, 0, 6.3); g.fill(); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t; })();
 const flames = [0, 1, 2, 3, 4].map(i => { const f = new T.Sprite(new T.SpriteMaterial({map: flameTex, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false})); f.position.set(rr(-.1, .1), .35, rr(-.1, .1)); f.userData.ph = i * 1.7; fire.add(f); return f; });
 const fireLight = new T.PointLight(col(0xff9a4a), 0, 9, 1.6); fireLight.position.set(0, .7, 0); fire.add(fireLight);
 const atmosphere = window.Atmosphere ? window.Atmosphere.create({T, scene, col, fireLight, firePos: P.fire}) : null; // denní doba, mlha, oheň se stínem
 const smokeTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(200,196,186,.55)'); r.addColorStop(1, 'rgba(200,196,186,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new T.CanvasTexture(c); return t; })();
 const smoke = Array.from({length: 14}, (_, i) => { const s = new T.Sprite(new T.SpriteMaterial({map: smokeTex, transparent: true, depthWrite: false, opacity: 0})); s.userData.t = i / 14; fire.add(s); return s; });
 const fireObs = {x: P.fire[0], z: P.fire[2], r: .36, lv: 1, d2: true}; obstacles.push(fireObs);
 // ---------- sawhorse + log stock ----------
 const saw = new T.Group(); saw.position.set(...P.saw); saw.rotation.y = Math.PI / 2; root.add(saw);
 const sawFrame = new T.Group(); saw.add(sawFrame);
 for (const sx of [-.45, .45]) for (const sz of [-1, 1]) beamBetween(sawFrame, [sx, 0, sz * .28], [sx, .72, sz * .04], .06, .06, beam);
 box(sawFrame, 0, .74, 0, 1.05, .09, .12, beam);
 const sawLog = logMesh(saw, 0, .86, 0, 0, .75, .8);
 const bladeMat = new T.MeshStandardMaterial({color: col(0x9aa0a4), metalness: .7, roughness: .35});
 const sawBlade = new T.Group(); box(sawBlade, 0, 0, 0, .55, .08, .005, bladeMat, false); box(sawBlade, -.33, .02, 0, .14, .05, .03, beam); sawBlade.position.set(.1, 1.02, .02); saw.add(sawBlade);
 const stock = new T.Group(); stock.position.set(P.saw[0] + .02, P.saw[1], P.saw[2] - .88); root.add(stock);
 const stockLogs = Array.from({length: 6}, (_, k) => logMesh(stock, (k % 3 - 1) * .26, .14 + Math.floor(k / 3) * .25, 0, Math.PI / 2 + rr(-.08, .08), .42));
 const plankStack = new T.Group(); plankStack.position.set(P.saw[0] + .14, P.saw[1], P.saw[2] + 1.05); plankStack.rotation.y = 0; root.add(plankStack);
 const stackPlanks = Array.from({length: 12}, (_, k) => box(plankStack, (k % 2 - .5) * .29, .03 + Math.floor(k / 2) * .06, 0, .26, .05, .8, boards[k % boards.length]));
 const sawObs = {x: P.saw[0], z: P.saw[2], r: .42, lv: 1, d2: true, need: 'saw'}; obstacles.push(sawObs);
 const SAW0 = P.saw.slice(); // výchozí poloha kozlíku (staré rozmístění zásob)
 // ---------- potato bed ----------
 const BL=window.BaseLayout, gardenPos=BL.decks.garden.planter; // záhonek stojí na pěstební plošině
 const bed = new T.Group(); bed.position.set(...gardenPos); root.add(bed);
 const [gw, gd] = P.gardenSize;
 for (const [x, z, w, d] of [[0, -gd / 2, gw, .06], [0, gd / 2, gw, .06], [-gw / 2, 0, .06, gd], [gw / 2, 0, .06, gd]]) box(bed, x, .14, z, w + .06, .28, d + .06, boards[2]);
 const soilMat = new T.MeshStandardMaterial({color: col(0x3b2a1e), roughness: 1});
 const soil = box(bed, 0, .13, 0, gw - .04, .12, gd - .04, soilMat);
 const furrows = []; for (let r = 0; r < 3; r++) furrows.push(box(bed, 0, .2, (r - 1) * gd * .3, gw - .2, .05, .14, soilMat));
 const leafMat = new T.MeshStandardMaterial({color: col(0x4d7a2e), roughness: .8, side: T.DoubleSide});
 const leafGeo = new T.SphereGeometry(.1, 7, 5); leafGeo.scale(1, .55, 1);
 const plants = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { const p = new T.Group(); p.position.set((c - 1.5) * gw * .22, .2, (r - 1) * gd * .3);
  for (let k = 0; k < 5; k++) { const l = new T.Mesh(leafGeo, leafMat); const a = k * 1.256; l.position.set(Math.cos(a) * .07, .06 + (k % 2) * .05, Math.sin(a) * .07); l.rotation.set(rand() * .6, a, rand() * .5); l.castShadow = true; p.add(l); }
  p.scale.setScalar(.001); bed.add(p); plants.push(p); }
 const potatoMat = new T.MeshStandardMaterial({color: col(0xb48a56), roughness: .85});
 const potatoes = plants.map(p => { const m = new T.Mesh(new T.SphereGeometry(.05, 8, 6), potatoMat); m.scale.set(1.2, .9, 1); m.position.copy(p.position).setY(.24); m.visible = false; m.castShadow = true; bed.add(m); return m; });
 const planterObstacles=[-.25,.25].map(dx=>({dx,x:gardenPos[0]+dx,z:gardenPos[2],r:.24,lv:BL.decks.garden.level,d2:true,need:'garden'})); obstacles.push(...planterObstacles);
 // ---------- Marta's small platform higher on the trunk, ladder from the first deck ----------
 const hut = new T.Group(); root.add(hut);
 const H = P.deck2.y, [x0, z0, x1, z1] = P.deck2.rect;
 const deck2 = new T.Group(); hut.add(deck2);
 for (let i = 0; i < 7; i++) { const z = z0 + (i + .5) * (z1 - z0) / 7; const b = box(deck2, (x0 + x1) / 2 + rr(-.03, .03), H - .03, z, x1 - x0 + rr(0, .08), .055, (z1 - z0) / 7 - .02, boards[i % boards.length]); occluders.push(b); }
 for (const x of [x0 + .1, x1 - .1]) box(deck2, x, H - .14, (z0 + z1) / 2, .12, .15, z1 - z0, beam);
 // braces down to the trunk
 for (const [px, pz] of [[x0 + .1, z1 - .1], [x0 + .1, z0 + .1], [x1 - .1, z1 - .1]]) { const a = Math.atan2(pz - TZ, px - TX); beamBetween(deck2, [TX + Math.cos(a) * .42, H - 1.35, TZ + Math.sin(a) * .42], [px, H - .2, pz], .08, .08, beam); }
 for (const [px, pz] of [[x0 + .05, z1 - .05], [x0 + .05, z0 + .05]]) box(deck2, px, H + .4, pz, .06, .8, .06, beam);
 box(deck2, x0 + .05, H + .78, (z0 + z1) / 2, .05, .05, z1 - z0, beam); box(deck2, (x0 + x1) / 2, H + .78, z1 - .05, x1 - x0, .05, .05, beam);
 // útulnost Martina obydlí (bez kolizí, nic neblokuje): tkaný koberec v nové severozápadní části, lucerna na rohovém sloupku, svazek bylin na zábradlí
 { const rugM = new T.MeshStandardMaterial({color: col(0x8c4a32), roughness: 1}), rugB = new T.MeshStandardMaterial({color: col(0xc99a5a), roughness: 1});
  box(deck2, x0 + 1.05, H + .006, z0 + .95, 1.3, .012, .95, rugM); for (const dz of [-.36, .36]) box(deck2, x0 + 1.05, H + .013, z0 + .95 + dz, 1.22, .006, .07, rugB);
  const lamp = new T.Group(); lamp.position.set(x0 + .14, H + .74, z0 + .14); deck2.add(lamp); box(lamp, 0, 0, 0, .14, .16, .14, iron);
  const glow = new T.Mesh(new T.BoxGeometry(.09, .11, .09), new T.MeshBasicMaterial({color: col(0xffc46a), fog: false})); lamp.add(glow);
  for (let k = 0; k < 3; k++) { const hb = box(deck2, x0 + .07, H + .62 - k * .05, z0 + .7 + k * .09, .05, .22, .05, new T.MeshStandardMaterial({color: col([0x6d7d3a, 0x8a8a4a, 0x7a5a3a][k]), roughness: 1})); hb.rotation.x = .25; } }
 const [la, lb] = P.deck2.ladder;
 const ladder2 = new T.Group(); hut.add(ladder2);
 for (const s of [-1, 1]) beamBetween(ladder2, [la[0], la[1], la[2] + s * .22], [lb[0], lb[1] + .45, lb[2] + s * .2], .06, .045, beam);
 for (let i = 1; i < 8; i++) { const f = i / 8, r = new T.Mesh(new T.CylinderGeometry(.024, .024, .46, 7), rung); r.rotation.x = Math.PI / 2; r.position.set(la[0] + (lb[0] - la[0]) * f, la[1] + (lb[1] + .45 - la[1]) * f, la[2] + (lb[2] - la[2]) * f); r.castShadow = true; ladder2.add(r); }
const martaStairs = new T.Group(); hut.add(martaStairs);
{ const dx=lb[0]-la[0],dz=lb[2]-la[2],len=Math.hypot(dx,dz),sx=-dz/len,sz=dx/len;
 for(let i=1;i<=8;i++){const f=i/9;
  box(martaStairs,la[0]+dx*f,la[1]+(lb[1]-la[1])*f-.035,la[2]+dz*f,.72,.07,.17,boards[i%boards.length]).rotation.y=Math.atan2(dx,dz);}
 for(const side of [-.35,.35]){const pt=(p,y)=>[p[0]+sx*side,p[1]+y,p[2]+sz*side];
  beamBetween(martaStairs,pt(la,-.12),pt(lb,-.12),.065,.09,beam);
  beamBetween(martaStairs,pt(la,.65),pt(lb,.65),.055,.06,beam);
  for(const p of [la,lb])beamBetween(martaStairs,pt(p,-.12),pt(p,.65),.055,.055,beam);}}
 // bed: plank frame + mattress of moss + blanket
 const bedG = new T.Group(); bedG.position.set(x0 + .48, H, (z0 + z1) / 2 - .05); hut.add(bedG);
 box(bedG, 0, .1, 0, .8, .08, 1.75, boards[1]); for (const [x, z] of [[-.36, -.8], [.36, -.8], [-.36, .8], [.36, .8]]) box(bedG, x, .05, z, .07, .1, .07, beam);
 box(bedG, 0, .17, 0, .7, .07, 1.65, new T.MeshStandardMaterial({color: col(0x5c6b3a), roughness: 1}));
 box(bedG, 0, .22, .2, .74, .05, 1.1, new T.MeshStandardMaterial({color: col(0x8a3b2c), roughness: .95}));
 // roof: slanted boards on two posts
 const roof = new T.Group(); hut.add(roof);
 for (const [px, pz] of [[x1 - .1, z0 + .1], [x1 - .1, z1 - .1]]) box(roof, px, H + .85, pz, .08, 1.7, .08, beam);
 for (const [px, pz] of [[x0 + .1, z0 + .1], [x0 + .1, z1 - .1]]) box(roof, px, H + .6, pz, .08, 1.2, .08, beam);
 { const n = 6, a = Math.atan2(.5, x1 - x0), len = Math.hypot(x1 - x0 + .3, .5);
  for (let i = 0; i < n; i++) { const z = z0 - .1 + (i + .5) * (z1 - z0 + .2) / n, b = box(roof, (x0 + x1) / 2, H + 1.45, z, len, .045, (z1 - z0 + .2) / n - .015, boards[(i + 3) % boards.length]); b.rotation.z = a; occluders.push(b); } }
 // ---------- Marta ----------
 // Šablona postavy pro členy komunity: panenská kopie Martina rigu (klonování skinu po kostech) – musí vzniknout dřív než animátor Marty.
 function cloneSkinned(src) { const dst = src.clone(true), sb = {}, db = {}, sm = [], dm = [];
  src.traverse(o => { if (o.isBone) sb[o.name] = o; if (o.isSkinnedMesh) sm.push(o); }); dst.traverse(o => { if (o.isBone) db[o.name] = o; if (o.isSkinnedMesh) dm.push(o); });
  dm.forEach((m, i) => { const sk = sm[i].skeleton; m.skeleton = new T.Skeleton(sk.bones.map(b => db[b.name] || b), sk.boneInverses); m.bind(m.skeleton, sm[i].bindMatrix); });
  return dst; }
 const oldLook = new URLSearchParams(location.search).get('modely') === 'v1', tmplHead = 1.424; let personTmpl = null; try { if (assets && assets.marta && window.makeSurvivorAnimator) personTmpl = cloneSkinned(assets.marta); } catch (e) { console.warn('Šablona postav komunity selhala', e); personTmpl = null; }
 const marta = new T.Group(), mBody = new T.Group(); marta.add(mBody); root.add(marta); let mAnim = null;
 if (assets && assets.marta && window.makeSurvivorAnimator) { const g = assets.marta; g.scale.setScalar(.86); mBody.add(g); g.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; } }); if (window.PeopleLook) window.PeopleLook.dress(T, g, {}); mAnim = window.makeSurvivorAnimator(T, g, {seed: .21, slouch: .01, arms: .01}); }
 if (!mAnim) { const m = new T.Mesh(new T.CapsuleGeometry ? new T.CapsuleGeometry(.2, 1, 4, 8) : new T.CylinderGeometry(.2, .2, 1.4, 10), new T.MeshStandardMaterial({color: col(0x4c5a66)})); m.position.y = .75; mBody.add(m); }
 const mShadow = new T.Mesh(new T.PlaneGeometry(.9, .75), new T.MeshBasicMaterial({map: shadeTex, transparent: true, opacity: .65, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, fog: false})); mShadow.rotation.x = -Math.PI / 2; root.add(mShadow);
 // ---------- rain ----------
 const rain = (() => { const n = 1600, g = new T.BufferGeometry(), v = new Float32Array(n * 6); for (let i = 0; i < n; i++) { const j = i >> 1, up = i & 1; if (!up) { v.set([rr(-14, 14), rr(0, 7), rr(-12, 12)], i * 6); const L = rr(.3, .75); v.set([v[i * 6] - .14 * L, v[i * 6 + 1] - L, v[i * 6 + 2] - .05 * L], i * 6 + 3); } else for (let q = 0; q < 6; q++) v[i * 6 + q] = v[j * 12 + q] + (q % 3 === 1 ? 7 : 0); } // druhá polovina = kopie o 7 m výš, pád se opakuje bez poskoku
  g.setAttribute('position', new T.BufferAttribute(v, 3)); const m = new T.LineSegments(g, new T.LineBasicMaterial({color: col(0xa8b8c8), transparent: true, opacity: 0, depthWrite: false, fog: false})); m.frustumCulled = false; scene.add(m); return m; })();

 // ---------- lidé z komunity: příchozí a členové (platform.js dodává seznam přes setPeople) ----------
 let peopleList = [], people = new Map(); const pShadowGeo = new T.PlaneGeometry(.9, .75);
 function makePerson(entry) { const look = entry.look || {}, g = new T.Group(), body = new T.Group(); g.add(body); root.add(g);
  const PL = window.PeopleLook, who = PL && PL.WHO[entry.id], trait = who && who.trait || {}, p = {g, body, anim: null, sh: null, heading: entry.heading || 0, scale: .86 * (look.scale || 1)};
  const wear = (m, own) => { body.add(m); m.traverse(o => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; });
   if (own) { PL.dress(T, m, {who: entry.id}); p.scale = .86 * (look.scale || 1) * (who.head || tmplHead) / (own.userData.headY || tmplHead); } // celková výška podle look.scale, proporce podle modelu
   else m.traverse(o => { if (!o.isMesh) return; const nm = (o.material && o.material.name) || '';
    if (/worksuit/i.test(nm) && look.tint != null) { o.material = o.material.clone(); o.material.color.set(look.tint); }
    if (/ponytail/i.test(nm)) { if (!look.ponytail) o.visible = false; else if (look.hair != null) { o.material = o.material.clone(); o.material.color.set(look.hair); } } });
   m.scale.setScalar(p.scale); p.anim = window.makeSurvivorAnimator(T, m, trait); };
  if (who && personTmpl && T.GLTFLoader && !oldLook) PL.load(T, who.model).then(src => wear(PL.cloneSkinned(T, src), src)).catch(e => { console.warn('Model postavy se nenačetl, používám náhradní', e); wear(cloneSkinned(personTmpl)); });
  else if (personTmpl) wear(cloneSkinned(personTmpl));
  else { const m = new T.Mesh(new T.CylinderGeometry(.2, .2, 1.4 * (look.scale || 1), 10), new T.MeshStandardMaterial({color: col(look.tint != null ? look.tint : 0x6a7a52)})); m.position.y = .7; body.add(m); }
  const sh = new T.Mesh(pShadowGeo, new T.MeshBasicMaterial({map: shadeTex, transparent: true, opacity: .65, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, fog: false})); sh.rotation.x = -Math.PI / 2; root.add(sh); p.sh = sh;
  return p; }
 // Lezení: sklon žebříku, příčky a směr čelem k němu z dráhy pohybu (i při sestupu); hlavní žebřík zná přesně.
 function ladderOf(p, x, y, z, climbing) {
  if (!climbing) { p.lad = null; return null; }
  const q = p.lad || (p.lad = {x, y, z, y0: y, slope: .3, face: null}), dy = y - q.y, dx = x - q.x, dz = z - q.z;
  if (Math.abs(dy) > .004) { const u = Math.sign(dy); if (Math.hypot(dx, dz) > Math.abs(dy) * .05) q.face = Math.atan2(dx * u, dz * u); q.slope = Math.min(.95, Math.hypot(dx, dz) / Math.abs(dy)); } q.x = x; q.y = y; q.z = z;
  const [cx, , cz] = plan.points.climb; if (Math.abs(x - cx) < .06 && y < 3 && z < cz + .1 && z > -1.2) { const h = plan.height + .45, z0 = cz - .08, z1 = plan.front + .06; return {y, face: Math.PI, slope: (z0 - z1) / h, rung: h / 12, base: h / 12, ahead: z - (z0 + (z1 - z0) * y / h)}; }
  return {y: y - Math.min(q.y0, y), face: q.face, slope: q.slope, rung: .3, base: .15, ahead: .02}; }
 const turn = (p, goal, dt) => { let dh = goal - p.heading; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); const h = Math.min(dt, .05); p.turnV = (p.turnV || 0) + (dh * 120 - (p.turnV || 0) * 20) * h; p.heading += p.turnV * h; return p.heading; };
 // Co postava u práce opravdu dělá, podle místa: kácí u klád, zalévá u záhonu, vaří u ohně.
 function actOf(s, e) { if (e.moving || e.climbing) return null; const d = (q, r) => q && Math.hypot(q[0] - e.x, q[2] - e.z) < r, gp = window.Campaign.gardenPlace(s);
  if (e.pose === 'pick') return e.y < .5 && P.logs.some(l => d(l, 1.6)) ? 'chop' : e.level === gp.level && d(gp.at, 1.9) ? 'plant' : 'harvest';
  if (e.pose === 'work' && e.id !== 'marta') return d([basket.getWorldPosition(vFire).x, 0, vFire.z], 1.6) ? 'cook' : e.level === gp.level && d(gp.at, 1.9) ? 'water' : 'hammer'; return null; }
 const vFire = new T.Vector3();
 function updatePeople(s, dt) {
  const seen = new Set();
  for (const e of peopleList) { seen.add(e.key); let p = people.get(e.key); if (!p) { p = makePerson(e); people.set(e.key, p); }
   const on = e.level === s.level || Math.hypot(e.x - s.x, e.z - s.z) < 9; p.g.visible = on; p.sh.visible = on && !e.climbing && e.pose !== 'sleep'; p.visible = on; p.entry = e;
   if (!on) continue;
   if (e.pack && !p.packG) { const pg = new T.Group(), sack = new T.Mesh(new T.BoxGeometry(.42, .52, .24), new T.MeshStandardMaterial({color: col(0x6b5a34), roughness: .95})), roll = new T.Mesh(new T.CylinderGeometry(.1, .1, .5, 10), new T.MeshStandardMaterial({color: col(0x3f5a4a), roughness: .95})); sack.position.set(0, 1.02, -.24); roll.position.set(0, 1.36, -.24); roll.rotation.z = Math.PI / 2; sack.castShadow = roll.castShadow = true; pg.add(sack, roll); p.body.add(pg); p.packG = pg; }
   p.g.position.set(e.x, e.y, e.z); const lad = ladderOf(p, e.x, e.y, e.z, e.climbing), asleep = e.pose === 'sleep', loads = asleep ? 0 : e.carry | 0, haul = !!e.haul && !asleep; p.g.rotation.y = turn(p, lad && lad.face != null ? lad.face : e.heading, dt);
   if (p.anim) { p.body.position.y = p.anim.update({x: e.x, y: lad ? lad.y : e.y, z: e.z, dt, heading: p.heading, ladder: lad, meal: e.meal, moving: !!e.moving, climbing: e.climbing ? .5 : 0, climbPhase: e.climbPhase || 0, act: actOf(s, e), asleep, harvesting: e.pose === 'pick', working: false, sawing: false, chore: e.chore || (e.pose === 'rest' ? 'rest' : null), chorePhase: e.chorePhase ?? .5, talking: !!e.talking, shoulder: loads, carrying: haul, hold: haul ? HOLD : null, gesture: e.gesture, gestureTime: e.pose === 'idle' ? (e.gestureTime || 0) : 0}) * p.scale + .016; }
   // náklad klád na rameni (member-work.js: e.carry = 0..2 kusy v rukou)
   if (!p.carryG) { const cg = new T.Group(), k = p.scale; for (let i = 0; i < 2; i++) { const lg = new T.Mesh(new T.CylinderGeometry(.075, .085, 1.15, 9), barkMat); lg.rotation.x = Math.PI / 2; lg.position.set(-.19 * k - i * .02, 1.545 * k + i * .15, .02 + i * .05); lg.castShadow = lg.receiveShadow = true; cg.add(lg); } p.body.add(cg); p.carryG = cg; }
   // hotový kus nábytku v náručí (member-work.js: e.haul = 1)
   if (!p.haulG) { const hg = new T.Group(), bx = new T.Mesh(new T.BoxGeometry(.5, .34, .4), new T.MeshStandardMaterial({color: 0xa8763e, roughness: .85})); bx.position.set(0, 1.0 * p.scale / .86, .34); bx.castShadow = true; const lid = new T.Mesh(new T.BoxGeometry(.54, .05, .44), barkMat); lid.position.set(0, 1.0 * p.scale / .86 + .19, .34); hg.add(bx, lid); p.body.add(hg); p.haulG = hg; }
   p.haulG.visible = haul;
   p.carryG.visible = loads > 0; if (loads) p.carryG.children.forEach((c, k) => { c.visible = k < loads; });
   const sl = e.pose === 'sleep'; p.body.rotation.x = sl ? -Math.PI / 2 : 0; p.body.position.z = sl ? .73 : p.anim ? p.anim.offset || 0 : 0; if (sl) p.body.position.y = e.bedY != null ? e.bedY : .39;
   p.sh.position.set(e.x, e.y + .006, e.z); }
  for (const [k, p] of people) if (!seen.has(k)) { root.remove(p.g); root.remove(p.sh); people.delete(k); } }
 const HOLD = [.29, 1.08, .38, false], BED = [.3, 1.0, .4, false], mPose = {heading: 0};
 const animDebug = () => ({marta: mAnim ? mAnim.weights : null, people: [...people].map(([k, p]) => [k, p.anim ? p.anim.weights : null, p.entry && p.entry.pose])});
 function update(s, dt, camPos) {
  const d = s.d2; root.visible = !!d; rain.visible = !!d && d.rain > .01;
  if (atmosphere) atmosphere.update(s, dt);
  if (threats) threats.update(s, dt);
  if (!d) return;
  if(longBridgeMesh)longBridgeMesh.visible=!!d.longBridge&&!!d.deck2&&!!d.bridgeEast;
  const t = s.time;
  // deadwood piles shrink as logs are taken
  deadwood.forEach((logs, i) => logs.forEach((m, k) => { m.visible = k < d.piles[i]; }));
  // fire
  const lit = d.fuel > 0; fireLogs.forEach(m => { m.visible = d.firePit; });
  basket.visible = fire.visible = ash.visible = d.firePit;
  const k = lit ? Math.min(1, d.fuel * 2.2) : 0;
  flames.forEach((f, i) => { f.visible = lit; const fl = .75 + .25 * Math.sin(t * 9 + f.userData.ph) * Math.sin(t * 5.3 + f.userData.ph * 2); f.scale.set(.42 * k * fl, .8 * k * fl, 1); f.position.y = .3 + .08 * Math.sin(t * 7 + f.userData.ph); });
  smoke.forEach(sm => { const u = (sm.userData.t + t * .09) % 1; sm.position.set(Math.sin(u * 7 + sm.userData.t * 9) * .2 * u + u * .5, .5 + u * 5, -u * .6); sm.scale.setScalar(.4 + u * 2.4); sm.material.opacity = lit ? .35 * (1 - u) * Math.min(1, u * 6) * (1 - .6 * d.rain) * (1 - .6 * Math.min(1, s.dark)) : 0; });
  // sawhorse and stocks
  saw.visible = d.saw; stock.visible = d.saw; plankStack.visible = d.saw || d.planks > 0;
  stockLogs.forEach((m, i) => { m.visible = i < d.stock; }); stackPlanks.forEach((m, i) => { m.visible = i < d.planks; });
  const sawing = d.sawing > 0; sawLog.visible = sawing; sawBlade.visible = d.saw; sawBlade.position.x = sawing ? .1 + Math.sin(t * 11) * .16 : .1;
  // garden
  const gp=window.Campaign.gardenPlace(s); bed.position.set(...gp.at);
  for(const ob of planterObstacles){ob.x=gp.at[0]+ob.dx;ob.z=gp.at[2];ob.lv=gp.level;}
  bed.visible = d.garden; const gr = d.planted ? Math.min(1, d.grow) : 0;
  plants.forEach((p, i) => { const g = Math.max(.001, Math.min(1, gr * 1.15 - i * .012)); p.scale.setScalar(d.harvested ? .001 : g); p.rotation.y = Math.sin(t * 1.3 + i) * .08 * g; });
  potatoes.forEach((m, i) => { m.visible = d.planted && d.grow >= 1 && !d.harvested; });
  furrows.forEach(f => { f.visible = d.planted; });
  // Marta's platform pieces appear as they are built
  const designed=!!window.TreeDecks?.martaView(s)?.ok;
 deck2.visible = ladder2.visible = !!d.deck2 && !designed && !d.martaHome;
 martaStairs.visible = !!d.deck2 && designed; bedG.visible = false; roof.visible = false;
  extras.update(s, dt);
  // Marta
  const m = d.marta; marta.visible = !!m.here;
  if (m.here) {
   marta.position.set(m.x, m.y, m.z);
   const lad = ladderOf(mPose, m.x, m.y, m.z, m.climbing); marta.rotation.y = turn(mPose, lad && lad.face != null ? lad.face : m.heading, dt);
   if (mAnim) mBody.position.y = mAnim.update({x: m.x, y: lad ? lad.y : m.y, z: m.z, dt, heading: mPose.heading, ladder: lad, asleep: m.pose === 'sleep', act: m.pose === 'pick' ? actOf(s, {...m, id: 'marta'}) : null, sawT: t, hold: m.carryBed ? BED : null, meal: m.meal, moving: m.moving, climbing: m.climbing ? .5 : 0, climbPhase: m.climbPhase || 0, harvesting: m.pose === 'pick', working: m.pose === 'work'||m.pose==='bedwork',sawing:m.pose==='saw',chore:m.chore,chorePhase:m.chorePhase,talking:!!d.talking&&!m.climbing&&m.level===s.level,carrying:!!m.carryBed,gesture:m.gesture,gestureTime:m.pose==='idle'?m.gestureTime:0}) * .86 + .016;
   mBody.rotation.x=m.pose==='sleep'?-Math.PI/2:0;mBody.position.z=m.pose==='sleep'?.53:mAnim?mAnim.offset||0:0;if(m.pose==='sleep')mBody.position.y=d.beds?.39:.18;
  mShadow.visible = !m.climbing; mShadow.position.set(m.x, m.y + .006, m.z);
  } else mShadow.visible = false;
  updatePeople(s, dt);
  // rain falls around the camera focus
  if (rain.visible) { rain.material.opacity = .42 * d.rain; rain.position.set(s.x, -((t * 14) % 7), s.z); }
 }
 const sites=window.Campaign.sites;
 const group=(p)=>{const g=new T.Group();g.position.set(...p);root.add(g);return g;};
 const surface=(c)=>new T.MeshStandardMaterial({color:col(c),roughness:.92});
 const tarpMat=surface(0x59614a), rock=surface(0x8c8275), earth=surface(0x60432f), metal=surface(0xa6a39a), red=surface(0x99392a);
 const debris={stones:group(sites.stones),tarp:group(sites.tarp),soil:group(sites.soil),cans:group(sites.cans)};
 // ---------- den 4: potok se sudem a vědrem; sběrač dešťovky pod střechou ----------
 const waterMat=new T.MeshStandardMaterial({color:col(0x1f3c46),emissive:col(0x0a1a20),roughness:.06,metalness:.45,transparent:true,opacity:.94});
 const brook=group([sites.brook[0]+.55,0,sites.brook[2]]);
 // potok teče přes celou rozšířenou mapu (z −6 až 24), střed skupiny je na z = 9
 brook.position.z=9;
 // vzhled potoka (voda, dno, břehy, kapradí, zurčení) staví brook.js; bez něj zůstane jednoduchý pruh vody
 const brookFx=window.makeBrook?window.makeBrook({T,col,group:brook,assets}):null;
 if(!brookFx){const shape=new T.Mesh(new T.PlaneGeometry(1.1,31,1,40),waterMat);shape.rotation.x=-Math.PI/2;shape.position.y=.055;brook.add(shape);}
 decal(sites.brook[0]+.55,9,2.2,31,.5);
 const barrelMat=new T.MeshStandardMaterial({color:col(0x6a4a2c),roughness:.85}),hoop=new T.MeshStandardMaterial({color:col(0x3b3835),roughness:.5,metalness:.7});
 function barrel(g,y=0){const b=new T.Group();b.position.y=y;g.add(b);const body=new T.Mesh(new T.CylinderGeometry(.24,.22,.62,16),barrelMat);body.position.y=.31;body.castShadow=body.receiveShadow=true;b.add(body);
  for(const h of [.1,.52]){const r=new T.Mesh(new T.TorusGeometry(.235,.014,6,20),hoop);r.rotation.x=Math.PI/2;r.position.y=h;b.add(r);}return b;}
 function bucket(g,x,z){const m=new T.Mesh(new T.CylinderGeometry(.12,.09,.2,12,1,true),new T.MeshStandardMaterial({color:col(0x8a8a86),metalness:.6,roughness:.45,side:T.DoubleSide}));m.position.set(x,.1,z);m.castShadow=true;g.add(m);return m;}
 const brookFind=group(sites.brook);{const b=barrel(brookFind);b.rotation.z=Math.PI/2;b.position.set(-.1,.24,0);bucket(brookFind,.35,.3);}
 const collector=group(sites.collector);
 { box(collector,0,.09,0,.62,.18,.62,boards[0]);barrel(collector,.18);
   const water=new T.Mesh(new T.CircleGeometry(.2,16),waterMat);water.rotation.x=-Math.PI/2;water.position.y=.24;water.name='hladina';collector.add(water);
   const spout=new T.Mesh(new T.BoxGeometry(.08,.04,.62),tarpMat);spout.position.set(0,1.52,.06);spout.rotation.x=-.5;collector.add(spout);}
 const collectorWater=collector.getObjectByName('hladina');
 obstacles.push({x:sites.collector[0],z:sites.collector[2],r:.26,lv:1,d2:true,need:'collector'});
 // Vodní kolo s dynamem u potoka: kolo stojí v proudu (osa napříč, otáčí se), dynamo s mosazným konektorem na břehu (svorka zdroje).
 const brass=new T.MeshStandardMaterial({color:col(0xc79a3a),roughness:.45,metalness:.55});
 const rust0=surface(0x7a4a36),wheelG=group(sites.wheel);wheelG.visible=false;let wheelRot=null;
 { box(wheelG,.05,.14,0,.5,.28,.34,iron);box(wheelG,.05,.3,0,.36,.04,.26,metal);box(wheelG,.32,.2,0,.5,.05,.07,beam);
   const term=new T.Mesh(new T.SphereGeometry(.05,10,8),brass);term.position.set(.05,.45,0);wheelG.add(term);box(wheelG,.05,.38,0,.04,.14,.04,metal);
   box(wheelG,.62,.12,0,.08,.24,.5,beam);box(wheelG,1.3,.12,0,.08,.24,.5,beam);
   wheelRot=new T.Group();wheelRot.position.set(.95,.4,0);wheelG.add(wheelRot);
   const ax=new T.Mesh(new T.CylinderGeometry(.045,.045,.7,8),beam);ax.rotation.z=Math.PI/2;wheelRot.add(ax);
   for(let i=0;i<8;i++){const a=i*Math.PI/4,sp=new T.Group();sp.rotation.x=a;wheelRot.add(sp);box(sp,0,.28,0,.05,.5,.05,beam);box(sp,0,.5,0,.5,.06,.16,boards[i%3]);}}
 obstacles.push({x:sites.wheel[0],z:sites.wheel[2],r:.38,lv:0,d2:true,need:'wheel'});
 // Obrana (defense.js) na zemi vedle nástupu k žebříku: kůly vlevo, poplach vpravo, zábrana jako dvě křídla s volným průchodem. Nic neblokuje pohyb; kabel od kola vede po zemi pod šňůrou s plechovkami (x ≈ 1).
 // Opotřebené kusy se kácejí, rozbitá zábrana zůstane ležet.
 const defG={},defPiece=(id,build)=>{const g=new T.Group();g.visible=false;(defG[id]||=[]).push(g);root.add(g);build(g);return g;};
 const tipM=surface(0xc9a77a),cans=[];
 for(let i=0;i<9;i++)defPiece('stakes',g=>{g.position.set(-4+i*.145,0,1.55+(i%2)*.16-Math.abs(i-4)*.03);
   const h=.85+(i*7%4)*.07,m=new T.Mesh(new T.CylinderGeometry(.05,.06,h,8),logMat),t=new T.Mesh(new T.ConeGeometry(.05,.2,8),tipM);m.position.y=h/2;t.position.y=h+.1;m.castShadow=t.castShadow=true;g.add(m,t);g.userData.lean=.42;});
 for(const x of [.4,1.5,2.6])defPiece('alarm',g=>{g.position.set(x,0,1.15);box(g,0,.42,0,.08,.84,.08,beam);g.userData.lean=0;
   if(x>2)return;beamBetween(g,[0,.74,0],[1.1,.74,0],.014,.014,iron);
   for(let k=0;k<3;k++){const c=new T.Group();c.position.set(.25+k*.3,.74,0);g.add(c);cans.push(c);const m=new T.Mesh(new T.CylinderGeometry(.05,.05,.13,12),k%2?red:metal);m.position.y=-.15;m.castShadow=true;c.add(m);box(c,0,-.05,0,.008,.1,.008,iron);}});
 for(const sx of [-1,1])for(let k=0;k<3;k++)defPiece('barrier',g=>{g.position.set(-1.42+sx*(.78+k*.24),0,1.95-k*.12);g.rotation.y=sx*.45;box(g,0,.5,0,.22,1+(k%2)*.12,.05,boards[k]);if(k===1){box(g,0,.3,-.05,.72,.08,.05,beam);box(g,0,.78,-.05,.72,.08,.05,beam);}g.userData.lean=-.2;});
 function updateDefense(s){const raw=s.d2.defense?.parts||{};
  for(const [id,list] of Object.entries(defG)){const p=raw[id],q=window.Defense?.PARTS[id],built=!!q&&Number.isInteger(p),f=built?p/q.points:0;
   list.forEach((g,i)=>{const up=(i*5%list.length+.5)/list.length<f;g.visible=built;g.rotation.x=up?g.userData.lean:1.45;g.position.y=up?0:.07;});}
  const t=performance.now()*.001;cans.forEach((c,i)=>{c.rotation.x=Math.sin(t*1.3+i*1.7)*.09;});}
 // Signální stožár (beacon.js): stojí zvenku u předního levého rohu dílny, takže nikde nepřekáží. Světlo hoří při pokusu a natrvalo po finále.
 // Vysílačka na kozlíku u stožáru a balík u cesty (story.js).
 const radioG=group([plan.left+.02,2.96,plan.front-.1]),parcelG=group([-14.6,0,25.2]);radioG.visible=parcelG.visible=false;
 // Antény třetího hlasu (voice.js): rameno na kmeni ve výšce paluby + 1,9 m a kontrolka na vysílačce.
 const radioLed=new T.MeshBasicMaterial({color:0x2a1c16});box(radioG,.09,.47,.115,.025,.025,.02,radioLed).castShadow=false;
 const antennaG=[0,1,2].map(()=>{const g=group([0,0,0]);g.visible=false;beamBetween(g,[0,0,.2],[0,.12,1.5],.05,.05,beam);const mast=new T.Group();mast.position.set(0,.12,1.35);g.add(mast);
  box(mast,0,.3,0,.03,.75,.03,metal);box(mast,0,.62,.05,.03,.03,.95,metal);for(let i=0;i<5;i++)box(mast,0,.62,-.36+i*.2,.95-i*.13,.025,.025,i===1?brass:metal);box(g,0,.02,.62,.2,.16,.16,boards[1]);return g;});
 function updateVoice(s){const q=s.d2.voice,Tr=window.Trees,list=q&&Array.isArray(q.antennas)?q.antennas:[],now=performance.now()*.001;
  antennaG.forEach((g,i)=>{const a=list[i],t=a&&Tr?.tree(a.tree);g.visible=!!t;if(!t)return;g.position.set(t.x,a.y+1.9,t.z);g.rotation.y=a.tree==='main'?.62:Math.atan2(-1.4-t.x,3-t.z);});
  const talk=!!q&&!!window.Voice?.night(s)&&s.dark>.5;radioLed.color.setHex(talk?(now%1.4<.8?0xff8a4a:0x5a2a18):q?.stage===3?0x9fd07a:0x2a1c16);}
 // Rozcestník ke skladu na východním okraji a ošetřovna zavěšená před předním okrajem dílny (depot.js).
 const roadG=group([(sites.depotRoad?.[0]??14.2)+.9,0,(sites.depotRoad?.[2]??-2.6)-.5]),infirmG=group([-2.68,2.96,plan.front+.42]);roadG.visible=infirmG.visible=false;
 { box(roadG,0,.75,0,.1,1.5,.1,beam);const a=box(roadG,.14,1.28,.06,.78,.2,.04,boards[0]);a.rotation.z=.05;box(roadG,.1,1.0,.06,.6,.16,.04,boards[2]);
  const linen=new T.MeshStandardMaterial({color:col(0xd8d0bd),roughness:.95}),wool=new T.MeshStandardMaterial({color:col(0x6f8a70),roughness:.95}),mark=new T.MeshStandardMaterial({color:col(0x4f8a5a),roughness:.8});
  for(let i=0;i<4;i++)box(infirmG,0,.02,-.3+i*.2,1.6,.06,.18,boards[i%3]);
  for(const x of [-.7,.7]){beamBetween(infirmG,[x,0,.34],[x,-.72,-.4],.06,.06,beam);box(infirmG,x,.62,.36,.06,1.26,.06,beam);}
  box(infirmG,0,.52,.36,1.4,.05,.05,beam);box(infirmG,0,.17,.02,1.36,.14,.56,linen);box(infirmG,.2,.26,.02,.94,.05,.6,wool);box(infirmG,-.52,.28,.02,.26,.1,.42,linen);
  const awn=box(infirmG,0,1.36,.0,1.64,.03,.9,tarpMat);awn.rotation.x=.22;for(const x of [-.7,.7])box(infirmG,x,.74,-.36,.05,1.42,.05,beam);
  box(infirmG,.89,.62,-.3,.25,.36,.18,linen);box(infirmG,.89,.62,-.2,.16,.05,.02,mark);box(infirmG,.89,.62,-.2,.05,.16,.02,mark);box(infirmG,.89,.2,-.3,.05,.48,.05,beam);}
 const beaconG=group([plan.left-.12,2.35,plan.front+.12]);beaconG.visible=false;
 const beaconRefl=new T.Group(),beaconBulbM=new T.MeshBasicMaterial({color:0x4a3f30}),beaconLight=new T.PointLight(col(0xffd890),0,26,1.3);beaconLight.castShadow=false;
 box(radioG,0,.16,0,.34,.32,.26,boards[1]);box(radioG,0,.4,0,.3,.17,.18,metal);box(radioG,.09,.4,.1,.07,.07,.02,brass);box(radioG,-.07,.42,.1,.12,.02,.02,beam);box(radioG,-.13,.82,-.05,.018,.72,.018,metal);
 box(parcelG,0,.2,0,.62,.4,.46,boards[0]);box(parcelG,0,.42,0,.68,.05,.52,new T.MeshStandardMaterial({color:col(0x9a4a32),roughness:.9}));box(parcelG,0,.24,0,.08,.42,.55,brass);
 { box(beaconG,0,1.7,0,.13,3.4,.13,beam);box(beaconG,.2,.45,-.2,.5,.08,.08,beam);box(beaconG,.2,.75,-.2,.08,.08,.5,beam);
  for(let i=0;i<5;i++)box(beaconG,0,.9+i*.42,.08,.36,.05,.05,boards[i%3]);
  box(beaconG,0,3.42,0,.62,.06,.62,boards[1]);for(const [x,z] of [[-.27,-.27],[.27,-.27],[-.27,.27],[.27,.27]])box(beaconG,x,3.7,z,.05,.52,.05,beam);box(beaconG,0,3.99,0,.74,.07,.74,metal);
  beaconRefl.position.set(0,3.68,0);beaconG.add(beaconRefl);
  const cone=new T.Mesh(new T.CylinderGeometry(.24,.08,.16,14,1,true),metal.clone());cone.material.side=T.DoubleSide;cone.rotation.x=Math.PI/2;cone.position.z=.06;beaconRefl.add(cone);
  const bulb=new T.Mesh(new T.SphereGeometry(.1,12,9),beaconBulbM);bulb.position.z=.1;beaconRefl.add(bulb);
  beaconLight.position.set(0,3.7,0);beaconG.add(beaconLight);}
 // Rozbitá dodávka na kraji mýtiny: jednorázový nález součástek (konečný zdroj)
 const wreckG=group([sites.salvage[0],0,sites.salvage[2]-1.2]);wreckG.visible=false;
 { box(wreckG,0,.28,0,1.9,.7,.95,rust0);box(wreckG,-.45,.98,0,.9,.4,.9,rust0);box(wreckG,.55,.05,.5,.3,.3,.3,iron);box(wreckG,-.6,.05,-.5,.3,.3,.3,iron);const gl=new T.Mesh(new T.TorusGeometry(.1,.025,6,12),brass);gl.position.set(.5,.95,.5);gl.rotation.x=1.2;wreckG.add(gl);}
 obstacles.push({x:sites.salvage[0],z:sites.salvage[2]-1.2,r:.95,lv:0,d2:true,need:'wheel'});
 // Naplavené dřevo u potoka s leskem dynama (místo nálezu).
 const dynamoFind=group(sites.dynamo);dynamoFind.visible=false;
 { box(dynamoFind,0,.06,0,.7,.1,.16,boards[0]);box(dynamoFind,.1,.14,.1,.5,.09,.12,boards[1]);box(dynamoFind,-.1,.12,-.05,.26,.2,.2,iron);
   const gl=new T.Mesh(new T.TorusGeometry(.09,.025,6,12),brass);gl.position.set(.15,.24,0);gl.rotation.x=1.2;dynamoFind.add(gl);}
 // Šrot u cesty ke kůlně (scrap.js): hromádky rezavých kusů na koridoru; po denním probrání zmizí a ráno se vrátí. Bez kolize (leží na pochozí trase, nesmí zablokovat výpravu).
 const scrapG=(window.Scrap?window.Scrap.SITES:[]).map((x,n)=>{const g=group([x.pos[0],0,x.pos[2]]);g.visible=false;g.rotation.y=n*1.3;g.scale.setScalar(1.7);
  box(g,0,.07,0,.9,.14,.5,rust0);box(g,.25,.2,.1,.3,.22,.3,iron);box(g,-.3,.12,-.15,.5,.08,.12,boards[n%3]);box(g,.05,.3,-.1,.07,.2,.07,metal);
  const gl=new T.Mesh(new T.TorusGeometry(.07,.02,6,10),brass);gl.position.set(-.1,.28,.15);gl.rotation.x=1.2;g.add(gl);return g;});
 // Večerní světlušky (scrap.js Scrap.glow): malá světélka nad mechem na západním okraji dílny, jen když je příležitost dostupná
 const glowG=group(window.Scrap?window.Scrap.GLOW_POS:[0,0,0]);glowG.visible=false;const glowDots=[];
 for(let i=0;i<14;i++){const m=new T.Mesh(new T.SphereGeometry(.035,6,5),new T.MeshBasicMaterial({color:col(0xf4e08a)}));m.userData={a:i*.9,r:.45+(i%5)*.16,h:.35+(i%4)*.22,sp:.5+(i%3)*.25};glowG.add(m);glowDots.push(m);}
 // ---------- den 5: lesní kůlna s rudým hadrem ----------
 const shed=group([sites.shed[0]-.3,0,sites.shed[2]-1.2]);
 { const plank=surface(0x5b4a3a),roofM=surface(0x3f3a33),rag=new T.MeshStandardMaterial({color:col(0xa8281e),roughness:.9,side:T.DoubleSide});
   for(const [x,z,w,dd] of [[0,-.7,1.6,.08],[-.78,0,.08,1.4],[.78,0,.08,1.4]])box(shed,x,.75,z,w,1.5,dd,plank);
   box(shed,-.48,.75,.7,.64,1.5,.08,plank);box(shed,.48,.75,.7,.64,1.5,.08,plank);
   const door=box(shed,0,.66,.98,.34,1.3,.05,boards[2]);door.rotation.y=-1.1;door.position.x=.22;
   for(const sgn of [-1,1]){const r=box(shed,sgn*.44,1.68,0,1.05,.06,1.7,roofM);r.rotation.z=sgn*-.48;}
   beamBetween(shed,[.95,0,.95],[.95,2.6,.95],.04,.04,beam);
   const flag=new T.Mesh(new T.PlaneGeometry(.5,.32),rag);flag.position.set(1.2,2.38,.95);flag.name='hadr';shed.add(flag);
   const crate=box(shed,-.3,.17,-.25,.5,.34,.38,boards[1]);crate.name='bedna';
   const note=new T.Mesh(new T.PlaneGeometry(.2,.26),new T.MeshStandardMaterial({color:col(0xe3d8bd),roughness:1}));note.position.set(.24,1.0,1.0);note.name='vzkaz';shed.add(note);
   decal(sites.shed[0],sites.shed[2],2.6,2.4,.55);}
 obstacles.push({x:shed.position.x,z:shed.position.z,r:.8,lv:0,d2:true});
 // okolí kůlny: ohniště z kamenů, špalek a krabice – místo působí jako opuštěný tábor hluboko v lese (jen vzhled; kolize má jen kůlna)
 const shedYard=group([sites.shed[0],0,sites.shed[2]]);
 {const stoneM=surface(0x77736a);for(let i=0;i<7;i++){const a=i*Math.PI*2/7,st=new T.Mesh(new T.DodecahedronGeometry(.13+.03*(i%3)),stoneM);st.position.set(2.1+Math.cos(a)*.38,.1,.4+Math.sin(a)*.38);st.castShadow=true;shedYard.add(st);}
  box(shedYard,2.1,.05,.4,.4,.06,.4,surface(0x2b2622));box(shedYard,-1.9,.22,.9,.5,.44,.5,boards[0]);box(shedYard,-2.5,.14,.2,.42,.28,.38,boards[1]);box(shedYard,2.9,.12,1.7,1.1,.22,.2,boards[2]);}
 const shedFlag=shed.getObjectByName('hadr'),shedCrate=shed.getObjectByName('bedna'),shedNote=shed.getObjectByName('vzkaz');
 for(let i=0;i<5;i++){const m=new T.Mesh(new T.DodecahedronGeometry(.15+i*.013),rock);m.position.set(Math.sin(i*2)*.38,.13,Math.cos(i*2)*.25);m.rotation.set(i,0,i);m.castShadow=true;debris.stones.add(m);}
 box(debris.tarp,0,.065,0,.82,.13,.5,tarpMat);for(let i=0;i<3;i++)box(debris.tarp,0,.14,i*.14-.14,.8,.025,.02,beam);
 for(let i=0;i<6;i++){const m=new T.Mesh(new T.DodecahedronGeometry(.24),earth);m.position.set(Math.sin(i)*.45,.12,Math.cos(i)*.33);m.scale.y=.7;debris.soil.add(m);}
 box(debris.cans,0,.11,0,.76,.22,.46,boards[1]);for(let i=0;i<3;i++){for(const [r,h,y,mat] of [[.095,.22,.28,metal],[.097,.12,.28,red]]){const m=new T.Mesh(new T.CylinderGeometry(r,r,h,12),mat);m.position.set((i-1)*.23,y,0);debris.cans.add(m);}}
 const cover=group([-1.85,plan.height,-1.7]);
 for(const x of [-1.52,1.35])for(const z of [-1.15,1.11])box(cover,x,(x<0?1.8:2.17)/2,z,.085,x<0?1.8:2.17,.085,beam);

 // Průsvitná paluba/plátno se nesmí kreslit přes hlavní kmen (vypadal pak jako dutá skořápka se zástěnou). Průsvitný materiál (opacity<.95) se tedy zahodí všude, kde by paprsek kamery
 // za daným bodem narazil na svislou osu kmene v poloměru TRUNK_CUT; zbytek podlahy a plátna zůstává průsvitný a viditelný (postel nelevituje). Plně krycí stav (opacity 1) se nemění.
 const TRUNK_CUT = .62, trunkCutU = {value: new T.Vector3(TX, TZ, TRUNK_CUT)};
 function cutAroundTrunk(m) {
  m.userData.trunkCut = true; const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => { prev && prev.call(m, sh, r); sh.uniforms.uTrunk = trunkCutU;
   sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.)).xyz;');
   sh.fragmentShader = 'uniform vec3 uTrunk; varying vec3 vWP;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
 if (opacity < .95) { vec3 dW = vWP - cameraPosition; vec2 dd = dW.xz, a = uTrunk.xy - vWP.xz; float l2 = dot(dd, dd);
  if (l2 > 1e-4) { float tt = dot(a, dd) / l2; if (tt > 0. && length(a - tt * dd) < uTrunk.z) discard; } }`); };
  m.customProgramCacheKey = () => 'trunkCut1'; return m; }
 const coverMat=cutAroundTrunk(tarpMat.clone());coverMat.transparent=true; // plátno dílny se zprůhlední, když hráč stojí pod ním nebo na patrech za ním (jinak schová Martinu plošinu a žebřík)
for(let j=0;j<5;j++){const b=box(cover,-.08,1.98,-.96+j*.48,3.02,.04,.48,coverMat);b.rotation.z=.127;}
 // ---------- hráčova plošina (BaseLayout.decks.player): paluba kolem hlavního kmene, skutečný žebřík z Martiny plošiny ----------
 const playerFade={mats:[],k:1};
 function playerDeck(w){
  const g=group([0,0,0]),[l,b,r,f]=w.rect,y=w.y,[tx,tz]=w.tree,n=Math.round((f-b)/.2),[from,to]=w.ladder;
  // Paluba i nosníky jsou průhledné, když hráč stojí na Martině plošině: jinak by kamera (z jihovýchodu) schovala žebřík pod palubou.
  const fb=boards.map(m=>{const c=m.clone();c.transparent=true;return c;}),fbeam=beam.clone();fbeam.transparent=true;playerFade.mats=[...fb,fbeam];playerFade.mats.forEach(cutAroundTrunk);
  for(let i=0;i<n;i++)occluders.push(box(g,(l+r)/2,y-.05,b+(i+.5)*(f-b)/n,r-l,.1,(f-b)/n-.012,fb[i%fb.length]));
  for(const x of [l+.12,r-.12])box(g,x,y-.17,(b+f)/2,.12,.14,f-b,fbeam);
  for(const z of [b+.4,f-.4])box(g,(l+r)/2,y-.17,z,r-l,.12,.12,fbeam);
  // vzpěry ke kmeni (kmen prochází plošinou)
  for(const [px,pz] of [[l+.1,b+.1],[r-.1,b+.1],[l+.1,f-.1],[r-.1,f-.1]]){const a=Math.atan2(pz-tz,px-tx);beamBetween(g,[tx+Math.cos(a)*.4,y-1.5,tz+Math.sin(a)*.4],[px,y-.2,pz],.09,.09,beam);}
  // zábradlí; u žebříku (levý okraj) zůstává otvor
  for(const [px,pz] of [[l+.06,b+.06],[r-.06,b+.06],[l+.06,f-.06],[r-.06,f-.06]])box(g,px,y+.45,pz,.07,.9,.07,beam);
  const gap=[from[2]-.45,from[2]+.45];
  box(g,(l+r)/2,y+.85,b+.06,r-l,.06,.06,beam);box(g,(l+r)/2,y+.85,f-.06,r-l,.06,.06,beam);box(g,r-.06,y+.85,(b+f)/2,.06,.06,f-b,beam);
  if(gap[0]-b>.15)box(g,l+.06,y+.85,(b+gap[0])/2,.06,.06,gap[0]-b,beam);if(f-gap[1]>.15)box(g,l+.06,y+.85,(gap[1]+f)/2,.06,.06,f-gap[1],beam);
  // žebřík z Martiny plošiny: světlé sloupky přesahující palubu a příčle přesně na nich (dřív příčle plavaly pod sloupky)
  const top=[to[0],to[1]+.95,to[2]],railM=surface(0xb98f55),rungM=surface(0xdcb87c),len=Math.hypot(top[0]-from[0],top[1]-from[1]),rungs=Math.max(4,Math.floor(len/.3));
  const ladder=new T.Group();g.add(ladder);playerFade.ladder=ladder;
  for(const side of [-.26,.26])beamBetween(ladder,[from[0],from[1],from[2]+side],[top[0],top[1],top[2]+side],.11,.08,railM);
  for(let i=1;i<=rungs;i++){const t=(i-.5)/rungs,r2=new T.Mesh(new T.CylinderGeometry(.035,.035,.56,8),rungM);r2.rotation.x=Math.PI/2;r2.position.set(from[0]+(top[0]-from[0])*t,from[1]+(top[1]-from[1])*t,from[2]);r2.castShadow=true;ladder.add(r2);}
  // Z kamery (jihovýchod) leží žebřík přesně za kmenem, takže ho nic nezprůhlední. Proto má světelný obrys skrz překážky:
  // ukáže se, když hráč stojí na Martině plošině nebo po žebříku leze (rám + příčle ze stejných bodů jako skutečný žebřík).
  const xm=new T.MeshBasicMaterial({color:col(0xffe2a0),transparent:true,opacity:.8,depthTest:false,depthWrite:false,fog:false}),xr=new T.Group();
  for(const side of [-.26,.26])beamBetween(xr,[from[0],from[1],from[2]+side],[top[0],top[1],top[2]+side],.1,.07,xm);
  for(let i=1;i<=rungs;i++){const t=(i-.5)/rungs,r3=new T.Mesh(new T.CylinderGeometry(.03,.03,.56,6),xm);r3.rotation.x=Math.PI/2;r3.position.set(from[0]+(top[0]-from[0])*t,from[1]+(top[1]-from[1])*t,from[2]);xr.add(r3);}
  // tmavý podkres (obrys) pod světlým rámem: žebřík se čte jako silueta za kmenem, ne jako světelný pruh přes něj
  {const dk=new T.MeshBasicMaterial({color:col(0x2b1a0d),transparent:true,opacity:.6,depthTest:false,depthWrite:false,fog:false});
   for(const side of [-.26,.26]){const b=new T.Group();beamBetween(b,[from[0],from[1],from[2]+side],[top[0],top[1],top[2]+side],.17,.13,dk);b.traverse(o=>{o.renderOrder=8;});xr.add(b);}}
  xr.traverse(o=>{if(!o.renderOrder)o.renderOrder=9;o.castShadow=false;});xr.visible=false;g.add(xr);playerFade.xray=xr;
  obstacles.push({x:tx,z:tz,r:w.trunkR||.4,lv:w.level,d2:true,need:w.key});
  return g;
 }
 // ---------- visuté lávky a plošiny kolem sousedních smrků ----------
 const ropeMat=surface(0x8b7650);
 function treeDeck(w){
  const g=group([0,0,0]),[l,b,r,f]=w.rect,y=w.y,[tx,tz]=w.tree,n=Math.max(5,Math.round((f-b)/.24));
  for(let i=0;i<n;i++)occluders.push(box(g,(l+r)/2,y-.05,b+(i+.5)*(f-b)/n,r-l,.1,(f-b)/n-.012,boards[i%boards.length]));
  for(const x of [l+.12,r-.12])box(g,x,y-.17,(b+f)/2,.12,.14,f-b,beam);
  for(const [px,pz] of [[l+.1,b+.1],[r-.1,b+.1],[l+.1,f-.1],[r-.1,f-.1]]){const a=Math.atan2(pz-tz,px-tx);beamBetween(g,[tx+Math.cos(a)*.36,y-1.45,tz+Math.sin(a)*.36],[px,y-.2,pz],.08,.08,beam);}
  // zábradlí; strana, kde přistává lávka, zůstává volná
  const end=w.ladder[1],sides=[['b',b],['f',f],['l',l],['r',r]],open=sides.reduce((m,s)=>{const dd=s[0]==='l'||s[0]==='r'?Math.abs(end[0]-s[1]):Math.abs(end[2]-s[1]);return dd<m[1]?[s[0],dd]:m;},['',9])[0];
  for(const [px,pz] of [[l+.06,b+.06],[r-.06,b+.06],[l+.06,f-.06],[r-.06,f-.06]])box(g,px,y+.42,pz,.07,.84,.07,beam);
  if(open!=='b')box(g,(l+r)/2,y+.8,b+.06,r-l,.06,.06,beam);if(open!=='f')box(g,(l+r)/2,y+.8,f-.06,r-l,.06,.06,beam);
  if(open!=='l')box(g,l+.06,y+.8,(b+f)/2,.06,.06,f-b,beam);if(open!=='r')box(g,r-.06,y+.8,(b+f)/2,.06,.06,f-b,beam);
  // Kmen na palubě: skutečný kmen ze scény prochází palubou; kolem jeho paty je nízký kůrový nákrut, který se k němu kuželovitě přimyká (horní okraj je UVNITŘ kmene, otevřený –
  // žádný plochý řez), a nad ním dvě lana obepnutá těsně kolem kmene. Poloměr se bere ze skutečného stromu (ctx.trunks), ne ze zadané rezervy.
  {// skutečný poloměr kmene ve výšce paluby se MĚŘÍ paprsky na modelu stromu (strom je z GLB, poloměr kolize 0,4 m je jen hrubá rezerva)
   const trunkMesh=occluders.find(m=>m.isMesh&&m.name==='hero_trunk'&&(m.updateWorldMatrix(true,false),m.geometry.computeBoundingBox(),(b=>b.min.x<tx&&b.max.x>tx&&b.min.z<tz&&b.max.z>tz&&b.max.y>y+2)(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld)))),
    radiusAt=hy=>{if(!trunkMesh)return (w.trunkR||.4)*.9;const pos=trunkMesh.geometry.attributes.position,v=new T.Vector3(),out=[];
     for(let k=0;k<pos.count;k++){v.fromBufferAttribute(pos,k).applyMatrix4(trunkMesh.matrixWorld);if(Math.abs(v.y-(y+hy))<.4){const d=Math.hypot(v.x-tx,v.z-tz);if(d<1.2)out.push(d);}}
     out.sort((p,q)=>p-q);return out.length>=6?out[out.length>>1]:(w.trunkR||.4)*.9;},
    R0=radiusAt(.15),R1=radiusAt(.6),lashM=surface(0x6e5a3a);
   // bez nákrutu: skutečný kmen se k palubě už sám napojí; jen lana těsně na něm (poloměr naměřený ve výšce každého lana)
   for(const hy of [.55,.72]){const rr2=radiusAt(hy),rb=new T.Mesh(new T.TorusGeometry(rr2+.008,.022,6,24),lashM);rb.rotation.x=Math.PI/2;rb.position.set(tx,y+hy,tz);g.add(rb);}
   g.userData.trunkMeasured=[R0,R1];window.__trunkMeasured=(window.__trunkMeasured||{});window.__trunkMeasured[w.id]=[+R0.toFixed(3),+R1.toFixed(3)];}
  obstacles.push({x:tx,z:tz,r:w.trunkR||.4,lv:w.level,d2:true,need:w.key});
  return g;
 }
 function hangingBridge(w){
  const g=group([0,0,0]),[a,b]=w.ladder,dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz),yaw=Math.atan2(dx,dz),n=Math.max(5,Math.ceil(len/.26));
  const ax=[Math.cos(yaw),-Math.sin(yaw)],at=(t,side=0,lift=0)=>[a[0]+dx*t+ax[0]*side,a[1]+(b[1]-a[1])*t-w.sag*Math.sin(Math.PI*t)*(lift?.45:1)+lift,a[2]+dz*t+ax[1]*side];
  for(let i=0;i<n;i++){const t=(i+.5)/n,p=at(t),pl=box(g,p[0],p[1]-.03,p[2],.68,.045,len/n-.05,boards[i%boards.length]);pl.rotation.y=yaw;pl.rotation.z=(i%3-1)*.02;}
  // Příčník nese i vnější sloupek při šikmém napojení do rohu.
  if(w.cornerSupport)for(const t of [0,1])beamBetween(g,at(t,-.43,-.055),at(t,.43,-.055),.1,.12,beam);
  for(const side of [-.37,.37]){const m=10;
   for(let k=0;k<m;k++)beamBetween(g,at(k/m,side,0),at((k+1)/m,side,0),.03,.03,ropeMat);          // nosné lano pod prkny
   for(let k=0;k<m;k++)beamBetween(g,at(k/m,side,.92),at((k+1)/m,side,.92),.028,.028,ropeMat);    // madlo
   for(let k=1;k<m;k+=2)beamBetween(g,at(k/m,side,0),at(k/m,side,.92),.016,.016,ropeMat);         // svislé závěsy
   for(const t of [0,1]){const p=at(t,side,0);box(g,p[0],p[1]+.55,p[2],.08,1.1,.08,beam);}
  }
  return g;
 }
 const bridgeParts=[BL.decks.west,BL.decks.far,BL.decks.garden].map(w=>({w,deck:treeDeck(w),bridge:hangingBridge(w)}));
 const longBridgeMesh=window.LongBridge?hangingBridge({ladder:[LongBridge.A,LongBridge.B],sag:LongBridge.SAG}):null;
 if(longBridgeMesh){root.add(longBridgeMesh);longBridgeMesh.visible=false;}
 const playerParts=playerDeck(BL.decks.player);
 function fadePlayerDeck(s,dt){if(playerFade.ladder)playerFade.ladder.visible=!s.bridgeWalk;if(playerFade.xray)playerFade.xray.visible=!!s.d2.playerDeck&&!s.bridgeWalk&&(s.level===2||s.upperClimb?.wing===4);
  const ct=[1,2,4].includes(s.level)?.3:1;coverMat.opacity+=(ct-coverMat.opacity)*(dt?Math.min(1,dt*7):1);coverMat.depthWrite=coverMat.opacity>.9;
  const target=s.level===2?.28:1;playerFade.k+=(target-playerFade.k)*(dt?Math.min(1,dt*7):1);
  for(const m of playerFade.mats){m.opacity=playerFade.k;m.depthWrite=playerFade.k>.9;}}
 // ---------- plátěné střechy plošin (Campaign.roofStatus; pěstební ji nemá) ----------
 // Střecha je šikmé plátno na sloupcích v rozích (jen tam, kudy se nechodí); rohy bez sloupku se vážou ke kmeni.
 // V designéru je střecha průsvitná (postavená) nebo modrý stín (ještě nepostavená), když hráč stojí na plošině, zprůhlední se.
 const roofTint=col(0xa9d6ff);let designerDeckId=null;
 const roofs=BL.list.filter(w=>w.roofable&&w.id!=='workshop').map(w=>{
  const [l,b,r,f]=w.rect,y=w.y,cx=(l+r)/2,cz=(b+f)/2,mat=tarpMat.clone();mat.transparent=true;mat.side=T.DoubleSide;
  const g=group([0,0,0]),sheet=box(g,cx,y+2.12,cz,r-l+.4,.04,f-b+.4,mat,false);sheet.rotation.z=-.09;
  const frame=new T.Group(),posts=BL.roofPosts(w.id);g.add(frame);
  for(const [x,z] of posts){box(frame,x,y+1.07,z,.09,2.14,.09,beam);obstacles.push({x,z,r:.1,lv:w.level,d2:true,roof:w.id});}
  for(const [x,z] of [[l+.1,b+.1],[r-.1,b+.1],[l+.1,f-.1],[r-.1,f-.1]])if(!posts.some(p=>Math.hypot(p[0]-x,p[1]-z)<.01))beamBetween(frame,[x,y+2.1,z],[w.tree[0],y+1.85,w.tree[1]],.05,.05,beam);
  return {w,g,frame,mat,base:mat.color.clone(),k:.95};});
 function updateRoofs(s,dt){const d=s.d2;
  for(const o of roofs){const built=!!d.roofs?.[o.w.id],inD=designerDeckId===o.w.id;
   o.g.visible=built||inD;o.frame.visible=built;
   const target=inD?(built?.2:.16):s.level===o.w.level?.3:.95;o.k+=(target-o.k)*(dt?Math.min(1,dt*6):1);
   o.mat.opacity=o.k;o.mat.depthWrite=o.k>.9;o.mat.color.copy(built?o.base:roofTint);}}
 // ---------- nábytek (Campaign.furnitureView) ----------
 const furnGroup=new T.Group();root.add(furnGroup);
 const woodM=boards.slice(0,3),clothM=surface(0x7a4a36),flameMat=new T.MeshBasicMaterial({color:col(0xffb04a),fog:false});
 const torchLight=new T.PointLight(col(0xffa24a),0,7,1.7);torchLight.castShadow=false;root.add(torchLight);
 const bunkM=surface(0xd8c89a),blanketM=surface(0x9a4a3a),pillowM=surface(0xefe6cc);
 const solarGlass=new T.MeshStandardMaterial({color:col(0x1f3a58),roughness:.25,metalness:.6});
 function furnModel(type){const g=new T.Group();
  if(type==='cauldron'){const pot=new T.Mesh(new T.CylinderGeometry(.23,.16,.28,16,1,true),iron);pot.position.y=.24;pot.castShadow=true;g.add(pot);const rim=new T.Mesh(new T.TorusGeometry(.23,.025,8,16),metal);rim.rotation.x=Math.PI/2;rim.position.y=.38;g.add(rim);for(const x of [-.22,.22])box(g,x,.32,0,.06,.05,.1,metal);const fl=new T.Mesh(new T.ConeGeometry(.12,.22,6),flameMat);fl.position.y=.1;fl.name='cauldronFlame';g.add(fl);}
  else if(type==='chair'){for(const x of [-.17,.17])for(const z of [-.17,.17])box(g,x,.17,z,.05,.34,.05,beam);box(g,0,.36,0,.42,.05,.4,woodM[1]);box(g,0,.62,-.18,.42,.4,.04,woodM[0]);for(const x of [-.17,.17])box(g,x,.5,-.17,.05,.4,.05,beam);}
  else if(type==='table'){for(const x of [-.4,.4])for(const z of [-.4,.4])box(g,x,.36,z,.07,.72,.07,beam);box(g,0,.74,0,.94,.06,.94,woodM[2]);box(g,0,.6,0,.8,.04,.06,beam);}
  else if(type==='shelf'){for(const x of [-.46,.46])for(const z of [-.2,.2])box(g,x,.7,z,.06,1.4,.06,beam);for(let i=0;i<4;i++)box(g,0,.1+i*.42,0,.98,.05,.44,woodM[i%3]);box(g,0,.75,-.2,.96,1.3,.03,woodM[1]);}
  else if(type==='torch'){box(g,0,.45,0,.06,.9,.06,beam);box(g,0,.04,0,.3,.08,.3,metal);const fl=new T.Mesh(new T.ConeGeometry(.08,.26,6),flameMat);fl.position.y=1.03;fl.name='flame';g.add(fl);box(g,0,.9,0,.1,.08,.1,iron);}
  else if(type==='lamp'){box(g,0,.04,0,.26,.08,.26,metal);box(g,0,.3,0,.05,.52,.05,iron);box(g,0,.56,0,.2,.04,.2,iron);
   const bulb=new T.Mesh(new T.SphereGeometry(.085,10,8),new T.MeshBasicMaterial({color:0x4a4030,fog:false}));bulb.position.y=.65;bulb.name='bulb';g.add(bulb);
   const trm=new T.Mesh(new T.SphereGeometry(.035,8,6),brass);trm.position.set(0,.56,.1);g.add(trm);}
  else if(type==='solar'){for(const x of [-.3,.3])box(g,x,.12,.1,.05,.24,.05,beam);const pn=new T.Group();pn.position.set(0,.3,0);pn.rotation.x=-.5;g.add(pn);box(pn,0,0,0,.92,.04,.46,metal);const gl=new T.Mesh(new T.BoxGeometry(.84,.02,.4),solarGlass);gl.position.y=.04;pn.add(gl);
   for(const x of [-.14,.14])box(pn,x,.05,0,.01,.01,.4,metal);box(pn,0,.05,0,.84,.01,.01,metal);const trm=new T.Mesh(new T.SphereGeometry(.035,8,6),brass);trm.position.set(0,.3,.3);g.add(trm);}
  else if(type==='turbine'){box(g,0,.04,0,.34,.08,.34,metal);box(g,0,.6,0,.06,1.2,.06,iron);const hub=new T.Group();hub.position.set(0,1.3,.06);hub.name='rotor';g.add(hub);box(hub,0,0,0,.1,.1,.1,iron);
   for(let i=0;i<3;i++){const bl=new T.Group();bl.rotation.z=i*Math.PI*2/3;hub.add(bl);const m=new T.Mesh(new T.BoxGeometry(.07,.5,.012),clothM);m.position.y=.28;bl.add(m);}const trm=new T.Mesh(new T.SphereGeometry(.035,8,6),brass);trm.position.set(0,1.35,0);g.add(trm);}
  else if(type==='battery'){box(g,0,.02,0,.44,.3,.34,iron);box(g,0,.34,0,.4,.04,.3,metal);const bar=new T.Mesh(new T.BoxGeometry(.3,.05,.01),new T.MeshBasicMaterial({color:0x4a4030,fog:false}));bar.position.set(0,.2,.18);bar.name='gauge';g.add(bar);const trm=new T.Mesh(new T.SphereGeometry(.035,8,6),brass);trm.position.set(0,.5,0);g.add(trm);box(g,0,.36,0,.06,.1,.06,metal);}
  else if(type==='arcbench'){ // oblouk kolem kmene: východní rameno (x≈.5) a jižní rameno (z≈.5) ve vlastních souřadnicích kusu; opěrka vně, zády ke kmeni se sedí uvnitř
   box(g,.5,.4,0,.46,.06,1.46,woodM[0]);box(g,-.25,.4,.5,1.46,.06,.46,woodM[1]);box(g,.5,.46,.5,.46,.06,.46,woodM[2]);
   for(const [x,z] of [[.66,-.66],[.34,-.66],[.66,.66],[.34,.2],[-.66,.66],[-.66,.34],[.1,.66],[-.2,.34]])box(g,x,.19,z,.06,.38,.06,beam);
   box(g,.76,.66,0,.05,.4,1.4,woodM[1]);box(g,-.25,.66,.76,1.4,.4,.05,woodM[2]);box(g,.76,.66,.76,.05,.4,.05,beam);
   box(g,.5,.46,-.25,.36,.05,.4,blanketM);}
  else if(type==='bed'){for(const x of [-.23,.23])for(const z of [-.7,.7])box(g,x,.75,z,.05,1.5,.05,beam);
   for(const y of [.3,.95]){box(g,0,y,0,.5,.06,1.5,woodM[0]);box(g,0,y+.07,.05,.42,.08,1.3,bunkM);box(g,0,y+.12,.35,.4,.04,.7,blanketM);box(g,0,y+.12,-.6,.28,.07,.2,pillowM);}
   box(g,0,1.2,.7,.5,.04,.04,beam);}
  else if(type==='crate'||type==='boxseat'){box(g,0,.18,0,.42,.36,.38,woodM[0]);for(const x of [-.17,.17])box(g,x,.19,.2,.04,.34,.03,beam);box(g,0,.38,0,.44,.04,.4,type==='boxseat'?blanketM:woodM[1]);}
  else if(type==='stool'||type==='footrest'){for(const x of [-.15,.15])for(const z of [-.14,.14])box(g,x,.13,z,.045,.26,.045,beam);box(g,0,.28,0,.4,.05,.36,type==='footrest'?clothM:woodM[1]);}
  else if(type==='rack'){box(g,0,.04,0,.38,.08,.32,beam);box(g,0,.52,0,.06,1,.06,beam);for(const y of [.72,.88])box(g,0,y,0,.38,.04,.04,woodM[1]);}
  else if(type==='frame'){box(g,0,.2,0,.38,.4,.05,woodM[0]);box(g,0,.2,.032,.29,.3,.012,bunkM);box(g,0,.2,.041,.19,.2,.01,clothM);}
  else if(type==='birdbox'){box(g,0,.24,0,.3,.4,.25,woodM[1]);box(g,0,.46,0,.38,.06,.32,woodM[0]);const hole=new T.Mesh(new T.CircleGeometry(.045,8),new T.MeshBasicMaterial({color:0x241a12}));hole.position.set(0,.27,.128);g.add(hole);}
  else if(type==='book'){box(g,0,.05,0,.3,.08,.37,clothM);box(g,0,.06,0,.27,.05,.33,pillowM);box(g,0,.1,0,.3,.018,.37,clothM);}
  else if(type==='lantern'){box(g,0,.1,0,.23,.08,.23,iron);box(g,0,.27,0,.15,.25,.15,flameMat);for(const x of [-.1,.1])box(g,x,.26,0,.025,.32,.025,iron);box(g,0,.44,0,.23,.06,.23,iron);}
  else if(type==='blanket'){box(g,0,.07,0,.4,.14,.3,blanketM);box(g,0,.15,0,.35,.025,.25,clothM);}
  else box(g,0,.2,0,.4,.4,.4,clothM);
  return g;}
 let furnSig='',furnItems=[];
 function updateFurniture(s){
  const C=window.Campaign,items=[];
  if(C&&C.furnitureView)for(const w of BL.list)if(w.editable)for(const v of C.furnitureView(s,w.id)||[])items.push({...v,deck:w.id});
  for(const id of new Set((s.d2.furnishing?.items||[]).map(i=>i.deck).filter(id=>/^p\d+$/.test(id))))
   for(const v of C.furnitureView(s,id))items.push({...v,deck:id});
  const floor=window.Floors?.active(s);if(floor?.shelf)items.push({id:'annexShelf',type:'shelf',x:floor.shelf.pos[0],z:floor.shelf.pos[1],y:floor.y,yaw:Math.PI-Math.atan2(floor.e[1],floor.e[0])});
  const sig=items.map(v=>[v.id,v.type,v.x,v.z,v.y,v.rot,v.yaw,v.hearth].join(',')).join(';');
  if(sig!==furnSig){furnSig=sig;while(furnGroup.children.length)furnGroup.remove(furnGroup.children[0]);furnItems=[];
   for(const v of items){const m=furnModel(v.type);m.position.set(v.x,v.y+(v.hearth ? .55 : 0),v.z);m.rotation.y=v.yaw??-(v.rot||0)*Math.PI/2;const L=v.type==='shelf'?shelfLoad(m,[.125,.545,.965],.98):null;furnGroup.add(m);furnItems.push({v,m,L});}
  }
  for(const it of furnItems){if(it.L)showLoad(it.L,C.shelfVisual(C.shelfContents(s,it.v.id)));if(it.v.type==='cauldron'){const fl=it.m.getObjectByName('cauldronFlame');if(fl)fl.visible=!it.v.hearth&&s.d2.cauldronFuel>0;}}
  // louče: plamen mrká, jedno světlo u nejbližší louče k hráči (jen v noci)
  let best=null,bd=1e9;for(const it of furnItems)if(it.v.type==='torch'){const d=Math.hypot(it.v.x-s.x,it.v.z-s.z,(it.v.y-s.y)*.5);if(d<bd){bd=d;best=it;}const fl=it.m.getObjectByName('flame');if(fl){const t=s.time;fl.scale.set(1+.15*Math.sin(t*11+it.v.x*7),1+.25*Math.sin(t*8.3+it.v.z*5),1);}}
  const night=Math.max(0,Math.min(1,(s.dark-.3)/.4));
  if(best&&night>0){torchLight.position.set(best.v.x,best.v.y+1.15,best.v.z);torchLight.intensity=(1.5+.7*(window.Atmosphere?.flicker(s.time*1.15+3)??.5))*night;}else torchLight.intensity=0;
 }

 // ---------- elektřina: kabely jsou vidět vždy (i mimo editor), lampy svítí podle Wires.state; značky svorek jen v editoru ----------
 const lampLight=new T.PointLight(col(0xffd890),0,8,1.6);lampLight.castShadow=false;root.add(lampLight);
 const cableRed=new T.MeshStandardMaterial({color:col(0xb3261e),roughness:.6}),cableBlack=new T.MeshStandardMaterial({color:col(0x17150f),roughness:.6}),clipM=new T.MeshStandardMaterial({color:col(0x8f8a7c),roughness:.5}),wireGroup=new T.Group(),markGroup=new T.Group(),prevGroup=new T.Group();root.add(wireGroup,markGroup,prevGroup);
 const pvOk=new T.MeshBasicMaterial({color:col(0x62e06a),fog:false,transparent:true,opacity:.9,depthTest:false}),pvBad=new T.MeshBasicMaterial({color:col(0xe85a48),fog:false,transparent:true,opacity:.9,depthTest:false}); // náhled se kreslí přes korunu stromů
 const mkIdle=new T.MeshBasicMaterial({color:col(0xffd27a),fog:false,depthTest:false,transparent:true,opacity:.95}),mkSel=new T.MeshBasicMaterial({color:col(0x62e06a),fog:false,depthTest:false,transparent:true,opacity:.95}),mkJunc=new T.MeshBasicMaterial({color:col(0x7fd0ff),fog:false,depthTest:false,transparent:true,opacity:.95}),mkLine=new T.MeshBasicMaterial({color:col(0xe2c07a),fog:false,depthTest:false,transparent:true,opacity:.85}),mkBeam=new T.MeshBasicMaterial({color:col(0xf0dca0),fog:false,depthTest:false,transparent:true,opacity:.95}),mkBat=new T.MeshBasicMaterial({color:col(0xff9a4a),fog:false,depthTest:false,transparent:true,opacity:.95}),mkHover=new T.MeshBasicMaterial({color:col(0xffffff),fog:false,depthTest:false,transparent:true,opacity:.95});
 const tubeOf=(pts,r,mat)=>{const cv=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(p[0],p[1],p[2])));const m=new T.Mesh(new T.TubeGeometry(cv,Math.max(8,pts.length*2),r,5,false),mat);m.frustumCulled=false;return m;};
 // Dvojice červený + černý: žíly jdou vedle sebe a cestou se volně proplétají, na koncích se sejdou ve svorce.
 function strand(pts,side){const n=pts.length;let nx=1,nz=0;return pts.map((q,i)=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(n-1,i+1)],dx=b[0]-a[0],dz=b[2]-a[2],L=Math.hypot(dx,dz);if(L>.02){nx=-dz/L;nz=dx/L;}
  const k=side*Math.min(1,i/2,(n-1-i)/2)*(.042+.028*Math.sin(i*.7));return [q[0]+nx*k,q[1],q[2]+nz*k];});}
 const westRope=tubeOf(Array.from({length:25},(_,i)=>BridgeGeometry.create(BL.decks.west.ladder[0],BL.decks.west.ladder[1],BL.decks.west.sag,.7).point(i/24)),.055,ropeMat);westRope.visible=false;root.add(westRope);
 const westTie=tubeOf([BL.decks.west.ladder[1],[BL.decks.west.tree[0]+(BL.decks.west.ladder[1][0]-BL.decks.west.tree[0])*.4,BL.decks.west.y,BL.decks.west.tree[1]+(BL.decks.west.ladder[1][2]-BL.decks.west.tree[1])*.4]],.055,ropeMat);westTie.visible=false;root.add(westTie);
 const upperLadder=new T.Group(),upperDeck=new T.Group();root.add(upperLadder,upperDeck);upperLadder.visible=upperDeck.visible=false;
 {const U=window.UpperBuild;if(U){for(const x of [U.A[0]-.27,U.A[0]+.27])box(upperLadder,x,(U.A[1]+U.B[1])/2,U.A[2],.08,U.B[1]-U.A[1]+.15,.08,beam);for(let y=U.A[1]+.15;y<U.B[1];y+=.27)box(upperLadder,U.A[0],y,U.A[2],.55,.055,.07,boards[0]);
  const [l,b,r,f]=U.RECT,[tx,tz]=U.TREE,n=12,d=(f-b)/n;for(let i=0;i<n;i++){const z=b+(i+.5)*d,parts=Math.abs(z-tz)<.72?[[l,tx-.72],[tx+.72,r]]:[[l,r]];for(const [x0,x1] of parts)if(x1>x0)box(upperDeck,(x0+x1)/2,U.B[1]-.05,z,x1-x0,.1,d-.012,boards[i%boards.length]);}
  for(const [x,z] of [[l+.1,b+.1],[r-.1,b+.1],[l+.1,f-.1],[r-.1,f-.1]])beamBetween(upperDeck,[tx,U.B[1]-1,tz],[x,U.B[1]-.1,z],.08,.08,beam);}}
 const clearG=g=>{while(g.children.length){const c=g.children[0];g.remove(c);c.traverse(o=>o.geometry?.dispose());}};
 const anchorGroup=new T.Group();root.add(anchorGroup);let anchorSig='';
 let stateT=0,wireSig='',wireState=null,edit=null,editSig='';
 // Trámy: skutečné klády mezi kotvami na kmenech, vidět vždy (i po zavření editoru). Nemají kolizi ani nepohodou chůzi – zatím nejsou pochozí.
 const beamGroup=new T.Group();root.add(beamGroup);let beamSig='';const beamUp=new T.Vector3(0,1,0);
 function updateBeams(s){const B=window.Beams;if(!B||!s.d2)return;const v=B.view(s),sig=JSON.stringify(v.map(x=>[x.id,x.from,x.to]));if(sig===beamSig)return;beamSig=sig;clearG(beamGroup);
  for(const b of v){const a=new T.Vector3(...b.from),c=new T.Vector3(...b.to),len=a.distanceTo(c),m=new T.Mesh(new T.CylinderGeometry(.11,.13,len,8),woodM[1]);m.position.copy(a).add(c).multiplyScalar(.5);m.quaternion.setFromUnitVectors(beamUp,c.clone().sub(a).normalize());m.castShadow=true;beamGroup.add(m);
   for(const p of [a,c]){const br=new T.Mesh(new T.SphereGeometry(.09,8,6),brass);br.position.copy(p);beamGroup.add(br);}}}
 // Lávky z editoru (spans.js): stejná visutá lávka jako ostatní, vidět vždy; sestavuje se jen při změně seznamu
 const spanGroup=new T.Group();root.add(spanGroup);let spanSig='';
 function updateSpans(s){const SP=window.Spans;if(!SP||!s.d2)return;const v=[...SP.view(s),...(window.TreeDecks?.routes(s)||[])],sig=JSON.stringify(v.map(x=>[x.id,x.from,x.to,x.sag]));if(sig===spanSig)return;spanSig=sig;clearG(spanGroup);
  for(const x of v){const g=hangingBridge({ladder:[x.from,x.to],sag:x.sag,cornerSupport:String(x.id).startsWith('tree:')});g.userData.span=x.id;spanGroup.add(g);}}
 // Výprava: skutečné lano a po dokončení pochozí paluba kolem stejného kmene.
 const expeditionGroup=new T.Group();root.add(expeditionGroup);let expeditionSig='';
 function updateExpedition(s){const all=window.TreeExpedition?.viewAll(s)||[],sig=JSON.stringify(all.map(v=>[v.id,v.source.id,v.tree.id,v.built,v.bridge]));if(sig===expeditionSig)return;expeditionSig=sig;clearG(expeditionGroup);for(const v of all){
  if(v.bridge)expeditionGroup.add(hangingBridge({ladder:[v.from,v.to],sag:v.sag}));
  else{const curve=BridgeGeometry.create(v.from,v.to,v.sag,.7),pts=Array.from({length:25},(_,i)=>curve.point(i/24));expeditionGroup.add(tubeOf(pts,.055,ropeMat));}
  expeditionGroup.add(tubeOf([v.to,[v.tree.x+(v.to[0]-v.tree.x)*.4,3.3,v.tree.z+(v.to[2]-v.tree.z)*.4]],.055,ropeMat));
  if(v.built)TreeExpedition.boardRects(v).forEach(([l,b,r,f],i)=>{if(r>l&&f>b)box(expeditionGroup,(l+r)/2,3.25,(b+f)/2,r-l,.1,f-b,boards[i%boards.length]);});
 }}
 // Podlahový díl mezi stromy (floors.js): pochozí prkna nad trámem + žebřík z plošiny. Vidět vždy; náhled v editoru (průsvitný) jen při výběru.
 // Plošiny na stromech (tree-decks.js): prkna s otvory pro kmeny, obvodové trámy, šikmé vzpěry ke kmeni a žebřík (u průlezu svislý).
 const treeDeckGroup=new T.Group();root.add(treeDeckGroup);const treeDeckPrev=new T.Group();root.add(treeDeckPrev);let treeDeckSig='',treeDeckPrevSig='';
 function treeDeckGeometry(g,v,mats,rail){const [l,b,r,f]=v.rect,y=v.y,n=Math.max(4,Math.round((f-b)/.24)),dz=(f-b)/n,holes=v.supports.map(p=>({x:p.x,z:p.z,R:p.r+.1}));
  for(let i=0;i<n;i++){const lo=b+i*dz,hi=lo+dz,cuts=[];
   for(const h of holes){const near=Math.max(0,lo-h.z,h.z-hi);if(near<h.R){const half=Math.sqrt(h.R*h.R-near*near);cuts.push([h.x-half,h.x+half]);}}
   cuts.sort((p,q)=>p[0]-q[0]);let x0=l;for(const [c0,c1] of [...cuts,[r,r]]){const x1=Math.min(c0,r);if(x1-x0>.04)box(g,(x0+x1)/2,y-.03,(lo+hi)/2,x1-x0,.06,dz-.02,mats[i%mats.length]);x0=Math.max(x0,c1);}}
  const bm=mats.length>1?beam:mats[0];
  for(const [p,q] of [[[l,b],[r,b]],[[l,f],[r,f]],[[l,b],[l,f]],[[r,b],[r,f]]])beamBetween(g,[p[0],y-.13,p[1]],[q[0],y-.13,q[1]],.12,.12,bm);
  for(const p of v.supports)for(const [x,z] of [[l,(b+f)/2],[r,(b+f)/2]])if(Math.abs(p.z-(b+f)/2)<(f-b)/2){const px=Math.max(l,Math.min(r,x));beamBetween(g,[p.x+Math.sign(px-p.x)*p.r*.8,y-.13,p.z],[px,y-.13,p.z],.1,.1,bm);}
  for(const br of v.braces||[]){const p=v.supports.find(q=>q.tree===br.tree)||v.supports[0],dx=br.corner[0]-p.x,dz2=br.corner[1]-p.z,L=Math.hypot(dx,dz2)||1;
   beamBetween(g,[p.x+dx/L*p.r*.9,y-1.5,p.z+dz2/L*p.r*.9],[br.corner[0]-dx/L*.15,y-.16,br.corner[1]-dz2/L*.15],.1,.1,bm);}
  if(v.ladder){const [A0,B0]=v.ladder,A=new T.Vector3(...A0),B=new T.Vector3(...B0),dir=B.clone().sub(A),len=dir.length(),hx=B0[0]-A0[0],hz=B0[2]-A0[2],hl=Math.hypot(hx,hz),
    side=hl>.05?new T.Vector3(-hz/hl,0,hx/hl).multiplyScalar(.2):new T.Vector3(.2,0,0),th=Math.atan2(side.z,side.x);
   for(const sg of [-1,1]){const m=new T.Mesh(new T.CylinderGeometry(.035,.035,len,6),rail);m.position.copy(A).add(B).multiplyScalar(.5).addScaledVector(side,sg);m.quaternion.setFromUnitVectors(beamUp,dir.clone().normalize());m.castShadow=true;g.add(m);}
   const k=Math.max(3,Math.round(len/.35));for(let i=1;i<k;i++){const q=A.clone().lerp(B,i/k),m=new T.Mesh(new T.CylinderGeometry(.025,.025,.4,5),rail);m.position.copy(q);m.rotation.z=Math.PI/2;m.rotation.y=-th;g.add(m);}}}
 function drawTreeDeck(g,v,mats,rail){if(!v.sections){treeDeckGeometry(g,v,mats,rail);return;}
  const [shaped,core]=v.sections,[l,b,r,f]=core,[a,c,d,e]=shaped;
  treeDeckGeometry(g,{...v,rect:shaped},mats,rail);
  for(const rect of [[l,b,Math.min(r,a),f],[Math.max(l,d),b,r,f],[Math.max(l,a),b,Math.min(r,d),Math.min(f,c)],[Math.max(l,a),Math.max(b,e),Math.min(r,d),f]]){
   if(rect[2]-rect[0]>.04&&rect[3]-rect[1]>.08)treeDeckGeometry(g,{rect,y:v.y,supports:v.supports},mats,rail);}}
 function treeDeckRope(draft){const tree=draft&&window.Trees?.tree(draft.tree);if(tree){const {x,z,r}=tree,y=draft.y,R=r+.09;
   for(const dy of [.14,.24])treeDeckGroup.add(tubeOf(Array.from({length:25},(_,i)=>{const a=i/24*Math.PI*2;return [x+R*Math.cos(a),y+dy,z+R*Math.sin(a)];}),.035,ropeMat));
   treeDeckGroup.add(tubeOf([[x+R,y+.24,z],[x+R+.16,y-.2,z],[x+R+.06,Math.max(.4,y-2.2),z+.06]],.035,ropeMat));}}
 function treeSpanLine(g,[a,b],mat){const len=Math.hypot(a[0]-b[0],a[2]-b[2]),curve=BridgeGeometry.create(a,b,Math.min(.38,.09+.025*len),.7);
  g.add(tubeOf(Array.from({length:25},(_,i)=>curve.point(i/24)),.04,mat));}
 function updateTreeDecks(s){const TDk=window.TreeDecks;if(!TDk||!s.d2)return;
  const all=TDk.view(s),draft=TDk.draftOf(s),m=TDk.martaView(s),mRope=!!s.d2.martaBuild&&!s.d2.deck2;
  const sig=JSON.stringify([all.map(v=>[v.id,v.rect,v.y,v.ladder,v.span,v.braces.length]),draft?.tree,draft?.y,m?.sections,mRope]);
  if(sig===treeDeckSig)return;treeDeckSig=sig;clearG(treeDeckGroup);for(const v of all){treeDeckGeometry(treeDeckGroup,v.span?{...v,ladder:null}:v,woodM,woodM[2]);if(v.span==='pending')treeSpanLine(treeDeckGroup,v.ladder,ropeMat);}
  if(m?.ok)drawTreeDeck(treeDeckGroup,m,woodM,woodM[2]);
  if(mRope)treeDeckRope({...TDk.martaTarget,y:H});treeDeckRope(draft);}
 const tdPrevOk=new T.MeshBasicMaterial({color:col(0x8fe0a0),transparent:true,opacity:.55,depthWrite:false,depthTest:false}),tdPrevBad=new T.MeshBasicMaterial({color:col(0xe07a6a),transparent:true,opacity:.55,depthWrite:false,depthTest:false});
 function setTreeDeckPreview(p){const sig=p?JSON.stringify([p.ok,p.rect,p.sections,p.y,p.ladder,p.span,p.spans,(p.braces||[]).length]):'';if(sig===treeDeckPrevSig)return;treeDeckPrevSig=sig;clearG(treeDeckPrev);if(!p||!p.rect)return;
  const m=p.ok?tdPrevOk:tdPrevBad;drawTreeDeck(treeDeckPrev,{...p,supports:p.supports||[]},[m],m);if(p.span)treeSpanLine(treeDeckPrev,p.span,m);for(const line of p.spans||[])treeSpanLine(treeDeckPrev,line,m);treeDeckPrev.traverse(o=>{o.renderOrder=999;});}
 const floorGroup=new T.Group();root.add(floorGroup);const floorPrev=new T.Group();root.add(floorPrev);let floorSig='',floorPrevSig='';
 function floorGeometry(g,v,mat,rail){const a=v.a,L=v.L,w=v.w,th=Math.atan2(v.e[1],v.e[0]),pl=new T.Group();pl.position.set(a[0],v.y,a[1]);pl.rotation.y=-th;g.add(pl);
  const n=5,pw=w/n;for(let i=0;i<n;i++){const m=new T.Mesh(new T.BoxGeometry(L,.08,pw-.03),mat[i%mat.length]);m.position.set(L/2,-.04,-w/2+pw*(i+.5));m.castShadow=m.receiveShadow=true;pl.add(m);}
  if(v.ladder){const [f,t2]=v.ladder,A=new T.Vector3(...f),B=new T.Vector3(...t2),dir=B.clone().sub(A),len=dir.length(),side=new T.Vector3(v.e[0],0,v.e[1]).multiplyScalar(.2);
   for(const sg of [-1,1]){const r=new T.Mesh(new T.CylinderGeometry(.035,.035,len,6),rail);r.position.copy(A).add(B).multiplyScalar(.5).addScaledVector(side,sg);r.quaternion.setFromUnitVectors(beamUp,dir.clone().normalize());r.castShadow=true;g.add(r);}
   const k=Math.max(3,Math.round(len/.4));for(let i=1;i<k;i++){const q=A.clone().lerp(B,i/k),m=new T.Mesh(new T.CylinderGeometry(.025,.025,.4,5),rail);m.position.copy(q);m.rotation.z=Math.PI/2;m.rotation.y=-th;g.add(m);}}}
 // Plátěná střecha nad podlahou (floors.js roof): šikmé plátno přesně v orientaci a šířce podlahy na čtyřech sloupcích na hranách (Floors.roofPosts); náhled = modrý stín.
 const floorRoofMat=tarpMat.clone();floorRoofMat.transparent=true;floorRoofMat.side=T.DoubleSide;let floorRoofOn=false,floorRoofK=.95,floorRoofPrevOn=false;
 function floorRoofGeometry(g,v,mat,withPosts){const th=Math.atan2(v.e[1],v.e[0]),m=Math.max(.6,.28*v.L),len=v.L-2*m+.5,pl=new T.Group();
  pl.position.set(v.a[0],v.y+2.12,v.a[1]);pl.rotation.y=-th;g.add(pl);
  const sh=new T.Mesh(new T.BoxGeometry(len,.04,v.w+.6),mat);sh.position.set(v.L/2,0,0);sh.rotation.x=.1;sh.castShadow=false;pl.add(sh);
  if(withPosts)for(const [x,z] of v.roof?v.roof.posts:[]){const p=box(g,x,v.y+1.07,z,.09,2.14,.09,beam);}}
 const floorRoofPrev=new T.Group();root.add(floorRoofPrev);let floorRoofPrevSig='';
 function setFloorRoofPreview(on){floorRoofPrevOn=!!on;floorRoofPrevSig=null;}
 function updateFloors(s,dt=0){const F=window.Floors;if(!F||!s.d2)return;const v=F.active(s),sig=v?JSON.stringify([v.id,v.a,v.b,v.y,v.ladder,v.roof?1:0,!!v.annex]):'';
  if(sig!==floorSig){floorSig=sig;clearG(floorGroup);if(v){floorGeometry(floorGroup,v,woodM,woodM[2]);if(v.roof)floorRoofGeometry(floorGroup,v,floorRoofMat,true);
   if(v.annex){const a=v.world(v.L/2-1,1.5);floorGeometry(floorGroup,{a,L:2,w:2,y:v.y,e:v.e},woodM,woodM[2]);
    for(const u of [v.L/2-.8,v.L/2+.8]){const A=v.world(u,.2),B=v.world(u,2.4);beamBetween(floorGroup,[A[0],v.y-.18,A[1]],[B[0],v.y-.18,B[1]],.14,.14,beam);}}}}
  // střecha se zprůhlední, když hráč stojí na podlaze (jinak by plátno schovalo postavu); jinak téměř plná
  const tgt=s.level===F.LEVEL?.3:.95;floorRoofK+=(tgt-floorRoofK)*(dt?Math.min(1,dt*6):1);floorRoofMat.opacity=floorRoofK;floorRoofMat.depthWrite=floorRoofK>.9;
  const psig=floorRoofPrevOn&&v&&!v.roof?JSON.stringify([v.id,v.a,v.b,v.y]):'';if(psig!==floorRoofPrevSig){floorRoofPrevSig=psig;clearG(floorRoofPrev);
   if(psig){const pm=new T.MeshBasicMaterial({color:roofTint,transparent:true,opacity:.5,depthWrite:false,depthTest:false,side:T.DoubleSide});floorRoofGeometry(floorRoofPrev,{...v,roof:{posts:F.roofPosts(v)}},pm,false);
    for(const [x,z] of F.roofPosts(v)){const pp=new T.Mesh(new T.BoxGeometry(.09,2.14,.09),pm);pp.position.set(x,v.y+1.07,z);floorRoofPrev.add(pp);}floorRoofPrev.traverse(o=>{o.renderOrder=999;});}}}
 const prevOk=new T.MeshBasicMaterial({color:col(0x8fe0a0),transparent:true,opacity:.55,depthWrite:false,depthTest:false}),prevBad=new T.MeshBasicMaterial({color:col(0xe07a6a),transparent:true,opacity:.55,depthWrite:false,depthTest:false});
 function setFloorPreview(p){const sig=p?JSON.stringify([p.ok,p.a,p.b,p.y,p.ladder]):'';if(sig===floorPrevSig)return;floorPrevSig=sig;clearG(floorPrev);if(!p||!p.a||!p.b)return;
  const dx=p.b[0]-p.a[0],dz=p.b[1]-p.a[1],L=Math.hypot(dx,dz)||1;floorGeometry(floorPrev,{a:p.a,L,w:p.width||1,y:p.y,e:[dx/L,dz/L],ladder:p.ladder||null},[p.ok?prevOk:prevBad],p.ok?prevOk:prevBad);floorPrev.traverse(o=>{o.renderOrder=999;});} // náhled se kreslí přes korunu stromů, jinak ho v editoru nevidět
 function updateWires(s,dt=0){const W=window.Wires,d=s.d2;if(!W||!d)return;
  const lamps=furnItems.filter(it=>it.v.type==='lamp'),sig=(d.wheel?1:0)+'|'+JSON.stringify(d.wires||[])+'|'+lamps.map(it=>it.v.id+it.v.x+it.v.z).join(',');
  const nowT=performance.now(),refresh=d.wheel&&nowT-stateT>350;if(refresh){stateT=nowT;wireState=W.state(s);}
  if(sig!==wireSig){wireSig=sig;wireState=d.wheel?W.state(s):null;stateT=nowT;clearG(wireGroup);
   if(wireState){const tm=Object.fromEntries(wireState.terminals.map(x=>[x.id,x]));for(const w of wireState.wires)if(tm[w.a]&&tm[w.b]){const r=W.route(s,tm[w.a],tm[w.b],W.seedOf(w.id));const g=new T.Group();wireGroup.add(g);g.add(tubeOf(strand(r.points,-1),.026,cableRed),tubeOf(strand(r.points,1),.026,cableBlack));for(const q of r.clips)box(g,q[0],q[1]+.01,q[2],.1,.035,.1,clipM);}}}
  // svorky na kmenech jsou vidět vždy: kovová objímka kolem kmene + mosazný šroub (jen spojovací uzly)
  {const an=d.wheel?W.anchors(s):[],as=an.map(x=>x.id+x.pos.join(',')).join(';');if(as!==anchorSig){anchorSig=as;clearG(anchorGroup);
   for(const x of an){const ring=new T.Mesh(new T.TorusGeometry(Math.hypot(x.pos[0]-x.tree[0],x.pos[2]-x.tree[1])-.02,.035,5,18),metal);ring.rotation.x=Math.PI/2;ring.position.set(x.tree[0],x.pos[1],x.tree[1]);anchorGroup.add(ring);
    const bolt=new T.Mesh(new T.SphereGeometry(.07,8,6),brass);bolt.position.set(...x.pos);anchorGroup.add(bolt);}}}
  if(window.Scrap){const st=window.Scrap.status(s);scrapG.forEach((g,i)=>{g.visible=!!st[i]&&!st[i].done;});const gl=window.Scrap.glow(s).available;glowG.visible=gl;
   if(gl){const t=performance.now()*.001;glowDots.forEach(m=>{const u=m.userData;m.position.set(Math.cos(t*u.sp+u.a)*u.r-.55,u.h+Math.sin(t*1.3+u.a)*.12,Math.sin(t*u.sp*.8+u.a)*u.r);});}}
  wheelG.visible=!!d.wheel;wreckG.visible=s.day>=4&&!!d.wheel&&!d.salvaged;dynamoFind.visible=s.day>=4&&!!d.barrel&&!d.dynamo;
  {const q=d.story;radioG.visible=!!q&&q.stage>=1;parcelG.visible=!!q&&(q.stage===3&&q.stageDay===s.day||!!q.pending);}
  updateDefense(s);updateVoice(s);
  {const q=d.depot?.stage;roadG.visible=q===1;infirmG.visible=q===4;}
  {const b=d.beacon,on=!!b&&(!!b.attempt||b.doneDay!=null),night=Math.max(0,Math.min(1,(s.dark-.3)/.4));beaconG.visible=!!b&&b.stage>=2;beaconRefl.visible=!!b&&b.stage>=3;
   beaconBulbM.color.setHex(on?0xffe9b0:0x4a3f30);beaconLight.intensity=on?.7+2.6*night:0;if(on)beaconRefl.rotation.y=(performance.now()*.0004)%(Math.PI*2);}
  if(wheelRot&&d.wheel)wheelRot.rotation.x=-(performance.now()*.0012)%(Math.PI*2);
  // lampy: jas žárovky podle skutečné úrovně napájení; jedno bodové světlo u nejbližší svítící lampy
  const night=Math.max(0,Math.min(1,(s.dark-.3)/.4));let best=null,bd=1e9,bl=0;
  for(const it of lamps){const L=wireState?.lamps['lamp:'+it.v.id]?.level||0,b=it.m.getObjectByName('bulb');
   if(b)b.material.color.setRGB(.29+.71*L,.25+.6*L,.19+.33*L);it.level=L;
   if(L>0){const dd=Math.hypot(it.v.x-s.x,it.v.z-s.z,(it.v.y-s.y)*.5);if(dd<bd){bd=dd;best=it;bl=L;}}}
  if(best){lampLight.position.set(best.v.x,best.v.y+.75,best.v.z);lampLight.intensity=bl*(.9+1.7*night);}else lampLight.intensity=0;
  // turbína se točí podle výkonu větru, ukazatel baterie podle nabití
  for(const it of furnItems){if(it.v.type==='turbine'){const r=it.m.getObjectByName('rotor'),w=W.production(s,'turbine');if(r)r.rotation.z=(r.rotation.z-w*.04*Math.min(dt||0,.1)*10)%(Math.PI*2);}
   else if(it.v.type==='battery'){const g=it.m.getObjectByName('gauge'),ch=(d.energy?.charge?.[it.v.id]||0)/W.BATTERY_CAPACITY;if(g){g.scale.x=Math.max(.04,ch);g.position.x=-.15*(1-Math.max(.04,ch));g.material.color.setRGB(.85*(1-ch)+.2,.3+.55*ch,.2);}}}
  updateBeams(s);updateFloors(s,dt);updateSpans(s);updateExpedition(s);updateTreeDecks(s);
  // editor kabelů (značky a náhled)
  const es=JSON.stringify(edit)+'|'+wireSig;
  if(es!==editSig){editSig=es;clearG(markGroup);clearG(prevGroup);
   if(edit){for(const m of edit.markers||[]){const sp=new T.Mesh(new T.SphereGeometry(m.sel?.34:m.hover?.3:.26,12,8),m.sel?mkSel:m.hover?mkHover:m.kind==='junction'?mkJunc:m.kind==='battery'?mkBat:m.kind==='anchor'?mkBeam:mkIdle);sp.position.set(...m.pos);sp.renderOrder=20;markGroup.add(sp);}
    for(const l of edit.lines||[])prevGroup.add(tubeOf([l[0],l[1]],.07,mkLine));
    if(edit.preview?.points){const tb=tubeOf(edit.preview.points,edit.preview.r||.07,edit.preview.ok?pvOk:pvBad);tb.renderOrder=30;prevGroup.add(tb);}}}
  markGroup.visible=!!edit;
 }
 // ---------- obsah regálů: skutečné zásoby (Campaign.shelfContents) → konzervy, bedny brambor, pytlíky osiva, krabičky hřebíků ----------
 const canM=surface(0xb9b4a4),canTop=surface(0xd8d3c4),crateM=surface(0x9a7444),potM=surface(0xb08a52),bagM=surface(0xc8b27a),nailM=surface(0x5b5f66),canGeo=new T.CylinderGeometry(.04,.04,.11,10),plankM=surface(0xb98f58),shelfLogM=surface(0x6e4b2c),shelfLogGeo=new T.CylinderGeometry(.04,.04,.3,8);
 function shelfLoad(g,tops,w){const grp=new T.Group(),k=w/.7,cans=[],crates=[],seeds=[],nails=[],planks=[],logs=[];g.add(grp);
  for(let i=0;i<9;i++){const c=new T.Mesh(canGeo,canM);c.position.set(((i%3)-1)*.2*k,tops[0]+.055,(Math.floor(i/3)-1)*.1);c.castShadow=true;grp.add(c);cans.push(c);}
  for(let i=0;i<3;i++){const cr=new T.Group();cr.position.set((i-1)*.23*k,tops[1],0);box(cr,0,.06,0,.2*Math.min(1.3,k),.12,.2,crateM);for(const [px,pz] of [[-.05,-.04],[.05,.03],[0,.06]])box(cr,px,.135,pz,.07,.05,.07,potM);grp.add(cr);crates.push(cr);}
  for(let i=0;i<3;i++){const b=box(grp,(i-1)*.13*k-.12*k,tops[2]+.075,0,.1,.15,.09,bagM);seeds.push(b);}
  for(let i=0;i<2;i++){const b=box(grp,(.2+i*.12)*k,tops[2]+.04,0,.1,.08,.1,nailM);nails.push(b);}
  // Na horní desce: vlevo hromádka prken, vpravo špalky klád (nosí se v rukou, proto jsou nahoře, ne v policích).
  const top=tops[2]+.03;
  for(let i=0;i<6;i++){const b=box(grp,-.17*k+(i%2?.012:-.012),top+.015+i*.03,0,.3*Math.min(1.3,k),.03,.15,plankM);planks.push(b);}
  for(let i=0;i<4;i++){const l=new T.Mesh(shelfLogGeo,shelfLogM);l.rotation.x=Math.PI/2;l.position.set((.07+i*.085)*k,top+.04,0);l.castShadow=true;grp.add(l);logs.push(l);}
  return {grp,cans,crates,seeds,nails,planks,logs,sig:'',vis:{cans:0,crates:0,seeds:0,nails:0,planks:0,logs:0}};}
 function showLoad(L,v){const sig=v.cans+','+v.crates+','+v.seeds+','+v.nails+','+v.planks+','+v.logs;L.vis=v;if(sig===L.sig)return;L.sig=sig;
  L.cans.forEach((m,i)=>{m.visible=i<v.cans;});L.crates.forEach((m,i)=>{m.visible=i<v.crates;});L.seeds.forEach((m,i)=>{m.visible=i<v.seeds;});L.nails.forEach((m,i)=>{m.visible=i<v.nails;});L.planks.forEach((m,i)=>{m.visible=i<v.planks;});L.logs.forEach((m,i)=>{m.visible=i<v.logs;});}
 const shelves=[sites.shelf1,sites.shelf2].map(p=>{const g=group(p);for(const x of [-.32,.32])for(const z of [-.16,.16])box(g,x,.63,z,.06,1.24,.06,beam);for(let i=0;i<3;i++)box(g,0,.16+i*.47,0,.7,.06,.36,boards[i]);g.userData.load=shelfLoad(g,[.19,.66,1.13],.7);return g;});
 // ---------- přesouvatelné vybavení hlavní plošiny: polohy čte z P.fire/P.saw (platform je drží podle s.d2.fixtures) a sites.shelf1 ----------
 const WS=BL.decks.workshop,clampWs=(x,z)=>[Math.max(WS.rect[0]+.5,Math.min(WS.rect[2]-.5,x)),Math.max(WS.rect[1]+.3,Math.min(WS.rect[3]-.45,z))];
 function moveFixtures(s){
  basket.position.set(P.fire[0],P.fire[1],P.fire[2]);fire.position.set(P.fire[0],P.fire[1]+.24,P.fire[2]);fireObs.x=P.fire[0];fireObs.z=P.fire[2];
  saw.position.set(P.saw[0],P.saw[1],P.saw[2]);sawObs.x=P.saw[0];sawObs.z=P.saw[2];
  const moved=Math.hypot(P.saw[0]-SAW0[0],P.saw[2]-SAW0[2])>1e-4,so=moved?[[0,-.62],[.1,.7]]:[[.02,-.88],[.14,1.05]];
  const [sx,sz]=moved?clampWs(P.saw[0]+so[0][0],P.saw[2]+so[0][1]):[P.saw[0]+so[0][0],P.saw[2]+so[0][1]],[px,pz]=moved?clampWs(P.saw[0]+so[1][0],P.saw[2]+so[1][1]):[P.saw[0]+so[1][0],P.saw[2]+so[1][1]];
  stock.position.set(sx,P.saw[1],sz);plankStack.position.set(px,P.saw[1],pz);
  const C=window.Campaign;
  ['shelf1','shelf2'].forEach((k,i)=>{const [x,z]=C.fixturePos(s,k),g=shelves[i];g.position.set(x,sites[k][1],z);g.rotation.y=C.fixtureRot(s,k)*Math.PI/2;g.userData.load&&showLoad(g.userData.load,C.shelfVisual(C.shelfContents(s,k)));});
 }
 const stool=group(sites.martaStool), chest=group(sites.martaChest);
 for(const x of [-.12,.12])for(const z of [-.11,.11])box(stool,x,.16,z,.045,.32,.045,beam);
 box(stool,0,.34,0,.34,.06,.31,boards[1]);
 for(let i=0;i<3;i++)box(chest,0,.045+i*.08,0,.54,.078,.31,boards[i]);
 box(chest,0,.27,0,.58,.055,.35,boards[1]);for(const x of [-.2,.2])box(chest,x,.15,.166,.035,.23,.023,beam);
 const beds=[[-1.42,plan.height,-2.14],[-2.65,plan.height,-1.3]].map((p,i)=>{const g=group(p);box(g,0,.08,0,.72,.16,1.55,boards[i]);box(g,0,.19,0,.66,.08,1.46,earth);box(g,0,.25,.18,.67,.06,1.03,i?red:tarpMat);box(g,0,.25,-.53,.52,.11,.27,tarpMat);return g;});
 const assembling=group([0,0,0]);
 const pieces=Array.from({length:6},(_,i)=>box(assembling,0,0,0,.8,.075,.22,boards[i%boards.length]));
 function drawAssembly(job){
  assembling.visible=!!job?.site;if(!assembling.visible)return;
  assembling.position.set(...job.site);
  const p=Math.min(1,job.time/job.duration),fire=job.key==='fire';
  pieces.forEach((m,i)=>{const u=(p-i*.13)/.24;m.visible=u>0;if(!m.visible)return;
   const fall=1-T.MathUtils.smoothstep(u,0,1),row=(i%3-1)*.23;
   m.position.set(fire?Math.cos(i)*.27:0,.05+(i>=3?.10:0)+fall*.48,fire?Math.sin(i)*.27:row);
   m.rotation.set(0,fire?i: i>=3?Math.PI/2:0,fall*.4);m.scale.set(fire?.23:.8,.075,.22);
  });
 }
 const extras={update(s,dt=0){const d=s.d2,m=d.marta;moveFixtures(s);updateRoofs(s,dt);fadePlayerDeck(s,dt);debris.stones.visible=!d.stones;debris.tarp.visible=!d.tarp;debris.soil.visible=s.day>=3&&!d.soil&&!d.garden;debris.cans.visible=s.day>=3&&!d.cans;cover.visible=d.cover&&!designerOn;playerParts.visible=!!d.playerDeck;beds.forEach(g=>g.visible=d.beds);shelves.forEach((g,i)=>g.visible=d['shelf'+(i+1)]);
  beds[0].position.set(...(d.ownBed?.pos||(d.playerDeck?BL.decks.player.bed:plan.points.sleep)));
  beds[0].rotation.set(0,d.ownBed?.rot?Math.PI/2:0,0);
  if(d.carryOwnBed){beds[0].position.set(s.x+Math.sin(s.heading)*.4,s.y+.85,s.z+Math.cos(s.heading)*.4);beds[0].rotation.y=s.heading+Math.PI/2;}
  beds[1].position.set(...(d.martaBedMoved?(d.martaHome?.bed||P.martaBed):P.martaPickup));beds[1].rotation.set(0,0,0);
  if(m.carryBed){beds[1].position.set(m.x+Math.sin(m.heading)*.38,m.y+.8,m.z+Math.cos(m.heading)*.38);beds[1].rotation.set(0,m.heading+Math.PI/2,0);}
  stool.visible=d.martaStool===true;chest.visible=d.martaChest===true;
  brook.visible=true;if(brookFx)brookFx.update(s,dt);brookFind.visible=s.day>=4&&!d.barrel;collector.visible=!!d.collector;
  for(const p of bridgeParts){const complete=!!d[p.w.key]||(p.w.key==='bridgeEast'&&!!d.gardenDeck);p.bridge.visible=complete;p.deck.visible=complete||(p.w.id==='west'&&!!d.westBuild?.deck);}westRope.visible=westTie.visible=!!d.westBuild?.rope&&!d.bridgeWest;upperLadder.visible=!!d.upperBuild?.ladder;upperDeck.visible=!!d.upperBuild?.deck;
  updateFurniture(s);updateWires(s,dt);
  if(collectorWater){collectorWater.visible=(d.tank||0)>0;collectorWater.position.y=.2+.13*Math.min(3,d.tank||0);}
  shed.visible=shedYard.visible=s.day>=5;shedCrate.visible=!d.shed;shedNote.visible=!d.shed;if(shedFlag)shedFlag.rotation.y=Math.sin(performance.now()*.003)*.35;
  drawAssembly(d.job||(d.marta.pose==='bedwork'&&!d.beds?{site:beds[1].position.toArray(),time:d.buildBeds||0,duration:d.workDuration}:d.marta.pose==='work'&&!d.saw?{site:P.saw,time:d.buildSaw,duration:d.workDuration}:null));
 }};
 // dílna, oheň i truhlík jsou nahoře na plošině – tráva dole zůstává; jen koryto potoka je bez trávy
 const zones = [[sites.brook[0]-.5,-6.6,sites.brook[0]+1.6,24.6]];
 const threats = window.makeThreats ? window.makeThreats({T, scene, col, shadeTex, rand}) : null;
 let designerOn=false;
 return {animDebug, update, zones, brookDebug(){return brookFx?brookFx.info():null;}, setFloorPreview, setTreeDeckPreview, treeDeckDebug(){return {parts:treeDeckGroup.children.length,preview:treeDeckPrev.children.length};}, setFloorRoofPreview, setWires(e){edit=e&&e.markers?e:null;}, wiresDebug(){return {floorParts:floorGroup.children.length,floorRoofPrev:floorRoofPrev.children.length,floorRoofOpacity:+floorRoofMat.opacity.toFixed(2),wires:wireGroup.children.length,markers:markGroup.children.length,preview:prevGroup.children.length,anchors:anchorGroup.children.length,beams:beamGroup.children.length,floors:floorGroup.children.length,spans:spanGroup.children.length,floorPreview:floorPrev.children.length,wheel:wheelG.visible,find:dynamoFind.visible,lampLight:lampLight.intensity,lamps:furnItems.filter(i=>i.v.type==='lamp').map(i=>({id:i.v.id,level:i.level||0,color:i.m.getObjectByName('bulb')?.material.color.getHex()})),state:wireState?JSON.parse(JSON.stringify({lamps:wireState.lamps})):null};}, setDesigner(deck){designerOn=!!deck;designerDeckId=deck?deck.id:null;},
  // jen pro testy: kde regály stojí a kolik kusů obsahu je na polici vidět
  setPeople(list){peopleList=Array.isArray(list)?list:[];},
  peopleDebug(){return [...people].map(([k,p])=>({key:k,id:p.entry?.id,visible:!!p.visible,pos:[+p.g.position.x.toFixed(2),+p.g.position.y.toFixed(2),+p.g.position.z.toFixed(2)],pose:p.entry?.pose,skinned:!!p.anim,body:[+p.body.position.y.toFixed(2),+p.body.position.z.toFixed(2),+p.body.rotation.x.toFixed(2)],shadow:p.sh.visible}));},
  shelfDebug(){const out={};['shelf1','shelf2'].forEach((k,i)=>{const g=shelves[i];out[k]={pos:[g.position.x,g.position.z],rot:Math.round(g.rotation.y/(Math.PI/2)),visible:g.visible,vis:{...g.userData.load.vis}};});
   for(const it of furnItems)if(it.L)out[it.v.id]={pos:[it.m.position.x,it.m.position.z],rot:it.v.rot,visible:true,vis:{...it.L.vis}};return out;}};
};
