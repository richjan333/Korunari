'use strict';
(() => {
 const get=id=>document.getElementById(id),action=get('action'),cut=get('cut'),restart=get('restart'),marker=get('marker');
 const points={wood:[-4.2,0,3.8],build:[0,0,2.7],climb:[-.65,0,4.4],lamp:[.10,2.96,.97]}, cost=4;
 const words={
  wood:['01 / 04','Dřevo na přístřešek','Dojdi ke kládám na mýtině. Dřevo se sbírá samo.','Jít pro dřevo'],
  build:['02 / 04','Postav chatrč','Čtyři klády stačí na první přístřešek.','Postavit za 4 klády'],
  climb:['03 / 04','Vylez na plošinu','Žebřík u přední hrany vede nahoru do bezpečí.','Vylézt po žebříku'],
  lamp:['04 / 04','Rozsviť lucernu','V chatrči je postel, zásoby a rádio. Rozsviť, než padne noc.','Rozsvítit lucernu'],
  done:['NOC 01','První noc v bezpečí','Venku je tma. Uvnitř svítí lucerna. Přepni si mezi řezem a fasádou.','']
 };
 let art;
 try {art=window.makeNightScene(get('view'));}
 catch(e){get('objective').textContent='3D scéna se nespustila';get('hint').textContent='Tahle ukázka potřebuje prohlížeč s WebGL. Zkus ji otevřít v Safari nebo Chromiu.';action.disabled=true;return;}
 const fresh=()=>({stage:'wood',wood:0,x:2,y:0,z:6,heading:-.9,level:0,built:false,cut:false,lit:false,time:0,dark:0,walking:null,task:null,climbing:0,harvest:0});
 let s=fresh(),signature='';const held=new Set();
 const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
 const distance=p=>Math.hypot(s.x-p[0],s.z-p[2]);
 function go(stage){ if(s.stage!==stage||s.task||s.climbing||stage==='done')return; const p=points[stage];s.task=stage;s.walking=[p[0],p[2]]; }
 function toggle(){if(s.built)s.cut=!s.cut;}
 action.onclick=()=>go(s.stage);cut.onclick=toggle;
 restart.onclick=()=>{s=fresh();held.clear();};
 addEventListener('keydown',e=>{
  if(e.code==='KeyC'&&!e.repeat){toggle();return;}
  if(e.code==='KeyE'&&!e.repeat){go(s.stage);return;}
  if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();held.add(e.code);}
 });
 addEventListener('keyup',e=>held.delete(e.code));addEventListener('blur',()=>held.clear());
 art.canvas.addEventListener('pointerup',e=>{
  if(s.climbing||e.button!==0)return;
  const pos=art.ground(e.clientX,e.clientY,s.y);if(!pos)return;
  s.task=null;s.walking=pos;
 });
 function bounds(x,z){
  if(s.level) return [clamp(x,-2.62,2.62),clamp(z,-1.47,2.28)];
  return [clamp(x,-7.3,7.3),clamp(z,-.3,8.0)];
 }
 function update(dt){
  s.time+=dt;s.moving=false;
  if(s.climbing){
   s.climbing=Math.min(1,s.climbing+dt/2.0);const f=s.climbing;
   s.z=4.32-f*2.08;s.y=f*2.96;s.heading=Math.PI;s.moving=true;
   if(f>=1){s.level=1;s.climbing=0;s.task=null;s.stage='lamp';s.cut=true;}
  }else{
   let x=0,z=0;
   const dx=Number(held.has('KeyD')||held.has('ArrowRight'))-Number(held.has('KeyA')||held.has('ArrowLeft'));
   const dz=Number(held.has('KeyS')||held.has('ArrowDown'))-Number(held.has('KeyW')||held.has('ArrowUp'));
   if(dx||dz){s.task=null;s.walking=null;x=.786*dx+.618*dz;z=-.618*dx+.786*dz;const l=Math.hypot(x,z);x=x/l*dt*3.35;z=z/l*dt*3.35;}
   else if(s.walking){const p=bounds(...s.walking),vx=p[0]-s.x,vz=p[1]-s.z,d=Math.hypot(vx,vz);if(d>.045){const k=Math.min(d,dt*3.55)/d;x=vx*k;z=vz*k;}else s.walking=null;}
   if(x||z){const [nx,nz]=bounds(s.x+x,s.z+z);if(Math.hypot(nx-s.x,nz-s.z)>.0001){s.x=nx;s.z=nz;s.heading=Math.atan2(x,z);s.moving=true;}}
   if(s.stage==='wood'){
    if(distance(points.wood)<.85){s.harvest+=dt;if(!s.moving)s.heading=-.5;while(s.harvest>=.34&&s.wood<cost){s.wood++;s.harvest-=.34;}if(s.wood===cost){s.stage='build';s.task=null;s.walking=null;}}
    else s.harvest=0;
   }else if(s.task===s.stage&&distance(points[s.stage])<.13){
    s.walking=null;
    if(s.stage==='build'){s.wood-=cost;s.built=true;s.stage='climb';s.task=null;}
    else if(s.stage==='climb'){s.x=-.65;s.z=4.32;s.climbing=.001;}
    else if(s.stage==='lamp'){s.lit=true;s.cut=true;s.stage='done';s.task=null;s.heading=.54;}
   }
  }
  const dusk={wood:0,build:.17,climb:.35,lamp:.62,done:1}[s.stage];s.dark+=(dusk-s.dark)*Math.min(1,dt*1.35);
 }
 function ui(){
  const token=[s.stage,s.wood,s.built,s.cut,s.task,!!s.climbing].join('|');
  if(signature!==token){signature=token;const w=words[s.stage];
   document.body.dataset.stage=s.stage;get('step').textContent=w[0];get('objective').textContent=w[1];get('hint').textContent=w[2];get('wood').textContent=`${s.wood} / ${cost}`;
   const pending={wood:'Sbírám dřevo…',build:'Jdu na místo stavby…',climb:s.climbing?'Lezu nahoru…':'Jdu k žebříku…',lamp:'Jdu k lucerně…'};
   action.hidden=s.stage==='done';action.disabled=!!s.task;action.textContent=s.task?pending[s.task]:w[3];
   cut.disabled=!s.built;cut.setAttribute('aria-pressed',String(s.cut));cut.textContent=s.cut?'Ukázat fasádu':'Řez chatrčí';restart.hidden=s.stage!=='done';
   get('phase').textContent=['wood','build'].includes(s.stage)?'01 · POZDNÍ ODPOLEDNE':s.stage==='done'?'01 · NOC':'01 · SOUMRAK';
  }
  const p=points[s.stage];marker.hidden=!p||!!s.task||(s.stage==='lamp'&&!s.cut);
  if(!marker.hidden){const [x,y]=art.project([p[0],p[1]+(s.stage==='lamp'?1.66:.27),p[2]]);marker.style.left=x+'px';marker.style.top=y+'px';}
 }
 let prev=performance.now();
 function frame(now){const dt=Math.min(.07,Math.max(0,(now-prev)/1000));prev=now;update(dt);
  art.render({...s,busy:!!s.task,target:points[s.stage],cache:s.stage==='wood',woodReady:s.wood===cost},dt);ui();requestAnimationFrame(frame);
 }
 requestAnimationFrame(frame);
})();
