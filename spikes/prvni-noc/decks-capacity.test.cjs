// Prostor pro ubytování: reálně umístitelné palandy (greedy, bez překryvu, rezervy a cesty respektovány) a staré savy po rozšíření plošin.
// node --test spikes/prvni-noc/decks-capacity.test.cjs
const {test}=require('node:test');const a=require('node:assert/strict');const C=require('./campaign.js'),B=require('./base-layout.js'),K=require('./community.js');
const mk=(extra={})=>({day:5,stage2:'d5day',sytost:60,zdravi:70,inv:{klady:0,prkna:99,konzervy:0,brambory:0,osivo:0,hrebiky:0,voda:0},
 d2:{...C.fresh(),marta:{here:true,level:2},clock:20,stock:0,planks:0,tarp:true,stones:true,firePit:true,fuel:1,saw:true,cover:true,beds:true,deck2:true,martaBedMoved:true,
  playerDeck:true,bridgeWest:true,bridgeFar:true,bridgeEast:true,shelf1:true,shelf2:true,...extra}});
const give=(s,t,n=1)=>{const st=s.d2.furnishing.stock;st[t]=(st[t]||0)+n;};
function fill(s,decks){give(s,'bed',40);const placed={};let n=0;for(let guard=0;guard<40;guard++){let hit=false;
 for(const deck of decks){const dk=B.decks[deck],cols=Math.floor((dk.rect[2]-dk.rect[0])/B.cellSize),rows=Math.floor((dk.rect[3]-dk.rect[1])/B.cellSize);
  search:for(const rot of [0,1])for(let c=0;c<cols;c++)for(let r=0;r<rows;r++){if(!C.checkFurniture(s,{op:'place',type:'bed',deck,col:c,row:r,rot}).ok)continue;const res=C.applyFurniture(s,{op:'place',type:'bed',deck,col:c,row:r,rot});if(res.ok){placed[deck]=(placed[deck]||0)+1;n++;hit=true;break search;}}}
 if(!hit)break;}return {placed,n};}
test('Na nezahradních plošinách se reálně vejde aspoň 6 paland (12 lůžek) s rezervou nad 10 osob',()=>{
 const s=mk(),r=fill(s,['far','west','player','workshop','marta']);
 a.ok(r.n>=6,'umístěno '+r.n+' '+JSON.stringify(r.placed));
 a.ok(K.status(s).capacity>=10);
});
test('Západní plošina a daleký smrk unesou každá aspoň 2 palandy (kmen u okraje, souvislá plocha)',()=>{
 const s=mk(),r=fill(s,['west','far']);a.ok((r.placed.west||0)>=2,JSON.stringify(r.placed));a.ok((r.placed.far||0)>=2,JSON.stringify(r.placed));
});
test('Po zaplnění palandami zůstanou cesty a přístupy žebříků/lávek volné (žádná palanda se jich nedotkne)',()=>{
 const s=mk();fill(s,['far','west','player','workshop','marta']);
 for(const f of s.d2.furnishing.items){if(f.type!=='bed')continue;const dk=B.decks[f.deck],w=f.rot?3:1,h=f.rot?1:3,x0=dk.rect[0]+f.col*.5,z0=dk.rect[1]+f.row*.5;
  for(const p of dk.pinned||[]){if(!/^(ladder|bridge|to[A-Z]|path|trunk)/.test(p.id))continue;
   const ov=x0<p.at[0]+p.size[0]/2&&x0+w*.5>p.at[0]-p.size[0]/2&&z0<p.at[1]+p.size[1]/2&&z0+h*.5>p.at[1]-p.size[1]/2;a.ok(!ov,`${f.deck}: palanda ${f.id} zasahuje do ${p.id}`);}}
});
// Martina plošina roste i na západ/sever – její kusy posouvá campaign.migrate (test v living-base.test.cjs).
test('Staré savy: rect se rozšiřuje jen na stranách r/f, takže uložený nábytek (col,row vůči levému zadnímu rohu) zůstává na stejném místě',()=>{
 const old={west:[-6.05,.85,-3.95,2.7],far:[-10.65,1.15,-8.55,3.0],workshop:[-3.63,-3.22,-.37,-.48],player:[-3.22,-4.55,-.52,-2.05]};
 for(const [id,r] of Object.entries(old)){const n=B.decks[id].rect;a.equal(n[0],r[0],id+' l');a.equal(n[1],r[1],id+' b');a.ok(n[2]>=r[2]&&n[3]>=r[3],id+' jen roste');}
});
test('Kmen leží u okraje/rohu rozšířené plošiny (aspoň jedna vzdálenost kmene od hrany < 1,2 m) a není uprostřed',()=>{
 for(const id of ['west','far']){const d=B.decks[id],[x,z]=d.tree,[l,b,r,f]=d.rect,m=Math.min(x-l,r-x,z-b,f-z);a.ok(m<1.2,id+' okraj '+m.toFixed(2));
  a.ok((r-l)*(f-b)>=8&&f-b>=3.2,id+' souvislá plocha '+(r-l).toFixed(1)+'×'+(f-b).toFixed(1));}
});
