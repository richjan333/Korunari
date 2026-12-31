'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
const E=require('./smoke-env.cjs');
(async()=>{await E.verify(['index.html','campaign.js','platform.js','top-status.js','top-status.css']);const browser=await require('./smoke-launch.cjs')(chromium);try{
 for(const [name,width,height] of [['desktop',1280,800],['landscape',780,437]]){
  const p=await browser.newPage({viewport:{width,height}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error'&&!/favicon|404/.test(m.text()))errors.push(m.text());});
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();assert.ok(src.includes('window.secondDay='));await route.fulfill({response:res,body:src.replace('window.secondDay=','window.__hudTestArt=()=>art;window.secondDay=')});});
  if(process.env.HUD_BASELINE){
   await p.route(/\/top-status\.(js|css)(\?.*)?$/,async route=>{const res=await route.fetch();let src=await res.text();src=src.replace('scroll.prepend(mission);scroll.append(need,power)','scroll.append(mission,need,power)').replace(' #left-hud .mission{margin-top:0;padding-top:0;border-top:0;margin-bottom:16px;padding-bottom:12px;border-bottom:1px solid var(--hud-rule)}\n','').replace('width:var(--hud-width);max-width:none}\n #left-hud #campaign-nav:has(#campaign-menu[open]){width:var(--hud-menu)}','width:var(--hud-menu);max-width:none}');await route.fulfill({response:res,body:src});});
  }
  await p.goto(E.url('den=2&rychle=1'));await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});await p.locator('#top-status').waitFor({state:'visible'});
  await p.locator('#splash').waitFor({state:'detached',timeout:10000});
  await p.screenshot({path:E.shot(`hud-${process.env.HUD_LABEL||'after'}-${name}.png`)});
  if(process.env.HUD_BASELINE){await p.close();continue;}
  if(width>=900){
   const state=await p.evaluate(()=>{const mission=document.querySelector('#left-hud .mission'),settlement=document.querySelector('#settlement-status'),menu=document.querySelector('#campaign-menu'),nav=document.querySelector('#campaign-nav');return {missionY:mission.getBoundingClientRect().top,settlementY:settlement.getBoundingClientRect().top,live:mission.getAttribute('aria-live'),navWidth:nav.getBoundingClientRect().width,menuOpen:menu.open};});
   assert.equal(state.live,'polite');assert.ok(state.missionY<state.settlementY,JSON.stringify(state));assert.ok(state.navWidth<=240,JSON.stringify(state));assert.equal(state.menuOpen,false);
   const summary=p.locator('#campaign-menu > summary');await summary.focus();assert.equal(await summary.evaluate(el=>document.activeElement===el),true);await p.keyboard.press('Enter');assert.equal(await p.locator('#campaign-menu').getAttribute('open'),'');assert.ok(await p.getByRole('button',{name:/Zásoby základny/}).isVisible());await p.screenshot({path:E.shot(`hud-after-${name}-menu.png`)});await summary.click();
  }else{const summary=p.locator('#campaign-menu > summary');await summary.click();assert.equal(await p.locator('#campaign-menu').getAttribute('open'),'');assert.ok(await p.getByRole('button',{name:/Zásoby základny/}).isVisible());await summary.click();}
  for(const [id,step] of [['camera-left',3],['camera-right',0]]){const b=p.locator('#'+id);const r=await b.boundingBox();assert.ok(r.width>=44&&r.height>=44,JSON.stringify(r));await b.click();await p.waitForFunction(step=>window.__hudTestArt().cameraState().step===step,step);await p.waitForTimeout(1100);}
  await p.keyboard.press('q');await p.waitForFunction(()=>window.__hudTestArt().cameraState().step===3);await p.waitForTimeout(1100);await p.keyboard.press('r');await p.waitForFunction(()=>window.__hudTestArt().cameraState().step===0);
  await p.getByRole('button',{name:'Nastavení',exact:true}).click();await p.getByRole('button',{name:'Zavřít',exact:true}).click();
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);console.log('PASS',name);await p.close();
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
