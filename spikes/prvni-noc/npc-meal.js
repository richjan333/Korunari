'use strict';
// Meal state lives on the member and is JSON-safe. Host owns movement and food.
(() => {
 const DURATION=8;
 function start(m){if(!m.meal||m.meal.phase==='done')m.meal={phase:'bowl',carrying:false,t:0};return m.meal;}
 function step(m,ctx,dt){
  const s=m?.meal;if(!s||s.phase==='done'||!ctx||ctx.blocked||!Number.isFinite(dt)||dt<0)return false;
  if(s.phase==='bowl'){
   const site=ctx.bowl(m);if(!site)return false;
   const movement=ctx.move(m,site.at,site.level,dt);if(movement==='fail')return false;if(movement!=='arrived')return true;
   if(ctx.takeBowl(m)!==true)return false;
   s.carrying=true;s.phase='table';return true;
  }
  if(s.phase==='table'){
   const site=ctx.table(m);if(!site){s.standing=true;s.phase='eat';return true;}
   const r=ctx.move(m,site.at,site.level,dt);
   if(r==='arrived'){s.standing=false;s.phase='eat';}else if(r==='fail'){s.standing=true;s.phase='eat';}return true;
  }
  if(s.phase==='eat'){
   s.t+=(Number.isFinite(dt)&&dt>0?dt:0);
   if(s.t>=DURATION){ctx.onEaten(m,s.standing);s.carrying=false;s.phase='done';}return true;
  }
  return false;
 }
 const api={DURATION,start,step};if(typeof module!=='undefined')module.exports=api;else window.NpcMeal=api;
})();
