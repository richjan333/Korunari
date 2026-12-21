'use strict';
const {test}=require('node:test');const a=require('node:assert/strict');const C=require('./campaign.js'),S=require('./scrap.js');
const state=()=>({day:3,stage2:'d3day',sytost:100,zdravi:100,inv:{klady:0,prkna:0,konzervy:0,brambory:0,voda:0,osivo:0,hrebiky:0,plachty:0},d2:{...C.fresh(),shed:false}});
test('Další plachty jsou dostupné v opakovaném nálezu už třetí den bez kůlny; reload nelze zneužít',()=>{
 const s=state();a.ok(S.status(s).some(x=>x.id==='near'),'místo je přístupné před kůlnou');const one=S.apply(s,'near');a.ok(one.ok,one.reason);a.equal(one.loot.plachty,1);a.equal(s.inv.plachty,1);
 const reload=JSON.parse(JSON.stringify(s));S.migrate(reload);a.equal(S.apply(reload,'near').ok,false);a.equal(reload.inv.plachty,1);
 reload.day=4;reload.stage2='d4day';reload.sytost=100;const two=S.apply(reload,'near');a.ok(two.ok,two.reason);a.equal(reload.inv.plachty,2);
});
