'use strict';
// FIXTURE: den 4, obě plošiny a zdroje, hráč přemístěn ke vstupu; stavba a přechody přes UI.
const assert=require('node:assert/strict'),{chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{for(const mobile of [false,true]){
 const ctx=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile}),p=await ctx.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));await p.route(/\/platform\.js\?/,async route=>{const r=await route.fetch(),body=await r.text();await route.fulfill({response:r,body:body.replace('window.secondDay=','window.__t={s:()=>s,art:()=>art};window.secondDay=')});});
 await p.route(/\/forest\.js\?/,async route=>{const r=await route.fetch(),body=await r.text();await route.fulfill({response:r,body:body.replace('return {setDesignerZones','window.__scene=scene;window.__cam=cam;return {setDesignerZones')});});
 const url=new URL(process.argv[2]||'http://127.0.0.1:18161/spikes/prvni-noc/');url.searchParams.set('den','4');url.searchParams.set('rychle','1');await p.goto(url.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
 await p.evaluate(()=>{let s=__t.s();Object.assign(s.d2,{deck2:true,bridgeEast:true,gardenDeck:true,clock:8});Object.assign(s.inv,{prkna:20,hrebiky:10});Object.assign(s,{level:2,x:LongBridge.A[0]+.618*.95,y:LongBridge.A[1],z:LongBridge.A[2]+.786*.95,sytost:100,zdravi:100});});
 const tap=async l=>mobile?l.tap({timeout:8000}):l.click({timeout:8000}),action=async n=>tap(p.getByRole('button',{name:n,exact:typeof n==='string'}));
 const start=await p.evaluate(()=>[__t.s().x,__t.s().z]);await p.keyboard.down('KeyW');try{await p.getByRole('button',{name:/Postavit lávku k zahradě/}).waitFor({state:'visible',timeout:15000});}finally{await p.keyboard.up('KeyW');}const end=await p.evaluate(()=>[__t.s().x,__t.s().z]);assert.ok(Math.hypot(end[0]-start[0],end[1]-start[1])>.1,'hráč ke vstupu skutečně došel klávesnicí');
 await action(/Postavit lávku k zahradě/);await p.waitForFunction(()=>!!__t.s().d2.longBridge);let stock=await p.evaluate(()=>({...__t.s().inv}));assert.equal(stock.prkna,20-Math.ceil((await p.evaluate(()=>LongBridge.LENGTH))/2));
 if(process.env.SHOTS)await p.screenshot({path:`${process.env.SHOTS}/long-postavena-${mobile?'mobil':'desktop'}.png`});
 // Přechod je volná chůze po lávce (bridge-walk.js; tlačítka „Přejít lávkou…“ už neexistují): FIXTURE = hráč 0,5 m před vstupem na ose lávky, dál drží klávesy / dotyk ve směru lávky.
 const cross=async(fromKey,toKey,goal)=>{const dir=await p.evaluate(([f,t])=>{const A=LongBridge[f],B=LongBridge[t],n=Math.hypot(B[0]-A[0],B[2]-A[2]);Object.assign(__t.s(),{x:A[0]-(B[0]-A[0])/n*.5,y:A[1],z:A[2]-(B[2]-A[2])/n*.5,level:f==='A'?2:6,climbing:0,upperClimb:null});return [(B[0]-A[0])/n,(B[2]-A[2])/n];},[fromKey,toKey]),sx=.786*dir[0]-.618*dir[1],sy=.618*dir[0]+.786*dir[1],keys=[];await p.waitForTimeout(300);
  const c=mobile?await p.context().newCDPSession(p):null;
  if(mobile){await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:170,y:320}]});await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:170+Math.round(52*sx),y:320+Math.round(52*sy)}]});}
  else{if(Math.abs(sx)>.36)keys.push(sx>0?'ArrowRight':'ArrowLeft');if(Math.abs(sy)>.36)keys.push(sy>0?'ArrowDown':'ArrowUp');for(const k of keys)await p.keyboard.down(k);}
  try{await p.waitForFunction(g=>__t.s().level===g&&!__t.s().upperClimb&&!__t.s().bridgeWalk,goal,{timeout:60000});}finally{if(mobile)await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});for(const k of keys)await p.keyboard.up(k);}};
 await cross('A','B',6);await cross('B','A',2);
 await tap(p.locator('#gear'));await tap(p.locator('#saveGame'));await tap(p.locator('#settingsClose'));await p.evaluate(()=>{__t.s().d2.longBridge=null;});await tap(p.locator('#gear'));await tap(p.locator('#loadGame'));await p.waitForFunction(()=>!!__t.s().d2.longBridge);await tap(p.locator('#settingsClose'));
 await action('Rozebrat lávku k zahradě');await p.waitForFunction(()=>!__t.s().d2.longBridge);assert.deepEqual(errors,[]);console.log('PASS',mobile?'mobil':'desktop','stavba a oba přechody');await ctx.close();
 }}finally{await browser.close()}})().catch(e=>{console.error('FAIL',e);process.exitCode=1;});
