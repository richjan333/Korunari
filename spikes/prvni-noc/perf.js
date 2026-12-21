'use strict';
// Opt-in diagnostika: počítá reálné intervaly mezi snímky, nikoli odhad GPU času.
(()=>{
 function create(limit=1800){const samples=[];return {
  add(ms){if(!Number.isFinite(ms)||ms<=0)return;samples.push(ms);if(samples.length>limit)samples.shift();},
  summary(){if(!samples.length)return {count:0,p50:0,p95:0,fps:0};const a=samples.slice().sort((x,y)=>x-y),q=p=>a[Math.ceil(a.length*p)-1],p50=q(.5);return {count:a.length,p50,p95:q(.95),fps:Math.round(10000/p50)/10};}
 };}
 const api={create};if(typeof module!=='undefined')module.exports=api;else window.KorunariPerf=api;
})();
