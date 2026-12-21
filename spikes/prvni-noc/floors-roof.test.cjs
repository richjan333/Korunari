// Plátěná střecha nad hráčem postavenou podlahou mezi stromy (floors.js, op 'roof'/'unroof'). Pěstební plošina střechu nemá (campaign.js beze změny).
// node --test spikes/prvni-noc/floors-roof.test.cjs
const {test}=require('node:test');const a=require('node:assert/strict');const C=require('./campaign.js'),BL=require('./base-layout.js'),Bm=require('./beams.js'),F=require('./floors.js'),TR=require('./tree-registry.js');
const mk=(extra={},inv={})=>({day:5,stage2:'d5day',level:5,x:-4.6,y:3.05,z:2.5,inv:{klady:10,prkna:12,hrebiky:10,plachty:2,kabel:0,...inv},d2:{...C.fresh(),deck2:true,playerDeck:true,bridgeWest:true,bridgeFar:true,bridgeEast:true,...extra}});
const withFloor=(extra,after)=>{const s=mk(extra);const b=Bm.apply(s,{op:'build',a:'beam:west-up',b:'beam:far-up'});a.ok(b.ok,b.reason);const f=F.apply(s,{op:'build',beam:b.id});a.ok(f.ok,f.reason);Object.assign(s.inv,after||{});return {s,id:f.id,beam:b.id};}; // zásoby po stavbě trámu a podlahy se přepíšou na zadané (FIXTURE testu)
const dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
test('Cena střechy nad podlahou = cena střechy ostatních obytných plošin (2 klády + 2 prkna + 1 plachta); pěstební dál bez střechy',()=>{
 a.deepEqual(F.ROOF_COST,{klady:2,prkna:2,plachty:1});const s=mk({bridgeEast:true,garden:true});a.deepEqual(C.roofStatus(s,'west').cost,F.ROOF_COST);
 a.equal(C.roofStatus(s,'garden').allowed,false);a.match(C.roofStatus(s,'garden').reason,/Pěstební/);
});
test('Náhled: čtyři sloupky na hranách podlahy, mimo kmeny, mimo žebřík; bez podlahy nic; nic se nespotřebuje',()=>{
 const none=mk();a.equal(F.check(none,{op:'roof'}).ok,false);a.match(F.check(none,{op:'roof'}).reason,/podlah/i);
 const {s}=withFloor(),before=JSON.stringify(s.inv),r=F.check(s,{op:'roof'});a.ok(r.ok,r.reason);a.deepEqual(r.cost,F.ROOF_COST);a.equal(r.posts.length,4);
 const v=F.active(s);for(const p of r.posts){a.ok(Math.abs(v.local(p[0],p[1])[1])<=v.w/2+.02,'na hraně');const u=v.local(p[0],p[1])[0];a.ok(u>.5&&u<v.L-.5,'dál od konců (žebřík, lávky, kmeny) '+u.toFixed(2));
  for(const t of TR.fixed())a.ok(dist(p,[t.x,t.z])>.75,'sloupek neprochází kmenem '+t.id);a.ok(Math.hypot(...[p[0]-v.ladder[1][0],p[1]-v.ladder[1][2]])>.5,'sloupek nezavírá žebřík');}
 a.equal(JSON.stringify(s.inv),before);a.equal(!!F.active(s).roof,false);
});
test('Stavba: přesná platba, jednou, zamítnutí s důvodem (chybí plachta/klády/prkna), atomicky; střecha je součástí záznamu podlahy',()=>{
 const {s}=withFloor({},{klady:1,plachty:0});const inv0=JSON.stringify(s.inv),r=F.check(s,{op:'roof'});a.equal(r.ok,false);a.match(r.reason,/plachta/);a.match(r.reason,/kláda|klády/);a.equal(JSON.stringify(s.inv),inv0);a.equal(F.apply(s,{op:'roof'}).ok,false);a.equal(JSON.stringify(s.inv),inv0);
 const t=withFloor({},{klady:5,prkna:9,plachty:1}),p0={...t.s.inv},ok=F.apply(t.s,{op:'roof'});a.ok(ok.ok,ok.reason);
 a.deepEqual([t.s.inv.klady,t.s.inv.prkna,t.s.inv.plachty],[p0.klady-2,p0.prkna-2,p0.plachty-1]);a.deepEqual(t.s.d2.floors[0].roof.cost,F.ROOF_COST);a.deepEqual(Object.keys(F.active(t.s).roof||{}).includes('cost'),true);
 const again=F.check(t.s,{op:'roof'});a.equal(again.ok,false);a.match(again.reason,/už stojí/);
});
test('Odebrání střechy: vrátí polovinu (1 klá­da, 1 prkno), plachta ne; podlahu s kryjící střechou odebrat nejde (žádná opuštěná střecha); po odebrání střechy ano',()=>{
 const {s,id}=withFloor({},{klady:5,prkna:15,plachty:1});F.apply(s,{op:'roof'});const mid={...s.inv};
 const rm=F.check(s,{op:'remove',id});a.equal(rm.ok,false);a.match(rm.reason,/střech/i);a.equal(JSON.stringify(s.inv),JSON.stringify(mid));
 const u=F.apply(s,{op:'unroof'});a.ok(u.ok,u.reason);a.deepEqual([s.inv.klady-mid.klady,s.inv.prkna-mid.prkna,s.inv.plachty-mid.plachty],[1,1,0]);a.equal(s.d2.floors[0].roof,undefined);
 a.equal(F.apply(s,{op:'unroof'}).ok,false,'podruhé nic (žádná duplikace vratky)');a.equal(s.inv.klady-mid.klady,1);
 const fr=F.apply(s,{op:'remove',id});a.ok(fr.ok,fr.reason);a.equal((s.d2.floors||[]).length,0);
});
test('Hráč stojí na podlaze: střechu lze postavit, podlahu odebrat nejde jako dřív; žádná změna vratek při zamítnutí',()=>{
 const {s,id}=withFloor({},{klady:4,prkna:15,plachty:1});const v=F.active(s);Object.assign(s,{level:F.LEVEL,x:v.a[0]+v.e[0]*2,y:v.y,z:v.a[1]+v.e[1]*2});
 a.ok(F.check(s,{op:'roof'}).ok);F.apply(s,{op:'roof'});a.equal(F.check(s,{op:'remove',id}).ok,false);
});
test('Staré savy a poškozená data: podlaha bez střechy beze změny; neplatná střecha se zahodí s kanonickou vratkou (ne víc); round trip drží; cizí/duplicitní klíče pryč',()=>{
 const {s}=withFloor();const copy=JSON.parse(JSON.stringify(s.d2.floors));F.migrate(s);a.deepEqual(s.d2.floors,copy,'stará podlaha beze změny');
 for(const bad of [true,5,'x',[],{cost:'a'},{cost:{klady:-1,prkna:2,plachty:1}},{cost:{klady:2.5,prkna:2,plachty:1}},{cost:{klady:99,prkna:2,plachty:1}}]){const t=withFloor({},{klady:0,prkna:0,plachty:0});t.s.d2.floors[0].roof=bad;const i0={...t.s.inv};F.migrate(t.s);
  a.equal(t.s.d2.floors[0].roof,undefined,JSON.stringify(bad));a.deepEqual([t.s.inv.klady-i0.klady,t.s.inv.prkna-i0.prkna,t.s.inv.plachty-i0.plachty],[2,2,1],'kanonická vratka jednou');}
 const g=withFloor({},{klady:4,prkna:15,plachty:1});F.apply(g.s,{op:'roof'});const rt=JSON.parse(JSON.stringify(g.s));F.migrate(rt);a.deepEqual(rt.d2.floors,g.s.d2.floors);
 g.s.d2.floors[0].roof.evil=1;F.migrate(g.s);a.equal(g.s.d2.floors[0].roof.evil,undefined);
 // podlaha zmizí (trám pryč) i se střechou: vrátí se podlaha i střecha jednou
 const h=withFloor({},{klady:4,prkna:15,plachty:1});F.apply(h.s,{op:'roof'});const i1={...h.s.inv};h.s.d2.beams=[];F.migrate(h.s);a.equal(h.s.d2.floors.length,0);a.deepEqual([h.s.inv.klady-i1.klady,h.s.inv.plachty-i1.plachty],[2,1]);
});
test('Stavba trámu/lávky nikdy neublíží střeše: sloupky stojí uvnitř podlahy a hlídá je pravidlo posts vs. stávající lávky (spans)',()=>{
 const {s}=withFloor({},{klady:4,prkna:15,plachty:1});const sp=require('./spans.js');const origView=sp.view;
 sp.view=()=>[{id:'sx',from:[F.active(s).a[0]+F.active(s).e[0]*1.1,F.active(s).y,F.active(s).a[1]+F.active(s).e[1]*1.1+.6],to:[0,6,0],sag:0}];
 try{const r=F.check(s,{op:'roof'});a.equal(r.ok,false);a.match(r.reason,/lávk/i);}finally{sp.view=origView;}
});
