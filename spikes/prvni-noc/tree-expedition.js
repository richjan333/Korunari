'use strict';
// Omezená výprava: dvě vybrané hrany existující vzdálené plošiny a čtyři skutečné stromy registru.
// Nejvýš dvě současné výpravy z daleké plošiny; starý záznam zůstává beze změny.
(() => {
 const node=typeof module!=='undefined',BL=node?require('./base-layout.js'):window.BaseLayout,TR=node?require('./tree-registry.js'):window.TreeRegistry,C=node?require('./campaign.js'):window.Campaign;
 const SP=node?require('./spans.js'):window.Spans;
 const LEVEL=10,DECK_COST=4,BRIDGE_COST=4,SAG=.25,R=1.2;
 const sources=[{id:'st:far:w1',label:'Daleká plošina – západní hrana',pos:[-10.53,3.3,1.535],out:[-1,0]},{id:'st:far:n1',label:'Daleká plošina – severní hrana',pos:[-10.44,3.3,1.27],out:[0,-1]}];
 const targets=['mid:11','mid:8','mid:4','mid:7'].map(id=>TR.fixed().find(t=>t.id===id));
 const validRecord=e=>!!(e&&typeof e==='object'&&!Array.isArray(e)&&sources.some(v=>v.id===e.source)&&targets.some(v=>v.id===e.tree)&&typeof e.built==='boolean'&&typeof e.bridge==='boolean'&&(!e.bridge||e.built));
 const valid=e=>e==null||!!(validRecord(e)&&(e.id==null||e.id==='expedition'));
 const SECOND_ID='expedition:2',SECOND_LEVEL=12;
 const validSecond=e=>e==null||!!(validRecord(e)&&e.id===SECOND_ID);
 const get=s=>valid(s?.d2?.expedition)?s?.d2?.expedition:null;
 function geometry(s,e,id,level){if(!e||!s.d2.bridgeWest||!s.d2.bridgeFar)return null;const source=sources.find(x=>x.id===e.source),tree=targets.find(x=>x.id===e.tree);if(!source||!tree)return null;const a=source.pos,dx=a[0]-tree.x,dz=a[2]-tree.z,L=Math.hypot(dx,dz),b=[tree.x+dx/L,3.3,tree.z+dz/L];return {id,source,tree,from:a.slice(),to:b,sag:SAG,level,parent:7,rect:[tree.x-R,tree.z-R,tree.x+R,tree.z+R],built:e.built,bridge:e.bridge};}
 const view=s=>geometry(s,get(s),'expedition',LEVEL);
 const viewSecond=s=>geometry(s,validSecond(s?.d2?.expeditionSecond)?s?.d2?.expeditionSecond:null,SECOND_ID,SECOND_LEVEL);
 const viewAll=s=>[view(s),viewSecond(s)].filter(Boolean);
 // Desky i průchod kolem kmene mají společnou geometrii: otvor je menší než kolize.
 const HOLE_RADIUS=.56,PLAYER_RADIUS=.62;
 function boardRects(v){const [l,b,r,f]=v.rect,n=60,d=(f-b)/n,out=[];for(let i=0;i<n;i++){const lo=b+i*d,hi=b+(i+1)*d,nearest=Math.max(0,lo-v.tree.z,v.tree.z-hi),half=nearest<HOLE_RADIUS?Math.sqrt(HOLE_RADIUS**2-nearest**2):0;if(half){out.push([l,lo,v.tree.x-half,hi],[v.tree.x+half,lo,r,hi]);}else out.push([l,lo,r,hi]);}return out;}
 function walk(v,x,z,dx,dz){const [l,b,r,f]=v.rect,clamp=(n,a,c)=>Math.max(a,Math.min(c,n)),tx=clamp(x+dx,l+.08,r-.08),tz=clamp(z+dz,b+.08,f-.08),n=Math.max(1,Math.ceil(Math.hypot(tx-x,tz-z)/.08)),sx=(tx-x)/n,sz=(tz-z)/n;for(let i=0;i<n;i++){let px=x+sx,pz=z+sz,ax=px-v.tree.x,az=pz-v.tree.z,len=Math.hypot(ax,az);if(len<PLAYER_RADIUS){if(len<1e-9){ax=x-v.tree.x;az=z-v.tree.z;len=Math.hypot(ax,az);if(!len){ax=1;az=0;len=1;}}px=v.tree.x+ax/len*PLAYER_RADIUS;pz=v.tree.z+az/len*PLAYER_RADIUS;}x=clamp(px,l+.08,r-.08);z=clamp(pz,b+.08,f-.08);}return [x,z];}
 // Před jakoukoli migrací kontroluj vztah spoje, patra a polohy; staré ID „expedition“ zůstává stejné.
 function validPlayer(s){const w=s?.bridgeWalk,ex=w?.id==='expedition'||w?.id===SECOND_ID,isDeck=s?.level===LEVEL||s?.level===SECOND_LEVEL;if(!ex&&!isDeck)return true;const v=ex?(w.id==='expedition'?view(s):viewSecond(s)):viewAll(s).find(q=>q.level===s.level);if(!v)return false;if(w){if(!ex||!Number.isFinite(w.t)||w.t<0||w.t>1||!Number.isFinite(w.side)||Math.abs(w.side)>.17||![v.parent,v.level].includes(s.level))return false;if(s.level===v.level&&!v.built)return false;return true;}if(!v.built||![s.x,s.y,s.z].every(Number.isFinite))return false;const [l,b,r,f]=v.rect;return s.x>=l-.001&&s.x<=r+.001&&s.z>=b-.001&&s.z<=f+.001&&Math.abs(s.y-v.to[1])<=.35;}
 const conflict=d=>!!(d.longBridge||(d.beams||[]).length||(d.floors||[]).length||(d.spans||[]).length);
 function place(s,source,tree,trees){const d=s?.d2;if(!d||!s.inv||s.day<4||s.level!==7||!d.bridgeWest||!d.bridgeFar)return {ok:false,reason:'Lano lze připravit od 4. dne na postavené daleké plošině.'};
  if(d.expedition)return {ok:false,reason:'Jednu výpravu už máš.'};if(conflict(d))return {ok:false,reason:'Kvůli bezpečnosti zatím nelze lano kombinovat s vlastními trámy, podlahami ani dalšími lávkami z editoru.'};
  const A=sources.find(v=>v.id===source),T=targets.find(v=>v.id===tree),station=SP.stations(s).find(x=>x.id===source);
  if(!A||!T||!station||station.blocked||station.used||Math.hypot(station.pos[0]-A.pos[0],station.pos[2]-A.pos[2])>.01)return {ok:false,reason:'Nástup nebo strom není dostupný; uvolni vybranou hranu.'};
  if(!Number.isSafeInteger(s.inv.prkna)||s.inv.prkna<DECK_COST)return {ok:false,reason:'Před výpravou měj u sebe alespoň 4 prkna na plošinu.'};
  const dx=T.x-A.pos[0],dz=T.z-A.pos[2],len=Math.hypot(dx,dz);if((dx*A.out[0]+dz*A.out[1])/len<.2)return {ok:false,reason:'Z této hrany by lano vedlo přes plošinu. Vyber jinou hranu nebo strom.'};
  const end=[T.x-dx/len,T.z-dz/len];for(const t of trees||TR.fixed()){if(!Number.isFinite(t.x)||!Number.isFinite(t.z)||Math.hypot(t.x-T.x,t.z-T.z)<.5)continue;
   if(Math.abs(t.x-T.x)<R+.55&&Math.abs(t.z-T.z)<R+.55)return {ok:false,reason:'U cílového stromu překáží další kmen.'};
   const ux=end[0]-A.pos[0],uz=end[1]-A.pos[2],u=Math.max(0,Math.min(1,((t.x-A.pos[0])*ux+(t.z-A.pos[2])*uz)/(ux*ux+uz*uz)));if(Math.hypot(t.x-A.pos[0]-u*ux,t.z-A.pos[2]-u*uz)<Math.max(.4,t.r||0)+.35)return {ok:false,reason:'V trase lana stojí jiný kmen.'};}
  d.expedition={id:'expedition',source,tree,built:false,bridge:false};return {ok:true};}
 function preview(s,source,tree,trees){const copy={...s,inv:{...s.inv},d2:{...s.d2}},r=place(copy,source,tree,trees);return r.ok?{...r,route:view(copy)}:r;}
 function placeSecond(s,source,tree,trees){const first=get(s),d=s?.d2;if(!first?.built||!first.bridge||d.expeditionSecond||source===first.source||tree===first.tree)return {ok:false,reason:'Druhá výprava vyžaduje dokončenou první a jiný nástup i strom.'};
  if(!((source==='st:far:w1'&&tree==='mid:11')||(source==='st:far:n1'&&['mid:4','mid:7','mid:8'].includes(tree))))return {ok:false,reason:'Tato dvojice nástupu a stromu není pro souběh ověřená.'};
  const c={...s,inv:{...s.inv},d2:{...d,expedition:null,expeditionSecond:null}},r=place(c,source,tree,trees);if(!r.ok)return r;const firstView=view(s),secondView=geometry(c,c.d2.expedition,SECOND_ID,SECOND_LEVEL);
  if(Math.abs(firstView.tree.x-secondView.tree.x)<2*R+.4&&Math.abs(firstView.tree.z-secondView.tree.z)<2*R+.4)return {ok:false,reason:'Plošiny by se překrývaly.'};
  const samples=v=>Array.from({length:33},(_,i)=>{const t=i/32;return [v.from[0]+(v.to[0]-v.from[0])*t,v.from[2]+(v.to[2]-v.from[2])*t];}).filter(p=>Math.hypot(p[0]-v.from[0],p[1]-v.from[2])>1.2);
  if(samples(firstView).some(p=>samples(secondView).some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<.7)))return {ok:false,reason:'Trasy výprav by se křížily.'};
  d.expeditionSecond={id:SECOND_ID,source,tree,built:false,bridge:false};return {ok:true};}
 function previewSecond(s,source,tree,trees){const c={...s,inv:{...s.inv},d2:{...s.d2}},r=placeSecond(c,source,tree,trees);return r.ok?{...r,route:viewSecond(c)}:r;}
 function buildDeck(s,id='expedition'){const e=id==='expedition'?get(s):id===SECOND_ID&&validSecond(s?.d2?.expeditionSecond)?s.d2.expeditionSecond:null;if(!e||e.built||s.bridgeWalk?.id!==id||s.bridgeWalk.t<.97||!Number.isSafeInteger(s.inv.prkna)||s.inv.prkna<DECK_COST)return {ok:false,reason:'Pro stavbu musíš být na konci lana a mít u sebe 4 prkna.'};s.inv.prkna-=DECK_COST;e.built=true;return {ok:true};}
 function upgrade(s,id='expedition'){const v=id==='expedition'?view(s):id===SECOND_ID?viewSecond(s):null,e=id==='expedition'?get(s):id===SECOND_ID&&validSecond(s?.d2?.expeditionSecond)?s.d2.expeditionSecond:null,atRope=s.bridgeWalk?.id===id&&s.bridgeWalk.t>=.97,atDeck=v&&s.level===v.level&&!s.bridgeWalk&&Math.hypot(s.x-v.to[0],s.z-v.to[2])<=.8&&Math.abs(s.y-v.to[1])<=.35;if(!e?.built||e.bridge||!(atDeck||atRope)||!Number.isSafeInteger(s.inv.prkna)||s.inv.prkna<BRIDGE_COST)return {ok:false,reason:'Lávku postavíš u konce lana na nové plošině ze 4 prken.'};s.inv.prkna-=BRIDGE_COST;e.bridge=true;return {ok:true};}
 function occupied(s,id,level){const people=[s?.d2?.marta,...(s?.d2?.community?.members||[])].filter(Boolean);return people.some(m=>(m.here!==false&&m.level===level)||m.bridge?.id===id||m.bridgeWalk?.id===id);}
 function remove(s){const e=get(s),n=s?.inv?.prkna;if(!e||s.d2.expeditionSecond||occupied(s,'expedition',LEVEL)||s.level!==7||s.bridgeWalk||!Number.isSafeInteger(n)||!Number.isSafeInteger(n+(e.built?2:0)+(e.bridge?2:0)))return {ok:false,reason:'Nejdřív rozeber druhou výpravu; rozebírat lze jen bezpečně z daleké plošiny.'};const refund=(e.built?2:0)+(e.bridge?2:0);s.inv.prkna+=refund;s.d2.expedition=null;return {ok:true,refund};}
 function removeSecond(s){const e=s?.d2?.expeditionSecond,n=s?.inv?.prkna;if(!e||!validSecond(e)||occupied(s,SECOND_ID,SECOND_LEVEL)||s.level!==7||s.bridgeWalk||!Number.isSafeInteger(n)||n<0||!Number.isSafeInteger(n+(e.built?2:0)+(e.bridge?2:0)))return {ok:false,reason:'Druhou výpravu lze rozebrat jen z daleké plošiny, mimo spoj a plošiny.'};const refund=(e.built?2:0)+(e.bridge?2:0);s.inv.prkna+=refund;s.d2.expeditionSecond=null;return {ok:true,refund};}
 function migrate(s,trees){const e=s?.d2?.expedition,second=s?.d2?.expeditionSecond;if(!validSecond(second)||(!e&&second)||(s?.level===SECOND_LEVEL&&!second?.built)||(s?.bridgeWalk?.id===SECOND_ID&&!second))throw new Error('Poškozená druhá výprava.');if(e==null)return s;if(!valid(e)||!s.d2.bridgeWest||!s.d2.bridgeFar||conflict(s.d2))throw new Error('Poškozená nebo konfliktní výprava ke stromu.');const copy={...s,day:Math.max(4,s.day),level:7,inv:{...s.inv,prkna:DECK_COST},d2:{...s.d2,expedition:null,expeditionSecond:null}};if(!place(copy,e.source,e.tree,trees).ok)throw new Error('Uložená trasa lana není bezpečná.');if(second){copy.d2.expedition={...e};if(!placeSecond(copy,second.source,second.tree,trees).ok)throw new Error('Uložené výpravy nejsou bezpečné.');}if(e.id==null)s.d2.expedition={...e,id:'expedition'};return s;}
 C.setPinExtra((s,id)=>{const v=view(s);return v&&id==='far'?[{id:'ropeStart',at:[v.from[0],v.from[2]],size:[.7,.7],path:true}]:[];});
 C.setPinExtra((s,id)=>{const v=viewSecond(s);return v&&id==='far'?[{id:'ropeStart2',at:[v.from[0],v.from[2]],size:[.7,.7],path:true}]:[];});
 const api={LEVEL,SECOND_LEVEL,SECOND_ID,DECK_COST,BRIDGE_COST,SAG,R,HOLE_RADIUS,PLAYER_RADIUS,sources,targets,valid,validSecond,validPlayer,boardRects,walk,view,viewSecond,viewAll,place,placeSecond,preview,previewSecond,buildDeck,upgrade,remove,removeSecond,migrate};if(node)module.exports=api;else window.TreeExpedition=api;
})();
