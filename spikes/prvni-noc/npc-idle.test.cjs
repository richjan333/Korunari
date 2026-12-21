'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const N=require('./npc-idle.js');
test('safe path rejects furniture, trunks and deck edges',()=>{
 const deck=[0,0,4,4], boxes=[[1.8,1,2.2,3]], trees=[{x:3,z:3,r:.3}];
 assert.equal(N.safePath([.5,.5],[3,.5],deck,boxes,trees),true);
 assert.equal(N.safePath([.5,2],[3,2],deck,boxes,trees),false);
 assert.equal(N.safePath([3,2],[3,3.8],deck,[],trees),false);
 assert.equal(N.safePath([.5,.5],[4.2,.5],deck,[],[]),false);
});
test('choice is deterministic and tries another safe point',()=>{
 const points=[[2,2],[.5,3],[3,.5]], deck=[0,0,4,4], boxes=[[1,1,3,3]];
 assert.deepEqual(N.choose([.5,.5],points,deck,boxes,[],0),[.5,3]);
 assert.equal(N.choose([.5,.5],[[2,2]],deck,boxes,[],0),null);
 assert.equal(N.choose([NaN,0],points,deck,boxes,[],0),null);
});
