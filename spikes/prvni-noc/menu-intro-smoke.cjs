// Hlavní menu, úvod a první útěk v Chromiu (jen desktop 1280×800), hraje se skutečným ovládáním (klávesy a myš).
// Menu → Nová hra → úvod celý i přeskočený → útěk po trase → prkna → stavba; Pokračovat ze savu; potvrzení Nové hry; ?den=5 a ?menu=0 bez menu.
// FIXTURE: jen čtení stavu přes __s; uložení se dělá skutečným tlačítkem. Použití: node menu-intro-smoke.cjs URL   (SHOTS=složka)
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 const base=new URL(process.argv[2]||'http://127.0.0.1:19513/spikes/prvni-noc/').href.split('?')[0],errors=[];
 const ctx=await browser.newContext({viewport:{width:1280,height:800}}),p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.stack||e.message));p.on('dialog',d=>d.accept());
 await ctx.route(/\/platform\.js\?/,async r=>{const res=await r.fetch(),src=await res.text();await r.fulfill({response:res,body:src.replace('window.secondDay=','window.__s=()=>s;window.secondDay=')});});
 const shot=async n=>{if(process.env.SHOTS)await p.screenshot({path:`${process.env.SHOTS}/${n}.png`});},ready=()=>p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
 const st=()=>p.evaluate(()=>{const s=__s();return {time:s.time,x:s.x,z:s.z,stage:s.stage,hp:s.zdravi,leg:s.intro.leg,seen:s.intro.seen,day:s.day,line:document.getElementById('run-line')?.textContent,menu:MainMenu.isOpen(),intro:Intro.isOpen(),lead:Math.min(...[...s.intro.rats,...s.intro.zombies].filter(m=>!m.wait).map(m=>Math.hypot(m.x-s.x,m.z-s.z))),focus:document.activeElement?.dataset?.mm};});
 const btn=n=>p.locator(`#main-menu [data-mm=${n}]`),storage=()=>p.evaluate(()=>JSON.stringify(Object.entries(localStorage).filter(([k])=>/prvniNoc\.(save|autosave)/.test(k)).sort()));
 // 1) menu bez savu: hra stojí, klávesy jdou jen do menu
 await p.goto(base);await ready();await p.locator('#main-menu').waitFor();await p.waitForTimeout(2500);await shot('menu');
 let a=await st();assert.equal(a.menu,true);assert.equal(a.time,0);assert.equal(await btn('continue').isVisible(),false);assert.equal(await btn('resume').isVisible(),false);assert.equal(a.focus,'new');
 await p.keyboard.press('Escape');await p.keyboard.press('w');assert.equal((await st()).time,0);assert.equal((await st()).menu,true);
 await p.keyboard.press('ArrowDown');assert.equal((await st()).focus,'settings');await p.keyboard.press('Enter');await p.locator('#settings').waitFor();assert.equal(await p.locator('#saveGame').isVisible(),false,'z menu nejde přepsat save');await shot('menu-nastaveni');
 await p.keyboard.press('Escape');assert.equal(await p.locator('#settings').isHidden(),true);a=await st();assert.deepEqual([a.menu,a.focus],[true,'settings']);
 // 2) celý úvod běží sám, klik posouvá, tlačítko přeskočí
 await btn('new').click();const scenes=await p.evaluate(()=>Intro.scenes.map(s=>s.id));assert.equal((await st()).intro,true);
 for(const [k,id] of scenes.entries()){await p.waitForFunction(v=>document.getElementById('intro')?.dataset.scene===v,id,{timeout:3000});await p.waitForTimeout(4200);await shot(`uvod-${k+1}-${id}`);if(k<scenes.length-1)await p.mouse.click(640,300);}
 assert.equal((await st()).time,0,'hra při úvodu stojí');await p.waitForFunction(()=>!Intro.isOpen(),null,{timeout:6000});console.log('PASS menu, nastavení, úvod klikem a přirozený konec');
 // 3) přeskočení klávesou i tlačítkem
 for(const how of ['Escape','Space','klik']){await p.goto(base);await ready();await p.keyboard.press('Enter');await p.waitForFunction(()=>Intro.isOpen());if(how==='klik')await p.getByRole('button',{name:'Přeskočit úvod'}).click();else await p.keyboard.press(how);await p.waitForFunction(()=>!Intro.isOpen()&&__s().time>0,null,{timeout:4000});}
 console.log('PASS přeskočení Esc, mezerníkem a tlačítkem');
 // 4) stání se nevyplácí: honička opravdu dostane hráče, Hrát znovu vrátí na začátek útěku
 await p.waitForFunction(()=>__s().stage==='caught',null,{timeout:30000});await p.locator('#restart').click();a=await st();assert.equal(a.stage,'escape');assert.ok(Math.hypot(a.x+14,a.z-33)<1&&a.hp===100);
 // 5) útěk klávesami WASD po trase
 const down=new Set(),set=async want=>{for(const k of [...down])if(!want.has(k)){await p.keyboard.up(k);down.delete(k);}for(const k of want)if(!down.has(k)){await p.keyboard.down(k);down.add(k);}};
 const steer=async(gx,gz)=>{const c=await st(),wx=gx-c.x,wz=gz-c.z,n=Math.hypot(wx,wz)||1,dx=(.786*wx-.618*wz)/n,dz=(.618*wx+.786*wz)/n,w=new Set();if(dx>.38)w.add('KeyD');if(dx<-.38)w.add('KeyA');if(dz>.38)w.add('KeyS');if(dz<-.38)w.add('KeyW');await set(w);return c;};
 const pts=await p.evaluate(()=>({route:EscapeRun.route,p:firstNight().points})),t0=(await st()).time,lines=[],shots=new Set();let s0,maxLead=0,minLead=99;
 for(const k of [...pts.route,'wood']){const g=pts.p[k],until=Date.now()+15000;for(;;){s0=await steer(g[0],g[2]);if(s0.line&&lines.at(-1)!==s0.line)lines.push(s0.line);maxLead=Math.max(maxLead,s0.lead);if(s0.seen.length>3)minLead=Math.min(minLead,s0.lead);
   const e=s0.seen.at(-1);if(e&&!shots.has(e)&&process.env.SHOTS){shots.add(e);await set(new Set());await p.waitForTimeout(60);await shot('utek-'+shots.size+'-'+e);}
   assert.notEqual(s0.stage,'caught','útěk po trase se dá zvládnout');if(Math.hypot(g[0]-s0.x,g[2]-s0.z)<(k==='wood'?.5:1.3)||s0.stage==='build')break;assert.ok(Date.now()<until,'uvízl u '+k+' '+JSON.stringify(s0));await p.waitForTimeout(15);}
  if(k==='escape')console.log(`útěk start → mýtina: ${((await st()).time-t0).toFixed(1)} s herního času, zdraví ${s0.hp}`);}
 await set(new Set());console.log('věty:',lines.join(' | '),'| největší náskok',maxLead.toFixed(1),'nejmenší po události s krysami',minLead.toFixed(1));assert.ok(lines.length>=6);
 await p.waitForFunction(()=>__s().stage==='build',null,{timeout:6000});assert.equal(await p.evaluate(()=>__s().intro.mode),'retreat');
 {const g=pts.p.build,until=Date.now()+12000;while(Math.hypot(g[0]-s0.x,g[2]-s0.z)>.6){s0=await steer(g[0],g[2]);assert.ok(Date.now()<until,'k stavbě');await p.waitForTimeout(20);}await set(new Set());}
 await p.keyboard.press('e');await p.waitForFunction(()=>__s().built,null,{timeout:8000});await shot('stavba');console.log('PASS útěk → prkna → plošina');
 // 6) uložení, návrat do menu, zpět do hry, Pokračovat, potvrzení Nové hry
 await p.locator('#gear').click();await p.locator('#saveGame').click();await p.locator('#toMenu').click();a=await st();assert.deepEqual([a.menu,a.focus],[true,'resume']);await p.waitForTimeout(300);assert.equal((await st()).time,a.time);
 await p.keyboard.press('Escape');assert.equal((await st()).menu,false);await p.waitForFunction(t=>__s().time>t,a.time);
 const saved=await storage();await p.goto(base);await ready();assert.equal((await st()).focus,'continue');await shot('menu-pokracovat');
 await btn('new').click();await p.locator('.mm-ask').waitFor();await shot('menu-potvrzeni');await p.keyboard.press('Escape');assert.equal((await st()).focus,'new');assert.equal(await storage(),saved);
 await btn('continue').click();await p.waitForFunction(()=>__s().stage==='climb'&&__s().built&&!MainMenu.isOpen());
 await p.goto(base);await ready();await btn('new').click();await btn('yes').click();await p.waitForFunction(()=>Intro.isOpen());await p.keyboard.press('Escape');await p.waitForFunction(()=>__s().time>.1);assert.equal((await st()).stage,'escape');assert.equal(await storage(),saved,'Nová hra uložené pozice nemění');
 console.log('PASS uložení, menu ze hry, Pokračovat, potvrzení Nové hry, save beze změny');
 // 7) zkratky bez menu; z ?den=5 vede Nová hra přes úvod do prvního dne
 for(const q of ['?den=5','?menu=0']){await p.goto(base+q);await ready();await p.waitForTimeout(300);a=await st();assert.deepEqual([a.menu,a.intro,a.day],[false,false,q==='?den=5'?5:1]);assert.ok(a.time>0);}
 await p.goto(base+'?den=5');await ready();await p.locator('#gear').click();await p.locator('#toMenu').click();await btn('new').click();await btn('yes').click();await p.waitForFunction(()=>window.Intro?.isOpen()&&document.body.dataset.ready==='1',null,{timeout:60000});assert.equal(await p.evaluate(()=>location.search),'');assert.equal((await st()).day,1);
 assert.equal(await storage(),saved);assert.deepEqual(errors,[]);console.log('PASS ?den=5 a ?menu=0 bez menu, Nová hra z 5. dne, žádné chyby JS');
 // 8) ruční save ve starém tvaru (kratší trasa, bez trasa/seen/look) uprostřed útěku se načte a dá se doběhnout dál; omezený pohyb nic neanimuje
 await p.goto(base+'?menu=0');await ready();await p.locator('#gear').click();await p.locator('#saveGame').click();
 await p.evaluate(()=>{const k='korunari.prvniNoc.save',v=JSON.parse(localStorage.getItem(k)),i=v.state.intro;delete i.trasa;delete i.seen;delete i.look;i.leg=1;i.rats=[{id:-1,x:11.6,z:34,heading:0,hp:2,bite:.5},{id:-2,x:14,z:27,heading:0,hp:2,bite:.5}];i.zombies=[];Object.assign(v.state,{x:12,z:20});localStorage.setItem(k,JSON.stringify(v));});
 await p.emulateMedia({reducedMotion:'reduce'});await p.goto(base);await ready();await p.keyboard.press('Enter');await p.waitForFunction(()=>!MainMenu.isOpen()&&__s().intro.leg===6&&__s().time>0);
 await p.goto(base);await ready();await btn('new').click();await btn('yes').click();await p.waitForFunction(()=>Intro.isOpen());assert.equal(await p.evaluate(()=>document.querySelector('#intro').getAnimations({subtree:true}).length),0);await shot('uvod-bez-pohybu');
 assert.deepEqual(errors,[]);console.log('PASS starý save z útěku, prefers-reduced-motion');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
