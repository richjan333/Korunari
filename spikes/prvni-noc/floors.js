'use strict';
// První podlahový díl (milestone 6): pochozí podlaha nad skutečným vodorovným trámem mezi dvěma kmeny (beams.js), přístup žebříkem
// z existující plošiny (level 8, parent = patro žebříku). Čistá pravidla bez scény. Žádná simulace nosnosti.
// Opora = postavený trám, jehož oba konce jsou ve stejné výšce (rozdíl ≤ 0,3 m) – skloněný/plovoucí/nepřístupný trám podlahou není.
// NENÍ integrováno: Marta a členové komunity po podlaze nechodí, nábytek na ní nestojí (UI to říká). Plátěnou střechu lze nad podlahu postavit (op 'roof').
(() => {
 const isNode = typeof module !== 'undefined';
 const BL = isNode ? require('./base-layout.js') : window.BaseLayout, C = isNode ? require('./campaign.js') : window.Campaign, Bm = isNode ? require('./beams.js') : window.Beams, TR = isNode ? require('./tree-registry.js') : window.TreeRegistry;
 const ROOF_COST = {klady: 2, prkna: 2, plachty: 1}, ROOF_KEYS = ['klady', 'prkna', 'plachty'], ROOF_POST = .75, ROOF_LADDER = .5, ROOF_SPAN = .8;
 const LEVEL = 8, TILT = .3, WIDTH = 1, MIN_LEN = 2, MAX_FLOORS = 1, ABOVE = .1, PER_M2 = 1.5, LADDER_BOX = .7;
 const ANNEX_COST = {prkna: 6, klady: 2, hrebiky: 2};
 const NOTE = 'Podlaha je pochozí jen pro tebe: Marta ani členové komunity po ní nechodí. Jediný nábytek na přístavbě je jeden regál; střecha zatím není slučitelná s přístavbou. Hra nepočítá nosnost.';
 const POLICY = 'Odebrání podlahy vrátí polovinu prken (zaokrouhleno dolů); trám pod ní zůstane, dokud ho sám neodebereš. Stát na podlaze při odebrání nejde.';
 const fin = v => Number.isFinite(v), p2 = a => Array.isArray(a) && a.length === 2 && a.every(fin), p3 = a => Array.isArray(a) && a.length === 3 && a.every(fin);
 const floors = s => Array.isArray(s?.d2?.floors) ? s.d2.floors : [];
 const open = s => Bm && (s?.day | 0) >= Bm.UNLOCK_DAY && !!s?.d2;
 const plural = n => `${n} ${n === 1 ? 'prkno' : n < 5 ? 'prkna' : 'prken'}`;
 const costOf = area => ({prkna: Math.max(1, Math.ceil(area * PER_M2))});
 // Geometrie z dvou kotev: osa a→b (vodorovně), příčný směr n, obdélník u∈[0,L] × v∈[-w/2,w/2]
 function frame(a, b, w) { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), e = [dx / L, dz / L], n = [-e[1], e[0]];
  const local = (x, z) => [(x - a[0]) * e[0] + (z - a[1]) * e[1], (x - a[0]) * n[0] + (z - a[1]) * n[1]];
  const world = (u, v) => [a[0] + e[0] * u + n[0] * v, a[1] + e[1] * u + n[1] * v];
  const contains = (x, z, m = 0) => { const [u, v] = local(x, z); return u >= m - 1e-9 && u <= L - m + 1e-9 && Math.abs(v) <= w / 2 - m + 1e-9; };
  const clamp = (x, z, m = .08) => { const [u, v] = local(x, z), cu = Math.max(m, Math.min(L - m, u)), cv = Math.max(-w / 2 + m, Math.min(w / 2 - m, v)); return world(cu, cv); };
  return {a, b, w, L, e, n, local, world, contains, clamp}; }
 const box = (at, sz) => [at[0] - sz[0] / 2, at[1] - sz[1] / 2, at[0] + sz[0] / 2, at[1] + sz[1] / 2];
 const hit = (p, q) => p[0] < q[2] && p[2] > q[0] && p[1] < q[3] && p[3] > q[1];
 // Průnik úsečky s pochozím objemem boční přístavby v jejím lokálním rámci.
 // Horizontální rezerva zahrnuje šířku lávky / hráče; výška je oddělená pro trám a lávku.
 function annexSegment(v,A,B,pad=.3,below=.3,above=1.9){if(!v||!p3(A)||!p3(B))return false;
  const [au,av]=v.local(A[0],A[2]),[bu,bv]=v.local(B[0],B[2]),a=[au,av,A[1]],b=[bu,bv,B[1]],lo=[v.L/2-1-pad,.5-pad,v.y-below],hi=[v.L/2+1+pad,2.5+pad,v.y+above];let t0=0,t1=1;
  for(let i=0;i<3;i++){const d=b[i]-a[i];if(Math.abs(d)<1e-12){if(a[i]<lo[i]||a[i]>hi[i])return false;continue;}let x=(lo[i]-a[i])/d,y=(hi[i]-a[i])/d;if(x>y)[x,y]=[y,x];t0=Math.max(t0,x);t1=Math.min(t1,y);if(t0>t1)return false;}return true;}
 function annexPath(v,points,pad=.3,below=.3,above=1.9){return Array.isArray(points)&&points.some((p,i)=>i>0&&annexSegment(v,points[i-1],p,pad,below,above));}
 function bridgePoints(x){const BG=isNode?require('./bridge-geometry.js'):window.BridgeGeometry;try{const g=BG.create(x.from,x.to,x.sag,.7);return Array.from({length:65},(_,i)=>g.point(i/64));}catch{return [];}}
 // Konflikt smějí způsobit jen lávky, které skutečnou migraci přežijí.
 // V kopii napřed ověříme trámy, dosadíme předběžnou podlahu a teprve poté
 // spustíme existující migraci stanic/lávek. Její vratky zůstanou v kopii.
 // Když podpora nebo kopírování nejsou spolehlivé, přístavbu nemažeme.
 function survivingSpans(s, floor) { const SP=isNode?require('./spans.js'):window.Spans;
  if(!SP?.migrate||!SP?.view||typeof structuredClone!=='function')return null;
  try { const copy=structuredClone(s); Bm.migrate(copy); copy.d2.floors=[structuredClone(floor)];
   if(!active(copy))return null; SP.migrate(copy); return SP.view(copy);
  } catch { return null; } }
 // Přístup: žebřík z existující plošiny (jiné než ta, kterou právě vyhrazují rezervy/nábytek) ke kraji podlahy; první volné místo v pořadí konec A/B × strana.
 function ladderFor(s, fr, y) {
  for (const end of [0, 1]) for (const side of [1, -1]) {
   const dir = end ? -1 : 1, base = end ? fr.b : fr.a, along = .1, off = side * (fr.w / 2 - .1);
   const top = [base[0] + fr.e[0] * dir * along + fr.n[0] * off, base[1] + fr.e[1] * dir * along + fr.n[1] * off], foot = [top[0] + fr.n[0] * side * .55, top[1] + fr.n[1] * side * .55];
   for (const d of BL.list) { if (d.key && !s.d2[d.key]) continue; const dy = y - d.y; if (dy < 1.8 || dy > 3.4) continue;
    const [l, b, r, f] = d.rect; if (!(foot[0] > l + .35 && foot[0] < r - .35 && foot[1] > b + .35 && foot[1] < f - .35)) continue;
    const mine = box(foot, [LADDER_BOX, LADDER_BOX]); let busy = false;
    for (const p of (C.pinnedView ? C.pinnedView(s, d.id) : [])) if (!(p.until && s.d2[p.until]) && hit(mine, box(p.at, p.size))) busy = true;
    for (const it of (C.furnitureView ? C.furnitureView(s, d.id) : [])) for (const q of it.aabbs || [it.aabb]) if (hit(mine, q)) busy = true;
    if (busy) continue; return {parent: d.level, deck: d.id, ladder: [[foot[0], d.y, foot[1]], [top[0], y, top[1]]]}; }}
  return null; }

 // ---------- plátěná střecha nad podlahou: sloupky na hranách podlahy mezi konci (žebřík a lávky jsou na koncích, kmeny za nimi), plátno ve scéně sedí na skutečný rozměr a směr ----------
 const roofWord = {klady: ['kláda', 'klády', 'klád'], prkna: ['prkno', 'prkna', 'prken'], plachty: ['plachta', 'plachty', 'plachet']};
 const rw = (k, n) => `${n} ${roofWord[k][n === 1 ? 0 : n < 5 ? 1 : 2]}`;
 const roofMissing = (inv, cost) => Object.entries(cost).filter(([k, n]) => ((inv?.[k] | 0)) < n).map(([k, n]) => rw(k, n - ((inv?.[k] | 0))));
 function roofPostsOf(fr) { const m = Math.max(.6, .28 * fr.L), us = [m, fr.L - m], vs = [fr.w / 2 - .02, -(fr.w / 2 - .02)]; return us.flatMap(u => vs.map(v => fr.world(u, v))); }
 function roofValid(r) { if (!r || typeof r !== 'object' || Array.isArray(r) || !r.cost || typeof r.cost !== 'object' || Array.isArray(r.cost)) return false; return ROOF_KEYS.every(k => Number.isInteger(r.cost[k]) && r.cost[k] >= 0 && r.cost[k] <= ROOF_COST[k]); }
 const roofRefund = c => ({klady: Math.floor((c.klady | 0) / 2), prkna: Math.floor((c.prkna | 0) / 2), plachty: 0});
 function roofSite(s, fr, ladder) { const bad = [];
  for (const p of roofPostsOf(fr)) {
   if (TR && TR.fixed().some(t => Math.hypot(p[0] - t.x, p[1] - t.z) < ROOF_POST)) return 'Sloupek střechy by stál příliš blízko kmene.';
   if (ladder && Math.hypot(p[0] - ladder[1][0], p[1] - ladder[1][2]) < ROOF_LADDER) return 'Sloupek střechy by zavřel žebřík na podlahu.';
   const SP = isNode ? require('./spans.js') : window.Spans, sv = SP && SP.view ? SP.view(s) : [];
   for (const x of sv) { const A = x.from, B = x.to, dx = B[0] - A[0], dz = B[2] - A[2], L2 = dx * dx + dz * dz;
    if (!L2) continue; const center = ((p[0] - A[0]) * dx + (p[1] - A[2]) * dz) / L2, d = Math.hypot(p[0] - A[0] - dx * center, p[1] - A[2] - dz * center);
    if (d >= ROOF_SPAN) continue; const radius = Math.sqrt((ROOF_SPAN ** 2 - d ** 2) / L2), lo = Math.max(0, center - radius), hi = Math.min(1, center + radius); if (lo > hi) continue;
    // Výškový profil odpovídá bridge-geometry.js; minimum může ležet mezi konci koridoru.
    const sag = Math.max(0, x.sag || 0), y = t => A[1] + (B[1] - A[1]) * t - sag * Math.sin(Math.PI * t), ys = [y(lo), y(hi)];
    if (sag && Math.abs((B[1] - A[1]) / (Math.PI * sag)) <= 1) { const t = Math.acos((B[1] - A[1]) / (Math.PI * sag)) / Math.PI; if (t > lo && t < hi) ys.push(y(t)); }
    if (Math.min(...ys) < fr.y + 2.14 + .3 && Math.max(...ys) > fr.y - .3) return 'Sloupek střechy by stál v koridoru lávky – lávku nejdřív přesuň.'; } }
  return bad.length ? bad[0] : ''; }
 function support(s, beamId) { const b = (s.d2.beams || []).find(x => x && x.id === beamId); if (!b) return {reason: 'Vyber postavený trám, na kterém má podlaha stát.'};
  const m = Object.fromEntries(Bm.anchors(s).map(x => [x.id, x])), A = m[b.a], B = m[b.b]; if (!A || !B) return {reason: 'Kotvy tohoto trámu nejsou dostupné.'};
  if (Math.abs(A.pos[1] - B.pos[1]) > TILT) return {reason: `Tento trám je nakloněný (rozdíl výšek ${Math.abs(A.pos[1] - B.pos[1]).toFixed(1)} m, nejvýš ${TILT} m) – podlaha potřebuje vodorovný trám.`};
  return {A, B, b}; }
 function check(s, cmd) {
 if (!s?.d2 || !cmd) return {ok: false, reason: 'Hra není připravená.'};
 if(s.d2.expedition&&cmd.op!=='remove'&&cmd.op!=='unroof'&&cmd.op!=='unannex'&&cmd.op!=='unshelf')return {ok:false,reason:'Podlahy zatím nelze kombinovat s lanovou výpravou.'};
 if(cmd.op==='shelf'||cmd.op==='unshelf'){const v=active(s),f=v&&floors(s).find(x=>x.id===v.id);if(!f?.annex)return {ok:false,reason:'Nejdřív postav přístavbu.'};
  if(s.level===LEVEL||s.upperClimb?.wing===LEVEL)return {ok:false,reason:'Nejdřív slez z podlahy a žebříku.'};
  if(cmd.op==='shelf'){if(f.shelf)return {ok:false,reason:'Regál už stojí.'};if((s.inv?.prkna||0)<2)return {ok:false,reason:'Na regál chybí 2 prkna.'};return {ok:true,cost:{prkna:2}};}
  if(!f.shelf)return {ok:false,reason:'Regál nestojí.'};if(C.shelfContents(s,'annexShelf').total>0)return {ok:false,reason:'Nejdřív regál vyprázdni.'};return {ok:true,refund:{prkna:1}};}
  if (cmd.op === 'annex' || cmd.op === 'unannex') { const v=active(s),f=v&&floors(s).find(x=>x.id===v.id);
   if(!v||!f)return {ok:false,reason:'Nejdřív postav podlahu mezi stromy.'};
   if(cmd.op==='unannex'){if(!f.annex)return {ok:false,reason:'Přístavba nestojí.'};if(f.shelf)return {ok:false,reason:'Nejdřív vyprázdni a odeber regál.'};if(s.level===LEVEL||s.upperClimb?.wing===LEVEL)return {ok:false,reason:'Nejdřív slez z podlahy a žebříku.'};return {ok:true,refund:{prkna:3,klady:1,hrebiky:0}};}
   const [a,b]=[v.world(v.L/2-1,1.5),v.world(v.L/2+1,1.5)],r={ok:true,a,b,y:v.y,width:2,length:2,cost:{...ANNEX_COST}},bad=reason=>({...r,ok:false,reason});
   if(f.annex)return bad('Přístavba už stojí.');
   const beam=(Array.isArray(s.d2.beams)?s.d2.beams:[]).find(x=>x&&x.id===f.beam),ends=[beam?.a,beam?.b].sort().join('|');
   if(ends!=='beam:far-up|beam:west-up'||v.L<3.2||Math.abs(v.w-1)>1e-6)return bad('Pilot je jen na původní podlaze mezi západním a dalekým smrkem.');
   if(f.roof)return bad('Nejdřív odeber střechu: sloupky stojí u přechodu na přístavbu.');
   if(!Array.isArray(s.d2.beams)||s.d2.beams.some(b=>!b||typeof b!=='object'))return bad('Neplatný trám – nejdřív načti opravenou hru.');
   const beams=Bm.view(s);if(beams.length!==s.d2.beams.length)return bad('Neplatný trám – nejdřív načti opravenou hru.');
   for(const beam of beams)if(beam.id!==f.beam&&annexSegment(v,beam.from,beam.to,.3,.45,1.9))return bad('Přístavbu kříží postavený trám.');
   const SP=isNode?require('./spans.js'):window.Spans, spans=SP?.view(s)||[];if(s.d2.spans!==undefined&&(!Array.isArray(s.d2.spans)||spans.length!==s.d2.spans.length))return bad('Neplatná lávka – nejdřív načti opravenou hru.');
   for(const span of spans){const pts=bridgePoints(span);if(pts.length<2||annexPath(v,pts,.37,2.1,2.2))return bad('Přístavbu nebo její průchod kříží postavená lávka.');}
   if(annexSegment(v,v.ladder[0],v.ladder[1],.3,2.1,2.2))return bad('Přístavba by zasáhla žebřík na původní podlahu.');
   for(const deck of BL.list)if(deck.ladder&&(!deck.key||s.d2[deck.key])){const pts=deck.kind==='bridge'?bridgePoints({from:deck.ladder[0],to:deck.ladder[1],sag:deck.sag||0}):deck.ladder;
    if(pts.length<2||annexPath(v,pts,.37,2.1,2.2))return bad('Přístavba by zasáhla stávající žebřík nebo lávku.');}
   const LB=isNode?require('./long-bridge.js'):window.LongBridge;if(s.d2.longBridge&&LB&&annexPath(v,bridgePoints({from:LB.A,to:LB.B,sag:LB.SAG}),.37,2.1,2.2))return bad('Přístavba by křížila lávku k zahradě.');
   if(s.level===LEVEL||s.upperClimb?.wing===LEVEL)return bad('Nejdřív slez z podlahy a žebříku.');
   const treeList=[...['workshop','west','far','garden'].map(id=>({x:BL.decks[id].tree[0],z:BL.decks[id].tree[1],r:id==='workshop'?.6:.4})),...TR.fixed().map(t=>({...t,r:.4}))];
   for(const t of treeList){const [u,w]=v.local(t.x,t.z),du=Math.max(v.L/2-1-u,0,u-(v.L/2+1)),dw=Math.max(.5-w,0,w-2.5);if(Math.hypot(du,dw)<t.r+.3)return bad('Přístavba by zasáhla kmen nebo průchod kolem něj.');}
   if(Object.entries(ANNEX_COST).some(([k,n])=>(s.inv?.[k]||0)<n))return bad('Chybí materiál: 6 prken, 2 klády a 2 hřebíky.');
   return r; }
  if (cmd.op === 'remove') { const f = floors(s).find(x => x && x.id === cmd.id); if (!f) return {ok: false, reason: 'Tato podlaha už neexistuje.'};
   if (!valid(s, f) || savedCost(f) === null) return {ok: false, reason: 'Poškozenou podlahu nelze bezpečně odebrat; zachovej uloženou hru k obnově.'};
   if(f.annex)return {ok:false,reason:'Nejdřív odeber přístavbu.'};
   if ((Array.isArray(s.d2.spans) ? s.d2.spans : []).some(x => x && (x.la === LEVEL || x.lb === LEVEL))) return {ok: false, reason: 'K podlaze je připojená lávka – nejdřív ji rozeber, jinak by visela ve vzduchu.'};
   if (f.roof) return {ok: false, reason: 'Nad podlahou stojí střecha – nejdřív ji odeber (vrátí se klády a prkna podle pravidla), jinak by visela ve vzduchu.'};
   if (s.level === LEVEL || s.upperClimb?.wing === LEVEL) return {ok: false, reason: 'Stojíš na podlaze nebo na jejím žebříku – nejdřív slez dolů, jinak bys spadl.'};
   const cost = savedCost(f), refund = {prkna: Math.floor(cost / 2)}; return {ok: true, refund, text: `Vrátí se ${plural(refund.prkna)} (polovina z ${plural(cost)}); trám pod ní zůstane.`}; }
  if (cmd.op === 'roof' || cmd.op === 'unroof') { const v = active(s), f = v && floors(s).find(x => x && x.id === v.id);
   if (!f) return {ok: false, reason: 'Nejdřív postav podlahu mezi stromy – střecha stojí nad ní.'};
   if (cmd.op === 'unroof') { if (!f.roof) return {ok: false, reason: 'Nad podlahou žádná střecha nestojí.'}; const refund = roofRefund(f.roof.cost); return {ok: true, refund, text: `Vrátí se ${rw('klady', refund.klady)} a ${rw('prkna', refund.prkna)} (polovina); plachta se po sundání roztrhá a nevrací se.`}; }
   const posts = roofPostsOf(v), res = {ok: true, id: v.id, cost: {...ROOF_COST}, posts, y: v.y + 2.1, a: v.a, b: v.b, w: v.w, L: v.L}, bad = r => ({...res, ok: false, reason: r});
   if (f.roof) return bad('Střecha nad touto podlahou už stojí.');
   if (f.annex) return bad('Nejdřív odeber přístavbu – pilot neřeší střechu nad přístavbou.');
   const site = roofSite(s, v, v.ladder); if (site) return bad(site);
   const miss = roofMissing(s.inv, ROOF_COST); if (miss.length) return bad('Chybí: ' + miss.join(' a ') + (miss.some(m => /placht/.test(m)) ? ' (plachty jsou v lesní kůlně nebo na šrotu u cesty)' : '') + '.');
   return res; }
  if (cmd.op !== 'build') return {ok: false, reason: 'Tuto úpravu podlahy nelze provést.'};
  if (!open(s)) return {ok: false, reason: `Podlaha půjde stavět od ${Bm ? Bm.UNLOCK_DAY : 4}. dne.`};
  const sp = support(s, cmd.beam); if (sp.reason) return {ok: false, reason: sp.reason};
  if (floors(s).some(f => f && f.beam === cmd.beam)) return {ok: false, reason: 'Na tomto trámu už podlaha stojí.'};
  const fr = frame([sp.A.pos[0], sp.A.pos[2]], [sp.B.pos[0], sp.B.pos[2]], WIDTH), y = Math.max(sp.A.pos[1], sp.B.pos[1]) + ABOVE, area = fr.L * fr.w, cost = costOf(area);
  const res = {ok: true, beam: cmd.beam, length: fr.L, width: fr.w, area, y, cost, a: fr.a, b: fr.b};
  const bad = r => ({...res, ok: false, reason: r});
  const WB=isNode?require('./west-build.js'):window.WestBuild;if(WB?.active(s)&&WB.points().some(p=>Math.abs(p[1]-y)<1.9&&fr.contains(p[0],p[2],-.4)))return bad('Podlaha by křížila rozestavěné západní lano.');
  const U=isNode?require('./upper-build.js'):window.UpperBuild;if(U?.present(s)&&U.segmentConflict([fr.a[0],y,fr.a[1]],[fr.b[0],y,fr.b[1]]))return bad('Podlaha by křížila horní žebřík nebo jeho plošinu.');
  if (fr.L < MIN_LEN) return bad(`Podlaha by byla kratší než ${MIN_LEN} m.`);
  if (floors(s).length >= MAX_FLOORS) return bad(`Zatím lze postavit nejvýš ${MAX_FLOORS} podlahu – nejdřív odeber stávající.`);
  const lad = ladderFor(s, fr, y); if (!lad) return bad('Nenašlo se volné místo pro žebřík z existující plošiny (u paty žebříku stojí nábytek nebo pevné vybavení). Uvolni místo na plošině.');
  const have = s.inv?.prkna | 0; if (have < cost.prkna) return bad(`Chybí ${plural(cost.prkna - have)} (potřeba ${plural(cost.prkna)}).`);
  return {...res, ladder: lad.ladder, parent: lad.parent, deck: lad.deck}; }
 function apply(s, cmd) { const r = check(s, cmd); if (!r.ok) return r; const d = s.d2;
 if(cmd.op==='shelf'){floors(s).find(x=>x.id===active(s).id).shelf=true;s.inv.prkna-=2;return r;}
 if(cmd.op==='unshelf'){delete floors(s).find(x=>x.id===active(s).id).shelf;if(d.shelfOpen==='annexShelf')d.shelfOpen=null;s.inv.prkna=(s.inv.prkna||0)+1;return r;}
  if(cmd.op==='annex'){const f=floors(s).find(x=>x.id===active(s).id);for(const [k,n] of Object.entries(ANNEX_COST))s.inv[k]-=n;f.annex=true;return r;}
  if(cmd.op==='unannex'){const f=floors(s).find(x=>x.id===active(s).id);delete f.annex;for(const [k,n] of Object.entries(r.refund))s.inv[k]=(s.inv[k]||0)+n;return r;}
  if (cmd.op === 'roof') { const f = floors(s).find(x => x.id === r.id); for (const k of ROOF_KEYS) s.inv[k] = (s.inv[k] | 0) - ROOF_COST[k]; f.roof = {cost: {...ROOF_COST}}; return r; }
  if (cmd.op === 'unroof') { const v = active(s), f = floors(s).find(x => x.id === v.id); delete f.roof; for (const k of ROOF_KEYS) s.inv[k] = (s.inv[k] | 0) + r.refund[k]; return r; }
  if (cmd.op === 'remove') { d.floors = floors(s).filter(x => x.id !== cmd.id); s.inv.prkna = (s.inv.prkna | 0) + r.refund.prkna; return r; }
  s.inv.prkna -= r.cost.prkna; d.floorSerial = (d.floorSerial | 0) + 1; const id = 'p' + d.floorSerial;
  (d.floors = floors(s).slice()).push({id, beam: cmd.beam, cost: {...r.cost}, a: r.a.slice(), b: r.b.slice(), y: r.y, w: r.width, ladder: r.ladder.map(v => v.slice()), parent: r.parent}); return {...r, id}; }
 // Použitelná podlaha: platný záznam + trám existuje + kotvy dostupné (lávky stojí). Poškozená data se ignorují, nikdy nehází.
 function valid(s, f) { if (!f || typeof f !== 'object' || typeof f.id !== 'string' || typeof f.beam !== 'string' || !p2(f.a) || !p2(f.b) || !fin(f.y) || !fin(f.w) || f.w <= 0 || !Array.isArray(f.ladder) || f.ladder.length !== 2 || !f.ladder.every(p3) || !Number.isInteger(f.parent)) return false;
  return Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]) > .5; }
 // Jediný podporovaný formát má šířku 1 m a délku omezenou délkou trámu.
 // Uložená cena není autoritativní; neodvoditelný záznam necháme pro obnovu.
 function savedCost(f) { if (!p2(f?.a) || !p2(f?.b) || f.w !== WIDTH) return null;
  const length = Math.hypot(f.b[0]-f.a[0], f.b[1]-f.a[1]);
  return length >= MIN_LEN && length <= Bm.MAX_LEN ? costOf(length * WIDTH).prkna : null; }
 function canCredit(s, amounts) { return Object.entries(amounts).every(([k,n]) => { const old=s.inv?.[k]??0; return Number.isSafeInteger(old) && old>=0 && Number.isSafeInteger(old+n); }); }
 function credit(s, amounts) { const inv=s.inv||(s.inv={}); for(const [k,n] of Object.entries(amounts)) inv[k]=(inv[k]??0)+n; }
 function view(s, f) { const fr = frame(f.a, f.b, f.w), roof = f.roof && roofValid(f.roof) ? {cost: {...f.roof.cost}, posts: roofPostsOf(fr)} : null,annex=f.annex===true?{u0:fr.L/2-1,u1:fr.L/2+1,v0:.5,v1:2.5}:null;
  const walkClamp=(x,z,ox,oz)=>{if(!annex)return fr.clamp(x,z);let [u,w]=fr.local(x,z),[ou,ow]=fr.local(ox,oz),m=.08;
   if(ow>.5-m){u=Math.max(annex.u0+m,Math.min(annex.u1-m,u));w=Math.max(-fr.w/2+m,Math.min(annex.v1-m,w));}
   else if(u>=annex.u0+m&&u<=annex.u1-m){u=Math.max(m,Math.min(fr.L-m,u));w=Math.max(-fr.w/2+m,Math.min(annex.v1-m,w));}
   else {u=Math.max(m,Math.min(fr.L-m,u));w=Math.max(-fr.w/2+m,Math.min(fr.w/2-m,w));}
   if(f.shelf&&annex&&u>fr.L/2-.69&&u<fr.L/2+.69&&w>1.78){const choices=[[fr.L/2-.69,w],[fr.L/2+.69,w],[u,1.78]];[u,w]=choices.sort((a,b)=>Math.hypot(a[0]-u,a[1]-w)-Math.hypot(b[0]-u,b[1]-w))[0];}return fr.world(u,w);};
   const shelf=annex&&f.shelf?{id:'annexShelf',pos:fr.world(fr.L/2,2.2),site:fr.world(fr.L/2,1.5)}:null;
   return {id: f.id, beam: f.beam, level: LEVEL, parent: f.parent, y: f.y, ladder: f.ladder, cost: f.cost, roof, annex, shelf, walkClamp, ...fr}; }
 function active(s) { if (!open(s)) return null; const m = new Set(Bm.anchors(s).map(x => x.id));
  for (const f of floors(s)) { if (!valid(s, f) || savedCost(f) === null) continue; const b = (s.d2.beams || []).find(x => x && x.id === f.beam); if (!b || !m.has(b.a) || !m.has(b.b)) continue; return view(s, f); } return null; }
 function migrate(s) { const d = s?.d2; if (!d) return; const raw = Array.isArray(d.floors) ? d.floors : [], keep = [], beams = new Set((Array.isArray(d.beams) ? d.beams : []).filter(Boolean).map(b => b.id)), seen = new Set(), seenBeams = new Set(); let ser = 0;
  // Více různých podlah není podporovaný herní stav: nehádej, kterou proplatit.
  const ambiguous = new Set(raw.filter(f => valid(s, f) && savedCost(f) !== null).map(f => f.beam)).size > MAX_FLOORS;
  for (const f of raw) { if (!valid(s, f) || savedCost(f) === null) { if (f && typeof f === 'object' && typeof f.id === 'string' && typeof f.beam === 'string' && (f.annex === true || f.shelf === true || f.roof || (Array.isArray(f.a) && Array.isArray(f.b)))) keep.push(f); continue; }
   if (ambiguous) { keep.push(f); continue; }
   if (seen.has(f.id) || seenBeams.has(f.beam)) continue; seen.add(f.id); seenBeams.add(f.beam); const cost = savedCost(f);
   const hasRoof = f.roof !== undefined && f.roof !== null, okRoof = hasRoof && roofValid(f.roof), rc = okRoof ? f.roof.cost : ROOF_COST;
   if (!beams.has(f.beam)) { const amounts={prkna:cost}; if(f.annex===true){for(const [k,n] of Object.entries(ANNEX_COST))amounts[k]=(amounts[k]||0)+n;if(f.shelf===true)amounts.prkna+=2;} if(hasRoof)for(const k of ROOF_KEYS)amounts[k]=(amounts[k]||0)+rc[k];
    if(!canCredit(s,amounts)){keep.push(f);continue;} credit(s,amounts);continue; }
   const rec = {id: f.id, beam: f.beam, cost: {prkna: cost}, a: f.a.slice(), b: f.b.slice(), y: f.y, w: f.w, ladder: f.ladder.map(v => v.slice()), parent: f.parent};
   if(f.annex===true){rec.annex=true;if(f.shelf===true)rec.shelf=true;}
   if (okRoof) rec.roof = {cost: {klady: rc.klady, prkna: rc.prkna, plachty: rc.plachty}}; else if (hasRoof) { if(!canCredit(s,ROOF_COST)){keep.push(f);continue;} credit(s,ROOF_COST); } // neplatná střecha: kanonická vratka jednou
  // Při poškozeném souběhu zachováme starší střechu/lávku, nikdy ji bez upozornění nemažeme.
  if(rec.annex){const spans=rec.roof?null:survivingSpans(s,rec),v=view(s,rec),conflict=rec.roof||(spans||[]).some(x=>{const pts=bridgePoints(x);return pts.length>=2&&annexPath(v,pts,.37,2.1,2.2);});
   if(conflict){const amounts={...ANNEX_COST,prkna:ANNEX_COST.prkna+(rec.shelf?2:0)};if(canCredit(s,amounts)){credit(s,amounts);delete rec.annex;delete rec.shelf;}}}
   keep.push(rec); ser = Math.max(ser, +f.id.slice(1) || 0); }
  d.floors = keep; if (ser && (!Number.isInteger(d.floorSerial) || d.floorSerial < ser)) d.floorSerial = ser;

 // Osiřelý obsah zachraň do hráčova inventáře; při neplatných číslech záznam raději ponech.
 if(!active(s)?.shelf&&d.store?.annexShelf){const st=d.store.annexShelf,inv=s.inv||(s.inv={});for(const k of C.shelfItems){const n=st[k]??0,old=inv[k]??0;if(Number.isSafeInteger(n)&&n>=0&&Number.isSafeInteger(old)&&old>=0&&Number.isSafeInteger(n+old)){inv[k]=old+n;delete st[k];}}if(!Object.keys(st).length)delete d.store.annexShelf;}
 if(!active(s)?.shelf&&d.shelfOpen==='annexShelf')d.shelfOpen=null;
  // hráč na podlaze, která už neexistuje (nebo neplatná pozice) → pata žebříku na palubě, nikdy ztracená postava
  const ok = !!keep.length && !!active(s), v = ok ? active(s) : null;
  if (s.upperClimb?.wing === LEVEL && !ok) s.upperClimb = null;
  if (s.level === LEVEL) { if (!ok) { const west = BL.decks.west; s.level = west.level; s.x = west.ladder[1][0] + .3; s.y = west.y; s.z = west.ladder[1][2] + 1.2; s.climbing = 0; }
   else if (![s.x, s.y, s.z].every(fin)) { s.x = v.ladder[1][0]; s.y = v.y; s.z = v.ladder[1][2]; } else { [s.x, s.z] = v.walkClamp(s.x, s.z,s.x,s.z); s.y = v.y; } } }
 // Rezerva paty žebříku pro nábytek (hook v campaign.pinnedView)
 if (C && C.setPinExtra) C.setPinExtra((s, deckId) => { const v = s && active(s); return v && BL.byLevel[v.parent]?.id === deckId ? [{id: 'floorLadder', at: [v.ladder[0][0], v.ladder[0][2]], size: [LADDER_BOX, LADDER_BOX], path: true}] : []; });
 const api = {ANNEX_COST, ROOF_COST, roofPosts: v => roofPostsOf(v), annexSegment, annexPath, bridgePoints, LEVEL, TILT, WIDTH, MAX_FLOORS, NOTE, POLICY, check, apply, active, migrate, plural};
 if (isNode) module.exports = api; else window.Floors = api;
})();
