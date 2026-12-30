'use strict';
// Chůze po skutečných dokončených lávkách. Stav obsahuje jen ID a polohu v koridoru;
// polohu ve světě vždy počítáme z aktuální geometrie, nikdy z nedůvěryhodných souřadnic ze savu.
(() => {
 const node=typeof module!=='undefined',BL=node?require('./base-layout.js'):window.BaseLayout,BG=node?require('./bridge-geometry.js'):window.BridgeGeometry;
 const SP=node?require('./spans.js'):window.Spans,LB=node?require('./long-bridge.js'):window.LongBridge,FL=node?require('./floors.js'):window.Floors;
 const EX=node?require('./tree-expedition.js'):window.TreeExpedition;
 const WB=node?require('./west-build.js'):window.WestBuild;
 const SIDE_LIMIT=.17,ENTRY_RADIUS=.31,ENTRY_CONE=.6,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const valid=w=>w==null||(typeof w==='object'&&!Array.isArray(w)&&typeof w.id==='string'&&Number.isFinite(w.t)&&w.t>=0&&w.t<=1&&Number.isFinite(w.side)&&Math.abs(w.side)<=SIDE_LIMIT);
 function bridges(s){const d=s?.d2;if(!d)return [];const out=[];
  const built=lv=>{if(lv===8)return !!FL?.active(s);const v=BL.byLevel[lv];return !!v&&(!v.key||!!d[v.key]);};
  for(const w of BL.list)if(w.kind==='bridge'&&built(w.level)&&built(w.parent))out.push({id:'deck:'+w.id,a:{level:w.parent,pos:w.ladder[0]},b:{level:w.level,pos:w.ladder[1]},sag:w.sag});
  if(WB?.active(s))out.push({id:'deck:west',a:{level:1,pos:WB.A},b:{level:5,pos:WB.B},sag:BL.decks.west.sag,unbuilt:!d.westBuild.deck,deckCost:WB.DECK_COST});
  const TD=node?require('./tree-decks.js'):window.TreeDecks;
  for(const v of TD?.routes(s)||[])out.push({id:v.id,a:{level:v.parent,pos:v.from},b:{level:v.level,pos:v.to},sag:v.sag});
  if(d.longBridge?.version===1&&d.longBridge.prkna===LB.COST.prkna&&built(2)&&built(6))out.push({id:'long',a:{level:2,pos:LB.A},b:{level:6,pos:LB.B},sag:LB.SAG});
  for(const v of SP?.view(s)||[])if(built(v.parent)&&built(v.level)&&v.parent!==v.level&&v.from.every(Number.isFinite)&&v.to.every(Number.isFinite)&&Number.isFinite(v.sag)&&v.sag>=0&&Math.hypot(v.to[0]-v.from[0],v.to[2]-v.from[2])>.5)out.push({id:v.id,a:{level:v.parent,pos:v.from},b:{level:v.level,pos:v.to},sag:v.sag});
  const ex=EX?.view(s);if(ex)out.push({id:ex.id,a:{level:ex.parent,pos:ex.from},b:{level:ex.level,pos:ex.to},sag:ex.sag,unbuilt:!ex.built});
  const ex2=EX?.viewSecond(s);if(ex2)out.push({id:ex2.id,a:{level:ex2.parent,pos:ex2.from},b:{level:ex2.level,pos:ex2.to},sag:ex2.sag,unbuilt:!ex2.built});
  return out;}
 const geometry=b=>BG.create(b.a.pos,b.b.pos,b.sag,.7);
 function occupied(s,id){const R=node?require('./npc-bridge-routes.js'):window.NpcBridgeRoutes;return !!R?.occupied(s).includes(id);}
 function place(s,b,w){[s.x,s.y,s.z]=geometry(b).point(w.t,w.side);}
 // Vstup pouze z paluby u koncového bodu, při aktivním pohybu směrem na lávku.
 function enter(s,dx,dz){if(s.bridgeWalk||!Number.isFinite(dx)||!Number.isFinite(dz)||Math.hypot(dx,dz)<1e-8)return false;
  const candidates=[];for(const b of bridges(s)){if(occupied(s,b.id)||(b.unbuilt&&(s.inv?.prkna||0)<(b.deckCost||EX.DECK_COST)))continue;const vx=b.b.pos[0]-b.a.pos[0],vz=b.b.pos[2]-b.a.pos[2],len=Math.hypot(vx,vz),ex=vx/len,ez=vz/len;
   for(const [p,t,sign] of [[b.a,0,1],[b.b,1,-1]]){if(s.level!==p.level||(dx*ex+dz*ez)*sign<=ENTRY_CONE*Math.hypot(dx,dz))continue;const dist=Math.hypot(s.x-p.pos[0],s.z-p.pos[2]);if(dist>ENTRY_RADIUS)continue;
    const side=clamp((s.x-p.pos[0])*(-ez)+(s.z-p.pos[2])*ex,-SIDE_LIMIT,SIDE_LIMIT),alignment=(dx*ex+dz*ez)*sign/Math.hypot(dx,dz);candidates.push({b,t,side,dist,alignment});}}
  candidates.sort((a,b)=>b.alignment-a.alignment||a.dist-b.dist||a.b.id.localeCompare(b.b.id));const c=candidates[0];if(!c)return false;s.bridgeWalk={id:c.b.id,t:c.t,side:c.side};place(s,c.b,s.bridgeWalk);return true;}
 // Krok je skutečná projekce hráčova vstupu do podélného i příčného směru. Zábradlí omezí boční souřadnici.
 function move(s,dx,dz){const w=s.bridgeWalk,b=bridges(s).find(x=>x.id===w?.id);if(!b||!valid(w)){restore(s);return false;}if(!Number.isFinite(dx)||!Number.isFinite(dz))return false;
  const vx=b.b.pos[0]-b.a.pos[0],vz=b.b.pos[2]-b.a.pos[2],len=Math.hypot(vx,vz),ex=vx/len,ez=vz/len,raw=dx*ex+dz*ez,along=Math.abs(raw)<1e-10?0:raw,side=dx*(-ez)+dz*ex;
  const next=w.t+along/len;w.side=clamp(w.side+side,-SIDE_LIMIT,SIDE_LIMIT);
  if(b.unbuilt&&next>=1){w.t=1;w.side=0;place(s,b,w);return true;}
  if((next<=0&&along<0)||(next>=1&&along>0)){const end=next<=0?b.a:b.b;s.level=end.level;[s.x,s.y,s.z]=end.pos.slice();s.bridgeWalk=null;return true;}
  w.t=clamp(next,0,1);place(s,b,w);return true;}
 // Obnova po migracích konstrukcí: neplatný nebo osiřelý záznam nenechá hráče ve vzduchu.
 function restore(s){const w=s?.bridgeWalk;if(w==null)return;const b=valid(w)&&bridges(s).find(x=>x.id===w.id);if(b&&(s.level===b.a.level||s.level===b.b.level)){place(s,b,w);return;}
  const TD=node?require('./tree-decks.js'):window.TreeDecks,dk=BL.byLevel[s.level]||TD?.byLevel(s,s.level),built=dk&&(!dk.key||s.d2?.[dk.key]);if(built){s.level=dk.level;[s.x,s.y,s.z]=dk.ladder[1].slice();}
  else{const fl=s.level===8&&FL?.active(s);if(fl){[s.x,s.y,s.z]=fl.ladder[1].slice();}else{s.level=1;[s.x,s.y,s.z]=BL.decks.workshop.ladder[1].slice();}}s.bridgeWalk=null;}
 const api={SIDE_LIMIT,ENTRY_RADIUS,ENTRY_CONE,valid,bridges,enter,move,restore};if(node)module.exports=api;else window.BridgeWalk=api;
})();
