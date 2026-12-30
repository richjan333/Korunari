// Obrana osady v Chromiu (desktop 1280x800): stavba na zemi → HUD → noční nájezd odražen → save/load bez opakování → prohraný nájezd → oprava.
// FIXTURE: 6. den s materiálem; spánek a stavba jdou skutečnými tlačítky. Použití: node defense-smoke.cjs URL   (SHOTS=složka pro snímky)
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 const p=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];p.on('pageerror',e=>errors.push(e.stack||e.message));
 await p.route(/\/platform\.js\?/,async r=>{const res=await r.fetch(),src=await res.text();await r.fulfill({response:res,body:src.replace('window.secondDay=','window.__s=()=>s;window.secondDay=')});});
 const url=new URL(process.argv[2]||'http://127.0.0.1:19490/spikes/prvni-noc/');url.searchParams.set('den','5');url.searchParams.set('rychle','1');
 await p.goto(url.href);const ready=()=>p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});await ready();
 const row=p.locator('#settlement-status [data-stat="safety"]'),hud=t=>p.waitForFunction(t=>document.querySelector('#settlement-status [data-stat="safety"] b')?.textContent===t,t,{timeout:8000});
 const shot=async k=>{if(process.env.SHOTS)await p.screenshot({path:`${process.env.SHOTS}/obrana-${k}.png`});};
 const def=()=>p.evaluate(()=>JSON.parse(JSON.stringify(__s().d2.defense))),stand=(x,z)=>p.evaluate(([x,z])=>Object.assign(__s(),{x,y:0,z,level:0,climbing:0,down:0,upperClimb:null,bridgeWalk:null}),[x,z]);
 await p.evaluate(()=>{const s=__s(),d=s.d2;s.day=4;s.stage2='d4day';d.clock=0;});await p.waitForFunction(()=>document.querySelector('#settlement-status [data-stat="safety"]').classList.contains('unavailable'));assert.equal(await row.isVisible(),false);
 await p.evaluate(()=>{const s=__s(),d=s.d2;s.day=6;s.stage2='d6day';d.clock=0;s.sytost=100;s.zdravi=100;d.job=null;d.queue=[];d.rats=[];d.ratTimer=999;delete d.defense;Defense.migrate({day:5,d2:d});Object.assign(s.inv,{prkna:20,klady:12,hrebiky:12});});
 await hud('0 / 2');assert.ok(await row.isVisible());await stand(-1.42,3.6);await p.waitForTimeout(600);await shot('pred');
 const build=async id=>{const {pos,label}=await p.evaluate(id=>({pos:Defense.PARTS[id].pos,label:Defense.label(__s(),id)}),id),before=(await def()).parts[id];await stand(pos[0],pos[2]+.2);
  const b=p.getByRole('button',{name:label,exact:true});await b.waitFor({timeout:6000});
  let why='',now;for(let i=0;i<3&&!((now=(await def()).parts[id])>(before??-1));i++){await b.click({timeout:4000}).catch(e=>{why=e.message;});} // tlačítko po provedení zmizí, rozhoduje stav
  if(why)console.log(label,why.slice(0,900));now=(await def()).parts[id];assert.ok(now>(before??-1),`${label} se provedlo`);};
 for(const id of ['stakes','alarm','barrier'])await build(id);await hud('8 / 2');
 await stand(-1.42,4.6);await p.waitForTimeout(1200);await shot('den');await stand(-3.1,3.4);await p.waitForTimeout(1200);await shot('den-kuly');
 await stand(1.1,3.2);await p.waitForTimeout(1200);await shot('den-poplach');
 // zábrany neblokují: ze země k žebříku se dojde klávesou a žebřík se nabídne
 const push=async(fn)=>{await p.keyboard.down('w');await fn().finally(()=>p.keyboard.up('w'));return p.evaluate(()=>[__s().x,__s().z]);};
 await stand(-1.42,5);const [mx,mz]=await push(()=>p.waitForFunction(()=>Math.hypot(__s().x+1.42,__s().z-5)>.8,null,{timeout:8000})),ml=Math.hypot(mx+1.42,mz-5),ux=(mx+1.42)/ml,uz=(mz-5)/ml;
 await stand(-1.42-ux*2,1.66-uz*2);await push(()=>p.waitForFunction(()=>Math.hypot(__s().x+1.42,__s().z-1.66)<.6,null,{timeout:8000}));await p.getByRole('button',{name:'Vylézt nahoru',exact:true}).waitFor({timeout:5000});
 const night=async()=>{await p.evaluate(()=>{const s=__s(),d=s.d2;s.sytost=100;d.job=null;const c=d.community;c.foodServed=c.foodServed||{};for(const id of ['marta',...c.members.map(m=>m.id)])c.foodServed[id]=s.day;Object.assign(s,{y:2.96,level:1,x:-1.42,z:-1.2});d.clock=Campaign.dayLength(s.day,true)-.05;});await p.waitForFunction(()=>/night$/.test(__s().stage2));};
 const sleep=async()=>{const day=await p.evaluate(()=>__s().day);for(let i=0;i<8;i++){await p.evaluate(()=>{const s=__s(),b=s.d2.ownBed?.pos||(s.d2.playerDeck&&s.d2.beds?BaseLayout.decks.player.bedSite:[-1.42,2.96,-2.14]);Object.assign(s,{x:b[0],y:b[1],z:b[2],level:s.d2.playerDeck&&!s.d2.ownBed?4:1});});await p.waitForTimeout(300);
   const b=p.getByRole('button',{name:'Jít spát',exact:true});if(await b.count()){await b.click({timeout:3000}).catch(()=>{});break;}}await p.waitForFunction(d=>__s().day===d+1,day,{timeout:20000});};
 await night();await sleep();assert.equal((await def()).last,null);assert.match(await p.evaluate(()=>__s().d2.community.morningMsg[0]),/Dnes v noci čekej nájezd/);
 await night();await stand(-1.42,4.6);await p.evaluate(()=>{__s().zdravi=100;});await p.waitForTimeout(1500);await shot('noc');
 const inv=await p.evaluate(()=>({...__s().inv}));await sleep();let d=await def();assert.equal(d.last.ok,true);assert.equal(d.resolved,7);await hud('7 / 2');assert.equal(await p.evaluate(()=>__s().inv.klady),inv.klady);
 const click=name=>p.getByRole('button',{name,exact:true}).first().click();
 await click('Nastavení');await click('Uložit hru');await p.reload();await ready();await click('Nastavení');await click('Načíst hru');await p.getByRole('status').filter({hasText:'Hra načtena'}).waitFor();
 assert.deepEqual(await def(),d,'načtení nájezd nezopakuje');await click('Zavřít');
 // prohraný nájezd: rozbité zábrany, část zásob pryč, zdraví a lidé zůstávají
 await p.evaluate(()=>{const s=__s();s.day=10;s.stage2='d10day';s.d2.defense.parts={stakes:0,alarm:1,barrier:0};Object.assign(s.inv,{prkna:10,klady:8,hrebiky:9});});
 await stand(-1.42,4.6);await p.waitForTimeout(1000);await shot('rozbite');await night();const zdravi=await p.evaluate(()=>__s().zdravi);await sleep();d=await def();assert.equal(d.last.ok,false);
 assert.match(await p.evaluate(()=>__s().d2.community.morningMsg[0]),/Nahoře jsou všichni v pořádku/);assert.ok(await p.evaluate(()=>__s().zdravi)>=zdravi-8);assert.equal(await p.evaluate(()=>__s().d2.marta.here),true);assert.equal(await p.evaluate(()=>__s().inv.klady),7);
 await build('stakes');assert.equal((await def()).parts.stakes,3);
 assert.deepEqual(errors,[]);console.log('PASS obrana: HUD, stavba, průchod k žebříku, odražený nájezd, save/load, prohraný nájezd, oprava');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
