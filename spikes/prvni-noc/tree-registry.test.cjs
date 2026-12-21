'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const trees=require('./tree-registry.js');
test('pevné stromy mají jedinečné stabilní identity a správné souřadnice',()=>{
 const a=trees.fixed(),b=trees.fixed();assert.ok(a.length>=13);assert.deepEqual(a,b);assert.equal(new Set(a.map(t=>t.id)).size,a.length);
 const t=a.find(t=>t.id==='mid:0');assert.ok(t);assert.ok(Math.abs(t.x-(-2+.786*(-4.6)+.618))<1e-10);assert.ok(Math.abs(t.z-(-1.85-.618*(-4.6)+.786))<1e-10);
});
test('identity zůstávají spojené se souřadnicemi',()=>{
 const ref=trees.fixed().map(t=>[t.id,t.x,t.z]);assert.deepEqual(ref,trees.fixed().map(t=>[t.id,t.x,t.z]));
});
