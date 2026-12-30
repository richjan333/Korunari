// Finále „Světlo pro ostatní“ v Chromiu (desktop): náčrt v kůlně → stožár → reflektor → klidná rána → signál → epilog → save/load.
// FIXTURE: 7. den, vodní kolo, kůlna, materiál, lampa a baterie zapojené kabelem; jídlo v noci zapisuje přípravek. Akce jdou skutečnými tlačítky.
// Použití: node beacon-smoke.cjs URL   (SHOTS=složka pro snímky)
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 const p=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
 p.on('pageerror',e=>errors.push(e.stack||e.message));
 await p.route(/\/platform\.js\?/,async r=>{const res=await r.fetch(),src=await res.text();await r.fulfill({response:res,body:src.replace('window.secondDay=','window.__s=()=>s;window.secondDay=')});});
 const url=new URL(process.argv[2]||'http://127.0.0.1:19470/spikes/prvni-noc/');url.searchParams.set('den','5');url.searchParams.set('rychle','1');
 await p.goto(url.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
 const wait=(fn,arg,timeout=15000)=>p.waitForFunction(fn,arg,{timeout}),act=async name=>{const b=p.getByRole('button',{name,exact:true}),before=JSON.stringify(await p.evaluate(()=>__s().d2.beacon));await b.waitFor({timeout:5000}).catch(()=>{});
  try{await b.click({timeout:4000});}catch(e){
  // tlačítko může po stisku zmizet dřív, než Playwright klik dokončí; rozhoduje změna stavu
  if(JSON.stringify(await p.evaluate(()=>__s().d2.beacon))!==before)return;
  throw new Error(`Chybí akce ${name}: `+await p.evaluate(()=>{const s=__s();return JSON.stringify({b:[...document.querySelectorAll('#commands button')].map(b=>b.textContent),x:s.x,z:s.z,level:s.level,stage:s.stage2,day:s.day,inv:s.inv,job:s.d2.job,talking:s.d2.talking,beacon:s.d2.beacon,why:['plan','mast','reflector','light'].map(o=>Beacon.check(s,o).reason)});}));}};
 const shot=async k=>{if(process.env.SHOTS)await p.screenshot({path:`${process.env.SHOTS}/beacon-${k}.png`});};
 const L=await p.evaluate(()=>Beacon.labels),beacon=()=>p.evaluate(()=>({...__s().d2.beacon}));
 await p.evaluate(()=>{const s=__s(),d=s.d2;s.day=7;s.stage2='d7day';d.clock=0;s.sytost=100;s.zdravi=100;Object.assign(d,{wheel:true,shed:true,dynamo:true,barrel:true,cans:true,job:null,queue:[]});
  Object.assign(s.inv,{prkna:12,klady:6,hrebiky:12,soucastky:4,plachty:2,kabel:60});const [x,y,z]=Campaign.sites.shed;Object.assign(s,{x,y,z,level:0,climbing:0,down:0,upperClimb:null,bridgeWalk:null});});
 assert.equal(await p.evaluate(()=>Beacon.next(__s()).key),'beaconPlan');
 await act(L.plan);assert.equal((await beacon()).stage,1);
 const toMast=()=>p.evaluate(()=>{const s=__s(),[x,y,z]=Campaign.sites.beacon;Object.assign(s,{x,y,z:z-.1,level:1});});
 await p.evaluate(()=>Object.assign(__s().inv,{prkna:12,klady:6,hrebiky:12}));await toMast();await act(L.mast);assert.equal((await beacon()).stage,2);await p.waitForTimeout(700);await shot('stozar');
 // lampa a baterie na dílně a kabely od kola přes skutečná pravidla (Campaign.applyFurniture, Wires.apply)
 const wired=await p.evaluate(()=>{const s=__s(),st=s.d2.furnishing.stock,r=BaseLayout.decks.workshop.rect;
  const place=type=>{st[type]=(st[type]||0)+1;for(let col=0;col<Math.floor((r[2]-r[0])/.5);col++)for(let row=0;row<Math.floor((r[3]-r[1])/.5);row++)for(const rot of [0,1])
    if(Campaign.applyFurniture(s,{op:'place',type,deck:'workshop',col,row,rot}).ok)return s.d2.furnishing.items.at(-1).id;throw new Error('nejde položit '+type);};
  const lamp=place('lamp');window.__bat=place('battery');s.inv.kabel=99;
  for(const b of ['lamp:'+lamp,'battery:'+__bat]){const q=Wires.apply(s,{op:'connect',a:'wheel',b});if(!q.ok)throw new Error(q.reason);}
  s.d2.energy={charge:{[__bat]:100}};return JSON.stringify(Wires.state(s).lamps);});
 assert.match(wired,/"level":(?:1|0\.\d*[1-9])/,'lampa svítí: '+wired);
 await act(L.reflector);assert.equal((await beacon()).stage,3);
 // dvě skutečné noci s nakrmenou osadou
 async function night(fed){await p.evaluate(fed=>{const s=__s(),d=s.d2;s.sytost=100;const c=d.community;c.foodServed=c.foodServed||{};for(const id of ['marta',...c.members.map(m=>m.id)]){if(fed)c.foodServed[id]=s.day;else delete c.foodServed[id];}
   d.clock=Campaign.dayLength(s.day,true)-.05;},fed);
  const day=await p.evaluate(()=>__s().day);await wait(()=>/night$/.test(__s().stage2));
  await p.evaluate(()=>{const s=__s();document.querySelectorAll('#commdlg button').forEach(b=>b.textContent==='Zavřít'&&b.click());const t=secondDay().target;if(t){Object.assign(s,{x:t[0],z:t[2]});}});
  return day;}
 const sleep=async day=>{for(let i=0;i<6;i++){const b=p.getByRole('button',{name:'Jít spát',exact:true});if(await b.count()){await b.click();break;}
   await p.evaluate(()=>{const s=__s(),b=s.d2.ownBed?.pos||(s.d2.playerDeck&&s.d2.beds?BaseLayout.decks.player.bedSite:[-1.42,2.96,-2.14]);Object.assign(s,{x:b[0],y:b[1],z:b[2],level:s.d2.playerDeck&&!s.d2.ownBed?4:1});});await p.waitForTimeout(250);}
  await wait(d=>__s().day===d+1,day,20000);};
 await sleep(await night(true));assert.equal((await beacon()).calm,1);
 await sleep(await night(true));assert.equal((await beacon()).stage,4);
 const light=async()=>{await p.evaluate(()=>{__s().d2.energy.charge[__bat]=110;});await toMast();await act(L.light);assert.ok((await beacon()).attempt);};
 // hladová osada pokus zkazí, jde ho zopakovat
 await light();await sleep(await night(false));let b=await beacon();assert.equal(b.doneDay,null);assert.equal(b.tries,1);
 await light();const d3=await night(true);await toMast();await p.waitForTimeout(2200);await shot('noc');await sleep(d3);b=await beacon();assert.ok(b.doneDay);
 await p.getByRole('heading',{name:'Viděli jsme vás'}).waitFor({timeout:12000});await shot('epilog');
 await act('Zavřít');const before=await p.evaluate(()=>__s().day);
 assert.match(await p.evaluate(()=>Beacon.next(__s()).text),/Přístav v korunách: \d\/6 lidí/);
 await act('Nastavení');await act('Uložit hru');await p.reload();await wait(()=>document.body.dataset.ready==='1',null,60000);await act('Nastavení');await act('Načíst hru');
 await p.getByRole('status').filter({hasText:'Hra načtena'}).waitFor();b=await beacon();assert.ok(b.doneDay&&b.seen);assert.equal(await p.evaluate(()=>__s().day),before);
 await p.getByRole('button',{name:'Zavřít',exact:true}).first().click();
 // druhý epilog se ukáže jednou po splnění (splnění je z přípravku, pravidla pokrývá beacon.test.cjs)
 await p.evaluate(()=>{const s=__s(),b=s.d2.beacon;b.haven={calm:0,calmDay:null,doneDay:s.day,seen:false};});
 await sleep(await night(true));await p.getByRole('heading',{name:'Přístav v korunách'}).waitFor({timeout:12000});await shot('pristav');assert.equal((await beacon()).haven.seen,true);
 assert.deepEqual(errors,[]);console.log('PASS finále: náčrt, stožár, reflektor, klidná rána, neúspěch, signál, epilog, save/load, přístav');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
