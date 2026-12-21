const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{const b=await require('./smoke-launch.cjs')(chromium);try{for(const mobile of [false,true]){
 const p=await b.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon/.test(m.location().url||''))errors.push(m.text().slice(0,300)+' '+(m.location().url||''));});const c=await p.context().newCDPSession(p);
 const stage=id=>p.waitForFunction(id=>document.body.dataset.stage===id,id,{timeout:15000});const state=()=>p.evaluate(()=>firstNight());
 const stick=async(t,x,y)=>{if(mobile)return c.send('Input.dispatchTouchEvent',{type:t,touchPoints:x==null?[]:[{x,y,id:1}]});if(t==='touchStart'){await p.mouse.move(x,y);return p.mouse.down();}if(t==='touchMove')return p.mouse.move(x,y);return p.mouse.up();};
 const o=mobile?[203,458]:[640,451];const click=async id=>{const el=p.locator(id);await(mobile?el.tap():el.click());};
 async function silhouettePixels(path){const image=await p.screenshot({path});return p.evaluate(async base64=>{const img=new Image();img.src='data:image/png;base64,'+base64;await img.decode();const canvas=document.createElement('canvas');canvas.width=img.width;canvas.height=img.height;const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);const {data}=ctx.getImageData(0,0,img.width,img.height);let count=0;for(let i=0;i<data.length;i+=4)if(data[i]<130&&data[i+1]>178&&data[i+2]>170&&data[i+1]-data[i]>75)count++;return count;},image.toString('base64'));}
 async function walk(name){const {x,z,points}=await state(),[gx,,gz]=points[name],dx=gx-x,dz=gz-z,len=Math.hypot(dx,dz);await stick('touchStart',...o);await stick('touchMove',o[0]+Math.round(48*(.786*dx-.618*dz)/len),o[1]+Math.round(48*(.618*dx+.786*dz)/len));await p.waitForFunction(([x,z])=>Math.hypot(x-firstNight().x,z-firstNight().z)<.56,[gx,gz],{timeout:12000});await stick('touchEnd');}
 await p.goto(process.argv[2]||'http://192.168.1.46:18124/spikes/prvni-noc/');await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:40000});assert.equal(await p.locator('body').getAttribute('data-stage'),'escape','První hratelná fáze je útěk');assert.match(await p.locator('#hint').innerText(),/najít útočiště/);assert.ok(await p.locator('#action').isHidden());
 if(!/grafika=stara/.test(p.url()))assert.equal(await p.evaluate(()=>document.body.dataset.models),'blender','Scéna musí běžet s modely z Blenderu');
 assert.equal(await silhouettePixels(),0,'Na volné mýtině se silueta nevykresluje');
 const start=await state();await stick('touchStart',...o);await stick('touchEnd');await p.waitForTimeout(300);assert.equal((await state()).x,start.x);
 await stick('touchStart',...o);await stick('touchMove',o[0]-46,o[1]);await p.waitForFunction(x=>firstNight().x<x-.32,start.x);const left=await state();await stick('touchMove',o[0],o[1]-46);await p.waitForFunction(z=>firstNight().z<z-.32,left.z);await stick(mobile?'touchCancel':'touchEnd');await p.locator('#stick').waitFor({state:'hidden'});
 const stopped=await state();await p.waitForTimeout(300);const now=await state();assert.deepEqual([now.x,now.z],[stopped.x,stopped.z]);
 assert.ok(Math.hypot(start.x-start.points.escape[0],start.z-start.points.escape[2])>=25,'Útěk začíná daleko v lese (≥ 25 m od mýtiny)');
 const t0=Date.now();for(const leg of ['run1','run2'])await walk(leg);await walk('escape');assert.equal((await state()).threatMode,'chase');
 const runSec=(Date.now()-t0)/1000;assert.ok(runSec>5,`Úvodní běh trvá déle (${runSec.toFixed(1)} s)`);console.log(`${mobile?'mobil':'desktop'}: úvodní běh ${runSec.toFixed(1)} s`);
 await walk('wood');await stage('build');assert.equal((await state()).threatMode,'retreat');assert.ok((await state()).escapeLeadGained,'Během sprintu hráč získal náskok');
 const silhouette=await silhouettePixels(process.env.SHOTS?`${process.env.SHOTS}/prkna-${mobile?'mobil':'desktop'}.png`:undefined);
 const hidden=(await state()).occluded;
 if(hidden!==false)assert.ok(silhouette>12,`Postava u prken musí prosvítat přes zakrývající strom (${silhouette} pixelů)`);
 assert.equal(await p.locator('#wood').innerText(),'6 / 6');assert.ok(await p.locator('#action').isDisabled());await walk('build');await click('#action');await stage('climb');assert.equal(await p.locator('#wood').innerText(),'0 / 6');assert.ok((await state()).built);
 await walk('climb');await click('#action');await stage('search');assert.ok((await state()).y>2.7);assert.equal((await state()).threatMode,'search');const safe=(await state()).health;
 await stage('sleep');assert.match(await p.locator('#objective').innerText(),/Blíží se noc/);assert.ok(await p.locator('#action').isDisabled());assert.equal((await state()).sleeping,false);
 await walk('sleep');assert.equal(await p.locator('#action').innerText(),'Jít spát');assert.ok(await p.locator('#action').isEnabled());await click('#action');await stage('settling');
 await stage('done');assert.equal((await state()).health,safe);assert.ok((await state()).sleeping);assert.match(await p.locator('#objective').innerText(),/První noc/);assert.equal(await p.locator('#cut').count(),0);
 await p.waitForTimeout(1600);if(process.env.SHOTS)await p.screenshot({path:`${process.env.SHOTS}/plosina-${mobile?'mobil':'desktop'}.png`});assert.deepEqual(await p.evaluate(()=>[localStorage.length,sessionStorage.length]),[0,0]);assert.deepEqual(errors,[]);
 // desktop: přechod do druhého dne tlačítkem; mobil: restart první noci
 if(!mobile){assert.equal((await p.locator('#action').innerText()).trim(),'Pokračovat: druhý den');await click('#action');await stage('d2day');const d2=await p.evaluate(()=>secondDay());assert.ok(d2.day===2&&d2.level===1&&d2.y>2.7,'Druhý den začíná nahoře na plošině');assert.equal(await p.locator('header h1').innerText(),'Druhý den');await p.waitForTimeout(400);assert.deepEqual(errors,[]);}
 else{await click('#restart');await stage('escape');assert.equal((await state()).built,false);}
 console.log(`PASS ${mobile?'mobilní dotyk + cancel':'desktop myš'}: tah, změna směru, zastavení, 6 prken, plošina, žebřík, noc, ${mobile?'restart':'přechod do 2. dne'}`);await p.close();
 }}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});