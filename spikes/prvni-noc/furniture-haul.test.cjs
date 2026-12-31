'use strict';
// Jirka roznáší hotový nábytek: z Martina skladu odnese kus na plošinu a předá ho; Marta pak instaluje. Kus je v každém okamžiku právě na jednom místě.
const {test}=require('node:test'),a=require('node:assert/strict'),C=require('./campaign.js'),MW=require('./member-work.js');
function mk(o={}){const s={day:4,stage2:'d4day',zdravi:100,sytost:80,inv:{klady:0,prkna:20,konzervy:0,brambory:0,hrebiky:10},
 d2:{...C.fresh(),clock:1,deck2:true,beds:true,saw:true,shelf2:true,martaStool:true,martaChest:true,stock:0,planks:0,sawing:0,marta:{here:true,level:2},...o}};
 s.d2.community={members:[{id:'jirka',bed:null,joined:1,x:0,y:0,z:0,level:1,heading:0,moving:false,pose:'idle',link:null}],visitor:null,declined:{},nextArrival:99,arrivals:1,morningMsg:[]};return s;}
const jirka=s=>s.d2.community.members[0];
function spot(s,type,deck='workshop'){for(let rot=0;rot<2;rot++)for(let c=0;c<14;c++)for(let r=0;r<14;r++)if(C.checkFurniture(s,{op:'place',type,deck,col:c,row:r,rot,order:true}).ok)return {col:c,row:r,rot};return null;}
const order=(s,type,deck='workshop')=>{const p=spot(s,type,deck);a.ok(p);const r=C.applyFurniture(s,{op:'order',type,deck,...p});a.ok(r.ok,r.reason);return r;};
const items=(s,t)=>s.d2.furnishing.items.filter(i=>!t||i.type===t);
const units=(s,t)=>items(s,t).length+(s.d2.furnishing.stock[t]||0)+(s.d2.furnishing.orders||[]).filter(o=>o.type===t&&o.haul>0).length;
function mkctx(o={}){return {logs:[],foot:[0,0,0],deckLevel:1,fast:true,night:false,dead:false,blocked:false,dayFrac:.2,ratNear:()=>false,approach:()=>null,dropSite:()=>[1,3,1],collaborate(){},haul:C.haul,
 move(m,t,level){m._n=(m._n||0)+1;if(m._n<4)return 'moving';m._n=0;m.level=level;m.x=t[0];m.y=t[1];m.z=t[2];return 'arrived';},...o};}
// jeden tick světa: Jirka (member-work.js) + Marta (jako updateMarta) + Campaign.tick; vrací log stavů pro kontrolu pořadí
function sim(s,ctxf,steps,stop,log){for(let i=0;i<steps;i++){const m=jirka(s),ctx=typeof ctxf==='function'?ctxf(s,m):ctxf;
  C.setHauler(MW.available(s,m,ctx));MW.step(s,m,ctx,.5);
  if(!s.d2.job){const k=C.martaProject(s);if(k)C.beginMarta(s,k);}
  C.tick(s,.5,true);
  if(log)log.push({ph:m.work?.ph,haul:m.haul?.id||null,job:s.d2.job?.key||null,oh:(s.d2.furnishing.orders||[]).map(o=>o.haul|0).join(),items:items(s).length,units:units(s,'chair')});
  if(stop&&stop(s))return i;}return -1;}
const made=s=>(s.d2.furnishing.stock.chair||0)>0||(s.d2.furnishing.orders||[]).some(o=>o.haul>0)||items(s,'chair').length>0;
const reload=s=>{const r=JSON.parse(JSON.stringify(s));C.migrate(r);MW.migrate(r,C);return r;};

test('Jirka odnese hotový kus ze skladu na plošinu, předá ho a až pak ho Marta nainstaluje; kus je pořád právě na jednom místě',()=>{
 const s=mk(),log=[];order(s,'chair');const p0=s.inv.prkna;
 const n=sim(s,mkctx(),6000,x=>items(x).length>0,log);a.ok(n>=0,'kus se nainstaloval');
 const i1=log.findIndex(l=>l.oh==='1'),i2=log.findIndex(l=>l.oh==='2'),ij=log.findIndex(l=>l.job==='install');
 a.ok(i1>=0&&i2>i1,'nejdřív nese (haul 1), pak je na místě (haul 2)');a.ok(ij>=i2,'Marta začne instalovat až po předání');
 for(const l of log.slice(i1,ij))a.equal(l.items,0,'kus se neobjeví dřív než po instalaci');
 for(const l of log.filter((_,i)=>i>=i1))a.equal(l.units,1,'kus se neztratí ani nezdvojí');
 a.ok(log.slice(i1,i2).every(l=>l.haul),'v ruce ho nese Jirka');
 a.equal(p0-s.inv.prkna,C.catalog.chair.cost.prkna,'suroviny právě jednou');a.equal(s.d2.furnishing.stock.chair||0,0);a.ok(!jirka(s).haul);
 sim(s,mkctx(),300);a.equal(items(s).length,1);a.equal(s.inv.prkna,p0-C.catalog.chair.cost.prkna);});

test('Zatímco Jirka kus nese, Marta instalaci nezačne (install je ve frontě, ale nelze ho spustit)',()=>{
 const s=mk();order(s,'chair');const ctx=mkctx();let seen=false;
 sim(s,ctx,6000,x=>{const o=(x.d2.furnishing.orders||[])[0];return o&&o.haul===1;});
 const o=s.d2.furnishing.orders[0];a.equal(o.haul,1);a.equal(C.can(s,'install'),false);a.equal(C.readyOrder(s),null);a.match(C.orderStatus(s,o),/Jirka/);
 a.equal(items(s).length,0);a.equal(s.d2.furnishing.stock.chair||0,0,'ze skladu už je pryč');
 a.ok(s.d2.furnishing.orders.length===1);});

test('Bez pomocníka (hauler vypnutý) Marta kus nainstaluje sama jako dřív; haul se nespustí',()=>{
 const s=mk();order(s,'chair');C.setHauler(false);
 for(let i=0;i<6000&&!items(s).length;i++){if(!s.d2.job){const k=C.martaProject(s);if(k)C.beginMarta(s,k);}C.tick(s,.5,true);a.ok(!(s.d2.furnishing.orders||[]).some(o=>o.haul));}
 a.equal(items(s).length,1);});

test('Cesta se nepodaří: kus se vrátí do skladu, objednávka se označí noHaul a Marta ji nainstaluje sama; nic se neztratí',()=>{
 const s=mk(),log=[];order(s,'chair');
 const ctx=(x,m)=>mkctx({move(mm,t,level){if(mm.haul)return 'fail';return mkctx().move(mm,t,level);}});
 const n=sim(s,ctx,6000,x=>items(x).length>0,log);a.ok(n>=0);
 a.ok(log.some(l=>l.oh==='1'),'Jirka kus vzal');{const k=log.findIndex(l=>l.units>0);for(const l of log.slice(k))a.equal(l.units,1);}
 a.equal(items(s).length,1);a.equal(s.d2.furnishing.stock.chair||0,0);a.equal(s.inv.prkna,20-C.catalog.chair.cost.prkna);});

test('Noc uprostřed nošení: Jirka se s kusem vrátí k dílně a vrátí ho do skladu; ráno ho zase odnese; součet kusů se nemění',()=>{
 const s=mk(),log=[];order(s,'chair');let night=false;
 sim(s,()=>mkctx({night}),6000,x=>(x.d2.furnishing.orders||[])[0]?.haul===1);
 a.equal(jirka(s).haul.type,'chair');night=true;
 sim(s,()=>mkctx({night:true}),400,x=>(x.d2.furnishing.orders||[])[0]?.haul===0&&!jirka(s).haul,log);
 a.equal(s.d2.furnishing.orders[0].haul,0);a.equal(s.d2.furnishing.stock.chair,1,'vrátil do skladu');a.equal(units(s,'chair'),1);a.ok(!jirka(s).haul);
 night=false;const n=sim(s,()=>mkctx({night:false}),6000,x=>items(x).length>0,log);a.ok(n>=0);a.equal(items(s).length,1);a.equal(units(s,'chair'),1);});

test('Uložení a načtení v každé fázi nošení: nic se nezdvojí ani neztratí, hra se dokončí',()=>{
 for(const stage of ['fetch','carry','delivered']){
  let s=mk();order(s,'chair');const p0=s.inv.prkna;
  const stop={fetch:x=>jirka(x).work?.ph==='fetch'&&made(x),carry:x=>x.d2.furnishing.orders?.[0]?.haul===1&&jirka(x).work?.ph==='carry',delivered:x=>x.d2.furnishing.orders?.[0]?.haul===2};
  a.ok(sim(s,mkctx(),6000,stop[stage])>=0,stage);const u=units(s,'chair');
  s=reload(s);a.equal(units(s,'chair'),u,'po načtení stejný počet ('+stage+')');
  a.ok(sim(s,mkctx(),6000,x=>items(x).length>0)>=0,'dokončí se po načtení ('+stage+')');
  sim(s,mkctx(),300);a.equal(items(s).length,1);a.equal(units(s,'chair'),1);a.equal(p0-s.inv.prkna,C.catalog.chair.cost.prkna,'spotřeba jednou ('+stage+')');}});

test('Zrušení objednávky během nošení: kus je okamžitě ve skladu, Jirka ruce vyprázdní, nic se nenainstaluje',()=>{
 const s=mk();order(s,'chair');const id=s.d2.furnishing.orders[0].id;
 sim(s,mkctx(),6000,x=>x.d2.furnishing.orders?.[0]?.haul===1);
 a.ok(C.applyFurniture(s,{op:'cancelOrder',id}).ok);a.equal(s.d2.furnishing.stock.chair,1);a.equal(units(s,'chair'),1);
 sim(s,mkctx(),200);a.ok(!jirka(s).haul);a.equal(items(s).length,0);a.equal(s.d2.furnishing.stock.chair,1);a.equal(jirka(s).work.ph==='idle'||jirka(s).work.ph==='home',true);
 // zrušení po předání (kus leží na místě) ho také vrátí do skladu
 const t=mk();order(t,'chair');sim(t,mkctx(),6000,x=>x.d2.furnishing.orders?.[0]?.haul===2);const id2=t.d2.furnishing.orders[0].id;
 C.applyFurniture(t,{op:'cancelOrder',id:id2});a.equal(t.d2.furnishing.stock.chair,1);a.equal(units(t,'chair'),1);});

test('Místo se mezitím obsadí: objednávka se přesune na volné místo, kus se neztratí ani nezdvojí (haul 2)',()=>{
 const s=mk();order(s,'chair');sim(s,mkctx(),6000,x=>x.d2.furnishing.orders?.[0]?.haul===2);const o=s.d2.furnishing.orders[0],p=s.inv.prkna;
 s.d2.furnishing.items.push({id:'fx',type:'chair',deck:o.deck,col:o.col,row:o.row,rot:o.rot});
 const was=[o.col,o.row];sim(s,mkctx(),300);const f=s.d2.furnishing,left=(f.orders||[]).length;a.equal(s.inv.prkna,p);a.equal(f.stock.chair||0,0);
 a.equal(items(s).length+left,2,'jeden kus: buď nainstalovaný, nebo pořád na cestě/na místě');if(left){a.ok(o.moved);a.notDeepEqual([o.col,o.row],was);a.doesNotMatch(C.orderStatus(s,o),/není volné/);}});

test('Migrace: osiřelý nosič, osiřelá objednávka haul 1, duplicitní nosiči, zahozená objednávka – kus se vždy vrátí do skladu právě jednou',()=>{
 let s=mk();order(s,'chair');sim(s,mkctx(),6000,x=>x.d2.furnishing.orders?.[0]?.haul===1);const id=s.d2.furnishing.orders[0].id;
 let r=reload(s);a.deepEqual(jirka(r).haul,{id,type:'chair'},'platný nosič přežije');a.equal(r.d2.furnishing.orders[0].haul,1);
 r=JSON.parse(JSON.stringify(s));delete r.d2.community.members[0].haul;C.migrate(r);MW.migrate(r,C);
 a.equal(r.d2.furnishing.orders[0].haul||0,0,'bez nosiče se kus vrátí');a.equal(r.d2.furnishing.stock.chair,1);a.equal(units(r,'chair'),1);
 r=JSON.parse(JSON.stringify(s));r.d2.community.members[0].haul={id:'o99',type:'chair'};C.migrate(r);MW.migrate(r,C);a.ok(!jirka(r).haul,'nosič neexistující objednávky pryč');
 r=JSON.parse(JSON.stringify(s));const m2={...JSON.parse(JSON.stringify(jirka(r))),id:'vera'};r.d2.community.members.push(m2);C.migrate(r);MW.migrate(r,C);
 a.equal(r.d2.community.members.filter(m=>m.haul).length,1,'jediný nosič');a.equal(units(r,'chair'),1);
 r=JSON.parse(JSON.stringify(s));const o=r.d2.furnishing.orders[0];r.d2.furnishing.items.push({id:'fx',type:'chair',deck:o.deck,col:o.col,row:o.row,rot:o.rot});C.migrate(r);MW.migrate(r,C);
 a.ok(!r.d2.furnishing.orders?.length);a.equal(r.d2.furnishing.stock.chair,1,'objednávka zanikla, kus ve skladu');a.ok(!jirka(r).haul);a.equal(units(r,'chair'),2,'(jeden nainstalovaný z testu, jeden vrácený)');
 r=JSON.parse(JSON.stringify(s));r.d2.community.members[0].carry=1;C.migrate(r);MW.migrate(r,C);a.ok(!jirka(r).haul);a.equal(r.d2.furnishing.stock.chair,1);a.equal(units(r,'chair'),1);});

test('Starý save bez haul polí zůstane migrací beze změny; neplatná pole haul/noHaul/wait se očistí',()=>{
 const s=mk();order(s,'chair');const b=JSON.stringify(s);const r=JSON.parse(b);C.migrate(r);MW.migrate(r,C);a.equal(JSON.stringify(r.d2.furnishing.orders),JSON.stringify(s.d2.furnishing.orders));
 const t=JSON.parse(b);Object.assign(t.d2.furnishing.orders[0],{haul:7,noHaul:'x',wait:-5});C.migrate(t);MW.migrate(t,C);
 const o=t.d2.furnishing.orders[0];a.ok(!o.haul);a.ok(o.noHaul===undefined||o.noHaul===1);a.ok(!o.wait||o.wait>=0);a.equal(units(t,'chair'),0);});

test('Čekání Marty na Jirku je omezené: když se předání nikdy nezačne, po čase zakázku nainstaluje sama',()=>{
 const s=mk();order(s,'chair');
 for(let i=0;i<6000&&!items(s).length;i++){C.setHauler(true);if(!s.d2.job){const k=C.martaProject(s);if(k)C.beginMarta(s,k);}C.tick(s,.5,true);}
 a.equal(items(s).length,1,'bez Jirky se po vypršení čekání dokončí');a.equal(units(s,'chair'),1);C.setHauler(false);});

test('Dvě objednávky stejného druhu a jeden kus ve skladu: Jirka odnese jen jeden, druhý se vyrobí; součet sedí',()=>{
 const s=mk();order(s,'chair');order(s,'chair');const p0=s.inv.prkna;
 a.ok(sim(s,mkctx(),20000,x=>items(x).length>=2)>=0);sim(s,mkctx(),300);a.equal(items(s).length,2);a.equal(units(s,'chair'),2);a.equal(p0-s.inv.prkna,2*C.catalog.chair.cost.prkna);});
