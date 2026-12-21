// Trámový editor – první řez v reálné hře (Chromium, GPU přes smoke-launch.cjs; desktop myš + emulovaný dotyk).
// FIXTURE (nic z toho není reálný průchod): start ?den=5&rychle=1; příznaky lávek bridgeWest/bridgeFar/bridgeEast = true (jejich stavbu má bridges-smoke),
// Marta vypnutá a bez zakázek. Materiál: nejdřív klády 0 a hřebíky 0 (reálné zamítnutí), potom zápisem do s.inv klády 12 a hřebíky 10 (sběr klád má vlastní smoke).
// Reálně ovládáním: otevření editoru z akce u kmene, klik myší/dotykem na kotvy ve 3D, náhledy (nedostatek materiálu / příliš dlouhý / blokuje žebřík / platný),
// postavení, zavření (trám zůstane ve scéně), odebrání s vrácením klád, uložení a načtení tlačítky v nastavení.
// node beams-smoke.cjs [url]  (PW, CHROME, SHOTS=složka snímků, DESKTOP_ONLY / MOBILE_ONLY)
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
  const act=n=>tap(btn(n)),shot=k=>SHOTS?p.screenshot({path:`${SHOTS}/tram-${k}-${tag}.png`}):null;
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
  const B=()=>p.evaluate(()=>korunariBeams());
  await p.evaluate(()=>{const s=__t.s();Object.assign(s.d2,{bridgeWest:true,bridgeFar:true,bridgeEast:true});s.d2.marta.here=false;s.d2.job=null;s.d2.queue=[];Object.assign(s.inv,{klady:0,hrebiky:0});s.zdravi=100;s.d2.rats.length=0;});
  await p.waitForTimeout(800);
  if((await read()).level!==1){await walk(-1.42,1.66,.4);await act('Vylézt nahoru');await wait(()=>secondDay().level===1);}
  const openEd=async()=>{await act('Navrhnout trámy mezi stromy');await wait(()=>korunariBeams().open);await p.waitForTimeout(2600);};
  const info=()=>p.locator('#beams .wires-info').innerText();
  const pick=async(x,y,A)=>{await clickWorld(A[x].pos);await clickWorld(A[y].pos);return (await B()).ui;};
  const clr=()=>tap(p.locator('#beams [data-wa=clear]'));
  await openEd();await shot('01-editor');
  const A=await p.evaluate(()=>Object.fromEntries(Beams.anchors(__t.s()).map(a=>[a.id,a])));
  for(const k of ['beam:main-low','beam:main-high','beam:west','beam:far','beam:garden'])assert.ok(A[k],'kotva '+k);
  assert.equal((await B()).scene.markers,20,'20 kotev ve 3D (7 původních + 13 pevných smrků)');
  // kotvy jsou u skutečných stromů ve scéně
  const trees=await p.evaluate(()=>{const tr=korunariTrees();return Object.values(Beams.anchors(__t.s())).map(a=>tr.some(q=>Math.hypot(q.x-a.tree[0],q.z-a.tree[1])<.7));});assert.ok(trees.every(Boolean),'každá kotva má ve scéně skutečný strom: '+trees);
  // ---- 1) nedostatek materiálu ----
  let ui=await pick('beam:main-high','beam:west',A);assert.equal(ui.preview.ok,false);assert.match(await info(),/Chybí .*klád.*hřebík/);assert.equal(await p.locator('#beams [data-wa=connect]').isDisabled(),true);await shot('02-chybi-material');await clr();
  // FIXTURE: materiál
  await p.evaluate(()=>{Object.assign(__t.s().inv,{klady:12,hrebiky:10});});await p.waitForTimeout(300);
  // ---- 2) příliš dlouhý, blokuje žebřík, stejný strom ----
  ui=await pick('beam:main-high','beam:garden',A);assert.equal(ui.preview.ok,false);assert.match(await info(),/delší než 8 m.*délka \d+\.\d m, nejvýš 8 m/);await shot('03-prilis-dlouhy');await clr();
  ui=await pick('beam:main-low','beam:west',A);assert.equal(ui.preview.ok,false);assert.match(await info(),/žebřík|lávk/i);await clr();
  ui=await pick('beam:main-low','beam:main-high',A);assert.equal(ui.preview.ok,false);assert.match(await info(),/stejném stromě/);await clr();
  assert.deepEqual([(await B()).klady,(await B()).hrebiky,(await B()).beams.length],[12,10,0],'zamítnutí nic neutratila');
  // ---- 3) platný trám: náhled, cena, postavení ----
  ui=await pick('beam:main-high','beam:west',A);assert.equal(ui.preview.ok,true,ui.preview.reason);assert.match(await info(),/m z nejvýš 8 m\. Cena \d+ klád \+ 2 hřebíky/);const cA=ui.preview.cost;assert.equal((await B()).beams.length,0,'náhled nic nepostavil');await shot('04-nahled-platny');
  await tap(p.locator('#beams [data-wa=connect]'));await wait(()=>korunariBeams().beams.length===1);
  let st=await B();assert.deepEqual([st.klady,st.hrebiky],[12-cA.klady,10-cA.hrebiky],'spotřeba přesně podle ceny');assert.ok(st.scene.beams>=1,'trám je ve scéně');assert.match(await p.locator('#beams .wires-power').textContent(),/není pochozí/);
  // druhý trám
  ui=await pick('beam:far','beam:main-low',A);assert.equal(ui.preview.ok,true,ui.preview.reason);const c2=ui.preview.cost;await tap(p.locator('#beams [data-wa=connect]'));await wait(()=>korunariBeams().beams.length===2);
  st=await B();assert.deepEqual([st.klady,st.hrebiky],[12-cA.klady-c2.klady,10-cA.hrebiky-c2.hrebiky]);
  // duplicita
  ui=await pick('beam:west','beam:main-high',A);assert.equal(ui.preview.ok,false);assert.match(await info(),/už trám stojí/);await clr();
  await shot('05-dva-tramy');
  // ---- 4) zavřít: trámy zůstávají ve světě, značky zmizí ----
  await tap(p.locator('#beams [data-wa=done]'));await wait(()=>!korunariBeams().open);await p.waitForTimeout(2200);
  st=await B();assert.equal(st.beams.length,2);assert.ok(st.scene.beams>=2);assert.equal(st.scene.markers,0);assert.equal(await p.locator('#beams').isVisible(),false);await shot('06-mimo-editor');
  // ---- 5) uložit → načíst přes UI ----
  const klady1=st.klady,hreb1=st.hrebiky;await gear();await tap(p.locator('#saveGame'));await shut();await open();await gear();await tap(p.locator('#loadGame'));await wait(()=>secondDay().d2.beams?.length===2);await shut();
  st=await B();assert.deepEqual([st.klady,st.hrebiky,st.beams.length],[klady1,hreb1,2],'po načtení beze změny');assert.deepEqual(st.beams.map(b=>b.id),['t1','t2']);
  // ---- 6) odebrání: vrátí klády, hřebíky ne ----
  if((await read()).level!==1){await walk(-1.42,1.66,.4);await act('Vylézt nahoru');await wait(()=>secondDay().level===1);}
  await openEd();assert.equal(await p.locator('#beams [data-w]').count(),2);const btnTxt=await p.locator('#beams [data-w]').first().innerText();assert.match(btnTxt,/Odebrat \(vrátí \d+ klád\)/);
  await tap(p.locator('#beams [data-w]').first());await wait(()=>korunariBeams().beams.length===1);
  st=await B();assert.equal(st.klady,klady1+cA.klady,'vrátily se klády');assert.equal(st.hrebiky,hreb1,'hřebíky se nevrací');assert.match(await info(),/hřebíky se .*ohnou/);await shot('07-odebrano');
  // Nová skutečná kotva na pevném stromu; klikání v editoru, nikoli přímý zápis trámu.
  ui=await pick('beam:mid:0','beam:main-high',A);assert.equal(ui.preview?.ok,true,ui.preview?.reason||JSON.stringify(ui));
  await tap(p.locator('#beams [data-wa=connect]'));await wait(()=>korunariBeams().beams.some(b=>b.a==='beam:mid:0'||b.b==='beam:mid:0'));await shot('08-novy-strom');
  await tap(p.locator('#beams [data-wa=done]'));await wait(()=>!korunariBeams().open);
  await gear();await tap(p.locator('#saveGame'));await shut();await open();await gear();await tap(p.locator('#loadGame'));await wait(()=>secondDay().d2.beams?.some(b=>b.a==='beam:mid:0'||b.b==='beam:mid:0'));await shut();
  assert.equal(errors.length,0,'chyby stránky: '+errors.join('|'));console.log('OK',tag,'ceny',JSON.stringify(cA),JSON.stringify(c2));await p.context().close();}
 }finally{await browser.close();}})().catch(e=>{console.error('FAIL',e);process.exitCode=1;});
