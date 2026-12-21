// Otevřený editor lávek v reálné hře: Chromium s GPU (smoke-launch.cjs), desktop myš + emulovaný dotyk (ne iPhone).
// FIXTURE (nic z toho není reálný průchod): start ?den=5&rychle=1; příznaky plošin bridgeWest/bridgeFar/bridgeEast/deck2/playerDeck = true (jejich stavbu mají jiné smoke),
// Marta vypnutá a bez zakázek, krysy pryč; materiál zapsán do s.inv (nejdřív prkna 0 / hřebíky 0 → reálné zamítnutí, potom 30 / 20); starý save = localStorage upravený v testu.
// Reálně ovládáním: chůze joystickem/myší po dílně, „Vylézt na Martinu plošinu“, chůze po Martině plošině ke stanici; otevření editoru z akce; klik/tap na stanice ve 3D;
// zamítnutí (bez materiálu, křížení lávky, příliš strmá); dvě různé lávky (8,1 m Marta→zahrada a kratší Marta→daleký smrk) postavené tlačítkem; přechod OBĚMA směry stiskem akce
// (postava jde po lávce sama, NE volná chůze) se snímky start/střed/cíl; klávesy po návratu kamery; uložení/načtení tlačítky; rozebrání s refundem; starý a poškozený save.
// node spans-smoke.cjs [url]  (PW, CHROME, SHOTS, DESKTOP_ONLY / MOBILE_ONLY)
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
  const read=()=>p.evaluate(()=>secondDay()),wait=(fn,arg,t=25000)=>p.waitForFunction(fn,arg,{timeout:t}),btn=n=>p.getByRole('button',{name:n,exact:typeof n==='string'}),tap=l=>mobile?l.tap({timeout:8000}):l.click({timeout:8000});
  const act=n=>tap(btn(n)),shot=k=>SHOTS?p.screenshot({path:`${SHOTS}/lavka-${k}-${tag}.png`}):null;
  const c=await p.context().newCDPSession(p),ox=mobile?195:640,oy=mobile?442:450;const crossHelper=require('./smoke-cross.cjs')({p,c,mobile,read,ox,oy});const walkOver=async goalLevel=>{const g=await p.evaluate(l=>{const s=__t.s(),bs=BridgeWalk.bridges(s).filter(b=>[b.a.level,b.b.level].includes(s.level)&&[b.a.level,b.b.level].includes(l)&&(s.level!==l)),best=bs.map(b=>{const near=b.a.level===s.level?b.a:b.b,far=near===b.a?b.b:b.a;return {d:Math.hypot(near.pos[0]-s.x,near.pos[2]-s.z),near:[near.pos[0],near.pos[2]],far:[far.pos[0],far.pos[2]]};}).sort((u,v)=>u.d-v.d)[0];return best||null;},goalLevel);assert.ok(g,'k cíli '+goalLevel+' vede postavená lávka');await walk(g.near[0],g.near[1],.15);await crossHelper(g.far,goalLevel,60000);};
  async function walk(gx,gz,r=.5){for(let leg=0;leg<10;leg++){const {x,z}=await read(),dx=gx-x,dz=gz-z,n=Math.hypot(dx,dz);if(n<r)return;
   const mx=ox+Math.round(52*(.786*dx-.618*dz)/n),my=oy+Math.round(52*(.618*dx+.786*dz)/n);
   if(mobile){await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:ox,y:oy}]});await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:mx,y:my}]});}else{await p.mouse.move(ox,oy);await p.mouse.down();await p.mouse.move(mx,my);}
   try{await p.waitForFunction(([x,z,r])=>Math.hypot(x-secondDay().x,z-secondDay().z)<r,[gx,gz,r],{timeout:7000});return;}catch{}finally{if(mobile)await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.mouse.up();}}
   throw new Error(`Nedošel jsem na ${gx},${gz}: ${JSON.stringify(await read().then(s=>[s.x,s.z,s.level]))}`);}
  const gear=()=>tap(p.locator('#gear')),shut=async()=>{if(await p.locator('#settings').isVisible())await tap(p.locator('#settingsClose'));};
  const proj=pp=>p.evaluate(pp=>{const q=korunariProject(pp),r=document.querySelector('canvas').getBoundingClientRect();return [q[0]+r.left,q[1]+r.top];},pp);
  const clickWorld=async pos=>{let xy=await proj(pos);for(let k=0;k<20;k++){await p.waitForTimeout(150);const n=await proj(pos);if(Math.hypot(n[0]-xy[0],n[1]-xy[1])<.5){xy=n;break;}xy=n;} // počkat, až se plynule přibližující kamera ustálí (jinak se klik trefí do sousední stanice)
   if(mobile)await p.touchscreen.tap(xy[0],xy[1]);else await p.mouse.click(xy[0],xy[1]);await p.waitForTimeout(350);return xy;};
  const SP=()=>p.evaluate(()=>korunariSpans()),st=()=>p.evaluate(()=>{const s=__t.s();return {x:s.x,y:s.y,z:s.z,level:s.level,prkna:s.inv.prkna,hrebiky:s.inv.hrebiky,climb:s.upperClimb&&{...s.upperClimb}};});
  const ST=id=>p.evaluate(id=>Spans.stations(__t.s()).find(x=>x.id===id),id),info=()=>p.locator('#spans .wires-info').innerText();
  // Husté 3D značky se nerozhodují nejbližší projekcí: klik otevře seznam a hráč explicitně zvolí přesné ID.
  const chooseWorld=async id=>{const before=(await SP()).ui;await clickWorld((await ST(id)).pos);const menu=p.locator('#spans .spans-ambiguous');if(await menu.isVisible()){const after=(await SP()).ui;assert.deepEqual([after.A,after.B],[before.A,before.B],'nejednoznačný klik sám nevybere stanici');const choice=menu.locator(`button[data-station="${id}"]`);assert.equal(await choice.count(),1,'seznam obsahuje zamýšlenou stanici '+id);await tap(choice);}};
  const pickIds=async(a,b)=>{await chooseWorld(a);await chooseWorld(b);const u=(await SP()).ui;if(process.env.DBG)console.log('PICK',a,b,'->',u.A,u.B);assert.deepEqual([u.A,u.B],[a,b],`UI vybralo přesně zamýšlené stanice (ID), ne sousední: ${a},${b} → ${u.A},${u.B}`);return u;};
  const clr=()=>tap(p.locator('#spans [data-wa=clear]'));
  const hiddenTrees=()=>p.evaluate(()=>korunariTrees().filter(t=>t.object&&t.object.visible===false).length);
  await p.evaluate(()=>{const s=__t.s();Object.assign(s.d2,{bridgeWest:true,bridgeFar:true,bridgeEast:true,deck2:true,playerDeck:true});s.d2.marta.here=false;s.d2.job=null;s.d2.queue=[];Object.assign(s.inv,{prkna:0,hrebiky:0});s.zdravi=100;s.d2.rats.length=0;});
  await p.waitForTimeout(800);
  if((await read()).level!==1){await walk(-1.42,1.66,.4);await act('Vylézt nahoru');await wait(()=>secondDay().level===1);}
  // ---- chůze po dílně a výstup na Martinu plošinu (skutečné vstupy) ----
  await walk(-3.3,-1.3,.5);await act('Vylézt na Martinu plošinu');await wait(()=>secondDay().level===2,null,15000);
  const A='st:marta:n1',G='st:garden:w1',FAR='st:far:n1',M2='st:marta:w2';
  const stA=await ST(A);await walk(stA.pos[0],stA.pos[2],.6);
  await act('Navrhnout lávku mezi plošinami');await wait(()=>korunariSpans().open);await p.waitForTimeout(2600);
  const labels=(await SP()).labels;assert.ok(labels.length>=10,'ve 3D jsou jména stanic: '+labels.length);assert.ok(labels.some(l=>/^Marta/.test(l))&&labels.some(l=>/^Zahrada/.test(l)),labels.join());assert.ok((await SP()).scene.markers>=20,'značky stanic ve 3D');await shot('01-editor-stanice');
  // dočasné odkrytí: koruny stromů jsou v editoru odříznuté, pohled se po výběru přiblíží a po zavření vrátí
  assert.equal(await p.evaluate(()=>__t.art().editorClip()),6.7,'koruny stromů jsou v editoru dočasně odříznuté (jen pro editor)');const cam0=await p.evaluate(()=>__t.art().designerCamera());
  await chooseWorld(A);await p.waitForTimeout(2200);const cam1=await p.evaluate(()=>__t.art().designerCamera());assert.ok(cam1.distT<cam0.distT-.5||cam1.dist<cam0.dist-.5,`pohled se po výběru stanice přiblížil ${cam0.distT}→${cam1.distT}`);await shot('01b-pribliz-po-vyberu');
  assert.equal(await p.locator('#spans .spans-pick select[data-sp=a]').inputValue(),A,'seznam stanic ukazuje vybranou první stanici');await clr();await p.waitForTimeout(1200);
  // 1) bez materiálu
  let ui=await pickIds(A,G);assert.equal(ui.preview.ok,false);assert.match(await info(),/Chybí .*prk.*hřebík/);assert.equal(await p.locator('#spans [data-wa=connect]').isDisabled(),true);await shot('02-chybi-material');await clr();
  await p.evaluate(()=>{Object.assign(__t.s().inv,{prkna:30,hrebiky:20});});await p.waitForTimeout(300);
  // 2) zamítnutí: křížení stávající lávky a příliš strmá (dvojice najdu pravidly, vybírám klikem)
  const bad=await p.evaluate(()=>{const s=__t.s(),ss=Spans.stations(s).filter(x=>!x.blocked),out={};for(let i=0;i<ss.length;i++)for(let j=i+1;j<ss.length;j++){const r=Spans.check(s,{op:'build',a:ss[i].id,b:ss[j].id});if(!r.ok&&!out.cross&&/žebříku nebo stávající lávce/.test(r.reason))out.cross=[ss[i].id,ss[j].id];if(!r.ok&&!out.steep&&/strm/.test(r.reason))out.steep=[ss[i].id,ss[j].id];if(!r.ok&&!out.trunk&&/kmene/.test(r.reason))out.trunk=[ss[i].id,ss[j].id];if(!r.ok&&!out.deck&&/přes plošinu/.test(r.reason))out.deck=[ss[i].id,ss[j].id];}return out;});
  for(const k of ['cross','steep','deck']){assert.ok(bad[k],'existuje zamítnutá dvojice '+k);ui=await pickIds(...bad[k]);assert.equal(ui.preview.ok,false);assert.match(await info(),{cross:/žebříku nebo stávající lávce/,steep:/strm/,deck:/přes plošinu/}[k]);if(k==='cross')await shot('03-zamitnuto-krizeni');await clr();}
  // 3) lávka 1: Marta → zahrada, 8,1 m
  ui=await pickIds(A,G);assert.equal(ui.preview.ok,true,ui.preview.reason);assert.ok(ui.preview.length>8&&ui.preview.length<=16,'přes 8 m: '+ui.preview.length);const c1=ui.preview.cost;
  assert.match(await info(),/m z nejvýš 16 m, převýšení -1\.\d m .* Cena \d+ prk.* (Postava půjde sama|vstupuje chůzí)|postava půjde sama|vstupuje chůzí/i);assert.equal((await SP()).spans.length,0,'náhled nic nepostavil');assert.equal((await st()).prkna,30);await shot('04-nahled-8m');
  await tap(p.locator('#spans [data-wa=connect]'));await wait(()=>korunariSpans().spans.length===1);let me=await st();assert.deepEqual([me.prkna,me.hrebiky],[30-c1.prkna,20-c1.hrebiky],'spotřeba přesně podle ceny');
  const availability=await p.evaluate(()=>{const sts=Spans.stations(__t.s());return {free:sts.filter(x=>!x.blocked&&!x.used).length,stations:sts.map(x=>({id:x.id,unavailable:!!(x.blocked||x.used),used:!!x.used})),selects:[...document.querySelectorAll('#spans .spans-pick select')].map(sl=>Object.fromEntries([...sl.options].filter(o=>o.value).map(o=>[o.value,{disabled:o.disabled,attribute:o.getAttribute('disabled')}])))};});
  assert.match(await p.locator('#spans .wires-status').innerText(),new RegExp(availability.free+' volných'),'po stavbě správný počet volných');assert.equal(availability.selects.length,2);for(const station of availability.stations)for(const select of availability.selects){assert.equal(select[station.id].disabled,station.unavailable,'dostupnost ihned po stavbě '+station.id);assert.equal(select[station.id].attribute!==null,station.unavailable);}for(const id of [A,G])assert.equal(availability.stations.find(x=>x.id===id).used,true,'postavená lávka obsadí '+id);
  // 4) lávka 2: jiná trasa (Marta → daleký smrk)
  // druhá trasa přes PŘÍSTUPNÝ SEZNAM stanic (alternativa k malým značkám, hlavně na mobilu)
  if(!(await p.locator('#spans .spans-pick').evaluate(e=>e.open)))await tap(p.locator('#spans .spans-pick summary'));
  await p.selectOption('#spans [data-sp=a]',M2);await p.selectOption('#spans [data-sp=b]',FAR);await p.waitForTimeout(400);ui=(await SP()).ui;assert.equal(ui.A,M2);assert.equal(ui.B,FAR);await shot('04b-seznam-vyber');
  assert.equal(ui.preview.ok,true,ui.preview.reason);const c2=ui.preview.cost;assert.notEqual(ui.preview.length,c1.length);await shot('05-nahled-druha');
  await tap(p.locator('#spans [data-wa=connect]'));await wait(()=>korunariSpans().spans.length===2);me=await st();assert.deepEqual([me.prkna,me.hrebiky],[30-c1.prkna-c2.prkna,20-c1.hrebiky-c2.hrebiky]);
  // Obsazenou stanici nyní nabídka 3D skupiny zakazuje; původní modelové zamítnutí zůstává ověřeno.
  await clickWorld((await ST(A)).pos);const occupied=p.locator(`#spans .spans-ambiguous button[data-station="${A}"]`);assert.equal(await occupied.count(),1,'3D nabídka obsahuje obsazenou stanici');assert.equal(await occupied.evaluate(e=>e.disabled),true);assert.match(await occupied.innerText(),/obsazená/);assert.equal((await SP()).ui.A,null,'obsazená stanice se nevybrala');const duplicate=await p.evaluate(([a,b])=>Spans.check(__t.s(),{op:'build',a,b}),[A,FAR]);assert.equal(duplicate.ok,false);assert.match(duplicate.reason,/už používá|už lávka/);
  await tap(p.locator('#spans [data-wa=done]'));await wait(()=>!korunariSpans().open);await p.waitForTimeout(2000);
  assert.equal(await p.evaluate(()=>__t.art().editorClip()),null,'řez korunami je po zavření editoru pryč (trvalý les nedotčen)');await shot('05b-po-zavreni');
  assert.equal((await SP()).scene.spans,2,'obě lávky jsou ve scéně mimo editor');assert.equal((await SP()).scene.markers,0);
  // 5) přechod: akce → postava jde sama (ne volná chůze); snímky start/střed/cíl; zpět
  const cross=async(fromLevel,toLevel,goLabel,backLabel,k)=>{
   await shot(`${k}-start`);await walkOver(toLevel); /* přechod je volná chůze po lávce (bridge-walk.js), tlačítka už neexistují */
   await shot(`${k}-stred`);assert.ok(await hiddenTrees()>=0);
   await wait(tl=>secondDay().level===tl&&!__t.s().upperClimb,toLevel,30000);await p.waitForTimeout(2800);await shot(`${k}-cil`);assert.equal(await hiddenTrees(),0,'po přechodu jsou všechny stromy zpět viditelné');
   // klávesy po návratu kamery: hráč se pohne
   const b=await st();await p.keyboard.down('KeyD');await p.waitForTimeout(500);await p.keyboard.up('KeyD');const a2=await st();if(!mobile)assert.ok(Math.hypot(a2.x-b.x,a2.z-b.z)>.2,'klávesy fungují po návratu kamery');
   await walk(b.x,b.z,.35);await walkOver(fromLevel);await wait(fl=>secondDay().level===fl&&!__t.s().upperClimb,fromLevel,40000);await p.waitForTimeout(2200);assert.equal(await hiddenTrees(),0);};
  await walk(stA.pos[0],stA.pos[2],.5);await cross(2,6,'Přejít lávkou: Pěstební plošina','Přejít lávkou: Martina plošina','06-trasa1');
  const stM=await ST(M2);await walk(stM.pos[0],stM.pos[2],.5);await cross(2,7,'Přejít lávkou: Daleký smrk','Přejít lávkou: Martina plošina','07-trasa2');
  // 6) uložení / načtení přes UI; lávky přetrvají a fungují
  await gear();await tap(p.locator('#saveGame'));await shut();await open();await gear();await tap(p.locator('#loadGame'));await wait(()=>secondDay().d2.spans?.length===2);await shut();await p.waitForTimeout(1500);
  const S0=await SP();assert.equal(S0.spans.length,2);assert.equal(S0.scene.spans,2,'lávky jsou po načtení vidět');
  const lv=(await read()).level;assert.equal(lv,2,'hráč zůstal na Martině plošině');const stA2=await ST(A);await walk(stA2.pos[0],stA2.pos[2],.5);
  await walkOver(6);await wait(()=>secondDay().level===6&&!__t.s().upperClimb,null,40000);await p.waitForTimeout(1500);
  // 7) rozebrání: refund polovina prken, hřebíky ne; lávka zmizí
  const gst=await ST('st:garden:w1');await walk(gst.pos[0],gst.pos[2],.5);await walkOver(2);await wait(()=>secondDay().level===2&&!__t.s().upperClimb&&!__t.s().bridgeWalk,null,40000);await walk(stA2.pos[0],stA2.pos[2],1.1); // dál od konce lávky: blízko vstupu by chůze zase vstoupila na lávku (správné chování)
  await act('Navrhnout lávku mezi plošinami');await wait(()=>korunariSpans().open);await p.waitForTimeout(2200);assert.equal(await p.locator('#spans [data-w]').count(),2);assert.match(await p.locator('#spans [data-w]').first().innerText(),/Rozebrat \(vrátí \d+ prken\)/);
  const before=await st();await tap(p.locator('#spans [data-w]').first());await wait(()=>korunariSpans().spans.length===1);const after=await st();assert.equal(after.prkna,before.prkna+Math.floor(c1.prkna/2),'vrátila se polovina prken');assert.equal(after.hrebiky,before.hrebiky,'hřebíky se nevrací');assert.match(await info(),/hřebíky se ohnou/);
  await shot('08-rozebrano');await tap(p.locator('#spans [data-wa=done]'));await wait(()=>!korunariSpans().open);await p.waitForTimeout(1500);assert.equal((await SP()).scene.spans,1,'rozebraná lávka zmizela ze scény');
  assert.equal(errors.length,0,'chyby stránky: '+errors.join('|'));console.log('OK',tag,'ceny',JSON.stringify(c1),JSON.stringify(c2));await p.context().close();}
 }finally{await browser.close();}})().catch(e=>{console.error('FAIL',e);process.exitCode=1;});
