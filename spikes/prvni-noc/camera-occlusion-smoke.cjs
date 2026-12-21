// Smoke zákrytu při otočené kameře (Chromium GPU, desktop + emulovaný mobil). FIXTURE: ?den=4&rychle=1, hráč na dílně (-1.9,2.96,-1.9) přemístěn zápisem do stavu,
// krysy pryč, zdraví/sytost doplňovány; kamera se otáčí skutečnou klávesou R, chůze skutečnou klávesou W.
// Kontroluje: každý kmen/větev na paprsku kamera→hráč má fade materiál; materiály nemají transparent/opacity; žádný strom není skrytý; po 4 otočkách zpět úhel 0;
// směr W odpovídá pohledu při 0/90/180/270; po návratu z editoru (Navrhnout trámy → Hotovo) kamera i fade fungují.
// node camera-occlusion-smoke.cjs URL   (env PW, CHROME, SHOTS = složka snímků, DESKTOP_ONLY=1)
const assert=require('node:assert/strict');const {chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 for(const mobile of (process.env.DESKTOP_ONLY?[false]:[false,true])){const tag=mobile?'mobil':'desktop';
  const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon|404/.test(m.text()))errors.push(m.text());});
  await p.route(/\/platform\.js\?/,async r=>{const rs=await r.fetch(),src=await rs.text();await r.fulfill({response:rs,body:src.replace('window.secondDay=','window.__t={s:()=>s,art:()=>art};window.secondDay=')});});
  const url=new URL(process.argv[2]);url.searchParams.set('den','4');url.searchParams.set('rychle','1');
  await p.goto(url.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
  await p.evaluate(()=>{setInterval(()=>{const s=__t.s();if(s.d2)s.d2.rats=[];s.zdravi=100;s.sytost=100;},200);});
  const put=(x=-1.9,z=-1.9)=>p.evaluate(([x,z])=>{const s=__t.s();s.d2.shelfOpen=null;Object.assign(s,{level:1,x,y:2.96,z,climbing:0,down:0,upperClimb:null});},[x,z]);
  const shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/smoke-${k}-${tag}.png`}):null;
  await put();await p.waitForTimeout(2000);
  for(let k=0;k<4;k++){
   if(k>0){await p.keyboard.press('KeyR');await p.waitForTimeout(1500);}
   const r=await p.evaluate(()=>({pr:__t.art().occlusionProbe(),au:__t.art().fadeAudit(),cam:__t.art().cameraState()}));
   assert.equal(r.cam.step,k,'krok kamery');
   const other=r.pr.hits.filter(h=>h.which==='other').length,solid=r.pr.hits.filter(h=>h.which!=='other').filter(h=>!h.fade);console.log(`${tag} ${k*90}°: na paprsku ${r.pr.hits.length} meshů, z toho ${other} cizích (paluby/rekvizity – tady nerozpouštěné), stromových ${r.pr.hits.length-other}`);assert.deepEqual(solid,[],`${tag} ${k*90}°: nerozpustný strom (kmen/větev/jehličí) na paprsku`);
   assert.equal(r.au.hiddenTrees,0,'žádný strom není skrytý');for(const [n,m] of Object.entries(r.au.mats)){assert.equal(m.transparent,false,n);assert.equal(m.opacity,1,n);assert.equal(m.visible,true,n);}
   assert.equal(r.au.mats.barkMat.fade,false,'sdílený barkMat bez fade');assert.ok(r.au.mats.barkGlb.fade&&r.au.mats.twigMat.fade);
   assert.ok(Number.isFinite(r.au.uPV[2])&&r.au.uPV[2]<0,'subjekt před kamerou (view-space z<0)');
   if(k===0)assert.equal(r.au.uTurn,0,'výchozí 0°: původní dither (uTurn 0)');else assert.ok(r.au.uTurn>.99,'otočená kamera: čistý lokální průhled');
   await shot('dilna-'+k*90);
   // směr W = směr pohledu: výchozí transformace otočená o úhel kamery
   const ang=await p.evaluate(()=>__t.art().cameraState().angle),c=Math.cos(ang),sn=Math.sin(ang),fw=[-(.618*c-.786*sn),-(.618*sn+.786*c)];
   await put(-1.8-fw[0]*.4,-1.4-fw[1]*.4);await p.waitForTimeout(300);const a0=await p.evaluate(()=>__t.s());await p.keyboard.down('KeyW');await p.waitForTimeout(150);await p.keyboard.up('KeyW');
   const a1=await p.evaluate(()=>__t.s()),dx=a1.x-a0.x,dz=a1.z-a0.z,n=Math.hypot(dx,dz);
   assert.ok(n>.1,`${tag} ${k*90}°: W se nepohnulo (${n.toFixed(3)})`);assert.ok((dx*fw[0]+dz*fw[1])/n>.97,`${tag} ${k*90}°: W míří ${[dx,dz].map(v=>v.toFixed(2))} pohled ${fw.map(v=>v.toFixed(2))}`);
   await put();await p.waitForTimeout(500);}
  await p.keyboard.press('KeyR');await p.waitForTimeout(1500);const back=await p.evaluate(()=>__t.art().cameraState());assert.equal(back.step,0);assert.ok(Math.abs(back.angle)<1e-6,'po 4 otočkách zpět 0');assert.equal(await p.evaluate(()=>__t.art().fadeAudit().uTurn),0,'obnova: uTurn zpět na 0');
  // editor trámů s otočenou kamerou a návrat
  await p.keyboard.press('KeyR');await p.waitForTimeout(1500);
  const open=p.getByRole('button',{name:'Navrhnout trámy mezi stromy'});if(await open.count()){await (mobile?open.tap():open.click());await p.waitForTimeout(2500);await shot('editor-tramy');
   const done=p.getByRole('button',{name:'Hotovo'});if(await done.count())await (mobile?done.first().tap():done.first().click());else await p.keyboard.press('Escape');await p.waitForTimeout(2500);
   const e=await p.evaluate(()=>({au:__t.art().fadeAudit(),cam:__t.art().cameraState()}));assert.equal(e.au.hiddenTrees,0,'po editoru žádný skrytý strom');assert.equal(e.cam.step,1,'krok kamery po editoru');await shot('po-editoru-90');
   await p.keyboard.press('KeyR');await p.waitForTimeout(1500);assert.equal((await p.evaluate(()=>__t.art().cameraState().step)),2,'kamera po editoru dál reaguje');}else console.log(tag+': tlačítko editoru trámů nenalezeno – návrat z editoru NEOVĚŘEN');
  assert.deepEqual(errors,[],'chyby v konzoli');console.log('OK '+tag+' zákryt/fade/obnova/směr W');await p.close();}
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1);});
