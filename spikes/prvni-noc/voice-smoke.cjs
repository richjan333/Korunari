// Kapitola „Třetí hlas“ v Chromiu (desktop): noc s čísly → zápis → tři antény → špatný a správný směr → epilog → save/load → předpověď.
// FIXTURE: hra po dohodě s Liborem, materiál v batohu, přesuny a rána dělá přípravek; akce jdou skutečnými tlačítky.
// Použití: node voice-smoke.cjs URL   (SHOTS=složka pro snímky)
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 const p=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];p.on('pageerror',e=>errors.push(e.stack||e.message));
 await p.route(/\/platform\.js\?/,async r=>{const res=await r.fetch(),src=await res.text();await r.fulfill({response:res,body:src.replace('window.secondDay=',require('./smoke-world.js')+'window.secondDay=')});});
 const url=new URL(process.argv[2]||'http://127.0.0.1:19560/spikes/prvni-noc/');url.searchParams.set('den','5');await p.goto(url.href);
 await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
 const shot=async k=>{if(process.env.SHOTS){await p.waitForTimeout(900);await p.screenshot({path:`${process.env.SHOTS}/voice-${k}.png`});}};
 const voice=()=>p.evaluate(()=>JSON.parse(JSON.stringify(__s().d2.voice||null))),L=await p.evaluate(()=>Voice.labels);
 const act=async name=>{const before=JSON.stringify(await voice()),b=p.getByRole('button',{name,exact:typeof name==='string'}).first();
  try{await b.click({timeout:6000});}catch(e){if(JSON.stringify(await voice())===before)throw new Error(`Chybí akce ${name}: `+await p.evaluate(()=>[...document.querySelectorAll('#commands button')].map(b=>b.textContent).join(' | ')));}};
 const close=()=>p.getByRole('button',{name:'Zavřít',exact:true}).first().click();
 const put=at=>p.evaluate(([x,y,z,level])=>{const s=__s();Object.assign(s,{x,y,z,level,climbing:0,down:0,wlink:null});s.d2.rats=[];s.d2.zombies=[];},at);
 const radio=async()=>{await p.waitForTimeout(200);await put(await p.evaluate(()=>{const q=Campaign.sites.storyRadio;return [...q,WorldWalk.levelAt(__s(),q)];}));};
 const walk=async([x,,z])=>{let held=[];const set=async k=>{for(const q of held)if(!k.includes(q))await p.keyboard.up(q);for(const q of k)if(!held.includes(q))await p.keyboard.down(q);held=k;};
  for(let i=0;i<150;i++){const q=await p.evaluate(()=>{const s=__s();s.d2.rats=[];return [s.x,s.z];}),dx=x-q[0],dz=z-q[1];if(Math.hypot(dx,dz)<.5){await set([]);return true;}
   const a=.786*dx-.618*dz,b=.618*dx+.786*dz,n=Math.hypot(a,b),k=[];if(Math.abs(a)/n>.38)k.push(a>0?'KeyD':'KeyA');if(Math.abs(b)/n>.38)k.push(b>0?'KeyS':'KeyW');await set(k);await p.waitForTimeout(60);}
  await set([]);return false;};
 const morning=()=>p.evaluate(()=>{const s=__s();s.day++;s.stage2=`d${s.day}day`;s.d2.clock=0;s.d2.zombies=[];return Voice.morning(s)?.text||'';});
 await p.evaluate(()=>{const s=__s(),d=s.d2;s.day=19;s.stage2='d19day';d.clock=0;s.sytost=s.zdravi=100;Object.assign(d,{wheel:true,shed:true,dynamo:true,barrel:true,collector:true,cans:true,job:null,queue:[]});
  d.radio={stage:2,heard:true,table:tw.place('table')};  Community.ensure(s).foodServed={marta:19};Beacon.ensure(s);Object.assign(d.beacon,{stage:4,doneDay:11,seen:true});d.story={version:1,stage:4,stageDay:18,pact:'tools',giftDay:20,pending:null,seen:true};Object.assign(s.inv,{soucastky:3,prkna:6,hrebiky:6});});
 assert.equal(await morning(),'');assert.equal((await voice()).start,20);
 // Noc s čísly: hlas se ozve u vysílačky, ráno je osada nevyspalá.
 await radio();await p.evaluate(()=>{__s().d2.clock=1e4;});await p.waitForFunction(()=>document.body.innerText.includes('12, 7, 31, 4'),null,{timeout:20000});await shot('noc');
 assert.match(await morning(),/nespal/);assert.equal((await voice()).stage,1);
 await radio();assert.equal(await p.evaluate(()=>Voice.next(__s()).key),'storyRadio');await act(L.listen);await p.getByRole('heading',{name:'Čísla',exact:true}).waitFor();await shot('cisla');await close();
 // Na smrk ze země se dá od žebříku skutečně dojít klávesami.
 {const goal=await p.evaluate(()=>Voice.mounts(__s()).find(m=>m.id==='zem:mid:0').at);await put([-.73,0,1.3,0]);assert.ok(await walk(goal),'cesta ke smrku');}
 for(let i=0;i<3;i++){const m=await p.evaluate(()=>Voice.nextMount(__s()));await put([...m.at,m.level]);
  await p.evaluate(()=>Object.assign(__s().inv,{soucastky:1,prkna:9,hrebiky:2})); // Marta si z prken průběžně bere na své stavby
  // Pod zátěží se seznam akcí může překreslit pod kurzorem: klik se opakuje, dokud anténa nestojí.
  for(let k=0;k<4&&(await voice()).antennas.length===i;k++){await act(/^Upevnit anténu/).catch(e=>{if(k===3)throw e;});await p.waitForTimeout(150);}const q=await voice();assert.equal(q.antennas.length,i+1,m.id+' '+JSON.stringify(await p.evaluate(()=>[Voice.check(__s(),'antenna').reason,__s().x,__s().z,__s().level,document.querySelector('.mission,#mission')?.innerText])));await shot('antena-'+(i+1));
  const at=await p.evaluate(()=>[__s().x,__s().z]);assert.ok(Math.hypot(at[0]-m.x,at[1]-m.z)<1.9,'hráč u kmene stojí a kolize ho neodstrčí: '+m.id);}
 assert.deepEqual(await p.evaluate(()=>[__s().inv.soucastky,__s().inv.hrebiky]),[0,0]);
 await radio();await act(L.focus);await p.getByRole('heading',{name:'Odkud mluví třetí hlas?'}).waitFor();await shot('zamereni');
 await act(/^Požární hláska/);assert.deepEqual((await voice()).wrong,['hlaska']);await shot('vedle');await close();
 await morning();await radio();await act(L.focus);assert.equal(await p.getByRole('button',{name:/^Požární hláska/}).isDisabled(),true);await act(/^Výzkumný ústav/);
 await p.getByRole('heading',{name:'Třetí hlas',exact:true}).waitFor();assert.equal((await voice()).stage,3);await shot('epilog');await close();
 const saved=JSON.stringify(await voice());await p.getByRole('button',{name:'Nastavení',exact:true}).click();await p.getByRole('button',{name:'Uložit hru',exact:true}).click();
 await p.reload();await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});await p.getByRole('button',{name:'Nastavení',exact:true}).click();await p.getByRole('button',{name:'Načíst hru',exact:true}).click();
 await p.getByRole('status').filter({hasText:'Hra načtena'}).waitFor();assert.equal(JSON.stringify(await voice()),saved);
 await p.getByRole('button',{name:'Zavřít',exact:true}).first().click().catch(()=>{});if(await p.locator('#settings').isVisible())await p.locator('#settingsClose').click();
 await radio();await act(L.forecast);await p.getByRole('heading',{name:'Předpověď z vysílačky'}).waitFor();const text=await p.evaluate(()=>Voice.forecastText(__s()));assert.ok((await p.locator('#community-dialog').innerText()).includes(text));await shot('predpoved');
 assert.deepEqual(errors,[]);console.log('PASS třetí hlas: noc, čísla, antény, omyl, ústav, epilog, save/load, předpověď | '+text);
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
