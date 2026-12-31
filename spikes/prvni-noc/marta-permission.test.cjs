'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),C=require('./campaign.js');
function state(){return {day:2,stage2:'d2day',level:1,inv:{klady:3,prkna:0},zdravi:100,sytost:100,d2:{...C.fresh(),stones:true,saw:false,marta:{here:false,level:0,x:7.5,y:0,z:7.5}}};}
test('Oheň přivede Martu k žádosti, ne na plošinu; pozvání je samostatné rozhodnutí',()=>{
 const s=state();a.equal(C.use(s,'fire'),true);a.equal(s.d2.marta.here,false);a.equal(s.d2.marta.arrival,'approaching');
 C.tick(s,2,true);a.equal(s.d2.saw,false);a.equal(C.inviteMarta(s),true);a.equal(s.d2.marta.here,true);a.equal(C.inviteMarta(s),false);
});
test('Odmítnutá Marta se může vrátit další den; rozhodnutí se uloží',()=>{
 const s=state();C.use(s,'fire');a.equal(C.deferMarta(s),true);a.equal(s.d2.marta.here,false);a.equal(C.inviteMarta(s),false);
 const t=JSON.parse(JSON.stringify(s));t.day=3;t.stage2='d3day';C.tick(t,.01,true);a.equal(t.d2.marta.arrival,'approaching');a.equal(C.inviteMarta(t),true);
});
