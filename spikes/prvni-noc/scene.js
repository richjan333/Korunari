'use strict';
window.makeNightScene = function (mount, platform) {
 const detailed=new URLSearchParams(location.search).get('grafika')==='1';
 const T=THREE, scene=new T.Scene(), sky=new T.Color(0x9ca99b);
 scene.background=sky;scene.fog=new T.FogExp2(sky,0.019);
 const renderer=new T.WebGLRenderer({antialias:true,alpha:false});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));renderer.outputEncoding=T.sRGBEncoding;
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.01;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;mount.append(renderer.domElement);
 const cam=new T.OrthographicCamera(-1,1,1,-1,.1,95), focus=new T.Vector3(), eye=new T.Vector3(11,7.3,14), at=new T.Vector3();
 const hemi=new T.HemisphereLight(0xffebce,0x69725d,1.53),sun=new T.DirectionalLight(0xffd5a5,2.1);
 sun.position.set(...(detailed?[3,8,7]:[-5,11,7]));sun.castShadow=true;const res=detailed&&innerWidth>650?2048:1024;sun.shadow.mapSize.set(res,res);Object.assign(sun.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:1,far:35});sun.shadow.normalBias=detailed?.023:.045;sun.shadow.bias=-.0002;scene.add(hemi,sun);
 let seed=381;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const palette=(color,roughness=.86,metalness=0,extra={})=>new T.MeshStandardMaterial({color,roughness,metalness,...extra});
 function grain(kind){
  const c=document.createElement('canvas');c.width=128;c.height=256;const ctx=c.getContext('2d');const image=ctx.createImageData(c.width,c.height);
  for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
   const n=kind==='wood'?Math.sin(x*.67+Math.sin(y*.025+x*.05)*1.6)*11 + Math.sin(x*.17+Math.sin(y*.013))*12: Math.sin(x*.23+y*.13)*7;
   const i=(y*c.width+x)*4,v=Math.min(255,Math.round(219+n+rand()*22-10));image.data[i]=image.data[i+1]=image.data[i+2]=v;image.data[i+3]=255;
  }
  ctx.putImageData(image,0,0);
  if(kind==='wood') for(let j=0;j<7;j++){const x=rand()*128,y=rand()*256;ctx.strokeStyle='#53341e60';ctx.beginPath();ctx.ellipse(x,y,1.3+rand()*2,3+rand()*7,0,0,Math.PI*2);ctx.stroke();}
  const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());return t;
 }
 const grainWood=grain('wood'),grainStone=grain('stone');
 const wood=(c)=>palette(c,.9,0,{map:grainWood}), planks=[0xac734c,0xbd8755,0xa46c45,0xbb7d4c,0xce935c,0xb78056].map(wood);
 const beam=wood(0x805034), edge=wood(0xc28b5c), bark=wood(0x513827), barkLight=wood(0x745338), iron=palette(0x555b56,.56,.47), zinc=palette(0x929689,.58,.35,{map:grainStone}), rust=palette(0x9c5e40,.8,.21), brass=palette(0x806344,.49,.5), cream=palette(0xe0cba3), olive=palette(0x657050), black=palette(0x252a25), sage=palette(0x718476), glass=palette(0x829eaa,.25,.16,{emissive:0xe4802f,emissiveIntensity:0}), ringMat=palette(0xe9c993,.7,0,{emissive:0xcf893f,emissiveIntensity:.3});
 const loader=new T.TextureLoader();
 const texture=(file,srgb)=>{const tex=loader.load(`art/${file}.webp`);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.encoding=srgb?T.sRGBEncoding:T.LinearEncoding;tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());return tex;};
 function coatSet(name,materials,colors,strength){
  const map=texture(name,true),normalMap=texture(name+'-n',false),roughnessMap=texture(name+'-r',false);
  materials.forEach((m,i)=>{Object.assign(m,{map,normalMap,roughnessMap,roughness:1});m.normalScale.setScalar(strength);m.color.set(colors[i%colors.length]);});
 }
 const grained=new Set([beam,edge,...planks]);
 if(detailed){
  coatSet('cedar',[...planks,beam,edge],[0xe2c3a2,0xffffff,0xc0ad96,0xedd9b9,0xf8e4c9,0xcfc4b4,0xa18b78,0xeadaad],.69);
  coatSet('bark',[bark,barkLight],[0xa99a8b,0xc3b7a3],.95);
  coatSet('zinc',[zinc,rust],[0xd8d9cf,0xbf9679],.64);zinc.metalness=.29;rust.metalness=.16;
 }
 const cube=new T.BoxGeometry(1,1,1), oriented={},cy=new Map(),sp=new T.SphereGeometry(1,detailed?15:9,detailed?10:7);
 const cylinder=(a,b,n)=>{const k=[a,b,n].join();if(!cy.has(k))cy.set(k,new T.CylinderGeometry(a,b,1,n));return cy.get(k);};
 function mesh(g, geo, mat,x,y,z,sx=1,sy=1,sz=1, shadow=true){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=shadow;m.receiveShadow=true;g.add(m);return m;}
 // Cedar fibers run along the longest axis rather than up every box face.
 function boardUV(axis){if(oriented[axis])return oriented[axis];const geo=cube.clone(),p=geo.attributes.position,n=geo.attributes.normal,uv=geo.attributes.uv;for(let i=0;i<uv.count;i++){
  const pos=[p.getX(i),p.getY(i),p.getZ(i)],ns=[n.getX(i),n.getY(i),n.getZ(i)],face=ns.findIndex(v=>Math.abs(v)>.5),a=face===axis?(axis+1)%3:axis,b=3-face-a;uv.setXY(i,pos[b]*.72+.5,pos[a]+.5);
 }return oriented[axis]=geo;}
 const B=(g,x,y,z,w,h,d,m,s=true)=>mesh(g,detailed&&grained.has(m)?boardUV(h>=w&&h>=d?1:w>=d?0:2):cube,m,x,y,z,w,h,d,s);
 const C=(g,x,y,z,a,b,h,m,n=10,s=true)=>mesh(g,cylinder(a,b,n),m,x,y,z,1,h,1,s);
 const E=(g,x,y,z,w,h,d,m,s=true)=>mesh(g,sp,m,x,y,z,w,h,d,s);
 function group(g,x=0,y=0,z=0){const t=new T.Group();t.position.set(x,y,z);g.add(t);return t;}
 function line(g,p,q,w,mat){const a=new T.Vector3(...p),b=new T.Vector3(...q),d=b.clone().sub(a);const m=B(g,...a.addScaledVector(d,.5).toArray(),w,d.length(),w,mat);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return m;}
 function instance(g,geo,mat,data,shadow=false){const im=new T.InstancedMesh(geo,mat,data.length),o=new T.Object3D();data.forEach((v,i)=>{o.position.set(...v.slice(0,3));o.scale.set(...v.slice(3,6));o.rotation.set(0,v[6]||0,0);o.updateMatrix();im.setMatrixAt(i,o.matrix);if(v[7]!=null)im.setColorAt(i,new T.Color(v[7]));});im.castShadow=shadow;im.receiveShadow=true;g.add(im);return im;}
 const gtex=document.createElement('canvas');gtex.width=gtex.height=512;const gg=gtex.getContext('2d');gg.fillStyle='#777b4d';gg.fillRect(0,0,512,512);
 for(let i=0;i<8700;i++){const x=rand()*512,y=rand()*512,r=rand()*5+.8;gg.fillStyle=['#a2a26344','#393e2555','#b4a37666','#58693d88'][i%4];gg.fillRect(x,y,r,r*.75);}
 gg.strokeStyle='#a18c60';gg.lineWidth=28;gg.lineCap='round';gg.beginPath();gg.moveTo(500,350);gg.bezierCurveTo(365,303,337,326,300,269);gg.bezierCurveTo(271,228,319,197,389,163);gg.stroke();
 const terrainTex=new T.CanvasTexture(gtex);terrainTex.encoding=T.sRGBEncoding;terrainTex.anisotropy=4;
 const terrain=palette(0xffffff,.99,0,{map:terrainTex});
 if(detailed){
  // Blend two periodic materials over the clearing, keeping a continuous dirt path.
  const soil=texture('earth',true),moss=texture('moss',true),detail=texture('earth-n',false);detail.repeat.set(10,10);terrain.normalMap=detail;terrain.normalScale.setScalar(.58);
  terrain.onBeforeCompile=shader=>{Object.assign(shader.uniforms,{soil:{value:soil},moss:{value:moss}});shader.fragmentShader='uniform sampler2D soil;uniform sampler2D moss;\n'+shader.fragmentShader.replace('#include <map_fragment>',`vec2 p=(vUv-.5)*33.;vec2 xy=vec2(p.x,-p.y);float track=abs(xy.x-(.55+sin(xy.y*.69)*1.78));float brush=smoothstep(.55,1.52,track+.20*sin(xy.y*5.7)+.21*cos(xy.x*4.4))*smoothstep(.19,.62,.48+.21*sin(xy.x*.96+xy.y*.69)+.18*cos(xy.y*1.35));vec3 a=mapTexelToLinear(texture2D(soil,vUv*9.)).rgb;vec3 b=mapTexelToLinear(texture2D(moss,vUv*9.+.27)).rgb;diffuseColor.rgb*=mix(a,b,brush)*(.80+.20*sin(xy.x*.39+xy.y*.33+1.));`);};
 }
 mesh(scene,new T.PlaneGeometry(33,33),terrain,0,-.08,0,1,1,1,false).rotation.x=-Math.PI/2;
 const floor=palette(0x546047);mesh(scene,new T.PlaneGeometry(140,140),floor,0,-.1,0,1,1,1,false).rotation.x=-Math.PI/2;
 const shade=detailed?new T.CanvasTexture((()=>{const c=document.createElement('canvas');c.width=c.height=64;const ctx=c.getContext('2d'),g=ctx.createRadialGradient(32,32,1,32,32,32);g.addColorStop(0,'#1b160fb0');g.addColorStop(.55,'#1b160f56');g.addColorStop(1,'#1b160f00');ctx.fillStyle=g;ctx.fillRect(0,0,64,64);return c;})()):null;
 function contact(g,x,y,z,w,d){if(!shade)return;const m=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:shade,transparent:true,opacity:.66,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,toneMapped:false}));m.rotation.x=-Math.PI/2;m.position.set(x,y,z);g.add(m);}
 const needles=[0x3c5637,0x466343,0x5b7046,0x334b38,0x4c5c37], stems=[],crown=[[],[],[]], tufts=[],rocks=[];
 for(let i=0;i<119;i++){
  const x=(rand()-.54)*62,z=(rand()-.62)*59;
  if((x>-8&&x<9&&z>-5&&z<10)||(x>5&&z>7&&Math.abs(z-x)<8))continue;
  const h=3+rand()*6.5,k=.78+rand()*.45,rot=rand()*6.28;stems.push([x,h*.37,z,h*.021,h*.74,h*.021,rot,0x705238]);
  for(let j=0;j<5;j++){
   const y=h*(.41+j*.134),r=h*(.28-j*.04)*k;
   crown[j%3].push([x,y,z,r,h*(.36-j*.026),r,rot+j*.57,needles[(i+j)%needles.length]]);
   if(i%2===0)for(let k=0;k<2;k++){const a=rot+k*2.7+j; crown[(j+1)%3].push([x+Math.cos(a)*r*.44,y-.11,z+Math.sin(a)*r*.44,r*.67,h*.15,r*.57,a,needles[(i+k)%needles.length]]);}
  }
 }
 function spruce(phase){
  const geo=new T.CylinderGeometry(.026,1,1,18,4,true),p=geo.attributes.position,uv=geo.attributes.uv,colors=[];
  for(let i=0;i<p.count;i++){
   const a=uv.getX(i)*Math.PI*2,y=p.getY(i),f=(.5-y),wave=Math.cos(6*a+phase),branch=Math.cos(9*a+phase+1.9*y);
   const r=(.84+.18*wave+.105*branch+.085*Math.cos(a*4+phase-y*7))*(1+.11*Math.sin(f*13));
   p.setXYZ(i,p.getX(i)*r,y+f*(.084*wave+.052*branch),p.getZ(i)*r);
   const k=.48+.35*(1-f)+wave*.04+branch*.045;colors.push(k,k*1.04,k*.84);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();return geo;
 }
 instance(scene,cylinder(.72,1,8),palette(detailed?0xb7a98f:0xffffff),stems,true);
 crown.forEach((ls,i)=>instance(scene,detailed?spruce(i*1.24):cylinder(.025,1,9+i),palette(detailed?0xb3bd91:0xffffff,.94,0,{vertexColors:detailed,side:detailed?T.DoubleSide:T.FrontSide}),ls,true));
 for(let i=0;i<2300;i++){
  const x=(rand()-.5)*36,z=(rand()-.47)*35,r=rand();
  if((Math.abs(x)<4&&Math.abs(z)<3)||(x>-5&&x<5&&z>2&&z<8&&r<.84))continue;
  const h=.07+r*.28;tufts.push([x,h*.44,z,.023+h*.12,h,.022+h*.12,rand()*6, [0x858753,0x7d8550,0x596c3c,0x9d9554,0x738a55][i%5]]);
  if(i%8===0)rocks.push([x,.07,z,.12+r*.28,.08+r*.17,.1+r*.22,rand()*6.2,[0x777868,0x99917a,0x666d5e][i%3]]);
 }
 function grassBlades(){const v=[];for(let i=0;i<5;i++){const a=i*2.39,c=Math.cos(a),s=Math.sin(a),l=.45-i*.067,h=.88-i*.12;v.push(-s*.12,-.48,c*.12,s*.12,-.48,-c*.12,c*l,h-.50,s*l);}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.computeVertexNormals();return g;}
 instance(scene,detailed?grassBlades():new T.ConeGeometry(1,1,4),palette(detailed?0x82815a:0xffffff,1,0,{side:detailed?T.DoubleSide:T.FrontSide}),tufts);
 instance(scene,new T.DodecahedronGeometry(1,0),palette(detailed?0xaba498:0xffffff),rocks,true);
 const largeCrown=detailed?spruce(.65):null;
 function oldTree(x,z,large){const g=group(scene,x,0,z),h=large?8.3:6.8;C(g,0,h*.49,0,.24,.63,h,bark,14);
  for(let i=0;i<10;i++){const a=i*.628,rx=Math.cos(a),rz=Math.sin(a);line(g,[rx*.49,.3,rz*.49],[rx*(.8+rand()),.025,rz*(.8+rand())],.15,bark);line(g,[rx*.59,.7,rz*.59],[rx*.30,h*.78,rz*.3],.1,i%3?barkLight:bark);if(i%2===0){const y=h*.85+rand()*1.65;line(g,[0,y,0],[rx*(1.9+rand()),y+.5,rz*2.2],.15,bark);if(detailed)mesh(g,largeCrown,palette(needles[i%5],.97,0,{vertexColors:true,side:T.DoubleSide}),rx*1.6,y+.37,rz*1.6,1.48,1.65,1.48).rotation.y=a;else C(g,rx*1.6,y+.37,rz*1.6,.02,1.26,1.35,palette(needles[i%5]),10);}}
  if(detailed)mesh(g,largeCrown,palette(0x536845,1,0,{vertexColors:true,side:T.DoubleSide}),0,h+.64,0,1.79,2.50,1.79);return g;}
 oldTree(-3.34,-2.53,true);oldTree(3.43,-3.22,true);
 contact(scene,-3.34,-.065,-2.53,4.35,3.8);contact(scene,3.43,-.064,-3.22,4.1,3.4);
 const cache=group(scene,-4.2,0,3.8);
 function logs(g){for(let i=0;i<6;i++){
  const log=group(g,(i%3-1)*.34,.16+Math.floor(i/3)*.26,(i%3-.8)*.11);log.rotation.x=Math.PI/2;log.rotation.z=(i-2)*.12;
  C(log,0,0,0,.145,.16,1.23,bark,12);for(const d of [-1,1]){C(log,0,.616*d,0,.126,.126,.012,edge,14);C(log,.015,.624*d,.01,.081,.081,.012,beam,13);C(log,.015,.632*d,.01,.059,.059,.012,edge,12);C(log,.015,.64*d,.01,.025,.025,.012,beam,10);}
 }}

 const salvage=[];
 if(platform){for(let i=0;i<platform.cost;i++){
  const p=B(cache,(i%3-1)*.34,.10+Math.floor(i/3)*.10,(i%3-.8)*.11,.29,5/60,1.30,planks[i]);p.rotation.y=.20+(i-3)*.13;salvage.push(p);
 }}else logs(cache);
 const footprint=group(scene);const guide=new T.RingGeometry(.72,.75,48);mesh(footprint,guide,ringMat,0,-.025,2.7,1,1,1,false).rotation.x=-Math.PI/2;
 const base=group(scene),inside=group(base),faces=group(base),upper=group(base),backRoof=group(base);
 const tiny=group(scene);
 if(platform){
  const {height:y,left,right,back,front,points}=platform, from=points.climb,x=from[0], end=front-.04;
  contact(tiny,(left+right)/2,-.057,(back+front)/2,4.7,3.5);
  // Two braces run directly into the trunk; no freestanding cabin frame.
  for(const z of [-2.7,-1.7]){line(tiny,[-3.14,y-1.42,-2.53],[right-.18,y-.18,z],.17,beam);B(tiny,(left+right)/2,y-.19,z,right-left,.19,.16,beam);}
  const n=platform.cost, step=(right-left)/n;
  for(let i=0;i<n;i++){const plank=B(tiny,left+(i+.5)*step,y-.065,(back+front)/2+(i%3-1)*.025,step-.021,.13,front-back+(i%3-1)*.055,planks[i]);if(detailed){plank.rotation.y=(i%3-1)*.013;for(const z of [back+.09,front-.10])C(tiny,plank.position.x,y+.006,z,.018,.018,.014,iron,8);}}
  for(const tx of [x-.34,x+.34])line(tiny,[tx,.055,from[2]],[tx,y+.19,end],.105,edge);
  for(let i=0;i<10;i++){const f=(i+.48)/10;B(tiny,x,.08+f*y,from[2]+f*(end-from[2]),.76,.075,.09,planks[i%6]);}
  for(const z of [-2.7,-1.7])for(const bx of [left+.45,right-.26])C(tiny,bx,y+.005,z,.028,.028,.014,iron,8);
 }
 const top=2.83,lo=top+.13;
 // Soffit, planked deck, structural joinery and entry ladder.
 for(const x of [-2.7,2.7])for(const z of [-1.65,1.75]){B(base,x,1.31,z,.24,2.6,.24,beam);B(base,x,.1,z,.46,.2,.44,zinc);line(base,[x,1.53,z],[x*.65,2.65,z],.17,edge);line(base,[x,1.53,z],[x,2.66,z*.49],.16,beam);}
 for(let i=0;i<21;i++){const x=-3.48+i*.347;B(base,x,top-.10,0,.336,.19,4.87,planks[i%6]);}
 for(const z of [-2.45,2.45])B(base,0,top-.18,z,7.2,.26,.17,edge);
 for(const x of [-3.48,3.48])B(base,x,top-.22,0,.18,.27,4.8,beam);
 for(const x of [-1.11,-.19])line(base,[x,.04,4.3],[x,top+.05,2.31],.13,edge);
 for(let i=0;i<12;i++){const f=(i+.55)/12;B(base,-.65,.05+f*top,4.3-f*1.98,1.05,.075,.105,i%5?edge:beam);}
 for(const [x0,x1] of [[-3.49,-1.23],[-.06,3.5]]){B(base,(x0+x1)/2,top+.63,2.48,x1-x0,.095,.115,edge);for(let x=x0;x<=x1+.06;x+=.73)B(base,x,top+.31,2.48,.10,.65,.1,beam);}
 for(const x of [-3.49,3.49]){B(base,x,top+.63,1.93,.105,.1,1.04,edge);B(base,x,top+.31,1.44,.115,.65,.115,beam);}
 const W=2.96,D=1.7,high=2.68;
 for(const x of [-W,W])for(const z of [-D,D])B(base,x,lo+high/2,z,.17,high,.17,edge);
 for(const z of [-D,D])B(base,0,lo+high,z,W*2+.17,.20,.18,edge);
 for(const x of [-W,W])B(base,x,lo+high,0,.18,.20,D*2+.09,edge);
 for(let i=0;i<26;i++)B(base,-2.83+i*.226,lo+1.23,-D,.215,2.5,.105,planks[i%6]);
 for(let i=0;i<15;i++){
  const z=-1.60+i*.229;
  if(i<3||i>11)B(base,-W,lo+1.23,z,.12,2.46,.218,planks[(i+2)%6]);
  else for(const [y,h] of [[.45,.9],[2.25,.40]])B(base,-W,lo+y,z,.12,h,.218,planks[(i+3)%6]);
 }
 for(const y of [.91,1.53,2.12])B(base,-W+.03,lo+y,0,.19,.09,2.12,edge);
 for(const z of [-1.02,0,1.02])B(base,-W+.03,lo+1.5,z,.19,1.25,.078,edge);
 B(base,-W-.025,lo+1.53,0,.035,1.09,1.96,new T.MeshStandardMaterial({color:0x8db0a6,roughness:.25,transparent:true,opacity:.26,depthWrite:false}),false);
 // Cutaway hides exterior skin, keeping posts, beams and equipment fixed.
 for(let i=0;i<27;i++){
  const x=-2.83+i*.218, isDoor=x>-.99&&x<.02,window=x>.68&&x<2.5;
  if(isDoor||window){B(faces,x,lo+2.35,D,.21,.53,.105,zinc);if(window)B(faces,x,lo+.43,D,.21,.86,.105,i%3?zinc:rust);}
  else B(faces,x,lo+1.28,D,.209,2.59,.102,i%8===0?rust:zinc);
  if(!isDoor&&!window)B(faces,x-.078,lo+1.28,D+.066,.032,2.53,.031,i%8===0?rust:zinc);
 }
 for(let j=0;j<20;j++){const z=-1.6+j*.174;B(faces,W,lo+1.25,z,.100,2.52,.166,j%7?zinc:rust);B(faces,W+.069,lo+1.23,z+.063,.03,2.51,.026,j%7?zinc:rust);}
 B(faces,-.50,lo+1.007,D+.014,.94,2.02,.12,olive);for(const x of [-1.02,.03])B(faces,x,lo+1.05,D+.078,.095,2.10,.10,edge);
 B(faces,-.12,lo+1.04,D+.105,.086,.051,.035,brass);
 B(faces,1.60,lo+1.47,D-.008,1.79,1.17,.03,glass);
 for(const y of [.86,1.46,2.07])B(faces,1.60,lo+y,D+.058,1.90,.075,.10,edge);
 for(const x of [.70,1.60,2.51])B(faces,x,lo+1.47,D+.06,.075,1.22,.10,edge);
 const roofY=lo+2.83;
 for(const [g,start,end] of [[backRoof,-9,0],[upper,0,11]]){
  for(let i=start;i<end;i++){const z=i*.224;B(g,0,roofY-z*.055,z,6.45,.095,.227,i%5===0?rust:zinc);B(g,0,roofY+.055-z*.055,z+.094,6.46,.034,.028,zinc);}
  for(const x of [-3.22,3.22]){const z=(start+end-1)*.112;const m=B(g,x,roofY-.018-z*.055,z,.13,.20,(end-start)*.224,edge);m.rotation.x=.055;}
 }
 B(upper,0,roofY-.13,2.31,6.6,.20,.15,edge);
 const solar=group(backRoof,.95,roofY+.18,-1.13);solar.rotation.x=-.24;
 const blue=palette(0x263e56,.31,.36),blue2=palette(0x344c65,.38,.26);
 for(const x of [-.60,.60]){B(solar,x,0,0,1.13,.08,.92,zinc);for(let i=0;i<5;i++)for(let j=0;j<4;j++)B(solar,x-.43+i*.214,.048,-.32+j*.213,.19,.014,.188,(i+j)%3?blue:blue2,false);}
 for(const x of [.35,1.55])line(backRoof,[x,roofY,-1.59],[x,roofY+.32,-.78],.065,iron);
 C(backRoof,-1.88,roofY+.58,-1.3,.037,.045,1.18,zinc);for(const z of [-1.55,-1.34,-1.13])B(backRoof,-1.88,roofY+1.08,z,1.06,.029,.035,zinc);
 // Interior furnishings follow the prop silhouettes in the references.
 const rug=palette(0x847e59), rugBorder=palette(0xb49b71);
 B(inside,0,lo+.012,.23,1.39,.023,1.92,rug,false);for(const x of [-.65,.65])B(inside,x,lo+.026,.23,.04,.008,1.91,rugBorder,false);
 const bed=group(inside,-1.97,lo,-.57);
 contact(inside,-1.97,lo+.009,-.57,1.9,2.7);contact(inside,1.18,lo+.010,.53,2.5,1.65);contact(base,0,-.053,0,8.6,6.1);
 for(const x of [-.53,.53])for(const z of [-.94,.94])B(bed,x,.23,z,.09,.46,.11,beam);
 B(bed,0,.29,0,1.18,.15,2.12,edge); B(bed,0,.48,-.98,1.22,.6,.11,beam);
 E(bed,0,.405,.01,.59,.13,1.02,cream);B(bed,0,.48,.30,1.125,.10,1.37,sage);E(bed,0,.52,-.72,.44,.10,.20,cream);
 for(let i=0;i<6;i++)B(bed,-.48+i*.185,.536,.47,.026,.008,1,sage,false);
 const desk=group(inside,1.13,lo,.57);
 B(desk,0,.76,0,1.92,.1,.79,edge);for(const x of [-.86,.86])for(const z of [-.33,.33]) B(desk,x,.36,z,.09,.72,.09,beam);
 B(desk,.57,.60,0,.56,.19,.63,beam);B(desk,.57,.60,.33,.15,.035,.03,brass);
 const radio=group(desk,-.54,.84,-.09);B(radio,0,.11,0,.43,.22,.21,black);B(radio,-.04,.138,.109,.24,.06,.02,zinc);C(radio,.129,.09,.116,.032,.032,.027,brass).rotation.x=Math.PI/2;line(radio,[-.17,.22,-.07],[-.23,.57,-.1],.015,zinc);
 const paper=B(desk,.06,.819,.045,.36,.016,.34,cream,false);paper.rotation.y=.23;
 const chair=group(inside,1.32,lo,-.21);B(chair,0,.42,0,.46,.08,.42,edge);B(chair,0,.67,-.23,.44,.30,.081,beam);for(const x of [-.18,.18])for(const z of [-.2,.2])B(chair,x,z<0?.36:.2,z,.055,z<0?.72:.40,.055,beam);
 const shelves=group(inside,1.67,lo,-1.41);
 for(const x of [-1.06,1.06])for(const z of [-.22,.22])B(shelves,x,1.1,z,.073,2.2,.065,iron);
 const jars=[palette(0xb78750),palette(0x9a7149),palette(0xc3aa63),palette(0x886756),palette(0x899164)];
 function box(g,x,y,z,w,h,d,mat){B(g,x,y+h/2,z,w,h,d,mat);B(g,x,y+h,z,w+.025,.031,d+.027,edge);for(const a of [-.38,.38])B(g,x+a*w,y+h/2,z+d*.505,.045,h,.027,beam);}
 for(let j=0;j<4;j++){const y=.15+j*.56;B(shelves,0,y,0,2.21,.074,.54,edge);for(let i=0;i<6;i++){
  const x=-.86+i*.335+(rand()-.5)*.045;
  if(j===0||j===3){ if(i%2===0)box(shelves,x+.09,y+.04,0,.42,.24+(i%3)*.035,.33,i%4===0?olive:planks[i%6]);}
  else{const h=.13+rand()*.18,r=.065+rand()*.033; C(shelves,x,y+.05+h/2,.055,r,r,h,jars[(i+j)%5],12);C(shelves,x,y+.05+h,.055,r*1.04,r*1.04,.035,i%2?iron:cream,12);B(shelves,x,y+.065+h*.40,.058+r,.074,h*.40,.012,cream,false);}
 }}
 const map=group(inside,-.77,lo+1.75,-1.632);B(map,0,0,0,1.14,.67,.06,beam);B(map,0,0,.036,1.03,.55,.026,cream);for(let i=0;i<9;i++)B(map,(rand()-.5)*.85,(rand()-.5)*.44,.054,.14+rand()*.17,.025,.015,i%4?olive:rust,false).rotation.z=rand()-.5;
 const darkLamp=palette(0x4e3b26,.43,.38),bulb=palette(0x7a572d,.39,0,{emissive:0xff841b,emissiveIntensity:0});
 C(inside,.10,lo+2.31,.80,.035,.035,.33,iron);C(inside,.10,lo+2.16,.80,.10,.147,.10,darkLamp); E(inside,.10,lo+2.003,.80,.103,.15,.103,bulb,false);
 for(let i=0;i<6;i++){const a=i/6*Math.PI*2;C(inside,.10+.116*Math.cos(a),lo+2.00,.80+.116*Math.sin(a),.011,.011,.25,darkLamp,6);}
 C(inside,.10,lo+1.876,.80,.094,.088,.034,iron);
 const lantern=new T.PointLight(0xff983b,0,5.6,2);lantern.position.set(.10,lo+1.9,.80);inside.add(lantern);
 const spill=new T.PointLight(0xffb95b,0,4.3,2);spill.position.set(-.42,lo+.32,2.16);base.add(spill);
 // Covered storage and equipment on the forest floor.
 const under=group(base,1.53,0,-.72);
 B(under,0,.075,0,2.22,.15,1.65,palette(0x828175,.96,0,{map:grainStone}));
 for(let i=0;i<10;i++)B(under,-1.06,.89,-.77+i*.17,.11,1.62,.16,i%4?zinc:rust);
 for(let i=0;i<12;i++)B(under,-1.03+i*.18,.88,-.80,.168,1.62,.106,i%7?zinc:rust);
 box(under,-.61,.14,-.38,.69,.41,.58,olive);box(under,-.56,.57,-.35,.49,.32,.49,planks[1]);
 const drum=C(under,.60,.53,-.34,.28,.28,.79,rust,14);drum.rotation.y=.2;for(const y of [.25,.52,.79])C(under,.60,y,-.34,.292,.292,.038,iron,14);C(under,.60,.932,-.34,.262,.262,.035,zinc,14);
 const toolbox=group(base,2.15,.06,2.05);box(toolbox,0,0,0,.76,.53,.57,rust);B(toolbox,0,.59,0,.78,.13,.46,iron);B(toolbox,-.11,.58,.29,.26,.10,.019,zinc);for(const x of [-.31,.31])B(toolbox,x,.32,.29,.055,.61,.06,iron);
 // Human scale, cloth silhouette, backpack, boots and walking animation.
 const player=group(scene),body=group(player), coat=palette(0x606d53),pants=palette(0x3a494c),skin=palette(0xc39470),boot=palette(0x3d342d),pack=palette(0x886245);
 E(body,0,.99,0,.232,.315,.142,coat);
 B(body,0,.78,0,.35,.075,.27,boot);E(body,0,1.37,.024,.131,.167,.112,skin);
 C(body,0,1.491,.014,.089,.142,.12,palette(0x403a2e),12);B(body,0,1.46,.114,.26,.032,.142,boot);
 E(body,0,.99,-.204,.21,.236,.106,pack);B(body,.0,.98,-.31,.3,.095,.028,beam);
 const arms=[],legs=[];for(const side of [-1,1]){
  const a=group(body,side*.206,1.15,0),l=group(body,side*.101,.76,0);arms.push(a);legs.push(l);a.rotation.z=side*.19;
  E(a,0,-.171,0,.072,.18,.075,coat);E(a,0,-.334,.012,.056,.075,.054,skin);
  E(l,0,-.28,0,.091,.30,.095,pants);E(l,0,-.65,.054,.094,.087,.148,boot);
 }
 if(platform){
  // Draw only the parts behind existing scenery depth, before the normal avatar
  // writes its own depth. Attach each piece to the same animated limb.
  const hiddenAvatar=new T.MeshBasicMaterial({color:0x68dcd6,depthFunc:T.GreaterDepth,depthWrite:false,toneMapped:false,fog:false});
  hiddenAvatar.color.convertSRGBToLinear();
  const pieces=[];player.traverse(m=>{if(m.isMesh)pieces.push(m);});
  for(const piece of pieces){
   const hidden=new T.Mesh(piece.geometry,hiddenAvatar);hidden.renderOrder=1;piece.renderOrder=2;piece.add(hidden);
  }
 }
 const mark=new T.Mesh(new T.RingGeometry(.42,.46,40),ringMat);mark.rotation.x=-Math.PI/2;scene.add(mark);
 const to=new T.Vector3(),ray=new T.Raycaster(), pick=new T.Plane(new T.Vector3(0,1,0),0), vec=new T.Vector2(), hit=new T.Vector3();
 let aspect=1;
 function resize(){const w=mount.clientWidth,h=mount.clientHeight;aspect=w/h;const half=aspect<.8?Math.max(6.65,4.62/aspect):5.75;cam.left=-half*aspect;cam.right=half*aspect;cam.top=half;cam.bottom=-half;cam.updateProjectionMatrix();renderer.setSize(w,h,false);}
 resize();addEventListener('resize',resize);
 function render(s,dt){
  base.visible=!platform&&s.built;tiny.visible=!!platform&&s.built;cache.visible=s.cache;footprint.visible=!platform&&!s.built&&s.woodReady;faces.visible=!s.cut;upper.visible=!s.cut;
  if(platform)salvage.forEach((p,i)=>{p.visible=i<platform.cost-s.wood;});
  const blend=s.dark; sky.setRGB(.37-.343*blend,.48-.432*blend,.43-.361*blend);scene.fog.color.copy(sky);hemi.intensity=1.27-1.01*blend;
  hemi.color.set(0xffecd4).lerp(new T.Color(0x8ca9d6),blend);sun.color.set(0xffd69a).lerp(new T.Color(0x9cbae8),blend);sun.intensity=1.95-1.79*blend;
  if(detailed){const litDay=platform?blend:Math.max(0,blend-.42)/.58;sky.setRGB(.34-.26*litDay,.49-.385*litDay,.54-.37*litDay);scene.fog.color.copy(sky);hemi.color.set(0xc9dfff).lerp(new T.Color(0xa6bde3),litDay);hemi.groundColor.set(0x918066);hemi.intensity=.93-.47*litDay;sun.intensity=2.52-2.24*litDay;sun.color.set(0xffdab2).lerp(new T.Color(0xa6c8ff),litDay);}
  const flicker=1+Math.sin(s.time*6)*.035+Math.sin(s.time*11)*.02;lantern.intensity=s.lit?4.8*flicker:0;spill.intensity=s.lit?1.12*flicker:0;bulb.emissiveIntensity=s.lit?2.8:0;glass.emissiveIntensity=s.lit?.6*flicker:0;
  player.position.set(s.x,s.y,s.z);player.rotation.y=s.heading;const stride=s.moving?Math.sin(s.time*14):0;
  body.position.y=Math.abs(stride)*.046;legs.forEach((l,i)=>l.rotation.x=(i?1:-1)*stride*.54);arms.forEach((a,i)=>a.rotation.x=(i?-1:1)*stride*.45-(s.climbing?1.06:0));
  mark.visible=!!s.target&&!s.busy;if(s.target)mark.position.set(s.target[0],s.target[1]+.045,s.target[2]);
  // Orthographic dollhouse view, with composition optimized for phones.
  const upright=aspect<.8;
  if(platform)to.set(s.level?-2.02:-1.40,s.level?1.52:1.0,s.level?-.62:1.52);
  else{to.set(s.built?-.26:-1.35,s.built?(upright?2.1:2.55):1.0,s.built?.10:1.55);if(!s.built&&upright)to.x=-1.8;}
  focus.lerp(to,Math.min(1,dt*4));cam.position.copy(focus).add(eye);cam.lookAt(focus);renderer.render(scene,cam);
 }
 function project(p){at.set(...p).project(cam);return [(at.x*.5+.5)*mount.clientWidth,(-at.y*.5+.5)*mount.clientHeight];}
 function ground(x,y,level){vec.set(x/mount.clientWidth*2-1,-y/mount.clientHeight*2+1);ray.setFromCamera(vec,cam);pick.constant=-level;return ray.ray.intersectPlane(pick,hit)?[hit.x,hit.z]:null;}
 return {canvas:renderer.domElement,render,project,ground};
};
