// Ukládání v reálné hře: autosave při přechodu den → noc, oddělený od ručního uložení (to zůstává bajt po bajtu), načtení obou slotů,
// chyba úložiště se ohlásí a nic nepřepíše, profil ?hrac= má vlastní klíče. Vše jen v localStorage prohlížeče (žádný server).
// node autosave-smoke.cjs [url]   (PW, CHROME, CHROME_ARGS, SHOTS, DESKTOP_ONLY)
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 for(const mobile of (process.env.DESKTOP_ONLY?[false]:[false,true])){
  const tag=mobile?'mobil':'desktop',ctx=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile}),p=await ctx.newPage(),errors=[],requests=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon|404|Quota/.test(m.text()))errors.push(m.text());});
  p.on('request',r=>{if(r.method()!=='GET')requests.push(r.method()+' '+r.url());});
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();
   await route.fulfill({response:res,body:src.replace('window.secondDay=','window.__t={s:()=>s};window.secondDay=')});});
  const base=new URL(process.argv[2]||'http://127.0.0.1:18130/spikes/prvni-noc/');
  const open=async(extra={})=>{const u=new URL(base.href);u.searchParams.set('den','4');u.searchParams.set('rychle','1');for(const [k,v] of Object.entries(extra))u.searchParams.set(k,v);await p.goto(u.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});};
  const ls=k=>p.evaluate(k=>localStorage.getItem(k),k),wait=(fn,arg,t=8000)=>p.waitForFunction(fn,arg,{timeout:t});
  const tap=loc=>mobile?loc.tap({timeout:8000}):loc.click({timeout:8000});
  const status=()=>p.locator('#saveStatus').innerText(),gear=()=>tap(p.locator('#gear'));
  await open();
  // ---- ruční save (původní klíč a formát) ----
  await p.evaluate(()=>{__t.s().inv.klady=7;});await gear();await tap(p.locator('#saveGame'));assert.match(await status(),/uložena.*tomto prohlížeči/i);
  const manual=await ls('korunari.prvniNoc.save');assert.ok(manual&&JSON.parse(manual).version===1&&JSON.parse(manual).state.day===4,'ruční slot v původním klíči a formátu');
  assert.equal(await ls('korunari.prvniNoc.autosave'),null,'ruční uložení autosave nevytvoří');
  const where=await p.locator('#saveWhere').innerText();assert.match(where,/jen v tomto prohlížeči/);assert.match(where,/Ruční uložení: den 4/);assert.match(where,/Autosave \(každou noc\): nic/);assert.doesNotMatch(where,/synchroniz|v cloudu/i);
  assert.ok(await p.locator('#loadAuto').isDisabled(),'bez autosave nejde načíst');
  await tap(p.locator('#settingsClose'));
  // ---- noc začne → autosave; ruční slot se nezmění ----
  await p.evaluate(()=>{const s=__t.s();s.inv.klady=1;s.d2.clock=169.8;});
  await wait(()=>/night$/.test(__t.s().stage2),null,10000);await wait(()=>!!localStorage.getItem('korunari.prvniNoc.autosave'),null,5000);
  const auto=JSON.parse(await ls('korunari.prvniNoc.autosave'));assert.equal(auto.payload.state.day,4);assert.match(auto.payload.state.stage2,/^d4night$/);assert.equal(auto.payload.state.inv.klady,1);assert.ok(auto.savedAt>0);
  assert.equal(await ls('korunari.prvniNoc.save'),manual,'ruční save je po autosave bajt po bajtu stejný');
  assert.match(await status(),/Autosave · noc 4.*tomto prohlížeči/);await shot('autosave');
  // jednou za noc: další snímky noc znovu neukládají
  const savedAt=auto.savedAt;await p.waitForTimeout(1500);assert.equal(JSON.parse(await ls('korunari.prvniNoc.autosave')).savedAt,savedAt,'jednou za noc');
  // ---- načtení: ruční slot vrátí den, autosave noc; ani jedno druhé nepřepíše ----
  await gear();assert.ok(await p.locator('#loadAuto').isEnabled());assert.match(await p.locator('#saveWhere').innerText(),/Autosave \(každou noc\): den 4/);
  await tap(p.locator('#loadGame'));assert.match(await status(),/Hra načtena · den 4/);assert.equal(await p.evaluate(()=>__t.s().inv.klady),7);assert.ok(await p.evaluate(()=>/day$/.test(__t.s().stage2)),'ruční slot = denní stav');
  await tap(p.locator('#loadAuto'));assert.match(await status(),/Autosave načten/i);assert.equal(await p.evaluate(()=>__t.s().inv.klady),1);assert.ok(await p.evaluate(()=>/night$/.test(__t.s().stage2)),'autosave = noční stav');
  assert.equal(await ls('korunari.prvniNoc.save'),manual);assert.equal(JSON.parse(await ls('korunari.prvniNoc.autosave')).savedAt,savedAt,'načtení nic nepřepsalo');
  await tap(p.locator('#settingsClose'));
  // ---- chyba úložiště: autosave se ohlásí jako nepovedený, ruční slot i starý autosave zůstanou ----
  await p.evaluate(()=>{const o=Storage.prototype.setItem;window.__setItem=o;Storage.prototype.setItem=function(k,v){if(/autosave/.test(k))throw new Error('QuotaExceededError');return o.call(this,k,v);};const s=__t.s();s.day=5;s.stage2='d5day';s.d2.clock=0;});
  await p.waitForTimeout(400);await p.evaluate(()=>{const s=__t.s();s.d2.clock=169.9;});await wait(()=>/night$/.test(__t.s().stage2),null,10000);await p.waitForTimeout(600);
  await gear();assert.match(await status(),/plné|nedostupné|nelze/i,'chyba se ohlásí: '+await status());
  assert.equal(await ls('korunari.prvniNoc.save'),manual);assert.equal(JSON.parse(await ls('korunari.prvniNoc.autosave')).savedAt,savedAt,'starý autosave přežil neúspěšný zápis');
  await p.evaluate(()=>{Storage.prototype.setItem=window.__setItem;});await tap(p.locator('#settingsClose'));
  // ---- žádný síťový zápis (nepředstírá se serverové ukládání) ----
  assert.deepEqual(requests,[],'žádné POST/PUT požadavky: '+requests.join(','));
  // ---- profil: vlastní hra, klíče s příponou, výchozí klíče nedotčené ----
  await open({hrac:'Anna'});await gear();assert.ok(await p.locator('#loadGame').isDisabled()&&await p.locator('#loadAuto').isDisabled(),'profil Anna nevidí cizí uložené hry');assert.match(await p.locator('#saveWhere').innerText(),/Hráč: anna/);
  await tap(p.locator('#saveGame'));assert.ok(await ls('korunari.prvniNoc.save.anna'));assert.equal(await ls('korunari.prvniNoc.save'),manual,'výchozí slot nedotčen');
  assert.deepEqual(errors,[],errors.join('|'));
  console.log(`PASS ${tag}: autosave v noci, ruční slot nedotčen, načtení obou, chyba úložiště, jen lokální, profil`);await ctx.close();
  function shot(k){return process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/autosave-${k}-${tag}.png`}):null;}
 }}finally{await browser.close();}})().catch(e=>{console.error('FAIL',e);process.exit(1);});
