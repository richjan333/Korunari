// Srovnávací snímky a měření vzhledu: stejná místa a časy, s filtrem i bez něj.
// node look-shots.cjs URL štítek [místa čárkou|vse|perf] [filtr 0|1|01]   (PW, CHROME, SHOTS=složka, SIZE=1920x1080, EFEKTY=0 vypne stínění a záři)
// FIXTURE: den 5 s ohněm, dodávkou, kůlnou, lampou a baterií; stav se drží pevně, kamera se u některých míst přepisuje jen v testu.
const fs=require('node:fs'),path=require('node:path');const {chromium}=require(process.env.PW||'playwright');
const LOOK='if(window.__look){const q=window.__look;cam.position.set(...q[0]);cam.lookAt(...q[1]);}';
const day={dark:.08},eve={dark:.52},night={dark:.92};
const gr={level:0,x:-1.4,y:0,z:1.7},deck={level:1,x:-2.2,y:2.96,z:-.5},fire={level:1,x:-.9,y:2.96,z:-2.3},west={level:0,x:-12,y:0,z:12},debris={level:0,x:11,y:0,z:-1};
const SPOTS={
 'rano-myt':{a:gr,q:day,morning:1},'poledne-myt':{a:gr,q:day},'vecer-myt':{a:gr,q:eve},'noc-ohen':{a:fire,q:night},'noc-myt':{a:gr,q:night},'dest-myt':{a:gr,q:day,rain:1},
 'dilna':{a:deck,q:day},'dilna-blizko':{a:deck,q:day,look:[[-.2,4.9,2.2],[-2.6,3.2,-1.2]]},'les':{a:west,q:day},'les-dal':{a:west,q:day,look:[[-10,2.4,16],[-19,3.2,2]]},'les-slunce':{a:gr,q:eve,look:[[2,1.7,8],[-4,3.6,-3]]},
 'zdola':{a:gr,q:day,look:[[.6,1.2,3.6],[-2.6,3.2,-1.6]]},'dest-dilna':{a:deck,q:day,rain:1,look:[[-.2,4.9,2.2],[-2.6,3.2,-1.2]]},'patro':{a:{level:2,x:-2.8,y:5.1,z:-2.2},q:day},'vrak':{a:debris,q:day},'noc-dilna':{a:deck,q:night}};
(async()=>{const [,,U,label='look',which='vse',modes='01']=process.argv,out=process.env.SHOTS||path.join(__dirname,'..','..','evidence');fs.mkdirSync(out,{recursive:true});
const [w,h]=(process.env.SIZE||'1280x800').split('x').map(Number),b=await require('./smoke-launch.cjs')(chromium);try{for(const f of modes){
const p=await b.newPage({viewport:{width:w,height:h}});let errors=0;p.on('pageerror',e=>{errors++;console.log('CHYBA',e.message);});p.on('console',m=>{if(m.type()==='error'&&!/404/.test(m.text())){errors++;console.log('KONZOLE',m.text().slice(0,1500));}});
if(process.env.EFEKTY==='0'||process.env.LOD)await p.addInitScript(q=>localStorage.setItem('korunari.prvniNoc.grafika',JSON.stringify(q)),{...(process.env.EFEKTY==='0'?{efekty:0}:{}),...(process.env.LOD?{lod:+process.env.LOD}:{})});
await p.route(/\/platform\.js\?/,async r=>{const res=await r.fetch(),src=await res.text();await r.fulfill({response:res,body:src.replace('window.secondDay=','window.__t={s:()=>s,art:()=>art};window.secondDay=')});});
await p.route(/\/forest\.js\?/,async r=>{const res=await r.fetch(),src=await res.text(),body=src.replace('cam.updateMatrixWorld(); { const sy',LOOK+'cam.updateMatrixWorld(); { const sy');if(body===src)console.log('POZOR: kamera se nepodařila přepsat');await r.fulfill({response:res,body});});
await p.goto(U+'?den=5&rychle=1&filtr='+(f==='1'?'a':'0'));await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:90000});
await p.addStyleTag({content:'body>*:not(#view),#view>*:not(canvas),#settings,#osada{opacity:0!important}'});
await p.evaluate(()=>{const s=__t.s(),d=s.d2;Object.assign(d,{firePit:true,fuel:1,wheel:true,shed:true,rats:[],zombies:[]});const st=d.furnishing.stock;
 const place=type=>{st[type]=(st[type]||0)+1;for(let col=0;col<30;col++)for(let row=0;row<30;row++)for(const rot of [0,1])if(Campaign.applyFurniture(s,{op:'place',type,deck:'workshop',col,row,rot}).ok)return d.furnishing.items.at(-1);};
 try{const l=place('lamp'),ba=place('battery');s.inv.kabel=99;for(const x of ['lamp:'+l.id,'battery:'+ba.id])Wires.apply(s,{op:'connect',a:'wheel',b:x});d.energy={charge:{[ba.id]:100}};window.__ba=ba.id;}catch(e){console.warn('lampa',e.message);}
 const A=__t.art(),o=A.render;A.render=function(s,dt){const h=window.__hold;if(h){Object.assign(s,h.s);Object.assign(s.d2,h.d);s.d2.zombies=[];s.d2.rats=[];if(window.__ba)s.d2.energy.charge[__ba]=100;}return o.call(this,s,dt);};});
const base={climbing:0,down:0,upperClimb:null,bridgeWalk:null,heading:2.4,zdravi:100,sytost:100};
const hold=(S,extra)=>p.evaluate(([s,d,l])=>{window.__hold={s,d};window.__look=l;},[{...base,...S.a,...S.q,...extra},{clock:S.clock??5,fuel:1,rain:S.rain||0,talking:false},S.look||null]);
if(which==='perf'){for(let rep=0;rep<2;rep++)for(const k of ['poledne-myt','dilna','les','noc-ohen','dest-myt'])for(const ef of [0,1]){await hold(SPOTS[k]);
 const has=await p.evaluate(e=>{const A=__t.art();if(!A.effects)return false;A.setQuality({efekty:e});return true;},ef);if(!has&&ef)continue;await p.waitForTimeout(1200);
 // čas GPU z EXT_disjoint_timer_query_webgl2: na rozdíl od intervalu snímků ho tolik nezkreslí vytížený procesor; dolní čtvrtina = snímky bez rušení
 console.log(label,'filtr',f,'efekty',has?ef:'-',k,JSON.stringify(await p.evaluate(()=>new Promise(res=>{const A=__t.art(),g=document.querySelector('#view canvas').getContext('webgl2'),X=g.getExtension('EXT_disjoint_timer_query_webgl2'),o=A.render,q=[],gpu=[],cpu=[];
  A.render=function(...a){const Q=X&&q.length<20?g.createQuery():null;if(Q)g.beginQuery(X.TIME_ELAPSED_EXT,Q);const t=performance.now();o.apply(this,a);cpu.push(performance.now()-t);if(Q){g.endQuery(X.TIME_ELAPSED_EXT);q.push(Q);}
   while(q.length&&g.getQueryParameter(q[0],g.QUERY_RESULT_AVAILABLE)){if(!g.getParameter(X.GPU_DISJOINT_EXT))gpu.push(g.getQueryParameter(q[0],g.QUERY_RESULT)/1e6);g.deleteQuery(q.shift());}};
  setTimeout(()=>{A.render=o;const z=(a,k)=>a.length?+a.sort((x,y)=>x-y)[Math.floor((a.length-1)*k)].toFixed(2):null;res({gpuP25:z(gpu,.25),gpuMedian:z(gpu,.5),cpuP25:z(cpu,.25),cpuMedian:z(cpu,.5),snimku:cpu.length});},2200);}))));}
}else for(const [k,S] of Object.entries(SPOTS)){if(which!=='vse'&&!which.split(',').includes(k))continue;
 if(S.morning){await hold(S,{dark:.8});await p.waitForTimeout(1600);await hold(S,{dark:.34});await p.waitForTimeout(2600);}else{await hold(S);await p.waitForTimeout(2800);}
 await p.screenshot({path:path.join(out,`${label}-${k}-f${f}.png`)});}
console.log(label,'filtr',f,'hotovo, chyb',errors);await p.close();}
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
