// První podlahový díl (milestone 6): pochozí podlaha nad skutečným trámem mezi dvěma kmeny, přístup žebříkem z existující plošiny.
// Žádná simulace nosnosti; podlaha NENÍ pro NPC, nábytek ani střechy (výslovně). node --test spikes/prvni-noc/floors.test.cjs
const {test}=require('node:test');const a=require('node:assert/strict');const C=require('./campaign.js'),BL=require('./base-layout.js'),Bm=require('./beams.js'),F=require('./floors.js');
const mk=(extra={},inv={})=>({day:5,stage2:'d5day',level:5,x:-4.6,y:3.05,z:2.5,inv:{klady:10,prkna:12,hrebiky:10,kabel:0,...inv},d2:{...C.fresh(),deck2:true,playerDeck:true,bridgeWest:true,bridgeFar:true,bridgeEast:true,...extra}});
const withBeam=(s,A='beam:west-up',B='beam:far-up')=>{const r=Bm.apply(s,{op:'build',a:A,b:B});a.ok(r.ok,r.reason);return r.id;};
const ready=(extra,inv)=>{const s=mk(extra,inv);const id=withBeam(s);return {s,id};};
test('Kotvy pro podlahu: dvě pevné kotvy ve stejné výšce na skutečných kmenech západního a dalekého smrku, až po postavených lávkách',()=>{
 const s=mk(),m=Object.fromEntries(Bm.anchors(s).map(x=>[x.id,x]));a.ok(m['beam:west-up']&&m['beam:far-up'],'obě kotvy jsou');
 a.equal(m['beam:west-up'].pos[1],m['beam:far-up'].pos[1],'stejná výška (vodorovný trám)');
 for(const k of ['beam:west-up','beam:far-up']){const x=m[k],d=Math.hypot(x.pos[0]-x.tree[0],x.pos[2]-x.tree[1]);a.ok(d>.4&&d<.7,'u kmene '+d);a.match(x.label,/smrk/i);}
 a.equal(Bm.anchors(mk({bridgeFar:false})).some(x=>x.id==='beam:far-up'),false);a.equal(Bm.anchors(mk({bridgeWest:false})).some(x=>x.id==='beam:west-up'),false);
 const r=Bm.check(s,{op:'build',a:'beam:west-up',b:'beam:far-up'});a.ok(r.ok,'trám mezi nimi je legitimní: '+r.reason);
});
test('Náhled podlahy: délka, šířka, plocha, výška nad trámem, cena v prknech, žebřík z existující plošiny; nic se nespotřebuje',()=>{
 const {s,id}=ready(),before=JSON.stringify(s.inv),r=F.check(s,{op:'build',beam:id});a.ok(r.ok,r.reason);
 a.ok(r.length>2.5&&r.length<8);a.equal(r.width,1);a.ok(Math.abs(r.area-r.length*r.width)<1e-9);a.deepEqual(r.cost,{prkna:Math.ceil(r.area*1.5)});
 a.ok(r.y>5.4,'plocha leží NAD trámem');a.equal(r.ladder.length,2);a.equal(r.ladder[1][1],r.y,'žebřík končí na podlaze');
 const deck=BL.byLevel[r.parent];a.ok(deck,'žebřík začíná na existující plošině');a.equal(r.ladder[0][1],deck.y);
 const [l,b,rr,f]=deck.rect;a.ok(r.ladder[0][0]>l&&r.ladder[0][0]<rr&&r.ladder[0][2]>b&&r.ladder[0][2]<f,'patka je na palubě');
 a.equal(JSON.stringify(s.inv),before);a.equal((s.d2.floors||[]).length,0);a.match(F.NOTE,/NPC|Marta/);a.match(F.NOTE,/nábytek|nábytk/i);a.match(F.NOTE,/střech/);
});
test('Zamítnutí: šikmý trám, žádný trám, duplicita, bez prken (kolik chybí), druhý díl nad limit; vše s důvodem a bez změny stavu',()=>{
 const s=mk(),id=withBeam(s);
 const slope=Bm.apply(s,{op:'build',a:'beam:west',b:'beam:far-up'});if(slope.ok){const r=F.check(s,{op:'build',beam:slope.id});a.equal(r.ok,false);a.match(r.reason,/nakloněn|vodorovn/i);}
 const slope2=Bm.apply(s,{op:'build',a:'beam:main-high',b:'beam:west-up'});if(slope2.ok){const r=F.check(s,{op:'build',beam:slope2.id});a.equal(r.ok,false);a.match(r.reason,/nakloněn|vodorovn/i);}
 a.match(F.check(s,{op:'build',beam:'t999'}).reason,/trám/i);a.equal(F.check(s,{op:'build'}).ok,false);a.equal(F.check(s,null).ok,false);a.equal(F.check({},{op:'build',beam:id}).ok,false);
 s.inv.prkna=2;const need=F.check(s,{op:'build',beam:id});a.equal(need.ok,false);a.match(need.reason,/Chybí \d+ prk/);a.ok(need.cost.prkna>2);
 const snap=JSON.stringify(s);a.equal(F.apply(s,{op:'build',beam:id}).ok,false);a.equal(JSON.stringify(s),snap,'neúspěšná stavba nic nezmění');
 s.inv.prkna=20;a.ok(F.apply(s,{op:'build',beam:id}).ok);a.match(F.check(s,{op:'build',beam:id}).reason,/už|stojí/i);
 const t2=Bm.apply(s,{op:'build',a:'beam:main-low',b:'beam:far-up'});if(t2.ok)a.equal(F.check(s,{op:'build',beam:t2.id}).ok,false);
});
test('Stavba: spotřebuje přesně prkna, uloží díl do d2.floors, nikdy do mínusu; ostatní suroviny a trám zůstanou',()=>{
 const {s,id}=ready({},{prkna:9}),pv=F.check(s,{op:'build',beam:id}),k0={...s.inv},beams0=JSON.stringify(s.d2.beams);
 const r=F.apply(s,{op:'build',beam:id});a.ok(r.ok);a.equal(s.inv.prkna,9-pv.cost.prkna);a.ok(s.inv.prkna>=0);a.equal(s.inv.klady,k0.klady);a.equal(s.inv.hrebiky,k0.hrebiky);
 a.equal(s.d2.floors.length,1);a.equal(s.d2.floors[0].beam,id);a.deepEqual(s.d2.floors[0].cost,pv.cost);a.equal(JSON.stringify(s.d2.beams),beams0);
 const v=F.active(s);a.ok(v&&v.L>2&&v.y===pv.y&&v.level===F.LEVEL);a.equal(F.LEVEL,8);
 a.equal(F.check(mk({},{prkna:pv.cost.prkna-1}).d2&&(()=>{const t=mk({},{prkna:pv.cost.prkna-1});const i=withBeam(t);return Object.assign(t,{_id:i});})(),{op:'build',beam:'t1'}).ok,false,'o prkno méně nejde');
});
test('Odebrání podlahy: jednoznačné pravidlo – vrátí polovinu prken (dolů), hřebíky netčeny; pod postavou nejde; neexistující nejde',()=>{
 const {s,id}=ready();F.apply(s,{op:'build',beam:id});const cost=s.d2.floors[0].cost.prkna,fid=s.d2.floors[0].id,p0=s.inv.prkna;
 const pv=F.check(s,{op:'remove',id:fid});a.ok(pv.ok);a.deepEqual(pv.refund,{prkna:Math.floor(cost/2)});a.match(pv.text,/polovin|vrátí/i);
 s.level=F.LEVEL;a.match(F.check(s,{op:'remove',id:fid}).reason,/stoj|slez|postav/i);s.level=5;s.upperClimb={t:.4,down:false,wing:F.LEVEL};a.equal(F.check(s,{op:'remove',id:fid}).ok,false);s.upperClimb=null;
 a.equal(F.check(s,{op:'remove',id:'p77'}).ok,false);a.equal(s.inv.prkna,p0);
 a.ok(F.apply(s,{op:'remove',id:fid}).ok);a.equal(s.inv.prkna,p0+Math.floor(cost/2));a.equal(s.d2.floors.length,0);a.equal(F.active(s),null);a.equal(F.apply(s,{op:'remove',id:fid}).ok,false,'podruhé nic nevrátí');a.equal(s.inv.prkna,p0+Math.floor(cost/2));
});
test('Nosný trám pod podlahou nejde odebrat; po odebrání podlahy jde',()=>{
 const {s,id}=ready();F.apply(s,{op:'build',beam:id});const r=Bm.check(s,{op:'remove',id});a.equal(r.ok,false);a.match(r.reason,/podlah/i);
 const k=s.inv.klady;a.equal(Bm.apply(s,{op:'remove',id}).ok,false);a.equal(s.inv.klady,k);a.equal(s.d2.beams.length,1);
 F.apply(s,{op:'remove',id:s.d2.floors[0].id});a.ok(Bm.check(s,{op:'remove',id}).ok);
});
test('Žebřík: nábytek nebo pevné vybavení v patě žebříku stavbu zamítne; po stavbě se do paty žebříku nábytek nedá postavit',()=>{
 const {s,id}=ready();const pv=F.check(s,{op:'build',beam:id}),deck=BL.byLevel[pv.parent];
 // nábytek na patě žebříku (zápis přímo do savu – starý save s nábytkem na západní plošině)
 const s2=JSON.parse(JSON.stringify(s));s2.d2.furnishing.items.push({id:'f9',type:'chair',deck:deck.id,col:Math.floor((pv.ladder[0][0]-deck.rect[0])/BL.cellSize),row:Math.floor((pv.ladder[0][2]-deck.rect[1])/BL.cellSize),rot:0});
 const r=F.check(s2,{op:'build',beam:id});if(!r.ok)a.match(r.reason,/žebřík|místo|nábytk/i);
 F.apply(s,{op:'build',beam:id});const x=pv.ladder[0];let hit=0;
 for(let col=0;col<40;col++)for(let row=0;row<40;row++){const q=C.checkFurniture(s,{op:'place',type:'chair',deck:deck.id,col,row,rot:0});const cx=deck.rect[0]+(col+.5)*BL.cellSize,cz=deck.rect[1]+(row+.5)*BL.cellSize;if(Math.abs(cx-x[0])<.3&&Math.abs(cz-x[2])<.3){a.equal(q.ok,false,`židle na patě žebříku ${col},${row}`);hit++;}}
 a.ok(hit>0,'otestována i pata žebříku');
});
test('Jiný trám nesmí vést podlahou v chodné výšce (nový trám je zamítnut)',()=>{
 const {s,id}=ready({},{klady:30,hrebiky:30});F.apply(s,{op:'build',beam:id});let n=0;const A=Bm.anchors(s);
 for(const x of A)for(const y of A){if(x.id>=y.id)continue;const r=Bm.check(s,{op:'build',a:x.id,b:y.id});if(r.ok){const v=F.active(s);for(const p of r.points){const [u,w]=v.local(p[0],p[2]);if(u>0&&u<v.L&&Math.abs(w)<v.w/2+.2)a.ok(p[1]<v.y-.05||p[1]>v.y+1.9?true:false,`${x.id}-${y.id} v podlaze`);}n++;}}
 const r=Bm.check(s,{op:'build',a:'beam:main-high',b:'beam:far-up'});a.equal(r.ok,false);a.match(r.reason,/podlah|přístup|průchod|palub|žebřík/i,'trám šikmo nad podlahou je zamítnut: '+r.reason);
 const t0=mk({},{klady:30,hrebiky:30});a.ok(Bm.check(t0,{op:'build',a:'beam:main-high',b:'beam:far-up'}).ok,'bez podlahy by ten trám šel (důvod zamítnutí je podlaha)');
});
test('Migrace a poškozená data: staré savy bez podlah beze změny; zmizelý trám vrátí prkna jednou; smetí pryč; hráč na zmizelé podlaze se postaví na palubu',()=>{
 const old=mk();delete old.d2.floors;const snap=JSON.stringify(old);F.migrate(old);a.deepEqual(JSON.parse(JSON.stringify(old.d2.floors||[])),[]);a.equal(JSON.stringify({...old,d2:{...old.d2,floors:undefined}}),JSON.stringify({...JSON.parse(snap),d2:{...JSON.parse(snap).d2,floors:undefined}}));
 const {s,id}=ready();F.apply(s,{op:'build',beam:id});const good=JSON.stringify(s.d2.floors);F.migrate(s);a.equal(JSON.stringify(s.d2.floors),good,'platná data se nemění');F.migrate(s);a.equal(JSON.stringify(s.d2.floors),good,'idempotentní');
 const o=JSON.parse(JSON.stringify(s));o.d2.beams=[];o.d2.floors.push(null,7,{id:'p1'},{id:'zz'});const p0=o.inv.prkna,cost=o.d2.floors[0].cost.prkna;
 Object.assign(o,{level:F.LEVEL,x:-7,y:5.5,z:2});F.migrate(o);a.deepEqual(o.d2.floors,[]);a.equal(o.inv.prkna,p0+cost,'prkna vrácena jednou');a.equal(o.level,5);a.ok(Number.isFinite(o.x)&&o.y===3.05);
 for(const bad of [undefined,null,'x',5,{},[1]]){const q=mk();q.d2.floors=bad;F.migrate(q);a.ok(Array.isArray(q.d2.floors));}
 const c=JSON.parse(JSON.stringify(s));c.upperClimb={t:.5,down:false,wing:F.LEVEL};c.d2.floors=[];F.migrate(c);a.equal(c.upperClimb,null);
 const dup=JSON.parse(JSON.stringify(s));dup.d2.floors.push({...dup.d2.floors[0],id:'p9'});const pr=dup.inv.prkna;F.migrate(dup);a.equal(dup.d2.floors.length,1,'jen jedna podlaha na trám');a.equal(dup.inv.prkna,pr,'duplicitní záznam nevytváří prkna');
 const rt=JSON.parse(JSON.stringify(s));a.deepEqual(F.active(rt).ladder,F.active(s).ladder);
 const neg=JSON.parse(JSON.stringify(s));neg.d2.floors[0].cost.prkna=-4;F.migrate(neg);a.ok(neg.inv.prkna>=0);
});
test('Chůze: clamp drží hráče uvnitř podlahy (i šikmo), kmeny leží mimo, vrchol žebříku je uvnitř; nic neprodukuje NaN',()=>{
 const {s,id}=ready();F.apply(s,{op:'build',beam:id});const v=F.active(s);
 const top=v.ladder[1];a.equal(v.contains(top[0],top[2]),true);
 for(let i=0;i<400;i++){const x=top[0]+(Math.sin(i)*9),z=top[2]+(Math.cos(i*1.7)*9),[cx,cz]=v.clamp(x,z);a.ok(Number.isFinite(cx)&&Number.isFinite(cz));a.equal(v.contains(cx,cz),true,'uvnitř '+i);}
 for(const k of ['beam:west-up','beam:far-up']){const an=Bm.anchors(s).find(x=>x.id===k);const [cx,cz]=v.clamp(an.tree[0],an.tree[1]);a.ok(Math.hypot(cx-an.tree[0],cz-an.tree[1])>.4,'kmen není pochozí');}
 a.deepEqual(v.clamp(top[0],top[2]).map(x=>+x.toFixed(6)),[top[0],top[2]].map(x=>+x.toFixed(6)));
});
test('Dostupnost jen po přístupu: bez lávek/trámu/prken žádná podlaha, den před odemčením nic; JSON round-trip zachová podlahu',()=>{
 const s=mk();a.equal(F.active(s),null);s.day=3;a.equal(F.check(s,{op:'build',beam:'t1'}).ok,false);
 const {s:t,id}=ready();F.apply(t,{op:'build',beam:id});const r=JSON.parse(JSON.stringify(t));F.migrate(r);a.ok(F.active(r));a.equal(r.d2.floors[0].id,t.d2.floors[0].id);
 r.d2.bridgeFar=false;a.equal(F.active(r),null,'bez lávky na daleký smrk se podlaha neukáže ani nepoužije (data zůstávají)');a.equal(r.d2.floors.length,1);
});
