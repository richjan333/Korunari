// FIXTURE ?den=5&rychle=1: snímky plošin před/po; hráč se tam dostane OVLÁDÁNÍM (žebřík, lávka, dlouhá lávka), otevře se designér.
// node deck-shots.cjs [url]  env: SHOTS=složka, BEFORE=1 (vrátí staré rozměry plošin přes route), DESKTOP_ONLY, PW, CHROME
const {chromium}=require(process.env.PW||'playwright');const fs=require('node:fs');
const SHOTS=process.env.SHOTS||'/tmp/kscratch/deckshots';fs.mkdirSync(SHOTS,{recursive:true});const BEFORE=process.env.BEFORE==='1';
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 for(const mobile of (process.env.DESKTOP_ONLY?[false]:[false,true])){const tag=(BEFORE?'pred-':'po-')+(mobile?'mobil':'desktop');
  const p=await (await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1})).newPage();
  await p.route(/\/platform\.js\?/,async r=>{const res=await r.fetch(),src=await res.text();await r.fulfill({response:res,body:src.replace('window.secondDay=','window.__t={s:()=>s,art:()=>art};window.secondDay=')});});
  if(BEFORE)await p.route(/\/base-layout\.js/,async r=>{const res=await r.fetch(),src=await res.text();await r.fulfill({response:res,body:src.replace('rect:[-6.05,.85,-2.95,4.55],','rect:[-6.05,.85,-3.95,2.7],').replace('rect:[-10.65,1.15,-8.55,5.0],','rect:[-10.65,1.15,-8.55,3.0],')});});
  const url=new URL(process.argv[2]||'http://127.0.0.1:18180/spikes/prvni-noc/');url.searchParams.set('den','5');url.searchParams.set('rychle','1');
  await p.goto(url.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:90000});
  if(!BEFORE)console.log(tag,'nejbližší kmeny (x,z,r):',JSON.stringify(await p.evaluate(()=>{const o=__t.art().obstacles;return ['west','far'].map(id=>{const t=BaseLayout.decks[id].tree,c=o.filter(q=>(q.lv||0)===BaseLayout.decks[id].level&&Math.hypot(q.x-t[0],q.z-t[1])<.5);return [id,t,c.map(q=>q.r)];});})));
  const read=()=>p.evaluate(()=>secondDay()),wait=(fn,arg,t=20000)=>p.waitForFunction(fn,arg,{timeout:t}),btn=n=>p.getByRole('button',{name:n,exact:true});
  const act=async n=>{const b=btn(n);await (mobile?b.tap({timeout:8000}):b.click({timeout:8000}));};
  const c=await p.context().newCDPSession(p),ox=mobile?195:640,oy=mobile?442:450;const cross=require('./smoke-cross.cjs')({p,c,mobile,read:()=>p.evaluate(()=>secondDay()),ox,oy});
  async function walk(gx,gz,r=.5){for(let leg=0;leg<8;leg++){const {x,z}=await read(),dx=gx-x,dz=gz-z,n=Math.hypot(dx,dz);if(n<r)return;
   const mx=ox+Math.round(52*(.786*dx-.618*dz)/n),my=oy+Math.round(52*(.618*dx+.786*dz)/n);
   if(mobile){await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:ox,y:oy}]});await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:mx,y:my}]});}else{await p.mouse.move(ox,oy);await p.mouse.down();await p.mouse.move(mx,my,{steps:4});}
   try{await p.waitForFunction(([x,z,r])=>Math.hypot(x-secondDay().x,z-secondDay().z)<r,[gx,gz,r],{timeout:7000});return;}catch{}finally{if(mobile)await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.mouse.up();}}
   throw new Error(`Nedošel jsem na ${gx},${gz}: ${JSON.stringify(await read().then(s=>[s.x,s.z,s.level]))}`);}
  const shot=k=>p.screenshot({path:`${SHOTS}/${k}-${tag}.png`});
  const designer=async k=>{await act('Navrhnout plošinu');await p.waitForTimeout(2200);await shot(k+'-designer');const d=p.locator('#designer [data-a=done]');await (mobile?d.tap():d.click());await wait(()=>!korunariDesigner().open);await p.waitForTimeout(600);};
  await p.evaluate(()=>{const d=__t.s().d2;d.bridgeWest=true;d.bridgeFar=true;});await p.waitForTimeout(1500); // FIXTURE: lávky už stojí (stavba lávek má vlastní bridges-smoke)
  // ovládáním: žebřík na hlavní plošinu, lávka na západní plošinu, dlouhá lávka na daleký smrk
  if(!(await read()).level){await walk(-1.42,1.66,.4);await act('Vylézt nahoru');await wait(()=>secondDay().level===1);}
  await walk(-3.55,-.6,.4);await cross([-4.6,.95],5);
  await walk(-4.4,1.0,.4);await p.waitForTimeout(1200);await shot('west');await designer('west');
  if(!BEFORE){await walk(-3.5,3.9,.5);const w=await read();console.log('západní plošina, jižní část dosažena:',w.x.toFixed(1),w.z.toFixed(1),'level',w.level);}
  await walk(-6.0,1.85,.4);await act('Přejít dlouhou lávkou na daleký smrk');await wait(()=>secondDay().level===7);
  await walk(-8.8,2.2,.4);await p.waitForTimeout(1200);await shot('far');await designer('far');
  if(!BEFORE){await walk(-9.4,4.4,.5);const w=await read();console.log('daleký smrk, jižní část dosažena:',w.x.toFixed(1),w.z.toFixed(1),'level',w.level);await p.waitForTimeout(800);await shot('far-jih');}
  await p.context().close();console.log('snímky',tag);}
}finally{await browser.close();}})().catch(e=>{console.error('FAIL',e);process.exitCode=1;});
