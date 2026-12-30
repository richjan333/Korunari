'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const T=require('./trader.js'),C=require('./campaign.js');
const state=(day=6,inv={})=>({day,stage2:`d${day}day`,d2:{},inv:{prkna:100,klady:40,brambory:8,...inv}});

test('rozvrh je pevný: od 6. dne každý třetí, ve dne',()=>{
 assert.deepEqual([1,2,3,4,5,6,7,8,9,12,15].map(T.visitDay),[false,false,false,false,false,true,false,false,true,true,true]);
 assert.equal(T.nextDay(1),6);assert.equal(T.nextDay(7),9);assert.equal(T.nextDay(9),9);
 assert.equal(T.present(state(6)),true);assert.equal(T.present({...state(6),stage2:'d6night'}),false);
 assert.equal(T.present({...state(6),stage2:'d6rest'}),false);assert.equal(T.present(state(7)),false);
 assert.equal(T.present({...state(6),d2dead:1}),false);assert.equal(T.present(null),false);
 assert.ok(T.morning(state(9)));assert.equal(T.morning(state(10)),null);
});
test('nabídka se střídá, má 4–6 výměn a každá se někdy nabízí',()=>{
 const seen=new Set();for(const d of [6,9,12]){const o=T.offersFor(d);assert.ok(o.length>=4&&o.length<=6);o.forEach(x=>seen.add(x.id));}
 assert.equal(seen.size,T.OFFERS.length);assert.notDeepEqual(T.offersFor(6),T.offersFor(9));assert.deepEqual(T.offersFor(6),T.offersFor(15));
 assert.equal(T.check(state(6),'cable').ok,false);assert.equal(T.check(state(9),'cable').ok,true);
 assert.equal(T.check(state(6),'x').ok,false);assert.equal(T.check(state(6),'__proto__').ok,false);
});
test('výměna je atomická a drží denní limit, zítra se obnoví',()=>{
 const s=state();for(let i=0;i<3;i++)assert.equal(T.apply(s,'nails').ok,true);
 assert.equal(s.inv.prkna,91);assert.equal(s.inv.hrebiky,12);
 const before=JSON.stringify(s),r=T.apply(s,'nails');assert.equal(r.ok,false);assert.match(r.reason,/vyprodáno/);assert.equal(JSON.stringify(s),before);
 assert.equal(T.status(s).offers.find(o=>o.id==='nails').left,0);
 s.day=12;s.stage2='d12day';assert.equal(T.check(s,'nails').ok,true);
});
test('bez surovin se nic nezmění a důvod je vidět',()=>{
 const s=state(6,{prkna:2}),before=JSON.stringify(s),r=T.apply(s,'tarp');
 assert.equal(r.ok,false);assert.match(r.reason,/prkna 2\/12/);assert.equal(JSON.stringify(s),before);
});
test('nosnost batohu: plný batoh nepřibere, ale odlehčující výměna projde',()=>{
 const full=state(6,{konzervy:7,brambory:0}); // 2,8 z 3
 assert.ok(C.pack.load({...full.inv,hrebiky:4})<=C.pack.cap+1e-9);
 full.inv.hrebiky=4;const r=T.apply(full,'nails');assert.equal(r.ok,false);assert.match(r.reason,/Batoh/);
 const over=state(6,{konzervy:8,brambory:4});assert.equal(T.check(over,'cans').ok,true); // 4,2 → 4,0
 assert.equal(T.check(over,'nails').ok,false);
});
test('poškozený a starý save: limity se vyčistí, nic se nepřipíše',()=>{
 for(const bad of [undefined,null,5,'x',[],{},{day:6},{day:6,used:[]},{day:5,used:{nails:3}},{day:6,used:{nails:-4,parts:'2',tarp:1.5,x:9}}]){
  const s=state();if(bad!==undefined)s.d2.trader=bad;const inv=JSON.stringify(s.inv);T.migrate(s);assert.equal(JSON.stringify(s.inv),inv);
  assert.equal(T.status(s).offers[0].left,3,JSON.stringify(bad));assert.equal(T.apply(s,'nails').ok,true);}
 const old=state();T.migrate(old);assert.equal('trader' in old.d2,false);
 const over=state();over.d2.trader={day:6,used:{nails:99}};T.migrate(over);assert.equal(over.d2.trader.used.nails,3);
 const nan=state(6,{prkna:NaN});assert.equal(T.check(nan,'nails').ok,false);
 assert.doesNotThrow(()=>{T.migrate(null);T.migrate({});T.ensure({});T.status({});T.check({},'nails');});
 const again=state();T.apply(again,'tarp');const loaded=JSON.parse(JSON.stringify(again));T.migrate(loaded);assert.equal(T.check(loaded,'tarp').ok,false);
});
test('žádná dvojice ani řetěz výměn netvoří smyčku, takže nemůže vydělávat',()=>{
 const gives=new Set(T.OFFERS.map(o=>o.give));
 for(const o of T.OFFERS){assert.ok(!gives.has(o.get),`${o.id} vydává ${o.get}, které se dá zase směnit`);assert.ok(o.giveN>0&&o.getN>0&&o.limit>0);}
 // pro jistotu i prohledání grafu všech řetězů (přes všechny dny dohromady)
 const walk=(item,path)=>{for(const o of T.OFFERS.filter(o=>o.give===item)){assert.ok(!path.includes(o.get),'smyčka '+path.join('>'));walk(o.get,[...path,o.get]);}};
 for(const g of gives)walk(g,[g]);
});
test('názvy existují pro všechny suroviny',()=>{for(const o of T.OFFERS){assert.ok(T.NAMES[o.give]);assert.ok(T.NAMES[o.get]);}});
