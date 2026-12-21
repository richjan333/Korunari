'use strict';
// První pevně vymezená trasa: Marta → zahrada. Zatím čistá pravidla bez herního UI a scény.
(() => {
 const LEVEL=9, A=[-5.985,4.55,-4.78],B=[1.82,3.2,-8.45],SAG=.25;
 const LENGTH=Math.hypot(B[0]-A[0],B[1]-A[1],B[2]-A[2]),COST={prkna:Math.ceil(LENGTH/2),hrebiky:2};
 const entrance=(deck,box)=>{const p=deck==='marta'?A:deck==='garden'?B:null;if(!p||!Array.isArray(box))return false;return p[0]+.35>box[0]&&p[0]-.35<box[2]&&p[2]+.35>box[1]&&p[2]-.35<box[3];};
 function blocksBeam(from,to){const dx=to[0]-from[0],dy=to[1]-from[1],dz=to[2]-from[2],len=dx*dx+dy*dy+dz*dz;
  for(let i=0;i<=64;i++){const t=i/64,x=A[0]+(B[0]-A[0])*t,y=A[1]+(B[1]-A[1])*t-SAG*Math.sin(Math.PI*t)+.85,z=A[2]+(B[2]-A[2])*t;
   const u=len?Math.max(0,Math.min(1,((x-from[0])*dx+(y-from[1])*dy+(z-from[2])*dz)/len)):0;
   if(Math.hypot(x-from[0]-u*dx,y-from[1]-u*dy,z-from[2]-u*dz)<1.1)return true;}
  return false;}
 function check(s,cmd){
  if(!s?.d2||!s.inv)return {ok:false,reason:'Hra není připravená.'};
  const existing=s.d2.longBridge;
  if(cmd?.op==='remove'){
   if(!existing)return {ok:false,reason:'Lávka nestojí.'};
   if(s.level===LEVEL||s.upperClimb?.wing===LEVEL||s.bridgeWalk?.id==='long')return {ok:false,reason:'Na lávce je hráč.'};
   const R=typeof module!=='undefined'?require('./npc-bridge-routes.js'):window.NpcBridgeRoutes;
   if(R?.occupied(s).includes('long'))return {ok:false,reason:'Po lávce právě někdo jde.'};
   if(!Number.isInteger(existing.prkna)||existing.prkna!==COST.prkna)return {ok:false,reason:'Poškozené údaje lávky.'};
   return {ok:true,refund:Math.floor(existing.prkna/2)};
  }
  if(cmd?.op!=='build')return {ok:false,reason:'Neznámá úprava.'};
  if(s.d2.expedition)return {ok:false,reason:'Tuto lávku zatím nelze kombinovat s lanovou výpravou.'};
  if(existing)return {ok:false,reason:'Lávka už stojí.'};
  if(!s.d2.deck2||!s.d2.bridgeEast)return {ok:false,reason:'Nejprve zpřístupni Martinu a pěstební plošinu.'};
  const C=typeof module!=='undefined'?require('./campaign.js'):window.Campaign;
  if(['marta','garden'].some(deck=>C.furnitureView(s,deck).some(f=>(f.aabbs||[f.aabb]).some(box=>entrance(deck,box)))))return {ok:false,reason:'Vstup blokuje nábytek. Nejdřív ho přesuň.'};
  const sp=typeof module!=='undefined'?require('./spans.js'):window.Spans;if(sp?.view&&sp.view(s).some(v=>blocksBeam([v.from[0],v.from[1]+.85,v.from[2]],[v.to[0],v.to[1]+.85,v.to[2]])))return {ok:false,reason:'Trasu lávky blokuje jiná lávka. Nejdřív ji rozeber.'};
  const beams=typeof module!=='undefined'?require('./beams.js'):window.Beams;if(beams?.view(s).some(b=>blocksBeam(b.from,b.to)))return {ok:false,reason:'Trasu lávky blokuje trám. Nejdřív ho přesuň.'};
  if(!Number.isInteger(s.inv.prkna)||!Number.isInteger(s.inv.hrebiky)||s.inv.prkna<COST.prkna||s.inv.hrebiky<COST.hrebiky)return {ok:false,reason:`Potřebuješ ${COST.prkna} prken a ${COST.hrebiky} hřebíky.`};
  return {ok:true,length:LENGTH,cost:{...COST}};
 }
 function apply(s,cmd){const r=check(s,cmd);if(!r.ok)return r;if(cmd.op==='remove'){s.inv.prkna+=r.refund;s.d2.longBridge=null;return r;}s.inv.prkna-=COST.prkna;s.inv.hrebiky-=COST.hrebiky;s.d2.longBridge={version:1,prkna:COST.prkna};return r;}
 function migrate(s){const d=s?.d2;if(!d)return;const v=d.longBridge,valid=!!v&&v.version===1&&v.prkna===COST.prkna&&!!d.deck2&&!!d.bridgeEast;if(v&&!valid)d.longBridge=null;
  if(!valid&&(s.level===LEVEL||s.upperClimb?.wing===LEVEL)){const u=s.upperClimb,t=Number.isFinite(u?.t)?Math.max(0,Math.min(1,u.t)):0,forward=u?.down?1-t:t,toGarden=!!d.bridgeEast&&(forward>.5||!d.deck2);s.upperClimb=null;if(toGarden){s.level=6;[s.x,s.y,s.z]=B;}else if(d.deck2){s.level=2;[s.x,s.y,s.z]=A;}else{const BL=typeof module!=='undefined'?require('./base-layout.js'):window.BaseLayout;s.level=1;[s.x,s.y,s.z]=BL.decks.marta.ladder[0];}}}
 const api={LEVEL,A,B,SAG,LENGTH,COST,entrance,blocksBeam,check,apply,migrate};if(typeof module!=='undefined')module.exports=api;else window.LongBridge=api;
})();
