// Hlavní menu, úvod a první útěk v Chromiu (jen desktop 1280×800), hraje se skutečným ovládáním (klávesy a myš).
// Použití: node menu-intro-smoke.cjs URL [část]   nebo CAST=část; bez části běží všechny za sebou. SHOTS=složka pro snímky.
// Části (každá samostatně, zhruba do minuty): menu, preskoceni, utek, dopadeni, save, zkratky, stare
// FIXTURE: stav se čte přes __s; část save si první den posune ke žebříku, část stare přepíše save do starého tvaru. Ukládá se skutečným tlačítkem.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{
 const base=new URL(process.argv[2]||'http://127.0.0.1:19513/spikes/prvni-noc/').href.split('?')[0],only=process.argv[3]||process.env.CAST||'';
 let p,errors;
 const shot=async n=>{if(process.env.SHOTS)await p.screenshot({path:`${process.env.SHOTS}/${n}.png`});},ready=()=>p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000}),open=async(q='')=>{await p.goto(base+q);await ready();};
 const st=()=>p.evaluate(()=>{const s=__s(),i=s.intro,mobs=[...i.rats,...i.zombies].filter(EscapeRun.active);
  // zákryt: kmeny na spojnici hrdina → kamera (výchozí směr .618/.786)
  const occ=__solid.filter(o=>!(o.lv||0)&&!o.d1&&o.r>.3).filter(o=>{const dx=o.x-s.x,dz=o.z-s.z,t=dx*.618+dz*.786;return t>.3&&t<12&&Math.abs(dx*.786-dz*.618)<o.r*.85;}).length;
  return {time:s.time,x:s.x,y:s.y,z:s.z,stage:s.stage,hp:s.zdravi,leg:i.leg,check:i.check,climbed:i.climbed,hide:i.hide.state,seen:i.seen,day:s.day,line:document.getElementById('run-line')?.classList.contains('on')?document.getElementById('run-line').textContent:'',menu:MainMenu.isOpen(),intro:Intro.isOpen(),lead:Math.min(99,...mobs.map(m=>Math.hypot(m.x-s.x,m.z-s.z))),focus:document.activeElement?.dataset?.mm,target:firstNight().target,hint:document.getElementById('hint').textContent,action:document.getElementById('action').hidden?'':document.getElementById('action').textContent,occ};});
 const btn=n=>p.locator(`#main-menu [data-mm=${n}]`),storage=()=>p.evaluate(()=>JSON.stringify(Object.entries(localStorage).filter(([k])=>/prvniNoc\.(save|autosave)/.test(k)).sort()));
 const save=async()=>{await p.locator('#gear').click();await p.locator('#saveGame').click();};
 const down=new Set(),set=async want=>{for(const k of [...down])if(!want.has(k)){await p.keyboard.up(k);down.delete(k);}for(const k of want)if(!down.has(k)){await p.keyboard.down(k);down.add(k);}},stop=()=>set(new Set());
 const steer=async(c,g)=>{const wx=g[0]-c.x,wz=g[2]-c.z,n=Math.hypot(wx,wz)||1,dx=(.786*wx-.618*wz)/n,dz=(.618*wx+.786*wz)/n,w=new Set();if(dx>.38)w.add('KeyD');if(dx<-.38)w.add('KeyA');if(dz>.38)w.add('KeyS');if(dz<-.38)w.add('KeyW');await set(w);};
 // Běží jako hráč: za značkou, u závory drží E, za kmenem čeká. Skončí, až platí until(stav).
 const run=async(until,{snaps=false,limit=70000}={})=>{const end=Date.now()+limit,r={lines:[],minLead:99,occ:0,n:0,occRun:0,occMax:0,shots:new Set()};let c,since=null,hp=100;for(;;){c=await st();if(c.hp<hp)console.log(`  zásah: ${c.hp} % u bodu ${c.leg} [${c.x.toFixed(1)}, ${c.z.toFixed(1)}]`);hp=c.hp;if(until(c))break;assert.notEqual(c.stage,'caught','útěk po trase se dá zvládnout '+JSON.stringify(c));assert.ok(Date.now()<end,'uvízl '+JSON.stringify(c));
   if(c.line&&r.lines.at(-1)!==c.line)r.lines.push(c.line);r.minLead=Math.min(r.minLead,c.lead);r.n++;if(c.occ){r.occ++;since??=c.time;r.occMax=Math.max(r.occMax,c.time-since);}else since=null;
   const tag=c.line&&!r.shots.has(c.line)?c.line:c.hint.includes('Ani se nehni')&&!r.shots.has('ukryt')?'ukryt':'';
   if(snaps&&process.env.SHOTS&&tag){r.shots.add(tag);if(!/naproti/.test(tag))await stop();await shot('utek-'+String(r.shots.size).padStart(2,'0')+'-'+tag.normalize('NFD').replace(/[^a-z ]/gi,'').trim().split(' ').slice(0,3).join('-').toLowerCase());}
   if(/^Podržet E|^Lezeš/.test(c.action)){await stop();await p.keyboard.down('e');await p.waitForTimeout(500);if(snaps)await shot('utek-prelezani');await p.waitForFunction(()=>__s().intro.climbed,null,{timeout:6000});await p.keyboard.up('e');continue;}
   const d=Math.hypot(c.target[0]-c.x,c.target[2]-c.z);if(/nehni|počkej/i.test(c.hint)&&d<.5)await stop();else await steer(c,c.target);await p.waitForTimeout(15);}
  await stop();return {...r,c};};
 const parts={
  // menu bez savu: hra stojí, klávesy jdou jen do menu; celý úvod: klik posouvá, poslední obraz končí sám
  async menu(){await open();await p.locator('#main-menu').waitFor();await p.waitForTimeout(1500);await shot('menu');
   let a=await st();assert.equal(a.menu,true);assert.equal(a.time,0);assert.equal(await btn('continue').isVisible(),false);assert.equal(await btn('resume').isVisible(),false);assert.equal(a.focus,'new');
   await p.keyboard.press('Escape');await p.keyboard.press('w');a=await st();assert.equal(a.time,0);assert.equal(a.menu,true);
   await p.keyboard.press('ArrowDown');assert.equal((await st()).focus,'settings');await p.keyboard.press('Enter');await p.locator('#settings').waitFor();assert.equal(await p.locator('#saveGame').isVisible(),false,'z menu nejde přepsat save');await shot('menu-nastaveni');
   await p.keyboard.press('Escape');assert.equal(await p.locator('#settings').isHidden(),true);a=await st();assert.deepEqual([a.menu,a.focus],[true,'settings']);
   await btn('new').click();const scenes=await p.evaluate(()=>Intro.scenes.map(s=>s.id));assert.equal((await st()).intro,true);
   for(const [k,id] of scenes.entries()){await p.waitForFunction(v=>document.getElementById('intro')?.dataset.scene===v,id,{timeout:5000});await p.waitForTimeout(3000);await shot(`uvod-${k+1}-${id}`);if(k<scenes.length-1)await p.mouse.click(640,300);}
   assert.equal((await st()).time,0,'hra při úvodu stojí');await p.waitForFunction(()=>!Intro.isOpen(),null,{timeout:8000});},
  async preskoceni(){for(const how of ['Escape','Space','klik']){await open();await p.keyboard.press('Enter');await p.waitForFunction(()=>Intro.isOpen());if(how==='klik')await p.getByRole('button',{name:'Přeskočit úvod'}).click();else await p.keyboard.press(how);await p.waitForFunction(()=>!Intro.isOpen()&&__s().time>0,null,{timeout:8000});}},
  // celý útěk → prkna → plošina, bez pauz na snímky se měří čas; se SHOTS se zastavuje a čas je delší
  async utek(){await open('?menu=0');const t0=(await st()).time,r=await run(c=>c.x<3.4&&c.z<7&&c.leg===16,{snaps:true});
   console.log(`útěk start → mýtina: ${(r.c.time-t0).toFixed(1)} s herního času, zdraví ${r.c.hp}, nejmenší náskok ${r.minLead.toFixed(1)} m, hrdina za kmenem ${Math.round(r.occ/r.n*100)} % času, nejdéle v kuse ${r.occMax.toFixed(1)} s`);console.log('věty:',r.lines.join(' | '));
   assert.ok(r.c.time-t0>=19,'útěk trvá aspoň 19 s');if(!process.env.SHOTS)assert.ok(r.c.time-t0<=32);assert.ok(r.c.hp>=60);assert.ok(r.lines.length>=9);assert.equal(r.c.climbed,true);
   await run(c=>c.stage==='wood',{limit:15000});assert.equal(await p.evaluate(()=>__s().intro.mode),'retreat');await run(c=>c.stage==='build',{limit:15000});await run(c=>/^Postavit/.test(c.action)&&Math.hypot(c.target[0]-c.x,c.target[2]-c.z)<.6,{limit:15000});
   await p.keyboard.press('e');await p.waitForFunction(()=>__s().built,null,{timeout:10000});await shot('stavba');},
  // stání se nevyplácí; dopadení na startu vrátí na start, dopadení dál na začátek posledního úseku
  async dopadeni(){await open('?menu=0');await p.waitForFunction(()=>__s().stage==='caught',null,{timeout:30000});assert.equal(await p.locator('#restart').innerText(),'Zkusit znovu');await p.locator('#restart').click();let a=await st();assert.equal(a.stage,'escape');assert.ok(Math.hypot(a.x+27,a.z-23)<1&&a.hp===100);
   await run(c=>c.check===1);await p.waitForFunction(()=>__s().stage==='caught',null,{timeout:45000});await shot('dopaden');await p.locator('#restart').click();a=await st();const at=await p.evaluate(()=>EscapeRun.points.u2);assert.equal(a.stage,'escape');assert.ok(Math.hypot(a.x-at[0],a.z-at[2])<1&&a.hp===100&&a.climbed,'pokračuje za závorou '+JSON.stringify(a));await run(c=>c.leg>=6,{limit:20000});},
  async save(){await open('?menu=0');await p.evaluate(()=>{const s=__s();Object.assign(s,{stage:'climb',built:true,x:-2,z:3});s.intro.mode='retreat';});await save();await p.locator('#toMenu').click();let a=await st();assert.deepEqual([a.menu,a.focus],[true,'resume']);await p.waitForTimeout(300);assert.equal((await st()).time,a.time);
   await p.keyboard.press('Escape');assert.equal((await st()).menu,false);await p.waitForFunction(t=>__s().time>t,a.time);
   const saved=await storage();await open();assert.equal((await st()).focus,'continue');await shot('menu-pokracovat');
   await btn('new').click();await p.locator('.mm-ask').waitFor();await shot('menu-potvrzeni');await p.keyboard.press('Escape');assert.equal((await st()).focus,'new');assert.equal(await storage(),saved);
   await btn('continue').click();await p.waitForFunction(()=>__s().stage==='climb'&&__s().built&&!MainMenu.isOpen());
   await open();await btn('new').click();await btn('yes').click();await p.waitForFunction(()=>Intro.isOpen());await p.keyboard.press('Escape');await p.waitForFunction(()=>__s().time>.1);assert.equal((await st()).stage,'escape');assert.equal(await storage(),saved,'Nová hra uložené pozice nemění');},
  // zkratky bez menu; z ?den=5 vede Nová hra přes úvod do prvního dne
  async zkratky(){let a;await open('?menu=0');await p.waitForFunction(()=>__s().time>0);a=await st();assert.deepEqual([a.menu,a.intro,a.day],[false,false,1]);await save();const saved=await storage();
   await open('?den=5');await p.waitForFunction(()=>__s().time>0);a=await st();assert.deepEqual([a.menu,a.intro,a.day],[false,false,5]);assert.equal(await p.evaluate(()=>__solid.some(o=>o.d1)),false,'závora je jen první den');
   await p.locator('#gear').click();await p.locator('#toMenu').click();await btn('new').click();await btn('yes').click();await p.waitForFunction(()=>window.Intro?.isOpen()&&document.body.dataset.ready==='1',null,{timeout:60000});assert.equal(await p.evaluate(()=>location.search),'');assert.equal((await st()).day,1);assert.equal(await storage(),saved);},
  // savy ze tří starších tras uprostřed útěku; omezený pohyb nic neanimuje
  async stare(){await open('?menu=0');await p.waitForFunction(()=>__s().time>0);await save();
   for(const [v,leg,want] of [[undefined,1,'run2'],[2,4,'start'],[3,16,'run1']]){await p.evaluate(([v,leg])=>{const k='korunari.prvniNoc.save',d=JSON.parse(localStorage.getItem(k)),i=d.state.intro;for(const x of ['trasa','seen','look','trail','trail0','hide','climb','climbed','check','crouch'])delete i[x];if(v)i.trasa=v;i.leg=leg;i.rats=[{id:-1,x:11.6,z:34,heading:0,hp:2,bite:.5},{id:-2,x:14,z:27,heading:0,hp:2,bite:.5}];i.zombies=[];Object.assign(d.state,v===3?{x:-8.6,z:27.2}:v?{x:10,z:37}:{x:12,z:20});localStorage.setItem(k,JSON.stringify(d));},[v,leg]);
    await p.emulateMedia({reducedMotion:'reduce'});await open();await p.keyboard.press('Enter');await p.waitForFunction(w=>!MainMenu.isOpen()&&EscapeRun.route[__s().intro.leg]===w&&__s().time>0,want);}
   const r=await run(c=>c.x<3.4&&c.z<7&&c.leg===16,{limit:20000});assert.ok(r.c.hp>=60,'ze smyčky staré trasy se dá doběhnout');
   await open();await btn('new').click();await btn('yes').click();await p.waitForFunction(()=>Intro.isOpen());assert.equal(await p.evaluate(()=>document.querySelector('#intro').getAnimations({subtree:true}).length),0);await shot('uvod-bez-pohybu');}};
 assert.ok(!only||parts[only],'neznámá část '+only+'; jsou: '+Object.keys(parts).join(', '));
 const browser=await require('./smoke-launch.cjs')(chromium);try{for(const [name,fn] of Object.entries(parts)){if(only&&only!==name)continue;const t=Date.now(),ctx=await browser.newContext({viewport:{width:1280,height:800}});p=await ctx.newPage();errors=[];p.on('pageerror',e=>errors.push(e.stack||e.message));p.on('dialog',d=>d.accept());
  await ctx.route(/\/platform\.js\?/,async r=>{const res=await r.fetch(),src=await res.text();await r.fulfill({response:res,body:src.replace('window.secondDay=','window.__s=()=>s;window.__solid=solid;window.secondDay=')});});
  await fn();assert.deepEqual(errors,[]);await ctx.close();console.log(`PASS ${name} (${((Date.now()-t)/1000).toFixed(0)} s)`);}
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
