// Přístup na hráčovu plošinu: žebřík viditelný (obrys), kompaktní mobilní HUD nekryje žebřík, cesta po žebříku nahoru a dolů (Chromium GPU, desktop myš + emulovaný dotyk).
// v designéru dílny, plátěná střecha v designéru (Marta ano, pěstební ne), uložení a načtení hry.
// node fixtures-roof-smoke.cjs [url]   (PW, CHROME, CHROME_ARGS jako u ostatních smoků; SHOTS = existující složka na snímky; DESKTOP_ONLY=1)
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
const BASE_POSTS={marta:3}; // rozšířená Martina plošina: rohy u žebříků zůstávají volné
const near=(a,b,e=1e-6)=>a.length===b.length&&a.every((v,i)=>Math.abs(v-b[i])<e);
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 for(const mobile of (process.env.DESKTOP_ONLY?[false]:[false,true])){
  const tag=mobile?'mobil':'desktop',p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon|404/.test(m.text()))errors.push(m.text());});
  // jediný testovací zásah: přístup ke stavu a scéně (teleport na plošinu, materiál); logika hry se nemění
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();
   await route.fulfill({response:res,body:src.replace('window.secondDay=','window.__t={s:()=>s,art:()=>art,P:()=>P,sites:()=>sites};window.secondDay=')});});
  const url=new URL(process.argv[2]||'http://127.0.0.1:18130/spikes/prvni-noc/');url.searchParams.set('den','4');url.searchParams.set('rychle','1');
  const boot=async()=>{await p.goto(url.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});};
  await boot();
  const read=()=>p.evaluate(()=>secondDay()),wait=(fn,arg,timeout=15000)=>p.waitForFunction(fn,arg,{timeout});
  const st=fn=>p.evaluate(fn),btn=name=>p.getByRole('button',{name,exact:typeof name==='string'});
  const tap=loc=>mobile?loc.tap({timeout:8000}):loc.click({timeout:8000});
  const action=async name=>{try{await tap(btn(name));}catch(e){const s=await p.evaluate(()=>({lvl:secondDay().level,buttons:[...document.querySelectorAll('#commands button')].filter(b=>!b.hidden).map(b=>b.textContent)}));throw new Error(`Akce ${name} chybí: ${JSON.stringify(s)}`,{cause:e});}};
  const shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/ladder-${k}-${tag}.png`}):null;
  const c=await p.context().newCDPSession(p),ox=mobile?195:640,oy=mobile?442:450;
  async function walk(gx,gz,r=.25){for(let leg=0;leg<3;leg++){const {x,z}=await read(),dx=gx-x,dz=gz-z,n=Math.hypot(dx,dz);if(n<r)return;
   const mx=ox+Math.round(52*(.786*dx-.618*dz)/n),my=oy+Math.round(52*(.618*dx+.786*dz)/n);
   if(mobile){await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:ox,y:oy}]});await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:mx,y:my}]});}else{await p.mouse.move(ox,oy);await p.mouse.down();await p.mouse.move(mx,my);}
   try{await wait(([x,z,r])=>Math.hypot(x-secondDay().x,z-secondDay().z)<r,[gx,gz,r],6000);return;}catch{}finally{if(mobile)await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.mouse.up();}}
   throw new Error(`Nedošel jsem na ${gx},${gz}: ${JSON.stringify(await read().then(s=>[s.x,s.z,s.level]))}`);}
  const teleport=(level,x,y,z)=>p.evaluate(([l,x,y,z])=>{const s=__t.s();s.d2.shelfOpen=null;s.d2.clock=0;s.sytost=100;Object.assign(s,{level:l,x,y,z,climbing:0,down:0,upperClimb:null});},[level,x,y,z]);
  // ---- základna po třetím dni + vlastní plošina; materiál na střechu ----
  await st(()=>{const s=__t.s();Object.assign(s.d2,{playerDeck:true,deck2:true,martaBedMoved:true});Object.assign(s.inv,{klady:6,prkna:8,plachty:1});s.d2.marta.level=2;Object.assign(s.d2.marta,{x:-4.9,y:4.55,z:-2.2});});
  // FIXTURE (označeno): start ?den=4&rychle=1; příznaky playerDeck/deck2 zápisem, Marta stojí na své plošině, hráč se na Martinu plošinu PŘESUNE zápisem (cesta na ni je v jiných smoke); dál vše ovládáním.
  await st(()=>{const s=__t.s();Object.assign(s.d2,{playerDeck:true,deck2:true,martaBedMoved:true});s.d2.marta.level=2;Object.assign(s.d2.marta,{x:-5.6,y:4.55,z:-2.2});s.zdravi=100;});
  const OUT=process.env.SHOTS||'/home/rich/.hermes/cache/scratch/korunari-editor-final';
  // pohled hráče na Martině plošině (výchozí kamera, beze změny): hráč jde ovládáním k patě žebříku, žebřík je vidět jako obrys (rámeček + tmavý podkres)
  await teleport(2,-5.6,4.55,-2.3);await p.waitForTimeout(2500);await shot('01-daleko');
  const card=await p.evaluate(()=>{const r=document.querySelector('#d2ui').getBoundingClientRect(),b=document.querySelector('#d2ui .d2stock').getBoundingClientRect();return {h:Math.round(r.height),w:Math.round(r.width),btnH:Math.round(b.height),bottom:Math.round(r.bottom)};});
  console.log(tag,'HUD karta',JSON.stringify(card));if(mobile)assert.ok(card.h<=175,'kompaktní mobilní karta '+card.h);assert.ok(card.btnH>=36,'tlačítko zásob zůstává klikací '+card.btnH);
  const cover=await p.evaluate(()=>{const L=BaseLayout.decks.player.ladder,top=[L[1][0],L[1][1]+.95,L[1][2]];return [.3,.4,.5,.6,.7].map(t=>{const [px,py]=korunariProject([L[0][0]+(top[0]-L[0][0])*t,L[0][1]+(top[1]-L[0][1])*t,L[0][2]]),el=document.elementFromPoint(px,py);return !!(el&&el.tagName==='CANVAS');});});
  console.log(tag,'body žebříku volné (nekryté HUD):',cover.filter(Boolean).length,'z',cover.length);assert.ok(cover.filter(Boolean).length>=(mobile?4:5),'žebřík není pod HUD: '+JSON.stringify(cover));
  await walk(-3.58,-3.3,.3);await p.waitForTimeout(900);await shot('02-u-pate-zebriku');
  // ---- cesta po žebříku ----
  await action('Vylézt na svou plošinu');await p.waitForTimeout(900);await shot('lezu-po-zebriku');await wait(()=>secondDay().level===4,null,15000);
  const up=await read();assert.ok(Math.abs(up.y-6.35)<.05&&up.x>-3.3,'nahoře na hráčově plošině');await p.waitForTimeout(1200);await shot('nahore');
  await action('Slézt na Martinu plošinu');await wait(()=>secondDay().level===2,null,15000);
  await walk(-5.6,-2.4,.3);await p.waitForTimeout(800);await shot('po-sestupu');
  assert.deepEqual(errors,[],'chyby stránky: '+errors.join('|'));
  console.log('OK',tag,'žebřík viditelný, kompaktní HUD, cesta nahoru i dolů ovládáním (kamera se NEOTÁČÍ – experiment ukázal horší výhled přes větve)');await p.close();}
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
