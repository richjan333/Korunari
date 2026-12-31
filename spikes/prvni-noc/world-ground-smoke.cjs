// Desktop, nový svět: hra kolem dílny a v lese – Slézt dolů odkudkoli z plošiny (postava dojde k žebříku sama), šrot u plotu,
// kořínky u potoka, lesní kůlna, opečení brambory na ohni na dílně a nové osázení záhonu na lesní plošině.
// Na místa se hráč přesouvá zápisem (chůzi po plošinách a žebřících pokrývá world-walk-smoke). node world-ground-smoke.cjs <url hry>
const assert=require('node:assert/strict'),{chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);
 const p=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
 const shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/wground-${k}.png`}):null;
 p.on('pageerror',e=>{errors.push(e.message);if(errors.length<3)console.error(e.message);});
 p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(r.url());});
 const wait=(fn,timeout=16000,arg)=>p.waitForFunction(fn,arg,{timeout});
 const labels=()=>p.evaluate(()=>[...document.querySelectorAll('#commands button')].filter(b=>!b.hidden&&b.offsetParent).map(b=>b.textContent.trim()));
 const act=async name=>{const b=p.getByRole('button',{name,exact:typeof name==='string'});try{await b.first().click({timeout:6000});}catch(e){throw new Error(`Akce ${name} chybí: ${JSON.stringify(await labels())}`);}await p.waitForTimeout(400);};
 const at=(x,z,level=0)=>p.evaluate(([x,z,level])=>{const s=ST();s.level=level;s.y=level?Platforms.byLevel(s,level).y:0;s.x=x;s.z=z;s.wlink=null;delete s.wgoal;},[x,z,level]).then(()=>p.waitForTimeout(500));
 try{
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();
   await route.fulfill({response:res,body:src.replace('window.secondDay=',`window.ST=()=>s;window.CC=()=>C;window.Com=Com;window.secondDay=`)});});
  const url=new URL(process.argv[2]);url.searchParams.set('den','5');await p.goto(url.href);
  await wait(()=>document.body.dataset.ready==='1',60000);await wait(()=>!!ST().world);
  await p.evaluate(()=>{const s=ST(),C=CC(),d=s.d2;Object.assign(d,{firePit:true,saw:true,stones:true,fuel:1,shed:false,job:null,queue:[]});d.marta.here=false;Com.ensure(s).nextArrival=1e9;d.rats=[];s.sytost=30;C.syncFixtures(s);
   const v=Platforms.all(s)[0],a=v.access[0].cell;s.level=v.n;s.y=v.y;s.x=v.rect[0]+(a[0]+.5)*.5-1;s.z=v.rect[1]+(a[1]+.5)*.5; // kousek od žebříku, na volné palubě
   if(!WorldWalk.free(v,s.x,s.z))s.x+=1;});
  // 1) z plošiny dolů jedním tlačítkem
  await act('Slézt dolů');await wait(()=>ST().level===0&&!ST().wlink,90000);
  // 2) šrot u plotu
  const scrap=await p.evaluate(()=>Scrap.status(ST())[0]);assert.ok(scrap,'šrot je dostupný');const h0=await p.evaluate(()=>ST().inv.hrebiky|0);
  await at(scrap.pos[0],scrap.pos[2]);await act(`Probrat šrot: ${scrap.name}`);await wait(h=>(ST().inv.hrebiky|0)>h||Scrap.status(ST())[0]?.done,20000,h0);await shot('scrap');
  // 3) potok: kořínky a osivo
  await at(6.45,4.6);await p.evaluate(()=>{const s=ST();s.sytost=5;s.inv.konzervy=0;s.d2.store={};});await act('Nasbírat divoké kořínky a osivo u potoka (nouzové jídlo, 1× denně)');
  assert.ok(await p.evaluate(()=>ST().sytost>5&&ST().d2.seedFind?.day===ST().day),'najedl se kořínků u potoka');
  // 4) lesní kůlna
  await p.evaluate(()=>{ST().sytost=80;});const sh=await p.evaluate(()=>CC().sites.shed);await at(sh[0],sh[2]);await act('Prohledat lesní kůlnu');await wait(()=>!!ST().d2.shed||ST().d2.job?.key==='shed'||ST().working,20000);await wait(()=>!!ST().d2.shed,40000);await shot('shed');
  // 5) opečení brambory na ohni na dílně
  await p.evaluate(()=>{const s=ST();s.inv.brambory=2;s.sytost=30;});const f=await p.evaluate(()=>CC().fixturePos(ST(),'fire'));
  const fireAt=await p.evaluate(()=>{const s=ST(),it=WorldGame.fixture(s,'fire'),v=Platforms.get(s,it.pl),st=WorldGame.site(v,it);return [st[0],st[2],v.n];});await at(...fireAt);
  await act('Opéct bramboru na ohni');await p.evaluate(()=>{ST().d2.roast.progress=CC().ROAST_TIME;});await act('Vzít pečenou bramboru z ohně');assert.ok(await p.evaluate(()=>(ST().inv.pecene|0)>=1),'pečená brambora v batohu');await shot('roast');
  // 6) záhon na lesní plošině: sklizený → znovu osázet osivem
  const g=await p.evaluate(()=>{const s=ST(),C=CC(),h=Platforms.all(s)[0].id;const r=Platforms.found(s,{name:'Lesní',tree:'mid:1',y:3.2,mode:'center',w:4,d:4,link:{from:h,kind:'bridge'},built:true,free:true});if(!r.ok)throw Error(r.reason);
   s.d2.soil=true;s.inv.prkna=(s.inv.prkna|0)+4;s.inv.osivo=1;const v=Platforms.get(s,r.id);let ok=null;const old=WorldGame.fixture(s,'garden');
   if(old){for(let rot=0;rot<2&&!ok;rot++)for(let col=0;col<v.cols&&!ok;col++)for(let row=0;row<v.rows&&!ok;row++)if(C.applyFurniture(s,{op:'move',id:old.id,deck:r.id,col,row,rot}).ok)ok=1;} // záhon z příběhu přestěhovat na lesní plošinu
   else for(let rot=0;rot<2&&!ok;rot++)for(let col=0;col<v.cols&&!ok;col++)for(let row=0;row<v.rows&&!ok;row++)if(C.checkFurniture(s,{op:'order',type:'planter',deck:r.id,col,row,rot}).ok){C.applyFurniture(s,{op:'order',type:'planter',deck:r.id,col,row,rot});ok=1;}
   if(!ok)throw Error('záhon');if(WorldGame.fixture(s,'garden')?.pl!==r.id&&!old)C.syncFixtures(s);s.d2.garden=true;s.d2.harvested=true;s.d2.planted=false;s.d2.grow=1;C.syncFixtures(s);const gp=C.gardenPlace(s);return [gp.site[0],gp.site[2],gp.level];});
  await at(...g);await act('Znovu osázet záhonek');await wait(()=>ST().d2.planted===true||ST().d2.job?.key==='plant'||ST().working,15000);await wait(()=>ST().d2.planted===true,40000);
  assert.equal(await p.evaluate(()=>ST().inv.osivo),0,'osivo zasazeno');await shot('garden');
  assert.deepEqual(errors,[]);console.log('PASS nový svět: slézt dolů z plošiny, šrot, kořínky u potoka, kůlna, pečená brambora na dílně, osázený záhon na lesní plošině');
 }catch(e){console.error('CHYBA',e.message);await shot('error');console.error(await p.evaluate(()=>{const s=window.ST?.();return s&&{pos:[s.level,+s.x.toFixed(2),+s.z.toFixed(2)],inv:s.inv,job:s.d2.job,working:s.working,shed:s.d2.shed,stage:s.stage2};}).catch(x=>x.message),errors.slice(0,4));throw e;}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
