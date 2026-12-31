'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('./campaign.js');
function state(pose,x,z,level=1){return {day:2,stage2:'d2day',zdravi:100,sytost:75,inv:{klady:0,prkna:0,konzervy:0,brambory:0},d2:{...C.fresh(),marta:{here:true,level,pose,x,z},saw:false,buildSaw:0,stock:0,planks:0,sawing:0}};}
test('deck or link work never constructs a saw',()=>{for(const pose of ['work','construction']){const s=state(pose,-1.32,-1.95);C.tick(s,2,true);assert.equal(s.d2.saw,false);assert.equal(s.d2.buildSaw,0);}});
test('saw construction requires explicit activity and correct site',()=>{for(const [x,z,level] of [[10,10,1],[-1.32,-1.95,2]]){const s=state('buildSaw',x,z,level);C.tick(s,2,true);assert.equal(s.d2.saw,false);}const s=state('buildSaw',-1.32,-1.95);C.tick(s,2,true);assert.equal(s.d2.saw,true);});
