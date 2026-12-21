// Marta čeká na plachtu u přední zakázky, mezitím dělá další dosažitelnou, po doplnění se vrátí; save/reload; pak NPC bublina Marta↔Jirka.
// Všechno zadává a čte reálné UI (rozhovor s Martou, karta #build-need, panel #marta-queue, bublina #npc-chat); desktop myš + emulovaný dotyk.
// FIXTURE (zápis stavu, ne hra): den 5 a stojící plošiny/regály, materiál v batohu, "plachta ze šrotu/kůlny" = inv.plachty=1 (zdroj výpravy se tu netestuje),
//   hráč přenesen k Martě, Jirka vložen do komunity BEZ lůžka u Marty (jeho práce/spánek/cesty se tu NEtestují), čas dne zafixován.
// node marta-blocked-smoke.cjs [url]   (PW, CHROME, SHOTS, DESKTOP_ONLY)
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');const E=require('./smoke-env.cjs');
(async()=>{await E.verify();const browser=await require('./smoke-launch.cjs')(chromium);try{
 for(const mobile of (process.env.DESKTOP_ONLY?[false]:[false,true])){
  const tag=mobile?'mobil':'desktop',p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if((m.type()==='error'&&!/favicon|404/.test(m.text()))||/selhalo/.test(m.text()))errors.push(m.text());});
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();assert.ok(src.includes('window.secondDay='));
   await route.fulfill({response:res,body:src.replace('window.secondDay=','window.__t={s:()=>s,art:()=>art,C:()=>C,Com:()=>Com};window.secondDay=')});});
  const url=new URL(E.url());url.searchParams.set('den','5');url.searchParams.set('rychle','1');
  await p.goto(url.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:90000});
  const wait=(fn,arg,t=60000)=>p.waitForFunction(fn,arg,{timeout:t}),st=(fn,a)=>p.evaluate(fn,a),btn=n=>p.getByRole('button',{name:n,exact:typeof n==='string'});
  const tap=loc=>mobile?loc.tap({timeout:8000}):loc.click({timeout:8000});
  const action=async n=>{try{await tap(btn(n));}catch(e){throw new Error(`Akce ${n} chybí: ${JSON.stringify(await p.evaluate(()=>[...document.querySelectorAll('#commands button,#nearby-actions button')].filter(b=>!b.hidden).map(b=>b.textContent)))}`,{cause:e});}};
  const shot=k=>p.screenshot({path:E.shot(`blocked-${k}-${tag}.png`)});
  const snap=()=>st(()=>{const s=__t.s(),d=s.d2;return {prkna:s.inv.prkna|0,klady:s.inv.klady|0,plachty:s.inv.plachty|0,queue:[...d.queue],job:d.job?.key||null,chair:d.furnishing?.stock?.chair|0,roofPlayer:!!d.roofs?.player,roofMarta:!!d.roofs?.marta};});
  const card=()=>p.locator('#build-need'),qpanel=()=>p.locator('#marta-queue');
  const toMartaOnce=()=>st(()=>{const s=__t.s(),m=s.d2.marta;s.d2.talking=s.d2.assigning=s.d2.catalog=false;s.d2.shelfOpen=null;Object.assign(s,{level:m.level,x:m.x+.55,y:m.y,z:m.z+.35,climbing:0,down:0,upperClimb:null});});
  const toMarta=async()=>{for(let i=0;i<40;i++){await wait(()=>{const m=__t.s().d2.marta;return !m.climbing&&!m.link&&!m.tour&&!m.carryBed&&!m.moving;},null,30000);await toMartaOnce();await p.waitForTimeout(350);
   if(await btn('Promluvit s Martou').isVisible())return;}throw new Error('Marta nedostupná');};
  const order=async(...names)=>{await toMarta();await action('Promluvit s Martou');await action('Zadat Martě stavbu');await action(names[0]);};
  const craft=async n=>{await toMarta();await action('Promluvit s Martou');await action('Co umíš vyrobit?');await action(n);await action('Zpět k rozhovoru');await action('Ukončit rozhovor');};
  const menuOpen=async()=>{if(!await qpanel().locator('ol').isVisible()){const sm=p.locator('#campaign-menu > summary');await tap(sm);}};
  // ---- FIXTURE ----
  await st(()=>{const s=__t.s(),d=s.d2;Object.assign(s,{day:5,stage2:'d5day',sytost:100,zdravi:100});
   Object.assign(d,{deck2:true,playerDeck:true,beds:true,saw:true,firePit:true,shelf1:true,shelf2:true,martaBedMoved:true,martaStool:true,martaChest:true,tarp:true,queue:[],job:null,store:{},clock:5,rats:[],zombies:[],furnishing:{...d.furnishing,stock:{}}});
   Object.assign(d.marta,{here:true,level:2,x:-4.9,y:4.55,z:-2.2,greeted:true});Object.assign(s.inv,{prkna:8,klady:4,plachty:0,hrebiky:0,soucastky:0,konzervy:3});});
  await st(()=>{window.__pin=setInterval(()=>{const s=__t.s();if(s.d2.clock>12)s.d2.clock=5;},400);}); // FIXTURE: čas dne se nepřehoupne do večera (v ?rychle=1 je den krátký)
  // ---- 1) přední zakázka čeká na plachtu, za ní židle ----
  await order('Zadat: střechu nad tvou plošinou');await wait(()=>__t.s().d2.queue.includes('roofDeck:player'));
  await craft('Vyrobit: Židle (2 prkna)');
  await wait(()=>__t.s().d2.queue.includes('make:chair'));
  assert.deepEqual((await snap()).queue.slice(0,2),['roofDeck:player','make:chair'],'střecha je první, židle druhá');
  await card().waitFor({state:'visible',timeout:8000});
  const reason=await card().innerText();assert.match(reason,/plachta/i,'karta řekne čeho chybí');assert.match(reason,/1/);assert.match(reason,/kůln|šrot/i,'a odkud ho vzít');assert.doesNotMatch(reason,/nepotřebuje/);await shot('1-karta');
  await menuOpen();assert.match(await qpanel().innerText(),/Čeká na materiál: chybí 1 plachta/);await shot('1-fronta');
  // ---- 2) Marta nestojí: udělá židli, střecha zůstane čekat, nic nespotřebuje ----
  await wait(()=>__t.s().d2.furnishing.stock.chair===1).catch(async e=>{throw new Error('Marta židli nevyrobila: '+JSON.stringify(await st(()=>{const s=__t.s(),d=s.d2,m=d.marta;return {job:d.job,queue:d.queue,proj:__t.C().martaProject(s),clock:d.clock,day:s.day,pose:m.pose,moving:m.moving,lvl:m.level,x:m.x,z:m.z,here:m.here,inv:s.inv,stage:s.stage2,tarp:d.tarp};})),{cause:e});});
  let a=await snap();assert.equal(a.chair,1);assert.equal(a.roofPlayer,false);assert.deepEqual([a.klady,a.prkna,a.plachty],[4,6,0],'jen 2 prkna za židli');assert.deepEqual(a.queue,['roofDeck:player'],'čekající zůstala vpředu');
  await p.waitForTimeout(2500);assert.deepEqual(await snap(),a,'nic se nespotřebuje navíc ani při čekání');assert.match(await card().innerText(),/plachta/i);
  // ---- 3) save + reload za čekání ----
  await action('Nastavení');await action('Uložit hru');await p.getByRole('status').filter({hasText:'Hra uložena'}).waitFor();
  await p.reload();await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:90000});
  await action('Nastavení');await action('Načíst hru');await wait(()=>__t.s().d2.queue.includes('roofDeck:player'));
  if(await p.locator('#settings').isVisible())await tap(p.locator('#settingsClose'));
  assert.deepEqual(await snap(),a,'po načtení stejné množství, nic zdvojeného');await card().waitFor({state:'visible',timeout:8000});assert.match(await card().innerText(),/plachta/i);
  // ---- 4) doplnění plachty (FIXTURE: inv.plachty=1) → Marta se vrátí ke střeše; spotřeba přesně 2 klády, 2 prkna, 1 plachta ----
  await st(()=>{__t.s().inv.plachty=1;});
  await wait(()=>__t.s().d2.roofs?.player===true);await p.waitForTimeout(1800);
  a=await snap();assert.deepEqual([a.klady,a.prkna,a.plachty,a.queue.length,a.chair],[2,4,0,0,1],'střecha: 2 klády + 2 prkna + 1 plachta, jednou');await shot('4-hotovo');
  // ---- 5) nedostatek všeho: nic se nestane, karta řekne vše, nic se nespotřebuje ----
  await st(()=>{Object.assign(__t.s().inv,{prkna:0,klady:0,plachty:0});});
  await order('Zadat: střechu nad Martinou plošinou');await craft('Vyrobit: Stůl (3 prkna)');await wait(()=>__t.s().d2.queue.length===2);
  await p.waitForTimeout(2500);a=await snap();assert.deepEqual([a.prkna,a.klady,a.plachty,a.job,a.queue.length],[0,0,0,null,2]);
  const all=await card().innerText();assert.match(all,/plachta/i);assert.match(all,/klád/i);assert.match(all,/prkn/i);await shot('5-nedostatek');
  // zrušit přes UI
  await toMarta();await action('Promluvit s Martou');await action('Zadat Martě stavbu');await action('Zrušit: střechu nad Martinou plošinou');
  await toMarta();await action('Promluvit s Martou');await action('Co umíš vyrobit?');await action('Zrušit výrobu: Stůl');await action('Zpět k rozhovoru');await action('Ukončit rozhovor');await wait(()=>!__t.s().d2.queue.length);
  // ---- 6) NPC konverzace: Jirka (FIXTURE) vedle Marty, hráč poblíž; bubliny s jmény, stav obou aktérů, nic se nezastaví ----
  await st(()=>{const s=__t.s(),d=s.d2,m=d.marta;s.inv.prkna=6;const c=__t.Com().ensure(s);c.visitor=null;c.members=c.members.filter(x=>x.id!=='jirka');
   c.members.push({id:'jirka',bed:null,x:m.x+.9,y:m.y,z:m.z+.2,level:2,heading:0,pose:'idle',moving:false});
   Object.assign(s,{level:2,x:m.x+.3,y:m.y,z:m.z+1.6,climbing:0,upperClimb:null});d.clock=5;});
  const before=await st(()=>{const s=__t.s(),m=s.d2.marta,j=s.d2.community.members.find(x=>x.id==='jirka');return {m:[m.x,m.z],j:[j.x,j.z]};});
  await wait(()=>window.korunariChat().dom,null,120000);
  const b1=await st(()=>window.korunariChat());assert.ok(['Marta','Jirka'].includes(b1.dom.name.replace(': ','')),'zobrazené jméno: '+b1.dom.name);assert.ok(b1.dom.text.length>8&&!/[{}]/.test(b1.dom.text),'text: '+b1.dom.text);
  assert.deepEqual(b1.actors.map(x=>x.name).sort(),['Jirka','Marta']);assert.ok(b1.actors.every(x=>x.pose==='idle'&&!x.busy),'oba stojí vzhůru a nic nedělají');
  const vp=p.viewportSize(),r=b1.dom.rect;assert.ok(r.left>=0&&r.right<=vp.width&&r.top>=0&&r.bottom<=vp.height,'bublina je celá na obrazovce');await shot('6-bublina');
  // druhý mluvčí se objeví (střídání) – celé jméno i text obou
  const seen=new Map([[b1.dom.name,b1.dom.text]]);for(let i=0;i<80&&seen.size<2;i++){await p.waitForTimeout(250);const c=await st(()=>window.korunariChat().dom);if(c)seen.set(c.name,c.text);}
  assert.equal(seen.size,2,'mluví oba: '+JSON.stringify([...seen]));
  assert.ok([...seen.values()].every(x=>!/, (Marta|Jirka)[?.!,]/.test(x)),'oslovení v 5. pádě');console.log('  bubliny ('+tag+'):',JSON.stringify([...seen]));
  // uživatelský dialog bublinu okamžitě zruší; konverzace se po zavření nevrací ke stejné větě hned
  await toMarta();await action('Promluvit s Martou');await p.waitForTimeout(500);assert.equal(await st(()=>window.korunariChat().dom),null,'při dialogu hráče bublina zmizí');
  await action('Ukončit rozhovor');
  // práce má přednost: zadaná zakázka se rozběhne, i když se mluvilo (bez uvíznutí)
  await craft('Vyrobit: Židle (2 prkna)');await wait(()=>__t.s().d2.furnishing.stock.chair===2,null,60000);
  const after=await st(()=>{const s=__t.s(),m=s.d2.marta;return {pose:m.pose,job:s.d2.job?.key||null,queue:s.d2.queue.length,prkna:s.inv.prkna};});assert.equal(after.queue,0);assert.equal(after.prkna,4,'židle spotřebovala přesně 2 prkna, rozhovor nic');
  void before;
  assert.deepEqual(errors,[],errors.join('|'));
  console.log(`PASS ${tag}: Marta nestojí na čekající zakázce (vysvětlí, dělá další, vrátí se), save/reload bez zdvojení, NPC bubliny s jmény bez zásahu do práce`);await p.close();}
}catch(e){console.error('FAIL',e);process.exitCode=1;}finally{await browser.close();}})();
