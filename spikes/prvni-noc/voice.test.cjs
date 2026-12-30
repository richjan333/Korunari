// Kapitola 8 „Třetí hlas“. node --test voice.test.cjs
const {test}=require('node:test'),a=require('node:assert/strict'),V=require('./voice.js'),C=require('./campaign.js'),D=require('./defense.js'),K=require('./community.js');
const mk=(inv={},d2={})=>{const s={day:20,stage2:'d20day',sytost:80,zdravi:100,x:0,y:0,z:0,level:0,inv:{soucastky:9,prkna:20,hrebiky:20,klady:0,konzervy:0,brambory:0,...inv},
 d2:{...C.fresh(),freePlatforms:true,deck2:true,marta:{here:true,level:2},beacon:{stage:4,doneDay:11,seen:true},story:{version:1,stage:4,stageDay:18,pact:'tools',giftDay:20,pending:null,seen:true},...d2}};K.ensure(s);return s;};
const day=(s,n=1)=>{let m=null;for(let i=0;i<n;i++){s.day++;s.stage2=`d${s.day}day`;m=V.morning(s);}return m;};
const stand=(s,m)=>{a.ok(m);[s.x,s.y,s.z]=m.at;s.level=m.level;return s;};
const heard=(...x)=>{const s=mk(...x);s.day=19;day(s,2);return s;}; // 20. den začátek, noc s čísly, ráno 21
const antennas=s=>{for(let i=0;i<3;i++){stand(s,V.nextMount(s));const r=V.apply(s,'antenna');a.ok(r.ok,r.reason);}return s;};
const member=id=>({id,bed:null,joined:1,x:0,y:0,z:0,level:0});

test('začne nejdřív dva dny po dohodě a rozbitý stav nespadne',()=>{
 const s=mk();s.d2.story.stageDay=20;a.equal(day(s),null);a.equal(s.d2.voice,undefined);day(s);a.equal(s.d2.voice.start,22);a.equal(V.next(s),null);a.match(V.night(s),/12, 7, 31, 4/);a.match(day(s).text,/čísl|12, 7/);a.equal(s.d2.voice.stage,1);
 for(const x of [undefined,null,{},{d2:{}},{day:9},{day:9,d2:[]},mk({}, {story:{stage:3}}),mk({}, {story:7})]){V.next(x);V.status(x);V.morning(x||{});V.migrate(x);V.ensure(x);V.night(x);V.focus(x);V.forecast(x);V.mounts(x);a.equal(V.check(x,'listen').ok,false);}
 for(const voice of [7,[],null,{stage:99},{stage:3,start:900},{stage:2,start:19,antennas:[{tree:'x',y:1},{tree:'main',y:3},{tree:'main',y:5},null,{tree:'mid:1',y:NaN}],wrong:['ustav','sklad','a'],tired:{marta:99,kdo:3}},{stage:3,start:19}]){
  const x=mk({}, {voice});V.migrate(x);const q=x.d2.voice;a.ok(q.stage>=0&&q.stage<=3);a.ok(q.antennas.length<=1);a.ok(!q.wrong.includes('ustav'));a.ok((q.tired.marta||0)<=V.MOOD_LOSS);a.equal(q.tired.kdo,undefined);const once=JSON.stringify(q);V.migrate(x);a.equal(JSON.stringify(x.d2.voice),once);V.next(x);V.status(x);V.morning(x);}
});
test('každou třetí noc klesne nálada a další ráno se celá vrátí; nikdo neodejde',()=>{
 const s=mk({}, {community:{...K.fresh(),members:[member('jirka')],foodMood:{marta:2}}});s.day=19;a.equal(day(s),null);
 a.ok(day(s));a.equal(K.moodOf(s,'jirka'),46);a.equal(K.moodOf(s,'marta'),0,'nejvýš do nuly');
 const copy=JSON.parse(JSON.stringify(s));V.migrate(copy);a.equal(V.morning(copy),null);a.equal(K.moodOf(copy,'jirka'),46,'načtení noc nezopakuje');
 a.equal(day(s),null);a.equal(K.moodOf(s,'jirka'),50);a.equal(K.moodOf(s,'marta'),2,'vrátí se jen to, co ubylo');
 a.equal(day(s),null);a.ok(day(s));day(s,60);a.equal(s.d2.community.members.length,1);a.ok(K.moodOf(s,'jirka')>=46);a.equal(s.zdravi,100);
});
test('antény: jen různé stromy, atomická cena, jde to i bez dalších plošin',()=>{
 const s=heard();a.equal(V.next(s).key,'storyRadio');a.equal(V.check(s,'antenna').ok,false);a.match(V.apply(s,'listen').text,/štítek/);a.equal(V.next(s).key,'voiceMount');
 s.x=s.z=50;a.equal(V.check(s,'antenna').ok,false);
 stand(s,V.nextMount(s));const inv={...s.inv};a.ok(V.apply(s,'antenna').ok);a.deepEqual([inv.soucastky-s.inv.soucastky,inv.prkna-s.inv.prkna,inv.hrebiky-s.inv.hrebiky],[1,2,2]);
 a.match(V.check(s,'antenna').reason,/už anténa je/);a.equal(V.check(s,'focus').ok,false);
 antennas(Object.assign(s,{d2:{...s.d2,voice:{...s.d2.voice,antennas:[]}}}));a.equal(new Set(s.d2.voice.antennas.map(x=>x.tree)).size,3);
 a.equal(V.check(s,'antenna').ok,false);const p={...s.inv};a.ok(V.apply(s,'take').ok);a.equal(s.inv.soucastky,p.soucastky+1);a.equal(s.d2.voice.antennas.length,2);
 const poor=heard({soucastky:0,prkna:1});V.apply(poor,'listen');stand(poor,V.nextMount(poor));const b=JSON.stringify(poor);a.match(V.apply(poor,'antenna').reason,/součástky 0\/1, prkna 1\/2/);a.equal(JSON.stringify(poor),b);a.match(V.next(poor).text,/šrotu/);
 const none=heard({}, {deck2:false});V.apply(none,'listen');antennas(none);a.equal(V.check(none,'focus').ok,true,'stačí dílna a smrky ze země');
});
test('volná stavba: Marta na vlastním smrku, plošina hráče i nedokončená lávka',()=>{
 const T=require('./tree-decks.js'),deck=(id,tree,level,span,y=5)=>({id,tree,y,mode:'center',side:0,w:3,d:3,level,parent:1,span,ladder:[[-3,2.96,-1],[-3,y,-3]],cost:{prkna:4}});
 const s=heard({}, {martaHome:{id:'p1',level:13},treeDecks:[deck('p1','mid:2',13,'ready'),deck('p2','mid:1',14,'pending')]});a.equal(T.view(s).length,2);V.apply(s,'listen');
 const m=V.mounts(s);a.ok(m.some(x=>x.id==='p1'&&x.tree==='mid:2'&&x.signal===3));a.ok(!m.some(x=>x.id==='p2'||x.id==='marta'),'jen dokončené plošiny');
 for(const x of m)a.ok(Math.hypot(x.at[0]-x.x,x.at[2]-x.z)<1.7,x.id);antennas(s);a.equal(s.d2.voice.antennas[0].tree,'mid:2');
});
test('přendání na vyšší palubu téhož kmene zlepší signál a nic nestojí',()=>{
 const s=heard();V.apply(s,'listen');antennas(s);const before=V.focus(s).clues.filter(c=>c.ok).length;a.equal(before,2);
 s.d2.playerDeck=true;const top=V.mounts(s).find(m=>m.id==='player');stand(s,top);const inv=JSON.stringify(s.inv),old=s.d2.voice.antennas.find(x=>x.tree==='main');
 a.ok(old.y<top.y);a.ok(V.apply(s,'raise').ok);a.equal(JSON.stringify(s.inv),inv);a.equal(V.check(s,'raise').ok,false);
 s.d2.community.members=[member('tomas')];a.equal(V.focus(s).clues.filter(c=>c.ok).length,3,'Tomáš odečte šum');
});
test('zaměření: chyba jde zopakovat, tři stopy určují jen ústav',()=>{
 for(const p of V.PLACES)a.equal(p.breaks===null,p.id==='ustav');a.deepEqual(V.PLACES.map(p=>p.breaks).filter(x=>x!==null).sort(),[0,1,2]);
 const s=heard();V.apply(s,'listen');antennas(s);a.equal(V.apply(s,'focus','sklad').hit,false);a.equal(V.apply(s,'focus','ustav').ok,false,'až zítra');a.equal(V.next(s),null);
 day(s);a.equal(V.apply(s,'focus','sklad').ok,false);const r=V.apply(s,'focus','ustav');a.ok(r.hit);a.match(r.text,/ústav/);a.equal(s.d2.voice.stage,3);a.equal(V.apply(s,'focus','ustav').ok,false);a.equal(V.night(s),'');a.equal(V.next(s),null);
 const t=heard({}, {community:{...K.fresh(),members:[member('tomas'),member('lenka')]}});a.match(V.apply(t,'listen').text,/Lenka/);antennas(t);a.equal(V.apply(t,'focus','hlaska').hit,false);a.ok(V.apply(t,'focus','ustav').hit,'s Tomášem hned znovu');a.match(V.epilogue(t).text,/Lenka.*Tomáš/s);a.doesNotMatch(V.epilogue(s).text,/Lenka|Tomáš/);a.match(V.epilogue(s).text,/sklad/);
});
test('předpověď odpovídá skutečným rozvrhům deště a nájezdů',()=>{
 const s=heard();a.equal(V.forecast(s),null);V.apply(s,'listen');antennas(s);V.apply(s,'focus','ustav');D.ensure(s);
 for(let i=0;i<30;i++){day(s);D.morning(s);const f=V.forecast(s),u=D.upcoming(s);a.deepEqual(f.raid,u);a.ok(C.rainyNight(f.rain.day));for(let n=s.day;n<f.rain.day;n++)a.equal(C.rainyNight(n),false);a.match(V.forecastText(s),/Déšť: .*Nájezd: /);}
 let m=null;for(let i=0;i<6;i++){const x=day(s);if(x){m=x.text;a.match(m,/^Vysílačka hlásí: /);}}a.ok(m);
});
test('rada v campaign.next nepředběhne hlad, střechu, postele ani obranu v den nájezdu',()=>{
 const s=heard();Object.assign(s.d2,{saw:true,stones:true,firePit:true,fuel:1,tarp:true,cover:true,beds:true,shed:true,barrel:true,dynamo:true,wheel:true,cans:true,shelf1:true,collector:true,store:{shelf1:{pecene:9}}});K.ensure(s).foodServed={marta:s.day};
 D.ensure(s);s.d2.defense.first=s.day+2;D.ensure(s);a.equal(C.next(s).key,'storyRadio',C.next(s).text);
 const v=f=>{const x=structuredClone(s);f(x);return C.next(x).text;};
 a.match(v(x=>{x.sytost=10;x.inv.konzervy=1;}),/hlad/);a.match(v(x=>{x.d2.cover=false;}),/střech/);a.match(v(x=>{x.d2.beds=false;}),/postele/);a.match(v(x=>{x.d2.defense.first=x.day;}),/nájezd/);
 a.ok(C.opportunities(s).some(o=>o.id==='voice'));V.apply(s,'listen');s.inv.prkna=0;s.inv.klady=2;a.match(C.next(s).text,/anténu chybí prkna/);
});
