// Prkna uložená do regálu u Marty reálně použije Marta na zadanou stavbu; karta #build-need ukazuje cenu, dostupné množství a zdroj.
// Pokrývá: uložení přes UI, zadání, viditelnou kartu, spotřebu (regál → batoh), nedostatek, doplnění, zrušení, save/load, regál v dílně se nepoužije.
// node marta-materials-smoke.cjs [url]   (PW, CHROME, SHOTS, DESKTOP_ONLY)
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 for(const mobile of (process.env.DESKTOP_ONLY?[false]:[false,true])){
  const tag=mobile?'mobil':'desktop',p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if((m.type()==='error'&&!/favicon|404/.test(m.text()))||/selhalo/.test(m.text()))errors.push(m.text());});
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();
   await route.fulfill({response:res,body:src.replace('window.secondDay=','window.__t={s:()=>s,art:()=>art,sites:()=>sites};window.secondDay=')});});
  const url=new URL(process.argv[2]||'http://127.0.0.1:18172/spikes/prvni-noc/');url.searchParams.set('den','4');url.searchParams.set('rychle','1');
  await p.goto(url.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
  const wait=(fn,arg,t=30000)=>p.waitForFunction(fn,arg,{timeout:t}),st=(fn,a)=>p.evaluate(fn,a),btn=n=>p.getByRole('button',{name:n,exact:typeof n==='string'});
  const tap=loc=>mobile?loc.tap({timeout:8000}):loc.click({timeout:8000});
  const action=async n=>{try{await tap(btn(n));}catch(e){throw new Error(`Akce ${n} chybí (stav ${JSON.stringify(await snap())}): ${JSON.stringify(await p.evaluate(()=>[...document.querySelectorAll('#commands button,#nearby-actions button')].filter(b=>!b.hidden).map(b=>b.textContent)))}`,{cause:e});}};
  const shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/materialy-${k}-${tag}.png`}):null;
  const snap=()=>st(()=>{const s=__t.s(),d=s.d2;return {inv:s.inv.prkna|0,shelf2:d.store?.shelf2?.prkna|0,shelf1:d.store?.shelf1?.prkna|0,queue:[...d.queue],job:d.job?.key||null,bridgeEast:!!d.bridgeEast,shelf1Built:!!d.shelf1};});
  const card=()=>p.locator('#build-need');
  const toMartaOnce=()=>st(()=>{const s=__t.s(),m=s.d2.marta;s.d2.talking=s.d2.assigning=s.d2.catalog=false;s.d2.shelfOpen=null;Object.assign(s,{level:m.level,x:m.x+.55,y:m.y,z:m.z+.35,climbing:0,down:0,upperClimb:null});});
  // Marta se pohybuje (stavba, odchod na jiné patro): počkej, až stojí a nic nedělá, a přitom ji dohoň.
  const toMarta=async()=>{for(let i=0;i<40;i++){await wait(()=>{const m=__t.s().d2.marta;return !m.climbing&&!m.link&&!m.tour&&!m.carryBed&&!m.moving;},null,30000);await toMartaOnce();await p.waitForTimeout(350);
   if(await p.getByRole('button',{name:'Promluvit s Martou',exact:true}).isVisible())return;}throw new Error('Marta nedostupná: '+JSON.stringify(await st(()=>__t.s().d2.marta)));};
  // ---- příprava: Martina plošina stojí, regál u Marty stojí, regál v dílně ne; hráč nese 6 prken ----
  await st(()=>{const s=__t.s(),d=s.d2;Object.assign(d,{deck2:true,beds:true,saw:true,firePit:true,shelf2:true,shelf1:false,martaBedMoved:true,martaStool:true,martaChest:true,bridgeEast:false,gardenDeck:false,queue:[],job:null,store:{},clock:5});
   Object.assign(d.marta,{here:true,level:2,x:-4.9,y:4.55,z:-2.2,greeted:true});Object.assign(s.inv,{prkna:6,klady:0,konzervy:0,hrebiky:0});s.sytost=100;});
  // ---- uložit prkna do regálu u Marty (skutečné akce) ----
  await st(()=>{const s=__t.s(),at=__t.sites().shelf2;s.d2.shelfOpen=null;Object.assign(s,{level:2,x:at[0],y:at[1],z:at[2],climbing:0,down:0,upperClimb:null});});
  await p.waitForTimeout(600);await action(/^Otevřít regál u Marty/);await wait(()=>__t.s().d2.shelfOpen==='shelf2');await action('Uložit: Prkna (6)');
  assert.deepEqual(await snap(),{inv:0,shelf2:6,shelf1:0,queue:[],job:null,bridgeEast:false,shelf1Built:false});await shot('1-ulozeno');await action('Zavřít regál');
  assert.equal(await card().isVisible(),false,'bez zakázky karta není');
  // ---- zadat Martě lávku k pěstební plošině (5 prken): v batohu nic není, vše je v regálu ----
  await toMarta();await p.waitForTimeout(500);await action('Promluvit s Martou');await action('Zadat Martě stavbu');await action('Zadat: visutou lávku k pěstební plošině');
  await wait(()=>__t.s().d2.queue.includes('bridgeEast')||__t.s().d2.job?.key==='bridgeEast');
  await card().waitFor({state:'visible',timeout:8000});const txt=await card().innerText();
  assert.match(txt,/Marta/);assert.match(txt,/lávku/);assert.match(txt,/Prkna/);assert.match(txt,/6 \/ 5/);assert.match(txt,/batoh 0/);assert.match(txt,/regál u Marty 6/);assert.match(txt,/Materiál stačí/);await shot('2-karta-stavi');
  await wait(()=>__t.s().d2.bridgeEast===true);
  assert.deepEqual(await snap(),{inv:0,shelf2:1,shelf1:0,queue:[],job:null,bridgeEast:true,shelf1Built:false},'5 prken z regálu, 1 zbývá, batoh nedotčen');
  await p.waitForTimeout(1500);assert.equal((await snap()).shelf2,1,'nic se neodečetlo podruhé');
  // ---- nedostatek: regál v dílně (2 prkna) – v regálu u Marty zbývá 1, zakázka čeká a nic se nespotřebuje; prkna v dílenském regálu se nepoužijí ----
  await st(()=>{const d=__t.s().d2;d.store.shelf1={prkna:9};d.shelf1=false;});
  await toMarta();await p.waitForTimeout(400);await action('Promluvit s Martou');await action('Zadat Martě stavbu');await action('Zadat: regál na hlavní plošině');
  await wait(()=>__t.s().d2.queue.includes('shelf1'));await card().waitFor({state:'visible',timeout:8000});
  const short=await card().innerText();assert.match(short,/1 \/ 2/);assert.match(short,/Chybí 1× prkno/);assert.equal(await card().getAttribute('data-ok'),'0');await shot('3-nedostatek');
  await p.waitForTimeout(3000);assert.deepEqual(await snap(),{inv:0,shelf2:1,shelf1:9,queue:['shelf1'],job:null,bridgeEast:true,shelf1Built:false},'nic se nespotřebovalo, dílenský regál se nedotkl');
  // ---- save/load při čekání: stav se obnoví shodně ----
  await action('Nastavení');await action('Uložit hru');await p.getByRole('status').filter({hasText:'Hra uložena'}).waitFor();
  const saved=await snap();await p.reload();await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
  await action('Nastavení');await action('Načíst hru');await wait(()=>__t.s().d2.queue.includes('shelf1'));assert.deepEqual(await snap(),saved,'po načtení stejné množství, nic zdvojeného');if(await p.locator('#settings').isVisible())await tap(p.locator('#settingsClose'));
  // ---- zrušení zakázky: nic se neodečte ----
  await toMarta();await p.waitForTimeout(400);await action('Promluvit s Martou');await action('Zadat Martě stavbu');await action('Zrušit: regál na hlavní plošině');
  await wait(()=>!__t.s().d2.queue.length);assert.deepEqual(await snap(),{inv:0,shelf2:1,shelf1:9,queue:[],job:null,bridgeEast:true,shelf1Built:false});await p.waitForTimeout(300);assert.equal(await card().isVisible(),false);
  // ---- doplnění: znovu zadat; 1 v regálu + 1 v batohu → Marta postaví, regál 0, batoh 0 ----
  await st(()=>{__t.s().inv.prkna=1;});
  await toMarta();await p.waitForTimeout(400);await action('Promluvit s Martou');await action('Zadat Martě stavbu');await action('Zadat: regál na hlavní plošině');
  await card().waitFor({state:'visible',timeout:8000});assert.match(await card().innerText(),/2 \/ 2/);assert.match(await card().innerText(),/batoh 1/);
  await wait(()=>__t.s().d2.shelf1===true);assert.deepEqual(await snap(),{inv:0,shelf2:0,shelf1:9,queue:[],job:null,bridgeEast:true,shelf1Built:true},'regál u Marty první, zbytek batoh; dílenský regál nedotčen');await shot('4-hotovo');
  assert.deepEqual(errors,[],errors.join('|'));
  console.log(`PASS ${tag}: prkna z regálu u Marty reálně spotřebuje Marta, karta ukazuje cenu a zdroj, nedostatek/zrušení/save-load bez ztráty a duplicity`);await p.close();}
}catch(e){console.error('FAIL',e);process.exitCode=1;}finally{await browser.close();}})();
