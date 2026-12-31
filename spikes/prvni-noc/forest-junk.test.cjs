'use strict';
// Šrot v lese a ohniště ze šrotu. node forest-junk.test.cjs
const {test}=require('node:test'),a=require('node:assert/strict'),J=require('./forest-junk.js'),C=require('./campaign.js');
const S=(day=3)=>({day,inv:{},d2:{}});
test('šrot: od 3. dne 2 místa denně, každé jde sebrat jednou; další den jinde',()=>{
 a.equal(J.ensure(S(2)),null);const s=S(3),j=J.ensure(s);a.equal(j.spots.length,2);a.equal(J.list(s).length,2);
 const r=J.take(s,j.spots[0].id);a.ok(r.ok);a.equal(s.inv.srot,j.spots[0].n);a.match(r.text,/zahrádkář/i);a.equal(J.list(s).length,1);a.equal(J.take(s,j.spots[0].id).ok,false);
 const days=[3,4,5,6,7].map(d=>J.ensure(S(d)).spots.map(x=>x.id).join());a.ok(new Set(days).size>=3,'místa se mění podle dne');
});
test('šrot: nedostupná místa se přeskočí; plný batoh šrot nebere',()=>{
 const s=S(4),j=J.ensure(s,(x,z)=>x>0);a.ok(j.spots.every(p=>p.x>0));
 const t=S(4);J.ensure(t);t.inv.konzervy=7;a.equal(J.take(t,J.list(t)[0].id,C.pack.load,C.pack.cap).ok,false);
});
test('ohniště: vyrobí se ze 3 kusů šrotu a jde do batohu i regálu',()=>{
 a.deepEqual(C.projectCost('make:fire'),{srot:3});a.ok(C.shelfItems.includes('srot'));a.equal(C.pack.w.srot,.5);
});
