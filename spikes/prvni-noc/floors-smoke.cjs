// První podlahový díl mezi stromy (milestone 6) v reálné hře: Chromium s GPU (smoke-launch.cjs), desktop myš + emulovaný dotyk (ne iPhone).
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
  // ---- 2) panel podlahy: bez prken = zamítnutí s důvodem; s prkny = náhled a stavba ----
  await act('Navrhnout podlahu mezi stromy');await wait(()=>korunariFloors().open);await p.waitForTimeout(2200);
  assert.equal(await p.locator('#floors [data-fa=build]').isDisabled(),true,'bez výběru nejde stavět');
  await tap(p.locator(`#floors [data-fa=sel][data-id=${beamId}]`));let f=await FL();assert.equal(f.preview.ok,false);assert.match(await p.locator('#floors .floors-info').innerText(),/Chybí \d+ prk.*potřeba \d+ prk/);assert.equal(await p.locator('#floors [data-fa=build]').isDisabled(),true);
  assert.ok(f.scene.floorPreview>0,'červený náhled je ve 3D');await shot('02-chybi-prkna');
  await p.evaluate(()=>{__t.s().inv.prkna=10;});await tap(p.locator(`#floors [data-fa=sel][data-id=${beamId}]`));await tap(p.locator(`#floors [data-fa=sel][data-id=${beamId}]`));f=await FL();
  assert.equal(f.preview.ok,true,f.preview.reason);const cost=f.preview.cost.prkna;assert.match(await p.locator('#floors .floors-info').innerText(),/m × 1 m = [\d.]+ m². Cena \d+ prk/);assert.match(await p.locator('#floors').innerText(),/Marta ani členové komunity po ní nechodí/);
  assert.equal((await FL()).floors.length,0,'náhled nic nepostavil');assert.equal((await sdy()).prkna,10);await shot('03-nahled-platny');
  await tap(p.locator('#floors [data-fa=build]'));await wait(()=>korunariFloors().floors.length===1);
  assert.equal((await sdy()).prkna,10-cost,'spotřeba přesně podle ceny');assert.deepEqual([(await sdy()).klady,(await sdy()).hrebiky],[6-(await B()).beams[0].cost.klady,6-(await B()).beams[0].cost.hrebiky],'klády a hřebíky netčeny podlahou');
  assert.equal((await FL()).scene.floors>0,true,'podlaha je ve scéně');await p.waitForTimeout(500);await shot('04-postaveno');
  await tap(p.locator('#floors [data-fa=done]'));await wait(()=>!korunariFloors().open);await p.waitForTimeout(1500);
  // ---- 3) nosný trám nejde odebrat ----
  await act('Navrhnout trámy mezi stromy');await wait(()=>korunariBeams().open);await p.waitForTimeout(2200);await tap(p.locator('#beams [data-w]').first());await p.waitForTimeout(400);
  assert.equal((await B()).beams.length,1,'trám pod podlahou zůstal');assert.match(await p.locator('#beams').innerText(),/podlah/i);await tap(p.locator('#beams [data-wa=done]'));await wait(()=>!korunariBeams().open);
  // ---- 4) skutečná chůze: dílna → západní plošina → žebřík → podlaha tam a zpět ----
  await walk(-3.55,-.6,.5);await cross([-4.6,.95],5);
  const fl=(await FL()).floors[0],foot=fl.ladder[0],top=fl.ladder[1];await walk(foot[0],foot[2],.45);await act('Vylézt na podlahu mezi stromy');await wait(()=>secondDay().level===8,null,12000);
  let me=await sdy();assert.ok(Math.abs(me.y-fl.y)<1e-6,'stojím ve výšce podlahy '+me.y);await shot('05-na-podlaze');
  const far=await p.evaluate(()=>{const v=Floors.active(__t.s());return v.world(v.L-.35,0);});await walk(far[0],far[1],.4);me=await sdy();
  assert.ok(await p.evaluate(()=>{const s=__t.s();return Floors.active(s).contains(s.x,s.z);}),'jsem uvnitř podlahy na druhém konci '+JSON.stringify(me));await shot('06-druhy-konec');
  // pokus vyjít za kmen: pozice zůstane uvnitř (kolize/clamp), hráč nepropadne
  await walk(far[0]-3,far[1]-.6,.3).catch(()=>{});me=await sdy();assert.equal(me.level,8);assert.ok(await p.evaluate(()=>{const s=__t.s();return Floors.active(s).contains(s.x,s.z);}),'nevyšel jsem z podlahy');assert.ok(Math.abs(me.y-fl.y)<1e-6);
  // odebrání pod postavou je zamítnuto
  const rm=await p.evaluate(id=>Floors.check(__t.s(),{op:'remove',id}),fl.id);assert.equal(rm.ok,false);assert.match(rm.reason,/slez/i);
  await walk(top[0],top[2],.5);await act('Slézt z podlahy dolů');await wait(()=>secondDay().level===5,null,12000);me=await sdy();assert.ok(Math.abs(me.y-3.05)<.05,'zpět na plošině '+me.y);await shot('07-zpet-dole');
  // ---- 5) uložit → načíst přes UI; podlaha přetrvá a je dál pochozí ----
  const prk=(await sdy()).prkna;await gear();await tap(p.locator('#saveGame'));await shut();await open();await gear();await tap(p.locator('#loadGame'));await wait(()=>secondDay().d2.floors?.length===1);await shut();await p.waitForTimeout(1200);
  assert.equal((await sdy()).prkna,prk,'po načtení stejná prkna');assert.equal((await FL()).floors[0].id,fl.id);assert.equal((await FL()).scene.floors>0,true,'podlaha je po načtení vidět');
  const lv=(await read()).level;if(lv!==5){await walk(-1.42,1.66,.4);await act('Vylézt nahoru');await walk(-3.55,-.6,.5);await cross([-4.6,.95],5);}
  await walk(foot[0],foot[2],.45);await act('Vylézt na podlahu mezi stromy');await wait(()=>secondDay().level===8,null,12000);await shot('08-po-nacteni');
  // uložení PŘÍMO NA PODLAZE (level 8 musí projít kontrolou savu) a načtení: hráč stojí na podlaze
  await gear();await tap(p.locator('#saveGame'));assert.match(await p.locator('#saveStatus').innerText(),/uložen/i);await shut();await open();await gear();await tap(p.locator('#loadGame'));await wait(()=>secondDay().level===8,null,12000);await shut();await p.waitForTimeout(800);
  me=await sdy();assert.ok(Math.abs(me.y-fl.y)<1e-6&&await p.evaluate(()=>{const s=__t.s();return Floors.active(s).contains(s.x,s.z);}),'po načtení stojím na podlaze '+JSON.stringify(me));
  // ---- 6) starý a poškozený save (FIXTURE: zápis do localStorage) ----
  const KEY='korunari.prvniNoc.save',snap=await p.evaluate(k=>localStorage.getItem(k),KEY);assert.ok(snap,'ruční save existuje');
  const tamper=async fn=>{await p.evaluate(([k,src,fnS])=>{const o=JSON.parse(src);(new Function('o',fnS))(o);localStorage.setItem(k,JSON.stringify(o));},[KEY,snap,fn]);await open();await gear();await tap(p.locator('#loadGame'));await shut();await p.waitForTimeout(1200);};
  await tamper('delete o.state.d2.floors;delete o.state.d2.floorSerial;o.state.level=5;o.state.y=3.05;'); // starý save: trám bez podlahy
  let st=await sdy();assert.equal((await FL()).floors.length,0,'starý save: žádná podlaha');assert.equal((await B()).beams.length,1,'trám zůstal');assert.equal(st.prkna,prk,'bez úniku prken');assert.equal((await FL()).scene.floors,0);
  await tamper('o.state.d2.floors=[null,{id:"x"},7,{id:"p1",beam:"t1",a:[null,0]}];'); // poškozená data
  st=await sdy();assert.equal((await FL()).floors.length,0,'poškozená data vyčištěna');assert.ok(Number.isFinite(st.x)&&Number.isFinite(st.y)&&Number.isFinite(st.z));
  await tamper('o.state.d2.floors=[];o.state.level=8;o.state.x=-7.5;o.state.y=5.5;o.state.z=2;'); // hráč na podlaze, která neexistuje
  st=await sdy();assert.equal(st.level,5,'hráč bez podlahy je zpět na plošině');assert.ok(Math.abs(st.y-3.05)<.05);await p.waitForTimeout(500);assert.equal((await p.evaluate(()=>document.body.dataset.ready)),'1');
  // ---- 7) odebrání podlahy: vrátí polovinu prken, trám zůstane ----
  await p.evaluate(snapS=>{localStorage.setItem('korunari.prvniNoc.save',snapS);},snap);await open();await gear();await tap(p.locator('#loadGame'));await wait(()=>secondDay().d2.floors?.length===1);await shut();await p.waitForTimeout(800);
  if((await read()).level!==1&&(await read()).level!==5){}
  if((await read()).level===5){await walk(-3.55,.6,.8).catch(()=>{});}
  await p.evaluate(()=>{const s=__t.s();s.level=1;Object.assign(s,{x:-2,y:2.96,z:-.9});});await p.waitForTimeout(500);
  await act('Navrhnout podlahu mezi stromy');await wait(()=>korunariFloors().open);await p.waitForTimeout(1800);const before=(await sdy()).prkna;
  await tap(p.locator('#floors [data-fa=rm]'));await wait(()=>korunariFloors().floors.length===0);st=await sdy();assert.equal(st.prkna,before+Math.floor(cost/2),'vrácena polovina prken');assert.equal((await B()).beams.length,1,'trám zůstal');
  await shot('09-odebrano');await tap(p.locator('#floors [data-fa=done]'));await wait(()=>!korunariFloors().open);await p.waitForTimeout(800);assert.equal((await FL()).scene.floors,0,'podlaha zmizela ze scény');
  assert.equal(errors.length,0,'chyby stránky: '+errors.join('|'));console.log('OK',tag,'cena',cost,'prkna');await p.context().close();}
 }finally{await browser.close();}})().catch(e=>{console.error('FAIL',e);process.exitCode=1;});
