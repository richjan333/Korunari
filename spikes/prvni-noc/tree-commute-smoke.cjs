// Připravená osada: skutečná stavba přes pravidla, pracovní den bez teleportování NPC.
'use strict';
const assert=require('node:assert/strict'),{chromium}=require(process.env.PW||'playwright');
(async()=>{
 const browser=await require('./smoke-launch.cjs')(chromium),errors=[];
 const p=await browser.newPage({viewport:{width:1280,height:720}});
 p.on('pageerror',e=>{if(errors.length<4)errors.push(e.message);});
 p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(r.url());});
 const shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/commute-${k}.png`}):null;
 const wait=(fn,timeout=30000)=>p.waitForFunction(fn,null,{timeout});
 try{
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();
   assert.ok(src.includes('window.secondDay='));
   await route.fulfill({response:res,body:src.replace('window.secondDay=',`window.osada=()=>s;window.secondDay=`)});});
  const url=new URL(process.argv[2]);url.searchParams.set('den','3');await p.goto(url.href);
  await wait(()=>document.body.dataset.ready==='1',60000);
  await p.evaluate(()=>{
   const s=osada(),d=s.d2;Object.assign(s,{day:5,stage2:'d5day',x:-3.13,z:-.86});
   Object.assign(s.inv,{prkna:45,klady:8,osivo:1});
   const board=i=>{const v=d.treeDecks[i];s.level=v.level;[s.x,s.y,s.z]=v.ladder[1];};
   for(const tree of ['mid:2','mid:5','mid:7']){
    if(tree==='mid:7')board(1);
    for(const op of ['rope','plan','construct','link']){
     const r=TreeDecks.applyDraft(s,{tree,y:3.2,mode:'center',side:0,w:3,d:3,op});if(!r.ok)throw Error(r.reason);
    }
   }
   board(2);Object.assign(d,{martaBedMoved:true,shelf1:true,stock:0,ratTimer:1000,store:{shelf1:{brambory:2,pecene:0}}});
   d.marta.tour=0;d.piles=d.piles.map((_,i)=>i===0?2:0);Campaign.migrate(s);
   d.furnishing.stock.bed=1;s.inv.prkna=s.inv.klady=0;
   const bed=Campaign.applyFurniture(s,{op:'place',deck:'p3',type:'bed',col:0,row:1,rot:0});if(!bed.ok)throw Error(bed.reason);
   const c=Community.ensure(s);c.nextArrival=20;c.foodServed={jirka:6,vera:6,marta:6};
   c.members=['jirka','vera'].map((id,i)=>({id,bed:bed.id+'#'+i,joined:5,level:15,x:s.x,y:s.y,z:s.z,pose:'idle',heading:0}));
   s.stage2='d5night';window.trace=[];
   const sample=()=>{const v=osada(),d=v.d2,c=d.community,[j,b]=c.members;
    const row={time:+d.clock.toFixed(2),stage:v.stage2,wood:d.stock,boards:v.inv.prkna,cooked:c.veraCookDay,
     actors:[j,b].map(m=>({id:m.id,l:m.level,to:m.link?.level,bridge:m.link?.bridge,x:+m.x.toFixed(2),z:+m.z.toFixed(2),pose:m.pose,carry:m.carry,ph:m.work?.ph||m.veraWork?.phase,why:m.veraStatus}))};
    trace.push(row);requestAnimationFrame(sample);};sample();
  });
  await wait(()=>osada().d2.community.members.every(m=>m.pose==='sleep'));await shot('start');
  await p.evaluate(()=>{const s=osada();s.day=6;s.stage2='d6day';s.d2.clock=0;s.d2.fuel=1;trace.length=0;});
  await wait(()=>trace.some(q=>q.actors.some(m=>m.bridge==='tree:p3')));await shot('bridge');
  await wait(()=>trace.some(q=>q.cooked===6)&&trace.some(q=>q.wood===2),60000);
  await p.evaluate(()=>{osada().d2.clock=520;});
  await wait(()=>osada().stage2==='d6night'&&osada().d2.community.members.every(m=>m.pose==='sleep'),42000);
  await shot('home');
  const out=await p.evaluate(()=>{
   const s=osada(),d=s.d2,c=d.community;
   return {routes:c.members.map((m,i)=>({id:m.id,bed:m.bed,height:m.bedY,level:m.level,
    steps:trace.map(q=>q.actors[i]).filter(m=>m.bridge).map(m=>[m.bridge,m.to].join(':')).filter((v,k,a)=>a[k-1]!==v)})),
    cook:trace.some(q=>q.actors[1].pose==='work'&&q.actors[1].l===1),carry:trace.some(q=>q.actors[0].carry===2&&q.actors[0].l===0),
    clash:trace.some(q=>q.actors[0].bridge&&q.actors[0].bridge===q.actors[1].bridge),store:d.store.shelf1,pile:d.piles[0]};
  });
  console.log(JSON.stringify(out));assert.equal(out.clash,false);assert.ok(out.cook&&out.carry);assert.equal(out.pile,0);
  assert.equal(out.store.brambory,1);assert.equal(out.store.pecene,1);
  for(const [i,r] of out.routes.entries()){
   assert.equal(r.level,15);assert.equal(r.height,i?1.1:.45);assert.ok(r.bed.endsWith('#'+i));
   assert.deepEqual(r.steps,['tree:p3:14','tree:p2:1','tree:p2:14','tree:p3:15']);
  }
  assert.deepEqual(errors,[]);console.log('PASS Jirka a Věra: dvě lávky tam i zpět, klády, vaření, noc');
 }catch(e){console.error(errors,await p.evaluate(()=>JSON.stringify(window.trace?.filter((q,i,a)=>i===a.length-1||i%150===0).map(q=>[q.time,q.actors[1]]))));await shot('error');throw e;}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
