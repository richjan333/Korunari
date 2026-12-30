// Průchod 4. a 5. dnem v reálném Chromiu (myš + dotyk): voda, sběrač, zálivka, déšť, kůlna, návrat.
// Start je vývojová zkratka ?den=4 (základna po 3. dni); fixture přidá materiál na lávku a přetočí hodiny před soumrak.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 for(const mobile of (process.env.DESKTOP_ONLY?[false]:[false,true])){
  const tag=mobile?'mobil':'desktop',p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon|404/.test(m.text()))errors.push(m.text());});
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();assert.ok(src.includes('window.secondDay='));
   await route.fulfill({response:res,body:src.replace('window.secondDay=',`window.toDusk=()=>{s.d2.clock=C.dayLength(s.day,true)-2;};window.__t={s:()=>s};window.secondDay=`)});});
  const url=new URL(process.argv[2]||'http://192.168.1.46:18124/spikes/prvni-noc/?v=den45');url.searchParams.set('den','4');url.searchParams.set('rychle','1');
  await p.goto(url.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:40000});
  const read=()=>p.evaluate(()=>secondDay()),wait=(fn,arg,timeout=15000)=>p.waitForFunction(fn,arg,{timeout});
  const btn=name=>p.getByRole('button',{name,exact:typeof name==='string'});
  const action=async name=>{try{await (mobile?btn(name).tap({timeout:8000}):btn(name).click({timeout:8000}));}
   catch(e){const st=await p.evaluate(()=>{const s=secondDay();return {x:+s.x.toFixed(2),z:+s.z.toFixed(2),level:s.level,stage:s.stage2,inv:s.inv,dead:s.dead,job:s.d2.job,buttons:[...document.querySelectorAll('#commands button')].filter(b=>!b.hidden).map(b=>b.textContent)};});throw new Error(`Akce ${name} chybí: ${JSON.stringify(st)}`,{cause:e});}};
  const say=()=>p.locator('#d2say').innerText(),shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/${k}-${tag}.png`}):null;
  const c=await p.context().newCDPSession(p),ox=mobile?195:640,oy=mobile?442:450;
  async function walk(gx,gz,r=.3){for(let leg=0;leg<3;leg++){const {x,z}=await read(),dx=gx-x,dz=gz-z,n=Math.hypot(dx,dz);if(n<r)return;
   const mx=ox+Math.round(52*(.786*dx-.618*dz)/n),my=oy+Math.round(52*(.618*dx+.786*dz)/n);
   if(mobile){await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:ox,y:oy}]});await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:mx,y:my}]});}else{await p.mouse.move(ox,oy);await p.mouse.down();await p.mouse.move(mx,my);}
   try{await wait(([x,z,r])=>Math.hypot(x-secondDay().x,z-secondDay().z)<r,[gx,gz,r],6000);return;}catch{}finally{if(mobile)await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.mouse.up();}}
   throw new Error(`Nedošel jsem na ${gx},${gz}: ${JSON.stringify(await read().then(s=>[s.x,s.z,s.level]))}`);}
  // ---- den 4 ----
  const bridgeDir=async(forward)=>p.evaluate(f=>{
    const L=window.LongBridge||{A:[-5.985,4.55,-4.78],B:[1.82,3.2,-8.45]},A=L.A,B=L.B,n=Math.hypot(B[0]-A[0],B[2]-A[2]);
    const d=f?[B[0]-A[0],B[2]-A[2]]:[A[0]-B[0],A[2]-B[2]];
    return [d[0]/n,d[1]/n];
  },forward);
  const crossBridge=async(forward,targetLevel,timeout=60000)=>{
    const [dx,dz]=await bridgeDir(forward);
    const sx=.786*dx-.618*dz, sy=.618*dx+.786*dz;
    const keys=[]; if(Math.abs(sx)>.36)keys.push(sx>0?'ArrowRight':'ArrowLeft'); if(Math.abs(sy)>.36)keys.push(sy>0?'ArrowDown':'ArrowUp');
    const release=async()=>{if(mobile)await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});for(const k of keys)await p.keyboard.up(k);};
    try{
      if(mobile){
        await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:ox,y:oy}]});
        await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:ox+Math.round(52*sx),y:oy+Math.round(52*sy)}]});
      } else {for(const k of keys)await p.keyboard.down(k);}
      await wait(l=>{const s=__t.s();return s.level===l&&!s.bridgeWalk&&!s.upperClimb;},targetLevel,timeout);
    } finally {await release();}
  };
  await p.locator('#campaign-menu > summary').click(); // jedno menu: Kompas, příležitosti a Martiny zakázky
  assert.match(await p.locator('#marta-queue').innerText(),/martiny zakázky/i);
  assert.match(await p.locator('#opportunities').innerText(),/volitelné příležitosti/i);
  assert.match(await p.locator('#opportunities').innerText(),/Zajistit vodu/);
  await p.locator('#campaign-menu > summary').click();
  assert.equal(await p.locator('header h1').innerText(),'Čtvrtý den');assert.match(await p.locator('#hint').innerText(),/potoka/);await shot('den4');
  await walk(-3.3,-1.3,.4);await action('Vylézt na Martinu plošinu');await wait(()=>secondDay().level===2);
  await wait(()=>{const m=secondDay().d2.marta,s=secondDay();return m.level===2&&!m.climbing&&Math.hypot(m.x-s.x,m.z-s.z)<1.15;},null,20000);
  await action('Promluvit s Martou');assert.match(await say(),/vodu odtéct.*sud/s);await action('Ukončit rozhovor');
  await walk(-3.6,-1.75,.3);await action('Slézt na hlavní plošinu');await wait(()=>secondDay().level===1);
  await walk(-1.42,-.95,.4);for(let t=0;t<3;t++){await action('Slézt dolů');try{await wait(()=>secondDay().level===0,null,7000);break;}catch(e){if(t===2)throw e;}} // občas se dotyk na tlačítko ztratí (nestabilní i před komunitou): zopakovat
  await walk(2.2,4.4,.5);await walk(6.25,4.5,.5);await shot('potok');
  await action('Prohledat břeh potoka');await wait(()=>secondDay().d2.barrel);
  await action('Nabrat vědro vody z potoka');await wait(()=>secondDay().inv.voda===1);{const water=p.locator('#d2ui').getByText('Voda'),menu=p.locator('#campaign-menu > summary'),inMenu=await p.locator('#campaign-menu #d2ui').count();if(inMenu)await (mobile?menu.tap():menu.click());assert.ok(await water.isVisible(),'Voda je v inventáři vidět');if(inMenu)await (mobile?menu.tap():menu.click());} /* na širokém okně je inventář v menu Osada */
  await walk(2,3.6,.5);await walk(-1.42,1.66,.45);await action('Vylézt nahoru');await wait(()=>secondDay().level===1);
  await walk(-1.0,-1.35,.25);await action(/Postavit sběrač dešťové vody/);try{await wait(()=>secondDay().d2.collector);}catch(e){const s=await read();throw new Error(`Sběrač po akci nevznikl: ${JSON.stringify({x:s.x,z:s.z,level:s.level,stage:s.stage2,inv:s.inv,job:s.d2.job,collector:s.d2.collector,dead:s.dead})}`,{cause:e});}
  // FIXTURE zásob: ?den=4 dává 6 prken a 2 konzervy; sběrač spotřebuje 2 prkna. LongBridge stojí na 5 prken a 2 hřebících,
  // kůlna s hřebíky je až 5. den. Doplňme jen startovní zásoby (12 prken / 6 hřebíků); stavba lávky zůstává skutečná.
  await p.evaluate(()=>{const s=__t.s();s.inv.prkna=Math.max(s.inv.prkna,12);s.inv.hrebiky=Math.max(s.inv.hrebiky||0,6);});
  await walk(-3.3,-1.3,.4);await action('Vylézt na Martinu plošinu');await wait(()=>secondDay().level===2);
  const AB=await p.evaluate(()=>{const A=(window.LongBridge&&window.LongBridge.A)||[-5.985,4.55,-4.78],B=(window.LongBridge&&window.LongBridge.B)||[1.82,3.2,-8.45],n=Math.hypot(B[0]-A[0],B[2]-A[2]);return {A,B,dx:(B[0]-A[0])/n,dz:(B[2]-A[2])/n};});
  await walk(AB.A[0],AB.A[2],.3);await action(/Postavit lávku k zahradě/);await wait(()=>!!secondDay().d2.longBridge,null,8000);
  await walk(AB.A[0]-AB.dx*.5,AB.A[2]-AB.dz*.5,.25);
  await crossBridge(true,6);
  assert.equal((await read()).level,6);
  const GD=await p.evaluate(()=>BaseLayout.decks.garden),gSite=GD.planterSite,gFront=[GD.tree[0]+.36,GD.rect[3]-.4]; // body na pěstební plošině z BaseLayout (relativně k plošině)
  await walk(...gFront,.3);await walk(gSite[0],gSite[2],.25);await action('Zalít záhonek');await wait(()=>secondDay().d2.watered);assert.equal((await read()).inv.voda,0);await shot('zalito');
  await walk(...gFront,.3);await walk(AB.B[0]+AB.dx*.5,AB.B[2]+AB.dz*.5,.3);
  await crossBridge(false,2);
  assert.equal((await read()).level,2);
  await walk(-3.6,-1.75,.3);await action('Slézt na hlavní plošinu');await wait(()=>secondDay().level===1);
  await p.evaluate(()=>toDusk());await wait(()=>secondDay().stage2==='d4night');assert.equal(await p.locator('header h1').innerText(),'Čtvrtá noc');
  await wait(()=>secondDay().d2.rain>.5);await walk(-1.42,-2.14,.4);await shot('dest4');await action('Jít spát');
  // ---- den 5 ----
  await wait(()=>secondDay().stage2==='d5day');const d5=await read();assert.equal(d5.d2.tank,3);assert.equal(d5.d2.watered,false);
  assert.equal(await p.locator('header h1').innerText(),'Pátý den');assert.match(await say(),/nachytal 3 vědra.*kůlna/s);
  await walk(-1.0,-1.35,.25);await action('Nabrat vodu ze sběrače');await wait(()=>secondDay().inv.voda===1);assert.equal((await read()).d2.tank,2);
  await walk(-1.42,-.95,.4);for(let t=0;t<3;t++){await action('Slézt dolů');try{await wait(()=>secondDay().level===0,null,7000);break;}catch(e){if(t===2)throw e;}} // občas se dotyk na tlačítko ztratí (nestabilní i před komunitou): zopakovat
  for(const [x,z] of await p.evaluate(()=>Campaign.routes.shed))await walk(x,z,.7);{const st=await p.evaluate(()=>Campaign.sites.shed);await walk(st[0],st[2],.45);}await shot('kulna');
  const nailsBefore=(await read()).inv.hrebiky;await action('Prohledat lesní kůlnu');assert.match(await say(),/U potoka jsme rozdělali oheň/);
  const loot=await read();assert.deepEqual([loot.inv.osivo,loot.inv.hrebiky,loot.d2.shed],[4,nailsBefore+12,true]);assert.equal(await btn('Prohledat lesní kůlnu').count(),0);
  await walk(-2,4,.5);await walk(-1.42,1.66,.45);await action('Vylézt nahoru');await wait(()=>secondDay().level===1);
  await p.evaluate(()=>toDusk());await wait(()=>secondDay().stage2==='d5night');await walk(-1.42,-2.14,.4);await action('Jít spát');
  await wait(()=>secondDay().stage2==='d6day');const d6=await read();assert.deepEqual([d6.inv.osivo,d6.inv.hrebiky],[4,nailsBefore+12]);await shot('den6');
  assert.deepEqual(errors,[]);console.log(`PASS ${tag}: den 4 (sud, potok, sběrač, dlouhá lávka tam/zpět, zálivka, déšť) → den 5 (voda ze sběrače, kůlna, vzkaz, návrat) → den 6; FIXTURE zásob pro lávku: 12 prken / 6 hřebíků`);await p.close();
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
