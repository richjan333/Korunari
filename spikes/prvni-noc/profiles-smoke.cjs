// Výběr hráče v nastavení: víc hráčů v jednom prohlížeči má oddělené ruční save i autosave; staré savy zůstanou v „Hlavní hra“.
// node profiles-smoke.cjs [url]   (PW, CHROME, CHROME_ARGS, DESKTOP_ONLY)
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 for(const mobile of (process.env.DESKTOP_ONLY?[false]:[false,true])){
  const tag=mobile?'mobil':'desktop',ctx=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile}),p=await ctx.newPage(),errors=[],dialogs=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon|404/.test(m.text()))errors.push(m.text());});
  p.on('dialog',d=>{dialogs.push(d.message());d.accept();});
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();
   await route.fulfill({response:res,body:src.replace('window.secondDay=','window.__t={s:()=>s};window.secondDay=')});});
  const base=new URL(process.argv[2]||'http://127.0.0.1:18130/spikes/prvni-noc/');
  const ready=()=>p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
  const ls=k=>p.evaluate(k=>localStorage.getItem(k),k),tap=loc=>mobile?loc.tap({timeout:8000}):loc.click({timeout:8000});
  const gear=()=>tap(p.locator('#gear')),status=()=>p.locator('#saveStatus').innerText(),where=()=>p.locator('#saveWhere').innerText();
  const u=new URL(base.href);u.searchParams.set('den','4');u.searchParams.set('rychle','1');
  await p.goto(u.href);await ready();
  // starý (hlavní) ruční save
  await p.evaluate(()=>{__t.s().inv.klady=7;});await gear();await tap(p.locator('#saveGame'));
  const mainSave=await ls('korunari.prvniNoc.save');assert.ok(mainSave,'hlavní save existuje');
  // volba hráče je vidět a nabízí Hlavní hra
  const sel=p.locator('#profileSelect');assert.ok(await sel.isVisible(),'volba hráče je v nastavení vidět');
  assert.deepEqual(await sel.locator('option').allTextContents(),['Hlavní hra'],'zatím jen hlavní hra');assert.equal(await sel.inputValue(),'');
  assert.match(await where(),/Hráč: Hlavní hra/);
  // prázdné jméno se odmítne bez změny
  await tap(p.locator('#profileAdd'));assert.match(await p.locator('#profileMsg').innerText(),/jméno/i);assert.equal(new URL(p.url()).searchParams.get('hrac'),null);
  // nový hráč Anežka → stránka se přepne na ?hrac=anezka, hlavní save se nezmění
  await p.locator('#profileName').fill('Anežka');await Promise.all([p.waitForURL(/hrac=anezka/,{timeout:20000}),tap(p.locator('#profileAdd'))]);await ready();
  assert.equal(await ls('korunari.prvniNoc.save'),mainSave,'hlavní save je po přepnutí nedotčený');assert.equal(new URL(p.url()).searchParams.get('den'),'4','ostatní parametry zůstaly');
  await gear();assert.deepEqual(await sel.locator('option').allTextContents(),['Hlavní hra','Anežka']);assert.equal(await sel.inputValue(),'anezka');
  assert.match(await where(),/Hráč: Anežka/);assert.match(await where(),/Ruční uložení: nic/,'Anežka začíná bez savu, hlavní save jí nevisí');assert.ok(await p.locator('#loadGame').isDisabled());
  await p.evaluate(()=>{__t.s().inv.klady=2;});await tap(p.locator('#saveGame'));
  const ez=await ls('korunari.prvniNoc.save.anezka');assert.ok(ez&&JSON.parse(ez).state.inv.klady===2,'Anežčin save má vlastní klíč');assert.equal(await ls('korunari.prvniNoc.save'),mainSave,'hlavní save pořád nedotčený');
  // zpět na Hlavní hra přes výběr; její save se načte a je vidět
  await Promise.all([p.waitForURL(u=>!/hrac=/.test(u.href),{timeout:20000}),sel.selectOption('')]);await ready();
  assert.ok(dialogs.length>=1&&/neuložen|ulož/i.test(dialogs.join('|')),'přepnutí upozorní na neuložený postup: '+dialogs.join('|'));
  await gear();assert.match(await where(),/Hráč: Hlavní hra/);assert.match(await where(),/Ruční uložení: den 4/);assert.ok(await p.locator('#loadGame').isEnabled());
  await tap(p.locator('#loadGame'));await p.waitForFunction(()=>__t.s().inv.klady===7,null,{timeout:8000});
  assert.equal(await ls('korunari.prvniNoc.save.anezka'),ez,'Anežčin save zůstal po práci v hlavní hře');
  // duplicitní jméno nezaloží druhý profil, jen přepne
  await p.locator('#profileName').fill('ANEZKA');await Promise.all([p.waitForURL(/hrac=anezka/,{timeout:20000}),tap(p.locator('#profileAdd'))]);await ready();await gear();
  assert.deepEqual(await sel.locator('option').allTextContents(),['Hlavní hra','Anežka']);
  // ruční ?hrac= (starý způsob) se v nabídce objeví
  const u2=new URL(u.href);u2.searchParams.set('hrac','Karel');await p.goto(u2.href);await ready();await gear();assert.deepEqual(await sel.locator('option').allTextContents(),['Hlavní hra','Anežka','karel']);
  // autosave je taky oddělený (Karel ≠ hlavní)
  assert.equal(await ls('korunari.prvniNoc.autosave'),null);
  assert.deepEqual(errors,[],errors.join('|'));
  console.log(`PASS ${tag}: výběr hráče, nový hráč, oddělené savy, hlavní hra nedotčená, upozornění při přepnutí`);await ctx.close();}
}catch(e){console.error('FAIL',e);process.exitCode=1;}finally{await browser.close();}})();
