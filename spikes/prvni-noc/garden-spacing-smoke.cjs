// Oddálená pěstební plošina ve skutečném Chromiu (myš + dotyk):
// 1) ve scéně pod plošinou opravdu stojí smrk a žádný jiný kmen neprochází plošinou ani lávkou,
// 2) starý save s hráčem a Martou na původní (natěsnané) pěstební plošině se načte na novou plošinu,
// 3) z migrované pozice jde dojít k záhonu i ke konci lávky a přejít zpět do dílny.
// Start ?den=4; testovací zásah jen přes uložení/načtení hry v nastavení a úpravu uložené pozice v localStorage.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
const OLD={x:1.2,y:3.2,z:-4.85,planterSite:[2.3,3.2,-5.2]};
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 for(const mobile of (process.env.DESKTOP_ONLY?[false]:[false,true])){
  const tag=mobile?'mobil':'desktop',p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon|404/.test(m.text()))errors.push(m.text());});
  const url=new URL(process.argv[2]||'http://127.0.0.1:18161/spikes/prvni-noc/');url.searchParams.set('den','4');
  await p.goto(url.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
  const read=()=>p.evaluate(()=>secondDay()),wait=(fn,arg,timeout=15000)=>p.waitForFunction(fn,arg,{timeout});
  const btn=name=>p.getByRole('button',{name,exact:typeof name==='string'});
  const action=async name=>{try{await (mobile?btn(name).tap({timeout:8000}):btn(name).click({timeout:8000}));}
   catch(e){const st=await p.evaluate(()=>{const s=secondDay();return {x:+s.x.toFixed(2),z:+s.z.toFixed(2),level:s.level,buttons:[...document.querySelectorAll('#commands button')].filter(b=>!b.hidden).map(b=>b.textContent)};});throw new Error(`Akce ${name} chybí: ${JSON.stringify(st)}`,{cause:e});}};
  const shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/${k}-${tag}.png`}):null;
  const c=await p.context().newCDPSession(p),ox=mobile?195:640,oy=mobile?442:450;const cross=require('./smoke-cross.cjs')({p,c,mobile,read,ox,oy});
  async function walk(gx,gz,r=.3){for(let leg=0;leg<3;leg++){const {x,z}=await read(),dx=gx-x,dz=gz-z,n=Math.hypot(dx,dz);if(n<r)return;
   const mx=ox+Math.round(52*(.786*dx-.618*dz)/n),my=oy+Math.round(52*(.618*dx+.786*dz)/n);
   if(mobile){await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:ox,y:oy}]});await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:mx,y:my}]});}else{await p.mouse.move(ox,oy);await p.mouse.down();await p.mouse.move(mx,my);}
   try{await wait(([x,z,r])=>Math.hypot(x-secondDay().x,z-secondDay().z)<r,[gx,gz,r],6000);return;}catch{}finally{if(mobile)await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.mouse.up();}}
   throw new Error(`Nedošel jsem na ${gx},${gz}: ${JSON.stringify(await read().then(s=>[s.x,s.z,s.level]))}`);}
  // ---- 1) skutečná scéna: strom pod plošinou a volná lávka ----
  const geo=await p.evaluate(()=>{const G=BaseLayout.decks.garden,W=BaseLayout.decks.workshop;return {G:{rect:G.rect,tree:G.tree,ladder:G.ladder,y:G.y},W:W.rect,trees:window.korunariTrees?korunariTrees():null};});
  assert.ok(Array.isArray(geo.trees)&&geo.trees.length>20,'scéna vrací seznam kmenů (korunariTrees)');
  const gap=Math.hypot(Math.max(0,geo.W[1]-geo.G.rect[3]),Math.max(0,geo.G.rect[0]-geo.W[2],geo.W[0]-geo.G.rect[2]));
  assert.ok(gap>=3,`pěstební plošina je jen ${gap.toFixed(2)} m od dílny`);
  const own=geo.trees.filter(t=>Math.hypot(t.x-geo.G.tree[0],t.z-geo.G.tree[1])<.05);
  assert.equal(own.length,1,`pod pěstební plošinou stojí právě jeden smrk: ${JSON.stringify(own)}`);
  const [l,b,r,f]=geo.G.rect,[A,Bp]=geo.G.ladder,seg=(x,z)=>{const dx=Bp[0]-A[0],dz=Bp[2]-A[2],t=Math.max(0,Math.min(1,((x-A[0])*dx+(z-A[2])*dz)/(dx*dx+dz*dz)));return Math.hypot(x-A[0]-dx*t,z-A[2]-dz*t);};
  const intruders=geo.trees.filter(t=>t!==own[0]&&!(t.x===own[0].x&&t.z===own[0].z)).filter(t=>(t.x>l-t.r&&t.x<r+t.r&&t.z>b-t.r&&t.z<f+t.r)||seg(t.x,t.z)<.45+t.r);
  assert.deepEqual(intruders,[],'žádný cizí kmen neprochází pěstební plošinou ani lávkou');
  // ---- 2) starý save: hráč i Marta na původní pěstební plošině ----
  await action('Nastavení');await action('Uložit hru');await wait(()=>/uložena/.test(document.getElementById('saveStatus').textContent));
  await p.evaluate(OLD=>{const k='korunari.prvniNoc.save',d=JSON.parse(localStorage.getItem(k));
   for(const st of [d.state,d.morning3].filter(Boolean)){Object.assign(st,{level:6,x:OLD.x,y:OLD.y,z:OLD.z,upperClimb:null});Object.assign(st.d2,{bridgeEast:true,gardenDeck:true});
    Object.assign(st.d2.marta,{here:true,greeted:true,level:6,x:OLD.planterSite[0],y:3.2,z:OLD.planterSite[2],link:null,climbing:0});}
   localStorage.setItem(k,JSON.stringify(d));},OLD);
  await action('Načíst hru');await wait(()=>/načtena/.test(document.getElementById('saveStatus').textContent));await action('Zavřít');
  const s1=await read(),inG=(x,z,m)=>x>l+m&&x<r-m&&z>b+m&&z<f-m;
  assert.equal(s1.level,6);assert.equal(await p.evaluate(s=>BaseLayout.levelOf([s.x,s.y,s.z]),s1),6,`hráč po načtení stojí na pěstební plošině: ${[s1.x,s1.y,s1.z]}`);
  assert.ok(inG(s1.x,s1.z,.05),'hráč uvnitř nové plošiny');
  const m1=s1.d2.marta;assert.ok(m1.level===6&&inG(m1.x,m1.z,0)||!!m1.link,`Marta je na nové plošině nebo na cestě: ${JSON.stringify([m1.x,m1.y,m1.z,m1.level])}`);
  await p.waitForTimeout(900);await shot('migrace-pestebni');
  // ---- 3) pohyb po plošině, k záhonu a přes lávku zpět ----
  const site=await p.evaluate(()=>BaseLayout.decks.garden.planterSite);await walk(site[0]-.6,site[2]+.2,.3);await walk(site[0],site[2],.25);
  assert.equal((await read()).level,6,'pořád na plošině u záhonu');
  const end=geo.G.ladder[1];await walk(end[0]+.5,end[2]-.4,.3);await walk(end[0],end[2],.22);
  await cross([geo.G.ladder[0][0],geo.G.ladder[0][2]],1);
  await p.waitForTimeout(1300);await shot('lavka-pestebni');await wait(()=>secondDay().level===1,null,10000);
  const back=await read();assert.equal(await p.evaluate(s=>BaseLayout.levelOf([s.x,s.y,s.z]),back),1,'po lávce stojí v dílně');
  {const st=await read(),A=geo.G.ladder[0];await walk(A[0],A[2],.22);await cross([geo.G.ladder[1][0],geo.G.ladder[1][2]],6);}
  assert.deepEqual(errors,[]);console.log(`PASS ${tag}: smrk pod plošinou, volná lávka (mezera ${gap.toFixed(2)} m), migrace starého savu (hráč i Marta), záhon, lávka zpět a znovu tam`);await p.close();
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
