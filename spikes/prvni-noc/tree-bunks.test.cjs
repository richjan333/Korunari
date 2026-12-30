'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const C=require('./campaign.js'),TD=require('./tree-decks.js'),Com=require('./community.js');
const NPC=require('./npc-bridge-routes.js'),BW=require('./bridge-walk.js');
function fixture(){
 const s={day:4,stage2:'d4day',level:1,x:-3.13,y:2.96,z:-.86,inv:{prkna:30,klady:8},
  d2:{...C.fresh(),freePlatforms:true,deck2:false,beds:true,marta:{here:true,level:1}}};
 for(const tree of ['mid:2','mid:5'])for(const op of ['rope','plan','construct','link']){
  const r=TD.applyDraft(s,{tree,y:3.2,mode:'center',side:0,w:3,d:3,op});a.ok(r.ok,r.reason);
 }
 s.d2.furnishing.stock.bed=2;
 Com.ensure(s).members=['ota','hruby'].map(id=>({id,level:1,bed:null}));return s;
}
const cmd={op:'place',deck:'p2',type:'bed',col:5,row:2,rot:0};
test('Vlastní postel: skutečný dosah, načtení během přenosu, noc a návrat do dílny',()=>{
 const s=fixture(),apply=op=>TD.apply(s,{op});a.equal(apply('takeBed').ok,false);
 s.x=-1.42;s.z=-2.14;a.ok(apply('takeBed').ok);a.equal(apply('takeBed').ok,false);
 const t=structuredClone(s);C.migrate(t);TD.migrate(t);a.ok(t.d2.carryOwnBed);
 t.stage2='d4night';a.equal(C.can(t,'sleep'),false);
 const route=TD.routes(t)[1];t.level=route.level;[t.x,t.y,t.z]=route.to;
 const r=TD.apply(t,{op:'placeBed'});a.ok(r.ok,r.reason);a.equal(t.d2.ownBed.id,'p2');a.equal(C.can(t,'sleep'),true);
 a.equal(TD.apply(t,{op:'placeBed'}).ok,false);const original=structuredClone(t.d2.ownBed);
 C.migrate(t);TD.migrate(t);TD.migrate(t);a.deepEqual(t.d2.ownBed,original);
 [t.x,t.y,t.z]=original.pos;a.ok(TD.apply(t,{op:'takeBed'}).ok);a.ok(TD.apply(t,{op:'cancelBed'}).ok);a.deepEqual(t.d2.ownBed,original);
 a.ok(TD.apply(t,{op:'takeBed'}).ok);t.level=1;t.x=-1.42;t.y=2.96;t.z=-2.14;
 a.ok(TD.apply(t,{op:'placeBed'}).ok);a.equal(t.d2.ownBed,undefined);a.equal(t.d2.carryOwnBed,undefined);
});
test('Vlastní postel neobsadí slot komunity, nelze ji překrýt ani odříznout',()=>{
 const s=fixture();s.x=-1.42;s.z=-2.14;a.ok(TD.apply(s,{op:'takeBed'}).ok);
 s.level=14;[s.x,s.y,s.z]=TD.routes(s)[1].to;a.ok(TD.apply(s,{op:'placeBed'}).ok);
 const bed=structuredClone(s.d2.ownBed);s.level=1;[s.x,s.y,s.z]=TD.routes(s)[1].from;
 a.equal(TD.check(s,{op:'remove',id:'p2'}).ok,false);
 a.equal(TD.check(s,{op:'resize',id:'p2',edges:[-1,0,0,0]}).ok,false);
 a.equal(C.applyFurniture(s,{...cmd,col:0}).ok,false);a.ok(C.applyFurniture(s,cmd).ok);
 a.equal(Com.freeBeds(s).length,2);a.ok(TD.apply(s,{op:'resize',id:'p2',edges:[0,0,1,0]}).ok);
 C.migrate(s);TD.migrate(s);a.deepEqual(s.d2.ownBed,bed);
 s.d2.treeDecks.pop();TD.migrate(s);a.equal(s.d2.ownBed,undefined);a.ok(s.d2.beds);
});
test('Úprava prostřední paluby přepočítá i navazující lávku bez změny identity',()=>{
 const s=fixture();s.level=14;[s.x,s.y,s.z]=TD.routes(s)[1].to;Object.assign(s.inv,{prkna:30,klady:8});
 for(const op of ['rope','plan','construct','link']){
  const r=TD.applyDraft(s,{tree:'mid:7',y:3.2,mode:'center',side:0,w:3,d:3,op});a.ok(r.ok,r.reason);
 }
 const original=TD.routes(s)[2],r=TD.apply(s,{op:'resize',id:'p2',edges:[1,0,0,0]});a.ok(r.ok,r.reason);
 TD.migrate(s);const last=TD.routes(s)[2];a.equal(last.id,original.id);a.equal(last.from[0],original.from[0]-.5);
 a.deepEqual([last.from,last.to],r.spans[1]);
});
test('Lávky spojují přilehlé rohy nebo se přesně zarovnají v průniku hran',()=>{
 const s=fixture(),[v,w]=TD.view(s),[from,to]=v.ladder;
 const rect=require('./base-layout.js').decks.workshop.rect;
 a.deepEqual(from,[rect[0]+.12,2.96,rect[1]+.12]);a.deepEqual(to,[v.rect[2]-.12,v.y,v.rect[3]-.12]);
 a.equal(w.ladder[0][0],w.ladder[1][0]);
 // Starší uložené uchycení se nastaví až na výslovný pokyn.
 s.d2.treeDecks[0].ladder=[[-3.51,2.96,-2.0418],[-5.511,3.2,-4.444]];
 const r=TD.apply(s,{op:'resize',id:v.id,edges:[0,0,0,0]});a.ok(r.ok,r.reason);
 a.ok(r.length<r.oldLength);a.deepEqual(r.ladder,v.ladder);
});
test('Čtyři samostatné hrany, bez zápisu v náhledu; Marta i geometrie přežijí načtení',()=>{
 for(let i=0;i<4;i++){
  const s=fixture(),old=structuredClone(s),v=TD.view(s)[0],edges=[0,0,0,0];edges[i]=1;
  const q={op:'resize',id:v.id,edges},preview=TD.check(s,q);a.ok(preview.ok,preview.reason);a.deepEqual(s,old);
  const result=TD.apply(s,q);a.ok(result.ok,result.reason);a.equal(s.inv.prkna,old.inv.prkna-preview.cost.prkna);
  const save=structuredClone(s);C.migrate(save);TD.migrate(save);TD.migrate(save);
  const next=TD.view(save)[0];a.deepEqual(next.ladder,preview.ladder);a.deepEqual(save.d2.martaHome.bed,old.d2.martaHome.bed);
  next.rect.forEach((x,j)=>a.ok(Math.abs(x-v.rect[j]-(i===j?(i<2?-.5:.5):0))<1e-8));
  const back=TD.apply(save,{...q,edges:edges.map(n=>-n)});a.ok(back.ok,back.reason);a.deepEqual(TD.view(save)[0].rect,v.rect);
 }
});
test('Přestavba zachová palandu v prostoru a neodřízne lůžko ani obsazenou lávku',()=>{
 const s=fixture(),bed=C.applyFurniture(s,cmd);a.ok(bed.ok);a.ok(Com.assignBed(s,bed.id+'#0','ota').ok);
 const q={op:'resize',id:'p2',edges:[1,0,0,0]},pos=()=>C.furnitureView(s,'p2')[0].aabb,at=pos();
 const bad=edges=>{const before=structuredClone(s);a.equal(TD.apply(s,{...q,edges}).ok,false);a.deepEqual(s,before);};
 bad([0,0,-1,0]);bad([0,.5,0,0]);bad([8,0,0,0]);
 s.d2.community.members[0].link={bridge:'tree:p2'};bad(q.edges);delete s.d2.community.members[0].link;
 const stock=s.inv.prkna;s.inv.prkna=0;bad(q.edges);s.inv.prkna=stock;
 const r=TD.apply(s,q);a.ok(r.ok,r.reason);C.migrate(s);TD.migrate(s);
 a.deepEqual(pos(),at);a.equal(Com.bedOf(s,'ota'),bed.id+'#0');
});
test('Palandy: nástup, kmen a první domov zůstanou volné, bez dvojí spotřeby',()=>{
 const s=fixture(),f=s.d2.furnishing;
 for(const q of [{deck:'p1'},{row:3,col:0},{col:2},{type:'chair'},{op:'order'}])a.equal(C.applyFurniture(s,{...cmd,...q}).ok,false);
 a.equal(f.stock.bed,2);a.equal(Com.bedSlots(s).length,0);
 const v=s.d2.treeDecks[1];v.span='pending';a.equal(C.checkFurniture(s,cmd).ok,false);v.span='ready';
 a.ok(C.applyFurniture(s,cmd).ok);a.equal(C.applyFurniture(s,cmd).ok,false);a.equal(f.stock.bed,1);
 a.ok(C.applyFurniture(s,{...cmd,col:0,row:0}).ok);a.equal(Com.freeBeds(s).length,4);
 const [lo,hi]=Com.bedSlots(s);a.ok(Com.assignBed(s,lo.id,'ota').ok);a.equal(Com.assignBed(s,lo.id,'hruby').ok,false);
 a.ok(Com.assignBed(s,hi.id,'hruby').ok);a.equal(Com.freeBeds(s).length,2);a.deepEqual(C.roofPlan(s),[]);
 a.equal(C.applyFurniture(s,{op:'remove',id:lo.item}).ok,false);a.equal(TD.apply(s,{op:'remove',id:'p2'}).ok,false);
 a.ok(Com.assignBed(s,lo.id,null).ok);a.equal(Com.bedOf(s,'hruby'),hi.id);a.equal(C.applyFurniture(s,{op:'remove',id:lo.item}).ok,false);
 a.ok(Com.assignBed(s,hi.id,null).ok);a.ok(C.applyFurniture(s,{op:'remove',id:lo.item}).ok);a.equal(f.stock.bed,1);
});
test('Uložená cesta obnoví směr, průvěs i lůžko a poškozená paluba vrátí palandu jednou',()=>{
 const s=fixture(),d=s.d2,f=d.furnishing,{id}=C.applyFurniture(s,cmd);a.ok(Com.assignBed(s,id+'#1','ota').ok);
 const r=TD.routes(s)[1];d.community.members[0].link={bridge:r.id,t:.4,level:r.level,a:[99,99,99]};
 for(let i=0;i<2;i++){
  C.migrate(s);TD.migrate(s);const m=d.community.members[0];a.equal(m.link.t,.4);a.deepEqual(m.link.a,r.from);a.ok(m.y<r.from[1]+(r.to[1]-r.from[1])*.4);
  a.equal(m.bed,id+'#1');a.deepEqual(NPC.occupied(s),[r.id]);[s.x,s.y,s.z]=r.from;a.equal(BW.enter(s,r.to[0]-s.x,r.to[2]-s.z),false);
 }
 d.treeDecks.pop();TD.migrate(s);TD.migrate(s);a.equal(f.stock.bed,2);a.equal(f.items.length,0);
 a.equal(d.community.members[0].bed,null);a.equal(d.community.members[0].link,null);a.equal(d.community.members[0].level,1);
});
