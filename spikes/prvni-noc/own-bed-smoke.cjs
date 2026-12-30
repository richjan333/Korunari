// Připravená osada: vlastní postel přes lávku, ruční save a noc.
'use strict';
const assert=require('node:assert/strict'),{chromium}=require(process.env.PW||'playwright');
(async()=>{
 const browser=await require('./smoke-launch.cjs')(chromium),errors=[];
 const p=await browser.newPage({viewport:{width:1280,height:800}});
 p.on('pageerror',e=>{if(errors.length<4)errors.push(e.message);});
 p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(r.url());});
 const shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/own-bed-${k}.png`}):null;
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
   for(const tree of ['mid:2','mid:5'])for(const op of ['rope','plan','construct','link']){
    const r=TreeDecks.applyDraft(s,{tree,y:3.2,mode:'center',side:0,w:3,d:3,op});if(!r.ok)throw Error(r.reason);
   }
   d.martaBedMoved=true;d.marta.tour=0;d.beds=true;d.ratTimer=1000;s.x=-1.42;s.z=-2.14;
  });
  const action=name=>p.getByRole('button',{name,exact:true}).click({timeout:8000});
  await action('Přenést vlastní postel');await wait(()=>osada().d2.carryOwnBed);
  await p.evaluate(()=>{const s=osada();[s.x,s.y,s.z]=TreeDecks.routes(s)[1].from;});
  await p.mouse.move(640,450);await p.mouse.down();
  try{await p.mouse.move(672,409);await wait(()=>osada().bridgeWalk?.id==='tree:p2',8000);await shot('bridge');await wait(()=>osada().level===14,9000);}
  finally{await p.mouse.up();}
  await action('Položit vlastní postel');await wait(()=>osada().d2.ownBed?.id==='p2',5000);
  const bed=await p.evaluate(()=>osada().d2.ownBed);await shot('placed');
  await action('Nastavení');await action('Uložit hru');await p.reload();
  await wait(()=>document.body.dataset.ready==='1',60000);await action('Nastavení');await action('Načíst hru');
  await p.getByRole('status').filter({hasText:'Hra načtena'}).waitFor();await action('Zavřít');
  assert.deepEqual(await p.evaluate(()=>osada().d2.ownBed),bed);
  await p.evaluate(()=>{const s=osada();[s.x,s.y,s.z]=s.d2.ownBed.pos;s.d2.clock=520;});
  await wait(()=>osada().stage2==='d5night');await action('Jít spát');await wait(()=>osada().stage2==='d5rest');await p.waitForTimeout(1700);await shot('sleep');
  await wait(()=>osada().day===6);assert.equal(await p.evaluate(()=>osada().level),14);
  await action('Přenést vlastní postel');await action('Zrušit přenášení postele');
  assert.deepEqual(await p.evaluate(()=>osada().d2.ownBed),bed);assert.deepEqual(errors,[]);
  console.log('PASS vlastní postel: přenos po lávce, umístění, save/load, noc, ráno, zrušení',bed);
 }catch(e){console.error(errors,await p.evaluate(()=>[document.body.innerText.slice(-480),window.osada?.()?.level]));await shot('error');throw e;}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
