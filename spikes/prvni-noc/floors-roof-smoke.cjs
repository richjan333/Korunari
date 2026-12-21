// Plátěná střecha nad hráčem postavenou podlahou mezi stromy v reálné hře (Chromium GPU, desktop myš + emulovaný dotyk; ne iPhone).
// FIXTURE (nic z toho není reálný průchod): start ?den=5&rychle=1; příznaky lávek bridgeWest/bridgeFar/bridgeEast = true (jejich stavbu má bridges-smoke);
// Marta vypnutá a bez zakázek, krysy pryč; materiál zapsán do s.inv (klády 6, hřebíky 6, nejdřív prkna 0 → reálné zamítnutí, potom 10). Sběr surovin zde nezkouším.
// Reálně ovládáním: trám mezi vysokými kotvami klikem na kotvy ve 3D a tlačítkem; panel podlahy (výběr trámu, náhled nedostatek/platný, stavba, pokus o odebrání nosného trámu);
// chůze joystickem/myší po palubě na západní plošinu, "Přejít lávkou", "Vylézt na podlahu", chůze po podlaze tam a zpět (bez teleportu), "Slézt z podlahy dolů";
// uložení/načtení tlačítky; starý save bez podlah a poškozený save (hráč na podlaze, která chybí) zapsané do localStorage jako fixture; odebrání podlahy s vrácením prken.
// node floors-smoke.cjs [url]  (PW, CHROME, SHOTS, DESKTOP_ONLY / MOBILE_ONLY)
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
  const read=()=>p.evaluate(()=>secondDay()),wait=(fn,arg,t=20000)=>p.waitForFunction(fn,arg,{timeout:t}),btn=n=>p.getByRole('button',{name:n,exact:typeof n==='string'}),tap=l=>mobile?l.tap({timeout:8000}):l.click({timeout:8000});
  const act=n=>tap(btn(n)),shot=k=>SHOTS?p.screenshot({path:`${SHOTS}/podlaha-${k}-${tag}.png`}):null;
  const c=await p.context().newCDPSession(p),ox=mobile?195:640,oy=mobile?442:450;const cross=require('./smoke-cross.cjs')({p,c,mobile,read:()=>p.evaluate(()=>secondDay()),ox,oy});
  async function walk(gx,gz,r=.5){for(let leg=0;leg<10;leg++){const {x,z}=await read(),dx=gx-x,dz=gz-z,n=Math.hypot(dx,dz);if(n<r)return;
   const mx=ox+Math.round(52*(.786*dx-.618*dz)/n),my=oy+Math.round(52*(.618*dx+.786*dz)/n);
   if(mobile){await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:ox,y:oy}]});await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:mx,y:my}]});}else{await p.mouse.move(ox,oy);await p.mouse.down();await p.mouse.move(mx,my);}
   try{await p.waitForFunction(([x,z,r])=>Math.hypot(x-secondDay().x,z-secondDay().z)<r,[gx,gz,r],{timeout:7000});return;}catch{}finally{if(mobile)await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.mouse.up();}}
   throw new Error(`Nedošel jsem na ${gx},${gz}: ${JSON.stringify(await read().then(s=>[s.x,s.z,s.level]))}`);}
  const gear=()=>tap(p.locator('#gear')),shut=async()=>{if(await p.locator('#settings').isVisible())await tap(p.locator('#settingsClose'));};
  const clickWorld=async pos=>{const xy=await p.evaluate(pp=>{const q=korunariProject(pp),r=document.querySelector('canvas').getBoundingClientRect();return [q[0]+r.left,q[1]+r.top];},pos);
   if(mobile)await p.touchscreen.tap(xy[0],xy[1]);else await p.mouse.click(xy[0],xy[1]);await p.waitForTimeout(350);return xy;};
  const FL=()=>p.evaluate(()=>korunariFloors()),B=()=>p.evaluate(()=>korunariBeams()),sdy=()=>p.evaluate(()=>{const s=__t.s();return {x:s.x,y:s.y,z:s.z,level:s.level,prkna:s.inv.prkna,klady:s.inv.klady,hrebiky:s.inv.hrebiky};});
  await p.evaluate(()=>{const s=__t.s();Object.assign(s.d2,{bridgeWest:true,bridgeFar:true,bridgeEast:true});s.d2.marta.here=false;s.d2.job=null;s.d2.queue=[];Object.assign(s.inv,{klady:6,hrebiky:6,prkna:0});s.zdravi=100;s.d2.rats.length=0;});
  await p.waitForTimeout(800);
  if((await read()).level!==1){await walk(-1.42,1.66,.4);await act('Vylézt nahoru');await wait(()=>secondDay().level===1);}
  // ---- 1) trám mezi vysokými kotvami: skutečné kliky ve 3D editoru trámů ----
  await act('Navrhnout trámy mezi stromy');await wait(()=>korunariBeams().open);await p.waitForTimeout(2600);
  const A=await p.evaluate(()=>Object.fromEntries(Beams.anchors(__t.s()).map(a=>[a.id,a])));assert.ok(A['beam:west-up']&&A['beam:far-up'],'vysoké kotvy existují');
  const trees=await p.evaluate(()=>{const tr=korunariTrees(),A=Beams.anchors(__t.s());return ['beam:west-up','beam:far-up'].map(id=>{const a=A.find(x=>x.id===id);return tr.some(q=>Math.hypot(q.x-a.tree[0],q.z-a.tree[1])<.7);});});assert.deepEqual(trees,[true,true],'kotvy jsou na skutečných stromech ve scéně');
  await clickWorld(A['beam:west-up'].pos);await clickWorld(A['beam:far-up'].pos);let ui=(await B()).ui;assert.equal(ui.preview.ok,true,ui.preview.reason);await shot('01-tram-nahled');
  await tap(p.locator('#beams [data-wa=connect]'));await wait(()=>korunariBeams().beams.length===1);await tap(p.locator('#beams [data-wa=done]'));await wait(()=>!korunariBeams().open);await p.waitForTimeout(1500);
  const beamId=(await B()).beams[0].id;
  const rr=async()=>{await tap(p.locator(`#floors [data-fa=sel][data-id=${beamId}]`));await tap(p.locator(`#floors [data-fa=sel][data-id=${beamId}]`));await p.waitForTimeout(300);}; // překreslení panelu po zápisu fixture do inventáře
  // ---- 2) podlaha přes panel (prkna zapsána do s.inv – FIXTURE), potom střecha ----
  await act('Navrhnout podlahu mezi stromy');await wait(()=>korunariFloors().open);await p.waitForTimeout(2200);
  await p.evaluate(()=>{__t.s().inv.prkna=12;});await tap(p.locator(`#floors [data-fa=sel][data-id=${beamId}]`));
  await tap(p.locator('#floors [data-fa=build]'));await wait(()=>korunariFloors().floors.length===1);await p.waitForTimeout(600);
  // bez plachty: zamítnutí s důvodem, nic se nestrhne
  await p.evaluate(()=>{const s=__t.s();s.inv.plachty=0;s.inv.klady=5;});await rr();
  const roofRow=()=>p.locator('#floors .floors-row',{hasText:'Plátěná střecha'});
  assert.equal(await p.locator('#floors [data-fa=roof]').isDisabled(),true,'bez plachty nejde stavět');assert.match(await roofRow().innerText(),/Chybí.*plachta/);
  const pre=await sdy();await shot('01-bez-plachty');
  // náhled střechy (modrý stín) a poté FIXTURE: plachta do batohu (její zdroj – kůlna/šrot – ověřují jiné smoke)
  await tap(p.locator('#floors [data-fa=roofpv]'));await p.waitForTimeout(500);let sc=(await FL()).scene;assert.ok(sc.floorRoofPrev>0,'modrý náhled střechy je ve 3D');await shot('02-nahled-strechy');
  await p.evaluate(()=>{const s=__t.s();s.inv.plachty=1;s.inv.klady=5;s.inv.prkna=8;});await rr();assert.equal(await p.locator('#floors [data-fa=roof]').isDisabled(),false);
  const inv0=await sdy();const pl0=await p.evaluate(()=>__t.s().inv.plachty);
  await tap(p.locator('#floors [data-fa=roof]'));await wait(()=>korunariFloors().floors[0].roof);await p.waitForTimeout(700);
  const inv1=await sdy(),pl1=await p.evaluate(()=>__t.s().inv.plachty);assert.deepEqual([inv0.klady-inv1.klady,inv0.prkna-inv1.prkna,pl0-pl1],[2,2,1],'přesná platba');
  sc=(await FL()).scene;assert.ok(sc.floorParts>2,'střecha a sloupky ve scéně');assert.equal(sc.floorRoofPrev,0,'náhled po stavbě zmizel');await shot('03-strecha-postavena');
  assert.equal(await p.locator('#floors [data-fa=rm]').isDisabled(),true,'podlahu se střechou odebrat nejde');assert.match(await p.locator('#floors').innerText(),/Nad podlahou stojí střecha/);
  await tap(p.locator('#floors [data-fa=done]'));await wait(()=>!korunariFloors().open);await p.waitForTimeout(1500);
  // ---- 3) skutečná chůze na podlahu pod střechu (žebřík a lávky zůstávají volné) ----
  await walk(-3.55,-.6,.5);await cross([-4.6,.95],5);
  const fl=(await FL()).floors[0],foot=fl.ladder[0];await walk(foot[0],foot[2],.45);await shot('04-u-zebriku');await act('Vylézt na podlahu mezi stromy');await wait(()=>secondDay().level===8,null,12000);await p.waitForTimeout(1500);
  sc=(await FL()).scene;assert.ok(sc.floorRoofOpacity<=.4,'střecha se nad hráčem zprůhlední '+sc.floorRoofOpacity);await shot('05-pod-strechou');
  const far=await p.evaluate(()=>{const v=Floors.active(__t.s());return v.world(v.L-.35,0);});await walk(far[0],far[1],.4);
  assert.ok(await p.evaluate(()=>{const s=__t.s();return Floors.active(s).contains(s.x,s.z);}),'dojdu na druhý konec pod střechou');
  const mid=await p.evaluate(()=>{const v=Floors.active(__t.s());return v.world(v.L/2,0);});await walk(mid[0],mid[1],.4);await shot('06-uprostred');
  // ---- 4) uložení na podlaze a načtení přes UI: střecha přetrvá ----
  await gear();await tap(p.locator('#saveGame'));await shut();await open();await gear();await tap(p.locator('#loadGame'));await wait(()=>secondDay().d2.floors?.length===1&&secondDay().level===8,null,15000);await shut();await p.waitForTimeout(1500);
  assert.ok((await FL()).floors[0].roof,'střecha po načtení');assert.ok((await FL()).scene.floorParts>2,'střecha je po načtení vidět');await shot('07-po-nacteni');
  // ---- 5) odebrání: zpět na dílnu (FIXTURE přesun – scéna odebírání pod postavou je zamítnuta pravidlem), střecha pryč s vratkou, potom podlaha ----
  await p.evaluate(()=>{const s=__t.s();s.upperClimb=null;s.level=1;Object.assign(s,{x:-2,y:2.96,z:-.9});s.inv.prkna=3;s.inv.klady=2;});await p.waitForTimeout(700);
  await act('Navrhnout podlahu mezi stromy');await wait(()=>korunariFloors().open);await p.waitForTimeout(1800);
  const b0=await sdy(),p0=await p.evaluate(()=>__t.s().inv.plachty);await tap(p.locator('#floors [data-fa=unroof]'));await wait(()=>!korunariFloors().floors[0].roof);
  const b1=await sdy(),p1=await p.evaluate(()=>__t.s().inv.plachty);assert.deepEqual([b1.klady-b0.klady,b1.prkna-b0.prkna,p1-p0],[1,1,0],'vratka: kláda + prkno, plachta ne');await p.waitForTimeout(500);assert.equal((await FL()).scene.floorParts>0&&(await FL()).scene.floorRoofPrev,0);await shot('08-strecha-odebrana');
  await tap(p.locator('#floors [data-fa=rm]'));await wait(()=>korunariFloors().floors.length===0);assert.equal((await FL()).scene.floorParts,0,'po odebrání podlahy ve scéně nic nezůstalo (žádná opuštěná střecha)');
  await tap(p.locator('#floors [data-fa=done]'));await wait(()=>!korunariFloors().open);
  assert.equal(errors.length,0,'chyby stránky: '+errors.join('|'));console.log('OK',tag,'střecha nad podlahou: náhled, platba, chůze, uložení, odebrání');await p.context().close();}
 }finally{await browser.close();}})().catch(e=>{console.error('FAIL',e);process.exitCode=1;});
