'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const C=require('./campaign.js');
const setup=()=>({day:2,stage2:'d2day',zdravi:100,sytost:75,inv:{klady:0,prkna:0},d2:{...C.fresh(),marta:{here:false,level:0}}});
test('Early end requests normal night without simulating remaining daytime, then ordinary sleep advances morning',()=>{
 const s=setup();s.d2.clock=10;s.d2.fuel=.8;const before=s.sytost;
 assert.equal(C.endDayEarly(s,true),true);assert.equal(s.stage2,'d2day');assert.equal(s.day,2);assert.equal(s.d2.fuel,.8);assert.equal(s.sytost,before);
 C.tick(s,.01,true);assert.equal(s.stage2,'d2night');assert.equal(s.day,2);assert.ok(s.d2.fuel>.79);assert.equal(s.sytost,before);
 assert.equal(C.endDayEarly(s,true),false);assert.ok(C.use(s,'sleep'));C.tick(s,3,true);assert.equal(s.day,3);assert.equal(s.stage2,'d3day');
});
test('Early end rejects jobs and malformed state without mutation',()=>{
 for(const actor of ['player','marta']){const s=setup();s.d2.job={actor,key:'shelf1',time:0};const before=structuredClone(s);assert.equal(C.endDayEarly(s,true),false,actor);assert.deepEqual(s,before);}
 assert.equal(C.endDayEarly(null,true),false);
 for(const change of [s=>s.d2.clock=NaN,s=>s.d2.clock=Infinity,s=>s.day=NaN,s=>s.day=2.5,s=>s.stage2='garbageday',s=>s.stage2='d3day',s=>s.d2=null]){const s=setup();change(s);const before=structuredClone(s);assert.equal(C.endDayEarly(s,true),false);assert.deepEqual(s,before);}
});
test('Early end is unavailable in first day, at night and while carrying the bed',()=>{
 const s=setup();s.day=1;s.stage2='d1day';assert.equal(C.endDayEarly(s,true),false);s.day=2;s.stage2='d2night';assert.equal(C.endDayEarly(s,true),false);s.stage2='d2day';s.d2.carryOwnBed=true;assert.equal(C.endDayEarly(s,true),false);
});
