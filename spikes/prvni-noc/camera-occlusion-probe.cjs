// Zákryt hráče při ručně otočené kameře: stejná pozice u hlavního stromu, úhly 0/90/180/270, snímek + seznam objektů na paprsku kamera→hráč.
// FIXTURE: start ?den=4&rychle=1, hráč je na plošinu přemístěn zápisem do stavu (jen výchozí pozice), krysy odstraněny; otočení kamery skutečnou klávesou R.
// node camera-occlusion-probe.cjs URL   (env PW, CHROME, OUT = složka snímků, LABEL = před|po, DESKTOP_ONLY=1)
const {chromium}=require(process.env.PW||'playwright');const fs=require('fs');
const OUT=process.env.OUT||'/home/rich/.hermes/cache/scratch/korunari-claude-occlusion',LABEL=process.env.LABEL||'probe';
const SPOTS={dilna:[1,-1.9,2.96,-1.9],hrac:[4,-1.4,6.35,-3.2],louka:[0,1.5,0,6.5]};
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);const res={};try{
 for(const mobile of (process.env.DESKTOP_ONLY?[false]:[false,true])){const tag=mobile?'mobil':'desktop';
  const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route(/\/platform\.js\?/,async r=>{const rs=await r.fetch(),src=await rs.text();await r.fulfill({response:rs,body:src.replace('window.secondDay=','window.__t={s:()=>s,art:()=>art};window.secondDay=')});});
  const url=new URL(process.argv[2]);url.searchParams.set('den','4');url.searchParams.set('rychle','1');
  await p.goto(url.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
  await p.evaluate(()=>{setInterval(()=>{const s=__t.s();if(s.d2){s.d2.rats=[];}s.zdravi=100;s.sytost=100;},200);});
  for(const [name,[lvl,x,y,z]] of Object.entries(SPOTS)){
   await p.evaluate(([l,x,y,z])=>{const s=__t.s();s.d2.shelfOpen=null;Object.assign(s,{level:l,x,y,z,climbing:0,down:0,upperClimb:null});},[lvl,x,y,z]);await p.waitForTimeout(2200);
   for(let k=0;k<4;k++){
    if(k>0){await p.keyboard.press('KeyR');await p.waitForTimeout(1500);}
    const pr=await p.evaluate(()=>({probe:__t.art().occlusionProbe?.(),cam:__t.art().cameraState()}));
    await p.screenshot({path:`${OUT}/${LABEL}-${name}-${k*90}-${tag}.png`});
    res[`${tag}/${name}/${k*90}`]={step:pr.cam.step,hits:(pr.probe?.hits||[]).map(h=>`${h.name}|${h.mat}|${h.inst?'inst':'mesh'}|${h.fade?'fade':'SOLID'}|${h.which}|${h.pos}|${h.dist}|${h.occ?'occ':''}`)};}
   await p.keyboard.press('KeyR');await p.waitForTimeout(1500);}
  if(errors.length)res[tag+'/errors']=errors;await p.close();}
 fs.writeFileSync(`${OUT}/${LABEL}-hits.json`,JSON.stringify(res,null,1));console.log(JSON.stringify(res,null,1));
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1);});
