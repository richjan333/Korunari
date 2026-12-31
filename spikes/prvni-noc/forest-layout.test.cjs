// Rozšířený les: hranice světa, dosažitelnost míst, žádné pasti, stará část beze změny, staré uložené hry. node --test forest-layout.test.cjs
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const F=require('./forest-layout.js'),S=require('./scrap.js'),C=require('./campaign.js');
const R=.24,E=F.east(); // poloměr hráče s rezervou
const mk=(day=5,extra={},inv={})=>({day,stage2:`d${day}day`,sytost:80,zdravi:60,inv:{klady:0,prkna:0,konzervy:0,brambory:0,voda:0,osivo:0,hrebiky:0,...inv},d2:{...C.fresh(),...extra}});
const step=.2,W=F.WORLD,x0=F.EAST-1,nx=Math.floor((W[2]-x0)/step)+1,nz=Math.floor((W[3]-W[1])/step)+1;
const open=(i,j)=>{const x=x0+i*step,z=W[1]+j*step;return E.solids.every(o=>Math.hypot(o.x-x,o.z-z)>=o.r+R);};
const grid=new Uint8Array(nx*nz);for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)grid[j*nx+i]=open(i,j)?1:0;
const flood=(x,z)=>{const seen=new Uint8Array(nx*nz),q=[[Math.round((x-x0)/step),Math.round((z-W[1])/step)]];while(q.length){const [i,j]=q.pop();if(i<0||j<0||i>=nx||j>=nz)continue;const k=j*nx+i;if(seen[k]||!grid[k])continue;seen[k]=1;q.push([i+1,j],[i-1,j],[i,j+1],[i,j-1]);}return seen;};
test('Svět roste jen na východ, stará část drží rozměr a hra bere stejné hranice',()=>{
 a.deepEqual(F.HOME,[-30,-7.5,16.5,44]);a.deepEqual(C.HOME_WORLD,F.HOME);a.deepEqual(C.WORLD,F.WORLD);a.deepEqual(F.WORLD.slice(0,2),F.HOME.slice(0,2));a.equal(F.WORLD[3],F.HOME[3]);a.ok(F.WORLD[2]-F.HOME[2]>=20);
});
test('Nové kmeny a balvany leží jen za starou hranicí, takže staré cesty a stavební stromy se nemění',()=>{
 for(const o of E.solids)a.ok(o.x-o.r>F.HOME[2],`${o.x},${o.z}`);for(const t of E.trees)a.ok(t.x>F.EAST);
 a.ok(E.trees.length>=45&&E.rocks.length>=12&&E.logs.length>=4&&E.stumps.length>=6);a.ok(new Set(E.trees.map(t=>t.sp)).size>=3,'aspoň tři druhy');
});
test('Pochozí svět je rovina (výška 0), vlnění začíná až za hranicí',()=>{
 for(let x=W[0];x<=W[2];x+=1.5)for(let z=W[1];z<=W[3];z+=1.5)a.equal(F.height(x,z),0);let top=0;for(let x=W[0]-40;x<=W[2]+40;x+=2)top=Math.max(top,Math.abs(F.height(x,W[3]+30)));a.ok(top>1&&top<9,'kopce '+top);
});
test('Na všechna čtyři místa se dojde ze staré hranice i po hranách světa a nikde není uzavřená kapsa',()=>{
 const seen=flood(F.EAST-.6,17.2);for(const x of S.FOREST){let ok=false;for(let j=0;j<nz&&!ok;j++)for(let i=0;i<nx;i++)if(seen[j*nx+i]&&Math.hypot(x0+i*step-x.pos[0],W[1]+j*step-x.pos[2])<.6){ok=true;break;}a.ok(ok,x.id);a.ok(F.inRect(W,x.pos[0],x.pos[2],-1));}
 let trap=0;for(let k=0;k<grid.length;k++)if(grid[k]&&!seen[k])trap++;a.ok(trap<=6,'uzavřené buňky '+trap);
});
test('Pěšiny jsou volné po celé délce',()=>{for(const [pts,w] of F.TRAILS)for(const o of E.solids)a.ok(F.lineD(o.x,o.z,pts)>=o.r+.45||pts.some(p=>Math.hypot(p[0]-o.x,p[1]-o.z)<3.5),`kmen na pěšině ${o.x.toFixed(1)},${o.z.toFixed(1)} (${w})`);});
test('Rozmístění je pokaždé stejné a kulisa stojí mimo pochozí svět',()=>{
 a.equal(F.east(),E);const o=F.outer([]);a.ok(o.trees.length>600);for(const t of o.trees)a.ok(F.outDist(W,t.x,t.z)>0||!F.inRect(W,t.x,t.z));
 for(const side of [[W[0]-14,18],[W[2]+14,18],[7,W[1]-14],[7,W[3]+14]])a.ok(o.trees.filter(t=>Math.hypot(t.x-side[0],t.z-side[1])<13).length>=12,'řídký les u '+side);
});
test('Odměny: malé, přes existující věci, jednou za několik dní, práce stojí sytost',()=>{
 a.equal(S.FOREST.length,4);const s=mk(5);for(const x of S.FOREST){const inv={...s.inv},h=s.sytost,r=S.forestApply(s,x.id);a.ok(r.ok,r.reason);for(const k of Object.keys(s.inv))a.equal((s.inv[k]||0)-(inv[k]||0),x.loot[k]||0,k);a.equal(s.sytost,h+(x.eat||0)-x.hunger);
   a.equal(S.forestApply(s,x.id).ok,false,'podruhé ne');const l={...s,day:5+x.every-1,stage2:`d${5+x.every-1}day`};a.equal(S.forestCheck(l,x.id).ok,false);l.day++;l.stage2=`d${l.day}day`;l.sytost=60;l.inv={};a.equal(S.forestCheck(l,x.id).ok,true);}
 // za 12 dní: víc cesty než blízký šrot, ale méně hřebíků
 const per=k=>S.FOREST.reduce((n,x)=>n+(x.loot[k]||0)/x.every,0);a.ok(per('hrebiky')<S.lootFor('near',5).hrebiky);a.ok(per('soucastky')<1&&per('konzervy')<=.25&&per('klady')<1);
});
test('Odmítnutí nic nestrhne: den 2, noc, hlad, plný batoh, sytý u borůvek',()=>{
 const no=(s,id,re)=>{const b=JSON.stringify(s),r=S.forestApply(s,id);a.equal(r.ok,false);a.match(r.reason,re);a.equal(JSON.stringify(s),b);};
 no(mk(2),'posed',/3\. dne/);no({...mk(),stage2:'d5night'},'posed',/ve dne/);no({...mk(),sytost:22},'koryto',/hlad/);no(mk(5,{},{konzervy:7}),'autobus',/Batoh/);no({...mk(),sytost:97},'boruvky',/nemáš hlad/);no(mk(),'xx',/neznám/);
});
test('Staré uložené hry: bez pole les se nic nemění, poškozené pole se vyčistí, platné zůstane',()=>{
 const old=mk(9);const b=JSON.stringify(old);S.migrate(old);a.equal(JSON.stringify(old),b);a.equal(S.forest(old).length,4);
 for(const bad of [null,5,'x',[],{posed:'a'},{posed:-1},{posed:99},{evil:3}]){const s=mk(5,{les:bad});S.migrate(s);a.equal(s.d2.les,undefined,JSON.stringify(bad));a.ok(S.forestCheck(s,'posed').ok);}
 const s=mk(5,{les:{posed:4,koryto:77}});S.migrate(s);a.deepEqual(s.d2.les,{posed:4});a.equal(S.forest(s).find(x=>x.id==='posed').wait,2);
 const l=JSON.parse(JSON.stringify(s));S.migrate(l);a.equal(S.forestApply(l,'posed').ok,false,'načtení nic neobnoví');
});
test('Rada o východním lese je až od 3. dne, jen dobrovolná a uvádí odměny',()=>{a.ok(!C.opportunities(mk(2)).some(o=>o.id==='les'));const o=C.opportunities(mk(3)).find(o=>o.id==='les');a.ok(o.optional);for(const x of S.FOREST)a.ok(o.detail.includes(x.name));});
test('Lidé z osady plánují jen ve staré části a úvodní útěk končí na staré hranici',()=>{const src=fs.readFileSync(path.join(__dirname,'platform.js'),'utf8');a.match(src,/groundRect=\(\)=>\[HOME\[0\]/);a.match(src,/plan\.right-\.19:HOME\[2\]\)/);});
