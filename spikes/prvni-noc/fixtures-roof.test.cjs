// Přesun pevného vybavení hlavní plošiny (ohniště, kozlík, regál) a plátěné střechy plošin.
// Pravidla bez DOM: campaign.js + base-layout.js. Spuštění: node --test spikes/prvni-noc/fixtures-roof.test.cjs
const {test}=require('node:test');const a=require('node:assert/strict');const C=require('./campaign.js'),B=require('./base-layout.js');
// Základna po třetím dni: hráčova plošina i Marta mají postele nahoře, dílna je (po přestěhování postelí) volnější.
const mk=(extra={})=>{const d2={...C.fresh(),marta:{here:false,level:0},stock:0,planks:0,sawing:0,tarp:true,stones:true,firePit:true,fuel:1,saw:true,cover:true,beds:true,
  shelf1:true,deck2:true,martaBedMoved:true,playerDeck:true,bridgeWest:true,bridgeFar:true,bridgeEast:true,...extra};
 return {day:4,stage2:'d4day',sytost:50,zdravi:100,inv:{klady:3,prkna:4,konzervy:0,brambory:0,plachty:1},d2};}; // plachty: od kola s autonomními střechami má každá boční střecha vlastní plachtu (konečný zdroj: kůlna)
const mv=(id,x,z)=>({op:'move',id:'fix:'+id,x,z});
const box=({at:[x,z],size:[w,d]})=>[x-w/2,z-d/2,x+w/2,z+d/2],hit=(p,q)=>p[0]<q[2]-1e-9&&p[2]>q[0]+1e-9&&p[1]<q[3]-1e-9&&p[3]>q[1]+1e-9;
const place=(type,deck,col,row,rot=0)=>({op:'place',type,deck,col,row,rot});

test('Výchozí polohy ohniště, kozlíku, dílenského stolu a regálu zůstávají (staré savy)',()=>{
 const s=mk();
 a.deepEqual(C.fixturePos(s,'fire'),[-1.5,-2.85]);a.deepEqual(C.fixturePos(s,'saw'),[-.78,-1.95]);
 a.deepEqual(C.fixturePos(s,'sawWork'),[-1.32,-1.95]);a.deepEqual(C.fixturePos(s,'shelf1'),[-.65,-2.62]);
 const v=C.fixtureView(s,'workshop');a.deepEqual(v.map(f=>f.id).sort(),['fix:fire','fix:saw','fix:shelf1']);
 a.deepEqual(v.map(f=>f.name).sort(),['Kozlík','Ohniště','Regál'].sort());
 for(const f of v)a.equal(f.aabb.length,4,f.id);
 a.deepEqual(C.fixtureView(s,'marta').map(f=>f.id),['fix:shelf2'],'Martina plošina má původní regál');a.deepEqual(C.fixtureView(s,'player'),[]);
});
test('Ohniště jde přesunout na volné místo; staré místo se uvolní, nové je rezerva',()=>{
 const s=mk();const r=C.applyFurniture(s,mv('fire',-2.25,-1.25));a.ok(r.ok,r.reason);
 a.deepEqual(C.fixturePos(s,'fire'),[-2.25,-1.25]);
 const pv=C.pinnedView(s,'workshop'),fire=pv.find(p=>p.id==='fire');a.deepEqual(fire.at,[-2.25,-1.25]);
 // na starém místě (-1.5,-2.85) už nic nestojí → židle tam jde; na novém ne
 s.d2.furnishing.stock.chair=3;
 const [l,b]=B.decks.workshop.rect,cellOf=(x,z)=>[Math.floor((x-l)/.5),Math.floor((z-b)/.5)];
 a.ok(C.checkFurniture(s,place('chair','workshop',...cellOf(-1.7,-3.0))).ok,'staré místo je volné');
 a.match(C.checkFurniture(s,place('chair','workshop',...cellOf(-2.25,-1.25))).reason,/pevné/);
});
test('Kozlík se přesouvá i s pracovním místem Marty; cíle staveb u kozlíku a regálu následují',()=>{
 const s=mk(),sawSite=C.sites['make:chair'],shelfSite=C.sites.shelf1;
 a.ok(C.applyFurniture(s,mv('saw',-1.5,-1.75)).ok);a.deepEqual(C.fixturePos(s,'saw'),[-1.5,-1.75]);
 a.deepEqual(C.fixturePos(s,'sawWork'),[-2.04,-1.75]);
 const ids=C.pinnedView(s,'workshop').filter(p=>p.id==='saw'||p.id==='sawWork').map(p=>p.id).sort();a.deepEqual(ids,['saw','sawWork']);
 a.ok(C.applyFurniture(s,mv('shelf1',-2.5,-.75)).ok);C.syncFixtures(s);
 a.equal(C.sites['make:chair'],sawSite,'pole sites se mění na místě (platform je drží odkazem)');
 a.deepEqual([...C.sites['make:chair']],[-1.5,2.96,-1.75]);a.deepEqual([...C.sites['make:table']],[-1.5,2.96,-1.75]);
 a.equal(C.sites.shelf1,shelfSite);a.deepEqual([...C.sites.shelf1],[-2.5,2.96,-.75]);
 // po ztrátě změn se sites vrátí na výchozí hodnoty (nová hra)
 C.syncFixtures(mk());a.deepEqual([...C.sites['make:chair']],[-.78,2.96,-1.95]);a.deepEqual([...C.sites.shelf1],[-.65,2.96,-2.62]);
});
test('Přesun odmítne: žebřík a další pevné vybavení, nábytek, mimo plošinu, mimo mřížku, nepostavené, neznámé',()=>{
 const s=mk();
 a.match(C.checkFurniture(s,mv('fire',-1.5,-1.25)).reason,/pevné/,'žebřík na hlavní plošinu');
 a.match(C.checkFurniture(s,mv('fire',-.75,-1.75)).reason,/pevné/,'kozlík');
 a.match(C.checkFurniture(s,mv('shelf1',-2.75,-2.5)).reason,/pevné/,'kmen');
 a.ok(!C.checkFurniture(s,mv('fire',-4.5,-1.25)).ok,'mimo plošinu');
 a.match(C.checkFurniture(s,mv('fire',-2.2,-1.3)).reason,/platn|mřížk/,'mimo čtvrtmetrovou mřížku');
 a.ok(!C.checkFurniture(s,{op:'move',id:'fix:vyhen',x:-2.25,z:-1.25}).ok,'neznámý kus');
 const t=mk({firePit:false});a.match(C.checkFurniture(t,mv('fire',-2.25,-1.25)).reason,/ještě nestojí/);
 const u=mk({saw:false});a.match(C.checkFurniture(u,mv('saw',-1.5,-1.75)).reason,/ještě nestojí/);
 const w=mk({shelf1:false});a.match(C.checkFurniture(w,mv('shelf1',-2.5,-.75)).reason,/ještě nestojí/);
 // nábytek: židle na místě, kam chci ohniště
 const f=mk();f.d2.furnishing.stock.chair=1;const [l,b]=B.decks.workshop.rect;
 a.ok(C.applyFurniture(f,place('chair','workshop',Math.floor((-2.25-l)/.5),Math.floor((-1.25-b)/.5))).ok);
 a.match(C.checkFurniture(f,mv('fire',-2.25,-1.25)).reason,/nábytek/i);
});
test('Přesouvat jde jen když se uvolnily postele (rezervy postelí platí do přestěhování)',()=>{
 const s=mk({martaBedMoved:false,playerDeck:false});
 for(const [id,x,z] of [['fire',-2.25,-1.25],['saw',-1.5,-1.75],['shelf1',-2.5,-1.5]])a.ok(!C.checkFurniture(s,mv(id,x,z)).ok,id);
});
test('Každé z pevných vybavení má na volné dílně aspoň jedno jiné platné místo',()=>{
 const s=mk();let n={fire:0,saw:0,shelf1:0};
 for(let x=-3.75;x<=-.25;x+=.25)for(let z=-3.25;z<=-.5;z+=.25)for(const id of Object.keys(n))if(C.checkFurniture(s,mv(id,x,z)).ok)n[id]++;
 for(const id of Object.keys(n))a.ok(n[id]>=3,`${id}: ${n[id]} míst`);
});
test('Regál po přesunu drží obsah a dál funguje (stash/unstash)',()=>{
 const s=mk();s.inv.konzervy=2;a.equal(C.stash(s,'shelf1','konzervy'),2);
 a.ok(C.applyFurniture(s,mv('shelf1',-2.5,-.75)).ok);a.equal(s.d2.store.shelf1.konzervy,2);
 a.equal(C.unstash(s,'shelf1','konzervy'),2);
});
test('Přesunuté vybavení přežije uložení; chybný nebo starý save padá na výchozí hodnoty',()=>{
 const s=mk();C.applyFurniture(s,mv('fire',-2.25,-1.25));
 const copy=C.migrate(JSON.parse(JSON.stringify(s)));a.deepEqual(C.fixturePos(copy,'fire'),[-2.25,-1.25]);
 const old=mk();delete old.d2.fixtures;a.deepEqual(C.fixturePos(C.migrate(old),'saw'),[-.78,-1.95]);
 const bad=mk();bad.d2.fixtures={fire:{at:'tady'},saw:{at:[1e9,0]},shelf1:{at:[NaN,1]}};C.migrate(bad);
 a.deepEqual(C.fixturePos(bad,'fire'),[-1.5,-2.85]);a.deepEqual(C.fixturePos(bad,'saw'),[-.78,-1.95]);a.deepEqual(C.fixturePos(bad,'shelf1'),[-.65,-2.62]);
 a.ok(!JSON.stringify(old).includes('NaN'));
});
test('Přesun vybavení nenaruší průchod: ladder a přístupové body zůstávají rezervované',()=>{
 const s=mk();
 for(let x=-3.75;x<=-.25;x+=.25)for(let z=-3.25;z<=-.5;z+=.25)for(const id of ['fire','saw','shelf1']){
  if(!C.checkFurniture(s,mv(id,x,z)).ok)continue;
  const t=mk();C.applyFurniture(t,mv(id,x,z));const pv=C.pinnedView(t,'workshop'),moved=pv.filter(p=>id==='saw'?['saw','sawWork'].includes(p.id):p.id===id);
  for(const acc of B.decks.workshop.pinned.filter(p=>/^(ladder|toMarta|toGarden|toWest)$/.test(p.id)))for(const m of moved)a.ok(!hit(box(m),box(acc)),`${id}@${x},${z} × ${acc.id}`);}
});

// ---------- střechy ----------
const ROOFABLE=['workshop','marta','player','west','far'];
test('Střecha: každá plošina kromě pěstební; pěstební dostane srozumitelný důvod',()=>{
 for(const id of ROOFABLE)a.equal(B.decks[id].roofable,true,id);
 a.equal(B.decks.garden.roofable,false);
 const s=mk({cover:false});
 for(const id of ROOFABLE)a.equal(C.roofStatus(s,id).allowed,true,id);
 const g=C.roofStatus(s,'garden');a.equal(g.allowed,false);a.match(g.reason,/pěstební/i);
 const r=C.checkFurniture(s,{op:'roof',deck:'garden'});a.equal(r.ok,false);a.match(r.reason,/pěstební/i);
 a.equal(C.applyFurniture(s,{op:'roof',deck:'garden'}).ok,false);a.ok(!s.d2.roofs?.garden);
 a.equal(C.roofStatus(s,'neexistuje').allowed,false);
});
test('Střecha na Martině plošině: plachta + 2 klády + 2 prkna, jednou, po zaplacení stojí',()=>{
 const s=mk({cover:false}),st=C.roofStatus(s,'marta');
 a.deepEqual(st.cost,{klady:2,prkna:2,plachty:1});a.equal(st.built,false);a.equal(st.canBuild,true);
 const r=C.applyFurniture(s,{op:'roof',deck:'marta'});a.ok(r.ok,r.reason);
 a.deepEqual([s.inv.klady,s.inv.prkna,s.inv.plachty],[1,2,0]);a.equal(s.d2.roofs.marta,true);a.equal(C.roofStatus(s,'marta').built,true);
 a.equal(C.applyFurniture(s,{op:'roof',deck:'marta'}).ok,false,'podruhé ne');a.deepEqual([s.inv.klady,s.inv.prkna],[1,2],'nic se neodečetlo');
 a.equal(C.roofStatus(s,'player').built,false,'ostatní plošiny beze změny');
});
test('Střecha nejde bez plachty, bez materiálu ani na plošině, která ještě nestojí',()=>{
 const t=mk();t.inv.plachty=0;a.match(C.checkFurniture(t,{op:'roof',deck:'marta'}).reason,/plachta.*kůlně/i);
 const tw=mk({tarp:false,cover:false});a.match(C.checkFurniture(tw,{op:'roof',deck:'workshop'}).reason,/plachta/i);
 const m=mk();m.inv.klady=1;const st=C.roofStatus(m,'marta');a.equal(st.canBuild,false);a.match(st.reason,/klád/);a.match(C.checkFurniture(m,{op:'roof',deck:'marta'}).reason,/klád/);
 const p=mk();p.inv.prkna=1;a.match(C.checkFurniture(p,{op:'roof',deck:'west'}).reason,/prkn/);
 const n=mk({bridgeWest:false});a.match(C.checkFurniture(n,{op:'roof',deck:'west'}).reason,/ještě nestojí/);
 a.deepEqual([m.inv.klady,m.inv.prkna],[1,4]);
});
test('Hlavní plošina: stávající plátno (d.cover) zůstává, cena 2 klády bez prken, nová střecha jen když ještě není',()=>{
 const s=mk();a.equal(C.roofStatus(s,'workshop').built,true);a.equal(C.applyFurniture(s,{op:'roof',deck:'workshop'}).ok,false);
 const t=mk({cover:false});t.inv.prkna=0;a.deepEqual(C.roofStatus(t,'workshop').cost,{klady:2});
 a.ok(C.applyFurniture(t,{op:'roof',deck:'workshop'}).ok);a.equal(t.d2.cover,true);a.equal(t.inv.klady,1);a.equal(t.inv.prkna,0);
});
test('Sloupky střechy neblokují přístupy a leží na plošině; rezervují místo až po postavení',()=>{
 for(const id of ROOFABLE.filter(i=>i!=='workshop')){const d=B.decks[id],posts=B.roofPosts(id),[l,b,r,f]=d.rect;
  a.ok(posts.length>=2,id+' má sloupky');
  for(const [x,z] of posts){a.ok(x>l&&x<r&&z>b&&z<f,id+' sloupek na plošině');
   for(const p of d.pinned.filter(q=>/^(ladder|bridge|to[A-Z]|path)/.test(q.id)))a.ok(!hit([x-.12,z-.12,x+.12,z+.12],box(p)),`${id} sloupek × ${p.id}`);}}
 a.deepEqual(B.roofPosts('garden'),[]);
 const s=mk({cover:false}),before=C.pinnedView(s,'player').length;
 C.applyFurniture(s,{op:'roof',deck:'player'});const after=C.pinnedView(s,'player');
 a.equal(after.length,before+B.roofPosts('player').length);
 const [px,pz]=B.roofPosts('player')[0],[l,b]=B.decks.player.rect;s.d2.furnishing.stock.chair=1;
 a.match(C.checkFurniture(s,place('chair','player',Math.floor((px-l)/.5),Math.floor((pz-b)/.5))).reason,/pevné/);
});
test('Střecha se nepostaví, pokud sloupek stojí v nábytku',()=>{
 const s=mk({cover:false}),[px,pz]=B.roofPosts('player')[0],[l,b]=B.decks.player.rect;s.d2.furnishing.stock.chair=1;
 a.ok(C.applyFurniture(s,place('chair','player',Math.floor((px-l)/.5),Math.floor((pz-b)/.5))).ok);
 const r=C.checkFurniture(s,{op:'roof',deck:'player'});a.equal(r.ok,false);a.match(r.reason,/sloup/i);
});
test('Déšť: spí se pod střechou nad postelí; dosavadní plátno dílny chrání dál (staré savy)',()=>{
 const rest=s=>{s.stage2='d4rest';s.d2.rest=2.39;C.tick(s,.1,true);return s.d2.wet;};
 a.equal(rest(mk({cover:false})),true,'postel na hráčově plošině bez střechy → mokro');
 a.equal(rest(mk({cover:false,roofs:{player:true}})),false,'střecha nad postelí');
 a.equal(rest(mk({cover:false,roofs:{marta:true}})),true,'střecha jinde nepomůže');
 a.equal(rest(mk({cover:true})),false,'dosavadní plátno dílny chrání dál');
});
test('Starý save bez střech se dá načíst; střechy jsou v JSON a přežijí uložení',()=>{
 const s=mk({cover:false});delete s.d2.roofs;C.migrate(s);a.deepEqual(s.d2.roofs,{});
 C.applyFurniture(s,{op:'roof',deck:'far'});const c=C.migrate(JSON.parse(JSON.stringify(s)));a.equal(C.roofStatus(c,'far').built,true);
 const bad=mk({cover:false,roofs:{player:'ano',garden:true,xyz:true}});C.migrate(bad);
 a.deepEqual(bad.d2.roofs,{},'neplatné záznamy (hodnota ≠ true, pěstební, neznámá plošina) se zahodí');
});
