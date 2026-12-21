// Měření stejné scény (stejný stav, poloha hráče a viewport): renderer, snímkové intervaly (rAF), CPU čas art.render, draw calls, trojúhelníky.
// node perf-scene.cjs [url] [out.json]   (PW, CHROME, CHROME_ARGS, SPOTS="zakladna;-2.2,1,-.5|…" není nutné)
// Pozn.: měří se na GPU stroje; číslo z desktopu NENÍ měření iPhonu (viz poznámky v HANDOFF.md).
const fs=require('node:fs');const {chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium),out=[];try{
 for(const mobile of [false,true]){
  const p=await (await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1})).newPage();
  await p.route(/\/platform\.js\?/,async r=>{const res=await r.fetch(),src=await res.text();await r.fulfill({response:res,body:src.replace('window.secondDay=','window.__t={s:()=>s,art:()=>art};window.secondDay=')});});
  const u=new URL(process.argv[2]||'http://127.0.0.1:18180/spikes/prvni-noc/');u.searchParams.set('den','5');u.searchParams.set('rychle','1');
  await p.goto(u.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:90000});
  for(const [name,lvl,x,y,z] of [['zakladna-zem',0,-1.4,0,1.7],['les-zapad',0,-12,0,12],['dilna',1,-2.2,2.96,-.5]]){
   await p.evaluate(([l,x,y,z])=>{const s=__t.s();s.d2.clock=5;Object.assign(s,{level:l,x,y,z,climbing:0,down:0,upperClimb:null});},[lvl,x,y,z]);await p.waitForTimeout(2500);
   const r=await p.evaluate(()=>new Promise(res=>{const A=__t.art(),orig=A.render,cpu=[];A.render=function(...a){const t=performance.now();const v=orig.apply(this,a);cpu.push(performance.now()-t);return v;};
    A.perfCollect&&A.perfCollect(true);const iv=[];let last=performance.now();const t0=last;const f=()=>{const n=performance.now();iv.push(n-last);last=n;if(n-t0>6000){A.render=orig;const inf=A.perfInfo?A.perfInfo():null;A.perfCollect&&A.perfCollect(false);if(inf){inf.callsPerFrame=+(inf.calls/Math.max(1,cpu.length)).toFixed(1);inf.trianglesPerFrame=Math.round(inf.triangles/Math.max(1,cpu.length));}const q=a=>a.slice().sort((x,y)=>x-y)[Math.min(a.length-1,Math.floor(a.length*.95))],m=a=>a.reduce((x,y)=>x+y,0)/a.length;
     const gl=document.createElement('canvas').getContext('webgl'),e=gl.getExtension('WEBGL_debug_renderer_info');res({frames:iv.length,frameMsAvg:+m(iv).toFixed(2),frameMsP95:+q(iv).toFixed(2),cpuRenderMsAvg:cpu.length?+m(cpu).toFixed(2):null,cpuRenderMsP95:cpu.length?+q(cpu).toFixed(2):null,info:inf,quality:A.quality,renderer:e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):'?',dpr:devicePixelRatio});}else requestAnimationFrame(f);};requestAnimationFrame(f);}));
   out.push({viewport:mobile?'mobil-emulace 390x844@2':'desktop 1280x800',spot:name,...r});console.log(JSON.stringify(out[out.length-1]));}
  await p.close();}
 if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(out,null,1));
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
