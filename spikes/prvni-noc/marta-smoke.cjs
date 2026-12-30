const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 for(const mobile of (process.env.DESKTOP_ONLY?[false]:[false,true])){
  const tag=mobile?'mobil':'desktop', p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  // Start at a deterministic third-day checkpoint; only setup/resources use hooks.
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();assert.ok(src.includes('window.secondDay='));await route.fulfill({response:res,body:src.replace('window.secondDay=',`window.fixture=()=>{Object.assign(s,{day:3,stage2:'d3day',x:-3.24,z:-1.3,heading:1});s.inv.prkna=6;Object.assign(s.d2,{beds:true,saw:true,firePit:true});Object.assign(s.d2.marta,{here:true,level:1,y:2.96,x:-1.32,z:-1.95,greeted:true});};window.addBoards=n=>s.inv.prkna+=n;window.supplySoil=()=>s.d2.soil=true;window.secondDay=`)});});
  const url=new URL(process.argv[2]||'http://192.168.1.46:18124/spikes/prvni-noc/?v=martadoma');url.searchParams.set('den','2');url.searchParams.set('rychle','1');
  await p.goto(url.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:40000});await p.evaluate(()=>fixture());
  const btn=name=>p.getByRole('button',{name,exact:typeof name==='string'}),action=name=>mobile?btn(name).tap({timeout:8000}):btn(name).click({timeout:8000});
  const wait=(fn,arg,timeout=14000)=>p.waitForFunction(fn,arg,{timeout});
  const say=()=>p.locator('#d2say').innerText();
  const shot=key=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/${key}-${tag}.png`}):Promise.resolve();
  await action('Navrhnout Martinu plošinu');for(const n of ['Přivázat lano','Potvrdit návrh','Postavit plošinu','Postavit přístupovou lávku'])await action(n);await wait(()=>secondDay().d2.deck2);
  assert.match(await say(),/tohle je pro mě/i);
  await wait(()=>secondDay().d2.marta.tour===2);assert.match(await say(),/Mám vlastní místo/);await shot('prichod');
  await action('Přejít lávkou k Martě');await wait(()=>secondDay().level===2&&secondDay().d2.martaBedMoved);
 if(process.env.GARDEN_ONLY){
  await action('Promluvit s Martou');await action('Zadat Martě stavbu');await action('Zadat: visutou lávku k pěstební plošině');
  assert.deepEqual(await p.evaluate(()=>secondDay().d2.queue),['bridgeEast']);
  const queue=p.locator('#marta-queue'),summary=p.locator('#campaign-menu > summary');
  await (mobile?summary.tap():summary.click());await queue.getByText('Čeká na materiál').waitFor({timeout:3000});
  await (mobile?summary.tap():summary.click());assert.equal(await queue.locator('ol').isVisible(),false);
  await p.evaluate(()=>addBoards(5));
  await wait(()=>{const d=secondDay().d2;return d.marta.level===1&&d.job?.key==='bridgeEast'&&d.job.actor==='marta';});
  await shot('marta-stavi-zahradu');await wait(()=>secondDay().d2.gardenDeck);
  assert.deepEqual(await p.evaluate(()=>{const {d2,inv}=secondDay();return [d2.queue,inv.prkna];}),[[],0]);
  await wait(()=>{const d=secondDay().d2;return d.marta.level===2&&d.martaBedMoved&&!d.marta.climbing&&!!d.marta.chore;});
  const c=await p.context().newCDPSession(p);
  async function walk(gx,gz,r=.2){const {x,z}=await p.evaluate(()=>secondDay()),dx=gx-x,dz=gz-z,n=Math.hypot(dx,dz);if(n<r)return;
   const ox=mobile?195:640,oy=mobile?442:450,mx=ox+Math.round(52*(.786*dx-.618*dz)/n),my=oy+Math.round(52*(.618*dx+.786*dz)/n);
   if(mobile){await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:ox,y:oy}]});await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:mx,y:my}]});}else{await p.mouse.move(ox,oy);await p.mouse.down();await p.mouse.move(mx,my);}
   try{await wait(([x,z,r])=>Math.hypot(x-secondDay().x,z-secondDay().z)<r,[gx,gz,r],5000);}finally{if(mobile)await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.mouse.up();}
  }
  await action('Přejít lávkou do dílny');await wait(()=>secondDay().level===1);
  // vlastní plošina: o patro nad Martou, žebřík z její plošiny
  await p.evaluate(()=>addBoards(4));await walk(-3.3,-1.3,.3);await action('Přejít lávkou k Martě');await wait(()=>secondDay().level===2);
  await walk(-3.75,-3.4,.22);await action(/Postavit vlastní spací plošinu/);await wait(()=>secondDay().d2.playerDeck);
  assert.equal(await p.evaluate(()=>secondDay().inv.prkna),0);
  await walk(-3.58,-3.56,.25);await action('Vylézt na svou plošinu');await wait(()=>secondDay().level===4,null,8000);
  assert.ok((await p.evaluate(()=>secondDay())).y>6,'vlastní plošina je výš než Martina');
  await walk(-2.4,-3.9,.25);await walk(-1.12,-3.98,.2);await action('Odpočinout si v posteli');await shot('vlastni-postel');
  await btn('Odpočinout si v posteli').waitFor({state:'visible',timeout:8000});
  await walk(-2.4,-3.9,.25);await walk(-3.14,-3.56,.22);await action('Slézt na Martinu plošinu');await wait(()=>secondDay().level===2,null,8000);
  await walk(-3.6,-1.75,.25);await action('Přejít lávkou do dílny');await wait(()=>secondDay().level===1);
  const GD=await p.evaluate(()=>BaseLayout.decks.garden),[gStart,gEnd]=GD.ladder;
  await walk(gStart[0],gStart[2]+.12,.13);
  await walk(gEnd[0],gEnd[2]-.24,.2);await wait(()=>secondDay().level===6,null,8000);await shot('pestebni');
  // Kompaktní plošina musí pojmout i skutečný záhon a ponechat přístup.
  await p.evaluate(()=>addBoards(2));
  const gSite=GD.planterSite,gFront=[GD.tree[0]+.36,GD.rect[3]-.4];
  await p.evaluate(()=>supplySoil());await walk(...gFront,.25);await walk(gSite[0],gSite[2],.2);
  await action(/Postavit vyvýšený záhonek/);await wait(()=>secondDay().d2.garden);await shot('zahon');
  await walk(...gFront,.25);await walk(gEnd[0],gEnd[2]-.09,.14);
  await walk(gStart[0],gStart[2]+.24,.2);await wait(()=>secondDay().level===1,null,8000);
  assert.deepEqual(errors,[]);console.log(`PASS ${tag}: fronta, pěstební plošina a záhon, Martino stěhování, vlastní plošina a odpočinek`);await p.close();continue;
 }
  await action('Promluvit s Martou');await action('Zadat Martě stavbu');await action('Zadat: regál na hlavní plošině');
  assert.match(await say(),/Jakmile bude materiál/);assert.deepEqual(await p.evaluate(()=>secondDay().d2.queue),['shelf1']);
  await p.evaluate(()=>addBoards(2));await wait(()=>secondDay().d2.job?.actor==='marta');
  await wait(()=>secondDay().d2.shelf1);assert.equal(await p.evaluate(()=>secondDay().inv.prkna),0);
  await p.evaluate(()=>addBoards(11));try{await wait(()=>secondDay().d2.martaChest,null,25000);}catch(e){console.log("DBG",JSON.stringify(await p.evaluate(()=>{const x=secondDay();return {inv:x.inv,job:x.d2.job,shelf2:x.d2.shelf2,stool:x.d2.martaStool,chest:x.d2.martaChest,fix:x.d2.fixtures,marta:x.d2.marta,queue:x.d2.queue,beds:x.d2.beds};})));throw e;}
  assert.deepEqual(await p.evaluate(()=>{const {d2,inv}=secondDay();return [d2.shelf2,d2.martaStool,d2.martaChest,inv.prkna];}),[true,true,true,4]);
  await p.evaluate(()=>{window.chores=new Set();window.a=setInterval(()=>{const m=secondDay().d2.marta;if(m.chore)chores.add(m.chore);},80);});
  await wait(()=>chores.size===10,null,40000);await p.evaluate(()=>clearInterval(window.a));await shot('zabydleno');
  assert.deepEqual(errors,[]);console.log(`PASS ${tag}: obě repliky, žebřík, zakázka čeká na prkna, 3 kusy vybavení, rezerva 4, všech 10 volných činností`);await p.close();
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});