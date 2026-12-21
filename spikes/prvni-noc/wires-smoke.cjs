// Vodní kolo, lampa a editor kabelů v reálné hře (Chromium, GPU přes smoke-launch.cjs; desktop myš + emulovaný dotyk).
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
  const open=async()=>{await p.goto(url.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:90000});
   // FIXTURE: smoke netestuje boj s krysami; na zemi (cesta k potoku) by při pomalém běhu hráče zabily, smrt vrátí inventář na ranní snímek (kabel 0). Krysy a zdraví se proto průběžně uklízí.
   await p.evaluate(()=>{setInterval(()=>{const s=__t.s();if(s&&s.d2){s.d2.rats.length=0;if(!s.d2dead)s.zdravi=100;}},150);});};
  await open();
  const read=()=>p.evaluate(()=>secondDay()),wait=(fn,arg,t=20000)=>p.waitForFunction(fn,arg,{timeout:t}),btn=n=>p.getByRole('button',{name:n,exact:true}),tap=l=>mobile?l.tap({timeout:8000}):l.click({timeout:8000});
  const act=n=>tap(btn(n)),shot=k=>SHOTS?p.screenshot({path:`${SHOTS}/kabel-${k}-${tag}.png`}):null;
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
  // ---- 0) starý save: uloží se hra bez energie; po načtení se v uloženém souboru nic nezmění a kabelová pole jsou prázdná ----
  const before=await p.evaluate(()=>{const s=__t.s();s.inv.prkna=20;s.inv.hrebiky=10;s.d2.marta.here=false;return {kabel:s.inv.kabel,wires:s.d2.wires};});
  assert.deepEqual([before.kabel,before.wires],[undefined,undefined],'čistá hra nemá kabel ani spoje');
  await gear();await tap(p.locator('#saveGame'));await shut();
  const raw1=await p.evaluate(()=>localStorage.getItem('korunari.prvniNoc.save'));
  await open();await gear();await tap(p.locator('#loadGame'));await wait(()=>secondDay().inv.prkna===20);await shut();
  assert.equal(await p.evaluate(()=>localStorage.getItem('korunari.prvniNoc.save')),raw1,'načtení nic nepřepsalo v uloženém souboru');
  assert.ok(!/"wires"/.test(raw1)&&!/kabel/.test(raw1),'starý save energii nezná');
  // ---- 1) nález dynama u potoka (ovládáním) ----
  assert.equal(await p.locator('#wires').isVisible(),false);
  if((await read()).level===1){await walk(-1.42,-.95,.4);for(let k=0;k<3;k++){await act('Slézt dolů');try{await wait(()=>secondDay().level===0,null,7000);break;}catch(e){if(k===2)throw e;}}}
  await walk(6.1,9.2,.55);await act('Prohledat naplavené dřevo u potoka (dynamo)');await wait(()=>secondDay().inv.dynamo===1);
  assert.equal((await read()).inv.kabel,30);await shot('01-nalez');
  // ---- 2) stavba kola ----
  await walk(6.1,7.2,.6);await act('Postavit vodní kolo s dynamem (4 prkna + 3 hřebíky + dynamo)');await wait(()=>secondDay().d2.wheel===true,null,30000);
  const inv2=(await read()).inv;assert.deepEqual([inv2.dynamo,inv2.prkna,inv2.hrebiky],[0,16,7],'kolo spotřebovalo dynamo, 4 prkna a 3 hřebíky');
  await p.waitForTimeout(800);await shot('02-kolo');
  assert.equal((await p.evaluate(()=>__t.art().wiresDebug())).wheel,true,'kolo je ve scéně');
  // ---- 3) lampa na dílně (FIXTURE: kus ve skladu, umístění API) + výstup ovládáním ----
  const lamp=await p.evaluate(()=>{const C=Campaign,s=__t.s();s.d2.furnishing.stock.lamp=1;const dk=BaseLayout.decks.workshop,cols=Math.floor((dk.rect[2]-dk.rect[0])/.5),rows=Math.floor((dk.rect[3]-dk.rect[1])/.5);
   for(let r=rows-1;r>=0;r--)for(let q=0;q<cols;q++){const cmd={op:'place',type:'lamp',deck:'workshop',col:q,row:r,rot:0};if(C.checkFurniture(s,cmd).ok){const res=C.applyFurniture(s,cmd);const v=C.furnitureView(s,'workshop').find(x=>x.id===res.id);return {id:res.id,site:v.site,x:v.x,z:v.z};}}return null;});
  assert.ok(lamp,'lampa se vešla na dílnu');
  await walk(-1.42,1.66,.4);await act('Vylézt nahoru');await wait(()=>secondDay().level===1);
  await walk(lamp.site[0],lamp.site[2],.5);await p.waitForTimeout(700);
  assert.equal((await W()).kabel,30);assert.equal((await p.evaluate(()=>__t.art().wiresDebug())).lamps[0].level,0,'lampa bez kabelu nesvítí');await shot('03-lampa-tma');
  // ---- 4) editor: výběr svorek, náhled, natažení ----
  await act('Upravit kabely a světla');await wait(()=>korunariWires().open);await p.waitForTimeout(2600);
  assert.ok(await p.locator('#wires').isVisible());await shot('04-editor');
  const ts=await p.evaluate(()=>Wires.terminals(__t.s()).filter(t=>t.kind!=='junction'));assert.deepEqual(ts.map(t=>t.id).sort(),['lamp:'+lamp.id,'wheel'].sort());
  const wheelT=ts.find(t=>t.id==='wheel'),lampT=ts.find(t=>t.id!=='wheel');
  await clickWorld(wheelT.pos);assert.equal((await W()).ui.A,'wheel','první svorka vybrána');assert.equal((await W()).scene.markers,3,'dynamo, lampa a mezikotva');
  await clickWorld(lampT.pos);let ui=(await W()).ui;assert.equal(ui.B,'lamp:'+lamp.id);assert.ok(ui.preview.ok,'náhled je zelený');assert.ok(ui.preview.cost>=10&&ui.preview.cost<=24);
  assert.equal((await W()).scene.preview,1,'náhled kabelu je ve scéně');assert.equal((await W()).wires.length,0,'náhled nic nenatáhl ani neutratil');assert.equal((await W()).kabel,30);
  const info=await p.locator('#wires .wires-info').innerText();assert.match(info,/spotřebuje \d+ m kabelu/);await shot('05-nahled');
  const cost=ui.preview.cost;await tap(p.locator('#wires [data-wa=connect]'));await wait(()=>korunariWires().wires.length===1);
  const w1=await W();assert.equal(w1.kabel,30-cost,'spotřeba z batohu');assert.equal(w1.scene.wires,1);assert.equal(w1.scene.lamps[0].level,1,'lampa svítí');assert.equal(w1.scene.preview,0);
  assert.match(await p.locator('#wires .wires-power').textContent(),/Svítí 1 z 1/);await p.waitForTimeout(500);await shot('06-zapojeno');
  // zbylého kabelu na druhý stejný spoj není dost a stejný pár nejde dvakrát
  await clickWorld(wheelT.pos);await clickWorld(lampT.pos);assert.equal((await W()).ui.preview.ok,false);assert.match(await p.locator('#wires .wires-info').innerText(),/už spojuje/);
  await tap(p.locator('#wires [data-wa=clear]'));
  // ---- 5) zavřít editor: kabel zůstává vidět, lampa svítí, značky zmizely ----
  await tap(p.locator('#wires [data-wa=done]'));await wait(()=>!korunariWires().open);await p.waitForTimeout(2200);
  const w2=await W();assert.equal(w2.scene.wires,1,'kabel je vidět mimo editor');assert.equal(w2.scene.markers,0);assert.ok(w2.scene.lampLight>0,'svítí lampa');assert.equal(await p.locator('#wires').isVisible(),false);await shot('07-mimo-editor');
  // ---- 6) uložit → znovu načíst: spoj, kabel i světlo zůstanou ----
  await gear();await tap(p.locator('#saveGame'));await shut();await open();await gear();await tap(p.locator('#loadGame'));await wait(()=>secondDay().d2.wires?.length===1);await shut();
  const w3=await W();assert.equal(w3.kabel,30-cost);assert.equal(w3.wires[0].cost,cost);await p.waitForTimeout(1500);assert.equal((await p.evaluate(()=>__t.art().wiresDebug())).lamps[0].level,1,'po načtení svítí');
  // ---- 7) odpojení: materiál zpět, lampa zhasne, kabel zmizí ze scény ----
  await p.evaluate(([x,z])=>{const s=__t.s();},[0,0]);
  const s3=await read();if(s3.level!==1){await walk(-1.42,1.66,.4);await act('Vylézt nahoru');await wait(()=>secondDay().level===1);}
  await walk(lamp.site[0],lamp.site[2],.5);await act('Upravit kabely a světla');await wait(()=>korunariWires().open);await p.waitForTimeout(2200);
  await tap(p.locator('#wires [data-w]').first());await wait(()=>korunariWires().wires.length===0);
  const w4=await W();assert.equal(w4.kabel,30,'odpojení vrátilo přesně zaplacené metry');assert.equal(w4.scene.wires,0);await p.waitForTimeout(400);assert.equal((await W()).scene.lamps[0].level,0,'lampa zhasla');assert.match(await p.locator('#wires .wires-power').textContent(),/Svítí 0 z 1/);await shot('08-odpojeno');
  // ---- 8) nedostatek kabelu ----
  await p.evaluate(()=>{__t.s().inv.kabel=3;});await clickWorld(wheelT.pos);await clickWorld(lampT.pos);assert.equal((await W()).ui.preview.ok,false);assert.match(await p.locator('#wires .wires-info').innerText(),/Chybí \d+ m kabelu/);assert.equal(await p.locator('#wires [data-wa=connect]').isDisabled(),true);await shot('09-chybi-kabel');
  await tap(p.locator('#wires [data-wa=done]'));
  assert.equal(errors.length,0,'chyby stránky: '+errors.join('|'));console.log('OK',tag,'cena kabelu',cost,'m');await p.context().close();}
 }finally{await browser.close();}})().catch(e=>{console.error('FAIL',e);process.exitCode=1;});
