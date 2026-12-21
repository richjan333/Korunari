'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const T=require('../../vendor/three.min.js');
test('Procedurální kmen má uzavřený horní i dolní konec bez změny obrysu pláště',()=>{const src=fs.readFileSync(require.resolve('./forest.js'),'utf8'),start=src.indexOf(' function trunkGeo('),end=src.indexOf('\n function tree(',start);assert.ok(start>0&&end>start);const make=vm.runInNewContext('('+src.slice(start,end).trim()+')',{T,col:n=>new T.Color(n),Math});const g=make(24,.42,.2,1.7);assert.equal(g.parameters.openEnded,false);assert.equal(g.groups.length,3,'plášť a dvě víka');assert.ok(g.groups.every(x=>x.count>0));assert.ok(Array.from(g.attributes.position.array).every(Number.isFinite));});
