'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const W=require('./member-work.js');
function fixture(){
 const m={id:'jirka',level:1,x:0,y:2.96,z:0,pose:'idle'};
 const r={status:'reserved',id:'order',sourceId:'made-shelf',destId:'shelf1',item:'prkna',count:2};
 const s={day:5,d2:{plankDelivery:r,piles:[2],store:{'made-shelf':{prkna:2},shelf1:{prkna:0}}},inv:{}};
 const sites={'made-shelf':{key:'a',stand:{id:'made-shelf',at:[1,m.y,0],level:1}},shelf1:{key:'b',stand:{id:'shelf1',at:[2,m.y,0],level:1}}};
 const calls={move:0,pickup:0,deliver:0,furniture:0,transit:0};
 const ctx={dayFrac:.1,logs:[[0,0,0]],foot:[0,0,0],deckLevel:1,ratNear:()=>false,
  move:()=>{calls.furniture++;return 'moving';},dropSite:()=>[0,m.y,0],
  haul:{holds:()=>true,site:()=>({x:1,y:m.y,z:1,level:1}),candidate:()=>{calls.furniture++;return {id:'f'}}},
  planks:{shelf:id=>sites[id],stand:(_m,spec)=>spec.stand,inRange:(m,_spec,site)=>!m.link&&m.x===site.at[0],
   canApproach:()=>true,transit:()=>{calls.transit++;return 'fail';},
   move:(m,site)=>{calls.move++;m.x=site.at[0];return 'arrived';},
   pickup:(s,m,{status,...cargo})=>{calls.pickup++;s.d2.store[cargo.sourceId].prkna-=cargo.count;m.plankCargo=cargo;s.d2.plankDelivery={status:'carrying',id:cargo.id};return {ok:true};},
   deliver:(s,m,cargo)=>{calls.deliver++;s.d2.store.shelf1.prkna+=cargo.count;delete m.plankCargo;delete s.d2.plankDelivery;return {ok:true};}}};
 return {s,m,r,ctx,calls,sites,step:(dt=.1)=>W.step(s,m,ctx,dt),motion:()=>W.plankMotion(m)};
}
test('one dispatcher picks up and delivers exactly once, only on the two arrivals',()=>{
 const f=fixture();assert.equal(W.available(f.s,f.m,f.ctx),false);
 assert.equal(f.step(),true);assert.equal(f.m.plankCargo.count,2);assert.equal(f.step(),true);
 assert.equal(f.motion().phase,'delivered');assert.deepEqual(f.calls,{move:2,pickup:1,deliver:1,furniture:0,transit:0});
 for(let i=0;i<100;i++)f.step();
 assert.equal(f.calls.deliver,1);assert.equal(f.m.plankCargo,undefined);assert.equal(f.s.d2.store.shelf1.prkna,2);
});
test('moving without progress times out without touching the reservation',()=>{
 const f=fixture();f.ctx.planks.move=m=>{f.calls.move++;m.moving=true;return 'moving';};
 for(let i=0;i<30;i++)assert.equal(f.step(),true);
 assert.deepEqual(f.motion(),{id:'order',phase:'blocked',reasonCode:'NO_ROUTE',detail:'NO_PROGRESS'});
 assert.ok(f.calls.move>=19&&f.calls.move<=21);assert.equal(f.m.moving,false);assert.equal(f.s.d2.store['made-shelf'].prkna,2);
});
test('an arrival flag alone cannot authorize pickup; failed preflight also keeps source stock',()=>{
 for(const field of ['inRange','canApproach']){const f=fixture();f.ctx.planks[field]=()=>false;f.step();f.step();
  assert.equal(f.motion().phase,'blocked');assert.equal(f.motion().reasonCode,field==='inRange'?'NOT_IN_RANGE':'NO_ROUTE');
  assert.equal(f.calls.pickup,0);assert.equal(f.s.d2.store['made-shelf'].prkna,2);}
});
test('geometry change invalidates the old approach without stepping or spending cargo',()=>{
 const f=fixture();f.step();f.ctx.planks.move=()=>{f.calls.move++;return 'moving';};f.step();
 f.sites.shelf1.key='changed';f.step();assert.equal(f.motion().reasonCode,'ACCESS_CHANGED');
 assert.equal(f.calls.move,2);assert.equal(f.m.plankCargo.count,2);assert.equal(f.s.d2.store.shelf1.prkna,0);
});
test('existing log, furniture, food, sleep, and wake owners prevent pickup',()=>{
 for(const key of ['log','furniture','food','sleep','wake','meal']){const f=fixture();
  if(key==='log')f.m.carry=1;
  if(key==='furniture')f.m.haul={id:'f'};
  if(key==='food')f.s.d2.foodWork={jirka:{job:'gather',cargo:{item:'korinky',count:1}}};
  if(key==='sleep')f.m.pose='sleep';
  if(key==='wake')f.m.idleWake=[];
  if(key==='meal')f.m.meal={phase:'eat',carrying:true};
  f.step();assert.equal(f.calls.pickup,0,key);assert.equal(f.calls.move,0,key);assert.equal(f.m.plankCargo,undefined,key);
 }
});
test('noční pauza drží náklad na místě; neplatný spoj nepokračuje',()=>{
 const f=fixture();f.step();f.ctx.night=true;
 assert.equal(f.step(),true);assert.equal(f.m.plankCargo.count,2);assert.equal(f.calls.furniture,0);
 f.ctx.night=false;f.m.link={bridge:'missing'};f.step();
 assert.equal(f.motion().detail,'LINK_CHANGED');assert.equal(f.calls.transit,1);assert.equal(f.m.x,1);assert.equal(f.m.plankCargo.count,2);
});
test('destination arrival without live reach or capacity does not hand over or return cargo',()=>{
 for(const code of ['NOT_IN_RANGE','DEST_FULL']){const f=fixture();f.step();
  if(code==='NOT_IN_RANGE')f.ctx.planks.inRange=()=>false;
  else f.ctx.planks.deliver=()=>{f.calls.deliver++;return {ok:false,reasonCode:code};};
  for(let i=0;i<20;i++)f.step();
  assert.equal(f.motion().reasonCode,code);assert.equal(f.calls.deliver,code==='DEST_FULL'?1:0);
  assert.equal(f.calls.move,2);assert.equal(f.calls.furniture,0);assert.equal(f.m.plankCargo.count,2);
  assert.equal(f.s.d2.store[f.r.sourceId].prkna,0);assert.equal(f.s.d2.store.shelf1.prkna,0);
 }
});
