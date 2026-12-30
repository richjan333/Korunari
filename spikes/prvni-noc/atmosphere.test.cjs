const test=require('node:test'),a=require('node:assert/strict');const A=require('./atmosphere.js');
test('denní fáze: den bez noci, soumrak uprostřed, noc plná',()=>{
 a.deepEqual(A.phases(.08,5),{night:0,dusk:0});a.equal(A.phases(.92,5).night,1);a.equal(A.phases(.92,5).dusk,0);a.ok(A.phases(.58,5).dusk>.9);
 let last=0;for(let v=0;v<=1;v+=.01){const p=A.phases(v,5);a.ok(p.night>=last&&p.night-last<.08&&p.dusk>=0&&p.dusk<=1);last=p.night;}});
test('první noc zůstává světlejší než další',()=>a.ok(A.phases(.88,1).night<=.7));
test('mihotání ohně je plynulé a v mezích',()=>{for(let t=0;t<60;t+=1/60){const f=A.flicker(t);a.ok(f>=0&&f<=1);a.ok(Math.abs(A.flicker(t+1/60)-f)<.09);}});
