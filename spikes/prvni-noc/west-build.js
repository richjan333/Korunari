'use strict';
// Postupná stavba na původní západní trase. Hotové historické bridgeWest se nemění.
(()=>{
 const node=typeof module!=='undefined',BL=node?require('./base-layout.js'):window.BaseLayout,TR=node?require('./tree-registry.js'):window.TreeRegistry;
 const D=BL.decks.west,A=D.ladder[0],B=D.ladder[1],SOURCE='workshop:west',TREE='mid:0',DECK_COST=4,BRIDGE_COST=4;
 const valid=x=>x==null||!!(x&&typeof x==='object'&&!Array.isArray(x)&&x.rope===true&&typeof x.deck==='boolean');
 const active=s=>!!(valid(s?.d2?.westBuild)&&s?.d2?.westBuild?.rope&&!s.d2.bridgeWest);
 const points=()=>Array.from({length:33},(_,i)=>{const t=i/32;return [A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t-D.sag*Math.sin(Math.PI*t),A[2]+(B[2]-A[2])*t];});
 function distance(p,a,b){const v=b.map((x,i)=>x-a[i]),den=v.reduce((q,x)=>q+x*x,0),t=den?Math.max(0,Math.min(1,v.reduce((q,x,i)=>q+x*(p[i]-a[i]),0)/den)):0;return Math.hypot(...p.map((x,i)=>x-a[i]-t*v[i]));}
 // Společná geometrická rezerva trasy; nepřekáží vzdáleným stavbám.
 function intersects(a,b,clearance=1){return Array.isArray(a)&&Array.isArray(b)&&points().some(p=>distance([p[0],p[1]+.9,p[2]],a,b)<clearance);}
 function place(s,source,tree,trees){if(s?.d2?.freePlatforms)return {ok:false,reason:'Novou plošinu založ v návrháři plošin.'};const d=s?.d2;if(!d||!s.inv||s.day<3||s.level!==1||s.bridgeWalk||d.bridgeWest||d.westBuild)return {ok:false,reason:'Lano lze připravit z dílny k dosud nepostavené západní plošině.'};
  if(!d.deck2)return {ok:false,reason:'Nejdřív dokonči Martinu plošinu.'};
  if(source!==SOURCE||tree!==TREE)return {ok:false,reason:'Vyber západní hranu dílny a západní smrk.'};
  if(Math.hypot(s.x-A[0],s.z-A[2])>1.25||Math.abs(s.y-A[1])>.35)return {ok:false,reason:'Dojdi k západnímu okraji dílny.'};
  if(!Number.isSafeInteger(s.inv.prkna)||s.inv.prkna<DECK_COST)return {ok:false,reason:'Na cestu si vezmi alespoň 4 prkna na plošinu.'};
  const target=TR.fixed().find(t=>t.id===TREE);if(!target||Math.hypot(target.x-D.tree[0],target.z-D.tree[1])>.03)return {ok:false,reason:'Cílový kmen nebyl nalezen.'};
  const others=trees||TR.fixed();for(const t of others){if(!Number.isFinite(t.x)||!Number.isFinite(t.z)||Math.hypot(t.x-target.x,t.z-target.z)<.55||Math.hypot(t.x-BL.decks.workshop.tree[0],t.z-BL.decks.workshop.tree[1])<.7)continue;
   if(points().some(p=>Math.hypot(p[0]-t.x,p[2]-t.z)<(t.r||.4)+.23))return {ok:false,reason:'V trase lana překáží jiný kmen.'};}
  const SP=node?require('./spans.js'):window.Spans,BM=node?require('./beams.js'):window.Beams,FL=node?require('./floors.js'):window.Floors;
  for(const x of SP?.view(s)||[])if(intersects([x.from[0],x.from[1]+.9,x.from[2]],[x.to[0],x.to[1]+.9,x.to[2]],1))return {ok:false,reason:'V trase lana překáží jiná lávka.'};
  for(const x of BM?.view(s)||[])if(intersects(x.from,x.to,1))return {ok:false,reason:'V trase lana překáží trám.'};
  const f=FL?.active(s);if(f&&points().some(p=>Math.abs(p[1]-f.y)<1.9&&f.contains(p[0],p[2],-.4)))return {ok:false,reason:'V trase lana překáží podlaha.'};
  d.westBuild={rope:true,deck:false};return {ok:true};}
 function preview(s,source,tree,trees){const c={...s,inv:{...s.inv},d2:{...s.d2}};return place(c,source,tree,trees);}
 function buildDeck(s){const x=s?.d2?.westBuild,w=s?.bridgeWalk;if(!active(s)||x.deck||w?.id!=='deck:west'||w.t<.97||!Number.isSafeInteger(s.inv?.prkna)||s.inv.prkna<DECK_COST)return {ok:false,reason:'Plošinu postavíš na konci lana se 4 prkny v batohu.'};s.inv.prkna-=DECK_COST;x.deck=true;return {ok:true};}
 function finish(s){const x=s?.d2?.westBuild,w=s?.bridgeWalk,atRope=w?.id==='deck:west'&&w.t>=.97,atDeck=s.level===5&&!w&&Math.hypot(s.x-B[0],s.z-B[2])<.85&&Math.abs(s.y-B[1])<.35;if(!active(s)||!x.deck||!(atRope||atDeck)||!Number.isSafeInteger(s.inv?.prkna)||s.inv.prkna<BRIDGE_COST)return {ok:false,reason:'Lávku postavíš u západního konce lana ze 4 prken.'};s.inv.prkna-=BRIDGE_COST;s.d2.bridgeWest=true;return {ok:true};}
 function migrate(s){const d=s?.d2;if(!d)return s;if(!valid(d.westBuild)||(d.bridgeWest&&d.westBuild&&!d.westBuild.deck))throw Error('Poškozená západní stavba.');return s;}
 const api={SOURCE,TREE,DECK_COST,BRIDGE_COST,A,B,valid,active,points,intersects,place,preview,buildDeck,finish,migrate};if(node)module.exports=api;else window.WestBuild=api;
})();
