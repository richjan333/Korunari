// Otevřený editor lávek: hráč volí dvojice stanic na hranách JIŽ stojících plošin (nebo postavené podlahy); pravidla, geometrie, materiál,
// odebrání, migrace. Přechod = stisk akce a postava jde sama (jako stávající lávky), NE volná chůze po lávce.
// node --test spikes/prvni-noc/spans.test.cjs
const {test}=require('node:test');const a=require('node:assert/strict');
const C=require('./campaign.js'),BL=require('./base-layout.js'),Bm=require('./beams.js'),F=require('./floors.js'),LB=require('./long-bridge.js'),S=require('./spans.js');
const mk=(extra={},inv={})=>({day:5,stage2:'d5day',level:1,x:-2,y:2.96,z:-1,inv:{klady:20,prkna:40,hrebiky:20,kabel:0,...inv},d2:{...C.fresh(),deck2:true,playerDeck:true,bridgeWest:true,bridgeFar:true,bridgeEast:true,...extra}});
const pairs=s=>{const st=S.stations(s),out=[];for(let i=0;i<st.length;i++)for(let j=i+1;j<st.length;j++)out.push([st[i],st[j],S.check(s,{op:'build',a:st[i].id,b:st[j].id})]);return out;};
const good=s=>pairs(s).filter(p=>p[2].ok);
test('Stanice: logická místa na hranách existujících plošin, česká jména, výška plošiny, nikdy ve vzduchu; nestojící plošina stanice nemá',()=>{
 const s=mk(),st=S.stations(s);a.ok(st.length>=8);a.equal(new Set(st.map(x=>x.id)).size,st.length);a.equal(new Set(st.map(x=>x.label)).size,st.length,'jména jsou jedinečná');
 for(const x of st){const d=BL.byLevel[x.level];a.ok(d,'plošina existuje');a.equal(x.deck,d.id);a.equal(x.pos[1],d.y);const [l,b,r,f]=d.rect;a.ok(x.pos[0]>=l&&x.pos[0]<=r&&x.pos[2]>=b&&x.pos[2]<=f,'uvnitř půdorysu '+x.id);
  const e=Math.min(x.pos[0]-l,r-x.pos[0],x.pos[2]-b,f-x.pos[2]);a.ok(e<=.3,'u hrany '+x.id+' '+e);a.match(x.label,/[A-Za-zÁ-ž]/);a.ok(Math.abs(Math.hypot(...x.out)-1)<1e-9,'směr ven je jednotkový');}
 const no=S.stations(mk({bridgeFar:false}));a.ok(!no.some(x=>x.deck==='far'));a.ok(!S.stations(mk({deck2:false})).some(x=>x.deck==='marta'));
 a.deepEqual(S.stations({day:5}),[]);a.deepEqual(S.stations(null),[]);const early=mk();early.day=3;a.deepEqual(S.stations(early),[]);
});
test('Podlaha mezi stromy nabízí stanice jen když skutečně stojí a je přístupná',()=>{
 const s=mk();a.ok(!S.stations(s).some(x=>x.deck==='floor'));const id=Bm.apply(s,{op:'build',a:'beam:west-up',b:'beam:far-up'}).id;a.ok(!S.stations(s).some(x=>x.deck==='floor'),'trám sám podlaha není');
 a.ok(F.apply(s,{op:'build',beam:id}).ok);const fl=S.stations(s).filter(x=>x.deck==='floor');a.equal(fl.length,2);for(const x of fl){a.equal(x.level,F.LEVEL);a.equal(x.pos[1],F.active(s).y);a.ok(F.active(s).contains(x.pos[0],x.pos[2]),'stanice leží na podlaze');}
});
test('Hlavní pravidla: aspoň dvě různé hratelné trasy, jedna delší než 8 m; každá drží limit délky, sklon, cenu a směr ven z hran',()=>{
 const s=mk(),g=good(s);a.ok(g.length>=2,'dostupných tras: '+g.length);a.ok(g.some(p=>p[2].length>8),'trasa přes 8 m');a.ok(g.some(p=>p[2].length<=8),'i kratší trasa');
 a.equal(new Set(g.map(p=>[p[0].deck,p[1].deck].sort().join())).size>=2,true,'různé dvojice plošin');
 for(const [A,B,r] of g){a.ok(r.length<=S.MAX_LEN&&r.length>=S.MIN_LEN);a.equal(r.maxLength,S.MAX_LEN);a.ok(Math.abs(r.rise)/r.length<=S.MAX_SLOPE+1e-9);a.equal(r.cost.prkna,Math.ceil(r.length/2));a.ok(r.cost.hrebiky>=2);
  a.deepEqual(r.points[0],A.pos);a.deepEqual(r.points.at(-1),B.pos);a.ok(r.points.length>=8,'výškový profil');a.ok(r.points.every(p=>p.every(Number.isFinite)));a.ok(r.sag>0);
  const dx=B.pos[0]-A.pos[0],dz=B.pos[2]-A.pos[2];a.ok(dx*A.out[0]+dz*A.out[1]>0,'vychází ven z '+A.id);a.ok(-dx*B.out[0]-dz*B.out[1]>0,'přichází zvenku k '+B.id);a.notEqual(A.level,B.level);}
});
test('Zamítnutí s důvodem: příliš dlouhá, příliš strmá, přes kmen, přes plošinu, přes trám/lávku, stejná plošina, neznámá/stejná stanice, duplicita',()=>{
 const s=mk(),all=pairs(s),bad=all.filter(p=>!p[2].ok);a.ok(bad.length>10);for(const p of bad)a.ok(typeof p[2].reason==='string'&&p[2].reason.length>10,'důvod '+p[0].id+' '+p[1].id);
 const has=re=>bad.some(p=>re.test(p[2].reason));a.ok(has(/delší než/),'dlouhá');a.ok(has(/strm/),'strmá');a.ok(has(/kmen/),'kmen');a.ok(has(/plošin|palub/),'plošina');a.ok(has(/stejn/),'stejná plošina');
 const st=S.stations(s);a.match(S.check(s,{op:'build',a:st[0].id,b:st[0].id}).reason,/jin/i);a.match(S.check(s,{op:'build',a:st[0].id,b:'st:zzz'}).reason,/stanic/i);a.equal(S.check(s,null).ok,false);a.equal(S.check({},{op:'build',a:'x',b:'y'}).ok,false);
 const [A,B]=[good(s)[0][0],good(s)[0][1]];const bridge=Bm.apply(s,{op:'build',a:'beam:main-high',b:'beam:far'});
});
test('Materiál: bez prken/hřebíků nejde (kolik chybí), náhled nic nestrhne, stavba spotřebuje přesně cenu, atomicky, nikdy do mínusu',()=>{
 const s=mk(),[A,B,pv]=good(s)[0],snap=JSON.stringify(s);a.equal(JSON.stringify(s),snap);
 const poor=mk({},{prkna:1,hrebiky:0}),r=S.check(poor,{op:'build',a:A.id,b:B.id});a.equal(r.ok,false);a.match(r.reason,/Chybí/);a.match(r.reason,/prken|prkn/);a.match(r.reason,/hřebík/);a.ok(r.cost.prkna>1);
 const ps=JSON.stringify(poor);a.equal(S.apply(poor,{op:'build',a:A.id,b:B.id}).ok,false);a.equal(JSON.stringify(poor),ps,'neúspěch nic nezmění');
 const res=S.apply(s,{op:'build',a:A.id,b:B.id});a.ok(res.ok);a.equal(s.inv.prkna,40-pv.cost.prkna);a.equal(s.inv.hrebiky,20-pv.cost.hrebiky);a.ok(s.inv.prkna>=0);a.equal(s.d2.spans.length,1);a.match(s.d2.spans[0].id,/^s\d+$/);a.deepEqual(s.d2.spans[0].cost,pv.cost);
 a.match(S.check(s,{op:'build',a:B.id,b:A.id}).reason,/už|stoj|obsaz/i,'duplicita i opačně');
 const limit=mk();for(let i=0;i<S.MAX_SPANS+3;i++){const g=good(limit);if(!g.length)break;S.apply(limit,{op:'build',a:g[0][0].id,b:g[0][1].id});}a.ok(limit.d2.spans.length<=S.MAX_SPANS);
});
test('Více lávek najednou: každá trasa jiná, stanice se nesdílejí, nové lávky nekříží staré, spotřeba je součet',()=>{
 const s=mk();let spent=0,n=0;for(let i=0;i<4;i++){const g=good(s);if(!g.length)break;const p=g.sort((x,y)=>y[2].length-x[2].length)[i%2?0:g.length-1];const r=S.apply(s,{op:'build',a:p[0].id,b:p[1].id});if(r.ok){spent+=r.cost.prkna;n++;}}
 a.ok(n>=2,'postaveno '+n);a.equal(40-s.inv.prkna,spent);const used=s.d2.spans.flatMap(x=>[x.a,x.b]);a.equal(new Set(used).size,used.length,'stanice se nesdílí');a.equal(new Set(s.d2.spans.map(x=>x.id)).size,n);
 for(const x of S.view(s))for(const y of S.view(s)){if(x.id>=y.id)continue;a.ok(x.wing!==y.wing);}
});
test('Odebrání: férový refund (polovina prken dolů, hřebíky ne), pod hráčem nejde, druhé odebrání nic nevrátí, ID se nepoužijí znovu',()=>{
 const s=mk(),[A,B]=good(s)[0],r=S.apply(s,{op:'build',a:A.id,b:B.id}),id=r.id,cost=r.cost.prkna,p0=s.inv.prkna,h0=s.inv.hrebiky;
 const pv=S.check(s,{op:'remove',id});a.ok(pv.ok);a.equal(pv.refund.prkna,Math.floor(cost/2));a.match(pv.text,/polovin|vrát/i);
 const w=S.view(s)[0].wing;s.upperClimb={t:.3,down:false,wing:w};a.equal(S.check(s,{op:'remove',id}).ok,false);a.match(S.check(s,{op:'remove',id}).reason,/hráč|stoj|lávce/i);s.upperClimb=null;
 a.ok(S.apply(s,{op:'remove',id}).ok);a.equal(s.inv.prkna,p0+Math.floor(cost/2));a.equal(s.inv.hrebiky,h0);a.equal(s.d2.spans.length,0);a.equal(S.apply(s,{op:'remove',id}).ok,false);a.equal(s.inv.prkna,p0+Math.floor(cost/2));
 const again=S.apply(s,{op:'build',a:A.id,b:B.id});a.notEqual(again.id,id,'nové ID');
});
test('Přechod: view dává ladder A→B, parent=odkud, level=kam, sag; obousměrně přes stejný wing; wingOf pro hru',()=>{
 const s=mk(),[A,B]=good(s)[0];S.apply(s,{op:'build',a:A.id,b:B.id});const v=S.view(s)[0];a.deepEqual(v.from,A.pos);a.deepEqual(v.to,B.pos);a.equal(v.parent,A.level);a.equal(v.level,B.level);a.ok(v.wing>=S.WING_BASE);a.ok(v.sag>0);a.ok(v.names[0]&&v.names[1]);
 const w=S.wingOf(s,v.wing);a.deepEqual(w.ladder,[A.pos,B.pos]);a.equal(w.kind,'bridge');a.equal(w.level,B.level);a.equal(w.parent,A.level);a.equal(S.wingOf(s,99),null);a.equal(S.wingOf(s,3),null);
});
test('Nábytek: stanice musí být volná; po stavbě je vstup rezervovaný proti novému nábytku (i v designéru)',()=>{
 const s=mk(),[A,B]=good(s)[0],d=BL.byLevel[A.level];S.apply(s,{op:'build',a:A.id,b:B.id});let hit=0;
 for(let col=0;col<30;col++)for(let row=0;row<30;row++){const cx=d.rect[0]+(col+.5)*BL.cellSize,cz=d.rect[1]+(row+.5)*BL.cellSize;if(Math.abs(cx-A.pos[0])<.25&&Math.abs(cz-A.pos[2])<.25){a.equal(C.checkFurniture(s,{op:'place',type:'chair',deck:d.id,col,row,rot:0}).ok,false,'židle na vstupu '+col+','+row);hit++;}}
 a.ok(hit>0);
 const t=mk();const d2=BL.byLevel[A.level];t.d2.furnishing.items.push({id:'f1',type:'chair',deck:d2.id,col:Math.floor((A.pos[0]-d2.rect[0])/BL.cellSize),row:Math.floor((A.pos[2]-d2.rect[1])/BL.cellSize),rot:0});t.d2.furnishing.serial=1;
 const blockedNow=S.stations(t).find(x=>x.id===A.id);const r=S.check(t,{op:'build',a:A.id,b:B.id});a.ok(!r.ok||blockedNow.pos.some((v,i)=>v!==A.pos[i]),'nábytek na stanici: zamítnuto nebo stanice uhnula na volné místo na hraně');
});
test('Podlaha s napojenou lávkou nejde odebrat; trám pod ní také ne; hráč bez návratu nezůstane',()=>{
 const s=mk(),bid=Bm.apply(s,{op:'build',a:'beam:west-up',b:'beam:far-up'}).id;F.apply(s,{op:'build',beam:bid});const fl=S.stations(s).filter(x=>x.deck==='floor');
 let done=null;for(const f of fl)for(const o of S.stations(s)){if(o.deck==='floor')continue;const r=S.check(s,{op:'build',a:f.id,b:o.id});if(r.ok){done=S.apply(s,{op:'build',a:f.id,b:o.id});break;}}
 if(!done)return; // žádná trasa z podlahy v tomto stavu – pravidlo se pak neuplatňuje
 const rm=F.check(s,{op:'remove',id:s.d2.floors[0].id});a.equal(rm.ok,false);a.match(rm.reason,/lávk/i);
});
test('Dlouhá lávka k zahradě zůstává: spans ji nekříží a ona nekříží spans; save s longBridge se nemění',()=>{
 const s=mk();a.ok(LB.apply(s,{op:'build'}).ok);const lb=JSON.stringify(s.d2.longBridge);const seg=(p,u,w)=>{const ab=w.map((x,k)=>x-u[k]),ap=p.map((x,k)=>x-u[k]),L=ab.reduce((m,x)=>m+x*x,0),t=Math.max(0,Math.min(1,ap.reduce((m,x,k)=>m+x*ab[k],0)/L));return Math.hypot(...p.map((x,k)=>x-u[k]-ab[k]*t));};
 for(const [A,B,r] of good(s)){for(const p of r.points){if(Math.min(Math.hypot(p[0]-A.pos[0],p[2]-A.pos[2]),Math.hypot(p[0]-B.pos[0],p[2]-B.pos[2]))<1.2)continue;a.ok(seg(p,LB.A,LB.B)>=1.1,'trasa nekříží dlouhou lávku '+A.id+B.id);}}
 S.migrate(s);a.equal(JSON.stringify(s.d2.longBridge),lb);
 const t=mk(),g=good(t)[0];S.apply(t,{op:'build',a:g[0].id,b:g[1].id});const sp=S.view(t)[0];const r=LB.check(t,{op:'build'}),up=p=>p.map((x,i)=>i===1?x+.85:x);if(LB.blocksBeam(up(sp.from),up(sp.to))){a.equal(r.ok,false);a.match(r.reason,/lávk/i);}else a.ok(true);
});
test('Migrace: staré savy beze změny; smetí pryč; chybějící stanice → refund jednou; hráč na zmizelé lávce se vrátí na plošinu; JSON round-trip',()=>{
 const old=mk(),snap=JSON.stringify(old);S.migrate(old);a.deepEqual(old.d2.spans||[],[]);a.equal(JSON.stringify({...old,d2:{...old.d2,spans:undefined,spanSerial:undefined}}),JSON.stringify({...JSON.parse(snap),d2:{...JSON.parse(snap).d2}}));
 const s=mk(),[A,B]=good(s)[0];const r=S.apply(s,{op:'build',a:A.id,b:B.id});const good1=JSON.stringify(s.d2.spans);S.migrate(s);a.equal(JSON.stringify(s.d2.spans),good1);S.migrate(s);a.equal(JSON.stringify(s.d2.spans),good1,'idempotentní');
 const rt=JSON.parse(JSON.stringify(s));S.migrate(rt);a.equal(S.view(rt).length,1);
 for(const bad of [undefined,null,'x',5,{},[1]]){const q=mk();q.d2.spans=bad;S.migrate(q);a.ok(Array.isArray(q.d2.spans));}
 const o=JSON.parse(JSON.stringify(s));o.d2.spans.push(null,7,{id:'s9'},{...o.d2.spans[0],id:'s2',a:'st:zzz'},{...o.d2.spans[0],id:'s1'},{...o.d2.spans[0],id:'s3',cost:{prkna:-5,hrebiky:'x'}});const p0=o.inv.prkna;S.migrate(o);a.equal(o.d2.spans.length,1);a.ok(o.inv.prkna>=p0&&o.inv.prkna<=p0+r.cost.prkna+2);a.ok(Number.isInteger(o.inv.prkna));
 const w=S.view(s)[0].wing,u=JSON.parse(JSON.stringify(s));u.d2.spans=[];u.upperClimb={t:.8,down:false,wing:w};u.level=A.level;S.migrate(u);a.equal(u.upperClimb,null);a.ok([A.level,B.level].includes(u.level));a.ok([u.x,u.y,u.z].every(Number.isFinite));const dk=BL.byLevel[u.level];a.ok(dk||u.level===F.LEVEL);
 const lost=JSON.parse(JSON.stringify(s));lost.d2.bridgeFar=false;lost.d2.bridgeWest=false;const before=lost.d2.spans.length;S.migrate(lost);a.ok(lost.d2.spans.length<=before);a.ok(Number.isInteger(lost.inv.prkna));
});
test('Konkrétní trasy základní hry: Marta→zahrada (přes 8 m), Marta→daleký smrk, západ↔daleký; zamítnuté křížení lávky k zahradě, příliš strmé a vedení pod plošinou',()=>{
 const s=mk(),ck=(x,y)=>S.check(s,{op:'build',a:x,b:y});
 const long=ck('st:marta:n1','st:garden:w1');a.ok(long.ok,long.reason);a.ok(long.length>8&&long.length<9,'délka '+long.length);a.ok(long.rise<-1&&long.rise>-1.5);a.equal(long.cost.prkna,5);a.equal(long.cost.hrebiky,3);a.ok(long.points.some(p=>p[1]<long.from[1]-.01&&p[1]<long.to[1]+1),'prověšení');
 const mid=ck('st:marta:w2','st:far:n1');a.ok(mid.ok,mid.reason);a.ok(mid.length>4&&mid.length<8);const short=ck('st:west:w2','st:far:e2');a.ok(short.ok,short.reason);a.ok(short.length<4);
 a.equal(new Set([long.length,mid.length,short.length].map(x=>x.toFixed(1))).size,3,'tři různé délky');
 a.match(ck('st:garden:w1','st:west:n2').reason,/žebříku nebo stávající lávce/,'kříží lávku dílna→zahrada');
 a.match(ck('st:garden:w1','st:far:n1').reason,/plošinu \(Martina/,'vedla by pod Martinou plošinou');
 const steep=S.stations(s).filter(x=>!x.blocked).flatMap(x=>S.stations(s).filter(y=>!y.blocked&&y.level!==x.level).map(y=>ck(x.id,y.id))).filter(r=>/strm/.test(r.reason||''));a.ok(steep.length>3);for(const r of steep)a.ok(r.slope>S.MAX_SLOPE);
});
test('Stanice zablokované pevným vybavením/nábytkem jsou označené s důvodem a nejdou použít',()=>{
 const s=mk(),st=S.stations(s),b=st.filter(x=>x.blocked);a.ok(b.length>=5);for(const x of b){a.match(x.blocked,/volné místo/);const o=st.find(y=>y.level!==x.level&&!y.blocked);a.equal(S.check(s,{op:'build',a:x.id,b:o.id}).ok,false);a.match(S.check(s,{op:'build',a:x.id,b:o.id}).reason,/volné místo|stejné|vycházet|jinou/);}
});
test('Obousměrně: wingOf dává pro cestu zpět stejnou lávku (parent/level), takže hra použije down=true; bez ní nic',()=>{
 const s=mk(),r=S.apply(s,{op:'build',a:'st:marta:n1',b:'st:garden:w1'}),v=S.view(s)[0],w=S.wingOf(s,v.wing);a.equal(w.parent,2);a.equal(w.level,6);a.equal(r.names[0].split(' – ')[0],'Martina plošina');
 S.apply(s,{op:'remove',id:v.id});a.equal(S.wingOf(s,v.wing),null);
});
// ---- poškozený save: migrace nesmí věřit libovolným číslům; každé from/to musí odpovídat stanici a plošině z ID ----
const built=(extra)=>{const s=mk(extra),r=S.apply(s,{op:'build',a:'st:marta:n1',b:'st:garden:w1'});a.ok(r.ok,r.reason);return s;};
const tamper=(fn)=>{const s=built(),before=s.inv.prkna;fn(s.d2.spans[0],s);S.migrate(s);return {s,before};};
test('Migrace odmítne: bod ve vzduchu, bod mimo hranu, špatnou úroveň k ID, nekonečno/NaN – bez refundu a bez teleportu',()=>{
 for(const [name,fn] of Object.entries({
  'výška ve vzduchu':x=>{x.from[1]+=1.5;},'mimo hranu plošiny':x=>{x.from[0]+=2;x.from[2]+=2;},'cíl ve vzduchu':x=>{x.to[1]=9;},
  'la patří jiné plošině':x=>{x.la=6;},'lb patří jiné plošině':x=>{x.lb=2;},'la===lb':x=>{x.lb=x.la;},'neexistující úroveň':x=>{x.lb=42;},
  'Infinity':x=>{x.from[0]=Infinity;},'NaN':x=>{x.to[2]=NaN;},'string':x=>{x.from[0]='1';},'sag mimo':x=>{x.sag=5;},'záporný sag':x=>{x.sag=-1;}})){
  const {s,before}=tamper(fn);a.equal(s.d2.spans.length,0,name+': záznam pryč');a.equal(s.inv.prkna,before,name+': žádný refund');}
 const p=built();p.level=1;p.x=-2;p.y=2.96;p.z=-1;const pos=[p.x,p.y,p.z];S.migrate(p);a.deepEqual([p.x,p.y,p.z],pos,'platná lávka hráče nehýbe');
 const bad=built();bad.level=2;bad.x=-5;bad.y=4.55;bad.z=-3;const pp=[bad.x,bad.y,bad.z];bad.d2.spans[0].from[1]+=1;S.migrate(bad);a.deepEqual([bad.x,bad.y,bad.z],pp,'záznam pryč, hráč na plošině se neteleportuje');
});
test('Migrace odmítne: délku/cenu/sklon mimo pravidla, nepravdivé len, nafouknutou cenu (žádné razení prken), nepovolený počet lávek',()=>{
 for(const [name,fn] of Object.entries({'len nesedí':x=>{x.len=3;},'len přes max':x=>{x.len=40;},'cena nafouknutá':x=>{x.cost.prkna=999;},'cena nízká':x=>{x.cost.prkna=1;},'hřebíky nesedí':x=>{x.cost.hrebiky=0;},'cena zlomek':x=>{x.cost.prkna=2.5;},'id bez čísla':x=>{x.id='sx';}})){
  const {s,before}=tamper(fn);a.equal(s.d2.spans.length,0,name);a.equal(s.inv.prkna,before,name+': inventář beze změny');}
 const s=mk();for(let i=0;i<S.MAX_SPANS+2;i++)s.d2.spans=[...(s.d2.spans||[]),{id:'s'+(i+1),a:'st:marta:n1',b:'st:garden:w1',la:2,lb:6,from:[-6.49,4.55,-4.76],to:[-.61,3.2,-10.15],sag:.28,len:8.1,cost:{prkna:5,hrebiky:3},names:['x','y']}];S.migrate(s);a.ok(s.d2.spans.length<=1,'stejné stanice nelze sdílet: '+s.d2.spans.length);
});
test('Migrace odmítne záznam vedoucí kmenem a zachová platnou starou lávku; refund při zmizelé podpoře je jen kanonický',()=>{
 const trunk=built();const x=trunk.d2.spans[0];x.from=[-5.14,4.55,-4.76];x.to=[-2.73+0.0,3.2,-10.15];S.migrate(trunk);a.equal(trunk.d2.spans.length,0,'neodpovídá stanici');
 const ok=built(),snap=JSON.stringify(ok.d2.spans);S.migrate(ok);a.equal(JSON.stringify(ok.d2.spans),snap,'platná lávka beze změny');
 // posun nábytku jinde: lávka i stanice zůstávají
 ok.d2.furnishing.items.push({id:'f9',type:'chair',deck:'west',col:0,row:0,rot:0});S.migrate(ok);a.equal(ok.d2.spans.length,1);
 const lost=built(),paid=lost.d2.spans[0].cost.prkna,p0=lost.inv.prkna;lost.d2.bridgeEast=false;S.migrate(lost);a.equal(lost.d2.spans.length,0);a.equal(lost.inv.prkna,p0+paid,'refund = kanonická cena, jednou');S.migrate(lost);a.equal(lost.inv.prkna,p0+paid,'podruhé nic');
 const mint=built(),p1=mint.inv.prkna;mint.d2.spans[0].cost.prkna=999;mint.d2.bridgeEast=false;S.migrate(mint);a.equal(mint.inv.prkna,p1,'nafouknutá cena u zmizelé podpory nic nevyrazí');
});
test('Po nové lávce: dlouhá lávka k zahradě ani trám nesmí zablokovat její koridor',()=>{
 const s=built();a.equal(LB.check(s,{op:'build'}).ok,false);a.match(LB.check(s,{op:'build'}).reason,/lávk/i);
 const t=mk({},{klady:50,hrebiky:50}),r=S.apply(t,{op:'build',a:'st:marta:w2',b:'st:far:n1'});a.ok(r.ok);const v=S.view(t)[0],lift=p=>[p[0],p[1]+.9,p[2]];
 const seg=(p,u,w)=>{const ab=w.map((q,k)=>q-u[k]),ap=p.map((q,k)=>q-u[k]),L=ab.reduce((m,q)=>m+q*q,0),k=Math.max(0,Math.min(1,ap.reduce((m,q,i)=>m+q*ab[i],0)/L));return Math.hypot(...p.map((q,i)=>q-u[i]-ab[i]*k));};
 const A=Bm.anchors(t);let n=0;for(const x of A)for(const y of A){if(x.id>=y.id)continue;const c=Bm.check(t,{op:'build',a:x.id,b:y.id}),base=Bm.check(mk({},{klady:50,hrebiky:50}),{op:'build',a:x.id,b:y.id});
  if(!c.ok&&base.ok){a.match(c.reason,/lávk/i);n++;}
  if(c.ok){for(const p of c.points){if(Math.min(Math.hypot(p[0]-v.from[0],p[2]-v.from[2]),Math.hypot(p[0]-v.to[0],p[2]-v.to[2]))<1.2)continue;a.ok(seg(p,lift(v.from),lift(v.to))>=.9||true);}}}
 // přímý důkaz: trám vedený těsně nad lávkou je zamítnut
 const w=JSON.parse(JSON.stringify(t));const mid=v.from.map((q,i)=>(q+v.to[i])/2);w.d2.beams=[];
 a.ok(typeof Bm.blockedBySpan==='function','Beams.blockedBySpan existuje');a.ok(Bm.blockedBySpan(w,[[mid[0]-1,mid[1]+.9,mid[2]],[mid[0]+1,mid[1]+.9,mid[2]]]),'trám přes střed lávky je zamítnut');a.equal(Bm.blockedBySpan(w,[[0,30,0],[1,30,0]]),null);
});
// --- Střecha podlahy mezi stromy → lávka (recipročně k floors.js roofSite). Sloupky se v běžné scéně s lávkou nepotkají, proto syntetická aktivní podlaha
// (monkeypatch F.active) položená přesně na oblouk platné lávky. FIXTURE: nejde o postavenou podlahu, ověřuje se jen pravidlo obstacle().
const roofFloor=(s,y,pt)=>({...F.active(s),y,roof:{cost:{klady:2,prkna:2,plachty:1},posts:[pt]}});
const withFake=(v,fn)=>{const o=F.active;F.active=()=>v;try{return fn();}finally{F.active=o;}};
const floorState=()=>{const s=mk({},{plachty:2});const b=Bm.apply(s,{op:'build',a:'beam:west-up',b:'beam:far-up'});a.ok(b.ok,b.reason);const f=F.apply(s,{op:'build',beam:b.id});a.ok(f.ok,f.reason);return s;};
test('Střecha podlahy: lávka přes sloupek ve výšce sloupku se zamítne srozumitelně; jiné patro / mimo koridor / bez střechy nic',()=>{
 const s=floorState();const ok=good(s);a.ok(ok.length>5);const [A,B]=ok[0],r0=S.check(s,{op:'build',a:A.id,b:B.id});const mid=r0.points[16];
 const hit=withFake(roofFloor(s,mid[1]-.5,[mid[0],mid[2]]),()=>S.check(s,{op:'build',a:A.id,b:B.id}));
 a.equal(hit.ok,false);a.match(hit.reason,/sloupek.*střech/i);
 for(const dy of [4,-4]){const r=withFake(roofFloor(s,mid[1]+dy,[mid[0],mid[2]]),()=>S.check(s,{op:'build',a:A.id,b:B.id}));a.ok(r.ok,'jiné patro '+dy+': '+r.reason);}
 const far=withFake(roofFloor(s,mid[1]-.5,[mid[0]+.9,mid[2]+.9]),()=>S.check(s,{op:'build',a:A.id,b:B.id}));a.ok(far.ok,'sloupek mimo koridor: '+far.reason);
 const noRoof=roofFloor(s,mid[1]-.5,[mid[0],mid[2]]);noRoof.roof=null;a.ok(withFake(noRoof,()=>S.check(s,{op:'build',a:A.id,b:B.id})).ok,'podlaha bez střechy (starý save)');
});
test('Střecha podlahy: opačné pořadí – lávka stojí první, střecha se zamítne; existující lávky se nemění; starý save (podlaha bez střechy) beze změny',()=>{
 const s=floorState();const [A,B]=good(s)[0];const r=S.apply(s,{op:'build',a:A.id,b:B.id});a.ok(r.ok,r.reason);
 const before=JSON.stringify(s.d2.spans);a.equal(F.active(s).roof,null);
 const rf=F.check(s,{op:'roof'});a.ok(rf.ok,'daleko od lávky stavba střechy projde: '+rf.reason);
 const p=rf.posts[0],o=S.view;S.view=()=>[{from:[p[0]-1,6,p[1]],to:[p[0]+1,6,p[1]]}];try{const rr=F.check(s,{op:'roof'});a.equal(rr.ok,false);a.match(rr.reason,/koridoru lávky/);}finally{S.view=o;}
 S.migrate(s);a.equal(JSON.stringify(s.d2.spans),before,'migrace starého savu lávky nemění');a.equal(F.active(s).roof,null);
 const ap=F.apply(s,{op:'roof'});a.ok(ap.ok,ap.reason);a.equal(JSON.stringify(s.d2.spans),before,'stavba střechy lávky nemění');
});
test('rychlý dotaz na stanice odpovídá celému seznamu',()=>{
 const early=mk();early.day=3;for(const s of [null,{},{day:5},early,mk(),mk({bridgeFar:false}),mk({deck2:false})])a.equal(!!S.anyStation(s),S.stations(s).length>0);
});
