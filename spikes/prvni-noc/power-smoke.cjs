// Solár, turbína, baterie, den/noc a okruhy v reálné hře (Chromium, GPU; desktop myš + emulovaný dotyk).
// FIXTURE (nic z toho není reálný průchod): start ?den=5&rychle=1; stav d2.dynamo/wheel=true (stavba kola má wires-smoke), Marta vypnutá, v batohu prkna 30/hřebíky 20/kabel 90
// (dynamo dává jen 30 m), solár/turbína/baterie/lampa vložené do skladu a umístěné přes API Campaign.applyFurniture (výrobu a ceny pokrývá power.test.cjs),
// přepnutí dne a noci změnou s.stage2 a vybití baterie zápisem do d2.energy.charge. OVLÁDÁNÍM (reálně): chůze k vraku a nález součástek, výstup na dílnu,
// editor kabelů (klik myší/dotykem na svorky, náhled, natažení, odpojení), běh herního času, uložení/načtení tlačítky v nastavení.
// Původní popis: Vodní kolo, lampa a editor kabelů v reálné hře (Chromium, GPU přes smoke-launch.cjs; desktop myš + emulovaný dotyk).
// FIXTURE (označeno): start ?den=5&rychle=1; do batohu se nastaví prkna 20 a hřebíky 10 (hřebíky jinak z kůlny, ta má vlastní smoke) a Marta se vypne (jinak by sama utratila prkna na vlastní zakázky) a do skladu nábytku se vloží 1 lampa,
// protože výrobu lampy přes Martu pokrývá node test wires.test.cjs. Lampa se umístí API Campaign.applyFurniture (umisťování v designéru má designer-smoke).
// Vše ostatní jde OVLÁDÁNÍM: chůze joystickem, nález dynama, stavba kola, výstup na plošinu, otevření editoru, klik na svorky, náhled, natažení, odpojení.
// Save/load přes tlačítka v nastavení. node wires-smoke.cjs [url]  (PW, CHROME, SHOTS=složka snímků, DESKTOP_ONLY / MOBILE_ONLY)
const assert=require('node:assert/strict');const fs=require('node:fs');
const {chromium}=require(process.env.PW||'playwright');const SHOTS=process.env.SHOTS;if(SHOTS)fs.mkdirSync(SHOTS,{recursive:true});
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 for(const mobile of (process.env.MOBILE_ONLY?[true]:process.env.DESKTOP_ONLY?[false]:[false,true])){
  const tag=mobile?'mobil':'desktop',p=await (await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1})).newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon|404/.test(m.text()))errors.push(m.text());});
  await p.route(/\/platform\.js\?/,async r=>{const res=await r.fetch(),src=await res.text();await r.fulfill({response:res,body:src.replace('window.secondDay=','window.__t={s:()=>s,art:()=>art};window.secondDay=')});});
  const url=new URL(process.argv[2]||'http://127.0.0.1:18180/spikes/prvni-noc/');url.searchParams.set('den','5');url.searchParams.set('rychle','1');
  const open=async()=>{await p.goto(url.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:90000});};
  await open();
  const read=()=>p.evaluate(()=>secondDay()),wait=(fn,arg,t=20000)=>p.waitForFunction(fn,arg,{timeout:t}),btn=n=>p.getByRole('button',{name:n,exact:true}),tap=l=>mobile?l.tap({timeout:8000}):l.click({timeout:8000});
  const act=n=>tap(btn(n)),shot=k=>SHOTS?p.screenshot({path:`${SHOTS}/energie-${k}-${tag}.png`}):null;
  const c=await p.context().newCDPSession(p),ox=mobile?195:640,oy=mobile?442:450;
  async function walk(gx,gz,r=.5){for(let leg=0;leg<8;leg++){const {x,z}=await read(),dx=gx-x,dz=gz-z,n=Math.hypot(dx,dz);if(n<r)return;
   const mx=ox+Math.round(52*(.786*dx-.618*dz)/n),my=oy+Math.round(52*(.618*dx+.786*dz)/n);
   if(mobile){await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:ox,y:oy}]});await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:mx,y:my}]});}else{await p.mouse.move(ox,oy);await p.mouse.down();await p.mouse.move(mx,my,{steps:4});}
   try{await p.waitForFunction(([x,z,r])=>Math.hypot(x-secondDay().x,z-secondDay().z)<r,[gx,gz,r],{timeout:7000});return;}catch{}finally{if(mobile)await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.mouse.up();}}
   throw new Error(`Nedošel jsem na ${gx},${gz}: ${JSON.stringify(await read().then(s=>[s.x,s.z,s.level]))}`);}
  const gear=()=>tap(p.locator('#gear')),shut=async()=>{if(await p.locator('#settings').isVisible())await tap(p.locator('#settingsClose'));};
  const clickWorld=async pos=>{const xy=await p.evaluate(pp=>{const q=korunariProject(pp),r=document.querySelector('canvas').getBoundingClientRect();return [q[0]+r.left,q[1]+r.top];},pos);
   if(mobile)await p.touchscreen.tap(xy[0],xy[1]);else await p.mouse.click(xy[0],xy[1]);await p.waitForTimeout(350);return xy;};
  const W=()=>p.evaluate(()=>korunariWires());
  const chargeOf=id=>p.evaluate(i=>__t.s().d2.energy?.charge?.[i]??null,id);
  await p.evaluate(()=>{const s=__t.s();Object.assign(s.inv,{prkna:30,hrebiky:20,kabel:90});Object.assign(s.d2,{dynamo:true,wheel:true,bridgeWest:true,bridgeFar:true});s.d2.marta.here=false;s.d2.job=null;s.d2.queue=[];});
  const noRats=()=>p.evaluate(()=>{const s=__t.s();s.d2.rats.length=0;s.zdravi=100;}); // FIXTURE: krysy pryč a plné zdraví (smoke netestuje boj)
  // ---- 1) vrak: nález součástek ovládáním (jednorázový, konečný) ----
  if((await read()).level===1){await walk(-1.42,-.95,.4);for(let k=0;k<3;k++){await act('Slézt dolů');try{await wait(()=>secondDay().level===0,null,7000);break;}catch(e){if(k===2)throw e;}}}
  assert.equal((await read()).inv.soucastky??0,0);
  await noRats();await walk(12.2,-2.2,.4);await act('Prohledat rozbitou dodávku (součástky)');await wait(()=>secondDay().inv.soucastky===8);await shot('01-vrak');if(process.env.DBG)console.log('po vraku',JSON.stringify(await p.evaluate(()=>{const s=__t.s();return {hp:s.zdravi,rats:s.d2.rats.length,wheel:s.d2.wheel,sal:s.d2.salvaged,soucastky:s.inv.soucastky};})));
  assert.equal(await btn('Prohledat rozbitou dodávku (součástky)').count(),0,'podruhé už ne');
  // ---- 2) FIXTURE: položení dílů (API), výstup na dílnu ----
  const ids=await p.evaluate(()=>{const C=Campaign,s=__t.s(),f=s.d2.furnishing;f.stock.solar=1;f.stock.battery=1;f.stock.lamp=1;f.stock.turbine=1;const out={};
   const put=(type,deck)=>{const dk=BaseLayout.decks[deck];for(let r=0;r<Math.floor((dk.rect[3]-dk.rect[1])/.5);r++)for(let c=0;c<Math.floor((dk.rect[2]-dk.rect[0])/.5);c++)for(const rot of [0,1]){const cmd={op:'place',type,deck,col:c,row:r,rot};if(C.checkFurniture(s,cmd).ok)return C.applyFurniture(s,cmd).id;}return null;};
   out.lamp=put('lamp','workshop');out.battery=put('battery','workshop');out.solar=put('solar','workshop');out.turbine=put('turbine','west');return out;});
  for(const k of Object.keys(ids))assert.ok(ids[k],'umístěno '+k);
  const lampV=await p.evaluate(id=>Campaign.furnitureView(__t.s(),'workshop').find(v=>v.id===id).site,ids.lamp);
  await noRats();await walk(-1.42,1.66,.4);await noRats();await act('Vylézt nahoru');await wait(()=>secondDay().level===1);await walk(lampV[0],lampV[2],.5);
  const bank0=(await W()).kabel;
  // ---- 3) editor: solár → baterie → lampa, turbína → baterie (dva zdroje v jednom ostrově) ----
  if(process.env.DBG)console.log(JSON.stringify(await p.evaluate(()=>{const s=__t.s();return {inv:s.inv,items:s.d2.furnishing.items.length,wh:String(s.d2.wheel),wheel:s.d2.wheel,dyn:s.d2.dynamo,lv:s.level,x:s.x,z:s.z,job:s.d2.job,talking:s.d2.talking,stage:s.stage2,lamp:Wires.terminals(s).map(t=>[t.id,t.pos])};})));
  await act('Upravit kabely a světla');await wait(()=>korunariWires().open);await p.waitForTimeout(2600);await shot('02-editor-svorky');
  const T=await p.evaluate(()=>Object.fromEntries(Wires.terminals(__t.s()).map(t=>[t.id,t])));
  const S='solar:'+ids.solar,Bt='battery:'+ids.battery,L='lamp:'+ids.lamp,Tu='turbine:'+ids.turbine;for(const k of [S,Bt,L,Tu,'wheel'])assert.ok(T[k],'svorka '+k);
  const link=async(x,y)=>{await clickWorld(T[x].pos);await clickWorld(T[y].pos);const ui=(await W()).ui;assert.equal(ui.A,x);assert.equal(ui.B,y);assert.ok(ui.preview.ok,ui.preview.reason);const before=(await W()).wires.length;await tap(p.locator('#wires [data-wa=connect]'));await wait(n=>korunariWires().wires.length===n+1,before);await tap(p.locator('#wires [data-wa=clear]')).catch(()=>{});return ui.preview.cost;};
  // zdroj ↔ zdroj přímo nejde
  await clickWorld(T[S].pos);await clickWorld(T[Tu].pos);assert.equal((await W()).ui.preview.ok,false);assert.match(await p.locator('#wires .wires-info').innerText(),/zdroj/i);await tap(p.locator('#wires [data-wa=clear]'));
  const c1=await link(S,Bt),c2=await link(Bt,L),c3=await link(Tu,Bt);
  assert.equal((await W()).kabel,bank0-c1-c2-c3,'cena všech tří segmentů z batohu, nic navíc');
  const st=await p.evaluate(()=>Wires.state(__t.s()));const isl=st.islands.find(i=>i.ids.includes('battery:'+ids.battery));
  assert.ok(isl.ids.includes(S)&&isl.ids.includes(Tu)&&isl.ids.includes(L)&&!isl.ids.includes('wheel'),'jeden ostrov bez kola');
  assert.equal(isl.production,2+await p.evaluate(()=>Wires.production(__t.s(),'turbine')),'výroba = solár + vítr, každý jednou');assert.equal(isl.demand,1);
  assert.match(await p.locator('#wires .wires-power').textContent(),/Okruh \d: Výroba/);assert.match(await p.locator('#wires .wires-power').textContent(),/Vítr se střídá/);
  await shot('03-zapojeno-den');
  await tap(p.locator('#wires [data-wa=done]'));await wait(()=>!korunariWires().open);
  // ---- 4) den: baterie se nabíjí v herním čase ----
  await p.waitForTimeout(6000);const ch1=await chargeOf(ids.battery);assert.ok(ch1>1,'baterie se přes den nabíjí: '+ch1);assert.ok(ch1<=120);
  assert.equal(await p.locator('#power-hud').isVisible(),true);assert.match(await p.locator('#power-hud').innerText(),/výroba.*odběr.*baterie/);await shot('04-hud-den');
  // ---- 5) noc: solár 0 W, lampa svítí z baterie, náboj klesá ----
  await p.evaluate(()=>{__t.s().stage2='d5night';});await p.waitForTimeout(4000);
  const ch2=await chargeOf(ids.battery);const prod=await p.evaluate(()=>Wires.production(__t.s(),'solar'));assert.equal(prod,0);
  const sc=await p.evaluate(()=>__t.art().wiresDebug());assert.equal(sc.lamps[0].level,1,'v noci svítí z baterie');assert.match(sc.state.lamps['lamp:'+ids.lamp].text,/baterie|naplno/i);
  await shot('05-noc-baterie');
  // ---- 6) odpojení baterie od lampy zachová náboj (editor pozastaví hru) ----
  await act('Upravit kabely a světla');await wait(()=>korunariWires().open);await p.waitForTimeout(1800);
  const beforeDisc=await chargeOf(ids.battery);await tap(p.locator('#wires [data-w]').nth(1));await wait(()=>korunariWires().wires.length===2);
  assert.equal(await chargeOf(ids.battery),beforeDisc,'odpojení náboj nezmění');assert.equal((await W()).scene.wires,2);
  assert.match(await p.locator('#wires .wires-power').textContent(),/Svítí 0 z 1/);await shot('06-odpojeno');
  await tap(p.locator('#wires [data-wa=done]'));await wait(()=>!korunariWires().open);
  // ---- 7) save/load: náboj, spoje a stav přežijí ----
  const ch3=await chargeOf(ids.battery);await gear();await tap(p.locator('#saveGame'));await shut();await open();await gear();await tap(p.locator('#loadGame'));await wait(()=>secondDay().d2.wires?.length===2);await shut();
  const ch4=await chargeOf(ids.battery);assert.ok(Math.abs(ch4-ch3)<1.5,`náboj po načtení ${ch4} vs ${ch3}`);assert.equal((await W()).wires.length,2);
  // ---- 8) prázdná baterie → lampa zhasne, náboj nikdy pod 0, důvod je vidět (FIXTURE: zápis náboje) ----
  await act('Upravit kabely a světla');await wait(()=>korunariWires().open);await p.waitForTimeout(2200);
  const T2=await p.evaluate(()=>Object.fromEntries(Wires.terminals(__t.s()).map(t=>[t.id,t])));
  await clickWorld(T2[Bt].pos);await clickWorld(T2[L].pos);assert.ok((await W()).ui.preview.ok);await tap(p.locator('#wires [data-wa=connect]'));await wait(()=>korunariWires().wires.length===3);
  await tap(p.locator('#wires [data-wa=done]'));await wait(()=>!korunariWires().open);
  await p.evaluate(id=>{const s=__t.s();s.stage2='d5night';s.d2.clock=152;s.d2.energy.charge[id]=0;},ids.battery); // FIXTURE: noc, bezvětří (vzorec větru pro hodiny 150–179 dává 0 W) a prázdná baterie
  assert.equal(await p.evaluate(()=>Wires.production(__t.s(),'turbine')),0);await p.waitForTimeout(2500);
  const sc2=await p.evaluate(()=>__t.art().wiresDebug());assert.equal(sc2.lamps[0].level,0,'prázdná baterie: lampa zhasla');assert.match(sc2.state.lamps['lamp:'+ids.lamp].text,/prázdn/i);assert.ok((await chargeOf(ids.battery))>=0);await shot('07-prazdna');
  assert.equal(errors.length,0,'chyby stránky: '+errors.join('|'));console.log('OK',tag,'náboj',ch1.toFixed(1),'→',ch2.toFixed(1),'→ po načtení',ch4.toFixed(1));await p.context().close();}
 }finally{await browser.close();}})().catch(e=>{console.error('FAIL',e);process.exitCode=1;});
