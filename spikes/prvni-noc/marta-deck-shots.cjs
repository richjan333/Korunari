// FIXTURE ?den=5&rychle=1: snímky Martiny plošiny (hráč vyleze ovládáním po žebříku), pohled ve hře a v designéru.
// node marta-deck-shots.cjs [url] [tag]   env: SHOTS (složka), PW, CHROME, DESKTOP_ONLY
const {chromium}=require(process.env.PW||'playwright');const fs=require('node:fs');const assert=require('node:assert/strict');
const SHOTS=process.env.SHOTS||'/tmp/kscratch/martadeck';fs.mkdirSync(SHOTS,{recursive:true});const TAG=process.argv[3]||'shot';
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 for(const mobile of (process.env.DESKTOP_ONLY?[false]:[false,true])){const tag=TAG+'-'+(mobile?'mobil':'desktop');
  const p=await (await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1})).newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route(/\/platform\.js\?/,async r=>{const res=await r.fetch(),src=await res.text();await r.fulfill({response:res,body:src.replace('window.secondDay=','window.__t={s:()=>s,art:()=>art};window.secondDay=')});});
  const url=new URL(process.argv[2]||'http://127.0.0.1:18180/spikes/prvni-noc/');url.searchParams.set('den','5');url.searchParams.set('rychle','1');
  await p.goto(url.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:90000});
  const read=()=>p.evaluate(()=>secondDay()),wait=(fn,arg,t=20000)=>p.waitForFunction(fn,arg,{timeout:t}),btn=n=>p.getByRole('button',{name:n,exact:true});
  const act=async n=>{const b=btn(n);await (mobile?b.tap({timeout:8000}):b.click({timeout:8000}));};
  const c=await p.context().newCDPSession(p),ox=mobile?195:640,oy=mobile?442:450;
  async function walk(gx,gz,r=.5){for(let leg=0;leg<8;leg++){const {x,z}=await read(),dx=gx-x,dz=gz-z,n=Math.hypot(dx,dz);if(n<r)return;
   const mx=ox+Math.round(52*(.786*dx-.618*dz)/n),my=oy+Math.round(52*(.618*dx+.786*dz)/n);
   if(mobile){await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:ox,y:oy}]});await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:mx,y:my}]});}else{await p.mouse.move(ox,oy);await p.mouse.down();await p.mouse.move(mx,my,{steps:4});}
   try{await p.waitForFunction(([x,z,r])=>Math.hypot(x-secondDay().x,z-secondDay().z)<r,[gx,gz,r],{timeout:7000});return;}catch{}finally{if(mobile)await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.mouse.up();}}
   throw new Error(`Nedošel jsem na ${gx},${gz}: ${JSON.stringify(await read().then(s=>[s.x,s.z,s.level]))}`);}
  if(!(await read()).level){await walk(-1.42,1.66,.4);await act('Vylézt nahoru');await wait(()=>secondDay().level===1);}
  await walk(-3.3,-1.3,.35);await act('Vylézt na Martinu plošinu');await wait(()=>secondDay().level===2);await walk(-3.75,-2.2,.35);await p.waitForTimeout(1800);
  await p.screenshot({path:`${SHOTS}/marta-${tag}.png`});
  const d=btn('Navrhnout plošinu');if(await d.count()){await (mobile?d.tap():d.click());await p.waitForTimeout(2200);await p.screenshot({path:`${SHOTS}/marta-designer-${tag}.png`});const h=p.locator('#designer [data-a=done]');await (mobile?h.tap():h.click());}
  console.log('snímky',tag,'rect',JSON.stringify(await p.evaluate(()=>BaseLayout.decks.marta.rect)),'chyby',errors.length);await p.context().close();}
}finally{await browser.close();}})().catch(e=>{console.error('FAIL',e);process.exitCode=1;});
