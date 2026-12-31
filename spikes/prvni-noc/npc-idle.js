'use strict';
// Konzervativní přímá trasa: při pochybnosti NPC čeká, neprochází nábytkem.
(() => {
 const valid=p=>Array.isArray(p)&&p.length>=2&&p.slice(0,2).every(Number.isFinite);
 function safePath(a,b,deck,boxes=[],trees=[]){
  if(!valid(a)||!valid(b)||!Array.isArray(deck)||deck.length!==4||!deck.every(Number.isFinite))return false;
  const [l,z,r,f]=deck,margin=.22,dx=b[0]-a[0],dz=b[1]-a[1];
  // The inset deck is convex, so checking both endpoints covers the whole segment.
  for(const p of [a,b])if(p[0]<l+margin||p[0]>r-margin||p[1]<z+margin||p[1]>f-margin)return false;
  // Open expanded boxes: an exact slab intersection catches arbitrarily narrow corners.
  for(const q of boxes)if(Array.isArray(q)&&q.length===4&&q.every(Number.isFinite)){
   let lo=0,hi=1,hit=true;
   for(const [p,d,min,max] of [[a[0],dx,q[0]-margin,q[2]+margin],[a[1],dz,q[1]-margin,q[3]+margin]]){
    if(d===0){if(p<=min||p>=max){hit=false;break;}}
    else{let u=(min-p)/d,v=(max-p)/d;if(u>v)[u,v]=[v,u];lo=Math.max(lo,u);hi=Math.min(hi,v);if(lo>=hi){hit=false;break;}}
   }
   if(hit&&(lo<hi||(!dx&&!dz)))return false;
  }
  const len=dx*dx+dz*dz;
  for(const o of trees)if(Number.isFinite(o.x)&&Number.isFinite(o.z)&&Number.isFinite(o.r)){
   const t=len?Math.max(0,Math.min(1,((o.x-a[0])*dx+(o.z-a[1])*dz)/len)):0;
   if(Math.hypot(a[0]+t*dx-o.x,a[1]+t*dz-o.z)<o.r+margin)return false;
  }
  return true;
 }
 function choose(from,points,deck,boxes,trees,index=0){if(!valid(from)||!Array.isArray(points)||!points.length)return null;for(let i=0;i<points.length;i++){const p=points[((index|0)+i+points.length)%points.length];if(safePath(from,p,deck,boxes,trees))return p;}return null;}
  // Plánovaná cesta po palubě: malá mřížka + A*, každý segment ověřuje volající predikát safe(a,b,level) (skutečná geometrie s rezervou), výsledek se
 // zkrátí přímými úsečkami. Deterministické, počet volání je omezen rozpočtem; při nemožné trase vrací null (nikdy neodhaduje).
 function plan(a,b,safe,rect,o={}){
  if(!valid(a)||!valid(b)||typeof safe!=='function'||!Array.isArray(rect)||rect.length!==4||!rect.every(Number.isFinite))return null;
  const step0=o.step>0?o.step:.45,budget=o.budget>0?o.budget:500,level=o.level,R=o.reach>0?o.reach:1.4;let calls=0;const LIM={};
  const cache=new Map(),seg=(p,q)=>{const k=p[0].toFixed(3)+','+p[1].toFixed(3)+'>'+q[0].toFixed(3)+','+q[1].toFixed(3);if(cache.has(k))return cache.get(k);if(++calls>budget)throw LIM;const r=!!safe([p[0],p[1]],[q[0],q[1]],level);cache.set(k,r);return r;};
  const A=[a[0],a[1]],B=[b[0],b[1]];
  const attempt=step=>{
   const [l,z,r,f]=rect,nodes=[],okn=new Map();
   for(let x=l+step/2;x<=r-step/2+1e-9;x+=step)for(let y=z+step/2;y<=f-step/2+1e-9;y+=step)nodes.push([+x.toFixed(3),+y.toFixed(3)]);
   const good=i=>{if(!okn.has(i))okn.set(i,seg(nodes[i],nodes[i]));return okn.get(i);},dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
   // uzly: 0..n-1 mřížka, n = start, n+1 = cíl
   const n=nodes.length,P=i=>i===n?A:i===n+1?B:nodes[i],g=new Map([[n,0]]),from=new Map(),done=new Set(),open=[n];
   const nbr=i=>{const out=[];if(i===n){for(let j=0;j<n;j++)if(dist(A,nodes[j])<=R)out.push(j);}else{for(let j=0;j<n;j++)if(j!==i&&dist(nodes[i],nodes[j])<=step*1.5)out.push(j);if(dist(nodes[i],B)<=R)out.push(n+1);}return out;};
   while(open.length){let bi=0;for(let k=1;k<open.length;k++){const fk=g.get(open[k])+dist(P(open[k]),B),fb=g.get(open[bi])+dist(P(open[bi]),B);if(fk<fb-1e-9||(Math.abs(fk-fb)<=1e-9&&open[k]<open[bi]))bi=k;}
    const cur=open.splice(bi,1)[0];if(cur===n+1)break;if(done.has(cur))continue;done.add(cur);
    for(const j of nbr(cur)){if(done.has(j))continue;if(j<n&&!good(j))continue;if(!seg(P(cur),P(j)))continue;const ng=g.get(cur)+dist(P(cur),P(j));if(!g.has(j)||ng<g.get(j)-1e-9){g.set(j,ng);from.set(j,cur);if(!open.includes(j))open.push(j);}}}
   if(!from.has(n+1))return null;
   let pts=[],c=n+1;while(c!==n){pts.unshift(P(c));c=from.get(c);}pts.unshift(A);
   // zkrácení: nejdál dosažitelný bod z aktuálního
   const out=[];let i=0;while(i<pts.length-1){let j=pts.length-1;while(j>i+1&&!seg(pts[i],pts[j]))j--;out.push(pts[j]);i=j;}
   return out;
  };
  try{if(seg(A,B))return [B];return attempt(step0)||(o.refine===false?null:attempt(step0*.55));}catch(e){if(e===LIM)return null;throw e;} // hrubá mřížka nemusí trefit úzkou uličku → jednou jemnější
 }
  // Záchrana z nebezpečného startu (po přesunu nábytku / načtení): člen už stojí v rezervě (.22) nebo fyzicky uvnitř překážky. Smí opustit POUZE překážky, ve kterých
 // už stojí: po jedné přímce (8 směrů v pevném pořadí), vzorkováno po .04 m, monotónně od středu každé startovní překážky (nikdy blíž), nikdy do rezervy jiného
 // nábytku/kmene, nikdy do fyzického boxu, do kterého nestál, nikdy přes hranu paluby (okrajová rezerva jen směrem dovnitř). Vrací nejbližší bezpečný cíl nebo null.
 // Bez stavu; výsledek se počítá každý tick znovu z aktuální polohy, takže po uvolnění platí opět všechny překážky.
 function escape(here,rect,boxes=[],trees=[],o={}){
  if(!valid(here)||!Array.isArray(rect)||rect.length!==4||!rect.every(Number.isFinite)||!Array.isArray(boxes)||!Array.isArray(trees))return null;
  if(safePath(here,here,rect,boxes,trees))return null;
  const M=.22,maxD=o.max>0?o.max:1.2,[x0,z0]=here,bx=boxes.filter(q=>Array.isArray(q)&&q.length===4&&q.every(Number.isFinite)),tr=trees.filter(t=>Number.isFinite(t.x)&&Number.isFinite(t.z)&&Number.isFinite(t.r));
  const inM=(q,x,z)=>x>q[0]-M&&x<q[2]+M&&z>q[1]-M&&z<q[3]+M,inRaw=(q,x,z)=>x>q[0]&&x<q[2]&&z>q[1]&&z<q[3],inset=(x,z)=>Math.min(x-rect[0],rect[2]-x,z-rect[1],rect[3]-z);
  if(inset(x0,z0)<0)return null;
  const sb=bx.filter(q=>inM(q,x0,z0)),rawIn=new Set(sb.filter(q=>inRaw(q,x0,z0))),st=tr.filter(t=>Math.hypot(x0-t.x,z0-t.z)<t.r+M),coreIn=new Set(st.filter(t=>Math.hypot(x0-t.x,z0-t.z)<t.r));
  const centers=sb.map(q=>[(q[0]+q[2])/2,(q[1]+q[3])/2]).concat(st.map(t=>[t.x,t.z])),rectBad=inset(x0,z0)<M;
  const dirs=[[1,0],[-1,0],[0,1],[0,-1],[.7071,.7071],[.7071,-.7071],[-.7071,.7071],[-.7071,-.7071]],names=['+x','-x','+z','-z','+x+z','+x-z','-x+z','-x-z'],step=.02;let best=null;
  // přesný průnik úsečky [p0, p0+dir·L] s rozšířeným AABB (slab) / kružnicí – bez vzorkování, takže nemine ani malý roh rezervy
  const hitBox=(q,m,dx,dz,L)=>{let a=0,b=L;for(const [p,d,lo,hi] of [[x0,dx,q[0]-m,q[2]+m],[z0,dz,q[1]-m,q[3]+m]]){if(Math.abs(d)<1e-12){if(p<=lo||p>=hi)return false;}else{let t1=(lo-p)/d,t2=(hi-p)/d;if(t1>t2)[t1,t2]=[t2,t1];a=Math.max(a,t1);b=Math.min(b,t2);if(a>=b-1e-9)return false;}}return b>a+1e-9;};
  const hitCircle=(cx,cz,r,dx,dz,L)=>{const tt=Math.max(0,Math.min(L,(cx-x0)*dx+(cz-z0)*dz));return Math.hypot(x0+dx*tt-cx,z0+dz*tt-cz)<r-1e-9;};
  for(let d=0;d<8;d++){const [dx,dz]=dirs[d];if(centers.some(c=>dx*(x0-c[0])+dz*(z0-c[1])<-1e-9))continue; // přímka by se přiblížila ke středu startovní překážky
   for(let l=step;l<=maxD+1e-9;l+=step){
    let bad=false;
    for(const q of bx){if(sb.includes(q)){if(!rawIn.has(q)&&hitBox(q,0,dx,dz,l)){bad=true;break;}}else if(hitBox(q,M,dx,dz,l)){bad=true;break;}}
    if(!bad)for(const t of tr){if(st.includes(t)){if(!coreIn.has(t)&&hitCircle(t.x,t.z,t.r,dx,dz,l)){bad=true;break;}}else if(hitCircle(t.x,t.z,t.r+M,dx,dz,l)){bad=true;break;}}
    if(!bad){let pin=inset(x0,z0);for(let k=.005;k<=l+1e-9;k+=.005){const i=inset(x0+dx*k,z0+dz*k);if(i<0||(!rectBad&&i<M)||(rectBad&&i<pin-1e-9)){bad=true;break;}pin=i;}}
    if(bad)break; // delší úsečka by porušení jen zopakovala
    const x=x0+dx*l,z=z0+dz*l,ex=x+dx*.02,ez=z+dz*.02;
    if(safePath([x,z],[x,z],rect,boxes,trees)&&safePath([ex,ez],[ex,ez],rect,boxes,trees)){const len=l+.02;if(!best||len<best.dist-1e-9)best={to:[x0+dx*len,z0+dz*len],dist:len,via:names[d]}; // bez zaokrouhlení: cíl musí ležet přesně na validované přímce (zaokrouhlení kdysi zkosilo úsek do rezervy cizí překážky)
    break;}}}
  return best;
 }
 const api={safePath,choose,plan,escape};if(typeof module!=='undefined')module.exports=api;else window.NpcIdle=api;
})();
