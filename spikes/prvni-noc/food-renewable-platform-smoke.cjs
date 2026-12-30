'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 const p=await browser.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();await route.fulfill({response:res,body:src.replace('window.secondDay=','window.__food=()=>({s,foodWorkContext,memberUpdate,openDialog});window.secondDay=')});});
 await p.goto('http://127.0.0.1:18743/spikes/prvni-noc/?den=5&rychle=1');await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:90000});
 const r=await p.evaluate(()=>{const {s,foodWorkContext}=__food(),d=s.d2;Object.assign(d,{garden:false,shelf1:true,clock:0});const m={id:'lenka',level:0,x:0,y:0,z:0};Community.ensure(s).members=[m];const ctx=foodWorkContext(m),out={};for(const job of ['hunt','gather']){const t=ctx.select(s,m,job);out[job]={target:t};if(t){out[job].cargo=ctx.take(s,m,t,job);out[job].again=ctx.take(s,m,t,job);out[job].deposited=ctx.deposit(s,m,out[job].cargo,{id:'shelf1',level:1});}}out.store=d.store?.shelf1;return out;});
 assert.equal(r.hunt.target?.id,'forest-game');assert.deepEqual(r.hunt.cargo,{item:'maso',count:1});assert.equal(r.hunt.again,null);assert.equal(r.hunt.deposited,true);
 assert.equal(r.gather.target?.id,'brook-roots');assert.deepEqual(r.gather.cargo,{item:'korinky',count:1});assert.equal(r.gather.again,null);assert.equal(r.gather.deposited,true);assert.equal(r.store.maso,1);assert.equal(r.store.korinky,1);assert.deepEqual(errors,[]);console.log('PASS renewable sources and real shelf inventory');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
