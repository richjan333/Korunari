'use strict';
// Čtecí graf skutečně pochozích pater: nevlastní stav ani migrační formát savu.
(()=>{const node=typeof module!=='undefined',BL=node?require('./base-layout.js'):window.BaseLayout,BW=node?require('./bridge-walk.js'):window.BridgeWalk,E=node?require('./tree-expedition.js'):window.TreeExpedition,U=node?require('./upper-build.js'):window.UpperBuild,F=node?require('./floors.js'):window.Floors;const TDk=()=>node?require('./tree-decks.js'):window.TreeDecks;
 function view(s){const nodes=[{id:'ground',level:0}],edges=[];if(!s?.d2)return {nodes,edges};const d=s.d2;
  for(const x of BL.list)if((!x.key||d[x.key]||(x.id==='west'&&d.westBuild?.deck))&&(x.id!=='marta'||s.day>=3&&!d.martaHome))nodes.push({id:x.id,level:x.level});
  const ex=E?.view(s);if(ex?.built)nodes.push({id:'expedition',level:ex.level});const floor=F?.active(s);if(floor)nodes.push({id:'floor',level:floor.level});if(U?.present(s)&&d.upperBuild.deck)nodes.push({id:'upper',level:U.LEVEL});
  const ex2=E?.viewSecond(s);if(ex2?.built)nodes.push({id:ex2.id,level:ex2.level});
  const tds=TDk()?.view(s)||[];for(const v of tds)nodes.push({id:'treeDeck:'+v.id,level:v.level});
  const levels=new Set(nodes.map(x=>x.level));const add=(id,type,la,lb,a,b)=>{if(levels.has(la)&&levels.has(lb)&&la!==lb)edges.push({id,type,a:{level:la,pos:a.slice()},b:{level:lb,pos:b.slice()}});};
  for(const x of BL.list)if(x.kind==='ladder')add('ladder:'+x.id,'ladder',x.parent,x.level,x.ladder[0],x.ladder[1]);
  if(floor)add('ladder:floor','ladder',floor.parent,floor.level,floor.ladder[0],floor.ladder[1]);
  for(const v of tds)if(!v.span)add('ladder:treeDeck:'+v.id,'ladder',v.parent,v.level,v.ladder[0],v.ladder[1]);
  if(U?.present(s))add('upper','ladder',U.PARENT,U.LEVEL,U.A,U.B);
  for(const b of BW?.bridges(s)||[])add(b.id,(b.id==='expedition'&&!ex?.bridge||b.id===E?.SECOND_ID&&!ex2?.bridge)?'rope':'bridge',b.a.level,b.b.level,b.a.pos,b.b.pos);
  return {nodes,edges};}
 function route(s,from,to){const g=view(s),levels=new Set(g.nodes.map(n=>n.level));if(!levels.has(from)||!levels.has(to))return {ok:false,reason:'Plošina ještě nestojí.'};if(from===to)return {ok:true,steps:[]};const queue=[from],seen=new Set(queue),prev=new Map();for(let i=0;i<queue.length&&!seen.has(to);i++){const lv=queue[i];for(const e of g.edges){const forward=e.a.level===lv,back=e.b.level===lv;if(!forward&&!back)continue;const next=forward?e.b.level:e.a.level;if(seen.has(next))continue;seen.add(next);prev.set(next,{lv,e,forward});queue.push(next);}}if(!seen.has(to))return {ok:false,reason:'Mezi plošinami není bezpečný spoj.'};const steps=[];for(let n=to;n!==from;){const p=prev.get(n);steps.unshift({id:p.e.id,type:p.e.type,from:p.forward?p.e.a:p.e.b,to:p.forward?p.e.b:p.e.a});n=p.lv;}return {ok:true,steps};}
 const api={view,route};if(node)module.exports=api;else window.ConstructionGraph=api;
})();
