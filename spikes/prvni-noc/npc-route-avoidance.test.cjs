'use strict';
// Plánovaná cesta člena k lávce kolem překážek. Geometrie = skutečné NpcIdle.safePath s rezervou jako ve hře (platform.js memberBridgeContext):
// paluba rozšířená o .13, boxy nábytku + pevná Martina postel (-5.57,-3.66,-4.87,-2.1). Polohy jsou ty, které v browseru zrušily návštěvu (korunari-npc-natural).
const {test}=require('node:test'),a=require('node:assert/strict');
const C=require('./campaign.js'),LB=require('./long-bridge.js'),BL=require('./base-layout.js'),N=require('./npc-idle.js'),V=require('./npc-bridge-visit.js');
const MARTA_BED=[-5.57,-3.66,-4.87,-2.1],RECT=BL.decks.marta.rect;
function ready(){const s={day:5,stage2:'d5day',level:1,inv:{klady:20,prkna:80,hrebiky:40},d2:{...C.fresh(),deck2:true,playerDeck:true,bridgeWest:true,bridgeFar:true,bridgeEast:true,beds:true}};a.ok(LB.apply(s,{op:'build'}).ok);s.d2.community={members:[]};return s;}
function world(extra=[]){const boxes=[MARTA_BED,...extra],w={boxes,calls:0,safe(p,q,level){w.calls++;const dk=BL.byLevel[level];if(!dk)return false;const f=v=>v.length===3?[v[0],v[2]]:v,[l,z,r,fr]=dk.rect;return N.safePath(f(p),f(q),[l-.13,z-.13,r+.13,fr+.13],w.boxes,[]);}};return w;}
const day=w=>({night:false,dialog:false,sleeping:false,dead:false,job:false,safe:w.safe,playerOccupied:()=>false});
// Projde celé autonomní chování a sleduje každý krok: žádný skok, vždy na palubě a mimo boxy (kromě přístavu na okraji).
function run(s,m,w,{ticks=1200,dt=.1,onTick}={}){let last=[m.x,m.y,m.z],max=0,minGap=9,crossed=new Set(),trace=[],levels=new Set([m.level]);
 for(let i=0;i<ticks;i++){onTick&&onTick(i);V.tick(s,m,day(w),dt);const now=[m.x,m.y,m.z];max=Math.max(max,Math.hypot(now[0]-last[0],now[1]-last[1],now[2]-last[2]));last=now;levels.add(m.level);
  if(m.bridge)crossed.add(m.bridge.dir);else if(m.level===2)for(const b of w.boxes)if(m.x>b[0]&&m.x<b[2]&&m.z>b[1]&&m.z<b[3])a.fail(`člen vstoupil do nábytku na [${m.x.toFixed(2)},${m.z.toFixed(2)}] tick ${i}`);
  if(m.level===2&&!m.bridge&&(m.x<RECT[0]-.14||m.x>RECT[2]+.14||m.z<RECT[1]-.14||m.z>RECT[3]+.14))a.fail('člen mimo palubu '+m.x+','+m.z);
  trace.push([+m.x.toFixed(2),+m.z.toFixed(2)]);if(crossed.size===2&&!m.bridge&&!m.bridgeVisit)break;}
 return {max,crossed:[...crossed].sort(),levels:[...levels],trace};}
const mk=(s,x,z)=>{const m={id:'jirka',bed:'f1#0',level:2,x,y:LB.A[1],z,bridgeDay:0};s.d2.community.members.push(m);return m;};

test('NpcIdle.plan: najde trasu kolem překážky, každý segment je bezpečný a výsledek je deterministický',()=>{
 const w=world(),from=[-3.8,-2.1],to=[LB.A[0],LB.A[2]];a.equal(w.safe(from,to,2),false,'přímá čára blokovaná postelí');
 const p1=N.plan(from,to,w.safe.bind(null),RECT,{level:2}),p2=N.plan(from,to,w.safe,RECT,{level:2});a.ok(Array.isArray(p1)&&p1.length>=2);a.deepEqual(p1,p2);
 let cur=from;for(const q of p1){a.ok(w.safe(cur,q,2),'segment '+cur+'→'+q);cur=q;}a.deepEqual(p1[p1.length-1],to);});
test('NpcIdle.plan: uzavřený nebo neplatný start vrací null a nepřekročí rozpočet volání',()=>{
 const w=world([[-4.5,-4.9,-3.4,-1.7]]);w.calls=0;a.equal(N.plan([-3.8,-2.1],[LB.A[0],LB.A[2]],w.safe,RECT,{level:2,budget:300}),null);a.ok(w.calls<=301,'volání '+w.calls);
 const w2=world();a.equal(N.plan([-5.2,-3.0],[LB.A[0],LB.A[2]],w2.safe,RECT,{level:2}),null,'start uvnitř pevné postele');});
test('NpcIdle.plan: bez překážky stačí jedna přímá úsečka',()=>{const w=world();w.boxes=[];a.deepEqual(N.plan([-6,-2],[LB.A[0],LB.A[2]],w.safe,RECT,{level:2}),[[LB.A[0],LB.A[2]]]);});

for(const [x,z] of [[-4,-3.2],[-3.8,-2.1],[-5.3,-2.0],[-6.5,-3.0],[-4,-2.2],[-4.0,-3.0],[-3.8,-4.5]])
 test(`přirozená poloha [${x},${z}] (dříve zrušeno): člen sám obejde postel, přejde tam i zpět a končí na palubě`,()=>{
  const s=ready(),w=world();if(w.safe([x,z],[x,z],2)===false)return;const m=mk(s,x,z),r=run(s,m,w);
  a.deepEqual(r.crossed,[-1,1],'přešel oběma směry');a.equal(m.level,2);a.equal(m.bridge||null,null);a.equal(m.bridgeVisit||null,null);a.ok(r.max<=.2,'žádný skok '+r.max);
  a.equal(w.safe([m.x,m.z],[m.x,m.z],2),true,'končí na platném místě palubní plochy');});
test('několik nábytkových konfigurací: bez nábytku, roh, mezi postelí a lávkou',()=>{
 for(const extra of [[],[[-3.9,-1.95,-3.5,-1.8]],[[-6.8,-2.3,-6.45,-1.9]],[[-4.3,-2.9,-3.5,-2.2]]])for(const [x,z] of [[-4,-3.2],[-3.8,-2.1],[-5.3,-2.0],[-6.4,-2.3]]){
  const s=ready(),w=world(extra);if(!w.safe([x,z],[x,z],2))continue;const m=mk(s,x,z),r=run(s,m,w);a.deepEqual(r.crossed,[-1,1],JSON.stringify([extra,x,z]));a.ok(r.max<=.2);}});
test('nemožná trasa: návštěva se rozumně odloží (bridgeDelay), nic se nepřemístí a po opakovaných neúspěších skončí jen pro dnešek',()=>{
 const s=ready(),w=world([[-6.9,-3.6,-3.3,-3.2]]),m=mk(s,-4,-2.2),start=[m.x,m.y,m.z];let delays=[];
 for(let i=0;i<4000;i++){const before=m.bridgeDelay;V.tick(s,m,day(w),.1);if(m.bridgeDelay!==before)delays.push(m.bridgeDelay);m.bridgeDelay=Math.max(0,(m.bridgeDelay||0)-.1);if(m.bridgeDay===s.day)break;}
 a.deepEqual([m.x,m.y,m.z],start);a.equal(m.bridge||null,null);a.ok(delays.some(d=>d>=10),'odloženo '+JSON.stringify(delays.slice(0,5)));a.equal(m.bridgeDay,s.day);});
test('nová překážka uprostřed trasy: segment se znovu ověří, člen nevstoupí do nábytku a buď objede, nebo se odloží',()=>{
 const s=ready(),w=world(),m=mk(s,-3.8,-2.1);let added=false;
 const r=run(s,m,w,{ticks:1500,onTick:i=>{if(!added&&m.bridgeVisit?.phase==='approach'&&i>5){added=true;w.boxes.push([m.x-.15,m.z-.9,m.x+.15,m.z-.2]);}}});
 a.ok(added);a.ok(r.max<=.2);a.ok(m.level===2||m.bridge);});
test('rozpočet: jedno plánování nespustí neomezený počet kontrol (procesor)',()=>{const s=ready(),w=world(),m=mk(s,-3.8,-2.1);let worst=0;for(let i=0;i<300;i++){const c0=w.calls;V.tick(s,m,day(w),.1);worst=Math.max(worst,w.calls-c0);}a.ok(worst<=700,'nejvíc '+worst+' volání za tick');});
test('rozjetý přechod v noci a dialog při chůzi po trase nadále nezablokují řízení',()=>{
 const s=ready(),w=world(),m=mk(s,-3.8,-2.1);for(let i=0;i<4;i++)V.tick(s,m,day(w),.1);a.equal(m.bridgeVisit?.phase,'approach');
 a.equal(V.tick(s,m,{...day(w),dialog:true},.1),false);a.equal(m.bridgeVisit?.phase,'approach');a.equal(V.tick(s,m,{...day(w),night:true},.1),false);a.equal(m.bridgeVisit,null);});
test('po návratu přes lávku člen odejde z okraje přístavu dovnitř paluby (návratová trasa) a návštěva se ukončí',()=>{
 const s=ready(),w=world(),m=mk(s,-6,-2);const r=run(s,m,w);a.deepEqual(r.crossed,[-1,1]);a.equal(m.bridgeVisit||null,null);
 const inner=N.safePath([m.x,m.z],[m.x,m.z],RECT,[],[]);a.equal(inner,true,'člen stojí v běžné volné ploše, ne na okraji přístavu '+m.x+','+m.z);});

test('zapečená cesta (rohový nábytek + pevná postel) z východní strany: plánovač to pravdivě vzdá, nic se nepřesune, ze západní strany lávka funguje',()=>{
 const seal=[-4.8,-4.9,-4.3,-3.4];{const s=ready(),w=world([seal]),m=mk(s,-3.8,-2.1),st=[m.x,m.y,m.z];for(let i=0;i<40;i++)V.tick(s,m,day(w),.1);a.deepEqual([m.x,m.y,m.z],st);a.equal(m.bridge||null,null);}
 {const s=ready(),w=world([seal]),m=mk(s,-6.2,-2.0),r=run(s,m,w);a.deepEqual(r.crossed,[-1,1]);}});
