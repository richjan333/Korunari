// Smoke test druhého dne: ?den=2&rychle=1, desktop myš + mobilní dotyk.
// Hráč jde vždy k cíli, který ukazuje hra (secondDay().target), a mačká kontextové tlačítko, když nějaké nabízí.
// Ověří celý řetěz d2wood → d2fire → d2marta → d2garden → d2deck → d2harvest → d2night → d2done, Martu na její plošině a čistou konzoli.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
const url=process.argv[2]||'http://192.168.1.46:18124/spikes/prvni-noc/';
const go=url+(url.includes('?')?'&':'?')+'den=2&rychle=1';
(async()=>{const b=await require('./smoke-launch.cjs')(chromium);try{for(const mobile of [false,true]){
 const tag=mobile?'mobil':'desktop';
 const p=await b.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});const errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon/.test(m.location().url||''))errors.push(m.text().slice(0,300));if(m.type()==='warning'&&/D2UI|selhalo/.test(m.text()))errors.push(m.text().slice(0,300));});
 const c=await p.context().newCDPSession(p);
 const st=()=>p.evaluate(()=>secondDay());
 const o=mobile?[195,430]:[640,420];
 const stick=async(t,x,y)=>{if(mobile)return c.send('Input.dispatchTouchEvent',{type:t,touchPoints:x==null?[]:[{x,y,id:1}]});if(t==='touchStart'){await p.mouse.move(x,y);return p.mouse.down();}if(t==='touchMove')return p.mouse.move(x,y);return p.mouse.up();};
 const shot=async name=>{if(process.env.SHOTS)await p.screenshot({path:`${process.env.SHOTS}/den2-${name}-${tag}.png`});};
 let held=false;const release=async()=>{if(held){await stick('touchEnd');held=false;}};
 // jeden krok řízení: natoč páčku směrem k cíli (obrácená transformace z platform.js)
 const steer=async(s,t)=>{const dx=t[0]-s.x,dz=t[2]-s.z,len=Math.hypot(dx,dz);const sx=(.786*dx-.618*dz)/len,sz=(.618*dx+.786*dz)/len;
  if(!held){await stick('touchStart',...o);held=true;}await stick('touchMove',o[0]+Math.round(50*sx),o[1]+Math.round(50*sz));};
 await p.goto(go);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:40000});await p.waitForFunction(()=>document.body.dataset.stage==='d2wood',null,{timeout:20000});
 assert.equal(await p.evaluate(()=>document.body.dataset.models),'blender','Scéna musí běžet s modely z Blenderu');
 assert.equal(await p.locator('header h1').innerText(),'Druhý den');assert.ok(await p.locator('#d2ui').isVisible(),'Panel sytosti a inventáře je vidět');
 await p.waitForTimeout(800);await shot('start');
 const seen=new Set(),shotAt={d2fire:'ohen',d2marta:'kozlik',d2garden:'zahon',d2deck:'plosina2',d2harvest:'sklizen'};let ratSeen=false,minHp=100,sawUp=false,arrowSeen=false,last='',stuck=0,lastPos=null,detour=0;const t0=Date.now();
 while(true){
  const s=await st();assert.equal(s.dead,0,`Hráč umřel hlady ve fázi ${s.stage2}`);
  if(s.stage2!==last){seen.add(s.stage2);if(shotAt[last]){await release();await shot(shotAt[last]+'-hotovo');}last=s.stage2;}
  if(s.stage2==='d2night'||s.stage2==='d2done')break;
  assert.ok(Date.now()-t0<240000,`Den 2 se zasekl ve fázi ${s.stage2} (inv ${JSON.stringify(s.inv)}, cíl ${JSON.stringify(s.target)})`);
  if(process.env.DEBUG&&Math.random()<.25)console.log(s.stage2,s.level,s.x.toFixed(2),s.z.toFixed(2),s.y.toFixed(2),JSON.stringify(s.target),s.task,s.sytost|0,JSON.stringify(s.inv));
  if(s.level)sawUp=true;if(s.rats.length)ratSeen=true;minHp=Math.min(minHp,s.zdravi);
  if(!arrowSeen&&s.target&&Math.hypot(s.target[0]-s.x,s.target[2]-s.z)>3)arrowSeen=await p.locator('#arrow').isVisible();
  const ladderTask=/Slézt|Vylézt/.test(s.task||''),toLadder=s.target&&Math.hypot(s.target[0]-s.x,s.target[2]-s.z)<.9;
  if(s.task&&(!ladderTask||!s.target||toLadder)){await release();const btn=p.locator('#action');const shown=await p.waitForFunction(()=>{const b=document.getElementById('action'),t=secondDay().task;return !t||(!b.hidden&&b.textContent.trim()===t);},null,{timeout:2000}).then(()=>true,()=>false);assert.ok(shown,`Tlačítko ukazuje úkol „${s.task}“`);if(!(await p.evaluate(()=>secondDay().task)))continue;await(mobile?btn.tap():btn.click());await p.waitForTimeout(250);continue;}
  const t=s.target;if(!t){await release();await p.waitForTimeout(200);continue;}
  const dist=Math.hypot(t[0]-s.x,t[2]-s.z);
  if(dist<.62){await release();await p.waitForTimeout(200);continue;}
  // zaseknutí o překážku: krátce úkrok kolmo
  if(lastPos&&Math.hypot(s.x-lastPos[0],s.z-lastPos[1])<.01)stuck++;else stuck=0;lastPos=[s.x,s.z];
  if(stuck>6){detour++;const side=detour%2?1:-1;await steer(s,[s.x-(t[2]-s.z)*side,0,s.z+(t[0]-s.x)*side]);await p.waitForTimeout(350);stuck=0;continue;}
  await steer(s,t);await p.waitForTimeout(90);
 }
 await release();
 assert.ok(sawUp,'Na Martinu plošinu se staví z vlastní plošiny (hráč vylezl nahoru)');assert.ok(arrowSeen,'Šipka k cíli se ukázala');assert.ok(ratSeen,'Přes den přišla krysa');
 for(const k of ['d2wood','d2fire','d2marta','d2garden','d2deck','d2harvest','d2night'])if(k!=='d2night'||!seen.has('d2done'))assert.ok(seen.has(k)||k==='d2night',`Fáze ${k} proběhla`);
 await p.waitForFunction(()=>secondDay().stage2==='d2done',null,{timeout:15000});
 await p.waitForFunction(()=>secondDay().d2.marta.climbPhase>=1,null,{timeout:15000});
 const end=await st();assert.ok(end.level===1&&end.y>2.7,'Hráč spí na své plošině');assert.ok(end.d2.deck2&&end.d2.roof&&end.d2.harvested,'Martina plošina, stříška a sklizeň hotové');
 assert.ok(end.d2.marta.y>4,'Marta vylezla na svou plošinu');assert.ok(end.zombies.length>=3,'V noci jsou dole zombie');await p.waitForTimeout(2500);const safe=await st();assert.equal(safe.dead,0);assert.ok(safe.zdravi>=end.zdravi,'Nahoře na plošině zombie nezraní');assert.equal(await p.locator('header h1').innerText(),'Druhá noc');
 await p.waitForTimeout(1500);await shot('noc');
 assert.deepEqual(errors,[]);
 console.log(`PASS den 2 ${mobile?'mobil (dotyk)':'desktop (myš)'}: ${[...seen].join(' → ')} za ${((Date.now()-t0)/1000).toFixed(0)} s, krysy zabité ${end.ratsKilled}, min. zdraví ${minHp|0}, sytost ${end.sytost|0}, inv ${JSON.stringify(end.inv)}`);
 await p.close();
}}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
