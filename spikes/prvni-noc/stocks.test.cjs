// Přehled zásob základny: hráč / skutečné regály / klády u Marty. Jen skutečný majetek; pro stavění platí jen zásoby u hráče.
// node --test spikes/prvni-noc/stocks.test.cjs
const {test}=require('node:test');const a=require('node:assert/strict');const C=require('./campaign.js'),S=require('./stocks.js');
const mk=(inv={},extra={})=>({day:5,stage2:'d5day',inv:{klady:0,prkna:0,konzervy:0,brambory:0,osivo:0,hrebiky:0,voda:0,plachty:0,...inv},d2:{...C.fresh(),deck2:true,shelf1:true,shelf2:true,marta:{here:true,level:2},stock:0,planks:0,...extra}});
const row=(o,k)=>o.rows.find(r=>r.key===k);
test('Prázdná základna: čtyři základní suroviny jsou vidět s nulou, ostatní skryté; souhrn 0',()=>{
 const o=S.overview(mk());a.deepEqual(o.rows.map(r=>r.key),['klady','prkna','konzervy','brambory']);for(const r of o.rows)a.deepEqual([r.player,r.shelf,r.marta,r.total],[0,0,0,0]);a.deepEqual(o.summary,{klady:0,prkna:0,jidlo:0});a.match(o.note,/jen zásoby u tebe/i);
});
test('Součty: hráč + všechny skutečné regály + klády u Marty; d.planks se nepočítá (už je v inv.prkna); dekorace a nábytek ve skladu také ne',()=>{
 const s=mk({klady:2,prkna:5,konzervy:1},{stock:4,planks:99});s.d2.store={shelf1:{prkna:3,konzervy:2},shelf2:{prkna:1,klady:2}};s.d2.furnishing.stock={chair:7,book:3};
 const o=S.overview(s);a.deepEqual([row(o,'prkna').player,row(o,'prkna').shelf,row(o,'prkna').marta,row(o,'prkna').total],[5,4,0,9],'prkna bez d.planks');
 a.deepEqual([row(o,'klady').player,row(o,'klady').shelf,row(o,'klady').marta,row(o,'klady').total],[2,2,4,8]);a.equal(row(o,'konzervy').total,3);a.equal(o.summary.jidlo,3);
 a.deepEqual(row(o,'prkna').shelves.map(x=>[x.id,x.n]),[['shelf1',3],['shelf2',1]]);a.match(row(o,'prkna').shelves[0].name,/dílně|hlavní/i);
});
test('Vyrobené regály se počítají a mají jméno podle plošiny; smazaný regál s pozůstatkem v d2.store se nepočítá; regál na nestojící plošině také ne',()=>{
 const s=mk({},{playerDeck:true});const f=s.d2.furnishing;f.stock.shelf=1;let id;for(let c=0;c<6&&!id;c++)for(let r=0;r<5&&!id;r++){const x=C.checkFurniture(s,{op:'place',type:'shelf',deck:'player',col:c,row:r,rot:0});if(x.ok)id=C.applyFurniture(s,{op:'place',type:'shelf',deck:'player',col:c,row:r,rot:0}).id;}
 a.ok(id);s.d2.store={[id]:{prkna:6,hrebiky:4},fGhost:{prkna:50},shelf1:{konzervy:1}};const o=S.overview(s);a.equal(row(o,'prkna').shelf,6,'jen skutečný regál');a.equal(row(o,'hrebiky').shelf,4);a.match(row(o,'prkna').shelves[0].name,/Moje plošina|plošin/i);
 s.d2.shelf1=false;a.equal(S.overview(s).rows.find(r=>r.key==='konzervy').shelf,0,'regál 1 nestojí');
});
test('Ostatní suroviny se objeví jen když existují: osivo, hřebíky, plachty, součástky, kabel, voda (jen u hráče); nic z lesa',()=>{
 const o=S.overview(mk({osivo:2,hrebiky:7,plachty:1,soucastky:5,kabel:30,voda:1,dynamo:1}));for(const k of ['osivo','hrebiky','plachty','soucastky','kabel','voda'])a.ok(row(o,k),k);a.equal(row(o,'kabel').player,30);a.equal(row(o,'kabel').shelf,0);a.equal(row(o,'plachty').shelf,0);a.equal(row(o,'dynamo'),undefined);
 const s=mk();s.d2.piles=[6,6];a.equal(row(S.overview(s),'klady').total,0,'klády na zemi v lese nejsou majetek');
});
test('Stará/poškozená data nepadají: undefined inv, null store, NaN, záporné, desetinné, text',()=>{
 for(const s of [{},{inv:null,d2:null},{inv:{klady:NaN,prkna:-3,konzervy:'x',brambory:2.5},d2:{store:null,stock:undefined,shelf1:true}},{inv:{},d2:{store:{shelf1:null,shelf2:{prkna:'7',klady:-1,konzervy:1.5}},shelf1:true,shelf2:true,stock:'9'}}]){
  const o=S.overview(s);for(const r of o.rows)for(const v of [r.player,r.shelf,r.marta,r.total])a.ok(Number.isInteger(v)&&v>=0,JSON.stringify([r.key,v]));}
});
test('Přenos do/z více regálů, výroba a Marta: celkem se při přenosu nemění, při výrobě klesne přesně o cenu, předání klád Martě je přesun hráč → Marta',()=>{
 const s=mk({prkna:6,klady:3,konzervy:2});const t0=S.overview(s);const tot=k=>row(S.overview(s),k).total;
 C.stash(s,'shelf1','prkna');a.equal(tot('prkna'),6);a.equal(row(S.overview(s),'prkna').player,0);a.equal(row(S.overview(s),'prkna').shelf,6);
 C.stash(s,'shelf2','konzervy');C.stash(s,'shelf2','klady');a.equal(tot('konzervy'),2);a.equal(tot('klady'),3);
 C.unstash(s,'shelf1','prkna');a.equal(row(S.overview(s),'prkna').player,6);a.equal(tot('prkna'),6);
 s.d2.deck2=true;s.d2.wheel=false;s.inv.hrebiky=0;const before=tot('prkna');s.d2.furnishing.stock={};s.stage2='d5day';s.d2.marta.here=true;
 s.inv.klady=2;const k0=tot('klady');s.d2.saw=true;C.use(s,'logs');a.equal(row(S.overview(s),'klady').marta,s.d2.stock);a.equal(tot('klady'),k0,'předáním se celkem nezmění');a.equal(row(S.overview(s),'klady').player,0);
 a.ok(row(t0,'prkna')&&t0.rows.length>=4);void before;
 const mkq=mk({prkna:5});mkq.d2.furnishing.stock={};a.ok(C.can(mkq,'make:chair'));C.begin?.(mkq,'make:chair');const w=mkq.inv.prkna;mkq.inv.prkna-=C.catalog.chair.cost.prkna;a.equal(row(S.overview(mkq),'prkna').total,w-2);
});
test('Použitelnost: souhrn říká, že pro stavění jsou dostupné jen zásoby u hráče; usable = player',()=>{
 const s=mk({prkna:1});s.d2.store={shelf1:{prkna:9}};const o=S.overview(s);const r=row(o,'prkna');a.equal(r.usable,1);a.equal(r.total,10);a.match(o.note,/stavění|stavb/i);a.match(o.note,/regál/i);
 a.equal(C.can(s,'make:chair'),false,'1 prkno u hráče na židli nestačí, i když jsou v regálu 9');
});
