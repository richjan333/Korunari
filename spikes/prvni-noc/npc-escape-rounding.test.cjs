'use strict';
// Regrese: NpcIdle.escape vracel cíl zaokrouhlený na 3 desetinná místa, takže úsek člen→cíl mírně uhnul a vstoupil (až 0,33 mm) do ochranné rezervy (.22 m) CIZÍ překážky.
// Případ pochází z fuzzu (LCG seed 12345, 4000 iterací × 6 startů, iterace 3746, tick 0); deterministický, bez náhody.
const {test}=require('node:test'),a=require('node:assert/strict');
const N=require('./npc-idle.js'),M=.22;
const inM=(q,x,z)=>x>q[0]-M&&x<q[2]+M&&z>q[1]-M&&z<q[3]+M,inRaw=(q,x,z)=>x>q[0]&&x<q[2]&&z>q[1]&&z<q[3];
const depth=(b,x,z)=>Math.min(x-(b[0]-M),(b[2]+M)-x,z-(b[1]-M),(b[3]+M)-z);
// největší hloubka vniknutí úseku p→q do rezerv překážek, které NEJSOU startovní (rezerva neobsahuje p)
function maxPenetration(p,q,boxes,trees){const sb=boxes.filter(b=>inM(b,p[0],p[1])),n=Math.max(1,Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/1e-4));let w=0;
 for(let i=1;i<=n;i++){const x=p[0]+(q[0]-p[0])*i/n,z=p[1]+(q[1]-p[1])*i/n;for(const b of boxes)if(!sb.includes(b)&&inM(b,x,z))w=Math.max(w,depth(b,x,z));
  for(const t of trees){if(Math.hypot(p[0]-t.x,p[1]-t.z)<t.r+M)continue;w=Math.max(w,t.r+M-Math.hypot(x-t.x,z-t.z));}}return w;}
const CASE={rect:[-3.63,-3.22,-0.37,-0.48],cur:[-2.299645732939243,-0.6163177817966785],
 boxes:[[-2.371447489475871,-3.010405843799192,-1.2282252579648443,-2.342218384799737],[-3.5686379085514575,-1.6842716898957981,-2.9116478225435944,-0.5780778838510408],[-3.171186222371423,-1.3467134759539474,-2.5196748422018826,-0.883355203900646]],
 trees:[{x:-1.571901220055297,z:-0.7478904318762942,r:0.17288766680285333}]};
test('REPRODUKCE: cíl záchrany nesmí zkosit úsek do rezervy cizí překážky (dříve 0,33 mm)',()=>{
 const {rect,cur,boxes,trees}=CASE;a.equal(N.safePath(cur,cur,rect,boxes,trees),false,'start je výslovně nebezpečný');const e=N.escape(cur,rect,boxes,trees);a.ok(e,'záchrana existuje');
 a.ok(maxPenetration(cur,e.to,boxes,trees)<=1e-9,'vniknutí do rezervy cizí překážky '+maxPenetration(cur,e.to,boxes,trees)+' m');
 a.equal(N.safePath(e.to,e.to,rect,boxes,trees),true,'cíl je platný');a.ok(Math.abs(e.dist-Math.hypot(e.to[0]-cur[0],e.to[1]-cur[1]))<1e-9,'dist odpovídá skutečné vzdálenosti');});
test('cíl je přesně na přímce svého směru (žádné zaokrouhlení): úsek má jeden z 8 směrů',()=>{
 const {rect,cur,boxes,trees}=CASE,e=N.escape(cur,rect,boxes,trees),dx=e.to[0]-cur[0],dz=e.to[1]-cur[1],L=Math.hypot(dx,dz);const ux=dx/L,uz=dz/L;
 a.ok([[1,0],[-1,0],[0,1],[0,-1],[.7071,.7071],[.7071,-.7071],[-.7071,.7071],[-.7071,-.7071]].some(([x,z])=>Math.abs(ux-x)<1e-9&&Math.abs(uz-z)<1e-9),'směr '+[ux,uz]);});
// deterministický fuzz (stejný LCG jako při objevu): 700 iterací × 6 startů na reálných palubách, všechny tiky, nulová tolerance
test('fuzz (LCG seed 12345, 700 iterací): žádný krok záchrany nevstoupí do rezervy cizí překážky ani kmene',()=>{
 const BL=require('./base-layout.js');let seed=12345;const rnd=()=>(seed=(seed*1664525+1013904223)>>>0)/4294967296;const decks=['marta','workshop','player','west','garden'].map(k=>BL.decks[k]);
 const inset=(r,x,z)=>Math.min(x-r[0],r[2]-x,z-r[1],r[3]-z);let worst=0,steps=0;
 for(let it=0;it<700;it++){const R=decks[it%5].rect,w=R[2]-R[0],h=R[3]-R[1],boxes=[],trees=[];for(let i=0,nb=1+Math.floor(rnd()*4);i<nb;i++){const bw=.3+rnd()*1.2,bh=.3+rnd()*1.2,x=R[0]+rnd()*(w-bw),z=R[1]+rnd()*(h-bh);boxes.push([x,z,x+bw,z+bh]);}
  for(let i=0,nt=Math.floor(rnd()*3);i<nt;i++)trees.push({x:R[0]+rnd()*w,z:R[1]+rnd()*h,r:.1+rnd()*.3});
  for(let k=0;k<6;k++){const p=[R[0]-.05+rnd()*(w+.1),R[1]-.05+rnd()*(h+.1)];if(N.safePath(p,p,R,boxes,trees)||inset(R,p[0],p[1])<0)continue;let cur=p;const dt=[.1,.016,.05][it%3],sp=it%2?1.2:2.45;
   for(let n=0;n<400;n++){if(N.safePath(cur,cur,R,boxes,trees))break;const e=N.escape(cur,R,boxes,trees);if(!e)break;const dx=e.to[0]-cur[0],dz=e.to[1]-cur[1],dd=Math.hypot(dx,dz),stp=Math.min(dd,sp*dt),nx=[cur[0]+dx/dd*stp,cur[1]+dz/dd*stp];
    worst=Math.max(worst,maxPenetration(cur,nx,boxes,trees));steps++;cur=nx;}}}
 a.ok(steps>200,'kroků '+steps);a.ok(worst<=1e-9,'největší vniknutí '+worst+' m');});
