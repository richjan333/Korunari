'use strict';
// Fixture: day 2, player at ground ladder, fixed daytime and threats disabled. Movement and pickup use game controls.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{await require('./smoke-env.cjs').verify();const browser=await require('./smoke-launch.cjs')(chromium);try{
 const p=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.route(/\/platform\.js\?/,async r=>{const res=await r.fetch(),src=await res.text();assert.ok(src.includes('window.secondDay='));await r.fulfill({response:res,body:src.replace('window.secondDay=','window.__pileTest={s:()=>s,art:()=>art};window.secondDay=')});});
 await p.route(/\/day2-scene\.js\?/,async r=>{const res=await r.fetch(),src=await res.text();assert.ok(src.includes('// ---------- fire pit:'));await r.fulfill({response:res,body:src.replace('// ---------- fire pit:','window.__deadwood=deadwood; // ---------- fire pit:')});});
 const url=new URL(require('./smoke-env.cjs').url());url.searchParams.set('den','2');url.searchParams.set('rychle','1');await p.goto(url.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:90000});
 // Isolated localStorage: save normally, then hand-construct an old three-pile save.
 await p.locator('#gear').click();await p.locator('#saveGame').click();assert.match(await p.locator('#saveStatus').innerText(),/uložena/i);
 const key='korunari.prvniNoc.save';await p.evaluate(k=>{const v=JSON.parse(localStorage.getItem(k));v.state.d2.piles=[0,2,6];v.state.inv.klady=7;localStorage.setItem(k,JSON.stringify(v));},key);
 await p.locator('#loadGame').click();assert.match(await p.locator('#saveStatus').innerText(),/Hra načtena/i);
 assert.deepEqual(await p.evaluate(()=>__pileTest.s().d2.piles),[0,2,6,6,6,6]);assert.equal(await p.evaluate(()=>__pileTest.s().inv.klady),7);
 await p.evaluate(k=>{const v=JSON.parse(localStorage.getItem(k));v.state.d2.piles=[0,null,6];localStorage.setItem(k,JSON.stringify(v));window.__beforePile={s:__pileTest.s(),raw:localStorage.getItem(k)};},key);
 await p.locator('#loadGame').click();assert.match(await p.locator('#saveStatus').innerText(),/nelze|poškozen/i);assert.ok(await p.evaluate(k=>__pileTest.s()===__beforePile.s&&localStorage.getItem(k)===__beforePile.raw,key));await p.locator('#settingsClose').click();
 await p.evaluate(()=>{const s=__pileTest.s();Object.assign(s,{x:-1.42,y:0,z:1.66,level:0,climbing:0,down:0});s.d2.piles=[0,0,0,6,6,6];s.inv.klady=0;window.keepPiles=setInterval(()=>{let s=__pileTest.s();s.d2.clock=5;s.stage2='d2day';s.d2.rats=[];s.d2.zombies=[];s.zdravi=100;s.sytost=100;},100);});
 await p.waitForFunction(()=>window.__deadwood&&__deadwood[3].filter(m=>m.visible).length===6);
 assert.deepEqual(await p.evaluate(()=>__deadwood.map(x=>x.length)),[6,6,6,6,6,6]);
 const targets=[4,5,3];for(const index of targets){let last;
  for(let n=0;n<150;n++){
   last=await p.evaluate(i=>{const s=__pileTest.s(),t=Campaign.logPiles[i],a=__pileTest.art();return {x:s.x,z:s.z,count:s.d2.piles[i],inv:s.inv.klady,t,axes:[a.cameraMovement(1,0),a.cameraMovement(0,1)]};},index);
   if(last.count<6)break;
   const dx=last.t[0]-last.x,dz=last.t[2]-last.z,[a,b]=last.axes;const u=dx*a[0]+dz*a[1],v=dx*b[0]+dz*b[1],keys=[];
   if(Math.abs(u)>.18)keys.push(u>0?'d':'a');if(Math.abs(v)>.18)keys.push(v>0?'s':'w');
   for(const k of keys)await p.keyboard.down(k);await p.waitForTimeout(300);for(const k of keys)await p.keyboard.up(k);
  }
  assert.ok(last.count<6,`could not walk to pile ${index}: ${JSON.stringify(last)}`);
  await p.waitForFunction(i=>__deadwood[i].filter(m=>m.visible).length===__pileTest.s().d2.piles[i],index);
  assert.equal(await p.evaluate(()=>__pileTest.s().d2.piles.reduce((a,b)=>a+b,0)+__pileTest.s().inv.klady),18);
  console.log('reached and collected',index,JSON.stringify(last));
  await p.screenshot({path:require('./smoke-env.cjs').shot(`log-pile-${index}.png`)});
 }
 assert.deepEqual(errors,[]);console.log('PASS controls, all three new piles, pickup and inventory');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
