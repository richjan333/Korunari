// Mise v Chromiu (desktop 1280×800): rádio z kůlny → dílna → kabel → hlasy → minimapa → přijetí myší → pátrání → běh kurýra KLÁVESAMI na všechna daleká místa v limitu → hnízdo → save/load → rank.
// FIXTURE: ?den=5 posunutý na 9. den, druh mise se hledá volbou semínka, mezi misemi se hráč přesouvá. Použití: PW=… CHROME=… SHOTS=složka node missions-smoke.cjs URL
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');const {chromium}=require(process.env.PW||'playwright');const SHOTS=process.env.SHOTS;if(SHOTS)fs.mkdirSync(SHOTS,{recursive:true});
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 const p=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];p.on('pageerror',e=>errors.push(e.stack||e.message));
 await p.route(/\/platform\.js\?/,async r=>{const res=await r.fetch(),src=await res.text();await r.fulfill({response:res,body:src.replace('window.secondDay=',require('./smoke-world.js')+'window.secondDay=')});});
 const u=new URL(process.argv[2]);u.searchParams.set('den','5');const ready=()=>p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:90000});
 await p.goto(u.href);await ready();const shot=k=>SHOTS?p.screenshot({path:path.join(SHOTS,`mise-${k}.png`)}):null,dlg=p.locator('#community-dialog'),btn=n=>p.getByRole('button',{name:n});
 const atRadio=async()=>{await p.evaluate(()=>{const s=__s(),q=Campaign.sites.storyRadio;Object.assign(s,{x:q[0],y:q[1],z:q[2],level:WorldWalk.levelAt(s,q),climbing:0,down:0,wlink:null,sytost:100,zdravi:100});s.d2.rats=[];s.d2.ratTimer=99;s.d2.clock=5;});},listen=()=>btn('Poslechnout rádio');
 const put=(pos,dx=.3,dz=.3)=>p.evaluate(([q,dx,dz])=>{const s=__s();Object.assign(s,{x:q[0]+dx,y:0,z:q[2]+dz,level:0,climbing:0,down:0,wlink:null,sytost:100,zdravi:100});s.d2.rats=[];s.d2.ratTimer=99;s.d2.clock=5;},[pos,dx,dz]);
 await p.evaluate(()=>{const s=__s();s.day=9;s.stage2='d9day';Object.assign(s.d2,{shed:true,wheel:true});s.inv={...s.inv,prkna:4,klady:0,kabel:40};});
 const HOME=await p.evaluate(()=>Missions.HOME);
 // semínko, které dnes nabízí daný druh a obtížnost; přijme se skutečným tlačítkem na nástěnce
 const take=async(kind,stars,site)=>{const idx=await p.evaluate(([kind,stars,site])=>{const s=__s();for(let seed=1;seed<9000;seed++)for(let i=0;i<3;i++){const m=Missions.make(seed,s.day,0,i,false);if(m.kind===kind&&m.stars===stars&&(!site||m.stops?.[0]===site)){s.d2.missions={seed,rep:0};Missions.migrate(s);Missions.ensure(s);return i;}}return -1;},[kind,stars,site]);assert.ok(idx>=0,kind);
  await atRadio();await listen().click();await dlg.waitFor();const row=dlg.locator(`[data-mission="${idx}"]`);await row.click();await dlg.getByRole('button',{name:'Vzdát misi'}).waitFor();};
 // rádio: najít v kůlně, postavit, bez proudu mlčí, po zapojení hlasy a nabídka
 await put(await p.evaluate(()=>Campaign.sites.radioFind));await btn(/Prohledat polici/).click();const [t1,t2]=await p.evaluate(()=>[tw.place('table'),tw.place('table')]),toTable=async id=>{await p.evaluate(id=>{const s=__s(),t=Radio.tables(s).find(t=>t.id===id);Object.assign(s,{x:t.site[0],y:t.site[1],z:t.site[2],level:WorldWalk.levelAt(s,t.site),climbing:0,down:0,wlink:null});s.d2.rats=[];},id);await p.waitForTimeout(1500);};
 await toTable(t2);await btn('Postavit rádio na stůl').click();await p.waitForTimeout(1500);await shot('stul2');await btn('Vzít rádio ze stolu').click();await toTable(t1);await btn('Postavit rádio na stůl').click();await btn('Rádio mlčí').waitFor();assert.equal(await listen().count(),0);
 const w=await p.evaluate(()=>Wires.apply(__s(),{op:'connect',a:'wheel',b:'radio'}));assert.ok(w.ok,w.reason);await btn('Zapnout rádio').click();await dlg.waitFor();assert.match(await dlg.innerText(),/Nejste sami/);await shot('hlasy');
 await dlg.getByRole('button',{name:'Poslouchat dál'}).click();await dlg.locator('.ms-row').first().waitFor();assert.equal(await dlg.locator('.ms-row').count(),3);await p.waitForTimeout(300);await shot('nabidka');await p.keyboard.press('Escape');await dlg.waitFor({state:'hidden'});await p.waitForTimeout(2500);await shot('radio');assert.equal(await p.evaluate(()=>__s().d2.radio.table),t1);
 // minimapa: M zvětší a zmenší, navštívené místo se pojmenuje
 const map=p.locator('#minimap');await map.waitFor();await p.keyboard.press('KeyM');await p.waitForTimeout(500);await shot('mapa');assert.ok(await map.evaluate(e=>e.classList.contains('big')));await map.click();assert.ok(!await map.evaluate(e=>e.classList.contains('big')));
 for(const [k,pos] of [['zem',HOME],['les',[20,0,16]]]){await put(pos,.2,1.2);await p.waitForTimeout(3000);await shot('kamera-'+k);}
 // odjinud je přehled jen ke čtení
 // panel Osada
 await p.locator('#campaign-menu summary').click();await p.locator('#missions-panel button').scrollIntoViewIfNeeded();await shot('osada');await p.locator('#missions-panel button').click();await dlg.waitFor();assert.ok(await dlg.locator('.ms-row button').first().isDisabled());await dlg.getByRole('button',{name:'Zavřít'}).click();
 // každé místo má kde stát v dosahu akce
 for(const [id,x] of await p.evaluate(()=>Object.entries(Missions.SITES))){await put(x.pos);await p.waitForTimeout(250);const d=await p.evaluate(q=>Math.hypot(__s().x-q[0],__s().z-q[2]),x.pos);assert.ok(d<2,`${id}: vytlačeno na ${d.toFixed(2)} m`);}
 // pátrání
 await take('patrani',1);await shot('patrani');const steps=await p.evaluate(()=>Missions.active(__s()).steps);
 for(let i=0;i<steps.length;i++){const x=await p.evaluate(id=>Missions.SITES[id],steps[i]);await put(x.pos);await btn('Hledat stopy: '+x.name).click();await dlg.waitFor();if(i<steps.length-1)assert.match(await dlg.innerText(),/Vzkaz 2/);else{assert.match(await dlg.innerText(),/Mise splněna/);await shot('splneno');}await dlg.getByRole('button',{name:'Zavřít'}).click();}
 console.log('pátrání OK');
 // kurýr klávesami: nejtěžší limit (1,6×) se měří proti skutečnému běhu
 const walk=(x,z,r,ms)=>p.evaluate(([gx,gz,r,ms])=>new Promise(done=>{const held=new Set(),t0=performance.now(),g0=__s().time;let side=0,sx=__s().x,sz=__s().z,chk=t0;const set=(c,on)=>{if(on===held.has(c))return;on?held.add(c):held.delete(c);window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code:c,key:c,bubbles:true}));};
  const step=()=>{const s=__s(),now=performance.now();s.d2.rats.length=0;let ax=gx-s.x,az=gz-s.z;const n=Math.hypot(ax,az),end=n<r?'ok':now-t0>ms?'timeout':0;if(now-chk>400){if(Math.hypot(s.x-sx,s.z-sz)<.5)side=now+500;sx=s.x;sz=s.z;chk=now;}if(now<side)[ax,az]=[ax*.3-az,az*.3+ax];const l=Math.hypot(ax,az)||1,dx=end?0:(.786*ax-.618*az)/l,dz=end?0:(.618*ax+.786*az)/l;set('KeyD',dx>.38);set('KeyA',dx<-.38);set('KeyS',dz>.38);set('KeyW',dz<-.38);if(end)done([end,s.time-g0]);else requestAnimationFrame(step);};step();}),[x,z,r,ms]);
 for(const id of await p.evaluate(()=>Missions.IDS.filter(x=>Missions.make&&Math.hypot(Missions.SITES[x].pos[0]-Missions.HOME[0],Missions.SITES[x].pos[2]-Missions.HOME[2])>18))){
  await take('kuryr',1,id);await dlg.getByRole('button',{name:'Zavřít'}).click();await put(HOME);await btn(/Vzít balíček/).click();await p.locator('#mission-timer').waitFor();const m=await p.evaluate(()=>{const m=Missions.active(__s());return {time:m.time,pos:Missions.SITES[m.stops[0]].pos};});
  const r=await walk(m.pos[0],m.pos[2],1.6,90000),hard=Math.ceil((m.time-5)/1.7*1.3)+5;console.log(`kurýr ${id}: ${r[0]} ${r[1].toFixed(1)} s, limit lehké ${m.time}, těžké ${hard}`);assert.equal(r[0],'ok',id);assert.ok(r[1]<hard,id+' nestihnutelné');
  if(id==='vozik'){await shot('kuryr');}await btn('Odevzdat balíček').click();await dlg.waitFor();assert.match(await dlg.innerText(),/Mise splněna/);await dlg.getByRole('button',{name:'Zavřít'}).click();}
 // hnízdo: skutečné údery
 await take('krysy',1);await dlg.getByRole('button',{name:'Zavřít'}).click();const n=await p.evaluate(()=>{const m=Missions.active(__s());return {need:m.need,pos:Missions.SITES[m.site].pos};});await put(n.pos,1.2,.8);await p.waitForTimeout(1200);await shot('hnizdo');assert.ok(await p.evaluate(()=>__s().d2.rats.filter(r=>r.nest).length)<=3);
 const t0=Date.now();let min=100;while(await p.evaluate(()=>!!Missions.active(__s()))&&Date.now()-t0<90000){min=Math.min(min,await p.evaluate(()=>__s().zdravi));await btn('Udeřit klackem').click({timeout:400}).catch(()=>{});}
 console.log(`hnízdo: ${n.need} krys za ${((Date.now()-t0)/1000).toFixed(0)} s, nejnižší zdraví ${min}`);assert.ok(min>0,'hráč v hnízdě zemřel');await dlg.waitFor();assert.match(await dlg.innerText(),/Mise splněna/);await dlg.getByRole('button',{name:'Zavřít'}).click();
 // uložení a načtení drží rozdělanou misi; pověst zvětší batoh
 await take('zasoby',2);await dlg.getByRole('button',{name:'Zavřít'}).click();const before=await p.evaluate(()=>{const s=__s();s.d2.missions.rep=5;return Missions.active(s);});await p.waitForTimeout(200);assert.equal(await p.evaluate(()=>Campaign.pack.cap),4);await shot('karta');
 await p.locator('#gear').click();await p.locator('#saveGame').click();await p.reload();await ready();await p.locator('#gear').click();await p.locator('#loadGame').click();await p.waitForFunction(()=>__s().d2.missions?.rep===5);assert.deepEqual(await p.evaluate(()=>Missions.active(__s())),before);await p.locator('#settingsClose').click();
 // vzdání má potvrzení
 await atRadio();await listen().click();await dlg.getByRole('button',{name:'Vzdát misi'}).click();await dlg.getByRole('button',{name:/Opravdu vzdát/}).click();assert.match(await dlg.innerText(),/nesplněna/);
 assert.deepEqual(errors,[]);console.log('PASS mise');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
