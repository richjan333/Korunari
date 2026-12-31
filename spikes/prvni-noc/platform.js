'use strict';
(async () => {
 const BL=window.BaseLayout; // registr plošin (base-layout.js)
 const $=id=>document.getElementById(id),action=$('action'),restart=$('restart'),marker=$('marker'),arrow=Object.assign(document.body.appendChild(document.createElement('div')),{id:'arrow',hidden:true,innerHTML:'<i></i>'}),stick=$('stick'),knob=stick.firstElementChild;
 // run1/run2 = mezicíle úvodního útěku lesem, start = původní začátek stezky; ostatní body trasy přidává escape-run.js.
 const points={escape:[2,0,6],wood:[-4.2,0,3.8],build:[-2.6,0,.2],climb:[-1.42,0,1.66],sleep:[-1.42,2.96,-2.14],run1:[13,0,23],run2:[7.5,0,14],start:[10.5,0,32.5],...EscapeRun.points};
 const escapeStart=[points.utek0[0],points.utek0[2]], sprintSpeed=5.1, escapeRoute=EscapeRun.route; // trasa a události útěku: escape-run.js
 // Pochozí svět na zemi: [x0,z0,x1,z1]. Úvodní sprint smí dál na sever (z), kde začíná.
 const WORLD=(window.Campaign&&window.Campaign.WORLD)||[-16.5,-7.5,16.5,24], WORLD_ESCAPE_Z=EscapeRun.WORLD_Z, HOME=window.Campaign?.HOME_WORLD||WORLD; // HOME: tady chodí lidé z osady a vede úvodní útěk; východní les je jen pro hráče
 const plan={cost:6,height:2.96,left:-3.63,right:-.37,back:-3.22,front:-.48,points,world:WORLD,
  // Druhý den (A1, rozhraní dané v TASKS.md): souřadnice podle HANDOFF.md bod 4; scéna a UI je jen čtou.
  day2:{logs:[[5.2,0,3.0],[-5.2,0,7.3],[1.0,0,7.4]],perPile:4,
   // práce je nahoře na první plošině (y = 2.96): oheň v železném koši, kozlík, truhlík na brambory
   fire:[-1.5,2.96,-2.85],saw:[-.78,2.96,-1.95],sawWork:[-1.32,2.96,-1.95],gardenSize:[.92,.52],
   martaBed:[-5.22,4.55,-2.88],martaPickup:[-2.65,2.96,-1.3],
   deck2:{level:2,key:'deck2',y:4.55,rect:(window.BaseLayout?BaseLayout.decks.marta.rect.slice():[-6.83,-4.88,-3.45,-1.75]),ladder:[[-3.3,2.96,-1.3],[-3.6,4.55,-1.75]]},
   // Visuté lávky na sousední smrky: ladder = [začátek na rodičovské plošině, konec na nové plošině], sag = průvěs uprostřed.
   // Visuté lávky a plošiny na sousedních smrcích – souřadnice z base-layout.js (pěstební = bývalá zadní plošina).
   bridges:[BL.decks.west,BL.decks.garden,BL.decks.far]}};
 const copy={wood:['01 / 03','Prkna z mýtiny','Podrž prst nebo myš na scéně a táhni. U hromádky se prkna sbírají sama.'],build:['02 / 03','Plošina u smrku','Dojdi ke značce a postav plošinu se žebříkem.','Postavit za 6 prken'],climb:['03 / 03','Nahoru po žebříku','Dojdi k patě žebříku a vylez nad les.','Vylézt nahoru'],done:['NOC 01','První noc nad zemí','Jen pár prken a pod nohama tma. Na první noc to stačí.','Pokračovat: druhý den']};
 const qs=new URLSearchParams(location.search);
 // Diagnostika je výhradně na vyžádání a nezasahuje do uložené kvality grafiky.
 let perfMeter=null,perfPanel=null,perfLast=0;
 if(qs.get('perf')==='1'){
  try{await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='perf.js?v=1';script.onload=resolve;script.onerror=reject;document.head.append(script);});
   perfMeter=window.KorunariPerf.create();perfPanel=document.createElement('div');perfPanel.id='perf-overlay';perfPanel.style.cssText='position:fixed;right:5px;bottom:5px;z-index:1000;background:#111e;color:#fff;padding:6px;font:12px monospace;pointer-events:none';document.body.append(perfPanel);
  }catch(e){console.warn('Diagnostiku výkonu se nepodařilo načíst',e);}
 }
 copy.escape=['01 / 03','Utíkej!', 'Jsou těsně za tebou. Drž směr ke značce a nezastavuj. Na mýtině najdeš prkna a strom, na který nevylezou.'];
 copy.search=['NOC 01','Hledají tě dole','Zůstaň nahoře. Na plošinu se za tebou nedostanou.'];
 copy.sleep=['NOC 01','Blíží se noc','Dojdi ke značce na plošině a zvol „Jít spát“.','Jít spát'];
 copy.settling=['NOC 01','Čas na odpočinek','Nahoře jsi v bezpečí.'];
 copy.caught=['01 / 03','Dostali tě','Zkus to znovu od posledního úseku a utíkej ke značce.'];
 copy.done[2]='Zombie a krysy zůstaly dole. Nahoře si konečně můžeš lehnout.';
 const old=qs.get('grafika')==='stara', fast=qs.get('rychle')==='1', startDayN=Math.max(1,Math.min(5,parseInt(qs.get('den'),10)||1)), startDay2=startDayN>=2;
 const C=window.Campaign;
 // Blender models; if any fails to load in 15 s the procedural scene is used instead.
 // ---------- splash: průběh načítání (modely 0–70 %, textury 70–90 %, stavba a první snímek 90–100 %) ----------
 const splash={bar:$('spBar'),text:$('spText'),files:{},tex:[0,0],set(pct,txt){if(this.bar)this.bar.style.width=Math.round(pct)+'%';if(txt&&this.text)this.text.textContent=txt;},
  models(){const v=Object.values(this.files);const f=v.length?v.reduce((a,b)=>a+b,0)/11:0;this.set(5+65*Math.min(1,f),'Načítám les a postavy… '+Math.round(100*Math.min(1,f))+' %');}};
 if(THREE.DefaultLoadingManager){const M=THREE.DefaultLoadingManager;M.onProgress=(u,l,t)=>{splash.tex=[l,t];};}
 const nextPaint=()=>new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));
 async function loadAssets(){
  if(old||!THREE.GLTFLoader)return null;
  const loader=new THREE.GLTFLoader(),get=f=>new Promise((ok,no)=>loader.load(`art/${f}.glb?v=6`,g=>{splash.files[f]=1;splash.models();ok(g.scene);},x=>{if(x&&x.total){splash.files[f]=Math.min(.99,x.loaded/x.total);splash.models();}},no));
  // Postavy: art/people/*.glb (skript mpfb_people.py), ?modely=v1 vrátí původní. ?modely=v2: hezčí plošina (platform_v2.py).
  const modely=new URLSearchParams(location.search).get('modely'),v2=modely==='v2',v1=modely==='v1',files={spruce:'spruce',spruceB:'spruce_b',platform:v2?'platform_v2':'platform',survivor:'survivor_mh',survivorRig:v1?'survivor_rig':'people/hrdina',marta:v1?'marta_rig':'people/marta'},phFiles={fern:'ph_fern_02',rocks:'ph_rock_moss_set_01',stump:'ph_tree_stump_01',branches:'ph_dry_branches_medium_01',extra:'les_props'};
  try{const out={},ph={};await Promise.race([Promise.all([...Object.entries(files).map(async([k,f])=>{out[k]=await get(f);}),...Object.entries(phFiles).map(async([k,f])=>{ph[k]=await get(f);})]),new Promise((_,no)=>setTimeout(()=>no(new Error('timeout')),20000))]);out.ph=ph;return out;}
  catch(e){console.warn('Modely se nenačetly, používám procedurální scénu',e);return null;}
 }
 $('hint').textContent='Načítám les…';
 const assets=await loadAssets();
 splash.set(72,'Stavím mýtinu…');await nextPaint();
 $('hint').textContent=copy.wood[2];
 let art;try{art=!old&&window.makeForestScene?makeForestScene($('view'),plan,assets):makeNightScene($('view'),plan);}catch(e){console.error(e);$('objective').textContent='3D scéna se nespustila';$('hint').textContent='Tahle ukázka potřebuje prohlížeč s WebGL.';return;}
 document.body.dataset.models=assets?'blender':'procedural';
 if(window.D2UI&&window.D2UI.init)try{window.D2UI.init(document.body);}catch(e){console.warn('D2UI.init selhalo',e);}
 // Graphics settings (LOD + shadows), remembered on this device.
 const QN={lod:['','Nízký','Střední','Vysoký','Ultra'],shadows:['Vypnuté','Nízké','Střední','Vysoké']};
 const defQ={filtr:1,efekty:1,lod:Math.min(innerWidth,innerHeight)<700?2:3,shadows:Math.min(innerWidth,innerHeight)<700?1:2};
 let q=defQ;try{q={...defQ,...JSON.parse(localStorage.getItem('korunari.prvniNoc.grafika')||'{}')};}catch(e){}
 // ?filtr=0/1 (nebo a|b|c) přebije uložený přepínač jen pro tohle spuštění; uloží se až volba hráče v nastavení.
 const filtrQ=qs.get('filtr');let filtrSaved=q.filtr;if(filtrQ!==null)q={...q,filtr:filtrQ==='0'?0:1};
 const saveQ=()=>{try{localStorage.setItem('korunari.prvniNoc.grafika',JSON.stringify({...q,filtr:filtrSaved}));}catch(e){}};
 const gear=$('gear'),panel=$('settings');
 const fxInfo=()=>art.effects?art.effects():{dostupne:false};
 function applyQ(init){for(const k of ['lod','shadows']){$(k).value=q[k];$(k+'V').textContent=QN[k][q[k]];}if(art.setQuality)art.setQuality({...q,__init:init});
  $('filtr').checked=!!q.filtr;$('filtrV').textContent=q.filtr?'Zapnutý':'Vypnutý';
  const fx=fxInfo();$('efekty').checked=!!q.efekty&&fx.dostupne;$('efekty').disabled=!fx.dostupne;$('efektyV').textContent=!fx.dostupne?'Prohlížeč neumí':!q.efekty?'Vypnuté':q.lod<2?'Vypnuté (nízký detail)':'Zapnuté';}
 if(art.setQuality){applyQ(true);$('filtr').addEventListener('change',()=>{q={...q,filtr:$('filtr').checked?1:0};filtrSaved=q.filtr;applyQ(false);saveQ();});
  $('efekty').addEventListener('change',()=>{q={...q,efekty:$('efekty').checked?1:0};applyQ(false);saveQ();});
  for(const k of ['lod','shadows'])$(k).addEventListener('input',()=>{q={...q,[k]:+$(k).value};applyQ(false);saveQ();});
 }else for(const id of ['lod','shadows','filtr','efekty'])$(id).closest('label').hidden=true;
 if(!art.setQuality)$('graphicsTitle').hidden=true;
 function showSettings(v){if(v===!panel.hidden)return;clear();if(v)refreshSaveInfo();panel.hidden=!v;gear.setAttribute('aria-expanded',v);if(v)$('settingsClose').focus();else if(MainMenu.isOpen())MainMenu.focusSettings();else gear.focus();}
 gear.onclick=()=>showSettings(panel.hidden);$('settingsClose').onclick=()=>showSettings(false);
 addEventListener('keydown',e=>{if(e.code==='Escape'&&!panel.hidden){e.preventDefault();e.stopPropagation();showSettings(false);}},true);
 document.body.classList.toggle('forest',!old&&!!art.obstacles);
 const solid=art.obstacles||[];
 // Push the survivor out of trunks and boulders on the current level. Překážky dne 2 (d2:true) se řeší, jen když s.day===2.
 // Deska, na které hráč stojí (level 1 = dílna), a nábytek na ní (Campaign.furnitureView).
 const deckOf=level=>BL.byLevel[level]||(TreeDecks.isLevel(level)?C.deckFor(s,TreeDecks.byLevel(s,level)?.id):null);
 const furnitureHere=()=>s.d2&&C.furnitureView&&deckOf(s.level)?C.furnitureView(s,deckOf(s.level).id):[];
 function collideFurniture(){for(const it of furnitureHere())for(const [l,b,r,f] of it.aabbs||[it.aabb]){const R=.2;
  if(s.x>l-R&&s.x<r+R&&s.z>b-R&&s.z<f+R){const out=[[l-R-s.x,0],[r+R-s.x,0],[0,b-R-s.z],[0,f+R-s.z]].sort((a,c)=>Math.hypot(...a)-Math.hypot(...c))[0];s.x+=out[0];s.z+=out[1];}}}
 function collide(){collideFurniture();for(const o of solid){if(o.d2&&s.day<2)continue;if(o.need&&!(s.d2&&s.d2[o.need])&&!(o.need==='bridgeWest'&&s.d2?.westBuild?.deck))continue;if(o.roof&&!s.d2?.roofs?.[o.roof])continue;if((o.lv||0)!==s.level)continue;const dx=s.x-o.x,dz=s.z-o.z,d=Math.hypot(dx,dz),r=o.r+.22;if(d<r&&d>1e-4){s.x=o.x+dx/d*r;s.z=o.z+dz/d*r;}}const e=TreeExpedition.viewAll(s).find(v=>v.level===s.level);if(e?.built){const dx=s.x-e.tree.x,dz=s.z-e.tree.z,d=Math.hypot(dx,dz);if(d<.62){const k=d||1;s.x=e.tree.x+(d?dx/k:1)*.62;s.z=e.tree.z+(d?dz/k:0)*.62;}}}
 // ---------- Druhý den: stav, inventář, Marta, hrozby ----------
 // Pointa (GAME_DESIGN): dole není bezpečno – přes den krysy velikosti psa, v noci zombie. Práce (oheň v koši, kozlík, truhlík) je proto nahoře na plošině.
 // Na zem se chodí jen pro klády. Útok ubírá zdraví, při nule hrdina umírá a den začíná znovu. Obrana: utéct po žebříku, nebo klacek.
 const H1=plan.height,TOP=[points.climb[0],H1,plan.front-.6];
 function freshD2(){const P=plan.day2;return{...C.fresh(),freePlatforms:true,piles:P.logs.map(()=>6),fuel:0,firePit:false,saw:false,stock:0,planks:0,sawing:0,garden:false,planted:false,grow:0,harvested:false,deck2:false,rain:0,
  rats:[],ratTimer:fast?4:9,ratSeq:0,ratsKilled:0,zombies:[],warned:false,
  marta:{here:false,x:7.5,y:0,z:7.5,heading:0,moving:false,climbing:0,climbPhase:0,pose:'idle',level:0,up:0}};}
 const fresh=()=>({stage:startDay2?'done':'escape',stage2:startDay2?'d2day':null,wood:0,x:startDay2?TOP[0]:escapeStart[0],y:startDay2?H1:0,z:startDay2?TOP[2]:escapeStart[1],heading:startDay2?Math.PI:1.5,level:startDay2?1:0,built:!!startDay2,climbing:0,down:0,harvest:0,time:0,dark:0,working:0,
  intro:EscapeRun.intro(),
  day:startDay2?2:1,d2:startDay2?freshD2():null,sytost:100,zdravi:100,hurt:0,swing:0,inv:{klady:0,prkna:0,konzervy:0,brambory:0,voda:0,osivo:0,hrebiky:0},d2dead:0,deathWhy:'',harvest2:0});
 // ?den=2&noc=1 – vývojová zkratka rovnou do druhé noci (vše postavené, hráč nahoře)
 function nightShortcut(){const d=s.d2;Object.assign(d,{firePit:true,fuel:1,saw:true,cover:true,beds:true,planks:2});
  Object.assign(d.marta,{here:true,level:1,x:TOP[0]-.5,y:H1,z:TOP[2]-.4});s.stage2='d2night';s.level=1;s.x=TOP[0]-.8;s.y=H1;s.z=TOP[2]-.6;s.dark=.92;}
 let s=fresh(),signature='',signature2='',drag=null,jx=0,jz=0;const keys=new Set(), canvas=art.canvas;
 const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
 const range=()=>s.stage==='build'?1.0:s.stage==='sleep'?.62:.82;
 const ready=()=>s.stage==='done'?true:['build','climb','sleep'].includes(s.stage)&&!s.climbing&&Math.hypot(s.x-points[s.stage][0],s.z-points[s.stage][2])<range();
 function say2(kdo,text,ms=4200){if(window.D2UI&&window.D2UI.say)try{window.D2UI.say(kdo,text,ms);}catch(e){console.warn('D2UI.say selhalo',e);}}
 function startDay2Now(){s.day=2;s.stage2='d2day';s.d2=freshD2();s.x=TOP[0];s.y=H1;s.z=TOP[2];s.level=1;s.heading=-.9;s.climbing=0;s.zdravi=100;}
 let morning3=null;
 // ?den=4 / ?den=5 – vývojový start s typickou základnou po třetím dni (oheň, střecha, postele, Martina plošina, záhon).
 function laterDayShortcut(n){const d=s.d2;
  if(n===3){// ráno 3. dne: oheň, kozlík, střecha a postele z 2. dne; Marta je na hlavní plošině, její plošina ještě nestojí
   Object.assign(d,{firePit:true,fuel:1,saw:true,cover:true,tarp:true,stones:true,beds:true});
   Object.assign(d.marta,{here:true,greeted:true,level:1,x:-1.95,y:H1,z:-1.7});Object.assign(s.inv,{prkna:6,konzervy:1});
   s.day=3;s.stage2='d3day';d.clock=0;morning3=JSON.stringify(s);return;}
  Object.assign(d,{firePit:true,fuel:1,saw:true,cover:true,tarp:true,stones:true,beds:true,cans:true,soil:false,deck2:true,martaBedMoved:true,gardenDeck:true,garden:true,planted:true,grow:.2,shelf1:true});
  Object.assign(d.marta,{here:true,greeted:true,level:2,x:-4.45,y:4.55,z:-2.15});Object.assign(s.inv,{prkna:6,konzervy:2});
  s.day=n;s.stage2=`d${n}day`;d.clock=0;if(n>=5)Object.assign(d,{barrel:true,bucket:true,collector:true,tank:0});morning3=JSON.stringify(s);}
 const saveKey='korunari.prvniNoc.save',savedStatus=$('saveStatus');
 const validSaveState=v=>v&&Number.isInteger(v.day)&&v.day>=1&&v.day<=99&&([0,1,2,3,4,5,6,7,8,10,11,12].includes(v.level)||!!window.TreeDecks?.isLevel(v.level))&&
  ['x','y','z','heading','zdravi','sytost','time'].every(k=>Number.isFinite(v[k]))&&
  ['escape','wood','build','climb','sleep','settling','search','caught','done'].includes(v.stage)&&
  v.intro&&Array.isArray(v.intro.rats)&&Array.isArray(v.intro.zombies)&&v.inv&&
  ['klady','prkna','konzervy','brambory'].every(k=>Number.isInteger(v.inv[k])&&v.inv[k]>=0)&&
  ['voda','osivo','hrebiky','pecene'].every(k=>v.inv[k]===undefined||(Number.isSafeInteger(v.inv[k])&&v.inv[k]>=0))&&BridgeWalk.valid(v.bridgeWalk)&&UpperBuild.validWalk(v.ladderWalk)&&TreeExpedition.validPlayer(v)&&
  (v.day===1||(new RegExp(`^d${v.day}(day|night|rest)$`).test(v.stage2)&&v.d2?.marta&&
   C.validRoast(v.d2.roast)&&TreeExpedition.valid(v.d2.expedition)&&TreeExpedition.validSecond(v.d2.expeditionSecond)&&WestBuild.valid(v.d2.westBuild)&&UpperBuild.valid(v.d2.upperBuild)&&(v.level!==10||v.d2.expedition?.built)&&(v.level!==12||v.d2.expeditionSecond?.built)&&(v.level!==11||v.d2.upperBuild?.deck)&&['piles','rats','zombies','queue'].every(k=>Array.isArray(v.d2[k]))));
 // ---------- ukládání: výhradně místní (localStorage tohoto prohlížeče); ruční slot, autosave a profil jsou odděleně (save-store.js) ----------
 const profile=SaveStore.sanitizeProfile(qs.get('hrac')),storage=(()=>{try{localStorage.getItem('korunari.test');return localStorage;}catch{return {getItem(){throw new Error('storage');},setItem(){throw new Error('storage');}};}})();
 const store=SaveStore.create(storage,{profile,validate:p=>!!p&&p.version===1&&validSaveState(p.state)&&(!p.morning3||validSaveState(p.morning3))});
 const savePayload=()=>({version:1,state:s,morning3:morning3?JSON.parse(morning3):null,focus});
 const autoTracker=SaveStore.autosaveTracker(),saveWhere=$('saveWhere');
 const fmtTime=t=>t?new Date(t).toLocaleString('cs-CZ',{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'}):'';
 // Výběr hráče: každý hráč má vlastní ruční save a autosave (klíče s příponou); „Hlavní hra“ jsou původní klíče. Přepnutí načte stránku s ?hrac=; nic se nemaže.
 const profSel=$('profileSelect'),profMsg=$('profileMsg'),profLabel=()=>{const l=SaveStore.profiles.list(storage),f=l.find(p=>p.id===profile);return f?f.label:profile||'Hlavní hra';};
 function fillProfiles(){const l=SaveStore.profiles.list(storage);if(!l.some(p=>p.id===profile))l.push({id:profile,label:profile});profSel.replaceChildren(...l.map(p=>{const o=document.createElement('option');o.value=p.id;o.textContent=p.label;return o;}));profSel.value=profile;}
 const switchTo=id=>{if(!window.confirm('Přepnout hráče? Rozehraná hra v tomto okně se nezapíše – nejdřív ji ulož tlačítkem „Uložit hru“. Uložené hry všech hráčů zůstanou.'))return false;location.assign(SaveStore.profiles.url(location.href,id));return true;};
 profSel.onchange=()=>{if(!switchTo(profSel.value))profSel.value=profile;};
 $('profileAdd').onclick=()=>{const r=SaveStore.profiles.add(storage,$('profileName').value);if(!r.ok){profMsg.textContent=r.reason;return;}if(r.id===profile){profMsg.textContent='Tohoto hráče právě hraješ.';return;}if(!switchTo(r.id)){fillProfiles();profMsg.textContent=`Hráč ${r.label} je přidán. Přepni ho ve výběru.`;}};
 fillProfiles();
 function refreshSaveInfo(){const i=store.info(),exists=k=>{try{return storage.getItem(k)!==null;}catch{return false;}},manual=exists(store.keys.manual),auto=exists(store.keys.auto),f=(n,x,present)=>x?`${n}: den ${x.day}${x.savedAt?' ('+fmtTime(x.savedAt)+')':''}`:`${n}: ${present?'poškozené nebo nepodporované':'nic'}`;
  saveWhere.textContent=`${SaveStore.WHERE_TEXT} Hráč: ${profLabel()}. ${f('Ruční uložení',i.manual,manual)} · ${f('Autosave (každou noc)',i.auto,auto)}.`;$('loadAuto').disabled=!i.auto&&!auto;$('loadGame').disabled=!i.manual&&!manual;}
 $('saveGame').onclick=()=>{
  if(document.body.dataset.ready!=='1'||s.d2dead||s.stage==='caught'){savedStatus.textContent='Teď hru nelze uložit.';return;}
  const r=store.saveManual(savePayload());savedStatus.textContent=r.ok?'Hra uložena · den '+s.day+'. Jen v tomto prohlížeči.':r.reason;refreshSaveInfo();
 };
 // Společné obnovení stavu z ručního slotu i z autosave.
 function restoreGame(data,label){
  let next,nextMorning,nextFocus;
  // C.migrate synchronizuje sdílené cíle nábytku. Při přípravě je zachováme
  // bajtově i při chybě; patří stále běžící hře, nikoli pracovní kopii.
  const shared=[...new Set(Object.values(C.sites).filter(Array.isArray))].map(a=>[a,a.slice()]);
  try{
   next=JSON.parse(JSON.stringify(data.state));
   const morning=data.morning3?JSON.parse(JSON.stringify(data.morning3)):null;
   if(!validSaveState(next)||(morning&&!validSaveState(morning)))throw new Error('Neplatný stav');
   nextMorning=morning?JSON.stringify(migrateLayout(morning)):null;
   for(const k of ['voda','osivo','hrebiky'])next.inv[k]||=0;
   migrateLayout(next);
   if(!validSaveState(next)||(nextMorning&&!validSaveState(JSON.parse(nextMorning))))throw new Error('Neplatný stav po migraci');
   if(next.d2?.job&&sites[next.d2.job.key]){const k=next.d2.job.key;next.d2.job.site=k==='sleep'?(next.d2.ownBed?.pos||(next.d2.playerDeck&&next.d2.beds?BL.decks.player.bedSite:points.sleep)):['garden','plant','waterGarden'].includes(k)?C.gardenPlace(next).site:sites[k];}
   EscapeRun.migrate(next.intro);
   nextFocus=typeof data.focus==='string'&&Object.hasOwn(sites,data.focus)?data.focus:data.focus==='wood'?'wood':null;
  }catch(e){console.warn('Načtení uložené hry selhalo',e);savedStatus.textContent='Uloženou hru nelze načíst: data jsou poškozená nebo nepodporovaná. Rozehraná hra i uložená data zůstala beze změny.';return false;}
  finally{for(const [a,values] of shared){a.length=values.length;for(let i=0;i<values.length;i++)a[i]=values[i];}}
  clear();leavers.length=0;if(typeof closeDialog==='function')closeDialog();s=next;morning3=nextMorning;focus=nextFocus;
  rollbackFailed=false;
  signature=signature2=menuKey='';say2('','');art.resetCamera?.();autoTracker.reset(s);savedStatus.textContent=`${label} · den ${s.day}.`;}
 $('loadGame').onclick=()=>{const r=store.loadManual();if(!r.ok){savedStatus.textContent=r.empty?'Zatím nemáš ručně uloženou hru.':r.reason+' Hra zůstala beze změny.';return;}restoreGame(r.payload,'Hra načtena');};
 $('loadAuto').onclick=()=>{const r=store.loadAuto();if(!r.ok){savedStatus.textContent=r.empty?'Autosave zatím neexistuje (ukládá se v noci).':r.reason+' Hra zůstala beze změny.';return;}restoreGame(r.payload,r.fromBackup?'Záloha autosave načtena':'Autosave načten');};
 // Autosave: jednou za noc při přechodu den → noc. Zapisuje jen autosave klíče, ruční uložení nikdy nepřepíše.
 function autosaveTick(){if(document.body.dataset.ready!=='1'||!s.d2)return;
  if(autoTracker.shouldSave({day:s.day,stage2:s.stage2,dead:!!s.d2dead||s.stage==='caught'})){const r=store.autosave(savePayload());
   savedStatus.textContent=r.ok?`Autosave · noc ${s.day}. Jen v tomto prohlížeči.`:r.reason;say2('Hra',r.ok?'Autosave: noc je uložená (jen v tomto prohlížeči).':'Autosave se nepovedl: '+r.reason,r.ok?3200:6000);refreshSaveInfo();}}
 refreshSaveInfo();
 // Starý save (před base-layout): pěstební křídlo (level 3) → pěstební plošina za lávkou (6), staré spací křídlo (4, y 3.72) → dílna.
 function migrateLayout(st){const d=st.d2;if(!d)return st;
  if(d.gardenDeck&&d.gardenHome!=='marta')d.bridgeEast=true;d.gardenDeck=!!d.bridgeEast;
  const toTop=a=>{a.level=1;[a.x,a.y,a.z]=TOP;};
  if(st.upperClimb&&[3,4].includes(st.upperClimb.wing)&&!(st.upperClimb.wing===4&&st.y>5)){st.upperClimb=null;toTop(st);}
  if(st.level===3){st.level=6;[st.x,st.y,st.z]=BL.decks.garden.ladder[1];}
  if(st.level===4&&st.y<5)toTop(st);
  const m=d.marta;if(m&&(m.level===3||(m.level===4&&m.y<5)||(m.link&&[3,4].includes(m.link.level)))){m.link=null;m.climbing=0;toTop(m);}
  if(BL.migrateSave)BL.migrateSave(st); // pěstební plošina se odsunula od dílny: hráč, Marta a místo zakázky ze staré plošiny → nová
  d.freePlatforms=true;if(C.migrate)C.migrate(st);
  if(window.Beams)Beams.migrate(st); // trámy: jen úklid poškozených/osiřelých záznamů
  if(window.Floors)Floors.migrate(st);
  if(window.Spans)Spans.migrate(st); // lávky mezi plošinami: úklid poškozených záznamů, hráč na zmizelé lávce zpět na plošinu // podlahy: úklid poškozených, hráč na zmizelé podlaze zpět na palubu
  if(window.LongBridge)LongBridge.migrate(st);
  if(window.TreeExpedition)TreeExpedition.migrate(st,art.trees?.());
  WestBuild.migrate(st);
  UpperBuild.migrate(st);
  if(window.TreeDecks)TreeDecks.migrate(st); // plošiny na stromech: úklid poškozených, hráč na zmizelé plošině zpět na dílnu
  if(window.BridgeWalk)BridgeWalk.restore(st);
  if(window.NpcBridgeVisit)for(const m of st.d2.community?.members||[])NpcBridgeVisit.restore(st,m);
  if(window.MemberWork)MemberWork.migrate(st,C); // práce členů: neplatný náklad/stav pryč, nic se nepřipisuje
  if(window.Scrap)Scrap.migrate(st); // šrot a světlušky: denní stavy se zkontrolují, poškozené se zahodí, zásoby se nikdy nepřipisují
  if(window.Story)Story.migrate(st);
  if(window.Voice)Voice.migrate(st);
  if(window.Depot)Depot.migrate(st);
  if(window.Beacon)Beacon.migrate(st); // signální světlo: jen vyčistí poškozený stav, nic nepřipisuje
  if(window.Trader)Trader.migrate(st); // obchodník: jen denní limity výměn
  if(window.Defense)Defense.migrate(st); // obrana: starý save dostane rozvrh s předstihem, poškozený stav se vyčistí
  if(window.Roles)Roles.migrate(st); // role obyvatel: neznámé role pryč, dnešní ráno se nezopakuje
  if(window.Wires)Wires.migrate(st); // kabely: nic nepřepisuje, jen vyčistí osiřelé/poškozené spoje
  return st;}
 let rollbackFailed=false;
 function resetDay2(){if(s.day>=3&&morning3){try{const next=JSON.parse(morning3);if(!validSaveState(next))throw new Error('Neplatný ranní stav');next.sytost=Math.max(next.sytost,60);s=next;return true;}catch(e){console.warn('Obnovení ranní pozice selhalo',e);const msg='Ranní pozici nelze obnovit: data jsou poškozená. Rozehraná hra i uložená data zůstala zachována.';savedStatus.textContent=msg;say2('Hra',msg,10000);return false;}}startDay2Now();s.sytost=100;s.hurt=0;s.inv={klady:0,prkna:0,konzervy:0,brambory:0,voda:0,osivo:0,hrebiky:0};s.down=0;s.d2dead=0;s.deathWhy='';s.harvest2=0;return true;}
 // Patro bodu: plošiny na sousedních smrcích se poznají podle obdélníku, ostatní podle výšky.
const lvOf=p=>{const td=window.TreeDecks&&s.d2?(TreeDecks.levelAt(s,p)||TreeDecks.martaLevelAt(s,p)):null;if(td)return td;const e=TreeExpedition.viewAll(s).find(v=>v.built&&Math.abs(p[1]-3.3)<.35&&p[0]>=v.rect[0]&&p[0]<=v.rect[2]&&p[2]>=v.rect[1]&&p[2]<=v.rect[3]);if(e)return e.level;if(window.Floors&&s.d2&&Math.abs(p[1]-(Floors.active(s)?.y??-9))<.35){const F=Floors.active(s),[u,v]=F.local(p[0],p[2]);if(F.contains(p[0],p[2],-.3)||(F.annex&&u>=F.annex.u0&&u<=F.annex.u1&&v>=F.annex.v0&&v<=F.annex.v1))return F.level;}return BL.levelOf(p)??(p[1]>1?1:0);}; // level 8 = podlaha mezi stromy
 // blízko bodu na stejném patře (plošina vs. zem)
 const near=(p,r)=>lvOf(p)===s.level&&!s.climbing&&!s.down&&Math.hypot(s.x-p[0],s.z-p[2])<r;
 function nearestRat(r){let best=null,bd=r;for(const k of s.d2.rats){if(k.hp<=0||k.gone)continue;const dd=Math.hypot(k.x-s.x,k.z-s.z);if(dd<bd){bd=dd;best=k;}}return best;}
 function climbUp(){s.x=points.climb[0];s.z=points.climb[2];s.climbing=.001;s.down=0;}
 function climbDown(){s.x=TOP[0];s.down=.001;s.climbing=1;}
 const P=plan.day2;
 const sites={...C.sites,fire:P.fire,fuel:P.fire,logs:P.saw,deck:P.deck2.ladder[0],playerDeck:BL.decks.player.ladder[0],...Object.fromEntries(P.bridges.map(w=>[w.key,w.ladder[0]]))};
  sites.beaconPlan=C.sites.shed;
 if(window.Defense)for(const [id,q] of Object.entries(Defense.PARTS))sites['defense:'+id]=q.pos;
 if(window.Scrap)for(const x of Scrap.SITES)sites['scrap:'+x.id]=x.pos;if(window.Scrap)for(const x of Scrap.FOREST)sites['les:'+x.id]=x.pos;
 Object.defineProperty(sites,'visitor',{enumerable:true,get:()=>{const v=s.d2?.community?.visitor;return v?.stage==='waiting'?[v.x,0,v.z]:null;}});
 if(window.Voice)Object.defineProperty(sites,'voiceMount',{enumerable:true,get:()=>s.d2&&Voice.nextMount(s)?.at||null});
 if(window.Depot){Depot.setFast(fast);Object.defineProperty(sites,'patient',{enumerable:true,get:()=>{const a=s.d2&&Depot.actor(s);return a?[a.x,a.y,a.z]:null;}});}
 for(const k of ['garden','plant','waterGarden'])Object.defineProperty(sites,k,{enumerable:true,get:()=>C.gardenPlace(s).site});
 // Po stavbě vlastní plošiny se spí ve vlastní posteli, dílna zůstane volná.
 Object.defineProperty(sites,'sleep',{enumerable:true,get:()=>s.d2?.ownBed?.pos||(s.d2?.playerDeck&&s.d2.beds?BL.decks.player.bedSite:points.sleep)});
 const upper=P.deck2.ladder[1];
 const wings0=Object.fromEntries(BL.list.filter(w=>w.level>1).map(w=>[w.level,w]));
 const wingOf=l=>{if(window.TreeDecks?.isLevel(l)){const v=TreeDecks.byLevel(s,l);return v?{level:v.level,parent:v.parent,ladder:v.ladder,kind:'ladder'}:null;}if(window.Spans&&l>=Spans.WING_BASE)return Spans.wingOf(s,l);if(window.LongBridge&&l===LongBridge.LEVEL&&s.d2?.longBridge)return {level:6,parent:2,ladder:[LongBridge.A,LongBridge.B],kind:'bridge',sag:LongBridge.SAG};if(window.Floors&&l===Floors.LEVEL){const F=Floors.active(s);return F?{level:F.level,parent:F.parent,ladder:F.ladder,kind:'ladder',floor:F}:null;}return wings0[l];};
 const atNight=()=>C.isNight(s)||C.isRest(s);
 const orders=['stones','tarp','fire','roof','logs','fuel','cans','soil','deck','shelf1','shelf2','gardenDeck','garden','playerDeck','bridgeWest','bridgeEast','bridgeFar','brook','seedFind','dynamo','wheel','salvage','fetchStream','collector','drawTank','waterGarden','plant','shed','findBook','findLantern','findBlanket','sleep'];
 let focus=null;
 function goal2(){
  if(atNight())return sites.sleep;
  if(focus==='wood')return nearestPile();
  if(focus==='tarpScrap'){const x=window.Scrap&&Scrap.status(s).find(x=>x.id==='near'&&!x.done);if(x)return x.pos;focus=null;}
  if(focus?.startsWith('les:')){const x=window.Scrap&&Scrap.forest(s).find(x=>'les:'+x.id===focus&&!x.wait);if(x)return x.pos;focus=null;}
  if(focus==='visitor'){const v=s.d2.community?.visitor;return v&&v.stage==='waiting'?[v.x,0,v.z]:null;}
  if(focus&&C.can(s,focus))return sites[focus];
  // Bez zvoleného cíle vede značka k dalšímu rozumnému kroku (campaign.js → next).
  const k=C.next(s)?.key;
  return !k?null:k==='wood'?nearestPile():k==='harvest'?sites.garden:k==='up'?points.climb:sites[k]||null;
 }
 function nearestPile(){return P.logs.filter((p,i)=>s.d2.piles[i]>0).sort((a,b)=>Math.hypot(s.x-a[0],s.z-a[2])-Math.hypot(s.x-b[0],s.z-b[2]))[0];}
 function target2(){
  if(s.climbing||s.down||s.upperClimb||s.bridgeWalk||s.ladderWalk||C.isRest(s)||s.d2.job)return null;
  const g=goal2();if(!g)return null;
  if(s.level===lvOf(g))return g; // cíl na stejném patře: i na plošině na stromě vede značka přímo k němu
  if(TreeDecks.isLevel(lvOf(g))&&s.level!==lvOf(g)||s.level===TreeExpedition.LEVEL||s.level===TreeExpedition.SECOND_LEVEL||s.level===UpperBuild.LEVEL||window.TreeDecks?.isLevel(s.level)){const dest=lvOf(g),route=ConstructionGraph.route(s,s.level,dest);return route.ok&&route.steps.length?route.steps[0].from.pos:null;}
  if(window.Floors&&s.level===Floors.LEVEL){const FL=Floors.active(s);return FL?FL.ladder[1]:null;}
  const level=lvOf(g);if(level===s.level)return g;
  const link=level==null?null:BL.nextLink(s.level,level);
  if(!link)return s.level?TOP:points.climb;
  if(link.deck.level===1)return link.down?TOP:points.climb; // dílna ↔ zem: hlavní žebřík
  return link.down?link.deck.ladder[1]:link.deck.ladder[0];
 }
 const beaconSay={plan:'Na zadní straně vzkazu je náčrt: stožár nad korunami, reflektor z plechu a světlo, které je vidět přes celý les. Kdo tu byl před námi, to nestihl.',
  mast:'Stožár stojí. Odsud je vidět až za potok. Teď lampu, baterii a reflektor.',reflector:'Reflektor sedí. Světlo ale nesmí svítit na úkor lidí: napřed dvě rána bez hladu.',
  light:'Svítí! Teď musí osada vydržet do rána. Ať nikdo nejde spát hladový.'};
 function beaconAction(add,op){add(Beacon.labels[op],()=>{clear();const r=Beacon.apply(s,op);say2(r.ok&&op!=='plan'&&s.d2.marta.here?'Marta':'Ty',r.ok?beaconSay[op]:r.reason,8000);});}
 function nearbyActions(){
  if(s.climbing||s.down||s.upperClimb||s.nap||s.d2dead||C.isRest(s)||(s.d2.job&&!s.d2.job.actor))return [];
  if(s.ladderWalk){if(s.ladderWalk.t>=.97&&!s.d2.upperBuild?.deck)return [{label:'Postavit horní plošinu (4 prkna)',run:()=>{const r=UpperBuild.deck(s);say2('Ty',r.ok?'Horní plošina drží. Pokračuj vzhůru.':r.reason,4500);}}];return [];}
  if(s.bridgeWalk){if(s.bridgeWalk.id==='deck:west'&&WestBuild.active(s)&&s.bridgeWalk.t>=.97){if(!s.d2.westBuild.deck)return [{label:'Postavit západní plošinu (4 prkna)',run:()=>{const r=WestBuild.buildDeck(s);say2('Ty',r.ok?'Západní plošina drží.':r.reason,4500);}}];return [{label:'Postavit západní lávku (4 prkna)',run:()=>{const r=WestBuild.finish(s);say2('Ty',r.ok?'Západní lávka drží.':r.reason,4500);}}];}const e=TreeExpedition.viewAll(s).find(v=>v.id===s.bridgeWalk.id);if(e&&s.bridgeWalk.t>=.97){if(!e.built)return [{label:'Postavit základní plošinu (4 prkna)',run:()=>{const r=TreeExpedition.buildDeck(s,e.id);say2('Ty',r.ok?'Plošina drží. Můžu na ni vstoupit.':r.reason,4500);}}];if(!e.bridge)return [{label:'Postavit lávku na laně (4 prkna)',run:()=>{const r=TreeExpedition.upgrade(s,e.id);say2('Ty',r.ok?'Lávka je hotová.':r.reason,4500);}}];}return [];}
  const list=[],add=(label,run)=>list.push({label,run});
  const d=s.d2,inv=s.inv;
  if(tdEl&&TreeDecks.martaAvailable(s)&&s.level===1&&!d.job&&!d.talking&&(!d.martaBuild||near(sites.deck,1.15)))add(d.martaBuild?.built||d.treeDeckDraft?.pending?'Dokončit přístup k Martině plošině':'Navrhnout Martinu plošinu',()=>openTreeDeck(!!d.martaBuild));
  if(!d.freePlatforms&&s.level===4&&d.playerDeck&&!d.upperBuild&&near(UpperBuild.A,1.1))add('Navrhnout vyšší patro na smrku',openUpper);
  if(UpperBuild.present(s)&&((s.level===4&&near(UpperBuild.A,.27))||(s.level===11&&Math.hypot(s.x-UpperBuild.B[0],s.z-UpperBuild.B[2])<.27))){add('Uchopit žebřík do horního patra',()=>{if(UpperBuild.enter(s)){clear();say2('Ty','Lez tažením k severu nebo klávesami; opačný směr je dolů.',6000);}else say2('Ty','Nejdřív si vezmi 4 prkna na plošinu.',4000);});}
  if(s.level===4&&d.upperBuild?.ladder&&!d.upperBuild.deck&&near(UpperBuild.A,.7))add('Rozebrat horní žebřík',()=>{const r=UpperBuild.remove(s);say2('Ty',r.ok?'Žebřík rozebrán, vrací se 1 prkno.':r.reason,4000);});
  if(!d.freePlatforms&&s.level===1&&s.day>=3&&d.deck2&&!d.bridgeWest&&!d.westBuild&&near(WestBuild.A,1.25))add('Navrhnout lano na západní smrk',openWest);
  if(s.level===5&&WestBuild.active(s)&&d.westBuild.deck&&near(WestBuild.B,.85))add('Postavit západní lávku (4 prkna)',()=>{const r=WestBuild.finish(s);say2('Ty',r.ok?'Západní lávka drží.':r.reason,4500);});
  if(!d.freePlatforms&&s.level===7&&s.day>=4&&!d.expedition)add('Navrhnout lano ke stromu',openExpedition);
  if(!d.freePlatforms&&s.level===7&&d.expedition?.bridge&&!d.expeditionSecond)add('Navrhnout druhé lano ke stromu',openSecondExpedition);
  if(s.level===7&&d.expedition)add('Rozebrat lano a vzdálenou plošinu',()=>{if(!confirm('Rozebrat lano i vzdálenou plošinu? Vrátí se polovina prken.'))return;const r=TreeExpedition.remove(s);say2('Ty',r.ok?`Rozebráno. Vrací se ${r.refund} prken.`:r.reason,4500);});
  if(s.level===7&&d.expeditionSecond)add('Rozebrat druhou výpravu',()=>{if(!confirm('Rozebrat druhé lano i jeho plošinu?'))return;const r=TreeExpedition.removeSecond(s);say2('Ty',r.ok?`Rozebráno. Vrací se ${r.refund} prken.`:r.reason,4500);});
  if(s.level===TreeExpedition.LEVEL&&d.expedition?.built&&!d.expedition.bridge)add('Postavit lávku na laně (4 prkna)',()=>{const r=TreeExpedition.upgrade(s);say2('Ty',r.ok?'Lávka je hotová.':r.reason,4500);});
  if(s.level===TreeExpedition.SECOND_LEVEL&&d.expeditionSecond?.built&&!d.expeditionSecond.bridge)add('Postavit lávku na laně (4 prkna)',()=>{const r=TreeExpedition.upgrade(s,TreeExpedition.SECOND_ID);say2('Ty',r.ok?'Lávka je hotová.':r.reason,4500);});
  // Regál: otevřený regál nabízí jen ukládání a vybírání (jako rozhovor); odejitím se zavře.
  const shelfName={shelf1:'regál v dílně',shelf2:'regál u Marty'},furn=furnitureHere();
  const annex=window.Floors&&Floors.active(s),annexSite=annex?.shelf?[annex.shelf.site[0],annex.y,annex.shelf.site[1]]:null;
  const shelfAt=id=>id==='annexShelf'?annexSite:d[id]?sites[id]:furn.find(f=>f.id===id&&f.type==='shelf')?.site;
  if(d.shelfOpen&&!(shelfAt(d.shelfOpen)&&near(shelfAt(d.shelfOpen),1.15)))d.shelfOpen=null;
  if(d.shelfOpen){const sh=d.shelfOpen,st=(d.store||{})[sh]||{};
   for(const k of C.shelfItems)if(inv[k]>0)add(`Uložit: ${C.shelfNames[k]} (${inv[k]})`,()=>{const n=C.stash(s,sh,k);if(n)say2('Ty',`${C.shelfNames[k]} (${n}) jsou v regálu.`,2600);});
   for(const k of C.shelfItems)if(st[k]>0)add(`Vzít: ${C.shelfNames[k]} (${st[k]})`,()=>{const n=C.unstash(s,sh,k);say2('Ty',!n?'Batoh je plný. Nejdřív něco ulož.':st[k]?`Vzal jsem ${n}, víc se do batohu nevejde.`:`${C.shelfNames[k]} (${n}) mám v batohu.`,3200);});
   add('Zavřít regál',()=>{d.shelfOpen=null;});return list;}
  if(annexSite&&!d.job&&near(annexSite,.6)){const n=C.shelfContents(s,'annexShelf').total;add(n?`Otevřít regál (${n} ks)`:'Otevřít regál',()=>{d.talking=d.assigning=false;d.shelfOpen='annexShelf';});}
  // nábytek z designéru: židle, stůl, regál (louč jen svítí)
  const furnLabel={chair:'Sednout si na židli',arcbench:'Posadit se na lavici u kmene',table:'Najíst se u stolu',cauldron:'Použít kotlík',...Object.fromEntries(C.extraItems.map(k=>[k,C.catalog[k].action]))};
  for(const f of furn)if(!d.job&&near(f.site,.6)){
   if(f.type==='shelf'){const n=Object.values((d.store||{})[f.id]||{}).reduce((a,b)=>a+b,0);add(n?`Otevřít regál (${n} ks)`:'Otevřít regál',()=>{d.talking=d.assigning=false;d.shelfOpen=f.id;});}
   else if(furnLabel[f.type]&&(f.type!=='table'||((inv.konzervy>0||inv.brambory>0||inv.pecene>0)&&s.sytost<95)))add(furnLabel[f.type],()=>{const r=C.useFurniture(s,f.id);if(r.text)say2('Ty',r.text,3500);});
  }
  if(!s.level){const r=nearestRat(1.5);if(r)add('Udeřit klackem',()=>{s.swing=.35;s.heading=Math.atan2(r.x-s.x,r.z-s.z);r.hp--;r.stun=.9;const dd=Math.hypot(r.x-s.x,r.z-s.z)||1;r.kx=(r.x-s.x)/dd*4;r.kz=(r.z-s.z)/dd*4;if(r.hp<=0){r.dead=1.6;d.ratsKilled++;}});}
  if(!s.level&&near(points.climb,.83))add('Vylézt nahoru',climbUp);
  // žebříky a lávky mezi plošinami (base-layout.js): nahoru u začátku spoje, dolů/zpět u jeho konce
  const linkNames={marta:d.martaBuild?.built?['Přejít lávkou k Martě','Přejít lávkou do dílny']:['Vylézt na Martinu plošinu','Slézt na hlavní plošinu'],player:['Vylézt na svou plošinu','Slézt na Martinu plošinu']};
  for(const w of BL.list)if(w.kind==='ladder'&&w.level>1&&d[w.key]&&!(w.level===2&&d.martaHome)){const [go,back]=linkNames[w.id]||[w.go,'Slézt zpět'],r=w.level===2&&d.martaBuild?.built ? .8 : .5;
   if(near(w.ladder[0],r))add(go,()=>{clear();s.upperClimb={t:0,down:false,wing:w.level};});
   if(near(w.ladder[1],r))add(back,()=>{clear();s.upperClimb={t:0,down:true,wing:w.level};});
  }
  if(window.LongBridge&&d.deck2&&d.bridgeEast&&((s.level===2&&near(LongBridge.A,.7))||(s.level===6&&near(LongBridge.B,.7)))){
   if(!d.longBridge){const q=LongBridge.check(s,{op:'build'});add(q.ok?`Postavit lávku k zahradě (${q.cost.prkna} prken + ${q.cost.hrebiky} hřebíky)`:`Lávka k zahradě: ${q.reason}`,()=>{const r=LongBridge.apply(s,{op:'build'});say2('Ty',r.ok?'Lávka je hotová.':r.reason,4000);});}
   else add('Rozebrat lávku k zahradě',()=>{const r=LongBridge.apply(s,{op:'remove'});say2('Ty',r.ok?`Vrací se ${r.refund} prken; hřebíky zůstanou ohnuté.`:r.reason,4000);});
  }
  const bedPos=d.ownBed?.pos||(d.playerDeck?BL.decks.player.bed:points.sleep);
  if(d.freePlatforms&&d.beds){
   const bedAction=(label,op,msg)=>add(label,()=>{
    clear();const r=TreeDecks.apply(s,{op});say2('Ty',r.ok?msg:r.reason,4400);
   });
   if(d.carryOwnBed){
    if(TreeDecks.isLevel(s.level)||s.level===(d.playerDeck?4:1))bedAction('Položit vlastní postel','placeBed','Tady budu spát.');
    bedAction('Zrušit přenášení postele','cancelBed','Postel je zpátky na původním místě.');
   }else if(near(bedPos,1.1))bedAction('Přenést vlastní postel','takeBed','Přejdi na připojenou plošinu a polož postel.');
  }
  if(!d.carryOwnBed&&(d.ownBed||d.playerDeck)&&d.beds&&near(bedPos,.95)&&(!d.ownBed||!atNight()))add('Odpočinout si v posteli',()=>{clear();s.nap=.001;[s.x,,s.z]=sites.sleep;s.heading=d.ownBed?.rot?Math.PI/2:0;});
 for(const sh of ['shelf1','shelf2'])if(d[sh]&&!d.job&&near(sites[sh],.85)){const st=(d.store||{})[sh]||{},n=Object.values(st).reduce((a,b)=>a+b,0);
  add(n?`Otevřít ${shelfName[sh]} (${n} ks)`:`Otevřít ${shelfName[sh]}`,()=>{d.talking=d.assigning=false;d.shelfOpen=sh;});}
  if(s.level===1&&near(TOP,.65)&&!atNight())add('Slézt dolů',climbDown);
  const options=orders.filter(k=>C.can(s,k)&&near(sites[k],k==='sleep'?(d.ownBed?1.05:.65):.85)&&(!C.builds[k]||!d.job)&&!(d.job?.key==='roof'&&(k==='logs'||k==='fuel')));
  for(const k of options)add(C.labels[k],()=>{
   if(C.builds[k]){if(C.begin(s,k)){clear();d.job.site=sites[k];const dx=sites[k][0]-s.x,dz=sites[k][2]-s.z;if(Math.hypot(dx,dz)>.1)s.heading=Math.atan2(dx,dz);}return;}
   if(!C.use(s,k))return;focus=null;
   if(k==='logs'){d.talking=d.assigning=false;d.marta.gestureTime=0;say2('Marta','Tys je vážně přinesl. Díky. Ještě se mi klepou ruce, ale pilu udržím.',7500);}
   if(k==='seedFind')say2('Ty','U potoka najdeš divoké osivo (sníst se nedá, ale na záhonek stačí) a jedlé kořínky, které rovnou snědíš, když máš hlad. Jednou denně.',6500);
   if(k==='brook')say2('Ty','Starý sud a plechové vědro. Ani jedno neteče. To se bude hodit.',6000);
   if(k==='fetchStream'||k==='drawTank')say2('Ty','Vědro je plné. Opatrně, ať to nevyliju na žebříku.',4500);
   if(k==='waterGarden')say2(d.marta.here?'Marta':'Ty',d.marta.here?'Slyšíš to? Hlína pije. Teď to poroste rychleji.':'Hlína tmavne. Teď to poroste rychleji.',6500);
   if(k==='dynamo')say2('Ty','Dynamo! Zrezivělé, ale cívka drátu je celá. Třicet metrů kabelu. Kolo musí stát v proudu a ten teče tady.',8000);
   if(k==='salvage')say2('Ty','V rozbitém voze jsou plechové krabice s deskami, kabely a články. Osm kusů, co se hodí na panel, turbínu nebo baterii. Víc tu nezbylo.',9000);
   if(k==='shed')say2('Vzkaz','Na dveřích kůlny: „U potoka jsme rozdělali oheň. Kdo to čte, přijďte. — L.“ Uvnitř osivo, krabička hřebíků a dvě složené plachty – stačí na dvě další střechy.',10000);
   if(k==='findBook'||k==='findLantern'||k==='findBlanket')say2('Ty','Našel jsem něco pro útulnější plošinu. Kus čeká ve skladu nábytku v návrháři.',6000);
   if(k==='sleep'){clear();s.x=sites.sleep[0];s.z=sites.sleep[2];s.heading=d.ownBed?.rot?Math.PI/2:0;}
  });
  if(!d.job&&C.isDay(s)&&C.brookMoment(s)?.available&&near(sites.brook,1.5))add('Chvíli pozorovat potok (−2 % sytosti)',()=>{const r=C.watchBrook(s);say2('Ty',r.ok?r.text:r.reason,7000);});
  if(window.Scrap&&!d.job){for(const x of Scrap.status(s))if(!x.done&&!s.level&&near(x.pos,1.5))add(`Probrat šrot: ${x.name}`,()=>{const r=Scrap.apply(s,x.id);say2('Ty',r.ok?r.text:r.reason,r.ok?7000:5500);});
   for(const x of Scrap.forest(s))if(!x.wait&&!s.level&&near(x.pos,1.7))add(x.verb,()=>{const r=Scrap.forestApply(s,x.id);say2('Ty',r.ok?r.text:r.reason,r.ok?7000:5500);});
   const gl=Scrap.glow(s);if(gl.available&&s.level===1&&near(gl.pos,1.7))add('Posadit se a dívat se na světlušky',()=>{const r=Scrap.watch(s);say2(d.marta.here?'Marta':'Ty',r.ok?(d.marta.here?'Marta si sedne vedle tebe a nic neříká. Světlušky se vznášejí nad mechem. Za chvíli se oběma dýchá lehčeji.':r.text):r.reason,7000);});}
  const m=d.marta;
  if(m.here&&m.level===s.level&&(m.level>0||d.deck2)&&!m.climbing&&!m.link&&!m.tour&&!m.carryBed&&near([m.x,m.y,m.z],1.2)&&!atNight()&&(!d.job||d.job.actor==='marta')){
   if(d.talking&&d.catalog){for(const [type,item] of Object.entries(C.catalog)){const k=type==='planter'?'garden':'make:'+type;
     if(item.discovery)continue;
     if(type==='planter'&&d.garden)continue;
     if(d.queue.includes(k))add(`Zrušit výrobu: ${item.name}`,()=>{C.cancel(s,k);say2('Marta','Dobře, nechám to být.',4000);});
     else if(C.assignable(s,k))add(`Vyrobit: ${item.name} (${Object.entries(item.cost).map(([r,n])=>n+' '+({prkna:n===1?'prkno':n<5?'prkna':'prken',klady:n===1?'kláda':'klády',hrebiky:n===1?'hřebík':n<5?'hřebíky':'hřebíků',soucastky:n===1?'součástka':n<5?'součástky':'součástek'}[r]||r)).join(' + ')}${type==='planter'?' + hlína':''})`,()=>{if(C.assign(s,k))say2('Marta',C.canMarta(s,k)?`Beru. ${item.name} bude za chvíli u kozlíku.`:'Beru. Jakmile bude materiál, pustím se do toho.',5500);});}
    add('Zpět k rozhovoru',()=>{d.catalog=false;});}
   else if(d.talking){if(d.assigning){for(const [k,name] of Object.entries(C.projects)){
    if(d.queue.includes(k))add('Zrušit: '+name,()=>{C.cancel(s,k);say2('Marta','Dobře, nechám to být.',4000);});
    else if(C.assignable(s,k))add('Zadat: '+name,()=>{if(C.assign(s,k))say2('Marta',C.canMarta(s,k)?'Beru. Pustím se do toho.':'Beru. Jakmile bude materiál, pustím se do toho.',5500);d.talking=d.assigning=false;});
   }add('Zpět k rozhovoru',()=>{d.assigning=false;});}else{
    if(d.deck2&&C.catalog)add('Co umíš vyrobit?',()=>{d.catalog=true;d.assigning=false;const f=d.furnishing?.stock||{},n=Object.values(f).reduce((a,b)=>a+b,0);say2('Marta','Židli, stůl, regál, louč, palandu pro dva a, když bude hlína, i záhonek. Hotové kusy ti nechám u kozlíku – rozestavíš si je v designéru plošiny.'+(n?` Teď tam čeká ${n} ks.`:''),9000);});
    if(d.deck2)add('Zadat Martě stavbu',()=>{d.assigning=true;say2('Marta',`Co mám postavit? Věci pro sebe dělám jen z přebytku, ${C.reserve} prkna nechávám tobě.`,9000);});
    for(const [id,title,from=2] of martaTopics)if(s.day>=from)add(title,()=>talkMarta(id));
   }add('Ukončit rozhovor',()=>{d.talking=d.assigning=d.catalog=false;m.gestureTime=0;say2('Marta','');});}
   else add('Promluvit s Martou',()=>{d.talking=true;d.catalog=false;talkMarta(s.day===2?'roof':s.day===4?'water':s.day===5?'trip':'food');});
  }
  if(window.Beacon&&!(d.job&&!d.job.actor)&&!d.talking&&!C.isRest(s)){const op=[null,'mast','reflector',null,'light'][Beacon.ensure(s).stage];
   if(Beacon.check(s,'plan').ok&&near(sites.beaconPlan,1.1))beaconAction(add,'plan');
   else if(op&&near(sites.beacon,1)&&Beacon.check(s,op).ok)beaconAction(add,op);}
  // Příběh „Pětka z autobusu“ (story.js): vysílačka na dílně, balík u cesty.
  if(window.Story&&!d.talking&&C.isDay(s)&&d.beacon?.doneDay!=null){const act=op=>{if(Story.check(s,op).ok)add(Story.labels[op],()=>{clear();const r=Story.apply(s,op);if(!r.ok){say2('Ty',r.reason,5000);return;}
    const ep=s.d2.story.stage===4?Story.epilogue(s):null;if(ep)s.d2.story.seen=true;openDialog({mode:'result',title:ep?ep.title:op==='call'?'Hlas ve vysílačce':Story.TITLE,text:r.text+(ep?'\n\n'+ep.text:'')});});};
   if(near(sites.storyRadio,1))for(const op of ['radio','call','tools','food'])act(op);
   if(!s.level&&near(sites.storyDrop,1.6)){act('parcel');if(d.story?.pending)add('Vzít balík od sousedů',()=>{const r=Story.collect(s);say2('Ty',r.ok?r.text:r.reason,6000);});}}
  // Kapitola „Třetí hlas“ (voice.js): čísla a zaměření u vysílačky, antény u kmenů.
  if(window.Voice&&d.voice?.stage&&!d.job&&!d.talking&&C.isDay(s)){const say=r=>say2('Ty',r.ok?r.text:r.reason,6000);
   if(near(sites.storyRadio,1)){if(d.voice.stage===3)add(Voice.labels.forecast,()=>openDialog({mode:'result',title:'Předpověď z vysílačky',text:Voice.forecastText(s)}));
    if(Voice.check(s,'listen').ok)add(Voice.labels.listen,()=>{const r=Voice.apply(s,'listen');openDialog({mode:'result',title:'Čísla',text:r.ok?r.text:r.reason});});
    if(Voice.check(s,'focus').ok)add(Voice.labels.focus,()=>openDialog({mode:'voice',pos:{x:s.x,z:s.z,level:s.level}}));}
   if(d.voice.stage===2)for(const op of [d.voice.antennas?.length<Voice.NEED?'antenna':'take','raise'])if(Voice.check(s,op).ok)add(Voice.label(s,op),()=>{clear();say(Voice.apply(s,op));});}
  // Kapitola „Ticho ve skladu“ (depot.js): výprava z okraje mapy, léky pro nemocného, ošetřovna na dílně.
  if(window.Depot&&d.depot?.stage&&!d.job&&!d.talking&&C.isDay(s)){const q=d.depot,say=t=>say2('Ty',t,6500);
   if(q.stage===1&&!s.level&&near(sites.depotRoad,1.6))add(q.trip?Depot.labels.resume:Depot.labels.road,()=>{clear();const r=Depot.check(s,'road');if(r.ok)openDialog({mode:'depot',pos:{x:s.x,z:s.z,level:s.level}});else say(r.reason);});
   const a=Depot.actor(s);if(a&&!s.climbing&&!s.down&&(a.level||0)===s.level&&Math.hypot(a.x-s.x,a.z-s.z)<1.6&&Depot.check(s,'treat').ok)add(Depot.treatLabel(s),()=>{clear();const r=Depot.treat(s);if(r.ok&&r.first)openDialog({mode:'result',title:'Horečka klesla',text:r.text});else say(r.ok?r.text:r.reason);});
   if(q.stage===3&&near(sites.infirmary,1)&&Depot.check(s,'build').ok)add(Depot.labels.build,()=>{clear();const r=Depot.build(s);if(!r.ok){say(r.reason);return;}const ep=Depot.epilogue(s);q.seen=true;d.depot.seen=true;openDialog({mode:'result',title:ep.title,text:r.text+'\n\n'+ep.text});});}
  if(window.Defense&&!s.level&&!d.job&&!d.talking)for(const [id,q] of Object.entries(Defense.PARTS))if(near(q.pos,1)&&Defense.check(s,id).ok)add(Defense.label(s,id),()=>{clear();const r=Defense.apply(s,id);say2('Ty',r.ok?r.text:r.reason,5000);});
  if(wiresUI&&d.wheel&&!d.job&&!d.talking&&!C.isRest(s)&&(near(sites.wheel,2.2)||Wires.terminals(s).some(t=>t.id!=='wheel'&&near(t.pos,1.6))))add('Upravit kabely a světla',openWires);
  // Novou základnu hráč rozšiřuje lanem a plošinou; staré uložené trámy musí jít dále spravovat.
  if(beamsUI&&(d.beams||[]).length&&!d.job&&!d.talking&&!C.isRest(s)&&!s.climbing&&!s.down&&Beams.anchors(s).some(a=>Math.hypot(s.x-a.tree[0],s.z-a.tree[1])<3.5))add('Spravovat stávající trámy',openBeams);
  if(floorsEl&&Floors.active&&(d.beams||[]).length&&s.level!==Floors.LEVEL&&!d.job&&!d.talking&&!C.isRest(s)&&!s.climbing&&!s.down&&Beams.anchors(s).some(a=>Math.hypot(s.x-a.tree[0],s.z-a.tree[1])<3.5))add('Navrhnout podlahu mezi stromy',openFloors);
  if(spansUI&&!d.job&&!d.talking&&!C.isRest(s)&&!s.climbing&&!s.down&&!s.upperClimb&&BL.byLevel[s.level]&&Spans.stations(s).length)add('Navrhnout lávku mezi plošinami',openSpans);

  {const FL=window.Floors&&Floors.active(s);if(FL){if(s.level!==FL.level&&s.level===FL.parent&&near(FL.ladder[0],.55))add('Vylézt na podlahu mezi stromy',()=>{clear();s.upperClimb={t:0,down:false,wing:FL.level};});
   if(s.level===FL.level&&near(FL.ladder[1],.6))add('Slézt z podlahy dolů',()=>{clear();s.upperClimb={t:0,down:true,wing:FL.level};});}}
  {const TDs=window.TreeDecks?TreeDecks.view(s):[];for(const v of TDs){if(v.span)continue;if(s.level===v.parent&&near(v.ladder[0],.55))add(v.hatch?'Vylézt průlezem na plošinu na stromě':'Vylézt na plošinu na stromě',()=>{clear();s.upperClimb={t:0,down:false,wing:v.level};});
   if(s.level===v.level&&near(v.ladder[1],.6))add('Slézt z plošiny na stromě',()=>{clear();s.upperClimb={t:0,down:true,wing:v.level};});}
   if(tdEl&&d.deck2&&TreeDecks.open(s)&&s.level&&!d.job&&!d.talking&&!C.isRest(s)&&!s.climbing&&!s.down&&!s.upperClimb&&!s.bridgeWalk&&treesNear().length)add('Založit plošinu na stromě',openTreeDeck);}
  const here=deckOf(s.level);
  if(designerUI&&here?.editable&&(!here.key||d[here.key])&&!d.job&&!d.talking&&s.day>=2)add('Navrhnout plošinu',()=>openDesigner(here));
  if(inv.konzervy>0&&s.sytost<95)add('Sníst konzervu',()=>{inv.konzervy--;s.sytost=Math.min(100,s.sytost+45);});
  if(d.firePit&&near(P.fire,1)){
   if(d.roast&&d.roast.progress>=C.ROAST_TIME)add('Vzít pečenou bramboru z ohně',()=>{const r=C.roastTake(s);say2('Ty',r.ok?'Brambora je upečená a v batohu.':'Bramboru teď nelze bezpečně přidat do inventáře. Zůstává u ohně.',3000);});
   else if(d.roast)add(d.fuel>0?`Brambora se opéká (${Math.floor(d.roast.progress/C.ROAST_TIME*100)} %)`:'Brambora čeká: přilož do ohně',()=>say2('Ty',d.fuel>0?'Ještě chvíli, pak bramboru vyzvednu.':'Oheň vyhasl. Po přiložení bude opékání pokračovat.',3000));
   else if(inv.brambory>0&&d.fuel>0)add('Opéct bramboru na ohni',()=>{if(C.roastStart(s).ok)say2('Ty','Brambora se opéká. Až bude hotová, vyzvednu ji.',3500);});
  }
  if(inv.pecene>0&&s.sytost<95)add('Sníst pečenou bramboru',()=>C.eatRoasted(s));
  if(inv.korinky>0&&s.sytost<95)add('Sníst kořínky',()=>C.eatFood(s,'korinky'));
  if(inv.maso>0&&s.sytost<95)add('Sníst připravené maso',()=>C.eatFood(s,'maso'));
  if(inv.brambory>0&&s.sytost<60)add('Sníst syrovou bramboru',()=>{inv.brambory--;s.sytost=Math.min(100,s.sytost+15);});
  if(d.garden&&d.grow>=1&&!d.harvested&&near(sites.garden,.85))add('Sklidit brambory',()=>{d.harvested=true;inv.brambory+=4;});
  // Hlavní tlačítko = akce, kterou právě radí nápověda (jinak by u kozlíku vyhrálo „Předat klády“ nad „Přiložit“).
  const tip=!d.talking&&!d.shelfOpen&&C.isDay(s)&&C.next(s)?.key,want=tip==='harvest'?'Sklidit brambory':tip==='fire'&&d.firePit?(d.roast?.progress>=C.ROAST_TIME?'Vzít pečenou bramboru z ohně':'Opéct bramboru na ohni'):C.labels[tip];
  const at=want?list.findIndex(a=>a.label===want):-1;if(at>0)list.unshift(...list.splice(at,1));
  // Kládu na oheň nenabízet cestou jako první Martě; poslední vůbec, jinak by zase nebylo čím topit.
  if(tip==='fuel'){const give=list.findIndex(a=>a.label===C.labels.logs);if(give>=0){const [g]=list.splice(give,1);if(s.inv.klady>1)list.push(g);}}
  communityActions(add); // rozhovory s lidmi jsou až za hlavními akcemi (žebřík, stavba)
  return list;
 }
 function task2(){return nearbyActions()[0]||null;}
 // Návrh prvního lana: výběr skutečného kmene a volné hrany, bez zápisu před potvrzením.
 let ropeEdit=false,ropeMode='expedition';
 const ropePanel=document.createElement('section');ropePanel.id='expedition';ropePanel.hidden=true;ropePanel.setAttribute('aria-label','Návrh lana');
 ropePanel.innerHTML='<h2>Návrh lana ke stromu</h2><p>Vyber odkud a kam: náhled zobrazuje skutečný kmen. Lano je k dispozici; 4 prkna musíš nést na stavbu plošiny, další 4 později na lávku. Koruny jsou v náhledu opticky odříznuté.</p><label>Odkud <select id="rope-source" aria-label="Odkud"></select></label><label>Kam <select id="rope-tree" aria-label="Kam"></select></label><p id="rope-info" role="status"></p><button id="rope-place" type="button">Přivázat lano</button> <button id="rope-close" type="button">Zavřít návrh</button>';document.body.append(ropePanel);
 const ropeSource=ropePanel.querySelector('#rope-source'),ropeTree=ropePanel.querySelector('#rope-tree'),ropeInfo=ropePanel.querySelector('#rope-info'),ropePlace=ropePanel.querySelector('#rope-place');
 for(const x of TreeExpedition.sources)ropeSource.add(new Option(x.label,x.id));for(const x of TreeExpedition.targets)ropeTree.add(new Option(`Smrk ${x.id} (${x.x.toFixed(1)}, ${x.z.toFixed(1)})`,x.id));
 for(const ev of ['pointerdown','pointerup','pointermove','touchstart','touchend','wheel','keydown'])ropePanel.addEventListener(ev,e=>{if(ev==='keydown'&&e.code==='Escape'){e.preventDefault();closeExpedition();}e.stopPropagation();});
 function previewExpedition(){if(ropeMode==='upper'){const r=UpperBuild.preview(s,ropeSource.value,ropeTree.value,art.trees?.());ropePlace.disabled=!r.ok;ropeInfo.textContent=r.ok?'Žebřík stojí 2 prkna, plošina nahoře další 4. Výstup řídíš sám.':r.reason;art.setDesignerView?.({deck:{id:'beam',rect:UpperBuild.RECT,y:8.15,noClip:true,noGrid:true}});art.setWires?.({markers:[{id:'a',pos:UpperBuild.A,kind:'anchor'},{id:'b',pos:UpperBuild.B,kind:'anchor'}],preview:{points:[UpperBuild.A,UpperBuild.B],ok:r.ok,r:.08},lines:UpperBuild.outline()});return;}if(ropeMode==='west'){const r=WestBuild.preview(s,ropeSource.value,ropeTree.value,art.trees?.()),tree=TreeRegistry.fixed().find(t=>t.id===WestBuild.TREE);ropePlace.disabled=!r.ok;ropeInfo.textContent=r.ok?'Přivázání je zdarma. Přelez s 4 prkny; další 4 jsou na lávku.':r.reason;art.setDesignerView?.({deck:{id:'beam',rect:[-6.5,-3.6,-2,3],y:3.05,noClip:true,noGrid:true}});art.setWires?.({markers:[{id:'a',pos:WestBuild.A,kind:'anchor'},{id:'b',pos:[tree.x,3.05,tree.z],kind:'anchor'}],preview:{points:WestBuild.points(),ok:r.ok,r:.08},lines:[]});return;}const src=TreeExpedition.sources.find(x=>x.id===ropeSource.value),tree=TreeExpedition.targets.find(x=>x.id===ropeTree.value),r=(ropeMode==='second'?TreeExpedition.previewSecond:TreeExpedition.preview)(s,ropeSource.value,ropeTree.value,art.trees?.());ropePlace.disabled=!r.ok;ropeInfo.textContent=r.ok?'Trasa je volná. Přivázání prkna nespotřebuje; plošinu postavíš až na druhém konci.':r.reason;
  if(src&&tree){const xs=[src.pos[0],tree.x],zs=[src.pos[2],tree.z],p=2;art.setDesignerView?.({deck:{id:'beam',rect:[Math.min(...xs)-p,Math.min(...zs)-p,Math.max(...xs)+p,Math.max(...zs)+p],y:3.3,noClip:true,noGrid:true}});art.setWires?.({markers:[{id:'a',pos:src.pos,kind:'anchor'},{id:'b',pos:[tree.x,3.3,tree.z],kind:'anchor'}],preview:r.ok?{points:[r.route.from,r.route.to],ok:true,r:.08}:null,lines:[]});}}
 function closeExpedition(){if(!ropeEdit)return;ropeEdit=false;ropePanel.hidden=true;ropePanel.querySelector('h2').textContent='Návrh lana ke stromu';ropePanel.querySelector('p').textContent='Vyber odkud a kam: náhled zobrazuje skutečný kmen. Lano je k dispozici; 4 prkna musíš nést na stavbu plošiny, další 4 později na lávku.';document.body.classList.remove('wires-open');art.setWires?.(null);art.setEditorClip?.(null);art.setDesignerView?.(null);signature2='';}
 function openExpedition(){if(ropeEdit||designerDeck||wireEdit||beamEdit||floorEdit||spanEdit)return;ropeMode='expedition';ropePlace.textContent='Přivázat lano';ropeSource.replaceChildren(...TreeExpedition.sources.map(x=>new Option(x.label,x.id)));ropeTree.replaceChildren(...TreeExpedition.targets.map(x=>new Option(`Smrk ${x.id} (${x.x.toFixed(1)}, ${x.z.toFixed(1)})`,x.id)));clear();ropeEdit=true;ropePanel.hidden=false;document.body.classList.add('wires-open');art.setEditorClip?.(4.8);previewExpedition();}
 function openSecondExpedition(){if(ropeEdit||designerDeck||wireEdit||beamEdit||floorEdit||spanEdit)return;ropeMode='second';ropePlace.textContent='Přivázat lano';ropeSource.replaceChildren(...TreeExpedition.sources.map(x=>new Option(x.label,x.id)));ropeTree.replaceChildren(...TreeExpedition.targets.map(x=>new Option(`Smrk ${x.id} (${x.x.toFixed(1)}, ${x.z.toFixed(1)})`,x.id)));ropeSource.value=s.d2.expedition.source==='st:far:w1'?'st:far:n1':'st:far:w1';ropeTree.value=ropeSource.value==='st:far:w1'?'mid:11':'mid:8';clear();ropeEdit=true;ropePanel.hidden=false;document.body.classList.add('wires-open');art.setEditorClip?.(4.8);previewExpedition();}
 function openWest(){if(ropeEdit||designerDeck||wireEdit||beamEdit||floorEdit||spanEdit)return;ropeMode='west';ropePlace.textContent='Přivázat lano';ropeSource.replaceChildren(new Option('Dílna – západní okraj',WestBuild.SOURCE));ropeTree.replaceChildren(new Option('Západní smrk – skutečný kmen mid:0',WestBuild.TREE));clear();ropeEdit=true;ropePanel.hidden=false;document.body.classList.add('wires-open');art.setEditorClip?.(4.8);previewExpedition();}
 function openUpper(){if(ropeEdit||designerDeck||wireEdit||beamEdit||floorEdit||spanEdit)return;ropeMode='upper';ropePanel.querySelector('h2').textContent='Návrh horního patra';ropePanel.querySelector('p').textContent='Vyber výchozí plošinu a vyšší patro na stejném smrku. Nejdřív vznikne žebřík, plošinu postavíš až nahoře.';ropePlace.textContent='Postavit žebřík (2 prkna)';ropeSource.replaceChildren(new Option('Moje plošina – severní hrana','player'));ropeTree.replaceChildren(new Option('Hlavní smrk – patro nad mou plošinou','above'));clear();ropeEdit=true;ropePanel.hidden=false;document.body.classList.add('wires-open');art.setEditorClip?.(9);previewExpedition();}
 ropeSource.onchange=ropeTree.onchange=previewExpedition;ropePanel.querySelector('#rope-close').onclick=closeExpedition;
 ropePlace.onclick=()=>{const r=ropeMode==='upper'?UpperBuild.place(s,ropeSource.value,ropeTree.value,art.trees?.()):ropeMode==='west'?WestBuild.place(s,ropeSource.value,ropeTree.value,art.trees?.()):ropeMode==='second'?TreeExpedition.placeSecond(s,ropeSource.value,ropeTree.value,art.trees?.()):TreeExpedition.place(s,ropeSource.value,ropeTree.value,art.trees?.());if(!r.ok){ropeInfo.textContent=r.reason;return;}const upper=ropeMode==='upper';closeExpedition();say2('Ty',upper?'Žebřík stojí. Vezmi čtyři prkna a vylez po něm.':'Lano je přivázané. Vezmi čtyři prkna a dojdi po něm ke stromu.',5500);};
 addEventListener('keydown',e=>{if(ropeEdit&&e.code==='Escape'){e.preventDefault();closeExpedition();}});
 // ---------- designér plošiny (platform-designer.js + forest.js API) ----------
 let designerDeck=null;
 const cellsOf=(type,rot)=>{const [w,dd]=C.catalog[type].cells;return rot%2?[dd,w]:[w,dd];};
 function designerModel(){const d=s.d2,f=d.furnishing,dk=designerDeck,[l,b,r,fr]=dk.rect,c=BL.cellSize;
  return {deck:{id:dk.id,name:dk.name,cols:Math.floor((r-l)/c+1e-8),rows:Math.floor((fr-b)/c+1e-8),
    blocked:C.pinnedView(s,dk.id).map(p=>({id:p.id,cells:[Math.floor((p.at[0]-p.size[0]/2-l)/c),Math.floor((p.at[1]-p.size[1]/2-b)/c),Math.ceil((p.at[0]+p.size[0]/2-l)/c),Math.ceil((p.at[1]+p.size[1]/2-b)/c)]}))},
   stock:Object.entries(f.stock).filter(([t,n])=>n>0&&(dk.treeHousing?t==='bed':C.catalog[t].allowed.includes(dk.id))).map(([type,count])=>({type,name:C.catalog[type].name,count})),
   items:[...f.items.filter(i=>i.deck===dk.id).map(i=>({...i,name:C.catalog[i.type].name})),...C.fixtureView(s,dk.id).filter(x=>x.built).map(x=>({id:x.id,type:x.id,name:x.name,col:x.col,row:x.row,rot:x.rot,rotatable:x.rotatable,fixed:true,aabb:x.aabb}))],
   catalog:{...C.catalog,...Object.fromEntries(C.fixtureView(s,dk.id).map(x=>[x.id,{type:x.id,name:x.name,cells:x.cells}]))},...(dk.treeHousing?{bunkOnly:true}:{roof:roofModel(dk),...orderModel(dk)})};}
 // Objednávky u Marty: druhy, které Marta umí vyrobit a které smějí na tuto plošinu; rozpracované objednávky na ní se stavem
 function orderModel(dk){const d=s.d2,f=d.furnishing,costTxt=c=>Object.entries(c).map(([k,n])=>`${n}× ${({prkna:'prkna',klady:'klády',hrebiky:'hřebíky',soucastky:'součástky'})[k]||k}`).join(' + ');
  const orders=(f.orders||[]).filter(o=>o.deck===dk.id).map(o=>({...o,name:C.catalog[o.type].name,status:C.orderStatus(s,o)}));
  if(s.day<3||!d.deck2||!d.marta?.here)return {orderable:[],orders,orderNote:'Marta tu zatím není, objednávky přijímá až po příchodu na základnu.'};
  if(!C.reachable(s,dk.id))return {orderable:[],orders,orderNote:'Na tuto plošinu se Marta nedostane (chybí žebřík nebo lávka).'};
  const orderable=Object.keys(C.catalog).filter(t=>C.orderable(t)&&C.catalog[t].allowed.includes(dk.id)&&(!C.makeRequires(t)||d[C.makeRequires(t)])).map(t=>({type:t,name:C.catalog[t].name,costText:costTxt(C.catalog[t].cost)}));
  return {orderable,orders};}
 function roofModel(dk){const r=C.roofStatus(s,dk.id),c=r.cost||{},txt=[c.klady&&`${c.klady} klády`,c.prkna&&`${c.prkna} prkna`,c.plachty&&`${c.plachty} plachta`].filter(Boolean).join(' + ');return {...r,label:r.allowed&&!r.built?`Postavit střechu (${txt})`:''};}
 function previewBox(cmd){if(cmd.op==='roof')return null;
  if(typeof cmd.id==='string'&&cmd.id.startsWith('fix:'))return Number.isFinite(cmd.x)&&Number.isFinite(cmd.z)?C.fixtureBox(cmd.id.slice(4),cmd.x,cmd.z,cmd.rot===1?1:0):null;
  const dk=designerDeck,it=cmd.id&&s.d2.furnishing.items.find(i=>i.id===cmd.id),type=cmd.type||it?.type;if(!type||cmd.op==='remove')return null;
  const [w,dd]=cellsOf(type,cmd.rot??it.rot),[l,b]=dk.rect,c=BL.cellSize,col=cmd.col??it.col,row=cmd.row??it.row;return [l+col*c,b+row*c,l+(col+w)*c,b+(row+dd)*c];}
 // Přichycení oblouku ke kmeni: když tapnutá buňka není platná, kus skočí na nejbližší platnou polohu se stejným otočením.
 let designerSel=null;
 const validSpots=(type,rot,id,order)=>{const dk=designerDeck,out=[],cols=Math.floor((dk.rect[2]-dk.rect[0])/BL.cellSize+1e-8),rows=Math.floor((dk.rect[3]-dk.rect[1])/BL.cellSize+1e-8);
  for(let c=0;c<cols;c++)for(let r=0;r<rows;r++)if(C.checkFurniture(s,id?{op:'move',id,col:c,row:r,rot}:order?{op:'order',type,deck:dk.id,col:c,row:r,rot}:{op:'place',type,deck:dk.id,col:c,row:r,rot}).ok)out.push([c,r]);return out;};
 function snapPiece(cmd){if(!designerDeck||cmd.op==='remove'||cmd.op==='roof'||(typeof cmd.id==='string'&&cmd.id.startsWith('fix:')))return;
  const it=cmd.id&&s.d2.furnishing.items.find(i=>i.id===cmd.id),type=cmd.type||it?.type;if(!type||!C.catalog[type]?.hugsTrunk||C.checkFurniture(s,cmd).ok)return;
  const rot=cmd.rot??it?.rot??0,c0=cmd.col??it?.col??0,r0=cmd.row??it?.row??0,spots=validSpots(type,rot,it?.id);if(!spots.length)return;
  spots.sort((a,b)=>Math.hypot(a[0]-c0,a[1]-r0)-Math.hypot(b[0]-c0,b[1]-r0));[cmd.col,cmd.row]=spots[0];}
 // Zóny v editoru: červená = pevné vybavení / kmen / průchod, žlutá = nábytek, zelená = kam vybraný kus (s aktuálním otočením) jde.
 function refreshZones(){if(!designerDeck){art.setDesignerZones?.(null);return;}
  const dk=designerDeck,blocked=C.pinnedView(s,dk.id).filter(p=>!(p.until&&s.d2[p.until])&&!(p.optional&&!s.d2[p.need])).map(p=>[p.at[0]-p.size[0]/2,p.at[1]-p.size[1]/2,p.at[0]+p.size[0]/2,p.at[1]+p.size[1]/2]);
  const selItem=designerSel?.id!=null?s.d2.furnishing.items.find(i=>i.id===designerSel.id):null;
  const busy=[...s.d2.furnishing.items.filter(i=>i.deck===dk.id&&i!==selItem),...(s.d2.furnishing.orders||[]).filter(o=>o.deck===dk.id)].flatMap(i=>C.rectsOf(i,dk));
  const free=[];if(designerSel&&designerSel.type&&!designerSel.fixed){const seen=new Set();for(const [c,r] of validSpots(designerSel.type,designerSel.rot|0,selItem?.id,designerSel.order))for(const q of C.rectsOf({type:designerSel.type,deck:dk.id,col:c,row:r,rot:designerSel.rot|0},dk)){const k=q.map(v=>v.toFixed(2)).join();if(!seen.has(k)){seen.add(k);free.push(q);}}}
  art.setDesignerZones?.({blocked,busy,free});}
 function previewCells(cmd){const it=cmd.id&&s.d2.furnishing.items.find(i=>i.id===cmd.id),type=cmd.type||it?.type;if(!type||!C.catalog[type]?.shape)return null;return C.rectsOf({type,deck:designerDeck.id,col:cmd.col??it.col,row:cmd.row??it.row,rot:cmd.rot??it.rot});}
 const designerUI=window.PlatformDesigner&&C.applyFurniture?PlatformDesigner.init({root:document.body,
  onPick:(cx,cy)=>{const p=art.designerPick?.(cx,cy);if(!p||!designerDeck)return null;const [l,b]=designerDeck.rect,c=BL.cellSize;return {col:Math.floor((p[0]-l)/c),row:Math.floor((p[1]-b)/c),x:Math.round(p[0]*4)/4,z:Math.round(p[1]*4)/4,px:p[0],pz:p[1]};},
  onPreview:cmd=>{if(!cmd){art.setDesignerPreview?.(null);return {ok:true};}snapPiece(cmd);const r=C.checkFurniture(s,cmd),box=previewBox(cmd);art.setDesignerPreview?.(box?{cells:previewCells(cmd)||[box],center:box,ok:r.ok}:null);return r;},
  onApply:cmd=>{snapPiece(cmd);const r=C.applyFurniture(s,cmd);if(r.ok){syncFixtures();art.setDesignerPreview?.(null);designerUI.update(designerModel());}return r;},
  onSelect:sel=>{designerSel=sel;refreshZones();},
  onClose:()=>closeDesigner()}):null;
 function openDesigner(deck){clear();s.d2.shelfOpen=null;designerDeck=deck;designerSel=null;art.setDesignerView?.({deck});designerUI.open(designerModel());refreshZones();}
 function closeDesigner(){if(!designerDeck)return;designerDeck=null;designerSel=null;art.setDesignerZones?.(null);art.setDesignerPreview?.(null);art.setDesignerView?.(null);if(designerUI.isOpen())designerUI.close();signature2='';}

 // ---------- editor kabelů (wires-ui.js): kamera shora nad vodním kolem a lampami; kabely ve scéně zůstávají vidět i po zavření ----------
 let wireEdit=false;
 const wireDeckName=id=>BL.decks[id]?.name?.toLowerCase()||'';
 const termLabel=t=>t.id==='wheel'?'Dynamo u vodního kola':t.kind==='junction'?'Mezikotva: '+t.label:`${t.label} (${wireDeckName(t.deck)})`;
 const wiresUI=window.WiresUI&&window.Wires?WiresUI.init({root:document.body,host:{
  terminals:()=>Wires.terminals(s).map(t=>({...t,label:termLabel(t)})),
  project:p=>art.project?.(p)||null,
  check:(a,b)=>Wires.check(s,{op:'connect',a,b}),
  connect:(a,b)=>Wires.apply(s,{op:'connect',a,b}),
  disconnect:id=>Wires.apply(s,{op:'disconnect',id}),
  list:()=>{const lb=Object.fromEntries(Wires.terminals(s).map(t=>[t.id,termLabel(t)]));return (s.d2.wires||[]).map(w=>({id:w.id,text:`${lb[w.a]||w.a} ↔ ${lb[w.b]||w.b} (${w.len.toFixed(1)} m)`,cost:w.cost}));},
  stock:()=>s.inv.kabel||0,
  status:()=>{const st=Wires.state(s),ls=Object.values(st.lamps),act=st.islands.filter(i=>i.demand>0||i.capacity>0);if(!ls.length&&!st.terminals.some(t=>t.kind==='battery'))return {line:'Vodní kolo točí dynamo, ale není co rozsvítit.',detail:'Vyrob lampu (Marta, výroba) a postav ji na plošinu. Solár, turbínu a baterii vyrobíš ze součástek z rozbité dodávky.'};
   const lit=ls.filter(l=>l.level>0).length,sm=Wires.summary(s);return {line:`Svítí ${lit} z ${ls.length} lamp · ${sm.production} W výroba · ${sm.demand} W odběr${sm.capacity?` · baterie ${Math.round(sm.charge)}/${sm.capacity}`:''} (podrobnosti)`,detail:`${act.map((i,k)=>`Okruh ${k+1}: ${i.text}`).join(' ')} ${Wires.windText(s)} Zjednodušený herní model, ne návod na zapojení.`};},
  markers:(m,pv)=>art.setWires?.(m.length?{markers:m,preview:pv}:null),
  frame:()=>{wireFrame=wireFrame==='all'?'near':'all';setWireView();return wireFrame;},
  onOpen:()=>{wireFrame='near';setWireView();},
  onClose:()=>closeWires()}}):null;
 let wireFrame='near';
 function setWireView(){const all=Wires.terminals(s),near=all.filter(t=>t.id!=='wheel'),ts=wireFrame==='near'&&near.filter(t=>t.kind!=='junction').length>=2?near:all,xs=ts.map(t=>t.pos[0]),zs=ts.map(t=>t.pos[2]),pad=1.6;
  art.setDesignerView?.({deck:{id:'wire',rect:[Math.min(...xs)-pad,Math.min(...zs)-pad,Math.max(...xs)+pad,Math.max(...zs)+pad+(ts===all?3.5:2.2)],y:2.2,noClip:true,noGrid:true}});}
 function openWires(){if(!wiresUI||wireEdit||beamEdit)return;clear();s.d2.shelfOpen=null;s.d2.talking=s.d2.assigning=false;wireEdit=true;wiresUI.open();}
 function closeWires(){if(!wireEdit)return;wireEdit=false;art.setWires?.(null);art.setDesignerView?.(null);if(wiresUI.isOpen())wiresUI.close();signature2='';}
 // stálý ukazatel energie (jen když stojí kolo): výroba, odběr, nabití baterií; mizí, když nic nezapojeno
 const powerHud=document.createElement('div');powerHud.id='power-hud';powerHud.hidden=true;powerHud.setAttribute('aria-live','off');document.body.append(powerHud);let phT=0,phTxt='';
 function updatePowerHud(dt){phT-=dt;if(phT>0||!window.Wires)return;phT=.5;const on=s.d2?.wheel&&(s.d2.wires||[]).length&&!wireEdit;if(!on){if(!powerHud.hidden)powerHud.hidden=true;return;}
  const sm=Wires.summary(s),txt=`⚡ ${sm.production} W výroba · ${sm.demand} W odběr${sm.capacity?` · baterie ${Math.round(sm.charge)}/${sm.capacity}`:''}`;if(txt!==phTxt){phTxt=txt;powerHud.textContent=txt;}powerHud.hidden=false;}
 // ---------- editor trámů (první řez): dvě pevné kotvy na kmenech, náhled, cena, potvrzení; trám NENÍ pochozí ----------
 let beamEdit=false;
 const beamsUI=window.WiresUI&&window.Beams?WiresUI.init({root:document.body,id:'beams',ui:{aria:'Editor trámů',eyebrow:'TRÁMY',title:'Trámy mezi stromy',connect:'Postavit trám',previewR:.14,empty:'Zatím žádný trám.',
  pick:'Vyber první pevnou kotvu (světlá koule na kmeni).',help:'1) Klepni na kotvu na kmeni. 2) Klepni na druhou. 3) Zkontroluj délku a cenu a postav trám. Trám zatím není pochozí plošina – podlaha, zábradlí a střecha přijdou později.'},host:{
  terminals:()=>Beams.anchors(s),project:p=>art.project?.(p)||null,
  check:(a,b)=>Beams.check(s,{op:'build',a,b}),connect:(a,b)=>Beams.apply(s,{op:'build',a,b}),disconnect:id=>Beams.apply(s,{op:'remove',id}),
  list:()=>{const lb=Object.fromEntries(Beams.anchors(s).map(t=>[t.id,t.label]));return (s.d2.beams||[]).map(b=>({id:b.id,text:`${lb[b.a]||b.a} ↔ ${lb[b.b]||b.b} (${b.len.toFixed(1)} m)`,btn:`Odebrat (vrátí ${b.cost.klady} klád)`}));},
  stockLine:()=>`Klády ${s.inv.klady||0} · hřebíky ${s.inv.hrebiky||0} · max ${Beams.MAX_LEN} m`,
  infoOk:(A,B,pv,lb)=>`${lb(A)} ↔ ${lb(B)}: ${pv.length.toFixed(1)} m z nejvýš ${Beams.MAX_LEN} m. Cena ${pv.cost.klady} klád + ${pv.cost.hrebiky} hřebíky (zbyde ${(s.inv.klady||0)-pv.cost.klady} klád a ${(s.inv.hrebiky||0)-pv.cost.hrebiky} hřebíků).`,
  infoBad:(A,B,pv)=>`${pv.reason}${pv.length?` (délka ${pv.length.toFixed(1)} m, nejvýš ${Beams.MAX_LEN} m)`:''}`,
  connectLabel:pv=>`Postavit trám (${pv.cost.klady} klád)`,builtMsg:r=>`Trám stojí (${r.length.toFixed(1)} m). Spotřebovalo se ${r.cost.klady} klád a ${r.cost.hrebiky} hřebíky.`,
  status:()=>({line:`Trámy: ${(s.d2.beams||[]).length} z ${Beams.MAX_BEAMS} · pevné kotvy na kmenech: ${Beams.anchors(s).length}`,detail:`${Beams.NOTE} Odebrání vrátí všechny klády, hřebíky se ohnou. Délka je nejvýš ${Beams.MAX_LEN} m, trám nesmí překážet žebříku, lávce ani chůzi po palubě. Hra nepočítá nosnost.`}),
  markers:(m,pv)=>art.setWires?.(m.length?{markers:m,preview:pv,lines:Beams.view(s).map(b=>[b.from,b.to])}:null),
  onOpen:()=>{const ts=Beams.anchors(s),xs=ts.map(t=>t.pos[0]),zs=ts.map(t=>t.pos[2]),pad=1.8;art.setDesignerView?.({deck:{id:'beam',rect:[Math.min(...xs)-pad,Math.min(...zs)-pad,Math.max(...xs)+pad,Math.max(...zs)+pad+2.5],y:4.5,noClip:true,noGrid:true}});},
  onClose:()=>closeBeams()}}):null;
 function openBeams(){if(!beamsUI||beamEdit||wireEdit)return;clear();s.d2.shelfOpen=null;s.d2.talking=s.d2.assigning=false;beamEdit=true;beamsUI.open();}
 function closeBeams(){if(!beamEdit)return;beamEdit=false;art.setWires?.(null);art.setDesignerView?.(null);if(beamsUI.isOpen())beamsUI.close();signature2='';}
 // ---------- podlahový díl mezi stromy (milestone 6, floors.js): vybrat postavený vodorovný trám → náhled → potvrdit; odebrat ----------
 let floorEdit=false,floorSel=null,floorMsg='',floorRoofPv=false,floorAnnexPv=false;
 const floorsEl=window.Floors?Object.assign(document.body.appendChild(document.createElement('section')),{id:'floors',hidden:true}):null;
 if(floorsEl){floorsEl.setAttribute('role','dialog');floorsEl.setAttribute('aria-label','Podlaha mezi stromy');
  for(const t of ['pointerdown','pointerup','pointermove','mousedown','mouseup','touchstart','touchmove','touchend','wheel'])floorsEl.addEventListener(t,e=>e.stopPropagation());}
 const beamLabel=()=>Object.fromEntries(Beams.anchors(s).map(t=>[t.id,t.label.replace(/ – .*/,'')]));
 const floorPv=()=>floorSel?Floors.check(s,{op:'build',beam:floorSel}):null;
 function renderFloors(){if(!floorsEl||floorsEl.hidden)return;const lb=beamLabel(),pv=floorPv(),P=Floors.plural,fl=s.d2.floors||[];
  const rows=(s.d2.beams||[]).map(b=>{const ok=Floors.check(s,{op:'build',beam:b.id}),has=fl.some(f=>f.beam===b.id);
   return `<div class="floors-row${b.id===floorSel?' sel':''}"><span>${lb[b.a]||b.a} ↔ ${lb[b.b]||b.b} (${b.len.toFixed(1)} m)${has?' · nese podlahu':''}</span><button type="button" data-fa="sel" data-id="${b.id}" aria-pressed="${b.id===floorSel}">${b.id===floorSel?'Vybraný':'Ukázat podlahu'}</button></div>`;}).join('')||'<div class="floors-row empty">Nejdřív postav trám mezi dvěma kmeny (vodorovný, z vysokých kotev na západním a dalekém smrku).</div>';
  const info=pv?(pv.ok?`Podlaha ${pv.length.toFixed(1)} m × ${pv.width} m = ${pv.area.toFixed(1)} m². Cena ${P(pv.cost.prkna)} (zbyde ${P((s.inv.prkna|0)-pv.cost.prkna)}). Žebřík na ni povede z plošiny: ${BL.byLevel[pv.parent]?.name||'plošina'}.`:pv.reason+(pv.cost?` (cena by byla ${P(pv.cost.prkna)}, máš ${P(s.inv.prkna|0)})`:'')):'Vyber trám a zobrazí se náhled podlahy, délka, plocha a cena.';
  const built=fl.map(f=>{const rf=Floors.check(s,{op:'remove',id:f.id});const rc=Floors.check(s,{op:'roof'}),ru=Floors.check(s,{op:'unroof'}),ap=Floors.check(s,{op:'annex'}),ar=Floors.check(s,{op:'unannex'}),RC=Floors.ROOF_COST,costTxt=`${RC.klady} klády + ${RC.prkna} prkna + ${RC.plachty} plachta`;
   const roofRow=f.roof?`<div class="floors-row"><span>Plátěná střecha stojí (cena byla ${costTxt})</span><button type="button" data-fa="unroof" data-id="${f.id}"${ru.ok?'':' disabled'}>Odebrat střechu (vrátí ${ru.refund?ru.refund.klady+' kládu + '+ru.refund.prkna+' prkno':'–'})</button></div>`
    :`<div class="floors-row"><span>Plátěná střecha: ${costTxt}. ${rc.ok?'Lze postavit.':rc.reason}</span><button type="button" data-fa="roofpv" data-id="${f.id}" aria-pressed="${floorRoofPv}">${floorRoofPv?'Skrýt náhled':'Ukázat střechu'}</button><button type="button" data-fa="roof" data-id="${f.id}"${rc.ok?'':' disabled'}>Postavit střechu</button></div>`;
   const annex=f.annex?`<div class="floors-row"><span>Boční přístavba 2 × 2 m stojí. Vrátí se 3 prkna a 1 kláda, hřebíky ne. Stanice lávky na straně přístavby je nyní pro dostupné spoje zablokovaná.</span><button type="button" data-fa="unannex"${ar.ok?'':' disabled'}>Odebrat přístavbu</button></div>${ar.ok?'':`<p class="floors-note">${ar.reason}</p>`}`:`<div class="floors-row"><span>Boční přístavba 2 × 2 m: 6 prken + 2 klády + 2 hřebíky. Pozor: po stavbě zablokuje dostupné lávkové spoje ze stanice na této straně podlahy; obnoví se po rozebrání přístavby. ${ap.ok?'Lze postavit.':ap.reason}</span><button type="button" data-fa="annexpv">${floorAnnexPv?'Skrýt náhled':'Ukázat přístavbu'}</button><button type="button" data-fa="annex"${ap.ok?'':' disabled'}>Postavit přístavbu</button></div>`;
   const sc=Floors.check(s,{op:f.shelf?'unshelf':'shelf'}),shelf=f.annex?`<div class="floors-row"><span>${f.shelf?'Regál na přístavbě stojí. Odebrání vrátí 1 prkno.':'Regál na vnější hraně přístavby: cena 2 prkna. Přístup zůstává volný.'} ${sc.ok?'':sc.reason}</span><button type="button" data-fa="${f.shelf?'unshelf':'shelf'}"${sc.ok?'':' disabled'}>${f.shelf?'Odebrat regál':'Postavit regál'}</button></div>`:'';
   return `<div class="floors-row"><span>Podlaha ${Math.hypot(f.b[0]-f.a[0],f.b[1]-f.a[1]).toFixed(1)} m (cena ${P(f.cost.prkna)})</span><button type="button" data-fa="rm" data-id="${f.id}"${rf.ok?'':' disabled'}>Odebrat (vrátí ${P(Math.floor(f.cost.prkna/2))})</button></div>`+(rf.ok?'':`<p class="floors-note">${rf.reason}</p>`)+roofRow+annex+shelf;}).join('');
  floorsEl.innerHTML=`<div class="floors-head"><div><div class="eyebrow">PODLAHA</div><h2 class="floors-title">Podlaha mezi stromy</h2></div><b class="floors-stock">Prkna ${s.inv.prkna|0}</b></div>
<p class="floors-note">Podlaha se staví na postavený vodorovný trám a vede na ni žebřík z existující plošiny. Je pochozí jen pro tebe.</p>
<div class="floors-list">${rows}</div><div class="floors-info ${pv?(pv.ok?'ok':'bad'):''}" role="status">${info}</div>${floorMsg?`<p class="floors-msg" role="status">${floorMsg}</p>`:''}
${built?`<h3>Postavené podlahy</h3>${built}`:''}<p class="floors-note">${Floors.NOTE}</p><p class="floors-note">${Floors.POLICY}</p>
<div class="floors-actions"><button type="button" data-fa="build"${pv&&pv.ok?'':' disabled'}>${pv&&pv.cost?`Postavit podlahu (${P(pv.cost.prkna)})`:'Postavit podlahu'}</button><button type="button" class="floors-done" data-fa="done">Hotovo</button></div>`;
  const preview=floorAnnexPv?Floors.check(s,{op:'annex'}):pv;art.setFloorPreview?.(preview&&preview.a?{ok:preview.ok,a:preview.a,b:preview.b,y:preview.y,width:preview.width,ladder:preview.ladder||null}:null);}
 if(floorsEl)floorsEl.addEventListener('click',e=>{const b=e.target.closest('button[data-fa]');if(!b||b.disabled)return;const a=b.dataset.fa;
  if(a==='sel'){floorSel=floorSel===b.dataset.id?null:b.dataset.id;floorMsg='';}
  else if(a==='build'){const r=Floors.apply(s,{op:'build',beam:floorSel});floorMsg=r.ok?`Podlaha stojí. Spotřebovalo se ${Floors.plural(r.cost.prkna)}. Žebřík na ni je na plošině (${BL.byLevel[r.parent]?.name}).`:r.reason;if(r.ok)floorSel=null;}
  else if(a==='roofpv'){floorRoofPv=!floorRoofPv;art.setFloorRoofPreview?.(floorRoofPv);}
  else if(a==='roof'){const r=Floors.apply(s,{op:'roof'});floorMsg=r.ok?`Střecha stojí. Spotřebovalo se ${r.cost.klady} klády, ${r.cost.prkna} prkna a ${r.cost.plachty} plachta.`:r.reason;if(r.ok){floorRoofPv=false;art.setFloorRoofPreview?.(false);}}
  else if(a==='unroof'){const r=Floors.apply(s,{op:'unroof'});floorMsg=r.ok?`Střecha je odebraná. ${r.text}`:r.reason;}
  else if(a==='annexpv'){floorAnnexPv=!floorAnnexPv;}
  else if(a==='annex'){const r=Floors.apply(s,{op:'annex'});floorMsg=r.ok?'Přístavba stojí. Spotřebováno 6 prken, 2 klády a 2 hřebíky.':r.reason;if(r.ok)floorAnnexPv=false;}
  else if(a==='unannex'){const r=Floors.apply(s,{op:'unannex'});floorMsg=r.ok?'Přístavba rozebrána: vrací se 3 prkna a 1 kláda.':r.reason;}
  else if(a==='shelf'||a==='unshelf'){const r=Floors.apply(s,{op:a});floorMsg=r.ok?(a==='shelf'?'Regál stojí, spotřebována 2 prkna.':'Regál je odebraný, vrací se 1 prkno.'):r.reason;}
  else if(a==='rm'){const r=Floors.apply(s,{op:'remove',id:b.dataset.id});floorMsg=r.ok?`Podlaha je odebraná. ${r.text}`:r.reason;}
  else if(a==='done'){closeFloors();return;}
  renderFloors();});
 function openFloors(){if(!floorsEl||floorEdit||wireEdit||beamEdit)return;clear();s.d2.shelfOpen=null;s.d2.talking=s.d2.assigning=false;floorEdit=true;floorSel=null;floorMsg='';floorAnnexPv=false;floorsEl.hidden=false;document.body.classList.add('wires-open');
  const ps=Beams.anchors(s).filter(a=>/-up$/.test(a.id)),xs=ps.map(t=>t.pos[0]),zs=ps.map(t=>t.pos[2]),pad=2.6;if(ps.length)art.setDesignerView?.({deck:{id:'beam',rect:[Math.min(...xs)-pad,Math.min(...zs)-pad,Math.max(...xs)+pad,Math.max(...zs)+pad+1.5],y:4.8,noClip:true,noGrid:true}});renderFloors();}
 function closeFloors(){if(!floorEdit)return;floorRoofPv=false;art.setFloorRoofPreview?.(false);floorEdit=false;floorsEl.hidden=true;document.body.classList.remove('wires-open');art.setFloorPreview?.(null);art.setDesignerView?.(null);signature2='';}
 addEventListener('keydown',e=>{if(floorEdit&&e.code==='Escape')closeFloors();});
 // ---------- Plošina na stromě (tree-decks.js + trees.js): strom, patro, kudy prochází kmen, směr a rozměr; náhled ve scéně, hra stojí ----------
 let tdEdit=false,tdQ=null,tdMsg='';
 const tdEl=window.TreeDecks&&window.Trees?Object.assign(document.body.appendChild(document.createElement('section')),{id:'treedeck',hidden:true}):null;
 if(tdEl){tdEl.setAttribute('role','dialog');tdEl.setAttribute('aria-label','Plošina na stromě');
  for(const t of ['pointerdown','pointerup','pointermove','mousedown','mouseup','touchstart','touchmove','touchend','wheel'])tdEl.addEventListener(t,e=>e.stopPropagation());}
 const TD_SIDES={center:[0],edge:[0,2,4,6],corner:[1,3,5,7]},tdNum=v=>String(+(+v).toFixed(2)).replace('.',',');
 function treesNear(){if(!window.Trees)return [];return Trees.list().map(t=>({t,d:Math.hypot(s.x-t.x,s.z-t.z)})).filter(x=>x.d<(s.d2.freePlatforms?10:6)).sort((a,b)=>a.d-b.d).map(x=>x.t);}
 let tdMarta=false,tdResize=null;
 const tdDraft=()=>tdMarta?s.d2.martaBuild:TreeDecks.draftOf(s);
 const tdApply=(op,q={})=>tdMarta?TreeDecks.applyMarta(s,{...q,op}):TreeDecks.applyDraft(s,{...q,op});
 const tdPv=()=>!tdEdit?null:tdResize?TreeDecks.check(s,tdResize):tdQ?(tdMarta?TreeDecks.martaGeom(tdQ):TreeDecks.check(s,{op:'build',...tdQ})):null;
 // Při změně stromu/patra/režimu/rozměru zkusí směry daného režimu a nechá první, který jde postavit (jinak ponechá zvolený).
 function tdFit(){if(!tdQ)return;const sides=TD_SIDES[tdQ.mode],check=q=>tdMarta?TreeDecks.martaGeom(q):TreeDecks.check(s,{op:'build',...q});if(!sides.includes(tdQ.side))tdQ.side=sides[0];if(check(tdQ).ok)return;
  for(const sd of sides){if(check({...tdQ,side:sd}).ok){tdQ.side=sd;return;}}}
 function tdDefault(){if(tdMarta)return {...TreeDecks.martaTarget,mode:'center',side:0,w:2.5,d:3};const ts=treesNear();
  if(s.d2.freePlatforms)for(const t of ts)for(const l of [...t.layers].sort((a,b)=>Math.abs(a.y-s.y)-Math.abs(b.y-s.y))){const q={tree:t.id,y:l.y,mode:'center',side:0,w:s.d2.deck2?2.5:3,d:s.d2.deck2?2.5:3},r=TreeDecks.check(s,{op:'build',...q});if(r.ok||r.missing)return q;}for(const t of ts){const ls=t.layers.filter(l=>l.y>s.y+TreeDecks.DY_MIN-.01&&l.y<=s.y+TreeDecks.DY_MAX+.01);if(ls.length){const q={tree:t.id,y:ls[0].y,mode:'center',side:0,w:s.d2.deck2?2.5:3,d:s.d2.deck2?2.5:3};tdQ=q;tdFit();return q;}}
  const t=ts[0];return t?{tree:t.id,y:t.layers[t.layers.length-1].y,mode:'center',side:0,w:2.5,d:2.5}:null;}
 const TD_ICON={center:'<rect x="3" y="3" width="18" height="18"/><circle cx="12" cy="12" r="3.2"/>',edge:'<rect x="3" y="3" width="18" height="18"/><circle cx="3" cy="12" r="3.2"/>',corner:'<rect x="3" y="3" width="18" height="18"/><circle cx="3" cy="3" r="3.2"/>'};
 const TD_LABEL={center:'Uprostřed',edge:'Na hraně',corner:'V rohu'};
 function renderResize(pv){
  const v=TreeDecks.view(s).find(t=>t.id===tdResize.id),e=tdResize.edges;
  const w=v.w+(e[0]+e[2])*BL.cellSize,d=v.d+(e[1]+e[3])*BL.cellSize;
  const price=q=>['prkna','klady'].filter(k=>q?.[k]).map(k=>TreeDecks.word(k,q[k])).join(', ');
  const rows=['Západ','Sever','Východ','Jih'].map((name,i)=>{
   const button=(sign,label)=>`<button data-ta="edge${i}${sign}" aria-label="${name}: ${label} o půl metru">${sign==='+'?'+':'−'}</button>`;
   return `<div class="floors-row"><span>${name}</span>${button('-','zkrátit')}<b>${e[i]>0?'+':''}${tdNum(e[i]*BL.cellSize)} m</b>${button('+','prodloužit')}</div>`;
  }).join('');
  const info=pv.spans?`Lávka ${tdNum(pv.oldLength)} → ${tdNum(pv.length)} m · ${price(pv.cost)||'Bez nákladů'}${price(pv.refund)?' · Vrátí se '+price(pv.refund):''}`:'';
  tdEl.innerHTML=`<div class="floors-head"><div><div class="eyebrow">ÚPRAVA · ${v.name}</div><h2 class="floors-title">${tdNum(v.w)} × ${tdNum(v.d)} → ${tdNum(w)} × ${tdNum(d)} m</h2></div><b class="floors-stock">Prkna ${s.inv.prkna|0} · Klády ${s.inv.klady|0}</b></div>
  <div class="td-edges">${rows}</div>
  <div class="floors-info ${pv.ok?'ok':e.some(Boolean)?'bad':''}" aria-live="polite">${info}${info&&pv.reason?'<br>':''}${pv.reason||''}</div>
  <div class="floors-actions"><button data-ta="resize" ${pv.ok?'':'disabled'}>${e.some(Boolean)?'Potvrdit úpravu':'Zarovnat lávky'}</button><button data-ta="back">Zpět bez změn</button></div>`;
  const rect=pv.rect||v.rect;
  art.setTreeDeckPreview?.({ok:pv.ok,rect,y:v.y,supports:pv.supports||v.supports,braces:pv.braces||[],spans:pv.spans});
  art.setDesignerView?.({deck:{id:'beam',rect:rect.map((x,i)=>x+[-2,-2,2,3][i]),y:v.y,noClip:true,noGrid:true}});
 }
 function renderTreeDeck(){if(!tdEl||tdEl.hidden)return;const pv=tdPv(),t=tdQ&&Trees.tree(tdQ.tree),W=TreeDecks.word,inv=s.inv;
  if(tdResize)return renderResize(pv);
  const draft=tdDraft(),saved=draft?.plan,link=tdMarta?draft?.built:!!draft?.pending,steps=tdMarta||s.d2.freePlatforms?4:3;
  const check=(op)=>tdMarta?TreeDecks.checkMarta(s,{...tdQ,op}):TreeDecks.checkDraft(s,{...tdQ,op});
  const design=draft&&!saved,canPlan=design&&check('plan').ok;
  const canRope=tdQ&&!draft&&check('rope').ok,finish=saved&&check(link?'link':'construct');
  const costTxt=c=>['prkna','klady','hrebiky'].filter(k=>c[k]).map(k=>W(k,c[k])).join(', ');
  const trees=treesNear().map(x=>`<option value="${x.id}"${tdQ&&x.id===tdQ.tree?' selected':''}>${x.name} (${tdNum(Math.hypot(s.x-x.x,s.z-x.z))} m)</option>`).join('');
  const layers=t?t.layers.map(l=>`<button data-ta="layer" data-y="${l.y}" aria-pressed="${Math.abs(l.y-tdQ.y)<.01}">${tdNum(l.y)} m</button>`).join(''):'';
  const modes=Trees.MODES.map(m=>`<button data-ta="mode" data-mode="${m}" aria-pressed="${tdQ?.mode===m}"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6">${TD_ICON[m]}</svg> ${TD_LABEL[m]}</button>`).join('');
  let info='Vyber strom a patro a přivaž stavební lano.',cls='';
  if(pv){if(pv.ok){cls='ok';info=`${pv.text[0].toUpperCase()+pv.text.slice(1)}. Vyložení ${tdNum(pv.reach)} m${pv.braced?' (se vzpěrami)':''}. ${pv.span?'Lávka':`Žebřík${pv.hatch?' průlezem':''}`} z plošiny „${pv.parentName}“. Cena: ${costTxt(pv.cost)}.`;}
   else{cls='bad';info=pv.reason+(pv.cost&&pv.rect&&!pv.missing?` (cena by byla ${costTxt(pv.cost)})`:'');}}
  const built=TreeDecks.view(s).map(v=>{const rm=TreeDecks.check(s,{op:'remove',id:v.id});return `<div class="floors-row"><span>${v.name}, ${TD_LABEL[v.mode].toLowerCase()}, ${tdNum(v.w)} × ${tdNum(v.d)} m</span>${v.span==='ready'&&!draft?`<button data-ta="edit" data-id="${v.id}">Upravit rozměry a lávky</button>`:''}<button data-ta="rm" data-id="${v.id}" ${rm.ok?'':'disabled'} title="${rm.ok?rm.text:rm.reason}">Rozebrat</button></div>`;}).join('');
  if(link&&!tdMarta)info=finish.ok?`Plošina stojí. Na lávku potřebuješ ${W('prkna',TreeDecks.linkCost(finish.v))}.`:finish.reason;
  if(tdMarta)info=link?(finish.ok?'Plošina stojí. Schodová lávka z dílny stojí 2 prkna. Po připojení se sem Marta nastěhuje.':finish.reason):pv?(pv.ok?(finish&&!finish.ok?finish.reason:`Kmen ${TD_LABEL[tdQ.mode].toLowerCase()} · plošina za 4 prkna. Obytné místo a přístupy zůstávají volné.`):pv.reason):'Přivaž lano k severnímu smrku. Plošina bude patřit Martě.';
  tdEl.innerHTML=`<div class="floors-head"><div><div class="eyebrow">STAVBA</div><h2 class="floors-title">${tdMarta||!s.d2.deck2?'Martina plošina':'Plošina na stromě'}</h2></div><b class="floors-stock">Prkna ${inv.prkna|0} · Klády ${inv.klady|0} · Hřebíky ${inv.hrebiky|0}</b></div>
<p class="eyebrow">${!draft?`1 / ${steps} · Stavební lano`:design?`2 / ${steps} · Návrh plošiny`:link?'4 / 4 · Přístupová lávka':`3 / ${steps} · Stavba plošiny`}</p>
${tdMarta?`<p>Severní smrk · ${tdNum(BL.decks.marta.y)} m</p>`:draft?`<p>Lano: ${t.name} · ${tdNum(tdQ.y)} m</p>`:`<label class="td-field">Strom <select data-ta="tree">${trees}</select></label>
<h3>Patro</h3><div class="td-opts">${layers}</div>${t?'<p class="floors-note">Náhled ve scéně ukazuje vybraný strom a patro. Plošina se zatím nestaví.</p>':''}`}
${design?`<h3>Kudy prochází kmen</h3><div class="td-opts">${modes}</div>
<div class="td-opts td-dims"><button data-ta="rot" ${tdQ&&tdQ.mode!=='center'?'':'disabled'}>Otočit směr</button>
<span>Šířka <button data-ta="w-" aria-label="Užší">−</button> <b>${tdQ?tdNum(tdQ.w):'–'} m</b> <button data-ta="w+" aria-label="Širší">+</button></span>
<span>Hloubka <button data-ta="d-" aria-label="Mělčí">−</button> <b>${tdQ?tdNum(tdQ.d):'–'} m</b> <button data-ta="d+" aria-label="Hlubší">+</button></span></div>`:''}
<div class="floors-info ${cls}" aria-live="polite">${info}</div>${tdMsg?`<p class="floors-msg">${tdMsg}</p>`:''}
<div class="floors-actions">${!draft?`<button data-ta="rope" ${canRope?'':'disabled'}>Přivázat lano</button>`:design?`<button data-ta="plan" ${canPlan?'':'disabled'}>Potvrdit návrh</button>`:link?`<button data-ta="link" ${finish.ok?'':'disabled'}>Postavit přístupovou lávku</button>`:`<button data-ta="build" ${finish.ok?'':'disabled'}>Postavit plošinu</button><button data-ta="redesign">Upravit návrh</button>`}${draft&&!link?'<button data-ta="cancel">Zrušit rozpracovanou plošinu</button>':''}<button data-ta="done" class="floors-done">Hotovo</button></div>
${tdMarta?'':`${built?`<h3>Postavené plošiny na stromech</h3>${built}`:''}<p class="floors-note">${TreeDecks.NOTE}</p><p class="floors-note">${TreeDecks.POLICY}</p>`}`;
  // I když pravidla stavbu zamítnou ještě před výpočtem geometrie, ukaž umístění vybraného stromu a patra.
  const ghost=pv?.rect?pv:!draft&&!tdMarta&&t?Trees.place(tdQ,{state:{}}):null;
  art.setTreeDeckPreview?.(!link&&ghost?.rect?{ok:!!pv?.ok,rect:ghost.rect,sections:ghost.sections,y:ghost.y,supports:ghost.supports||(t?[t]:[]),braces:ghost.braces||[],span:pv?.span?pv.ladder:null,ladder:pv?.span?null:pv?.ladder||null}:null);
  const view=ghost?.rect?ghost:tdMarta?{rect:BL.decks.marta.rect,y:BL.decks.marta.y}:null;
  if(view){const [l,b,r,f]=view.rect,pad=2.2;art.setDesignerView?.({deck:{id:'beam',rect:[l-pad,b-pad,r+pad,f+pad+1],y:view.y,noClip:true,noGrid:true}});}}
 if(tdEl){tdEl.addEventListener('change',e=>{const el=e.target.closest('select[data-ta="tree"]');if(!el||!tdQ)return;const t=Trees.tree(el.value);if(!t)return;
   const near2=t.layers.reduce((a,l)=>Math.abs(l.y-tdQ.y)<Math.abs(a.y-tdQ.y)?l:a,t.layers[0]);tdQ={...tdQ,tree:t.id,y:near2.y};tdFit();tdMsg='';renderTreeDeck();tdEl.querySelector('select[data-ta="tree"]')?.focus();});
  tdEl.addEventListener('click',e=>{const b=e.target.closest('button[data-ta]');if(!b||b.disabled)return;const a=b.dataset.ta;tdMsg='';
   if(a==='done'){closeTreeDeck();return;}
   if(a==='edit'||tdResize){
    if(a==='edit')tdResize={op:'resize',id:b.dataset.id,edges:[0,0,0,0]};
    else if(a==='back')tdResize=null;
    else if(a==='resize'){
     const r=TreeDecks.apply(s,tdResize);
     if(r.ok){closeTreeDeck();say2('Ty','Plošina a lávky jsou upravené.',3200);return;}
    }else if(/^edge[0-3][+-]$/.test(a)){
     const i=+a[4];tdResize.edges[i]=Math.max(-12,Math.min(12,tdResize.edges[i]+(a[5]==='+'?1:-1)));
    }
    renderTreeDeck();tdEl.scrollTop=0;
    (tdEl.querySelector(`[data-ta="${a}"]`)||tdEl.querySelector('button:not(:disabled)'))?.focus();return;
   }
   if(a==='layer'&&tdQ){tdQ.y=+b.dataset.y;tdFit();}
   else if(a==='mode'&&tdQ){tdQ.mode=b.dataset.mode;tdQ.side=TD_SIDES[tdQ.mode][0];tdFit();}
   else if(a==='rot'&&tdQ){const sides=TD_SIDES[tdQ.mode];tdQ.side=sides[(sides.indexOf(tdQ.side)+1)%sides.length];}
   else if(/^[wd][+-]$/.test(a)&&tdQ){const k=a[0],v=+(tdQ[k]+(a[1]==='+'?.5:-.5)).toFixed(2);tdQ[k]=Math.max(Trees.MIN_SIDE,Math.min(Trees.MAX_SIDE,v));}
   else if(a==='rope'&&tdQ){const r=tdApply('rope',tdQ);tdMsg=r.ok?'Lano je přivázané. Zvol umístění a rozměry plošiny.':r.reason;}
   else if(a==='plan'&&tdQ){const r=tdApply('plan',tdQ);tdMsg=r.ok?'Návrh je potvrzený. Materiál se odečte až při stavbě.':r.reason;}
   else if(a==='redesign'){tdApply('redesign');}
   else if(a==='cancel'){tdApply('cancel');tdQ=tdDefault();tdMsg='Lano je odvázané, návrh je zrušený.';}
   else if(a==='build'&&tdQ){const r=tdApply('construct');tdMsg=r.ok?tdMarta||r.span?'Plošina stojí. Teď postav přístupovou lávku.':`Plošina stojí. Žebřík${r.hatch?' průlezem':''} na ni vede z plošiny „${r.parentName}“.`:r.reason;}
   else if(a==='link'){const r=tdApply('link');if(r.ok){closeTreeDeck();if(tdMarta||r.home){if(focus==='deck')focus=null;s.d2.marta.tour=1;say2('Marta','Tohle je pro mě? Půjdu se nahoru podívat.',6200);}else say2('Ty','Lávka je hotová. Přejdi po ní na novou plošinu.',4000);return;}tdMsg=r.reason;}
   else if(a==='rm'){const r=TreeDecks.apply(s,{op:'remove',id:b.dataset.id});tdMsg=r.ok?`Plošina je rozebraná. ${r.text}`:r.reason;}
   renderTreeDeck();const next=a==='layer'?`[data-ta="layer"][data-y="${b.dataset.y}"]`:`[data-ta="${a==='rope'?'plan':a==='plan'?'build':a==='redesign'?'plan':a}"]:not(:disabled)`;
  (tdEl.querySelector(next)||tdEl.querySelector('.floors-done'))?.focus();});}
 function openTreeDeck(marta=false){if(!tdEl||tdEdit||designerDeck||wireEdit||beamEdit||floorEdit||spanEdit||ropeEdit)return;clear();s.d2.shelfOpen=null;s.d2.talking=s.d2.assigning=false;
  tdMarta=marta;const draft=tdDraft();tdEdit=true;tdMsg='';tdQ=tdDefault();if(draft)tdQ={...tdQ,...(tdMarta?TreeDecks.martaTarget:{tree:draft.tree,y:draft.y}),...draft.plan};tdEl.hidden=false;document.body.classList.add('wires-open');renderTreeDeck();tdEl.querySelector('select,button:not(:disabled)')?.focus();}
 function closeTreeDeck(){if(!tdEdit)return;tdEdit=false;tdResize=null;tdEl.hidden=true;document.body.classList.remove('wires-open');art.setTreeDeckPreview?.(null);art.setDesignerView?.(null);signature2='';}
 addEventListener('keydown',e=>{if(tdEdit&&e.code==='Escape')closeTreeDeck();});
 window.korunariTreeDeck=()=>({open:tdEdit,q:tdQ?{...tdQ}:null,preview:tdPv(),decks:window.TreeDecks?TreeDecks.view(s):[],level:s.level,pos:[s.x,s.y,s.z]});
 // ---------- editor lávek: stanice na hranách plošin, výběr dvou, náhled trasy a cena ----------
 let spanEdit=false,spanLabelsOn=false;
 const SHORT={workshop:'Dílna',marta:'Marta',player:'Moje',garden:'Zahrada',west:'Západ',far:'Daleký',floor:'Podlaha'};
 const shortName=st=>`${SHORT[st.deck]||st.deck} ${st.edge[0]==='n'?'S':st.edge[0]==='s'?'J':st.edge[0]==='w'?'Z':st.edge[0]==='e'?'V':(st.out[1]>0?'J':'S')}${st.edge[1]||''}`;
 const labelsEl=window.Spans?Object.assign(document.body.appendChild(document.createElement('div')),{id:'span-labels',hidden:true}):null;
 if(labelsEl){for(const t of ['pointerdown','pointerup','mousedown','mouseup','touchstart','touchend'])labelsEl.addEventListener(t,e=>e.stopPropagation());
  labelsEl.addEventListener('click',e=>{const b=e.target.closest('button[data-station]');if(!b||!spanEdit)return;e.stopPropagation();selectSpanStation(b.dataset.station);});}
 function selectSpanStation(id){const station=Spans.stations(s).find(x=>x.id===id);if(!station||station.blocked||station.used){const info=document.querySelector('#spans .wires-info');if(info)info.textContent=station?.used?'Stanici už používá jiná lávka.':station?.blocked||'Stanice není dostupná.';return;}document.querySelector('#spans .spans-ambiguous')?.remove();const st=spansUI.state();if(st.A===id)spansUI.set(null,null);else if(!st.A)spansUI.set(id,null);else if(st.B===id)spansUI.set(st.A,null);else spansUI.set(st.A,id);}
 function paintLabels(){if(!labelsEl||!spanEdit)return;const r=document.querySelector('canvas')?.getBoundingClientRect?.()||{left:0,top:0},all=Spans.stations(s),sts=all.filter(x=>!x.blocked&&!x.used),sig=sts.length;
  while(labelsEl.children.length<sig){const e=document.createElement('button');e.type='button';labelsEl.append(e);}while(labelsEl.children.length>sig)labelsEl.lastChild.remove();
  const placed=[],panelTop=document.getElementById('spans')?.getBoundingClientRect().top??innerHeight,bottom=Math.min(innerHeight,panelTop)-4,markers=all.map(x=>art.project?.(x.pos)).filter(Boolean).map(p=>[p[0]+r.left,p[1]+r.top]);
  sts.forEach((x,i)=>{const e=labelsEl.children[i],p=art.project?.(x.pos);if(!p||bottom<36){e.hidden=true;return;}e.hidden=false;e.textContent=shortName(x);e.dataset.station=x.id;e.setAttribute('aria-label',x.label);const w=e.offsetWidth,h=e.offsetHeight,px=r.left+p[0],py=r.top+p[1]-h/2-8;let found=null;
   for(let ring=0;ring<=8&&!found;ring++)for(let dx=-ring;dx<=ring&&!found;dx++)for(let dy=-ring;dy<=ring&&!found;dy++){if(Math.max(Math.abs(dx),Math.abs(dy))!==ring)continue;const cx=Math.max(w/2+4,Math.min(innerWidth-w/2-4,px+dx*36)),cy=Math.max(h/2+4,Math.min(bottom-h/2,py+dy*32));if(cy<h/2+4||placed.some(q=>Math.abs(q[0]-cx)<(q[2]+w)/2+4&&Math.abs(q[1]-cy)<(q[3]+h)/2+4)||markers.some(q=>Math.abs(q[0]-cx)<w/2+32&&Math.abs(q[1]-cy)<h/2+32))continue;found=[cx,cy,w,h];}
   if(!found){e.hidden=true;return;}placed.push(found);e.style.left=found[0]+'px';e.style.top=found[1]+'px';});}
 function labelLoop(){if(!spanEdit){spanLabelsOn=false;return;}paintLabels();requestAnimationFrame(labelLoop);}
 const spansUI=window.WiresUI&&window.Spans?WiresUI.init({root:document.body,id:'spans',ui:{aria:'Editor lávek',eyebrow:'LÁVKY',title:'Lávka mezi plošinami',connect:'Postavit lávku',previewR:.17,empty:'Zatím žádná tvoje lávka.',
  pick:'Vyber první stanici (zlatá koule nebo její popisek). Některé popisky se při překryvu skryjí; všechny stanice najdeš v seznamu.',help:'1) Vyber stanici na okraji plošiny. 2) Vyber druhou na jiné plošině. 3) Zkontroluj trasu a cenu a postav lávku. Potom na ni vstup chůzí šipkami, WASD nebo tažením.'},host:{
  terminals:()=>Spans.stations(s).map(x=>({id:x.id,label:x.label+(x.used?' (obsazená)':x.blocked?' (nedostupná: '+x.blocked+')':''),pos:x.pos,kind:x.blocked||x.used?'idle':'anchor'})),project:p=>art.project?.(p)||null,
  disambiguate:choices=>{const root=document.getElementById('spans');root.querySelector('.spans-ambiguous')?.remove();const box=document.createElement('div');box.className='spans-ambiguous';box.setAttribute('role','group');box.setAttribute('aria-label','Stanice blízko místa klepnutí');const title=document.createElement('p');title.textContent='Značky jsou blízko sebe. Vyber přesnou stanici:';box.append(title);for(const t of choices){const b=document.createElement('button');b.type='button';b.textContent=t.label;b.dataset.station=t.id;b.disabled=t.kind==='idle';b.addEventListener('click',()=>selectSpanStation(t.id));box.append(b);}root.querySelector('.wires-actions').before(box);root.querySelector('.wires-info').textContent='Značky jsou blízko sebe. Vyber přesnou stanici ze seznamu.';box.scrollIntoView({block:'nearest'});},
  check:(a,b)=>Spans.check(s,{op:'build',a,b}),connect:(a,b)=>Spans.apply(s,{op:'build',a,b}),disconnect:id=>Spans.apply(s,{op:'remove',id}),
  list:()=>Spans.view(s).map(v=>({id:v.id,text:`${v.names[0].split(' – ')[0]} ↔ ${v.names[1].split(' – ')[0]} (${v.len.toFixed(1)} m)`,btn:`Rozebrat (vrátí ${Math.floor(v.cost.prkna/2)} prken)`})),
  stockLine:()=>`Prkna ${s.inv.prkna||0} · hřebíky ${s.inv.hrebiky||0} · max ${Spans.MAX_LEN} m`,
  infoOk:(A,B,pv,lb)=>`${lb(A)} ↔ ${lb(B)}: ${pv.length.toFixed(1)} m z nejvýš ${Spans.MAX_LEN} m, převýšení ${pv.rise>=0?'+':''}${pv.rise.toFixed(1)} m (sklon ${(pv.slope*100).toFixed(0)} %). Cena ${Spans.plural.pr(pv.cost.prkna)} + ${Spans.plural.hr(pv.cost.hrebiky)} (zbyde ${(s.inv.prkna||0)-pv.cost.prkna} prken a ${(s.inv.hrebiky||0)-pv.cost.hrebiky} hřebíků). Na hotovou lávku se vstupuje chůzí.`,
  infoBad:(A,B,pv)=>`${pv.reason}${pv.length?` (délka ${pv.length.toFixed(1)} m, nejvýš ${Spans.MAX_LEN} m)`:''}`,
  connectLabel:pv=>`Postavit lávku (${pv.cost.prkna} prken)`,builtMsg:r=>`Lávka stojí (${r.length.toFixed(1)} m). Spotřebovalo se ${Spans.plural.pr(r.cost.prkna)} a ${Spans.plural.hr(r.cost.hrebiky)}. Na lávku vstup chůzí u stanice.`,
  status:()=>({line:`Lávky: ${(s.d2.spans||[]).length} z ${Spans.MAX_SPANS} · stanice: ${Spans.stations(s).filter(x=>!x.blocked&&!x.used).length} volných`,detail:`${Spans.NOTE} ${Spans.POLICY} Stanice nesmí stát na nábytku ani na průchodu a lávka nesmí křížit kmen, plošinu, žebřík, trám ani jinou lávku.`}),
  markers:(m,pv)=>{art.setWires?.(m.length?{markers:m,preview:pv,lines:[]}:null);spanAdapt(m);},
  onOpen:()=>{art.setEditorClip?.(6.7);spanViewKey='';const ts=Spans.stations(s),xs=ts.map(t=>t.pos[0]),zs=ts.map(t=>t.pos[2]),pad=2;art.setDesignerView?.({deck:{id:'beam',rect:[Math.min(...xs)-pad,Math.min(...zs)-pad,Math.max(...xs)+pad,Math.max(...zs)+pad+2],y:4,noClip:true,noGrid:true}});if(labelsEl){labelsEl.hidden=false;if(!spanLabelsOn){spanLabelsOn=true;requestAnimationFrame(labelLoop);}}},
  onClose:()=>closeSpans()}}):null;
 // Adaptivní pohled: bez výběru celá základna, po výběru stanice přiblížení na ni a po výběru obou na celou trasu (plynule, kamera se vrací při zavření editoru).
 let spanViewKey='',spanListSig='';
 function spanAdapt(m){if(!spanEdit&&!spansUI?.isOpen())return;const sel=m.filter(x=>x.sel),key=sel.map(x=>x.id).join('>');
  if(key!==spanViewKey){spanViewKey=key;const pts=(sel.length?sel:m).map(x=>x.pos),pad=sel.length===1?5.5:sel.length===2?3:2,xs=pts.map(p=>p[0]),zs=pts.map(p=>p[2]);
   if(pts.length)art.setDesignerView?.({deck:{id:'beam',rect:[Math.min(...xs)-pad,Math.min(...zs)-pad,Math.max(...xs)+pad,Math.max(...zs)+pad+(sel.length?1:2)],y:4,noClip:true,noGrid:true}});}
  const root=document.getElementById('spans');if(!root)return;let box=root.querySelector('.spans-pick');
  if(!box){box=document.createElement('details');box.className='spans-pick';box.open=true;
   box.innerHTML='<summary>Odkud a kam: výběr stanic na postavených plošinách</summary><label>Odkud – první stanice <select data-sp="a" aria-label="První stanice"></select></label><label>Kam – druhá stanice <select data-sp="b" aria-label="Druhá stanice"></select></label>';
   root.querySelector('.wires-actions').before(box);
   for(const sl of box.querySelectorAll('select'))sl.addEventListener('change',()=>spansUI.set(box.querySelector('[data-sp=a]').value||null,box.querySelector('[data-sp=b]').value||null));}
  const sts=Spans.stations(s),sig=sts.map(x=>x.id+(x.blocked||x.used?'x':'')).join();
  if(sig!==spanListSig){spanListSig=sig;for(const sl of box.querySelectorAll('select'))sl.innerHTML='<option value="">– vyber stanici –</option>'+sts.map(x=>`<option value="${x.id}"${x.used||x.blocked?' disabled':''}>${shortName(x)} · ${x.label}${x.used?' (obsazená)':x.blocked?' (nedostupná: '+x.blocked+')':''}</option>`).join('');}
  const st=spansUI.state(),sa=box.querySelector('[data-sp=a]'),sb=box.querySelector('[data-sp=b]');sa.value=st.A||'';sb.value=st.B||'';}
 function openSpans(){if(!spansUI||spanEdit||beamEdit||wireEdit||floorEdit)return;clear();s.d2.shelfOpen=null;s.d2.talking=s.d2.assigning=false;spanEdit=true;spansUI.open();}
 function closeSpans(){if(!spanEdit)return;spanEdit=false;art.setEditorClip?.(null);art.setWires?.(null);art.setDesignerView?.(null);if(spansUI.isOpen())spansUI.close();if(labelsEl)labelsEl.hidden=true;signature2='';}
 window.korunariSpans=()=>({open:spanEdit,ui:spansUI?.state?.()||null,scene:art.wiresDebug?.()||null,spans:JSON.parse(JSON.stringify(s.d2?.spans||[])),prkna:s.inv.prkna|0,hrebiky:s.inv.hrebiky|0,level:s.level,labels:labelsEl?[...labelsEl.children].filter(e=>!e.hidden).map(e=>e.textContent):[]});
 window.korunariFloors=()=>({open:floorEdit,sel:floorSel,preview:floorPv(),floors:JSON.parse(JSON.stringify(s.d2?.floors||[])),prkna:s.inv.prkna|0,level:s.level,scene:art.wiresDebug?.()||null,msg:floorMsg});
 window.korunariBeams=()=>({open:beamEdit,ui:beamsUI?.state?.()||null,scene:art.wiresDebug?.()||null,beams:(s.d2.beams||[]).map(b=>({...b,cost:{...b.cost}})),klady:s.inv.klady||0,hrebiky:s.inv.hrebiky||0});
 window.korunariWires=()=>({open:wireEdit,ui:wiresUI?.state?.()||null,scene:art.wiresDebug?.()||null,wires:(s.d2.wires||[]).map(w=>({...w})),kabel:s.inv.kabel||0});
 window.korunariDesigner=()=>({open:!!designerDeck,deck:designerDeck?.id||null});
 const martaTopics=[['roof','Co s deštěm?'],['work','Co potřebuješ k práci?'],['fear','Jak se držíš?'],['food','A co jídlo?'],['home','Co postavíme dál?'],['water','A co voda?',4],['trip','Co je v kůlně?',5]];
 function talkMarta(id){const d=s.d2,m=d.marta;
  const replies={
   roof:d.cover?'V noci jsem čekala, že mě něco vzbudí. Jenže ty kapky zůstaly nad hlavou. Díky.':s.day===3?'Ještě teď mám mokré rukávy. U kraje lesa je plachta. Dvě klády a můžeme ji natáhnout nad postele.':'Cítíš ten vlhký vítr? Než se setmí, spustí se déšť. Na kraji lesa jsem zahlédla plachtu. Se dvěma kládami z ní uděláš střechu.',
   work:!d.saw?'Dej mi chvilku. Kozlík zvládnu sama. Ty se tu zatím rozhlídni.':d.stock?'Mám co řezat. Poslechni si to: když pila běží rovně, dřevo skoro zpívá.':d.beds?'Postele drží. Jestli chceš další prkna, přines mi pár klád. Sem nahoru, ke kozlíku.':'Pod žebříkem jsem slyšela škrábání. Dolů už dnes nejdu. Přines mi klády a udělám nám dvě postele.',
   fear:s.day===3?'Líp. Ráno jsem se natáhla po pile místo po klacku. To se mi dlouho nestalo.':'Nahoře se mi dýchá líp. Akorát se ještě neptej, proč se mi klepou ruce. Nevím, jestli je to zimou.',
   food:d.cans?'Ty konzervy šetři na chvíli, kdy se dolů nedostaneme. Dneska mi stačí vědět, že tam jsou.':s.day===3?'U kapradí na druhé straně mýtiny jsem zahlédla bedýnku. Mrkni, jestli v ní nezbyly konzervy.':'Hlad mě dožene, až si sednu. Zatím bych radši měla nad hlavou střechu.',
   home:d.deck2?'Tady už mi nikdo nešlape na nářadí. Když zbudou prkna, zařídím si tu koutek. Jestli něco potřebuješ postavit ty, řekni to.':'Jednou bych chtěla mít místo, kde ti pilou neřežu přímo u hlavy. Další plošina by stačila. A na každé jeden regál, ať máme kudy projít.',
   water:!d.barrel?'Pod střechou jsme v suchu. Škoda nechat všechnu tu vodu odtéct. U potoka na východním kraji se válel starý sud. Kdybys ho přinesl, nemuseli bychom kvůli každému hrnku dolů.':
    !d.collector?'Sud postav k přednímu pravému sloupku pod okraj plachty, tam kape nejvíc. Stačí dvě prkna na podstavec.':
    d.tank>0?`Ve sběrači jsou ${d.tank===1?'jedno vědro':d.tank+' vědra'}. Záhon bude rád. A já taky, nemusím dolů.`:
    'Sběrač stojí. Teď počkat na déšť. Kdyby nepršelo, potok je pořád dole. Jen tam nechoď za tmy.',
   trip:!d.shed?'Hluboko v lese na jihozápadě je kůlna s rudým hadrem na tyči. Hajný tam míval osivo a hřebíky. Je to daleko, tak vyraz brzy a vrať se, než se setmí. Prosím.':
    'Ten vzkaz… „U potoka jsme rozdělali oheň.“ Takže nejsme sami. Nevím, jestli se mám radovat, nebo bát. Zatím o tom nikomu… vlastně nemáme komu říct.'};
  m.gesture=(id==='roof'&&!d.cover)||(id==='water'&&!d.barrel)||(id==='trip'&&!d.shed)?'point':id==='fear'||(id==='trip'&&d.shed)?'uneasy':'nod';m.gestureTime=2.1;
  say2('Marta',replies[id],9500);
 }
 function act2(){if(s.climbing||s.down||s.d2dead)return;const t=task2();if(t)t.run();}
 function moveToward(m,target,dt,sp=1.5){const dx=target[0]-m.x,dz=target[2]-m.z,dist=Math.hypot(dx,dz);if(dist<.05){m.moving=false;return true;}const st=Math.min(dist,sp*dt);m.x+=dx/dist*st;m.z+=dz/dist*st;m.heading=Math.atan2(dx,dz);m.moving=true;return false;}
 // Lokální cíle na vlastní plošině; fáze chůze a gest jsou oddělené.
 const idleChores=[['rail',-4.58,-1.98,-1.5],['measure',-4.24,-2.62,0],['sweep',-4.52,-2.22,-1.3],['belt',-4,-2,0],['stretch',-4.05,-2.55,-.6],['watch',-4.62,-2.53,-1.5],['hands',-4.11,-2.19,1],['mark',-3.85,-2.66,-2.5],['listen',-4.24,-2.13,.8],['rest',-4.05,-2.45,.3]];
 function martaGo(m,target,level,dt){
  const ground=[points.climb[0],0,points.climb[2]];
  if(m.link?.bridge){const c=m.link;c.t=Math.min(1,c.t+dt/c.duration);
   [m.x,m.y,m.z]=BridgeGeometry.create(c.a,c.b,c.sag,.7).point(c.t);m.climbing=0;m.moving=true;m.pose='idle';
   if(c.t===1){m.level=c.level;m.link=null;}return false;}
  if(m.link){const c=m.link;c.t=Math.min(1,c.t+dt/(fast?.8:1.55));[m.x,m.y,m.z]=c.a.map((v,i)=>v+(c.b[i]-v)*c.t);
   m.climbing=c.t<1;m.climbPhase=c.level>m.level?c.t:1-c.t;m.moving=true;m.pose='idle';if(c.t===1){m.level=c.level;m.up=0;m.link=null;}return false;}
  const speed=fast?2.45:1.65;
  const approach=p=>{
   if(!TreeDecks.isLevel(m.level))return moveToward(m,p,dt,speed);
   const v=TreeDecks.byLevel(s,m.level);if(!v)return false;
   const bounds=v.rect.map((a,i)=>a+(i<2?-.14:.14));
   const boxes=C.furnitureView(s,v.id).filter(it=>{
    const [l,b,r,f]=it.aabb,inside=(x,z)=>x>l-.22&&x<r+.22&&z>b-.22&&z<f+.22;
    return !inside(m.x,m.z)&&!inside(p[0],p[2]);
   }).map(it=>it.aabb);
   if(s.d2.ownBed?.id===v.id){
    const {pos:[x,,z],rot}=s.d2.ownBed,w=rot?.8:.4,h=rot?.4:.8;
    boxes.push([x-w,z-h,x+w,z+h]);
   }
   const safe=(a,b)=>NpcIdle.safePath(a,b,bounds,boxes,v.supports);
   const result=planWalk(m,[p[0],p[2]],m.level,dt,speed,safe,bounds);
   m.moving=result==='moving';return result==='arrived';
  };
  if(m.level===level)return approach(target);
  if(TreeDecks.isLevel(m.level)||TreeDecks.isLevel(level)){
   const step=ConstructionGraph.route(s,m.level,level).steps?.[0];if(!step)return false;
   if(step.type==='bridge'){
    const a=step.from.pos,b=step.to.pos,bridge=BridgeWalk.bridges(s).find(v=>v.id===step.id);
    if(bridge&&approach(a)){
     if(s.bridgeWalk?.id===step.id||NpcBridgeRoutes.occupied(s).includes(step.id)){m.moving=false;return false;}
     m.heading=Math.atan2(b[0]-a[0],b[2]-a[2]);
     m.link={bridge:step.id,a,b,t:0,level:step.to.level,sag:bridge.sag,duration:Math.hypot(b[0]-a[0],b[2]-a[2])/speed};}
    return false;
   }
   level=step.to.level;
  }
  const link=BL.nextLink(m.level,level);if(!link)return moveToward(m,target,dt,fast?2.45:1.65);
  const next=link.down?link.deck.parent:link.deck.level;
  const [from,to]=link.deck.level===1?(link.down?[TOP,ground]:[ground,TOP]):link.down?[...link.deck.ladder].reverse():link.deck.ladder;
  if(moveToward(m,from,dt,fast?2.45:1.65)){m.link={a:from,b:to,t:0,level:next};const sign=link.down?-1:1;m.heading=link.deck.level>1?Math.atan2(sign*(to[0]-from[0]),sign*(to[2]-from[2])):Math.PI;}
  m.pose='idle';return false;
 }
 // ---------- Komunita přeživších (community.js): příchozí u žebříku, členové na palandách, dialog ----------
 // Příchozí i členové jsou skutečné postavy (stejný rig jako Marta); chodí a lezou stejnou funkcí martaGo. Schopnosti viz community.js.
 const Com=window.Community,leavers=[];
 const comFrom=[7.5,0,7.5],comWait=(()=>{const [cx,,cz]=points.climb,dx=comFrom[0]-cx,dz=comFrom[2]-cz,l=Math.hypot(dx,dz)||1;return [cx+dx/l*1.4,0,cz+dz/l*1.4];})();
 const comSpeed=()=>fast?2.45:1.6,dist2=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 function slotText(slot){
  const beds=s.d2.furnishing.items.filter(i=>i.type==='bed'&&i.deck===slot.deck);
  const which=beds.length>1?`palanda ${beds.findIndex(i=>i.id===slot.item)+1}, `:'';
  return `${slot.slot?'horní':'dolní'} lůžko, ${which}${(C.deckFor(s,slot.deck)?.name||'nedostupná plošina').toLowerCase()}`;
 }
 function bedView(m){if(!Com||!m.bed)return null;const slot=Com.bedSlots(s).find(b=>b.id===m.bed);if(!slot)return null;const view=C.furnitureView(s,slot.deck).find(v=>v.id===slot.item);return view?{slot,view,deck:C.deckFor(s,slot.deck)}:null;}
 const memberPhysicalPins=new Set(['bed','martaBed','fire','saw','shelf1','shelf2','martaChest','martaStool','collector','planter','trunk','upperLadder']);
 function memberObstacles(deck,omitItem){const d=s.d2,boxes=C.furnitureView(s,deck.id).filter(v=>v.id!==omitItem).flatMap(v=>v.aabbs||[v.aabb]).filter(Boolean);for(const q of C.pinnedView(s,deck.id))if((memberPhysicalPins.has(q.id)||q.roof)&&(!q.need||d[q.need])&&!(q.until&&d[q.until])&&!(q.id==='planter'&&!d.garden))boxes.push([q.at[0]-q.size[0]/2,q.at[1]-q.size[1]/2,q.at[0]+q.size[0]/2,q.at[1]+q.size[1]/2]);return boxes;}
 function memberBridgeContext(m){return {night:atNight(),dialog:!!(dlgState&&dlgState.id===m.id),sleeping:m.pose==='sleep',dead:!!s.d2dead,job:s.d2.job?.actor===m.id,
  playerOccupied:id=>s.bridgeWalk?.id===id||!!s.upperClimb&&(id==='long'?s.upperClimb.wing===LongBridge.LEVEL:s.upperClimb.wing===Spans.WING_BASE+(+id.slice(1))),
  safe:(a,b,level)=>{const dk=BL.byLevel[level],N=window.NpcIdle;if(!dk||!N)return false;const p=v=>v.length===3?[v[0],v[2]]:v,[l,z,r,f]=dk.rect,boxes=memberObstacles(dk),trees=solid.filter(o=>(o.lv||0)===level&&(!o.need||s.d2[o.need])&&(!o.roof||s.d2.roofs?.[o.roof]));
   return N.safePath(p(a),p(b),[l-.13,z-.13,r+.13,f+.13],boxes,trees);}};}
 // ----- práce členů (member-work.js): kontext s plánováním cest po zemi a na palubě -----
 const WORK_ROUTE=new WeakMap(),groundTrees=()=>solid.filter(o=>(o.lv||0)===0&&(!o.need||s.d2[o.need])),groundRect=()=>[HOME[0]+.3,HOME[1]+.3,HOME[2]-.3,HOME[3]-.3];
 const groundSafe=(a,b)=>!!window.NpcIdle&&NpcIdle.safePath(a,b,groundRect(),[],groundTrees());
 const ratNearXZ=(x,z,r)=>(s.d2.rats||[]).some(k=>k&&k.hp>0&&!k.gone&&Math.hypot(k.x-x,k.z-z)<r);
 function planWalk(m,tg,level,dt,sp,safe,rect){
  if(Math.hypot(tg[0]-m.x,tg[1]-m.z)<.06)return 'arrived';
  let st=WORK_ROUTE.get(m);
  const fresh=()=>{const w=NpcIdle.plan([m.x,m.z],tg,safe,rect,{level,step:TreeDecks.isLevel(level)?.3:.6,budget:2500,reach:1.9});if(!w)return false;WORK_ROUTE.set(m,st={level,tg,wps:w});return true;};
  if(!st||st.level!==level||st.tg[0]!==tg[0]||st.tg[1]!==tg[1]||!st.wps.length){if(!fresh())return 'fail';}
  let w=st.wps[0];if(!safe([m.x,m.z],w,level)){if(!fresh())return 'fail';w=st.wps[0];}
  const dx=w[0]-m.x,dz=w[1]-m.z,d=Math.hypot(dx,dz),stp=Math.min(d,sp*dt);
  if(d>1e-6){m.x+=dx/d*stp;m.z+=dz/d*stp;m.heading=Math.atan2(dx,dz);}
  if(stp>=d-1e-9){m.x=w[0];m.z=w[1];st.wps.shift();}
  m.moving=true;return Math.hypot(tg[0]-m.x,tg[1]-m.z)<.06?'arrived':'moving';}
 function memberWorkMove(m,tg,level,dt){
  const sp=fast?2.45:1.6,foot=[points.climb[0],points.climb[2]];
  if(m.link||m.level!==level){
   if(!m.link&&m.level===0&&level!==0&&Math.hypot(m.x-foot[0],m.z-foot[1])>.35){const r=planWalk(m,foot,0,dt,sp,groundSafe,groundRect());return r==='fail'?'fail':'moving';}
   const done=martaGo(m,tg,level,dt);return done&&m.level===level&&!m.link?'arrived':'moving';}
  if(TreeDecks.isLevel(level))return martaGo(m,tg,level,dt)?'arrived':'moving';
  if(level===0)return planWalk(m,[tg[0],tg[2]],0,dt,sp,groundSafe,groundRect());
  const dk=BL.byLevel[level],ctx=memberBridgeContext(m),here=[m.x,m.z];
  // Dorazil po žebříku do rezervy/ke kmeni (nelze plánovat z neplatného bodu): smí opustit jen překážky, ve kterých stojí (NpcIdle.escape), jako u bloumání.
  if(!ctx.safe(here,here,level)){const N=window.NpcIdle;if(!N||!N.escape)return 'fail';
   const boxes=memberObstacles(dk),trees=solid.filter(o=>(o.lv||0)===level&&(!o.need||s.d2[o.need])&&(!o.roof||s.d2.roofs?.[o.roof])),e=N.escape(here,dk.rect,boxes,trees);if(!e)return 'fail';
   const dx=e.to[0]-m.x,dz=e.to[1]-m.z,dd=Math.hypot(dx,dz),st=Math.min(dd,sp*dt);if(dd>1e-6){m.x+=dx/dd*st;m.z+=dz/dd*st;m.heading=Math.atan2(dx,dz);}m.moving=true;return 'moving';}
  return planWalk(m,[tg[0],tg[2]],level,dt,sp,ctx.safe,dk.rect);}
 function memberDropSite(m){const c=P.sawWork,safe=memberBridgeContext(m).safe;
  for(const r of [.7,1.0,1.3,.5]){for(let k=0;k<8;k++){const a=k*Math.PI/4,p=[c[0]+Math.cos(a)*r,c[2]+Math.sin(a)*r];if(safe(p,p,1))return [p[0],c[1],p[1]];}}return null;}
 // Kde Jirka kus položí: střed zabrané plochy může být v rezervě/u kmene, proto nejbližší bezpečný bod kolem něj (prsteny 0–1,2 m).
 function memberHaulStand(m,site){const dk=BL.byLevel[site.level];if(!dk)return null;const safe=memberBridgeContext(m).safe,[l,b,r,f]=dk.rect;
  const here=m.level===site.level&&!m.link?[m.x,m.z]:null,pts=[];
  for(const rad of [0,.5,.85,1.2,1.3,1.6])for(let k=0;k<(rad?64:1);k++){const a=k*Math.PI/32,p=[Math.max(l+.2,Math.min(r-.2,site.x+Math.cos(a)*rad)),Math.max(b+.09,Math.min(f-.09,site.z+Math.sin(a)*rad))];if(safe(p,p,site.level))pts.push(p);}
  const p=(here&&pts.find(q=>safe(here,q,site.level)))||pts[0]; // na palubě vybere bod, ke kterému z aktuální polohy vede bezpečná cesta (kmen/nábytek nezavazí)
  return p?[p[0],site.y,p[1]]:null;}
 function memberWorkApproach(i){const p=P.logs[i],fx=points.climb[0]-p[0],fz=points.climb[2]-p[2],fl=Math.hypot(fx,fz)||1,base=Math.atan2(fz,fx);
  for(const da of [0,.6,-.6,1.2,-1.2,2.4,-2.4,Math.PI]){const a=base+da,q=[p[0]+Math.cos(a)*.6,p[2]+Math.sin(a)*.6];if(groundSafe(q,q))return q;}return null;}
 function memberWorkContext(m){const d=s.d2,len=C.dayLength(s.day,fast);
  return {assigned:!window.Roles||Roles.active(s,m.id)==='drevo',cap:window.Roles?.logCap(s,m.id),logs:P.logs,foot:[points.climb[0],0,points.climb[2]],deckLevel:1,fast,night:atNight(),dead:!!s.d2dead,blocked:!!(d.job&&d.job.actor===m.id)||!!(dlgState&&dlgState.id===m.id),
   dayFrac:len>0?d.clock/len:1,haul:C.haul,ratNear:ratNearXZ,approach:memberWorkApproach,dropSite:()=>memberDropSite(m),standAt:site=>memberHaulStand(m,site),move:memberWorkMove,collaborate:st=>m.id==='jirka'&&Com.collaborate(st),
   onHaul:site=>{if(m.level===s.level||Math.hypot(m.x-s.x,m.z-s.z)<9)say2(Com.byId(m.id).name,'Marto, ten kus nábytku je na místě.',2600);},
   onDeliver:n=>{if(m.level===s.level||Math.hypot(m.x-s.x,m.z-s.z)<9)say2(Com.byId(m.id).name,n===1?'Přinesl jsem kládu.':`Přinesl jsem ${n} klády.`,2600);}};}
 function veraWorkContext(m){const safe=memberBridgeContext(m).safe;
  const pot=(s.d2.furnishing?.items||[]).find(i=>i.type==='cauldron'),station=pot?{id:pot.id,deck:pot.deck}:undefined;
  const dk=BL.decks[pot?.deck]||BL.decks.workshop,level=dk.level;
  const view=pot&&C.furnitureView(s,pot.deck).find(q=>q.id===pot.id),fire=view?[view.x,dk.y,view.z]:P.fire;
  // Na těsné palubě může být přímo nástup z lávky jediným dostupným místem v dosahu.
  const entry=()=>{if(m.level===level)return [m.x,m.z];
   const last=ConstructionGraph.route(s,m.level,level).steps?.at(-1);
   return last?.type==='bridge'?[last.to.pos[0],last.to.pos[2]]:null;};
  const pointsAround=(x,z)=>{const a=[],p=entry();
   if(p&&safe(p,p,level)&&Math.hypot(p[0]-x,p[1]-z)<=1.2)a.push(p);
   for(const r of [.65,.8,1,1.2])for(let i=0;i<16;i++){const t=i*Math.PI/8,q=[x+Math.cos(t)*r,z+Math.sin(t)*r];if(safe(q,q,level))a.push(q);}return a;};
  const path=(a,b)=>!!NpcIdle.plan(a,b,safe,dk.rect,{level,step:.6,budget:2500,reach:1.9});
  return {station,level,fire,blocked:!!(dlgState&&dlgState.id===m.id)||!!(s.d2.job&&s.d2.job.actor===m.id),dead:!!s.d2dead,move:memberWorkMove,
   fireStand:()=>{const p=pointsAround(fire[0],fire[2])[0];return p?[p[0],dk.y,p[1]]:null;},
   shelfStand:(_m,sh,target)=>{const v=sh.kind==='fixed'?{x:sh.at[0],z:sh.at[1]}:C.furnitureView(s,dk.id).find(q=>q.id===sh.id);if(!v)return null;
    const from=m.level===level&&!m.link?[m.x,m.z]:null;for(const p of pointsAround(v.x,v.z))if((!from||path(from,p))&&path(p,[target[0],target[2]]))return [p[0],dk.y,p[1]];return null;},
   stillSafe:()=>m.level===level&&!m.link&&safe([m.x,m.z],[m.x,m.z],level)&&Math.hypot(m.x-fire[0],m.z-fire[2])<1.3};}
 // Resolve each shelf on its own reachable deck; keep targets compatible with memberWorkMove.
 function foodShelves(st){return C.shelves(st).filter(sh=>BL.decks[sh.deck]&&C.reachable(st,sh.deck));}
 function foodShelfSite(st,m,sh){if(sh.id==='shelf2'&&st.d2.martaHome)return {id:sh.id,at:st.d2.martaHome.shelf,level:st.d2.martaHome.level};
  const dk=BL.decks[sh.deck];if(!dk)return null;
  const v=sh.kind==='fixed'?{x:sh.at[0],z:sh.at[1]}:C.furnitureView(st,sh.deck).find(q=>q.id===sh.id);if(!v)return null;
  const at=memberHaulStand(m,{x:v.x,z:v.z,y:dk.y,level:dk.level});return at?{id:sh.id,at,level:dk.level}:null;}
 // Food work uses the same harvest and shelf state as the player; cargo stays in d2.foodWork.
 function foodWorkContext(m){
  const ready=st=>!!(st.d2.garden&&st.d2.grow>=1&&!st.d2.harvested);
  return {blocked:!!(dlgState&&dlgState.id===m.id)||!!(s.d2.job&&s.d2.job.actor===m.id)||!!(window.Depot?.sick(s,m.id)&&!FoodWork.cargo(s,m.id)),dead:!!s.d2dead,move:memberWorkMove,
   select:(st,_m,job)=>job==='gather'&&ready(st)?{id:'garden',at:C.gardenPlace(st).site.slice(),level:C.gardenPlace(st).level}:FoodWork.sourceSelect(st,job),
   available:(st,_m,t,job)=>t?.id==='garden'?job==='gather'&&ready(st):FoodWork.sourceAvailable(st,t,job),
   take:(st,_m,t,job)=>{if(t?.id!=='garden')return FoodWork.sourceTake(st,t,job);if(job!=='gather'||!ready(st))return null;st.d2.harvested=true;return {item:'brambory',count:4};},
   destination:st=>{const pot=st.d2.furnishing?.items?.find(i=>i.type==='cauldron'),shelves=foodShelves(st);shelves.sort((a,b)=>(b.deck===pot?.deck)-(a.deck===pot?.deck));for(const sh of shelves){const site=foodShelfSite(st,m,sh);if(site)return site;}return null;},
   deposit:(st,_m,c,site)=>{if(!['brambory','maso','korinky'].includes(c?.item)||!Number.isSafeInteger(c.count)||c.count<1||!foodShelves(st).some(q=>q.id===site.id&&(q.id==='shelf2'&&st.d2.martaHome?st.d2.martaHome.level:BL.decks[q.deck].level)===site.level))return false;const stores=st.d2.store||(st.d2.store={}),box=stores[site.id]||(stores[site.id]={}),n=box[c.item]??0;if(!Number.isSafeInteger(n)||n<0||!Number.isSafeInteger(n+c.count))return false;box[c.item]=n+c.count;return true;}};
 }
 // A portion exists only in a built, reachable shelf; no inventory is conjured.
 const mealSeats=new WeakMap();
 const mealItems=['pecene','korinky','maso'];
 const mealCount=box=>mealItems.reduce((n,k)=>n+(Number.isSafeInteger(box?.[k])&&box[k]>0?box[k]:0),0);
 function mealShelves(){return foodShelves(s).filter(q=>mealCount(s.d2.store?.[q.id])>0);}
 function mealStock(){return mealShelves().reduce((n,q)=>n+mealCount(s.d2.store[q.id]),0);}
 function mealContext(m){let serving=null;return {
  bowl:()=>{for(const sh of mealShelves()){const site=foodShelfSite(s,m,sh);if(site){serving=sh.id;return site;}}return null;},
  move:memberWorkMove,
  takeBowl:()=>{const box=s.d2.store?.[serving],item=mealItems.find(k=>Number.isSafeInteger(box?.[k])&&box[k]>0);if(!item||!Com.foodServe(s,m.id))return false;box[item]--;return true;},
  table:()=>{const occupied=new Set([s.d2.marta,...Com.ensure(s).members].filter(x=>x!==m&&x.meal&&['table','eat'].includes(x.meal.phase)).map(x=>mealSeats.get(x)?.id).filter(Boolean));let chosen=mealSeats.get(m);
   const chairs=C.furnitureView(s,'workshop').filter(v=>v.type==='chair'),tables=C.furnitureView(s,'workshop').filter(v=>v.type==='table');
   if(chosen&&!chairs.some(v=>v.id===chosen.id))chosen=null;
   if(!chosen)for(const chair of chairs){if(occupied.has(chair.id)||!tables.some(t=>Math.hypot(t.x-chair.x,t.z-chair.z)<2.5))continue;const at=memberHaulStand(m,{x:chair.x,z:chair.z,y:chair.y||BL.decks.workshop.y,level:1});if(at){chosen={id:chair.id,at,level:1};mealSeats.set(m,chosen);break;}}
   return chosen||null;},
  onEaten:(_m,standing)=>{mealSeats.delete(m);if(standing){const c=Com.ensure(s);c.foodMood ||= {};c.foodMood[m.id]=Math.max(0,Com.moodOf(s,m.id)-5);}},
 };}
 // Nábytek může rozdělit palubu tak, že k regálu nevede cesta: po 8 s čekání na stejném patře porci podají ostatní (jí se vestoje).
 function mealPassed(m,dt){const sh=!m.link&&mealShelves().find(q=>(q.id==='shelf2'&&s.d2.martaHome?s.d2.martaHome.level:BL.decks[q.deck].level)===m.level);if(!sh)return false;
  m.meal.wait=(m.meal.wait||0)+dt;if(m.meal.wait<8)return true; // běžná chůze trvá do 3 s; čeká na místě, jinak by odešel domů a čekání nikdy nedoběhlo
  const box=s.d2.store[sh.id],item=mealItems.find(k=>box[k]>0);
  if(!item||!Com.foodServe(s,m.id))return false;box[item]--;Object.assign(m.meal,{phase:'eat',carrying:true,standing:true,t:0,wait:0});
  say2(m.id==='marta'?'Marta':Com.byId(m.id).name,'Přes nábytek se k regálu nedostanu. Podejte mi to, prosím. A nechte tu uličku.',7000);return true;}
 // Volná místa paluby rozdělí na souvislé části; vrátí nejbližší bod části u regálu, jinak té největší.
 function openSpot(here,dk,boxes,trees){const N=window.NpcIdle,[l,b,r,f]=dk.rect,S=.2,ok=(p,q)=>N.safePath(p,q,dk.rect,boxes,trees),pts=[];
  for(let x=l+.24;x<=r-.24;x+=S)for(let z=b+.24;z<=f-.24;z+=S)if(ok([x,z],[x,z]))pts.push([x,z]);
  const shelves=foodShelves(s).filter(q=>q.deck===dk.id).map(q=>q.kind==='fixed'?q.at:(v=>v&&[v.x,v.z])(C.furnitureView(s,dk.id).find(v=>v.id===q.id))).filter(Boolean),left=new Set(pts);let best=null;
  while(left.size){const part=[],todo=[left.values().next().value];left.delete(todo[0]);while(todo.length){const p=todo.pop();part.push(p);for(const q of [...left])if(Math.hypot(p[0]-q[0],p[1]-q[1])<S*1.5&&ok(p,q)){left.delete(q);todo.push(q);}}
   const score=part.length+(part.some(p=>shelves.some(h=>Math.hypot(p[0]-h[0],p[1]-h[1])<1.3))?1e4:0);if(!best||score>best.score)best={score,part};}
  return best&&best.part.sort((p,q)=>Math.hypot(p[0]-here[0],p[1]-here[1])-Math.hypot(q[0]-here[0],q[1]-here[1]))[0];}
 function updateMeal(m,dt){if(m===s.d2.marta)m.id='marta';if(!window.NpcMeal||!Com||atNight()||s.day<Com.FIRST_DAY||s.d2dead||m.pose==='sleep'||Array.isArray(m.idleWake)||m.bridge||m.bridgeVisit||m.haul||m.carry||s.d2.foodWork?.[m.id]?.cargo||s.d2.job?.actor===m.id||(m.id==='marta'&&(s.d2.talking||m.carryBed||m.tour))||(dlgState&&dlgState.id===m.id))return false;
  const c=Com.ensure(s);if(c.foodServed?.[m.id]===s.day&&!m.meal?.carrying)return false;
  if(!m.meal||m.meal.phase==='done'){if(!mealStock())return false;NpcMeal.start(m);}
  if(m.meal.phase==='bowl'&&!mealStock())return false;
  m.pose='idle';m.moving=false;let active=NpcMeal.step(m,mealContext(m),dt);if(m.meal.phase==='bowl'&&mealPassed(m,dt))active=true;if(m.meal.phase==='eat'){m.pose=m.meal.standing?'idle':'sit';m.moving=false;}return active;}
 // ----- role (roles.js): kuchař u ohně a zahradník u záhonku dopoledne, hlídka v noci u žebříku; jen poloha a gesto, zásoby mění ráno Roles.morning -----
 const roleSpots=new WeakMap();
 function roleSpot(m,role){const i=Com.ensure(s).members.filter(x=>Roles.active(s,x.id)===role).indexOf(m);
  if(role==='hlidka'){const at=memberHaulStand(m,{x:TOP[0]+.75-i*.6,y:H1,z:TOP[2]-.1,level:1});return at&&{at,level:1,look:[points.climb[0],points.climb[2]+6]};}
  if(role==='zahrada'){const g=C.gardenPlace(s);return s.d2.garden&&{at:[g.site[0]+i*.25,g.site[1],g.site[2]],level:g.level,look:[g.at[0],g.at[2]??g.at[1]]};}
  if(!s.d2.firePit)return null;const x=veraWorkContext(m),at=i?memberHaulStand(m,{x:x.fire[0]-.7*i,y:x.fire[1],z:x.fire[2],level:x.level}):x.fireStand();return at&&{at,level:x.level,look:[x.fire[0],x.fire[2]]};}
 function roleWork(m,dt){const role=window.Roles&&Roles.active(s,m.id),f=s.d2.clock/C.dayLength(s.day,fast),stop=()=>{if(roleSpots.delete(m)){m.pose='idle';m.chore=null;m.idleTarget=null;}return false;};
  if(!(role==='hlidka'?C.isNight(s):(role==='kuchyne'||role==='zahrada')&&C.isDay(s)&&f>.06&&f<.4)||s.d2dead||m.pose==='sleep'||Array.isArray(m.idleWake)||m.bridge||m.bridgeVisit||(dlgState&&dlgState.id===m.id))return stop();
  let q=roleSpots.get(m);if(!q||q.role!==role||q.day!==s.day)roleSpots.set(m,q={role,day:s.day,spot:roleSpot(m,role)||null,wait:0,t:0});
  if(q.wait>0){q.wait-=dt;if(q.wait<=0)q.spot=roleSpot(m,role)||null;return false;}
  const r=q.spot?memberWorkMove(m,q.spot.at,q.spot.level,dt):'fail';if(r==='fail'){q.wait=6;return false;}
  if(r!=='arrived'){m.pose='idle';return true;}
  q.t+=dt;m.moving=false;m.heading=Math.atan2(q.spot.look[0]-m.x,q.spot.look[1]-m.z);m.pose=role==='hlidka'?'idle':'work';m.chore=role==='hlidka'?'watch':'hands';m.chorePhase=(q.t%8)/8;return true;}
 function memberUpdate(m,dt){
  const d=s.d2;m.gestureTime=Math.max(0,(m.gestureTime||0)-dt);m.chore=null;
  if((m.bridge||m.bridgeVisit)&&window.NpcBridgeVisit){m.bridgeTick=(m.bridgeTick||0)+dt;if(m.bridgeTick<.1)return;const step=m.bridgeTick;m.bridgeTick=0;if(NpcBridgeVisit.tick(s,m,memberBridgeContext(m),step))return;}
  if(dlgState&&dlgState.id===m.id&&dlgState.mode==='member'&&m.level===s.level&&!m.link&&dist2(m,s)<3.2){m.heading=Math.atan2(s.x-m.x,s.z-m.z);m.moving=false;m.pose='idle';return;}
  const bv=bedView(m);if(!bv){if(m.link||TreeDecks.isLevel(m.level)){martaGo(m,TOP,1,dt);return;}m.moving=false;m.pose='idle';return;}
  const lvl=bv.deck.level,[l,b,r,f]=bv.deck.rect;
  // Skutečná práce (Jirka): ve dne sejde pro klády, v noci/večer se vrací; pohyb po zemi plánuje memberWorkMove. Spící/budící se člen se nechá doběhnout běžnou větví.
  if(updateMeal(m,dt))return;
  const foodAssigned=!!d.foodWork?.[m.id]?.job;
  if(foodAssigned&&m.pose!=='sleep'&&!Array.isArray(m.idleWake)&&FoodWork.step(s,m,foodWorkContext(m),dt))return;
  if(!foodAssigned&&window.VeraCook&&m.id==='vera'&&((!C.isDay(s))||(m.pose!=='sleep'&&!Array.isArray(m.idleWake)))){if(VeraCook.step(s,m,veraWorkContext(m),dt))return;}
  if(!foodAssigned&&window.MemberWork&&(Roles.active(s,m.id)==='drevo'||MemberWork.busy(m))&&m.pose!=='sleep'&&!Array.isArray(m.idleWake)){const wc=memberWorkContext(m);if(MemberWork.available(s,m,wc))C.setHauler(true);if(MemberWork.step(s,m,wc,dt))return;}
  if(!foodAssigned&&roleWork(m,dt))return;
  if(atNight()){const v=bv.view;if(bv.deck.treeHousing&&m.level===lvl&&!m.link&&m.pose!=='sleep'&&m.bunkEntry!==v.id){
    if(martaGo(m,v.site,lvl,dt))m.bunkEntry=v.id;return;}
   if(martaGo(m,[v.x,v.y,v.z],lvl,dt)){m.pose='sleep';m.moving=false;m.heading=v.rot%2?Math.PI/2:0;m.bedY=bv.slot.slot?1.1:.45;}else m.pose='idle';return;}
  delete m.bunkEntry;const site=bv.view.site,tx=Math.max(l+.3,Math.min(r-.3,site[0]+(bv.slot.slot?.28:-.28))),tz=Math.max(b+.3,Math.min(f-.3,site[2]));
  // Nejdřív dojde na své patro; volná chůze nikdy neobchází pracovní ani noční priority.
  if(m.level!==lvl||m.link){m.idleTarget=null;martaGo(m,[tx,bv.view.y,tz],lvl,dt);return;}
  const boxes=memberObstacles(bv.deck);
  const trees=bv.deck.supports||solid.filter(o=>(o.lv||0)===lvl&&(!o.need||d[o.need])&&(!o.roof||d.roofs?.[o.roof]));
  const N=window.NpcIdle,here=[m.x,m.z],safe=p=>N&&N.safePath(here,p,bv.deck.rect,boxes,trees);
  // Záchrana: člen už stojí v rezervě/uvnitř překážky (přesunutý nábytek, načtená hra). Smí opustit jen překážky, ve kterých stojí (NpcIdle.escape), jinak stojí; po uvolnění platí vše.
  if(N&&N.escape&&m.pose!=='sleep'&&!Array.isArray(m.idleWake)&&!N.safePath(here,here,bv.deck.rect,boxes,trees)){m.idleTarget=null;m.pose='idle';const e=N.escape(here,bv.deck.rect,boxes,trees);if(e){const dx=e.to[0]-m.x,dz=e.to[1]-m.z,dd=Math.hypot(dx,dz),st=Math.min(dd,(fast?2.45:1.2)*dt);if(dd>1e-6){m.x+=dx/dd*st;m.z+=dz/dd*st;m.heading=Math.atan2(dx,dz);m.moving=true;}else m.moving=false;}else m.moving=false;return;}
  if(window.NpcBridgeVisit){m.bridgeDelay=(m.bridgeDelay??(15+(m.idleIndex||0)%7))-dt;if(m.bridgeDelay<=0&&NpcBridgeVisit.tick(s,m,memberBridgeContext(m),dt))return;}
  // Spánek končí uvnitř vlastní palandy. Povol jen odchod z ní; všechny ostatní překážky a cílový bod stále kontroluj.
  if(m.pose==='sleep'){m.idleWake=[];m.idleWakeRetry=0;m.idleWakeFails=0;delete m.idleClimb;m.idleTarget=null;}
  // Odříznutá postel: po třech marných pokusech přeleze pelest na volné místo (jinak by vstával navždy a nejedl ani nepracoval).
  if(m.idleClimb){m.pose='idle';if(moveToward(m,[m.idleClimb[0],bv.view.y,m.idleClimb[1]],dt,fast?2.45:1.2)){delete m.idleClimb;delete m.idleWake;m.idleWakeFails=0;}return;}
  // Palanda může být blízko další překážky: běžná cesta začíná uvnitř její bezpečnostní rezervy a nikdy neprojde. Bezpečná záchrana umí opustit všechny počáteční překážky bez průchodu novou.
  if(Array.isArray(m.idleWake)&&N?.escape&&!safe(here)&&N.escape(here,bv.deck.rect,boxes,trees)){delete m.idleWake;m.pose='idle';m.moving=false;return;}
  if(Array.isArray(m.idleWake)&&N){if(safe(here))delete m.idleWake;else{const other=memberObstacles(bv.deck,bv.view.id),valid=p=>p&&N.safePath(p,p,bv.deck.rect,boxes,trees)&&N.safePath(here,p,bv.deck.rect,other,trees);let target=m.idleWake.length===2?m.idleWake:null;
   if(!valid(target)){if((m.idleWakeRetry||0)>0){m.idleWakeRetry=Math.max(0,m.idleWakeRetry-dt);m.moving=false;m.pose='idle';return;}const pts=[[bv.view.site[0],bv.view.site[2]]];for(let x=l+.25;x<=r-.25;x+=.25)for(let z=b+.25;z<=f-.25;z+=.25)pts.push([x,z]);pts.sort((a,b)=>Math.hypot(a[0]-m.x,a[1]-m.z)-Math.hypot(b[0]-m.x,b[1]-m.z));target=pts.find(valid)||null;m.idleWake=target||[];if(!target){m.idleWakeRetry=1;m.idleWakeFails=(m.idleWakeFails||0)+1;if(m.idleWakeFails>=3){const out=openSpot(here,bv.deck,boxes,trees);if(out){m.idleClimb=out;return;}}}}
   if(target)moveToward(m,[target[0],bv.view.y,target[1]],dt,fast?2.45:1.2);else m.moving=false;m.pose='idle';return;}}
  if(m.idleTarget&&!safe(m.idleTarget))m.idleTarget=null;
  if(!m.idleTarget){const pts=[];for(let x=l+.4;x<=r-.4;x+=.5)for(let z=b+.4;z<=f-.4;z+=.5)if(Math.hypot(x-m.x,z-m.z)>.65)pts.push([x,z]);
   m.idleTarget=N?.choose(here,pts,bv.deck.rect,boxes,trees,m.idleIndex||0)||null;m.idleIndex=(m.idleIndex||0)+7;m.idleWait=0;}
  if(!m.idleTarget){m.moving=false;m.pose='idle';return;}
  if(moveToward(m,[m.idleTarget[0],bv.view.y,m.idleTarget[1]],dt,fast?2.45:1.2)){m.moving=false;m.pose='idle';m.idleWait=(m.idleWait||0)+dt;
   const names=['stretch','watch','hands','listen'];m.chore=names[(m.idleIndex||0)%names.length];m.chorePhase=Math.min(1,m.idleWait/6);if(m.idleWait>=6){m.idleTarget=null;m.chore=null;}}
  else{m.pose='idle';m.idleWait=0;}
 }
 function updateCommunity(dt){
  const d=s.d2;if(!Com||!d||s.day<2||s.d2dead)return;const c=Com.ensure(s);if(!atNight()&&s.day>=Com.FIRST_DAY)for(const id of Com.foodReturn(s,mealStock()).returned)say2(id==='marta'?'Marta':Com.byId(id)?.name||id,'Jídlo je cítit až do lesa. Jestli je tu pro mě pořád místo, zůstanu.',7000);
  if(!c.visitor&&!atNight()&&Com.arrivalDue(s,fast)){const id=Com.pickNext(s);if(id&&Com.spawnVisitor(s,id,{x:comFrom[0],y:0,z:comFrom[2]}).ok){
   say2(d.marta.here?'Marta':'Ty',d.marta.here?'Někdo se motá dole u žebříku. Jde sem sám. Nedělá nic zlého… zatím.':'Dole u žebříku stojí cizí člověk. Sám.',7500);}}
  const v=c.visitor;
  if(v){if(v.stage==='arriving'){if(moveToward(v,comWait,dt,comSpeed())){v.stage='waiting';v.moving=false;}}
   else{v.moving=false;if(!s.level&&dist2(v,s)<7)v.heading=Math.atan2(s.x-v.x,s.z-v.z);}}
  C.setHauler(false); // Marta počká s instalací jen na pomocníka, který je právě dostupný (nastaví ho memberUpdate)
  for(const m of c.members)memberUpdate(m,dt);
  for(let i=leavers.length-1;i>=0;i--){const L=leavers[i];if(moveToward(L,comFrom,dt,comSpeed())||(L.t+=dt)>40)leavers.splice(i,1);}
  if(dlgState?.mode==='depot'&&!C.isDay(s))closeDialog();
  if(dlgState&&dlgState.mode!=='result'){const e=dlgState.mode==='visitor'?c.visitor:dlgState.mode==='member'?c.members.find(m=>m.id===dlgState.id):dlgState.pos;
   const far=dlgState.mode==='bed'?(s.level!==dlgState.level||Math.hypot(s.x-dlgState.pos[0],s.z-dlgState.pos[2])>2.2):!e||e.level!==s.level||dist2(e,s)>3.6||(dlgState.mode==='visitor'&&atNight());
   if(far||s.climbing||s.upperClimb||s.bridgeWalk||(dlgState.mode==='trade'&&!Trader.present(s)))closeDialog();}
  // seznam postav pro scénu
  const list=[],ent=(key,m,extra={})=>list.push({key,id:m.id,look:Com.byId(m.id).look,x:m.x,y:m.y,z:m.z,heading:m.heading||0,moving:!!m.moving,climbing:m.climbing||0,climbPhase:m.climbPhase||0,pose:m.pose||'idle',meal:m.meal,carry:m.carry||0,haul:m.haul?1:0,chore:m.chore,chorePhase:m.chorePhase,gesture:m.gesture,gestureTime:m.gestureTime||0,level:m.level||0,bedY:m.bedY,talking:!!(dlgState&&dlgState.id===m.id&&(dlgState.mode==='member'||dlgState.mode==='visitor')),...extra});
  if(v)ent('v:'+v.id,v);for(const m of c.members)ent('m:'+m.id,m);for(const L of leavers)ent('l:'+L.id,L);
  if(window.Trader&&Trader.present(s)){const [x,y,z]=Trader.POS,close=!s.level&&Math.hypot(s.x-x,s.z-z)<2.6; // obchodník není obyvatel: jen postava ve scéně, bez kolize
   list.push({key:'t:obchodnik',id:'obchodnik',look:Trader.LOOK,pack:true,x,y,z,heading:close?Math.atan2(s.x-x,s.z-z):Math.atan2(points.climb[0]-x,points.climb[2]-z),level:0,pose:'idle'});}
  if(list.length||peopleSent){art.setPeople&&art.setPeople(list);peopleSent=list.length>0;}
 }
 let peopleSent=false;
 // ----- nenápadné bubliny mezi existujícími postavami (npc-chat.js): jen zobrazení, nic nezamyká a neukládá se -----
 const chat=window.NpcChat?NpcChat.fresh():null;let chatShown=[];
 const chatActors=()=>{const d=s.d2,out=[],m=d.marta;
  if(m?.here&&Number.isFinite(m.x)&&(m.level>0||d.deck2))out.push({id:'marta',name:'Marta',x:m.x,y:m.y||0,z:m.z,level:m.level||0,pose:m.pose,moving:!!m.moving,climbing:m.climbing||m.carryBed||m.tour,link:m.link,
   busy:!!d.job||['work','saw','bedwork'].includes(m.pose)||!!C.martaProject(s)});
  for(const x of Com?.ensure(s)?.members||[]){const k=Com.byId(x.id);if(!k||!Number.isFinite(x.x))continue;
   out.push({id:x.id,name:k.name,x:x.x,y:x.y||0,z:x.z,level:x.level||0,pose:x.pose,moving:!!x.moving,climbing:x.climbing,link:x.link,busy:!!x.haul||(x.carry|0)>0||!!(x.work&&x.work.ph&&x.work.ph!=='idle')||!!x.bridgeVisit||!!x.veraWork});}
  return out;};
 const chatCtx=()=>({day:C.isDay(s)&&!atNight(),night:atNight(),late:(s.d2.clock||0)>C.dayLength(s.day,fast)*.7,rainSoon:C.rainyNight(s.day),martaWorking:!!s.d2.job||!!s.d2.queue.length,members:(Com?.ensure(s)?.members||[]).length,
  dead:!!s.d2dead,dialog:!!(dlgState||s.d2.talking||s.d2.shelfOpen||s.climbing||s.upperClimb||s.bridgeWalk),editor:!!(designerDeck||wireEdit||beamEdit||floorEdit||spanEdit||ropeEdit||tdEdit),paused:!panel.hidden,
  player:{x:s.x,y:s.y||0,z:s.z,level:s.level||0}});
 function updateChat(dt){if(!chat||!s.d2||s.day<2){chatShown=[];return;}try{chatShown=NpcChat.step(chat,chatActors(),chatCtx(),dt);}catch(e){chatShown=[];console.warn('NpcChat selhalo',e);}}
 // ----- dialogový panel (text + explicitní volby) -----
 const dlg=document.createElement('section');dlg.id='community-dialog';dlg.hidden=true;dlg.setAttribute('role','dialog');dlg.setAttribute('aria-label','Rozhovor s přeživším');document.body.append(dlg);
 let dlgState=null;
 const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
 const comLine=st=>`Komunita ${st.count} / ${st.capacity||'–'} (nejvýš ${st.max}) · volná lůžka: ${st.free}`;
 function skillList(k){const ul=el('ul',null,'cd-skills');for(const sk of k.skills){const li=el('li');li.append(el('b',sk.label),document.createTextNode(' – '+sk.text+' '),el('em',sk.status==='active'?'(funguje)':'(budoucí, zatím bez účinku)',sk.status==='active'?'on':'future'));ul.append(li);}return ul;}
 function head(k){const h=el('h2',k.name);h.append(el('small',` ${k.age} let · ${k.role}`));return h;}
 function btn(label,fn,disabled){const b=el('button',label);b.type='button';b.disabled=!!disabled;b.addEventListener('click',fn);return b;}
 function closeDialog(){dlgState=null;dlg.hidden=true;dlg.replaceChildren();}
 const WITH={jirka:'s Jirkou',vera:'s Věrou',hruby:'s doktorem Hrubým',bohous:'s Bohoušem',ruzena:'s Růženou',ota:'s Otou',lenka:'s Lenkou',tomas:'s Tomášem',kaja:'s Kájou'},withName=id=>WITH[id]||`s: ${Com.byId(id).name}`; // instrumentál do tlačítek
 function openDialog(st){dlgState=st;clear();renderDialog();}
 function renderDialog(){const c=Com.ensure(s),st=dlgState;if(!st)return;const kids=[],acts=el('div',null,'cd-actions');dlg.dataset.mode=st.mode;
  if(st.mode==='visitor'){const v=c.visitor,k=v&&Com.byId(v.id);if(!k){closeDialog();return;}v.met=true;const stt=Com.status(s),can=Com.canAdmit(s),back=c.declined[k.id]!=null;
   kids.push(head(k),el('p',`„${back?k.lines.back+' ':''}${k.intro}“`,'cd-say'),el('p','Osobnost: '+k.personality,'cd-trait'),skillList(k),el('p',comLine(stt),'cd-status'));
   if(!can.ok)kids.push(el('p','Teď přijmout nejde: '+can.reason,'cd-why'));
   acts.append(btn('Povolit vstup',()=>{const r=Com.admit(s,k.id);if(!r.ok){renderDialog();return;}const slot=Com.bedSlots(s).find(b=>b.id===r.bed);const m=Com.ensure(s).members.find(x=>x.id===k.id);m.gestureTime=2;m.gesture='nod';
    dlgState={mode:'result',text:`${k.lines.admit}\n\n${k.name} jde nahoru na své lůžko (${slotText(slot)}).`,title:k.name+' je s vámi'};renderDialog();say2('Ty',`${k.name} je v komunitě. ${comLine(Com.status(s))}.`,5200);},!can.ok),
    btn('Promiň, nemáme místo',()=>{const v2=c.visitor;if(v2)leavers.push({...v2,key:'l',moving:true,t:0,stage:undefined});Com.decline(s,k.id);
    dlgState={mode:'result',text:k.lines.refuse+'\n\n'+k.name+' odchází do lesa. Může se časem vrátit.',title:k.name+' odchází'};renderDialog();},false),btn('Ještě se rozmyslím',closeDialog));}
  else if(st.mode==='member'){const m=c.members.find(x=>x.id===st.id),k=m&&Com.byId(m.id);if(!k){closeDialog();return;}const bv=bedView(m);
   kids.push(head(k),el('p','Osobnost: '+k.personality,'cd-trait'),skillList(k),el('p',bv?`Spí: ${slotText(bv.slot)}.`:'Zatím nemá lůžko.','cd-status'),el('p',comLine(Com.status(s)),'cd-status'));if(window.Depot?.sick(s,m.id))kids.push(el('p','Stůně a odpočívá. Do práce se vrátí, až se uzdraví.','cd-why'));
   if(m.id!=='kaja'&&window.FoodWork){const w=s.d2.foodWork?.[m.id];kids.push(el('p',`Práce: ${w?.job==='gather'?'sběr kořínků a sklizeň brambor':w?.job==='hunt'?'lov':window.Roles?Roles.ROLES[Roles.roleOf(s,m.id)].toLowerCase()+' (mění se v panelu Osada)':'běžná práce'}${w?.cargo?' · nese jídlo do regálu':''}. Každý zdroj lze využít jednou denně.`,'cd-status'));
    for(const [label,job] of [['Sbírat kořínky a sklízet brambory','gather'],['Lovit','hunt'],['Běžná práce',null]])acts.append(btn(label,()=>{const result=FoodWork.assign(s,m.id,job);if(!result.ok)dlgState.note='Nejdřív musí donést jídlo do regálu.';renderDialog();}));if(st.note)kids.push(el('p',st.note,'cd-why'));}
   const free=Com.freeBeds(s);if(free.length)acts.append(btn('Přiřadit jiné lůžko',()=>{dlgState={mode:'assign',id:m.id};renderDialog();}));
   acts.append(btn('Zavřít',closeDialog));}
  else if(st.mode==='assign'){const m=c.members.find(x=>x.id===st.id),k=m&&Com.byId(m.id);if(!k){closeDialog();return;}
   kids.push(el('h2','Lůžko pro: '+k.name),el('p','Vyber volné lůžko. Ostatní zůstávají, jak jsou.','cd-trait'));
   for(const sl of Com.freeBeds(s))acts.append(btn(`${slotText(sl)}`,()=>{const r=Com.assignBed(s,sl.id,k.id);dlgState={mode:'result',title:k.name,text:r.ok?`${k.name} se přestěhuje na jiné lůžko (${slotText(sl)}).`:r.reason};renderDialog();}));
   acts.append(btn('Zpět',()=>{dlgState={mode:'member',id:m.id};renderDialog();}));}
  else if(st.mode==='bed'){const it=(s.d2.furnishing?.items||[]).find(i=>i.id===st.item);if(!it){closeDialog();return;}
   kids.push(el('h2','Palanda'),el('p',C.deckFor(s,it.deck).name+' · dvě lůžka','cd-trait'));
   for(const sl of Com.bedSlots(s).filter(b=>b.item===it.id)){const h=Com.holder(s,sl.id);kids.push(el('p',`${sl.slot?'Horní':'Dolní'} lůžko: ${h?Com.byId(h.id).name:'volné'}`,'cd-status'));
    if(h&&TreeDecks.isLevel(s.level))acts.append(btn(`Uvolnit ${sl.slot?'horní':'dolní'} lůžko`,()=>{Com.assignBed(s,sl.id,null);dlgState={...st,note:'Lůžko je volné.'};renderDialog();}));
    if(!h)for(const m of c.members.filter(m=>m.bed!==sl.id))acts.append(btn(`Přiřadit sem: ${Com.byId(m.id).name} (${sl.slot?'horní':'dolní'})`,()=>{const r=Com.assignBed(s,sl.id,m.id);dlgState={...st,note:r.ok?`${Com.byId(m.id).name} spí tady.`:r.reason};renderDialog();}));}
   if(st.note)kids.push(el('p',st.note,'cd-why'));kids.push(el('p',comLine(Com.status(s)),'cd-status'),el('p',Com.status(s).hint,'cd-trait'));acts.append(btn('Zavřít',closeDialog));}
  else if(st.mode==='voice'){const f=window.Voice?.focus(s);if(!f){closeDialog();return;}
   kids.push(el('h2','Odkud mluví třetí hlas?'),el('p','Tři antény, tři stopy. Vyber místo, na které sedí všechny.','cd-trait'));if(f.help)kids.push(el('p',f.help,'cd-say'));
   f.clues.forEach((c,i)=>kids.push(el('p',`${i+1}. ${c.text}`,c.ok?'cd-say':'cd-trait')));
   for(const p of f.places)acts.append(btn(`${p.name}: ${p.text}${p.wrong?' (tam ne)':''}`,()=>{const r=Voice.apply(s,'focus',p.id),ep=r.hit?Voice.epilogue(s):null;if(ep)s.d2.voice.seen=true;
    dlgState={mode:'result',title:ep?ep.title:'Šum',text:(r.ok?r.text:r.reason)+(ep?'\n\n'+ep.text:'')};renderDialog();},p.wrong));
   acts.append(btn('Ještě poslouchat',closeDialog));}
  else if(st.mode==='depot'){const v=window.Depot?.view(s);if(!v){closeDialog();return;}
   kids.push(el('h2',v.title),...v.text.map(t=>el('p',t,'cd-say')));if(st.note)kids.push(el('p',st.note,'cd-why'));
   for(const c of v.choices)acts.append(btn(c.label+(c.reason?` (${c.reason})`:''),()=>{const r=Depot.choose(s,c.id);dlgState=r.end?{mode:'result',title:r.title,text:r.text}:{...st,note:r.ok?r.text:r.reason};renderDialog();},!c.ok));
   if(!s.d2.depot.trip)acts.append(btn('Ještě ne',closeDialog));}
  else if(st.mode==='trade'){kids.push(...tradeView(st));acts.append(btn('Zavřít',closeDialog));}
  else{kids.push(el('h2',st.title||''));for(const para of String(st.text||'').split('\n\n'))kids.push(el('p',para,'cd-say'));kids.push(el('p',comLine(Com.status(s)),'cd-status'));acts.append(btn('Zavřít',closeDialog));}
  dlg.setAttribute('aria-label',st.mode==='trade'?'Obchod s pocestným':'Rozhovor s přeživším');dlg.hidden=false;dlg.replaceChildren(...kids,acts);}
 // ----- pocestný obchodník (trader.js) v témže panelu -----
 function tradeView(st){const out=[el('h2','Pocestný obchodník'),el('p','Do setmění. Vrátí se za tři dny.','cd-trait')],N=Trader.NAMES;
  for(const o of Trader.status(s).offers){const row=el('div',null,'tr-row'),text=el('div'),b=btn('Vyměnit',()=>{const r=Trader.apply(s,o.id);st.note=r.ok?`Máš: ${N[o.get].toLowerCase()} +${o.getN}.`:r.reason;renderDialog();(dlg.querySelector(`[data-offer="${o.id}"]:not(:disabled)`)||dlg.querySelector('.cd-actions button')).focus();},!o.ok);
   b.dataset.offer=o.id;b.setAttribute('aria-label',`Vyměnit: ${o.giveN} ${N[o.give]} za ${o.getN} ${N[o.get]}`);
   text.append(el('b',`${N[o.give]} ${o.giveN} → ${N[o.get]} ${o.getN}`),el('small',`máš ${o.have} · dnes zbývá ${o.left}/${o.limit}`));if(!o.ok)text.append(el('small',o.reason,'cd-why'));row.append(text,b);out.push(row);}
  if(st.note){const n=el('p',st.note,'cd-status');n.setAttribute('role','status');out.push(n);}return out;}
 addEventListener('keydown',e=>{if(e.code==='Escape'&&dlgState?.mode==='trade'&&panel.hidden){e.preventDefault();e.stopPropagation();closeDialog();}},true);
 function communityActions(add){
  const c=Com.ensure(s),v=c.visitor;
  if(v&&v.stage==='waiting'&&!s.level&&dist2(v,s)<1.7)add(`Promluvit s přišedším: ${Com.byId(v.id).name}`,()=>openDialog({mode:'visitor',id:v.id}));
  if(window.Trader&&Trader.present(s)&&!s.level&&Math.hypot(s.x-Trader.POS[0],s.z-Trader.POS[2])<1.6)add('Obchodovat',()=>{openDialog({mode:'trade',pos:{x:Trader.POS[0],z:Trader.POS[2],level:0}});(dlg.querySelector('[data-offer]:not(:disabled)')||dlg.querySelector('.cd-actions button'))?.focus();});
  for(const m of c.members)if(m.pose!=='sleep'&&m.level===s.level&&!m.link&&!m.bridge&&!m.climbing&&dist2(m,s)<1.5)add(`Promluvit ${withName(m.id)}`,()=>openDialog({mode:'member',id:m.id}));
  for(const f of furnitureHere())if(f.type==='bed'&&near(f.site,.8))add('Palanda: kdo tu spí',()=>openDialog({mode:'bed',item:f.id,pos:[f.x,f.y,f.z],level:s.level}));
 }
 // ----- panel v jednotném menu: počet, kapacita, jak získat místo -----
 let comSig='',comPanel,comTitle,comBody,roleBox,roleSig='',roleNote='';
 // Práce lidí: výběr role a jedna věta, co dělá. Vlastní podpis, aby se otevřený výběr nepřekreslil při každé změně nálady jinde v panelu.
 function updateRoles(){if(!window.Roles)return;const list=Roles.status(s);roleBox.hidden=!list.length;const sig=JSON.stringify([list,roleNote]);if(sig===roleSig||!list.length)return;
  const focused=document.activeElement?.closest?.('#role-list')?document.activeElement.dataset.member:null;roleSig=sig;
  roleBox.replaceChildren(el('h4','Práce lidí'),...list.map(x=>{const row=el('div',null,'role-row'),label=el('label',x.name),sel=document.createElement('select');sel.id='role-'+x.id;sel.dataset.member=x.id;label.htmlFor=sel.id;
   if(x.job){const o=el('option',x.job==='hunt'?'Lov':'Sběr jídla');o.value='';o.disabled=true;sel.append(o);}
   for(const r of x.options){const o=el('option',r.name);o.value=r.id;sel.append(o);}sel.value=x.job?'':x.role;
   sel.addEventListener('change',()=>{const r=Roles.assign(s,x.id,sel.value);roleNote=r.ok?'':`${x.name}: ${r.reason}`;roleSig='';updateRoles();});
   row.append(label,sel,el('small',x.text));if(x.last)row.append(el('small',x.last,'role-last'));return row;}));
  if(roleNote){const n=el('p',roleNote,'cd-why');n.setAttribute('role','status');roleBox.append(n);}
  if(focused)$('role-'+focused)?.focus();}
 function updateCommunityMenu(){
  const d=s.d2,c=Com.ensure(s),on=!!(d.beds&&d.deck2&&s.day>=Com.FIRST_DAY)||c.members.length>0;comPanel.hidden=!on;if(!on)return;
  updateRoles();const st=Com.status(s),v=Com.overview(s),p=v.supplies,rows=[[comLine(st)],[st.hint],
   ['Hráč – skutečný stav',`Zdraví: ${v.player.zdravi===null?'–':Math.round(v.player.zdravi)+' %'} · sytost: ${v.player.sytost===null?'–':Math.round(v.player.sytost)+' %'}`],
   ['Věci u hráče',`Klády: ${p.klady} · prkna: ${p.prkna} · konzervy: ${p.konzervy} · brambory: ${p.brambory} · voda: ${p.voda}`],
   ['Jídlo komunity',`Dostupné porce v dosažitelných regálech: ${mealStock()}. Každý sní jednu denně. Uvaříš je sám, nebo někomu zadej Kuchyni. Tři dny hladu znamenají odchod.`]];
  if(v.marta)rows.push(['Marta',`Hladových dní: ${v.marta.hungryDays} · nálada: ${v.marta.mood} · ${v.marta.servedToday?'dnes jedla':'dnes ještě nejedla'}`]);
  if(c.visitor)rows.push([c.visitor.stage==='waiting'?`Čeká u žebříku: ${Com.byId(c.visitor.id).name}. Slez dolů a promluv si s ním.`:`Někdo přichází lesem: ${Com.byId(c.visitor.id).name}.`]);
  if(c.members.some(m=>m.id==='jirka'))rows.push([`Jirka a Marta: ${Com.relationship(s).label}`, 'Jejich přátelství se rozvíjí společnou prací se dřevem.']);
  for(const m of c.members){const k=Com.byId(m.id),bv=bedView(m),housing=v.members.find(x=>x.id===m.id);rows.push([`${k.name} – ${k.role}`,`${k.skills[0].label} ${k.skills[0].status==='active'?'(funguje)':'(budoucí)'} · ${bv?slotText(bv.slot)+(housing?.roofed?' · střecha stojí':' · bez střechy'):'bez lůžka'} · hladových dní: ${housing?.hungryDays||0} · nálada: ${housing?.mood??50} · ${housing?.servedToday?'dnes jedl/a':'dnes ještě nejedl/a'}${m.id==='vera'?' · '+(m.veraStatus||'Čeká na probuzení.'):''}`]);}
  const sig=JSON.stringify(rows);if(sig===comSig)return;comSig=sig;comTitle.textContent=`Komunita ${st.count} / ${st.capacity||'–'}`;
  comBody.replaceChildren(...rows.map(([a,b])=>{const p=el('p');if(!b)p.textContent=a;else{p.append(el('strong',a),document.createElement('br'),document.createTextNode(b));}return p;}));
 }
 function updateMarta(m,dt){
  if(!m.here)return;const P=plan.day2,d=s.d2;
  m.gestureTime=Math.max(0,(m.gestureTime||0)-dt);
  m.chore=null;
  if(d.talking){
   if(!atNight()&&!s.d2dead&&(!d.job||d.job.actor==='marta')&&near([m.x,m.y,m.z],1.35)){
    if(d.job?.actor!=='marta'){m.heading=Math.atan2(s.x-m.x,s.z-m.z);m.moving=false;m.pose='idle';return;}
   }else{
   d.talking=d.assigning=false;m.gestureTime=0;say2('Marta','');
   }
  }
  if(updateMeal(m,dt))return;
  if(m.level===0&&!m.link){
   if(m.up>0){m.up=Math.min(1,m.up+dt/(fast?.9:2));m.climbing=m.up;m.climbPhase=m.up;m.x=points.climb[0];m.y=m.up*H1;m.z=points.climb[2]+m.up*(TOP[2]-points.climb[2]);m.heading=Math.PI;m.moving=true;if(m.up>=1){m.level=1;m.climbing=0;m.y=H1;m.z=TOP[2];}}
   else if(moveToward(m,points.climb,dt,1.8))m.up=.001;
   return;}
  const home=d.martaHome,homeLevel=home?.level??2,homeBed=home?.bed||P.martaBed,bed=[-2.65,H1,-1.03];
  if(atNight()){if(martaGo(m,d.martaBedMoved?homeBed:bed,d.martaBedMoved?homeLevel:1,dt)){m.heading=0;m.pose='sleep';}return;}
  m.pose='idle';m.chore=null; // drobná činnost jen tehdy, když ji Marta opravdu dělá (větev idleChores ji nastaví znovu)
  if(m.tour){
   if(!martaGo(m,home?.landing||[-4.45,upper[1],-2.15],homeLevel,dt))return;
   if(m.tour===1){m.tour=2;m.tourTime=2.7;say2('Marta','Tady je slyšet vítr. Ne škrábání pod žebříkem. … Mám vlastní místo. Děkuju.',7800);}
   m.heading=-1.5;m.chore='rail';m.chorePhase=1-m.tourTime/2.7;m.tourTime-=dt;if(m.tourTime<=0)m.tour=0;return;
  }
  if(d.job?.actor==='marta'){m.moving=false;m.pose='work';return;}
  if(d.deck2&&d.beds&&!d.martaBedMoved){
   if(!m.carryBed){if(martaGo(m,P.martaPickup,1,dt)){m.carryBed=true;say2('Marta','Postel si vezmu nahoru. Tady bude víc místa na práci.',5600);}return;}
   if(martaGo(m,homeBed,homeLevel,dt)){m.carryBed=false;d.martaBedMoved=true;}return;
  }
  const build=C.martaProject(s);
  if(build){const p=sites[build],level=lvOf(p);
   const pos=level===home?.level?p:[p[0]+(level===2?.24:0),p[1],p[2]+(level===2?.2:.48)];
   if(martaGo(m,pos,level,dt)&&C.beginMarta(s,build)){m.heading=Math.atan2(p[0]-m.x,p[2]-m.z);m.pose='work';d.job.site=p;say2('Marta',build==='install'?'Máš to hotové? Dobře, jdu to nainstalovat.':'Pustím se do toho: postavím '+C.martaNames[build]+'.',3800);}return;
  }
  if(m.link){martaGo(m,P.sawWork,1,dt);return;}
  if(d.saw&&C.canBuildBeds(s)){m.pose=martaGo(m,bed,1,dt)?'bedwork':'idle';return;}
  if(!d.saw||d.stock>0||!d.deck2){if(martaGo(m,P.sawWork,1,dt)){m.heading=Math.atan2(P.saw[0]-P.sawWork[0],P.saw[2]-P.sawWork[2]);m.pose=!d.saw?'work':d.stock?'saw':'idle';}return;}
  const [chore,x,z,heading]=idleChores[(m.idleIndex||0)%idleChores.length];
  if(!martaGo(m,home?.landing||[x,upper[1],z],homeLevel,dt))return;
  const duration=(fast?1.8:4.2)+(chore==='rest'?1:0);m.idleTime=(m.idleTime||0)+dt;
  m.heading=heading;m.chore=chore;m.chorePhase=m.idleTime/duration;
  if(m.idleTime>=duration){m.idleTime=0;m.idleIndex=(m.idleIndex||0)+1;}
 }
 // ---------- hrozby: krysy přes den, zombie v noci (jen na zemi, na žebřík nevylezou) ----------
 // Krysy vybíhají z lesa 10–13 m od hráče (v rámci světa) a zase do něj utíkají.
function lairNear(seed){const a=seed*2.399+s.time*.37;for(let k=0;k<8;k++){const r=10+((seed*7+k)%4),x=s.x+Math.cos(a+k*.8)*r,z=s.z+Math.sin(a+k*.8)*r;
  if(x>WORLD[0]+.5&&x<WORLD[2]-.5&&z>WORLD[1]+.5&&z<WORLD[3]-.5)return [x,z];}return [clamp(s.x+10,WORLD[0]+.5,WORLD[2]-.5),clamp(s.z+10,WORLD[1]+.5,WORLD[3]-.5)];}
 function hurt(n,why){if(s.d2dead)return;s.zdravi=Math.max(0,s.zdravi-n);s.hurt=.45;if(s.zdravi<=0){s.d2dead=fast?3:6;s.deathWhy=why;}}
 const onTrip=()=>dlgState?.mode==='depot'&&!!s.d2?.depot?.trip; // výprava do skladu: hráč je pryč z mapy, krysy ani klávesy na něj nemůžou
 function updateThreats(dt){
  const d=s.d2,onGround=!s.level&&!s.climbing&&!s.down&&!s.d2dead&&!onTrip();
  const night=atNight();
  // krysy: první se objeví, jakmile hráč nese první klády; max 2 naráz
  if(!night&&onGround){
   d.ratTimer-=dt;const alive=d.rats.filter(r=>!r.gone&&r.hp>0).length;
   if(d.ratTimer<=0&&alive<2&&onGround){d.ratTimer=fast?8:16;
    const e=lairNear(d.ratSeq+1);
    d.rats.push({id:++d.ratSeq,x:e[0],z:e[1],home:e,heading:0,hp:2,stun:0,kx:0,kz:0,bite:.6,dead:0,gone:false,flee:0,moving:false});
    if(!d.warned){d.warned=true;say2(d.marta.level?'Marta':'Ty',d.marta.level?'Za tebou! Ke žebříku, rychle!':'To je krysa? Málem jako pes. Klacek, nebo zpátky k žebříku.',5200);}}
  }
  for(const r of d.rats){
   if(r.gone)continue;
   if(r.dead){r.dead=Math.max(0,r.dead-dt);if(!r.dead)r.gone=true;continue;}
   if(r.kx||r.kz){r.x+=r.kx*dt;r.z+=r.kz*dt;r.kx*=Math.pow(.02,dt);r.kz*=Math.pow(.02,dt);if(Math.hypot(r.kx,r.kz)<.05)r.kx=r.kz=0;}
   if(r.stun>0){r.stun-=dt;r.moving=false;continue;}
   const dx=s.x-r.x,dz=s.z-r.z,dist=Math.hypot(dx,dz);
   if(night||!onGround||r.flee>0){ // hráč je nahoře: krysa chvíli čenichá pod žebříkem a pak zmizí v lese
    r.flee=(r.flee||0)+dt;const away=r.home||lairNear(r.id);
    if(r.flee<3){moveToward(r,[points.climb[0]+Math.sin(r.id)*1.2,0,points.climb[2]+1+Math.cos(r.id)*.6],dt,1.6);}
    else if(moveToward(r,[away[0],0,away[1]],dt,2.4))r.gone=true;
    if(onGround&&!night&&r.flee>1.5&&dist<6)r.flee=0;
    continue;}
   if(dist>.55){moveToward(r,[s.x,0,s.z],dt,2.7);r.bite=Math.min(r.bite,.35);}
   else{r.moving=false;r.heading=Math.atan2(dx,dz);r.bite-=dt;if(r.bite<=0){r.bite=1.2;hurt(10,'Krysy tě dostaly.');}}
  }
  d.rats=d.rats.filter(r=>!r.gone);
  // zombie: v noci vylezou z lesa, šourají se k hráči; pod plošinou jen čekají a sténají
  if(night&&!d.zombies.length)d.zombies=[[-7.5,8],[6.8,7.8],[8,2.4],[-6.8,3.6]].map(([x,z],i)=>({id:i,x,z,heading:0,moving:false,bite:1}));
  for(const z of d.zombies){
   if(onGround){const dist=Math.hypot(s.x-z.x,s.z-z.z);if(dist>.6){moveToward(z,[s.x,0,s.z],dt,1.05);}else{z.moving=false;z.bite-=dt;if(z.bite<=0){z.bite=1.2;hurt(25,'Zombie tě strhly k zemi.');}}}
   else{const a=z.id*1.57+.5,spot=[points.climb[0]+Math.cos(a)*1.4,0,Math.max(-.2,points.climb[2]+Math.sin(a)*1.1)];if(moveToward(z,spot,dt,.8))z.heading=Math.atan2(points.climb[0]-z.x,TOP[2]-z.z);}
  }
 }
 // Poloha ohniště, kozlíku a regálu podle s.d2.fixtures: pole P.fire/P.saw/P.sawWork a C.sites se mění na místě (drží je odkazem scéna i akce).
 function syncFixtures(){if(!s.d2)return;C.syncFixtures(s);for(const [k,id] of [['fire','fire'],['saw','saw'],['sawWork','sawWork']]){const p=C.fixturePos(s,id);P[k][0]=p[0];P[k][2]=p[1];}}
 function update2(dt){
  if(window.Floors&&(s.level===Floors.LEVEL||s.upperClimb?.wing===Floors.LEVEL)&&!Floors.active(s))Floors.migrate(s);
  if(window.TreeDecks&&((TreeDecks.isLevel(s.level)&&!TreeDecks.byLevel(s,s.level))||(TreeDecks.isLevel(s.upperClimb?.wing)&&!TreeDecks.byLevel(s,s.upperClimb.wing))))TreeDecks.migrate(s); // podlaha zmizela (poškozená data/lávka) → hráč zpět na palubu
  syncFixtures();s.time+=dt;s.moving=false;s.harvesting=false;const d=s.d2,P=plan.day2;
  if(d.gardenDeck&&!d.bridgeEast&&d.gardenHome!=='marta')d.bridgeEast=true;d.gardenDeck=!!d.bridgeEast; // pěstební plošina = lávka bridgeEast
  const playerJob=d.job&&!d.job.actor;
  s.hurt=Math.max(0,s.hurt-dt);s.swing=Math.max(0,s.swing-dt);s.working=playerJob?1:s.swing;
  if(s.d2dead){if(rollbackFailed)return;const left=Math.max(0,s.d2dead-dt);if(left)s.d2dead=left;else if(!resetDay2())rollbackFailed=true;return;}
  s.sytost=Math.max(0,s.sytost-(fast?C.HUNGER_RATE_FAST:C.HUNGER_RATE)*dt);
  if(s.sytost<=0){s.d2dead=fast?3:6;s.deathWhy='Umřel jsi hlady.';}
  if(s.level&&s.day>=2&&!atNight()&&s.zdravi<100)s.zdravi=Math.min(100,s.zdravi+dt*2*(window.Depot?.healRate(s)||1)); // nahoře se hojí
  if(s.nap){s.nap+=dt;if(s.nap>=3){s.nap=0;d.fatigue=Math.max(0,d.fatigue-.2);}}
  else if(C.isRest(s)||playerJob||onTrip()){}
  else if(s.ladderWalk){const dx=jx+Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft')),dz=jz+Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'));const [,wz]=art.cameraMovement?.(dx,dz)||[.786*dx+.618*dz,-.618*dx+.786*dz],old=s.y;UpperBuild.move(s,-wz*dt*1.25/Math.max(1,Math.hypot(dx,dz)));s.moving=Math.abs(s.y-old)>.0005;}
  else if(s.upperClimb){const c=s.upperClimb,w=wingOf(c.wing||2)||wings0[2],[a,b]=w.ladder,bridge=w.kind==='bridge';
   const dur=bridge?Math.max(1.1,Math.hypot(b[0]-a[0],b[2]-a[2])/1.7):Math.max(.68,Math.abs(b[1]-a[1])*.9);
   c.t=Math.min(1,c.t+dt/dur);const f=c.down?1-c.t:c.t;
   [s.x,s.y,s.z]=a.map((v,i)=>v+(b[i]-v)*f);if(bridge)s.y-=w.sag*Math.sin(Math.PI*f);
   s.heading=w.level===2?-Math.PI/2:Math.atan2((c.down?-1:1)*(b[0]-a[0]),(c.down?-1:1)*(b[2]-a[2]));s.moving=true;
   if(c.t>=1){s.level=c.down?(w.parent||1):w.level;s.upperClimb=null;}
  }
  else if(s.down){const f=Math.min(1,s.down+dt/1.6);s.down=f;s.climbing=Math.max(.001,1-f);s.x=points.climb[0];s.y=(1-f)*H1;s.z=points.climb[2]+(1-f)*(plan.front-.13-points.climb[2]);s.heading=Math.PI;s.moving=true;if(f===1){s.down=0;s.climbing=0;s.level=0;s.y=0;s.heading=0;}}
  else if(s.climbing){const f=Math.min(1,s.climbing+dt/1.94);s.climbing=f;s.y=f*H1;s.z=points.climb[2]+f*(plan.front-.13-points.climb[2]);s.heading=Math.PI;s.moving=true;if(f===1){s.level=1;s.climbing=0;s.heading=.55;s.z=TOP[2];}}
  else{
   const dx=jx+Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
   const dz=jz+Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'));
   const speed=3.45*(1-d.fatigue*.45)*(C.pack.over(s.inv)?.68:1)*dt/Math.max(1,Math.hypot(dx,dz)),[wx,wz]=art.cameraMovement?.(dx,dz)||[.786*dx+.618*dz,-.618*dx+.786*dz];
   const ox=s.x,oy=s.y,oz=s.z,stepX=wx*speed,stepZ=wz*speed;
   if(s.bridgeWalk||BridgeWalk.enter(s,stepX,stepZ)){
    BridgeWalk.move(s,stepX,stepZ);s.moving=Math.hypot(s.x-ox,s.y-oy,s.z-oz)>.0005;if(s.moving)s.heading=Math.atan2(wx,wz);
   }else{
   const FL=window.Floors&&s.level===Floors.LEVEL?Floors.active(s):null;
   const EV=TreeExpedition.viewAll(s).find(v=>v.level===s.level),TDv=s.level===2?window.TreeDecks?.martaView(s):window.TreeDecks?.isLevel(s.level)?TreeDecks.byLevel(s,s.level):null;
   const [l,b,r,f]=(s.level===UpperBuild.LEVEL?UpperBuild.RECT:null)||TDv?.rect||EV?.rect||wings0[s.level]?.rect||(s.level?[plan.left,plan.back,plan.right,plan.front]:WORLD);
   let nx=clamp(s.x+wx*speed,l+.08,r-.08),nz=clamp(s.z+wz*speed,b+.08,f-.08);if(EV)[nx,nz]=TreeExpedition.walk(EV,s.x,s.z,wx*speed,wz*speed);if(TDv){[nx,nz]=TreeDecks.walk(TDv,s.x,s.z,wx*speed,wz*speed);s.y=TDv.y;}if(FL){[nx,nz]=FL.walkClamp(s.x+wx*speed,s.z+wz*speed,s.x,s.z);s.y=FL.y;}
   if(Math.hypot(nx-s.x,nz-s.z)>.0001){s.x=nx;s.z=nz;collide();if(EV)[s.x,s.z]=TreeExpedition.walk(EV,ox,oz,s.x-ox,s.z-oz);if(TDv)[s.x,s.z]=TreeDecks.walk(TDv,ox,oz,s.x-ox,s.z-oz);if(s.level===UpperBuild.LEVEL){const dx=s.x-UpperBuild.TREE[0],dz=s.z-UpperBuild.TREE[1],n=Math.hypot(dx,dz);if(n<.82){const px=UpperBuild.TREE[0]+(n?dx/n:1)*.82,pz=UpperBuild.TREE[1]+(n?dz/n:0)*.82;if(px<l+.08||px>r-.08||pz<b+.08||pz>f-.08){s.x=ox;s.z=oz;}else{s.x=px;s.z=pz;}}}s.heading=Math.atan2(wx,wz);s.moving=Math.hypot(s.x-ox,s.z-oz)>.0005;}}
  }
  // sběr klád z padlých kmenů – jediná práce, kvůli které se musí dolů
  let nearLog=false;
  for(let i=0;i<P.logs.length&&!s.level&&!s.climbing&&!playerJob;i++){if(d.piles[i]<=0)continue;const [lx,,lz]=P.logs[i];if(Math.hypot(s.x-lx,s.z-lz)<.9&&!nearestRat(1.5)){nearLog=true;s.harvesting=true;if(!Number.isFinite(s.harvest2)||s.harvest2<0)s.harvest2=0;s.harvest2+=dt;const rate=fast?.25:1.1;while(s.harvest2>=rate&&d.piles[i]>0){d.piles[i]--;s.inv.klady++;s.harvest2-=rate;}break;}}
  if(!nearLog)s.harvest2=0;
  // Brambory dozrají za 240 s; zálivka ×2,2 ≈ 110 s. ?rychle=1: 60 s.
  if(d.planted&&!d.harvested)d.grow=Math.min(1,d.grow+dt*(d.watered?2.2:1)/(fast?60:240));
  updateMarta(d.marta,dt);updateThreats(dt);updateCommunity(dt);updateChat(dt);if(window.Wires){Wires.tick(s,dt);updatePowerHud(dt);} // baterie: nabití/vybití v herním čase
  const previous=s.day,vBefore=d.community?.visitor?{...d.community.visitor}:null,wasNight=atNight(),job=d.job?.key,actor=d.job?.actor,hadBeds=d.beds;d.workDuration=fast?1:3;C.tick(s,dt,fast);
  if(!d.marta.greeted&&d.marta.level===1){d.marta.greeted=true;say2('Marta','Můžu zůstat? Když jsem zahlédla kouř, poprvé za celý den jsem se nebála, že jsem tu sama.',9500);}
  if(job&&!d.job){if(focus===job)focus=null;
   if(actor==='marta'&&/^make:/.test(job))say2('Marta',`Hotovo: ${C.martaNames[job]} je u kozlíku. Rozestav si to v designéru plošiny („Navrhnout plošinu“).`,6500);
   else if(actor==='marta')say2('Marta','Hotovo. Můžeš se přijít podívat.',4200);
   else if(job==='roof'&&d.marta.level)say2('Marta','Tohle snad vydrží. Poprvé za dlouho se na noc netěším jen proto, aby už byla za mnou.',8500);
   else if(P.bridges.some(w=>w.key===job))say2(d.marta.here?'Marta':'Ty',d.marta.here?(job==='bridgeFar'?'Až tam? Ty se nebojíš… Jestli to vydrží, budeme mít les pod sebou jako ulice.':'Lávka! Teď se dá přejít ke stromu, aniž bychom slezli dolů. Jen se nedívej pod nohy.'):'Lávka drží. Pod nohama les, nade mnou nebe.',7500);
   else if(job==='wheel')say2(d.marta.here?'Marta':'Ty',d.marta.here?'Slyšíš to? Ten potok konečně pracuje i pro nás. Teď ještě lampu a kabel.':'Kolo se točí a dynamo hučí. Teď lampu a kabel.',8000);
   else if(job==='collector')say2(d.marta.here?'Marta':'Ty',d.marta.here?(d.cover?'Pod plachtou to bude stékat rovnou do sudu. Teď už jen aby pršelo.':'Bez střechy toho moc nenachytá. Ale i trocha je lepší než lézt dolů.'):'Sud stojí. Až zaprší, bude voda.',7000);}
  if(!hadBeds&&d.beds)say2('Marta','Dvě postele. Ta u kraje je moje. Když neusnu, aspoň uvidím hvězdy.',8000);
  const gone=!wasNight&&atNight()&&s.day>=Com.FIRST_DAY?Com.foodEndDay(s).departed:[];
  if(gone.length)say2('Osada',`${gone.map(id=>id==='marta'?'Marta':Com.byId(id)?.name||id).join(', ')}: odchod z osady. Tři dny bez jídla. Ulož hotové jídlo do regálu a návrat je možný.`,11000);
  else if(!wasNight&&atNight()&&d.marta.level){const rain=C.rainyNight(s.day);say2('Marta',rain?(d.cover?'Slyšíš ty kapky? Aspoň dneska zůstanou venku.':'Začíná kapat. Zalez nahoru. Mokrá prkna přežijeme.'):s.level?'Dneska je ticho. Jen ten les dole nespí.':'Je tma! Nahoru, hned!',8000);}
  const len=C.dayLength(s.day,fast);
  if(s.day>=2&&C.isDay(s)&&!d.duskWarned&&d.clock>len*.72){d.duskWarned=true;say2(d.marta.here?'Marta':'Ty',s.level?'Stmívá se. Dodělej, co musíš, a pak spát.':'Stmívá se! Vrať se nahoru, než z lesa vylezou.',7000);
   const raid=window.Defense?.dusk(s);if(raid)setTimeout(()=>{if(s.d2===d&&!s.d2dead)say2('Osada',raid,7000);},7000);}
  {const hum=!wasNight&&atNight()&&window.Voice?.night(s);if(hum)setTimeout(()=>{if(s.d2===d&&!s.d2dead&&C.isNight(s))say2('Vysílačka',hum,8000);},8000);}
  if(vBefore&&!d.community.visitor&&atNight()&&!leavers.some(L=>L.id===vBefore.id)){leavers.push({...vBefore,key:'l',moving:true,t:0});if(dlgState&&dlgState.mode==='visitor')closeDialog();}
  if(previous!==s.day){focus=null;morning3=JSON.stringify(s);const cm=d.community?.morningMsg||[];if(window.Beacon&&d.beacon?.doneDay!=null){const h=d.beacon.haven,ep=!d.beacon.seen?Beacon.epilogue:h?.doneDay!=null&&!h.seen?Beacon.havenEpilogue:null;
    if(ep){if(ep===Beacon.epilogue)d.beacon.seen=true;else h.seen=true;morning3=JSON.stringify(s);
     setTimeout(()=>{if(s.d2===d)openDialog({mode:'result',title:ep.title,text:ep.text+'\n\nOsada žije dál. Můžeš stavět, zvát další lidi a hrát, jak dlouho chceš.'});},3500);}}
   if(cm.length)setTimeout(()=>{if(s.d2===d)say2('Komunita',cm.join(' '),Math.max(7000,cm.join(' ').length*55));},9000);
   const tired=d.fatigue?'Noc tě vyčerpala. ':'';
   say2(s.day===4&&d.marta.here?'Marta':'Ráno',
    s.day===3?(d.fatigue?'Noc tě vyčerpala. Najdi konzervy.':'Dobře vyspaný. Najdi konzervy, Marta zatím zpracuje klády.'):
    s.day===4?(d.marta.here?'Pod střechou jsme v suchu. Škoda nechat všechnu tu vodu odtéct. U potoka se válel starý sud…':tired+'Potřebuješ vodu. U potoka na východě něco leží.'):
    s.day===5?tired+(d.tank?`Sběrač nachytal ${d.tank===1?'jedno vědro':d.tank+' vědra'} vody. `:'')+'Za padlými kmeny na západě je kůlna s rudým hadrem. Stihni se vrátit před setměním.':
    tired+(C.rainForecast(s)||'Nový den. Základna je tvoje.'),8500);}
  const dusk2=atNight()?.92:.08+.48*Math.min(1,d.clock/len);
  s.dark+=(dusk2-s.dark)*Math.min(1,dt*1.1);
 }
 function act(){if(s.day===1&&s.stage==='done'){startDay2Now();return;}if(s.day>=2){act2();return;}if(!ready()||s.working)return;if(s.stage==='sleep'){clear();s.stage='settling';s.heading=0;}else if(s.stage==='build'){s.working=1.5;s.heading=Math.atan2(points.build[0]-(plan.left+plan.right)/2,points.build[2]-(plan.back+plan.front)/2)+Math.PI;}else{s.x=points.climb[0];s.z=points.climb[2];s.climbing=.001;}}
 function stop(e){if(!drag||(e&&e.pointerId!==drag.id))return;const id=drag.id;drag=null;jx=jz=0;stick.hidden=true;knob.style.transform='';if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);}
 canvas.addEventListener('pointerdown',e=>{if(drag||!e.isPrimary||e.button!==0||s.climbing||!panel.hidden||designerDeck||wireEdit||beamEdit||floorEdit||spanEdit||ropeEdit||tdEdit)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);stick.style.left=e.clientX+'px';stick.style.top=e.clientY+'px';stick.hidden=false;});
 canvas.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const x=e.clientX-drag.x,z=e.clientY-drag.y,d=Math.hypot(x,z),k=1/Math.max(46,d);jx=d>4?x*k:0;jz=d>4?z*k:0;knob.style.transform=`translate(${46*jx}px,${46*jz}px)`;});
 for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,stop);
 function clear(){keys.clear();stop();}
 addEventListener('blur',clear);document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});
 const movement=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
 function turnCamera(dir){if(document.body.dataset.ready!=='1'||!panel.hidden||designerDeck||wireEdit||beamEdit||floorEdit||spanEdit||ropeEdit||tdEdit||s.climbing||s.down||s.upperClimb)return;art.turnCamera?.(dir);}
 $('camera-left').onclick=()=>turnCamera(-1);$('camera-right').onclick=()=>turnCamera(1);
 const editing=e=>e.target.matches?.('input,textarea,select,[role="textbox"]')||e.target.isContentEditable;
 document.addEventListener('focusin',e=>{if(editing(e))clear();});
 addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||editing(e)||!panel.hidden||designerDeck||wireEdit||beamEdit||floorEdit||spanEdit||ropeEdit||tdEdit||!dlg.hidden)return;
  if(!e.repeat&&(e.code==='KeyQ'||e.code==='KeyR')){e.preventDefault();turnCamera(e.code==='KeyQ'?-1:1);}
  if(e.code==='KeyE'&&!e.repeat){holding=true;act();}if(movement.includes(e.code)){e.preventDefault();keys.add(e.code);}
 });
 addEventListener('keyup',e=>keys.delete(e.code));action.onclick=act;restart.onclick=()=>{clear();const old=s.stage==='caught'?s.intro:null;s=fresh();if(old&&old.trasa){const r=EscapeRun.retry(old);Object.assign(s,{x:r.x,z:r.z,heading:r.heading,intro:r.intro});}};
 // Držení akce (klávesa E nebo tlačítko) při přelézání závory na útěku.
 let holding=false;action.addEventListener('pointerdown',()=>{holding=true;});for(const ev of ['pointerup','pointercancel','blur'])addEventListener(ev,()=>{holding=false;});addEventListener('keyup',e=>{if(e.code==='KeyE')holding=false;});
 function updateIntro(dt){
  const i=s.intro;
  s.hurt=Math.max(0,s.hurt-dt);
  const mobs=[...i.rats,...i.zombies];
  if(i.mode==='chase'){
   // trasa lesem: značka vede po bodech EscapeRun.route; zkratka přímo na mýtinu je také v pořádku
   i.leg=EscapeRun.advance(i.leg,s.x,s.z,points,i);
   if(Math.hypot(s.x-points.escape[0],s.z-points.escape[2])<1.15){i.atClearing=true;i.leg=escapeRoute.length-1;}
   const lead=Math.min(99,...mobs.filter(EscapeRun.active).map(m=>Math.hypot(s.x-m.x,s.z-m.z)));
   i.escapeLeadGained ||= lead>4;
   if(i.atClearing&&lead>2.8&&Math.hypot(s.x-points.wood[0],s.z-points.wood[2])<1.6){i.mode='retreat';s.stage='wood';}
  }
  mobs.forEach((m,k)=>{
   if(i.mode==='chase'){
    const dist=Math.hypot(s.x-m.x,s.z-m.z),rat=k<i.rats.length;
    if(m.wait){if(dist>6.5){m.moving=false;return;}m.wait=false;}
    if(dist>.62||m.patrol||m.stuck||s.climbing||i.climb&&!rat){const to=EscapeRun.pursue(i,m,rat,s.x,s.z);if(to)moveToward(m,[to.x,0,to.z],dt,to.v);else m.moving=false;}
    else{m.moving=false;m.bite-=dt;if(m.bite<=0){m.bite=1.3;s.hurt=.4;s.zdravi=Math.max(0,s.zdravi-(rat?10:25));}}
   }else if(i.mode==='retreat'){m.wait=false;moveToward(m,[k%2?-12:12,0,16+k*2],dt,2.5);}
   else if(i.mode==='search'){
    const a=i.searchTime*.75+k*2.1;
    moveToward(m,[TOP[0]+Math.cos(a)*1.5,0,points.climb[2]+.35+Math.sin(a)],dt,2.25);
   }
  });
  i.look=Math.max(0,(i.look||0)-dt);if(s.stage==='escape'&&i.mode==='chase'){const ev=EscapeRun.step(i,s.x,s.z,dt);if(ev)EscapeRun.fire(ev);}
  if(!s.zdravi){s.stage='caught';clear();EscapeRun.say('');}
  if(i.mode==='search')i.searchTime+=dt;
  if(s.stage==='search'&&i.searchTime>=5)s.stage='sleep';
  if(s.stage==='settling'){
   i.sleepTime=Math.min(1.9,i.sleepTime+dt);
   const k=Math.min(1,dt*7);s.x+=(points.sleep[0]-s.x)*k;s.z+=(points.sleep[2]-s.z)*k;
   if(i.sleepTime>=1.9)s.stage='done';
  }
 }
 function update(dt){
  EscapeRun.sync(solid,s.day===1);
  if(s.day>=2){update2(dt);return;}
  s.time+=dt;s.moving=false;s.harvesting=false;
  if(s.stage==='caught')return;
  if(s.working){s.working=Math.max(0,s.working-dt);if(!s.working){s.wood-=plan.cost;s.built=true;s.stage='climb';}}
  else
  if(s.climbing){const f=Math.min(1,s.climbing+dt/1.94);s.climbing=f;s.y=f*plan.height;s.z=points.climb[2]+f*(plan.front-.13-points.climb[2]);s.heading=Math.PI;s.moving=true;if(f===1){s.level=1;s.climbing=0;s.stage='search';s.intro.mode='search';[...s.intro.rats,...s.intro.zombies].forEach((m,k)=>{m.wait=m.stuck=m.patrol=false;m.x=[1.6,-4.2,2.5,-.6][k%4]+(k>3?.9:0);m.z=[2.5,2.4,4.0,4.6][k%4]+(k>3?.9:0);});s.heading=.55;s.z=plan.front-.6;}}
  else if(s.stage!=='search'&&s.stage!=='settling'&&s.stage!=='done'){
   const dx=jx+Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
   const dz=jz+Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'));
   const speed=(s.stage==='escape'?sprintSpeed:3.45)*dt/Math.max(1,Math.hypot(dx,dz)), [wx,wz]=art.cameraMovement?.(dx,dz)||[.786*dx+.618*dz,-.618*dx+.786*dz];
   const nx=clamp(s.x+wx*speed,s.level?plan.left+.19:WORLD[0],s.level?plan.right-.19:HOME[2]);
   const nz=clamp(s.z+wz*speed,s.level?plan.back+.19:WORLD[1],s.level?plan.front-.10:s.stage==='escape'?WORLD_ESCAPE_Z:WORLD[3]);
   const over=s.stage==='escape'?EscapeRun.climb(s.intro,s.x,s.z,holding,dt):null;
   if(over){s.x=over.x;s.y=over.y;s.z=over.z;s.heading=0;s.moving=false;if(over.done)EscapeRun.fire({text:EscapeRun.lines.prelez});}else if(s.stage==='escape')s.y=0;
   if(!over&&Math.hypot(nx-s.x,nz-s.z)>.0001){const ox=s.x,oz=s.z;s.x=nx;s.z=nz;collide();s.heading=Math.atan2(wx,wz);s.moving=Math.hypot(s.x-ox,s.z-oz)>.0005;}
   if(s.stage==='wood'){
    if(Math.hypot(s.x-points.wood[0],s.z-points.wood[2])<.87){s.harvesting=true;s.harvest+=dt;while(s.harvest>=.22&&s.wood<plan.cost){s.wood++;s.harvest-=.22;}if(s.wood===plan.cost)s.stage='build';}
    else s.harvest=0;
   }
  }
  updateIntro(dt);
  const dusk={escape:.18,wood:.18,build:.23,climb:.43,search:.75,sleep:.82,settling:.88,done:.88,caught:.24}[s.stage];s.dark+=(dusk-s.dark)*Math.min(1,dt*1.1);
 }
 const dayNames={2:'Druhý den',3:'Třetí den',4:'Čtvrtý den',5:'Pátý den',6:'Šestý den',7:'Sedmý den'},nightNames={2:'Druhá noc',3:'Třetí noc',4:'Čtvrtá noc',5:'Pátá noc',6:'Šestá noc',7:'Sedmá noc'};
 const dayWhy={2:'Úkoly jsou nepovinné. Oheň přiláká Martu, střecha ochrání před deštěm.',3:'Najdi konzervy. Ze zásoby prken rozšiř základnu.',
  4:'Voda: u potoka na východě najdi sud a vědro, postav sběrač pod střechu, zalij záhon. Nic z toho není povinné.',
  5:'Výprava: na západní straně mýtiny u padlých kmenů je kůlna s rudým hadrem. Vrať se nahoru před setměním.'};
 function title2(){const n=s.day,nn=String(n).padStart(2,'0'),name=dayNames[n]||'Den '+n,night=nightNames[n]||'Noc '+n;
  if(C.isRest(s))return ['NOC '+nn,'Čas na odpočinek','Přečkej noc nahoře.'];
  if(C.isNight(s))return ['NOC '+nn,night,(C.rainyNight(n)?'Prší. ':'Dole se probouzí les. ')+'Dojdi na označené místo a zvol „Jít spát“.'];
  return ['DEN '+nn,name,dayWhy[n]||'Volný den. Rozšiřuj základnu a připrav zásoby.'];}
 const campaignNav=document.createElement('nav');campaignNav.id='campaign-nav';campaignNav.setAttribute('aria-label','Úkoly a navigace');document.body.append(campaignNav);
 // Jedno rozbalovací menu místo tří panelů (Kompas, Volitelné příležitosti, Martiny zakázky): zavřené zabírá jen jedno tlačítko.
 const menu=document.createElement('details');menu.id='campaign-menu';menu.hidden=true;campaignNav.append(menu);
 const menuSummary=document.createElement('summary');menuSummary.textContent='Osada';menuSummary.title='Zásoby, kompas, lidé a Martiny zakázky';menu.append(menuSummary);
 menuSummary.addEventListener('click',()=>{if(menu.open)window.D2UI?.closeStocks();});
 const menuBody=document.createElement('div');menuBody.id='campaign-menu-body';menu.append(menuBody);
 // Na PC sdílí existující inventář a detail zásob jednu pracovní plochu s osadou.
 // Na úzké obrazovce zůstává původní rozmístění; žádná herní data se nepřesouvají.
 const desktopUI=matchMedia('(min-width: 651px)'),inventory=$('d2ui'),stocksPanel=$('stocks');
 function layoutCampaignUI(){
  if(desktopUI.matches){if(inventory)menuBody.prepend(inventory);if(stocksPanel)inventory?.after(stocksPanel);}
  else{if(inventory)document.body.append(inventory);if(stocksPanel)document.body.append(stocksPanel);}
 }
 layoutCampaignUI();desktopUI.addEventListener('change',layoutCampaignUI);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.defaultPrevented&&menu.open&&$('stocks')?.hidden&&panel.hidden&&!designerDeck&&!wireEdit&&!beamEdit&&!floorEdit&&!spanEdit&&!ropeEdit&&!tdEdit){menu.open=false;menuSummary.focus();e.preventDefault();}});
 const section=(id,title)=>{const e=document.createElement('section');e.id=id;e.hidden=true;const h=document.createElement('h3');h.className='menu-h';h.textContent=title;e.append(h);menuBody.append(e);return [e,h];};
 const [guide,guideTitle]=section('campaign-guide','Kompas');
 [comPanel,comTitle]=section('community-panel','Komunita');comBody=document.createElement('div');roleBox=document.createElement('div');roleBox.id='role-list';roleBox.hidden=true;comPanel.append(roleBox,comBody);
 const [opportunities,opportunitiesTitle0]=section('opportunities','Volitelné příležitosti');
 const opportunitiesTitle=opportunitiesTitle0,opportunitiesList=document.createElement('div'),opportunitiesHelp=document.createElement('small');opportunitiesHelp.textContent='Seznam lze posouvat ↓';opportunitiesHelp.style.cssText='color:#cabb97';opportunitiesList.style.cssText='max-height:24vh;overflow:auto;font-size:.86rem';opportunitiesList.setAttribute('aria-label','Seznam příležitostí, posuň pro další');opportunitiesList.tabIndex=0;opportunities.append(opportunitiesHelp,opportunitiesList);
 let opportunitiesSignature='';
 function updateOpportunities(){const rows=C.opportunities(s);opportunities.hidden=!rows.length;const sig=JSON.stringify(rows);if(sig===opportunitiesSignature)return;opportunitiesSignature=sig;
  opportunitiesList.replaceChildren(...rows.map(g=>{const row=document.createElement('p'),strong=document.createElement('strong');strong.textContent=(g.done?'✓ ':'◇ ')+g.title;row.append(strong,document.createElement('br'),document.createTextNode(g.detail));return row;}));}
 // Karta „co Marta žádá“: stále vidět mimo sbalené menu. Ukazuje cenu zakázky, kolik materiálu je k dispozici a odkud se bere (batoh / regál u Marty).
 const needCard=document.createElement('section');needCard.id='build-need';needCard.hidden=true;needCard.setAttribute('role','status');needCard.setAttribute('aria-live','polite');needCard.setAttribute('aria-label','Materiál pro Martinu stavbu');campaignNav.append(needCard);
 const hud=window.TopStatus;
 hud?.init({mission:document.querySelector('footer .mission'),nav:campaignNav,need:needCard,power:powerHud,gear,camera:$('camera-controls')});
 let needSig='';
 function updateNeed(){const m=s.day>=2&&s.d2?.deck2&&s.d2.marta?.here&&C.isDay(s)&&!s.d2dead?C.martaNeeds(s):null;
  const sig=JSON.stringify(m&&[m.key,m.state,m.ok,m.text,m.rows.map(r=>[r.key,r.need,r.inv,r.shelves.map(x=>[x.id,x.n])]),(m.waiting||[]).map(w=>w.text)]);if(sig===needSig)return;needSig=sig;
  needCard.hidden=!m;if(!m){needCard.replaceChildren();return;}
  needCard.dataset.ok=m.ok?'1':'0';needCard.dataset.state=m.state;
  const mk=(tag,txt,cls)=>{const e=document.createElement(tag);e.textContent=txt;if(cls)e.className=cls;return e;};
  const head=mk('b',(m.state==='job'?'Marta staví: ':'Marta čeká na materiál: ')+m.name,'bn-head');if(m.state==='queue'&&m.ok)head.textContent='Marta další v řadě: '+m.name;
  const rows=m.rows.map(r=>{const li=document.createElement('li');li.dataset.ok=r.ok?'1':'0';li.dataset.key=r.key;
   li.append(mk('span',`${r.ok?'✓':'✗'} ${r.label}: `,'bn-k'),mk('b',`${r.have} / ${r.need}`,'bn-n'),mk('small',`batoh ${r.inv}${r.shelves.map(x=>` + ${x.name.replace(/^regálu/,'regál')} ${x.n}`).join('')}`,'bn-src'));return li;});
  const list=document.createElement('ul');list.append(...rows);
  const foot=mk('small',m.rows.length?(m.ok?'Materiál stačí. Bere se nejdřív z regálu u Marty, pak z batohu.':'Chybí '+m.rows.filter(r=>!r.ok).map(r=>r.shortText.replace(/^(\d+) /,'$1× ')).join(', ')+'.'+(m.where?.length?' Odkud: '+m.where.join('; ')+'.':' Ulož je do regálu u Marty nebo je nes v batohu.')):'Tahle zakázka nepotřebuje materiál.','bn-foot');
  const wait=(m.waiting||[]).map(w=>mk('small','Čeká: '+w.text,'bn-wait'));wait.forEach(e=>{e.style.display='block';e.dataset.wait='1';});
  if(m.state==='queue'&&!m.ok&&!m.rows.some(r=>!r.ok)){foot.textContent=m.text;}
  needCard.replaceChildren(head,list,foot,...wait);}
 const chatLayer=document.body.appendChild(document.createElement('div'));chatLayer.id='npc-chat';chatLayer.setAttribute('aria-live','polite');chatLayer.setAttribute('role','log');let chatEl=null;
 function paintChat(){const b=chatShown[0];if(!b||!art.project||chatCtxBlocked()){if(chatEl){chatEl.remove();chatEl=null;}return;}
  if(!chatEl){chatEl=document.createElement('p');chatEl.className='npc-bubble';chatLayer.append(chatEl);const n=document.createElement('b'),t=document.createElement('span');chatEl.append(n,t);}
  const [n,t]=chatEl.children;if(chatEl.dataset.k!==b.id+'|'+b.text){chatEl.dataset.k=b.id+'|'+b.text;n.textContent=b.name+': ';t.textContent=b.text;chatEl.dataset.speaker=b.id;}
  const r=document.querySelector('canvas')?.getBoundingClientRect?.()||{left:0,top:0,width:innerWidth,height:innerHeight},p=art.project([b.pos[0],b.pos[1]+1.95,b.pos[2]]),me=art.project([s.x,(s.y||0)+.9,s.z]);
  if(!p||!Number.isFinite(p[0])||!Number.isFinite(p[1])){chatEl.hidden=true;return;}
  const w=chatEl.offsetWidth||200,h=chatEl.offsetHeight||40;let x=r.left+p[0],y=r.top+p[1]-h-6;
  if(me&&Math.abs(r.left+me[0]-x)<w/2+30&&y+h>r.top+me[1]-70&&y<r.top+me[1]+60)y=r.top+me[1]-70-h; // bublina nepřekrývá hráče
  x=Math.max(r.left+w/2+6,Math.min(r.left+r.width-w/2-6,x));y=Math.max(r.top+6,Math.min(r.top+r.height-h-6,y));
  chatEl.hidden=false;chatEl.style.left=x+'px';chatEl.style.top=y+'px';}
 const chatCtxBlocked=()=>!!(dlgState||s.d2?.talking||designerDeck||wireEdit||beamEdit||floorEdit||spanEdit||ropeEdit||tdEdit||!panel.hidden||atNight());
 window.korunariChat=()=>({shown:chatShown.map(b=>({...b})),dom:chatEl&&!chatEl.hidden?{speaker:chatEl.dataset.speaker,name:chatEl.children[0].textContent,text:chatEl.children[1].textContent,rect:chatEl.getBoundingClientRect().toJSON()}:null,state:chat?JSON.parse(JSON.stringify({cool:chat.cool,cur:chat.cur,ended:chat.ended,pair:chat.pair})):null,actors:chatActors()});
 const [queuePanel,queueTitle]=section('marta-queue','Martiny zakázky');
 const queueList=document.createElement('ol');queuePanel.append(queueList);
 let queueSignature='';
 function updateQueue(){const d=s.d2,j=d.job;
  queuePanel.hidden=!d.deck2||!d.marta.here;
  if(queuePanel.hidden)return;
  const rows=C.queueStatus(s).map(q=>[q.name,q.status]);
  const sig=JSON.stringify(rows);if(sig===queueSignature)return;queueSignature=sig;
  queueTitle.textContent=`Martiny zakázky (${rows.length})`;
  queueList.replaceChildren(...(rows.length?rows:[['Marta nemá žádnou zakázku. Zadat ji můžeš v rozhovoru.','']]).map(([name,status])=>{const li=document.createElement('li'),small=document.createElement('small');li.textContent=name;small.textContent=status;if(status)li.append(small);return li;}));
 }
  const objectiveMenu=document.createElement('select');objectiveMenu.id='campaign-goal';objectiveMenu.setAttribute('aria-label','Ukázat cestu k úkolu');guide.append(objectiveMenu);
 const extraActions=document.createElement('div');extraActions.id='nearby-actions';action.after(extraActions);
 const progress=document.createElement('progress');progress.id='build-progress';progress.max=1;progress.hidden=true;progress.setAttribute('aria-label','Průběh stavby');action.before(progress);
 const guideHint=document.createElement('small');guideHint.textContent='Jen ukazuje cestu. Akce se objeví na místě.';guide.append(guideHint);
 objectiveMenu.addEventListener('change',()=>{focus=objectiveMenu.value||null;window.D2UI?.closeStocks();menu.open=false;menuSummary.focus();}); // po výběru cíle menu zmizí z výhledu
 let menuKey='';
 function updateObjectives(){
  const vis=s.d2.community?.visitor,tarp=window.Scrap&&Scrap.status(s).find(x=>x.id==='near'&&!x.done),opts=atNight()?[]:[['wood','Klády z lesa'],...(tarp?[['tarpScrap','Plachta – rezavý plot u cesty']]:[]),...(vis&&vis.stage==='waiting'?[['visitor','Příchozí u žebříku: '+Com.byId(vis.id).name]]:[]),...orders.filter(k=>C.can(s,k)).map(k=>[k,C.labels[k]]),...(window.Scrap?Scrap.forest(s).filter(x=>!x.wait).map(x=>['les:'+x.id,`Východní les: ${x.name}`]):[])];
  guide.hidden=!opts.length;const key=JSON.stringify(opts);if(key===menuKey)return;menuKey=key;
  objectiveMenu.replaceChildren(new Option('Ukázat cestu…',''),...opts.map(([k,label])=>new Option(label,k)));objectiveMenu.value=focus||'';
 }
 function uiDay2(){
  updateObjectives();updateQueue();updateNeed();updateOpportunities();updateCommunityMenu();menu.hidden=!hud?.desktop.matches&&guide.hidden&&opportunities.hidden&&queuePanel.hidden&&comPanel.hidden;
  const options=nearbyActions(),t=options[0],job=s.d2.job,d=s.d2;
  const advice=C.isDay(s)?C.next(s)?.text||'':'';
  const num2=[s.deathWhy,...options.map(a=>a.label),job?.key,job?.actor,s.stage2,advice,s.d2dead>0].join('|');
  if(num2!==signature2){signature2=num2;const [num,title,why]=title2();document.body.dataset.stage=s.stage2;$('step').textContent=num;$('objective').textContent=s.d2dead?s.deathWhy:title;$('hint').textContent=s.d2dead?'Den začíná znovu…':(advice||why)+(s.day>=3&&d.fatigue?' Únava '+Math.round(d.fatigue*100)+' %.':'');action.hidden=!t&&!job;action.disabled=!t;action.textContent=t?t.label:job?.actor?'Marta staví '+C.martaNames[job.key]+'…':job?'Stavím…':'';restart.hidden=true;$('commands').hidden=!t&&!job;$('phase').textContent=num.replace(/^(DEN|NOC) (\d+)/,'$2 · $1');document.querySelector('header h1').textContent=C.isDay(s)?title:(nightNames[s.day]||'Noc '+s.day);
   extraActions.classList.toggle('dialogue-options',!!(d.talking||d.shelfOpen));
   // Tlačítka vyměnit jen při změně nabídky: výměna uprostřed stisku by hráči klik zahodila.
   const extraKey=options.slice(1).map(a=>a.label).join('|');if(extraActions.dataset.key!==extraKey||!extraActions.childElementCount){extraActions.dataset.key=extraKey;
    extraActions.replaceChildren(...options.slice(1).map(({label})=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>nearbyActions().find(a=>a.label===label)?.run();return b;}));}
  }
  progress.hidden=!job;if(job)progress.value=job.time/job.duration;
  const tp=target2();marker.hidden=!tp;arrow.hidden=true;
  if(tp){const W=innerWidth,H=innerHeight,m=34;let [mx,my]=art.project([tp[0],tp[1]+.28,tp[2]]);const [px,py]=art.project([s.x,s.y+.9,s.z]);
   const left=(hud?.sceneLeft||0)+m,off=!(mx>left&&mx<W-m&&my>m&&my<H-m);if(off){mx=clamp(mx,left,W-m);my=clamp(my,m,H-m);}
   marker.style.left=mx+'px';marker.style.top=my+'px';marker.classList.toggle('edge',off);
   // šipka u hráče ukazuje na cíl, dokud k němu nedojde
   const ax=mx-px,ay=my-py,al=Math.hypot(ax,ay);if(al>90&&Math.hypot(tp[0]-s.x,tp[2]-s.z)>1.1){arrow.hidden=false;arrow.style.left=(px+ax/al*62)+'px';arrow.style.top=(py+ay/al*62)+'px';arrow.style.transform=`translate(-50%,-50%) rotate(${Math.atan2(ay,ax)}rad)`;}}
  document.body.classList.toggle('zasah',s.hurt>0||s.d2dead>0);
  const pack={load:C.pack.load(s.inv),cap:C.pack.cap},stocks=window.Stocks?.overview(s);
  if(window.D2UI&&window.D2UI.set)try{window.D2UI.set({zdravi:s.zdravi,sytost:s.sytost,inv:s.inv,pack,stocks});}catch(e){console.warn('D2UI.set selhalo',e);}
  const community=!comPanel.hidden&&Com.status(s);
  hud?.set({phase:$('phase').textContent,health:s.zdravi,food:s.sytost,fatigue:d.fatigue*100,pack,stock:stocks?.summary,people:community?`${community.count} / ${community.capacity}`:null,mood:window.Community?.averageMood(s),safety:window.Defense?.hud(s),seconds:C.isDay(s)?Math.max(0,Math.ceil(C.dayLength(s.day,fast)-d.clock)):null});
 }
 function ui(){
  if(s.day>=2){uiDay2();return;}
  guide.hidden=queuePanel.hidden=true;
  const run=s.stage==='escape'?EscapeRun.panel(s.intro,s.x,s.z):null,near=!!run?.[3]||ready()&&!s.working,done=s.stage==='done',token=[s.stage,s.wood,near,!!s.climbing,!!s.working,run?.join()].join('|');
  if(token!==signature){signature=token;const [number,title,hint,label]=run||copy[s.stage],canRestart=done||s.stage==='caught';document.body.dataset.stage=s.stage;$('step').textContent=number;$('objective').textContent=title;$('hint').textContent=hint;$('wood').textContent=`${s.wood} / ${plan.cost}`;action.hidden=!label;action.disabled=!near;restart.textContent=s.stage==='caught'?'Zkusit znovu':'Hrát znovu';action.textContent=s.climbing?'Lezu nahoru…':s.working?'Stavím…':label||'';restart.hidden=!canRestart;$('commands').hidden=!label&&!canRestart;$('phase').textContent=done||s.stage==='search'?'01 · NOC':'01 · SOUMRAK';}
  document.body.classList.toggle('zasah',s.hurt>0||s.stage==='caught');
  hud?.set({phase:$('phase').textContent,health:s.zdravi,boards:$('wood').textContent});
  const p=firstTarget();marker.hidden=!p||!!s.climbing;if(!marker.hidden){const [x,y]=art.project([p[0],p[1]+.28,p[2]]),inset=hud?.sceneLeft||0;marker.style.left=(inset?Math.max(inset+34,x):x)+'px';marker.style.top=y+'px';marker.classList.toggle('edge',!!inset&&x<inset+34);}
 }
 const firstTarget=()=>s.stage==='escape'?points[s.intro.atClearing?'wood':escapeRoute[Math.min(s.intro.leg|0,escapeRoute.length-1)]]:points[s.stage];
 window.korunariCamera=()=>art.cameraState?.();
 window.korunariProject=p=>art.project(p); // jen pro testy: světový bod → pixely
 window.korunariTrees=()=>art.trees?.()||null; // jen pro testy: středy kmenů ve scéně
 // Read-only snapshot for running gesture smoke tests against the live preview.
 window.firstNight=()=>({target:s.day===1?firstTarget()?.slice():null,x:s.x,y:s.y,z:s.z,built:s.built,health:s.zdravi,sleeping:s.day===1&&s.stage==='done',escapeLeadGained:s.intro.escapeLeadGained,climbed:!!s.intro.climbed,threatMode:s.intro.mode,occluded:art.occluded?art.occluded():null,points:Object.fromEntries(Object.entries(points).map(([k,p])=>[k,p.slice()]))});
 window.secondDay=()=>({day:s.day,stage2:s.stage2,sytost:s.sytost,zdravi:s.zdravi,dead:s.d2dead,deathWhy:s.deathWhy,rats:s.d2?s.d2.rats.filter(r=>r.hp>0).map(r=>[+r.x.toFixed(2),+r.z.toFixed(2)]):[],ratsKilled:s.d2?s.d2.ratsKilled:0,zombies:s.d2?s.d2.zombies.map(z=>[+z.x.toFixed(2),+z.z.toFixed(2)]):[],inv:{...s.inv},d2:s.d2?{...s.d2,marta:{...s.d2.marta}}:null,x:s.x,y:s.y,z:s.z,level:s.level,bridgeWalk:s.bridgeWalk?{...s.bridgeWalk}:null,target:s.day>=2?target2():null,task:s.day>=2&&task2()?task2().label:null});
 // Hlavní menu a úvod (main-menu.js, intro.js): dokud jsou otevřené, hra stojí a jen se kreslí. ?den=N a ?menu=0 je přeskočí.
 let playing=startDay2;const paused=()=>MainMenu.isOpen()||Intro.isOpen(),begin=()=>{clear();playing=true;prev=performance.now();};
 const newGame=()=>{if(playing||s.day>1||startDay2){location.assign(MainMenu.newGameUrl(location.href));return;}clear();s=fresh();Intro.play(begin);};
 MainMenu.init({store,canResume:()=>playing,openSettings:()=>showSettings(true),newGame,
  load:v=>{const ok=restoreGame(v.payload,v.kind==='auto'?(v.fromBackup?'Záloha autosave načtena':'Autosave načten'):'Hra načtena')!==false;if(ok)begin();return ok;}});
 // Pozadí titulní obrazovky před hrou: hrdina u hromádky prken pod smrkem, bez pronásledovatelů.
 const menuView=now=>!paused()?{}:playing||Intro.isOpen()?{time:s.time+now/1000}:{time:now/1000,x:points.wood[0]+.9,z:points.wood[2]+.5,heading:2.6+Math.sin(now/5200)*.35,moving:false,busy:true,target:[points.wood[0]-6+Math.sin(now/9000)*3,0,points.wood[2]+5],intro:{...s.intro,rats:[],zombies:[]}};
 let prev=performance.now();function frame(now){const elapsed=now-prev,dt=Math.min(.07,Math.max(0,elapsed/1000));prev=now;
 if(perfMeter&&document.body.dataset.ready==='1'&&!document.hidden){perfMeter.add(elapsed);if(now-perfLast>1000){const p=perfMeter.summary();perfPanel.textContent=`FPS (medián) ${p.fps} | snímek p50 ${p.p50.toFixed(1)} ms p95 ${p.p95.toFixed(1)} ms | ${p.count} sn.`;perfLast=now;}}
 if(document.body.dataset.ready==='1'&&!paused()&&panel.hidden&&!designerDeck&&!wireEdit&&!beamEdit&&!floorEdit&&!spanEdit&&!ropeEdit&&!tdEdit)update(dt);autosaveTick();paintChat();art.render({...s,sleepTime:s.day===1?s.intro.sleepTime:C.isRest(s)?s.d2.rest:s.nap?Math.min(s.nap,(3-s.nap)*2):0,busy:!!s.climbing||!!s.working||!!s.down,target:s.day>=2?target2():firstTarget(),cache:s.day===1&&['escape','wood'].includes(s.stage),...menuView(now)},dt);ui();
 requestAnimationFrame(frame);}if(startDay2&&qs.get('noc')==='1')nightShortcut();if(startDayN>=3)laterDayShortcut(startDayN);requestAnimationFrame(frame);
 // splash zmizí, až jsou dotažené textury a proběhly první snímky (kompilace shaderů)
 {const t0=performance.now();let frames=0;const done=()=>{const el=$('splash');if(!el)return;el.classList.add('pryc');document.body.dataset.ready='1';setTimeout(()=>el.remove(),600);
   const e=MainMenu.entry(qs);if(qs.get('menu')==='nova')history.replaceState(null,'',MainMenu.cleanUrl(location.href));if(e==='menu')MainMenu.open();else if(e==='uvod')Intro.play(begin);else begin();};
  const tick=()=>{frames++;const [l,t]=splash.tex,texOk=!t||l>=t;splash.set(texOk?90+Math.min(10,frames*2):72+18*(t?l/t:1),texOk?'Rozsvěcuji les…':'Načítám textury… '+l+' / '+t);
   if((texOk&&frames>=5)||performance.now()-t0>20000)done();else requestAnimationFrame(tick);};requestAnimationFrame(tick);}
})();
