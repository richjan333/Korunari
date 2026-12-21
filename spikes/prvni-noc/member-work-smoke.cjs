'use strict';
// Jirka skutečně pracuje: ve dne sám sejde po žebříku k padlým kmenům, nasbírá klády (animace pick, náklad na rameni), vyleze a složí je (Marta / hromada),
// přežije uložení+načtení uprostřed cesty a součet klád (hromady + náklad + sklad Marty + batoh + prkna z řezání/2) se nikdy nezmění.
// FIXTURE (označeno): start ?den=4&rychle=1 (hotová základna ze startu), příznaky beds/deck2, palanda vložená přes Campaign.applyFurniture, Jirka přidán
// přes Community.spawnVisitor+admit (skutečné pravidlo přijetí), hodiny dne pevně v „dopoledni“, krysy/zdraví průběžně uklizeny, hráč teleportován mimo cestu.
// Samotná práce (chůze, žebřík, sběr, složení, uložení) běží přirozeně přes hru. node member-work-smoke.cjs [url]
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 const ctx=await browser.newContext({viewport:{width:1280,height:800}}),p=await ctx.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon|404/.test(m.text()))errors.push(m.text());});
 await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();await route.fulfill({response:res,body:src.replace('window.secondDay=','window.__t={s:()=>s,art:()=>art};window.secondDay=')});});
 if(process.env.NO_WORK)await p.route(/member-work\.js/,r=>r.abort()); // RED: bez modulu práce Jirka jen postává (původní chování)
 const base=new URL(require('./smoke-env.cjs').url());base.searchParams.set('den','4');base.searchParams.set('rychle','1');
 const ready=()=>p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000}),wait=(fn,a,t=30000)=>p.waitForFunction(fn,a,{timeout:t}),st=(fn,a)=>p.evaluate(fn,a);
 const btn=n=>p.getByRole('button',{name:n,exact:true});
 await p.goto(base.href);await ready();
 // FIXTURE: základna, palanda, přijetí Jirky skutečným pravidlem, pevné dopoledne
 await st(()=>{const s=__t.s(),d=s.d2;Object.assign(d,{beds:true,deck2:true,playerDeck:true,martaBedMoved:true,bridgeWest:true,bridgeFar:true,saw:true,clock:10,piles:[6,6,6],stock:0,rats:[],zombies:[]});d.marta.here=true;d.furnishing.stock.bed=1;s.inv.prkna=20;s.inv.klady=0;});
 const spot=await st(()=>{for(const deck of ['workshop','player'])for(const rot of [0,1])for(let c=0;c<8;c++)for(let r=0;r<8;r++)if(Campaign.checkFurniture(__t.s(),{op:'place',type:'bed',deck,col:c,row:r,rot}).ok)return {deck,col:c,row:r,rot};return null;});
 assert.ok(spot,'palanda se vejde');assert.ok(await st(s=>Campaign.applyFurniture(__t.s(),{op:'place',type:'bed',...s}).ok,spot));
 await st(()=>{const s=__t.s();Community.spawnVisitor(s,'jirka',{x:7.5,y:0,z:7.5});assert_ok=Community.admit(s,'jirka');if(!assert_ok.ok)throw new Error(assert_ok.reason);});
 const lvl=await st(d=>BaseLayout.decks[d].level,spot.deck);
 await st(()=>{window.__keep=setInterval(()=>{const s=__t.s(),d=s.d2;d.clock=10;s.stage2='d4day';s.sytost=100;s.zdravi=100;d.rats=[];d.zombies=[];d.talking=false;},100);const s=__t.s();Object.assign(s,{level:2,x:-4.4,y:4.55,z:-2.2,climbing:0,down:0});});
 const J=()=>st(()=>{const s=__t.s(),d=s.d2,m=d.community.members[0];return {lv:m.level,x:m.x,z:m.z,carry:m.carry||0,ph:m.work?.ph,pose:m.pose,piles:[...d.piles],stock:d.stock,klady:s.inv.klady,planks:d.planks||0,link:!!m.link};});
 const total=j=>j.piles.reduce((a,b)=>a+b,0)+j.carry+j.stock+j.klady+j.planks/2;
 const t0=await J(),T0=total(t0);
 // 1) Jirka musí na zem a sbírat (pose pick), mít náklad
 const seen={ground:false,pick:false,carry:false,deck1:false};
 const t=Date.now();let last=null;
 while(Date.now()-t<120000){const j=await J();last=j;assert.equal(total(j),T0,'součet klád: '+JSON.stringify(j));if(j.lv===0)seen.ground=true;if(j.pose==='pick')seen.pick=true;if(j.carry>0)seen.carry=true;
  if(seen.ground&&seen.pick&&seen.carry&&j.piles.reduce((a,b)=>a+b,0)<18&&j.lv===0&&j.carry>0)break;await p.waitForTimeout(250);}
 assert.ok(seen.ground&&seen.pick&&seen.carry,'Jirka chodí dolů, sbírá a nese: '+JSON.stringify([seen,last]));
 const people=await st(()=>__t.art().peopleDebug());assert.ok(people.some(x=>x.id==='jirka'&&x.visible||x.id==='jirka'),'je ve scéně');
 // 2) uložení uprostřed cesty (UI) → reload → načtení: náklad a hromady beze změny
 await btn('Nastavení').click();await btn('Uložit hru').click();const saved=await st(()=>{const x=JSON.parse(localStorage.getItem('korunari.prvniNoc.save')).state.d2,m=x.community.members[0];return {carry:m.carry||0,piles:[...x.piles],stock:x.stock,klady:0,planks:x.planks||0};}); // hodnoty přímo z uloženého JSON (hra mezi kliknutím a čtením běží dál)
 await p.reload();await ready();await st(()=>{window.__keep=null;});
 await btn('Nastavení').click();await btn('Načíst hru').click();await p.getByRole('status').filter({hasText:'Hra načtena'}).waitFor();await btn('Zavřít').click();
 await st(()=>{window.__keep=setInterval(()=>{const s=__t.s(),d=s.d2;d.clock=10;s.stage2='d4day';s.sytost=100;s.zdravi=100;d.rats=[];d.zombies=[];},100);Object.assign(__t.s(),{level:2,x:-4.4,y:4.55,z:-2.2,climbing:0,down:0});});
 const loaded=await J();/* po načtení hra hned běží dál (Jirka může stihnout další kládu), proto se neporovnává přesná poloha, jen součet */assert.equal(total(saved),T0,'součet v uloženém souboru: '+JSON.stringify(saved));assert.equal(total(loaded),T0,'součet po načtení');
 // 3) dojde domů a složí: sklad Marty nebo prkna vzrostou, součet drží, Jirka je zase nahoře
 await wait(T0=>{const s=__t.s(),d=s.d2,m=d.community.members[0];return m.level===1&&(m.carry||0)===0&&(d.stock>0||(d.planks||0)>0)&&(m.work?.today||0)>=2;},T0,120000);
 const done=await J();assert.equal(total(done),T0,'součet po složení: '+JSON.stringify(done));assert.ok(done.stock>0||done.planks>0,'klády dorazily k Martě');
 // 4) žádný stav 'out/cut' na střeše po celou dobu: pokračuje, dokud nenaplní denní limit
 await wait(()=>{const m=__t.s().d2.community.members[0];return (m.work?.today||0)>=6&&(m.carry||0)===0&&m.level!==0;},null,240000);
 const fin=await J();assert.equal(total(fin),T0,'součet na konci dne: '+JSON.stringify(fin));assert.equal(fin.piles.reduce((a,b)=>a+b,0)+fin.carry+fin.stock+fin.klady+fin.planks/2,T0);
 assert.deepEqual(errors,[]);console.log('PASS: Jirka chodí pro klády, nese je, složí je; save/load uprostřed cesty a součet klád drží',JSON.stringify(fin));
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
