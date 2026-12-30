'use strict';
// Čistá pravidla prvního útěku, hlavního menu a úvodu.
const test=require('node:test'),assert=require('node:assert/strict');
const E=require('./escape-run.js'),M=require('./main-menu.js'),I=require('./intro.js'),S=require('./save-store.js');
const old={escape:[2,0,6],run1:[13,0,23],run2:[7.5,0,14],start:[10.5,0,32.5]};
const store=()=>{const m=new Map();return {m,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),get length(){return m.size;},key:i=>[...m.keys()][i]};};
const pay=day=>({version:1,state:{day},morning3:null,focus:null});
const go=(i,P,{v=5.1,pause=0,climb=true,wait=true}={})=>{ // jednoduchá hra podle pravidel: běh po bodech, držení akce u závory, čekání v úkrytu
 let [x,z]=P[0],t=0,hp=100,k=1,said=[],log=[];const dt=1/60;while(k<P.length&&t<120&&hp>0){t+=dt;const o=climb&&E.nearBar(i,x,z)||i.climb?E.climb(i,x,z,true,dt):null,p=P[k],d=Math.hypot(p[0]-x,p[1]-z);
  if(o){x=o.x;z=o.z;}else if(t>pause&&!(wait&&i.hide.state==='go'&&Math.hypot(x-E.points.ukryt[0],z-E.points.ukryt[2])<.5)){if(d<.45||(climb&&i.climbed&&p[1]<z&&k<4)){k++;}else{x+=(p[0]-x)/d*v*dt;z+=(p[1]-z)/d*v*dt;}}
  i.leg=E.advance(i.leg,x,z,{},i);for(const m of [...i.rats,...i.zombies]){const rat=i.rats.includes(m),D=Math.hypot(x-m.x,z-m.z);if(m.wait){if(D>6.5)continue;m.wait=false;}
   if(D>.62||m.patrol||m.stuck){const q=E.pursue(i,m,rat,x,z);if(q){const e=Math.hypot(q.x-m.x,q.z-m.z)||1,st=Math.min(e,q.v*dt);m.x+=(q.x-m.x)/e*st;m.z+=(q.z-m.z)/e*st;}}else{m.bite-=dt;if(m.bite<=0){m.bite=1.3;hp-=rat?10:25;}}}
  const e=E.step(i,x,z,dt);if(e){said.push(e.text);log.push(e.id);}}
 return {t,hp,x,z,said,log,i,done:k>=P.length};};
const line=()=>E.polyline();
test('trasa má přes 125 m, leží v mapě a sprintem s úkrytem trvá aspoň 30 s',()=>{assert.ok(E.length()>125,E.length());for(const k of ['utek0',...E.route]){const p={...old,...E.points}[k];assert.ok(p[0]>-30&&p[0]<16.5&&p[2]>-7.5&&p[2]<=E.WORLD_Z,k);}
 const r=go(E.intro(),line());assert.ok(r.done&&r.hp>=80,JSON.stringify([r.hp,r.t]));assert.ok(r.t>=30&&r.t<=40,String(r.t));assert.equal(r.i.climbed,true);assert.ok(r.i.zombies.filter(m=>m.id<2).every(m=>m.stuck),'nakažení za kmeny nepřelezou');
 for(const w of [E.lines.hlidka,E.lines.pryc])assert.ok(r.said.includes(w));assert.ok(!r.said.includes(E.lines.videli));assert.equal(new Set(r.log.filter(x=>x!=='ukryt')).size,E.events.length);});
test('kdo závoru oběhne, uteče taky, ale nakažení běží dál za ním',()=>{const P=line();P.splice(2,2,[-12,25.6],[-8.9,28.7],[-11,30.6]);const r=go(E.intro(),P,{climb:false});assert.ok(r.done&&r.hp>=80);assert.ok(r.i.zombies.filter(m=>m.id<2).every(m=>!m.stuck));});
test('otálení se trestá: kdo stojí, toho dostanou; pomalejší běh ještě projde',()=>{assert.ok(go(E.intro(),line(),{pause:99}).hp<=0);const r=go(E.intro(),line(),{v:4.2});assert.ok(r.done&&r.hp>=60);});
test('hlídka: v úkrytu projde kolem, venku hráče uvidí a honí, ale sprint stačí',()=>{const r=go(E.intro(),line(),{wait:false});assert.ok(r.said.includes(E.lines.videli));assert.ok(r.done&&r.hp>0);
 const i=E.intro();Object.assign(i,{leg:E.route.indexOf('ukryt'),climbed:true});const [hx,,hz]=E.points.ukryt;E.step(i,hx,hz,.1);assert.equal(i.hide.state,'go');assert.equal(E.hiding(i,hx,hz),true);assert.equal(E.advance(i.leg,hx,hz,{},i),i.leg,'značka drží u úkrytu');assert.match(E.panel(i,hx,hz)[2],/Ani se nehni/);});
test('postup trasou: bod po bodu, zkratkou na konec, nikdy zpět ani přes klikatou smyčku',()=>{let leg=0;const i=E.intro();i.hide.state='done';for(const k of E.route){const p={...old,...E.points}[k];leg=E.advance(leg,p[0],p[2],old,i);}assert.equal(leg,E.route.length-1);
 assert.equal(E.advance(1,7.5,14,old,i),E.route.length-1);assert.equal(E.advance(1,-11.3,24.2,old,i),1,'vzdálený bod smyčky u závory se nepočítá');assert.equal(E.advance(9,-14.4,30,old,i),9);});
test('závora: přelézá se jen držením, puštění vrátí na zem, podruhé už nepřekáží',()=>{const i=E.intro(),z=E.barZ(-15)-1;assert.equal(E.climb(i,-15,z,false,.1),null);assert.equal(E.climb(i,-15,z-5,true,.1),null);let r=E.climb(i,-15,z,true,.6);assert.ok(r.y>.5&&!r.done);r=E.climb(i,-15,r.z,false,.1);assert.equal(i.climb,0);assert.ok(r.y===0&&r.z<E.barZ(-15));
 for(let k=0;k<60&&!i.climbed;k++)r=E.climb(i,-15,r.z,true,.1);assert.ok(i.climbed&&r.done&&r.z>E.barZ(-15)+.5);assert.equal(E.climb(i,-15,z,true,.1),null);
 const list=[{x:0,z:0}];E.sync(list,true);E.sync(list,true);assert.equal(list.length,1+E.obstacles().length);E.sync(list,false);assert.deepEqual(list,[{x:0,z:0}]);});
test('pronásledovatelé jsou vždy pomalejší než sprint, zdálky dotahují',()=>{for(const rat of [true,false])for(const id of [-1,-2,-3,0,2])for(const d of [1,8,16,60])assert.ok(E.speed(rat,id,d)<5.1);assert.ok(E.speed(false,0,20)>1.55);
 const i=E.intro(),d=[...i.rats.filter(r=>!r.wait),...i.zombies].map(m=>Math.hypot(m.x+27,m.z-23));assert.ok(Math.min(...d)>2.4&&Math.min(...d)<4);});
test('po dopadení se pokračuje od posledního úseku a dá se odtud utéct',()=>{for(let k=0;k<E.sections.length;k++){const o=E.intro();o.check=k;o.seen=['start'];const r=E.retry(o),act=[...r.intro.rats,...r.intro.zombies].filter(E.active).map(m=>Math.hypot(m.x-r.x,m.z-r.z));
  assert.ok(Math.min(...act)>2.4,'odstup '+k);assert.equal(r.intro.check,k);const P=[[r.x,r.z],...line().slice(1+r.intro.leg)];if(!k)assert.deepEqual([r.x,r.z],[-27,23]);const g=go(r.intro,P);assert.ok(g.done&&g.hp>=70,`úsek ${k}: ${g.hp}`);}});
test('události: každá jednou, stav je součástí savu',()=>{const i=E.intro();assert.equal(E.tick(i,-27,23).id,'start');assert.equal(E.tick(i,-27,23),null);assert.equal(E.tick(JSON.parse(JSON.stringify(i)),-27,23),null);i.rats.find(r=>r.id===-3).wait=false;assert.equal(E.tick(i,10,33).id,'krysy');});
test('save z obou starších tras se přečísluje a staré překážky ho nezastaví',()=>{for(const [v,a,name] of [[undefined,0,'run1'],[undefined,2,'escape'],[2,0,'u4'],[2,4,'start'],[2,5,'run1'],[2,7,'escape']]){const i=E.migrate({trasa:v,leg:a,rats:[{id:-1,x:0,z:0}],zombies:[]});assert.equal(E.route[i.leg],name);assert.equal(i.climbed,true);assert.equal(i.hide.state,'done');assert.equal(E.step(i,13,23,.1),null);}
 assert.equal(E.route[E.migrate({}).leg],'escape');const n=E.intro();n.leg=2;n.trail=[[1,2]];assert.deepEqual([E.migrate(n).leg,n.trail.length,n.climbed],[2,1,false]);});
test('vstup: den a menu=0 rovnou do hry, menu=nova do úvodu, jinak menu',()=>{const e=q=>M.entry(new URLSearchParams(q));assert.equal(e(''),'menu');assert.equal(e('hrac=ema'),'menu');assert.equal(e('den=5'),'hra');assert.equal(e('den=1'),'hra');assert.equal(e('menu=0'),'hra');assert.equal(e('menu=nova'),'uvod');
 const u=new URL(M.newGameUrl('http://x/a/?den=5&noc=1&hrac=ema'));assert.deepEqual([u.searchParams.get('den'),u.searchParams.get('hrac'),u.searchParams.get('menu')],[null,'ema','nova']);assert.equal(M.cleanUrl(u.href),'http://x/a/?hrac=ema');});
test('Pokračovat bere novější platné uložení a nic nezapisuje',()=>{const st=store(),s=S.create(st,{validate:p=>!!p&&p.version===1&&p.state.day>0,now:()=>n});let n=10;assert.equal(M.pickSave(s),null);
 s.saveManual(pay(3));assert.equal(M.pickSave(s).kind,'manual');n=20;s.autosave(pay(4));assert.equal(M.pickSave(s).day,4);n=30;s.saveManual(pay(5));assert.equal(M.pickSave(s).day,5);
 st.setItem(s.keys.manual,'{rozbité');const before=JSON.stringify([...st.m]);assert.equal(M.pickSave(s).day,4);assert.equal(JSON.stringify([...st.m]),before);});
test('úvod má 4–6 obrazů, 35–50 s a neprozrazuje, kdo vysílá',()=>{assert.ok(I.scenes.length>=4&&I.scenes.length<=6);assert.ok(I.total()>=35000&&I.total()<=50000);assert.equal(I.next(0),1);assert.equal(I.next(I.scenes.length-1),-1);
 const t=I.scenes.flatMap(s=>s.text).join(' ');assert.doesNotMatch(t,/automat|nahrávk|stroj/i);for(const w of [/krys/,/spát/,/utichlo/,/Autobusy/,/ústav/,/lezou/])assert.match(t,w);});
