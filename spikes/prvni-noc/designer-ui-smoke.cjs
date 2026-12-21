// Smoke designéru UI: node designer-ui-smoke.cjs [url]  (PW, CHROME, CHROME_ARGS jako u ostatních smoků; SHOTS = složka na snímky)
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require(process.env.PW||'playwright');
const URL=process.argv[2]||'http://127.0.0.1:18142/spikes/prvni-noc/designer-fixture.html';
const SHOTS=process.env.SHOTS;if(SHOTS)fs.mkdirSync(SHOTS,{recursive:true});
(async()=>{const b=await require('./smoke-launch.cjs')(chromium);try{
 for(const mobile of [false,true]){
  const tag=mobile?'mobil':'desktop';
  const p=await b.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/404/.test(m.text()))errors.push(m.text())});p.on('response',r=>{if(r.status()>=400&&!/favicon/.test(r.url()))errors.push(r.status()+' '+r.url())});
  await p.goto(URL);await p.waitForFunction(()=>window.__fx&&__fx.D.isOpen());
  const shot=n=>SHOTS?p.screenshot({path:`${SHOTS}/${n}-${tag}.png`}):null;
  const act=loc=>mobile?loc.tap():loc.click();
  const tapGrid=async(c,r)=>{const {x,y}=await p.evaluate(([c,r])=>({x:ox+(c+.5)*cs,y:oy+(r+.5)*cs}),[c,r]);mobile?await p.touchscreen.tap(x,y):await p.mouse.click(x,y)};
  const msg=()=>p.locator('#designer .designer-msg').innerText();
  const last=a=>p.evaluate(a=>__fx.log[a][__fx.log[a].length-1],a);
  const game=()=>p.evaluate(()=>[__fx.log.gameDown,__fx.log.gameClick]);
  const box=await p.locator('#designer').boundingBox();
  assert.ok(box.height<=p.viewportSize().height*.4+1,`panel max 40 % výšky (${box.height})`);
  if(mobile)assert.ok(box.width>=389,'na mobilu přes celou šířku');
  for(const h of await p.locator('#designer button:not([disabled])').all()){if(!await h.isVisible())continue;const bb=await h.boundingBox();assert.ok(bb.height>=44&&bb.width>=44,`cíl ≥ 44 px (${bb.width}×${bb.height})`)}
  await shot('01-otevreno');
  // zoom + reset kamery: tlačítka v panelu posílají událost korunari-designer-zoom (forest.js ji zpracuje), kolečko myši také
  for(const [a,dir] of [['zoom-in','in'],['zoom-out','out'],['zoom-reset','reset']]){const z=p.locator(`#designer [data-a=${a}]`);assert.equal(await z.count(),1,'tlačítko '+a);const bb=await z.boundingBox();assert.ok(bb.width>=44&&bb.height>=44,'zoom cíl ≥ 44 px');
   const n=await p.evaluate(()=>__fx.log.zooms.length);await act(z);assert.deepEqual(await p.evaluate(n=>__fx.log.zooms.slice(n),n),[dir]);}
  if(!mobile){const n=await p.evaluate(()=>__fx.log.zooms.length);await p.mouse.move(300,200);await p.mouse.wheel(0,-120);assert.deepEqual(await p.evaluate(n=>__fx.log.zooms.slice(n),n),['in'],'kolečko nahoru = přiblížit');}
  assert.match(await p.locator('#designer .designer-help').innerText(),/Klepni na plošinu/,'stručný návod');
  const info0=await p.locator('#designer .designer-info').innerText();assert.doesNotMatch(info0,/^$/);
  // prázdný stav: žádný sklad ani kusy → srozumitelná nápověda
  await p.evaluate(()=>{__fx.S.stock={chair:0,table:0,shelf:0,torch:0};__fx.S.items=[];__fx.D.update(model());});
  assert.match(await p.locator('#designer .designer-info').innerText(),/prázdná.*Marta|Marta.*vyrobit/i,'prázdný stav vede k Martě');
  assert.match(await p.locator('#designer .designer-empty').innerText(),/Marta/);
  await p.evaluate(()=>{__fx.S.stock={chair:3,table:0,shelf:0,torch:0};__fx.S.items=[];__fx.D.update(model());});
  await p.evaluate(()=>{__fx.S.stock={chair:2,table:1,shelf:1,torch:0};__fx.S.items=[{id:'i1',type:'chair',col:5,row:4,rot:0}];__fx.D.update(model());});
  const box2=await p.locator('#designer').boundingBox();assert.ok(box2.height<=p.viewportSize().height*.4+1,`panel se zoomem max 40 % (${box2.height})`);
  await shot('01b-zoom');
  await tapGrid(2,1);assert.match(await msg(),/vyber kus/i);assert.ok(await p.locator('[data-a=place]').isDisabled());
  assert.ok(await p.locator('.designer-card[data-type=torch]').isDisabled(),'prázdný druh nejde vybrat');
  // sklad → stůl → klik do mřížky → náhled
  await act(p.locator('.designer-card[data-type=table]'));assert.equal(await p.locator('.designer-card[data-type=table]').getAttribute('aria-selected'),'true');
  await tapGrid(2,1);let pv=await last('previews');assert.deepEqual(pv,{op:'place',type:'table',deck:'workshop',col:2,row:1,rot:0});
  assert.ok(await p.locator('[data-a=place]').isEnabled());assert.match(await msg(),/jde/i);await shot('02-nahled-ok');
  // Otočit
  await act(p.locator('[data-a=rotate]'));pv=await last('previews');assert.equal(pv.rot,1);
  // neplatné tahy → reason + Umístit zakázané
  await tapGrid(7,5);assert.match(await msg(),/přesahoval/);assert.ok(await p.locator('[data-a=place]').isDisabled());await shot('03-neplatne');
  await tapGrid(0,0);assert.match(await msg(),/pevné/);
  await tapGrid(4,3);assert.match(await msg(),/už něco stojí/);
  // Umístit
  await tapGrid(2,1);assert.ok(await p.locator('[data-a=place]').isEnabled());await act(p.locator('[data-a=place]'));
  const ap=await last('applies');assert.ok(ap.ok&&ap.cmd.op==='place'&&ap.cmd.type==='table'&&ap.cmd.rot===1);
  assert.equal(await p.evaluate(()=>__fx.S.items.length),2);
  assert.ok(await p.locator('.designer-card[data-type=table]').isDisabled(),'sklad se po položení přepočítal');
  assert.equal(await p.evaluate(()=>__fx.log.previews[__fx.log.previews.length-1]),null,'po položení se náhled zruší');await shot('04-umisteno');
  // vybrat položený kus (židle 5,4) → přesun
  await tapGrid(5,4);assert.match(await p.locator('.designer-info').innerText(),/Položeno: Židle/);assert.ok(await p.locator('[data-a=remove]').isEnabled());await shot('05-vybrany-kus');
  await tapGrid(6,2);pv=await last('previews');assert.deepEqual(pv,{op:'move',id:'i1',col:6,row:2,rot:0});
  await act(p.locator('[data-a=place]'));assert.deepEqual(await p.evaluate(()=>{const i=__fx.S.items.find(i=>i.id==='i1');return [i.col,i.row]}),[6,2]);
  // Uklidit
  await tapGrid(6,2);await act(p.locator('[data-a=remove]'));
  assert.equal(await p.evaluate(()=>__fx.S.items.some(i=>i.id==='i1')),false);assert.equal(await p.evaluate(()=>__fx.S.stock.chair),3);
  assert.match(await msg(),/uklizený/);assert.equal(await p.locator('.designer-card[data-type=chair] .designer-count').innerText(),'×3');await shot('06-uklizeno');
  // střecha plošiny: žádná sekce bez modelu, pak postavit / už stojí / nelze (pěstební) / chybí materiál
  assert.ok(await p.locator('#designer .designer-roof').isHidden(),'bez údaje o střeše se sekce neukazuje');
  const setRoof=r=>p.evaluate(r=>{__fx.S.roof=r;__fx.D.update(model());},r);
  await setRoof({allowed:true,built:false,canBuild:true,label:'Postavit střechu (2 klády)',reason:'',cost:{klady:2}});
  assert.ok(await p.locator('#designer [data-a=roof]').isEnabled());assert.match(await p.locator('#designer [data-a=roof]').innerText(),/Postavit střechu/);assert.match(await p.locator('#designer .designer-roof-state').innerText(),/Bez střechy/);await shot('06b-strecha');
  await act(p.locator('#designer [data-a=roof]'));assert.deepEqual(await last('applies').then(a=>a.cmd),{op:'roof',deck:'workshop'});
  assert.ok(await p.locator('#designer [data-a=roof]').isHidden(),'po postavení tlačítko zmizí');assert.match(await p.locator('#designer .designer-roof-state').innerText(),/stojí/);assert.match(await msg(),/Střecha stojí/);
  await setRoof({allowed:false,built:false,canBuild:false,reason:'Pěstební plošina zůstává pod širým nebem – záhon potřebuje slunce i déšť.'});
  assert.ok(await p.locator('#designer [data-a=roof]').isHidden());assert.match(await p.locator('#designer .designer-roof-state').innerText(),/pod širým nebem/);
  await setRoof({allowed:true,built:false,canBuild:false,label:'Postavit střechu (2 klády)',reason:'Chybí: 1 kláda.'});
  assert.ok(await p.locator('#designer [data-a=roof]').isDisabled());assert.match(await p.locator('#designer .designer-roof-state').innerText(),/Chybí: 1 kláda/);
  const rb=await p.locator('#designer [data-a=roof]').boundingBox();assert.ok(rb.height>=44,'cíl střechy ≥ 44 px');
  // pevné vybavení (ohniště): vybrat, nejde otočit ani uklidit, přesun pošle přesný bod x,z
  await p.evaluate(()=>{__fx.S.fixed=[{id:'fix:fire',type:'fix:fire',name:'Ohniště',col:5,row:0,rot:0,fixed:true}];__fx.D.update(model());});
  await tapGrid(5,0);assert.match(await p.locator('.designer-info').innerText(),/Ohniště/);assert.ok(await p.locator('[data-a=rotate]').isDisabled(),'pevné vybavení se neotáčí');assert.ok(await p.locator('[data-a=remove]').isDisabled(),'pevné vybavení se neuklízí');
  await tapGrid(5,3);pv=await last('previews');assert.ok(pv.op==='move'&&pv.id==='fix:fire'&&pv.col===5&&pv.row===3&&Number.isFinite(pv.x)&&Number.isFinite(pv.z),'přesun nese bod x,z: '+JSON.stringify(pv));
  await act(p.locator('[data-a=place]'));assert.deepEqual(await p.evaluate(()=>{const f=__fx.S.fixed[0];return [f.col,f.row]}),[5,3]);await shot('06c-pevne');
  await p.evaluate(()=>{__fx.S.fixed=[];__fx.S.roof=null;__fx.D.update(model());});
  // klik na panel nepropadne do hry; ani klik na plochu při otevřeném designéru
  const before=await game();
  const pb=await p.locator('#designer .designer-info').boundingBox();
  if(mobile)await p.touchscreen.tap(pb.x+10,pb.y+4);else await p.mouse.click(pb.x+10,pb.y+4);
  await act(p.locator('.designer-card[data-type=chair]'));
  assert.deepEqual(await game(),before,'panel nepropustí události do hry');
  await tapGrid(3,3);assert.deepEqual(await game(),before,'při otevřeném designéru hra nedostává vstup z plochy');
  // Hotovo zavře + onClose
  await act(p.locator('[data-a=done]'));assert.equal(await p.evaluate(()=>__fx.D.isOpen()),false);assert.ok(await p.locator('#designer').isHidden());assert.equal(await p.evaluate(()=>__fx.log.closes),1);
  assert.equal(await p.evaluate(()=>__fx.log.previews[__fx.log.previews.length-1]),null);await shot('07-zavreno');
  mobile?await p.touchscreen.tap(5,300):await p.mouse.click(5,300);assert.ok((await game())[1]>before[1],'po zavření hra vstup dostává');
  // znovu otevřít a Esc
  await act(p.locator('#openBtn'));assert.ok(await p.evaluate(()=>__fx.D.isOpen()));
  await p.keyboard.press('Escape');assert.equal(await p.evaluate(()=>__fx.D.isOpen()),false);assert.equal(await p.evaluate(()=>__fx.log.closes),2);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'bez vodorovného posunu');
  assert.deepEqual(errors,[]);
  console.log(`PASS ${tag}: sklad, náhled, Umístit, Otočit, přesun, Uklidit, reason, Hotovo/Esc, izolace vstupu`);
  await p.close();
 }}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
