'use strict';
const assert=require('node:assert/strict');const {chromium}=require(process.env.PW||'playwright');const E=require('./smoke-env.cjs');
(async()=>{await E.verify();const browser=await require('./smoke-launch.cjs')(chromium);try{for(const mobile of [false,true]){
 const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();assert.ok(src.includes('window.secondDay='));await route.fulfill({response:res,body:src.replace('window.secondDay=',`window.tarpTest={setup:()=>{Object.assign(s,{day:3,stage2:'d3day',x:-5.4,y:0,z:13,level:0,sytost:100,zdravi:100});Object.assign(s.d2,{shed:false,job:null,clock:0});s.inv.plachty=0;},tomorrow:()=>{s.day=4;s.stage2='d4day';s.d2.clock=0;s.sytost=100;}};window.secondDay=`)});});
 await p.goto(E.url('den=3&rychle=1'));await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});await p.evaluate(()=>tarpTest.setup());
 const click=async locator=>mobile?locator.tap():locator.click(),btn=name=>p.getByRole('button',{name,exact:true});
 await p.locator('#campaign-goal option[value="tarpScrap"]').waitFor({state:'attached'});await click(p.locator('#campaign-menu summary'));await p.locator('#campaign-goal').selectOption('tarpScrap');
 await p.waitForFunction(()=>{const t=secondDay().target;return t&&t[0]===-7.5&&t[2]===13;});
 const b=btn('Probrat šrot: Rezavý plot u cesty');
 if(mobile){const c=await p.context().newCDPSession(p);await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:180,y:420}]});await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:125,y:377}]});await b.waitFor({timeout:10000});await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await c.detach();}
 else{await p.keyboard.down('ArrowLeft');await p.keyboard.down('ArrowUp');await b.waitFor({timeout:10000});await p.keyboard.up('ArrowLeft');await p.keyboard.up('ArrowUp');}
 await click(b);await p.waitForFunction(()=>secondDay().inv.plachty===1);assert.equal((await p.evaluate(()=>secondDay())).inv.plachty,1);await b.waitFor({state:'hidden'});
 await click(btn('Nastavení'));await click(btn('Uložit hru'));await p.reload();await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});await click(btn('Nastavení'));await click(btn('Načíst hru'));await p.getByRole('status').filter({hasText:'Hra načtena'}).waitFor();await click(btn('Zavřít'));assert.equal((await p.evaluate(()=>secondDay())).inv.plachty,1);assert.equal(await b.count(),0);
 await p.evaluate(()=>tarpTest.tomorrow());await b.waitFor();await click(b);await p.waitForFunction(()=>secondDay().inv.plachty===2);assert.deepEqual(errors,[]);console.log(`PASS ${mobile?'mobil emulace':'desktop'}: kompas → chůze → plachta → save/reload → další den další plachta (fixture)`);await p.close();
 }}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
