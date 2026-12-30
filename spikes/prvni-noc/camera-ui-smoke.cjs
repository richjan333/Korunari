// Rozložení ovládání kamery (#camera-controls) ve skutečné scéně: Chromium GPU, desktop 1280×800, mobil 390×844, mobil na šířku 844×390 (emulace, ne iPhone).
// FIXTURE: ?den=5&rychle=1, hráč na zemi (zápis do stavu), krysy pryč, herní hodiny dne držené u rána (jinak by rychlý čas během testu spustil noc a zrušil návštěvníka); bublina přes D2UI.say, dialog přeživšího přes vložený hook openDialog (route window.__t), zásoby klikem.
// Kontroluje: tlačítka ≥ 44×44 px, žádné překrytí s jiným viditelným fixním UI (HUD, zásoby, bubliny, dialog, akce), při dialogu na úzkém mobilu/otevřeném nastavení jsou skryta,
// klepnutí na tlačítko otočí kameru a nespustí virtuální páčku, páčka mimo tlačítka dál funguje.
// node camera-ui-smoke.cjs URL   (env PW, CHROME, SHOTS)
const assert=require('node:assert/strict');const {chromium}=require(process.env.PW||'playwright');
const VPS={desktop:{viewport:{width:1280,height:800}},mobil:{viewport:{width:390,height:844},isMobile:true,hasTouch:true},landscape:{viewport:{width:844,height:390},isMobile:true,hasTouch:true}};
(async()=>{const b=await require('./smoke-launch.cjs')(chromium);try{
 for(const [tag,opt] of Object.entries(VPS)){if(process.env.ONLY&&process.env.ONLY!==tag)continue;const p=await b.newPage(opt),errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.route(/\/platform\.js\?/,async r=>{const rs=await r.fetch(),src=await rs.text();await r.fulfill({response:rs,body:src.replace('window.secondDay=','window.__t={s:()=>s,art:()=>art,openDialog,Com};window.secondDay=')});});
  const u=new URL(process.argv[2]);u.searchParams.set('den','5');u.searchParams.set('rychle','1');await p.goto(u.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
  await p.evaluate(()=>{setInterval(()=>{const s=__t.s();if(s.d2){s.d2.rats=[];s.d2.clock=Math.min(s.d2.clock||0,20);}s.zdravi=100;s.sytost=100;},200);Object.assign(__t.s(),{level:0,x:-1.2,y:0,z:3.2,climbing:0,down:0,upperClimb:null});});await p.waitForTimeout(1500);
  const shot=n=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/camera-ui-${n}-${tag}.png`}):null;
  // Geometrie: KAŽDÉ skutečné tlačítko (#camera-left, #camera-right) i popisek proti všem viditelným prvkům UI (kromě předků/potomků a plátna #view, #stick); #gear je vždy v seznamu.
  // #npc-chat je jen průhledná vrstva přes celé okno (pointer-events:none); skutečné bubliny v ní se dál kontrolují.
  const state=name=>p.evaluate(()=>{const cam=document.getElementById('camera-controls'),cs=getComputedStyle(cam),shown=cs.visibility!=='hidden'&&cs.display!=='none',R=e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom].map(v=>Math.round(v*10)/10)};
   const vis=e=>{const c=getComputedStyle(e);return c.display!=='none'&&c.visibility!=='hidden'&&!e.hidden&&+c.opacity>0};
   const mine=[...cam.querySelectorAll('button,small')].map(e=>[e.id||e.tagName.toLowerCase(),e]),others=[...document.body.querySelectorAll('body *')].filter(e=>!cam.contains(e)&&!e.contains(cam)&&e.id!=='stick'&&e.id!=='view'&&e.id!=='npc-chat'&&!['CANVAS','SCRIPT','STYLE'].includes(e.tagName)&&vis(e)&&e.getBoundingClientRect().width>=2&&e.getBoundingClientRect().height>=2);
   // Obsah odrolovaný mimo posuvnou oblast (levá lišta) není vidět: porovnává se jen viditelná část prvku.
   const clip=e=>{const b=R(e);for(let a=e.parentElement;a&&a!==document.body;a=a.parentElement)if(getComputedStyle(a).overflowY!=='visible'){const c=R(a);b[0]=Math.max(b[0],c[0]);b[1]=Math.max(b[1],c[1]);b[2]=Math.min(b[2],c[2]);b[3]=Math.min(b[3],c[3]);}return b;};
   const pairs=[],hits=[];for(const [mid,m] of mine){const a=R(m);for(const e of others){const b=clip(e),w=Math.min(a[2],b[2])-Math.max(a[0],b[0]),h=Math.min(a[3],b[3])-Math.max(a[1],b[1]),id=e.id?'#'+e.id:e.tagName.toLowerCase()+'.'+String(e.className).split(' ')[0];
     if(w>.5&&h>.5)hits.push(`${mid}×${id}:${Math.round(w*h)}`);if(e.id==='gear'||/^(#d2ui|footer|#commands|#action|#d2say|#community-dialog|#settings|#campaign-nav)/.test(id)||(e.tagName==='HEADER'))pairs.push(`${mid}[${a}] × ${id}[${b}] překryv ${Math.max(0,w)>0&&Math.max(0,h)>0?Math.round(w*h):0} px²`);}}
   const gear=document.getElementById('gear');return {shown,rect:R(cam),btns:[...cam.querySelectorAll('button')].map(x=>{const r=x.getBoundingClientRect();return [r.width,r.height];}),hits,pairs:[...new Set(pairs)],gear:gear?R(gear):null,gearVisible:gear?vis(gear):false,inView:R(cam)[0]>=0&&R(cam)[1]>=0&&R(cam)[2]<=innerWidth&&R(cam)[3]<=innerHeight};});
  const expectClear=async name=>{await p.waitForTimeout(450);const r=await state(name);assert.ok(r.inView,`${tag}/${name}: ovládání mimo okno ${r.rect}`);for(const [w,h] of r.btns)assert.ok(w>=44&&h>=44,`${tag}/${name}: tlačítko ${w}×${h}`);
   if(r.shown){assert.ok(r.gearVisible,`${tag}: #gear musí být mezi sledovanými prvky`);assert.deepEqual(r.hits,[],`${tag}/${name}: překrytí ${r.hits}`);}if(name==='idle'||name==='dialog')console.log(`  ${tag}/${name} ovládání ${r.rect} gear ${r.gear}\n   ${r.pairs.join('\n   ')}`);return r;};
  await expectClear('idle');await shot('idle');
  await p.evaluate(()=>window.D2UI.say('Marta','Tohle je dlouhá poznámka od Marty, která bývá vyšší než jeden řádek a na úzkém displeji se zalomí přes několik řádků nad zásoby.',60000));await expectClear('bublina');await shot('bublina');
  await p.evaluate(()=>{const s=__t.s(),C=__t.Com,c=C.ensure(s);const id=C.pickNext(s)||'jirka';C.spawnVisitor(s,id,{x:s.x+.5,y:0,z:s.z});c.visitor.stage='waiting';__t.openDialog({mode:'visitor',id:c.visitor.id});});await p.waitForSelector('#community-dialog:not([hidden])',{timeout:4000});await p.waitForTimeout(400);
  const d=await state('dialog');d.dlgHidden=await p.evaluate(()=>{const e=document.getElementById('community-dialog');return e.hidden+'|'+getComputedStyle(e).display;});await shot('dialog');if(opt.viewport.width<=650&&opt.viewport.height>opt.viewport.width)assert.equal(d.shown,false,`${tag}: pod dialogem na úzkém mobilu jsou tlačítka skrytá (${JSON.stringify(d)})`);else if(d.shown)assert.deepEqual(d.hits,[],`${tag}: dialog nepřekrývá ovládání ${d.hits}`);
  await p.evaluate(()=>{document.getElementById('community-dialog').hidden=true;});
  // na PC je tlačítko zásob uvnitř menu Osada – nejdřív ho otevřít
  const inMenu=await p.locator('#campaign-menu #d2ui').count(),menu=p.locator('#campaign-menu > summary'),press=l=>opt.isMobile?l.tap({timeout:3000}):l.click({timeout:3000});
  const stock=p.locator('#d2ui .d2stock');if(await stock.count()){if(inMenu)await press(menu);await press(stock);await expectClear('zasoby');await shot('zasoby');await press(stock);if(inMenu)await press(menu);}
  // otočení tlačítkem: krok kamery +1, páčka se nespustí
  const step0=await p.evaluate(()=>__t.art().cameraState().step);const btn=p.locator('#camera-right');await (opt.isMobile?btn.tap():btn.click());await p.waitForTimeout(500);
  assert.equal(await p.evaluate(()=>__t.art().cameraState().step),(step0+1)%4,`${tag}: tlačítko otočilo kameru`);assert.equal(await p.evaluate(()=>getComputedStyle(document.getElementById('stick')).display==='none'||document.getElementById('stick').hidden||document.getElementById('stick').offsetParent===null),true,`${tag}: páčka se nespustila`);
  await expectClear('po-otoceni');await shot('po-otoceni');
  await p.locator('#gear').click();await p.waitForTimeout(400);assert.equal((await state('nastaveni')).shown,false,`${tag}: nastavení skryje ovládání kamery (otáčení je tam stejně zakázané)`);await shot('nastaveni');await p.locator('#settingsClose').click();await p.waitForTimeout(300);assert.equal((await state('zpet')).shown,true,`${tag}: po zavření nastavení se ovládání vrátí`);
  // Skutečný tah páčkou (dotyk přes CDP na mobilu, myš na desktopu): A = volná plocha, B = těsně vedle přesunutých tlačítek kamery; hráč se musí pohnout a kamera se nesmí otočit.
  {const c=await p.context().newCDPSession(p),cam=await p.evaluate(()=>{const r=document.getElementById('camera-controls').getBoundingClientRect();return [r.left,r.top,r.right,r.bottom];}),W=opt.viewport.width,H=opt.viewport.height;
   // na PC jsou tlačítka v levé liště: „vedle tlačítek“ ve scéně je hned za pravým okrajem lišty
   const hudRight=await p.evaluate(()=>{const h=document.getElementById('camera-controls').closest('#left-hud');return h?h.querySelector('.hud-rail').getBoundingClientRect().right:0;});
   const spots={A:[Math.round(W*.35),Math.round(H*.62)],B:[hudRight?Math.round(hudRight+36):Math.round(cam[0]-36),Math.round(cam[3]+40)]};
   for(const [k,[ox,oy]] of Object.entries(spots)){await p.evaluate(()=>Object.assign(__t.s(),{level:0,x:-1.2,y:0,z:3.2,climbing:0,down:0,upperClimb:null}));await p.waitForTimeout(300);const a=await p.evaluate(()=>[__t.s().x,__t.s().z,__t.art().cameraState().step]);
    if(opt.isMobile){await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:ox,y:oy,id:1}]});await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:ox-40,y:oy+10,id:1}]});}else{await p.mouse.move(ox,oy);await p.mouse.down();await p.mouse.move(ox-40,oy+10);}
    await p.waitForTimeout(500);if(k==='A')await shot('joystick');const b=await p.evaluate(()=>[__t.s().x,__t.s().z,__t.art().cameraState().step]);
    if(opt.isMobile)await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.mouse.up();
    assert.ok(Math.hypot(b[0]-a[0],b[1]-a[1])>.3,`${tag}: páčka ${k} (${ox},${oy}) hráče nepohnula (${a}→${b})`);assert.equal(b[2],a[2],`${tag}: tah páčkou ${k} nesmí otočit kameru`);console.log(`  ${tag}: tah páčkou ${k} z ${ox},${oy}: pohyb ${Math.hypot(b[0]-a[0],b[1]-a[1]).toFixed(2)} m, kamera beze změny`);}}
  assert.deepEqual(errs,[]);console.log('OK '+tag+' rozložení ovládání kamery');await p.close();}
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});
