// Desktop: nový svět – dílna jako instance, lesní plošina na lávce, plošina nad dílnou s průlezem, střecha a nábytek se kreslí jedním kódem.
// node world-scene-smoke.cjs <url hry>
const assert=require('node:assert/strict'),{chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);
 const p=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
 const shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/world-${k}.png`}):null;
 p.on('pageerror',e=>{errors.push(e.message);if(errors.length<3)console.error(e.stack);});
 p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(r.url());});
 try{
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();
   await route.fulfill({response:res,body:src.replace('window.secondDay=',`window.worldSetup=()=>{
    const w=s.world,P=Platforms,S={world:w,inv:{prkna:200,klady:20,hrebiky:20,plachty:3},flags:{stones:true}};
    const b=P.found(S,{tree:'mid:1',y:3.2,mode:'center',w:3.5,d:3.5,link:{from:'pl1',kind:'bridge'},built:true,name:'Lesní'});if(!b.ok)throw Error(b.reason);
    const u=P.found(S,{tree:'main',y:5,mode:'corner',side:1,w:3,d:3,link:{from:'pl1',kind:'ladder'},built:true,name:'Nad dílnou'});if(!u.ok)throw Error(u.reason);
    const r=P.buildRoof(S,b.id);if(!r.ok)throw Error(r.reason);
    w.stock={bed:1,chair:1,table:1,torch:1,cot:1,planter:1};
    const put=(type,pl)=>{const v=P.get(S,pl);for(let rot=0;rot<4;rot++)for(let col=0;col<v.cols;col++)for(let row=0;row<v.rows;row++){const q={op:'place',type,pl,col,row,rot};if(P.checkItem(S,q).ok)return P.applyItem(S,q);}throw Error('nevejde se '+type);};
    put('bed',b.id);put('chair',b.id);put('torch',b.id);put('table',u.id);put('cot',u.id);put('planter',u.id);
    return [b.id,u.id];
   };window.worldView=id=>{const v=Platforms.get({world:s.world},id);art.setDesignerView({deck:{id,rect:v.rect,y:v.y,noGrid:true}});};window.worldOff=()=>art.setDesignerView(null);window.worldDbg=()=>art.worldDebug();
   window.secondDay=`)});});
  const url=new URL(process.argv[2]);url.searchParams.set('den','3');url.searchParams.set('rychle','1');url.searchParams.set('svet','novy');await p.goto(url.href);
  await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
  const ids=await p.evaluate(()=>worldSetup());await p.waitForTimeout(600);
  const dbg=await p.evaluate(()=>worldDbg().parts);
  console.log(JSON.stringify(dbg));
  assert.ok(dbg&&dbg.length===3,'tři plošiny se kreslí');
  assert.ok(dbg.every(d=>d.meshes>20),'každá plošina má palubu, trámy a zábradlí');
  assert.deepEqual(dbg.map(d=>d.roof),[true,true,false],'dílna má střechu z příběhu (plachta), lesní z designéru');
  assert.deepEqual(dbg[0].items.sort(),['fire','saw']);assert.deepEqual(dbg[1].items.sort(),['bed','chair','torch']);assert.deepEqual(dbg[2].items.sort(),['cot','planter','table']);
  await shot('overview');
  for(const id of ['pl1',...ids]){await p.evaluate(id=>worldView(id),id);await p.waitForTimeout(1500);await shot(id);}
  await p.evaluate(()=>worldOff());assert.deepEqual(errors,[]);
  console.log('PASS nový svět: dílna, lesní plošina s lávkou a střechou, plošina nad dílnou s průlezem, nábytek – jedním kódem');
 }catch(e){await shot('error');console.error(errors.slice(0,4));throw e;}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
