'use strict';
// Jirka roznáší hotový nábytek v reálné hře: Marta kus vyrobí, Jirka ho vezme ze skladu, fyzicky ho nese po žebřících na plošinu objednávky (m.haul, kus v náručí),
// předá ho (kus leží na místě) a teprve potom ho Marta nainstaluje; uložení+načtení uprostřed nošení nezdvojí ani neztratí kus ani suroviny.
// FIXTURE (označeno): start ?den=4&rychle=1, příznaky základny, palanda přes Campaign.applyFurniture, Jirka přes Community.spawnVisitor+admit, hromady klád prázdné
// (Jirka sbírá jen kusy), objednávka zadaná pravidlem Campaign.applyFurniture {op:'order'} (UI objednání pokrývá furniture-order-smoke.cjs), pevné hodiny dne, hráč mimo cestu.
// HAUL_DECK=west|far|marta zvolí jinou cílovou plošinu (výchozí player). Výroba, nošení po žebřících, předání, instalace a uložení přes UI jsou přirozené. node furniture-haul-smoke.cjs [url]
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 const ctx=await browser.newContext({viewport:{width:1280,height:800}}),p=await ctx.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon|404/.test(m.text()))errors.push(m.text());});
 await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();await route.fulfill({response:res,body:src.replace('window.secondDay=','window.__t={s:()=>s,art:()=>art};window.secondDay=')});});
 if(process.env.NO_HAUL)await p.route(/member-work\.js/,r=>r.fulfill({contentType:'text/javascript',body:'/* FIXTURE RED: bez práce členů */'}));
 const base=new URL(process.argv[2]||'http://127.0.0.1:18130/spikes/prvni-noc/');base.searchParams.set('den','4');base.searchParams.set('rychle','1');
 const ready=()=>p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000}),wait=(fn,a,t=60000)=>p.waitForFunction(fn,a,{timeout:t}),st=(fn,a)=>p.evaluate(fn,a);
 const btn=n=>p.getByRole('button',{name:n,exact:true});
 const keepJs=()=>{clearInterval(window.__keep);window.__keep=setInterval(()=>{const s=__t.s(),d=s.d2;if(!d)return;d.clock=10;s.stage2='d4day';s.sytost=100;s.zdravi=100;d.rats=[];d.zombies=[];d.talking=false;d.piles=[0,0,0];{const o=(d.furnishing.orders||[])[0],k=(o?o.haul|0:'x')+'|'+(d.job?.key||'')+'|'+d.furnishing.items.length+'|'+(o&&o.noHaul?'N':'')+(d.community.members[0].work?.ph||'');(window.__seq=window.__seq||[]);if(window.__seq[window.__seq.length-1]!==k)window.__seq.push(k);}Object.assign(s,{level:2,x:-4.4,y:4.55,z:-2.2,climbing:0,down:0});},100);};
 await p.goto(base.href);await ready();
 // FIXTURE
 await st(()=>{const s=__t.s(),d=s.d2;Object.assign(d,{beds:true,deck2:true,playerDeck:true,martaBedMoved:true,bridgeWest:true,bridgeFar:true,saw:true,shelf2:true,martaStool:true,martaChest:true,clock:10,piles:[0,0,0],stock:0,queue:[],job:null,rats:[],zombies:[]});d.marta.here=true;d.furnishing.stock.bed=1;s.inv.prkna=20;s.inv.klady=0;});
 const bed=await st(()=>{for(const deck of ['workshop','marta'])for(const rot of [0,1])for(let c=0;c<8;c++)for(let r=0;r<8;r++)if(Campaign.checkFurniture(__t.s(),{op:'place',type:'bed',deck,col:c,row:r,rot}).ok)return {deck,col:c,row:r,rot};return null;});
 assert.ok(bed&&await st(s=>Campaign.applyFurniture(__t.s(),{op:'place',type:'bed',...s}).ok,bed));
 await st(()=>{const s=__t.s();Community.spawnVisitor(s,'jirka',{x:7.5,y:0,z:7.5});const r=Community.admit(s,'jirka');if(!r.ok)throw new Error(r.reason);});
 await st(keepJs);
 const target=await st(D=>{const s=__t.s();for(const deck of [D])for(const rot of [0,1])for(let c=0;c<10;c++)for(let r=0;r<10;r++)if(Campaign.checkFurniture(s,{op:'order',type:'chair',deck,col:c,row:r,rot}).ok)return {deck,col:c,row:r,rot};return null;},process.env.HAUL_DECK||'player');
 assert.ok(target,'volné místo na cílové plošině');const lvlT=await st(d=>BaseLayout.decks[d].level,target.deck);
 const p0=await st(()=>__t.s().inv.prkna);
 assert.ok(await st(t=>Campaign.applyFurniture(__t.s(),{op:'order',type:'chair',...t}).ok,target));
 const J=()=>st(()=>{const s=__t.s(),d=s.d2,m=d.community.members[0],f=d.furnishing,o=(f.orders||[])[0];return {lv:m.level,x:m.x,z:m.z,haul:m.haul?{...m.haul}:null,ph:m.work?.ph,oh:o?o.haul|0:null,items:f.items.filter(i=>i.type==='chair').length,stock:f.stock.chair||0,prkna:s.inv.prkna,job:d.job?.key||null,martaLv:d.marta.level,link:!!m.link};});
 const seq=()=>st(()=>window.__seq||[]);
 const units=j=>j.items+j.stock+(j.oh>0?1:0);
 const seen={carry:false,carryOtherLevel:false,delivered:false,installAfter:false};let t=Date.now(),last,saved=null,stage='carry';
 while(Date.now()-t<240000){const j=await J();last=j;
  assert.ok(units(j)<=1,'kus se nezdvojil: '+JSON.stringify(j));
  if(j.oh===1){seen.carry=true;assert.ok(j.haul,'nosič drží kus');assert.equal(j.items,0);assert.notEqual(j.job,'install','Marta nezačíná instalovat, dokud Jirka nese');if(j.lv!==lvlT)seen.carryOtherLevel=true;
   if(!saved&&j.link){/* uprostřed žebříku */}}
    if(!saved&&j.oh===1&&j.lv!==0){saved=j;await btn('Nastavení').click();await btn('Uložit hru').click();await btn('Zavřít').click();
   await p.reload();await ready();await btn('Nastavení').click();await btn('Načíst hru').click();await p.getByRole('status').filter({hasText:'Hra načtena'}).waitFor();await btn('Zavřít').click();await st(keepJs);
   const l=await J();assert.equal(units(l),1,'po načtení stejný počet kusů');assert.ok(l.oh===1&&l.haul||l.oh===0,'nosič přežil nebo se kus vrátil do skladu: '+JSON.stringify(l));assert.equal(l.prkna,j.prkna,'načtení nic neodečetlo');}
  if(j.items===1&&j.oh===null)break;await p.waitForTimeout(250);}
 const done=await J(),sq=await seq();
 {const i2=sq.findIndex(k=>k.startsWith('2|')),ii=sq.findIndex(k=>k.includes('|install|')),i1=sq.findIndex(k=>k.startsWith('1|'));seen.delivered=i2>=0;seen.installAfter=ii>i2&&i2>i1&&i1>=0;seen.seq=sq;}
 assert.ok(seen.carry,'Jirka kus vzal a nesl: '+JSON.stringify(last));assert.ok(seen.delivered&&seen.installAfter,'předání předchází instalaci: '+JSON.stringify([seen,last,saved]));assert.ok(saved,'uloženo uprostřed nošení');
 assert.equal(done.items,1,'právě jeden kus');assert.equal(done.stock,0);assert.equal(p0-done.prkna,2,'suroviny právě jednou');
 const placed=await st(()=>__t.s().d2.furnishing.items.find(i=>i.type==='chair'));assert.deepEqual([placed.deck,placed.col,placed.row,placed.rot],[target.deck,target.col,target.row,target.rot]);
 await p.waitForTimeout(3000);assert.equal((await J()).items,1,'nic navíc');
 assert.deepEqual(errors,[]);console.log('PASS Jirka roznáší kus',JSON.stringify({seen,prkna:p0-done.prkna,item:placed}));
 await ctx.close();
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
