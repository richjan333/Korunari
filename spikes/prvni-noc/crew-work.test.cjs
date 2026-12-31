'use strict';
// Zakázky pro Jirku v novém světě: vlastní fronta souběžně s Martou – stavba plošiny a výroba nábytku; materiál až po dokončení; zakázka je u jednoho pracovníka.
const {test}=require('node:test'),a=require('node:assert/strict'),C=require('./campaign.js'),P=require('./platforms.js'),W=require('./world-game.js'),K=require('./community.js');
function mk(o={}){const s={day:4,stage2:'d4day',zdravi:100,sytost:80,inv:{klady:12,prkna:40,konzervy:0,brambory:0,hrebiky:10,plachty:1},world:P.fresh(),
 d2:{...C.fresh(),clock:1,deck2:true,beds:true,martaStool:true,martaChest:true,stock:0,planks:0,sawing:0,saw:true,marta:{here:true,level:1},...o}};C.syncFixtures(s);
 K.ensure(s).members=[{id:'jirka',name:'Jirka'}];return s;}
const home=s=>P.all(s)[0].id;
const plan=s=>{const r=P.found(s,{name:'Lesní',tree:'mid:1',y:3.2,mode:'center',w:3.5,d:3.5,link:{from:home(s),kind:'bridge'}});a.ok(r.ok,r.reason);return r.id;};
const work=(s,id,n=40)=>{for(let i=0;i<n;i++){const k=C.crewProject(s,id);if(!k)return null;C.crewBegin(s,id,k);const r=C.crewWork(s,id,.5);if(r)return r;}return null;};

test('Jirka postaví navrženou plošinu: zakázka jde do jeho fronty (ne k Martě), materiál se odečte až po dokončení',()=>{
 const s=mk(),id=plan(s),k='wbuild:'+id;a.ok(C.assign(s,k),'nejdřív u Marty');a.ok(s.d2.queue.includes(k));
 a.ok(C.crewAssign(s,'jirka',k),'přeřazení Jirkovi');a.ok(!s.d2.queue.includes(k),'z Martiny fronty zmizí');a.equal(C.crewHolder(s,k),'jirka');
 a.notEqual(C.martaProject(s),k,'Marta ji nedělá');const inv0={...s.inv},cost=s.world.platforms.find(p=>p.id===id).cost;
 C.crewBegin(s,'jirka',k);a.deepEqual(s.inv,inv0,'nic předem');const R=Math.random;Math.random=()=>.9;let r;try{r=work(s,'jirka');}finally{Math.random=R;}
 a.ok(r&&r.done,'hotovo');a.equal(P.get(s,id).state,'built');for(const [m,n] of Object.entries(cost))a.equal(s.inv[m],(inv0[m]||0)-n,m);
 a.equal(C.crewList(s,'jirka').length,0);
});
test('Zakázka je jen u jednoho: zadání Martě ji Jirkovi vezme; bez Jirky v osadě ji přidělit nejde',()=>{
 const s=mk(),k='wbuild:'+plan(s);a.ok(C.crewAssign(s,'jirka',k));a.ok(C.assign(s,k));a.equal(C.crewHolder(s,k),null);a.ok(s.d2.queue.includes(k));
 const t=mk();K.ensure(t).members=[];a.equal(C.crewAssign(t,'jirka','wbuild:'+plan(t)),false);
});
test('Bez materiálu Jirka čeká a řekne proč; po doplnění začne',()=>{
 const s=mk(),id=plan(s),k='wbuild:'+id;s.inv.hrebiky=0;a.ok(C.crewAssign(s,'jirka',k));a.equal(C.crewProject(s,'jirka'),null);
 const l=C.crewList(s,'jirka');a.equal(l.length,1);a.match(l[0].why,/hřebík/);s.inv.hrebiky=10;a.equal(C.crewProject(s,'jirka'),k);
});
test('Výroba nábytku: objednávka s výrobcem Jirka jde do jeho fronty, kus přibude do skladu; Marta ho pak může nainstalovat',()=>{
 const s=mk(),pl=home(s);let at=null;for(let c=0;c<8&&!at;c++)for(let r=0;r<8&&!at;r++)if(C.checkFurniture(s,{op:'order',type:'table',deck:pl,col:c,row:r,rot:0}).ok)at={col:c,row:r};a.ok(at);
 const res=C.applyFurniture(s,{op:'order',type:'table',deck:pl,...at,rot:0,maker:'jirka'});a.ok(res.ok,res.reason);
 a.ok(!s.d2.queue.includes('make:table'),'Marta stůl nevyrábí');a.equal(C.crewHolder(s,'make:table'),'jirka');
 const p0=s.inv.prkna,st0=s.world.stock.table|0,r=work(s,'jirka');a.ok(r&&r.done);a.equal(s.world.stock.table|0,st0+1,'kus je ve skladu');a.ok(s.inv.prkna<p0,'prkna odečtená');
 a.ok(!s.d2.queue.includes('make:table'),'Marta ho nevyrábí znovu');a.ok(s.d2.queue.includes('install'),'instalace u Marty');
});
test('Nový svět: Marta i Jirka berou materiál z regálů (nejdřív z nich), z nedosažitelného ne; nic se neodečte dvakrát',()=>{
 const s=mk({shelf1:true});C.syncFixtures(s);s.d2.queue=[];s.d2.job=null;s.inv.prkna=1;s.inv.klady=0;s.inv.hrebiky=0;s.inv.srot=0;s.d2.store={shelf1:{prkna:4,srot:3}};
 a.equal(C.martaStock(s,'prkna').have,5);a.match(C.martaStock(s,'prkna').shelves[0].name,/dílně/);
 const marta=(k,type)=>{const n=s.world.stock[type]|0;a.ok(C.assign(s,k),k);for(let i=0;i<60&&(s.world.stock[type]|0)===n;i++){const x=C.martaProject(s);if(x)C.beginMarta(s,x);C.tick(s,.5,true);}a.equal(s.world.stock[type]|0,n+1,k);};
 marta('make:chair','chair');a.deepEqual([s.inv.prkna,s.d2.store.shelf1.prkna],[1,2]);
 marta('make:fire','fire');a.deepEqual([s.inv.srot,s.d2.store.shelf1.srot],[0,0]);
 marta('make:table','table');a.deepEqual([s.inv.prkna,s.d2.store.shelf1.prkna],[0,0],'zbytek z batohu');
 a.ok(C.assign(s,'make:chair'));a.equal(C.martaProject(s),null,'bez prken čeká');C.cancel(s,'make:chair');
 s.d2.store.shelf1={prkna:40,klady:12,hrebiky:10};const f=P.found(s,{name:'Nová',tree:'mid:1',y:3.2,mode:'center',w:3,d:3,link:{from:P.all(s)[0].id,kind:'bridge'}});a.ok(f.ok,f.reason);
 const k='wbuild:'+f.id,cost={...s.world.platforms.find(p=>p.id===f.id).cost};a.ok(C.crewAssign(s,'jirka',k));a.equal(C.crewWhy(s,'jirka',k),'');a.ok(C.crewBegin(s,'jirka',k));
 let r=null;for(let i=0;i<40&&!r;i++)r=C.crewWork(s,'jirka',.5);a.ok(r?.done);const sh=s.d2.store.shelf1,b=r.bonus?.klady||0;
 a.deepEqual([40-sh.prkna-s.inv.prkna,12-sh.klady-s.inv.klady+b,10-sh.hrebiky-s.inv.hrebiky],[cost.prkna|0,cost.klady|0,cost.hrebiky|0]);
 s.world.items.find(i=>i.fix==='shelf1').pl='pl99';s.world.rev++;a.equal(C.martaStock(s,'prkna').shelf,0,'regál bez cesty se nepočítá');
});
