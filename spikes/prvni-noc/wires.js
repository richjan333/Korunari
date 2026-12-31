'use strict';
// Kabely mezi svorkami vodního kola a lamp. Čistá pravidla (bez scény): svorky, náhled, zapojení, odpojení, migrace.
// Herní model: délka kabelu = délka skutečné křivky (s průvěsem), cena = zaokrouhlené metry z s.inv.kabel, odpojení vrací přesně zaplacené.
(() => {
 const isNode=typeof module!=='undefined';
 const C=isNode?require('./campaign.js'):window.Campaign,E=isNode?require('./energy.js'):window.Energy,BL=isNode?require('./base-layout.js'):window.BaseLayout;
 const MAX_LEN=24,SAG=.06,SOURCE_POWER=3,LOAD_POWER=1,SOLAR_POWER=2,TURBINE_MAX=3,BATTERY_CAPACITY=120,BATTERY_RATE=2,WIND=[0,1,2,3,2,1,1,0,2,3],WIND_STEP=30;
 const PARTS={lamp:['load','Lampa',.55],solar:['source','Solární panel',.3],turbine:['source','Větrná turbína',1.35],battery:['battery','Baterie',.5],radio:['load','Rádio',.42]};
 const wires=s=>s.d2?.wires||[];
 // Mezikotvy = spojovací uzly (svorky na kmenech skutečných plošin, poloha z base-layout 'trunk'); nejsou ani zdroj, ani odběr.
 // dir = směr od osy kmene, kde svorka sedí; výška nad palubou plošiny. Dostupná, jen když plošina stojí.
 // Definice mezikotev jsou v trees.js (jediný zdroj kotev na kmenech; polohy beze změny). Dostupné po postavení kola a plošiny.
 const Tr=isNode?require('./trees.js'):window.Trees;
 function anchors(s){const d=s.d2;if(!d?.wheel)return [];
  return Tr.anchors('wire',s).map(A=>({id:A.id,kind:'junction',port:'any',label:A.name,tree:[...A.at],pos:[...A.pos]}));}
 // Svorka zdroje je na dynamu u kola; svorka lampy nad jejím tělem. Typ portu: zdroj 'out', lampa 'in'.
 function terminals(s){const d=s.d2,out=[];if(!d?.wheel)return out;
  const [x,,z]=C.sites.wheel;out.push({id:'wheel',kind:'source',port:'out',label:'Dynamo u kola',pos:[x+.05,.45,z]});
  for(const deck of s.world&&s.world.platforms?s.world.platforms.map(p=>p.id):['workshop','player','marta','west','far'])for(const v of C.furnitureView(s,deck)){const q=PARTS[v.type];if(q)out.push({id:v.type+':'+v.id,kind:q[0],port:q[0]==='source'?'out':q[0]==='load'?'in':'any',label:q[1],deck,type:v.type,pos:[v.x,v.y+q[2],v.z]});}
  {const R=isNode?require('./radio.js'):window.Radio;if(R?.built(s)){const [rx,ry,rz]=R.POS;out.push({id:'radio',kind:'load',port:'in',label:'Rádio na dílně',deck:s.world?.platforms?.[0]?.id||'workshop',type:'radio',pos:[rx,ry+PARTS.radio[2],rz]});}}
  out.push(...anchors(s));return out;}
 const byId=(s,id)=>terminals(s).find(t=>t.id===id);
 // Křivka: kvadratický oblouk s průvěsem úměrným délce; body i délka vznikají stejným výpočtem (náhled = výsledek).
 function curve(a,b,n=14){const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],chord=Math.hypot(dx,dy,dz),sag=chord*SAG,pts=[];
  for(let i=0;i<=n;i++){const t=i/n;pts.push([a[0]+dx*t,a[1]+dy*t-4*sag*t*(1-t),a[2]+dz*t]);}
  let len=0;for(let i=1;i<pts.length;i++)len+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1],pts[i][2]-pts[i-1][2]);
  return {points:pts,length:len};}
 // ---------- vedení kabelu ve světě (jen vzhled; délku a cenu dál určuje curve) ----------
 // Od přístroje po podlaze k okraji plošiny (svorky), odtud volně dolů na zem nebo s průvěsem k další plošině. Po zemi kabel leží a obchází kmeny.
 const LAY=.045,HANG=.13,STEP=.25;
 const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]),flat=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
 const line=(a,b)=>{const n=Math.max(1,Math.ceil(dist(a,b)/STEP));return Array.from({length:n},(_,i)=>lerp(a,b,(i+1)/n));};
 // Volně visící úsek: průvěs roste s vodorovným rozpětím a nikdy neklesne pod zem.
 function hang(a,b){const n=Math.max(8,Math.ceil(dist(a,b)/STEP)),sag=Math.max(.12,flat(a,b)*HANG);
  return Array.from({length:n},(_,i)=>{const t=(i+1)/n,q=lerp(a,b,t);q[1]=Math.max(Math.min(LAY,a[1],b[1]),q[1]-4*sag*t*(1-t));return q;});}
 function ground(a,b,seed){const L=flat(a,b),n=Math.max(2,Math.ceil(L/STEP)),nx=-(b[2]-a[2])/(L||1),nz=(b[0]-a[0])/(L||1),amp=Math.min(.38,L*.05),trees=Tr.list().map(t=>[t.x,t.z,(t.r||.4)+.55]);
  return Array.from({length:n},(_,i)=>{const t=(i+1)/n,q=lerp(a,b,t);q[1]=LAY;if(i===n-1)return q;
   const w=amp*Math.sin(Math.PI*t)*(Math.sin(t*L*.9+seed)+.45*Math.sin(t*L*2.1+seed*2));q[0]+=nx*w;q[2]+=nz*w;
   for(const [x,z,R] of trees){const dx=q[0]-x,dz=q[2]-z,d=Math.hypot(dx,dz);if(d<R){const k=d>1e-3?R/d:0;q[0]=k?x+dx*k:x+R*nx;q[2]=k?z+dz*k:z+R*nz;}}
   return q;});}
 // Plošina, na které svorka stojí: podlaha a obdélník; mezikotva na kmeni žádnou nemá.
 const PLATS=s=>s?.world?(isNode?require('./platforms.js'):window.Platforms).all(s).filter(v=>v.state==='built'):[];
 function base(t,s){const q=PARTS[t.type];if(!q)return null;const y=t.pos[1]-q[2],D=PLATS(s).find(v=>v.id===t.deck)||BL.decks[t.deck],[x,,z]=t.pos,R=D?.rect;
  return {y:y+LAY,rect:R&&x>=R[0]-.05&&x<=R[2]+.05&&z>=R[1]-.05&&z<=R[3]+.05?R:[x-.8,z-.8,x+.8,z+.8],keep:(s?.world?PLATS(s).flatMap(v=>[v.link?.a,v.link?.b]).filter(Boolean):Object.values(BL.decks).flatMap(v=>v.ladder||[])).filter(p=>Math.abs(p[1]-y)<.3)};}
 // Místo na okraji nejblíž cíli, stranou od žebříků a lávek.
 function rim(b,to){const [l,k,r,f]=b.rect;let best=null,bs=1e9;
  for(let i=0;i<=12;i++){const t=.06+.88*i/12;for(const p of [[l+(r-l)*t,k-.05],[l+(r-l)*t,f+.05],[l-.05,k+(f-k)*t],[r+.05,k+(f-k)*t]]){
   const near=Math.min(9,...b.keep.map(q=>Math.hypot(q[0]-p[0],q[2]-p[1]))),score=Math.hypot(p[0]-to[0],p[1]-to[2])+(near<.6?3:0);if(score<bs){bs=score;best=[p[0],b.y,p[1]];}}}
  return best;}
 // Po podlaze: napřed kolmo k okraji, potom podél něj – ne napříč průchodem.
 function floorTo(t,b,edge){const foot=[t.pos[0],b.y,t.pos[2]],[l,k,r,f]=b.rect,side=edge[0]<=l||edge[0]>=r,nx=edge[0]<=l?l+.07:edge[0]>=r?r-.07:edge[0],nz=edge[2]<=k?k+.07:edge[2]>=f?f-.07:edge[2];
  const turn=side?[nx,b.y,foot[2]]:[foot[0],b.y,nz],inner=[nx,b.y,nz];return [foot,turn,inner,edge];}
 function route(s,A,B,seed=0){const a=base(A,s),b=base(B,s),pts=[A.pos.slice()],clips=[];
  const walk=ps=>{let from=pts.at(-1);for(const q of ps){if(dist(from,q)<1e-3)continue;pts.push(...line(from,q));from=q;}};
  const clip=ps=>{for(let i=1;i<ps.length;i++){const n=Math.floor(dist(ps[i-1],ps[i])/.7);for(let j=1;j<=n;j++)clips.push(lerp(ps[i-1],ps[i],j/(n+1)));clips.push(ps[i]);}};
  if(a&&b&&A.deck===B.deck&&Math.abs(a.y-b.y)<.05){const p=[[A.pos[0],a.y,A.pos[2]],[A.pos[0],a.y,B.pos[2]],[B.pos[0],a.y,B.pos[2]]];walk(p);clip(p);walk([B.pos]);return {points:pts,clips};}
  const low=t=>t.kind==='source'&&!t.deck; // dynamo u kola stojí na zemi
  const ea=a?rim(a,B.pos):A.pos,eb=b?rim(b,A.pos):B.pos;
  if(a){const f=floorTo(A,a,ea);walk(f);clip(f);}
  const drop=(from,to)=>{const L=flat(from,to)||1,out=Math.min(.7,L*.4),k=out/L;return [from[0]+(to[0]-from[0])*k,LAY,from[2]+(to[2]-from[2])*k];};
  if(low(A)||low(B)){
   if(low(A)){const g=drop(eb,A.pos),start=[A.pos[0],LAY,A.pos[2]];walk([start]);pts.push(...ground(start,g,seed));pts.push(...hang(g,eb));}
   else{const g=drop(ea,B.pos),end=[B.pos[0],LAY,B.pos[2]];pts.push(...hang(ea,g));pts.push(...ground(g,end,seed));walk([B.pos]);}
  }else pts.push(...hang(ea,eb));
  if(b){const f=floorTo(B,b,eb).reverse();walk(f);clip(f);walk([B.pos]);}
  return {points:pts,clips};}
 const seedOf=id=>[...String(id)].reduce((n,c)=>(n*31+c.charCodeAt(0))%628,7)/100;
 const portsOk=(A,B)=>A.kind==='junction'||B.kind==='junction'||A.kind==='battery'||B.kind==='battery'?true:A.kind==='source'?B.kind==='load':B.kind==='source'?A.kind==='load':true; // zdroj↔zátěž, zátěž↔zátěž (řetězení); zdroj↔zdroj ne
 function check(s,cmd){
  if(!s.d2?.wheel)return {ok:false,reason:'Nejdřív postav u potoka vodní kolo s dynamem.'};
  if(cmd?.op==='disconnect'){const w=wires(s).find(x=>x.id===cmd.id);return w?{ok:true,refund:w.cost}:{ok:false,reason:'Tento kabel už neexistuje.'};}
  if(cmd?.op!=='connect')return {ok:false,reason:'Tuto úpravu kabelu nelze provést.'};
  const A=byId(s,cmd.a),B=byId(s,cmd.b);
  if(!A||!B)return {ok:false,reason:'Vyber dvě skutečné svorky.'};
  if(A.id===B.id)return {ok:false,reason:'Kabel musí vést ke druhé svorce.'};
  if(!portsOk(A,B))return {ok:false,reason:'Zdroj nejde spojit se zdrojem.'};
  if(wires(s).some(w=>(w.a===A.id&&w.b===B.id)||(w.a===B.id&&w.b===A.id)))return {ok:false,reason:'Tyto svorky už spojuje kabel.'};
  const c=curve(A.pos,B.pos),cost=Math.ceil(c.length-1e-9),res={ok:true,length:c.length,cost,points:route(s,A,B,seedOf('w'+((s.d2.wireSerial||0)+1))).points,a:A.id,b:B.id};
  if(c.length>MAX_LEN)return {...res,ok:false,reason:`Kabel by byl delší než ${MAX_LEN} m (${c.length.toFixed(1)} m). Dej lampu blíž nebo veď kabel přes jinou lampu.`};
  const have=s.inv?.kabel||0;if(have<cost)return {...res,ok:false,reason:`Chybí ${cost-have} m kabelu (potřeba ${cost} m, máš ${have} m).`};
  return res;}
 function apply(s,cmd){const r=check(s,cmd);if(!r.ok)return r;const d=s.d2;
  if(cmd.op==='disconnect'){const w=d.wires.find(x=>x.id===cmd.id);d.wires=d.wires.filter(x=>x!==w);s.inv.kabel=(s.inv.kabel||0)+w.cost;return r;}
  s.inv.kabel-=r.cost;d.wireSerial=(d.wireSerial||0)+1;(d.wires||=[]).push({id:'w'+d.wireSerial,a:cmd.a,b:cmd.b,len:+r.length.toFixed(2),cost:r.cost});return {...r,id:'w'+d.wireSerial};}
 // Výroba (W): kolo stálé; solár jen ve dne (noc/odpočinek 0, d2.rain ho utlumí na polovinu); vítr = pevný vzorec WIND podle dne a herních hodin (po WIND_STEP s), žádné skutečné počasí.
 const isNight=s=>/(night|rest)$/.test(s.stage2||'');
 const windIdx=s=>(((s.day|0)*3+Math.floor((s.d2?.clock||0)/WIND_STEP))%WIND.length+WIND.length)%WIND.length;
 function production(s,id){const k=String(id).split(':')[0];
  if(k==='wheel')return SOURCE_POWER;
  if(k==='solar')return isNight(s)?0:s.d2?.rain>0?SOLAR_POWER/2:SOLAR_POWER;
  if(k==='turbine')return Math.min(TURBINE_MAX,WIND[windIdx(s)]);
  return 0;}
 const windText=s=>`Vítr se střídá podle pevného vzorce (každých ${WIND_STEP} s herního času se změní), turbína teď dává ${production(s,'turbine')} W z nejvýš ${TURBINE_MAX}. Není to předpověď počasí.`;
 const charges=s=>s.d2?.energy?.charge||{};
 function graph(s){const t=terminals(s),ch=charges(s);
  return {nodes:t.map(x=>x.kind==='junction'?{id:x.id,kind:'load',power:0}:x.kind==='battery'?{id:x.id,kind:'battery',power:0,capacity:BATTERY_CAPACITY,maxRate:BATTERY_RATE,charge:Math.min(BATTERY_CAPACITY,Math.max(0,+ch[x.id.slice(8)]||0))}:{id:x.id,kind:x.kind,power:x.kind==='source'?production(s,x.id):LOAD_POWER}),edges:wires(s).map(w=>({a:w.a,b:w.b}))};}
 const stateName={charging:'nabíjí',full:'plná',discharging:'vybíjí',empty:'prázdná'};
 function describe(s,isl,nodes){const src=isl.ids.filter(i=>/^(wheel|solar|turbine)/.test(i)),bats=isl.ids.filter(i=>i.startsWith('battery:'));const parts=[];
  for(const i of src){const k=i.split(':')[0];parts.push(k==='wheel'?`vodní kolo ${production(s,i)} W`:k==='solar'?(isNight(s)?'slunce nesvítí (0 W)':`solár ${production(s,i)} W`):`vítr ${production(s,i)} W`);}
  const ch=bats.reduce((n,b)=>n+nodes.find(x=>x.id===b).charge,0),cap=bats.length*BATTERY_CAPACITY;
  let txt=`Výroba ${isl.production} W (${parts.join(', ')||'žádný zdroj'}), odběr ${isl.demand} W.`;
  if(bats.length)txt+=` Baterie ${Math.round(ch)}/${cap}${isl.state==='charging'?', nabíjí se přebytkem':isl.state==='discharging'?', vybíjí se do deficitu':isl.state==='full'?', plná':isl.state==='empty'?', prázdná':''}.`;
  return {ch,cap,txt};}
 function state(s){const g=graph(s),r=E.step(g.nodes,g.edges,1),ws=wires(s),lamps={},islands=[];
  r.islands.forEach(isl=>{const d=describe(s,isl,g.nodes),hasSource=isl.ids.some(i=>/^(wheel|solar|turbine)/.test(i));islands.push({ids:isl.ids,production:isl.production,demand:isl.demand,supplied:isl.supplied,state:isl.state,charge:d.ch,capacity:d.cap,hasSource,text:d.txt});});
  const levels=r.levels;
  for(const n of g.nodes){if(!n.id.startsWith('lamp:'))continue;const lv=levels[n.id].level,linked=ws.some(w=>w.a===n.id||w.b===n.id),isl=islands.find(i=>i.ids.includes(n.id)),bat=isl.capacity>0;
   lamps[n.id]={level:lv,text:!linked?'Lampa není zapojená – natáhni k ní kabel.':!isl.hasSource&&!bat?'Kabel nikam nevede ke zdroji – spoj ho se zdrojem (kolo, solár, turbína).':!isl.hasSource&&bat&&isl.charge<=0?'Zhasnuto: baterie je prázdná a není připojený žádný zdroj.':lv>=1?(isl.state==='discharging'?'Svítí z baterie.':'Svítí naplno.'):lv>0?`Svítí na ${Math.round(lv*100)} %: ostrov nestačí pro všechny lampy.`:bat&&isl.charge<=0?'Zhasnuto: baterie je prázdná a zdroje teď nedodávají (noc nebo bezvětří).':'Zhasnuto: zdroje teď nedodávají (noc nebo bezvětří).'};}
  return {levels,lamps,wires:ws,terminals:terminals(s),islands};}
 // Čas hry: jeden krok energie. Nabití je v d2.energy.charge[id položky]; mění se jen zde (tok přebytku/deficitu), nikdy ne při náhledu.
 function tick(s,dt){if(!s?.d2?.wheel||!(dt>0)||!Number.isFinite(dt))return;const g=graph(s);if(!g.nodes.some(n=>n.kind==='battery'))return;
  const r=E.step(g.nodes,g.edges,Math.min(dt,5)),e=(s.d2.energy||={charge:{}});e.charge=e.charge||{};for(const [id,b] of Object.entries(r.batteries))e.charge[id.slice(8)]=b.charge;}
 // Souhrn jen z ostrovů, kde se něco děje (odběr nebo baterie); osamělý zdroj nikam nedodává, tak se nepočítá.
 function summary(s){const st=state(s).islands.filter(i=>i.demand>0||i.capacity>0);return {production:st.reduce((n,i)=>n+i.production,0),demand:st.reduce((n,i)=>n+i.demand,0),charge:st.reduce((n,i)=>n+i.charge,0),capacity:st.reduce((n,i)=>n+i.capacity,0)};}
 // Migrace: bez kola žádná síť, osiřelé/duplicitní/poškozené spoje pryč; osiřelému se vrátí zaplacený kabel (jen jednou).
 function migrate(s){const d=s.d2;if(!d)return;
  {const ids=new Set(((s.world?s.world.items:d.furnishing?.items)||[]).filter(i=>i.type==='battery').map(i=>i.id)),old=d.energy?.charge;if(old&&typeof old==='object'){const c={};for(const [k,v] of Object.entries(old))if(ids.has(k)){const n=+v;c[k]=Number.isFinite(n)?Math.min(BATTERY_CAPACITY,Math.max(0,n)):0;}d.energy={charge:c};}else if(d.energy)d.energy={charge:{}};}
s.inv&&(s.inv.kabel=Number.isFinite(s.inv.kabel)?s.inv.kabel:s.inv.kabel==null?s.inv.kabel:0);
  const raw=Array.isArray(d.wires)?d.wires:[];const ids=new Set(terminals(s).map(t=>t.id)),seen=new Set(),keep=[];let refund=0;
  for(const w of raw){if(!w||typeof w!=='object'||typeof w.id!=='string'||typeof w.a!=='string'||typeof w.b!=='string')continue;
   const cost=Number.isInteger(w.cost)&&w.cost>=0?w.cost:0,key=[w.a,w.b].sort().join('|');
   if(seen.has(key)&&w.a!==w.b){continue;} // duplicita: nikdy nebyla zaplacená dvakrát, nic se nevrací
   if(w.a===w.b)continue; // smyčka nemohla vzniknout hrou, nic se nevrací
   if(!ids.has(w.a)||!ids.has(w.b)){refund+=cost;continue;}
   seen.add(key);keep.push({id:w.id,a:w.a,b:w.b,len:+w.len||0,cost});}
  d.wires=keep;if(refund){s.inv=s.inv||{};s.inv.kabel=(s.inv.kabel||0)+refund;}
  if(!Number.isInteger(d.wireSerial)||d.wireSerial<keep.length)d.wireSerial=Math.max(keep.length,...keep.map(w=>+w.id.slice(1)||0),Number.isInteger(d.wireSerial)?d.wireSerial:0);}
 const api={anchors,production,windText,tick,summary,MAX_LEN,SOURCE_POWER,LOAD_POWER,SOLAR_POWER,TURBINE_MAX,BATTERY_CAPACITY,BATTERY_RATE,terminals,curve,route,seedOf,check,apply,graph,state,migrate};
 if(isNode)module.exports=api;else window.Wires=api;
})();
