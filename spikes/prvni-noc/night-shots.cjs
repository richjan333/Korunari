// Srovnatelné snímky dne a noci se stejnou kamerou (stejná poloha hráče, stejný stav, jen denní doba) v reálném GPU Chromiu.
// node night-shots.cjs [url]   env: OUT (složka), LABEL (např. pred / po), PW, CHROME, DESKTOP_ONLY
const {chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 const out=process.env.OUT||'.',label=process.env.LABEL||'x';
 for(const mobile of (process.env.DESKTOP_ONLY?[false]:[false,true])){
  const tag=mobile?'mobil':'desktop',p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon|404/.test(m.text()))errors.push(m.text());});
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();await route.fulfill({response:res,body:src.replace('window.secondDay=','window.__t={s:()=>s,art:()=>art};window.secondDay=')});});
  const url=new URL(process.argv[2]||'http://127.0.0.1:18172/spikes/prvni-noc/');url.searchParams.set('den','4');url.searchParams.set('rychle','1');
  await p.goto(url.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
  await p.evaluate(()=>{const s=__t.s(),d=s.d2;Object.assign(d,{deck2:true,beds:true,saw:true,firePit:true,fuel:1,cover:true,tarp:true,shelf1:true,shelf2:true,martaBedMoved:true,playerDeck:true,rats:[],zombies:[]});Object.assign(d.marta,{here:true,level:2,x:-4.9,y:4.55,z:-2.2,greeted:true});s.sytost=100;});
  const spots={fire:[1,-.9,2.96,-2.3],marta:[2,-4.2,4.55,-2.3],far:[1,-2.8,2.96,-.9]};
  for(const [name,[lv,x,y,z]] of Object.entries(spots)){
   for(const phase of ['day','night']){
    await p.evaluate(([lv,x,y,z,phase])=>{const s=__t.s(),d=s.d2;d.talking=false;d.fuel=1;d.clock=phase==='day'?5:d.clock;s.stage2=phase==='day'?'d4day':'d4night';d.rain=0;
     Object.assign(s,{level:lv,x,y,z,climbing:0,down:0,upperClimb:null,heading:2.4});if(phase==='day')s.dark=.08;},[lv,x,y,z,phase]);
    await p.waitForTimeout(phase==='night'?4500:2500);
    await p.evaluate(()=>{__t.s().d2.fuel=1;});
    await p.screenshot({path:`${out}/${label}-${name}-${phase}-${tag}.png`});
   }}
  console.log(tag,'errors',JSON.stringify(errors));await p.close();}
}catch(e){console.error('FAIL',e);process.exitCode=1;}finally{await browser.close();}})();
