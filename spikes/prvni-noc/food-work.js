'use strict';
// Host supplies real resource, pathfinding and stock transactions. No virtual food.
(() => {
 const C=typeof module!=='undefined'?require('./campaign.js'):window.Campaign;
 const DURATION=8;
 const member=(s,id)=>s?.d2?.community?.members?.find(m=>m.id===id);
 const entries=s=>s.d2.foodWork||(s.d2.foodWork={});
 const cargo=(s,id)=>s?.d2?.foodWork?.[id]?.cargo||null;
 function assign(s,id,job){
  if(!member(s,id)||id==='kaja'||!['gather','hunt',null].includes(job))return {ok:false,reason:'invalid assignment'};
  const all=entries(s),old=all[id];if(old?.cargo)return {ok:false,reason:'carrying food'};
  all[id]={job,phase:'idle',day:s.day,done:old?.day===s.day?old.done:0};return {ok:true};
 }
 function step(s,m,ctx,dt){
  const w=s?.d2?.foodWork?.[m?.id];if(!w||!w.job||!member(s,m.id))return false;
  if(!C.isDay(s)||ctx.blocked||ctx.dead){if(w.phase!=='return'){w.phase='idle';delete w.target;w.t=0;}m.pose='idle';m.moving=false;return false;}
  if(w.day!==s.day){w.day=s.day;w.done=0;if(!w.cargo){w.phase='idle';delete w.target;}}
  if(w.cargo)w.phase='return';
  if(w.phase==='idle'){
   if(w.done>=1)return false;const target=ctx.select(s,m,w.job);if(!target)return false;
   w.target=target;w.phase='out';
  }
  if(w.phase==='out'){
   if(!ctx.available(s,m,w.target,w.job)){w.phase='idle';delete w.target;return false;}
   const r=ctx.move(m,w.target.at,w.target.level,dt);if(r==='fail'){w.phase='idle';delete w.target;return false;}
   if(r==='arrived'){w.phase='work';w.t=0;m.moving=false;}return true;
  }
  if(w.phase==='work'){
   if(!ctx.available(s,m,w.target,w.job)){w.phase='idle';delete w.target;m.pose='idle';return false;}
   m.pose='pick';m.moving=false;w.t+=Number.isFinite(dt)?Math.max(0,Math.min(dt,.25)):0;
   if(w.t>=DURATION){const c=ctx.take(s,m,w.target,w.job);if(c&&typeof c.item==='string'&&Number.isSafeInteger(c.count)&&c.count>0){w.cargo=c;w.phase='return';}else w.phase='idle';delete w.target;m.pose='idle';}return true;
  }
  if(w.phase==='return'){
   const site=ctx.destination(s,m,w.cargo);if(!site)return false;
   const r=ctx.move(m,site.at,site.level,dt);if(r==='fail')return false;
   if(r==='arrived'&&m.level===site.level&&ctx.deposit(s,m,w.cargo,site)===true){delete w.cargo;w.phase='idle';w.done=1;m.pose='idle';m.moving=false;}return true;
  }
  return false;
 }
 // One physical pickup per source per game day. A missing ledger is an old save;
 // malformed ledgers fail closed rather than silently minting fresh food.
 const sources=Object.freeze({
  hunt:Object.freeze({id:'forest-game',item:'maso',site:'cans'}),
  gather:Object.freeze({id:'brook-roots',item:'korinky',site:'brook'})
 });
 function sourceAvailable(s,target,job){
  const def=Object.hasOwn(sources,job)?sources[job]:null,d=s?.d2,day=s?.day;
  if(!def||target?.id!==def.id||!d||!Number.isSafeInteger(day)||day<0)return false;
  const ledger=d.foodResources;
  if(ledger===undefined)return true;
  if(!ledger||typeof ledger!=='object'||Array.isArray(ledger))return false;
  const last=ledger[def.id];
  return last===undefined||Number.isSafeInteger(last)&&last>=0&&last<day;
 }
 function sourceSelect(s,job){
  const def=Object.hasOwn(sources,job)?sources[job]:null,at=def&&C.sites[def.site];
  if(!def||!Array.isArray(at)||at.length!==3||!at.every(Number.isFinite)||!sourceAvailable(s,{id:def.id},job))return null;
  return {id:def.id,at:at.slice(),level:0};
 }
 function sourceTake(s,target,job){
  if(!sourceAvailable(s,target,job))return null;
  const def=sources[job];
  if(s.d2.foodResources===undefined)s.d2.foodResources={};
  s.d2.foodResources[def.id]=s.day;
  return {item:def.item,count:1};
 }
 const api={DURATION,assign,cargo,step,sources,sourceSelect,sourceAvailable,sourceTake};if(typeof module!=='undefined')module.exports=api;else window.FoodWork=api;
})();
