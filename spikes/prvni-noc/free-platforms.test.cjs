const test=require('node:test'), assert=require('node:assert/strict');
const C=require('./campaign.js'), TD=require('./tree-decks.js'), BW=require('./bridge-walk.js');
const W=require('./west-build.js'), U=require('./upper-build.js'), E=require('./tree-expedition.js');
const fixture=()=>({day:3,stage2:'d3day',level:1,x:-.9,y:2.96,z:-2.95,sytost:80,inv:{prkna:20,klady:8,hrebiky:0},d2:{...C.fresh(),freePlatforms:true,deck2:true,beds:true,marta:{here:true,level:2},soil:true}});
const spec={tree:'mid:1',y:3.2,mode:'center',side:0,w:2.5,d:2.5};

test('pevné projekty nelze založit a dříve postavené zůstanou v savu',()=>{
 const s=fixture();
 for(const k of ['deck','playerDeck','bridgeWest','bridgeEast','gardenDeck','bridgeFar']){
  assert.equal(C.can(s,k),false);assert.equal(C.assign(s,k),false);assert.equal(C.use(s,k),false);assert.equal(C.begin(s,k),false);
 }
 for(const r of [W.place(s),U.place(s),E.place(s),E.placeSecond(s)])assert.equal(r.ok,false);
 s.d2.queue=['gardenDeck','bridgeFar','shelf1'];s.d2.job={key:'playerDeck',actor:'marta'};
 s.d2.bridgeWest=s.d2.bridgeFar=true;
 C.migrate(s);assert.deepEqual(s.d2.queue,['shelf1']);assert.equal(s.d2.job,null);
 assert.equal(s.d2.bridgeWest,true);assert.equal(s.d2.bridgeFar,true);assert.equal(s.inv.prkna,20);
});

test('záhon nepotřebuje vlastní předdefinovanou plošinu',()=>{
 const s=fixture();assert.equal(C.gardenPlace(s).deck,'marta');assert.equal(C.use(s,'garden'),true);
 C.migrate(s);assert.equal(s.d2.garden,true);assert.equal(s.d2.gardenDeck,false);assert.equal(s.d2.bridgeEast,false);
 assert.equal(C.gardenPlace(s).level,2);
 const old=fixture();old.d2.bridgeEast=old.d2.garden=true;C.migrate(old);assert.equal(C.gardenPlace(old).deck,'garden');
});

test('volná plošina vyžaduje čtyři kroky a lávka je pochozí na obě strany i po načtení',()=>{
 const s=fixture(),apply=(op,q={})=>TD.applyDraft(s,{...q,op});
 assert.equal(TD.apply(s,{...spec,op:'build'}).ok,false);assert.equal(apply('construct').ok,false);
 assert.equal(apply('rope',spec).ok,true);assert.equal(apply('construct').ok,false);
 assert.equal(apply('plan',spec).ok,true);assert.equal(s.inv.prkna,20);
 s.level=2;assert.equal(apply('construct').ok,false);s.level=1;
 const built=apply('construct');assert.equal(built.ok,true,built.reason);assert.equal(built.span,'pending');
 assert.equal(TD.routes(s).length,0);assert.equal(s.inv.prkna,20-built.cost.prkna);
 TD.migrate(s);assert.equal(s.d2.treeDeckDraft.pending,built.id);
 const board=s.inv.prkna;s.inv.prkna=0;assert.equal(apply('link').ok,false);s.inv.prkna=board;
 assert.equal(apply('link').ok,true);assert.equal(s.d2.treeDeckDraft,undefined);
 const [r]=TD.routes(s),dx=r.to[0]-r.from[0],dz=r.to[2]-r.from[2];
 [s.x,s.y,s.z]=r.from;assert.equal(BW.enter(s,dx,dz),true);
 assert.equal(BW.move(s,dx/2,dz/2),true);const save=JSON.parse(JSON.stringify(s));TD.migrate(save);BW.restore(save);
 assert.equal(save.bridgeWalk.id,r.id);assert.equal(BW.move(save,dx,dz),true);assert.equal(save.level,built.level);
 assert.equal(BW.enter(save,-dx,-dz),true);assert.equal(BW.move(save,-dx*2,-dz*2),true);assert.equal(save.level,1);
});
