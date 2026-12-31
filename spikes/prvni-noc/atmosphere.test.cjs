const test=require('node:test'),a=require('node:assert/strict');const A=require('./atmosphere.js');
test('denní fáze: den bez noci, soumrak uprostřed, noc plná',()=>{
 a.deepEqual(A.phases(.08,5),{night:0,dusk:0});a.equal(A.phases(.92,5).night,1);a.equal(A.phases(.92,5).dusk,0);a.ok(A.phases(.58,5).dusk>.9);
 let last=0;for(let v=0;v<=1;v+=.01){const p=A.phases(v,5);a.ok(p.night>=last&&p.night-last<.08&&p.dusk>=0&&p.dusk<=1);last=p.night;}});
test('první noc zůstává světlejší než další',()=>a.ok(A.phases(.88,1).night<=.7));
test('mihotání ohně je plynulé a v mezích',()=>{for(let t=0;t<60;t+=1/60){const f=A.flicker(t);a.ok(f>=0&&f<=1);a.ok(Math.abs(A.flicker(t+1/60)-f)<.09);}});
const C=require('./campaign.js'),angle=(p,q)=>Math.acos(Math.min(1,p.reduce((s,v,i)=>s+v*q[i],0)))*180/Math.PI;
const RIGHT=[.786,0,-.618],side=d=>d[0]*RIGHT[0]+d[2]*RIGHT[2];
test('slunce je celý den nad obzorem, v poledne nejvýš a pohybuje se spojitě',()=>{
 let last=A.sunAt(0);for(let i=0;i<=1000;i++){const s=A.sunAt(i/1000);a.ok(Math.abs(Math.hypot(...s.dir)-1)<1e-9);a.ok(s.elevation>12*Math.PI/180);a.ok(angle(s.dir,last.dir)<.35);last=s;}
 a.ok(A.sunAt(.5).elevation>A.sunAt(.2).elevation&&A.sunAt(.5).elevation>A.sunAt(.8).elevation);a.ok(A.sunAt(.5).elevation>50*Math.PI/180);
 a.ok(A.sunAt(.02).elevation<20*Math.PI/180&&A.sunAt(.98).elevation<20*Math.PI/180);});
test('slunce vychází z jedné strany výchozího záběru a zapadá na druhé',()=>{a.ok(side(A.sunAt(0).dir)<-.8);a.ok(side(A.sunAt(1).dir)>.8);a.ok(Math.abs(side(A.sunAt(.5).dir))<.1);
 a.equal(A.sunAt(0).dawn,1);a.equal(A.sunAt(1).dusk,1);a.equal(A.sunAt(.5).dawn+A.sunAt(.5).dusk,0);for(let p=0;p<=1;p+=.01){const s=A.sunAt(p);a.ok(!(s.dawn&&s.dusk));}});
test('měsíc má vlastní souvislou dráhu nad obzorem',()=>{let last=A.moonAt(0);for(let t=0;t<4000;t++){const m=A.moonAt(t);a.ok(m.elevation>30*Math.PI/180);a.ok(angle(m.dir,last.dir)<.5);last=m;}});
test('světlo mění směr jen ve chvíli, kdy nesvítí slunce ani měsíc',()=>{let last=A.skyAt(0);for(let v=0;v<=1;v+=.001){const m=A.skyAt(v);a.ok(m.sun===0||m.moon===0);a.ok(Math.abs(m.sun-last.sun)<.03&&Math.abs(m.moon-last.moon)<.03);if(m.q>=.5)a.equal(m.sun,0);else a.equal(m.moon,0);last=m;}
 a.equal(A.skyAt(.56).sun,1);a.equal(A.skyAt(.92).moon,1);});
test('část dne sedí v normální i zkrácené délce a večer navazuje na noc',()=>{
 for(const day of [2,3,5])for(const fast of [false,true]){const len=C.dayLength(day,fast),s={day,dark:0,stage2:`d${day}day`,d2:{clock:0}};
  a.equal(A.dayPart(s,len),0);s.d2.clock=len/2;a.equal(A.dayPart(s,len),.5);s.d2.clock=len;a.equal(A.dayPart(s,len),1);a.equal(A.skyAt(A.darkAt(s,len)).sun,1);
  s.stage2=`d${day}night`;a.equal(A.dayPart(s,len),1);a.equal(A.skyAt(A.darkAt(s,len)).moon,1);s.stage2=`d${day}rest`;a.equal(A.dayPart(s,len),1);}});
test('první den nemá hodiny: pozdní odpoledne přejde do západu a noci',()=>{let last=0;for(const dark of [0,.18,.23,.43,.56]){const p=A.dayPart({day:1,dark,d2:null},520);a.ok(p>=last&&p>.7&&p<=1);last=p;}
 a.ok(A.skyAt(A.darkAt({day:1,dark:.88},520)).moon===1);});
test('úprava světel r128 najde smyčku směrových světel a nechá původní pro ostatní scény',()=>{
 const src='x\nDirectionalLight directionalLight;\n#pragma unroll_loop_start\nfor(){}\n#pragma unroll_loop_end\ny',T={ShaderChunk:{lights_fragment_begin:src,shadowmap_pars_fragment:''}};
 A.patchLights(T);const once=T.ShaderChunk.lights_fragment_begin;a.ok(once.includes('KOR_SUN')&&once.includes('#else\n DirectionalLight directionalLight;')&&once.startsWith('x')&&once.endsWith('y'));A.patchLights(T);a.equal(T.ShaderChunk.lights_fragment_begin,once);
 a.ok(!/\$\{|undefined|NaN/.test(T.ShaderChunk.shadowmap_pars_fragment));});
