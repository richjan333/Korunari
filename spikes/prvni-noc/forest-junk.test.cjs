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
test('šrot je materiál jako hřebíky: v přehledu zásob, v regálu se počítá (regál s ním nejde uklidit) a výroba ho odečte právě jednou',()=>{
 const P=require('./platforms.js'),W=require('./world-game.js'),K=require('./stocks.js'),Z=require('./scrap.js');
 const s={day:4,stage2:'d4day',zdravi:100,sytost:80,inv:{klady:0,prkna:9,konzervy:0,brambory:0,hrebiky:0,srot:5},world:P.fresh(),d2:{...C.fresh(),clock:1,stones:true,firePit:true,saw:true,shelf1:true,marta:{here:true,level:1}}};C.syncFixtures(s);
 const row=()=>K.overview(s).rows.find(r=>r.key==='srot');a.deepEqual([row().player,row().total],[5,5]);
 a.equal(C.stash(s,'shelf1','srot'),5);a.deepEqual([row().player,row().shelf],[0,5]);a.equal(C.shelfContents(s,'shelf1').total,5);a.equal(C.shelfVisual(C.shelfContents(s,'shelf1')).scrap,3);
 s.world.stock.shelf=1;let id;for(let c=0;c<9&&!id;c++)for(let r=0;r<9&&!id;r++)id=C.applyFurniture(s,{op:'place',type:'shelf',deck:'pl1',col:c,row:r,rot:0}).id;a.ok(id);
 C.unstash(s,'shelf1','srot');C.stash(s,id,'srot');a.match(C.applyFurniture(s,{op:'remove',id}).reason,/vyprázdni/);C.unstash(s,id,'srot');a.equal(s.inv.srot,5);
 a.ok(C.assign(s,'make:fire'));for(let i=0;i<40&&!s.world.stock.fire;i++){const k=C.martaProject(s);if(k)C.beginMarta(s,k);C.tick(s,.5,true);}a.equal(s.world.stock.fire,1);a.equal(s.inv.srot,2,'tři kusy se spotřebovaly');
 const near=o=>({day:4,stage2:'d4day',sytost:100,inv:{konzervy:0,hrebiky:0,...o},d2:C.fresh()}),x=near(),y=near({konzervy:7});
 a.ok(Z.apply(x,'near').ok);a.equal(x.inv.srot,1);const r=Z.apply(y,'near');a.ok(r.ok,'plný batoh nezablokuje hřebíky a plachtu');a.equal(y.inv.srot||0,0);a.equal(y.inv.plachty,1);a.match(r.text,/neuneseš/);
});
