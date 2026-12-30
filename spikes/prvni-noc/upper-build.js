'use strict';
// Omezené nové patro na témže hlavním smrku: žebřík, řízené lezení, potom plošina.
(()=>{const node=typeof module!=='undefined',BL=node?require('./base-layout.js'):window.BaseLayout,C=node?require('./campaign.js'):window.Campaign;
 const LEVEL=11,PARENT=4,LADDER_COST=2,DECK_COST=4,base=BL.decks.player,RECT=base.rect.slice(),TREE=base.tree.slice(),A=[-2,base.y,-4.43],B=[-2,base.y+1.8,-4.43];
 const valid=x=>x==null||!!(x&&typeof x==='object'&&!Array.isArray(x)&&x.ladder===true&&typeof x.deck==='boolean');
 const validWalk=w=>w==null||!!(w&&typeof w==='object'&&!Array.isArray(w)&&Number.isFinite(w.t)&&w.t>=0&&w.t<=1);
 const present=s=>!!(s?.d2?.playerDeck&&valid(s.d2.upperBuild)&&s.d2.upperBuild?.ladder);
 const at=(s,p,r)=>[s.x,s.y,s.z].every(Number.isFinite)&&Math.hypot(s.x-p[0],s.z-p[2])<r&&Math.abs(s.y-p[1])<.3;
 const pos=t=>[A[0],A[1]+(B[1]-A[1])*t,A[2]];
 const outline=()=>{const [l,b,r,f]=RECT,y=B[1],p=[[l,y,b],[r,y,b],[r,y,f],[l,y,f]];return p.map((a,i)=>[a,p[(i+1)%p.length]]);};
 const pointConflict=p=>{const [l,b,r,f]=RECT;return p[0]>l-.3&&p[0]<r+.3&&p[2]>b-.3&&p[2]<f+.3&&p[1]>B[1]-.3&&p[1]<B[1]+2.0||Math.hypot(p[0]-A[0],p[2]-A[2])<.55&&p[1]>A[1]-.3&&p[1]<B[1]+1.5;};
 const segmentConflict=(a,b)=>Array.from({length:65},(_,i)=>a.map((v,k)=>v+(b[k]-v)*i/64)).some(pointConflict);
 function place(s,source,target,trees){if(s?.d2?.freePlatforms)return {ok:false,reason:'Novou plošinu založ v návrháři plošin.'};const d=s?.d2;if(!d||!d.playerDeck||s.level!==PARENT||s.ladderWalk||s.bridgeWalk||s.upperClimb||s.climbing||s.down||d.upperBuild||source!=='player'||target!=='above')return {ok:false,reason:'Vyber existující hráčovu plošinu a patro nad ní.'};
  if(!at(s,A,1.1))return {ok:false,reason:'Dojdi k severní hraně své plošiny.'};if(d.roofs?.player)return {ok:false,reason:'Nad hráčovou plošinou stojí střecha; žebřík by jí procházel.'};
  if(!Number.isSafeInteger(s.inv?.prkna)||s.inv.prkna<LADDER_COST)return {ok:false,reason:'Na žebřík potřebuješ 2 prkna.'};
  const box=[A[0]-.35,A[2]-.35,A[0]+.35,A[2]+.35],hit=q=>box[0]<q[2]&&box[2]>q[0]&&box[1]<q[3]&&box[3]>q[1];
  if(C.pinnedView(s,'player').some(p=>hit([p.at[0]-p.size[0]/2,p.at[1]-p.size[1]/2,p.at[0]+p.size[0]/2,p.at[1]+p.size[1]/2]))||C.furnitureView(s,'player').some(x=>(x.aabbs||[x.aabb]).some(hit)))return {ok:false,reason:'Patu žebříku blokuje vybavení.'};
  if((d.furnishing?.orders||[]).some(o=>o.deck==='player'&&C.rectsOf(o).some(hit)))return {ok:false,reason:'Patu žebříku blokuje rozpracovaná objednávka.'};
  if([d.marta,...(d.community?.members||[])].some(m=>m?.level===PARENT&&Number.isFinite(m.x)&&Number.isFinite(m.z)&&Math.hypot(m.x-A[0],m.z-A[2])<.9))return {ok:false,reason:'U paty žebříku právě někdo stojí.'};
  for(const t of trees||[]){if(!Number.isFinite(t.x)||!Number.isFinite(t.z)||Math.hypot(t.x-TREE[0],t.z-TREE[1])<.8)continue;const [l,b,r,f]=RECT,dx=Math.max(l-t.x,0,t.x-r),dz=Math.max(b-t.z,0,t.z-f);if(Math.hypot(dx,dz)<(t.r||.4)+.2)return {ok:false,reason:'Novou plošinu kříží jiný kmen.'};}
  const BM=node?require('./beams.js'):window.Beams,SP=node?require('./spans.js'):window.Spans,FL=node?require('./floors.js'):window.Floors,W=node?require('./wires.js'):window.Wires;
  for(const v of [...(BM?.view(s)||[]),...(SP?.view(s)||[])])if(segmentConflict(v.from,v.to))return {ok:false,reason:'V místě žebříku nebo plošiny překáží jiná konstrukce.'};
  const f=FL?.active(s);if(f&&f.y>B[1]-2&&f.y<B[1]+2&&[[RECT[0],RECT[1]],[RECT[2],RECT[3]],[A[0],A[2]]].some(p=>f.contains(...p,-.5)))return {ok:false,reason:'V místě je jiná podlaha.'};
  if(W&&d.wires?.length){const m=Object.fromEntries(W.terminals(s).map(t=>[t.id,t.pos]));for(const w of d.wires)if(m[w.a]&&m[w.b]&&W.curve(m[w.a],m[w.b],64).points.some(pointConflict))return {ok:false,reason:'V místě vede kabel.'};}
  s.inv.prkna-=LADDER_COST;d.upperBuild={ladder:true,deck:false};return {ok:true};}
 function preview(s,source,target,trees){return place({...s,inv:{...s.inv},d2:{...s.d2}},source,target,trees);}
 function enter(s){if(!present(s)||s.ladderWalk||s.bridgeWalk||s.upperClimb)return false;if(s.level===PARENT&&at(s,A,.27)&&(!s.d2.upperBuild.deck&&(s.inv?.prkna||0)<DECK_COST))return false;if(s.level===PARENT&&at(s,A,.27))s.ladderWalk={t:0};else if(s.level===LEVEL&&s.d2.upperBuild.deck&&at(s,B,.27))s.ladderWalk={t:1};else return false;[s.x,s.y,s.z]=pos(s.ladderWalk.t);return true;}
 function move(s,amount){if(!present(s)||!validWalk(s.ladderWalk)||!s.ladderWalk||!Number.isFinite(amount))return false;const w=s.ladderWalk,t=w.t+amount/(B[1]-A[1]);if(t<0){s.level=PARENT;s.ladderWalk=null;[s.x,s.y,s.z]=A.slice();return true;}if(t>1&&s.d2.upperBuild.deck){s.level=LEVEL;s.ladderWalk=null;[s.x,s.y,s.z]=B.slice();return true;}w.t=Math.max(0,Math.min(1,t));[s.x,s.y,s.z]=pos(w.t);return true;}
 function deck(s){if(!present(s)||s.d2.upperBuild.deck||!s.ladderWalk||s.ladderWalk.t<.97||!Number.isSafeInteger(s.inv?.prkna)||s.inv.prkna<DECK_COST)return {ok:false,reason:'Plošinu postavíš nahoře na žebříku se 4 prkny.'};s.inv.prkna-=DECK_COST;s.d2.upperBuild.deck=true;return {ok:true};}
 function remove(s){if(!present(s)||s.level!==PARENT||s.ladderWalk||s.d2.upperBuild.deck||!at(s,A,.7)||!Number.isSafeInteger(s.inv?.prkna)||s.inv.prkna<0||!Number.isSafeInteger(s.inv.prkna+1))return {ok:false,reason:'Žebřík nelze odebrat pod hráčem ani pod plošinou.'};s.inv.prkna++;delete s.d2.upperBuild;return {ok:true};}
 function migrate(s){if(!s?.d2)return s;if(!valid(s.d2.upperBuild)||!validWalk(s.ladderWalk)||(s.d2.upperBuild&&(!s.d2.playerDeck||s.d2.roofs?.player))||(s.ladderWalk&&(!present(s)||s.bridgeWalk||s.upperClimb||![PARENT,LEVEL].includes(s.level)))||(s.level===LEVEL&&!s.d2.upperBuild?.deck))throw Error('Poškozené horní patro.');if(s.ladderWalk)[s.x,s.y,s.z]=pos(s.ladderWalk.t);return s;}
 C.setPinExtra((s,id)=>present(s)&&id==='player'?[{id:'upperLadder',at:[A[0],A[2]],size:[.7,.7],path:true}]:[]);
 const api={LEVEL,PARENT,LADDER_COST,DECK_COST,A,B,RECT,TREE,valid,validWalk,present,pos,outline,pointConflict,segmentConflict,place,preview,enter,move,deck,remove,migrate};if(node)module.exports=api;else window.UpperBuild=api;
})();
