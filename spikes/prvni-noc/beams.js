'use strict';
// Trámy mezi pevnými kotvami na kmenech – první řez trámového editoru. Čistá pravidla (bez scény).
// Trám NENÍ pochozí plošina: nemá kolize, nenese hráče ani nábytek; podlaha, zábradlí a střecha jsou další etapa. Žádné výpočty nosnosti.
(() => {
 const isNode=typeof module!=='undefined';const BL=isNode?require('./base-layout.js'):window.BaseLayout,TR=isNode?require('./tree-registry.js'):window.TreeRegistry;
 const MAX_LEN=8,MIN_LEN=1.5,CLEAR=.8,MAX_BEAMS=8,UNLOCK_DAY=4,SAMPLES=24;
 const NOTE='Trám zatím není pochozí plošina: jen pevná nosná konstrukce mezi stromy. Podlaha, zábradlí a střecha přijdou v další etapě.';
 // Kotvy na kmenech jsou definované v trees.js (jediný zdroj kotev; polohy beze změny proti dřívějšímu seznamu DEFS).
 // tree = osa kmene [x,z], pos = svorka; need/and = příznaky plošin (lávek), bez nich kotva není k dispozici.
 const Tr=isNode?require('./trees.js'):window.Trees;
 const D=BL.decks;
 const DEFS=Tr.anchors('beam').map(x=>({id:x.id,name:x.name,tree:x.at,pos:x.pos,need:x.need,and:x.and}));
 const open=s=>(s?.day|0)>=UNLOCK_DAY&&!!s?.d2;
 function anchors(s){if(!open(s))return [];return DEFS.filter(x=>(!x.need||s.d2[x.need])&&(!x.and||s.d2[x.and])).map(x=>({id:x.id,kind:'anchor',label:x.name,tree:[...x.tree],pos:[...x.pos]}));}
 const beams=s=>Array.isArray(s.d2?.beams)?s.d2.beams:[];
 const dist3=(p,a,b)=>{const ab=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],ap=[p[0]-a[0],p[1]-a[1],p[2]-a[2]],L=ab[0]**2+ab[1]**2+ab[2]**2;let t=L?(ap[0]*ab[0]+ap[1]*ab[1]+ap[2]*ab[2])/L:0;t=Math.max(0,Math.min(1,t));return Math.hypot(p[0]-a[0]-ab[0]*t,p[1]-a[1]-ab[1]*t,p[2]-a[2]-ab[2]*t);};
 const floors=s=>Array.isArray(s.d2?.floors)?s.d2.floors:[];
 // Podlaha (floors.js) je pochozí: jiný trám jí nesmí vést v chodné výšce (hlava 1,9 m nad ní). Geometrie je uložená přímo v záznamu podlahy.
 function floorBlock(s,pts){for(const f of floors(s)){if(!f||!Array.isArray(f.a)||!Array.isArray(f.b)||!Number.isFinite(f.y))continue;const dx=f.b[0]-f.a[0],dz=f.b[1]-f.a[1],L=Math.hypot(dx,dz)||1,ex=dx/L,ez=dz/L;
   for(const p of pts){const u=(p[0]-f.a[0])*ex+(p[2]-f.a[1])*ez,v=-(p[0]-f.a[0])*ez+(p[2]-f.a[1])*ex;if(u>-.2&&u<L+.2&&Math.abs(v)<(f.w||1)/2+.2&&p[1]>f.y-.05&&p[1]<f.y+1.9)return 'Trám by vedl přes pochozí podlahu v chodné výšce – překážel by v průchodu.';}}return null;}
 // Lávka z editoru (spans.js) je pochozí koridor: trám jí nesmí vést blízko (stejné měřítko jako u lávky k zahradě).
 function blockedBySpan(s,pts){const SP=isNode?require('./spans.js'):window.Spans;if(!SP||!SP.view)return null;for(const v of SP.view(s)){const a=[v.from[0],v.from[1]+.9,v.from[2]],b=[v.to[0],v.to[1]+.9,v.to[2]];for(const p of pts)if(dist3(p,a,b)<1.2)return 'Trám by vedl příliš blízko postavené lávky ('+(v.names[0]||'').split(' – ')[0]+' ↔ '+(v.names[1]||'').split(' – ')[0]+') – zablokoval by její koridor.';}return null;}
 const ladders=s=>Object.values(D).filter(d=>d.ladder&&(!s||!d.key||s.d2[d.key]));
 function clearance(points,s){let m=Infinity;for(const d of ladders(s))for(const p of points)m=Math.min(m,dist3(p,d.ladder[0],d.ladder[1]));return m;}
 const line=(A,B)=>Array.from({length:SAMPLES+1},(_,i)=>{const t=i/SAMPLES;return [A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t,A[2]+(B[2]-A[2])*t];});
 const word={klady:['kláda','klády','klád'],hrebiky:['hřebík','hřebíky','hřebíků']},pl=(k,n)=>`${n} ${word[k][n===1?0:n<5?1:2]}`;
 const costOf=len=>({klady:Math.max(1,Math.ceil(len/2)),hrebiky:2});
 function blocked(s,A,B,pts){
  const c=clearance(pts,s);if(c<CLEAR)return `Trám by vedl příliš blízko žebříku nebo lávky (${c.toFixed(1)} m, nejméně ${CLEAR} m) – zablokoval by přístup.`;
  for(const d of Object.values(D)){if(!d.rect||(d.key&&!s.d2[d.key]))continue;const [l,b,r,f]=d.rect;
   for(const p of pts){if(p[1]<d.y-.05||p[1]>d.y+2)continue;if(Math.hypot(p[0]-A[0],p[2]-A[2])<1.1||Math.hypot(p[0]-B[0],p[2]-B[2])<1.1)continue;if(p[0]>l&&p[0]<r&&p[2]>b&&p[2]<f)return `Trám by vedl přes palubu (${d.name}) v chodné výšce – překážel by v průchodu.`;}}
  return floorBlock(s,pts)||blockedBySpan(s,pts);}
 function check(s,cmd){
  if(!s?.d2)return {ok:false,reason:'Hra není připravená.'};
  if(cmd?.op==='remove'){const b=beams(s).find(x=>x.id===cmd.id);if(!b)return {ok:false,reason:'Tento trám už neexistuje.'};
   if(floors(s).some(f=>f&&f.beam===b.id))return {ok:false,reason:'Na tomto trámu stojí podlaha – nejdřív odeber podlahu, trám ji nese.'};
   const refund={klady:b.cost.klady,hrebiky:0};return {ok:true,refund,text:`Vrátí se ${pl('klady',refund.klady)}; ${pl('hrebiky',b.cost.hrebiky)} se při rozebrání ohnou a nevrací se.`};}
  if(cmd?.op!=='build')return {ok:false,reason:'Tuto úpravu trámu nelze provést.'};
  if(s.d2.expedition)return {ok:false,reason:'Trámy zatím nelze kombinovat s lanovou výpravou.'};

  if(!open(s))return {ok:false,reason:`Trámy půjde stavět od ${UNLOCK_DAY}. dne.`};
  const all=anchors(s),A=all.find(x=>x.id===cmd.a),B=all.find(x=>x.id===cmd.b);
  if(!A||!B)return {ok:false,reason:'Vyber dvě pevné kotvy na kmenech.'};
  if(A.id===B.id)return {ok:false,reason:'Druhá kotva musí být na jiném místě.'};
  if(Math.hypot(A.tree[0]-B.tree[0],A.tree[1]-B.tree[1])<.05)return {ok:false,reason:'Obě kotvy jsou na stejném stromě – trám by nikam nevedl.'};
  const pts=line(A.pos,B.pos),len=Math.hypot(B.pos[0]-A.pos[0],B.pos[1]-A.pos[1],B.pos[2]-A.pos[2]),cost=costOf(len),res={ok:true,length:len,maxLength:MAX_LEN,cost,points:[A.pos,B.pos],a:A.id,b:B.id};
  const bad=r=>({...res,ok:false,reason:r});
  const WB=isNode?require('./west-build.js'):window.WestBuild;if(WB?.active(s)&&WB.intersects(A.pos,B.pos,1))return bad('Trám by křížil rozestavěné západní lano.');
  const U=isNode?require('./upper-build.js'):window.UpperBuild;if(U?.present(s)&&U.segmentConflict(A.pos,B.pos))return bad('Trám by křížil horní žebřík nebo jeho plošinu.');
  const FL=isNode?require('./floors.js'):window.Floors,v=FL?.active(s);if(v?.annex&&FL.annexSegment(v,A.pos,B.pos,.3,.45,1.9))return bad('Trám by křížil pochozí boční přístavbu.');
  if(beams(s).some(x=>(x.a===A.id&&x.b===B.id)||(x.a===B.id&&x.b===A.id)))return bad('Mezi těmito kotvami už trám stojí.');
  if(beams(s).length>=MAX_BEAMS)return bad(`Nejvýš ${MAX_BEAMS} trámů – nejdřív nějaký odeber (limit).`);
  if(len<MIN_LEN)return bad(`Trám by byl kratší než ${MIN_LEN} m.`);
  if(len>MAX_LEN)return bad(`Trám by byl delší než ${MAX_LEN} m (${len.toFixed(1)} m).`);
  const LB=isNode?require('./long-bridge.js'):window.LongBridge;if(s.d2.longBridge&&LB?.blocksBeam(A.pos,B.pos))return bad('Trám by vedl přes pochozí lávku k zahradě.');
  // Pevné kmeny mýtiny nejsou pouhá dekorace: trám jimi nesmí procházet.
  const dx=B.pos[0]-A.pos[0],dz=B.pos[2]-A.pos[2],span=dx*dx+dz*dz;
  for(const t of TR.fixed()){if(Math.hypot(t.x-A.tree[0],t.z-A.tree[1])<.1||Math.hypot(t.x-B.tree[0],t.z-B.tree[1])<.1)continue;
   const u=span?((t.x-A.pos[0])*dx+(t.z-A.pos[2])*dz)/span:0;
   if(u>0&&u<1&&Math.hypot(t.x-A.pos[0]-u*dx,t.z-A.pos[2]-u*dz)<.5)return bad('Trám by procházel jiným kmenem. Zvol jinou trasu.');}
  const bl=blocked(s,A.pos,B.pos,pts);if(bl)return bad(bl);
  const miss=[];for(const k of ['klady','hrebiky']){const have=s.inv?.[k]||0;if(have<cost[k])miss.push(pl(k,cost[k]-have));}
  if(miss.length)return bad(`Chybí ${miss.join(' a ')} (potřeba ${pl('klady',cost.klady)} a ${pl('hrebiky',cost.hrebiky)}).`);
  return res;}
 function apply(s,cmd){const r=check(s,cmd);if(!r.ok)return r;const d=s.d2;
  if(cmd.op==='remove'){const b=d.beams.find(x=>x.id===cmd.id);d.beams=d.beams.filter(x=>x!==b);s.inv.klady=(s.inv.klady||0)+r.refund.klady;return r;}
  for(const k of ['klady','hrebiky'])s.inv[k]-=r.cost[k];d.beamSerial=(d.beamSerial|0)+1;(d.beams||=[]).push({id:'t'+d.beamSerial,a:cmd.a,b:cmd.b,len:+r.length.toFixed(2),cost:{...r.cost}});return {...r,id:'t'+d.beamSerial};}
 function view(s){const m=Object.fromEntries(anchors(s).map(x=>[x.id,x.pos]));return beams(s).filter(b=>m[b.a]&&m[b.b]).map(b=>({id:b.id,from:m[b.a],to:m[b.b],len:b.len,a:b.a,b:b.b}));}
 // Migrace: nic nepřepisuje; poškozené/duplicitní spoje pryč, osiřelý trám (kotva zmizela) vrátí klády jednou.
 function migrate(s){const d=s?.d2;if(!d)return;const raw=Array.isArray(d.beams)?d.beams:[],have=new Set(DEFS.filter(x=>(!x.need||d[x.need])&&(!x.and||d[x.and])).map(x=>x.id)),seen=new Set(),pairs=new Set(),keep=[];let refund=0;
  const fin=v=>Number.isFinite(v)&&v>=0;
  for(const b of raw){if(!b||typeof b!=='object'||typeof b.id!=='string'||typeof b.a!=='string'||typeof b.b!=='string'||b.a===b.b)continue;
   if(seen.has(b.id))continue;const cost=b.cost&&fin(b.cost.klady)&&fin(b.cost.hrebiky)?{klady:Math.floor(b.cost.klady),hrebiky:Math.floor(b.cost.hrebiky)}:null,len=+b.len;
   if(!cost||!fin(len)||len<=0)continue;seen.add(b.id);
   const key=[b.a,b.b].sort().join('|');if(pairs.has(key))continue;
   if(!have.has(b.a)||!have.has(b.b)){refund+=cost.klady;continue;}
   pairs.add(key);keep.push({id:b.id,a:b.a,b:b.b,len,cost});}
  d.beams=keep;if(refund){s.inv=s.inv||{};s.inv.klady=(s.inv.klady||0)+refund;}
  const top=Math.max(0,...keep.map(b=>+b.id.slice(1)||0));if(!Number.isInteger(d.beamSerial)||d.beamSerial<top)d.beamSerial=top;}
 const api={blockedBySpan,MAX_LEN,MIN_LEN,CLEAR,MAX_BEAMS,UNLOCK_DAY,NOTE,walkable:false,anchors,check,apply,view,migrate,clearance};
 if(isNode)module.exports=api;else window.Beams=api;
})();
