'use strict';
// Přestavba plošin, etapa 4: hra (campaign.js) v novém světě – pevné vybavení jako nábytek, designér, objednávky u Marty, střechy.
const {test}=require('node:test'),a=require('node:assert/strict'),C=require('./campaign.js'),P=require('./platforms.js'),W=require('./world-game.js');
function mk(o={}){const s={day:4,stage2:'d4day',zdravi:100,sytost:80,inv:{klady:4,prkna:30,konzervy:0,brambory:0,hrebiky:10,plachty:1},world:P.fresh(),
 d2:{...C.fresh(),clock:1,deck2:true,beds:true,martaStool:true,martaChest:true,stock:0,planks:0,sawing:0,marta:{here:true,level:1},...o}};C.syncFixtures(s);return s;}
const home=s=>P.all(s)[0].id;
function spot(s,type,pl,op='order'){for(let rot=0;rot<4;rot++)for(let c=0;c<12;c++)for(let r=0;r<12;r++)if(C.checkFurniture(s,{op,type,deck:pl,col:c,row:r,rot}).ok)return {col:c,row:r,rot};return null;}
function marta(s,steps,stop){for(let i=0;i<steps;i++){if(!s.d2.job){const k=C.martaProject(s);if(k)C.beginMarta(s,k);}C.tick(s,.5,true);C.syncFixtures(s);if(stop&&stop(s))return i;}return -1;}
// Lesní plošina připojená lávkou k dílně (3,5 × 3,5 m na stromě mid).
function forest(s){const r=P.found(s,{name:'Lesní',tree:'mid:1',y:3.2,mode:'center',w:3.5,d:3.5,link:{from:home(s),kind:'bridge'},built:true,free:true});a.ok(r.ok,r.reason);return r.id;}

test('Ohniště, kozlík a regály vzniknou na dílně jako obyčejný nábytek, až je příběh postaví; místa práce je následují',()=>{
 const s=mk();a.equal(W.items(s).length,0,'nic nestojí, dokud to příběh nepostaví');
 s.d2.firePit=true;s.d2.saw=true;s.d2.shelf1=true;C.syncFixtures(s);
 const fix=Object.fromEntries(W.items(s).map(i=>[i.fix,i]));a.deepEqual(Object.keys(fix).sort(),['fire','saw','shelf1']);
 a.equal(fix.fire.type,'fire');a.equal(fix.saw.type,'saw');a.equal(fix.shelf1.type,'shelf');a.ok(W.items(s).every(i=>i.pl===home(s)));
 C.syncFixtures(s);a.equal(W.items(s).length,3,'jen jednou');
 const [x,z]=C.fixturePos(s,'saw');a.ok(Math.hypot(x-W.centre(P.get(s,home(s)),fix.saw)[0],z-W.centre(P.get(s,home(s)),fix.saw)[1])<1e-9);
 const v=P.get(s,home(s)),work=C.fixturePos(s,'sawWork');a.ok(work[0]>=v.rect[0]&&work[0]<=v.rect[2]&&work[1]>=v.rect[1]&&work[1]<=v.rect[3],'pracoviště u kozlíku leží na dílně');
});
test('Pevné vybavení jde v designéru přesunout i na jinou plošinu, ale ne uklidit do skladu',()=>{
 const s=mk({firePit:true,saw:true});const pl=forest(s),saw=W.fixture(s,'saw');
 a.match(C.checkFurniture(s,{op:'remove',id:saw.id}).reason,/jen přesunout/);
 const p=spot(s,'saw',pl,'place')||(()=>{for(let rot=0;rot<4;rot++)for(let c=0;c<8;c++)for(let r=0;r<8;r++)if(C.checkFurniture(s,{op:'move',id:saw.id,deck:pl,col:c,row:r,rot}).ok)return {col:c,row:r,rot};})();
 const r=C.applyFurniture(s,{op:'move',id:saw.id,deck:pl,...p});a.ok(r.ok,r.reason);
 a.equal(W.fixture(s,'saw').pl,pl);const [x,z]=C.fixturePos(s,'saw'),v=P.get(s,pl);a.ok(x>v.rect[0]&&x<v.rect[2]&&z>v.rect[1]&&z<v.rect[3]);
});
test('Objednávka na kteroukoli plošinu: Marta kus vyrobí a nainstaluje, suroviny jednou, objednávka zmizí',()=>{
 const s=mk({saw:true});const pl=forest(s),p=spot(s,'chair',pl);a.ok(p);
 const r=C.applyFurniture(s,{op:'order',type:'chair',deck:pl,...p});a.ok(r.ok,r.reason);a.equal(s.world.orders.length,1);
 a.deepEqual(s.d2.queue,['make:chair','install']);const p0=s.inv.prkna;
 const n=marta(s,4000,x=>W.items(x).some(i=>i.type==='chair'));a.ok(n>=0,'židle stojí');
 const it=W.items(s).find(i=>i.type==='chair');a.deepEqual([it.pl,it.col,it.row,it.rot],[pl,p.col,p.row,p.rot]);
 a.equal(s.world.orders.length,0);a.equal(s.inv.prkna,p0-2);a.equal(s.world.stock.chair|0,0);
 a.match(C.orderStatus(s,{type:'torch',pl,col:0,row:0,rot:0}),/./);
});
test('Naplánovaný kus jde zrušit před výrobou, během ní i po ní; ostatní objednávky a záhonek zůstanou v pořádku',()=>{
 const s=mk({saw:true,soil:true});const pl=forest(s),put=type=>{const r=C.applyFurniture(s,{op:'order',type,deck:pl,...spot(s,type,pl)});a.ok(r.ok,r.reason);return r.id||W.orders(s).find(o=>o.garden).id;};
 const drop=id=>{const r=C.applyFurniture(s,{op:'cancelOrder',id});a.ok(r.ok,r.reason);a.ok(!W.orders(s).some(o=>o.id===id));},p0=s.inv.prkna;
 drop(put('chair'));a.deepEqual(s.d2.queue,[],'nic se nevyrábí');a.match(C.applyFurniture(s,{op:'cancelOrder',id:'o1'}).reason,/neexistuje/);
 const c1=put('chair'),c2=put('chair');drop(c1);a.deepEqual(s.d2.queue,['make:chair','install'],'druhá židle se vyrobí dál');
 a.ok(marta(s,4000,x=>x.d2.job?.key==='make:chair')>=0);drop(c2);a.equal(s.d2.job,null);a.deepEqual(s.d2.queue,[]);a.equal(s.inv.prkna,p0,'suroviny zůstaly');
 const c3=put('chair');a.ok(marta(s,4000,x=>x.d2.job?.key==='install')>=0);drop(c3);a.equal(s.d2.job,null);a.equal(s.world.stock.chair,1,'hotový kus zůstal ve skladu');
 const g=put('planter');a.ok(s.d2.queue.includes('garden'));drop(g);a.ok(!s.d2.queue.includes('garden'));a.equal(s.d2.gardenSpot,null);
});
test('Zrušení objednávky u Jirky zastaví i jeho výrobu',()=>{
 const s=mk({saw:true});const pl=forest(s);require('./community.js').ensure(s).members.push({id:'jirka',level:1,x:0,y:0,z:0});
 const r=C.applyFurniture(s,{op:'order',type:'chair',maker:'jirka',deck:pl,...spot(s,'chair',pl)});a.ok(r.ok,r.reason);a.equal(C.crewHolder(s,'make:chair'),'jirka');
 a.ok(C.applyFurniture(s,{op:'cancelOrder',id:r.id}).ok);a.equal(C.crewHolder(s,'make:chair'),null);a.deepEqual(s.d2.queue,[]);
});
test('Zablokované místo objednávky: Marta kus postaví na nejbližší volné místo téže plošiny',()=>{
 const s=mk({saw:true});const pl=forest(s),p=spot(s,'chair',pl);a.ok(C.applyFurniture(s,{op:'order',type:'chair',deck:pl,...p}).ok);
 const o=s.world.orders[0];s.world.stock.torch=1;s.world.orders=[];s.world.rev++; // kus položený přes rezervaci (simulace starého stavu)
 a.ok(P.applyItem(s,{op:'place',type:'torch',pl,col:o.col,row:o.row,rot:0}).ok);s.world.orders=[o];s.world.rev++;
 a.equal(W.spaceOk(s,o),false);const n=marta(s,4000,x=>W.items(x).some(i=>i.type==='chair'));a.ok(n>=0,'židle stojí jinde');
 const it=W.items(s).find(i=>i.type==='chair');a.equal(it.pl,pl);a.notDeepEqual([it.col,it.row],[p.col,p.row]);a.equal(W.items(s).filter(i=>i.type==='torch').length,1,'louč zůstala');
});
test('Objednávky: bez Marty ne, nedosažitelná plošina ne, lampa až po vodním kole',()=>{
 const s=mk({saw:true});const pl=forest(s);s.d2.marta.here=false;a.match(C.checkFurniture(s,{op:'order',type:'chair',deck:pl,col:0,row:0,rot:0}).reason,/Marta/);
 const t=mk({saw:true});const q=forest(t);a.match(C.checkFurniture(t,{op:'order',type:'lamp',deck:q,...spot(t,'chair',q)}).reason,/vodního kola/);
 const u=mk({saw:true});const pu=P.found(u,{name:'Daleká',tree:'mid:1',y:5,mode:'center',w:3,d:3,link:{from:'ground',kind:'ladder'}});
 if(pu.ok)a.match(C.checkFurniture(u,{op:'order',type:'chair',deck:pu.id,col:0,row:0,rot:0}).reason,/nedostane|nestojí/);
});
test('Střecha: dílna se staví z plachty z kraje lesa (2 klády), ostatní plošiny za 2 klády + 2 prkna + plachtu; zastřešení Martou se promítne do světa',()=>{
 const s=mk();const h=home(s);a.match(C.roofStatus(s,h).reason,/plachta/);s.d2.tarp=true;
 a.deepEqual(C.roofStatus(s,h).cost,{klady:2});const k0=s.inv.klady;a.ok(C.applyFurniture(s,{op:'roof',deck:h}).ok);
 a.equal(s.inv.klady,k0-2);a.equal(s.d2.cover,true);a.equal(P.get(s,h).roof,true);a.match(C.roofStatus(s,h).reason,/už stojí/);
 const pl=forest(s);a.deepEqual(C.roofStatus(s,pl).cost,{klady:2,prkna:2,plachty:1});a.ok(C.applyFurniture(s,{op:'roof',deck:pl}).ok);
 a.equal(P.get(s,pl).roof,true);a.equal(s.inv.plachty,0);
 const t=mk();const q=forest(t);t.d2.roofs={[q]:true};C.syncFixtures(t);a.equal(P.get(t,q).roof,true,'Martina střecha (d.roofs) je i ve světě');
});
test('Kotlík po zapálení ohniště přibude do skladu nového světa; vyrobený kus jde do skladu světa',()=>{
 const s=mk({stones:true});a.ok(C.use(s,'fire'));a.equal(s.d2.firePit,true);a.equal(s.world.stock.cauldron,1);C.syncFixtures(s);a.equal(W.fixture(s,'fire').type,'fire');a.equal(s.d2.furnishing.items.length,0);
});
test('Lávka založená až po ohništi a kozlíku: nástup na dílně neleží pod nábytkem a Marta po ní dojde (oba konce spojení jsou uložené)',()=>{
 const s=mk({stones:true,firePit:true,saw:true});C.syncFixtures(s);const pl=forest(s),v=P.get(s,home(s)),g=P.grid(v);
 for(const ac of v.access)a.ok(!W.items(s).some(i=>P.cellsOf(i).some(c=>c[0]===ac.cell[0]&&c[1]===ac.cell[1])),"nástup "+ac.cell+" je volný");
 a.ok(require('./world-walk.js').plan(s,{level:1,x:W.fixturePos(s,'sawWork')[0],z:W.fixturePos(s,'sawWork')[1]},{level:P.get(s,pl).n,x:P.get(s,pl).rect[0]+.25,z:P.get(s,pl).rect[1]+.25}),'cesta z dílny na lesní plošinu');
});
test('Navrženou plošinu postaví Marta zakázkou: materiál se odečte až po dokončení a jen jednou; bez materiálu čeká',()=>{
 const s=mk({saw:true});const r=P.found(s,{name:'Lesní',tree:'mid:1',y:3.2,mode:'center',w:3.5,d:3.5,link:{from:home(s),kind:'bridge'}});a.ok(r.ok,r.reason);
 a.equal(P.get(s,r.id).state,'planned');s.inv.klady=10;s.inv.hrebiky=12;const inv0={...s.inv},cost=s.world.platforms.find(p=>p.id===r.id).cost;
 a.ok(C.assign(s,'wbuild:'+r.id),'zakázka přijata');a.deepEqual(s.inv,inv0,'nic se neodečetlo předem');
 const R=Math.random;Math.random=()=>.3;let n;try{n=marta(s,4000,x=>P.get(x,r.id).state==='built');}finally{Math.random=R;}a.ok(n>=0,'plošina stojí');
 for(const [k,v] of Object.entries(cost))a.equal(s.inv[k],(inv0[k]||0)-v+(k==='klady'?1:0),k+' (kláda z uřezaných větví navíc)');a.equal(s.d2.branchLog,'wbuild:'+r.id,'Marta řekne, že z větví je kláda');a.ok(!s.d2.queue.includes('wbuild:'+r.id));
 const t=mk({saw:true});t.inv.prkna=0;const q=P.found(t,{name:'Lesní',tree:'mid:1',y:3.2,mode:'center',w:3.5,d:3.5,link:{from:home(t),kind:'bridge'}});
 a.ok(C.assign(t,'wbuild:'+q.id));marta(t,300);a.equal(P.get(t,q.id).state,'planned','bez prken čeká');
});
test('Postele: Martina přibude do skladu s jejím příchodem, hráčova s postelemi; Martin domov je tam, kde její postel stojí (střecha v plánu)',()=>{
 const s=mk({beds:false,marta:{here:false,level:1}});C.syncFixtures(s);a.equal(s.world.stock.martaCot|0,0);
 s.d2.marta.here=true;C.syncFixtures(s);C.syncFixtures(s);a.equal(s.world.stock.martaCot,1,'jednou');a.equal(W.bedOf(s,'martaBed'),null,'dokud nestojí, Marta spí na dílně');
 s.d2.beds=true;C.syncFixtures(s);a.equal(s.world.stock.playerCot,1);
 const pl=forest(s);let p=null;for(let rot=0;rot<4&&!p;rot++)for(let c=0;c<7&&!p;c++)for(let r=0;r<7&&!p;r++)if(C.applyFurniture(s,{op:'place',type:'martaCot',deck:pl,col:c,row:r,rot}).ok)p=[c,r];
 a.ok(p,'Martinu postel jde postavit na lesní plošinu');const b=W.bedOf(s,'martaBed');a.equal(b.pl,pl);a.equal(b.level,P.get(s,pl).n);
 a.deepEqual(C.roofPlan(s).map(x=>[x.deck,x.people]),[[pl,1]],'Marta bydlí na lesní plošině → její střecha je v plánu');
});
test('Palandy pro osadníky: lůžka jsou z nábytku nového světa',()=>{
 const s=mk();const pl=forest(s);s.world.stock.bed=1;let ok=false;
 for(let rot=0;rot<4&&!ok;rot++)for(let c=0;c<7&&!ok;c++)for(let r=0;r<7&&!ok;r++)ok=C.applyFurniture(s,{op:'place',type:'bed',deck:pl,col:c,row:r,rot}).ok;a.ok(ok);
 const Com=require('./community.js'),slots=Com.bedSlots(s);a.equal(slots.length,2);a.ok(slots.every(x=>x.deck===pl));
});
test('Záhonek: místo vybrané v designéru na lesní plošině, Marta ho tam postaví; pak je to kus nábytku (jde přesunout i s úrodou)',()=>{
 const s=mk({saw:true,soil:true});const pl=forest(s);let p=null;
 for(let rot=0;rot<2&&!p;rot++)for(let c=0;c<7&&!p;c++)for(let r=0;r<7&&!p;r++)if(C.checkFurniture(s,{op:'order',type:'planter',deck:pl,col:c,row:r,rot}).ok)p={col:c,row:r,rot};
 a.ok(p);const r=C.applyFurniture(s,{op:'order',type:'planter',deck:pl,...p});a.ok(r.ok,r.reason);a.ok(s.d2.queue.includes('garden'));
 a.equal(C.gardenPlace(s).deck,pl,'místo záhonu je na lesní plošině');
 const n=marta(s,4000,x=>!!x.d2.garden);a.ok(n>=0,'Marta záhonek postavila');C.syncFixtures(s);
 const g=W.fixture(s,'garden');a.ok(g);a.deepEqual([g.pl,g.col,g.row],[pl,p.col,p.row]);a.equal(W.orders(s).filter(o=>o.garden).length,0);
 a.match(C.checkFurniture(s,{op:'order',type:'planter',deck:pl,col:0,row:0,rot:0}).reason,/přesuneš/);
});
test('Uložený svět projde kontrolou savu; poškozený ne',()=>{
 const s=mk({saw:true,firePit:true,stones:true});const pl=forest(s);C.syncFixtures(s);const w=JSON.parse(JSON.stringify(s.world));a.ok(P.valid(w));
 a.equal(P.valid({...w,v:2}),false);a.equal(P.valid({...w,items:[{id:'x',type:'neznamy',pl,col:0,row:0,rot:0}]}),false);
 a.equal(P.valid({...w,items:[{id:'x',type:'chair',pl:'pl99',col:0,row:0,rot:0}]}),false);a.equal(P.valid({...w,platforms:w.platforms.concat([{...w.platforms[1]}])}),false,'dvojí id');
});
test('Sud na dešťovou vodu je vybavení nového světa: stojí na volném místě dílny, místa práce (sud, čerpání) ho následují',()=>{
 const s=mk({collector:true});C.syncFixtures(s);const it=W.fixture(s,'collector');a.ok(it&&it.type==='barrel'&&it.pl===home(s));
 const c=W.fixturePos(s,'collector');a.deepEqual([C.sites.collector[0],C.sites.collector[2]],c);a.equal(C.sites.collector[1],P.get(s,it.pl).y);a.deepEqual(C.sites.drawTank,C.sites.collector);
});
test('Nový svět bez Martiny staré plošiny (deck2 se nikdy nenastaví): od 4. dne přijde Jirka a s palandou zůstane',()=>{
 const K=require('./community.js'),s=mk({saw:true,deck2:false,clock:20});const pl=forest(s);
 s.day=3;s.stage2='d3day';a.equal(K.arrivalDue(s),false,'3. den ještě nikdo');a.ok(K.settled(s),'zakázky u Marty už jdou');a.equal(C.assignable(s,'shelf2'),false,'regál na staré plošině se nenabízí');
 s.day=4;s.stage2='d4day';a.equal(K.arrivalDue(s),true);a.equal(K.pickNext(s),'jirka');a.ok(K.spawnVisitor(s,'jirka').ok);
 a.match(K.admit(s,'jirka').reason,/lůžko/);
 s.world.stock.bed=1;s.d2.community.visitor=null;a.match(K.growth(s,20).text,/hotová/,'hotová palanda ve skladu světa');s.d2.community.visitor={id:'jirka',stage:'waiting',x:0,y:0,z:0};
 const p=spot(s,'bed',pl,'place');a.ok(p);a.ok(C.applyFurniture(s,{op:'place',type:'bed',deck:pl,...p}).ok);
 a.ok(K.admit(s,'jirka').ok);a.ok(s.d2.community.members.some(m=>m.id==='jirka'));
 const old={day:4,stage2:'d4day',d2:{...C.fresh(),beds:true,clock:20}};a.equal(K.arrivalDue(old),false,'starý svět dál čeká na Martinu plošinu');
});
