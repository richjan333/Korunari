'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),E=require('./evening-fire.js');
const S=(day=4)=>({day,d2:{community:{}}});
const ctx=(o={})=>({frac:.9,night:false,fire:{x:0,y:3.2,z:0,level:1},free:()=>true,go:(m,p)=>{m.x=p[0];m.z=p[2];return true;},...o});
test('večer u ohně: jen na konci dne, ne v noci, ne bez ohniště ani první dny',()=>{
 a.equal(E.active(S(),ctx()),true);a.equal(E.active(S(),ctx({frac:.5})),false);a.equal(E.active(S(),ctx({night:true})),false);
 a.equal(E.active(S(),ctx({fire:null})),false);a.equal(E.active(S(2),ctx()),false);
});
test('místa kolem ohně: volná, různá pro každého, čelem k ohni',()=>{
 const c=ctx({free:(x,z)=>x>-.5}),ids=['marta','jirka','vera'],ps=ids.map(id=>E.seatFor(c,ids,id));
 a.equal(new Set(ps.map(p=>p.x.toFixed(3)+','+p.z.toFixed(3))).size,3,'různá místa');for(const p of ps){a.ok(p.x>-.5);const d=Math.hypot(p.x,p.z);a.ok(d>.9&&d<1.4);
  a.ok(Math.abs(Math.atan2(-p.x,-p.z)-p.heading)<1e-9,'čelem k ohni');}
});
test('posezení: dojde, sedne si, po chvíli má lepší náladu (jednou za den); oheň přiloží jednou',()=>{
 const s=S(),m={id:'jirka',x:5,z:5},ids=['jirka'];let mood=0,logs=0,fuel=0;
 const c=ctx({mood:(id,n)=>{mood+=n;},fuel:()=>fuel,addLog:()=>{logs++;fuel=1;return true;}});
 let r=E.step(s,m,ids,c,1);a.ok(r.sitting);a.ok(m.fireSit);a.equal(r.lit,true);a.equal(logs,1);
 for(let i=0;i<10;i++)E.step(s,m,ids,c,1);a.equal(mood,E.MOOD,'nálada jednou');a.ok(E.attended(s,'jirka'));a.equal(logs,1,'přiloženo jen jednou');
 s.day=5;a.equal(E.attended(s,'jirka'),false,'další den znovu');
});
test('mimo večer se nic neděje a cesta, která ještě neskončila, nesedí',()=>{
 const s=S(),m={id:'vera',x:5,z:5};a.equal(E.step(s,m,['vera'],ctx({frac:.3}),1),null);
 const r=E.step(s,m,['vera'],ctx({go:()=>false}),1);a.equal(r.sitting,false);a.equal(m.fireSit,false);
});
