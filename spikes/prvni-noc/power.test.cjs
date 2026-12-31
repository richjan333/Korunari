// Solár, vítr, baterie a ostrovní okruhy nad vodním kolem a lampami (herní model, ne elektrotechnika).
// node --test spikes/prvni-noc/power.test.cjs
const {test}=require('node:test');const a=require('node:assert/strict');const C=require('./campaign.js'),B=require('./base-layout.js'),W=require('./wires.js');
const mk=(extra={},inv={},phase='day')=>({day:5,stage2:'d5'+phase,sytost:60,zdravi:70,inv:{klady:0,prkna:30,konzervy:0,brambory:0,osivo:0,hrebiky:20,voda:0,plachty:0,kabel:80,soucastky:0,...inv},
 d2:{...C.fresh(),marta:{here:true,level:2},clock:20,stock:0,planks:0,tarp:true,stones:true,firePit:true,fuel:1,saw:true,cover:true,beds:true,deck2:true,martaBedMoved:true,
  playerDeck:true,bridgeWest:true,bridgeFar:true,bridgeEast:true,shelf1:true,shelf2:true,barrel:true,bucket:true,shed:true,shedCanvas:true,dynamo:true,wheel:true,...extra}});
const place=(s,type,deck='workshop',skip=0)=>{const st=s.d2.furnishing.stock;st[type]=(st[type]||0)+1;const dk=B.decks[deck];let k=0;
 for(let r=0;r<Math.floor((dk.rect[3]-dk.rect[1])/.5);r++)for(let c=0;c<Math.floor((dk.rect[2]-dk.rect[0])/.5);c++)for(const rot of [0,1]){const cmd={op:'place',type,deck,col:c,row:r,rot};if(C.checkFurniture(s,cmd).ok&&k--<=0)return C.applyFurniture(s,cmd).id;}throw new Error('nevešlo se '+type);};
const conn=(s,x,y)=>{const r=W.apply(s,{op:'connect',a:x,b:y});if(!r.ok)throw new Error(r.reason);return r;};
const night=s=>{s.stage2='d5night';return s;},day=s=>{s.stage2='d5day';return s;};
test('Katalog a výroba: solární panel, větrná turbína a baterie mají ceny, patří na kteroukoli plošinu a jdou vyrobit až po vodním kole',()=>{
 for(const [t,cost] of [['solar',{prkna:1,srot:1,soucastky:2}],['turbine',{prkna:2,srot:2,hrebiky:3,soucastky:3}],['battery',{prkna:1,hrebiky:2,soucastky:2}]]){
  a.ok(C.catalog[t],t);a.deepEqual(C.catalog[t].cost,cost);a.ok(C.fitsDeck(t,'garden'));a.equal(C.catalog[t].requires,'wheel');a.ok(C.labels['make:'+t]);
  const s=mk({},{soucastky:9,srot:2});a.equal(C.can(s,'make:'+t),true);s.d2.wheel=false;a.equal(C.can(s,'make:'+t),false,'bez kola ne');const p=mk({},{soucastky:1,srot:2});a.equal(C.can(p,'make:'+t),false,'chybí součástky');}
 a.match(C.labels['make:solar'],/součástk/i);
});
test('Součástky jsou konečný, skutečně získatelný zdroj: jedna výprava k vraku, jen po vodním kole, jen jednou, 8 kusů',()=>{
 const s=mk({salvaged:false},{soucastky:0});a.ok(C.sites.salvage&&C.labels.salvage);a.equal(C.can(s,'salvage'),true);s.d2.wheel=false;a.equal(C.can(s,'salvage'),false);s.d2.wheel=true;
 a.ok(C.use(s,'salvage'));a.equal(s.inv.soucastky,8);a.equal(s.d2.salvaged,true);a.equal(C.can(s,'salvage'),false,'podruhé ne');
 const n=mk({salvaged:false});n.stage2='d5night';a.equal(C.can(n,'salvage'),false,'v noci ne');
});
test('Výroba: solární zdroj podle dne a noci, vítr deterministický vzorec, vodní kolo konstantní; svítí-li déšť, solár slábne',()=>{
 const s=mk();a.equal(W.production(s,'wheel'),3);a.equal(W.production(day(s),'solar'),W.SOLAR_POWER);a.equal(W.production(night(s),'solar'),0);s.stage2='d5rest';a.equal(W.production(s,'solar'),0);
 day(s);s.d2.rain=1;a.ok(W.production(s,'solar')>0&&W.production(s,'solar')<W.SOLAR_POWER,'použije skutečný stav deště d2.rain');s.d2.rain=0;
 const seen=new Set();for(let c=0;c<400;c+=10){s.d2.clock=c;const w=W.production(s,'turbine');a.ok(w>=0&&w<=W.TURBINE_MAX);seen.add(w);a.equal(w,W.production(s,'turbine'),'deterministické');}
 a.ok(seen.size>=3,'vítr se střídá');a.ok(seen.has(0),'občas bezvětří');a.match(W.windText(s),/30 s|vzorec/i);
});
test('Svorky: solár, turbína a baterie mají vlastní svorky; zdroj↔zdroj ne, přes baterii nebo kotvu ano; 0 W se spojit dá',()=>{
 const s=mk();const so=place(s,'solar'),tu=place(s,'turbine','west'),ba=place(s,'battery','marta'),ids=['solar:'+so,'turbine:'+tu,'battery:'+ba];
 const t=W.terminals(s);for(const i of ids)a.ok(t.find(x=>x.id===i),i);a.equal(t.find(x=>x.id===ids[0]).kind,'source');a.equal(t.find(x=>x.id===ids[2]).kind,'battery');
 a.match(W.check(s,{op:'connect',a:ids[0],b:ids[1]}).reason,/zdroj/i);night(s);a.equal(W.production(s,'solar'),0);a.ok(conn(s,ids[0],ids[2]).ok,'nulový výkon se spojit dá');a.ok(conn(s,ids[1],ids[2]).ok,'turbína na baterii');
 a.equal(W.check(s,{op:'connect',a:'wheel',b:ids[2]}).ok,true);
});
test('Baterie: přes den přebytek soláru nabíjí, v noci vybíjí lampu; stav přežije odpojení i JSON; nikdy pod 0 ani nad kapacitu',()=>{
 const s=day(mk());const so=place(s,'solar'),ba=place(s,'battery','marta'),l=place(s,'lamp','player');
 conn(s,'solar:'+so,'battery:'+ba);conn(s,'battery:'+ba,'lamp:'+l);let st=W.state(s);a.equal(st.levels['lamp:'+l].level,1);
 for(let i=0;i<30;i++)W.tick(s,1);const c1=s.d2.energy.charge[ba];a.ok(c1>0&&c1<=W.BATTERY_CAPACITY,'nabíjí se: '+c1);
 a.ok(Math.abs(c1-30*(W.SOLAR_POWER-W.LOAD_POWER))<1e-6,'přebytek = výroba − odběr (energie se nevytváří)');
 // odpojení baterie od zdroje: náboj zůstane
 const w1=s.d2.wires.find(w=>w.a==='solar:'+so);W.apply(s,{op:'disconnect',id:w1.id});a.equal(s.d2.energy.charge[ba],c1,'odpojení náboj nezmění');
 night(s);for(let i=0;i<10;i++)W.tick(s,1);const c2=s.d2.energy.charge[ba];a.ok(Math.abs(c2-(c1-10*W.LOAD_POWER))<1e-6,'v noci vybíjí lampu');a.equal(W.state(s).levels['lamp:'+l].level,1);a.match(W.state(s).lamps['lamp:'+l].text,/baterie/i);
 const j=JSON.parse(JSON.stringify(s));C.migrate(j);W.migrate(j);a.equal(j.d2.energy.charge[ba],c2,'save/load');
 for(let i=0;i<500;i++)W.tick(s,1);a.equal(s.d2.energy.charge[ba],0,'dno nuly, ne záporné');a.equal(W.state(s).levels['lamp:'+l].level,0);a.match(W.state(s).lamps['lamp:'+l].text,/prázdn/i);
 const f=day(mk());const s2=place(f,'solar'),b2=place(f,'battery','marta');conn(f,'solar:'+s2,'battery:'+b2);for(let i=0;i<5000;i++)W.tick(f,1);a.equal(f.d2.energy.charge[b2],W.BATTERY_CAPACITY,'strop kapacity');
});
test('Ostrovy: dvě sítě se nesdílejí; více zdrojů v jednom ostrově se sčítá jednou; kotva přenáší, ale nic nespotřebuje ani nezdvojí',()=>{
 const s=day(mk({bridgeWest:true},{kabel:200}));const so=place(s,'solar'),l1=place(s,'lamp','player'),l2=place(s,'lamp','west'),l3=place(s,'lamp','west'),l4=place(s,'lamp','west'),ba=place(s,'battery','west');
 conn(s,'wheel','anchor:main');conn(s,'anchor:main','lamp:'+l1);conn(s,'solar:'+so,'battery:'+ba);conn(s,'battery:'+ba,'lamp:'+l2);
 let st=W.state(s);const isl=id=>st.islands.find(i=>i.ids.includes(id));a.equal(st.levels['lamp:'+l1].level,1);a.equal(st.levels['lamp:'+l2].level,1);a.notEqual(isl('lamp:'+l1),isl('lamp:'+l2));
 a.equal(isl('lamp:'+l1).production,3);a.equal(isl('lamp:'+l2).production,W.SOLAR_POWER);
 conn(s,'anchor:main','battery:'+ba);st=W.state(s);a.equal(isl('wheel'),isl('solar:'+so));a.equal(isl('wheel').production,3+W.SOLAR_POWER,'jeden ostrov: kolo + solár, každý započítán jednou');a.equal(isl('wheel').demand,2*W.LOAD_POWER);
 conn(s,'battery:'+ba,'lamp:'+l3);conn(s,'lamp:'+l3,'lamp:'+l4);st=W.state(s);a.equal(isl('wheel').demand,4);a.equal(st.levels['lamp:'+l4].level,1);night(s);st=W.state(s);a.equal(isl('wheel').production,3);a.ok(st.levels['lamp:'+l4].level<1&&st.levels['lamp:'+l4].level>.7,'v noci 3 W na 4 lampy');
});
test('Odpojení/zpětné zapojení: lampa nemůže svítit bez zdroje; baterie s kabelem se neuklidí ani nepřesune; bez kabelu ano a náboj odejde s ní',()=>{
 const s=day(mk());const ba=place(s,'battery'),so=place(s,'solar','player');conn(s,'solar:'+so,'battery:'+ba);
 a.match(C.checkFurniture(s,{op:'remove',id:ba}).reason,/kabel/i);a.match(C.checkFurniture(s,{op:'remove',id:so}).reason,/kabel/i);
 for(let i=0;i<20;i++)W.tick(s,1);W.apply(s,{op:'disconnect',id:s.d2.wires[0].id});const c=s.d2.energy.charge[ba];a.ok(c>0);
 conn(s,'solar:'+so,'battery:'+ba);a.equal(s.d2.energy.charge[ba],c,'znovu zapojeno: náboj zachován');W.apply(s,{op:'disconnect',id:s.d2.wires[0].id});
 a.ok(C.applyFurniture(s,{op:'remove',id:ba}).ok);W.migrate(s);a.equal(s.d2.energy.charge[ba],undefined,'sirotčí náboj se uklidí');
});
test('Migrace: starý save bez energie nic nepřidá; poškozený náboj se ořízne do 0..kapacita; NaN a záporné pryč; tick bez sítě nic nedělá a nepadá',()=>{
 const old=mk();W.migrate(old);a.ok(!old.d2.energy||Object.keys(old.d2.energy.charge||{}).length===0);W.tick(old,1);W.tick(old,0);W.tick(old,NaN);
 const s=mk();const ba=place(s,'battery');s.d2.energy={charge:{[ba]:1e9,fX:5,zz:'x'}};W.migrate(s);a.equal(s.d2.energy.charge[ba],W.BATTERY_CAPACITY);a.deepEqual(Object.keys(s.d2.energy.charge),[ba]);
 s.d2.energy.charge[ba]=-3;W.migrate(s);a.equal(s.d2.energy.charge[ba],0);s.d2.energy.charge[ba]=NaN;W.migrate(s);a.equal(s.d2.energy.charge[ba],0);
 const nw=mk({wheel:false});W.tick(nw,5);a.deepEqual(W.terminals(nw),[]);
});
test('Stav pro hráče: produkce, odběr, nabití a důvod; souhrn čitelný česky',()=>{
 const s=day(mk());const so=place(s,'solar'),ba=place(s,'battery','marta'),l=place(s,'lamp','player');conn(s,'solar:'+so,'battery:'+ba);conn(s,'battery:'+ba,'lamp:'+l);
 for(let i=0;i<10;i++)W.tick(s,1);const own=x=>x.islands.find(i=>i.ids.includes('battery:'+ba)),st=W.state(s),isl=own(st);a.equal(isl.production,W.SOLAR_POWER);a.equal(isl.demand,1);a.ok(isl.charge>0&&isl.capacity===W.BATTERY_CAPACITY);a.equal(isl.state,'charging');a.match(isl.text,/Slunce|solár/i);a.match(isl.text,/nabíj/i);
 night(s);const st2=own(W.state(s));a.equal(st2.production,0);a.equal(st2.state,'discharging');a.match(st2.text,/baterie|vybíj/i);
 const sum=W.summary(s);a.ok(sum.production===0&&sum.demand===1&&sum.charge>0);
});
