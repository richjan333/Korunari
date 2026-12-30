'use strict';
// PC: ?den=5 je vývojová fixture. Ověřuje existující stavový pruh a panel Osada,
// živý čas, detail zásob a postupné zavření vrstev; nejde o přirozený průchod kampaní.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 const p=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 const url=new URL(process.argv[2]||'http://127.0.0.1:18743/spikes/prvni-noc/');url.searchParams.set('den','5');url.searchParams.set('rychle','1');
 await p.goto(url.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
 const menu=p.locator('#campaign-menu'),summary=menu.locator('summary'),inventory=p.locator('#d2ui'),stocks=p.locator('#stocks');
 await menu.waitFor({state:'visible'});assert.equal(await summary.innerText(),'Osada');assert.equal(await menu.evaluate(e=>e.open),false);
 assert.equal(await inventory.isVisible(),false);assert.equal(await p.locator('#top-status').isVisible(),true);
 await p.waitForFunction(()=>document.querySelector('#settlement-status [data-stat="boards"] b')?.textContent!=='N/A');
 const rail=await p.locator('#left-hud .hud-rail').boundingBox(),hud=await p.locator('#top-status').boundingBox(),stats=await p.locator('#settlement-status').boundingBox(),menuClosed=await menu.boundingBox();
 assert.ok(rail.x===0&&rail.y===0&&rail.height===720&&hud.y+hud.height>=719,'stav hráče je v levém dolním rohu souvislého rámu');
 assert.ok(stats.x>=rail.x&&stats.x+stats.width<=rail.width&&stats.y+stats.height<hud.y,'statistiky jsou v rámci nad postavou');
 assert.equal(menuClosed.x,rail.width-1,'menu se bez mezery napojuje na rám');
 assert.equal(menuClosed.y+menuClosed.height,720);assert.equal(await menu.evaluate(e=>e.closest('#left-hud')?.id),'left-hud');
 assert.match(await p.locator('[data-value=phase]').innerText(),/DEN.*\d+:\d\d/);
 assert.match(await p.locator('[data-value=fatigue]').innerText(),/\d+ %/);
 assert.equal(await p.locator('#settlement-status [data-stat="safety"] b').innerText(),'N/A');
 assert.ok(await p.locator('#settlement-status [data-stat="safety"]').evaluate(e=>e.classList.contains('unavailable')),'nedostupná statistika je zašedlá');
 const summaryValues=await p.evaluate(()=>{const a=Object.fromEntries([...document.querySelectorAll('#settlement-status [data-stat]')].map(e=>[e.dataset.stat,e.querySelector('b').textContent]));return {a,summary:document.querySelector('#d2ui [data-k=stocksum]').textContent};});
 assert.match(summaryValues.summary,new RegExp(`^${summaryValues.a.wood} klád · ${summaryValues.a.boards} prken · ${summaryValues.a.food} jídla$`));
 if(process.env.SHOTS)await p.screenshot({path:`${process.env.SHOTS}/osada-sbalena.png`});
 await summary.click();await inventory.waitFor({state:'visible'});assert.equal(await menu.evaluate(e=>e.open),true);
 assert.equal(await inventory.evaluate(e=>e.closest('#campaign-menu-body')!==null),true);
 const time=await p.evaluate(()=>secondDay().d2.clock);await p.waitForTimeout(1200);assert.ok((await p.evaluate(()=>secondDay().d2.clock))>time,'panel nepozastavuje běh světa');
 await p.locator('#d2ui .d2stock').click();await stocks.waitFor({state:'visible'});assert.match(await stocks.innerText(),/Klády/);assert.match(await stocks.innerText(),/Regály/);
 const rects=await p.evaluate(()=>({menu:document.querySelector('#campaign-menu-body').getBoundingClientRect().toJSON(),actions:document.querySelector('#commands').getBoundingClientRect().toJSON()}));
 assert.equal(rects.menu.left,menuClosed.x);assert.ok(rects.menu.top>=0&&Math.abs(rects.menu.bottom-menuClosed.y)<=1);
 if(await p.locator('#commands').isVisible())assert.ok(rects.menu.bottom<=rects.actions.top||rects.menu.right<=rects.actions.left,'panel nepřekrývá akční lištu');
 if(process.env.SHOTS)await p.screenshot({path:`${process.env.SHOTS}/osada-desktop.png`});
 await p.locator('#gear').click();await p.locator('#profileName').fill('wasd');
 const paused=await p.evaluate(()=>[secondDay().d2.clock,secondDay().x,secondDay().z]);await p.keyboard.press('w');await p.waitForTimeout(300);
 assert.deepEqual(await p.evaluate(()=>[secondDay().d2.clock,secondDay().x,secondDay().z]),paused);assert.equal(await p.locator('#profileName').inputValue(),'wasdw');
 await p.keyboard.press('Escape');assert.equal(await p.locator('#settings').isHidden(),true);assert.equal(await stocks.isVisible(),true);assert.equal(await p.locator('#gear').evaluate(e=>e===document.activeElement),true);
 await p.keyboard.press('Escape');assert.equal(await stocks.isHidden(),true);assert.equal(await menu.evaluate(e=>e.open),true);
 assert.equal(await p.locator('#d2ui .d2stock').evaluate(e=>e===document.activeElement),true);
 await p.keyboard.press('Escape');assert.equal(await menu.evaluate(e=>e.open),false);assert.equal(await summary.evaluate(e=>document.activeElement===e),true);
 assert.deepEqual(errors,[]);console.log(`PASS PC Osada ${url.href}: otevření, zásoby, běžící čas, Esc, focus, akční lišta (fixture)`);
 const first=await browser.newPage({viewport:{width:1280,height:720}}),firstErrors=[];first.on('pageerror',e=>firstErrors.push(e.message));const start=new URL(url);start.search='';await first.goto(start.href);await first.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
 await first.locator('#top-status').waitFor({state:'visible'});assert.match(await first.locator('#top-status').innerText(),/Zdraví/i);assert.equal(await first.locator('#settlement-status [data-stat="wood"] b').innerText(),'N/A');
 const pos=await first.evaluate(()=>firstNight());await first.keyboard.down('KeyW');try{await first.waitForFunction(a=>Math.hypot(firstNight().x-a.x,firstNight().z-a.z)>.1,pos,{timeout:10000});}finally{await first.keyboard.up('KeyW');}
 if(process.env.SHOTS)await first.screenshot({path:`${process.env.SHOTS}/osada-prvni-den.png`});assert.deepEqual(firstErrors,[]);await first.close();console.log(`PASS PC úvod ${start.href}: HUD, N/A, ovládání klávesnicí`);
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
