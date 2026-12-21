'use strict';
const {test}=require('node:test');const a=require('node:assert/strict');const K=require('./community.js');
const state=()=>({day:5,inv:{},d2:{beds:true,marta:{here:true},furnishing:{items:[{id:'f1',type:'bed',deck:'workshop'}]},community:K.fresh()}});
test('serving counts once per resident, does not remove inventory',()=>{const s=state();s.d2.community.members.push({id:'jirka',bed:'f1#0'});a.equal(K.foodServe(s,'jirka'),true);a.equal(K.foodServe(s,'jirka'),false);a.equal(K.foodServe(s,'unknown'),false);a.deepEqual(s.inv,{});K.foodEndDay(s);a.equal(s.d2.community.foodHunger.jirka,0);a.equal(s.d2.community.foodHunger.marta,1);});
test('three hungry days cause departure and return needs sufficient portions and bed',()=>{const s=state();s.d2.community.members.push({id:'jirka',bed:'f1#0',carry:2});for(let day=5;day<=7;day++){s.day=day;K.foodEndDay(s);}a.equal(s.d2.marta.here,false);a.equal(s.d2.community.members.length,0);a.equal(s.d2.stock,2);s.day=8;a.deepEqual(K.foodReturn(s,1).returned,['marta']);a.deepEqual(K.foodReturn(s,2).returned,['jirka']);});
test('save migration preserves served meals, hunger, absent and end-of-day idempotency',()=>{const s=state();K.foodServe(s,'marta');K.migrate(s);K.foodEndDay(s);a.equal(s.d2.community.foodHunger.marta,0);K.migrate(s);K.foodEndDay(s);a.equal(s.d2.community.foodHunger.marta,0);});

test('hungry leavers cannot also arrive as ordinary visitors',()=>{const s=state();s.d2.community.members.push({id:'jirka',bed:'f1#0'});for(let day=5;day<=7;day++){s.day=day;K.foodEndDay(s);}a.notEqual(K.pickNext(s),'jirka');});

test('migration rejects an absent resident as visitor before return',()=>{const s=state();s.d2.community.foodAbsent=['jirka'];s.d2.community.foodHunger={jirka:3};s.d2.community.visitor={id:'jirka'};K.migrate(s);a.equal(s.d2.community.visitor,null);a.equal(K.spawnVisitor(s,'jirka').ok,false);a.deepEqual(K.foodReturn(s,2).returned,['jirka']);a.equal(s.d2.community.members.filter(m=>m.id==='jirka').length,1);});

test('Marta keeps her in-progress bed and meal through departure, migration and return',()=>{const s=state();s.d2.marta.carryBed=true;s.d2.marta.meal={phase:'table',carrying:true,t:0};s.d2.community.foodHunger={marta:2};K.foodEndDay(s);a.equal(s.d2.marta.here,false);K.migrate(s);a.deepEqual(K.foodReturn(s,1).returned,['marta']);a.equal(s.d2.marta.carryBed,true);a.deepEqual(s.d2.marta.meal,{phase:'table',carrying:true,t:0});});


test('hungry worker leaves carried food accessible without duplicating it across reload and return',()=>{
 const s=state();s.d2.shelf1=true;s.d2.community.members.push({id:'jirka',bed:'f1#0'});s.d2.community.foodHunger={jirka:2};
 s.d2.foodWork={jirka:{job:'gather',phase:'return',day:5,done:0,cargo:{item:'korinky',count:1}}};
 K.foodEndDay(s);a.equal(s.d2.store?.shelf1?.korinky,1);a.equal(s.d2.foodWork.jirka.cargo,undefined);
 let saved=JSON.parse(JSON.stringify(s));K.migrate(saved);K.foodEndDay(saved);a.equal(saved.d2.store.shelf1.korinky,1);
 saved.day=6;a.deepEqual(K.foodReturn(saved,2).returned,['jirka']);a.equal(saved.d2.foodWork.jirka.cargo,undefined);a.equal(saved.d2.store.shelf1.korinky,1);
});


test('migration recovers food stranded on an already absent worker once',()=>{
 let s=state();s.d2.shelf1=true;s.d2.community.foodAbsent=['jirka'];s.d2.foodWork={jirka:{job:'hunt',phase:'return',day:5,done:0,cargo:{item:'maso',count:1}}};
 K.migrate(s);a.equal(s.d2.store?.shelf1?.maso,1);a.equal(s.d2.foodWork.jirka.cargo,undefined);
 s=JSON.parse(JSON.stringify(s));K.migrate(s);a.equal(s.d2.store.shelf1.maso,1);
});


test('no shelf: departing worker hands potatoes to player and campaign save migration preserves them',()=>{
 let s=state();s.d2.community.members.push({id:'jirka',bed:'f1#0'});s.d2.community.foodHunger={jirka:2};
 s.d2.foodWork={jirka:{job:'gather',phase:'return',day:5,done:0,cargo:{item:'brambory',count:4}}};
 K.foodEndDay(s);a.equal(s.inv.brambory,4);a.equal(s.d2.foodWork.jirka.cargo,undefined);
 s=JSON.parse(JSON.stringify(s));require('./campaign.js').migrate(s);K.foodEndDay(s);a.equal(s.inv.brambory,4);
});
