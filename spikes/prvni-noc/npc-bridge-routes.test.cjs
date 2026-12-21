// Navigace členů komunity přes reálné lávky (npc-bridge-routes.js). Modul zatím NENÍ zapojen do hry – testy ověřují jen čistá pravidla nad skutečnými lávkami z long-bridge.js / spans.js.
// node --test spikes/prvni-noc/npc-bridge-routes.test.cjs
const {test}=require('node:test');const a=require('node:assert/strict');
const C=require('./campaign.js'),BL=require('./base-layout.js'),S=require('./spans.js'),LB=require('./long-bridge.js'),R=require('./npc-bridge-routes.js');
const mk=(extra={},inv={})=>({day:5,stage2:'d5day',level:1,x:-2,y:2.96,z:-1,inv:{klady:20,prkna:80,hrebiky:40,kabel:0,...inv},d2:{...C.fresh(),deck2:true,playerDeck:true,bridgeWest:true,bridgeFar:true,bridgeEast:true,...extra}});
const span=(s,A,B)=>{const r=S.apply(s,{op:'build',a:A,b:B});a.ok(r.ok,r.reason);return r.id;};
const dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]);
const snap=s=>JSON.stringify(s);
const walk=(s,st,dt=.1,sp=1.5)=>{const pts=[];let cur=st,r;for(let i=0;i<2000;i++){r=R.step(s,cur,dt,sp);if(!r.ok)return {r,pts};pts.push(r);cur=r.st;if(r.done)break;}return {r,pts};};
test('Bez lávek (starý save): žádné lávky, trasa jen po žebřících, nic se nemění',()=>{
 const s=mk();s.d2.community={members:[{id:'jirka'}]};const before=snap(s);
 a.deepEqual(R.bridges(s),[]);const r=R.route(s,2,6);a.ok(r.ok);a.ok(r.steps.length>0&&r.steps.every(x=>x.type==='ladder'));
 a.deepEqual(R.route(s,2,2),{ok:true,steps:[],cost:0});a.equal(snap(s),before,'čistý modul nemění save');
 const old=mk();delete old.d2.spans;delete old.d2.longBridge;a.deepEqual(R.bridges(old),[]);a.equal(R.sanitize(old,{id:'x'}).changed,false);
});
test('Dlouhá lávka Marta↔zahrada: přístavní body a patra 2/6, 3D délka ≥ přímé, trasa ji vybere oběma směry',()=>{
 const s=mk();a.ok(LB.apply(s,{op:'build'}).ok);const br=R.bridges(s).find(b=>b.id==='long');a.ok(br);
 a.equal(br.a.level,2);a.equal(br.b.level,6);a.deepEqual(br.a.pos,LB.A);a.deepEqual(br.b.pos,LB.B);a.ok(br.length>=LB.LENGTH-1e-6&&br.length<LB.LENGTH+1);
 const f=R.route(s,2,6),b=R.route(s,6,2);a.deepEqual(f.steps.map(x=>x.type),['bridge']);a.deepEqual(b.steps.map(x=>x.type),['bridge']);
 a.deepEqual(f.steps[0].from.pos,LB.A);a.deepEqual(f.steps[0].to.pos,LB.B);a.deepEqual(b.steps[0].from.pos,LB.B);a.deepEqual(b.steps[0].to.pos,LB.A);
 a.ok(f.cost<R.route(mk(),2,6).cost,'lávka je kratší než objížďka žebříky');
});
test('Pohyb po oblouku: spojitý (žádná teleportace), konce přesně v přístavech, viditelné prověšení, oba směry, rychlost respektována',()=>{
 const s=mk();LB.apply(s,{op:'build'});const before=snap(s);
 for(const [from,to] of [[2,6],[6,2]]){const stp=R.route(s,from,to).steps[0],st=R.start(s,stp);a.ok(st);a.equal(st.dir,from===2?1:-1);
  const {r,pts}=walk(s,st,.05,1.6);a.ok(r.ok&&r.done);a.equal(r.level,to);a.deepEqual(r.pos,stp.to.pos);
  let prev=stp.from.pos,minY=1e9,lin=0;for(const p of pts){a.ok(dist(prev,p.pos)<=1.6*.05+.05,'krok '+dist(prev,p.pos));prev=p.pos;minY=Math.min(minY,p.pos[1]);}
  const mid=pts[Math.floor(pts.length/2)].pos,fr=(mid[1]-stp.from.pos[1])/(stp.to.pos[1]-stp.from.pos[1]);a.ok(Number.isFinite(mid[1]));
  const line=stp.from.pos[1]+(stp.to.pos[1]-stp.from.pos[1])*(hzFrac(stp,mid));a.ok(line-mid[1]>.1,'uprostřed visí pod spojnicí '+(line-mid[1]).toFixed(2));
  a.ok(Math.abs(pts[0].heading-Math.atan2(stp.to.pos[0]-stp.from.pos[0],stp.to.pos[2]-stp.from.pos[2]))<.3,'směr chůze k cíli');}
 a.equal(snap(s),before);
});
function hzFrac(stp,p){const A=stp.from.pos,B=stp.to.pos,dx=B[0]-A[0],dz=B[2]-A[2];return ((p[0]-A[0])*dx+(p[2]-A[2])*dz)/(dx*dx+dz*dz);}
test('Skutečné lávky z editoru: dvě různé trasy včetně >8 m; konce na výšce plošin; trasa přes ně existuje oba směry',()=>{
 const s=mk(),ids=[span(s,'st:marta:n1','st:garden:w1'),span(s,'st:west:w2','st:far:e2')];const v=R.bridges(s);a.equal(v.length,2);
 const long=v.find(b=>b.id===ids[0]);a.ok(long.length>8,'8 m+ '+long.length);a.equal(long.a.level,2);a.equal(long.b.level,6);
 for(const b of v){a.equal(b.a.pos[1],BL.byLevel[b.a.level].y);a.equal(b.b.pos[1],BL.byLevel[b.b.level].y);}
 const sp=S.view(s);for(const b of v){const w=sp.find(x=>x.id===b.id);a.deepEqual(b.a.pos,w.from);a.deepEqual(b.b.pos,w.to);}
 a.deepEqual(R.route(s,5,7).steps.map(x=>x.type+(x.id||'')),['bridge'+ids[1]]);a.deepEqual(R.route(s,7,5).steps.map(x=>x.type+(x.id||'')),['bridge'+ids[1]]);
 const r=R.route(s,2,6);a.deepEqual(r.steps.map(x=>x.id),[ids[0]]);
 for(const id of ids){const stp=R.route(s,v.find(b=>b.id===id).a.level,v.find(b=>b.id===id).b.level).steps[0],{r:end}=walk(s,R.start(s,stp));a.ok(end.done);}
});
test('Vícekroková trasa: lávka + žebřík/lávka dohromady; krok lávky má vždy platný start',()=>{
 const s=mk();span(s,'st:marta:s1','st:far:n1');span(s,'st:west:w2','st:far:e2');
 const r=R.route(s,2,5);a.ok(r.ok);a.ok(r.steps.some(x=>x.type==='bridge'));for(const x of r.steps.filter(y=>y.type==='bridge'))a.ok(R.start(s,x));
 a.equal(R.start(s,{type:'ladder'}),null);a.equal(R.start(s,null),null);
 const bogus={type:'bridge',id:'s99',from:{level:2,pos:[0,4.55,0]},to:{level:6,pos:[1,3.2,1]}};a.equal(R.start(s,bogus),null);
});
test('Zmizení lávky za chodu: přechod se přeruší bez ztráty člena, fallback = nejbližší přístav (jen z nutnosti)',()=>{
 for(const kind of ['long','span']){const s=mk();let id='long';if(kind==='long')LB.apply(s,{op:'build'});else id=span(s,'st:marta:n1','st:garden:w1');
  const stp=R.route(s,2,6).steps[0],st=R.start(s,stp);let cur=st;for(let i=0;i<6;i++)cur=R.step(s,cur,.1,1.5).st;
  if(kind==='long')s.d2.longBridge=null;else s.d2.spans=[];
  const r=R.step(s,cur,.1,1.5);a.equal(r.ok,false);a.ok(r.aborted);a.deepEqual(r.fallback.pos,stp.from.pos,'začátek přechodu → vrátí se na start');a.equal(r.fallback.level,2);
  const late={...cur,d:cur.len*.8};const r2=R.step(s,late,.1,1.5);a.deepEqual(r2.fallback.pos,stp.to.pos,'konec přechodu → doběhne na protější konec');a.equal(r2.fallback.level,6);
  a.deepEqual(R.bridges(s),[]);a.equal(R.route(s,2,6).steps.some(x=>x.type==='bridge'),false,'bez lávky žádná trasa přes ni');a.equal(R.start(s,stp),null,'nelze zahájit přechod přes zmizelou lávku');}
});
test('Pozměněná geometrie (posunutý bod ve vzduchu, špatné patro, NaN, neznámá stanice) lávku z navigace vyřadí',()=>{
 const base=()=>{const s=mk();span(s,'st:marta:n1','st:garden:w1');return s;};a.equal(R.bridges(base()).length,1);
 const tamper=fn=>{const s=base();fn(s.d2.spans[0]);return R.bridges(s).length;};
 a.equal(tamper(x=>x.from[1]+=1.2),0,'bod ve vzduchu');a.equal(tamper(x=>x.la=6),0,'patro neodpovídá výšce');a.equal(tamper(x=>x.to[0]=NaN),0,'NaN');a.equal(tamper(x=>x.a='st:nikde:n1'),0,'neznámá stanice');
 a.equal(tamper(x=>x.sag=-1),0,'záporné prověšení');a.equal(tamper(x=>{x.lb=x.la;}),0,'stejné patro');
 const s=base();s.d2.playerDeck=false;s.d2.deck2=false;a.equal(R.bridges(s).length,0,'Martina plošina nestojí');
 const m=base();const st=R.start(m,R.route(m,2,6).steps[0]);m.d2.spans[0].to[2]+=1.5;a.equal(R.step(m,st,.1,1).aborted,true,'změna geometrie za chodu');
});
test('Podlaha mezi stromy (patro 8) jako konec lávky: patro se přidá do grafu, bez podlahy nic',()=>{
 const Bm=require('./beams.js'),F=require('./floors.js');const s=mk();const b=Bm.apply(s,{op:'build',a:'beam:west-up',b:'beam:far-up'});a.ok(b.ok,b.reason);const f=F.apply(s,{op:'build',beam:b.id});a.ok(f.ok,f.reason);
 const ok=S.stations(s).filter(x=>x.deck==='floor').map(f=>S.stations(s).filter(y=>y.deck!=='floor').find(y=>S.check(s,{op:'build',a:f.id,b:y.id}).ok&&true)).length;
 const pair=(()=>{for(const f of S.stations(s).filter(x=>x.deck==='floor'))for(const y of S.stations(s).filter(x=>x.deck!=='floor')){const r=S.check(s,{op:'build',a:f.id,b:y.id});if(r.ok)return [f.id,y.id];}return null;})();
 if(!pair){console.log('POZNÁMKA: v tomto rozložení žádná platná lávka na podlahu – test pokrývá jen bez-podlahový graf');return;}
 const id=span(s,pair[0],pair[1]);const br=R.bridges(s).find(x=>x.id===id);a.ok(br);a.ok([br.a.level,br.b.level].includes(8));a.ok(R.route(s,br.a.level,br.b.level).ok);
 const none=mk();a.deepEqual(R.route(none,2,8),{ok:false,reason:'Patro nestojí.'});
});
test('canStart: noc, spánek, dialog, šplh, mrtvá hra, již probíhající přechod = ne; rozjetý přechod se nikdy nepřerušuje kvůli noci',()=>{
 a.ok(R.canStart({}).ok);for(const k of ['night','sleeping','dialog','climbing','dead','bridge'])a.equal(R.canStart({[k]:true}).ok,false,k);a.equal(R.canStart(null).ok,false);
 const s=mk();LB.apply(s,{op:'build'});const st=R.start(s,R.route(s,2,6).steps[0]);s.stage2='d5night';const r=R.step(s,st,.1,1.5);a.ok(r.ok,'step nezná noc – dokončí přechod');
});
test('Členové: eligible jen přijatí, occupied hlásí obsazené lávky (pro zákaz odebrání), žádné využití hráčova upperClimb',()=>{
 const s=mk();LB.apply(s,{op:'build'});const m={id:'jirka',level:2};s.d2.community={members:[m,{id:'vera'}],visitor:{id:'hruby'}};
 a.ok(R.eligible(s,m));a.equal(R.eligible(s,{id:'hruby'}),false);a.equal(R.eligible(s,null),false);a.deepEqual(R.occupied(s),[]);
 m.bridge=R.start(s,R.route(s,2,6).steps[0]);a.deepEqual(R.occupied(s),['long']);
 s.upperClimb={wing:9,t:.5};const before=JSON.stringify(s.upperClimb);R.step(s,m.bridge,.1,1.5);R.bridges(s);R.route(s,2,6);a.equal(JSON.stringify(s.upperClimb),before,'upperClimb se nečte ani nemění');
 a.equal(s.level,1);
});
test('Uložení a načtení: stav přechodu je JSON, po load pokračuje; zmizelá lávka vrátí člena na přístav; poškozená data nespadnou; starý člen beze změny',()=>{
 const s=mk();LB.apply(s,{op:'build'});const m={id:'jirka',level:2,x:0,z:0};s.d2.community={members:[m]};m.bridge=R.start(s,R.route(s,2,6).steps[0]);
 for(let i=0;i<5;i++){const r=R.step(s,m.bridge,.1,1.5);m.bridge=r.st;}
 const loaded=JSON.parse(JSON.stringify(s));const lm=loaded.d2.community.members[0];const san=R.sanitize(loaded,lm);a.equal(san.keep,true);a.equal(san.changed,false);a.ok(R.step(loaded,lm.bridge,.1,1.5).ok);
 const gone=JSON.parse(JSON.stringify(s));gone.d2.longBridge=null;const gm=gone.d2.community.members[0];const g=R.sanitize(gone,gm);a.equal(g.keep,false);a.equal(gm.bridge,null);a.equal(g.place.level,2);a.deepEqual(g.place.pos,LB.A);
 for(const bad of [{},{v:2},{v:1,id:'long',dir:2,d:0,len:9,a:{},b:{}},{v:1,id:'long',dir:1,d:NaN,len:9,a:{level:2,pos:LB.A},b:{level:6,pos:LB.B}},'x',5,[]]){const x={id:'q',bridge:bad};const r=R.sanitize(s,x);a.equal(r.keep,false);a.equal(x.bridge,null);}
 const plain={id:'vera',level:3};a.deepEqual(R.sanitize(s,plain),{keep:false,place:null,changed:false});a.equal('bridge' in plain,false);
 a.equal(R.step(s,null,.1,1).aborted,true);a.equal(R.step(s,{v:1},.1,1).ok,false);
});
test('Žádná duplicita zdrojů ani zásahy do savu: celý cyklus (trasa, přechod, přerušení, sanitize) nemění inventář ani lávky; neplatné vstupy nepadají',()=>{
 const s=mk();LB.apply(s,{op:'build'});span(s,'st:west:w2','st:far:e2');const inv=snap(s.inv),sp=snap(s.d2.spans),lb=snap(s.d2.longBridge);
 const st=R.start(s,R.route(s,2,6).steps[0]);walk(s,st);const m={id:'x',bridge:st};R.sanitize(s,m);R.occupied(s);
 a.equal(snap(s.inv),inv);a.equal(snap(s.d2.spans),sp);a.equal(snap(s.d2.longBridge),lb);
 for(const bad of [null,undefined,{},{d2:null},{d2:{}}]){R.bridges(bad);a.equal(R.route(bad,1,2).ok,false);}
 a.equal(R.route(s,'a',2).ok,false);a.equal(R.route(s,2,99).ok,false);a.equal(R.step(s,st,NaN,1).st.d,st.d);a.equal(R.step(s,st,.1,-3).st.d,st.d);a.equal(R.step(s,st,.1,Infinity).st.d,st.d);
});
test('Odebrání lávky pod členem ji nezablokuje samo: integrace musí ptát occupied(); kontrola, že rozhraní vrací stabilní id pro long i span',()=>{
 const s=mk();LB.apply(s,{op:'build'});const id=span(s,'st:west:w2','st:far:e2');const m1={id:'a',bridge:R.start(s,R.route(s,2,6).steps[0])},m2={id:'b',bridge:R.start(s,R.route(s,5,7).steps[0])};
 s.d2.community={members:[m1,m2]};a.deepEqual(R.occupied(s).sort(),['long',id].sort());m1.bridge=null;a.deepEqual(R.occupied(s),[id]);
});
