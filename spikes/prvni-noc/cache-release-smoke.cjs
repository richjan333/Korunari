'use strict';
const assert=require('node:assert/strict');const {chromium}=require(process.env.PW||'playwright'),E=require('./smoke-env.cjs');
(async()=>{await E.verify(['index.html','campaign.js']);const browser=await require('./smoke-launch.cjs')(chromium);try{
 const context=await browser.newContext(),p=await context.newPage();await p.goto(new URL('chata.html',E.base).href);
 const key='cache-test-save-sentinel',asset=new URL('campaign.js?v=playtest-20261228',E.base).href,old=new URL('campaign.js?v=stage-marta-20261227',E.base).href;
 await p.evaluate(async ({key,old})=>{localStorage.setItem(key,'preserve');const c=await caches.open('korunari-v9');await c.put(old,new Response('OLD VERSION'));const reg=await navigator.serviceWorker.register('/sw.js',{scope:'/'});await reg.update();await navigator.serviceWorker.ready;}, {key,old});
 await p.reload();await p.waitForFunction(()=>!!navigator.serviceWorker.controller);assert.ok((await p.evaluate(()=>caches.keys())).includes('korunari-v9'));
 assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),'preserve');
 const network=await p.evaluate(async u=>(await fetch(u)).text(),asset);assert.ok(network.includes('logPiles'));
 await p.waitForFunction(async u=>!!(await (await caches.open('korunari-v12')).match(u)),asset);
 // Reintroduce a stale response deliberately; it must not be used for any other version.
 await p.evaluate(async u=>{await (await caches.open('korunari-v9')).put(u,new Response('OLD VERSION'));},old);
 await context.setOffline(true);
 assert.equal(await p.evaluate(async u=>(await fetch(u)).text(),asset),network);
 assert.equal(await p.evaluate(async u=>{try{await fetch(u);return 'unexpected response'}catch{return 'network error'}},new URL('campaign.js?v=uncached',E.base).href),'network error');
 assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),'preserve');console.log('PASS active service worker: version-isolated offline cache and preserved storage');await context.close();
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
