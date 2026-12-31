'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {safePath}=require('./npc-idle.js');

test('segment nesmí protnout ani úzký roh rozšířeného boxu mezi vzorky',()=>{
 const deck=[-1,-1,2,2],box=[.72,.1,.8,.29];
 assert.equal(safePath([0,0],[1,1],deck,[box],[]),false);
});

test('kruhová rezerva: těsný průnik mezi vzorky se odmítne, tečna zůstává průchozí',()=>{
 const deck=[-1,-1,2,2], r=.1, offset=(r+.22)/Math.SQRT2;
 const circle={x:.5-offset+.0001,z:.5+offset-.0001,r};
 assert.equal(safePath([0,0],[1,1],deck,[],[circle]),false);
 assert.equal(safePath([0,0],[1,0],deck,[],[{x:.5,z:.32,r}]),true);
});

test('paluba i nulový úsek: fyzické okraje a rezervy se respektují',()=>{
 const d=[0,0,2,2], box=[.7,.7,.9,.9];
 assert.equal(safePath([.21,1],[1,1],d),false);
 assert.equal(safePath([.8,.8],[.8,.8],d,[box]),false);
 assert.equal(safePath([.3,.3],[1.7,1.7],d),true);
});
