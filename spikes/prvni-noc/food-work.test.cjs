'use strict';
const {test}=require('node:test'), a=require('node:assert/strict'), F=require('./food-work.js');
test('assigned hunter travels, works, and deposits only after arriving at stock',()=>{
 const s={day:5,stage2:'d5day',d2:{community:{members:[{id:'lenka',level:1,x:0,y:0,z:0}]} }},m=s.d2.community.members[0];
 const stock={maso:0},source={n:1}; let dest=false;
 const ctx={select:()=>({id:'deer',at:[2,0,2],level:0}),available:()=>source.n>0,take:()=>{if(!source.n)return null;source.n--;return {item:'maso',count:1};},destination:()=>({at:[0,1,0],level:1}),move:(_m,_at,lv)=>{m.level=lv;return lv===1&&!dest?'moving':'arrived';},deposit:(_s,_m,c)=>{stock[c.item]+=c.count;return true;}};
 a.equal(F.assign(s,'lenka','hunt').ok,true); F.step(s,m,ctx,.25); for(let i=0;i<60;i++)F.step(s,m,ctx,.25);
 a.equal(source.n,0);a.equal(stock.maso,0);dest=true;F.step(s,m,ctx,.25);a.equal(stock.maso,1);a.equal(F.cargo(s,'lenka'),null);
});

test("reassigning does not reset daily limit",()=>{const s={day:5,stage2:"d5day",d2:{community:{members:[{id:"lenka"}]}}};F.assign(s,"lenka","hunt");s.d2.foodWork.lenka.done=1;F.assign(s,"lenka","gather");a.equal(s.d2.foodWork.lenka.done,1);});
