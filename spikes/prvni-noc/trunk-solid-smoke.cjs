// Kmen nesmí být zastřený průsvitnou zástěnou (dojem duté skořápky), a přitom paluba nad Martinou plošinou zůstává (postel nelevituje).
// Měří se pixely: skutečný snímek vs. snímek s ručně skrytými průsvitnými plochami (= „čistý“ kmen).
//  - oblast na kmeni: rozdíl ≤ MAX_TRUNK (kmen je čistý),   - oblast na hráčově palubě mimo kmen: rozdíl ≥ MIN_DECK (paluba je stále vidět),
//  - průsvitné materiály zůstávají viditelné (opacity ~.28) a mají vystřižení kolem kmene (jen RED/GREEN signál; baseline ho nemá).
// node trunk-solid-smoke.cjs [url]   (PW, CHROME, SHOTS, DESKTOP_ONLY; STRICT_CUT=0 pro měření baseline)
const assert=require('node:assert/strict');const {chromium}=require(process.env.PW||'playwright');
const MAX_TRUNK=5,MIN_DECK=3;
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 for(const mobile of (process.env.DESKTOP_ONLY?[false]:[false,true])){
  const tag=mobile?'mobil':'desktop',p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if((m.type()==='error'&&!/favicon|404/.test(m.text()))||/selhalo/.test(m.text()))errors.push(m.text());});
  await p.route(/\/forest\.js\?/,async r=>{const res=await r.fetch(),src=await res.text();await r.fulfill({response:res,body:src.replace('const trunks = [];','window.__scene=scene;window.__T=T;const trunks = [];')});});
  await p.route(/\/platform\.js\?/,async r=>{const res=await r.fetch(),src=await res.text();await r.fulfill({response:res,body:src.replace('window.secondDay=','window.__t={s:()=>s};window.secondDay=')});});
  const u=new URL(process.argv[2]||'http://127.0.0.1:18172/spikes/prvni-noc/');u.searchParams.set('den','4');u.searchParams.set('rychle','1');u.searchParams.set('filtr','0');
  await p.goto(u.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
  await p.evaluate(()=>{const s=__t.s(),d=s.d2;Object.assign(d,{deck2:true,beds:true,saw:true,firePit:true,fuel:1,cover:true,tarp:true,shelf1:true,shelf2:true,martaBedMoved:true,playerDeck:true,rats:[],zombies:[]});Object.assign(d.marta,{here:true,level:2,x:-4.9,y:4.55,z:-2.2,greeted:true});Object.assign(s,{level:2,x:-5.6,y:4.55,z:-1.6,climbing:0,down:0,upperClimb:null});});
  await p.waitForTimeout(5000);
  const ghosts=()=>p.evaluate(()=>{const o=[];__scene.traverse(m=>{if(!m.isMesh)return;const mt=m.material;if(mt&&mt.type==='MeshStandardMaterial'&&mt.transparent&&mt.opacity>.02&&mt.opacity<.9){const c=new __T.Box3().setFromObject(m).getCenter(new __T.Vector3());if(c.y>3&&c.y<8&&Math.hypot(c.x+2.7,c.z+2.6)<5)o.push({v:m.visible&&mt.visible!==false,op:+mt.opacity.toFixed(2),cut:!!mt.userData.trunkCut,n:m.name,c:c.toArray().map(q=>+q.toFixed(1)),sz:new __T.Box3().setFromObject(m).getSize(new __T.Vector3()).toArray().map(q=>+q.toFixed(1))});}});return o;});
  const g=await ghosts();assert.ok(g.length>0,'průsvitné plochy existují (paluba zůstává)');assert.ok(g.every(x=>x.v),'žádná průsvitná plocha není globálně skrytá');assert.ok(g.every(x=>x.op>.2&&x.op<.4),'krytí zůstává ~.28–.3: '+JSON.stringify(g.slice(0,3)));
  if(process.env.STRICT_CUT!=='0')assert.ok(g.filter(x=>x.cut).length>=6,'paluba a plátno mají vystřižení kolem kmene: '+JSON.stringify(g.filter(x=>!x.cut)));console.log(tag,'průsvitných ploch',g.length,'s vystřižením',g.filter(x=>x.cut).length,'bez',JSON.stringify(g.filter(x=>!x.cut)));
  const shot=async()=>'data:image/png;base64,'+(await p.screenshot()).toString('base64');
  const act=await shot();
  const pts=await p.evaluate(()=>({trunk:[[-2.73+.45,3.7,-2.57+.55],[-2.73+.45,4.3,-2.57+.55]].map(q=>korunariProject(q)),deck:(()=>{const o=[];for(let x=-4;x<=1;x+=.5)for(let z=-5;z<=-.5;z+=.5)for(const y of [5.8,6.3,6.8])if(Math.hypot(x+2.73,z+2.57)>1)o.push(korunariProject([x,y,z]));return o;})()}));
  await p.evaluate(()=>{window.__hid=[];__scene.traverse(m=>{if(!m.isMesh)return;const mt=m.material;if(mt&&mt.type==='MeshStandardMaterial'&&mt.transparent&&mt.opacity>.02&&mt.opacity<.9){const c=new __T.Box3().setFromObject(m).getCenter(new __T.Vector3());if(c.y>3&&c.y<8&&Math.hypot(c.x+2.7,c.z+2.6)<5){m.visible=false;__hid.push(m);}}});});
  await p.waitForTimeout(600);const hid=await shot();
  const diff=await p.evaluate(async([a,b,pts])=>{const load=s=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.src=s;});const [A,B]=await Promise.all([load(a),load(b)]);const W=A.width,H=A.height;const cv=i=>{const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');x.drawImage(i,0,0);return x.getImageData(0,0,W,H).data;};const da=cv(A),db=cv(B),k=W/innerWidth;
   const reg=([x,y])=>{let s=0,n=0;for(let yy=Math.round((y-14)*k);yy<=Math.round((y+14)*k);yy++)for(let xx=Math.round((x-14)*k);xx<=Math.round((x+14)*k);xx++){if(xx<0||yy<0||xx>=W||yy>=H)continue;const i=(yy*W+xx)*4;s+=(Math.abs(da[i]-db[i])+Math.abs(da[i+1]-db[i+1])+Math.abs(da[i+2]-db[i+2]))/3;n++;}return n?s/n:0;};
   return {trunk:pts.trunk.map(reg),deck:pts.deck.map(reg),pts};},[act,hid,pts]);
  console.log(tag,'rozdíl kmen',diff.trunk.map(v=>v.toFixed(1)),'paluba',diff.deck.map(v=>v.toFixed(1)));
  if(process.env.SHOTS){const fs=require('fs');fs.writeFileSync(`${process.env.SHOTS}/kmen2-skutecny-${tag}.png`,Buffer.from(act.split(',')[1],'base64'));fs.writeFileSync(`${process.env.SHOTS}/kmen2-bez-pruhlednych-${tag}.png`,Buffer.from(hid.split(',')[1],'base64'));}
  assert.ok(diff.trunk.every(v=>v<=MAX_TRUNK),`kmen je zastřený průsvitnou plochou: ${diff.trunk}`);
  assert.ok(diff.deck.some(v=>v>=MIN_DECK),`paluba pod postelí není vidět (levituje): ${diff.deck}`);
  assert.deepEqual(errors,[],errors.join('|'));console.log(`PASS ${tag}: kmen čistý, paluba pod postelí zůstává`);await p.close();}
}catch(e){console.error('FAIL',e.message.slice(0,500));process.exitCode=1;}finally{await browser.close();}})();
