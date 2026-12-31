// Průběh slunce a stínů: stejný záběr v osmi časech dne, dvě noci, déšť, čtyři otočení kamery a chůze (stíny nesmí plavat).
// OUT=složka [CASTI=dny,noc,kamera,detail,chuze,stabilita,prechod] [FILTR=0|1|01] [STINY=3] CHROME=/usr/sbin/chromium node sun-shots.cjs [url]
const fs=require('node:fs');let pw;try{pw=require(process.env.PW||'playwright');}catch{pw=require('playwright-core');}
(async()=>{const browser=await require('./smoke-launch.cjs')(pw.chromium);let bad=0;try{
 const out=process.env.OUT||'.',parts=(process.env.CASTI||'dny,noc,kamera,detail,chuze,stabilita,prechod').split(',');fs.mkdirSync(out,{recursive:true});
 for(const filtr of (process.env.FILTR||'01').split('')){
  const p=await (await browser.newContext({viewport:{width:1280,height:720}})).newPage(),errors=[],tag=filtr==='0'?'bez':'filtr';
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon|404/.test(m.text()))errors.push(m.text().slice(0,600));});
  await p.route(/\/platform\.js\?/,async r=>{const res=await r.fetch(),src=await res.text();await r.fulfill({response:res,body:src.replace('window.secondDay=','window.__t={s:()=>s,art:()=>art};window.secondDay=')});});
  await p.addInitScript(q=>localStorage.setItem('korunari.prvniNoc.grafika',JSON.stringify({lod:3,shadows:q,filtr:1})),+(process.env.STINY||3));
  await p.route(/\/forest\.js\?/,async r=>{const res=await r.fetch(),src=await res.text();await r.fulfill({response:res,body:src.replace('const sunRig =','const sunRig = window.__rig =')});});
  const u=new URL(process.argv[2]||'http://127.0.0.1:18080/spikes/prvni-noc/');u.searchParams.set('den','4');u.searchParams.set('hrac','slunce');if(filtr==='0')u.searchParams.set('filtr','0');
  await p.goto(u.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
  await p.addStyleTag({content:'body>*:not(#view):not(canvas){visibility:hidden!important}'});
  // Skok v čase hry o víc než 3 s = totéž co načtení: slunce se musí srovnat hned.
  const set=(o)=>p.evaluate(o=>{const s=__t.s(),d=s.d2;Object.assign(d,{deck2:true,beds:true,saw:true,firePit:true,fuel:1,cover:true,rats:[],ratTimer:1e9,zombies:[],rain:o.rain||0,clock:(o.part??1)*520,duskWarned:true});
   Object.assign(d.marta,{here:true,level:0,x:o.x+1.3,y:0,z:o.z-.6,greeted:true});s.day=o.day||5;s.stage2='d'+s.day+(o.night?'night':'day');s.dark=o.night?.92:.08+.48*(o.part??1);s.time+=100;s.sytost=100;s.zdravi=100;Object.assign(s,{level:0,x:o.x,y:0,z:o.z,climbing:0,down:0,upperClimb:null,heading:.6});},{x:-1.4,z:5.2,...o});
  const shot=async(n,wait=1300)=>{await p.evaluate(()=>{const d=__t.s().d2;d.fuel=1;d.zombies=[];});await p.waitForTimeout(wait);await p.screenshot({path:`${out}/${n}-${tag}.png`});};
  if(parts.includes('dny'))for(const [i,part] of [.01,.12,.26,.42,.58,.74,.87,.985].entries()){await set({part});await shot(`den-${i+1}`);}
  if(parts.includes('noc')){await set({night:true,day:3});await shot('noc-a',1800);await set({night:true,day:5,x:-2.4,z:3.4});await shot('noc-b',1800);await set({night:true,day:7,rain:1});await shot('dest-noc',1800);await set({part:.93,day:7});await shot('zatazeny-vecer',1500);}
  if(parts.includes('kamera')){for(const [n,o] of [['rano',{part:.07}],['vecer',{part:.9}]]){for(let k=0;k<4;k++){await set(o);await shot(`${n}-otoceni-${k}`,900);await p.keyboard.press('KeyR');await p.waitForTimeout(700);}}}
  if(parts.includes('chuze')){await set({part:.12});await p.waitForTimeout(1000);await p.keyboard.down('KeyA');for(let i=0;i<8;i++){await p.waitForTimeout(60);await p.screenshot({path:`${out}/chuze-${i}-${tag}.png`});}await p.keyboard.up('KeyA');}
  if(parts.includes('detail')){for(const [n,o] of [['rano',{part:.12}],['poledne',{part:.5}],['vecer',{part:.9}],['noc',{night:true}]]){await set(o);await p.evaluate(()=>{window.__survivorDebug={zoom:4.2,pose:'idle'};});await shot('detail-'+n,900);}
   await p.evaluate(()=>{window.__survivorDebug=null;const s=__t.s();Object.assign(s,{level:1,x:-.9,y:2.96,z:-2.3});});await shot('ohen-noc',2500);
   await set({part:.85});await p.evaluate(()=>{const s=__t.s();Object.assign(s,{level:1,x:-.9,y:2.96,z:-1.5});});await shot('plosina-vecer',2500);}
  // Stíny neplavou, když pevný bod světa padne při chůzi i otáčení do stejného místa texelu (dokud se nepohne slunce).
  if(parts.includes('stabilita')){await set({part:.12});await p.waitForTimeout(1200);await p.keyboard.down('KeyA');await p.keyboard.press('KeyR');
   const r=await p.evaluate(()=>new Promise(ok=>{const P=[-3,0,6],last=[],worst=[0,0,0],same=[0,0,0],steps=[];let dir=null,n=0,far=0;const s0=[__t.s().x,__t.s().z],f=()=>{const st=__rig.stats();
     if(dir){const d=Math.hypot(...st.dir.map((v,i)=>v-dir[i]))*57.3;if(d>0)steps.push(d);}
     st.maps.forEach((m,k)=>{const e=m.matrix,uv=[0,1].map(i=>(e[i]*P[0]+e[4+i]*P[1]+e[8+i]*P[2]+e[12+i])*m.size),q=last[k],rot=[e[0],e[4],e[8]].join();if(q&&q.rot===rot){same[k]++;for(let i=0;i<2;i++){const d=Math.abs(uv[i]-q.uv[i]);worst[k]=Math.max(worst[k],Math.abs(d-Math.round(d)));}}last[k]={uv,rot};});
     dir=st.dir;if(++n<200)requestAnimationFrame(f);else ok({usel:Math.hypot(__t.s().x-s0[0],__t.s().z-s0[1]).toFixed(1),posunTexelu:worst.map(v=>+v.toFixed(3)),snimku:same,krokuSlunce:steps.length,nejvetsiKrokStupnu:+Math.max(0,...steps).toFixed(3),pocty:{near:st.near,far:st.far,move:st.move,dynamic:st.dynamic}});};requestAnimationFrame(f);}));
   await p.keyboard.up('KeyA');console.log('stabilita',JSON.stringify(r));if(Math.max(...r.posunTexelu)>.02){bad++;console.log('FAIL stíny plavou');}}
  if(parts.includes('prechod')){await set({part:.997});await p.waitForTimeout(500);for(let i=0;i<8;i++){await p.screenshot({path:`${out}/prechod-${i}-${tag}.png`});await p.waitForTimeout(900);}}
  console.log(tag,'chyby',JSON.stringify(errors));bad+=errors.length;await p.close();}
 if(bad)process.exitCode=1;
}catch(e){console.error('FAIL',e);process.exitCode=1;}finally{await browser.close();}})();
