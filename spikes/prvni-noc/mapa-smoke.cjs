// Rozšířená mapa v reálném Chromiu: dojít lesem pro plachtu (2. den) a pro konzervy (3. den) a zpět k žebříku.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 for(const mobile of (process.env.DESKTOP_ONLY?[false]:[false,true]))for(const [den,item,label,route] of [
  [2,'tarp','Sebrat plachtu',[[2.2,4.4],[8,10.5],[11.5,14.5],[13.2,16.6]]],
  [3,'cans','Sebrat konzervy',[[-2.4,4.6],[-7.5,8.5],[-11.5,11.8],[-13.4,13.2]]]]){
  const tag=`${item}-${mobile?'mobil':'desktop'}`,p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon|404/.test(m.text()))errors.push(m.text());});
  const url=new URL(process.argv[2]||'http://192.168.1.46:18124/spikes/prvni-noc/?v=lavky1');url.searchParams.set('den',String(den));
  await p.goto(url.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:40000});
  const read=()=>p.evaluate(()=>secondDay()),wait=(fn,arg,timeout=15000)=>p.waitForFunction(fn,arg,{timeout});
  const btn=name=>p.getByRole('button',{name,exact:true});
  const action=async name=>{try{await (mobile?btn(name).tap({timeout:8000}):btn(name).click({timeout:8000}));}catch(e){throw new Error(`Akce ${name} chybí: ${JSON.stringify(await p.evaluate(()=>{const s=secondDay();return [s.x,s.z,s.level,s.d2.tarp,s.d2.cans,[...document.querySelectorAll('#commands button')].filter(b=>!b.hidden).map(b=>b.textContent)];}))}`,{cause:e});}};
  const c=await p.context().newCDPSession(p),ox=mobile?195:640,oy=mobile?442:450;
  async function walk(gx,gz,r=.45){for(let leg=0;leg<5;leg++){const {x,z}=await read(),dx=gx-x,dz=gz-z,n=Math.hypot(dx,dz);if(n<r)return;
   const mx=ox+Math.round(52*(.786*dx-.618*dz)/n),my=oy+Math.round(52*(.618*dx+.786*dz)/n);
   if(mobile){await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:ox,y:oy}]});await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:mx,y:my}]});}else{await p.mouse.move(ox,oy);await p.mouse.down();await p.mouse.move(mx,my);}
   try{await wait(([x,z,r])=>Math.hypot(x-secondDay().x,z-secondDay().z)<r,[gx,gz,r],6000);return;}catch{}finally{if(mobile)await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.mouse.up();}}
   throw new Error(`Nedošel jsem na ${gx},${gz}: ${JSON.stringify(await read().then(s=>[s.x,s.z,s.level]))}`);}
  let s=await read();if(s.level){await walk(-1.42,-.95,.4);await action('Slézt dolů');await wait(()=>secondDay().level===0);}
  s=await read();assert.equal(s.d2[item],false,`${item} ještě není sebraná`);
  const t0=Date.now();for(const [x,z] of route)await walk(x,z,.5);const secs=(Date.now()-t0)/1000;
  if(process.env.SHOTS)await p.screenshot({path:`${process.env.SHOTS}/mapa-${tag}.png`});
  await action(label);await wait(i=>secondDay().d2[i],item);
  for(const [x,z] of route.slice(0,-1).reverse())await walk(x,z,.6);await walk(-1.42,1.66,.45);
  assert.deepEqual(errors,[]);console.log(`PASS ${tag}: ${label} – cesta lesem ${secs.toFixed(1)} s a zpět k žebříku`);await p.close();
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
