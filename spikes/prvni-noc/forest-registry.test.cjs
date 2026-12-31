'use strict';
const {test}=require('node:test'),a=require('node:assert/strict');
const R=require('./tree-registry.js'), T=require('./trees.js');
test('Strom lesa má stálé ID a je dostupný stavbě i po opětovné registraci',()=>{
 const seed=R.generateForest({world:[-7,-1,7,8],center:[-2,-1.85],blocked:()=>false,nearDeck:()=>false});
 a.ok(seed.length>10);a.equal(new Set(seed.map(t=>t.id)).size,seed.length);
 R.setGenerated(seed);const candidate=seed.find(t=>!R.fixed().some(f=>Math.hypot(f.x-t.x,f.z-t.z)<2));
 a.ok(candidate);a.deepEqual([T.tree(candidate.id).x,T.tree(candidate.id).z],[candidate.x,candidate.z]);
 R.setGenerated(R.generateForest({world:[-7,-1,7,8],center:[-2,-1.85],blocked:()=>false,nearDeck:()=>false}));
 a.deepEqual(R.generated(),seed);a.deepEqual([T.tree(candidate.id).x,T.tree(candidate.id).z],[candidate.x,candidate.z]);
 R.setGenerated([]);
});
