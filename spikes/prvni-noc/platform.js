'use strict';
(async () => {
 const $=id=>document.getElementById(id),action=$('action'),restart=$('restart'),marker=$('marker'),arrow=Object.assign(document.body.appendChild(document.createElement('div')),{id:'arrow',hidden:true,innerHTML:'<i></i>'}),stick=$('stick'),knob=stick.firstElementChild;
 // run1/run2 = mezicíle úvodního útěku lesem, start = původní začátek stezky; ostatní body trasy přidává escape-run.js.
 const points={escape:[2,0,6],wood:[-4.2,0,3.8],build:[-1.9,0,.9],climb:[-.73,0,.28],sleep:[-1.4,3.2,-1.7],run1:[13,0,23],run2:[7.5,0,14],start:[10.5,0,32.5],...EscapeRun.points};
 const escapeStart=[points.utek0[0],points.utek0[2]], sprintSpeed=5.1, escapeRoute=EscapeRun.route; // trasa a události útěku: escape-run.js
 // Pochozí svět na zemi: [x0,z0,x1,z1]. Úvodní sprint smí dál na sever (z), kde začíná.
 const WORLD=(window.Campaign&&window.Campaign.WORLD)||[-16.5,-7.5,16.5,24], WORLD_ESCAPE_Z=EscapeRun.WORLD_Z, HOME=window.Campaign?.HOME_WORLD||WORLD; // HOME: tady chodí lidé z osady a vede úvodní útěk; východní les je jen pro hráče
 const plan={cost:6,height:3.2,left:-3.48,right:-.48,back:-3.32,front:-.32,points,world:WORLD,
  // Druhý den (A1, rozhraní dané v TASKS.md): souřadnice podle HANDOFF.md bod 4; scéna a UI je jen čtou.
  day2:{logs:window.Campaign.logPiles,perPile:6,
   // práce je nahoře na první plošině (y = 2.96): oheň v železném koši, kozlík, truhlík na brambory
   fire:[-1.5,2.96,-2.85],saw:[-.78,2.96,-1.95],sawWork:[-1.32,2.96,-1.95],gardenSize:[.92,.52],
   martaBed:[-5.22,4.55,-2.88],martaPickup:[-2.65,2.96,-1.3],
   deck2:{level:2,key:'deck2',y:4.55,rect:[-6.83,-4.88,-3.45,-1.75],ladder:[[-3.3,2.96,-1.3],[-3.6,4.55,-1.75]]},
   }};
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
 const deckOf=level=>{const v=level&&Platforms.byLevel(s,level);return v?WorldGame.deck(s,v.id):null;};
 const furnitureHere=()=>s.d2&&C.furnitureView&&deckOf(s.level)?C.furnitureView(s,deckOf(s.level).id):[];
 function collideFurniture(){for(const it of furnitureHere())for(const [l,b,r,f] of it.aabbs||[it.aabb]){const R=.2;
  if(s.x>l-R&&s.x<r+R&&s.z>b-R&&s.z<f+R){const out=[[l-R-s.x,0],[r+R-s.x,0],[0,b-R-s.z],[0,f+R-s.z]].sort((a,c)=>Math.hypot(...a)-Math.hypot(...c))[0];s.x+=out[0];s.z+=out[1];}}}
 function collide(){collideFurniture();for(const o of solid){if(o.d2&&s.day<2)continue;if(o.need&&!(s.d2&&s.d2[o.need]))continue;if(o.roof&&!s.d2?.roofs?.[o.roof])continue;if((o.lv||0)!==s.level)continue;const dx=s.x-o.x,dz=s.z-o.z,d=Math.hypot(dx,dz),r=o.r+.22;if(d<r&&d>1e-4){s.x=o.x+dx/d*r;s.z=o.z+dz/d*r;}}}
 // ---------- Druhý den: stav, inventář, Marta, hrozby ----------
 // Pointa (GAME_DESIGN): dole není bezpečno – přes den krysy velikosti psa, v noci zombie. Práce (oheň v koši, kozlík, truhlík) je proto nahoře na plošině.
 // Na zem se chodí jen pro klády. Útok ubírá zdraví, při nule hrdina umírá a den začíná znovu. Obrana: utéct po žebříku, nebo klacek.
 const H1=plan.height,TOP=[points.climb[0],H1,plan.front-.6];
 function freshD2(){const P=plan.day2;return{...C.fresh(),freePlatforms:true,piles:P.logs.map(()=>6),fuel:0,firePit:false,saw:false,stock:0,planks:0,sawing:0,garden:false,planted:false,grow:0,harvested:false,deck2:false,rain:0,
  rats:[],ratTimer:fast?4:9,ratSeq:0,ratsKilled:0,zombies:[],warned:false,
  marta:{here:false,x:7.5,y:0,z:7.5,heading:0,moving:false,climbing:0,climbPhase:0,pose:'idle',level:0,up:0}};}
 const fresh=()=>({stage:startDay2?'done':'escape',stage2:startDay2?'d2day':null,wood:0,x:startDay2?TOP[0]:escapeStart[0],y:startDay2?H1:0,z:startDay2?TOP[2]:escapeStart[1],heading:startDay2?Math.PI:1.5,level:startDay2?1:0,built:!!startDay2,climbing:0,down:0,harvest:0,time:0,dark:0,working:0,
  intro:EscapeRun.intro(),
  day:startDay2?2:1,d2:startDay2?freshD2():null,sytost:100,zdravi:100,hurt:0,swing:0,inv:{klady:0,prkna:0,konzervy:0,brambory:0,voda:0,osivo:0,hrebiky:0,srot:0},d2dead:0,deathWhy:'',harvest2:0});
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
   s.day=3;s.stage2='d3day';d.clock=0;morning3=JSON.stringify(withWorld(s));return;}
  Object.assign(d,{firePit:true,fuel:1,saw:true,cover:true,tarp:true,stones:true,beds:true,cans:true,soil:false,deck2:true,martaBedMoved:true,gardenDeck:true,garden:true,planted:true,grow:.2,shelf1:true});
  Object.assign(d.marta,{here:true,greeted:true,level:2,x:-4.45,y:4.55,z:-2.15});Object.assign(s.inv,{prkna:6,konzervy:2});
  s.day=n;s.stage2=`d${n}day`;d.clock=0;if(n>=5)Object.assign(d,{barrel:true,bucket:true,collector:true,tank:0});morning3=JSON.stringify(withWorld(s));}
 // Svět plošin (platforms.js) je jediný svět hry; savy bez s.world (starý svět pevných palub) se nenačtou.
 // Kód starého světa (větve !s.world a jeho moduly) se už nespouští a postupně se maže (PLOSINY.md, etapa 5).
 function withWorld(st){if(!st.world){st.world=Platforms.fresh();if(st.day===1&&!st.built)st.world.platforms[0].state='planned';}return st;}
 const saveKey='korunari.prvniNoc.save',savedStatus=$('saveStatus');
 const validSaveState=v=>v&&Number.isInteger(v.day)&&v.day>=1&&v.day<=9999&&!!v.world&&Platforms.valid(v.world)&&(v.level===0||v.world.platforms.some(p=>p.n===v.level))&&
  ['x','y','z','heading','zdravi','sytost','time'].every(k=>Number.isFinite(v[k]))&&
  ['escape','wood','build','climb','sleep','settling','search','caught','done'].includes(v.stage)&&
  v.intro&&Array.isArray(v.intro.rats)&&Array.isArray(v.intro.zombies)&&v.inv&&
  ['klady','prkna','konzervy','brambory'].every(k=>Number.isInteger(v.inv[k])&&v.inv[k]>=0)&&
  ['voda','osivo','hrebiky','srot','pecene'].every(k=>v.inv[k]===undefined||(Number.isSafeInteger(v.inv[k])&&v.inv[k]>=0))&&
  (v.day===1||(new RegExp(`^d${v.day}(day|night|rest)$`).test(v.stage2)&&v.d2?.marta&&
   C.validPiles(v.d2.piles)&&C.validRoast(v.d2.roast)&&['piles','rats','zombies','queue'].every(k=>Array.isArray(v.d2[k]))));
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
   for(const k of ['voda','osivo','hrebiky','srot'])next.inv[k]||=0;
   migrateLayout(next);
   if(!validSaveState(next)||(nextMorning&&!validSaveState(JSON.parse(nextMorning))))throw new Error('Neplatný stav po migraci');
   if(next.d2?.job&&sites[next.d2.job.key]){const k=next.d2.job.key;next.d2.job.site=k==='sleep'?(WorldGame.bedOf(next,'playerBed')?.site||points.sleep):['garden','plant','waterGarden'].includes(k)?C.gardenPlace(next).site:sites[k];}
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
   savedStatus.textContent=r.ok?`Autosave · noc ${s.day}. Jen v tomto prohlížeči.`:r.reason;if(!r.ok||!window.D2UI?.speech?.())say2('Hra',r.ok?'Autosave: noc je uložená (jen v tomto prohlížeči).':'Autosave se nepovedl: '+r.reason,r.ok?3200:6000);/* úspěšný autosave nepřekryje rozhovor ani hlášku (stav ukazuje savedStatus) */refreshSaveInfo();}}
 refreshSaveInfo();
 // Úklid načteného stavu (svět plošin): neplatné záznamy práce, šrotu a kabelů pryč, nic se nepřipisuje.
 function migrateLayout(st){const d=st.d2;if(!d)return st;
  d.freePlatforms=true;if(C.migrate)C.migrate(st);
  if(window.MemberWork)MemberWork.migrate(st,C); // práce členů: neplatný náklad/stav pryč, nic se nepřipisuje
  if(window.ForestJunk&&st.d2)ForestJunk.migrate(st.d2,st.day);
  if(window.Scrap)Scrap.migrate(st); // šrot a světlušky: denní stavy se zkontrolují, poškozené se zahodí, zásoby se nikdy nepřipisují
  if(window.Story)Story.migrate(st);
  if(window.Voice)Voice.migrate(st);
  if(window.Depot)Depot.migrate(st);
  if(window.Beacon)Beacon.migrate(st); // signální světlo: jen vyčistí poškozený stav, nic nepřipisuje
  if(window.Trader)Trader.migrate(st); // obchodník: jen denní limity výměn
  if(window.Radio)Radio.migrate(st); // rádio: kdo má vysílačku z příběhu, má i přijímač
  if(window.Missions)Missions.migrate(st); // mise: ukládá se jen postup, zadání vzniká znovu ze stejného čísla
  if(window.Minimap)Minimap.migrate(st);
  if(window.Defense)Defense.migrate(st); // obrana: starý save dostane rozvrh s předstihem, poškozený stav se vyčistí
  if(window.Roles)Roles.migrate(st); // role obyvatel: neznámé role pryč, dnešní ráno se nezopakuje
  if(window.Wires)Wires.migrate(st); // kabely: nic nepřepisuje, jen vyčistí osiřelé/poškozené spoje
  return st;}
 let rollbackFailed=false;
 function resetDay2(){if(s.day>=3&&morning3){try{const next=JSON.parse(morning3);if(!validSaveState(next))throw new Error('Neplatný ranní stav');next.sytost=Math.max(next.sytost,60);s=next;return true;}catch(e){console.warn('Obnovení ranní pozice selhalo',e);const msg='Ranní pozici nelze obnovit: data jsou poškozená. Rozehraná hra i uložená data zůstala zachována.';savedStatus.textContent=msg;say2('Hra',msg,10000);return false;}}startDay2Now();s.sytost=100;s.hurt=0;s.inv={klady:0,prkna:0,konzervy:0,brambory:0,voda:0,osivo:0,hrebiky:0};s.down=0;s.d2dead=0;s.deathWhy='';s.harvest2=0;return true;}
 // Patro bodu: plošiny na sousedních smrcích se poznají podle obdélníku, ostatní podle výšky.
const lvOf=p=>WorldWalk.levelAt(s,p);
 // blízko bodu na stejném patře (plošina vs. zem)
 const near=(p,r)=>lvOf(p)===s.level&&!s.climbing&&!s.down&&Math.hypot(s.x-p[0],s.z-p[2])<r;
 function nearestRat(r){let best=null,bd=r;for(const k of s.d2.rats){if(k.hp<=0||k.gone)continue;const dd=Math.hypot(k.x-s.x,k.z-s.z);if(dd<bd){bd=dd;best=k;}}return best;}
 function climbUp(){s.x=points.climb[0];s.z=points.climb[2];s.climbing=.001;s.down=0;}
 function climbDown(){s.x=TOP[0];s.down=.001;s.climbing=1;}
 const P=plan.day2;
 // Proxy: místa zakázek, které vznikají až za hry (střecha lesní plošiny 'roofDeck:pN'), se berou živě z Campaign.sites.
 const sites=new Proxy({...C.sites,fire:P.fire,fuel:P.fire,logs:P.saw,deck:P.deck2.ladder[0],},{get:(t,k)=>Object.hasOwn(t,k)?t[k]:C.sites[k],has:(t,k)=>k in t||k in C.sites});
  sites.beaconPlan=C.sites.shed;
 if(window.Defense)for(const [id,q] of Object.entries(Defense.PARTS))sites['defense:'+id]=q.pos;
 if(window.Scrap)for(const x of Scrap.SITES)sites['scrap:'+x.id]=x.pos;if(window.Scrap)for(const x of Scrap.FOREST)sites['les:'+x.id]=x.pos;
 Object.defineProperty(sites,'visitor',{enumerable:true,get:()=>{const v=s.d2?.community?.visitor;return v?.stage==='waiting'?[v.x,0,v.z]:null;}});
 if(window.Missions){Missions.setFast(fast);sites['mise:bedna']=Missions.HOME;for(const id of Missions.IDS)sites['misto:'+id]=Missions.SITES[id].pos;}
 if(window.Voice)Object.defineProperty(sites,'voiceMount',{enumerable:true,get:()=>s.d2&&Voice.nextMount(s)?.at||null});
 if(window.Depot){Depot.setFast(fast);Object.defineProperty(sites,'patient',{enumerable:true,get:()=>{const a=s.d2&&Depot.actor(s);return a?[a.x,a.y,a.z]:null;}});}
 for(const k of ['garden','plant','waterGarden'])Object.defineProperty(sites,k,{enumerable:true,get:()=>C.gardenPlace(s).site});
 // Po stavbě vlastní plošiny se spí ve vlastní posteli, dílna zůstane volná.
 Object.defineProperty(sites,'sleep',{enumerable:true,get:()=>s.world&&s.d2?(WorldGame.bedOf(s,'playerBed')?.site||(()=>{const h=Platforms.all(s)[0];if(!h)return points.sleep;const q=WorldWalk.nearFree(h,(h.rect[0]+h.rect[2])/2,(h.rect[1]+h.rect[3])/2);return [q[0],h.y,q[1]];})()):s.d2?.ownBed?.pos||points.sleep});
 const upper=P.deck2.ladder[1];
 const atNight=()=>C.isNight(s)||C.isRest(s);
 const orders=['stones','tarp','fire','roof','logs','fuel','cans','soil','deck','shelf1','shelf2','gardenDeck','garden','playerDeck','bridgeWest','bridgeEast','bridgeFar','brook','creekCan','seedFind','dynamo','wheel','salvage','fetchStream','collector','drawTank','waterGarden','plant','shed','findBook','findLantern','findBlanket','sleep'];
 let focus=null;
 function goal2(){
  if(atNight())return sites.sleep;
  if(focus==='wood')return nearestPile();
  if(focus==='junk'){const L=window.ForestJunk?ForestJunk.list(s):[];if(L.length){const b=L.reduce((a,x)=>Math.hypot(x.x-s.x,x.z-s.z)<Math.hypot(a.x-s.x,a.z-s.z)?x:a);return [b.x,0,b.z];}focus=null;}
  if(focus==='tarpScrap'){const x=window.Scrap&&Scrap.status(s).find(x=>x.id==='near'&&!x.done);if(x)return x.pos;focus=null;}
  if(focus?.startsWith('les:')){const x=window.Scrap&&Scrap.forest(s).find(x=>'les:'+x.id===focus&&!x.wait);if(x)return x.pos;focus=null;}
  if(focus==='mise'){const t=window.Missions?.target(s);if(t)return sites[Missions.key(t)];focus=null;}
  if(focus?.startsWith('misto:'))return sites[focus]||null;
  if(focus==='radio')return sites.storyRadio;
  if(focus==='visitor'){const v=s.d2.community?.visitor;return v&&v.stage==='waiting'?[v.x,0,v.z]:null;}
  if(focus&&C.can(s,focus))return sites[focus];
  // Bez zvoleného cíle vede značka k dalšímu rozumnému kroku (campaign.js → next).
  const k=C.next(s)?.key;
  return !k?null:k==='wood'?nearestPile():k==='harvest'?sites.garden:k==='up'?points.climb:sites[k]||null;
 }
 function nearestPile(){return P.logs.filter((p,i)=>s.d2.piles[i]>0).sort((a,b)=>Math.hypot(s.x-a[0],s.z-a[2])-Math.hypot(s.x-b[0],s.z-b[2]))[0];}
 function target2(){
  if(s.climbing||s.down||s.upperClimb||s.bridgeWalk||s.ladderWalk||s.wlink||s.wbridge||C.isRest(s)||s.d2.job)return null;
  const g=goal2();if(!g)return null;
  if(s.world){const lv=lvOf(g);if(lv===s.level)return g; // nový svět: značka vede k prvnímu přechodu na cestě (žebřík, lávka)
   const pl=WorldWalk.plan(s,{level:s.level,x:s.x,z:s.z},{level:lv,x:g[0],z:g[2]}),t=pl&&pl.find(x=>x.transit);return t?t.transit.start:null;}
 }
 const beaconSay={plan:'Na zadní straně vzkazu je náčrt: stožár nad korunami, reflektor z plechu a světlo, které je vidět přes celý les. Kdo tu byl před námi, to nestihl.',
  mast:'Stožár stojí. Odsud je vidět až za potok. Teď lampu, baterii a reflektor.',reflector:'Reflektor sedí. Světlo ale nesmí svítit na úkor lidí: napřed dvě rána bez hladu.',
  light:'Svítí! Teď musí osada vydržet do rána. Ať nikdo nejde spát hladový.'};
 function beaconAction(add,op){add(Beacon.labels[op],()=>{clear();const r=Beacon.apply(s,op);say2(r.ok&&op!=='plan'&&s.d2.marta.here?'Marta':'Ty',r.ok?beaconSay[op]:r.reason,8000);});}
 function nearbyActions(){
  if(s.climbing||s.down||s.upperClimb||s.wlink||s.wbridge||s.nap||s.d2dead||C.isRest(s)||(s.d2.job&&!s.d2.job.actor))return [];
  const list=[],add=(label,run)=>list.push({label,run});
  const d=s.d2,inv=s.inv;
  // Regál: otevřený regál nabízí jen ukládání a vybírání (jako rozhovor); odejitím se zavře.
  const shelfName={shelf1:'regál v dílně',shelf2:'regál u Marty'},furn=furnitureHere();
  const shelfAt=id=>furn.find(f=>(f.fix||f.id)===id&&f.type==='shelf')?.site;
  if(d.shelfOpen&&!(shelfAt(d.shelfOpen)&&near(shelfAt(d.shelfOpen),1.15)))d.shelfOpen=null;
  if(d.shelfOpen){const sh=d.shelfOpen,st=(d.store||{})[sh]||{};
   for(const k of C.shelfItems)if(inv[k]>0)add(`Uložit: ${C.shelfNames[k]} (${inv[k]})`,()=>{const n=C.stash(s,sh,k);if(n)say2('Ty',`${C.shelfNames[k]} (${n}) jsou v regálu.`,2600);});
   for(const k of C.shelfItems)if(st[k]>0)add(`Vzít: ${C.shelfNames[k]} (${st[k]})`,()=>{const n=C.unstash(s,sh,k);say2('Ty',!n?'Batoh je plný. Nejdřív něco ulož.':st[k]?`Vzal jsem ${n}, víc se do batohu nevejde.`:`${C.shelfNames[k]} (${n}) mám v batohu.`,3200);});
   add('Zavřít regál',()=>{d.shelfOpen=null;});return list;}
  // nábytek z designéru: židle, stůl, regál (louč jen svítí)
  const furnLabel={chair:'Sednout si na židli',arcbench:'Posadit se na lavici u kmene',table:'Najíst se u stolu',cauldron:'Použít kotlík',...Object.fromEntries(C.extraItems.map(k=>[k,C.catalog[k].action]))};
  for(const f of furn)if(!d.job&&near(f.site,.6)){
   if(f.type==='shelf'){const key=f.fix||f.id,nm=f.fix?shelfName[f.fix]:'regál',n=Object.values((d.store||{})[key]||{}).reduce((a,b)=>a+b,0);add(n?`Otevřít ${nm} (${n} ks)`:`Otevřít ${nm}`,()=>{d.talking=d.assigning=false;d.shelfOpen=key;});} // pevný regál příběhu má zásoby pod shelf1/shelf2
   else if(furnLabel[f.type]&&(f.type!=='table'||((inv.konzervy>0||inv.brambory>0||inv.pecene>0)&&s.sytost<95)))add(furnLabel[f.type],()=>{const r=C.useFurniture(s,f.id);if(r.text)say2('Ty',r.text,3500);});
  }
  if(!s.level){const r=nearestRat(1.5);if(r)add('Udeřit klackem',()=>{s.swing=.35;s.heading=Math.atan2(r.x-s.x,r.z-s.z);r.hp--;r.stun=.9;const dd=Math.hypot(r.x-s.x,r.z-s.z)||1;r.kx=(r.x-s.x)/dd*4;r.kz=(r.z-s.z)/dd*4;if(r.hp<=0){r.dead=1.6;d.ratsKilled++;const q=window.Missions?.ratKilled(s,r);if(q)missionResult(q);}});}
  if(!s.level&&near(points.climb,.83))add('Vylézt nahoru',climbUp);
  const bedPos=WorldGame.bedOf(s,'playerBed')?.site||sites.sleep;
  if(C.isDay(s)&&!d.carryOwnBed&&!d.job&&near(sites.sleep,d.ownBed?1.05:.65))add('Ukončit den dříve',()=>{
   if(!confirm('Ukončit den dříve? Nastane noc; pak můžeš jít spát. Zbytek dne přeskočíš.'))return;
   if(C.endDayEarly(s,fast))clear();
  });
  if(!d.carryOwnBed&&WorldGame.bedOf(s,'playerBed')&&d.beds&&near(bedPos,.95)&&(s.world||!d.ownBed||!atNight()))add('Odpočinout si v posteli',()=>{clear();s.nap=.001;[s.x,,s.z]=sites.sleep;s.heading=d.ownBed?.rot?Math.PI/2:0;});
 for(const sh of ['shelf1','shelf2'])if(!s.world&&d[sh]&&!d.job&&near(sites[sh],.85)){const st=(d.store||{})[sh]||{},n=Object.values(st).reduce((a,b)=>a+b,0);
  add(n?`Otevřít ${shelfName[sh]} (${n} ks)`:`Otevřít ${shelfName[sh]}`,()=>{d.talking=d.assigning=false;d.shelfOpen=sh;});}
  if(s.level===1&&near(TOP,.65)&&!atNight())add('Slézt dolů',climbDown);
  const options=orders.filter(k=>C.can(s,k)&&near(sites[k],k==='sleep'?(d.ownBed?1.05:.65):.85)&&(!C.builds[k]||!d.job)&&!(d.job?.key==='roof'&&(k==='logs'||k==='fuel')));
  for(const k of options)add(C.labels[k],()=>{
   if(C.builds[k]){if(C.begin(s,k)){clear();d.job.site=sites[k];const dx=sites[k][0]-s.x,dz=sites[k][2]-s.z;if(Math.hypot(dx,dz)>.1)s.heading=Math.atan2(dx,dz);}return;}
   if(!C.use(s,k))return;focus=null;
   if(k==='logs'){d.talking=d.assigning=false;d.marta.gestureTime=0;say2('Marta','Tys je vážně přinesl. Díky. Ještě se mi klepou ruce, ale pilu udržím.',7500);}
   if(k==='creekCan')say2('Ty',['Plechovka zaklíněná mezi kameny. Etiketa je pryč, ale víčko drží.','Proud ji přinesl až ke břehu. Trochu promáčklá, jinak celá.','Mezi naplaveným dřevem se leskne konzerva. Zítra se sem podívám znovu.'][s.day%3]+' Můžeš ji sníst, nebo dát do regálu pro osadu.',6500);
   if(k==='seedFind')say2('Ty','U potoka najdeš divoké osivo (sníst se nedá, ale na záhonek stačí) a jedlé kořínky, které rovnou snědíš, když máš hlad. Jednou denně.',6500);
   if(k==='brook')say2('Ty','Starý sud a plechové vědro. Ani jedno neteče. To se bude hodit.',6000);
   if(k==='fetchStream'||k==='drawTank')say2('Ty','Vědro je plné. Opatrně, ať to nevyliju na žebříku.',4500);
   if(k==='waterGarden')say2(d.marta.here?'Marta':'Ty',d.marta.here?'Slyšíš to? Hlína pije. Teď to poroste rychleji.':'Hlína tmavne. Teď to poroste rychleji.',6500);
   if(k==='dynamo')say2('Ty','Dynamo! Zrezivělé, ale cívka drátu je celá. Třicet metrů kabelu. Kolo musí stát v proudu a ten teče tady.',8000);
   if(k==='salvage')say2('Ty','V rozbitém voze jsou plechové krabice s deskami, kabely a články. Osm kusů, co se hodí na panel, turbínu nebo baterii. Víc tu nezbylo.',9000);
   if(k==='shed')say2('Vzkaz','Na dveřích kůlny: „U potoka jsme rozdělali oheň. Kdo to čte, přijďte. — L.“ Uvnitř osivo, krabička hřebíků a dvě složené plachty – stačí na dvě další střechy. A na polici rozbité rádio. Kdyby mělo stůl a proud, mohlo by hrát.',10000);
   if(k==='findBook'||k==='findLantern'||k==='findBlanket')say2('Ty','Našel jsem něco pro útulnější plošinu. Kus čeká ve skladu nábytku v návrháři.',6000);
   if(k==='sleep'){clear();s.x=sites.sleep[0];s.z=sites.sleep[2];s.heading=d.ownBed?.rot?Math.PI/2:0;}
  });
  if(!d.job&&C.isDay(s)&&C.brookMoment(s)?.available&&near(sites.brook,1.5))add('Chvíli pozorovat potok (−2 % sytosti)',()=>{const r=C.watchBrook(s);say2('Ty',r.ok?r.text:r.reason,7000);});
  if(window.ForestJunk&&!d.job&&!s.level&&!atNight())for(const x of ForestJunk.list(s))if(near([x.x,0,x.z],1.5)){add('Sebrat pohozený šrot',()=>{const r=ForestJunk.take(s,x.id,C.pack.load,C.pack.cap);say2('Ty',r.ok?r.text:r.reason,r.ok?7500:4500);if(r.ok&&focus==='junk')focus=null;});break;}
  if(window.Scrap&&!d.job){for(const x of Scrap.status(s))if(!x.done&&!s.level&&near(x.pos,1.5))add(`Probrat šrot: ${x.name}`,()=>{const r=Scrap.apply(s,x.id);say2('Ty',r.ok?r.text:r.reason,r.ok?7000:5500);});
   for(const x of Scrap.forest(s))if(!x.wait&&!s.level&&near(x.pos,1.7))add(x.verb,()=>{const r=Scrap.forestApply(s,x.id);say2('Ty',r.ok?r.text:r.reason,r.ok?7000:5500);});
   const gl=Scrap.glow(s);if(gl.available&&s.level===1&&near(gl.pos,1.7))add('Posadit se a dívat se na světlušky',()=>{const r=Scrap.watch(s);say2(d.marta.here?'Marta':'Ty',r.ok?(d.marta.here?'Marta si sedne vedle tebe a nic neříká. Světlušky se vznášejí nad mechem. Za chvíli se oběma dýchá lehčeji.':r.text):r.reason,7000);});}
  const m=d.marta;
  if(m.arrival==='waiting'&&C.isDay(s)&&!s.climbing&&!s.down&&Math.hypot(s.x-m.x,s.z-m.z)<2.8)add('Promluvit s Martou u žebříku',()=>openDialog({mode:'martaArrival'}));
  if(m.here&&m.level===s.level&&(m.level>0||Com.settled(s))&&!m.climbing&&!m.link&&!m.tour&&!m.carryBed&&near([m.x,m.y,m.z],1.2)&&!atNight()&&(!d.job||d.job.actor==='marta')){
   if(d.talking&&d.catalog){for(const [type,item] of Object.entries(C.catalog)){const k=type==='planter'?'garden':'make:'+type;
     if(item.discovery)continue;
     if(type==='planter'&&d.garden)continue;
     if(type==='planter'&&!d.gardenSpot&&!d.bridgeEast&&!d.queue.includes('garden')){add('Záhonek: kam ho chceš?',()=>say2('Marta','Ukaž mi to v designéru plošiny: vyber Záhonek a klepni na místo. Postavím ho tam.',6500));continue;}
     if(d.queue.includes(k))add(`Zrušit výrobu: ${item.name}`,()=>{C.cancel(s,k);say2('Marta','Dobře, nechám to být.',4000);});
     else if(C.assignable(s,k))add(`Vyrobit: ${item.name} (${Object.entries(item.cost).map(([r,n])=>n+' '+({prkna:n===1?'prkno':n<5?'prkna':'prken',klady:n===1?'kláda':'klády',hrebiky:n===1?'hřebík':n<5?'hřebíky':'hřebíků',srot:n===1?'kus šrotu':n<5?'kusy šrotu':'kusů šrotu',soucastky:n===1?'součástka':n<5?'součástky':'součástek'}[r]||r)).join(' + ')}${type==='planter'?' + hlína':''})`,()=>{if(C.assign(s,k))say2('Marta',C.canMarta(s,k)?`Beru. ${item.name} bude za chvíli u kozlíku.`:'Beru. Jakmile bude materiál, pustím se do toho.',5500);});}
    add('Zpět k rozhovoru',()=>{d.catalog=false;});}
   else if(d.talking){if(d.assigning){for(const [k,name] of Object.entries(C.projects)){
    if(d.queue.includes(k))add('Zrušit: '+name,()=>{C.cancel(s,k);say2('Marta','Dobře, nechám to být.',4000);});
    else if(C.assignable(s,k))add('Zadat: '+name,()=>{if(C.assign(s,k))say2('Marta',C.canMarta(s,k)?'Beru. Pustím se do toho.':'Beru. Jakmile bude materiál, pustím se do toho.',5500);d.talking=d.assigning=false;});
   }add('Zpět k rozhovoru',()=>{d.assigning=false;});}else{
    if(Com.settled(s)&&C.catalog)add('Co umíš vyrobit?',()=>{d.catalog=true;d.assigning=false;const f=(s.world?s.world.stock:d.furnishing?.stock)||{},n=Object.values(f).reduce((a,b)=>a+b,0);say2('Marta','Židli, stůl, regál, louč, palandu pro dva a, když bude hlína, i záhonek. Hotové kusy ti nechám u kozlíku – rozestavíš si je v designéru plošiny.'+(n?` Teď tam čeká ${n} ks.`:''),9000);});
    if(Com.settled(s))add('Zadat Martě stavbu',()=>{d.assigning=true;say2('Marta',`Co mám postavit? Věci pro sebe dělám jen z přebytku, ${C.reserve} prkna nechávám tobě.`,9000);});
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
   if(near(sites.storyRadio,1)&&(!window.Radio||Radio.built(s)))for(const op of ['radio','call','tools','food'])act(op);
   if(!s.level&&near(sites.storyDrop,1.6)){act('parcel');if(d.story?.pending)add('Vzít balík od sousedů',()=>{const r=Story.collect(s);say2('Ty',r.ok?r.text:r.reason,6000);});}}
  // Kapitola „Třetí hlas“ (voice.js): čísla a zaměření u vysílačky, antény u kmenů.
  if(window.Voice&&d.voice?.stage&&!d.job&&!d.talking&&C.isDay(s)){const say=r=>say2('Ty',r.ok?r.text:r.reason,6000);
   if(near(sites.storyRadio,1)&&(!window.Radio||Radio.built(s))){if(d.voice.stage===3)add(Voice.labels.forecast,()=>openDialog({mode:'result',title:'Předpověď z vysílačky',text:Voice.forecastText(s)}));
    if(Voice.check(s,'listen').ok)add(Voice.labels.listen,()=>{const r=Voice.apply(s,'listen');openDialog({mode:'result',title:'Čísla',text:r.ok?r.text:r.reason});});
    if(Voice.check(s,'focus').ok)add(Voice.labels.focus,()=>openDialog({mode:'voice',pos:{x:s.x,z:s.z,level:s.level}}));}
   if(d.voice.stage===2)for(const op of [d.voice.antennas?.length<Voice.NEED?'antenna':'take','raise'])if(Voice.check(s,op).ok)add(Voice.label(s,op),()=>{clear();say(Voice.apply(s,op));});}
  // Kapitola „Ticho ve skladu“ (depot.js): výprava z okraje mapy, léky pro nemocného, ošetřovna na dílně.
  if(window.Depot&&d.depot?.stage&&!d.job&&!d.talking&&C.isDay(s)){const q=d.depot,say=t=>say2('Ty',t,6500);
   if(q.stage===1&&!s.level&&near(sites.depotRoad,1.6))add(q.trip?Depot.labels.resume:Depot.labels.road,()=>{clear();const r=Depot.check(s,'road');if(r.ok)openDialog({mode:'depot',pos:{x:s.x,z:s.z,level:s.level}});else say(r.reason);});
   const a=Depot.actor(s);if(a&&!s.climbing&&!s.down&&(a.level||0)===s.level&&Math.hypot(a.x-s.x,a.z-s.z)<1.6&&Depot.check(s,'treat').ok)add(Depot.treatLabel(s),()=>{clear();const r=Depot.treat(s);if(r.ok&&r.first)openDialog({mode:'result',title:'Horečka klesla',text:r.text});else say(r.ok?r.text:r.reason);});
   if(q.stage===3&&near(sites.infirmary,1)&&Depot.check(s,'build').ok)add(Depot.labels.build,()=>{clear();const r=Depot.build(s);if(!r.ok){say(r.reason);return;}const ep=Depot.epilogue(s);q.seen=true;d.depot.seen=true;openDialog({mode:'result',title:ep.title,text:r.text+'\n\n'+ep.text});});}
  if(window.Missions&&!s.level&&!d.job&&!d.talking&&C.isDay(s)&&Missions.unlocked(s)){for(const x of Missions.actions(s))add(x.label,()=>{clear();const r=Missions.act(s,x.op,x.site);if(r.ok&&x.op==='search'&&!r.wrong&&focus?.startsWith('misto:'))focus=null;missionResult(r);});}
  if(window.Radio&&!d.job&&!d.talking&&C.isDay(s)){const R=Radio,go=(op,id)=>add(R.labels[op],()=>{clear();const r=R.apply(s,op,id);focus=null;if(r.ok&&r.title)openDialog({mode:'result',title:r.title,text:r.text,then:'missions'});else say2('Ty',r.ok?r.text:r.reason,9000);});
   if(!s.level&&near(sites.radioFind,1.6)&&R.check(s,'find').ok)go('find');
   if(R.read(s).stage===1){const t=R.tables(s).find(t=>near(t.site,.9));if(t)go('build',t.id);}
   else if(R.built(s)&&near(sites.storyRadio,1)){if(R.check(s,'tune').ok)go('tune');else if(R.live(s))add(R.labels.listen,()=>openMissions(true));else if(R.built(s))add(R.labels.dead,()=>say2('Ty',R.why(s),7000));go('take');}}
  if(window.Defense&&!s.level&&!d.job&&!d.talking)for(const [id,q] of Object.entries(Defense.PARTS))if(near(q.pos,1)&&Defense.check(s,id).ok)add(Defense.label(s,id),()=>{clear();const r=Defense.apply(s,id);say2('Ty',r.ok?r.text:r.reason,5000);});
  if(wiresUI&&(d.wheel||inv.kabel>0)&&!d.job&&!d.talking&&!C.isRest(s)&&!s.climbing&&!s.down&&!s.wlink&&(s.level>0||near(sites.wheel,2.2)))add('Upravit kabely a světla',openWires);
  // Novou základnu hráč rozšiřuje lanem a plošinou; staré uložené trámy musí jít dále spravovat.
  const here=deckOf(s.level);
  if(designerUI&&here?.editable&&(!here.key||d[here.key])&&!d.job&&!d.talking&&s.day>=2)add('Navrhnout plošinu',()=>openDesigner(here));
  if(inv.konzervy>0&&s.sytost<95)add('Sníst konzervu',()=>{inv.konzervy--;s.sytost=Math.min(100,s.sytost+45);});
  if(d.firePit&&(!s.world||WorldGame.fixture(s,'fire'))&&near(P.fire,1)){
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
  if(s.world)return worldActions(list);
  return list;
 }
 // Nový svět (přestavba plošin): staré přechody (žebříky, lávky, průlezy pevných palub) se nenabízejí; místo nich přechody z WorldWalk.
 function worldActions(list){const out=list.filter(a=>!/^(Slézt|Vylézt|Přejít|Sejít|Vrátit se po lávce|Jít po lávce)/.test(a.label)),t=WorldWalk.nearTransit(s,s.level,s.x,s.z,.75,true); // lávka se nepřechází tlačítkem: jde se po ní
  // stavby starého světa (pevné paluby, lana, lávky, podlahy, trámy, horní patro, západ) nový svět nahrazuje zakládáním plošin
  const LEGACY=/^(Založit plošinu na stromě|Navrhnout lávku mezi plošinami|Navrhnout Martinu plošinu|Dokončit přístup k Martině plošině|Navrhnout (druhé )?lano|Navrhnout podlahu|Navrhnout vyšší patro|Postavit lávku na laně|Postavit západní lávku|Postavit lávku k zahradě|Lávka k zahradě|Rozebrat (druhou výpravu|horní žebřík|lano a vzdálenou|lávku k zahradě)|Slézt z (plošiny na stromě|podlahy)|Vylézt na podlahu|Spravovat stávající trámy|Uchopit žebřík do horního|Vylézt nahoru|Přenést vlastní postel|Položit vlastní postel|Zrušit přenášení postele)/;
  const d=s.d2;for(let i=out.length-1;i>=0;i--)if(LEGACY.test(out[i].label))out.splice(i,1);
  if(!s.wlink&&!d.job&&!d.talking&&s.day>=2&&!C.isRest(s)&&wfTrees().length)out.push({label:'Založit plošinu',run:()=>wfOpen()});
  {const fc=window.EveningFire&&fireCtx();if(fc&&!s.fireSit&&!s.wlink&&EveningFire.active(s,fc)&&s.level===fc.fire.level&&Math.hypot(s.x-fc.fire.x,s.z-fc.fire.z)<2.6)out.unshift({label:'Posedět u ohně',run:()=>{clear();s.fireSit=true;s.moving=false;s.heading=Math.atan2(fc.fire.x-s.x,fc.fire.z-s.z);const was=d.fatigue||0;d.fatigue=Math.max(0,was-.15);say2('Ty',was>0?'Chvíli si sednu. Teplo z ohně dělá divy s únavou.':'Chvíli si sednu. Dobře se tu poslouchá.',3600);}});}
  if(t)out.unshift({label:t.kind==='bridge'?`Přejít lávku: ${t.name}`:t.up?`Vylézt: ${t.name}`:t.to?`Slézt: ${t.name}`:'Slézt dolů',run:()=>{clear();WorldWalk.startTransit(s,t);}});
  // Slézt dolů odkudkoli z plošiny (ve dne): postava sama dojde k nejbližšímu žebříku ze země (přes lávky a žebříky) a sleze; pohyb ji zastaví
  if(s.level&&!s.wlink&&!atNight()&&!out.some(a=>a.label==='Slézt dolů')&&!d.talking){const f=groundFoot();if(f!==points.climb||Platforms.reachable(s,Platforms.byLevel(s,s.level)?.id))out.push({label:'Slézt dolů',run:()=>{clear();s.wgoal={level:0,x:f[0],z:f[2]};}});}
  return out;}
 // Chůze hráče v novém světě: na plošině uvnitř okraje mimo kmeny a nábytek, na zemi jako dřív (překážky collide), přechod po žebříku/lávce.
 function worldMove(dt){if(s.wlink){WorldWalk.stepTransit(s,dt);return;}const d=s.d2;
  const dx=jx+Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft')),dz=jz+Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'));
  if(s.fireSit){if(dx||dz||atNight())s.fireSit=false;else{s.moving=false;return;}}
  if(s.wgoal){if(dx||dz){delete s.wgoal;s.wplan=null;s.wplanKey=null;} // hráč převzal řízení
   else{const r=WorldWalk.go(s,s,s.wgoal,dt,3.45*(1-d.fatigue*.45));if(r)delete s.wgoal;else if(!s.wlink&&s.wplan===null&&s.wplanKey){delete s.wgoal;say2('Ty','Odtud k žebříku nedojdu, něco mi stojí v cestě. Popojdu sám.',3500);}return;}}
  const speed=3.45*(window.Missions?.speed(s)||1)*(1-d.fatigue*.45)*(C.pack.over(s.inv)?.68:1)*dt/Math.max(1,Math.hypot(dx,dz)),[wx,wz]=art.cameraMovement?.(dx,dz)||[.786*dx+.618*dz,-.618*dx+.786*dz],ox=s.x,oz=s.z;
  if(s.wbridge){WorldWalk.bridgeStep(s,wx*speed,wz*speed);return;}
  if(s.level){const v=Platforms.byLevel(s,s.level);if(!v){s.level=0;s.y=0;return;}if((dx||dz)&&WorldWalk.bridgeEnter(s,s,wx*speed,wz*speed))return;[s.x,s.z]=WorldWalk.walk(s,s.level,s.x,s.z,wx*speed,wz*speed);s.y=v.y;}
  else{s.x=clamp(s.x+wx*speed,WORLD[0],WORLD[2]);s.z=clamp(s.z+wz*speed,WORLD[1],WORLD[3]);collide();s.y=0;}
  s.moving=Math.hypot(s.x-ox,s.z-oz)>.0005;if(s.moving)s.heading=Math.atan2(wx,wz);}
 function task2(){return nearbyActions()[0]||null;}
 // ---------- designér plošiny (platform-designer.js + forest.js API) ----------
 let designerDeck=null;
 const cellsOf=(type,rot)=>{const [w,dd]=C.catalog[type].cells;return rot%2?[dd,w]:[w,dd];};
 const furnItem=id=>id==null?null:s.world?WorldGame.item(s,id):s.d2.furnishing.items.find(i=>i.id===id);
 const catOf=type=>(s.world?Platforms.catalog:C.catalog)[type];
 function designerModel(){const d=s.d2,f=d.furnishing,dk=designerDeck,[l,b,r,fr]=dk.rect,c=Platforms.CELL;
  if(s.world)return {...WorldGame.designer(s,dk.id),roof:roofModel(dk),...orderModel(dk)};
  return {deck:{id:dk.id,name:dk.name,cols:Math.floor((r-l)/c+1e-8),rows:Math.floor((fr-b)/c+1e-8),
    blocked:C.pinnedView(s,dk.id).map(p=>({id:p.id,cells:[Math.floor((p.at[0]-p.size[0]/2-l)/c),Math.floor((p.at[1]-p.size[1]/2-b)/c),Math.ceil((p.at[0]+p.size[0]/2-l)/c),Math.ceil((p.at[1]+p.size[1]/2-b)/c)]}))},
   stock:Object.entries(f.stock).filter(([t,n])=>n>0&&C.fitsDeck(t,dk.id)).map(([type,count])=>({type,name:C.catalog[type].name,count})),
   items:[...f.items.filter(i=>i.deck===dk.id).map(i=>({...i,name:C.catalog[i.type].name})),...C.fixtureView(s,dk.id).filter(x=>x.built).map(x=>({id:x.id,type:x.id,name:x.name,col:x.col,row:x.row,rot:x.rot,rotatable:x.rotatable,fixed:true,aabb:x.aabb}))],
   catalog:{...C.catalog,...Object.fromEntries(C.fixtureView(s,dk.id).map(x=>[x.id,{type:x.id,name:x.name,cells:x.cells}]))},roof:roofModel(dk),...orderModel(dk)};}
 // Objednávky u Marty: druhy, které Marta umí vyrobit a které smějí na tuto plošinu; rozpracované objednávky na ní se stavem
 function orderModel(dk){const d=s.d2,f=d.furnishing,costTxt=c=>Object.entries(c).map(([k,n])=>`${n}× ${({srot:'šrot',prkna:'prkna',klady:'klády',hrebiky:'hřebíky',soucastky:'součástky'})[k]||k}`).join(' + ');
  const orders=s.world?WorldGame.orders(s).filter(o=>o.pl===dk.id).map(o=>({...o,deck:o.pl,name:Platforms.catalog[o.type].name,status:C.orderStatus(s,o)})):(f.orders||[]).filter(o=>o.deck===dk.id).map(o=>({...o,name:C.catalog[o.type].name,status:C.orderStatus(s,o)}));
  if(s.day<3||!(d.deck2||s.world)||!d.marta?.here)return {orderable:[],orders,orderNote:'Marta tu zatím není, objednávky přijímá až po příchodu na základnu.'};
  if(!C.reachable(s,dk.id))return {orderable:[],orders,orderNote:'Na tuto plošinu se Marta nedostane (chybí žebřík nebo lávka).'};
  const orderable=Object.keys(C.catalog).filter(t=>C.orderable(t)&&C.fitsDeck(t,dk.id)&&(!C.makeRequires(t)||d[C.makeRequires(t)])).map(t=>({type:t,name:C.catalog[t].name,costText:costTxt(C.catalog[t].cost)}));
  // Záhonek: jeden na základnu; tady se vybírá jeho místo (postavený se přestěhuje i s úrodou)
  if(!s.world||!d.garden)orderable.unshift({type:'planter',name:d.garden?'Přesunout záhonek sem':d.gardenSpot?'Záhonek: jiné místo':'Záhonek',costText:d.garden?'zdarma':costTxt(C.catalog.planter.cost)+' + hlína'});
  const makers=s.world&&C.crewHere?.(s,'jirka')?[{id:'marta',name:'Marta'},{id:'jirka',name:'Jirka'}]:null;if(!makers)designerMaker='marta';
  return {orderable,orders,makers,maker:designerMaker};}
 let designerMaker='marta'; // kdo vyrobí nově objednaný kus (Marta / Jirka); instaluje Marta
 function roofModel(dk){const r=C.roofStatus(s,dk.id),c=r.cost||{},txt=[c.klady&&`${c.klady} klády`,c.prkna&&`${c.prkna} prkna`,c.plachty&&`${c.plachty} plachta`].filter(Boolean).join(' + ');return {...r,label:r.allowed&&!r.built?`Postavit střechu (${txt})`:''};}
 // Žebřík v návrháři: přesouvá se jako kus nábytku (Platforms.moveLink); uklidit ani otočit ho nejde
 const isLadderCmd=cmd=>typeof cmd?.id==='string'&&cmd.id.startsWith('link:');
 const ladderBox=cmd=>{const v=Platforms.get(s,designerDeck.id),c=Platforms.CELL;return v?[v.rect[0]+cmd.col*c,v.rect[1]+cmd.row*c,v.rect[0]+(cmd.col+1)*c,v.rect[1]+(cmd.row+1)*c]:null;};
 function ladderPreview(cmd){if(cmd.op==='remove')return {ok:false,reason:'Žebřík uklidit nejde. Přesuň ho jinam, nebo zbourej plošinu, ke které vede.'};
  const r=Platforms.checkMoveLink(s,cmd.id.slice(5),designerDeck.id,[cmd.col,cmd.row]),b=ladderBox(cmd);art.setDesignerPreview?.(b?{cells:[b],center:b,ok:r.ok}:null);return r;}
 function ladderApply(cmd){const r=ladderPreview(cmd);if(!r.ok)return r;const m=Platforms.moveLink(s,cmd.id.slice(5),designerDeck.id,[cmd.col,cmd.row]);if(m.ok){syncFixtures();art.setDesignerPreview?.(null);designerUI.update(designerModel());}return m;}
 function ladderSpots(id){const v=Platforms.get(s,designerDeck.id),out=[];if(!v)return out;for(let c=0;c<v.cols;c++)for(let r=0;r<v.rows;r++)if(Platforms.checkMoveLink(s,id,v.id,[c,r]).ok)out.push(ladderBox({col:c,row:r}));return out;}
 function previewBox(cmd){if(cmd.op==='roof')return null;
  if(s.world){const v=Platforms.get(s,designerDeck.id),it=furnItem(cmd.id),type=cmd.type||it?.type;if(!v||!type||cmd.op==='remove')return null;return WorldGame.box(v,{type,col:cmd.col??it.col,row:cmd.row??it.row,rot:cmd.rot??it.rot??0});}
  if(typeof cmd.id==='string'&&cmd.id.startsWith('fix:'))return Number.isFinite(cmd.x)&&Number.isFinite(cmd.z)?C.fixtureBox(cmd.id.slice(4),cmd.x,cmd.z,cmd.rot===1?1:0):null;
  const dk=designerDeck,it=cmd.id&&s.d2.furnishing.items.find(i=>i.id===cmd.id),type=cmd.type||it?.type;if(!type||cmd.op==='remove')return null;
  const [w,dd]=cellsOf(type,cmd.rot??it.rot),[l,b]=dk.rect,c=Platforms.CELL,col=cmd.col??it.col,row=cmd.row??it.row;return [l+col*c,b+row*c,l+(col+w)*c,b+(row+dd)*c];}
 // Přichycení oblouku ke kmeni: když tapnutá buňka není platná, kus skočí na nejbližší platnou polohu se stejným otočením.
 let designerSel=null;
 const validSpots=(type,rot,id,order)=>{const dk=designerDeck,out=[],cols=Math.floor((dk.rect[2]-dk.rect[0])/Platforms.CELL+1e-8),rows=Math.floor((dk.rect[3]-dk.rect[1])/Platforms.CELL+1e-8);
  for(let c=0;c<cols;c++)for(let r=0;r<rows;r++)if(C.checkFurniture(s,id?{op:'move',id,col:c,row:r,rot}:order?{op:'order',type,deck:dk.id,col:c,row:r,rot}:{op:'place',type,deck:dk.id,col:c,row:r,rot}).ok)out.push([c,r]);return out;};
 function snapPiece(cmd){if(!designerDeck||cmd.op==='remove'||cmd.op==='roof'||(typeof cmd.id==='string'&&cmd.id.startsWith('fix:')))return;
  const it=furnItem(cmd.id),type=cmd.type||it?.type;if(!type||!catOf(type)?.hugsTrunk||C.checkFurniture(s,cmd).ok)return;
  const rot=cmd.rot??it?.rot??0,c0=cmd.col??it?.col??0,r0=cmd.row??it?.row??0,spots=validSpots(type,rot,it?.id);if(!spots.length)return;
  spots.sort((a,b)=>Math.hypot(a[0]-c0,a[1]-r0)-Math.hypot(b[0]-c0,b[1]-r0));[cmd.col,cmd.row]=spots[0];}
 // Zóny v editoru: červená = pevné vybavení / kmen / průchod, žlutá = nábytek, zelená = kam vybraný kus (s aktuálním otočením) jde.
 function refreshZones(){if(!designerDeck){art.setDesignerZones?.(null);return;}
  if(s.world){const z=WorldGame.zones(s,designerDeck.id,designerSel?.id);if(!z){art.setDesignerZones?.(null);return;}const free=[];
   if(isLadderCmd(designerSel))free.push(...ladderSpots(designerSel.id.slice(5)));
   else if(designerSel&&designerSel.type&&!designerSel.fixed){const seen=new Set();for(const [c,r] of validSpots(designerSel.type,designerSel.rot|0,furnItem(designerSel.id)?.id,designerSel.order))for(const q of WorldGame.rects(z.v,{type:designerSel.type,col:c,row:r,rot:designerSel.rot|0})){const k=q.map(v=>v.toFixed(2)).join();if(!seen.has(k)){seen.add(k);free.push(q);}}}
   art.setDesignerZones?.({blocked:z.blocked,busy:z.busy,free});return;}
  const dk=designerDeck,blocked=C.pinnedView(s,dk.id).filter(p=>!(p.until&&s.d2[p.until])&&!(p.optional&&!s.d2[p.need])).map(p=>[p.at[0]-p.size[0]/2,p.at[1]-p.size[1]/2,p.at[0]+p.size[0]/2,p.at[1]+p.size[1]/2]);
  const selItem=designerSel?.id!=null?s.d2.furnishing.items.find(i=>i.id===designerSel.id):null;
  const busy=[...s.d2.furnishing.items.filter(i=>i.deck===dk.id&&i!==selItem),...(s.d2.furnishing.orders||[]).filter(o=>o.deck===dk.id)].flatMap(i=>C.rectsOf(i,dk));
  const free=[];if(designerSel&&designerSel.type&&!designerSel.fixed){const seen=new Set();for(const [c,r] of validSpots(designerSel.type,designerSel.rot|0,selItem?.id,designerSel.order))for(const q of C.rectsOf({type:designerSel.type,deck:dk.id,col:c,row:r,rot:designerSel.rot|0},dk)){const k=q.map(v=>v.toFixed(2)).join();if(!seen.has(k)){seen.add(k);free.push(q);}}}
  art.setDesignerZones?.({blocked,busy,free});}
 function previewCells(cmd){const it=furnItem(cmd.id),type=cmd.type||it?.type;if(!type||!catOf(type)?.shape)return null;if(s.world){const v=Platforms.get(s,designerDeck.id);return v?WorldGame.rects(v,{type,col:cmd.col??it.col,row:cmd.row??it.row,rot:cmd.rot??it.rot??0}):null;}return C.rectsOf({type,deck:designerDeck.id,col:cmd.col??it.col,row:cmd.row??it.row,rot:cmd.rot??it.rot},designerDeck);}
 const designerUI=window.PlatformDesigner&&C.applyFurniture?PlatformDesigner.init({root:document.body,
  onPick:(cx,cy)=>{const p=art.designerPick?.(cx,cy);if(!p||!designerDeck)return null;const [l,b]=designerDeck.rect,c=Platforms.CELL;return {col:Math.floor((p[0]-l)/c),row:Math.floor((p[1]-b)/c),x:Math.round(p[0]*4)/4,z:Math.round(p[1]*4)/4,px:p[0],pz:p[1]};},
  onPreview:cmd=>{if(!cmd){art.setDesignerPreview?.(null);return {ok:true};}if(isLadderCmd(cmd))return ladderPreview(cmd);snapPiece(cmd);const r=C.checkFurniture(s,cmd),box=previewBox(cmd);art.setDesignerPreview?.(box?{cells:previewCells(cmd)||[box],center:box,ok:r.ok}:null);return r;},
  onApply:cmd=>{if(cmd.op==='maker'){designerMaker=cmd.who==='jirka'&&C.crewHere?.(s,'jirka')?'jirka':'marta';designerUI.update(designerModel());return {ok:true,maker:designerMaker};}if(cmd.op==='order'&&cmd.type!=='planter')cmd.maker=designerMaker;if(isLadderCmd(cmd))return ladderApply(cmd);snapPiece(cmd);const r=C.applyFurniture(s,cmd);if(r.ok){syncFixtures();art.setDesignerPreview?.(null);designerUI.update(designerModel());}return r;},
  onSelect:sel=>{designerSel=sel;refreshZones();},
  onClose:()=>closeDesigner()}):null;
 function openDesigner(deck){clear();s.d2.shelfOpen=null;designerDeck=deck;designerSel=null;art.setDesignerView?.({deck});designerUI.open(designerModel());refreshZones();}
 function closeDesigner(){if(!designerDeck)return;designerDeck=null;designerSel=null;art.setDesignerZones?.(null);art.setDesignerPreview?.(null);art.setDesignerView?.(null);if(designerUI.isOpen())designerUI.close();signature2='';}

 // ---------- editor kabelů (wires-ui.js): kamera shora nad vodním kolem a lampami; kabely ve scéně zůstávají vidět i po zavření ----------
 let wireEdit=false;
 const wireDeckName=id=>(s.world&&Platforms.get(s,id)?.name||'').toLowerCase();
 const termLabel=t=>t.id==='wheel'?'Dynamo u vodního kola':t.kind==='junction'?'Mezikotva: '+t.label:`${t.label} (${wireDeckName(t.deck)})`;
 // Stejné kusy na jedné plošině se číslují, aby šly v seznamu rozlišit.
 const termNames=()=>{const ts=Wires.terminals(s),ls=ts.map(termLabel),n={};return ts.map((t,i)=>({...t,label:ls.filter(l=>l===ls[i]).length>1?`${ls[i]} ${n[ls[i]]=(n[ls[i]]||0)+1}`:ls[i]}));};
 const wiresUI=window.WiresUI&&window.Wires?WiresUI.init({root:document.body,host:{
  terminals:termNames,
  project:p=>art.project?.(p)||null,
  check:(a,b)=>Wires.check(s,{op:'connect',a,b}),
  connect:(a,b)=>Wires.apply(s,{op:'connect',a,b}),
  disconnect:id=>Wires.apply(s,{op:'disconnect',id}),
  list:()=>{const lb=Object.fromEntries(termNames().map(t=>[t.id,t.label]));return (s.d2.wires||[]).map(w=>({id:w.id,text:`${lb[w.a]||w.a} ↔ ${lb[w.b]||w.b} (${w.len.toFixed(1)} m)`,cost:w.cost}));},
  stock:()=>s.inv.kabel||0,
  status:()=>{const st=Wires.state(s),ls=Object.values(st.lamps),act=st.islands.filter(i=>i.demand>0||i.capacity>0);if(!ls.length&&!st.terminals.some(t=>t.kind==='battery'||t.id==='radio'))return {line:'Vodní kolo točí dynamo, ale není co rozsvítit.',detail:'Vyrob lampu (Marta, výroba) a postav ji na plošinu. Solár, turbínu a baterii vyrobíš ze součástek z rozbité dodávky.'};
   const lit=ls.filter(l=>l.level>0).length,sm=Wires.summary(s);return {line:`Svítí ${lit} z ${ls.length} lamp${window.Radio?.built(s)?` · rádio ${Radio.on(s)?'hraje':'nemá proud'}`:''} · ${sm.production} W výroba · ${sm.demand} W odběr${sm.capacity?` · baterie ${Math.round(sm.charge)}/${sm.capacity}`:''} (podrobnosti)`,detail:`${act.map((i,k)=>`Okruh ${k+1}: ${i.text}`).join(' ')} ${Wires.windText(s)} Zjednodušený herní model, ne návod na zapojení.`};},
  markers:(m,pv)=>art.setWires?.(m.length?{markers:m,preview:pv}:null),
  frame:()=>{wireFrame=wireFrame==='all'?'near':'all';setWireView();return wireFrame;},
  onOpen:()=>{wireFrame=(s.d2.wires||[]).some(w=>w.a==='wheel'||w.b==='wheel')?'near':'all';setWireView();return wireFrame;},
  onClose:()=>closeWires()}}):null;
 let wireFrame='near';
 function setWireView(){const all=Wires.terminals(s),near=all.filter(t=>t.id!=='wheel'),ts=wireFrame==='near'&&near.filter(t=>t.kind!=='junction').length>=2?near:all,xs=ts.map(t=>t.pos[0]),zs=ts.map(t=>t.pos[2]),pad=1.6;
  art.setDesignerView?.({deck:{id:'wire',rect:[Math.min(...xs)-pad,Math.min(...zs)-pad,Math.max(...xs)+pad,Math.max(...zs)+pad+(ts===all?3.5:2.2)],y:2.2,noClip:true,noGrid:true}});}
 function openWires(){if(!wiresUI||wireEdit)return;clear();if(!s.d2.wheel){say2('Ty','Kabel mám, ale není kam ho zapojit. Nejdřív musí u potoka stát vodní kolo s dynamem.',6000);return;}s.d2.shelfOpen=null;s.d2.talking=s.d2.assigning=false;wireEdit=true;wiresUI.open();}
 function closeWires(){if(!wireEdit)return;wireEdit=false;art.setWires?.(null);art.setDesignerView?.(null);if(wiresUI.isOpen())wiresUI.close();signature2='';}
 // stálý ukazatel energie (jen když stojí kolo): výroba, odběr, nabití baterií; mizí, když nic nezapojeno
 const powerHud=document.createElement('div');powerHud.id='power-hud';powerHud.hidden=true;powerHud.setAttribute('aria-live','off');document.body.append(powerHud);let phT=0,phTxt='';
 function updatePowerHud(dt){phT-=dt;if(phT>0||!window.Wires)return;phT=.5;const on=s.d2?.wheel&&(s.d2.wires||[]).length&&!wireEdit;if(!on){if(!powerHud.hidden)powerHud.hidden=true;return;}
  const sm=Wires.summary(s),txt=`⚡ ${sm.production} W výroba · ${sm.demand} W odběr${sm.capacity?` · baterie ${Math.round(sm.charge)}/${sm.capacity}`:''}`;if(txt!==phTxt){phTxt=txt;powerHud.textContent=txt;}powerHud.hidden=false;}
 // ---------- dialog „Založit plošinu“ (prvek #treedeck, ikony průchodu kmene) ----------
 const tdEl=window.Trees?Object.assign(document.body.appendChild(document.createElement('section')),{id:'treedeck',hidden:true}):null;
 if(tdEl){tdEl.setAttribute('role','dialog');tdEl.setAttribute('aria-label','Plošina na stromě');
  for(const t of ['pointerdown','pointerup','pointermove','mousedown','mouseup','touchstart','touchmove','touchend','wheel'])tdEl.addEventListener(t,e=>e.stopPropagation());}
 const tdNum=v=>String(+(+v).toFixed(2)).replace('.',',');
 const TD_ICON={center:'<rect x="3" y="3" width="18" height="18"/><circle cx="12" cy="12" r="3.2"/>',edge:'<rect x="3" y="3" width="18" height="18"/><circle cx="3" cy="12" r="3.2"/>',corner:'<rect x="3" y="3" width="18" height="18"/><circle cx="3" cy="3" r="3.2"/>'};
 const TD_LABEL={center:'Uprostřed',edge:'Na hraně',corner:'V rohu'};
 // ---------- nový svět: zakládání plošin (platforms.js) – strom, patro, kmen, rozměr, spojení; postaví hráč, nebo Marta ----------
 let wfQ=null,wfMsg='';
 const WF_KIND={ladder:'Žebřík',bridge:'Lávka'},wfWord=c=>['prkna','klady','hrebiky'].filter(k=>c?.[k]).map(k=>{const n=c[k],w={prkna:['prkno','prkna','prken'],klady:['kláda','klády','klád'],hrebiky:['hřebík','hřebíky','hřebíků']}[k];return `${n} ${w[n===1?0:n>1&&n<5?1:2]}`;}).join(', ')||'zdarma';
 function wfTrees(){const used=new Set();return Trees.list().map(t=>({t,d:Math.hypot(s.x-t.x,s.z-t.z)})).filter(x=>x.d<12).sort((a,b)=>a.d-b.d).map(x=>x.t);}
 function wfFit(){const q=wfQ,sides={center:[0],edge:[0,2,4,6],corner:[1,3,5,7]}[q.mode];if(!sides.includes(q.side))q.side=sides[0];
  const ok=x=>Platforms.checkFound(s,wfFull(x)).ok;if(ok(q))return;for(const sd of sides)if(ok({...q,side:sd})){q.side=sd;return;}
  // druh spojení podle výšky: stejné patro → lávka, jinak žebřík
  if(q.from!=='ground'){const p=Platforms.get(s,q.from);q.kind=p&&Math.abs(p.y-q.y)<.36?'bridge':'ladder';}else q.kind='ladder';}
 const wfFull=q=>({tree:q.tree,y:q.y,mode:q.mode,side:q.side,w:q.w,d:q.d,name:q.name,link:{from:q.from,kind:q.kind}});
 function wfDefault(){const here=s.level?Platforms.byLevel(s,s.level):null,ts=wfTrees(),taken=new Set(Platforms.all(s).map(v=>v.tree+'@'+v.y.toFixed(1)));
  for(const t of ts)for(const y of Trees.GRID){if(taken.has(t.id+'@'+y.toFixed(1)))continue;for(const from of [here?.id,...Platforms.all(s).filter(v=>v.state==='built').map(v=>v.id),'ground'].filter(Boolean)){
   const p=from==='ground'?null:Platforms.get(s,from),kind=!p?'ladder':Math.abs(p.y-y)<.36?'bridge':'ladder';
   for(const mode of ['center','edge','corner'])for(const side of {center:[0],edge:[0,2,4,6],corner:[1,3,5,7]}[mode])for(const [w,d] of [[3.5,3.5],[3,3]]){const q={tree:t.id,y,mode,side,w,d,from,kind};if(Platforms.checkFound(s,wfFull(q)).ok)return q;}}}
  const t=ts[0];return t?{tree:t.id,y:Trees.GRID[0],mode:'center',side:0,w:3.5,d:3.5,from:here?.id||'ground',kind:'ladder'}:null;}
 function wfOpen(){if(!tdEl||wfQ||designerDeck)return;clear();s.d2.shelfOpen=null;s.d2.talking=s.d2.assigning=false;wfQ=wfDefault();
  if(!wfQ){say2('Ty','Tady poblíž není strom, na kterém by šlo stavět.',3500);return;}wfMsg='';tdEl.hidden=false;document.body.classList.add('wires-open');wfRender();}
 function wfClose(){wfQ=null;tdEl.hidden=true;document.body.classList.remove('wires-open');art.setTreeDeckPreview?.(null);art.setDesignerView?.(null);signature2='';}
 function wfRender(){if(!wfQ)return;const q=wfQ,t=Trees.tree(q.tree),pv=Platforms.checkFound(s,wfFull(q)),inv=s.inv,d=s.d2,n=(s.world.serial.pl|0)+1;
  const marta=s.day>=3&&d.marta?.here&&!d2gone();const jirka=!!C.crewHere?.(s,'jirka')&&!d2gone();
  const trees=wfTrees().map(x=>`<option value="${x.id}"${x.id===q.tree?' selected':''}>${x.name} (${tdNum(Math.hypot(s.x-x.x,s.z-x.z))} m)</option>`).join('');
  const floors=Trees.GRID.map(y=>`<button data-wa="floor" data-y="${y}" aria-pressed="${Math.abs(y-q.y)<.01}">${tdNum(y)} m</button>`).join('');
  const modes=Trees.MODES.map(m=>`<button data-wa="mode" data-mode="${m}" aria-pressed="${q.mode===m}"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6">${TD_ICON[m]}</svg> ${TD_LABEL[m]}</button>`).join('');
  const froms=[['ground','Ze země'],...Platforms.all(s).filter(v=>v.state==='built').map(v=>[v.id,`Z plošiny ${v.name} (${tdNum(v.y)} m)`])].map(([id,nm])=>`<option value="${id}"${id===q.from?' selected':''}>${nm}</option>`).join('');
  const kinds=(q.from==='ground'?['ladder']:['ladder','bridge']).map(k=>`<button data-wa="kind" data-kind="${k}" aria-pressed="${q.kind===k}">${WF_KIND[k]}</button>`).join('');
  const info=pv.ok?`${(pv.text||'Plošina')[0].toUpperCase()+(pv.text||'plošina').slice(1)}. ${WF_KIND[pv.link.kind]}${pv.link.hatch?' průlezem':''} ${q.from==='ground'?'ze země':'z plošiny „'+Platforms.get(s,q.from).name+'“'}${pv.link.len?`, ${tdNum(pv.link.len)} m`:''}. Cena: ${wfWord(pv.cost)}.${wfLack(pv.cost)}`:pv.reason+wfPlannedHint(pv.reason);
  art.setTreeDeckPreview?.(pv.ok||pv.rect?{ok:pv.ok,rect:pv.rect,y:pv.y??q.y,braces:[],supports:[]}:null);
  if(pv.rect)art.setDesignerView?.({deck:{id:'beam',rect:pv.rect.map((x,i)=>x+[-2,-2,2,3][i]),y:pv.y??q.y,noClip:true,noGrid:true}});
  const list=Platforms.all(s).map(v=>{const rm=v.n>1?Platforms.checkRemovePlatform(s,v.id):{ok:false},people=0;
   return `<div class="floors-row"><span>${v.name}${v.state==='planned'?' (návrh)':''} · ${tdNum(v.w)} × ${tdNum(v.d)} m · ${tdNum(v.y)} m</span>${v.state==='planned'?`<button data-wa="build" data-id="${v.id}" ${Platforms.checkBuild(s,v.id).ok?'':'disabled'}>Postavit</button>${wfWhy(v.id)}${wfWho(v.id)}${marta?`<button data-wa="martabuild" data-id="${v.id}">Zadat Martě</button>`:''}${jirka?`<button data-wa="jirkabuild" data-id="${v.id}">Zadat Jirkovi</button>`:''}<button data-wa="drop" data-id="${v.id}">Zrušit</button>`:v.n>1?`<button data-wa="remove" data-id="${v.id}" ${rm.ok?'':'disabled title="'+rm.reason+'"'}>Zbourat</button>`:''}</div>`;}).join('');
  tdEl.innerHTML=`<div class="floors-head"><div><div class="eyebrow">STAVBA</div><h2 class="floors-title">Nová plošina · Plošina ${n}</h2></div><b class="floors-stock">Prkna ${inv.prkna|0} · Klády ${inv.klady|0} · Hřebíky ${inv.hrebiky|0}</b></div>
<label class="floors-row"><span>Strom</span><select data-wf="tree">${trees}</select></label>
<div class="floors-row"><span>Patro</span>${floors}</div>
<div class="floors-row"><span>Kmen</span>${modes}${q.mode!=='center'?'<button data-wa="side">Otočit</button>':''}</div>
<div class="floors-row"><span>Šířka</span><button data-wa="w-">−</button><b>${tdNum(q.w)} m</b><button data-wa="w+">+</button><span>Hloubka</span><button data-wa="d-">−</button><b>${tdNum(q.d)} m</b><button data-wa="d+">+</button></div>
<label class="floors-row"><span>Spojení</span><select data-wf="from">${froms}</select>${kinds}</label>
<div class="floors-info ${pv.ok?'ok':'bad'}" aria-live="polite">${info}${wfMsg?'<br>'+wfMsg:''}</div>
<div class="floors-actions"><button data-wa="found" ${pv.ok&&!Platforms.checkBuild?'':''}${pv.ok?'':' disabled'}>Postavit sám</button>${marta?`<button data-wa="martafound" ${pv.ok?'':'disabled'}>Zadat Martě</button>`:''}${jirka?`<button data-wa="jirkafound" ${pv.ok?'':'disabled'}>Zadat Jirkovi</button>`:''}<button data-wa="plan" ${pv.ok?'':'disabled'}>Jen navrhnout</button><button data-wa="close">Zavřít</button></div>
<h3>Plošiny</h3>${list}`;
  for(const sel of tdEl.querySelectorAll('select[data-wf]'))sel.onchange=()=>{wfQ[sel.dataset.wf]=sel.value;if(sel.dataset.wf==='tree'||sel.dataset.wf==='from')wfFit();wfMsg='';wfRender();};}
 function d2gone(){return !!s.d2dead;}
 // Co chybí na stavbu a kde to sehnat (hráč staví z batohu; Marta z batohu a ze svého regálu)
 function wfLack(cost){const miss=Platforms.missingOf(s.inv,cost||{});if(!miss.length)return ' Materiál máš.';const where=Object.keys(cost).filter(k=>(s.inv[k]|0)<cost[k]).map(k=>C.sourceHint?.(s,k)).filter(Boolean).map(t=>t[0].toUpperCase()+t.slice(1)+'.');return ` <b>Chybí ti: ${miss.join(', ')}.</b>${where.length?' '+where.join(' '):''}`;}
 function wfPlannedHint(reason){const m=/plošina „([^“]+)“/.exec(reason||''),v=m&&Platforms.all(s).find(x=>x.name===m[1]&&x.state==='planned');return v?` To je tvůj návrh – postav ho nebo zadej Martě v seznamu „Plošiny“ níž, nebo pro novou plošinu zvol jiný strom či patro.`:'';}
 function wfWhy(id){const r=Platforms.checkBuild(s,id);return r.ok?'':`<small class="floors-why">${r.reason}</small>`;}
 function wfWho(id){const k='wbuild:'+id,j=C.crewHolder?.(s,k);if(j){const it=C.crewList(s,j).find(x=>x.key===k);return `<small class="floors-why">Staví Jirka${it?.working?' – právě na tom pracuje':it?.why?' – čeká: '+it.why:''}</small>`;}
  return s.d2.queue.includes(k)||s.d2.job?.key===k?'<small class="floors-why">Zakázka je u Marty</small>':'';}
 function wfJirka(id){const k='wbuild:'+id;if(!C.crewAssign(s,'jirka',k))return 'Jirka teď zakázku vzít nemůže.';const w=C.crewWhy(s,'jirka',k);return 'Zakázka je u Jirky.'+(w?' Zatím nemůže začít: '+w:' Materiál stačí, jde na to.');}
 function wfMarta(id){const k='wbuild:'+id,ok=C.assign(s,k);if(!ok)return 'Marta teď zakázku vzít nemůže.';const b=C.blockInfo?.(s,k);return 'Zakázka je u Marty.'+(b&&!b.ok?' Zatím nemůže začít: '+b.text:' Materiál stačí, jde na to.');}
 function wfClick(e){const b=e.target.closest('button[data-wa]');if(!b||b.disabled)return;const a=b.dataset.wa,q=wfQ,step=.5;wfMsg='';
  if(a==='close'){wfClose();return;}
  if(a==='floor'){q.y=+b.dataset.y;wfFit();}
  else if(a==='mode'){q.mode=b.dataset.mode;wfFit();}
  else if(a==='side'){const sides={edge:[0,2,4,6],corner:[1,3,5,7]}[q.mode]||[0];q.side=sides[(sides.indexOf(q.side)+1)%sides.length];}
  else if(/^[wd][+-]$/.test(a)){const k=a[0];q[k]=Math.max(Trees.MIN_SIDE,Math.min(Trees.MAX_SIDE,q[k]+(a[1]==='+'?step:-step)));wfFit();}
  else if(a==='kind'){q.kind=b.dataset.kind;}
  else if(a==='found'||a==='plan'||a==='martafound'||a==='jirkafound'){const r=Platforms.found(s,wfFull(q));if(!r.ok){wfMsg=r.reason;wfRender();return;}
   if(a==='found'){const bd=Platforms.build(s,r.id);if(bd.ok){say2('Ty',`Plošina ${Platforms.get(s,r.id).name} stojí.`+(bd.bonus?' Z uřezaných větví mi zbyla kláda.':''),3500);wfClose();return;}wfMsg='Návrh je uložený. '+bd.reason;}
   else if(a==='martafound'){wfMsg=wfMarta(r.id);}
   else if(a==='jirkafound'){wfMsg=wfJirka(r.id);}
   else wfMsg='Návrh je uložený; postavit ho můžeš později.';
   wfQ={...q};wfFit();}
  else if(a==='build'){const r=Platforms.build(s,b.dataset.id);wfMsg=r.ok?'Plošina stojí.'+(r.bonus?' Z uřezaných větví zbyla kláda – máš ji v batohu.':''):r.reason;}
  else if(a==='martabuild'){wfMsg=wfMarta(b.dataset.id);}
  else if(a==='jirkabuild'){wfMsg=wfJirka(b.dataset.id);}
  else if(a==='drop'){C.cancel?.(s,'wbuild:'+b.dataset.id);{const h=C.crewHolder?.(s,'wbuild:'+b.dataset.id);if(h)C.crewCancel(s,h,'wbuild:'+b.dataset.id);}const r=Platforms.removePlatform(s,b.dataset.id);wfMsg=r.ok?'Návrh je zrušený.':r.reason;}
  else if(a==='remove'){const r=Platforms.removePlatform(s,b.dataset.id);wfMsg=r.ok?'Plošina je zbouraná; nábytek z ní je ve skladu.':r.reason;}
  wfRender();}
 addEventListener('keydown',e=>{if(wfQ&&e.code==='Escape')wfClose();});
 if(tdEl){tdEl.addEventListener('click',e=>{if(wfQ)wfClick(e);});}
 window.korunariWorldFound=()=>({open:!!wfQ,q:wfQ?{...wfQ}:null,preview:wfQ?Platforms.checkFound(s,wfFull(wfQ)):null});
 function openTreeDeck(){return wfOpen();}
 function closeTreeDeck(){if(wfQ)wfClose();}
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
 // Hlad: kdo FOOD_LEAVE_DAYS dní po sobě nedostane jídlo z regálu, při setmění odejde. Hra to musí říct předem i při odchodu.
 const whoName=id=>id==='marta'?'Marta':Com.byId(id)?.name||id;
 function hungerNews(r){if(!r||r.already)return false;const c=Com.ensure(s),left=r.departed||[],n=Com.FOOD_LEAVE_DAYS;
  if(left.length){const names=left.map(whoName).join(', ');s.d2.hungerLeft={day:s.day,ids:left};
   say2('Ty',`${names} ${left.length>1?'odešli':left.includes('marta')?'odešla':'odešel'}. ${n} dny ${left.length>1?'neměli':'neměl'+(left.includes('marta')?'a':'')} co jíst. Vrátí se, až bude v regálu hotové jídlo pro všechny (konzervy, pečené brambory, kořínky nebo maso). Konzervu můžeš každý den vylovit z potoka.`,10000);return true;}
  const warn=Object.entries(c.foodHunger||{}).filter(([id,k])=>k===n-1&&(id==='marta'?s.d2.marta?.here:c.members.some(m=>m.id===id))).map(([id])=>id);
  if(warn.length)say2(warn.includes('marta')?'Marta':whoName(warn[0]),warn.length>1?`Už ${n-1} dny nemáme co jíst. Jestli zítra nebude v regálu hotové jídlo, odejdeme. Stačí i konzerva, potok jednu denně naplaví.`:`Už ${n-1} dny nemám co jíst. Jestli zítra nebude v regálu hotové jídlo, odejdu. Stačí i konzerva, potok jednu denně naplaví.`,9000);return warn.length>0;}
 function martaGo(m,target,level,dt){return worldGo(m,target,dt);}
 // Bez postele spí Marta na volném místě dílny (u ohně, je-li tam), ne uprostřed plošiny – tam stojí kmen. Místo se drží celou noc.
 function martaFloorSpot(m){const h=Platforms.all(s)[0];if(!h)return null;if(m.sleepSpot&&m.sleepSpot.day===s.day&&m.sleepSpot.pl===h.id)return m.sleepSpot;
  const it=WorldGame.items(s).find(i=>i.type==='fire'&&i.pl===h.id),[fx,fz]=it?WorldGame.centre(h,it):[(h.rect[0]+h.rect[2])/2,(h.rect[1]+h.rect[3])/2];
  const ok=(x,z)=>WorldWalk.free(h,x,z)&&[[.5,0],[-.5,0],[0,.5],[0,-.5]].every(([dx,dz])=>WorldWalk.free(h,x+dx,z+dz));
  let best=null;for(const R of [1.1,1.5,1.9,2.4,3,.7])for(let k=0;k<16&&!best;k++){const a=k/16*Math.PI*2,x=fx+Math.cos(a)*R,z=fz+Math.sin(a)*R;if(ok(x,z))best={x,z};}
  if(!best)for(let x=h.rect[0]+.3;x<h.rect[2]&&!best;x+=.25)for(let z=h.rect[1]+.3;z<h.rect[3]&&!best;z+=.25)if(WorldWalk.free(h,x,z))best={x,z};
  if(!best)return null;return m.sleepSpot={day:s.day,pl:h.id,x:best.x,y:h.y,z:best.z,level:h.n,heading:Math.atan2(fx-best.x,fz-best.z)};}
 // ---------- Komunita přeživších (community.js): příchozí u žebříku, členové na palandách, dialog ----------
 // Příchozí i členové jsou skutečné postavy (stejný rig jako Marta); chodí a lezou stejnou funkcí martaGo. Schopnosti viz community.js.
 const Com=window.Community,leavers=[];
 // Pata žebříku ze země: v novém světě ta nejbližší k (x,z) mezi postavenými plošinami, jinak původní žebřík dílny.
 function groundFoot(x=s.x,z=s.z){if(!s.world)return points.climb;let best=null,bd=1e9;for(const v of Platforms.all(s))if(v.state==='built'&&v.link?.from==='ground'&&v.link.a){const a=v.link.a,dd=Math.hypot(a[0]-x,a[2]-z);if(dd<bd){bd=dd;best=a;}}return best||points.climb;}
 const comFrom=[7.5,0,7.5],comWaitAt=()=>{const [cx,,cz]=groundFoot(comFrom[0],comFrom[2]),dx=comFrom[0]-cx,dz=comFrom[2]-cz,l=Math.hypot(dx,dz)||1;return [cx+dx/l*1.4,0,cz+dz/l*1.4];};
 const comWait=comWaitAt();
 const comSpeed=()=>fast?2.45:1.6,dist2=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 function slotText(slot){
  const beds=s.d2.furnishing.items.filter(i=>i.type==='bed'&&i.deck===slot.deck);
  const which=beds.length>1?`palanda ${beds.findIndex(i=>i.id===slot.item)+1}, `:'';
  return `${slot.slot?'horní':'dolní'} lůžko, ${which}${(C.deckFor(s,slot.deck)?.name||'nedostupná plošina').toLowerCase()}`;
 }
 function bedView(m){if(!Com||!m.bed)return null;const slot=Com.bedSlots(s).find(b=>b.id===m.bed);if(!slot)return null;const view=C.furnitureView(s,slot.deck).find(v=>v.id===slot.item);return view?{slot,view,deck:C.deckFor(s,slot.deck)}:null;}
 // ----- práce členů (member-work.js): kontext s plánováním cest po zemi a na palubě -----
 const groundTrees=()=>solid.filter(o=>(o.lv||0)===0&&(!o.need||s.d2[o.need])),groundRect=()=>[HOME[0]+.3,HOME[1]+.3,HOME[2]-.3,HOME[3]-.3];
 const groundSafe=(a,b)=>!!window.NpcIdle&&NpcIdle.safePath(a,b,groundRect(),[],groundTrees());
 const ratNearXZ=(x,z,r)=>(s.d2.rats||[]).some(k=>k&&k.hp>0&&!k.gone&&Math.hypot(k.x-x,k.z-z)<r);
 // Nový svět: Marta i osadníci jdou k cíli přes graf plošin (WorldWalk); patro cíle se pozná podle bodu, ne podle starých čísel pater.
 function worldGo(m,target,dt){const r=WorldWalk.go(s,m,{level:WorldWalk.levelAt(s,target),x:target[0],z:target[2]},dt,fast?2.45:1.65);m.pose='idle';return r;}
 function memberWorkMove(m,tg,level,dt){const r=worldGo(m,tg,dt);return r?'arrived':m.wlink||m.wplan||m.wplanKey===null?'moving':'fail';} // po přechodu (žebřík, lávka) se plán ruší a příští snímek vznikne nový: to není ztracená cesta
 // Nový svět: volné místo, kde může osadník stát, co nejblíž bodu (x,z) na patře level (0 = země); prsteny do 1,6 m.
 function worldStand(level,x,z,accept=()=>true){const v=level?Platforms.byLevel(s,level):null;if(level&&!v)return null;const ok=p=>(v?WorldWalk.free(v,p[0],p[1]):groundSafe(p,p))&&accept(p);
  for(const rad of [0,.5,.75,1,1.25,1.6])for(let k=0;k<(rad?24:1);k++){const a=k*Math.PI/12,p=[x+Math.cos(a)*rad,z+Math.sin(a)*rad];if(ok(p))return [p[0],v?v.y:0,p[1]];}return null;}
 function memberDropSite(m){return worldStand(WorldWalk.levelAt(s,P.sawWork),P.sawWork[0],P.sawWork[2]);}
 // Kde Jirka kus položí: střed zabrané plochy může být v rezervě/u kmene, proto nejbližší bezpečný bod kolem něj (prsteny 0–1,2 m).
 function memberHaulStand(m,site,accept=()=>true){return worldStand(site.level,site.x,site.z,accept);}
 function memberWorkApproach(i){const p=P.logs[i],fx=points.climb[0]-p[0],fz=points.climb[2]-p[2],fl=Math.hypot(fx,fz)||1,base=Math.atan2(fz,fx);
  for(const da of [0,.6,-.6,1.2,-1.2,2.4,-2.4,Math.PI]){const a=base+da,q=[p[0]+Math.cos(a)*.6,p[2]+Math.sin(a)*.6];if(groundSafe(q,q))return q;}return null;}
 function memberWorkContext(m){const d=s.d2,len=C.dayLength(s.day,fast);
  return {assigned:!window.Roles||Roles.active(s,m.id)==='drevo',cap:window.Roles?.logCap(s,m.id),logs:P.logs,foot:groundFoot(P.logs[0]?.[0],P.logs[0]?.[2]).slice(),deckLevel:WorldWalk.levelAt(s,P.sawWork)||1,fast,night:atNight(),dead:!!s.d2dead,blocked:!!(d.job&&d.job.actor===m.id)||!!C.crewProject?.(s,m.id)||!!(dlgState&&dlgState.id===m.id),
   dayFrac:len>0?d.clock/len:1,haul:C.haul,planks:null, // přenášení prken mezi regály (PlankDelivery) bylo jen ve starém světě
   ratNear:ratNearXZ,approach:memberWorkApproach,dropSite:()=>memberDropSite(m),standAt:site=>memberHaulStand(m,site),move:memberWorkMove,collaborate:st=>m.id==='jirka'&&Com.collaborate(st),
   onHaul:site=>{if(m.level===s.level||Math.hypot(m.x-s.x,m.z-s.z)<9)say2(Com.byId(m.id).name,'Marto, ten kus nábytku je na místě.',2600);},
   onDeliver:n=>{if(m.level===s.level||Math.hypot(m.x-s.x,m.z-s.z)<9)say2(Com.byId(m.id).name,n===1?'Přinesl jsem kládu.':`Přinesl jsem ${n} klády.`,2600);}};}
 function veraWorkContext(m){
  const pot=WorldGame.items(s).find(i=>i.type==='cauldron'),pv=pot&&Platforms.get(s,pot.pl),fire=pv?(()=>{const [x,z]=WorldGame.centre(pv,pot);return [x,pv.y,z];})():P.fire,level=pv?pv.n:WorldWalk.levelAt(s,fire);
   const stand=()=>worldStand(level,fire[0],fire[2],p=>Math.hypot(p[0]-fire[0],p[1]-fire[2])>.45);
   return {station:pot?{id:pot.id,deck:pot.pl}:undefined,level,fire,blocked:(!pot&&!WorldGame.fixture(s,'fire'))||!!(dlgState&&dlgState.id===m.id)||!!(s.d2.job&&s.d2.job.actor===m.id),dead:!!s.d2dead,move:memberWorkMove,fireStand:stand,
    shelfStand:(_m,sh)=>{const it=WorldGame.items(s).find(i=>(i.fix||i.id)===sh.id),sv=it&&Platforms.get(s,it.pl);if(!sv)return null;const [x,z]=WorldGame.centre(sv,it);return worldStand(sv.n,x,z);},
    stillSafe:()=>m.level===level&&!m.wlink&&Math.hypot(m.x-fire[0],m.z-fire[2])<1.3};}
 // Resolve each shelf on its own reachable deck; keep targets compatible with memberWorkMove.
 function foodShelves(st){return C.shelves(st).filter(sh=>Platforms.get(st,sh.deck)&&C.reachable(st,sh.deck));}
 function foodShelfSite(st,m,sh,accept){const v=Platforms.get(st,sh.deck),it=v&&WorldGame.items(st).find(i=>(i.fix||i.id)===sh.id);if(!it)return null;const [x,z]=WorldGame.centre(v,it),at=worldStand(v.n,x,z,accept);return at?{id:sh.id,at,level:v.n}:null;}
 // Food work uses the same harvest and shelf state as the player; cargo stays in d2.foodWork.
 function foodWorkContext(m){
  const ready=st=>!!(st.d2.garden&&st.d2.grow>=1&&!st.d2.harvested);
  return {blocked:!!(dlgState&&dlgState.id===m.id)||!!(s.d2.job&&s.d2.job.actor===m.id)||!!(window.Depot?.sick(s,m.id)&&!FoodWork.cargo(s,m.id)),dead:!!s.d2dead,move:memberWorkMove,
   select:(st,_m,job)=>job==='gather'&&ready(st)?{id:'garden',at:C.gardenPlace(st).site.slice(),level:C.gardenPlace(st).level}:FoodWork.sourceSelect(st,job),
   available:(st,_m,t,job)=>t?.id==='garden'?job==='gather'&&ready(st):FoodWork.sourceAvailable(st,t,job),
   take:(st,_m,t,job)=>{if(t?.id!=='garden')return FoodWork.sourceTake(st,t,job);if(job!=='gather'||!ready(st))return null;st.d2.harvested=true;return {item:'brambory',count:4};},
   destination:st=>{const pot=st.world?WorldGame.items(st).find(i=>i.type==='cauldron'):st.d2.furnishing?.items?.find(i=>i.type==='cauldron'),pd=pot?.pl??pot?.deck,shelves=foodShelves(st);shelves.sort((a,b)=>(b.deck===pd)-(a.deck===pd));for(const sh of shelves){const site=foodShelfSite(st,m,sh);if(site)return site;}return null;},
   deposit:(st,_m,c,site)=>{if(!['brambory','maso','korinky'].includes(c?.item)||!Number.isSafeInteger(c.count)||c.count<1||!foodShelves(st).some(q=>q.id===site.id&&Platforms.get(st,q.deck)?.n===site.level))return false;const stores=st.d2.store||(st.d2.store={}),box=stores[site.id]||(stores[site.id]={}),n=box[c.item]??0;if(!Number.isSafeInteger(n)||n<0||!Number.isSafeInteger(n+c.count))return false;box[c.item]=n+c.count;return true;}};
 }
 // A portion exists only in a built, reachable shelf; no inventory is conjured.
 const mealSeats=new WeakMap();
 const mealItems=['pecene','korinky','maso','konzervy']; // hotové jídlo; konzerva až nakonec
 const mealCount=box=>mealItems.reduce((n,k)=>n+(Number.isSafeInteger(box?.[k])&&box[k]>0?box[k]:0),0);
 function mealShelves(){return foodShelves(s).filter(q=>mealCount(s.d2.store?.[q.id])>0);}
 function mealStock(){return mealShelves().reduce((n,q)=>n+mealCount(s.d2.store[q.id]),0);}
 function mealContext(m){let serving=null;return {
  bowl:()=>{for(const sh of mealShelves()){const site=foodShelfSite(s,m,sh);if(site){serving=sh.id;return site;}}return null;},
  move:memberWorkMove,
  takeBowl:()=>{const box=s.d2.store?.[serving],item=mealItems.find(k=>Number.isSafeInteger(box?.[k])&&box[k]>0);if(!item||!Com.foodServe(s,m.id))return false;box[item]--;return true;},
  table:()=>{const occupied=new Set([s.d2.marta,...Com.ensure(s).members].filter(x=>x!==m&&x.meal&&['table','eat'].includes(x.meal.phase)).map(x=>mealSeats.get(x)?.id).filter(Boolean));let chosen=mealSeats.get(m);
   const all=Platforms.all(s).filter(v=>v.state==='built').flatMap(v=>WorldGame.view(s,v.id).map(q=>({...q,level:v.n}))),chairs=all.filter(v=>v.type==='chair'),tables=all.filter(v=>v.type==='table');
   if(chosen&&!chairs.some(v=>v.id===chosen.id))chosen=null;
   if(!chosen)for(const chair of chairs){if(occupied.has(chair.id)||!tables.some(t=>t.level===chair.level&&Math.hypot(t.x-chair.x,t.z-chair.z)<2.5))continue;const at=memberHaulStand(m,{x:chair.x,z:chair.z,y:chair.y,level:chair.level});if(at){chosen={id:chair.id,at,level:chair.level};mealSeats.set(m,chosen);break;}}
   return chosen||null;},
  onEaten:(_m,standing)=>{mealSeats.delete(m);if(standing){const c=Com.ensure(s);c.foodMood ||= {};c.foodMood[m.id]=Math.max(0,Com.moodOf(s,m.id)-5);}},
 };}
 // Nábytek může rozdělit palubu tak, že k regálu nevede cesta: po 8 s čekání na stejném patře porci podají ostatní (jí se vestoje).
 function mealPassed(m,dt){if(m.link||m.wlink)return false;const all=mealShelves(),here=all.find(q=>Platforms.get(s,q.deck)?.n===m.level),sh=here||all[0];if(!sh)return false;
  m.meal.wait=(m.meal.wait||0)+dt;if(m.meal.wait<(here?8:30))return !!here; // běžná chůze trvá do 3 s; čeká na místě, jinak by odešel domů a čekání nikdy nedoběhlo
  const box=s.d2.store[sh.id],item=mealItems.find(k=>box[k]>0);
  if(!item||!Com.foodServe(s,m.id))return false;box[item]--;Object.assign(m.meal,{phase:'eat',carrying:true,standing:true,t:0,wait:0});
  say2(m.id==='marta'?'Marta':Com.byId(m.id).name,'Přes nábytek se k regálu nedostanu. Podejte mi to, prosím. A nechte tu uličku.',7000);return true;}
 function updateMeal(m,dt){if(m===s.d2.marta)m.id='marta';if(!window.NpcMeal||!Com||atNight()||s.day<Com.FIRST_DAY||s.d2dead||m.pose==='sleep'||Array.isArray(m.idleWake)||m.bridge||m.bridgeVisit||m.haul||m.carry||s.d2.foodWork?.[m.id]?.cargo||s.d2.job?.actor===m.id||(m.id==='marta'&&(s.d2.talking||m.carryBed||m.tour))||(dlgState&&dlgState.id===m.id))return false;
  const c=Com.ensure(s);if(c.foodServed?.[m.id]===s.day&&!m.meal?.carrying)return false;
  if(!m.meal||m.meal.phase==='done'){if(!mealStock())return false;NpcMeal.start(m);}
  if(m.meal.phase==='bowl'&&!mealStock())return false;
  m.pose='idle';m.moving=false;let active=NpcMeal.step(m,mealContext(m),dt);if(m.meal.phase==='bowl'&&mealPassed(m,dt))active=true;if(m.meal.phase==='eat'){m.pose=m.meal.standing?'idle':'sit';m.moving=false;}return active;}
 // ----- role (roles.js): kuchař u ohně a zahradník u záhonku dopoledne, hlídka v noci u žebříku; jen poloha a gesto, zásoby mění ráno Roles.morning -----
 const roleSpots=new WeakMap();
 function roleSpot(m,role){const i=Com.ensure(s).members.filter(x=>Roles.active(s,x.id)===role).indexOf(m);
  if(role==='hlidka'){const h=Platforms.all(s)[0],L=h?.link?.b;if(!L)return null;const at=worldStand(h.n,L[0]-.9-i*.6,L[2]-.4);return at&&{at,level:h.n,look:[L[0],L[2]+6]};}
  if(role==='zahrada'){const g=C.gardenPlace(s);const level=WorldWalk.levelAt(s,g.site),at=s.d2.garden&&worldStand(level,g.site[0]+i*.25,g.site[2]);return at&&{at,level,look:[g.at[0],g.at[2]??g.at[1]]};}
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
  if(dlgState&&dlgState.id===m.id&&dlgState.mode==='member'&&m.level===s.level&&!m.link&&dist2(m,s)<3.2){m.heading=Math.atan2(s.x-m.x,s.z-m.z);m.moving=false;m.pose='idle';return;}
  worldMember(m,dt);
 }
 // Osadník v novém světě: v noci dojde ke své palandě (lůžko dole/nahoře) a spí, ve dne se prochází po plošině, kde má palandu
 // (bez palandy po dílně): cíle jsou volná místa paluby (WorldWalk.free), cestu mezi plošinami najde WorldWalk.
 // Zakázka pracovníka (Jirka): dojde na místo práce (stejné jako u Marty), pracuje, po dokončení ohlásí. Vrací true, když má co dělat.
 function crewStep(m,dt){const k=C.crewProject(s,m.id);if(!k)return false;const p=sites[k];if(!p)return false;const c=C.crewOf(s,m.id),name=Com.byId(m.id)?.name||m.id,near2=m.level===s.level||Math.hypot(m.x-s.x,m.z-s.z)<9;
  if(!c.job||Math.hypot(m.x-p[0],m.z-p[2])>1.2||(m.level|0)!==WorldWalk.levelAt(s,p)){if(!worldGo(m,p,dt))return true;
   if(!c.job){C.crewBegin(s,m.id,k);if(near2)say2(name,(k.startsWith('make:')?'Jdu vyrobit ':'Jdu postavit ')+C.martaNames[k]+'.',3200);}}
  m.heading=Math.atan2(p[0]-m.x,p[2]-m.z)||m.heading;m.moving=false;m.pose='work';const r=C.crewWork(s,m.id,dt);
  if(r){m.pose='idle';if(r.done)say2(name,(r.key.startsWith('make:')?'Hotovo, vyrobil jsem '+C.martaNames[r.key]+'. Je ve skladu.':'Hotovo, postavil jsem '+C.martaNames[r.key]+'.'+(r.bonus?' Z uřezaných větví zbyla kláda, dal jsem ji k ostatním.':'')),4200);}
  return true;}
 // ----- Večer u ohně (evening-fire.js): kdo nemá práci, sejde se před setměním u ohniště, sedne si na zem a povídá si -----
 function fireCtx(){const d=s.d2,it=s.world&&WorldGame.fixture(s,'fire'),v=it&&Platforms.get(s,it.pl);if(!v||v.state!=='built')return null;const [x,z]=WorldGame.centre(v,it),len=C.dayLength(s.day,fast);
  return {frac:len>0?(d.clock||0)/len:0,night:atNight()||C.isRest(s),dead:!!s.d2dead,fire:{x,y:v.y,z,level:v.n},free:(px,pz)=>WorldWalk.free(v,px,pz),go:(m,p,dt)=>worldGo(m,p,dt),
   fuel:()=>d.fuel||0,addLog:()=>{if((s.inv.klady|0)<1)return false;s.inv.klady--;d.fuel=1;return true;},
   mood:(id,n)=>{const c=Com.ensure(s);c.foodMood ||= {};c.foodMood[id]=Math.max(0,Math.min(100,Com.moodOf(s,id)+n));}};}
 const fireIds=()=>['marta',...(Com?.ensure(s)?.members||[]).map(m=>m.id)];
 function fireStep(m,dt){const ctx=window.EveningFire&&fireCtx(),E=window.EveningFire;if(!ctx||!E.active(s,ctx)){m.fireSit=false;return false;}
  const st=E.state(s),r=E.step(s,m,fireIds(),ctx,dt);if(!r){m.fireSit=false;return false;}m.pose='idle';
  if(!st.announced){st.announced=true;const who=m.id==='marta'?'Marta':Com.byId(m.id)?.name||'';if(who&&(m.level===s.level||Math.hypot(m.x-s.x,m.z-s.z)<12))say2(who,'Pojďte k ohni. Ať den nekončí jen prací.',4200);}
  if(r.lit&&(m.level===s.level||Math.hypot(m.x-s.x,m.z-s.z)<12))say2(m.id==='marta'?'Marta':Com.byId(m.id)?.name||'','Přiložím, ať to hřeje.',2600);
  return true;}
 function worldMember(m,dt){const slot=m.bed&&Com.bedSlots(s).find(b=>b.id===m.bed),it=slot&&WorldGame.item(s,slot.item),v=it&&Platforms.get(s,it.pl),
   home=v||Platforms.all(s).find(x=>x.state==='built'&&Platforms.reachable(s,x.id));m.chore=null;
  if(!home){m.moving=false;m.pose='idle';return;}
  // práce (stejné moduly jako ve starém světě, místa z nového světa): sběr jídla, Věřino vaření, Jirka a klády. Spící nevstává.
  if(!m.inBed&&!m.haul&&!m.carry&&updateMeal(m,dt))return;
  if(!m.inBed){const d=s.d2,food=!!(d.foodWork?.[m.id]?.job||d.foodWork?.[m.id]?.cargo);
   if(food&&!atNight()&&window.FoodWork&&FoodWork.step(s,m,foodWorkContext(m),dt))return;
   if(!food&&window.VeraCook&&m.id==='vera'&&VeraCook.step(s,m,veraWorkContext(m),dt))return;
   if(!food&&!m.carry&&!m.haul&&!atNight()&&C.CREW?.includes(m.id)&&crewStep(m,dt))return;
   if(!food&&window.MemberWork&&(Roles.active(s,m.id)==='drevo'||MemberWork.busy(m))){const wc=memberWorkContext(m);if(MemberWork.available(s,m,wc))C.setHauler(true);if(MemberWork.step(s,m,wc,dt))return;}
   if(!food&&!atNight()&&roleWork(m,dt))return;}
  if(!m.inBed&&!m.carry&&!m.haul&&!s.d2.foodWork?.[m.id]?.cargo&&!C.crewOf?.(s,m.id)?.job&&fireStep(m,dt))return;
  if(!m.inBed&&atNight()&&roleWork(m,dt))return;
  if(atNight()&&it){if(m.inBed){m.pose='sleep';m.moving=false;return;}const st=WorldGame.site(v,it),[cx,cz]=WorldGame.centre(v,it);
   if(worldGo(m,[st[0],v.y,st[2]],dt)){m.inBed=true;m.x=cx;m.z=cz;m.y=v.y;m.heading=(it.rot|0)%2?Math.PI/2:0;m.pose='sleep';m.moving=false;m.bedY=slot.slot?1.1:.45;}return;}
  if(m.inBed){m.inBed=false;const st=WorldGame.site(v,it);m.x=st[0];m.z=st[2];m.y=v.y;m.level=v.n;m.pose='idle';}
  if(atNight()){if(worldGo(m,[(home.rect[0]+home.rect[2])/2,home.y,(home.rect[1]+home.rect[3])/2],dt)){m.pose='sleep';m.moving=false;}return;}
  const t=m.idleTarget;if(!t||t.pl!==home.id||!WorldWalk.free(home,t.x,t.z)){const pts=[];
   for(let x=home.rect[0]+.4;x<=home.rect[2]-.4;x+=.5)for(let z=home.rect[1]+.4;z<=home.rect[3]-.4;z+=.5)if(WorldWalk.free(home,x,z)&&Math.hypot(x-m.x,z-m.z)>.65)pts.push([x,z]);
   if(!pts.length){m.moving=false;m.pose='idle';return;}const p=pts[((m.idleIndex=(m.idleIndex||0)+7)*31)%pts.length];m.idleTarget={pl:home.id,x:p[0],z:p[1]};m.idleWait=0;}
  const g=m.idleTarget;if(worldGo(m,[g.x,home.y,g.z],dt)){m.moving=false;m.pose='idle';m.idleWait=(m.idleWait||0)+dt;
   const names=['stretch','watch','hands','listen'];m.chore=names[(m.idleIndex||0)%names.length];m.chorePhase=Math.min(1,m.idleWait/6);if(m.idleWait>=6){m.idleTarget=null;m.chore=null;}}
 }
 function updateCommunity(dt){
  const d=s.d2;if(!Com||!d||s.day<2||s.d2dead)return;const c=Com.ensure(s);if(!atNight()&&s.day>=Com.FIRST_DAY){const back=Com.foodReturn(s,mealStock()).returned||[];if(back.length)say2(back.includes('marta')?'Marta':whoName(back[0]),back.includes('marta')?'Jsem zpátky. V regálu je zase jídlo, tak to zkusíme znovu.':'Jsem zpátky. Je tu zase co jíst.',8000);}
  if(!c.visitor&&!atNight()&&Com.arrivalDue(s,fast)){const id=Com.pickNext(s);if(id&&Com.spawnVisitor(s,id,{x:comFrom[0],y:0,z:comFrom[2]}).ok){
   say2(d.marta.here?'Marta':'Ty',d.marta.here?'Někdo se motá dole u žebříku. Jde sem sám. Nedělá nic zlého… zatím.':'Dole u žebříku stojí cizí člověk. Sám.',7500);}}
  const v=c.visitor;
  if(v){if(v.stage==='arriving'){if(moveToward(v,s.world?comWaitAt():comWait,dt,comSpeed())){v.stage='waiting';v.moving=false;}}
   else{v.moving=false;if(!s.level&&dist2(v,s)<7)v.heading=Math.atan2(s.x-v.x,s.z-v.z);}}
  C.setHauler(false); // Marta počká s instalací jen na pomocníka, který je právě dostupný (nastaví ho memberUpdate)
  for(const m of c.members)memberUpdate(m,dt);
  for(let i=leavers.length-1;i>=0;i--){const L=leavers[i];if(moveToward(L,comFrom,dt,comSpeed())||(L.t+=dt)>40)leavers.splice(i,1);}
  if(dlgState?.mode==='depot'&&!C.isDay(s))closeDialog();
  if(dlgState&&dlgState.mode!=='result'){const e=dlgState.mode==='visitor'?c.visitor:dlgState.mode==='member'?c.members.find(m=>m.id===dlgState.id):dlgState.mode==='martaArrival'?d.marta:dlgState.pos;
   const far=dlgState.mode==='martaArrival'?(e?.arrival!=='waiting'||Math.hypot(e.x-s.x,e.z-s.z)>3.6||atNight()):dlgState.mode==='bed'?(s.level!==dlgState.level||Math.hypot(s.x-dlgState.pos[0],s.z-dlgState.pos[2])>2.2):!e||e.level!==s.level||dist2(e,s)>3.6||(dlgState.mode==='visitor'&&atNight());
   if(far||s.climbing||s.wlink||(dlgState.mode==='trade'&&!Trader.present(s)))closeDialog();}
  // seznam postav pro scénu
  const list=[],ent=(key,m,extra={})=>list.push({key,id:m.id,look:Com.byId(m.id).look,x:m.x,y:m.y,z:m.z,heading:m.heading||0,moving:!!m.moving,climbing:m.climbing||0,climbPhase:m.climbPhase||0,pose:m.pose||'idle',fireSit:!!m.fireSit&&!m.moving,meal:m.meal,carry:m.carry||0,haul:m.haul?1:0,chore:m.chore,chorePhase:m.chorePhase,gesture:m.gesture,gestureTime:m.gestureTime||0,level:m.level||0,bedY:m.bedY,talking:!!(dlgState&&dlgState.id===m.id&&(dlgState.mode==='member'||dlgState.mode==='visitor')),...extra});
  if(v)ent('v:'+v.id,v);for(const m of c.members)ent('m:'+m.id,m);for(const L of leavers)ent('l:'+L.id,L);
  if(window.Trader&&Trader.present(s)){const [x,y,z]=Trader.POS,close=!s.level&&Math.hypot(s.x-x,s.z-z)<2.6; // obchodník není obyvatel: jen postava ve scéně, bez kolize
   list.push({key:'t:obchodnik',id:'obchodnik',look:Trader.LOOK,pack:true,x,y,z,heading:close?Math.atan2(s.x-x,s.z-z):Math.atan2(points.climb[0]-x,points.climb[2]-z),level:0,pose:'idle'});}
  if(list.length||peopleSent){art.setPeople&&art.setPeople(list);peopleSent=list.length>0;}
 }
 let peopleSent=false;
 // ----- nenápadné bubliny mezi existujícími postavami (npc-chat.js): jen zobrazení, nic nezamyká a neukládá se -----
 const chat=window.NpcChat?NpcChat.fresh():null;let chatShown=[];
 const chatActors=()=>{const d=s.d2,out=[],m=d.marta;
  if(m?.here&&Number.isFinite(m.x)&&(m.level>0||Com.settled(s)))out.push({id:'marta',name:'Marta',x:m.x,y:m.y||0,z:m.z,level:m.level||0,pose:m.pose,moving:!!m.moving,climbing:m.climbing||m.carryBed||m.tour,link:m.link,
   busy:!m.fireSit&&(!!d.job||['work','saw','bedwork'].includes(m.pose)||!!C.martaProject(s))});
  for(const x of Com?.ensure(s)?.members||[]){const k=Com.byId(x.id);if(!k||!Number.isFinite(x.x))continue;
   out.push({id:x.id,name:k.name,x:x.x,y:x.y||0,z:x.z,level:x.level||0,pose:x.pose,moving:!!x.moving,climbing:x.climbing,link:x.link,busy:!!x.haul||(x.carry|0)>0||!!(x.work&&x.work.ph&&x.work.ph!=='idle')||!!x.bridgeVisit||!!x.veraWork});}
  return out;};
 const chatCtx=()=>({fire:Object.values({m:s.d2.marta,...(Com?.ensure(s)?.members||[])}).filter(x=>x?.fireSit).length>=2,day:C.isDay(s)&&!atNight(),night:atNight(),late:(s.d2.clock||0)>C.dayLength(s.day,fast)*.7,rainSoon:C.rainyNight(s.day),martaWorking:!!s.d2.job||!!s.d2.queue.length,members:(Com?.ensure(s)?.members||[]).length,
  dead:!!s.d2dead,dialog:!!(dlgState||s.d2.talking||s.d2.shelfOpen||s.climbing||s.wlink),editor:!!(designerDeck||wireEdit),paused:!panel.hidden,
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
  if(st.mode==='martaArrival'){
   if(s.d2.marta.arrival!=='waiting'){closeDialog();return;}
   kids.push(el('h2','Marta'),el('p','„Ahoj! Viděla jsem kouř. Můžu k tobě nahoru?“','cd-say'));
   acts.append(btn('Pojď nahoru',()=>{if(C.inviteMarta(s)){closeDialog();say2('Marta','Děkuju. Jsem tesařka, snad ti budu moct pomoct.',6000);}}),btn('Počkej chvíli',closeDialog),btn('Zatím radši ne',()=>{C.deferMarta(s);dlgState={mode:'result',title:'Marta odchází',text:'„Rozumím. Zkusím to zase zítra.“'};renderDialog();}));
  }
  else if(st.mode==='visitor'){const v=c.visitor,k=v&&Com.byId(v.id);if(!k){closeDialog();return;}v.met=true;const stt=Com.status(s),can=Com.canAdmit(s),back=c.declined[k.id]!=null;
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
    if(h&&s.level)acts.append(btn(`Uvolnit ${sl.slot?'horní':'dolní'} lůžko`,()=>{Com.assignBed(s,sl.id,null);dlgState={...st,note:'Lůžko je volné.'};renderDialog();}));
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
  else if(st.mode==='missions'){const v=window.Missions?.status(s);if(!v){closeDialog();return;}missionView(st,v,kids,acts);}
  else if(st.mode==='trade'){kids.push(...tradeView(st));acts.append(btn('Zavřít',closeDialog));}
  else{kids.push(el('h2',st.title||''));for(const para of String(st.text||'').split('\n\n'))kids.push(el('p',para,'cd-say'));kids.push(el('p',comLine(Com.status(s)),'cd-status'));if(st.then==='missions')acts.append(btn('Poslouchat dál',()=>openMissions(true)));acts.append(btn('Zavřít',closeDialog));}
  dlg.setAttribute('aria-label',st.mode==='trade'?'Obchod s pocestným':st.mode==='missions'?'Volání o pomoc':'Rozhovor s přeživším');dlg.hidden=false;dlg.replaceChildren(...kids,acts);}
 // ----- volání o pomoc z rádia (missions.js) v témže panelu -----
 function openMissions(near){openDialog({mode:'missions',near:near===true,pos:{x:s.x,z:s.z,level:s.level}});dlg.scrollTop=0;}
 // Výsledek kroku mise: důležité věci v panelu, průběžné jako hláška.
 function missionResult(r){if(!r.ok){say2('Ty',r.reason||'Tohle teď nejde.',4500);return;}
  if(r.done!==undefined||r.clue){if(r.done!==undefined)focus=null;openDialog({mode:'result',title:r.title,text:r.text});}else say2('Ty',r.text,r.wrong?7500:3500);}
 function missionView(st,v,kids,acts){const stars=n=>'★'.repeat(n)+'☆'.repeat(3-n),level={1:'lehká',2:'střední',3:'těžká'},a=v.active;
  kids.push(el('h2','Volání o pomoc'),el('p',`${v.name} · pověst ${v.rep}${v.next?` z ${v.next.at}`:''} · splněno ${v.done}${v.streak>1?` · ${v.streak} v řadě`:''}${v.best>1?` (nejvíc ${v.best})`:''}`,'cd-status'));
  if(v.friends.length)kids.push(el('p',v.friends.map(f=>`${f.name}: ${f.n>=f.need?`přátelé, dar každý ${Missions.GIFT_EVERY}. den (${f.gift})`:`pomoc ${f.n}/${f.need}`}`).join(' · '),'cd-trait'));
  if(v.perks.length)kids.push(el('p','Výhody: '+v.perks.join(' '),'cd-trait'));if(v.next)kids.push(el('p',`Další stupeň ${v.next.name}: ${v.next.perk}`,'cd-trait'));
  if(a){kids.push(el('h3',`${stars(a.stars)} ${a.title}`),el('p',a.progress,'cd-status'),el('p',a.when,'cd-why'),el('p',a.text,'cd-say'),el('p',`Odměna: ${Missions.rewardText(a.reward)} · pověst +${a.rep}`,'cd-trait'));
   const go=k=>{focus=k;closeDialog();menu.open=false;};
   if(a.kind==='patrani'){acts.classList.add('ms-places');kids.push(el('p','Kam to podle vzkazu vypadá? Vyber místo a značka tě tam dovede.','cd-trait'));for(const id of Missions.IDS)if(!a.tried.includes(id)&&!a.steps.slice(0,a.got).includes(id))acts.append(btn(Missions.SITES[id].name,()=>go('misto:'+id)));}
   else if(Missions.target(s))acts.append(btn('Ukázat cestu',()=>go('mise')));
   acts.append(btn(st.sure?'Opravdu vzdát (konec řady, pověst −1)':'Vzdát misi',()=>{if(!st.sure){dlgState={...st,sure:true};renderDialog();return;}missionResult(Missions.abandon(s));}));}
  else{if(!v.offers.length)kids.push(el('p',v.on?'Dnes už je na vlnách ticho. Zítra se ozvou další.':'Rádio nemá proud. Nová volání neuslyšíš, dokud ho nezapojíš.','cd-trait'));else kids.push(el('p',(v.twoWay?'Slyší tě. Řekni, komu pomůžeš.':'Slyšíš je, oni tebe ne. Vyber si, komu půjdeš pomoct.')+' Najednou zvládneš jen jednu výpravu.','cd-trait'));
   if(v.offers.length&&!st.near){kids.push(el('p','Vydat se na pomoc můžeš přímo od rádia.','cd-why'));acts.append(btn('Ukázat cestu k rádiu',()=>{focus='radio';closeDialog();menu.open=false;}));}
   for(const o of v.offers){const row=el('div',null,'tr-row ms-row'),text=el('div'),b=btn(v.twoWay?'Slíbit pomoc':'Vydat se',()=>{const r=Missions.accept(s,o.idx);if(r.ok)focus=null;dlgState={...st,note:r.ok?'':r.reason};renderDialog();dlg.scrollTop=0;},!C.isDay(s)||!st.near);b.dataset.mission=o.idx;b.setAttribute('aria-label',`Přijmout misi: ${o.title}`);
    text.append(el('b',`${stars(o.stars)} ${o.title}`),el('small',`${level[o.stars]} · ${o.limit}`),el('p',o.text),el('small',`Odměna: ${o.rewardText} · pověst +${o.rep}`,'ms-reward'));row.append(text,b);kids.push(row);}}
  if(st.note)kids.push(el('p',st.note,'cd-why'));acts.append(btn('Zavřít',closeDialog));}
 // ----- pocestný obchodník (trader.js) v témže panelu -----
 function tradeView(st){const out=[el('h2','Pocestný obchodník'),el('p','Do setmění. Vrátí se za tři dny.','cd-trait')],N=Trader.NAMES;
  for(const o of Trader.status(s).offers){const row=el('div',null,'tr-row'),text=el('div'),b=btn('Vyměnit',()=>{const r=Trader.apply(s,o.id);st.note=r.ok?`Máš: ${N[o.get].toLowerCase()} +${o.getN}.`:r.reason;renderDialog();(dlg.querySelector(`[data-offer="${o.id}"]:not(:disabled)`)||dlg.querySelector('.cd-actions button')).focus();},!o.ok);
   b.dataset.offer=o.id;b.setAttribute('aria-label',`Vyměnit: ${o.giveN} ${N[o.give]} za ${o.getN} ${N[o.get]}`);
   text.append(el('b',`${N[o.give]} ${o.giveN} → ${N[o.get]} ${o.getN}`),el('small',`máš ${o.have} · dnes zbývá ${o.left}/${o.limit}`));if(!o.ok)text.append(el('small',o.reason,'cd-why'));row.append(text,b);out.push(row);}
  if(st.note){const n=el('p',st.note,'cd-status');n.setAttribute('role','status');out.push(n);}return out;}
 addEventListener('keydown',e=>{if(e.code==='Escape'&&['trade','missions'].includes(dlgState?.mode)&&panel.hidden){e.preventDefault();e.stopPropagation();closeDialog();}},true);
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
  const d=s.d2,c=Com.ensure(s),on=!!(d.beds&&Com.settled(s)&&s.day>=Com.FIRST_DAY)||c.members.length>0;comPanel.hidden=!on;if(!on)return;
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
  if(!m.here){if(m.arrival==='approaching'&&C.isDay(s)&&moveToward(m,points.climb,dt,1.8)){m.arrival='waiting';m.moving=false;say2('Marta','Ahoj! Viděla jsem kouř. Můžu k tobě nahoru?',8000);}return;}const P=plan.day2,d=s.d2;
  m.gestureTime=Math.max(0,(m.gestureTime||0)-dt);
  m.chore=null;if(atNight())m.fireSit=false;
  if(d.talking){
   if(!atNight()&&!s.d2dead&&(!d.job||d.job.actor==='marta')&&near([m.x,m.y,m.z],1.35)){
    if(d.job?.actor!=='marta'){m.heading=Math.atan2(s.x-m.x,s.z-m.z);m.moving=false;m.pose='idle';return;}
   }else{
   d.talking=d.assigning=false;m.gestureTime=0;say2('Marta','');
   }
  }
  if(updateMeal(m,dt))return;
  const home=d.martaHome,homeLevel=home?.level??2,homeBed=home?.bed||P.martaBed,bed=[-1.4,H1,-1.1];
  if(s.world){const b=WorldGame.bedOf(s,'martaBed');if(atNight()&&!b){const sp=martaFloorSpot(m);if(sp&&martaGo(m,[sp.x,sp.y,sp.z],sp.level,dt)){m.heading=sp.heading;m.pose='sleep';}return;} // bez postele spí Marta na dílně
   if(atNight()&&b){if(m.inBed){m.pose='sleep';m.moving=false;return;}if(martaGo(m,b.site,b.level,dt)){m.inBed=true;m.x=b.at[0];m.z=b.at[2];m.y=b.y;m.heading=b.heading;m.pose='sleep';m.moving=false;}return;}
   if(m.inBed){m.inBed=false;if(b){m.x=b.site[0];m.z=b.site[2];m.y=b.y;m.level=b.level;}}}
  m.pose='idle';m.chore=null; // drobná činnost jen tehdy, když ji Marta opravdu dělá (větev idleChores ji nastaví znovu)
  if(m.tour){
   if(!martaGo(m,home?.landing||[-4.45,upper[1],-2.15],homeLevel,dt))return;
   if(m.tour===1){m.tour=2;m.tourTime=2.7;say2('Marta','Tady je slyšet vítr. Ne škrábání pod žebříkem. … Mám vlastní místo. Děkuju.',7800);}
   m.heading=-1.5;m.chore='rail';m.chorePhase=1-m.tourTime/2.7;m.tourTime-=dt;if(m.tourTime<=0)m.tour=0;return;
  }
  if(d.job?.actor==='marta'){m.moving=false;m.pose='work';m.fireSit=false;return;}
  if(s.world&&!d.talking&&!m.carryBed){m.id='marta';if(fireStep(m,dt))return;}
  const build=C.martaProject(s);
  if(build){const p=sites[build],level=lvOf(p);
   const pos=p;
   if(martaGo(m,pos,level,dt)&&C.beginMarta(s,build)){m.heading=Math.atan2(p[0]-m.x,p[2]-m.z);m.pose='work';d.job.site=p;say2('Marta',build==='install'?'Máš to hotové? Dobře, jdu to nainstalovat.':'Pustím se do toho: postavím '+C.martaNames[build]+'.',3800);}return;
  }
  if(m.link){martaGo(m,P.sawWork,1,dt);return;}
  if(d.saw&&C.canBuildBeds(s)){m.pose=martaGo(m,bed,1,dt)?'bedwork':'idle';return;}
  if(!d.saw||d.stock>0||!d.deck2){if(martaGo(m,P.sawWork,1,dt)){m.heading=Math.atan2(P.saw[0]-P.sawWork[0],P.saw[2]-P.sawWork[2]);m.pose=!d.saw?'buildSaw':d.stock?'saw':'idle';}return;}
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
  const d=s.d2,onGround=!s.level&&!s.climbing&&!s.down&&!s.d2dead&&!s.wlink&&!onTrip();
  const night=atNight();
  // krysy: první se objeví, jakmile hráč nese první klády; max 2 naráz
  if(!night&&onGround){
   d.ratTimer-=dt;const alive=d.rats.filter(r=>!r.gone&&r.hp>0).length;
   if(d.ratTimer<=0&&alive<2&&onGround){d.ratTimer=fast?8:16;
    const e=lairNear(d.ratSeq+1);
    d.rats.push({id:++d.ratSeq,x:e[0],z:e[1],home:e,heading:0,hp:2,stun:0,kx:0,kz:0,bite:.6,dead:0,gone:false,flee:0,moving:false});
    if(!d.warned){d.warned=true;say2(d.marta.level?'Marta':'Ty',d.marta.level?'Za tebou! Ke žebříku, rychle!':'To je krysa? Málem jako pes. Klacek, nebo zpátky k žebříku.',5200);}}
  }
  // Hnízdo z mise: krysy vybíhají z okruhu kolem něj, dokud jich nepadne tolik, kolik chce zadání.
  const nest=onGround&&!night?window.Missions?.nest(s):null;
  if(nest)for(let i=0;i<nest.n;i++){const a=(d.ratSeq+1)*2.399,x=clamp(nest.pos[0]+Math.cos(a)*5,WORLD[0]+.5,WORLD[2]-.5),z=clamp(nest.pos[2]+Math.sin(a)*5,WORLD[1]+.5,WORLD[3]-.5);
   d.rats.push({id:++d.ratSeq,nest:true,x,z,home:[x,z],heading:0,hp:2,stun:0,kx:0,kz:0,bite:.6+i*.3,dead:0,gone:false,flee:0,moving:false});}
  for(const r of d.rats){
   if(r.gone)continue;
   if(r.dead){r.dead=Math.max(0,r.dead-dt);if(!r.dead)r.gone=true;continue;}
   if(r.kx||r.kz){r.x+=r.kx*dt;r.z+=r.kz*dt;r.kx*=Math.pow(.02,dt);r.kz*=Math.pow(.02,dt);if(Math.hypot(r.kx,r.kz)<.05)r.kx=r.kz=0;}
   if(r.stun>0){r.stun-=dt;r.moving=false;continue;}
   const dx=s.x-r.x,dz=s.z-r.z,dist=Math.hypot(dx,dz);
   if(night||!onGround||r.flee>0){ // hráč je nahoře: krysa chvíli čenichá pod žebříkem a pak zmizí v lese
    r.flee=(r.flee||0)+dt;const away=r.home||lairNear(r.id);
    if(r.flee<3){const fc=groundFoot();moveToward(r,[fc[0]+Math.sin(r.id)*1.2,0,fc[2]+1+Math.cos(r.id)*.6],dt,1.6);}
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
   else{const fc=groundFoot(),a=z.id*1.57+.5,spot=s.world?[fc[0]+Math.cos(a)*1.4,0,fc[2]+Math.sin(a)*1.4]:[fc[0]+Math.cos(a)*1.4,0,Math.max(-.2,fc[2]+Math.sin(a)*1.1)];if(moveToward(z,spot,dt,.8))z.heading=Math.atan2(fc[0]-z.x,(s.world?fc[2]:TOP[2])-z.z);}
  }
 }
 // Poloha ohniště, kozlíku a regálu podle s.d2.fixtures: pole P.fire/P.saw/P.sawWork a C.sites se mění na místě (drží je odkazem scéna i akce).
 function syncFixtures(){if(!s.d2)return;C.syncFixtures(s);for(const [k,id] of [['fire','fire'],['saw','saw'],['sawWork','sawWork']]){const p=C.fixturePos(s,id);P[k][0]=p[0];P[k][2]=p[1];if(s.world)P[k][1]=WorldGame.fixtureY(s,id);}
  if(s.world){if(window.ForestJunk&&window.NpcIdle&&s.day>=ForestJunk.DAY&&s.d2.junk?.day!==s.day)ForestJunk.ensure(s,(x,z)=>groundSafe([x,z],[x,z]));
   const fs=WorldGame.items(s).filter(i=>i.type==='fire');if(fs.length>1){let best=null,bd=1e9;for(const i of fs){const v=Platforms.get(s,i.pl);if(!v)continue;const [x,z]=WorldGame.centre(v,i),dd=Math.hypot(x-s.x,z-s.z)+(v.n===s.level?0:50);if(dd<bd){bd=dd;best=[x,v.y,z];}}if(best){P.fire[0]=best[0];P.fire[1]=best[1];P.fire[2]=best[2];}}}} /* více ohnišť: akce u nejbližšího */
 function update2(dt){
  if(window.Radio?.sync(s))say2('Ty','Stůl je pryč, rádio mám zase u sebe.',5000); // stůl zmizel, nebo se přesunul
  if(window.Missions){C.pack.cap=Missions.cap(s);const late=Missions.tick(s,dt);if(late)say2('Ty',late,6000);} // pověst zvětšuje batoh; běh s balíčkem má čas
  syncFixtures();s.time+=dt;s.moving=false;s.harvesting=false;const d=s.d2,P=plan.day2;
  if(d.gardenDeck&&!d.bridgeEast&&d.gardenHome!=='marta')d.bridgeEast=true;d.gardenDeck=!!d.bridgeEast; // pěstební plošina = lávka bridgeEast
  const playerJob=d.job&&!d.job.actor;
  s.hurt=Math.max(0,s.hurt-dt);s.swing=Math.max(0,s.swing-dt);s.working=playerJob?1:s.swing;
  if(s.d2dead){if(wfQ)wfClose();if(rollbackFailed)return; // po smrti nezůstane otevřený návrh plošiny
   const left=Math.max(0,s.d2dead-dt);if(left)s.d2dead=left;else if(!resetDay2())rollbackFailed=true;return;}
  s.sytost=Math.max(0,s.sytost-(fast?C.HUNGER_RATE_FAST:C.HUNGER_RATE)*dt);
  if(s.sytost<=0){s.d2dead=fast?3:6;s.deathWhy='Umřel jsi hlady.';}
  if(s.level&&s.day>=2&&!atNight()&&s.zdravi<100)s.zdravi=Math.min(100,s.zdravi+dt*2*(window.Depot?.healRate(s)||1)); // nahoře se hojí
  if(s.nap){s.nap+=dt;if(s.nap>=3){s.nap=0;d.fatigue=Math.max(0,d.fatigue-.2);}}
  else if(C.isRest(s)||playerJob||onTrip()){}
  else worldMove(dt);
  // sběr klád z padlých kmenů – jediná práce, kvůli které se musí dolů
  let nearLog=false;
  for(let i=0;i<P.logs.length&&!s.level&&!s.climbing&&!playerJob;i++){if(d.piles[i]<=0)continue;const [lx,,lz]=P.logs[i];if(Math.hypot(s.x-lx,s.z-lz)<.9&&!nearestRat(1.5)){nearLog=true;s.harvesting=true;if(!Number.isFinite(s.harvest2)||s.harvest2<0)s.harvest2=0;s.harvest2+=dt;const rate=fast?.25:1.1;while(s.harvest2>=rate&&d.piles[i]>0){d.piles[i]--;s.inv.klady++;s.harvest2-=rate;}break;}}
  if(!nearLog)s.harvest2=0;
  // Brambory dozrají za 240 s; zálivka ×2,2 ≈ 110 s. ?rychle=1: 60 s.
  if(d.planted&&!d.harvested)d.grow=Math.min(1,d.grow+dt*(d.watered?2.2:1)/(fast?60:240));
  updateMarta(d.marta,dt);updateThreats(dt);updateCommunity(dt);updateChat(dt);if(window.Wires){Wires.tick(s,dt);updatePowerHud(dt);} // baterie: nabití/vybití v herním čase
  const previous=s.day,vBefore=d.community?.visitor?{...d.community.visitor}:null,wasNight=atNight(),job=d.job?.key,actor=d.job?.actor,hadBeds=d.beds;d.workDuration=fast?1:3;C.tick(s,dt,fast);
  if(d.marta.here&&!d.marta.greeted&&d.marta.level===1){d.marta.greeted=true;say2('Marta','Když jsem zahlédla kouř, poprvé za celý den jsem se nebála, že jsem tu sama.',9500);}
  if(job&&!d.job){if(focus===job)focus=null;
   if(actor==='marta'&&/^make:/.test(job))say2('Marta',`Hotovo: ${C.martaNames[job]} je u kozlíku. Rozestav si to v designéru plošiny („Navrhnout plošinu“).`,6500);
   else if(actor==='marta'&&d.branchLog===job){delete d.branchLog;say2('Marta','Hotovo. Větve, co překážely, jsem uřezala – jedna byla tak silná, že z ní je kláda. Dala jsem ji k ostatním.',6500);}
   else if(actor==='marta')say2('Marta','Hotovo. Můžeš se přijít podívat.',4200);
   else if(job==='roof'&&d.marta.level)say2('Marta','Tohle snad vydrží. Poprvé za dlouho se na noc netěším jen proto, aby už byla za mnou.',8500);
   else if(job==='wheel')say2(d.marta.here?'Marta':'Ty',d.marta.here?'Slyšíš to? Ten potok konečně pracuje i pro nás. Teď ještě lampu a kabel.':'Kolo se točí a dynamo hučí. Teď lampu a kabel.',8000);
   else if(job==='collector')say2(d.marta.here?'Marta':'Ty',d.marta.here?(d.cover?'Pod plachtou to bude stékat rovnou do sudu. Teď už jen aby pršelo.':'Bez střechy toho moc nenachytá. Ale i trocha je lepší než lézt dolů.'):'Sud stojí. Až zaprší, bude voda.',7000);}
  if(!hadBeds&&d.beds)say2('Marta','Dvě postele. Ta u kraje je moje. Když neusnu, aspoň uvidím hvězdy.',8000);
  if(!wasNight&&atNight()&&s.day>=Com.FIRST_DAY){const r=Com.foodEndDay(s);if(hungerNews(r))d.hungerSaid=s.day;}
  if(!wasNight&&atNight()&&d.marta.level&&d.marta.here&&d.hungerSaid!==s.day){const rain=C.rainyNight(s.day);say2('Marta',rain?(d.cover?'Slyšíš ty kapky? Aspoň dneska zůstanou venku.':'Začíná kapat. Zalez nahoru. Mokrá prkna přežijeme.'):s.level?'Dneska je ticho. Jen ten les dole nespí.':'Je tma! Nahoru, hned!',8000);}
  const len=C.dayLength(s.day,fast);
  if(s.day>=2&&C.isDay(s)&&!d.duskWarned&&d.clock>len*.72){d.duskWarned=true;say2(d.marta.here?'Marta':'Ty',s.level?'Stmívá se. Dodělej, co musíš, a pak spát.':'Stmívá se! Vrať se nahoru, než z lesa vylezou.',7000);
   const raid=window.Defense?.dusk(s);if(raid)setTimeout(()=>{if(s.d2===d&&!s.d2dead)say2('Osada',raid,7000);},7000);}
  {const hum=!wasNight&&atNight()&&window.Voice?.night(s);if(hum)setTimeout(()=>{if(s.d2===d&&!s.d2dead&&C.isNight(s))say2('Vysílačka',hum,8000);},8000);}
  if(vBefore&&!d.community.visitor&&atNight()&&!leavers.some(L=>L.id===vBefore.id)){leavers.push({...vBefore,key:'l',moving:true,t:0});if(dlgState&&dlgState.mode==='visitor')closeDialog();}
  if(previous!==s.day){focus=null;morning3=JSON.stringify(withWorld(s));const cm=d.community?.morningMsg||[];if(window.Beacon&&d.beacon?.doneDay!=null){const h=d.beacon.haven,ep=!d.beacon.seen?Beacon.epilogue:h?.doneDay!=null&&!h.seen?Beacon.havenEpilogue:null;
    if(ep){if(ep===Beacon.epilogue)d.beacon.seen=true;else h.seen=true;morning3=JSON.stringify(withWorld(s));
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
 let firstQuiet=null;
 function act(){if(s.day===1&&s.stage==='done'){startDay2Now();return;}if(s.day>=2){act2();return;}if(!ready()||s.working)return;if(s.stage==='sleep'){firstQuiet=null;clear();s.stage='settling';s.heading=0;}else if(s.stage==='build'){s.working=1.5;s.heading=Math.atan2(points.build[0]-(plan.left+plan.right)/2,points.build[2]-(plan.back+plan.front)/2)+Math.PI;}else{s.x=points.climb[0];s.z=points.climb[2];s.climbing=.001;}}
 function stop(e){if(!drag||(e&&e.pointerId!==drag.id))return;const id=drag.id;drag=null;jx=jz=0;stick.hidden=true;knob.style.transform='';if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);}
 canvas.addEventListener('pointerdown',e=>{if(drag||!e.isPrimary||e.button!==0||s.climbing||!panel.hidden||designerDeck||wireEdit)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);stick.style.left=e.clientX+'px';stick.style.top=e.clientY+'px';stick.hidden=false;});
 canvas.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const x=e.clientX-drag.x,z=e.clientY-drag.y,d=Math.hypot(x,z),k=1/Math.max(46,d);jx=d>4?x*k:0;jz=d>4?z*k:0;knob.style.transform=`translate(${46*jx}px,${46*jz}px)`;});
 for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,stop);
 function clear(){keys.clear();stop();}
 addEventListener('blur',clear);document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});
 const movement=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
 function turnCamera(dir){if(document.body.dataset.ready!=='1'||!panel.hidden||designerDeck||wireEdit||s.climbing||s.down||s.upperClimb)return;art.turnCamera?.(dir);}
 $('camera-left').onclick=()=>turnCamera(-1);$('camera-right').onclick=()=>turnCamera(1);
 const editing=e=>e.target.matches?.('input,textarea,select,[role="textbox"],#plank-request')||e.target.isContentEditable;
 document.addEventListener('focusin',e=>{if(editing(e))clear();});
 addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||editing(e)||!panel.hidden||designerDeck||wireEdit||!dlg.hidden)return;
  if(!e.repeat&&(e.code==='KeyQ'||e.code==='KeyR')){e.preventDefault();turnCamera(e.code==='KeyQ'?-1:1);}
  if(e.code==='KeyM'&&!e.repeat&&s.day>=2){e.preventDefault();minimap?.toggle();}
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
  withWorld(s); // nový svět: dílnu postavíš první noc
  if(s.world&&s.day===1){const h=s.world.platforms[0];if(s.built&&h&&h.state!=='built'){h.state='built';s.world.rev=(s.world.rev|0)+1;}if(s.level===1&&!s.climbing){const v=Platforms.byLevel(s,1);if(v)s.y=v.y;}}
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
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.defaultPrevented&&menu.open&&$('stocks')?.hidden&&panel.hidden&&!designerDeck&&!wireEdit){menu.open=false;menuSummary.focus();e.preventDefault();}});
 const section=(id,title)=>{const e=document.createElement('section');e.id=id;e.hidden=true;const h=document.createElement('h3');h.className='menu-h';h.textContent=title;e.append(h);menuBody.append(e);return [e,h];};
 const [guide,guideTitle]=section('campaign-guide','Kompas');
 [comPanel,comTitle]=section('community-panel','Komunita');comBody=document.createElement('div');roleBox=document.createElement('div');roleBox.id='role-list';roleBox.hidden=true;comPanel.append(roleBox,comBody);
 // Volání o pomoc: přehled odkudkoli, vydat se jde jen od rádia.
 const R0=()=>!!window.Radio?.live(s)&&near(sites.storyRadio,1);
 const [missionPanel]=section('missions-panel','Volání o pomoc'),missionLine=document.createElement('p'),missionOpen=document.createElement('button');missionOpen.type='button';missionOpen.textContent='Přehled volání';missionPanel.append(missionLine,missionOpen);
 missionOpen.onclick=()=>{menu.open=false;openMissions(R0());};
 const missionTimer=document.createElement('div');missionTimer.id='mission-timer';missionTimer.hidden=true;missionTimer.setAttribute('role','timer');document.body.append(missionTimer);
 function updateMissions(){const v=window.Missions?.status(s);missionPanel.hidden=!v;const left=window.Missions?.timer(s);missionTimer.hidden=left==null||!!s.d2dead;if(left!=null){const t=`Balíček: ${left} s`;if(missionTimer.textContent!==t)missionTimer.textContent=t;missionTimer.classList.toggle('low',left<=8);}
  if(!v)return;const t=v.active?`${v.active.title}: ${v.active.progress} ${v.active.when}`:`${v.name}, pověst ${v.rep}. ${v.offers.length?`Volání: ${v.offers.length}.`:v.on?'Další volání zítra.':'Rádio nemá proud.'}`;if(missionLine.textContent!==t)missionLine.textContent=t;}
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
 function updateNeed(){const m=s.day>=2&&Com.settled(s)&&s.d2.marta?.here&&C.isDay(s)&&!s.d2dead?C.martaNeeds(s):null;
  const sig=JSON.stringify(m&&[m.key,m.state,m.ok,m.text,m.rows.map(r=>[r.key,r.need,r.inv,r.shelves.map(x=>[x.id,x.n])]),(m.waiting||[]).map(w=>w.text)]);if(sig===needSig)return;needSig=sig;
  needCard.hidden=!m;if(!m){needCard.replaceChildren();return;}
  needCard.dataset.ok=m.ok?'1':'0';needCard.dataset.state=m.state;
  const mk=(tag,txt,cls)=>{const e=document.createElement(tag);e.textContent=txt;if(cls)e.className=cls;return e;};
  const head=mk('b',(m.state==='job'?'Marta staví: ':'Marta čeká na materiál: ')+m.name,'bn-head');if(m.state==='queue'&&m.ok)head.textContent='Marta další v řadě: '+m.name;
  const rows=m.rows.map(r=>{const li=document.createElement('li');li.dataset.ok=r.ok?'1':'0';li.dataset.key=r.key;
   li.append(mk('span',`${r.ok?'✓':'✗'} ${r.label}: `,'bn-k'),mk('b',`${r.have} / ${r.need}`,'bn-n'),mk('small',`batoh ${r.inv}${r.shelves.map(x=>` + ${x.name.replace(/^regálu/,'regál')} ${x.n}`).join('')}`,'bn-src'));return li;});
  const list=document.createElement('ul');list.append(...rows);
  const foot=mk('small',m.rows.length?(m.ok?'Materiál stačí. Bere se nejdřív z regálů, pak z batohu.':'Chybí '+m.rows.filter(r=>!r.ok).map(r=>r.shortText.replace(/^(\d+) /,'$1× ')).join(', ')+'.'+(m.where?.length?' Odkud: '+m.where.join('; ')+'.':' Ulož je do regálu nebo je nes v batohu.')):'Tahle zakázka nepotřebuje materiál.','bn-foot');
  const wait=(m.waiting||[]).map(w=>mk('small','Čeká: '+w.text,'bn-wait'));wait.forEach(e=>{e.style.display='block';e.dataset.wait='1';});
  if(m.state==='queue'&&!m.ok&&!m.rows.some(r=>!r.ok)){foot.textContent=m.text;}
  needCard.replaceChildren(head,list,foot,...wait);}
 const dialogueWorld=document.createElement('p');dialogueWorld.id='dialogue-world';dialogueWorld.hidden=true;dialogueWorld.setAttribute('aria-hidden','true');document.body.append(dialogueWorld);
 function paintDialogue(){
  try {
  const line=window.D2UI?.speech?.();let pos=null;
  const editing=!!(designerDeck||wireEdit);
  document.body.classList.toggle('dialogue-editor',editing);
  if(editing){dialogueWorld.hidden=true;window.D2UI?.worldVisible?.(false);return;}
  if(line&&art.projectDialogue&&s.d2){
   if(line.speaker==='Ty')pos=[s.x,s.y||0,s.z];
   else if(line.speaker==='Marta'){const m=s.d2.marta;if(m&&(m.here||m.arrival==='approaching'||m.arrival==='waiting'))pos=[m.x,m.y||0,m.z];}
   else {const actors=art.peopleDebug?.()||[],matches=actors.filter(a=>a.visible&&Com?.byId(a.id)?.name===line.speaker);if(matches.length===1)pos=matches[0].pos;}
  }
  if(!pos||!pos.every(Number.isFinite)){dialogueWorld.hidden=true;if(!line){dialogueWorld.replaceChildren();delete dialogueWorld.dataset.line;}window.D2UI?.worldVisible?.(false);return;}
  if(dialogueWorld.dataset.line!==line.speaker+'|'+line.text){const b=document.createElement('b');b.textContent=line.speaker+':';dialogueWorld.replaceChildren(b,document.createTextNode(line.text));dialogueWorld.dataset.line=line.speaker+'|'+line.text;}
  dialogueWorld.hidden=false;dialogueWorld.style.visibility='hidden';
  const canvas=art.canvas.getBoundingClientRect(),q=art.projectDialogue([pos[0],pos[1]+1.95,pos[2]]),rect=dialogueWorld.getBoundingClientRect();
  const obstacles=[...document.querySelectorAll('header,.supply,#gear,#d2ui,#camera-controls,footer,#top-status,#left-hud,#campaign-nav,#build-need,#community-dialog,#settings,#minimap')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').map(e=>e.getBoundingClientRect());
  const p=window.DialoguePlacement?.place?.({x:q.x+canvas.left,y:q.y+canvas.top,depth:q.depth},{width:rect.width,height:rect.height},{width:innerWidth,height:innerHeight},obstacles);
  dialogueWorld.hidden=!p;dialogueWorld.style.visibility='';if(p){dialogueWorld.style.left=p.left+'px';dialogueWorld.style.top=p.top+'px';}window.D2UI?.worldVisible?.(!!p);
  } catch (_) { dialogueWorld.hidden=true; dialogueWorld.style.visibility=''; try { window.D2UI?.worldVisible?.(false); } catch (_) {} }
 }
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
 const chatCtxBlocked=()=>!!(dlgState||s.d2?.talking||designerDeck||wireEdit||!panel.hidden||atNight());
 window.korunariChat=()=>({shown:chatShown.map(b=>({...b})),dom:chatEl&&!chatEl.hidden?{speaker:chatEl.dataset.speaker,name:chatEl.children[0].textContent,text:chatEl.children[1].textContent,rect:chatEl.getBoundingClientRect().toJSON()}:null,state:chat?JSON.parse(JSON.stringify({cool:chat.cool,cur:chat.cur,ended:chat.ended,pair:chat.pair})):null,actors:chatActors()});
 const [queuePanel,queueTitle]=section('marta-queue','Martiny zakázky');
 const queueList=document.createElement('ol');queuePanel.append(queueList);
 let queueSignature='';
 function updateQueue(){const d=s.d2,j=d.job;
  queuePanel.hidden=!Com.settled(s)||!d.marta.here;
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
  const vis=s.d2.community?.visitor,tarp=window.Scrap&&Scrap.status(s).find(x=>x.id==='near'&&!x.done),opts=atNight()?[]:[['wood','Klády z lesa'],...(window.Missions?.unlocked(s)?[...(Missions.target(s)?[['mise','Mise: '+Missions.active(s).title]]:[]),['radio','Rádio']]:[]),...(focus?.startsWith('misto:')?[[focus,'Pátrání: '+Missions.SITES[focus.slice(6)].name]]:[]),...(tarp?[['tarpScrap','Plachta – rezavý plot u cesty']]:[]),...(window.ForestJunk&&ForestJunk.list(s).length?[['junk','Šrot v lese']]:[]),...(vis&&vis.stage==='waiting'?[['visitor','Příchozí u žebříku: '+Com.byId(vis.id).name]]:[]),...orders.filter(k=>C.can(s,k)).map(k=>[k,C.labels[k]]),...(window.Scrap?Scrap.forest(s).filter(x=>!x.wait).map(x=>['les:'+x.id,`Východní les: ${x.name}`]):[])];
  guide.hidden=!opts.length;const key=JSON.stringify(opts);if(key===menuKey)return;menuKey=key;
  objectiveMenu.replaceChildren(new Option('Ukázat cestu…',''),...opts.map(([k,label])=>new Option(label,k)));objectiveMenu.value=focus||'';
 }
 function uiDay2(){
  updateObjectives();updateQueue();updateNeed();updateOpportunities();updateMissions();updateCommunityMenu();menu.hidden=!hud?.desktop.matches&&guide.hidden&&opportunities.hidden&&queuePanel.hidden&&comPanel.hidden;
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
  hud?.set({phase:$('phase').textContent,health:s.zdravi,food:s.sytost,fatigue:d.fatigue*100,pack,stock:stocks&&{...stocks.summary,...Object.fromEntries(['hrebiky','srot'].map(k=>[k,stocks.rows.find(r=>r.key===k)?.total||0]))},people:community?`${community.count} / ${community.capacity}`:null,mood:window.Community?.averageMood(s),safety:window.Defense?.hud(s),seconds:C.isDay(s)?Math.max(0,Math.ceil(C.dayLength(s.day,fast)-d.clock)):null});
 }
 function ui(){
  if(s.day>=2){uiDay2();return;}
  guide.hidden=queuePanel.hidden=true;
  if(s.stage!=='sleep'||s.moving)firstQuiet=null;
  const run=s.stage==='escape'?EscapeRun.panel(s.intro,s.x,s.z):null,near=!!run?.[3]||ready()&&!s.working,done=s.stage==='done',token=[s.stage,s.wood,near,!!s.climbing,!!s.working,firstQuiet,run?.join()].join('|');
  if(token!==signature){signature=token;const [number,title,hint,label]=run||copy[s.stage],canRestart=done||s.stage==='caught';document.body.dataset.stage=s.stage;$('step').textContent=number;$('objective').textContent=title;$('hint').textContent=firstQuiet==='look'?'Mezi stromy se ztrácí les. Tady nahoře je zatím bezpečno.':firstQuiet==='sit'?'Na chvíli si vydechneš. Až budeš chtít, můžeš jít spát.':hint;$('wood').textContent=`${s.wood} / ${plan.cost}`;action.hidden=!label;action.disabled=!near;restart.textContent=s.stage==='caught'?'Zkusit znovu':'Hrát znovu';action.textContent=s.climbing?'Lezu nahoru…':s.working?'Stavím…':label||'';restart.hidden=!canRestart;$('commands').hidden=!label&&!canRestart;$('phase').textContent=done||s.stage==='search'?'01 · NOC':'01 · SOUMRAK';
   extraActions.replaceChildren(...(s.stage==='sleep'?[{label:firstQuiet==='sit'?'Vstát':'Posadit se',mode:firstQuiet==='sit'?null:'sit'},{label:firstQuiet==='look'?'Vstát':'Rozhlédnout se',mode:firstQuiet==='look'?null:'look'}]:[]).map(({label,mode})=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>{clear();firstQuiet=mode;};return b;}));}
  document.body.classList.toggle('zasah',s.hurt>0||s.stage==='caught');
  hud?.set({phase:$('phase').textContent,health:s.zdravi,boards:$('wood').textContent});
  const p=firstTarget();marker.hidden=!p||!!s.climbing||!!firstQuiet;if(!marker.hidden){const [x,y]=art.project([p[0],p[1]+.28,p[2]]),inset=hud?.sceneLeft||0;marker.style.left=(inset?Math.max(inset+34,x):x)+'px';marker.style.top=y+'px';marker.classList.toggle('edge',!!inset&&x<inset+34);}
 }
 const firstTarget=()=>s.stage==='escape'?points[s.intro.atClearing?'wood':escapeRoute[Math.min(s.intro.leg|0,escapeRoute.length-1)]]:points[s.stage];
 window.korunariCamera=()=>art.cameraState?.();
 window.korunariProject=p=>art.project(p); // jen pro testy: světový bod → pixely
 window.korunariTrees=()=>art.trees?.()||null; // jen pro testy: středy kmenů ve scéně
 // Read-only snapshot for running gesture smoke tests against the live preview.
 window.firstNight=()=>({target:s.day===1?firstTarget()?.slice():null,x:s.x,y:s.y,z:s.z,built:s.built,health:s.zdravi,quiet:firstQuiet,sleeping:s.day===1&&s.stage==='done',escapeLeadGained:s.intro.escapeLeadGained,climbed:!!s.intro.climbed,threatMode:s.intro.mode,occluded:art.occluded?art.occluded():null,points:Object.fromEntries(Object.entries(points).map(([k,p])=>[k,p.slice()]))});
 window.secondDay=()=>({day:s.day,stage2:s.stage2,sytost:s.sytost,zdravi:s.zdravi,dead:s.d2dead,deathWhy:s.deathWhy,rats:s.d2?s.d2.rats.filter(r=>r.hp>0).map(r=>[+r.x.toFixed(2),+r.z.toFixed(2)]):[],ratsKilled:s.d2?s.d2.ratsKilled:0,zombies:s.d2?s.d2.zombies.map(z=>[+z.x.toFixed(2),+z.z.toFixed(2)]):[],inv:{...s.inv},d2:s.d2?{...s.d2,marta:{...s.d2.marta}}:null,x:s.x,y:s.y,z:s.z,level:s.level,bridgeWalk:s.bridgeWalk?{...s.bridgeWalk}:null,target:s.day>=2?target2():null,task:s.day>=2&&task2()?task2().label:null});
 // Hlavní menu a úvod (main-menu.js, intro.js): dokud jsou otevřené, hra stojí a jen se kreslí. ?den=N a ?menu=0 je přeskočí.
 const minimap=window.Minimap&&art.cameraMovement?Minimap.init({state:()=>s,goal:()=>C.isRest(s)||s.d2dead?null:goal2(),move:(x,z)=>art.cameraMovement(x,z),trees:()=>art.trees?.()||null,blocked:()=>paused()||!!designerDeck||wireEdit}):null;
 let playing=startDay2;const paused=()=>MainMenu.isOpen()||Intro.isOpen(),begin=()=>{clear();playing=true;prev=performance.now();};
 const newGame=()=>{if(playing||s.day>1||startDay2){location.assign(MainMenu.newGameUrl(location.href));return;}clear();s=fresh();Intro.play(begin);};
 MainMenu.init({store,canResume:()=>playing,openSettings:()=>showSettings(true),newGame,
  load:v=>{const ok=restoreGame(v.payload,v.kind==='auto'?(v.fromBackup?'Záloha autosave načtena':'Autosave načten'):'Hra načtena')!==false;if(ok)begin();return ok;}});
 // Pozadí titulní obrazovky před hrou: hrdina u hromádky prken pod smrkem, bez pronásledovatelů.
 const menuView=now=>!paused()?{}:playing||Intro.isOpen()?{time:s.time+now/1000}:{time:now/1000,x:points.wood[0]+.9,z:points.wood[2]+.5,heading:2.6+Math.sin(now/5200)*.35,moving:false,busy:true,target:[points.wood[0]-6+Math.sin(now/9000)*3,0,points.wood[2]+5],intro:{...s.intro,rats:[],zombies:[]}};
 let prev=performance.now();function frame(now){const elapsed=now-prev,dt=Math.min(.07,Math.max(0,elapsed/1000));prev=now;
 if(perfMeter&&document.body.dataset.ready==='1'&&!document.hidden){perfMeter.add(elapsed);if(now-perfLast>1000){const p=perfMeter.summary();perfPanel.textContent=`FPS (medián) ${p.fps} | snímek p50 ${p.p50.toFixed(1)} ms p95 ${p.p95.toFixed(1)} ms | ${p.count} sn.`;perfLast=now;}}
 if(document.body.dataset.ready==='1'&&!paused()&&panel.hidden&&!designerDeck&&!wireEdit)update(dt);autosaveTick();paintChat();art.render({...s,floorSit:(s.day===1&&s.stage==='sleep'&&firstQuiet==='sit'&&!s.moving)||!!s.fireSit,sleepTime:s.day===1?s.intro.sleepTime:C.isRest(s)?s.d2.rest:s.nap?Math.min(s.nap,(3-s.nap)*2):0,busy:!!s.climbing||!!s.working||!!s.down,target:s.day>=2?target2():firstQuiet?null:firstTarget(),cache:s.day===1&&['escape','wood'].includes(s.stage),...menuView(now)},dt);ui();minimap?.draw(now);paintDialogue();
 requestAnimationFrame(frame);}if(startDay2&&qs.get('noc')==='1')nightShortcut();if(startDayN>=3)laterDayShortcut(startDayN);requestAnimationFrame(frame);
 // splash zmizí, až jsou dotažené textury a proběhly první snímky (kompilace shaderů)
 {const t0=performance.now();let frames=0;const done=()=>{const el=$('splash');if(!el)return;el.classList.add('pryc');document.body.dataset.ready='1';setTimeout(()=>el.remove(),600);
   const e=MainMenu.entry(qs);if(qs.get('menu')==='nova')history.replaceState(null,'',MainMenu.cleanUrl(location.href));if(e==='menu')MainMenu.open();else if(e==='uvod')Intro.play(begin);else begin();};
  const tick=()=>{frames++;const [l,t]=splash.tex,texOk=!t||l>=t;splash.set(texOk?90+Math.min(10,frames*2):72+18*(t?l/t:1),texOk?'Rozsvěcuji les…':'Načítám textury… '+l+' / '+t);
   if((texOk&&frames>=5)||performance.now()-t0>20000)done();else requestAnimationFrame(tick);};requestAnimationFrame(tick);}
})();
