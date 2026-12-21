'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const Perf=require('./perf.js');
test('Měření snímků ignoruje neplatné hodnoty a počítá percentily v milisekundách',()=>{
 const p=Perf.create(5);[10,20,30,40,50,NaN,-1].forEach(n=>p.add(n));
 assert.deepEqual(p.summary(),{count:5,p50:30,p95:50,fps:33.3});
 p.add(60);assert.deepEqual(p.summary(),{count:5,p50:40,p95:60,fps:25});
});
