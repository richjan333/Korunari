const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{const b=await require('./smoke-launch.cjs')(chromium);try{
 for(const mobile of [false,true]){const p=await b.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile});const c=await p.context().newCDPSession(p),errors=[];
 p.on('pageerror',e=>errors.push(e.message));const u=new URL(process.argv[2]||'http://192.168.1.46:18124/spikes/prvni-noc/');u.searchParams.set('den','2');await p.goto(u.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:40000});
 const action=(name)=>{const a=p.getByRole('button',{name,exact:typeof name==='string'});return mobile?a.tap():a.click();};
 async function walk(gx,gz,r=.4){const {x,z}=await p.evaluate(()=>secondDay()),dx=gx-x,dz=gz-z,n=Math.hypot(dx,dz);if(n<r)return;const ox=mobile?195:640,oy=mobile?442:450,mx=ox+Math.round(52*(.786*dx-.618*dz)/n),my=oy+Math.round(52*(.618*dx+.786*dz)/n);
 if(mobile){await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:ox,y:oy}]});await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:mx,y:my}]});}else{await p.mouse.move(ox,oy);await p.mouse.down();await p.mouse.move(mx,my);}
 try{await p.waitForFunction(([x,z,r])=>Math.hypot(x-secondDay().x,z-secondDay().z)<r,[gx,gz,r],{timeout:8000});}finally{if(mobile)await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.mouse.up();}}
 await action('Slézt dolů');await p.waitForFunction(()=>secondDay().level===0);
 await walk(1,3.8,.65);await action('Sebrat kameny');await walk(1,7.4,.65);await p.waitForFunction(()=>secondDay().inv.klady>=3);
 await walk(-1.42,1.66,.68);await action('Vylézt nahoru');await p.waitForFunction(()=>secondDay().level===1);
 await walk(-1.5,-2.85,.78);assert.ok(await p.locator('#campaign-goal').isHidden());
 await action(/Postavit a zapálit ohniště/);await p.locator('#build-progress').waitFor({state:'visible'});assert.equal(await p.evaluate(()=>secondDay().d2.firePit),false);
 if(process.env.SHOTS)await p.screenshot({path:`${process.env.SHOTS}/stavba-${mobile?'mobil':'desktop'}.png`});
 await p.waitForFunction(()=>secondDay().d2.firePit);await p.waitForFunction(()=>secondDay().d2.saw,null,{timeout:25000});
 await walk(-1.32,-1.95,.45);await action('Promluvit s Martou');assert.match(await p.locator('#d2say').innerText(),/déšť.*plachtu/);
 await action('Jak se držíš?');assert.match(await p.locator('#d2say').innerText(),/klepou ruce/);assert.equal(await p.evaluate(()=>secondDay().d2.marta.gesture),'uneasy');
 await action('Co potřebuješ k práci?');assert.match(await p.locator('#d2say').innerText(),/klády/);
 await action('Předat Martě klády');await p.waitForFunction(()=>secondDay().d2.beds,null,{timeout:25000});assert.match(await p.locator('#d2say').innerText(),/Dvě postele/);assert.deepEqual(errors,[]);
 if(process.env.SHOTS)await p.screenshot({path:`${process.env.SHOTS}/marta-${mobile?'mobil':'desktop'}.png`});
 console.log('PASS',mobile?'dotyk':'myš',': kompas zavřený, sběr, animace ohniště, rozhovor, klády a Martiny postele');await p.close();}
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
