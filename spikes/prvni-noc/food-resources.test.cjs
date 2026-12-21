'use strict';
const {test}=require('node:test'), a=require('node:assert/strict'), F=require('./food-work.js');
test('finite sources produce distinct food, renew by day, and survive JSON round trips',()=>{
 let s={day:5,d2:{}};
 const hunt=F.sourceSelect(s,'hunt'), forage=F.sourceSelect(s,'gather');
 a.equal(hunt.level,0);a.equal(forage.level,0);a.notEqual(hunt.id,forage.id);
 a.deepEqual(F.sourceTake(s,hunt,'hunt'),{item:'maso',count:1});
 a.equal(F.sourceAvailable(s,hunt,'hunt'),false);
 a.equal(F.sourceTake(s,hunt,'hunt'),null);
 a.deepEqual(F.sourceTake(s,forage,'gather'),{item:'korinky',count:1});
 s=JSON.parse(JSON.stringify(s));a.equal(F.sourceAvailable(s,hunt,'hunt'),false);
 s.day++;a.equal(F.sourceAvailable(s,hunt,'hunt'),true);
 a.deepEqual(F.sourceTake(s,hunt,'hunt'),{item:'maso',count:1});
 a.equal(F.sourceTake(s,hunt,'hunt'),null);
});
test('corrupt ledgers, days and forged targets never yield food',()=>{
 for(const ledger of [null,[],{'forest-game':-1},{'forest-game':null},{'forest-game':99}]){
  const s={day:5,d2:{foodResources:ledger}};
  a.equal(F.sourceTake(s,{id:'forest-game'},'hunt'),null);
 }
 for(const day of [-1,NaN,Infinity,1.5])a.equal(F.sourceSelect({day,d2:{}},'hunt'),null);
 const s={day:5,d2:{}};
 a.equal(F.sourceTake(s,{id:'brook-roots'},'hunt'),null);
 a.equal(F.sourceTake(s,{id:'forest-game'},'toString'),null);
 a.equal(F.sourceTake(s,{},'toString'),null);
 a.equal(F.sourceTake(s,{},'constructor'),null);
});
test('concurrent workers cannot harvest twice and returning cargo survives a reload',()=>{
 let s={day:5,stage2:'d5day',d2:{community:{members:[{id:'lenka',level:0},{id:'vera',level:0}]}}};
 const stock={maso:0}; let home=false;
 const ctx={select:(st,_m,j)=>F.sourceSelect(st,j),available:(st,_m,t,j)=>F.sourceAvailable(st,t,j),take:(st,_m,t,j)=>F.sourceTake(st,t,j),move:()=> 'arrived',destination:()=>home?{at:[0,0,0],level:0}:null,deposit:(_s,_m,c)=>{stock[c.item]+=c.count;return true;}};
 F.assign(s,'lenka','hunt');F.assign(s,'vera','hunt');
 for(let i=0;i<34;i++){for(const m of s.d2.community.members)F.step(s,m,ctx,.25);}
 a.equal(s.d2.foodWork.lenka.cargo.item,'maso');a.equal(F.sourceAvailable(s,{id:'forest-game'},'hunt'),false);a.equal(stock.maso,0);
 s=JSON.parse(JSON.stringify(s));home=true;F.step(s,s.d2.community.members[0],ctx,.25);
 a.equal(stock.maso,1);a.equal(F.cargo(s,'lenka'),null);
});
