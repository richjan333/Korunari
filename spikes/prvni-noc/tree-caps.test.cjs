// RED/GREEN: skutečné GLB kmeny (spruce.glb, spruce_b.glb) mají otevřené konce; closeOpenEnds je uzavře, aniž by změnil plášť.
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const T=require('../../vendor/three.min.js'),TC=require('./tree-caps.js');
function glbGeo(file,meshName){const b=fs.readFileSync(require.resolve('./art/'+file)),jl=b.readUInt32LE(12),j=JSON.parse(b.slice(20,20+jl).toString()),bin=b.slice(20+jl+8);
 const node=j.meshes.findIndex(m=>m.name===meshName);a.ok(node>=0,meshName);const pr=j.meshes[node].primitives[0];
 const acc=(i)=>{const A=j.accessors[i],V=j.bufferViews[A.bufferView],o=(V.byteOffset||0)+(A.byteOffset||0),n=A.count,sz={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[A.type],C={5126:Float32Array,5123:Uint16Array,5125:Uint32Array,5121:Uint8Array}[A.componentType];
  const src=new Uint8Array(bin.buffer,bin.byteOffset+o,n*sz*C.BYTES_PER_ELEMENT);return {arr:new C(src.slice().buffer),sz};};
 const g=new T.BufferGeometry();for(const [k,i] of Object.entries(pr.attributes)){const {arr,sz}=acc(i);g.setAttribute(k==='POSITION'?'position':k==='NORMAL'?'normal':k==='TEXCOORD_0'?'uv':k.toLowerCase(),new T.BufferAttribute(arr,sz));}
 g.setIndex(new T.BufferAttribute(acc(pr.indices).arr,1));return g;}
const open=g=>TC.loops(g).length;
// každá hrana sdílená právě dvěma trojúhelníky (po sloučení podle polohy) = uzavřeno
function boundaryEdges(g){const p=g.attributes.position,k=i=>[0,1,2].map(c=>Math.round([p.getX(i),p.getY(i),p.getZ(i)][c]*1000)).join(','),e=new Map();const ix=g.index.array;
 for(let t=0;t<ix.length;t+=3)for(let q=0;q<3;q++){const x=k(ix[t+q]),y=k(ix[t+(q+1)%3]),kk=x<y?x+'|'+y:y+'|'+x;e.set(kk,(e.get(kk)||0)+1);}return [...e.values()].filter(c=>c===1).length;}
for(const [file,name] of [['spruce.glb','hero_trunk'],['spruce_b.glb','b_trunk']])
 test(`${file}: ${name} má před úpravou otevřené konce, po closeOpenEnds žádné`,()=>{
  const g=glbGeo(file,name);const before=boundaryEdges(g);a.ok(before>=100,'RED: otevřené hrany před úpravou: '+before);a.equal(open(g),2,'dva prstence');
  const tris0=g.index.count/3,pos0=Array.from(g.attributes.position.array.slice(0,300));
  a.equal(TC.closeOpenEnds(T,g),2);a.equal(boundaryEdges(g),0,'GREEN: uzavřeno');a.equal(g.index.count/3-tris0,112,'jen víčka (2×56)');
  a.deepEqual(Array.from(g.attributes.position.array.slice(0,300)),pos0,'plášť beze změny');a.equal(TC.closeOpenEnds(T,g),0,'idempotentní');
  // víčka mají normálu ven (svislou) a konečné hodnoty
  const n=g.attributes.normal,p=g.attributes.position;let top=0,bot=0;for(let i=g.attributes.position.count-1;i>=g.attributes.position.count-114;i--){a.ok(Number.isFinite(n.getY(i))&&Number.isFinite(p.getY(i)));if(Math.abs(n.getY(i))>.99)(n.getY(i)>0?top++:bot++);}
  a.ok(top>=56&&bot>=56,`víčka nahoře ${top}, dole ${bot}`);
  // orientace trojúhelníků: geometrická normála víčka souhlasí s normálou vrcholu
  const ix=g.index.array;let bad=0;for(let t=g.index.count-336;t<g.index.count;t+=3){const A=[0,1,2].map(k=>new T.Vector3(p.getX(ix[t+k]),p.getY(ix[t+k]),p.getZ(ix[t+k])));const fn=A[1].clone().sub(A[0]).cross(A[2].clone().sub(A[0]));if(fn.dot(new T.Vector3(n.getX(ix[t]),n.getY(ix[t]),n.getZ(ix[t])))<0)bad++;}a.equal(bad,0,'správné vinutí');});
test('Kořeny: otevřené špičky se uzavřou',()=>{const g=glbGeo('spruce.glb','hero_roots');const b=boundaryEdges(g);a.ok(b>0);TC.closeOpenEnds(T,g);a.ok(boundaryEdges(g)<b);});
test('Vzdálené kmeny ve forest.js už nejsou openEnded',()=>{const s=fs.readFileSync(require.resolve('./forest.js'),'utf8');a.ok(!/CylinderGeometry\(\.24, \.42, 26, 9, 1, true\)/.test(s));a.match(s,/TreeCaps\.closeOpenEnds/);});
