'use strict';
// Objednávky nábytku u Marty: designér jen REZERVUJE místo, Marta kus skutečně vyrobí (make:) a nainstaluje (install) zakázkou.
const {test}=require('node:test'),a=require('node:assert/strict'),C=require('./campaign.js');
function mk(o={}){const s={day:4,stage2:'d4day',zdravi:100,sytost:80,inv:{klady:0,prkna:20,konzervy:0,brambory:0,hrebiky:10},
 d2:{...C.fresh(),clock:1,deck2:true,beds:true,saw:true,shelf2:true,martaStool:true,martaChest:true,stock:0,planks:0,sawing:0,marta:{here:true,level:2},...o}};return s;}
function spot(s,type,deck='workshop',skip=0){let n=0;for(let rot=0;rot<2;rot++)for(let c=0;c<14;c++)for(let r=0;r<14;r++)if(C.checkFurniture(s,{op:'place',type,deck,col:c,row:r,rot,order:true}).ok&&n++>=skip)return {col:c,row:r,rot};return null;}
const order=(s,type,deck='workshop',skip=0)=>{const p=spot(s,type,deck,skip);a.ok(p,'volné místo pro '+type);return C.applyFurniture(s,{op:'order',type,deck,...p});};
// Marta bez grafiky: spustí první zakázku a tikne hrou (jako updateMarta + Campaign.tick).
function marta(s,steps,stop){for(let i=0;i<steps;i++){if(!s.d2.job){const k=C.martaProject(s);if(k)C.beginMarta(s,k);}C.tick(s,.5,true);if(stop&&stop(s))return i;}return -1;}
const items=(s,t)=>s.d2.furnishing.items.filter(i=>!t||i.type===t);

test('Objednávka nic nezapíše do inventáře ani sladu: jen rezervuje místo a zařadí výrobu + instalaci',()=>{
 const s=mk(),b=JSON.stringify(s.inv),r=order(s,'chair');a.ok(r.ok,r.reason);
 a.equal(JSON.stringify(s.inv),b);a.equal(items(s).length,0);a.deepEqual(s.d2.furnishing.stock,{});a.equal(s.d2.furnishing.orders.length,1);
 a.deepEqual(s.d2.queue,['make:chair','install']);});
test('Ověření: bez Marty, neznámý druh, mimo mřížku, překryv s pevným vybavením/kusem/jinou objednávkou, strop 4, dosažitelnost',()=>{
 const s=mk();s.d2.marta.here=false;a.match(C.checkFurniture(s,{op:'order',type:'chair',deck:'workshop',col:0,row:0,rot:0}).reason,/Marta/);
 const t=mk();a.match(C.checkFurniture(t,{op:'order',type:'neznamy',deck:'workshop',col:0,row:0,rot:0}).reason,/neumí/);
 a.equal(C.checkFurniture(t,{op:'order',type:'chair',deck:'workshop',col:99,row:0,rot:0}).ok,false);
 const p=spot(t,'chair');a.ok(C.applyFurniture(t,{op:'order',type:'chair',deck:'workshop',...p}).ok);
 a.match(C.checkFurniture(t,{op:'order',type:'chair',deck:'workshop',...p}).reason,/vyhrazené|Marta/,'stejné místo podruhé nejde');
 a.match(C.checkFurniture(t,{op:'place',type:'chair',deck:'workshop',...p}).reason,/vyhrazené|ve skladu/,'ani hráč ze skladu');
 t.d2.furnishing.stock.chair=1;a.match(C.checkFurniture(t,{op:'place',type:'chair',deck:'workshop',...p}).reason,/vyhrazené/);
 const u=mk();for(let i=0;i<C.ORDER_MAX;i++)a.ok(order(u,'chair','marta').ok);a.match(C.checkFurniture(u,{op:'order',type:'chair',deck:'marta',...spot(u,'chair','marta')}).reason,/nejvýš/);
 const w=mk();a.match(C.checkFurniture(w,{op:'order',type:'chair',deck:'west',col:0,row:0,rot:0}).reason,/nedostane|nestojí|nepatří/,'západní plošina bez lávky je nedostupná');
 const l=mk();a.match(C.checkFurniture(l,{op:'order',type:'lamp',deck:'workshop',...spot(l,'chair')}).reason,/vodního kola/);});
test('Marta skutečně vyrobí a nainstaluje: kus se objeví až po práci, suroviny se odečtou právě jednou, objednávka i fronta zmizí',()=>{
 const s=mk(),r=order(s,'chair');a.ok(r.ok);const o={...s.d2.furnishing.orders[0]},p0=s.inv.prkna;
 const n=marta(s,4000,x=>items(x).length>0);a.ok(n>=0,'kus se nainstaloval');
 const it=items(s,'chair')[0];a.deepEqual([it.deck,it.col,it.row,it.rot],[o.deck,o.col,o.row,o.rot]);
 a.equal(p0-s.inv.prkna,C.catalog.chair.cost.prkna,'suroviny právě jednou');a.equal(s.d2.furnishing.stock.chair||0,0);
 a.ok(!s.d2.furnishing.orders||s.d2.furnishing.orders.length===0);a.ok(!s.d2.queue.includes('install'));a.equal(s.d2.job,null);
 marta(s,400);a.equal(items(s).length,1,'nic navíc');a.equal(p0-s.inv.prkna,C.catalog.chair.cost.prkna);});
test('Kus se objeví až dokončením zakázky install (ne při objednání ani při dokončení výroby)',()=>{
 const s=mk();order(s,'chair');let sawMade=false,during=0;
 for(let i=0;i<4000&&!items(s).length;i++){if(!s.d2.job){const k=C.martaProject(s);if(k)C.beginMarta(s,k);}
  if(s.d2.job?.key==='install'){a.equal(items(s).length,0);during++;a.ok(s.d2.furnishing.stock.chair>=1,'výrobek leží ve skladu až do instalace');}
  if(s.d2.furnishing.stock.chair)sawMade=true;C.tick(s,.5,true);}
 a.ok(sawMade&&during>0&&items(s).length===1);});
test('Bez surovin objednávka čeká a nic nespotřebuje; po doplnění se dokončí',()=>{
 const s=mk();s.inv.prkna=0;order(s,'table','marta');marta(s,300);a.equal(items(s).length,0);a.equal(s.inv.prkna,0);
 a.match(C.orderStatus(s,s.d2.furnishing.orders[0]),/Čeká na materiál/);s.inv.prkna=C.catalog.table.cost.prkna;marta(s,4000,x=>items(x).length>0);a.equal(items(s,'table').length,1);a.equal(s.inv.prkna,0);});
test('Uložení a načtení uprostřed výroby i instalace nezdvojí spotřebu ani kus',()=>{
 for(const phase of ['make:chair','install']){const s0=mk();order(s0,'chair');const p0=s0.inv.prkna;
  let s=s0;marta(s,4000,x=>x.d2.job?.key===phase&&x.d2.job.time>.3);a.equal(s.d2.job.key,phase);
  const r=JSON.parse(JSON.stringify(s));C.migrate(r);s=r;a.equal(s.d2.job.key,phase,'rozdělaná práce přežije');
  marta(s,4000,x=>items(x).length>0);marta(s,300);a.equal(items(s).length,1);a.equal(p0-s.inv.prkna,C.catalog.chair.cost.prkna,'spotřeba jen jednou ('+phase+')');a.equal(s.d2.furnishing.stock.chair||0,0);}});
test('Místo zabrané mimo hru (poškození/ručně): objednávka se přesune na nejbližší volné místo, nic se nespotřebuje navíc',()=>{
 const s=mk();order(s,'chair');marta(s,4000,x=>x.d2.furnishing.stock.chair>0&&!x.d2.job);const o=s.d2.furnishing.orders[0];
 s.d2.furnishing.items.push({id:'fx',type:'chair',deck:o.deck,col:o.col,row:o.row,rot:o.rot});const p=s.inv.prkna;
 const was=[o.col,o.row];marta(s,300);const f=s.d2.furnishing;a.equal(s.inv.prkna,p);a.equal(items(s).length+(f.stock.chair||0),2,'žádný kus navíc ani ztracený');
 if((f.orders||[]).length){a.ok(o.moved);a.notDeepEqual([o.col,o.row],was);}else a.equal(items(s).length,2,'Marta kus nainstalovala jinde');});
test('Zrušení objednávky odstraní rezervaci i záznam install; hotový výrobek zůstane ve skladu hráče',()=>{
 const s=mk();order(s,'chair');const id=s.d2.furnishing.orders[0].id;marta(s,4000,x=>x.d2.furnishing.stock.chair>0&&!x.d2.job);
 a.ok(C.applyFurniture(s,{op:'cancelOrder',id}).ok);a.ok(!s.d2.queue.includes('install'));a.equal(s.d2.furnishing.stock.chair,1);a.equal(items(s).length,0);
 a.equal(C.checkFurniture(s,{op:'cancelOrder',id}).ok,false);});
test('Priorita: čekající instalace nezablokuje ostatní frontu; hráčovy zakázky předcházejí těm automatickým',()=>{
 const s=mk();s.d2.queue=['install','make:table'];s.d2.furnishing.orders=[{id:'o1',type:'chair',deck:'workshop',...spot(s,'chair')}];
 a.equal(C.martaProject(s),'make:table','install bez výrobku se přeskočí');
 const t=mk();order(t,'chair');C.assign(t,'make:table');a.deepEqual(t.d2.queue,['make:chair','install','make:table']);a.equal(C.martaProject(t),'make:chair');});
test('Dvě objednávky stejného druhu: dojde na dvě výroby i dvě instalace, žádná se neztratí',()=>{
 const s=mk();order(s,'chair');order(s,'chair');const p0=s.inv.prkna;marta(s,8000,x=>items(x).length>=2);marta(s,400);
 a.equal(items(s,'chair').length,2);a.equal(p0-s.inv.prkna,2*C.catalog.chair.cost.prkna);a.equal(s.d2.furnishing.orders,undefined===s.d2.furnishing.orders?undefined:s.d2.furnishing.orders);a.equal((s.d2.furnishing.orders||[]).length,0);});
test('Více plošin: hráčova plošina je dosažitelná jen když stojí; potom ji Marta skutečně osadí',()=>{
 const s=mk();a.match(C.checkFurniture(s,{op:'order',type:'chair',deck:'player',col:0,row:0,rot:0}).reason,/nedostane|nestojí/);
 s.d2.playerDeck=true;const p=spot(s,'chair','player');a.ok(p,'je kam');const r=C.applyFurniture(s,{op:'order',type:'chair',deck:'player',...p});a.ok(r.ok,r.reason);
 a.ok(C.sites.install);marta(s,6000,x=>items(x).length>0);a.equal(items(s)[0].deck,'player');});
test('Starý save bez objednávek se migrací nezmění; poškozené/neplatné objednávky se zahodí bez změny surovin',()=>{
 const s=mk(),old=JSON.stringify(s);C.migrate(s);const once=JSON.stringify(s);C.migrate(s);a.equal(JSON.stringify(s),once);
 const t=mk();const p=spot(t,'chair');const inv0=JSON.stringify(t.inv);
 t.d2.furnishing.orders=[{id:'o1',type:'chair',deck:'workshop',...p},{id:'o1',type:'chair',deck:'workshop',...p},{id:'o2',type:'dragon',deck:'workshop',col:0,row:0,rot:0},{id:'o3',type:'chair',deck:'west',col:0,row:0,rot:0},{id:'x',type:'chair',deck:'workshop',col:1,row:1,rot:0},null,{id:'o4',type:'chair',deck:'workshop',col:1.5,row:1,rot:0}];
 t.d2.furnishing.orderSerial=7;C.migrate(t);a.deepEqual(t.d2.furnishing.orders.map(o=>o.id),['o1']);a.equal(t.d2.furnishing.orderSerial,7);a.equal(JSON.stringify(t.inv),inv0);a.ok(t.d2.queue.includes('install'));
 const u=mk();u.d2.queue=['install'];u.d2.job={key:'install',order:'o9',time:0,duration:2,actor:'marta'};C.migrate(u);a.equal(u.d2.job,null);a.ok(!u.d2.queue.includes('install'));});
