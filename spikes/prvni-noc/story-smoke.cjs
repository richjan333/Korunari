// Kapitola „Pětka z autobusu“ v Chromiu (desktop): vysílačka → hovor → balík → dohoda → epilog → dar sousedů → save/load.
// FIXTURE: 12. den po signálním světle, materiál v batohu, přesuny a rána dělá přípravek; akce jdou skutečnými tlačítky.
// Použití: node story-smoke.cjs URL   (SHOTS=složka pro snímky)
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 const p=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];p.on('pageerror',e=>errors.push(e.stack||e.message));
 await p.route(/\/platform\.js\?/,async r=>{const res=await r.fetch(),src=await res.text();await r.fulfill({response:res,body:src.replace('window.secondDay=',require('./smoke-world.js')+'window.secondDay=')});});
 const url=new URL(process.argv[2]||'http://127.0.0.1:19470/spikes/prvni-noc/');url.searchParams.set('den','5');await p.goto(url.href);
 await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
 const shot=async k=>{if(process.env.SHOTS){await p.waitForTimeout(900);await p.screenshot({path:`${process.env.SHOTS}/story-${k}.png`});}};
 const stage=()=>p.evaluate(()=>__s().d2.story?.stage||0),L=await p.evaluate(()=>Story.labels);
 const act=async name=>{const before=await p.evaluate(()=>JSON.stringify(__s().d2.story)),b=p.getByRole('button',{name,exact:true});
  try{await b.click({timeout:6000});}catch(e){if(await p.evaluate(()=>JSON.stringify(__s().d2.story))===before)throw new Error(`Chybí akce ${name}: `+await p.evaluate(()=>[...document.querySelectorAll('#commands button')].map(b=>b.textContent).join(' | ')));}};
 const close=async()=>{await p.getByRole('button',{name:'Zavřít',exact:true}).first().click();};
 const go=site=>p.evaluate(k=>{const s=__s(),[x,y,z]=Campaign.sites[k];Object.assign(s,{x,y,z:k==='storyRadio'?z:z-.1,level:y>1?WorldWalk.levelAt(s,[x,y,z]):0,climbing:0,down:0,wlink:null});s.d2.rats=[];},site);
 await p.evaluate(()=>{const s=__s(),d=s.d2;s.day=12;s.stage2='d12day';d.clock=0;s.sytost=s.zdravi=100;Object.assign(d,{wheel:true,shed:true,dynamo:true,barrel:true,collector:true,cans:true,job:null,queue:[]});
  d.radio={stage:2,heard:true,table:tw.place('table')};d.wires=[{id:'w1',a:'wheel',b:'radio',len:13,cost:13}];Community.ensure(s).foodServed={marta:12};Beacon.ensure(s);Object.assign(d.beacon,{stage:4,doneDay:11,seen:true});Object.assign(s.inv,{soucastky:3,prkna:14,kabel:5,plachty:1,brambory:6,konzervy:0});});
 await p.waitForTimeout(300); await go('storyRadio');assert.equal(await p.evaluate(()=>Campaign.next(__s()).key),'storyRadio');
 await act(L.radio);assert.equal(await stage(),1);await close();await shot('vysilacka');
 await act(L.call);assert.equal(await stage(),2);await p.getByRole('heading',{name:'Hlas ve vysílačce'}).waitFor();await shot('hovor');await close();
 await go('storyDrop');await act(L.parcel);assert.equal(await stage(),3);await close();await shot('balik');
 await p.evaluate(()=>{const s=__s();s.day++;s.stage2='d13day';s.d2.clock=0;Story.morning(s);});
 await p.evaluate(()=>{__s().inv.prkna=14;});await go('storyRadio');await act(L.tools);assert.equal(await stage(),4);await p.getByRole('heading',{name:'Pětka z autobusu'}).waitFor();await shot('epilog');await close();
 await p.evaluate(()=>{const s=__s();s.day+=3;s.stage2=`d${s.day}day`;s.d2.clock=0;Story.morning(s);});assert.equal(await p.evaluate(()=>__s().d2.story.pending),true);
 await go('storyDrop');const parts=await p.evaluate(()=>__s().inv.soucastky);await act('Vzít balík od sousedů');assert.equal(await p.evaluate(()=>__s().inv.soucastky),parts+2);
 const saved=await p.evaluate(()=>JSON.stringify(__s().d2.story));await act('Nastavení').catch(()=>{});await p.getByRole('button',{name:'Uložit hru',exact:true}).click();
 await p.reload();await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});await p.getByRole('button',{name:'Nastavení',exact:true}).click();await p.getByRole('button',{name:'Načíst hru',exact:true}).click();
 await p.getByRole('status').filter({hasText:'Hra načtena'}).waitFor();assert.equal(await p.evaluate(()=>JSON.stringify(__s().d2.story)),saved);
 assert.deepEqual(errors,[]);console.log('PASS příběh: vysílačka, hovor, balík, dohoda, epilog, dar, save/load');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
