'use strict';
// Pomocník smoke testů: přechod lávky VOLNOU CHŮZÍ (bridge-walk.js). Tlačítka „Přejít lávkou…“ už neexistují; hráč stojí u vstupu (walk() ke konci lávky)
// a drží joystick/myš ve směru k druhému konci, dokud nedojde na cílové patro; směr se každých 250 ms přepočítá z aktuální polohy (jako lidský hráč).
// Žádný teleport, žádná zásahová fixture.
module.exports=({p,c,mobile,read,ox,oy})=>async function cross(goal,goalLevel,timeout=60000){
 const s0=await read(),ux=goal[0]-s0.x,uz=goal[1]-s0.z,un=Math.hypot(ux,uz)||1,tg=[goal[0]+ux/un*2.5,goal[1]+uz/un*2.5]; // cíl za koncem lávky: u konce se směr nepřevrací a hráč nevstoupí zpátky
 const aim=async()=>{const {x,z}=await read(),dx=tg[0]-x,dz=tg[1]-z,n=Math.hypot(dx,dz)||1,mx=ox+Math.round(52*(.786*dx-.618*dz)/n),my=oy+Math.round(52*(.618*dx+.786*dz)/n);return [mx,my];};
 let [mx,my]=await aim();
 if(mobile){await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:ox,y:oy}]});await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:mx,y:my}]});}
 else{await p.mouse.move(ox,oy);await p.mouse.down();await p.mouse.move(mx,my);}
 const t0=Date.now();
 try{while(Date.now()-t0<timeout){if(await p.evaluate(l=>secondDay().level===l&&!secondDay().upperClimb&&!(window.__t&&__t.s().bridgeWalk),goalLevel))return;await p.waitForTimeout(250);
   [mx,my]=await aim();if(mobile)await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:mx,y:my}]});else await p.mouse.move(mx,my);}
  throw new Error('Přechod lávky nedošel na úroveň '+goalLevel+': '+JSON.stringify(await read().then(s=>[s.x,s.z,s.level])));}
 finally{if(mobile)await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.mouse.up();}};
