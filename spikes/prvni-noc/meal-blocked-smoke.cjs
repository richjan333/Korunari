'use strict';
// Nábytek odřízne Martu od regálu: porci jí podají ostatní, takže nehladoví (nález z průchodu, který zastavil finále).
const assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{const b=await require('./smoke-launch.cjs')(chromium);try{
 const p=await b.newPage({viewport:{width:1280,height:800}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route(/\/platform\.js\?/,async r=>{const x=await r.fetch(),t=await x.text();await r.fulfill({response:x,body:t.replace('window.secondDay=','window.__s=()=>s;window.secondDay=')});});
 const u=new URL(process.argv[2]);u.searchParams.set('den','5');u.searchParams.set('rychle','1');
 await p.goto(u.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
 await p.evaluate(()=>{const s=__s(),d=s.d2;Community.ensure(s);const it=(id,type,col,row,x={})=>({id,type,deck:'workshop',col,row,rot:0,...x});s.sytost=100;s.zdravi=100;d.rats=[];d.job=null;d.queue=[];d.clock=5;
  d.furnishing={...d.furnishing,items:[it('f1','cauldron',4,0,{hearth:true}),it('f2','lamp',2,4),it('f3','battery',2,3),it('f4','bed',0,0)],serial:4};
  d.store={shelf1:{pecene:2}};d.community.foodServed={};Object.assign(d.marta,{x:-2.88,y:2.96,z:-1.72,level:1,link:null,meal:null,pose:'idle',tour:null,carryBed:null,haul:null,idleWake:null});Object.assign(s,{x:-1.65,y:2.96,z:-.8,level:1}); // nahoře, dole by hráče dostaly krysy
});
 await p.waitForFunction(()=>__s().d2.community?.foodServed?.marta===5,null,{timeout:30000}).catch(async()=>{throw new Error('Marta nedostala porci: '+await p.evaluate(()=>{const s=__s(),d=s.d2,m=d.marta;return JSON.stringify({day:s.day,st:s.stage2,clock:d.clock,shelf1:d.shelf1,store:d.store,served:d.community?.foodServed,job:d.job,here:m.here,x:m.x,z:m.z,level:m.level,link:m.link,pose:m.pose,meal:m.meal,tour:m.tour,wake:m.idleWake,talking:d.talking,items:d.furnishing.items.map(i=>i.type)});}));});
 const r=await p.evaluate(()=>({n:__s().d2.store.shelf1.pecene,meal:__s().d2.marta.meal}));assert.equal(r.n,1);assert.equal(r.meal.standing,true);
 await p.waitForFunction(()=>__s().d2.marta.meal.phase==='done',null,{timeout:20000});assert.equal(await p.evaluate(()=>__s().d2.store.shelf1.pecene),1,'bere jen jednu porci');
 // Druhý nález: lidé z téže palandy se ráno nedostanou ven, zůstanou „ve vstávání“ a přestanou jíst i pracovat.
 await p.evaluate(()=>{const s=__s(),d=s.d2,c=Community.ensure(s);d.clock=8;d.store={shelf1:{pecene:3}};c.foodServed={marta:5};c.members=[['vera','f4#1',1.1],['jirka','f4#0',.45]].map(([id,bed,bedY])=>({id,bed,joined:4,x:-3.34,y:2.96,z:-2.48,level:1,heading:0,moving:false,pose:'sleep',bedY,link:null}));});
 await p.waitForFunction(()=>['vera','jirka'].every(id=>__s().d2.community.foodServed[id]===5),null,{timeout:45000}).catch(async()=>{throw new Error('Z palandy se nedostali: '+await p.evaluate(()=>JSON.stringify(__s().d2.community.members)));});
 assert.equal(await p.evaluate(()=>__s().d2.community.members.some(m=>Array.isArray(m.idleWake))),false);
 assert.deepEqual(errors,[]);console.log('PASS odříznutá Marta dostane porci, zásoba klesne o jednu; lidé vstanou i z odříznuté palandy');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
