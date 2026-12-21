'use strict';
// Konzervativní denní návštěvy po jedné existující lávce. Není dovoleno hádat bezpečnou cestu po plošině.
(() => {
 const node=typeof module!=='undefined', R=node?require('./npc-bridge-routes.js'):window.NpcBridgeRoutes, BL=node?require('./base-layout.js'):window.BaseLayout, NI=node?require('./npc-idle.js'):window.NpcIdle, ROUTES=new WeakMap();
 function fallback(s,m){const d=BL.byLevel[m.level],ok=d&&(!d.key||s.d2[d.key]);const safe=ok?d:BL.decks.workshop;m.level=safe.level;[m.x,m.y,m.z]=safe.ladder[1].slice();m.bridge=null;m.bridgeVisit=null;m.moving=false;}
 function restore(s,m){if(m.bridgeDamaged){delete m.bridgeDamaged;fallback(s,m);return;}if(!m.bridge)return;const q=R.step(s,m.bridge,0,0);if(!q.ok){fallback(s,m);return;}[m.x,m.y,m.z]=q.pos;m.heading=q.heading;m.level=m.bridge.dir===1?m.bridge.a.level:m.bridge.b.level;if(!m.bridgeVisit||m.bridgeVisit.id!==m.bridge.id)m.bridgeVisit={id:m.bridge.id,home:m.level,phase:'out',day:s.day};m.bridge=q.st;}
 function advance(s,m,dt,speed){const q=R.step(s,m.bridge,dt,speed);if(!q.ok){fallback(s,m);return;}
  [m.x,m.y,m.z]=q.pos;m.heading=q.heading;m.moving=!q.done;m.pose='idle';m.climbing=0;
  if(q.done){m.level=q.level;m.bridge=null;if(m.bridgeVisit?.phase==='out'){m.bridgeVisit.phase='wait';m.bridgeVisit.wait=0;}else if(m.bridgeVisit?.phase==='back'&&q.level===m.bridgeVisit.home)m.bridgeDay=s.day;else{m.bridgeVisit=null;m.bridgeDay=s.day;}}else m.bridge=q.st;}
 // Plánovaná chůze po palubě: trasa kolem překážek (NpcIdle.plan), každý segment před krokem znovu ověřen skutečnou geometrií; při změně světa se přepočítá.
 function walk(m,ctx,tg,dt,speed){
  if(Math.hypot(tg[0]-m.x,tg[1]-m.z)<=.02)return 'arrived';
  const rect=BL.byLevel[m.level]&&BL.byLevel[m.level].rect;if(!NI||!rect||typeof ctx.safe!=='function')return 'fail';
  const fresh=()=>{const w=NI.plan([m.x,m.z],tg,ctx.safe,rect,{level:m.level});if(!w)return false;ROUTES.set(m,{level:m.level,tg,wps:w,home:(ROUTES.get(m)||{}).home});return true;};
  let st=ROUTES.get(m);if(!st||st.level!==m.level||st.tg[0]!==tg[0]||st.tg[1]!==tg[1]||!st.wps.length){if(!fresh())return 'fail';st=ROUTES.get(m);}
  let w=st.wps[0];if(!ctx.safe([m.x,m.z],w,m.level)){if(!fresh())return 'fail';st=ROUTES.get(m);w=st.wps[0];}
  const dx=w[0]-m.x,dz=w[1]-m.z,d=Math.hypot(dx,dz),stp=Math.min(d,speed*dt);
  if(d>1e-6){m.x+=dx/d*stp;m.z+=dz/d*stp;m.heading=Math.atan2(dx,dz);}
  if(stp>=d-1e-9){m.x=w[0];m.z=w[1];st.wps.shift();}
  m.moving=true;m.pose='idle';return 'moving';}
 // Neúspěšné plánování: pokus se odloží (nic se nepřesune); po třech neúspěších se návštěva zkusí až další den.
 function postpone(s,m){m.bridgeVisit=null;ROUTES.delete(m);m.moving=false;m.bridgeFails=(m.bridgeFails||0)+1;if(m.bridgeFails>=3){m.bridgeFails=0;m.bridgeDay=s.day;}else m.bridgeDelay=25;return false;}
 function finish(s,m){m.bridgeVisit=null;m.bridgeDay=s.day;m.bridgeFails=0;ROUTES.delete(m);m.moving=false;return false;}
 // Po návratu přes lávku člen odejde z okraje přístavu na nejbližší volné místo běžné plochy (kde funguje volná chůze).
 function homeWalk(s,m,ctx,dt,speed){
  const rect=BL.byLevel[m.level]&&BL.byLevel[m.level].rect;if(!NI||!rect||typeof ctx.safe!=='function')return finish(s,m);
  let st=ROUTES.get(m);
  if(!st||!st.home){const c=[];for(let x=rect[0]+.3;x<=rect[2]-.3+1e-9;x+=.3)for(let y=rect[1]+.3;y<=rect[3]-.3+1e-9;y+=.3){const p=[+x.toFixed(3),+y.toFixed(3)],d=Math.hypot(p[0]-m.x,p[1]-m.z);if(d>=.5&&NI.safePath(p,p,rect,[],[])&&ctx.safe(p,p,m.level))c.push([d,p]);}
   c.sort((a,b)=>a[0]-b[0]||a[1][0]-b[1][0]||a[1][1]-b[1][1]);const pick=c.slice(0,12).find(q=>ctx.safe([m.x,m.z],q[1],m.level))||c[0];if(!pick)return finish(s,m);ROUTES.set(m,{level:m.level,tg:pick[1],wps:[],home:true});st=ROUTES.get(m);}
  const r=walk(m,ctx,st.tg,dt,speed);if(r==='arrived'||r==='fail')return finish(s,m);return true;}
 function tick(s,m,ctx,dt){if(!R.eligible(s,m)||!ctx||!Number.isFinite(dt)||dt<0)return false;const speed=1.2;
  if(m.bridge){advance(s,m,dt,speed);return true;}
  if(!R.canStart({night:ctx.night,dialog:ctx.dialog,sleeping:ctx.sleeping,dead:ctx.dead,climbing:!!m.link}).ok||ctx.job){m.moving=false;if(m.bridgeVisit&&(ctx.night||ctx.sleeping||ctx.dead)){m.bridgeVisit=null;m.bridgeDay=s.day;}return false;}
  if(m.bridgeVisit&&m.bridgeVisit.phase==='back'&&!m.bridge&&m.level===m.bridgeVisit.home)return homeWalk(s,m,ctx,dt,speed);
  if(!m.bridgeVisit){if(m.bridgeDay===s.day||typeof ctx.safe!=='function')return false;
   const b=R.bridges(s).find(b=>(b.a.level===m.level||b.b.level===m.level)&&BL.byLevel[b.a.level]&&BL.byLevel[b.b.level]&&!R.occupied(s).includes(b.id)&&ctx.safe((b.a.level===m.level?b.b:b.a).pos,(b.a.level===m.level?b.b:b.a).pos,(b.a.level===m.level?b.b:b.a).level));
   if(!b){m.bridgeDay=s.day;return false;}
   const pt=(b.a.level===m.level?b.a:b.b).pos,rect=BL.byLevel[m.level].rect,wps=NI&&NI.plan([m.x,m.z],[pt[0],pt[2]],ctx.safe,rect,{level:m.level});if(!wps)return postpone(s,m);
   ROUTES.set(m,{level:m.level,tg:[pt[0],pt[2]],wps});m.bridgeVisit={id:b.id,home:m.level,phase:'approach',day:s.day};}
  const v=m.bridgeVisit,b=R.bridges(s).find(b=>b.id===v.id);if(!b){m.bridgeVisit=null;m.bridgeDay=s.day;return false;}
  if(v.phase==='wait'){v.wait=(v.wait||0)+dt;m.moving=false;if(v.wait<2)return true;v.phase='back';}
  const from=b.a.level===m.level?b.a:b.b,to=b.a.level===m.level?b.b:b.a;
  if(from.level!==m.level){m.bridgeVisit=null;return false;}
  if(v.phase==='approach'){const r=walk(m,ctx,[from.pos[0],from.pos[2]],dt,speed);if(r==='moving')return true;if(r==='fail'){m.bridgeVisit=null;return postpone(s,m);}}
  if(R.occupied(s).includes(b.id)||(ctx.playerOccupied&&ctx.playerOccupied(b.id)))return true;
  const st=R.start(s,{type:'bridge',id:b.id,from,to});if(!st){m.bridgeVisit=null;return false;}v.phase=v.phase==='back'?'back':'out';m.bridge=st;return true;
 }
 const api={tick,fallback,restore};if(node)module.exports=api;else window.NpcBridgeVisit=api;
})();
