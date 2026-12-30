'use strict';
// Plošiny na stromech: hráč si sám založí plošinu na kmeni (trees.js) – vybere strom, patro, kudy kmen plošinou prochází
// (uprostřed / na hraně / v rohu), směr a rozměr. Čistá pravidla bez scény; v Node přes require.
// Přístup: žebřík z plošiny o 1,2–3,4 m níž (stávající paluba nebo jiná plošina na stromě); ze země ne.
// Stav: s.d2.treeDecks = [{id:'p1', tree, y, mode, side, w, d, level, parent, ladder:[[x,y,z],[x,y,z]], cost}], s.d2.treeDeckSerial.
// Pochozí jen pro hráče (Marta a komunita po ní nechodí, nábytek zatím ne). Žádný výpočet nosnosti – meze vyložení jsou v trees.js.
(() => {
 const isNode = typeof module !== 'undefined';
 const req = (p, g) => { try { return isNode ? require(p) : window[g]; } catch { return null; } };
 const BL = req('./base-layout.js', 'BaseLayout'), Tr = req('./trees.js', 'Trees'), C = req('./campaign.js', 'Campaign');
 const LEVEL_BASE = 13, MAX = 4, UNLOCK_DAY = 4, DY_MIN = 1.2, DY_MAX = 3.4, FOOT = .55, LADDER_BOX = .7, HATCH_BOX = .5, WALK_PAD = .22, EDGE = .08;
 const NOTE = 'První připojená plošina patří Martě. Další můžeš rozebrat, pokud jsou volné.';
 const POLICY = 'Rozebrání vrátí všechny klády a polovinu prken (zaokrouhleno dolů); hřebíky se ohnou. Nejde, když na plošině stojíš nebo z ní vede žebřík na další plošinu.';
 const KEYS = ['prkna', 'klady', 'hrebiky'];
 const WORD = {prkna: ['prkno', 'prkna', 'prken'], klady: ['kláda', 'klády', 'klád'], hrebiky: ['hřebík', 'hřebíky', 'hřebíků']};
 const word = (k, n) => `${n} ${WORD[k][n === 1 ? 0 : n > 1 && n < 5 ? 1 : 2]}`;
 const fin = Number.isFinite, p3 = a => Array.isArray(a) && a.length === 3 && a.every(fin);
 const open = s => !!(s && s.d2 && (s.day | 0) >= (s.d2.freePlatforms ? 2 : UNLOCK_DAY));
 const raw = s => Array.isArray(s?.d2?.treeDecks) ? s.d2.treeDecks : [];
 const isLevel = l => Number.isInteger(l) && l >= LEVEL_BASE && l < LEVEL_BASE + MAX;
 const inRect = (x, z, r, m = 0) => x > r[0] + m && x < r[2] - m && z > r[1] + m && z < r[3] - m;
 const box = (at, sz) => [at[0] - sz[0] / 2, at[1] - sz[1] / 2, at[0] + sz[0] / 2, at[1] + sz[1] / 2];
 const hit = (p, q, e = .005) => p[0] < q[2] - e && p[2] > q[0] + e && p[1] < q[3] - e && p[3] > q[1] + e; // e: dotyk hran není kolize (zaokrouhlení souřadnic)

 // Uložený záznam → plná geometrie (Trees.place bez kontroly kolizí s ostatními; ty se hlídají při stavbě a v migraci).
 function geom(rec) { const r = Tr.place({tree: rec.tree, y: rec.y, mode: rec.mode, w: rec.w, d: rec.d, side: rec.side}, rec.span ? {state:{},origin:rec.origin} : {});
  return r.ok ? r : null; }
 function view(s) { const out = [];
  for (const rec of raw(s)) { if (!rec || !isLevel(rec.level)) continue; const g = geom(rec); if (!g) continue;
   out.push({id: rec.id, level: rec.level, parent: rec.parent, ladder: rec.ladder.map(v => v.slice()), span:rec.span, hatch: rec.hatch === true, cost: {...rec.cost}, tree: rec.tree, mode: rec.mode, side: rec.side, w: rec.w, d: rec.d,
    y: g.y, rect: g.rect, supports: g.supports, braces: g.braces, used: g.used, free: g.free, pinned: g.pinned, reach: g.reach, name: name(rec)}); }
  return out; }
 const name = rec => { const t = Tr.tree(rec.tree); return `Plošina na stromě (${t ? t.name : rec.tree}, ${String(rec.y.toFixed(2)).replace('.', ',')} m)`; };
 // Dynamická paluba nemá záznam v BaseLayout. Patra a ID nepřiděluj znovu podle pořadí.
 function housing(s,id){
  const all=view(s),v=all.find(q=>q.id===id);
  if(!v||v.span!=='ready'||v.id===s.d2.martaHome?.id)return null;
  const seen=new Set();let parent=v;
  while(isLevel(parent.parent)){
   if(seen.has(parent.id))return null;seen.add(parent.id);
   parent=all.find(q=>q.level===parent.parent);if(parent?.span!=='ready')return null;
  }
  if(!BL.byLevel[parent.parent])return null;
  const ends=[v.ladder[1],...all.filter(q=>q.parent===v.level).map(q=>q.ladder[0])];
  const pins=ends.map(([x,,z],i)=>({id:'access:'+i,at:[x,z],size:[.8,.8],path:true}));
  return {...v,editable:true,treeHousing:true,pinned:[...v.pinned,...pins,...cotPins(s,id)]};
 }
 const byLevel = (s, l) => view(s).find(v => v.level === l) || null;
 const connected = v => v && (!v.span || v.span==='ready');
 const distance = (a,b) => Math.hypot(a[0]-b[0],a[2]-b[2]);
 const sagOf = len => Math.min(.38,.09+.025*len);
 const spanCost=g=>({prkna:Math.max(3,Math.ceil(g.cost.prkna*.65)),klady:g.cost.klady});
 const linkCost = v => Math.max(2,Math.ceil(distance(...v.ladder)/2));
 const routes = s => view(s).filter(v=>v.span==='ready').map(v=>({id:'tree:'+v.id,from:v.ladder[0],to:v.ladder[1],parent:v.parent,level:v.level,sag:sagOf(distance(...v.ladder))}));
 // Bod [x,y,z] → patro plošiny na stromě (nebo null).
 function levelAt(s, p) { for (const v of view(s)) if (Math.abs(p[1] - v.y) < .35 && p[0] >= v.rect[0] - .3 && p[0] <= v.rect[2] + .3 && p[2] >= v.rect[1] - .3 && p[2] <= v.rect[3] + .3) return v.level; return null; }

 // Jiné stavby, které plošina nesmí překrýt: paluby base-layout (i nepostavené – místo je jim vyhrazené), ostatní plošiny na stromech,
 // vzdálené plošiny výprav, horní plošina a podlaha mezi stromy (jako obdélník kolem).
 function others(s, skipId) {
  const out = [];
  const m=martaView(s);if(s?.d2?.freePlatforms&&m?.ok)for(const rect of m.sections)out.push({id:'marta:actual',name:'Martina plošina',rect,y:m.y});
  for (const v of view(s)) if (v.id !== skipId) out.push({id: v.id, name: v.name, rect: v.rect, y: v.y});
  const E = req('./tree-expedition.js', 'TreeExpedition'), U = req('./upper-build.js', 'UpperBuild'), F = req('./floors.js', 'Floors');
  try { for (const v of E?.viewAll?.(s) || []) out.push({id: v.id, name: 'Vzdálená plošina', rect: v.rect, y: 3.3}); } catch {}
  try { if (U?.present?.(s) && s.d2.upperBuild?.deck) out.push({id: 'upper', name: 'Horní plošina', rect: U.RECT, y: 8.15}); } catch {}
  try { const f = F?.active?.(s); if (f) { const pts = [f.world(0, -f.w / 2), f.world(0, f.w / 2), f.world(f.L, -f.w / 2), f.world(f.L, f.w / 2)];
   out.push({id: 'floor', name: 'Podlaha mezi stromy', rect: [Math.min(...pts.map(p => p[0])), Math.min(...pts.map(p => p[1])), Math.max(...pts.map(p => p[0])), Math.max(...pts.map(p => p[1]))], y: f.y}); } } catch {}
  return out; }
 // Lávky a lana jako úsečky (průvěs zanedbán – lávka visí níž, tolerance to pokryje).
 function walkways(s) { const out = routes(s).map(v=>({id:v.id,name:'lávka na vlastní plošinu',a:v.from,b:v.to})), d = s.d2 || {};
  for (const x of BL.list) if (x.kind === 'bridge' && (!x.key || d[x.key])) out.push({name: `lávka na plošinu „${x.name}“`, a: x.ladder[0], b: x.ladder[1]});
  const SP = req('./spans.js', 'Spans'), E = req('./tree-expedition.js', 'TreeExpedition'), LB = req('./long-bridge.js', 'LongBridge');
  try { for (const v of SP?.view?.(s) || []) out.push({name: 'lávka', a: v.from, b: v.to}); } catch {}
  try { for (const v of E?.viewAll?.(s) || []) out.push({name: 'lano výpravy', a: v.from, b: v.to}); } catch {}
  try { if (d.longBridge && LB) out.push({name: 'dlouhá lávka', a: LB.A, b: LB.B}); } catch {}
  return out; }
 function crossesWalkway(s, rect, y, skip = new Set()) {
  for (const w of walkways(s)) { if (skip.has(w.id) || !p3(w.a) || !p3(w.b)) continue;
   for (let i = 0; i <= 24; i++) { const t = i / 24, p = w.a.map((v, k) => v + (w.b[k] - v) * t);
    if (inRect(p[0], p[2], [rect[0] - .3, rect[1] - .3, rect[2] + .3, rect[3] + .3]) && p[1] > y - 1.9 && p[1] < y + Tr.HEADROOM) return w.name; } }
  return null; }

 // Paluby, ze kterých může vést žebřík: postavené paluby base-layout a postavené plošiny na stromech.
 function parents(s, skipId) { const out = [], d = s.d2 || {};
  for (const x of BL.list) if ((!x.key || d[x.key]) && !(x.level===2&&d.martaHome)) out.push({level: x.level, id: x.id, name: x.name, rect: x.rect, y: x.y, bl: true});
  for (const v of view(s)) if (v.id !== skipId && connected(v)) out.push({level: v.level, id: v.id, name: v.name, rect: v.rect, y: v.y, pinned: [...v.pinned,...cotPins(s,v.id)], ladderTops: [v.ladder[1]]});
  return out; }
 // Kandidáti pro horní konec žebříku: napřed ve směru volných konektorů (úchyt na okraji u kmene), pak středy a čtvrtiny hran.
 function ladderCandidates(g) { const [l, b, r, f] = g.rect, out = [], t = Tr.tree(g.tree);
  const edgePt = (x, z, nx, nz) => ({top: [x - nx * .1, z - nz * .1], out: [nx, nz]});
  for (const id of g.free) { const c = Tr.connector(id); if (!c || c.tree !== g.tree) continue; const [vx, vz] = c.vec;
   let k = Infinity; if (vx > 1e-9) k = Math.min(k, (r - t.x) / vx); if (vx < -1e-9) k = Math.min(k, (l - t.x) / vx); if (vz > 1e-9) k = Math.min(k, (f - t.z) / vz); if (vz < -1e-9) k = Math.min(k, (b - t.z) / vz);
   const x = t.x + vx * k, z = t.z + vz * k, nx = Math.abs(x - r) < 1e-6 ? 1 : Math.abs(x - l) < 1e-6 ? -1 : 0, nz = nx ? 0 : Math.abs(z - f) < 1e-6 ? 1 : -1;
   const px = Math.max(l + .35, Math.min(r - .35, x)), pz = Math.max(b + .35, Math.min(f - .35, z)); out.push(edgePt(nx ? x : px, nx ? pz : z, nx, nz)); }
  for (const q of [.5, .25, .75]) { out.push(edgePt(l + (r - l) * q, f, 0, 1), edgePt(l + (r - l) * q, b, 0, -1), edgePt(r, b + (f - b) * q, 1, 0), edgePt(l, b + (f - b) * q, -1, 0)); }
  // Průlez: svislý žebřík zespodu skrz palubu (plošina nad jinou plošinou na stejném kmeni). Body po 0,5 m uvnitř, nejdřív blízko kmene.
  const hatch = [];
  for (let x = l + .45; x <= r - .45 + 1e-9; x += .25) for (let z = b + .45; z <= f - .45 + 1e-9; z += .25)
   if (!g.supports.some(p => Math.hypot(x - p.x, z - p.z) < p.r + .55)) hatch.push({top: [x, z], out: [0, 0], hatch: true, k: Math.min(...g.supports.map(p => Math.hypot(x - p.x, z - p.z)))});
  hatch.sort((p, q) => p.k - q.k); return out.concat(hatch); }
 function ladderFor(s, g, skipId) {
  const ps = parents(s, skipId);
  for (const c of ladderCandidates(g)) { const top = c.top, foot = [top[0] + c.out[0] * FOOT, top[1] + c.out[1] * FOOT];
   // horní konec nesmí stát v díře kmene
   if (!c.hatch && g.pinned.some(p => hit(box(top, [.5, .5]), box(p.at, p.size)))) continue;
   for (const P of ps) { const dy = g.y - P.y; if (dy < DY_MIN || dy > DY_MAX || !inRect(foot[0], foot[1], P.rect, .35)) continue;
    const lb = c.hatch ? HATCH_BOX : LADDER_BOX, mine = box(foot, [lb, lb]); let busy = false;
    if (P.bl) { for (const p of (C?.pinnedView ? C.pinnedView(s, P.id) : [])) if (!(p.until && s.d2[p.until]) && hit(mine, box(p.at, p.size))) busy = true;
     for (const it of (C?.furnitureView ? C.furnitureView(s, P.id) : [])) for (const q of it.aabbs || [it.aabb]) if (q && hit(mine, q)) busy = true; }
    else { for (const p of P.pinned || []) if (hit(mine, box(p.at, p.size))) busy = true; for (const t of P.ladderTops || []) if (hit(mine, box([t[0], t[2]], [LADDER_BOX, LADDER_BOX]))) busy = true; }
    if (busy) continue;
    return {parent: P.level, parentName: P.name, hatch: !!c.hatch, ladder: [[+foot[0].toFixed(3), P.y, +foot[1].toFixed(3)], [+top[0].toFixed(3), g.y, +top[1].toFixed(3)]]}; } }
  return null; }

 // Volná stavba: lávka vede z aktuální paluby, z okraje ven a k cíli zvenku.
 function spanFor(s,g,skipId){const p=parents(s).find(v=>v.level===s.level);if(!p)return null;
  // Společné souřadnice obou hran: přesný průmět při překryvu, jinak nejbližší rohy.
  // Původní mezibody zůstávají pro obcházení kmenů, nábytku a jiných lávek.
  const axis=i=>{
   const ranges=[p.rect,g.rect].map(r=>[r[i]+.12,r[i+2]-.12]);
   const lo=Math.max(...ranges.map(r=>r[0])),hi=Math.min(...ranges.map(r=>r[1]));
   const values=new Set(lo<=hi?[(lo+hi)/2]:[]);
   for(const r of [p.rect,g.rect])for(const t of [.5,.43,.57,.35,.65,.28,.72,.2,.8,.12,.88])values.add(r[i]+(r[i+2]-r[i])*t);
   for(const [a,b] of ranges){values.add(a);values.add(b);}
   return (a,b)=>[...values].filter(x=>x>=a&&x<=b);
  };
  const xs=axis(0),zs=axis(1);
  const stations=([l,b,r,f],y)=>[
   ...zs(b+.12,f-.12).flatMap(z=>[{pos:[l+.12,y,z],out:[-1,0]},{pos:[r-.12,y,z],out:[1,0]}]),
   ...xs(l+.12,r-.12).flatMap(x=>[{pos:[x,y,b+.12],out:[0,-1]},{pos:[x,y,f-.12],out:[0,1]}])];
  const pins=p.bl?[...C.pinnedView(s,p.id).filter(k=>!(k.until&&s.d2[k.until])&&!(k.optional&&!s.d2[k.need])).map(k=>box(k.at,k.size)),...C.furnitureView(s,p.id).flatMap(v=>v.aabbs||[v.aabb])]:[...C.furnitureView(s,p.id).map(v=>v.aabb),...p.pinned.map(k=>box(k.at,k.size)),...p.ladderTops.map(a=>box([a[0],a[2]],[.7,.7]))];
  if(s.d2.martaHome?.id===p.id)for(const k of homePins(s.d2.martaHome))pins.push(box(k.at,k.size));
  const blockers=[...parents(s).filter(x=>x.level!==p.level&&x.id!==skipId),...others(s,p.id).filter(x=>x.id!==skipId&&(x.id!=='marta:actual'||p.level!==2))];
  const TR=req('./tree-registry.js','TreeRegistry'), trunks=[Tr.tree('main'),...(TR?.fixed()||[])].filter(Boolean),options=[],walks=walkways(s).filter(w=>!skipId||w.id!=='tree:'+skipId);
  const ends=stations(g.rect,g.y).filter(({pos:B})=>!g.pinned.some(k=>hit(box([B[0],B[2]],[.64,.64]),box(k.at,k.size))));
  for(const a of stations(p.rect,p.y)){
   if(pins.some(q=>q&&hit(box([a.pos[0],a.pos[2]],[.5,.5]),q)))continue;
   for(const b of ends){
    const A=a.pos,B=b.pos,dx=B[0]-A[0],dz=B[2]-A[2],len=Math.hypot(dx,dz),dy=B[1]-A[1];
    if(len<.65||len>10||Math.abs(dy)>len*.55||dx*a.out[0]+dz*a.out[1]<len*.4||-dx*b.out[0]-dz*b.out[1]<len*.4)continue;
    options.push({A,B,dx,dz,dy,len});
   }
  }
  options.sort((a,b)=>a.len-b.len);
  for(const {A,B,dx,dz,dy,len} of options){
   let blocked=false;
   for(let j=0;j<=32&&!blocked;j++){const f=j/32,x=A[0]+dx*f,z=A[2]+dz*f,y=A[1]+dy*f-sagOf(len)*Math.sin(Math.PI*f);
    blocked=trunks.some(t=>Math.hypot(x-t.x,z-t.z)<(t.r||.4)+.32)||blockers.some(v=>Math.abs(v.y-y)<1.9&&inRect(x,z,v.rect,-.28))||walks.some(w=>{
     const [wx,wy,wz]=w.b.map((v,k)=>v-w.a[k]),L=wx*wx+wz*wz;if(!L)return false;
     const u=Math.max(0,Math.min(1,((x-w.a[0])*wx+(z-w.a[2])*wz)/L));return Math.hypot(x-w.a[0]-u*wx,z-w.a[2]-u*wz)<.72&&Math.abs(y-w.a[1]-u*wy)<1.6;});}
   if(!blocked)return {parent:p.level,parentName:p.name,span:'pending',ladder:[A,B],len};}
  return null;}
 const lack = (inv, cost) => KEYS.filter(k => (cost[k] | 0) > ((inv?.[k] | 0))).map(k => word(k, (cost[k] | 0) - ((inv?.[k] | 0))));
 const onDeck = (s, l) => s.level === l || s.upperClimb?.wing === l;
 // První lávka určí domov. Rozmístění počítáme stejně při návrhu i po načtení.
 function homeLayout(v){
  const [l,b,r,f]=v.rect,[x,y,z]=v.ladder[1];
  const busy=[box([x,z],[.68,.68]),...v.pinned.map(p=>box(p.at,p.size))];
  function spots(w,h){const out=[];
   for(let i=0;i<=Math.floor((r-l-w)*10+.001);i++)for(let j=0;j<=Math.floor((f-b-h)*10+.001);j++){
    const at=[l+w/2+i/10,b+h/2+j/10],rect=box(at,[w,h]);
    if(!busy.some(q=>hit(q,rect)))out.push({rect,p:[at[0],y,at[1]],dist:Math.hypot(at[0]-x,at[1]-z)});
   }
   return out.sort((a,b)=>b.dist-a.dist);
  }
  const gardens=spots(1.05,.65),shelves=spots(.8,.4);
  for(const bed of spots(.8,1.75))for(const garden of gardens){
   if(hit(bed.rect,garden.rect))continue;
   const shelf=shelves.find(a=>!hit(a.rect,bed.rect)&&!hit(a.rect,garden.rect));if(!shelf)continue;
   return {id:v.id,level:v.level,bed:bed.p,garden:garden.p,shelf:shelf.p,landing:[x,y,z]};
  }
  return null;
 }
 const firstHome=s=>s.d2.freePlatforms&&!s.d2.martaBuild&&s.level===1&&martaAvailable(s);

 // Marta má vyhrazený obytný půdorys se stávajícími návaznostmi; hráč navrhne
 // jeho nosnou část kolem severního smrku. Obě části mají jednu souvislou palubu.
 const MARTA_TREE = 'mid:2', MARTA_LAYER = 5, MARTA_COST = 4, MARTA_LINK_COST = 2;
 const MARTA_CORE = BL.decks.marta.rect.slice(), MARTA_LINK = BL.decks.marta.ladder;
 const martaTarget = {tree:MARTA_TREE,y:MARTA_LAYER};
 function martaGeom(q) {
  if (!q) return null;
  const tree = Tr.tree(MARTA_TREE), y = BL.decks.marta.y;
  const g = Tr.place({...q,...martaTarget}, {state:{},skipDeck:'marta'});
  if (!g.ok) return g.rect ? {...g,y,supports:[tree]} : g;
  if ([0,1].some(i=>Math.min(g.rect[i+2],MARTA_CORE[i+2])-Math.max(g.rect[i],MARTA_CORE[i])<.36)) return {...g,y,ok:false,reason:'Plošina musí dosáhnout alespoň 36 cm do obytné části. Zvětši ji nebo otoč návrh k dílně.'};
  const rect = g.rect.map((v,i)=>i<2?Math.min(v,MARTA_CORE[i]):Math.max(v,MARTA_CORE[i]));
  return {...g,y,rect,sections:[g.rect,MARTA_CORE],cost:{prkna:MARTA_COST}};
 }
 const martaViews = new WeakMap();
 function martaView(s) {const b=s?.d2?.martaBuild,p=b?.plan;if(!b?.built||!p)return null;
  if(!martaViews.has(p))martaViews.set(p,martaGeom(p));return martaViews.get(p);}
 const martaLevelAt = (s,p) => {const v=s.d2?.deck2&&martaView(s);return v?.ok&&Math.abs(v.y-p[1])<.35&&v.sections.some(r=>inRect(p[0],p[2],r,-.3))?2:null;};
 function martaAvailable(s) {return s.day>=2&&C.isDay(s)&&s.d2?.marta?.here&&!s.d2.deck2;}
 function checkMarta(s,cmd) {
  const d=s?.d2,b=d?.martaBuild, fail=reason=>({ok:false,reason});
  if (!s || !martaAvailable(s) || s.level!==1 || s.climbing || s.down || s.upperClimb || s.bridgeWalk || d.job ||
       Math.hypot(s.x-MARTA_LINK[0][0],s.z-MARTA_LINK[0][2])>=1.15) return fail('Stavbu Marty otevři ve dne u západního okraje dílny.');
  switch(cmd?.op){
   case 'rope':return b?fail('Lano už je přivázané.'):{ok:true};
   case 'plan':{if(!b||b.built)return fail('Nejdřív přivaž lano.');const g=martaGeom(cmd);return g;}
   case 'redesign':case 'cancel':return b&&!b.built?{ok:true}:fail('Postavenou plošinu už nelze zrušit.');
   case 'construct':{if(!b?.plan||b.built)return fail('Nejdřív potvrď návrh.');const g=martaGeom(b.plan);if(!g.ok)return g;
    // Ověříme i stavby ze starších savů, které hráč mohl mezitím postavit.
    const fixed=BL.list.filter(v=>v.key&&v.id!=='marta'&&d[v.key]);
    if([...fixed,...others(s)].some(v=>Math.abs(v.y-g.y)<Tr.HEADROOM&&g.sections.some(a=>hit(v.rect,a))))return fail('V místě už stojí jiná stavba. Změň návrh.');
    if((s.inv.prkna|0)<MARTA_COST)return {...g,...fail(`Na plošinu potřebuješ ${MARTA_COST} prkna.`)};
    return g;}
   case 'link':return !b?.built||!martaView(s)?.ok?fail('Nejdřív postav plošinu.'):(s.inv.prkna|0)<MARTA_LINK_COST?fail(`Na přístupovou lávku potřebuješ ${MARTA_LINK_COST} prkna.`):{ok:true};
   default:return fail('Neznámý krok stavby.');
  }
 }
 function applyMarta(s,cmd) {
  const r=checkMarta(s,cmd);if(!r.ok)return r;const d=s.d2,b=d.martaBuild;
  switch(cmd.op){
   case 'rope':d.martaBuild={};break;
   case 'cancel':delete d.martaBuild;break;
   case 'redesign':delete b.plan;break;
   case 'plan':b.plan={mode:r.mode,side:r.side,w:r.w,d:r.d};break;
   case 'construct':s.inv.prkna-=MARTA_COST;b.built=true;break;
   case 'link':s.inv.prkna-=MARTA_LINK_COST;d.deck2=true;break;
  }
  return r;
 }
 // Jedna rozpracovaná stavba: ukotvení → uložený návrh → stavba. Zrušení návrhu nic nespotřebuje.
 const draftOf = s => s?.d2?.treeDeckDraft;
 const targetOf = cmd => ({tree: cmd.tree, y: cmd.y,...(Number.isInteger(cmd.start)?{start:cmd.start}:{})});
 const sameTarget = (a, b) => a && a.tree === b.tree && a.y === b.y;
 const validTarget = ({tree, y}) => Tr.tree(tree)?.layers.some(l => l.y === y);
 const specOf = ({mode, w, d, side}) => ({mode, w, d, side});
 function checkDraft(s, cmd) {
  if (!s?.d2 || !cmd || !['rope', 'plan', 'construct', 'cancel', 'redesign','link'].includes(cmd.op)) return {ok:false, reason:'Neznámý krok stavby.'};
  const draft = draftOf(s);
  if(draft?.pending){const v=view(s).find(v=>v.id===draft.pending&&v.span==='pending');
   if(cmd.op!=='link'||!v)return {ok:false,reason:'Plošina už stojí. Dokonči přístupovou lávku.'};
   if(s.level!==v.parent||s.bridgeWalk||s.upperClimb)return {ok:false,reason:'Vrať se na plošinu, ze které jsi stavbu začal.'};
   if((s.inv.prkna|0)<linkCost(v))return {ok:false,reason:`Na přístupovou lávku potřebuješ ${word('prkna',linkCost(v))}.`};
    const home=firstHome(s)&&homeLayout(v);if(!s.d2.deck2&&!home)return {ok:false,reason:'Martinu plošinu připoj ve dne z dílny.'};
    return {ok:true,v,home};}
  if (cmd.op === 'cancel') return draft ? {ok:true} : {ok:false, reason:'Žádná plošina není rozpracovaná.'};
  if (cmd.op === 'rope') {
   if (!s.d2.deck2&&!firstHome(s)) return {ok:false,reason:'Nejdřív dokonči Martinu plošinu.'};
   if (!open(s) || !s.level || s.climbing || s.down || s.upperClimb || s.bridgeWalk) return {ok:false, reason:'Lano přivaž ze stabilní plošiny.'};
   const target = targetOf({...cmd,start:s.d2.freePlatforms?s.level:undefined}), tree = Tr.tree(target.tree);
   if (!validTarget(target)) return {ok:false, reason:'Vyber skutečný strom a jeho patro.'};
   if (!(Math.hypot(s.x - tree.x, s.z - tree.z) < (s.d2.freePlatforms?10:6))) return {ok:false, reason:'Dojdi blíž ke stromu.'};
   if (draft) return {ok:false, reason:'Nejdřív dokonči nebo zruš rozpracovanou plošinu.'};
   return {ok:true, target};
  }
  if (!draft) return {ok:false, reason:'Nejdřív přivaž lano ke stromu.'};
  if (cmd.op === 'link') return {ok:false,reason:'Nejdřív postav plošinu.'};
  if(draft.start&&s.level!==draft.start)return {ok:false,reason:'Plošinu dokonči ze stejné paluby, odkud jsi přivázal lano.'};
  if (cmd.op === 'redesign') return {ok:true};
  if (cmd.op === 'plan') {
   if (!sameTarget(draft, cmd)) return {ok:false, reason:'Návrh musí být na stromě a patře s připraveným lanem.'};
   const spec = specOf(cmd), r = check(s, {op:'build', ...targetOf(draft), ...spec});
   // Nedostatek materiálu nebrání návrhu; geometrie a přístup ale musí být platné.
   return r.ok || r.missing ? {...r, ok:true, reason:undefined, spec} : r;
  }
  if (!draft.plan) return {ok:false, reason:'Nejdřív potvrď návrh plošiny.'};
  return check(s, {op:'build', ...targetOf(draft), ...draft.plan});
 }
 function applyDraft(s, cmd) {
  const r = checkDraft(s, cmd); if (!r.ok) return r;
  if (cmd.op === 'rope') s.d2.treeDeckDraft = r.target;
  else if (cmd.op === 'plan') s.d2.treeDeckDraft = {...targetOf(draftOf(s)), plan:r.spec,...(firstHome(s)?{cost:r.cost}:{})};
  else if (cmd.op === 'redesign') s.d2.treeDeckDraft = targetOf(draftOf(s));
  else if (cmd.op === 'cancel') delete s.d2.treeDeckDraft;
  else if (cmd.op === 'link') {s.inv.prkna-=linkCost(r.v);raw(s).find(v=>v.id===r.v.id).span='ready';delete s.d2.treeDeckDraft;
   if(r.home){s.d2.martaHome=r.home;s.d2.deck2=true;s.d2.marta.tour=1;C.syncFixtures(s);}}
  else {
   const draft = draftOf(s), built = commitDeck(s,r);
   if(built.ok){if(built.span){draft.pending=built.id;if(firstHome(s))draft.linkCost=linkCost(built);}else delete s.d2.treeDeckDraft;}
   return built;
  }
  return r;
 }
 const homePins=h=>h?['bed','garden','shelf'].map((k,i)=>({at:[h[k][0],h[k][2]],size:[[.8,1.75],[1.05,.65],[.8,.4]][i]})):[];
 function keptHome(v,h){
  if(!h||![h.bed,h.garden,h.shelf].every(a=>p3(a)&&a[1]===v.y))return null;
  const [l,b,r,f]=v.rect,[x,,z]=v.ladder[1],busy=[box([x,z],[.68,.68]),...v.pinned.map(p=>box(p.at,p.size))];
  for(const p of homePins(h)){
   const q=box(p.at,p.size);
   if(q[0]<l-.001||q[1]<b-.001||q[2]>r+.001||q[3]>f+.001||busy.some(o=>hit(o,q)))return null;
   busy.push(q);
  }
  return {...h,id:v.id,level:v.level,landing:v.ladder[1].slice()};
 }
 // Náhled pracuje nad kopií. Přepočítají se oba konce všech dotčených lávek.
 function resize(s,{id,edges}){
  const d=s.d2,v=view(s).find(t=>t.id===id),fail=reason=>({ok:false,reason});
  if(!d.freePlatforms||v?.span!=='ready')return fail('Vyber připojenou volnou plošinu.');
  if(!Array.isArray(edges)||edges.length!==4||!edges.every(n=>Number.isInteger(n)&&Math.abs(n)<=12))return fail('Neplatná změna hran.');
  if(!s.level||s.upperClimb||s.climbing||s.down||s.bridgeWalk||d.job||d.treeDeckDraft||C.isRest(s))return fail('Nejdřív dokonči stavbu, práci nebo přechod.');
  const records=raw(s).map(q=>({...q})),rec=records.find(q=>q.id===id),links=records.filter(q=>q.id===id||q.parent===v.level);
  const actors=[s,d.marta,...(d.community?.members||[])].filter(Boolean),ids=new Set(links.map(q=>'tree:'+q.id));
  if(links.some(q=>q.span!=='ready')||actors.some(a=>ids.has(a.link?.bridge)))return fail('Počkej, až budou všechny přilehlé lávky volné.');
  const [west,north,east,south]=edges,cell=BL.cellSize;
  Object.assign(rec,{origin:[v.rect[0]-west*cell,v.rect[1]-north*cell],w:v.w+(west+east)*cell,d:v.d+(north+south)*cell});
  const g=Tr.place(rec,{state:s,decks:others(s,id),origin:rec.origin});
  if(!g.ok)return g;
  const reject=reason=>({...g,ok:false,reason});
  if(actors.some(a=>a.level===v.level&&!inRect(a.x,a.z,g.rect,.07)))return reject('Ustup od upravované hrany a počkej, až bude volná.');
  const crossing=crossesWalkway(s,g.rect,g.y,ids);if(crossing)return reject(`Překáží ${crossing}.`);
  const items=(d.furnishing?.items||[]).map(it=>it.deck===id?{...it,col:it.col+west,row:it.row+north}:it);
  const copy={...s,d2:{...d,treeDecks:records,furnishing:{...d.furnishing,items}}};
  const homeHere=d.martaHome?.id===id;
  let extra=0;
  for(const q of links){
   const target=geom(q),pins=C.furnitureView(copy,q.id).map(a=>({at:[a.x,a.z],size:[a.aabb[2]-a.aabb[0],a.aabb[3]-a.aabb[1]]}));
   if(d.martaHome?.id===q.id)pins.push(...homePins(d.martaHome));
   pins.push(...cotPins(s,q.id));
   const bridge=spanFor({...copy,level:q.parent},{...target,pinned:[...target.pinned,...pins]},q.id);
   if(!bridge)return reject('Pro nový rozměr není volná cesta k lávce.');
   extra+=Math.max(0,linkCost(bridge)-linkCost(q));q.ladder=bridge.ladder;
  }
  const home=homeHere?keptHome({...g,id,level:v.level,ladder:rec.ladder},d.martaHome):null;
  if(homeHere&&!home)return reject('Na plošině musí zůstat místo pro Martinu postel, záhon i regál.');
  const affected=new Set(links.map(q=>q.id));affected.add(records.find(q=>q.level===v.parent)?.id);
  if(d.ownBed&&affected.has(d.ownBed.id)&&!cotSpot(copy,view(copy).find(t=>t.id===d.ownBed.id),d.ownBed.pos))return reject('Nejdřív přesuň svou postel mimo upravovanou hranu nebo lávku.');
  for(const it of items)if(affected.has(it.deck)){
   const check=C.checkFurniture(copy,{...it,op:'move'});if(!check.ok)return reject('Palanda: '+check.reason);
  }
  const before=spanCost(geom(raw(s).find(q=>q.id===id))),after=spanCost(g);
  const dp=after.prkna-before.prkna,dk=after.klady-before.klady;
  const cost={prkna:Math.max(0,dp)+extra,klady:Math.max(0,dk)},refund={prkna:Math.floor(Math.max(0,-dp)/2),klady:Math.max(0,-dk)};
  rec.cost={prkna:Math.max(0,(rec.cost.prkna||0)+dp),klady:Math.max(0,(rec.cost.klady||0)+dk)};
  const missing=lack(s.inv,cost),changed=edges.some(Boolean)||links.some(q=>{
   const old=raw(s).find(a=>a.id===q.id);
   return q.ladder.some((end,i)=>distance(end,old.ladder[i])>.001);
  });
  return {...g,ok:changed&&!missing.length,reason:!changed?'Změň některou hranu. Lávky už jsou zarovnané.':missing.length?'Chybí '+missing.join(', ')+'.':undefined,
   records,items,home,cost,refund,ladder:rec.ladder,spans:links.map(q=>q.ladder),length:distance(...rec.ladder),oldLength:distance(...v.ladder)};
 }
 // Hráč nese jedinou vlastní postel. Původní místo držíme pro zrušení přesunu.
 const cotSize=rot=>rot?[1.6,.8]:[.8,1.6];
 const cotPins=(s,id)=>s.d2.ownBed?.id===id&&p3(s.d2.ownBed.pos)?[{id:'ownBed',at:[s.d2.ownBed.pos[0],s.d2.ownBed.pos[2]],size:cotSize(s.d2.ownBed.rot)}]:[];
 function cotSpot(s,v,exact){
  if(!v||v.span!=='ready')return null;
  const [l,b,r,f]=v.rect,ends=[v.ladder[1],...raw(s).filter(q=>q.parent===v.level).map(q=>q.ladder[0])];
  const paths=ends.map(([x,,z])=>({at:[x,z],size:[.8,.8],path:true}));
  const pins=[...v.pinned,...paths];
  if(v.id===s.d2.martaHome?.id)pins.push(...homePins(s.d2.martaHome));
  const furniture=C.furnitureView(s,v.id).map(a=>a.aabb);
  const busy=[...pins.map(p=>box(p.at,p.size)),...furniture];
  const candidates=[];
  if(exact){if(!p3(exact)||exact[1]!==v.y)return null;candidates.push({pos:exact,rot:s.d2.ownBed.rot===1?1:0});}
  else for(const rot of [0,1]){
   const [w,h]=cotSize(rot);
   const grid=(a,b)=>{const arr=[];for(let x=a;x<b-.001;x+=.25)arr.push(x);arr.push(b);return arr;};
   for(const x of grid(l+w/2,r-w/2))for(const z of grid(b+h/2,f-h/2))candidates.push({pos:[x,v.y,z],rot});
  }
  const dist=({pos:p})=>Math.hypot(s.x-p[0],s.z-p[2]);candidates.sort((a,b)=>dist(a)-dist(b));
  for(const {pos,rot} of candidates){
   const q=box([pos[0],pos[2]],cotSize(rot));
   if(q[0]<l-.001||q[1]<b-.001||q[2]>r+.001||q[3]>f+.001||busy.some(o=>hit(o,q)))continue;
   if(C.bunkAccess({...v,pinned:pins},[...furniture,q]))return {id:v.id,rot,pos:pos.slice()};
  }
  return null;
 }
 function personalBed(s,op){
  const d=s.d2,fail=reason=>({ok:false,reason});
  if(!d.freePlatforms||!d.beds||s.bridgeWalk||s.upperClimb||s.climbing||s.down||C.isRest(s)||s.nap||s.d2dead)return fail('Postel můžeš přenést jen ze stabilní plošiny.');
  const base=d.playerDeck?BL.decks.player.bed:[-1.42,BL.decks.workshop.y,-2.14];
  const near=pos=>Math.hypot(s.x-pos[0],s.z-pos[2])<=1.1;
  if(op==='takeBed'){
   const level=d.ownBed?view(s).find(t=>t.id===d.ownBed.id)?.level:d.playerDeck?4:1;
   if(d.carryOwnBed||s.level!==level||!near(d.ownBed?.pos||base))return fail('Přijdi ke své posteli.');
   return {ok:true};
  }
  if(!d.carryOwnBed)return fail('Nejdřív zvedni svou postel.');
  if(op==='cancelBed')return {ok:true};
  if(s.level===(d.playerDeck?4:1))return near(base)?{ok:true,bed:null}:fail('Přijdi na původní místo postele.');
  const bed=cotSpot(s,byLevel(s,s.level));
  return bed?{ok:true,bed}:fail('Na připojené plošině potřebuješ volné místo 0,8 × 1,6 m a cestu od lávky.');
 }
 function check(s, cmd) {
  if (!open(s)) return {ok: false, reason: `Plošiny na stromech jdou stavět od ${UNLOCK_DAY}. dne.`};
  if (!cmd || typeof cmd !== 'object') return {ok: false, reason: 'Neznámý příkaz.'};
  if(['takeBed','placeBed','cancelBed'].includes(cmd.op))return personalBed(s,cmd.op);
  if(cmd.op==='resize')return resize(s,cmd);
  if (cmd.op === 'build') {
   if (!s.d2.deck2 && !(s.d2.freePlatforms?firstHome(s):draftOf(s))) return {ok:false,reason:'Nejdřív dokonči Martinu plošinu.'};
   const list = raw(s); if (view(s).length >= MAX || list.length >= MAX) return {ok: false, reason: `Plošin na stromech může být nejvýš ${MAX}.`};
   const g = Tr.place({tree: cmd.tree, y: cmd.y, mode: cmd.mode, w: cmd.w, d: cmd.d, side: cmd.side}, {decks: others(s),...(s.d2.freePlatforms?{state:s}:{})}); if (!g.ok) return g;
   const fail = reason => ({...g, ok: false, reason});
   const ww = crossesWalkway(s, g.rect, g.y); if (ww) return fail(`Plošina by překážela – vede tudy ${ww}.`);
   const lad = s.d2.freePlatforms?spanFor(s,g):ladderFor(s, g);
   if(!lad)return fail(s.d2.freePlatforms?'Odtud nejde vést volná lávka. Zkus jiné patro, rozměr, natočení nebo strom.':'Není odkud vést žebřík: pod okrajem plošiny musí být volné místo na jiné plošině o 1,2 až 3,4 m níž.');
   if(firstHome(s)&&!homeLayout({...g,...lad}))return fail('Chybí prostor pro postel, záhon a regál. Zvětši plošinu nebo posuň kmen k okraji.');
   if(lad.span)g.cost=spanCost(g);
   const miss = lack(s.inv, g.cost); const base = {...g, ...lad};
   if (miss.length) return {...base, ok: false, reason: `Chybí ${miss.join(', ')}.`, missing: miss};
   return {...base, ok: true};
  }
  if (cmd.op === 'remove') { const rec = raw(s).find(r => r && r.id === cmd.id); if (!rec) return {ok: false, reason: 'Taková plošina nestojí.'};
   if(rec.id===s.d2.ownBed?.id)return {ok:false,reason:'Nejdřív přenes svou postel jinam.'};
   if(s.d2.furnishing?.items?.some(i=>i.deck===rec.id))return {ok:false,reason:'Nejdřív ukliď nábytek z plošiny.'};
   if(s.d2.community?.members?.some(m=>m.level===rec.level||m.link?.level===rec.level))return {ok:false,reason:'Na plošině nebo na cestě je ještě obyvatel.'};
   if(rec.id===s.d2.martaHome?.id)return {ok:false,reason:'Tady bydlí Marta.'};
   if (onDeck(s, rec.level)||s.bridgeWalk?.id==='tree:'+rec.id) return {ok: false, reason: rec.span?'Nejdřív opusť plošinu i její přístup.':'Nejdřív slez z plošiny a opusť žebřík.'};
   if (raw(s).some(r => r && r.parent === rec.level)||draftOf(s)?.start===rec.level) return {ok: false, reason: 'Z této plošiny vede žebřík na další plošinu – rozeber nejdřív tu.'};
   const refund = {prkna: Math.floor((rec.cost.prkna | 0) / 2), klady: rec.cost.klady | 0, hrebiky: 0};
   return {ok: true, id: rec.id, refund, text: `Vrátí se ${word('prkna', refund.prkna)} a ${word('klady', refund.klady)}, hřebíky se ohnou.`}; }
  return {ok: false, reason: 'Neznámý příkaz.'};
 }
 function commitDeck(s,r){const d=s.d2;
   const used = new Set(raw(s).map(x => x && x.level)); let level = LEVEL_BASE; while (used.has(level)) level++;
   for (const k of KEYS) s.inv[k] = (s.inv[k] | 0) - (r.cost[k] | 0);
   d.treeDeckSerial = (Number.isSafeInteger(d.treeDeckSerial) && d.treeDeckSerial > 0 ? d.treeDeckSerial : 0) + 1;
   const rec = {id: `p${d.treeDeckSerial}`, tree: r.tree, y: r.y, mode: r.mode, side: r.side, w: r.w, d: r.d, level, parent: r.parent, ladder: r.ladder.map(v => v.slice()), cost: {...r.cost}, ...(r.hatch ? {hatch: true} : {}),...(r.span?{span:r.span}:{})};
   d.treeDecks = [...raw(s), rec]; return {...r, id: rec.id, level}; }
 function apply(s, cmd) {
  if(s?.d2?.freePlatforms&&cmd?.op==='build')return {ok:false,reason:'Plošinu postav z potvrzeného návrhu.'};
  const r = check(s, cmd); if (!r.ok) return r; const d = s.d2;
  if(cmd.op==='takeBed'){d.carryOwnBed=true;return r;}
  if(cmd.op==='placeBed'||cmd.op==='cancelBed'){
   delete d.carryOwnBed;
   if(cmd.op==='placeBed'){if(r.bed)d.ownBed=r.bed;else delete d.ownBed;}
   return r;
  }
  if(cmd.op==='resize'){
   d.treeDecks=r.records;
   if(r.home)d.martaHome=r.home;
   if(d.furnishing)d.furnishing.items=r.items;
   for(const k of ['prkna','klady'])s.inv[k]=(s.inv[k]||0)-r.cost[k]+r.refund[k];
   return r;
  }
  if(cmd.op==='build')return commitDeck(s,r);
  if (cmd.op === 'remove') { d.treeDecks = raw(s).filter(x => x && x.id !== cmd.id);if(d.treeDeckDraft?.pending===cmd.id)delete d.treeDeckDraft;for (const k of KEYS) s.inv[k] = (s.inv[k] | 0) + (r.refund[k] | 0); return r; }
  return r;
 }
 // Chůze po plošině: držet se uvnitř obdélníku a mimo kmeny, které plošinou procházejí (kroky po 8 cm, kmen tlačí ven).
 function walk(v, x, z, dx, dz) { const [l, b, r, f] = v.rect, cl = (n, a, c) => Math.max(a, Math.min(c, n));
  const tx = cl(x + dx, l + EDGE, r - EDGE), tz = cl(z + dz, b + EDGE, f - EDGE), n = Math.max(1, Math.ceil(Math.hypot(tx - x, tz - z) / .08)), sx = (tx - x) / n, sz = (tz - z) / n;
  for (let i = 0; i < n; i++) { let px = x + sx, pz = z + sz;
   for (const p of v.supports) { const R = p.r + WALK_PAD; let ax = px - p.x, az = pz - p.z, len = Math.hypot(ax, az);
    if (len < R) { if (len < 1e-9) { ax = x - p.x; az = z - p.z; len = Math.hypot(ax, az); if (!len) { ax = 1; az = 0; len = 1; } } px = p.x + ax / len * R; pz = p.z + az / len * R; } }
   if(v.sections){const pts=v.sections.map(([l2,b2,r2,f2])=>[cl(px,l2+EDGE,r2-EDGE),cl(pz,b2+EDGE,f2-EDGE)]);
    [x,z]=pts.reduce((a,b)=>Math.hypot(a[0]-px,a[1]-pz)<=Math.hypot(b[0]-px,b[1]-pz)?a:b);}
   else{x = cl(px, l + EDGE, r - EDGE); z = cl(pz, b + EDGE, f - EDGE);} }
  return [x, z]; }
 // Platná poloha hráče, je-li na patře plošiny na stromě (validace savu).
 function validPlayer(st) { if (!st || !isLevel(st.level)) return true; const v = byLevel(st, st.level); if (!v) return false;
  if (st.upperClimb) return true; return [st.x, st.y, st.z].every(fin) && Math.abs(st.y - v.y) <= .35 && inRect(st.x, st.z, v.rect, -.31); }
 const validRec = r => r && typeof r === 'object' && typeof r.id === 'string' && /^p\d+$/.test(r.id) && Tr.tree(r.tree) && fin(r.y) && Tr.MODES.includes(r.mode) && Number.isInteger(r.side) &&
  fin(r.w) && fin(r.d) && isLevel(r.level) && Number.isInteger(r.parent) && Array.isArray(r.ladder) && r.ladder.length === 2 && r.ladder.every(p3) &&
  (r.span===undefined||['pending','ready'].includes(r.span)&&distance(...r.ladder)>=.65&&distance(...r.ladder)<=10)&&
  r.cost && typeof r.cost === 'object' && KEYS.every(k => Number.isSafeInteger(r.cost[k] ?? 0) && (r.cost[k] ?? 0) >= 0);
 // Migrace načteného savu: neplatné/duplicitní záznamy pryč (platný záznam, který už nejde postavit, vrátí materiál jednou),
 // plošina bez rodiče pryč (od listů), hráč na zmizelé plošině → na dílnu k žebříku.
 function restoreHousing(s){
  const d=s.d2,f=d.furnishing,members=d.community?.members||[];
  if(d.carryOwnBed!==true||!d.freePlatforms||!d.beds)delete d.carryOwnBed;
  if(d.ownBed&&(!d.freePlatforms||!d.beds||!p3(d.ownBed.pos)||!cotSpot(s,view(s).find(t=>t.id===d.ownBed.id),d.ownBed.pos)))delete d.ownBed;
  if(f?.items){const lost=new Set();
   f.items=f.items.filter(it=>{
    if(it.type!=='bed'||!/^p\d+$/.test(it.deck)||housing(s,it.deck))return true;
    if(!lost.has(it.id)){lost.add(it.id);f.stock.bed=(f.stock.bed||0)+1;}return false;
   });
   for(const m of members)if(lost.has(m.bed?.split('#')[0]))m.bed=null;
  }
  for(const m of members){
   const link=m.link,route=link?.bridge&&routes(s).find(q=>q.id===link.bridge);
   if(route&&((m.level===route.parent&&link.level===route.level)||(m.level===route.level&&link.level===route.parent))){
    const [a,b]=m.level===route.parent?[route.from,route.to]:[route.to,route.from];
    const len=distance(a,b),duration=fin(link.duration)&&link.duration>=len/3&&link.duration<=len?link.duration:len/1.65;
    m.link={...link,a,b,sag:route.sag,duration};
    [m.x,m.y,m.z]=req('./bridge-geometry.js','BridgeGeometry').create(a,b,route.sag,.7).point(link.t);
   }else if(link?.bridge||isLevel(m.level)&&!byLevel(s,m.level)){
    m.link=null;m.level=1;[m.x,m.y,m.z]=BL.decks.workshop.ladder[1];
   }
  }
 }
 function migrate(s) { const d = s?.d2; if (!d) return;
  if(d.martaBuild!==undefined){const b=d.martaBuild,g=b?.plan&&martaGeom(b.plan);
   if(!b||typeof b!=='object'||Array.isArray(b)||(d.deck2&&!(b.built===true&&g?.ok)))delete d.martaBuild;
   else d.martaBuild=g?.ok?{plan:{mode:g.mode,side:g.side,w:g.w,d:g.d},...(b.built===true?{built:true}:{})}:{};
  }
  const draft = draftOf(s);
  if (draft !== undefined) {
   if (!draft || !validTarget(draft)) delete d.treeDeckDraft;
   else {
    const target = targetOf(draft), plan = draft.plan && specOf(draft.plan);
    const g = plan && Tr.place({...target, ...plan}, d.freePlatforms?{state:{}}:{});
    const pending=raw(s).find(v=>v?.id===draft.pending&&v.span==='pending'&&validRec(v));
    d.treeDeckDraft = g?.ok ? {...target, plan:specOf(g),...(!d.deck2&&d.freePlatforms?{cost:spanCost(g),...(pending?{linkCost:linkCost(pending)}:{})}:{}),...(pending?{pending:pending.id}:{})} : target;
   }
  }
  if (d.treeDecks === undefined&&!d.martaHome) return restoreHousing(s);
  const src = Array.isArray(d.treeDecks) ? d.treeDecks : [], keep = [], ids = new Set(), levels = new Set();
  const refund = r => { for (const k of KEYS) s.inv && (s.inv[k] = (s.inv[k] | 0) + (k === 'prkna' ? Math.floor((r.cost[k] | 0) / 2) : k === 'klady' ? (r.cost[k] | 0) : 0)); };
  for (const r of src) { if (!validRec(r) || ids.has(r.id) || levels.has(r.level) || keep.length >= MAX) continue; if (!geom(r)) { refund(r); continue; }
   ids.add(r.id); levels.add(r.level); keep.push({...r, ladder: r.ladder.map(v => v.slice()), cost: {...r.cost}}); }
  // rodič musí existovat (paluba base-layout nebo zachovaná plošina na stromě); opakuj, dokud se něco odebírá
  for (let changed = true; changed;) { changed = false; const lv = new Set(keep.map(r => r.level));
   for (let i = keep.length - 1; i >= 0; i--) { const r=keep[i],p=r.parent,base=BL.byLevel[p],other=keep.find(v=>v.level===p);
    const parent=base||other&&geom(other), [a,b]=r.ladder,g=r.span&&geom(r);
    const bad=r.span&&(!parent||(base?.key&&!d[base.key])||(other&&(!connected(other)||+other.id.slice(1)>=+r.id.slice(1)))||Math.abs(a[1]-parent.y)>.01||Math.abs(b[1]-g.y)>.01||!inRect(a[0],a[2],parent.rect)||!inRect(b[0],b[2],g.rect)||r.span==='pending'&&d.treeDeckDraft?.pending!==r.id);
    if (!(base || lv.has(p))||bad) { refund(r); keep.splice(i, 1); changed = true; } } }
  if(d.treeDeckDraft?.pending&&!keep.some(r=>r.id===d.treeDeckDraft.pending))delete d.treeDeckDraft.pending;
  d.treeDecks = keep; const top = keep.reduce((m, r) => Math.max(m, +r.id.slice(1)), 0); if (!(Number.isSafeInteger(d.treeDeckSerial) && d.treeDeckSerial >= top)) d.treeDeckSerial = top;
  if(d.martaHome){const v=view(s).find(t=>t.id===d.martaHome.id&&t.parent===1&&t.span==='ready');
   const retained=v&&keep.find(r=>r.id===v.id)?.origin&&keptHome(v,d.martaHome);
   const home=retained||(v&&homeLayout(v));if(home&&d.deck2&&!d.martaBuild)d.martaHome=home;
   else {delete d.martaHome;if(!d.martaBuild){d.deck2=false;d.martaBedMoved=false;}}
   C.syncFixtures(s);}
  restoreHousing(s);
  if (isLevel(s.level) && !keep.some(r => r.level === s.level) || (s.upperClimb && isLevel(s.upperClimb.wing) && !keep.some(r => r.level === s.upperClimb.wing))) {
   const w = BL.decks.workshop; s.upperClimb = null; s.level = w.level; [s.x, s.y, s.z] = w.ladder[1].slice(); } }
 const api = {LEVEL_BASE, MAX, housing, UNLOCK_DAY, DY_MIN, DY_MAX, NOTE, POLICY, open, routes, linkCost, isLevel, view, byLevel, levelAt, check, apply, draftOf, checkDraft, applyDraft, walk, validPlayer, migrate, word,
  martaTarget,martaGeom,martaAvailable,martaView,martaLevelAt,checkMarta,applyMarta,MARTA_COST,MARTA_LINK_COST};
 if (isNode) module.exports = api; else window.TreeDecks = api;
})();
