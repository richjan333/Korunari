'use strict';
// Minimapa: výřez kolem hráče, klávesa M nebo klik = celý les. Natáčí se s kamerou, takže nahoře na mapě je totéž, co nahoře na obrazovce.
// Čistá část (place, known, visit, project) jde testovat v Node; kreslení je jen 2D plátno a stav hry nemění.
// Navštívená místa: s.d2.map = {seen:[id]}. Neznámé místo je otazník bez jména, takže mapa pátrání neprozradí.
(() => {
 const isNode=typeof module!=='undefined',MIS=()=>isNode?require('./missions.js'):window.Missions,LAY=()=>isNode?require('./forest-layout.js'):window.ForestLayout,CAM=()=>isNode?require('./campaign.js'):window.Campaign;
 const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:null,NEAR=6,RANGE=20,CENTER=[7,17],FULL=47;
 // Co hráč prokazatelně zná z dřívějška, i když starší save návštěvy neukládal.
 function known(s){const d=obj(s?.d2);if(!d)return new Set();const k=new Set((Array.isArray(obj(d.map)?.seen)?d.map.seen:[]).filter(id=>MIS().SITES[id]));
  if(d.shed)k.add('kulna');if(d.cans)k.add('tabor');if(d.barrel)k.add('potok');for(const id of Object.keys(obj(d.les)||{}))if(MIS().SITES[id])k.add(id);return k;}
 function visit(s){if(!obj(s?.d2)||s.level)return null;const M=MIS(),k=known(s),id=M.IDS.find(id=>!k.has(id)&&Math.hypot(M.SITES[id].pos[0]-s.x,M.SITES[id].pos[2]-s.z)<NEAR);if(!id)return null;s.d2.map={seen:[...k,id]};return id;}
 function migrate(s){const d=obj(s?.d2);if(d&&d.map!==undefined)d.map={seen:Array.isArray(obj(d.map)?.seen)?[...new Set(d.map.seen.filter(id=>typeof id==='string'&&Object.hasOwn(MIS().SITES,id)))]:[]};return s;}
 // Svět → plátno. right/down = kam v lese vede pravá a dolní strana obrazovky.
 function project(view,x,z){const dx=x-view.at[0],dz=z-view.at[1];return [view.size/2+(dx*view.right[0]+dz*view.right[1])*view.k,view.size/2+(dx*view.down[0]+dz*view.down[1])*view.k];}
 // Cíl mimo výřez se přichytí k okraji.
 function clampEdge(view,p,pad=11){const c=view.size/2,dx=p[0]-c,dy=p[1]-c,r=Math.hypot(dx,dy),m=c-pad;return r>m?{p:[c+dx/r*m,c+dy/r*m],edge:true}:{p,edge:false};}
 const api={NEAR,known,visit,migrate,project,clampEdge};
 if(isNode){module.exports=api;return;}
 // host: {state(), goal(), move(dx,dz)→[x,z] směr na zemi, trees()→[{x,z,r}], blocked()}
 api.init=host=>{const box=document.createElement('button'),cv=document.createElement('canvas'),tip=document.createElement('small'),g=cv.getContext('2d');box.type='button';box.id='minimap';box.hidden=true;box.append(cv,tip);document.body.append(box);
  let big=false,last=0,trees=null,dirt=null;const css=getComputedStyle(document.documentElement),SMALL=172;
  const label=()=>{tip.textContent=big?'M · zmenšit':'M · celá mapa';box.setAttribute('aria-label',big?'Mapa lesa, zmenšit':'Minimapa, ukázat celý les');box.classList.toggle('big',big);last=0;};
  const toggle=()=>{big=!big;label();};label();
  box.addEventListener('click',()=>{toggle();box.blur();});
  function line(v,pts,w,color,dash=[]){g.strokeStyle=color;g.lineWidth=w;g.setLineDash(dash);g.beginPath();pts.forEach((p,i)=>{const q=project(v,p[0],p[1]);i?g.lineTo(...q):g.moveTo(...q);});g.stroke();g.setLineDash([]);}
  const dot=(p,r,fill,ring)=>{g.beginPath();g.arc(p[0],p[1],r,0,7);g.fillStyle=fill;g.fill();if(ring){g.strokeStyle=ring;g.lineWidth=1.5;g.stroke();}};
  function draw(now){const s=host.state(),off=!s?.d2||s.day<2||host.blocked();if(box.hidden!==off)box.hidden=off;if(off||now-last<90)return;last=now;visit(s);
   const size=big?Math.min(460,innerHeight-190):SMALL,dpr=Math.min(2,devicePixelRatio||1);if(cv.width!==Math.round(size*dpr)){cv.width=cv.height=Math.round(size*dpr);cv.style.width=cv.style.height=size+'px';}
   const n=a=>{const l=Math.hypot(a[0],a[1])||1;return [a[0]/l,a[1]/l];},v={size,at:big?CENTER:[s.x,s.z],k:size/2/(big?FULL:RANGE),right:n(host.move(1,0)),down:n(host.move(0,1))},W=CAM().WORLD,F=LAY(),M=MIS(),C=CAM();
   g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,size,size);g.save();g.beginPath();g.arc(size/2,size/2,size/2-1,0,7);g.clip();g.fillStyle='#151b13';g.fillRect(0,0,size,size);
   const poly=(r,fill,stroke)=>{g.beginPath();[[r[0],r[1]],[r[2],r[1]],[r[2],r[3]],[r[0],r[3]]].forEach((p,i)=>{const q=project(v,p[0],p[1]);i?g.lineTo(...q):g.moveTo(...q);});g.closePath();g.fillStyle=fill;g.fill();if(stroke){g.strokeStyle=stroke;g.lineWidth=1.2;g.stroke();}};
   poly([W[0],W[1]-9,W[2],W[3]],'#2b3a22');
   line(v,F.ROAD,F.ROAD_W*1.6*v.k,'#4a4636');line(v,F.BED,2.2*v.k,'#4a4030');const bx=C.sites.brook[0]+.55;line(v,[[bx,-6.5],[bx,24.5]],1.7*v.k,'#4b86a0');
   for(const p of [C.routes.shed,...F.TRAILS.map(t=>t[0])])line(v,p,Math.max(1.5,.8*v.k),'#8a7449aa');
   trees=trees||host.trees();g.fillStyle='#16210f';if(trees)for(const t of trees){const p=project(v,t.x,t.z);if(p[0]>-3&&p[0]<size+3&&p[1]>-3&&p[1]<size+3){g.beginPath();g.arc(p[0],p[1],Math.max(1.1,(t.r||.3)*v.k*1.5),0,7);g.fill();}}
   for(const q of window.Platforms?.all(s)||[])poly(q.rect,q.state==='built'?'#c79a58':'#c79a5844','#f0d296');
   const k=known(s);g.textAlign='center';g.textBaseline='middle';
   for(const id of M.IDS){const p=project(v,M.SITES[id].pos[0],M.SITES[id].pos[2]),yes=k.has(id);dot(p,yes?4.5:7,yes?'#e9dcb8':'#00000088',yes?'#2a2116':null);if(!yes){g.font='700 11px sans-serif';g.fillStyle='#d8c89a';g.fillText('?',p[0],p[1]+.5);}}
   if(big){g.font='600 11.5px sans-serif';const names=M.IDS.filter(id=>k.has(id)).map(id=>{const p=project(v,M.SITES[id].pos[0],M.SITES[id].pos[2]);return [M.SITES[id].name,p];});const h=window.Platforms?.all(s)[0]?.rect;if(h)names.push(['Základna',project(v,(h[0]+h[2])/2,h[1]-2)]);
    for(const [t,p] of names){const w=g.measureText(t).width/2+3,x=Math.max(w+6,Math.min(size-w-6,p[0]));g.lineWidth=3.5;g.strokeStyle='#11160ed0';g.strokeText(t,x,p[1]-12);g.fillStyle='#f2e9d3';g.fillText(t,x,p[1]-12);}}
   for(const r of s.d2.rats||[])if(r.hp>0&&!r.gone)dot(project(v,r.x,r.z),3,'#e8604c');
   const vis=s.d2.community?.visitor;if(vis)dot(project(v,vis.x,vis.z),3.5,'#8fc4e8','#11160e');
   const goal=host.goal();if(goal){const c=clampEdge(v,project(v,goal[0],goal[2])),[x,y]=c.p,r=6+Math.sin(now/260)*1.2;g.beginPath();g.moveTo(x,y-r);g.lineTo(x+r,y);g.lineTo(x,y+r);g.lineTo(x-r,y);g.closePath();g.fillStyle='#ffc75e';g.fill();g.strokeStyle='#2a1a08';g.lineWidth=2;g.stroke();}
   const me=project(v,s.x,s.z),fx=Math.sin(s.heading||0),fz=Math.cos(s.heading||0),a=Math.atan2(fx*v.down[0]+fz*v.down[1],fx*v.right[0]+fz*v.right[1]);g.translate(...me);g.rotate(a);g.beginPath();g.moveTo(8,0);g.lineTo(-5.5,5.5);g.lineTo(-2.5,0);g.lineTo(-5.5,-5.5);g.closePath();g.fillStyle='#fff';g.fill();g.strokeStyle='#1a140c';g.lineWidth=1.5;g.stroke();g.restore();}
  return {draw,toggle,state:()=>({big,hidden:box.hidden})};};
 window.Minimap=api;
})();
