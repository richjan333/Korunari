// Dynamo/vodní kolo u potoka, elektrická lampa, kabel mezi skutečnými svorkami: pravidla, spotřeba kabelu, odpojení, uložení, staré savy.
// node --test spikes/prvni-noc/wires.test.cjs   (herní jednotky, ne reálná elektrotechnika)
const {test}=require('node:test');const a=require('node:assert/strict');const C=require('./campaign.js'),B=require('./base-layout.js'),W=require('./wires.js'),E=require('./energy.js');
const mk=(extra={},inv={})=>({day:5,stage2:'d5day',sytost:60,zdravi:70,inv:{klady:0,prkna:20,konzervy:0,brambory:0,osivo:0,hrebiky:10,voda:0,plachty:0,...inv},
 d2:{...C.fresh(),marta:{here:true,level:2},clock:20,stock:0,planks:0,tarp:true,stones:true,firePit:true,fuel:1,saw:true,cover:true,beds:true,deck2:true,martaBedMoved:true,
  playerDeck:true,bridgeWest:true,bridgeFar:true,bridgeEast:true,shelf1:true,shelf2:true,barrel:true,bucket:true,shed:true,shedCanvas:true,...extra}});
const give=(s,t,n=1)=>{const st=s.d2.furnishing.stock;st[t]=(st[t]||0)+n;};
const lampAt=(s,deck='workshop',pref=0)=>{give(s,'lamp');const dk=B.decks[deck];let k=pref;for(let c=0;c<Math.floor((dk.rect[2]-dk.rect[0])/.5);c++)for(let r=0;r<Math.floor((dk.rect[3]-dk.rect[1])/.5);r++){const cmd={op:'place',type:'lamp',deck,col:c,row:r,rot:0};if(C.checkFurniture(s,cmd).ok&&k--<=0)return C.applyFurniture(s,cmd).id;}throw new Error('lampa se nevešla');};
const withWheel=(s)=>{s.d2.dynamo=s.d2.wheel=true;return s;};
// ---------- zdroj: dynamo a kolo ----------
test('Dynamo: nalezne se u potoka až po sudu, dá dynamo + 30 m kabelu, jen jednou; kolo potřebuje dynamo, 4 prkna a 3 hřebíky a dynamo spotřebuje',()=>{
 const s=mk({barrel:false,dynamo:false},{});a.equal(C.can(s,'dynamo'),false,'bez sudu ne');s.d2.barrel=true;a.equal(C.can(s,'dynamo'),true);
 a.ok(C.use(s,'dynamo'));a.deepEqual([s.inv.dynamo,s.inv.kabel,s.d2.dynamo],[1,30,true]);a.equal(C.can(s,'dynamo'),false,'podruhé ne');
 const w=C.can(s,'wheel');a.equal(w,true);s.inv.hrebiky=2;a.equal(C.can(s,'wheel'),false,'hřebíky chybí (přijdou z kůlny)');s.inv.hrebiky=3;s.inv.prkna=3;a.equal(C.can(s,'wheel'),false);s.inv.prkna=4;
 a.ok(C.begin(s,'wheel'));for(let i=0;i<20&&s.d2.job;i++)C.tick(s,.5,true);a.deepEqual([s.d2.wheel,s.inv.dynamo,s.inv.prkna,s.inv.hrebiky],[true,0,0,0]);a.equal(C.can(s,'wheel'),false,'druhé kolo ne');
 const d4=mk({barrel:true});d4.day=3;a.equal(C.can(d4,'dynamo'),false,'odemčeno až od 4. dne');
 a.ok(C.sites.wheel&&C.sites.dynamo&&C.labels.wheel&&C.labels.dynamo);
});
test('Lampa: nábytek 1×1 za prkno + 2 hřebíky; vyrobit ji jde až když stojí kolo; patří na kteroukoli plošinu',()=>{
 a.ok(C.catalog.lamp);a.deepEqual(C.catalog.lamp.cost,{prkna:1,hrebiky:2});a.ok(C.fitsDeck('lamp','garden'));
 const s=mk();a.equal(C.can(s,'make:lamp'),false,'bez kola není co zapojit');withWheel(s);a.equal(C.can(s,'make:lamp'),true);
 s.inv.hrebiky=1;a.equal(C.can(s,'make:lamp'),false);a.match(C.labels['make:lamp'],/hřebík/i);
});
// ---------- svorky a kabel ----------
test('Svorky: zdroj existuje až po postavení kola; lampa má svorku na své poloze; svorky mají typ portu',()=>{
 const s=mk();a.deepEqual(W.terminals(s).map(t=>t.id),[]);withWheel(s);const l=lampAt(s);
 const t=W.terminals(s).filter(x=>x.kind!=='junction');a.deepEqual(t.map(x=>x.id).sort(),['lamp:'+l,'wheel'].sort());
 const wheel=t.find(x=>x.id==='wheel'),lamp=t.find(x=>x.id==='lamp:'+l);a.equal(wheel.kind,'source');a.equal(wheel.port,'out');a.equal(lamp.kind,'load');a.equal(lamp.port,'in');
 a.ok(Math.abs(wheel.pos[0]-C.sites.wheel[0])<1.5&&Math.abs(wheel.pos[2]-C.sites.wheel[2])<1.5);
 const v=C.furnitureView(s,'workshop').find(x=>x.id===l);a.ok(Math.abs(lamp.pos[0]-v.x)<.01&&Math.abs(lamp.pos[2]-v.z)<.01&&lamp.pos[1]>v.y);
});
test('Náhled a zapojení: délka, cena v metrech kabelu, spotřeba zásoby; zdroj↔lampa jde, odpojení vrátí přesně zaplacené',()=>{
 const s=withWheel(mk({},{kabel:30}));const l=lampAt(s),ids=['wheel','lamp:'+l];
 const pv=W.check(s,{op:'connect',a:ids[0],b:ids[1]});a.ok(pv.ok,pv.reason);a.ok(pv.length>9&&pv.length<30);a.equal(pv.cost,Math.ceil(pv.length));a.ok(pv.points.length>=8);a.equal(s.inv.kabel,30,'náhled nic neutratí');a.deepEqual(s.d2.wires||[],[]);
 const r=W.apply(s,{op:'connect',a:ids[0],b:ids[1]});a.ok(r.ok);a.equal(s.d2.wires.length,1);a.equal(s.inv.kabel,30-pv.cost);a.deepEqual([s.d2.wires[0].a,s.d2.wires[0].b,s.d2.wires[0].cost],[ids[0],ids[1],pv.cost]);
 const st=W.state(s);a.equal(st.levels['lamp:'+l].level,1);a.equal(st.lamps['lamp:'+l].text.length>0,true);
 const rm=W.apply(s,{op:'disconnect',id:s.d2.wires[0].id});a.ok(rm.ok);a.equal(s.inv.kabel,30,'vráceno přesně zaplacené – žádné dvojí účtování');a.equal(s.d2.wires.length,0);
 a.equal(W.state(s).levels['lamp:'+l].level,0);a.match(W.state(s).lamps['lamp:'+l].text,/kabel|odpoj|zdroj/i);
 a.equal(W.apply(s,{op:'disconnect',id:'w999'}).ok,false);
});
test('Omezení: stejný pár dvakrát ne, sám na sebe ne, neznámá svorka ne, nedostatek kabelu ne (a hlásí kolik chybí), příliš dlouhý kabel ne',()=>{
 const s=withWheel(mk({},{kabel:30}));const l=lampAt(s);W.apply(s,{op:'connect',a:'wheel',b:'lamp:'+l});
 a.match(W.check(s,{op:'connect',a:'lamp:'+l,b:'wheel'}).reason,/už|spoj/i);a.equal(W.check(s,{op:'connect',a:'wheel',b:'wheel'}).ok,false);a.equal(W.check(s,{op:'connect',a:'wheel',b:'lamp:f99'}).ok,false);
 const p=withWheel(mk({},{kabel:5}));const l2=lampAt(p);const r=W.check(p,{op:'connect',a:'wheel',b:'lamp:'+l2});a.equal(r.ok,false);a.match(r.reason,/Chybí \d+ m kabelu/);a.equal(p.inv.kabel,5);
 const z=withWheel(mk({},{kabel:99}));const far=lampAt(z,'far');const rf=W.check(z,{op:'connect',a:'wheel',b:'lamp:'+far});
 if(rf.length>W.MAX_LEN){a.equal(rf.ok,false);a.match(rf.reason,/delší/);}else a.ok(rf.ok);
 a.ok(W.MAX_LEN>=14&&W.MAX_LEN<=40);
});
test('Řetězení lamp, jas podle výkonu a oddělené sítě: lampa bez spoje se zdrojem nic nedostane, čtyři lampy na kolo 3 → každá 75 %',()=>{
 const s=withWheel(mk({},{kabel:99}));const ls=[lampAt(s,'workshop',0),lampAt(s,'workshop',3),lampAt(s,'west',0),lampAt(s,'far',0)];
 W.apply(s,{op:'connect',a:'wheel',b:'lamp:'+ls[0]});const r2=W.apply(s,{op:'connect',a:'lamp:'+ls[0],b:'lamp:'+ls[1]});if(!r2.ok)throw new Error(r2.reason);
 W.apply(s,{op:'connect',a:'lamp:'+ls[1],b:'lamp:'+ls[2]});let st=W.state(s);a.equal(st.levels['lamp:'+ls[2]].level,1);a.equal(st.levels['lamp:'+ls[3]].level,0,'čtvrtá bez spoje');
 W.apply(s,{op:'connect',a:'lamp:'+ls[2],b:'lamp:'+ls[3]});st=W.state(s);for(const l of ls)a.equal(st.levels['lamp:'+l].level,.75);a.match(st.lamps['lamp:'+ls[0]].text,/75/);
 // přerušení uprostřed: zbytek bez proudu
 const mid=s.d2.wires.find(w=>w.a==='lamp:'+ls[0]&&w.b==='lamp:'+ls[1]);W.apply(s,{op:'disconnect',id:mid.id});st=W.state(s);a.equal(st.levels['lamp:'+ls[0]].level,1);a.equal(st.levels['lamp:'+ls[1]].level,0);a.equal(st.levels['lamp:'+ls[3]].level,0);
});
test('Lampu s kabelem nejde přesunout ani uklidit (nejdřív odpojit); odpojená jde; po odpojení se kabel vrátí',()=>{
 const s=withWheel(mk({},{kabel:30}));const l=lampAt(s);W.apply(s,{op:'connect',a:'wheel',b:'lamp:'+l});
 a.match(C.checkFurniture(s,{op:'remove',id:l}).reason,/kabel/i);a.match(C.checkFurniture(s,{op:'move',id:l,col:0,row:0,rot:0}).reason,/kabel/i);
 W.apply(s,{op:'disconnect',id:s.d2.wires[0].id});a.ok(C.checkFurniture(s,{op:'remove',id:l}).ok);
});
// ---------- uložení a staré savy ----------
test('Uložení a načtení: spoje, zásoba kabelu a kolo přežijí JSON, migrace je idempotentní a nic nezdvojí',()=>{
 const s=withWheel(mk({},{kabel:30}));const l=lampAt(s);W.apply(s,{op:'connect',a:'wheel',b:'lamp:'+l});const left=s.inv.kabel;
 const j=JSON.parse(JSON.stringify(s));C.migrate(j);W.migrate(j);W.migrate(j);a.deepEqual(j.d2.wires,s.d2.wires);a.equal(j.inv.kabel,left);a.equal(W.state(j).levels['lamp:'+l].level,1);
});
test('Starý save bez energie: žádná pole navíc se neukáží, nic se nepřepíše; poškozená data se vyčistí a osiřelé spoje vrátí kabel právě jednou',()=>{
 const old=mk();delete old.d2.wires;delete old.inv.kabel;const copy=JSON.stringify(old);W.migrate(old);a.deepEqual(old.d2.wires,[]);a.equal(old.inv.kabel??0,0);a.deepEqual(W.terminals(old),[]);
 const bad=withWheel(mk({},{kabel:2}));const l=lampAt(bad);bad.d2.wires=[{id:'w1',a:'wheel',b:'lamp:'+l,len:10,cost:10},{id:'w2',a:'wheel',b:'lamp:'+l,len:10,cost:10},{id:'w3',a:'wheel',b:'lamp:fX',len:5,cost:5},{id:7,a:1,b:2},null,{id:'w4',a:'lamp:'+l,b:'lamp:'+l,len:1,cost:1}];
 W.migrate(bad);a.equal(bad.d2.wires.length,1,'duplicita, osiřelý, poškozený a smyčka pryč');a.equal(bad.inv.kabel,2+5,'osiřelý spoj vrátil svých 5 m, duplicita ne (nikdy nebyla zaplacená)');W.migrate(bad);a.equal(bad.inv.kabel,7,'podruhé nic');
 const nowheel=mk();const l3=lampAt(nowheel);nowheel.d2.wires=[{id:'w1',a:'wheel',b:'lamp:'+l3,len:9,cost:9}];nowheel.inv.kabel=0;W.migrate(nowheel);a.deepEqual(nowheel.d2.wires,[]);a.equal(nowheel.inv.kabel,9);
 void copy;
});
test('Uzly pro energy.js: jen existující svorky, zdroj 3 jednotky, lampa 1; práce s energy.levels dává stejné výsledky',()=>{
 const s=withWheel(mk({},{kabel:30}));const l=lampAt(s);W.apply(s,{op:'connect',a:'wheel',b:'lamp:'+l});const g=W.graph(s);
 a.deepEqual(g.nodes.filter(n=>!n.id.startsWith('anchor:')).map(n=>[n.id,n.kind,n.power]).sort(),[['lamp:'+l,'load',1],['wheel','source',3]].sort());a.equal(g.edges.length,1);a.equal(E.levels(g.nodes,g.edges)['lamp:'+l].level,1);
});
// ---------- mezikotvy na skutečných kmenech (jen spojovací uzly) ----------
const anchorIds=s=>W.terminals(s).filter(t=>t.kind==='junction').map(t=>t.id);
test('Mezikotvy: jen po postavení kola, jen na kmenech skutečných plošin (poloha u kmene z base-layout), bez lávky na západ/daleko nejsou, mají česká jména',()=>{
 const s=mk({bridgeWest:false,bridgeFar:false});a.deepEqual(anchorIds(s),[]);withWheel(s);
 const base=anchorIds(s);a.deepEqual(base,['anchor:main']);
 const t=Object.fromEntries(W.terminals(withWheel(mk({bridgeWest:true,bridgeFar:true}))).filter(x=>x.kind==='junction').map(x=>[x.id,x]));
 a.deepEqual(Object.keys(t).sort(),['anchor:far','anchor:main','anchor:west']);
 const trunk=(deck)=>B.decks[deck].pinned.find(p=>p.id==='trunk').at;
 for(const [id,deck] of [['anchor:main','workshop'],['anchor:west','west'],['anchor:far','far']]){const tr=trunk(deck),p=t[id].pos;const d=Math.hypot(p[0]-tr[0],p[2]-tr[1]);
  a.ok(d>(B.decks[deck].trunkR||.6)-.01&&d<1.1,`${id} stojí u kmene (${d.toFixed(2)} m od osy)`);a.match(t[id].label,/smrk|kmen/i);a.equal(t[id].port,'any');a.ok(t[id].tree);}
 a.ok(!anchorIds(withWheel(mk({bridgeWest:false}))).includes('anchor:west'));
});
test('Trasa přes kotvu: dva segmenty se platí zvlášť, lampa svítí, kotva nic nespotřebuje ani nepřidá zdroj, rozpojení jednoho segmentu zhasne, odpojení vrací každý zvlášť',()=>{
 const s=withWheel(mk({},{kabel:60}));const l=lampAt(s);const lid='lamp:'+l;
 const p1=W.check(s,{op:'connect',a:'wheel',b:'anchor:main'}),p2=W.check(s,{op:'connect',a:'anchor:main',b:lid});a.ok(p1.ok&&p2.ok);
 a.equal(W.state(s).levels[lid].level,0,'náhledy nic nezapojí');a.equal(s.inv.kabel,60);
 a.ok(W.apply(s,{op:'connect',a:'wheel',b:'anchor:main'}).ok);a.equal(W.state(s).levels[lid].level,0,'jen do kotvy – lampa ještě nesvítí');
 a.ok(W.apply(s,{op:'connect',a:'anchor:main',b:lid}).ok);a.equal(s.inv.kabel,60-p1.cost-p2.cost);const st=W.state(s);a.equal(st.levels[lid].level,1);a.equal(st.lamps[lid].text,'Svítí naplno.');
 a.deepEqual(Object.keys(st.lamps),[lid],'kotva není lampa ani odběr');a.equal(W.graph(s).nodes.filter(n=>n.kind==='source').length,1);a.equal(W.graph(s).nodes.find(n=>n.id==='anchor:main').power,0);
 const w2=s.d2.wires.find(w=>w.b===lid);W.apply(s,{op:'disconnect',id:w2.id});a.equal(W.state(s).levels[lid].level,0);a.equal(s.inv.kabel,60-p1.cost);
 W.apply(s,{op:'disconnect',id:s.d2.wires[0].id});a.equal(s.inv.kabel,60,'po odpojení obou přesně původní zásoba');
});
test('Kotvy: zdroj↔zdroj stále ne, kotva sama na sebe ne, stejný segment dvakrát ne, délka a kabel se hlídají na každém segmentu zvlášť',()=>{
 const s=withWheel(mk({bridgeWest:true,bridgeFar:true},{kabel:12}));a.equal(W.check(s,{op:'connect',a:'anchor:main',b:'anchor:main'}).ok,false);
 const r=W.check(s,{op:'connect',a:'wheel',b:'anchor:main'});a.equal(r.ok,false);a.match(r.reason,/Chybí \d+ m kabelu/);
 s.inv.kabel=40;a.ok(W.apply(s,{op:'connect',a:'wheel',b:'anchor:main'}).ok);a.match(W.check(s,{op:'connect',a:'anchor:main',b:'wheel'}).reason,/už spoj/i);
 a.ok(W.apply(s,{op:'connect',a:'anchor:main',b:'anchor:west'}).ok);a.ok(W.apply(s,{op:'connect',a:'anchor:west',b:'anchor:far'}).ok);
 const far=lampAt(s,'far');a.ok(W.apply(s,{op:'connect',a:'anchor:far',b:'lamp:'+far}).ok);a.equal(W.state(s).levels['lamp:'+far].level,1,'světlo dojde přes tři kmeny');
});
test('Migrace s kotvami: save s trasou přežije JSON; kotva po ztrátě plošiny osiří a vrátí kabel jednou; starý save bez kotev nic neztratí',()=>{
 const s=withWheel(mk({bridgeWest:true},{kabel:60}));const l=lampAt(s);for(const [x,y] of [['wheel','anchor:main'],['anchor:main','anchor:west'],['anchor:west','lamp:'+l]]){const r=W.apply(s,{op:'connect',a:x,b:y});if(!r.ok)throw new Error(r.reason);}
 const left=s.inv.kabel,j=JSON.parse(JSON.stringify(s));W.migrate(j);W.migrate(j);a.deepEqual(j.d2.wires,s.d2.wires);a.equal(j.inv.kabel,left);
 const lost=JSON.parse(JSON.stringify(s));lost.d2.bridgeWest=false;const paid=lost.d2.wires.filter(w=>w.a==='anchor:west'||w.b==='anchor:west').reduce((n,w)=>n+w.cost,0);W.migrate(lost);
 a.equal(lost.d2.wires.length,1);a.equal(lost.inv.kabel,left+paid);W.migrate(lost);a.equal(lost.inv.kabel,left+paid);
 const old=withWheel(mk({},{kabel:30}));const l2=lampAt(old);old.d2.wires=[{id:'w1',a:'wheel',b:'lamp:'+l2,len:12.3,cost:13}];old.d2.wireSerial=1;old.inv.kabel=17;W.migrate(old);a.equal(old.d2.wires.length,1);a.equal(old.inv.kabel,17);a.equal(W.state(old).levels['lamp:'+l2].level,1);
});
test('Vedení kabelu: po zemi leží, od plošiny visí, na podlaze je přichycené a nikde nejde pod zem',()=>{
 const s=withWheel(mk({},{kabel:30})),l=lampAt(s),T=Object.fromEntries(W.terminals(s).map(t=>[t.id,t])),A=T.wheel,B=T['lamp:'+l];
 for(const [x,y] of [[A,B],[B,A]]){const r=W.route(s,x,y,1.3),p=r.points;
  a.deepEqual(p[0],x.pos);a.ok(p.at(-1).every((v,i)=>Math.abs(v-y.pos[i])<1e-6));
  a.ok(p.every(q=>q.every(Number.isFinite)&&q[1]>=.04));
  const lying=p.filter(q=>q[1]<.05).length;a.ok(lying>12,'na zemi leží: '+lying);
  a.ok(r.clips.length>=2&&r.clips.every(q=>Math.abs(q[1]-(B.pos[1]-.55+.045))<1e-6),'svorky na podlaze');
  for(let i=1;i<p.length;i++)a.ok(Math.hypot(...p[i].map((v,k)=>v-p[i-1][k]))<1.3,'bez skoků');}
 const before=W.curve(A.pos,B.pos).length;a.equal(W.check(s,{op:'connect',a:A.id,b:B.id}).length,before,'délka a cena se nemění');
 const J={id:'j',kind:'junction',pos:[8,5,-9]},hung=W.route(s,B,J).points,floor=B.pos[1]-.55+.045,k=hung.findLastIndex(q=>Math.abs(q[1]-floor)<1e-6),span=hung.slice(k);
 const mid=span[Math.floor(span.length/2)];a.ok(mid[1]<(span[0][1]+span.at(-1)[1])/2-.3,'mezi stromy se prověsí');});
test('Nový svět: lampa a baterie na plošině jdou zapojit; zapojený kus nejde přesunout ani uklidit; nabití přežije načtení',()=>{
 const P=require('./platforms.js'),s=withWheel(mk({},{kabel:60}));s.world=P.fresh();C.syncFixtures(s);const pl=P.all(s)[0].id;
 const put=t=>{s.world.stock[t]=1;for(let c=0;c<9;c++)for(let r=0;r<9;r++){const x=C.applyFurniture(s,{op:'place',type:t,deck:pl,col:c,row:r,rot:0});if(x.ok)return t+':'+x.id;}throw new Error('nevejde se '+t);};
 const lamp=put('lamp'),bat=put('battery');for(const b of [lamp,bat])a.ok(W.apply(s,{op:'connect',a:'wheel',b}).ok,b);a.ok(W.state(s).lamps[lamp].level>0);
 const id=lamp.slice(5);a.match(C.checkFurniture(s,{op:'remove',id}).reason,/odpoj/);a.match(C.checkFurniture(s,{op:'move',id,deck:pl,col:0,row:0,rot:0}).reason,/odpoj/);
 s.d2.energy={charge:{[bat.slice(8)]:70}};W.migrate(s);a.equal(s.d2.energy.charge[bat.slice(8)],70);a.equal(s.d2.wires.length,2);
 const w=s.d2.wires.find(x=>x.b===lamp),k=s.inv.kabel;W.apply(s,{op:'disconnect',id:w.id});a.equal(s.inv.kabel,k+w.cost);a.ok(C.checkFurniture(s,{op:'remove',id}).ok);
});
