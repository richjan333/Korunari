// Přehled zásob základny v běžné hře: stálý souhrn v kartě + rozklik detailu, 0 stav, přesun mezi regály, klády u Marty,
// uložení a načtení přes UI. Chromium, myš + emulovaný dotyk (ne iPhone).
// FIXTURE (nic z toho není reálný průchod): start ?den=4&rychle=1, příznaky regálů/plošin nastavené zápisem do stavu, Marta vypnutá
// (here=false, bez zakázek), krysy pryč, zásoby v batohu/regálech/d2.stock nastavené zápisem. Reálně ovládáním: klik na souhrn, Esc, ×,
// chůze k regálu, otevření regálu, tlačítka Uložit/Vzít, uložení a načtení přes ozubené kolo.
// node stocks-smoke.cjs [url]   (PW, CHROME, SHOTS, DESKTOP_ONLY)
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 for(const mobile of (process.env.DESKTOP_ONLY?[false]:[false,true])){
  const tag=mobile?'mobil':'desktop',p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon|404/.test(m.text()))errors.push(m.text());});
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();
   await route.fulfill({response:res,body:src.replace('window.secondDay=','window.__t={s:()=>s,art:()=>art};window.secondDay=')});});
  const url=new URL(process.argv[2]||'http://127.0.0.1:18180/spikes/prvni-noc/');url.searchParams.set('den','4');url.searchParams.set('rychle','1');
  await p.goto(url.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
  const wait=(fn,arg,timeout=8000)=>p.waitForFunction(fn,arg,{timeout}),st=(fn,a)=>p.evaluate(fn,a),btn=name=>p.getByRole('button',{name,exact:typeof name==='string'});
  const tap=loc=>mobile?loc.tap({timeout:8000}):loc.click({timeout:8000});
  const action=async name=>{try{await tap(btn(name));}catch(e){throw new Error(`Akce ${name} chybí: ${JSON.stringify(await p.evaluate(()=>[...document.querySelectorAll('#commands button')].filter(b=>!b.hidden).map(b=>b.textContent)))}`,{cause:e});}};
  const shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/stocks-${k}-${tag}.png`}):null;
  const teleport=(level,x,y,z)=>p.evaluate(([l,x,y,z])=>{const s=__t.s();s.d2.shelfOpen=null;s.d2.clock=0;s.sytost=100;s.zdravi=100;s.d2.rats.length=0;Object.assign(s,{level:l,x,y,z,climbing:0,down:0,upperClimb:null});},[level,x,y,z]);
  const sum=()=>p.locator('#d2ui [data-k=stocksum]').textContent(),row=name=>p.evaluate(n=>{const tr=[...document.querySelectorAll('#stocks tbody tr')].find(t=>t.querySelector('th')&&t.querySelector('th').textContent.startsWith(n));return tr?[...tr.querySelectorAll('td')].map(t=>t.textContent):null;},name);
  const ov=()=>st(()=>{const r={};for(const x of Stocks.overview(__t.s()).rows)r[x.key]=[x.player,x.shelf,x.marta,x.total];return r;});
  // FIXTURE: čistý start, nic nikde
  await st(()=>{const s=__t.s(),d=s.d2;Object.assign(d,{playerDeck:true,deck2:true,martaBedMoved:true,shelf1:true,shelf2:true});d.marta.here=false;d.job=null;d.queue=[];d.store={};d.stock=0;
   for(const k of Object.keys(s.inv))if(typeof s.inv[k]==='number')s.inv[k]=0;d.marta.level=2;Object.assign(d.marta,{x:-4.9,y:4.55,z:-2.2});});
  await teleport(1,-2.2,2.96,-.5);await p.waitForTimeout(1200);
  if(!mobile)await tap(p.locator('#campaign-menu > summary')); // Na PC je inventář uvnitř společného panelu Osada.
  assert.ok(await p.locator('#d2ui .d2stock').isVisible(),'souhrn zásob je v běžné hře vidět');
  assert.match(await sum(),/0 klád · 0 prken · 0 jídla/,'0 stav: '+await sum());assert.equal(await p.locator('#stocks').isHidden(),true,'detail je zavřený');
  assert.equal(await p.locator('#d2ui .d2stock').getAttribute('aria-expanded'),'false');await shot('01-nula-zavreno');
  // detail: otevřít, zkontrolovat nulu a poznámku, zavřít třemi způsoby
  await tap(p.locator('#d2ui .d2stock'));await wait(()=>!document.getElementById('stocks').hidden);
  assert.equal(await p.locator('#d2ui .d2stock').getAttribute('aria-expanded'),'true');
  assert.deepEqual(await row('Klády'),['0','0','0','0'],'0 stav v tabulce');assert.match(await p.locator('#stocks .d2stocks-note').innerText(),/jen zásoby u tebe/);
  assert.equal(await row('Hřebíky'),null,'nulové vzácné suroviny se neukazují');await shot('02-nula-detail');
  await p.keyboard.press('Escape');await wait(()=>document.getElementById('stocks').hidden);
  await tap(p.locator('#d2ui .d2stock'));await wait(()=>!document.getElementById('stocks').hidden);await tap(p.locator('#stocks .d2stocks-x'));await wait(()=>document.getElementById('stocks').hidden);
  // FIXTURE: zásoby u hráče + klády u Marty; zbytek jde reálně přes regály
  await st(()=>{const s=__t.s();Object.assign(s.inv,{konzervy:5,brambory:3,klady:4,prkna:2,hrebiky:6});s.d2.stock=3;});
  await p.waitForTimeout(500);assert.match(await sum(),/7 klád · 2 prken · 8 jídla/,await sum());
  let o=await ov();assert.deepEqual(o.klady,[4,0,3,7]);assert.deepEqual(o.prkna,[2,0,0,2]);
  // dílenský regál: uložit konzervy a hřebíky
  await teleport(1,-.7,2.96,-1.9);await p.waitForTimeout(800);
  await action(/^Otevřít regál v dílně/);await wait(()=>__t.s().d2.shelfOpen==='shelf1');
  await action('Uložit: Konzervy (5)');await wait(()=>!__t.s().inv.konzervy,null,4000);await action(/^Uložit: Hřebíky/);await wait(()=>!__t.s().inv.hrebiky,null,4000);
  o=await ov();assert.deepEqual(o.konzervy,[0,5,0,5],'konzervy jsou v regálu a započítané jednou');assert.deepEqual(o.hrebiky,[0,6,0,6]);
  assert.match(await sum(),/7 klád · 2 prken · 8 jídla/,'celkové jídlo se uložením nezměnilo (5 v regálu + 3 brambory u tebe)');
  await tap(p.locator('#d2ui .d2stock'));await wait(()=>!document.getElementById('stocks').hidden);
  assert.deepEqual(await row('Konzervy'),['0','5','–','5']);assert.match(await p.locator('#stocks').innerText(),/Regál v dílně: 5/);await shot('03-regal-detail');
  // přesun do druhého regálu: vzít z dílny, jít k Martinu regálu, uložit
  await tap(p.locator('#stocks .d2stocks-x'));await action('Vzít: Konzervy (5)');await wait(()=>__t.s().inv.konzervy===5,null,4000);await action('Zavřít regál');
  await teleport(2,-4.6,4.55,-2.6);await p.waitForTimeout(800);await action(/^Otevřít regál u Marty/);await wait(()=>__t.s().d2.shelfOpen==='shelf2');
  await action('Uložit: Konzervy (5)');await wait(()=>!__t.s().inv.konzervy,null,4000);
  o=await ov();assert.deepEqual(o.konzervy,[0,5,0,5],'konzervy se přesunuly mezi regály, součet sedí');
  assert.match(await st(()=>Stocks.overview(__t.s()).rows.find(r=>r.key==='konzervy').shelves.map(x=>x.name+x.n).join()),/Regál u Marty5/);
  await action('Zavřít regál');
  // uložení a načtení přes UI; po načtení se přehled musí shodovat
  const before=JSON.stringify(await ov());await tap(p.locator('#gear'));await tap(p.locator('#saveGame'));await tap(p.locator('#gear'));
  await st(()=>{const s=__t.s();s.inv.klady=0;s.d2.stock=0;s.d2.store={};});await wait(()=>/0 klád/.test(document.querySelector('#d2ui [data-k=stocksum]')?.textContent||''));assert.match(await sum(),/0 klád/);
  await tap(p.locator('#gear'));await tap(p.locator('#loadGame'));await wait(()=>__t.s().inv.klady===4,null,8000);await p.waitForTimeout(600);
  assert.equal(JSON.stringify(await ov()),before,'po načtení je přehled stejný');
  if(await p.locator('#loadGame').isVisible().catch(()=>false)&&await p.locator('#gear[aria-expanded=true]').count())await tap(p.locator('#gear'));
  await tap(p.locator('#d2ui .d2stock'));await wait(()=>!document.getElementById('stocks').hidden);assert.deepEqual(await row('Klády'),['4','0','3','7']);await shot('04-po-nacteni');
  assert.deepEqual(errors,[],errors.join('\n'));await p.close();console.log('stocks-smoke OK',tag);
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1);});
