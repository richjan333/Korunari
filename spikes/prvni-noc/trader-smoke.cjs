// Pocestný obchodník v Chromiu (desktop 1280×800): ranní zpráva po skutečném spánku → postava u žebříku → panel → výměny myší i klávesnicí → Esc/Zavřít → setmění → save/load.
// Použití: CHROME=/usr/sbin/chromium node trader-smoke.cjs URL   (SHOTS=složka pro snímky)
const assert=require('node:assert/strict');
const path=require('node:path');
const PW=process.env.PW||'playwright';
(async()=>{const {chromium}=require(PW);const browser=await require('./smoke-launch.cjs')(chromium);try{
 const p=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
 p.on('pageerror',e=>errors.push(e.stack||e.message));
 await p.route(/\/platform\.js\?/,async r=>{const res=await r.fetch(),src=await res.text();await r.fulfill({response:res,body:src.replace('window.secondDay=','window.__s=()=>s;window.secondDay=')});});
 const url=new URL(process.argv[2]);url.searchParams.set('den','5');url.searchParams.set('rychle','1');
 await p.goto(url.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
 const wait=(fn,arg,timeout=20000)=>p.waitForFunction(fn,arg,{timeout});
 const shot=async k=>{if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,`trader-${k}.png`)});};
 const inv=()=>p.evaluate(()=>({...__s().inv})),panel=p.locator('#community-dialog'),open=p.getByRole('button',{name:'Obchodovat',exact:true});
 // noc 5. dne → spánek → 6. den
 await p.evaluate(()=>{const s=__s();s.d2.clock=Campaign.dayLength(s.day,true)-.05;});await wait(()=>/night$/.test(__s().stage2));
 for(let i=0;i<12&&await p.evaluate(()=>__s().day===5);i++){const b=p.getByRole('button',{name:'Jít spát',exact:true});if(await b.count()){await b.click().catch(()=>{});}
  else await p.evaluate(()=>{const s=__s(),b=s.d2.ownBed?.pos||(s.d2.playerDeck&&s.d2.beds?BaseLayout.decks.player.bedSite:[-1.42,2.96,-2.14]);Object.assign(s,{x:b[0],y:b[1],z:b[2],level:s.d2.playerDeck&&!s.d2.ownBed?4:1});});await p.waitForTimeout(400);}
 await wait(()=>__s().day===6);
 assert.match(await p.evaluate(()=>(__s().d2.community?.morningMsg||[]).join(' ')),/obchodník/);
 const place=await p.evaluate(()=>{const s=__s(),[x,,z]=Trader.POS;Object.assign(s,{x:x+1,y:0,z:z-.2,level:0,climbing:0,down:0,upperClimb:null,bridgeWalk:null,sytost:100,zdravi:100});s.d2.rats=[];
  Object.assign(s.inv,{prkna:60,klady:20,brambory:6,konzervy:0,osivo:0,hrebiky:0,soucastky:0,plachty:0});
  return {trees:Math.min(...(korunariTrees()||[]).map(t=>Math.hypot((t.x??t[0])-x,(t.z??t[2]??t[1])-z))),members:(s.d2.community?.members||[]).length};});
 console.log('nejbližší kmen od obchodníka: '+place.trees.toFixed(2)+' m');
 await open.waitFor();await p.waitForTimeout(1500);await shot('postava');
 await open.click();await panel.waitFor();assert.equal(await panel.locator('.tr-row').count(),5);await shot('panel');
 const i0=await inv();await panel.getByRole('button',{name:'Vyměnit: 3 Prkna za 4 Hřebíky'}).click();let i=await inv();console.log('prkna',i0.prkna,'→',i.prkna,'hřebíky',i0.hrebiky,'→',i.hrebiky);assert.equal(i.hrebiky,i0.hrebiky+4);assert.ok(Math.abs(i0.prkna-i.prkna-3)<=2,'prkna (Marta mezitím může řezat +2)');
 // klávesnice: po výměně zůstane fokus na tlačítku, Enter ji zopakuje; Esc zavře
 await p.keyboard.press('Enter');i=await inv();assert.equal(i.hrebiky,8);await p.keyboard.press('Enter');assert.equal((await inv()).hrebiky,12);
 assert.match(await panel.innerText(),/dnes zbývá 0\/3[\s\S]*Dnes už vyprodáno/);await p.keyboard.press('Tab');await p.keyboard.press('Shift+Tab');await shot('panel-po');
 await p.keyboard.press('Escape');await panel.waitFor({state:'hidden'});
 await open.click();await panel.getByRole('button',{name:'Zavřít'}).click();await panel.waitFor({state:'hidden'});
 assert.equal(await p.evaluate(()=>(__s().d2.community?.members||[]).length),place.members);
 // save/load drží denní limit
 await p.getByRole('button',{name:'Nastavení',exact:true}).click();await p.getByRole('button',{name:'Uložit hru'}).click();await p.reload();await wait(()=>document.body.dataset.ready==='1',null,60000);
 await p.getByRole('button',{name:'Nastavení',exact:true}).click();await p.getByRole('button',{name:'Načíst hru'}).click();await p.getByRole('status').filter({hasText:'Hra načtena'}).waitFor();
 await p.locator('#settingsClose').click();assert.equal(await p.evaluate(()=>__s().d2.trader?.used.nails),3);
 // setmění zavře panel a obchodník odejde
 await p.evaluate(()=>{const s=__s(),[x,,z]=Trader.POS;Object.assign(s,{x:x+1,y:0,z:z-.2,level:0});s.d2.rats=[];});await open.click();await panel.waitFor();
 await p.evaluate(()=>{const s=__s();s.d2.clock=Campaign.dayLength(s.day,true)-.05;});await panel.waitFor({state:'hidden'});assert.equal(await open.count(),0);
 assert.deepEqual(errors,[]);console.log('PASS obchodník: ranní zpráva, postava, panel, výměny, limit, klávesnice, save/load, setmění');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
