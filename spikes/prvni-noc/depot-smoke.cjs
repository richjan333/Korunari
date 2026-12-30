// Kapitola „Ticho ve skladu“ v Chromiu (desktop): horečka → cesta klávesami k okraji mapy → omyl → druhý pokus s Otou a světlem → léky → ošetřovna → epilog → save/load.
// FIXTURE: hra po třetím hlasu, lidé a materiál od přípravku, rána dělá přípravek; akce jdou skutečnými tlačítky.
// Použití: node depot-smoke.cjs URL   (SHOTS=složka pro snímky)
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 const p=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];p.on('pageerror',e=>errors.push(e.stack||e.message));
 await p.route(/\/platform\.js\?/,async r=>{const res=await r.fetch(),src=await res.text();await r.fulfill({response:res,body:src.replace('window.secondDay=','window.__s=()=>s;window.secondDay=')});});
 const url=new URL(process.argv[2]||'http://127.0.0.1:19580/spikes/prvni-noc/');url.searchParams.set('den','5');await p.goto(url.href);
 await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
 const shot=async k=>{if(process.env.SHOTS){await p.waitForTimeout(350);await p.screenshot({path:`${process.env.SHOTS}/depot-${k}.png`});}};
 const st=()=>p.evaluate(()=>JSON.parse(JSON.stringify(__s().d2.depot||null))),L=await p.evaluate(()=>Depot.labels),dlg=p.locator('#community-dialog');
 // Pod zátěží se seznam akcí může překreslit pod kurzorem: klik platí i tehdy, když už se stav změnil.
 const act=async(name,done)=>{for(let k=0;k<3;k++){const b=p.getByRole('button',{name,exact:typeof name==='string'}).first();await b.click({timeout:5000}).catch(()=>{});await p.waitForTimeout(120);if(await done())return;}
  throw new Error(`Akce ${name} nezabrala: `+await p.evaluate(()=>[...document.querySelectorAll('#commands button,#community-dialog button')].map(b=>b.textContent).join(' | ')));};
 const title=t=>async()=>await dlg.isVisible()&&(await dlg.locator('h2').first().innerText())===t;
 const close=()=>dlg.getByRole('button',{name:'Zavřít',exact:true}).click();
 const put=at=>p.evaluate(([x,y,z,level])=>{const s=__s();Object.assign(s,{x,y,z,level,climbing:0,down:0,upperClimb:null,bridgeWalk:null});s.d2.rats=[];s.d2.zombies=[];},at);
 const walk=async([x,,z])=>{let held=[];const set=async k=>{for(const q of held)if(!k.includes(q))await p.keyboard.up(q);for(const q of k)if(!held.includes(q))await p.keyboard.down(q);held=k;};
  for(let i=0;i<200;i++){const q=await p.evaluate(()=>{const s=__s();s.d2.rats=[];return [s.x,s.z];}),dx=x-q[0],dz=z-q[1];if(Math.hypot(dx,dz)<.6){await set([]);return true;}
   const a=.786*dx-.618*dz,b=.618*dx+.786*dz,n=Math.hypot(a,b),k=[];if(Math.abs(a)/n>.38)k.push(a>0?'KeyD':'KeyA');if(Math.abs(b)/n>.38)k.push(b>0?'KeyS':'KeyW');await set(k);await p.waitForTimeout(60);}
  await set([]);return false;};
 const morning=()=>p.evaluate(()=>{const s=__s();s.day++;s.stage2=`d${s.day}day`;Object.assign(s.d2,{clock:0,zombies:[],rats:[]});return Depot.morning(s)?.text||'';});
 await p.evaluate(()=>{const s=__s(),d=s.d2;s.day=30;s.stage2='d30day';d.clock=0;s.sytost=s.zdravi=100;Object.assign(d,{wheel:true,salvaged:true,shed:true,dynamo:true,barrel:true,collector:true,cans:true,job:null,queue:[]});
  Beacon.ensure(s);Object.assign(d.beacon,{stage:4,doneDay:11,seen:true});d.story={version:1,stage:4,stageDay:18,pact:'tools',giftDay:30,pending:null,seen:true};d.voice={version:1,stage:3,start:20,nightDay:30,antennas:[],wrong:[],missDay:null,tired:{},doneDay:29,seen:true};
  Community.ensure(s);const m=(id,x)=>({id,bed:null,joined:9,x,y:2.96,z:-1.1,level:1,heading:0,moving:false,pose:'idle',link:null});d.community.members=[m('ruzena',-2.2),m('ota',-3)];d.community.nextArrival=99;Object.assign(s.inv,{klady:1,prkna:0,hrebiky:0,plachty:0,soucastky:0,konzervy:0,brambory:0,pecene:1});});
 assert.match(await morning(),/Růžena má horečku.*Ota/);assert.equal(await p.evaluate(()=>Roles.active(__s(),'ruzena')),null);
 // K rozcestníku se dá od žebříku skutečně dojít.
 const road=await p.evaluate(()=>Depot.SITES.depotRoad);await put([-1.42,0,2.6,0]);assert.ok(await walk([5.5,0,2])&&await walk([10,0,1])&&await walk(road),'cesta k okraji: '+JSON.stringify(await p.evaluate(()=>[__s().x,__s().z])));await shot('cesta');
 await act(L.road,title('Cesta do skladu'));await shot('vybava');
 const before=await p.evaluate(()=>[__s().sytost,__s().d2.clock]);await act(/^Jídlo/,title('Vrata'));{const now=await p.evaluate(()=>[__s().sytost,__s().d2.clock,__s().inv.pecene]);assert.ok(before[0]-now[0]>9&&before[0]-now[0]<12);assert.ok(now[1]-before[1]>150);assert.equal(now[2],0);}
 await shot('vrata');const at=await p.evaluate(()=>[__s().x,__s().z]);await p.keyboard.down('KeyA');await p.waitForTimeout(300);await p.keyboard.up('KeyA');assert.deepEqual(await p.evaluate(()=>[__s().x,__s().z]),at,'na výpravě se po mapě nechodí');
 await act(/^Boční dvířka/,title('Ticho'));await shot('sklad');await act(/^Kancelář/,title('S prázdnou'));await shot('omyl');await close();assert.deepEqual((await st()).wrong,['office']);
 await morning();await put([road[0],0,road[2],0]);await act(L.road,title('Cesta do skladu'));await act(/^Světlo/,title('Vrata'));await act(/^Boční dvířka/,title('Ticho'));assert.ok(await dlg.getByRole('button',{name:/^Kancelář/}).isDisabled());
 await act(/^Ochoz/,async()=>(await st()).wrong.length===2);await act(/^Sklep/,title('Jedenáct čárek'));await shot('rozhodnuti');await act(/^Říct to osadě/,title('Zpátky z města'));await shot('navrat');await close();assert.equal((await st()).stage,2);
 for(let k=0;k<4&&(await st()).stage===2;k++){await p.evaluate(()=>{const s=__s(),a=Depot.actor(s);Object.assign(s,{x:a.x+.3,y:a.y,z:a.z,level:a.level||0,climbing:0,down:0,upperClimb:null});s.d2.rats=[];});await p.getByRole('button',{name:'Dát léky: Růžena'}).first().click({timeout:4000}).catch(()=>{});}
 assert.ok(await title('Horečka klesla')());await shot('leky');await close();assert.equal((await st()).stage,3);
 await p.evaluate(()=>Object.assign(__s().inv,{prkna:12,hrebiky:4,plachty:1}));const spot=await p.evaluate(()=>Depot.SITES.infirmary);
 for(let k=0;k<4&&(await st()).stage===3;k++){await put([spot[0],spot[1],spot[2],1]);await p.evaluate(()=>{const s=__s();s.inv.prkna=Math.max(6,s.inv.prkna);s.d2.job=null;});await p.getByRole('button',{name:L.build,exact:true}).first().click({timeout:4000}).catch(()=>{});}
 assert.ok(await title('Ticho ve skladu')());await shot('epilog');await close();assert.equal(await p.evaluate(()=>Depot.healRate(__s())),2);await shot('osetrovna');
 await put([-1.42,0,4.2,0]);await shot('osetrovna-zdola');
 const saved=JSON.stringify(await st());await p.getByRole('button',{name:'Nastavení',exact:true}).click();await p.getByRole('button',{name:'Uložit hru',exact:true}).click();
 await p.reload();await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});await p.getByRole('button',{name:'Nastavení',exact:true}).click();await p.getByRole('button',{name:'Načíst hru',exact:true}).click();
 await p.getByRole('status').filter({hasText:'Hra načtena'}).waitFor();assert.equal(JSON.stringify(await st()),saved);
 const m0=await p.evaluate(()=>Community.moodOf(__s(),'ota'));await morning();await morning();assert.match(await morning(),/dýchá líp/);assert.equal(await p.evaluate(()=>Community.moodOf(__s(),'ota')),Math.min(100,m0+12));
 assert.deepEqual(errors,[]);console.log('PASS ticho ve skladu: horečka, cesta, výbava, omyl, světlo, Ota, léky, ošetřovna, epilog, save/load');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
