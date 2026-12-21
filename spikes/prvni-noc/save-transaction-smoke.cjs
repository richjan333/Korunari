'use strict';
// Isolated browser contexts; only synthetic localStorage. Actual settings clicks and running game loop.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{for(const mobile of [false,true]){
 const tag=mobile?'mobile':'desktop',ctx=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile}),p=await ctx.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.route(/\/platform\.js\?/,async r=>{const res=await r.fetch(),src=await res.text();assert.ok(src.includes('window.secondDay='));await r.fulfill({response:res,body:src.replace('window.secondDay=','window.__tx={s:()=>s,morning:()=>morning3,setMorning:v=>{morning3=v;}};window.secondDay=')});});
 const url=new URL(process.argv[2]||'http://127.0.0.1:18161/spikes/prvni-noc/');url.searchParams.set('den','5');url.searchParams.set('rychle','1');
 await p.goto(url.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:90000});
 const tap=l=>mobile?l.tap({timeout:15000}):l.click({timeout:15000});await tap(p.locator('#gear'));await tap(p.locator('#saveGame'));assert.match(await p.locator('#saveStatus').innerText(),/uložena/i);
 const key='korunari.prvniNoc.save',good=await p.evaluate(k=>localStorage.getItem(k),key);assert.ok(good);
 // The saved fixture is synthetic. Preserve a different live identity/inventory to catch partial replacement.
 await p.evaluate(([key,good])=>{const v=JSON.parse(good);v.state.inv.prkna=999;v.state.d2.furnishing={stock:{},items:17,serial:0};localStorage.setItem(key,JSON.stringify(v));__tx.s().inv.prkna=13;window.__before={s:__tx.s(),inv:__tx.s().inv,prkna:13,morning:__tx.morning(),raw:localStorage.getItem(key)};},[key,good]);
 await tap(p.locator('#loadGame'));
 const result=await p.evaluate(key=>({same:__tx.s()===__before.s,invSame:__tx.s().inv===__before.inv,prkna:__tx.s().inv.prkna,morning:__tx.morning()===__before.morning,bytes:localStorage.getItem(key)===__before.raw,status:document.querySelector('#saveStatus').textContent}),key);
 console.log(tag,'invalid-manual',JSON.stringify(result),'pageerrors',JSON.stringify(errors));
 assert.ok(result.same&&result.invSame&&result.prkna===13&&result.morning&&result.bytes,'neplatný save nesmí změnit živý stav ani bajty');assert.match(result.status,/nelze|poškozen|nepoved|chyba/i);assert.deepEqual(errors,[]);
 await p.evaluate(([key,good])=>localStorage.setItem(key,good),[key,good]);await tap(p.locator('#loadGame'));assert.match(await p.locator('#saveStatus').innerText(),/Hra načtena/i);assert.notEqual(await p.evaluate(()=>__tx.s().inv.prkna),13);
 // A valid active state with corrupted morning snapshot must also be rejected.
 await p.evaluate(([key,good])=>{const v=JSON.parse(good);v.morning3.d2.furnishing={stock:{},items:[null],serial:0};localStorage.setItem(key,JSON.stringify(v));window.__before={s:__tx.s(),morning:__tx.morning(),raw:localStorage.getItem(key)};},[key,good]);
 await tap(p.locator('#loadGame'));let check=await p.evaluate(key=>({same:__tx.s()===__before.s,morning:__tx.morning()===__before.morning,bytes:localStorage.getItem(key)===__before.raw,status:document.querySelector('#saveStatus').textContent}),key);assert.ok(check.same&&check.morning&&check.bytes,JSON.stringify(check));assert.match(check.status,/nelze/i);
 // A late exception after C.migrate must roll back shared fixture destinations too.
 await p.evaluate(([key,good])=>{const v=JSON.parse(good);v.morning3=null;v.state.d2.fixtures={saw:{at:[-1,-1]}};localStorage.setItem(key,JSON.stringify(v));window.__before={s:__tx.s(),morning:__tx.morning(),raw:localStorage.getItem(key),sites:JSON.stringify(Campaign.sites)};window.__wiresMigrate=Wires.migrate;Wires.migrate=()=>{window.__lateSawChanged=JSON.stringify(Campaign.sites)!==__before.sites;throw new Error('test late migration');};},[key,good]);
 await tap(p.locator('#loadGame'));check=await p.evaluate(key=>({same:__tx.s()===__before.s,morning:__tx.morning()===__before.morning,bytes:localStorage.getItem(key)===__before.raw,sites:JSON.stringify(Campaign.sites)===__before.sites,changed:window.__lateSawChanged,status:document.querySelector('#saveStatus').textContent}),key);assert.ok(check.same&&check.morning&&check.bytes&&check.sites&&check.changed,JSON.stringify(check));assert.match(check.status,/nelze/i);await p.evaluate(()=>{Wires.migrate=window.__wiresMigrate;});
 // Real autosave UI handler, with a synthetically populated isolated slot.
 const autoKey='korunari.prvniNoc.autosave';await p.evaluate(([autoKey,good])=>{const v=JSON.parse(good);localStorage.setItem(autoKey,JSON.stringify({savedAt:1,payload:v}));},[autoKey,good]);await tap(p.locator('#saveGame'));assert.equal(await p.locator('#loadAuto').isDisabled(),false);
 await p.evaluate(([autoKey,good])=>{const v=JSON.parse(good);v.state.d2.furnishing='invalid';localStorage.setItem(autoKey,JSON.stringify({savedAt:1,payload:v}));window.__before={s:__tx.s(),morning:__tx.morning(),raw:localStorage.getItem(autoKey)};},[autoKey,good]);await tap(p.locator('#loadAuto'));check=await p.evaluate(k=>({same:__tx.s()===__before.s,morning:__tx.morning()===__before.morning,bytes:localStorage.getItem(k)===__before.raw,status:document.querySelector('#saveStatus').textContent}),autoKey);assert.ok(check.same&&check.morning&&check.bytes,JSON.stringify(check));assert.match(check.status,/nelze/i);
 await p.evaluate(([autoKey,good])=>localStorage.setItem(autoKey,JSON.stringify({savedAt:1,payload:JSON.parse(good)})),[autoKey,good]);await tap(p.locator('#loadAuto'));assert.match(await p.locator('#saveStatus').innerText(),/Autosave načten/i);
 // Malformed JSON present at page startup must not be hidden as an empty slot.
 await p.evaluate(k=>localStorage.setItem(k,'{"broken":'),key);await p.reload();await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:90000});await tap(p.locator('#gear'));
 assert.equal(await p.locator('#loadGame').isDisabled(),false,'poškozený slot musí být možné zkusit načíst');await tap(p.locator('#loadGame'));assert.match(await p.locator('#saveStatus').innerText(),/poškozen/i);assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),'{"broken":');
 await p.evaluate(([key,good])=>localStorage.setItem(key,good),[key,good]);await tap(p.locator('#loadGame'));assert.match(await p.locator('#saveStatus').innerText(),/Hra načtena/i);
 await p.evaluate(k=>localStorage.setItem(k,'{"broken":'),autoKey);await p.reload();await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:90000});await tap(p.locator('#gear'));assert.equal(await p.locator('#loadAuto').isDisabled(),false);await tap(p.locator('#loadAuto'));assert.match(await p.locator('#saveStatus').innerText(),/poškozen/i);assert.equal(await p.evaluate(k=>localStorage.getItem(k),autoKey),'{"broken":');
 await tap(p.locator('#settingsClose'));
 const t0=await p.evaluate(()=>__tx.s().time);await p.waitForTimeout(1000);assert.ok(await p.evaluate(t=>__tx.s().time>t,t0),'herní smyčka pokračuje');
 // Rollback runs from the real frame loop after the death countdown; corrupted JSON must not replace the live state.
 await p.evaluate(()=>{__tx.setMorning('{');__tx.s().d2dead=.1;window.__deadState=__tx.s();window.__deadInv=__tx.s().inv;window.__manualBytes=localStorage.getItem('korunari.prvniNoc.save');});
 await p.waitForFunction(()=>/Ranní pozici nelze obnovit/.test(document.querySelector('#saveStatus').textContent),null,{timeout:10000});
 check=await p.evaluate(()=>({same:__tx.s()===__deadState,inv:__tx.s().inv===__deadInv,bytes:localStorage.getItem('korunari.prvniNoc.save')===__manualBytes,status:document.querySelector('#saveStatus').textContent}));assert.ok(check.same&&check.inv&&check.bytes,JSON.stringify(check));
 await tap(p.locator('#gear'));await p.evaluate(([key,good])=>localStorage.setItem(key,good),[key,good]);await tap(p.locator('#loadGame'));assert.match(await p.locator('#saveStatus').innerText(),/Hra načtena/i);await tap(p.locator('#settingsClose'));
 // A valid morning snapshot is restored without re-running migrators and refunds.
 await p.evaluate(()=>{window.__rollbackCalls=0;window.__oldWires=Wires.migrate;Wires.migrate=(...a)=>{window.__rollbackCalls++;return window.__oldWires(...a);};window.__preRollback=__tx.s();__tx.s().inv.prkna=123;__tx.s().d2dead=.1;});
 await p.waitForFunction(()=>__tx.s()!==window.__preRollback,null,{timeout:10000});check=await p.evaluate(()=>({prkna:__tx.s().inv.prkna,calls:__rollbackCalls,hunger:__tx.s().sytost}));assert.notEqual(check.prkna,123);assert.equal(check.calls,0);assert.ok(check.hunger>=60);await p.evaluate(()=>{Wires.migrate=__oldWires;});assert.deepEqual(errors,[]);
 console.log('PASS',tag);await ctx.close();
 }}finally{await browser.close();}})().catch(e=>{console.error('FAIL',e);process.exitCode=1;});
