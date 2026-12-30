'use strict';
// Klik na vedlejší akci nesmí zapadnout, když se během stisku změní jen rada (seznam akcí zůstává stejný).
const assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{const b=await require('./smoke-launch.cjs')(chromium);try{
 const p=await b.newPage({viewport:{width:1280,height:800}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route(/\/platform\.js\?/,async r=>{const x=await r.fetch(),t=await x.text();await r.fulfill({response:x,body:t.replace('window.secondDay=','window.__s=()=>s;window.secondDay=')});});
 const url=new URL(process.argv[2]);url.searchParams.set('den','5');url.searchParams.set('rychle','1');
 await p.goto(url.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
 await p.evaluate(()=>{const s=__s();Object.assign(s,{x:-1.4,y:2.96,z:-1.6,level:1,sytost:100});s.d2.rats=[];});await p.waitForTimeout(600);
 const btn=p.locator('#nearby-actions button',{hasText:'Navrhnout plošinu'});const box=await btn.boundingBox();assert.ok(box,'tlačítko je vidět');
 await p.mouse.move(box.x+box.width/2,box.y+box.height/2);await p.mouse.down();
 const n=await p.evaluate(()=>{window.__m=0;new MutationObserver(l=>__m+=l.length).observe(document.querySelector('#hint'),{childList:true,characterData:true,subtree:true});const next=Campaign.next;Campaign.next=st=>({...(next(st)||{key:null}),text:'Zkušební rada'});return 'Campaign.next';});
 await p.waitForFunction(()=>__m>0,null,{timeout:5000}).catch(()=>{throw new Error('rada se nezměnila: '+n);});assert.equal(await p.locator('#hint').textContent().then(t=>/Zkušební rada/.test(t)),true);await p.mouse.up();
 await p.waitForFunction(()=>korunariDesigner().open,null,{timeout:4000}).catch(()=>{throw new Error('klik zapadl, návrhář se neotevřel');});
 assert.deepEqual(errors,[]);console.log('PASS klik během změny rady otevřel návrhář');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
