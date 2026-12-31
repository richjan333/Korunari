'use strict';
const assert=require('node:assert/strict'),{chromium}=require(process.env.PW||'playwright'),E=require('./smoke-env.cjs');
(async()=>{
 await E.verify(['index.html','platform.js','d2ui.js','dialogue-placement.js','platform.css']);
 const b=await require('./smoke-launch.cjs')(chromium);
 try {
  const width=Number(process.env.DIALOGUE_WIDTH||1280),height=Number(process.env.DIALOGUE_HEIGHT||800);
  const p=await b.newPage({viewport:{width,height}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/platform.js*',async r=>{const x=await r.fetch(),t=await x.text();assert.ok(t.includes('window.secondDay='));await r.fulfill({response:x,body:t.replace('window.secondDay=','window.__fixture={s:()=>s};window.secondDay=')});});
  await p.goto(E.url('den=3&rychle=1'));await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
  // Controlled proximity only; the conversation is opened through the actual action.
  await p.evaluate(()=>{const s=__fixture.s();Object.assign(s,{day:3,stage2:'d3day',level:1,y:2.96,x:-2,z:-1.3});Object.assign(s.d2.marta,{here:true,level:1,y:2.96,x:-1.32,z:-1.95,greeted:true});});
  await p.getByRole('button',{name:'Promluvit s Martou',exact:true}).click({timeout:15000});
  await p.waitForFunction(()=>D2UI.speech()?.speaker==='Marta'&&!document.querySelector('#dialogue-world').hidden,null,{timeout:15000});
  const before=await p.locator('#dialogue-world').boundingBox();assert.ok((await p.locator('#dialogue-world').innerText()).includes('Marta:'));await p.screenshot({path:E.shot('dialogue-actual-marta.png')});
  await p.locator('#camera-right').click();await p.waitForFunction(({x,y})=>{const r=document.querySelector('#dialogue-world').getBoundingClientRect();return Math.abs(r.x-x)>1||Math.abs(r.y-y)>1},before,{timeout:15000});
  await p.screenshot({path:E.shot('dialogue-actual-camera.png')});
  // End the conversation as fixture setup so the designer entry is available while its last speech persists.
  await p.evaluate(()=>{__fixture.s().d2.talking=false;document.querySelector('#left-hud').scrollTop=9999;});
  await p.getByRole('button',{name:'Navrhnout plošinu',exact:true}).click({timeout:15000});
  await p.waitForFunction(()=>korunariDesigner().open,null,{timeout:10000});
  await p.waitForTimeout(500);
  const state=await p.evaluate(()=>{const w=document.querySelector('#dialogue-world'),f=document.querySelector('#d2say'),r=f.getBoundingClientRect(),c=getComputedStyle(f);return {world:!w.hidden,footerVisible:!f.hidden&&c.visibility!=='hidden'&&Number(c.opacity)>0,footerText:f.textContent,live:f.getAttribute('aria-live'),rect:r.toJSON(),width:innerWidth,height:innerHeight};});
  await p.screenshot({path:E.shot('dialogue-actual-editor.png')});console.log('editor',state);
  assert.equal(state.world,false,'world speech must not cover editor');assert.ok(state.footerVisible,'accessible footer fallback must remain visible');assert.ok(state.footerText.includes('Marta:'));assert.equal(state.live,'polite');assert.ok(state.rect.top>=0&&state.rect.bottom<=state.height);
  const overlap=await p.evaluate(()=>{const a=document.querySelector('#d2say').getBoundingClientRect();return [...document.querySelectorAll('#designer button')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height&&r.left<a.right&&r.right>a.left&&r.top<a.bottom&&r.bottom>a.top}).map(e=>e.textContent)});assert.deepEqual(overlap,[],'speech must not cover designer controls');
  assert.deepEqual(errors,[]);console.log('PASS actual Marta, camera and editor fallback');
 } finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
