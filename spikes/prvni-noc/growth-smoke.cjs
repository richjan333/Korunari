// Růst osady v Chromiu (desktop): při přebytku rada na palandu → volné lůžko a příchozí → značka a rozhovor → přijetí; chybějící hřebíky → značka na šrot.
// FIXTURE: zásoby, lůžko a příchozího připraví přípravek; rada, značka, rozhovor a přijetí jsou skutečné.
// Použití: node growth-smoke.cjs URL   (SHOTS=složka pro snímky)
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 const p=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];p.on('pageerror',e=>errors.push(e.stack||e.message));
 await p.route(/\/platform\.js\?/,async r=>{const res=await r.fetch(),src=await res.text();assert.ok(src.includes('window.secondDay='));await r.fulfill({response:res,body:src.replace('window.secondDay=','window.__s=()=>s;window.secondDay=')});});
 const url=new URL(process.argv[2]||'http://127.0.0.1:19560/spikes/prvni-noc/');url.searchParams.set('den','5');await p.goto(url.href);
 await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
 const shot=async k=>{if(process.env.SHOTS)await p.screenshot({path:`${process.env.SHOTS}/rust-${k}.png`});};
 const hint=t=>p.waitForFunction(t=>document.body.innerText.includes(t),t,{timeout:8000}).catch(async()=>{throw new Error(`Rada „${t}“ chybí, je: `+await p.evaluate(()=>JSON.stringify(Campaign.next(__s()))));});
 // dost zásob, lidé najedení, všechny kroky 5. dne hotové
 await p.evaluate(()=>{const s=__s(),d=s.d2;Community.ensure(s).visitor=null;d.community.nextArrival=99;Object.assign(d,{shed:true,barrel:true,bucket:true,collector:true,dynamo:true,wheel:true,cans:true,planted:true,watered:true,harvested:false,grow:.2,clock:10,rats:[],zombies:[]});
  Object.assign(s.inv,{prkna:30,klady:4,hrebiky:8,brambory:8,konzervy:0});d.store={...(d.store||{}),shelf1:{...(d.store?.shelf1||{}),pecene:4}};});
 await hint('zadej palandu');await shot('palanda');
 const placed=await p.evaluate(()=>{const s=__s(),st=s.d2.furnishing.stock;st.bed=(st.bed||0)+1;for(const deck of ['player','marta','workshop','west'])for(let col=0;col<12;col++)for(let row=0;row<12;row++)for(const rot of [0,1]){if(Campaign.applyFurniture(s,{op:'place',type:'bed',deck,col,row,rot}).ok)return deck;}return null;});
 assert.ok(placed,'palandu jde položit');
 await p.evaluate(()=>{const s=__s();Community.spawnVisitor(s,'jirka',{x:.8,y:0,z:4.2});s.d2.community.visitor.stage='waiting';Object.assign(s,{x:.2,y:0,z:4.6,level:0,climbing:0,down:0});});
 await hint('U žebříku čeká Jirka');await shot('prichozi');
 await p.getByRole('button',{name:/^Promluvit s přišedším: Jirka/}).click({timeout:8000});await p.getByRole('button',{name:'Povolit vstup'}).click({timeout:8000});
 await p.waitForFunction(()=>__s().d2.community.members.some(m=>m.id==='jirka'),null,{timeout:5000});
 // stožár bez hřebíků: značka vede na šrot
 await p.evaluate(()=>{const s=__s();s.day=6;s.stage2='d6day';s.d2.clock=300;Object.assign(s.inv,{prkna:12,klady:4,hrebiky:2});Beacon.ensure(s).stage=1;});
 const near=await p.evaluate(()=>{const t=Beacon.next(__s());return t.key;});assert.equal(near,'scrap:near');
 assert.deepEqual(errors,[]);console.log('PASS růst osady: rada na palandu, příchozí na volné lůžko, přijetí, hřebíky na šrotu');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
