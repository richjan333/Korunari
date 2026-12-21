const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{
 const b=await require('./smoke-launch.cjs')(chromium);
 try{for(const mobile of [false,true]){
  const p=await b.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile});
  const errors=[];const tag=mobile?'mobil':'desktop';p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon/.test(m.location().url||''))errors.push(m.text());});
  const u=new URL(process.argv[2]||'http://192.168.1.46:18124/spikes/prvni-noc/');u.searchParams.set('den','2');u.searchParams.set('rychle','1');
  await p.goto(u.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:40000});
  const stage=(id,timeout=15000)=>p.waitForFunction(id=>document.body.dataset.stage===id,id,{timeout});const read=()=>p.evaluate(()=>secondDay());
  const shot=async n=>{if(process.env.SHOTS)await p.screenshot({path:`${process.env.SHOTS}/${n}-${tag}.png`});};
  await stage('d2day');assert.ok(await p.locator('#campaign-menu').isVisible());assert.ok(await p.locator('#campaign-goal').isHidden());assert.ok(await p.getByRole('button',{name:'Slézt dolů'}).isVisible());assert.match(await p.locator('#hint').innerText(),/nepovinné/);await shot('den2');
  await stage('d2night',125000);assert.equal((await read()).d2.marta.here,false);
  const {x,z,target}=await read(),dx=target[0]-x,dz=target[2]-z,n=Math.hypot(dx,dz),ox=mobile?195:640,oy=mobile?442:450;
  const mx=ox+Math.round(52*(.786*dx-.618*dz)/n),my=oy+Math.round(52*(.618*dx+.786*dz)/n);
  const c=await p.context().newCDPSession(p);
  if(mobile){await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:ox,y:oy}]});await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:mx,y:my}]});}
  else{await p.mouse.move(ox,oy);await p.mouse.down();await p.mouse.move(mx,my);}
  await p.waitForFunction(()=>secondDay().task==='Jít spát');
  if(mobile)await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.mouse.up();
  await shot('dest');const btn=p.getByRole('button',{name:'Jít spát'});await (mobile?btn.tap():btn.click());
  await stage('d3day');const s=await read();assert.equal(s.day,3);assert.ok(s.d2.wet&&s.d2.fatigue>0&&s.zdravi<100);assert.equal(s.d2.marta.here,false);
  await p.locator('#campaign-menu > summary').click();assert.ok(await p.locator('#campaign-goal').isVisible());assert.match(await p.locator('#campaign-goal').textContent(),/Sebrat konzervy/);await shot('den3');assert.deepEqual(errors,[]);
  await p.locator('#campaign-menu > summary').click();
  async function dragTo(gx,gz,r){const {x,z}=await read(),dx=gx-x,dz=gz-z,n=Math.hypot(dx,dz);const mx=ox+Math.round(52*(.786*dx-.618*dz)/n),my=oy+Math.round(52*(.618*dx+.786*dz)/n);
   if(mobile){await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:ox,y:oy}]});await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:mx,y:my}]});}else{await p.mouse.move(ox,oy);await p.mouse.down();await p.mouse.move(mx,my);}
   try{await p.waitForFunction(([x,z,r])=>Math.hypot(secondDay().x-x,secondDay().z-z)<r,[gx,gz,r],{timeout:8000});}finally{if(mobile)await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.mouse.up();}}
  await dragTo(-1.42,-1.08,.42);const cam=await p.evaluate(()=>korunariCamera());
  const down=p.getByRole('button',{name:'Slézt dolů'});await (mobile?down.tap():down.click());await p.waitForFunction(()=>secondDay().level===0);
  await dragTo(1,3.8,.65);await p.waitForTimeout(1400);
  const ground=await p.evaluate(()=>korunariCamera());
  assert.ok(ground.distance>cam.distance+.2,`Třetí den se po sestupu kamera neoddálila: ${JSON.stringify({cam,ground})}`);
  assert.ok(Math.hypot(ground.focus[0]-cam.focus[0],ground.focus[2]-cam.focus[2])>2,'Kamera musí následovat postavu od základny');
  await shot('den3-dole');assert.deepEqual(errors,[]);
  console.log(`PASS ${tag}: spánek bez vybavení, třetí den a kamera při sestupu i chůzi`);await p.close();
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
