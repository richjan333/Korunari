// Role obyvatel v Chromiu (desktop 1280x800): výběr v panelu Osada → hlídka v noci u žebříku → ráno porce a sklizeň ze skutečných zásob → kuchař u ohně → save/load bez opakování.
// FIXTURE: 6. den, palandy a čtyři lidé vložení, zásoby v regálu; výběr rolí, spánek a uložení jdou skutečným ovládáním. Použití: node roles-smoke.cjs URL   (SHOTS=složka pro snímky)
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 const p=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];p.on('pageerror',e=>errors.push(e.stack||e.message));
 await p.route(/\/platform\.js\?/,async r=>{const res=await r.fetch(),src=await res.text();await r.fulfill({response:res,body:src.replace('window.secondDay=','window.__s=()=>s;window.secondDay=')});});
 const url=new URL(process.argv[2]||'http://127.0.0.1:19550/spikes/prvni-noc/');url.searchParams.set('den','5');url.searchParams.set('rychle','1');
 await p.goto(url.href);const ready=()=>p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});await ready();
 const shot=async k=>{if(process.env.SHOTS)await p.screenshot({path:`${process.env.SHOTS}/role-${k}.png`});},step=t=>console.log('· '+t);
 await p.evaluate(()=>{const s=__s(),d=s.d2;s.day=6;s.stage2='d6day';s.sytost=100;s.zdravi=100;Object.assign(d,{clock:0,job:null,queue:[],rats:[],ratTimer:999,beds:true,deck2:true,playerDeck:true,bridgeWest:true,martaBedMoved:true,stones:true,firePit:true,fuel:0,shelf1:true,shed:true,cans:true,barrel:true,bucket:true,garden:true,bridgeEast:true,gardenDeck:true,planted:true,harvested:false,grow:.99,watered:true,store:{shelf1:{brambory:3,klady:2,osivo:1}}});
  Object.assign(d.marta,{here:true,level:2});Object.assign(s.inv,{prkna:5,klady:4,hrebiky:3,brambory:2});delete d.defense;Defense.migrate({day:5,d2:d});d.furnishing.stock.bed=2;const beds=[];
  for(const deck of ['west','player','marta'])for(let c=0;c<6&&beds.length<2;c++)for(let r=0;r<7&&beds.length<2;r++){const q=Campaign.applyFurniture(s,{op:'place',type:'bed',deck,col:c,row:r,rot:0});if(q.ok)beds.push(q.id);}
  if(beds.length<2)throw Error('palandy se nevešly');Community.ensure(s).members=['jirka','vera','ruzena','ota'].map((id,i)=>({id,bed:beds[i>>1]+'#'+i%2,level:1,x:-1.4+i*.2,y:2.96,z:-1,joined:5}));d.community.visitor=null;d.community.nextArrival=99;});
 // 1) výběr v panelu Osada
 await p.locator('#campaign-menu > summary').click();const list=p.locator('#role-list');await list.waitFor({state:'visible'});
 assert.equal(await p.locator('#role-jirka').inputValue(),'drevo');assert.equal(await p.locator('#role-vera').inputValue(),'volno');assert.equal(await p.locator('#role-marta').count(),0);
 for(const [id,r] of [['vera','kuchyne'],['ruzena','zahrada'],['ota','hlidka']]){await p.locator('#role-'+id).selectOption(r);await p.waitForFunction(([id,r])=>__s().d2.roles?.by[id]===r,[id,r]);}
 assert.match(await list.innerText(),/uvaří až 3 porce/);assert.match(await list.innerText(),/obrana \+2/);
 await p.waitForFunction(()=>document.querySelector('#settlement-status [data-stat="safety"] b')?.textContent==='2 / 2');
 await list.evaluate(e=>e.scrollIntoView({block:'start'}));await p.waitForTimeout(400);await shot('panel');
 const fit=await p.evaluate(()=>{const b=document.querySelector('#campaign-menu-body'),r=b.getBoundingClientRect(),rows=[...document.querySelectorAll('.role-row,.role-row select')].map(e=>e.getBoundingClientRect());return {top:r.top,right:r.right,over:b.scrollWidth-b.clientWidth,rows:rows.every(q=>q.left>=r.left&&q.right<=r.right)};});
 assert.ok(fit.top>=0&&fit.right<=1280&&fit.over<=1&&fit.rows,'panel se vejde: '+JSON.stringify(fit));step('panel');
 await p.locator('#campaign-menu > summary').click();
 // 2) noc: hlídka stojí na dílně u žebříku, ostatní jdou spát
 const night=async()=>{await p.evaluate(()=>{const s=__s(),d=s.d2;s.sytost=100;d.job=null;const c=d.community;c.foodServed=c.foodServed||{};for(const id of ['marta',...c.members.map(m=>m.id)])c.foodServed[id]=s.day;Object.assign(s,{y:2.96,level:1,x:-1.42,z:-1.6});d.clock=Campaign.dayLength(s.day,true)-.05;});await p.waitForFunction(()=>/night$/.test(__s().stage2));};
 await night();await p.waitForFunction(()=>{const m=__s().d2.community.members.find(m=>m.id==='ota');return m.level===1&&m.chore==='watch';},null,{timeout:45000});await p.evaluate(()=>Object.assign(__s(),{x:-2.3,z:-1.3}));await p.waitForTimeout(900);await shot('hlidka-noc');step('hlídka');
 // 3) ráno: skutečné zásoby
 await p.evaluate(()=>{__s().d2.grow=1;});const before=await p.evaluate(()=>({inv:{...__s().inv},store:JSON.parse(JSON.stringify(__s().d2.store))}));
 const sleep=async()=>{const day=await p.evaluate(()=>__s().day);for(let i=0;i<8;i++){await p.evaluate(()=>{const s=__s(),b=s.d2.ownBed?.pos||(s.d2.playerDeck&&s.d2.beds?BaseLayout.decks.player.bedSite:[-1.42,2.96,-2.14]);Object.assign(s,{x:b[0],y:b[1],z:b[2],level:s.d2.playerDeck&&!s.d2.ownBed?4:1});});await p.waitForTimeout(300);
  const b=p.getByRole('button',{name:'Jít spát',exact:true});if(await b.count()){await b.click({timeout:3000}).catch(()=>{});break;}}await p.waitForFunction(d=>__s().day===d+1,day,{timeout:20000});};
 await sleep();const m=await p.evaluate(()=>({inv:{...__s().inv},last:__s().d2.roles.last,store:JSON.parse(JSON.stringify(__s().d2.store)),msg:__s().d2.community.morningMsg,h:__s().d2.harvested}));
 assert.equal(m.last.vera.n,3);assert.match(m.last.ruzena.note,/sklizeno 4, osázeno/);assert.equal(m.h,false);assert.equal(m.inv.brambory,before.inv.brambory,'batoh hráče zůstal');assert.match(m.msg.at(-1),/^Práce osady: zahrada .*kuchyně 3 porce \(Věra\)/);
 const sum=st=>Object.values(st).reduce((n,b)=>n+(b.brambory||0)+(b.pecene||0),0);assert.ok(sum(m.store)<=sum(before.store)+4,'nic nevzniklo navíc');step('ráno: '+m.msg.at(-1));
 // 4) kuchař je přes den u ohně
 await p.evaluate(()=>{const s=__s(),c=s.d2.community;for(const id of ['marta',...c.members.map(m=>m.id)])c.foodServed[id]=s.day;s.d2.grow=0;Object.assign(s,{level:1,x:-1.42,y:2.96,z:-1.2});window.__keep=setInterval(()=>{__s().d2.clock=Math.min(__s().d2.clock,30);__s().sytost=100;},100);});
 await p.waitForFunction(()=>{const m=__s().d2.community.members.find(m=>m.id==='vera');return m.pose==='work'&&m.chore==='hands';},null,{timeout:45000});await p.waitForTimeout(500);await shot('kuchyne-den');step('kuchař u ohně');
 await p.waitForFunction(()=>{const m=__s().d2.community.members.find(m=>m.id==='ruzena');return m.pose==='work'&&m.level===Campaign.gardenPlace(__s()).level;},null,{timeout:45000});step('zahradnice u záhonku');
 await p.locator('#campaign-menu > summary').click();await list.waitFor({state:'visible'});assert.match(await list.innerText(),/Dnes: 3 porce\./);await list.evaluate(e=>e.scrollIntoView({block:'start'}));await p.waitForTimeout(300);await shot('panel-rano');
 await p.locator('#campaign-menu > summary').click();
 // 5) uložení a načtení nic nezopakuje
 const click=name=>p.getByRole('button',{name,exact:true}).first().click();
 const state=()=>p.evaluate(()=>JSON.parse(JSON.stringify({roles:__s().d2.roles,food:Object.values(__s().d2.store).map(b=>[b.brambory||0,b.pecene||0])})));
 await click('Nastavení');await click('Uložit hru');const saved=await state();await p.reload();await ready();await click('Nastavení');await click('Načíst hru');await p.getByRole('status').filter({hasText:'Hra načtena'}).waitFor();
 assert.deepEqual(await state(),saved,'načtení práci nezopakuje');
 assert.deepEqual(errors,[]);console.log('PASS role: výběr v Osadě, hlídka v noci, ranní práce ze zásob, kuchař a zahradnice na místě, save/load');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
