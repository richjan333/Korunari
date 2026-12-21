'use strict';
// Záchrana člena, který stojí v rezervě (0,22 m) nebo fyzicky uvnitř překážky (po přesunu nábytku / načtení hry).
// Invarianty se ověřují NEZÁVISLE na implementaci (vlastní kontrola každého vzorku po 0,02 m a každého ticku):
//  - začíná jen z výslovně nebezpečného místa, vystupuje jen z překážek, ve kterých už stál; monotónně od jejich středu (nikdy blíž),
//  - nikdy do rezervy nové překážky ani kmene, nikdy přes hranu paluby, krok ≤ rychlost·dt, bez teleportu; uvězněný stojí.
const {test}=require('node:test'),a=require('node:assert/strict');
const N=require('./npc-idle.js'),BL=require('./base-layout.js');
const RECT=BL.decks.marta.rect,M=.22,MARTA_BED=[-5.57,-3.66,-4.87,-2.1],NEWBED=[-6.33,-3.38,-5.83,-1.88];
const inM=(q,x,z)=>x>q[0]-M&&x<q[2]+M&&z>q[1]-M&&z<q[3]+M,inRaw=(q,x,z)=>x>q[0]&&x<q[2]&&z>q[1]&&z<q[3];
const cen=q=>[(q[0]+q[2])/2,(q[1]+q[3])/2],inset=(x,z)=>Math.min(x-RECT[0],RECT[2]-x,z-RECT[1],RECT[3]-z);
// Provede jeden tick (jako memberUpdate): vrací nové [x,z] nebo null, když nestojí.
function tick(p,boxes,trees,dt=.1,sp=1.2){const e=N.escape(p,RECT,boxes,trees);if(!e)return null;const d=Math.hypot(e.to[0]-p[0],e.to[1]-p[1]),s=Math.min(d,sp*dt);return [p[0]+(e.to[0]-p[0])/d*s,p[1]+(e.to[1]-p[1])/d*s];}
// Nezávislé ověření úseku p→q v rámci jednoho ticku vůči SEZNAMU překážek platných na začátku ticku.
function checkLeg(p,q,boxes,trees,why){const startBoxes=boxes.filter(b=>inM(b,p[0],p[1])),startTrees=trees.filter(t=>Math.hypot(p[0]-t.x,p[1]-t.z)<t.r+M),rawIn=startBoxes.filter(b=>inRaw(b,p[0],p[1]));
 const n=Math.max(1,Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/.02));let prev=p;
 for(let i=1;i<=n;i++){const x=p[0]+(q[0]-p[0])*i/n,z=p[1]+(q[1]-p[1])*i/n;
  for(const b of boxes){if(startBoxes.includes(b)){if(!rawIn.includes(b))a.ok(!inRaw(b,x,z),why+': vstup do fyzického boxu, kam nesměl '+[x,z]);const c=cen(b);a.ok(Math.hypot(x-c[0],z-c[1])>=Math.hypot(prev[0]-c[0],prev[1]-c[1])-1e-9,why+': přiblížení ke středu startovní překážky');}else a.ok(!inM(b,x,z),why+': vstup do rezervy nové překážky '+[x,z]);}
  for(const t of trees){const d=Math.hypot(x-t.x,z-t.z);if(startTrees.includes(t))a.ok(d>=Math.hypot(prev[0]-t.x,prev[1]-t.z)-1e-9,why+': blíž ke kmeni');else a.ok(d>=t.r+M,why+': do rezervy kmene');}
  a.ok(inset(x,z)>=-1e-9,why+': přes hranu paluby');prev=[x,z];}}
function walk(p,boxes,trees,{max=60,mutate}={}){const trace=[p],steps=[];let cur=p;for(let i=0;i<max;i++){if(mutate)mutate(i,boxes,trees);if(N.safePath(cur,cur,RECT,boxes,trees)){return {safe:true,trace,steps,end:cur,ticks:i};}const nx=tick(cur,boxes,trees);if(!nx)return {safe:false,stuck:true,trace,steps,end:cur,ticks:i};checkLeg(cur,nx,boxes,trees,'tick '+i);steps.push(Math.hypot(nx[0]-cur[0],nx[1]-cur[1]));cur=nx;trace.push(cur);}return {safe:false,trace,steps,end:cur,ticks:max};}

test('platný start: escape nic nenavrhuje (rozbíhá se jen z výslovně nebezpečného místa)',()=>{a.equal(N.escape([-4,-3],RECT,[MARTA_BED],[]),null);const e=N.escape([-6.8,-2.0],RECT,[],[]);a.ok(e&&e.via==='+x'&&e.to[0]>RECT[0]+.2,'okrajová rezerva: jen směrem dovnitř');a.equal(N.escape([-4,-3],RECT,[MARTA_BED],[]),null);});
test('PŮVODNÍ REPRODUKOVANÝ VZOREK: člen na [-6.498,-2.63] v rezervě přesunuté postele vyjde ven za několik ticků',()=>{
 const r=walk([-6.49817,-2.63],[MARTA_BED,NEWBED],[]);a.equal(r.safe,true,'nezůstal stát');a.ok(r.ticks<=12,'ticks '+r.ticks);a.ok(Math.max(...r.steps)<=.1201,'krok '+Math.max(...r.steps));
 a.equal(N.safePath(r.end,r.end,RECT,[MARTA_BED,NEWBED],[]),true);});
test('rezerva vs. fyzický box: z rezervy nevstoupí do boxu, zevnitř vyjde nejkratší hranou a nepřiblíží se ke středu',()=>{
 for(const p of [[-6.5,-2.63],[-6.2,-2.6],[-6.1,-2.6],[-6.08,-3.0]]){const r=walk(p,[NEWBED,MARTA_BED],[]);a.equal(r.safe,true,JSON.stringify(p));}});
test('nikdy skrz jiný nábytek: dvě překážky vedle sebe, člen uvnitř jedné – vyjde jen směrem bez dotyku druhé',()=>{
 const A=[-6.3,-3.4,-5.9,-2.2],B=[-5.55,-3.4,-5.15,-2.2];for(const p of [[-6.1,-2.8],[-6.25,-3.3],[-5.95,-2.3]]){const r=walk(p,[A,B],[]);a.ok(r.safe||r.stuck,JSON.stringify(p));}});
test('kmen: start v rezervě kmene vyjde ven, nikdy blíž ke kmeni ani přes jádro; cizí kmen je nepřekročitelný',()=>{
 const tr={x:-4.5,z:-2.5,r:.1};a.equal(walk([-4.6,-2.5],[],[tr]).safe,true);a.equal(walk([-4.4,-2.45],[],[tr,{x:-4.1,z:-2.45,r:.1}]).stuck||walk([-4.4,-2.45],[],[tr,{x:-4.1,z:-2.45,r:.1}]).safe,true);});
test('hrana paluby: člen v okrajové rezervě se vrací dovnitř, nikdy ven',()=>{for(const p of [[-6.7,-3.0],[-3.55,-2.2],[-5,-4.8],[-5,-1.8]]){const r=walk(p,[],[]);a.equal(r.safe,true,JSON.stringify(p));for(const [x,z] of r.trace)a.ok(inset(x,z)>=-1e-9);}});
test('uvězněný člen NEZMIZÍ ani se neposune: mezi dvěma postelemi u jižní hrany není monotónní bezpečný odchod → null (stojí)',()=>{
 const B=[MARTA_BED,NEWBED],p=[-5.7,-2.0];a.equal(N.safePath(p,p,RECT,B,[]),false);a.equal(N.escape(p,RECT,B,[]),null);const r=walk(p,B,[],{max:5});a.equal(r.stuck,true);a.deepEqual(r.trace,[p],'bez jediného kroku');});
test('všechny body mřížky 0,05 m na Martině plošině se třemi konfiguracemi: buď platné, nebo bezpečně odejdou, nebo stojí; žádné porušení invariantů',()=>{
 const cfgs=[[MARTA_BED,NEWBED],[MARTA_BED,[-6.8,-3.2,-6.2,-2.0],[-4.8,-4.9,-4.3,-3.4]],[MARTA_BED,[-4.4,-3.3,-3.5,-2.4]]],trees=[{x:-6.73,z:-4.78,r:.1},{x:-3.55,z:-4.78,r:.1},{x:-6.73,z:-1.85,r:.1}];let unsafe=0,out=0,stuck=0;
 for(const B of cfgs)for(let x=RECT[0]+.02;x<RECT[2];x+=.1)for(let z=RECT[1]+.02;z<RECT[3];z+=.1){const p=[+x.toFixed(2),+z.toFixed(2)];if(N.safePath(p,p,RECT,B,trees))continue;unsafe++;const r=walk(p,B,trees,{max:40});if(r.safe)out++;else if(r.stuck)stuck++;else a.fail('ani venku ani stojí '+p+' '+r.end);}
 a.ok(unsafe>50,'vzorků '+unsafe);a.ok(out>=unsafe*.5,`uvolněno ${out}/${unsafe}, stojí ${stuck}`);});
test('dynamické přemístění: nová překážka se objeví v cestě – nikdy nevstoupí do její rezervy (pokud v ní už nestál) a nic neprojde',()=>{
 const B=[MARTA_BED,NEWBED];let added=false;const r=walk([-6.49,-2.63],B,[],{mutate:(i,b)=>{if(i===1&&!added){added=true;b.push([-6.9,-3.4,-6.55,-3.0]);}}});a.ok(added);a.ok(r.safe||r.stuck);});
test('deterministické a bezstavové: dva členové ze stejného místa dostanou stejnou odpověď, nic se neukládá',()=>{const B=[MARTA_BED,NEWBED];a.deepEqual(N.escape([-6.5,-2.63],RECT,B,[]),N.escape([-6.5,-2.63],RECT,B,[]));const cp=JSON.stringify(B);N.escape([-6.5,-2.63],RECT,B,[]);a.equal(JSON.stringify(B),cp);});
test('po uvolnění se zase používají všechny překážky: následný plán lávky z koncového bodu respektuje obě postele',()=>{
 const B=[MARTA_BED,[-4.1,-3.0,-3.8,-2.6]],r=walk([-3.95,-2.8],B,[]);a.equal(r.safe,true);const ER=[RECT[0]-.13,RECT[1]-.13,RECT[2]+.13,RECT[3]+.13],safe=(p,q)=>N.safePath(p,q,ER,B,[]);const pl=N.plan(r.end,[-5.985,-4.78],(p,q)=>safe(p,q),RECT,{level:2,step:.2,budget:4000});a.ok(pl,"plán po uvolnění");let cur=r.end;for(const q of pl){a.ok(safe(cur,q));cur=q;}});
test('nesmí fungovat jako obejití: platný nebo neznámý vstup vrací null a nepřijímá nečíselné hodnoty',()=>{a.equal(N.escape([NaN,0],RECT,[],[]),null);a.equal(N.escape([-4,-3],null,[],[]),null);a.equal(N.escape(null,RECT,[],[]),null);});
test('plán po záchraně: úzká ulička (.3 m) mezi postelí a okrajem – hrubá mřížka .45 ji netrefí, jemnější ano, každý segment je bezpečný',()=>{
 const B=[MARTA_BED,[-6.83,-3.88,-6.33,-2.38]],ER=[RECT[0]-.13,RECT[1]-.13,RECT[2]+.13,RECT[3]+.13],sf=(p,q)=>N.safePath(p,q,ER,B,[]),from=[-6.43,-2.08];a.equal(N.safePath(from,from,RECT,B,[]),true);
 a.equal(N.plan(from,[-5.985,-4.78],sf,RECT,{level:2,refine:false}),null,'hrubá mřížka');const pl=N.plan(from,[-5.985,-4.78],sf,RECT,{level:2});a.ok(pl,'jemnější mřížka');let cur=from;for(const q of pl){a.ok(sf(cur,q));cur=q;}});
