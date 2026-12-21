// Designér plošin v reálné hře (myš + dotyk): Marta vyrobí židli z katalogu, hráč ji v designéru dílny umístí,
// otočí, vrátí do skladu a znovu umístí; po zavření se kamera vrátí, židle blokuje chůzi a nabídne „Sednout si“.
// Pak hráč vyleze na svou plošinu (nad Martou) a přejde lávkou na pěstební plošinu. Start: ?den=4&rychle=1 (základna po 3. dni).
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 for(const mobile of (process.env.DESKTOP_ONLY?[false]:[false,true])){
  const tag=mobile?'mobil':'desktop',p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon|404/.test(m.text()))errors.push(m.text());});
  // testovací zásahy: prkna navíc (a přístup ke stavu pro FIXTURE lávky na konci) na vlastní plošinu (jinak by se na ni čekalo celý den)
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();
   await route.fulfill({response:res,body:src.replace('window.secondDay=','window.addBoards=n=>{s.inv.prkna+=n;};window.__t={s:()=>s};window.secondDay=')});});
  const url=new URL(process.argv[2]||'http://127.0.0.1:18130/spikes/prvni-noc/');url.searchParams.set('den','4');url.searchParams.set('rychle','1');
  await p.goto(url.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:40000});
  const read=()=>p.evaluate(()=>secondDay()),wait=(fn,arg,timeout=15000)=>p.waitForFunction(fn,arg,{timeout});
  const btn=name=>p.getByRole('button',{name,exact:typeof name==='string'});
  const tap=loc=>mobile?loc.tap({timeout:8000}):loc.click({timeout:8000});
  const action=async name=>{try{await tap(btn(name));}catch(e){const st=await p.evaluate(()=>{const s=secondDay();return {x:+s.x.toFixed(2),z:+s.z.toFixed(2),level:s.level,buttons:[...document.querySelectorAll('#commands button')].filter(b=>!b.hidden).map(b=>b.textContent)};});throw new Error(`Akce ${name} chybí: ${JSON.stringify(st)}`,{cause:e});}};
  const shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/designer-${k}-${tag}.png`}):null;
  const c=await p.context().newCDPSession(p),ox=mobile?195:640,oy=mobile?442:450;
  async function walk(gx,gz,r=.25){for(let leg=0;leg<3;leg++){const {x,z}=await read(),dx=gx-x,dz=gz-z,n=Math.hypot(dx,dz);if(n<r)return;
   const mx=ox+Math.round(52*(.786*dx-.618*dz)/n),my=oy+Math.round(52*(.618*dx+.786*dz)/n);
   if(mobile){await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:ox,y:oy}]});await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:mx,y:my}]});}else{await p.mouse.move(ox,oy);await p.mouse.down();await p.mouse.move(mx,my);}
   try{await wait(([x,z,r])=>Math.hypot(x-secondDay().x,z-secondDay().z)<r,[gx,gz,r],6000);return;}catch{}finally{if(mobile)await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.mouse.up();}}
   throw new Error(`Nedošel jsem na ${gx},${gz}: ${JSON.stringify(await read().then(s=>[s.x,s.z,s.level]))}`);}
  // ---- Marta: katalog ----
  await walk(-3.3,-1.3,.35);await action('Vylézt na Martinu plošinu');await wait(()=>secondDay().level===2);
  await wait(()=>{const m=secondDay().d2.marta,s=secondDay();return m.level===2&&!m.climbing&&Math.hypot(m.x-s.x,m.z-s.z)<1.15;},null,20000);
  await action('Promluvit s Martou');await action('Co umíš vyrobit?');assert.match(await p.locator('#d2say').innerText(),/Židli, stůl, regál, louč/);
  for(const n of ['Židle','Stůl','Regál','Louč'])assert.ok(await btn(new RegExp('^Vyrobit: '+n)).count(),'katalog nabízí '+n);
  const boards0=(await read()).inv.prkna;await action(/^Vyrobit: Židle/);await action('Zpět k rozhovoru');await action('Ukončit rozhovor');
  await wait(()=>secondDay().d2.furnishing.stock.chair===1,null,25000);assert.ok((await read()).inv.prkna<=boards0-2,'židle stála 2 prkna');
  // ---- designér dílny ----
  await walk(-3.6,-1.75,.3);await action('Slézt na hlavní plošinu');await wait(()=>secondDay().level===1);
  await walk(-2.2,-1.2,.3);await action('Navrhnout plošinu');await wait(()=>korunariDesigner().open&&document.body.classList.contains('designer-open'));
  await p.waitForTimeout(1600);await shot('otevreno');
  // reálné přiblížení kamery: vzdálenost dvou bodů plošiny v pixelech roste po +, klesá po −, ⌖ vrací původní
  const span=()=>p.evaluate(()=>{const L=BaseLayout.decks.workshop,[l,b,r,f]=L.rect,A=korunariProject([l,L.y,b]),B=korunariProject([r,L.y,f]);return Math.hypot(A[0]-B[0],A[1]-B[1]);});
  const s0=await span();await tap(p.locator('#designer [data-a=zoom-in]'));await tap(p.locator('#designer [data-a=zoom-in]'));await p.waitForTimeout(1400);
  const s1=await span();assert.ok(s1>s0*1.4,`přiblížení zvětší plošinu (${s0.toFixed(0)} → ${s1.toFixed(0)} px)`);await shot('zoom-in');
  await tap(p.locator('#designer [data-a=zoom-out]'));await p.waitForTimeout(1200);assert.ok(await span()<s1,'oddálení zmenší');
  await tap(p.locator('#designer [data-a=zoom-reset]'));await p.waitForTimeout(1400);assert.ok(Math.abs(await span()-s0)<s0*.03,'reset vrátí výchozí pohled');
  const cell=async(col,row)=>p.evaluate(([c,r])=>{const L=BaseLayout.decks.workshop,[l,b]=L.rect,k=BaseLayout.cellSize;return korunariProject([l+(c+.5)*k,L.y,b+(r+.5)*k]);},[col,row]);
  await tap(p.locator('.designer-card[data-type=chair]'));
  const clickCell=async(col,row)=>{const [x,y]=await cell(col,row);if(mobile)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);};
  await clickCell(1,1);await p.waitForTimeout(200);assert.match(await p.locator('#designer').innerText(),/pevné|stojí|nevejde/,'obsazená buňka ukáže důvod');
  await clickCell(2,3);await p.waitForTimeout(200);await shot('nahled');
  await tap(p.locator('#designer [data-a=place]'));await wait(()=>secondDay().d2.furnishing.items.length===1);
  const it=(await read()).d2.furnishing.items[0];assert.deepEqual([it.type,it.deck,it.col,it.row],['chair','workshop',2,3]);
  await clickCell(2,3);await tap(p.locator('#designer [data-a=rotate]'));await tap(p.locator('#designer [data-a=place]'));await wait(()=>secondDay().d2.furnishing.items[0].rot===1); // otočení se potvrdí Umístit
  await clickCell(2,3);
  await tap(p.locator('#designer [data-a=remove]'));await wait(()=>secondDay().d2.furnishing.items.length===0&&secondDay().d2.furnishing.stock.chair===1);
  await tap(p.locator('.designer-card[data-type=chair]'));await clickCell(2,3);await tap(p.locator('#designer [data-a=place]'));await wait(()=>secondDay().d2.furnishing.items.length===1);
  await shot('umisteno');const before=(await read()).d2.clock;await p.waitForTimeout(700);assert.equal((await read()).d2.clock,before,'s otevřeným designérem hra stojí');
  await tap(p.locator('#designer [data-a=done]'));await wait(()=>!korunariDesigner().open);await p.waitForTimeout(1500);await shot('zavreno');
  // ---- židle ve hře: kolize a sezení ----
  const chair=await p.evaluate(()=>Campaign.furnitureView({d2:secondDay().d2},'workshop')[0]);
  await walk(chair.site[0],chair.site[2],.2);for(let k=0;;k++){await p.waitForTimeout(250);await action('Sednout si na židli'); // tlačítka se překreslují v dalším snímku – při minutí klepnout znovu
   try{await wait(()=>/odpočinul/.test(document.getElementById('d2say').textContent),null,1500);break;}catch(e){if(k>=2)throw e;}}
  await walk(chair.x,chair.z,.05).catch(()=>{});const at=await read(),[l,b,r,f]=chair.aabb;assert.ok(!(at.x>l&&at.x<r&&at.z>b&&at.z<f),'hráč neprojde židlí');
  // ---- vlastní plošina nad Martou a lávka na pěstební ----
  await p.evaluate(()=>addBoards(4));await walk(-1.8,-1.9,.25);await walk(-1.8,-.85,.25);await walk(-2.4,-.8,.25);await walk(-3.3,-1.3,.3); /* kolem židle */await action('Vylézt na Martinu plošinu');await wait(()=>secondDay().level===2);
  await walk(-3.75,-3.4,.25);await action(/Postavit vlastní spací plošinu/);await wait(()=>secondDay().d2.playerDeck&&!secondDay().d2.job,null,10000);
  await walk(-3.58,-3.56,.25);await action('Vylézt na svou plošinu');await wait(()=>secondDay().level===4,null,8000);
  const top=await read();assert.ok(top.y>6&&top.y>4.55+1,'moje plošina je výš než Martina');await p.waitForTimeout(1200);await shot('moje');
  await action('Navrhnout plošinu');await wait(()=>korunariDesigner().deck==='player');await p.waitForTimeout(1400);await shot('designer-moje');await tap(p.locator('#designer [data-a=done]'));await wait(()=>!korunariDesigner().open);
  await walk(-3.14,-3.56,.25);await action('Slézt na Martinu plošinu');await wait(()=>secondDay().level===2,null,8000);
  await walk(-3.6,-1.75,.25);await action('Slézt na hlavní plošinu');await wait(()=>secondDay().level===1);
  // Lávka k pěstební plošině je dnes dlouhá lávka (long-bridge.js) z Martiny plošiny (původní „Přejít lávkou na pěstební plošinu“ z hlavní plošiny už neexistuje).
  // FIXTURE: příznaky bridgeEast/gardenDeck, hřebíky a hráč teleportovaný 0,95 m před vstup A na Martině plošině; chůze ke vstupu klávesnicí, stavba, nástup a přechod jsou skutečné akce.
  await p.evaluate(()=>{const s=__t.s();Object.assign(s.d2,{bridgeEast:true,gardenDeck:true,clock:8});s.inv.prkna=Math.max(s.inv.prkna,20);s.inv.hrebiky=Math.max(s.inv.hrebiky||0,10);Object.assign(s,{level:2,x:LongBridge.A[0]+.618*.95,y:LongBridge.A[1],z:LongBridge.A[2]+.786*.95,sytost:100,zdravi:100,climbing:0,upperClimb:null});});
  await p.keyboard.down('KeyW');try{await btn(/Postavit lávku k zahradě/).waitFor({state:'visible',timeout:15000});}catch(e){throw new Error('Tlačítko lávky chybí: '+JSON.stringify(await p.evaluate(()=>{const s=secondDay();return {x:s.x,z:s.z,y:s.y,level:s.level,A:LongBridge.A,up:s.upperClimb,buttons:[...document.querySelectorAll('#commands button')].filter(b=>!b.hidden).map(b=>b.textContent)};})));}finally{await p.keyboard.up('KeyW');}
  await action(/Postavit lávku k zahradě/);await wait(()=>!!secondDay().d2.longBridge,null,8000);
  // Přechod je volná chůze po lávce (bridge-walk.js, tlačítko „Přejít lávkou“ už neexistuje): držené klávesy ve směru A→B, dokud hráč nedojde na pěstební plošinu.
  {const dir=await p.evaluate(()=>{const A=LongBridge.A,B=LongBridge.B,n=Math.hypot(B[0]-A[0],B[2]-A[2]);return [(B[0]-A[0])/n,(B[2]-A[2])/n];}),sx=.786*dir[0]-.618*dir[1],sy=.618*dir[0]+.786*dir[1],keys=[];
   await p.evaluate(()=>{const s=__t.s(),A=LongBridge.A,B=LongBridge.B,n=Math.hypot(B[0]-A[0],B[2]-A[2]);Object.assign(s,{level:2,x:A[0]-(B[0]-A[0])/n*.5,y:A[1],z:A[2]-(B[2]-A[2])/n*.5,climbing:0,upperClimb:null});}); // FIXTURE: 0,5 m před vstupem na ose lávky, jako bridge-walk-smoke
   await p.waitForTimeout(300);
   if(mobile){await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:ox,y:oy}]});await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:ox+Math.round(52*sx),y:oy+Math.round(52*sy)}]});}
   else{if(Math.abs(sx)>.36)keys.push(sx>0?'ArrowRight':'ArrowLeft');if(Math.abs(sy)>.36)keys.push(sy>0?'ArrowDown':'ArrowUp');for(const k of keys)await p.keyboard.down(k);}
   try{await wait(()=>secondDay().level===6&&!secondDay().upperClimb&&!__t.s().bridgeWalk,null,60000);}finally{if(mobile)await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});for(const k of keys)await p.keyboard.up(k);}}
  const g=await read();assert.ok(Math.hypot(g.x-(-1.42),g.z-(-1.08))>3.5,'pěstební plošina je dál od dílny');await p.waitForTimeout(1200);await shot('pestebni');
  assert.deepEqual(errors,[]);console.log(`PASS ${tag}: katalog Marty → židle, designér (náhled, odmítnutí, umístit, otočit, uklidit), pauza, kolize a sezení, moje plošina nad Martou, lávka na pěstební`);await p.close();
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
