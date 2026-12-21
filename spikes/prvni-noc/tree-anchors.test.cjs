'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const B=require('./beams.js'),R=require('./tree-registry.js');
test('pevné stromy mýtiny se zpřístupní jako trvalé kotvy pro trámy',()=>{
 const s={day:4,inv:{klady:100,hrebiky:100},d2:{}};const anchors=B.anchors(s),trees=R.fixed();
 for(const t of trees){const a=anchors.find(v=>v.id===`beam:${t.id}`);assert.ok(a,`chybí ${t.id}`);assert.deepEqual(a.tree,[t.x,t.z]);}
 const ids=new Set(anchors.map(a=>a.id));assert.equal(ids.size,anchors.length);
});
test('deset dalších stromů a tři alternativní body na existujících kmenech',()=>{
 const decks=Object.values(require('./base-layout.js').decks),trees=R.fixed();
 const overlap=trees.filter(t=>decks.some(d=>d.tree&&Math.hypot(d.tree[0]-t.x,d.tree[1]-t.z)<.1));
 assert.deepEqual(overlap.map(t=>t.id),['mid:0','mid:5','mid:6']);assert.equal(trees.length-overlap.length,10);
});
test('migrace zachová trám na novém stromu a opakované načtení beze změny',()=>{
 const s={day:4,inv:{klady:0},d2:{beams:[{id:'t42',a:'beam:main-low',b:'beam:mid:0',len:5,cost:{klady:3,hrebiky:2}}]}};
 B.migrate(s);assert.equal(s.d2.beams.length,1);const before=JSON.stringify(s);B.migrate(s);assert.equal(JSON.stringify(s),before);
});
test('nový trám nesmí procházet jiným registrovaným kmenem',()=>{
 const s={day:5,inv:{klady:100,hrebiky:100},d2:{}},a=B.anchors(s),trees=R.fixed();let checked=0;
 for(const x of a)for(const y of a){if(x.id===y.id||!x.id.includes('mid:')||!y.id.includes('mid:'))continue;
  const dx=y.pos[0]-x.pos[0],dz=y.pos[2]-x.pos[2],len=Math.hypot(dx,dz);if(len<2||len>8)continue;
  const crossing=trees.some(t=>{if(Math.hypot(t.x-x.tree[0],t.z-x.tree[1])<.1||Math.hypot(t.x-y.tree[0],t.z-y.tree[1])<.1)return false;const u=((t.x-x.pos[0])*dx+(t.z-x.pos[2])*dz)/(len*len);return u>0&&u<1&&Math.hypot(t.x-x.pos[0]-u*dx,t.z-x.pos[2]-u*dz)<.5;});
  if(crossing){const r=B.check(s,{op:'build',a:x.id,b:y.id});assert.equal(r.ok,false);checked++;}
 }
 assert.ok(checked>0,'existují ověřitelné křížící se trasy');
});
