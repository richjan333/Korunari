'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 const p=await browser.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();assert.ok(src.includes('window.secondDay='));await route.fulfill({response:res,body:src.replace('window.secondDay=',`window.legacyGatherFixture=()=>{Object.assign(s,{day:3,stage2:'d3day',x:5.2,y:0,z:3,level:0,climbing:0,down:0});s.d2.piles=[6,6,6];s.d2.rats=[];s.inv.klady=0;delete s.harvest2;};window.secondDay=`)});});
 await p.goto(process.argv[2]||'http://127.0.0.1:18149/spikes/prvni-noc/?den=2&rychle=1');
 await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
 const button=name=>p.getByRole('button',{name,exact:true});
 await button('Nastavení').click();await p.evaluate(()=>legacyGatherFixture());await button('Uložit hru').click();
 await p.reload();await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});await button('Nastavení').click();await button('Načíst hru').click();
 await p.getByRole('status').filter({hasText:'Hra načtena'}).waitFor();await button('Zavřít').click();
 await p.waitForFunction(()=>secondDay().inv.klady>0,null,{timeout:6000});
 const result=await p.evaluate(()=>secondDay());assert.equal(result.inv.klady+result.d2.piles[0],6);assert.deepEqual(errors,[]);
 console.log('PASS: starý save bez harvest2 po načtení sbírá a zachová počet klád');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
