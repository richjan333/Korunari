// Východní les: hráč KLÁVESAMI dojde z plošiny na každé ze čtyř nových míst, použije ho a vrátí se až k žebříku; hranice světa a kmeny ho zastaví; uložená hra stav drží.
// FIXTURE: start ?den=5, krysy a zdraví se průběžně uklízejí, Marta vypnutá. Pohyb výhradně klávesami W/A/S/D.   PW=… CHROME=… SHOTS=složka node forest-walk-smoke.cjs URL
const assert=require('node:assert/strict'),fs=require('node:fs');const {chromium}=require(process.env.PW||'playwright');const SHOTS=process.env.SHOTS;if(SHOTS)fs.mkdirSync(SHOTS,{recursive:true});
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 const p=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon|404/.test(m.text()))errors.push(m.text().slice(0,300));});
 await p.route(/\/platform\.js\?/,async r=>{const res=await r.fetch(),src=await res.text();await r.fulfill({response:res,body:src.replace('window.secondDay=','window.__t={s:()=>s,art};window.secondDay=')});});
 const u=new URL(process.argv[2]||'http://127.0.0.1:19545/spikes/prvni-noc/');u.searchParams.set('den','5');
 const open=async()=>{await p.goto(u.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:90000});await p.evaluate(()=>{setInterval(()=>{const s=__t.s();if(s.d2){s.d2.rats.length=0;s.d2.zombies.length=0;s.d2.marta.here=false;s.zdravi=100;}},100);});};
 await open();const read=()=>p.evaluate(()=>{const s=__t.s();return {x:s.x,z:s.z,level:s.level,syt:s.sytost,inv:{...s.inv},les:{...(s.d2.les||{})}};});
 // Klávesy se přepínají přímo na stránce po snímcích podle směru k bodu (jen události kláves, žádný zápis polohy).
 const walk=(x,z,r=.6,ms=22000)=>p.evaluate(([gx,gz,r,ms])=>new Promise(done=>{const held=new Set(),t0=performance.now(),set=(c,on)=>{if(on===held.has(c))return;on?held.add(c):held.delete(c);window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code:c,key:c,bubbles:true}));};
  const step=()=>{const s=__t.s(),ax=gx-s.x,az=gz-s.z,n=Math.hypot(ax,az),end=n<r?'ok':performance.now()-t0>ms?'timeout':0;const dx=end?0:(.786*ax-.618*az)/n,dz=end?0:(.618*ax+.786*az)/n;set('KeyD',dx>.38);set('KeyA',dx<-.38);set('KeyS',dz>.38);set('KeyW',dz<-.38);if(end)done([end,+s.x.toFixed(2),+s.z.toFixed(2)]);else requestAnimationFrame(step);};step();}),[x,z,r,ms]);
 const path=async(pts,name)=>{for(const [x,z] of pts){const r=await walk(x,z);assert.equal(r[0],'ok',`${name}: zasekl jsem se u ${r[1]},${r[2]} cestou na ${x},${z}`);}};
 const btn=n=>p.getByRole('button',{name:n,exact:true}),F=await p.evaluate(()=>({forest:Scrap.FOREST,trails:ForestLayout.TRAILS.map(t=>t[0]),world:ForestLayout.WORLD})),pos=Object.fromEntries(F.forest.map(x=>[x.id,[x.pos[0],x.pos[2]]]));
 if((await read()).level===1){await walk(-1.42,-.95,.4);await btn('Slézt dolů').click();await p.waitForFunction(()=>__t.s().level===0&&!__t.s().climbing,null,{timeout:15000});}
 // nabídka cesty míří na nové místo
 const opts=await p.evaluate(()=>[...document.querySelectorAll('#campaign-goal option')].map(o=>o.textContent).filter(t=>/Východní les/.test(t)));assert.equal(opts.length,4);
 await p.evaluate(()=>{__t.s().sytost=80;});
 const START=[[-1.4,3],[2.5,8],[6,13],[10,16],...F.trails[0].slice(0,5)],back=a=>[...a].reverse();
 const use=async(id)=>{const x=F.forest.find(q=>q.id===id),b=await read();await btn(x.verb).click({timeout:8000});await p.waitForFunction(i=>__t.s().d2.les?.[i]===5,id,{timeout:5000});const n=await read();for(const [k,v] of Object.entries(x.loot))assert.equal((n.inv[k]||0)-(b.inv[k]||0),v,`${id} ${k}`);assert.ok(n.syt-b.syt<=(x.eat||0)-x.hunger+.01&&n.syt-b.syt>(x.eat||0)-x.hunger-2,`${id} sytost ${n.syt-b.syt}`);await p.waitForTimeout(300);assert.equal(await btn(x.verb).count(),0,id+': podruhé nic');if(SHOTS)await p.screenshot({path:`${SHOTS}/les-${id}.png`});console.log('místo',id,'hotovo',JSON.stringify([n.x.toFixed(1),n.z.toFixed(1)]));};
 const t0=Date.now();
 await path(START,'na mýtinu');await path([pos.boruvky],'boruvky');await use('boruvky');
 await path([...back(F.trails[2]).slice(1),pos.autobus],'autobus');await use('autobus');
 // zeď autobusu: přímo na sever neprojde
 const bus=await walk(36.8,-7,.5,2500);assert.equal(bus[0],'timeout','autobusem se neprochází');
 await path([[35.8,.6],...F.trails[2],...F.trails[0].slice(5,7),pos.posed],'posed');await use('posed');
 // východní hranice světa
 const edge=await walk(60,24,.5,5000);assert.equal(edge[0],'timeout');assert.ok(edge[1]<=F.world[2]+.001,'hranice '+edge);
 await path([pos.posed,...F.trails[1].slice(1,5),pos.koryto],'koryto');await use('koryto');
 await path([...F.trails[1].slice(4)],'zpět k potoku');await path([...back(F.trails[1]).slice(3,-1),F.trails[1][0],...back(F.trails[0]).slice(1),[10,16],[6,13],[2.5,8],[-1.42,1.9]],'domů');
 const inv=(await read()).inv;await p.locator('#gear').click();await p.locator('#saveGame').click();await open();await p.locator('#gear').click();await p.locator('#loadGame').click();await p.waitForFunction(()=>__t.s().d2.les?.koryto===5,null,{timeout:8000});const l=await read();assert.deepEqual(Object.keys(l.les).sort(),['autobus','boruvky','koryto','posed']);assert.equal(l.inv.klady,inv.klady);
 assert.deepEqual(errors,[]);console.log('OK čtyři místa klávesami tam a zpět, hranice, autobus, uložení;',Math.round((Date.now()-t0)/1000),'s');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
