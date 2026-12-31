// Pohledy na les a měření: základna, plošina, kůlna a nová místa, každé ve 4 otočeních kamery, s filtrem i bez.
// FIXTURE: hráč se na místo přesouvá zápisem stavu (chůzi ověřuje forest-walk-smoke.cjs), rozhraní se pro snímek schová.
// SHOTS=složka PW=… CHROME=… node forest-shots.cjs URL   (MISTA=zakladna,kulna  FILTR=0|1|oba  MERENI=1 jen čísla  LOD=1..4  FAZE=day|night  CAS=0…1 část dne)
const {chromium}=require(process.env.PW||'playwright'),fs=require('node:fs'),path=require('node:path');
const PLACES={zakladna:[1,0,4],plosina:[-2,2.96,-1.2,1],vysoko:[-1.6,6.35,-2,5],mytina:[2,0,14],kulna:[-23,0,35.8],zapad:[-28.5,0,18],sever:[-14,0,-6.8],vychod:[16,0,8],jih:[4,0,42.5]};
for(const [k,p] of [['boruvky',[29,0,12]],['posed',[37.6,0,23.4]],['koryto',[27.4,0,34]],['autobus',[35.4,0,-1]],['silnice',[20,0,-3.6]],['vychod2',[43,0,30]]])PLACES[k]=p;
(async()=>{const out=process.env.SHOTS||'.';fs.mkdirSync(out,{recursive:true});const only=process.env.MISTA?.split(','),bench=process.env.MERENI==='1';
 const args=bench?{...process.env,CHROME_ARGS:'--use-angle=vulkan --enable-features=Vulkan --ignore-gpu-blocklist --enable-webgl-draft-extensions --disable-gpu-vsync --disable-frame-rate-limit'}:process.env;
 const browser=await require('./smoke-launch.cjs')(chromium,args);let bad=0;
 try{for(const filtr of process.env.FILTR==='oba'?[1,0]:[process.env.FILTR==='0'?0:1]){
  const p=await browser.newPage({viewport:{width:1920,height:1080}}),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon|404/.test(m.text()))errors.push(m.text().slice(0,600));});
  await p.route(/\/platform\.js\?/,async r=>{const res=await r.fetch(),src=await res.text();await r.fulfill({response:res,body:src.replace('window.secondDay=','window.__t={s:()=>s,art};window.secondDay=')});});
  await p.route(/\/forest\.js\?/,async r=>{const res=await r.fetch(),src=await res.text();await r.fulfill({response:res,body:src.replace('const trunks = [];','window.__r=renderer;window.__scene=scene;window.__T=T;const trunks = [];')});});
  const u=new URL(process.argv[2]||'http://127.0.0.1:19545/spikes/prvni-noc/');u.searchParams.set('den','5');if(!filtr)u.searchParams.set('filtr','0');
  await p.addInitScript(l=>localStorage.setItem('korunari.prvniNoc.grafika',JSON.stringify({lod:l,shadows:2,filtr:1})),+(process.env.LOD||3));
  const t0=Date.now();await p.goto(u.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});const load=Date.now()-t0;
  await p.addStyleTag({content:'body>*:not(#view){visibility:hidden!important}'});
  await p.evaluate(night=>{const s=__t.s();Object.assign(s.d2,{deck2:true,playerDeck:true,firePit:true,shed:true});s.d2.marta.here=false;setInterval(()=>{s.d2.rats.length=0;s.d2.zombies.length=0;s.zdravi=100;s.sytost=100;s.d2dead=0;if(night){s.stage2='d5night';s.dark=.9;}},50);},process.env.FAZE==='night');
  for(const [name,[x,y,z,level=0]] of Object.entries(PLACES)){if(only&&!only.includes(name))continue;
   for(let turn=0;turn<4;turn++){
    await p.evaluate(([x,y,z,level,turn,cas])=>{const s=__t.s();if(cas!==null){s.d2.clock=cas*520;s.dark=.08+.48*cas;s.time+=100;}Object.assign(s,{x,y,z,level,climbing:0,down:0,upperClimb:null,moving:false,target:null});if(turn)__t.art.turnCamera(1);else __t.art.resetCamera();for(let i=0;i<4;i++)__t.art.render(s,1);},[x,y,z,level,turn,process.env.CAS?+process.env.CAS:null]);
    await p.waitForTimeout(bench?150:350);
    if(bench){const m=await p.evaluate(()=>{const g=__r.getContext(),px=new Uint8Array(4),s=__t.s(),end=()=>g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px),t=[],c=[];__t.art.perfCollect(true);__t.art.render(s,.001);end();const i=__t.art.perfInfo();__t.art.perfCollect(false);
      for(let k=0;k<24;k++){const a=performance.now();__t.art.render(s,.001);const b=performance.now();end();t.push(performance.now()-a);c.push(b-a);}const q=(a,f)=>+a.sort((x,y)=>x-y)[Math.floor(a.length*f)].toFixed(2);return {calls:i.calls,tri:Math.round(i.triangles/1000)+'k',min:q(t,0),p25:q(t,.25),p50:q(t,.5),cpu:q(c,.25)};});
     console.log([name,turn,filtr?'filtr':'bez',JSON.stringify(m)].join(' '));}
    else await p.screenshot({path:path.join(out,`${name}-${turn}-${filtr?'filtr':'bez'}.jpg`),type:'jpeg',quality:85});}
   await p.evaluate(()=>{__t.art.turnCamera(1);__t.art.render(__t.s(),1);});}
  console.log('načtení',load,'ms, chyby',JSON.stringify(errors));bad+=errors.length;await p.close();}
 }finally{await browser.close();}if(bad)process.exitCode=1;})().catch(e=>{console.error(e);process.exitCode=1;});
