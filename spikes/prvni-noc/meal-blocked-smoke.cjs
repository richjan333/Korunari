'use strict';
// Nábytek odřízne Martu od regálu: porci jí podají ostatní, takže nehladoví (nález z průchodu, který zastavil finále).
const assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{const b=await require('./smoke-launch.cjs')(chromium);try{
 const p=await b.newPage({viewport:{width:1280,height:800}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route(/\/platform\.js\?/,async r=>{const x=await r.fetch(),t=await x.text();await r.fulfill({response:x,body:t.replace('window.secondDay=',require('./smoke-world.js')+'window.secondDay=')});});
 const u=new URL(process.argv[2]);u.searchParams.set('den','5');u.searchParams.set('rychle','1');
 await p.goto(u.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
 await p.evaluate(()=>{const s=__s(),d=s.d2;Community.ensure(s);s.sytost=100;s.zdravi=100;d.rats=[];d.job=null;d.queue=[];d.clock=5;
  const go=WorldWalk.go;WorldWalk.go=(w,m,...a)=>m===s.d2.marta?(m.moving=false,m.wplan=null,m.wplanKey='x',false):go(w,m,...a); // k regálu nevede cesta
  d.store={shelf1:{pecene:2}};d.community.foodServed={};Object.assign(d.marta,{...tw.home(),link:null,meal:null,pose:'idle',tour:null,carryBed:null,haul:null,idleWake:null});Object.assign(s,{...tw.home()}); // nahoře, dole by hráče dostaly krysy
});
 await p.waitForFunction(()=>__s().d2.community?.foodServed?.marta===5,null,{timeout:30000}).catch(async()=>{throw new Error('Marta nedostala porci: '+await p.evaluate(()=>{const s=__s(),d=s.d2,m=d.marta;return JSON.stringify({day:s.day,st:s.stage2,clock:d.clock,shelf1:d.shelf1,store:d.store,served:d.community?.foodServed,job:d.job,here:m.here,x:m.x,z:m.z,level:m.level,link:m.link,pose:m.pose,meal:m.meal,tour:m.tour,wake:m.idleWake,talking:d.talking,items:WorldGame.items(s).map(i=>i.type)});}));});
 const r=await p.evaluate(()=>({n:__s().d2.store.shelf1.pecene,meal:__s().d2.marta.meal}));assert.equal(r.n,1);assert.equal(r.meal.standing,true);
 await p.waitForFunction(()=>__s().d2.marta.meal.phase==='done',null,{timeout:20000});assert.equal(await p.evaluate(()=>__s().d2.store.shelf1.pecene),1,'bere jen jednu porci');
 assert.deepEqual(errors,[]);console.log('PASS odříznutá Marta dostane porci, zásoba klesne o jednu');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
