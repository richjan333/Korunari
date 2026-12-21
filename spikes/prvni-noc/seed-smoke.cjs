// Nouzová sadba (0 osiva, 0 brambor) v reálné hře (Chromium, GPU přes smoke-launch.cjs; desktop myš + emulovaný dotyk).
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
  const act=n=>tap(btn(n)),shot=k=>SHOTS?p.screenshot({path:`${SHOTS}/seed-${k}-${tag}.png`}):null;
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
  // FIXTURE (označeno, není přirozený průchod): start ?den=5&rychle=1; zahrada je postavená a sklizená (garden/harvested/bridgeEast zápisem), osivo, brambory, konzervy i regály prázdné, kůlna NEprohledaná, Marta vypnutá, krysy a zdraví se uklízejí (open()).
  // Chůze k potoku a vykopání jde ovládáním; na záhonek se hráč PŘESUNE zápisem (cesta po lávkách je v jiných smoke), osázení klikem; uložení/načtení přes tlačítka.
  await p.evaluate(()=>{const s=__t.s(),d=s.d2;Object.assign(d,{bridgeEast:true,garden:true,planted:false,harvested:true,grow:1,store:{},shed:false});d.marta.here=false;d.job=null;d.queue=[];Object.assign(s.inv,{osivo:0,brambory:0,konzervy:0});s.sytost=95;});
  const S=()=>p.evaluate(()=>({o:__t.s().inv.osivo,b:__t.s().inv.brambory,syt:__t.s().sytost,pl:__t.s().d2.planted,sf:JSON.parse(JSON.stringify(__t.s().d2.seedFind||null)),lab:Array.from(document.querySelectorAll('button')).map(b=>b.textContent.trim()).filter(t=>/kořínky|osázet/.test(t))}));
  assert.equal((await p.evaluate(()=>Campaign.shed||__t.s().d2.shed)),false,'kůlna nepotřeba');
  if((await read()).level===1){await walk(-1.42,-.95,.4);for(let k=0;k<3;k++){await act('Slézt dolů');try{await wait(()=>secondDay().level===0,null,7000);break;}catch(e){if(k===2)throw e;}}}
  await p.evaluate(()=>{__t.s().sytost=5;}); // FIXTURE: hladový hráč
  await walk(6.45,4.6,.6);await p.waitForTimeout(600);let st=await S();assert.deepEqual(st.lab,['Nasbírat divoké kořínky a osivo u potoka (nouzové jídlo, 1× denně)'],'nabídka u potoka');await shot('01-nabidka-u-potoka');
  await act('Nasbírat divoké kořínky a osivo u potoka (nouzové jídlo, 1× denně)');await p.waitForTimeout(500);st=await S();assert.equal(st.o,1);assert.equal(st.b,0,'osivo nejde sníst, brambory nevznikly');assert.ok(st.syt>40&&st.syt<=50&&(await read()).dead===0,'jedlé kořínky +45 % sytosti: '+st.syt);assert.ok(st.sf&&st.sf.day>=5);
  assert.equal((await S()).lab.length,0,'dnes podruhé nic');await shot('02-osivo-ziskano');
  // záhonek: FIXTURE přesun na pěstební plošinu, osázení klikem, uložení a načtení
  await p.evaluate(()=>{const s=__t.s(),g=Campaign.sites.garden;s.level=BaseLayout.levelOf(g);s.x=g[0];s.y=g[1];s.z=g[2];}); // FIXTURE: přesun (sytost se NEPŘEPISUJE)await p.waitForTimeout(700);
  st=await S();assert.deepEqual(st.lab,['Znovu osázet záhonek']);await act('Znovu osázet záhonek');await p.waitForTimeout(400);st=await S();assert.deepEqual([st.o,st.pl],[0,true]);await shot('03-osazeno');
  // skutečný herní čas v prohlížeči (rychlý režim ?rychle=1: hlad .32 %/s, růst 60 s): bez přepisu grow či sytosti; hráč musí dožít do dozrání a sklidit
  const sy1=(await S()).syt;await wait(()=>__t.s().d2.grow>=1,null,90000);const sy2=(await S()).syt;assert.ok(sy2>0&&sy2<sy1,`sytost za ${'růst'}: ${sy1.toFixed(1)} → ${sy2.toFixed(1)}`);assert.equal((await read()).dead,0);
  await p.waitForTimeout(500);await act('Sklidit brambory');await p.waitForTimeout(400);assert.equal((await S()).b,4,'skutečná sklizeň +4');await shot('04-sklizeno');
  await gear();await tap(p.locator('#saveGame'));await shut();await open();await gear();await tap(p.locator('#loadGame'));await wait(()=>__t.s().inv.brambory===4);await shut();
  st=await S();assert.deepEqual([st.o,st.b],[0,4],'po načtení stav drží (sklizeň)');assert.ok(st.sf&&st.sf.day>=5);
  assert.deepEqual(errors,[],'chyby konzole: '+errors.join('|'));
  console.log('OK',tag,'nouzová sadba: nulová zásoba, hladový, osázení, uložení/načtení');await p.context().close();}
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
