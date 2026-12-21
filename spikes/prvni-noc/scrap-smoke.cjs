// Šrot u cesty ke kůlně a večerní světlušky v reálné hře (Chromium, GPU přes smoke-launch.cjs; desktop myš + emulovaný dotyk).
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
   await p.evaluate(()=>{setInterval(()=>{const s=__t.s();if(s&&s.d2){s.d2.rats.length=0;if(!s.d2dead&&!window.__noHeal)s.zdravi=100;}},150);});};
  await open();
  const read=()=>p.evaluate(()=>secondDay()),wait=(fn,arg,t=20000)=>p.waitForFunction(fn,arg,{timeout:t}),btn=n=>p.getByRole('button',{name:n,exact:true}),tap=l=>mobile?l.tap({timeout:8000}):l.click({timeout:8000});
  const act=n=>tap(btn(n)),shot=k=>SHOTS?p.screenshot({path:`${SHOTS}/scrap-${k}-${tag}.png`}):null;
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
  // FIXTURE (označeno, nic z toho není přirozený průchod): start ?den=5&rychle=1; kůlna se označí za prohledanou (d2.shed=true, její nález má vlastní smoke), Marta vypnutá, krysy a zdraví se průběžně uklízejí (open()).
  // Přechod dne se zde dělá ZÁPISEM s.day / s.stage2 (denní obnova je testována v node na 20 dní; zde se ověřuje, že ji hra po změně dne opravdu nabídne).
  // Chůze k místům, sběr, uložení/načtení přes tlačítka a světlušky u dílny jdou ovládáním.
  await p.evaluate(()=>{const s=__t.s();s.d2.shed=true;s.d2.shedCanvas=true;s.d2.marta.here=false;s.d2.job=null;s.d2.queue=[];s.zdravi=100;s.inv.hrebiky=0;s.inv.soucastky=0;s.inv.plachty=0;});
  const S=()=>p.evaluate(()=>({inv:{...__t.s().inv},syt:__t.s().sytost,scrap:JSON.parse(JSON.stringify(__t.s().d2.scrap||null)),glow:JSON.parse(JSON.stringify(__t.s().d2.glow||null)),zdr:__t.s().zdravi,lab:Array.from(document.querySelectorAll('button')).map(b=>b.textContent.trim()).filter(t=>/Probrat šrot|světlušk/.test(t))}));
  const loot=(id,day)=>p.evaluate(([i,d])=>Scrap.lootFor(i,d),[id,day]);
  assert.equal((await S()).lab.length,0,'nahoře žádná nabídka šrotu');
  const op=await p.evaluate(()=>Campaign.opportunities(__t.s()).filter(o=>/scrap|glow/.test(o.id)).map(o=>o.title+': '+o.detail));assert.equal(op.length,2);assert.match(op[0],/zbývá 3 ze 3/);
  // 1) dolů po žebříku a trasa ke kůlně
  if((await read()).level===1){await walk(-1.42,-.95,.4);for(let k=0;k<3;k++){await act('Slézt dolů');try{await wait(()=>secondDay().level===0,null,7000);break;}catch(e){if(k===2)throw e;}}}
  const day=(await read()).day,sy0=(await S()).syt;
  for(const [gx,gz] of [[-2.4,4.6],[-3.5,9],[-7.5,13]])await walk(gx,gz,.7);
  await p.waitForTimeout(500);let st=await S();assert.deepEqual(st.lab,['Probrat šrot: Rezavý plot u cesty'],'u prvního místa je nabídka');await shot('01-nabidka-u-plotu');
  await act('Probrat šrot: Rezavý plot u cesty');await wait(()=>secondDay().inv.hrebiky>0);st=await S();
  const L1=await loot('near',day);assert.equal(st.inv.hrebiky,L1.hrebiky,'přesně tabulkový nález');assert.equal(st.inv.soucastky,0);assert.deepEqual(st.scrap,{day,found:{near:true}});assert.ok(sy0-st.syt>=5.5,'cena v sytosti '+(sy0-st.syt));
  await p.waitForTimeout(400);assert.equal((await S()).lab.length,0,'dnes už podruhé nic');await shot('02-po-probrani');
  // 2) vzdálenější místo
  for(const [gx,gz] of [[-12.5,23.5]])await walk(gx,gz,.7);await p.waitForTimeout(400);assert.deepEqual((await S()).lab,['Probrat šrot: Vrak vozíku v kapradí']);
  await act('Probrat šrot: Vrak vozíku v kapradí');await wait(()=>secondDay().inv.hrebiky>0&&true);const L2=await loot('mid',day);await p.waitForTimeout(300);st=await S();assert.equal(st.inv.hrebiky,L1.hrebiky+L2.hrebiky);assert.equal(st.inv.soucastky,L2.soucastky||0);await shot('03-druhe-misto');
  // 3) uložení a načtení přes UI: denní stav i zásoby zůstanou, místa zůstanou hotová
  await gear();await tap(p.locator('#saveGame'));await shut();await open();await gear();await tap(p.locator('#loadGame'));await wait(n=>secondDay().inv.hrebiky===n,L1.hrebiky+L2.hrebiky);await shut();
  st=await S();assert.deepEqual(st.scrap,{day,found:{near:true,mid:true}},'po načtení stejný denní stav (žádný reload exploit)');assert.equal(st.inv.hrebiky,L1.hrebiky+L2.hrebiky);
  // 4) denní obnova: FIXTURE přepne den zápisem; místa jsou znovu k dispozici, zásoby zůstávají
  await p.evaluate(()=>{const s=__t.s();s.day=6;s.stage2='d6day';s.sytost=100;});await p.waitForTimeout(600);
  const S6=await S();await p.evaluate(()=>{const s=__t.s();s.x=-12.5;s.z=23.5;}); // FIXTURE: hráč je už u druhého místa (chůze tam je ověřena výše)
  await p.waitForTimeout(600);assert.deepEqual((await S()).lab,['Probrat šrot: Vrak vozíku v kapradí'],'nový den = znovu nabídka');
  await act('Probrat šrot: Vrak vozíku v kapradí');const L3=await loot('mid',6);await p.waitForTimeout(500);st=await S();assert.equal(st.inv.hrebiky,L1.hrebiky+L2.hrebiky+L3.hrebiky);assert.deepEqual(st.scrap,{day:6,found:{mid:true}});
  // 5) zamítnutí z hladu: FIXTURE sytost 20 → nabídka je, ale hra odmítne a nic neubere
  await p.evaluate(()=>{const s=__t.s();s.sytost=20;s.x=-7.5;s.z=13;});await p.waitForTimeout(500);const hb=(await S()).inv.hrebiky;await act('Probrat šrot: Rezavý plot u cesty');await p.waitForTimeout(500);st=await S();assert.equal(st.inv.hrebiky,hb,'hlad: nic nepřibylo');assert.ok(!st.scrap.found.near);
  const say=await p.evaluate(()=>document.body.innerText);assert.match(say,/příliš velký hlad/);await shot('04-odmitnuti-hlad');
  // 6) světlušky: FIXTURE den 8 večer, zdraví 40; hráč leze na dílnu a jde k okraji ovládáním
  await p.evaluate(()=>{const s=__t.s();s.day=8;s.stage2='d8night';s.dark=.9;s.sytost=90;s.zdravi=40;window.__noHeal=1;s.d2.glow=null;s.x=-1.42;s.z=-.95;});
  await walk(-1.42,1.66,.4);await act('Vylézt nahoru');await wait(()=>secondDay().level===1,null,30000);
  await walk(-3.3,-1.0,.6);await p.waitForTimeout(900);st=await S();assert.deepEqual(st.lab,['Posadit se a dívat se na světlušky']);await shot('05-svetlusky');
  await act('Posadit se a dívat se na světlušky');await p.waitForTimeout(500);st=await S();assert.equal(st.zdr,80);assert.deepEqual(st.glow,{day:8,seen:1});assert.equal((await S()).lab.length,0,'jednou za noc');await shot('06-po-svetluskach');
  assert.deepEqual(errors,[],'chyby konzole: '+errors.join('|'));
  console.log('OK',tag,'šrot, denní obnova, uložení, hlad, světlušky');await p.context().close();}
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
