'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const G=require('./bridge-geometry.js');
test('profil odpovídá scéně existujících lávek včetně průvěsu',()=>{
 const g=G.create([0,2,0],[10,4,0],.4,.8);assert.deepEqual(g.point(0,0),[0,2,0]);assert.deepEqual(g.point(1,0),[10,4,0]);
 const p=g.point(.5,.2),r=g.project(p);assert.ok(Math.abs(p[1]-2.6)<1e-10);assert.ok(Math.abs(r.t-.5)<1e-10);assert.ok(Math.abs(r.side-.2)<1e-10);assert.ok(Math.abs(r.height-p[1])<1e-10);
});
test('projekce mimo konce je omezená; vadné vstupy odmítnuty',()=>{
 const g=G.create([0,0,0],[4,2,3],.3,.8);assert.equal(g.project([-10,0,-10]).t,0);assert.equal(g.project([10,0,10]).t,1);
 assert.throws(()=>G.create([0,0,0],[0,2,0],0,1));assert.throws(()=>G.create([0,0,0],[1,0,0],-1,1));assert.throws(()=>g.project([NaN,0,0]));
});
